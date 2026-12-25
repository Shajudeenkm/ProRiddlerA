// server/src/controllers/scoreController.js
//
// v10 updates:
//   • Subject-based quiz support (language XOR subject)
//   • submitScore returns full `review` array for Result page analysis
//   • Review is bilingual-aware (returns ML if session.uiLanguage === 'ml')
//
// v12 updates:
//   • getSubjectLeaderboard — per-attempt leaderboard filtered by subjectSlug
//   • getSubjectLeaderboardAggregate — best-per-level combined per user for a subject

'use strict';

const Quiz     = require('../models/Quiz');
const Question = require('../models/Question');
const Session  = require('../models/Session');
const Score    = require('../models/Score');
const Subject  = require('../models/Subject');
const ApiError    = require('../utils/apiError');
const ApiResponse = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

/* ─────────────────────────────────────────────────────────── */
/* Build review payload (for Result page analysis)            */
/* Bilingual-aware: returns ML if session.uiLanguage === 'ml' */
/* ─────────────────────────────────────────────────────────── */
async function buildReviewPayload(session, answers) {
  const questionIds   = session.questions.map((q) => q.question);
  const sessionUiLang = session.uiLanguage || 'en';

  // Fetch English masters with all fields needed for review
  const masters = await Question.find({ _id: { $in: questionIds } })
    .select('questionText options correctAnswer correctFeedback wrongFeedback explanation codeSnippet')
    .lean();

  const masterMap = new Map(masters.map((q) => [q._id.toString(), q]));

  // Fetch Malayalam translations if needed
  let translationMap = new Map();
  if (sessionUiLang === 'ml') {
    const translations = await Question.find({
      parentQuestion: { $in: questionIds },
      isTranslation:  true,
      uiLanguage:     'ml',
    })
      .select('parentQuestion questionText options correctFeedback wrongFeedback explanation')
      .lean();

    translationMap = new Map(
      translations.map((t) => [t.parentQuestion.toString(), t])
    );
  }

  // Build per-question review entries
  return answers.map((ans, i) => {
    const masterDoc = masterMap.get(ans.question.toString());
    if (!masterDoc) return null;

    const trans = translationMap.get(ans.question.toString());

    // Use ML version if available, English fallback
    const questionText = trans?.questionText || masterDoc.questionText;

    const options = (() => {
      const opts = trans?.options || masterDoc.options;
      if (!opts) return {};
      if (opts instanceof Map) return Object.fromEntries(opts);
      return opts;
    })();

    const explanation     = trans?.explanation     || masterDoc.explanation     || null;
    const correctFeedback = trans?.correctFeedback || masterDoc.correctFeedback || null;
    const wrongFeedback   = trans?.wrongFeedback   || masterDoc.wrongFeedback   || null;

    return {
      index:         i + 1,
      questionId:    ans.question,
      questionText,
      codeSnippet:   masterDoc.codeSnippet || null,
      options,
      correctAnswer: masterDoc.correctAnswer,
      userAnswer:    ans.selected,
      isCorrect:     ans.isCorrect,
      hintUsed:      ans.hintUsed,
      timeTakenSec:  ans.timeTakenSec || 0,
      explanation,
      feedback:      ans.isCorrect ? correctFeedback : wrongFeedback,
    };
  }).filter(Boolean);
}

