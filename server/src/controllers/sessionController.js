// server/src/controllers/sessionController.js
//
// v10 — Comprehensive session control:
//
// FIXES:
//   • isTranslation filter uses {$ne:true} → fixes "No active questions"
//     error for legacy programming questions (Python, JS, etc.)
//     that don't have isTranslation field set
//
// FEATURES:
//   • Championship/Exam: question count cascade (20 → 15 → 10 → 5 → reject)
//   • Practice: respects exact user-selected count
//   • Resume counter: increments on each resume
//     - Championship/Exam: 3rd entry auto-submits (anti-cheat)
//     - Practice: tracked but not enforced
//   • durationSec set at session creation
//   • totalTimeSpentSec returned for client timer
//   • Returns masterId per question (BUG 36 fix preserved)
//   • Returns answers[] for "jump to unanswered" UX
//   • NEW endpoint: discardSession (for practice "Start Fresh")
//   • NEW endpoint: checkActiveSession (peek without consuming resume count)

'use strict';

const Quiz       = require('../models/Quiz');
const Question   = require('../models/Question');
const Session    = require('../models/Session');
const Assignment = require('../models/Assignment');
const Subject    = require('../models/Subject');
const ApiError    = require('../utils/apiError');
const ApiResponse = require('../utils/apiResponse');
const asyncHandler  = require('../utils/asyncHandler');
const { ROLES }     = require('../utils/roles');

const SECONDS_PER_QUESTION = 45;
const MAX_RESUMES_BEFORE_AUTO_SUBMIT = 2;
// Championship question count tiers (highest first)
const CHAMPIONSHIP_TIERS = [20, 15, 10, 5];

const PRIVATE_FIELDS = [
  'correctAnswer',
  'correctFeedback',
  'wrongFeedback',
  'explanation',
  'hint',
  'hintCost',
  '__v',
];

function toPublicQuestion(question) {
  const safe = question.toObject ? question.toObject() : { ...question };
  PRIVATE_FIELDS.forEach((field) => delete safe[field]);
  if (safe.options instanceof Map) {
    safe.options = Object.fromEntries(safe.options);
  }
  safe.masterId = (safe.parentQuestion || safe._id).toString();
  return safe;
}

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildAnswerSummary(sessionQuestions) {
  return sessionQuestions.map((q) => ({
    selected:     q.selected     || null,
    isCorrect:    q.isCorrect    === undefined ? null : q.isCorrect,
    hintUsed:     Boolean(q.hintUsed),
    answeredAt:   q.answeredAt   || null,
    timeTakenSec: q.timeTakenSec || 0,
  }));
}

/**
 * Compute pickCount for championship mode.
 * Cascades through tiers until a tier ≤ available count is found.
 * Returns null if not enough questions even for the smallest tier.
 */
function computeChampionshipCount(availableCount) {
  for (const tier of CHAMPIONSHIP_TIERS) {
    if (availableCount >= tier) return tier;
  }
  return null;
}

/**
 * Auto-submits a session by marking it completed.
 * Score creation happens via the regular /scores endpoint.
 * Here we just transition status so client can call submit.
 */
async function autoSubmitSession(session) {
  if (session.status === 'completed') return session;
  session.status      = 'completed';
  session.completedAt = new Date();
  await session.save({ validateBeforeSave: false });
  return session;
}

