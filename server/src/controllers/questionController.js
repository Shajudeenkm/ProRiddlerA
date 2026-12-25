// server/src/controllers/questionController.js
//
// v12 additions:
//   • searchQuestions  — global search across ALL questions (title + text + tags)
//                        used by assignment picker cross-subject search
//   • reportQuestion   — teacher reports a question to admin
//   • getMyReports     — teacher sees their own submitted reports

'use strict';

const Question       = require('../models/Question');
const Quiz           = require('../models/Quiz');
const Subject        = require('../models/Subject');
const Session        = require('../models/Session');
const QuestionReport = require('../models/QuestionReport');
const ApiError       = require('../utils/apiError');
const ApiResponse    = require('../utils/apiResponse');
const asyncHandler       = require('../utils/asyncHandler');
const { sanitizeQuery }  = require('../middleware/sanitizeInput');
const { ROLES }          = require('../utils/roles');

// ─── Duplicate detection helpers (unchanged) ─────────────────────────────────

const STOPPHRASES = new Set([
  'what','is','the','output','of','following','code','this','that','will',
  'be','print','printed','show','displayed','prints','outputs','returns',
  'when','run','executed','executes','program','script','snippet',
  'below','above','given','does','do','which','choose',
  'select','answer','correct','from','options','option','it','its','a','an',
  'are','has','have','to','evaluate','result',
]);

function normalizeForScoring(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPPHRASES.has(w));
}

function normalizeForDisplay(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function tokenizeCode(code) {
  if (!code) return [];
  const tokens = String(code).match(
    /[a-zA-Z_][a-zA-Z0-9_.]*|\d+(?:\.\d+)?|===|!==|==|!=|<=|>=|=>|->|<<|>>|&&|\|\||\*\*|"[^"]*"|'[^']*'|`[^`]*`|[+\-*/%=<>!&|^~?:]/g
  );
  return tokens || [];
}

function jaccardSimilarity(textA, textB) {
  const setA = new Set(normalizeForScoring(textA));
  const setB = new Set(normalizeForScoring(textB));
  if (setA.size === 0 || setB.size === 0) return 0;
  const intersection = new Set([...setA].filter((w) => setB.has(w)));
  const union        = new Set([...setA, ...setB]);
  return intersection.size / union.size;
}

function jaccardSimilarityCode(codeA, codeB) {
  const tokensA = new Set(tokenizeCode(codeA));
  const tokensB = new Set(tokenizeCode(codeB));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  const intersection = new Set([...tokensA].filter((t) => tokensB.has(t)));
  const union        = new Set([...tokensA, ...tokensB]);
  return intersection.size / union.size;
}

function getMatchedWords(textA, textB) {
  const setA   = new Set(normalizeForDisplay(textA));
  const setB   = new Set(normalizeForDisplay(textB));
  const common = [...setA].filter((w) => setB.has(w));
  return common.sort((a, b) => b.length - a.length).slice(0, 30);
}

function getMatchedCodeTokens(codeA, codeB) {
  if (!codeA || !codeB) return [];
  const setA       = new Set(tokenizeCode(codeA));
  const setB       = new Set(tokenizeCode(codeB));
  const common     = [...setA].filter((t) => setB.has(t));
  const meaningful = common.filter((t) => t.length >= 2 || /[a-zA-Z0-9]/.test(t));
  return meaningful.sort((a, b) => b.length - a.length).slice(0, 30);
}

function getMatchedCodeLines(codeA, codeB) {
  if (!codeA || !codeB) return [];
  const linesA = String(codeA).split('\n').map((l) => l.trim()).filter(Boolean);
  const linesB = new Set(String(codeB).split('\n').map((l) => l.trim()).filter(Boolean));
  return [...new Set(linesA.filter((l) => linesB.has(l)))].slice(0, 20);
}

function isIdenticalCode(codeA, codeB) {
  if (!codeA || !codeB) return false;
  const normA = String(codeA).replace(/\s+/g, ' ').trim();
  const normB = String(codeB).replace(/\s+/g, ' ').trim();
  return normA.length === normB.length && normA === normB;
}

