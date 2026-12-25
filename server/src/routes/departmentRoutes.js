// server/src/routes/departmentRoutes.js

'use strict';

const express = require('express');
const router  = express.Router();

const {
  createDepartment,
  listDepartments,
  getDepartment,
  updateDepartment,
  deleteDepartment,
  getDepartmentPrograms,
} = require('../controllers/departmentController');

const { protect }         = require('../middleware/authMiddleware');
const { adminOnly, teacherOrAbove } = require('../middleware/adminMiddleware');
const { mutationLimiter } = require('../middleware/rateLimiter');
const validate            = require('../middleware/validateRequest');

const {
  createDepartmentSchema,
  updateDepartmentSchema,
  listDepartmentsSchema,
  departmentIdSchema,
} = require('../validators/departmentValidator');

// ── LITERALS before PARAMS ────────────────────────────────────────

// List departments (teacherOrAbove — college filter required for non-admin)
router.get(
  '/',
  protect,
  teacherOrAbove,
  validate(listDepartmentsSchema, { source: 'query' }),
  listDepartments
);

// Create department
router.post(
  '/',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(createDepartmentSchema),
  createDepartment
);

// Get programs under a department — LITERAL before /:id
router.get(
  '/:id/programs',
  protect,
  teacherOrAbove,
  validate(departmentIdSchema, { source: 'params' }),
  getDepartmentPrograms
);

// Get single department
router.get(
  '/:id',
  protect,
  teacherOrAbove,
  validate(departmentIdSchema, { source: 'params' }),
  getDepartment
);

// Update department
router.patch(
  '/:id',
  protect,
  teacherOrAbove,
  mutationLimiter,
  validate(departmentIdSchema, { source: 'params' }),
  validate(updateDepartmentSchema),
  updateDepartment
);

// Delete department (admin only — soft delete)
router.delete(
  '/:id',
  protect,
  adminOnly,
  validate(departmentIdSchema, { source: 'params' }),
  deleteDepartment
);

module.exports = router;