// ════════════════════════════════════════════════════
//  START SESSION
// ════════════════════════════════════════════════════
const startSession = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const {
    language,
    subjectSlug,
    level,
    uiLanguage    = 'en',
    mode          = 'championship',
    questionCount = null,
    assignmentId,
    // 'fresh' = practice mode user clicked "Start Fresh" → discard existing
    forceFresh = false,
  } = req.body;

  const isPrivileged = [ROLES.ADMIN, ROLES.TEACHER].includes(req.user.role);

  // ── Resolve Quiz ───────────────────────────────────────────────
  let quiz;
  let resolvedSubject = null;

  if (subjectSlug) {
    const subject = await Subject.findOne({ slug: subjectSlug, isActive: true });
    if (!subject) throw new ApiError(404, `Subject "${subjectSlug}" not found`);
    if (!subject.linkedQuiz) {
      throw new ApiError(404, `No quiz available for "${subject.name}" yet`);
    }

    quiz = await Quiz.findById(subject.linkedQuiz);
    if (!quiz) throw new ApiError(404, 'Linked quiz not found');

    if (!subject.uiLanguages.includes(uiLanguage)) {
      throw new ApiError(400, `Language "${uiLanguage}" not available for ${subject.name}`);
    }

    resolvedSubject = subject;
  } else {
    quiz = await Quiz.findOne({ language });
    if (!quiz) throw new ApiError(404, `No quiz found for language: ${language}`);
  }

  if (!quiz.isPublished && !isPrivileged) {
    throw new ApiError(404, 'Quiz not found.');
  }

  // ── Resolve assignment settings (if linked) ────────────────────
  let resolvedMaxHints     = quiz.maxHintsPerSession;
  let resolvedMode         = mode === 'practice' ? 'practice' : 'championship';
  let resolvedAssignmentId = null;
  let assignmentModeValue  = null;

  if (assignmentId) {
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) throw new ApiError(404, 'Assignment not found.');
    if (assignment.status !== 'active') {
      throw new ApiError(400, 'This assignment is not currently active.');
    }

    if (!assignment.allowHints) {
      resolvedMaxHints = 0;
    } else if (assignment.customHintsAllowed != null) {
      resolvedMaxHints = assignment.customHintsAllowed;
    }
    assignmentModeValue  = assignment.mode || 'exam';
    resolvedAssignmentId = assignment._id;
  }

  // ── Check for existing active session ──────────────────────────
  let existingSession = await Session.findOne({
    user:   req.user._id,
    quiz:   quiz._id,
    level,
    status: 'active',
  }).sort({ createdAt: -1 });

  // Expire stale sessions
  if (existingSession && existingSession.expiresAt < new Date()) {
    existingSession.status = 'expired';
    await existingSession.save({ validateBeforeSave: false });
    existingSession = null;
  }

  // ── Practice forceFresh: discard existing session ──────────────
  if (existingSession && forceFresh && resolvedMode === 'practice') {
    existingSession.status      = 'abandoned';
    existingSession.completedAt = new Date();
    await existingSession.save({ validateBeforeSave: false });
    existingSession = null;
  }

  // ── Anti-cheat: Championship/Exam auto-submit on 3rd resume ───
  if (
    existingSession &&
    (resolvedMode === 'championship' || assignmentModeValue === 'exam') &&
    existingSession.resumeCount >= MAX_RESUMES_BEFORE_AUTO_SUBMIT
  ) {
    await autoSubmitSession(existingSession);
    return res.status(200).json(
      new ApiResponse(200, {
        sessionId:  existingSession._id,
        autoSubmitted: true,
        message:    'Session auto-submitted after maximum resume attempts',
      }, 'Session was auto-submitted due to too many resume attempts')
    );
  }

  // ── Resume existing session ────────────────────────────────────
  if (existingSession) {
    // Increment resume counter + timestamp
    existingSession.resumeCount  = (existingSession.resumeCount || 0) + 1;
    existingSession.lastResumeAt = new Date();
    await existingSession.save({ validateBeforeSave: false });

    const ids           = existingSession.questions.map((q) => q.question);
    const sessionUiLang = existingSession.uiLanguage || 'en';
    const docs          = await Question.resolveForLanguage(ids, sessionUiLang);

    const docMap = new Map(docs.map((d) => [
      (d.parentQuestion || d._id).toString(),
      d,
    ]));
    const orderedDocs = ids
      .map((id) => docMap.get(id.toString()))
      .filter(Boolean);

    const questions = orderedDocs.map(toPublicQuestion);
    const answers   = buildAnswerSummary(existingSession.questions);

    return res.status(200).json(
      new ApiResponse(200, {
        sessionId:         existingSession._id,
        quizId:            quiz._id,
        language:          quiz.language || null,
        subjectSlug:       subjectSlug || null,
        subjectName:       resolvedSubject?.name || null,
        level:             existingSession.level,
        status:            existingSession.status,
        expiresAt:         existingSession.expiresAt,
        startedAt:         existingSession.startedAt,
        hintsUsed:         existingSession.hintsUsed,
        maxHintsAllowed:   existingSession.maxHintsAllowed,
        maxScore:          existingSession.maxScore,
        score:             existingSession.score,
        correctCount:      existingSession.correctCount,
        uiLanguage:        sessionUiLang,
        mode:              existingSession.mode || 'championship',
        assignmentMode:    existingSession.assignmentMode,
        resumed:           true,
        resumeCount:       existingSession.resumeCount,
        maxResumesAllowed: MAX_RESUMES_BEFORE_AUTO_SUBMIT,
        durationSec:       existingSession.durationSec || 0,
        totalTimeSpentSec: existingSession.totalTimeSpentSec || 0,
        questions,
        answers,
      }, 'Existing active session resumed')
    );
  }

  // ── Fetch master questions (FIX: $ne:true for legacy data) ────
  const availableMasters = await Question.find({
    quiz:          quiz._id,
    level,
    isActive:      true,
    isTranslation: { $ne: true },  // matches false AND missing field
  }).lean();

  if (!availableMasters.length) {
    throw new ApiError(404, `No active questions found for level ${level}`);
  }

  // ── Determine how many questions to pick ───────────────────────
  let pickCount;
  let cascadeNote = null;

  if (resolvedMode === 'practice' && questionCount) {
    // Practice: exact user choice, capped by available
    pickCount = Math.min(questionCount, availableMasters.length);
  } else if (assignmentModeValue) {
    // Assignment: use quiz default
    pickCount = Math.min(quiz.questionsPerLevel, availableMasters.length);
  } else {
    // Championship: cascade tiers (20 → 15 → 10 → 5)
    pickCount = computeChampionshipCount(availableMasters.length);
    if (!pickCount) {
      throw new ApiError(
        400,
        `Not enough questions for Championship mode in level ${level}. ` +
        `At least 5 questions are required (found ${availableMasters.length}). ` +
        `Try Practice mode or another level.`
      );
    }
    if (pickCount < 20 && availableMasters.length >= 5) {
      cascadeNote = `Level has ${availableMasters.length} questions — ` +
                    `running Championship with ${pickCount} questions.`;
    }
  }

  // ── Shuffle + pick masters ─────────────────────────────────────
  const pickedMasters = shuffle(availableMasters).slice(0, pickCount);
  const masterIds     = pickedMasters.map((q) => q._id);

  // ── Resolve language version ───────────────────────────────────
  const resolvedDocs = await Question.resolveForLanguage(masterIds, uiLanguage);

  const docMap = new Map(resolvedDocs.map((d) => [
    (d.parentQuestion || d._id).toString(),
    d,
  ]));

  const orderedQuestions = masterIds
    .map((id) => docMap.get(id.toString()))
    .filter(Boolean);

  const maxScore = pickedMasters.reduce((sum, q) => sum + (q.points || 0), 0);
  const durationSec = pickCount * SECONDS_PER_QUESTION;

  // ── Create session ─────────────────────────────────────────────
  const session = await Session.create({
    user:  req.user._id,
    quiz:  quiz._id,
    level,
    questions: masterIds.map((id) => ({
      question:     id,
      selected:     null,
      isCorrect:    null,
      hintUsed:     false,
      answeredAt:   null,
      timeTakenSec: 0,
    })),
    hintsUsed:         0,
    maxHintsAllowed:   resolvedMaxHints,
    status:            'active',
    score:             0,
    maxScore,
    correctCount:      0,
    uiLanguage,
    mode:              resolvedMode,
    assignmentId:      resolvedAssignmentId,
    assignmentMode:    resolvedAssignmentId ? assignmentModeValue : null,
    durationSec,
    totalTimeSpentSec: 0,
    resumeCount:       0,
    lastResumeAt:      null,
  });

  const answers = buildAnswerSummary(session.questions);

  res.status(201).json(
    new ApiResponse(201, {
      sessionId:         session._id,
      quizId:            quiz._id,
      language:          quiz.language || null,
      subjectSlug:       subjectSlug || null,
      subjectName:       resolvedSubject?.name || null,
      level,
      status:            session.status,
      expiresAt:         session.expiresAt,
      startedAt:         session.startedAt,
      hintsUsed:         session.hintsUsed,
      maxHintsAllowed:   session.maxHintsAllowed,
      maxScore:          session.maxScore,
      score:             session.score,
      correctCount:      session.correctCount,
      uiLanguage:        session.uiLanguage,
      mode:              session.mode,
      assignmentMode:    session.assignmentMode,
      resumed:           false,
      resumeCount:       0,
      maxResumesAllowed: MAX_RESUMES_BEFORE_AUTO_SUBMIT,
      durationSec:       session.durationSec,
      totalTimeSpentSec: 0,
      cascadeNote,
      questions:         orderedQuestions.map(toPublicQuestion),
      answers,
    }, 'Session started successfully')
  );
});