function computeSimilarity(a, b) {
  const textSim  = jaccardSimilarity(a.questionText, b.questionText);
  const aHasCode = Boolean(a.codeSnippet && a.codeSnippet.trim());
  const bHasCode = Boolean(b.codeSnippet && b.codeSnippet.trim());

  if (!aHasCode && !bHasCode) return textSim;
  if (aHasCode !== bHasCode)  return textSim * 0.5;
  if (isIdenticalCode(a.codeSnippet, b.codeSnippet)) return 1.0;

  const codeSim = jaccardSimilarityCode(a.codeSnippet, b.codeSnippet);
  if (codeSim < 0.3) return Math.max(textSim * 0.3, codeSim * 0.5);
  if (codeSim < 0.7) return (textSim * 0.4) + (codeSim * 0.6);
  return (textSim * 0.5) + (codeSim * 0.5);
}

function isAutoTitle(title) {
  return /^question\s+\d+$/i.test(String(title || '').trim());
}

const SIMILARITY_THRESHOLD = 0.6;

async function findSimilarQuestions(quizId, level, candidate, excludeId = null) {
  const filter = { quiz: quizId, level, isActive: true };
  if (excludeId) filter._id = { $ne: excludeId };

  const docs = await Question.find(filter)
    .select('_id title questionText codeSnippet')
    .lean();

  const results = [];

  for (const doc of docs) {
    if (
      !isAutoTitle(candidate.title) &&
      !isAutoTitle(doc.title) &&
      String(candidate.title).trim().toLowerCase() === String(doc.title).trim().toLowerCase()
    ) {
      results.push({
        _id:           doc._id,
        title:         doc.title,
        questionText:  doc.questionText,
        similarity:    1.0,
        reason:        'identical title',
        matchedWords:  [],
        matchedCode:   [],
        matchedTokens: [],
      });
      continue;
    }

    const similarity = computeSimilarity(candidate, doc);
    if (similarity >= SIMILARITY_THRESHOLD) {
      results.push({
        _id:           doc._id,
        title:         doc.title,
        questionText:  doc.questionText,
        similarity,
        reason:        similarity === 1.0 ? 'identical code' : 'content similar',
        matchedWords:  getMatchedWords(candidate.questionText, doc.questionText),
        matchedCode:   getMatchedCodeLines(candidate.codeSnippet, doc.codeSnippet),
        matchedTokens: getMatchedCodeTokens(candidate.codeSnippet, doc.codeSnippet),
      });
    }
  }

  return results.sort((a, b) => b.similarity - a.similarity).slice(0, 3);
}

// ─── Shared helpers ───────────────────────────────────────────────────────────
const PUBLIC_STRIP  = ['correctAnswer','correctFeedback','wrongFeedback','explanation','hint','hintCost'];
const STUDENT_STRIP = [...PUBLIC_STRIP];
const ADMIN_STRIP   = [];

function stripFields(obj, fields) {
  const safe = { ...obj };
  fields.forEach((f) => delete safe[f]);
  return safe;
}

function canModify(reqUser, question) {
  if (reqUser.role === ROLES.ADMIN) return true;
  return question.createdBy.toString() === reqUser._id.toString();
}

async function resolveSession(sessionId, userId, questionId) {
  const session = await Session.findOne({ _id: sessionId, user: userId, status: 'active' });
  if (!session) throw new ApiError(404, 'Active session not found. Start a new quiz session.');

  if (session.expiresAt < new Date()) {
    session.status = 'expired';
    await session.save({ validateBeforeSave: false });
    throw new ApiError(410, 'Session has expired. Please start a new quiz.');
  }

  const inSession = session.questions.some(
    (q) => q.question.toString() === questionId.toString()
  );
  if (!inSession) throw new ApiError(403, 'This question does not belong to your active session.');

  return session;
}