/* ─────────────────────────────────────────────────────────── */
/* submitScore                                                 */
/* ─────────────────────────────────────────────────────────── */
const submitScore = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const { sessionId } = req.body;

  // Idempotent — return existing if already submitted
  const existingScore = await Score.findOne({ session: sessionId }).lean();
  if (existingScore) {
    // Rebuild review payload from existing session for re-renders
    const session = await Session.findById(sessionId).lean();
    const review  = session ? await buildReviewPayload(session, existingScore.answers) : [];

    return res.status(200).json(
      new ApiResponse(200, {
        score: existingScore,
        summary: {
          score:        existingScore.score,
          maxScore:     existingScore.maxScore,
          percentage:   existingScore.percentage,
          correctCount: existingScore.correctCount,
          totalCount:   existingScore.totalCount,
          hintsUsed:    existingScore.hintsUsed,
          passed:       existingScore.passed,
          tier:         existingScore.tier,
          timeTakenSec: existingScore.timeTakenSec,
        },
        review,
      }, 'Score already submitted')
    );
  }

  const session = await Session.findOne({ _id: sessionId, user: req.user._id });
  if (!session)                        throw new ApiError(404, 'Session not found.');
  if (session.status === 'abandoned')  throw new ApiError(400, 'Cannot submit an abandoned session.');
  if (session.status === 'expired')    throw new ApiError(400, 'Cannot submit an expired session.');

  const quiz = await Quiz.findById(session.quiz);
  if (!quiz) throw new ApiError(404, 'Quiz not found.');

  // ── Resolve subject info ───────────────────────────────────────
  let resolvedSubject     = null;
  let resolvedSubjectSlug = null;
  if (quiz.subject) {
    const subjectDoc = await Subject.findById(quiz.subject).select('_id slug').lean();
    if (subjectDoc) {
      resolvedSubject     = subjectDoc._id;
      resolvedSubjectSlug = subjectDoc.slug;
    }
  }

  // ── Recompute score server-side (anti-cheat) ───────────────────
  const questionIds  = session.questions.map((q) => q.question);
  const questionDocs = await Question.find({ _id: { $in: questionIds } })
    .select('points hintCost')
    .lean();

  const questionMap = new Map(questionDocs.map((q) => [q._id.toString(), q]));

  let maxScore     = 0;
  let rawScore     = 0;
  let correctCount = 0;

  const answers = session.questions.map((entry) => {
    const question = questionMap.get(entry.question.toString());
    if (question) {
      maxScore += question.points || 0;
      if (entry.isCorrect === true) {
        rawScore += question.points || 0;
        correctCount += 1;
      }
      if (entry.hintUsed) rawScore -= question.hintCost || 1;
    }
    return {
      question:     entry.question,
      selected:     entry.selected,
      isCorrect:    entry.isCorrect === true,
      hintUsed:     entry.hintUsed === true,
      timeTakenSec: entry.timeTakenSec || 0,
    };
  });

  const finalScore = Math.max(0, rawScore);
  const totalCount = session.questions.length;
  const percentage = maxScore > 0 ? Math.round((finalScore / maxScore) * 100) : 0;
  const passed     = percentage >= quiz.passingScorePct;
  const tier       = percentage === 100 ? 'perfect' : passed ? 'pass' : 'fail';

  if (session.status !== 'completed') {
    session.status      = 'completed';
    session.completedAt = new Date();
  }
  session.score        = finalScore;
  session.maxScore     = maxScore;
  session.correctCount = correctCount;
  await session.save({ validateBeforeSave: false });

  const timeTakenSec = Math.max(
    0,
    Math.round(
      (new Date(session.completedAt || new Date()) - new Date(session.startedAt)) / 1000
    )
  );

  // ── Create Score doc (language OR subject) ─────────────────────
  const score = await Score.create({
    user:             req.user._id,
    quiz:             quiz._id,
    session:          session._id,
    teacherAtAttempt: req.user.teacher || null,
    collegeAtAttempt: req.user.college || null,
    language:         quiz.language || null,
    subject:          resolvedSubject,
    subjectSlug:      resolvedSubjectSlug,
    level:            session.level,
    score:            finalScore,
    maxScore,
    percentage,
    correctCount,
    totalCount,
    hintsUsed:        session.hintsUsed,
    timeTakenSec,
    passed,
    tier,
    answers,
  });

  // Update quiz denormalized stats
  const attemptsBefore = quiz.totalAttempts || 0;
  const avgBefore      = quiz.averageScorePct || 0;
  quiz.totalAttempts   = attemptsBefore + 1;
  quiz.averageScorePct = Number(
    (((avgBefore * attemptsBefore) + percentage) / quiz.totalAttempts).toFixed(2)
  );
  await quiz.save({ validateBeforeSave: false });

  // ── Build review payload for client ────────────────────────────
  const review = await buildReviewPayload(session, answers);

  res.status(201).json(
    new ApiResponse(201, {
      score,
      summary: {
        score:        finalScore,
        maxScore,
        percentage,
        correctCount,
        totalCount,
        hintsUsed:    session.hintsUsed,
        passed,
        tier,
        timeTakenSec,
      },
      review,
    }, 'Score submitted successfully')
  );
});

/* ─────────────────────────────────────────────────────────── */
/* getMyScores                                                 */
/* ─────────────────────────────────────────────────────────── */
const getMyScores = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated. Please log in.');

  const { page, limit, language } = req.validatedQuery || {};
  const skip = (page - 1) * limit;

  const filter = { user: req.user._id };
  if (language) filter.language = language;

  const [scores, total] = await Promise.all([
    Score.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('quiz', 'language displayName subject')
      .populate('subject', 'name slug')
      .lean(),
    Score.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      scores,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    }, 'My scores retrieved')
  );
});