// ════════════════════════════════════════════════════
//  CHECK ACTIVE SESSION (peek without consuming resume count)
//  Used by QuizList to show "Resume / Start Fresh" modal
// ════════════════════════════════════════════════════
const checkActiveSession = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const { language, subjectSlug, level } = req.body;

  let quiz;
  if (subjectSlug) {
    const subject = await Subject.findOne({ slug: subjectSlug, isActive: true });
    if (!subject?.linkedQuiz) {
      return res.status(200).json(new ApiResponse(200, { hasActive: false }, 'No active session'));
    }
    quiz = await Quiz.findById(subject.linkedQuiz);
  } else {
    quiz = await Quiz.findOne({ language });
  }

  if (!quiz) {
    return res.status(200).json(new ApiResponse(200, { hasActive: false }, 'No active session'));
  }

  const existing = await Session.findOne({
    user:   req.user._id,
    quiz:   quiz._id,
    level:  Number(level),
    status: 'active',
  })
    .select('_id mode questions answeredCount resumeCount durationSec totalTimeSpentSec uiLanguage createdAt')
    .sort({ createdAt: -1 })
    .lean();

  if (!existing || existing.expiresAt < new Date()) {
    return res.status(200).json(new ApiResponse(200, { hasActive: false }, 'No active session'));
  }

  // Need to fetch questions for counting (lean above doesn't include subdoc fields well)
  const fullSession = await Session.findById(existing._id).select('questions').lean();
  const totalQuestions = fullSession.questions.length;
  const answeredCount  = fullSession.questions.filter((q) => q.answeredAt).length;

  res.status(200).json(
    new ApiResponse(200, {
      hasActive:          true,
      sessionId:          existing._id,
      mode:               existing.mode || 'championship',
      uiLanguage:         existing.uiLanguage || 'en',
      totalQuestions,
      answeredCount,
      resumeCount:        existing.resumeCount || 0,
      maxResumesAllowed:  MAX_RESUMES_BEFORE_AUTO_SUBMIT,
      durationSec:        existing.durationSec || 0,
      totalTimeSpentSec:  existing.totalTimeSpentSec || 0,
      createdAt:          existing.createdAt,
    }, 'Active session found')
  );
});