// ─── BILINGUAL FEEDBACK RESOLVER ──────────────────────────────────────────────
async function resolveLocalizedFeedback(masterQuestion, uiLanguage) {
  if (uiLanguage !== 'ml') {
    return {
      correctFeedback: masterQuestion.correctFeedback,
      wrongFeedback:   masterQuestion.wrongFeedback,
      hint:            masterQuestion.hint,
      explanation:     masterQuestion.explanation,
    };
  }

  const translation = await Question.findOne({
    parentQuestion: masterQuestion._id,
    isTranslation:  true,
    uiLanguage:     'ml',
    isActive:       true,
  }).select('correctFeedback wrongFeedback hint explanation').lean();

  if (!translation) {
    return {
      correctFeedback: masterQuestion.correctFeedback,
      wrongFeedback:   masterQuestion.wrongFeedback,
      hint:            masterQuestion.hint,
      explanation:     masterQuestion.explanation,
    };
  }

  return {
    correctFeedback: translation.correctFeedback || masterQuestion.correctFeedback,
    wrongFeedback:   translation.wrongFeedback   || masterQuestion.wrongFeedback,
    hint:            translation.hint            || masterQuestion.hint,
    explanation:     translation.explanation     || masterQuestion.explanation,
  };
}

// ════════════════════════════════════════════════════
//  GET QUESTIONS BY LEVEL
// ════════════════════════════════════════════════════
const getQuestionsByLevel = asyncHandler(async (req, res) => {
  const { language, level } = req.params;
  const isPrivileged = req.user && [ROLES.ADMIN, ROLES.TEACHER].includes(req.user.role);

  const rawQuery         = req.validatedQuery || {};
  const safeQuery        = sanitizeQuery(rawQuery);
  const isActiveFilter   = safeQuery.isActive !== undefined ? safeQuery.isActive : true;
  const difficultyFilter = safeQuery.difficulty || null;

  const quiz = await Quiz.findOne({ language }).lean();
  if (!quiz) throw new ApiError(404, `No quiz found for language: ${language}`);
  if (!quiz.isPublished && !isPrivileged) throw new ApiError(404, 'Quiz not found.');

  const filter = { quiz: quiz._id, level: Number(level), isActive: isActiveFilter };
  if (difficultyFilter) filter.difficulty = difficultyFilter;

  const questions = await Question.find(filter).sort({ order: 1, createdAt: 1 }).lean();
  if (!questions.length) throw new ApiError(404, `No questions found for ${language} level ${level}`);

  const fields = isPrivileged ? ADMIN_STRIP : STUDENT_STRIP;
  const safe   = questions.map((q) => stripFields(q, fields));

  res.status(200).json(
    new ApiResponse(200, { questions: safe, count: safe.length }, 'Questions retrieved')
  );
});

// ════════════════════════════════════════════════════
//  GET QUESTION BY ID
// ════════════════════════════════════════════════════
const getQuestionById = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const question = await Question.findById(req.params.id)
    .populate('quiz', 'language displayName subject')
    .lean();
  if (!question) throw new ApiError(404, 'Question not found.');

  const isPrivileged = [ROLES.ADMIN, ROLES.TEACHER].includes(req.user.role);
  const safe = stripFields(question, isPrivileged ? ADMIN_STRIP : STUDENT_STRIP);

  // Attach subject info if quiz has one
  let subjectInfo = null;
  if (question.quiz?.subject) {
    subjectInfo = await Subject.findById(question.quiz.subject)
      .select('name slug category')
      .lean();
  }

  res.status(200).json(
    new ApiResponse(200, { question: safe, subject: subjectInfo }, 'Question retrieved')
  );
});