/* ─────────────────────────────────────────────────────────── */
/* getLeaderboard                                              */
/* ─────────────────────────────────────────────────────────── */
const getLeaderboard = asyncHandler(async (req, res) => {
  const { language } = req.params;
  const { page, limit, level } = req.validatedQuery || {};
  const skip = (page - 1) * limit;

  const filter = { language };
  if (level) filter.level = level;

  const [scores, total] = await Promise.all([
    Score.find(filter)
      .sort({ percentage: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('user', 'name avatarUrl')
      .lean(),
    Score.countDocuments(filter),
  ]);

  const leaderboard = scores.map((item, index) => ({
    rank:         skip + index + 1,
    _id:          item._id,
    user:         item.user,
    language:     item.language,
    level:        item.level,
    score:        item.score,
    maxScore:     item.maxScore,
    percentage:   item.percentage,
    correctCount: item.correctCount,
    totalCount:   item.totalCount,
    tier:         item.tier,
    createdAt:    item.createdAt,
  }));

  res.status(200).json(
    new ApiResponse(200, {
      leaderboard,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    }, 'Leaderboard retrieved')
  );
});

/* ─────────────────────────────────────────────────────────── */
/* getSubjectLeaderboard                                       */
/* Per-attempt leaderboard filtered by subjectSlug            */
/* Mirrors getLeaderboard but uses subjectSlug instead of     */
/* language — supports level filter + pagination              */
/* ─────────────────────────────────────────────────────────── */
const getSubjectLeaderboard = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const { page = 1, limit = 10, level } = req.validatedQuery || {};
  const skip = ((Number(page) || 1) - 1) * (Number(limit) || 10);

  // Verify subject exists
  const subject = await Subject.findOne({ slug, isActive: true })
    .select('_id name slug')
    .lean();
  if (!subject) throw new ApiError(404, `Subject '${slug}' not found`);

  const filter = { subjectSlug: slug };
  if (level) filter.level = Number(level);

  const [scores, total] = await Promise.all([
    Score.find(filter)
      .sort({ percentage: -1, createdAt: -1 })
      .skip(skip)
      .limit(Number(limit) || 10)
      .populate('user', 'name avatarUrl')
      .lean(),
    Score.countDocuments(filter),
  ]);

  const leaderboard = scores.map((item, index) => ({
    rank:         skip + index + 1,
    _id:          item._id,
    user:         item.user,
    subjectSlug:  item.subjectSlug,
    level:        item.level,
    score:        item.score,
    maxScore:     item.maxScore,
    percentage:   item.percentage,
    correctCount: item.correctCount,
    totalCount:   item.totalCount,
    tier:         item.tier,
    createdAt:    item.createdAt,
  }));

  res.status(200).json(
    new ApiResponse(200, {
      leaderboard,
      subject: { name: subject.name, slug: subject.slug },
      pagination: {
        page:  Number(page) || 1,
        limit: Number(limit) || 10,
        total,
        pages: Math.ceil(total / (Number(limit) || 10)),
      },
    }, 'Subject leaderboard retrieved')
  );
});

