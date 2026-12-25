// server/src/routes/placementRoutes.js
const router = require('express').Router();
const { protect } = require('../middleware/authMiddleware');
const { restrictTo } = require('../middleware/adminMiddleware');
const { RECRUITER_AND_ABOVE } = require('../utils/roles');
const { listStudentsForRecruiters } = require('../controllers/placementController');

// ════════════════════════════════════════════════════
//  Mounted at: /api/v1/placement
// ════════════════════════════════════════════════════

router.get(
  '/students',
  protect,
  restrictTo(RECRUITER_AND_ABOVE),
  listStudentsForRecruiters
);

module.exports = router;