// ════════════════════════════════════════════════════
//  v12: SEARCH QUESTIONS (global — all questions in DB)
//  Used by assignment picker cross-subject search
//  Returns masters only (no translation docs)
// ════════════════════════════════════════════════════
const searchQuestions = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const q          = sanitizeQuery(req.validatedQuery || {});
  const searchTerm = q.q || '';
  const page       = q.page  || 1;
  const limit      = Math.min(q.limit || 20, 100);
  const skip       = (page - 1) * limit;

  // Build filter
  const filter = {
    isActive:      true,
    isTranslation: { $ne: true },  // masters only
  };

  if (q.difficulty && q.difficulty !== 'all') {
    filter.difficulty = q.difficulty;
  }
  if (q.level) {
    filter.level = Number(q.level);
  }
  if (q.quizId) {
    filter.quiz = q.quizId;
  }

  // Text search: title + questionText + tags
  // Uses regex (no text index required — keeps it simple)
  // Sanitized by existing middleware before reaching here
  const escaped = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex   = new RegExp(escaped, 'i');

  filter.$or = [
    { title:        regex },
    { questionText: regex },
    { tags:         regex },
  ];

  const [questions, total] = await Promise.all([
    Question.find(filter)
      .select('_id title questionText codeSnippet difficulty points timeLimit tags level quiz isPublic createdBy')
      .populate('quiz', 'language displayName subject')
      .sort({ level: 1, order: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Question.countDocuments(filter),
  ]);

  // Resolve subject names for display
  const subjectIds = [...new Set(
    questions
      .map((q) => q.quiz?.subject?.toString())
      .filter(Boolean)
  )];

  const subjects = subjectIds.length
    ? await Subject.find({ _id: { $in: subjectIds } }).select('_id name slug category').lean()
    : [];

  const subjectMap = new Map(subjects.map((s) => [s._id.toString(), s]));

  // Tag each question with source + subject info
  const adminUsers = await require('../models/User')
    .find({ role: ROLES.ADMIN }).select('_id').lean();
  const adminIdSet = new Set(adminUsers.map((u) => u._id.toString()));

  const enriched = questions.map((question) => {
    const subjectId = question.quiz?.subject?.toString();
    const subject   = subjectId ? subjectMap.get(subjectId) : null;

    let source = 'public';
    if (adminIdSet.has(question.createdBy?.toString())) source = 'admin';
    else if (question.createdBy?.toString() === req.user._id.toString()) source = 'mine';

    // Strip private fields for non-privileged
    const isPrivileged = [ROLES.ADMIN, ROLES.TEACHER].includes(req.user.role);
    const safe = stripFields(question, isPrivileged ? ADMIN_STRIP : STUDENT_STRIP);

    return {
      ...safe,
      source,
      subject: subject ? { name: subject.name, slug: subject.slug, category: subject.category } : null,
    };
  });

  res.status(200).json(
    new ApiResponse(200, {
      questions: enriched,
      count:     enriched.length,
      total,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    }, `Found ${total} question(s) matching "${searchTerm}"`)
  );
});

// ════════════════════════════════════════════════════
//  CREATE QUESTION
// ════════════════════════════════════════════════════
const createQuestion = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const { quiz: quizId, options, correctAnswer } = req.body;

  const quiz = await Quiz.findById(quizId);
  if (!quiz) throw new ApiError(404, 'Quiz not found.');

  if (!options[correctAnswer]) {
    throw new ApiError(400, `correctAnswer '${correctAnswer}' is not a key in the provided options.`);
  }

  const question = await Question.create({
    ...req.body,
    createdBy: req.user._id,
    isActive:  true,
  });

  await Quiz.findByIdAndUpdate(quizId, { $inc: { totalQuestions: 1 } });

  res.status(201).json(new ApiResponse(201, { question }, 'Question created successfully'));
});

// ════════════════════════════════════════════════════
//  UPDATE QUESTION
// ════════════════════════════════════════════════════
const updateQuestion = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const question = await Question.findById(req.params.id);
  if (!question) throw new ApiError(404, 'Question not found.');
  if (!canModify(req.user, question)) {
    throw new ApiError(403, 'You do not have permission to edit this question.');
  }

  const optionsAsObj     = req.body.options ? req.body.options : Object.fromEntries(question.options);
  const newCorrectAnswer = req.body.correctAnswer || question.correctAnswer;
  if (!optionsAsObj[newCorrectAnswer]) {
    throw new ApiError(400, `correctAnswer '${newCorrectAnswer}' must be a key in the options object.`);
  }

  Object.assign(question, req.body, { updatedBy: req.user._id });
  await question.save();

  res.status(200).json(new ApiResponse(200, { question }, 'Question updated successfully'));
});

