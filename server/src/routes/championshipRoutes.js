// server/src/routes/championshipRoutes.js
const router = require('express').Router();
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { mutationLimiter }       = require('../middleware/rateLimiter');
const {
  getActiveChampionship,
  submitAttempt,
  getLeaderboard,
  getHallOfFame,
} = require('../controllers/championshipController');

// ════════════════════════════════════════════════════
//  Mounted at: /api/v1/championships
// ════════════════════════════════════════════════════

router.get('/active', optionalAuth, getActiveChampionship);
router.get('/leaderboard', getLeaderboard);
router.get('/hall-of-fame', getHallOfFame);

router.post('/submit', protect, mutationLimiter, submitAttempt);

module.exports = router;