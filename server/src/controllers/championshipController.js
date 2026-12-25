// server/src/controllers/championshipController.js
const Championship        = require('../models/Championship');
const ChampionshipAttempt = require('../models/ChampionshipAttempt');
const ApiError            = require('../utils/apiError');
const ApiResponse         = require('../utils/apiResponse');
const asyncHandler        = require('../utils/asyncHandler');

// ════════════════════════════════════════════════════
//  GET /api/v1/championships/active
//  Fetch active championship for current week
// ════════════════════════════════════════════════════
const getActiveChampionship = asyncHandler(async (req, res) => {
  const championship = await Championship.findOne({ isActive: true });
  if (!championship) {
    throw new ApiError(404, 'No active championship found');
  }

  // Check if user already attempted
  let userAttempt = null;
  if (req.user) {
    userAttempt = await ChampionshipAttempt.findOne({
      championship: championship._id,
      user: req.user._id,
    });
  }

  res.json(
    new ApiResponse(200, {
      championship,
      hasAttempted: !!userAttempt,
      userAttempt,
    })
  );
});

// ════════════════════════════════════════════════════
//  POST /api/v1/championships/submit
//  Submit championship attempt with difficulty weighting
// ════════════════════════════════════════════════════
const submitAttempt = asyncHandler(async (req, res) => {
  const { championshipId, answers, timeSpentSeconds } = req.body;

  const championship = await Championship.findById(championshipId);
  if (!championship || !championship.isActive) {
    throw new ApiError(400, 'Invalid or inactive championship');
  }

  // Prevent double attempt
  const existing = await ChampionshipAttempt.findOne({
    championship: championshipId,
    user: req.user._id,
  });
  if (existing) {
    throw new ApiError(409, 'You have already participated in this week\'s championship');
  }

  let score = 0;
  let weightedScore = 0;
  const totalQuestions = championship.questions.length;

  championship.questions.forEach((q, idx) => {
    const userAnswer = answers[idx];
    if (userAnswer === q.correctAnswer) {
      score += 1;
      // Difficulty multiplier
      let multiplier = 1.0;
      if (q.difficulty === 'medium') multiplier = 1.5;
      if (q.difficulty === 'hard') multiplier = 2.0;

      weightedScore += 10 * multiplier;
    }
  });

  const percentage = Math.round((score / totalQuestions) * 100);

  const attempt = await ChampionshipAttempt.create({
    championship: championshipId,
    user: req.user._id,
    score,
    maxScore: totalQuestions,
    weightedScore,
    percentage,
    timeSpentSeconds,
    answers,
  });

  res.json(new ApiResponse(201, { attempt }, 'Attempt submitted successfully'));
});

// ════════════════════════════════════════════════════
//  GET /api/v1/championships/leaderboard
//  Current week leaderboard
// ════════════════════════════════════════════════════
const getLeaderboard = asyncHandler(async (req, res) => {
  const active = await Championship.findOne({ isActive: true });
  if (!active) {
    return res.json(new ApiResponse(200, { leaderboard: [] }));
  }

  const leaderboard = await ChampionshipAttempt.find({ championship: active._id })
    .populate('user', 'name avatarUrl role')
    .sort({ weightedScore: -1, timeSpentSeconds: 1 })
    .limit(50);

  res.json(new ApiResponse(200, { leaderboard, championship: active }));
});

// ════════════════════════════════════════════════════
//  GET /api/v1/championships/hall-of-fame
//  Previous weekly winners
// ════════════════════════════════════════════════════
const getHallOfFame = asyncHandler(async (req, res) => {
  const pastChampionships = await Championship.find({ isActive: false })
    .sort({ endDate: -1 })
    .limit(10);

  const hallOfFame = await Promise.all(
    pastChampionships.map(async (champ) => {
      const winner = await ChampionshipAttempt.findOne({ championship: champ._id })
        .populate('user', 'name avatarUrl')
        .sort({ weightedScore: -1, timeSpentSeconds: 1 });
      return {
        championship: champ,
        winner,
      };
    })
  );

  res.json(new ApiResponse(200, { hallOfFame }));
});

module.exports = {
  getActiveChampionship,
  submitAttempt,
  getLeaderboard,
  getHallOfFame,
};