// ════════════════════════════════════════════════════
//  DELETE QUESTION
// ════════════════════════════════════════════════════
const deleteQuestion = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const question = await Question.findById(req.params.id);
  if (!question) throw new ApiError(404, 'Question not found.');
  if (!canModify(req.user, question)) {
    throw new ApiError(403, 'You do not have permission to delete this question.');
  }

  question.isActive  = false;
  question.updatedBy = req.user._id;
  await question.save({ validateBeforeSave: false });

  await Quiz.findByIdAndUpdate(question.quiz, { $inc: { totalQuestions: -1 } });

  res.status(200).json(new ApiResponse(200, null, 'Question deactivated successfully'));
});

// ════════════════════════════════════════════════════
//  REORDER QUESTIONS
// ════════════════════════════════════════════════════
const reorderQuestions = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const { items } = req.body;
  const results = await Promise.all(
    items.map(({ id, order }) =>
      Question.findByIdAndUpdate(id, { order, updatedBy: req.user._id }, { new: true })
    )
  );

  const notFound = items.filter((_, i) => !results[i]);
  if (notFound.length) {
    throw new ApiError(404, `${notFound.length} question(s) not found during reorder.`);
  }

  res.status(200).json(
    new ApiResponse(200, { updated: results.length }, `${results.length} questions reordered`)
  );
});

// ════════════════════════════════════════════════════
//  USE HINT (bilingual-aware)
// ════════════════════════════════════════════════════
const useHint = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const { sessionId } = req.body;
  const questionId    = req.params.id;

  const question = await Question.findById(questionId);
  if (!question || !question.isActive) throw new ApiError(404, 'Question not found.');
  if (!question.hint) throw new ApiError(404, 'No hint available for this question.');

  const session = await resolveSession(sessionId, req.user._id, questionId);

  if (session.hintsUsed >= session.maxHintsAllowed) {
    throw new ApiError(403, `No hints remaining. You have used all ${session.maxHintsAllowed} hints.`);
  }

  const answerSubdoc = session.questions.find(
    (q) => q.question.toString() === questionId.toString()
  );
  if (answerSubdoc.hintUsed) throw new ApiError(409, 'Hint already used for this question.');

  answerSubdoc.hintUsed = true;
  session.hintsUsed    += 1;
  session.score        -= question.hintCost;

  await session.save({ validateBeforeSave: false });

  const sessionUiLang = session.uiLanguage || 'en';
  const localized     = await resolveLocalizedFeedback(question, sessionUiLang);

  res.status(200).json(
    new ApiResponse(200, {
      hint:      localized.hint,
      hintCost:  question.hintCost,
      hintsUsed: session.hintsUsed,
      hintsLeft: session.maxHintsAllowed - session.hintsUsed,
    }, 'Hint revealed')
  );
});

