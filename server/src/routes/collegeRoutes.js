// server/src/routes/collegeRoutes.js

const express  = require('express');
const router   = express.Router();

const {
  listColleges,
  searchColleges,
  getCollege,
  createCollege,
  updateCollege,
  verifyCollege,
  deleteCollege,
  getCollegeLeaderboard,
  getCollegeVsLeaderboard,
  uploadCollegeLogo,
} = require('../controllers/collegeController');

const {
  joinCollegeRequest,
  getMyCollegeRequest,
  cancelMyCollegeRequest,
  getCollegeRequests,
  approveCollegeRequest,
  rejectCollegeRequest,
  getCollegeStudents,
  getCollegeTeachers,
  inviteTeacher,
} = require('../controllers/collegeConnectionController');

const { protect, optionalAuth }             = require('../middleware/authMiddleware');
const { restrictTo, adminOnly }             = require('../middleware/adminMiddleware');
const validate                              = require('../middleware/validateRequest');
const { mutationLimiter }                   = require('../middleware/rateLimiter');
const { ROLES, TEACHER_AND_ABOVE }          = require('../utils/roles');
const { logoUpload }                        = require('../config/multer');

const {
  createCollegeSchema,
  updateCollegeSchema,
  collegeIdSchema,
  listCollegesSchema,
  searchCollegeSchema,
  joinRequestSchema,
  collegeRequestsQuerySchema,
  inviteTeacherSchema,
  collegeStudentsQuerySchema,
} = require('../validators/collegeValidator');

// ════════════════════════════════════════════════════
//  ROUTE ORDER: literals → mixed → params
// ════════════════════════════════════════════════════

// ─── Literal routes first ────────────────────────────

// GET /colleges/search
router.get(
  '/search',
  optionalAuth,
  validate(searchCollegeSchema, { source: 'query' }),
  searchColleges
);

// GET /colleges/vs-leaderboard
router.get(
  '/vs-leaderboard',
  optionalAuth,
  getCollegeVsLeaderboard
);

// GET /colleges/my-request  ← student sees own request
router.get(
  '/my-request',
  protect,
  getMyCollegeRequest
);

// DELETE /colleges/my-request  ← student cancels own request
router.delete(
  '/my-request',
  protect,
  cancelMyCollegeRequest
);

// GET /colleges (list)
router.get(
  '/',
  optionalAuth,
  validate(listCollegesSchema, { source: 'query' }),
  listColleges
);

// POST /colleges (create)
router.post(
  '/',
  protect,
  restrictTo(...TEACHER_AND_ABOVE),
  mutationLimiter,
  validate(createCollegeSchema),
  createCollege
);

// ─── Param routes ───────────────────────────────────

// GET /colleges/:id
router.get(
  '/:id',
  optionalAuth,
  validate(collegeIdSchema, { source: 'params' }),
  getCollege
);

// GET /colleges/:id/leaderboard
router.get(
  '/:id/leaderboard',
  optionalAuth,
  validate(collegeIdSchema, { source: 'params' }),
  getCollegeLeaderboard
);

// GET /colleges/:id/requests  ← teacher|college|admin
router.get(
  '/:id/requests',
  protect,
  restrictTo(...TEACHER_AND_ABOVE),
  validate(collegeIdSchema,          { source: 'params' }),
  validate(collegeRequestsQuerySchema, { source: 'query' }),
  getCollegeRequests
);

// GET /colleges/:id/students  ← teacher|college|admin
router.get(
  '/:id/students',
  protect,
  restrictTo(...TEACHER_AND_ABOVE),
  validate(collegeIdSchema,           { source: 'params' }),
  validate(collegeStudentsQuerySchema, { source: 'query' }),
  getCollegeStudents
);

// GET /colleges/:id/teachers  ← college|admin only
router.get(
  '/:id/teachers',
  protect,
  restrictTo(ROLES.COLLEGE, ROLES.ADMIN),
  validate(collegeIdSchema, { source: 'params' }),
  getCollegeTeachers
);

// POST /colleges/:id/join-request  ← any authenticated user
router.post(
  '/:id/join-request',
  protect,
  mutationLimiter,
  validate(collegeIdSchema,  { source: 'params' }),
  validate(joinRequestSchema),
  joinCollegeRequest
);

// POST /colleges/:id/invite-teacher  ← college|admin
router.post(
  '/:id/invite-teacher',
  protect,
  restrictTo(ROLES.COLLEGE, ROLES.ADMIN),
  validate(collegeIdSchema,   { source: 'params' }),
  validate(inviteTeacherSchema),
  inviteTeacher
);

// PATCH /colleges/:id/requests/:reqId/approve
router.patch(
  '/:id/requests/:reqId/approve',
  protect,
  restrictTo(...TEACHER_AND_ABOVE),
  approveCollegeRequest
);

// PATCH /colleges/:id/requests/:reqId/reject
router.patch(
  '/:id/requests/:reqId/reject',
  protect,
  restrictTo(...TEACHER_AND_ABOVE),
  rejectCollegeRequest
);

// PATCH /colleges/:id  ← owner or admin update
router.patch(
  '/:id',
  protect,
  restrictTo(...TEACHER_AND_ABOVE),
  validate(collegeIdSchema,   { source: 'params' }),
  validate(updateCollegeSchema),
  updateCollege
);

// PATCH /colleges/:id/verify  ← admin only
router.patch(
  '/:id/verify',
  protect,
  adminOnly,
  validate(collegeIdSchema, { source: 'params' }),
  verifyCollege
);

// POST /colleges/:id/logo
router.post(
  '/:id/logo',
  protect,
  restrictTo(...TEACHER_AND_ABOVE),
  validate(collegeIdSchema, { source: 'params' }),
  logoUpload.single('logo'),
  uploadCollegeLogo
);

// DELETE /colleges/:id  ← admin only
router.delete(
  '/:id',
  protect,
  adminOnly,
  validate(collegeIdSchema, { source: 'params' }),
  deleteCollege
);

module.exports = router;