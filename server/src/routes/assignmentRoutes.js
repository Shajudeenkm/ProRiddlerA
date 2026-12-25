// server/src/routes/assignmentRoutes.js
//
// v12 — Multi-subject assignment support:
//   • pickerSchema → pickerQuerySchema (accepts subjectSlugs + search)
//   • quiz + level no longer required on create
//   • sourceQuizzes[] stored for mixed assignments
//   • copyResolveSchema kept inline (small, no need to move to validator)
//   • sidSchema kept inline
//   • Role guards preserved from original

'use strict';

const express = require('express');
const router  = express.Router();

const {
  createAssignment,
  listAssignments,
  getAssignment,
  updateAssignment,
  activateAssignment,
  closeAssignment,
  deleteAssignment,
  permitReAttempt,
  getResults,
  getPickerQuestions,
  getStudentAssignments,
  toggleShareLink,
  openShareLink,
  requestCopy,
  resolveCopyRequest,
  exportPDF,
  exportExcel,
} = require('../controllers/assignmentController');

const { protect, optionalAuth }      = require('../middleware/authMiddleware');
const { restrictTo, teacherOrAbove } = require('../middleware/adminMiddleware');
const { mutationLimiter }            = require('../middleware/rateLimiter');
const validate                       = require('../middleware/validateRequest');
const { ROLES }                      = require('../utils/roles');

const {
  createAssignmentSchema,
  updateAssignmentSchema,
  activateSchema,
  permitReAttemptSchema,
  listAssignmentsSchema,
  assignmentIdSchema,
  pickerQuerySchema,
} = require('../validators/assignmentValidator');

const Joi     = require('joi');
const mongoId = Joi.string().hex().length(24);

// Inline small schemas that don't need their own validator file
const sidSchema = Joi.object({
  id:  mongoId.required(),
  sid: mongoId.required(),
});

const copyResolveSchema = Joi.object({
  requestId: mongoId.required(),
  action:    Joi.string().valid('approve', 'reject').required(),
});

// ════════════════════════════════════════════════════
//  ROUTE ORDER: literals BEFORE params (Express 5)
// ════════════════════════════════════════════════════

// ─── Literals ────────────────────────────────────────

// GET /assignments/picker
// v12: now accepts subjectSlugs[] + search + difficulty (multi-subject)
// teacherOrAbove (college + admin can also create assignments)
router.get(
  '/picker',
  protect,
  teacherOrAbove,
  validate(pickerQuerySchema, { source: 'query' }),
  getPickerQuestions
);

// GET /assignments/mine (student)
router.get(
  '/mine',
  protect,
  restrictTo(ROLES.STUDENT),
  getStudentAssignments
);

// GET /assignments/join/:token (public — anyone with link)
router.get(
  '/join/:token',
  optionalAuth,
  openShareLink
);

// POST /assignments/join/:token/request-copy (teacher copies)
router.post(
  '/join/:token/request-copy',
  protect,
  restrictTo(ROLES.TEACHER, ROLES.ADMIN),
  mutationLimiter,
  requestCopy
);

// ─── Collection ──────────────────────────────────────

// GET /assignments
router.get(
  '/',
  protect,
  teacherOrAbove,
  validate(listAssignmentsSchema, { source: 'query' }),
  listAssignments
);

// POST /assignments
// v12: quiz + level now optional (mixed assignments allowed)
router.post(
  '/',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(createAssignmentSchema),
  createAssignment
);

// ─── Param routes ─────────────────────────────────────

// GET /assignments/:id
router.get(
  '/:id',
  protect,
  teacherOrAbove,
  validate(assignmentIdSchema, { source: 'params' }),
  getAssignment
);

// PATCH /assignments/:id
router.patch(
  '/:id',
  protect,
  teacherOrAbove,
  validate(assignmentIdSchema, { source: 'params' }),
  validate(updateAssignmentSchema),
  updateAssignment
);

// DELETE /assignments/:id
router.delete(
  '/:id',
  protect,
  teacherOrAbove,
  validate(assignmentIdSchema, { source: 'params' }),
  deleteAssignment
);

// PATCH /assignments/:id/activate
router.patch(
  '/:id/activate',
  protect,
  teacherOrAbove,
  validate(assignmentIdSchema, { source: 'params' }),
  validate(activateSchema),
  activateAssignment
);

// PATCH /assignments/:id/close
router.patch(
  '/:id/close',
  protect,
  teacherOrAbove,
  validate(assignmentIdSchema, { source: 'params' }),
  closeAssignment
);

// PATCH /assignments/:id/share
router.patch(
  '/:id/share',
  protect,
  teacherOrAbove,
  validate(assignmentIdSchema, { source: 'params' }),
  toggleShareLink
);

// GET /assignments/:id/results
router.get(
  '/:id/results',
  protect,
  teacherOrAbove,
  validate(assignmentIdSchema, { source: 'params' }),
  getResults
);

// GET /assignments/:id/export/pdf
router.get(
  '/:id/export/pdf',
  protect,
  teacherOrAbove,
  validate(assignmentIdSchema, { source: 'params' }),
  exportPDF
);

// GET /assignments/:id/export/excel
router.get(
  '/:id/export/excel',
  protect,
  teacherOrAbove,
  validate(assignmentIdSchema, { source: 'params' }),
  exportExcel
);

// POST /assignments/:id/copy-requests/resolve
router.post(
  '/:id/copy-requests/resolve',
  protect,
  teacherOrAbove,
  validate(assignmentIdSchema, { source: 'params' }),
  validate(copyResolveSchema),
  resolveCopyRequest
);

// PATCH /assignments/:id/students/:sid/permit-reattempt
router.patch(
  '/:id/students/:sid/permit-reattempt',
  protect,
  teacherOrAbove,
  validate(sidSchema, { source: 'params' }),
  validate(permitReAttemptSchema),
  permitReAttempt
);

module.exports = router;