/* ─────────────────────────────────────────────────────────── */
/* getSubjectLeaderboardAggregate                              */
/* Best-per-level combined per user for a subject             */
/* Mirrors getLanguageAggregate but uses subjectSlug          */
/* ─────────────────────────────────────────────────────────── */
const getSubjectLeaderboardAggregate = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);

  // Verify subject exists
  const subject = await Subject.findOne({ slug, isActive: true })
    .select('_id name slug')
    .lean();
  if (!subject) throw new ApiError(404, `Subject '${slug}' not found`);

  const pipeline = [
    { $match: { subjectSlug: slug } },
    { $sort: { percentage: -1, createdAt: 1 } },
    {
      $group: {
        _id:            { user: '$user', level: '$level' },
        bestPercentage: { $first: '$percentage' },
        bestScore:      { $first: '$score' },
        bestMaxScore:   { $first: '$maxScore' },
        bestCorrect:    { $first: '$correctCount' },
        bestTotal:      { $first: '$totalCount' },
        bestTier:       { $first: '$tier' },
        passed:         { $first: '$passed' },
        hintsUsed:      { $first: '$hintsUsed' },
        timeTakenSec:   { $first: '$timeTakenSec' },
      },
    },
    {
      $group: {
        _id:             '$_id.user',
        totalScore:      { $sum: '$bestScore'      },
        totalMaxScore:   { $sum: '$bestMaxScore'   },
        totalCorrect:    { $sum: '$bestCorrect'    },
        totalQuestions:  { $sum: '$bestTotal'      },
        avgPercentage:   { $avg: '$bestPercentage' },
        levelsCompleted: { $sum: 1                 },
        levelsPassed:    { $sum: { $cond: [{ $eq: ['$passed', true] }, 1, 0] } },
        perfectCount:    { $sum: { $cond: [{ $eq: ['$bestTier', 'perfect'] }, 1, 0] } },
        totalHints:      { $sum: '$hintsUsed'    },
        totalTimeSec:    { $sum: '$timeTakenSec' },
        levels: {
          $push: {
            level:      '$_id.level',
            percentage: '$bestPercentage',
            score:      '$bestScore',
            maxScore:   '$bestMaxScore',
            tier:       '$bestTier',
            passed:     '$passed',
          },
        },
      },
    },
    {
      $addFields: {
        overallPercentage: {
          $cond: [
            { $gt: ['$totalMaxScore', 0] },
            {
              $round: [
                { $multiply: [{ $divide: ['$totalScore', '$totalMaxScore'] }, 100] },
                1,
              ],
            },
            0,
          ],
        },
      },
    },
    { $sort: { overallPercentage: -1, levelsCompleted: -1, totalTimeSec: 1 } },
    { $limit: limit },
    {
      $lookup: {
        from:     'users',
        localField: '_id',
        foreignField: '_id',
        as:       'userInfo',
        pipeline: [{ $project: { name: 1, avatarUrl: 1 } }],
      },
    },
    { $unwind: { path: '$userInfo', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id:             1,
        user:            '$userInfo',
        totalScore:      1,
        totalMaxScore:   1,
        overallPercentage: 1,
        totalCorrect:    1,
        totalQuestions:  1,
        levelsCompleted: 1,
        levelsPassed:    1,
        perfectCount:    1,
        totalHints:      1,
        totalTimeSec:    1,
        levels:          1,
      },
    },
  ];

  const results = await Score.aggregate(pipeline);
  const ranked  = results.map((entry, i) => ({ rank: i + 1, ...entry }));

  res.status(200).json(
    new ApiResponse(200, {
      leaderboard: ranked,
      count:       ranked.length,
      subject:     { name: subject.name, slug: subject.slug },
    }, 'Subject aggregate leaderboard retrieved')
  );
});

/* ─────────────────────────────────────────────────────────── */
/* getOverallLeaderboard                                       */
/* ─────────────────────────────────────────────────────────── */
const getOverallLeaderboard = asyncHandler(async (req, res) => {
  const limit    = Math.min(Math.max(Number(req.query.limit) || 5, 1), 100);
  const extended = req.query.extended === 'true';

  const pipeline = [
    { $sort: { percentage: -1, createdAt: 1 } },
    {
      $group: {
        _id: { user: '$user', language: '$language', subject: '$subject', level: '$level' },
        bestPercentage: { $first: '$percentage' },
        bestScore:      { $first: '$score' },
        bestMaxScore:   { $first: '$maxScore' },
        bestCorrect:    { $first: '$correctCount' },
        bestTotal:      { $first: '$totalCount' },
        bestTier:       { $first: '$tier' },
        hintsUsed:      { $first: '$hintsUsed' },
        timeTakenSec:   { $first: '$timeTakenSec' },
      },
    },
    {
      $group: {
        _id:             '$_id.user',
        totalScore:      { $sum: '$bestScore'      },
        totalMaxScore:   { $sum: '$bestMaxScore'   },
        totalCorrect:    { $sum: '$bestCorrect'    },
        totalQuestions:  { $sum: '$bestTotal'      },
        avgPercentage:   { $avg: '$bestPercentage' },
        levelsCompleted: { $sum: 1                 },
        languagesPlayed: {
          $addToSet: {
            $cond: [{ $ne: ['$_id.language', null] }, '$_id.language', '$$REMOVE'],
          },
        },
        subjectsPlayed: {
          $addToSet: {
            $cond: [{ $ne: ['$_id.subject', null] }, '$_id.subject', '$$REMOVE'],
          },
        },
        perfectCount: {
          $sum: { $cond: [{ $eq: ['$bestTier', 'perfect'] }, 1, 0] },
        },
        totalHints:   { $sum: '$hintsUsed'    },
        totalTimeSec: { $sum: '$timeTakenSec' },
      },
    },
    {
      $addFields: {
        overallPercentage: {
          $cond: [
            { $gt: ['$totalMaxScore', 0] },
            { $round: [{ $multiply: [{ $divide: ['$totalScore', '$totalMaxScore'] }, 100] }, 1] },
            0,
          ],
        },
        languageCount: { $size: '$languagesPlayed' },
        subjectCount:  { $size: '$subjectsPlayed'  },
      },
    },
    { $sort: { overallPercentage: -1, levelsCompleted: -1, totalTimeSec: 1 } },
    { $limit: extended ? Math.min(limit, 50) : Math.min(limit, 5) },
    {
      $lookup: {
        from: 'users', localField: '_id', foreignField: '_id', as: 'userInfo',
        pipeline: [{ $project: { name: 1, avatarUrl: 1 } }],
      },
    },
    { $unwind: { path: '$userInfo', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 1, user: '$userInfo',
        totalScore: 1, totalMaxScore: 1, overallPercentage: 1,
        totalCorrect: 1, totalQuestions: 1, levelsCompleted: 1,
        languagesPlayed: 1, languageCount: 1,
        subjectsPlayed: 1, subjectCount: 1,
        perfectCount: 1, totalHints: 1, totalTimeSec: 1,
      },
    },
  ];

  const results    = await Score.aggregate(pipeline);
  const totalUsers = await Score.distinct('user');
  const ranked     = results.map((entry, i) => ({ rank: i + 1, ...entry }));

  res.status(200).json(
    new ApiResponse(200, {
      leaderboard:  ranked,
      count:        ranked.length,
      totalPlayers: totalUsers.length,
    }, 'Overall leaderboard retrieved')
  );
});

