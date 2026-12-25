// server/src/routes/programRoutes.js

'use strict';

const express = require('express');
const router  = express.Router();

const {
  createProgram,
  listPrograms,
  getProgram,
  updateProgram,
  deleteProgram,
  getProgramBatches,
} = require('../controllers/programController');

const { protect }         = require('../middleware/authMiddleware');
const { adminOnly, teacherOrAbove } = require('../middleware/adminMiddleware');
const { mutationLimiter } = require('../middleware/rateLimiter');
const validate            = require('../middleware/validateRequest');

const {
  createProgramSchema,
  updateProgramSchema,
  listProgramsSchema,
  programIdSchema,
} = require('../validators/programValidator');

// ── LITERALS before PARAMS ────────────────────────────────────────

router.get(
  '/',
  protect,
  teacherOrAbove,
  validate(listProgramsSchema, { source: 'query' }),
  listPrograms
);

router.post(
  '/',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(createProgramSchema),
  createProgram
);

// Batches under program — LITERAL before /:id
router.get(
  '/:id/batches',
  protect,
  teacherOrAbove,
  validate(programIdSchema, { source: 'params' }),
  getProgramBatches
);

router.get(
  '/:id',
  protect,
  teacherOrAbove,
  validate(programIdSchema, { source: 'params' }),
  getProgram
);

router.patch(
  '/:id',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(programIdSchema, { source: 'params' }),
  validate(updateProgramSchema),
  updateProgram
);

router.delete(
  '/:id',
  protect,
  adminOnly,
  validate(programIdSchema, { source: 'params' }),
  deleteProgram
);

module.exports = router;