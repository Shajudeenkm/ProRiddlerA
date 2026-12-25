// server/src/routes/adminRoutes.js
//
// v12 additions:
//   GET  /admin/question-reports          — list all question reports
//   PATCH /admin/question-reports/:id     — resolve a report
//   GET  /admin/question-reports/stats    — report stats (pending count etc)

'use strict';

const router = require('express').Router();

const userCtrl       = require('../controllers/userController');
const reportCtrl     = require('../controllers/questionReportController');
const validate       = require('../middleware/validateRequest');
const { protect }    = require('../middleware/authMiddleware');
const { restrictTo } = require('../middleware/adminMiddleware');
const { mutationLimiter } = require('../middleware/rateLimiter');
const { ROLES }      = require('../utils/roles');

const {
  adminUpdateUserSchema,
  userIdParamSchema,
  listUsersQuerySchema,
} = require('../validators/userValidator');

const {
  resolveReportSchema,
  listReportsQuerySchema,
} = require('../validators/questionValidator');

// ════════════════════════════════════════════════════
//  Mounted at: /api/v1/admin
//  Every route requires: authenticated + admin role
// ════════════════════════════════════════════════════

router.use(protect, restrictTo(ROLES.ADMIN));

// ─── User management ─────────────────────────────────────────────

router.get(
  '/users',
  validate(listUsersQuerySchema, { source: 'query' }),
  userCtrl.listUsers
);

router.get(
  '/users/:id',
  validate(userIdParamSchema, { source: 'params' }),
  userCtrl.getUserById
);

router.patch(
  '/users/:id',
  validate(userIdParamSchema, { source: 'params' }),
  validate(adminUpdateUserSchema),
  userCtrl.adminUpdateUser
);

router.delete(
  '/users/:id',
  validate(userIdParamSchema, { source: 'params' }),
  userCtrl.adminDeleteUser
);

router.post(
  '/users/:id/request-email-change',
  mutationLimiter,
  validate(userIdParamSchema, { source: 'params' }),
  userCtrl.adminRequestEmailChange
);

// ─── Question reports (v12) ──────────────────────────────────────
// CRITICAL: literal /question-reports/stats BEFORE /question-reports/:id

router.get(
  '/question-reports/stats',
  reportCtrl.getReportStats
);

router.get(
  '/question-reports',
  validate(listReportsQuerySchema, { source: 'query' }),
  reportCtrl.listReports
);

router.patch(
  '/question-reports/:id',
  mutationLimiter,
  validate(resolveReportSchema),
  reportCtrl.resolveReport
);

module.exports = router;