// ════════════════════════════════════════════════════
//  VERIFY ANSWER (bilingual + timer-aware)
// ════════════════════════════════════════════════════
const verifyAnswer = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const questionId                             = req.params.id;
  const { sessionId, selected, timeTakenSec }  = req.body;

  const question = await Question.findById(questionId);
  if (!question || !question.isActive) throw new ApiError(404, 'Question not found.');

  const session = await resolveSession(sessionId, req.user._id, questionId);

  const answerSubdoc = session.questions.find(
    (q) => q.question.toString() === questionId.toString()
  );
  if (answerSubdoc.answeredAt) {
    throw new ApiError(409, 'You have already answered this question.');
  }

  const optionsObj = Object.fromEntries(question.options);
  if (!optionsObj[selected]) {
    throw new ApiError(400, `'${selected}' is not a valid option.`);
  }

  const isCorrect = selected.toLowerCase() === question.correctAnswer.toLowerCase();

  const rawTime    = Number(timeTakenSec) || 0;
  const duration   = session.durationSec || 0;
  const spentSoFar = session.totalTimeSpentSec || 0;
  const remaining  = Math.max(0, duration - spentSoFar);
  const cappedTime = duration > 0 ? Math.min(rawTime, remaining) : rawTime;

  answerSubdoc.selected     = selected;
  answerSubdoc.isCorrect    = isCorrect;
  answerSubdoc.answeredAt   = new Date();
  answerSubdoc.timeTakenSec = cappedTime;

  if (isCorrect) {
    session.score        += question.points;
    session.correctCount += 1;
  }

  session.totalTimeSpentSec = (session.totalTimeSpentSec || 0) + cappedTime;

  const allAnswered = session.questions.every((q) => q.answeredAt !== null);
  const timeExpired = duration > 0 && session.totalTimeSpentSec >= duration;

  if (allAnswered || timeExpired) {
    session.status      = 'completed';
    session.completedAt = new Date();
  }

  await session.save({ validateBeforeSave: false });

  const sessionUiLang = session.uiLanguage || 'en';
  const localized     = await resolveLocalizedFeedback(question, sessionUiLang);

  const isExamMode = session.assignmentMode === 'exam';
  const isPractice = session.assignmentMode === 'practice';
  const isFreePlay = session.assignmentMode === null;

  const feedbackText    = (isPractice || isFreePlay) ? (isCorrect ? localized.correctFeedback : localized.wrongFeedback) : null;
  const explanationText = isPractice ? (localized.explanation || null) : null;
  const correctAnswerExposed = isExamMode ? null : question.correctAnswer;

  const responsePayload = {
    isCorrect,
    feedback:          feedbackText,
    explanation:       explanationText,
    correctAnswer:     correctAnswerExposed,
    sessionScore:      session.score,
    correctCount:      session.correctCount,
    questionsLeft:     session.questions.filter((q) => !q.answeredAt).length,
    sessionComplete:   allAnswered || timeExpired,
    timeExpired,
    assignmentMode:    session.assignmentMode,
    totalTimeSpentSec: session.totalTimeSpentSec,
    durationSec:       session.durationSec || 0,
  };

  if (allAnswered || timeExpired) {
    const percentage = session.maxScore > 0
      ? Math.round((session.score / session.maxScore) * 100) : 0;

    responsePayload.summary = {
      score:        session.score,
      maxScore:     session.maxScore,
      correctCount: session.correctCount,
      totalCount:   session.questions.length,
      hintsUsed:    session.hintsUsed,
      percentage,
    };

    if (isExamMode) {
      const questionIds  = session.questions.map((q) => q.question);
      const questionDocs = await Question.find({ _id: { $in: questionIds } })
        .select('correctAnswer correctFeedback wrongFeedback explanation hint')
        .lean();

      const qMap = new Map(questionDocs.map((q) => [q._id.toString(), q]));

      const reviewEntries = await Promise.all(
        session.questions.map(async (entry) => {
          const qDoc = qMap.get(entry.question.toString());
          if (!qDoc) return {
            question: entry.question, selected: entry.selected,
            isCorrect: entry.isCorrect, correctAnswer: null,
            correctFeedback: null, wrongFeedback: null, explanation: null,
          };
          const loc = await resolveLocalizedFeedback(qDoc, sessionUiLang);
          return {
            question:        entry.question,
            selected:        entry.selected,
            isCorrect:       entry.isCorrect,
            correctAnswer:   qDoc.correctAnswer,
            correctFeedback: loc.correctFeedback,
            wrongFeedback:   loc.wrongFeedback,
            explanation:     loc.explanation,
          };
        })
      );

      responsePayload.examReview = reviewEntries;
    }
  }

  res.status(200).json(
    new ApiResponse(
      200,
      responsePayload,
      isCorrect ? 'Correct!' : (isExamMode ? 'Answer recorded' : 'Incorrect')
    )
  );
});

// ════════════════════════════════════════════════════
//  CHECK DUPLICATE
// ════════════════════════════════════════════════════
const checkDuplicate = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated.');

  const { quizId, level, questionText, codeSnippet, title, excludeId } = req.body;
  if (!quizId || !level || !questionText) {
    throw new ApiError(400, 'quizId, level, and questionText are required');
  }

  const similar = await findSimilarQuestions(
    quizId,
    Number(level),
    { questionText, codeSnippet: codeSnippet || '', title: title || '' },
    excludeId || null
  );

  res.status(200).json(
    new ApiResponse(200, { similar, count: similar.length }, 'Duplicate check complete')
  );
});

