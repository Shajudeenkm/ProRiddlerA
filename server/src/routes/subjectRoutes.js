// server/src/routes/subjectRoutes.js
//
// v12 fixes:
//   BUG A: validate(schema, 'query') → validate(schema, { source: 'query' })
//          validate(schema, 'params') → validate(schema, { source: 'params' })
//   BUG B: POST /request moved BEFORE GET /:id (Express 5 literal-first rule)

'use strict';

const express  = require('express');
const router   = express.Router();
const ctrl     = require('../controllers/subjectController');

const { protect }                     = require('../middleware/authMiddleware');
const { adminOnly, teacherOrAbove }   = require('../middleware/adminMiddleware');
const { mutationLimiter }             = require('../middleware/rateLimiter');
const validate                        = require('../middleware/validateRequest');

const {
  createSubjectSchema,
  updateSubjectSchema,
  approveSubjectSchema,
  listSubjectsQuerySchema,
  subjectIdParamSchema,
} = require('../validators/subjectValidator');

// ════════════════════════════════════════════════════
//  Mounted at: /api/v1/subjects
//  ROUTE ORDER: literals BEFORE params (Express 5)
// ════════════════════════════════════════════════════

// ─── Literal routes FIRST ────────────────────────────────────────

// GET / — public list (CategoryGrid fetches this, guests see all approved)
router.get(
  '/',
  validate(listSubjectsQuerySchema, { source: 'query' }),
  ctrl.listSubjects
);

// POST /request — teacher+ requests a new subject
// MUST be before /:id — otherwise Express matches /request as :id
router.post(
  '/request',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(createSubjectSchema),
  ctrl.requestSubject
);

// POST / — admin creates subject directly
router.post(
  '/',
  protect,
  adminOnly,
  mutationLimiter,
  validate(createSubjectSchema),
  ctrl.createSubject
);

// ─── Param routes AFTER all literals ─────────────────────────────

// GET /:id — public
router.get(
  '/:id',
  validate(subjectIdParamSchema, { source: 'params' }),
  ctrl.getSubject
);

// PATCH /:id — admin updates subject
router.patch(
  '/:id',
  protect,
  adminOnly,
  mutationLimiter,
  validate(subjectIdParamSchema, { source: 'params' }),
  validate(updateSubjectSchema),
  ctrl.updateSubject
);

// PATCH /:id/approve — admin approves/rejects subject request
// NOTE: /:id/approve is safe after /:id because Express matches
//       the most specific suffix — no reordering needed here
router.patch(
  '/:id/approve',
  protect,
  adminOnly,
  validate(subjectIdParamSchema, { source: 'params' }),
  validate(approveSubjectSchema),
  ctrl.approveSubject
);

// DELETE /:id — admin soft-deletes subject
router.delete(
  '/:id',
  protect,
  adminOnly,
  validate(subjectIdParamSchema, { source: 'params' }),
  ctrl.deleteSubject
);

module.exports = router;