// ════════════════════════════════════════════════════
//  DISCARD SESSION (for practice "Start Fresh")
// ════════════════════════════════════════════════════
const discardSession = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const { sessionId } = req.params;

  const session = await Session.findOne({
    _id:    sessionId,
    user:   req.user._id,
    status: 'active',
  });

  if (!session) throw new ApiError(404, 'Active session not found.');

  // Only practice mode sessions can be discarded
  // Championship sessions must be completed or auto-submitted
  if (session.mode !== 'practice') {
    throw new ApiError(
      403,
      'Championship sessions cannot be discarded. Resume to continue or wait for auto-submit.'
    );
  }

  session.status      = 'abandoned';
  session.completedAt = new Date();
  await session.save({ validateBeforeSave: false });

  res.status(200).json(
    new ApiResponse(200, { sessionId: session._id, status: 'abandoned' }, 'Session discarded')
  );
});

// ════════════════════════════════════════════════════
//  GET SESSION
// ════════════════════════════════════════════════════
const getSession = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const session = await Session.findOne({
    _id:  req.params.sessionId,
    user: req.user._id,
  }).lean();

  if (!session) throw new ApiError(404, 'Session not found.');

  const ids = session.questions.map((q) => q.question);
  const sessionUiLang = session.uiLanguage || 'en';
  const docs = await Question.resolveForLanguage(ids, sessionUiLang);

  const docMap = new Map(docs.map((d) => [
    (d.parentQuestion || d._id).toString(),
    d,
  ]));
  const orderedDocs = ids.map((id) => docMap.get(id.toString())).filter(Boolean);
  const questions   = orderedDocs.map(toPublicQuestion);

  res.status(200).json(
    new ApiResponse(200, {
      sessionId:         session._id,
      quizId:            session.quiz,
      level:             session.level,
      status:            session.status,
      startedAt:         session.startedAt,
      completedAt:       session.completedAt,
      expiresAt:         session.expiresAt,
      hintsUsed:         session.hintsUsed,
      maxHintsAllowed:   session.maxHintsAllowed,
      score:             session.score,
      maxScore:          session.maxScore,
      correctCount:      session.correctCount,
      uiLanguage:        sessionUiLang,
      mode:              session.mode || 'championship',
      assignmentMode:    session.assignmentMode,
      resumeCount:       session.resumeCount || 0,
      maxResumesAllowed: MAX_RESUMES_BEFORE_AUTO_SUBMIT,
      durationSec:       session.durationSec || 0,
      totalTimeSpentSec: session.totalTimeSpentSec || 0,
      questions,
      answers:           buildAnswerSummary(session.questions),
    }, 'Session retrieved')
  );
});

// ════════════════════════════════════════════════════
//  ABANDON SESSION
// ════════════════════════════════════════════════════
const abandonSession = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const session = await Session.findOne({
    _id:    req.params.sessionId,
    user:   req.user._id,
    status: 'active',
  });

  if (!session) throw new ApiError(404, 'Active session not found.');

  if (session.expiresAt < new Date()) {
    session.status = 'expired';
    await session.save({ validateBeforeSave: false });
    throw new ApiError(410, 'Session has already expired.');
  }

  session.status      = 'abandoned';
  session.completedAt = new Date();
  await session.save({ validateBeforeSave: false });

  res.status(200).json(
    new ApiResponse(200, {
      sessionId: session._id,
      status:    session.status,
    }, 'Session abandoned')
  );
});

module.exports = {
  startSession,
  checkActiveSession,
  discardSession,
  getSession,
  abandonSession,
};