// ════════════════════════════════════════════════════
//  SCAN DUPLICATES
// ════════════════════════════════════════════════════
const scanDuplicates = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated.');

  const { quizId, level } = req.body;
  if (!quizId || !level) throw new ApiError(400, 'quizId and level are required');

  const questions = await Question.find({
    quiz: quizId, level: Number(level), isActive: true,
  })
    .select('_id title questionText codeSnippet options correctAnswer difficulty hint points')
    .lean();

  const pairs = [];

  for (let i = 0; i < questions.length; i++) {
    for (let j = i + 1; j < questions.length; j++) {
      const a = questions[i];
      const b = questions[j];

      const titleMatch =
        !isAutoTitle(a.title) &&
        !isAutoTitle(b.title) &&
        String(a.title).trim().toLowerCase() === String(b.title).trim().toLowerCase();

      const similarity = titleMatch ? 1.0 : computeSimilarity(a, b);
      const reason     = titleMatch ? 'identical title'
                       : similarity === 1.0 ? 'identical code' : 'content similar';

      if (similarity >= SIMILARITY_THRESHOLD) {
        pairs.push({
          similarity:    Math.round(similarity * 100),
          reason,
          matchedWords:  getMatchedWords(a.questionText, b.questionText),
          matchedCode:   getMatchedCodeLines(a.codeSnippet, b.codeSnippet),
          matchedTokens: getMatchedCodeTokens(a.codeSnippet, b.codeSnippet),
          questionA:     a,
          questionB:     b,
        });
      }
    }
  }

  pairs.sort((p, q) => q.similarity - p.similarity);

  res.status(200).json(
    new ApiResponse(200, { pairs, count: pairs.length },
      pairs.length === 0 ? 'No duplicate pairs found'
        : `${pairs.length} potential duplicate pair(s) found`)
  );
});

// ════════════════════════════════════════════════════
//  v12: REPORT QUESTION
//  Teacher reports any question to admin
//  sanitizeInput middleware already sanitized req.body
// ════════════════════════════════════════════════════
const reportQuestion = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const questionId              = req.params.id;
  const { category, description } = req.body;

  const question = await Question.findById(questionId).select('_id title isActive').lean();
  if (!question) throw new ApiError(404, 'Question not found.');
  if (!question.isActive) throw new ApiError(400, 'Cannot report an inactive question.');

  // Check for existing pending report from this teacher for this question
  const existing = await QuestionReport.findOne({
    question:   questionId,
    reportedBy: req.user._id,
    status:     'pending',
  });
  if (existing) {
    throw new ApiError(409, 'You already have a pending report for this question. Wait for admin review.');
  }

  const report = await QuestionReport.create({
    question:    questionId,
    reportedBy:  req.user._id,
    category,
    description, // already sanitized by sanitizeInput middleware
    status:      'pending',
  });

  res.status(201).json(
    new ApiResponse(201, {
      reportId:    report._id,
      questionId,
      category,
      status:      'pending',
    }, 'Report submitted. Admin will review it shortly.')
  );
});

// ════════════════════════════════════════════════════
//  v12: GET MY REPORTS
//  Teacher sees all reports they have submitted
// ════════════════════════════════════════════════════
const getMyReports = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const reports = await QuestionReport.find({ reportedBy: req.user._id })
    .populate('question', 'title questionText quiz level')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json(
    new ApiResponse(200, { reports, count: reports.length }, 'Your reports retrieved')
  );
});

// ════════════════════════════════════════════════════
//  EXPORTS
// ════════════════════════════════════════════════════
module.exports = {
  getQuestionsByLevel,
  getQuestionById,
  searchQuestions,       // v12
  createQuestion,
  updateQuestion,
  deleteQuestion,
  reorderQuestions,
  useHint,
  verifyAnswer,
  checkDuplicate,
  scanDuplicates,
  reportQuestion,        // v12
  getMyReports,          // v12
};