/* ─────────────────────────────────────────────────────────── */
/* getLanguageAggregate                                        */
/* ─────────────────────────────────────────────────────────── */
const getLanguageAggregate = asyncHandler(async (req, res) => {
  const { language } = req.params;
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);

  const pipeline = [
    { $match: { language } },
    { $sort: { percentage: -1, createdAt: 1 } },
    {
      $group: {
        _id:            { user: '$user', level: '$level' },
        bestPercentage: { $first: '$percentage' },
        bestScore:      { $first: '$score' },
        bestMaxScore:   { $first: '$maxScore' },
        bestCorrect:    { $first: '$correctCount' },
        bestTotal:      { $first: '$totalCount' },
        bestTier:       { $first: '$tier' },
        passed:         { $first: '$passed' },
        hintsUsed:      { $first: '$hintsUsed' },
        timeTakenSec:   { $first: '$timeTakenSec' },
      },
    },
    {
      $group: {
        _id:             '$_id.user',
        totalScore:      { $sum: '$bestScore'      },
        totalMaxScore:   { $sum: '$bestMaxScore'   },
        totalCorrect:    { $sum: '$bestCorrect'    },
        totalQuestions:  { $sum: '$bestTotal'      },
        avgPercentage:   { $avg: '$bestPercentage' },
        levelsCompleted: { $sum: 1                 },
        levelsPassed:    { $sum: { $cond: [{ $eq: ['$passed', true] }, 1, 0] } },
        perfectCount:    { $sum: { $cond: [{ $eq: ['$bestTier', 'perfect'] }, 1, 0] } },
        totalHints:      { $sum: '$hintsUsed'    },
        totalTimeSec:    { $sum: '$timeTakenSec' },
        levels: {
          $push: {
            level: '$_id.level', percentage: '$bestPercentage',
            score: '$bestScore', maxScore: '$bestMaxScore',
            tier:  '$bestTier',  passed: '$passed',
          },
        },
      },
    },
    {
      $addFields: {
        overallPercentage: {
          $cond: [
            { $gt: ['$totalMaxScore', 0] },
            { $round: [{ $multiply: [{ $divide: ['$totalScore', '$totalMaxScore'] }, 100] }, 1] },
            0,
          ],
        },
      },
    },
    { $sort: { overallPercentage: -1, levelsCompleted: -1, totalTimeSec: 1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'users', localField: '_id', foreignField: '_id', as: 'userInfo',
        pipeline: [{ $project: { name: 1, avatarUrl: 1 } }],
      },
    },
    { $unwind: { path: '$userInfo', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 1, user: '$userInfo',
        totalScore: 1, totalMaxScore: 1, overallPercentage: 1,
        totalCorrect: 1, totalQuestions: 1,
        levelsCompleted: 1, levelsPassed: 1,
        perfectCount: 1, totalHints: 1, totalTimeSec: 1,
        levels: 1,
      },
    },
  ];

  const results = await Score.aggregate(pipeline);
  const ranked  = results.map((entry, i) => ({ rank: i + 1, ...entry }));

  res.status(200).json(
    new ApiResponse(200, {
      leaderboard: ranked,
      count:       ranked.length,
      language,
    }, 'Language aggregate leaderboard retrieved')
  );
});

/* ─────────────────────────────────────────────────────────── */
module.exports = {
  submitScore,
  getMyScores,
  getLeaderboard,
  getSubjectLeaderboard,
  getSubjectLeaderboardAggregate,
  getOverallLeaderboard,
  getLanguageAggregate,
};