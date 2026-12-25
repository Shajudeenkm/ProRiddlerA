// server/src/routes/batchRoutes.js

'use strict';

const express = require('express');
const router  = express.Router();

const {
  createBatch,
  listBatches,
  getBatch,
  updateBatch,
  addStudents,
  updateStudent,
  removeStudent,
  promoteBatch,
  createDemoteRequest,
  listDemoteRequests,
  resolveDemoteRequest,
} = require('../controllers/batchController');

const { protect }         = require('../middleware/authMiddleware');
const { teacherOrAbove }  = require('../middleware/adminMiddleware');
const { mutationLimiter } = require('../middleware/rateLimiter');
const validate            = require('../middleware/validateRequest');

const {
  createBatchSchema,
  updateBatchSchema,
  listBatchesSchema,
  batchIdSchema,
  addStudentsSchema,
  updateStudentSchema,
  promoteBatchSchema,
  demoteRequestSchema,
  resolveDemoteSchema,
  demoteReqIdSchema,
} = require('../validators/batchValidator');

// ════════════════════════════════════════════════════
//  ROUTE ORDER: LITERALS before PARAMS
// ════════════════════════════════════════════════════

// ── List + Create ─────────────────────────────────────────────────
router.get(
  '/',
  protect,
  teacherOrAbove,
  validate(listBatchesSchema, { source: 'query' }),
  listBatches
);

router.post(
  '/',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(createBatchSchema),
  createBatch
);

// ── Literal sub-routes BEFORE /:id ───────────────────────────────
// (none at top level — all sub-routes hang off /:id)

// ── Single batch ─────────────────────────────────────────────────
router.get(
  '/:id',
  protect,
  teacherOrAbove,
  validate(batchIdSchema, { source: 'params' }),
  getBatch
);

router.patch(
  '/:id',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(batchIdSchema, { source: 'params' }),
  validate(updateBatchSchema),
  updateBatch
);

// ── Students ──────────────────────────────────────────────────────

// Add students bulk — LITERAL 'students/bulk' before /:userId
router.post(
  '/:id/students/bulk',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(batchIdSchema, { source: 'params' }),
  validate(addStudentsSchema),
  addStudents
);

// Update single student (roll/register number)
router.patch(
  '/:id/students/:userId',
  protect,
  teacherOrAbove,
  validate(batchIdSchema, { source: 'params' }),
  validate(updateStudentSchema),
  updateStudent
);

// Remove student
router.delete(
  '/:id/students/:userId',
  protect,
  teacherOrAbove,
  validate(batchIdSchema, { source: 'params' }),
  removeStudent
);

// ── Promote ───────────────────────────────────────────────────────
router.post(
  '/:id/promote',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(batchIdSchema, { source: 'params' }),
  validate(promoteBatchSchema),
  promoteBatch
);

// ── Demote requests ───────────────────────────────────────────────

// List demote requests (college admin)
router.get(
  '/:id/demote-requests',
  protect,
  teacherOrAbove,
  validate(batchIdSchema, { source: 'params' }),
  listDemoteRequests
);

// Create demote request (teacher)
router.post(
  '/:id/demote-requests',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(batchIdSchema, { source: 'params' }),
  validate(demoteRequestSchema),
  createDemoteRequest
);

// Resolve demote request (college admin approve/reject)
router.patch(
  '/:id/demote-requests/:reqId',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(demoteReqIdSchema, { source: 'params' }),
  validate(resolveDemoteSchema),
  resolveDemoteRequest
);

module.exports = router;