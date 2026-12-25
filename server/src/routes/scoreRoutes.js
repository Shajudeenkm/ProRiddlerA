// server/src/routes/scoreRoutes.js

'use strict';

const router = require('express').Router();

const validate                  = require('../middleware/validateRequest');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { mutationLimiter }       = require('../middleware/rateLimiter');

const {
  submitScoreSchema,
  myScoresQuerySchema,
  leaderboardParamSchema,
  leaderboardQuerySchema,
  subjectLeaderboardParamSchema,
  subjectLeaderboardQuerySchema,
} = require('../validators/scoreValidator');

const {
  submitScore,
  getMyScores,
  getLeaderboard,
  getSubjectLeaderboard,
  getSubjectLeaderboardAggregate,
  getOverallLeaderboard,
  getLanguageAggregate,
} = require('../controllers/scoreController');

// ── CRITICAL: all literals BEFORE params ──────────────────────────────────

// Overall aggregate leaderboard (top N across all languages + subjects)
router.get(
  '/leaderboard-overall',
  optionalAuth,
  getOverallLeaderboard
);

// Subject leaderboard — aggregate (best per level combined per user)
// MUST be before /leaderboard-subject/:slug to avoid :slug catching 'aggregate'
// (these are different base paths so ordering is safe, but kept explicit)
router.get(
  '/leaderboard-subject/:slug/aggregate',
  optionalAuth,
  validate(subjectLeaderboardParamSchema, { source: 'params' }),
  getSubjectLeaderboardAggregate
);

// Subject leaderboard — per attempt
router.get(
  '/leaderboard-subject/:slug',
  optionalAuth,
  validate(subjectLeaderboardParamSchema, { source: 'params' }),
  validate(subjectLeaderboardQuerySchema,  { source: 'query'  }),
  getSubjectLeaderboard
);

// Language leaderboard — aggregate (best per level combined per user)
// MUST be before /leaderboard/:language
router.get(
  '/leaderboard/:language/aggregate',
  optionalAuth,
  validate(leaderboardParamSchema, { source: 'params' }),
  getLanguageAggregate
);

// Submit score
router.post(
  '/',
  protect,
  mutationLimiter,
  validate(submitScoreSchema),
  submitScore
);

// My score history
router.get(
  '/me',
  protect,
  validate(myScoresQuerySchema, { source: 'query' }),
  getMyScores
);

// Language leaderboard — per attempt
router.get(
  '/leaderboard/:language',
  optionalAuth,
  validate(leaderboardParamSchema, { source: 'params' }),
  validate(leaderboardQuerySchema,  { source: 'query'  }),
  getLeaderboard
);

module.exports = router;