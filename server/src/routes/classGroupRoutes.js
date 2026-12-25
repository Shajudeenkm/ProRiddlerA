// server/src/routes/classGroupRoutes.js

'use strict';

const express = require('express');
const router  = express.Router();

const {
  createClass,
  listClasses,
  getClass,
  updateClass,
  archiveClass,
  restoreClass,
  addStudents,
  removeStudent,
  addCoTeacher,
  removeCoTeacher,
  promoteClass,
  previewByCode,
  joinViaCode,
  getMyClasses,
  getClassLeaderboard,
  getClassAnalytics,
  getClassReports,             // Milestone 2.5
  getClassAssignmentReport,    // Milestone 2.5
} = require('../controllers/classGroupController');

const { protect }                    = require('../middleware/authMiddleware');
const { restrictTo, teacherOrAbove } = require('../middleware/adminMiddleware');
const { mutationLimiter }            = require('../middleware/rateLimiter');
const validate                       = require('../middleware/validateRequest');
const { ROLES }                      = require('../utils/roles');

const {
  createClassSchema,
  updateClassSchema,
  addStudentsSchema,
  coTeacherSchema,
  promoteSchema,
  listClassesSchema,
} = require('../validators/classGroupValidator');

const Joi     = require('joi');
const mongoId = Joi.string().hex().length(24);

const codeParamSchema = Joi.object({
  code: Joi.string().hex().length(6).required()
    .messages({ 'string.length': 'Class code must be 6 characters' }),
});

const idParamSchema = Joi.object({
  id: mongoId.required(),
});

const idUserParamSchema = Joi.object({
  id:     mongoId.required(),
  userId: mongoId.required(),
});

// Milestone 2.5: class + assignment composite params
const idAssignmentParamSchema = Joi.object({
  id:           mongoId.required(),
  assignmentId: mongoId.required(),
});

// ════════════════════════════════════════════════════
//  ROUTE ORDER: literals BEFORE params (Express 5 rule)
// ════════════════════════════════════════════════════

// ─── Literal routes ───────────────────────────────────────────────

// GET  /classes/mine  (student — their classes)
router.get(
  '/mine',
  protect,
  restrictTo(ROLES.STUDENT),
  getMyClasses
);

// GET  /classes/code/:code  (public preview — no auth)
router.get(
  '/code/:code',
  validate(codeParamSchema, { source: 'params' }),
  previewByCode
);

// POST /classes/code/:code/join  (student joins via code)
router.post(
  '/code/:code/join',
  protect,
  restrictTo(ROLES.STUDENT),
  mutationLimiter,
  validate(codeParamSchema, { source: 'params' }),
  joinViaCode
);

// ─── Collection ───────────────────────────────────────────────────

// GET  /classes
router.get(
  '/',
  protect,
  teacherOrAbove,
  validate(listClassesSchema, { source: 'query' }),
  listClasses
);

// POST /classes
// FIX (Bug 28): college role can also create classes
//   Changed from restrictTo(TEACHER, ADMIN) → teacherOrAbove
router.post(
  '/',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(createClassSchema),
  createClass
);

// ─── Single class ─────────────────────────────────────────────────

// GET  /classes/:id
router.get(
  '/:id',
  protect,
  teacherOrAbove,
  validate(idParamSchema, { source: 'params' }),
  getClass
);

// PATCH /classes/:id
// FIX: college role can manage own classes
router.patch(
  '/:id',
  protect,
  teacherOrAbove,
  validate(idParamSchema, { source: 'params' }),
  validate(updateClassSchema),
  updateClass
);

// DELETE /classes/:id  (archive — not hard delete)
router.delete(
  '/:id',
  protect,
  teacherOrAbove,
  validate(idParamSchema, { source: 'params' }),
  archiveClass
);

// ─── Sub-routes on /:id ───────────────────────────────────────────

// PATCH /classes/:id/restore
router.patch(
  '/:id/restore',
  protect,
  teacherOrAbove,
  validate(idParamSchema, { source: 'params' }),
  restoreClass
);

// POST /classes/:id/promote
router.post(
  '/:id/promote',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(idParamSchema, { source: 'params' }),
  validate(promoteSchema),
  promoteClass
);

// GET /classes/:id/leaderboard
router.get(
  '/:id/leaderboard',
  protect,
  teacherOrAbove,
  validate(idParamSchema, { source: 'params' }),
  getClassLeaderboard
);

// GET /classes/:id/analytics
router.get(
  '/:id/analytics',
  protect,
  teacherOrAbove,
  validate(idParamSchema, { source: 'params' }),
  getClassAnalytics
);

// ═══════════════════════════════════════════════════════════════
//  CLASS REPORTS (Milestone 2.5)
//  IMPORTANT: literal-then-param order — /reports BEFORE /reports/:assignmentId
// ═══════════════════════════════════════════════════════════════

// GET /classes/:id/reports  (list all assignments + per-assignment summary)
router.get(
  '/:id/reports',
  protect,
  teacherOrAbove,
  validate(idParamSchema, { source: 'params' }),
  getClassReports
);

// GET /classes/:id/reports/:assignmentId  (single assignment, class-only results)
router.get(
  '/:id/reports/:assignmentId',
  protect,
  teacherOrAbove,
  validate(idAssignmentParamSchema, { source: 'params' }),
  getClassAssignmentReport
);

// ═══════════════════════════════════════════════════════════════
//  STUDENT / CO-TEACHER MANAGEMENT
// ═══════════════════════════════════════════════════════════════

// POST /classes/:id/students/bulk
router.post(
  '/:id/students/bulk',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(idParamSchema, { source: 'params' }),
  validate(addStudentsSchema),
  addStudents
);

// DELETE /classes/:id/students/:userId
router.delete(
  '/:id/students/:userId',
  protect,
  teacherOrAbove,
  validate(idUserParamSchema, { source: 'params' }),
  removeStudent
);

// POST /classes/:id/co-teachers
router.post(
  '/:id/co-teachers',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(idParamSchema, { source: 'params' }),
  validate(coTeacherSchema),
  addCoTeacher
);

// DELETE /classes/:id/co-teachers/:userId
router.delete(
  '/:id/co-teachers/:userId',
  protect,
  teacherOrAbove,
  validate(idUserParamSchema, { source: 'params' }),
  removeCoTeacher
);

module.exports = router;