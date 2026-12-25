// server/src/routes/teacherRoutes.js

const express = require('express');
const router  = express.Router();

const {
  getInvite,
  regenerateInvite,
  getTeacherPreview,
  joinViaCode,
  getMyStudents,
  approveStudent,
  rejectStudent,
  removeStudent,
  getDashboard,
  getMyTeachers,
} = require('../controllers/teacherController');

const { protect }                    = require('../middleware/authMiddleware');
const { restrictTo, teacherOrAbove } = require('../middleware/adminMiddleware');
const { mutationLimiter }            = require('../middleware/rateLimiter');
const validate                       = require('../middleware/validateRequest');
const { ROLES }                      = require('../utils/roles');
const Joi                            = require('joi');

// ─── Validators (inline — small schemas) ────────────────

const joinSchema = Joi.object({
  code: Joi.string().pattern(/^\d{5}$/).required()
    .messages({ 'string.pattern.base': 'Code must be exactly 5 digits' }),
});

// FIX (Bug 29 + 30): raised limit cap from 50 to 200
//   so AssignmentCreate + ClassDetail "Add Students" modals can load
//   full rosters in one request without pagination juggling
const studentQuerySchema = Joi.object({
  status: Joi.string().valid('pending', 'active', 'rejected', 'removed', 'all').default('active'),
  page:   Joi.number().integer().min(1).default(1),
  limit:  Joi.number().integer().min(1).max(200).default(20),
  search: Joi.string().trim().max(80).allow('').default(''),
});

const rejectSchema = Joi.object({
  reason: Joi.string().trim().max(200).allow('').default(''),
});

const mongoId = Joi.string().hex().length(24);
const idSchema = Joi.object({ id: mongoId.required() });

// ════════════════════════════════════════════════════
//  ROUTE ORDER: literals before params
// ════════════════════════════════════════════════════

// ─── Teacher invite ──────────────────────────────────
// GET  /teacher/invite
router.get('/invite', protect, teacherOrAbove, getInvite);

// POST /teacher/invite/regenerate
router.post(
  '/invite/regenerate',
  protect,
  teacherOrAbove,
  mutationLimiter,
  regenerateInvite
);

// ─── Teacher dashboard ───────────────────────────────
// GET  /teacher/dashboard
router.get('/dashboard', protect, teacherOrAbove, getDashboard);

// ─── Teacher student management ─────────────────────
// GET  /teacher/students?status=pending&page=1&limit=200
// FIX (Bug 28): changed restrictTo(TEACHER) → teacherOrAbove
//   so college admins + platform admins can also manage students
//   (they often need to view rosters for their teachers' classes)
router.get(
  '/students',
  protect,
  teacherOrAbove,
  validate(studentQuerySchema, { source: 'query' }),
  getMyStudents
);

// PATCH /teacher/students/:id/approve
router.patch(
  '/students/:id/approve',
  protect,
  teacherOrAbove,
  validate(idSchema, { source: 'params' }),
  approveStudent
);

// PATCH /teacher/students/:id/reject
router.patch(
  '/students/:id/reject',
  protect,
  teacherOrAbove,
  validate(idSchema, { source: 'params' }),
  validate(rejectSchema),
  rejectStudent
);

// DELETE /teacher/students/:id
router.delete(
  '/students/:id',
  protect,
  teacherOrAbove,
  validate(idSchema, { source: 'params' }),
  removeStudent
);

// ─── Public: teacher preview via code ───────────────
// GET /teachers/:code/preview  (no auth required)
// NOTE: mounted separately — see index.js
// (handled in /teachers prefix, not /teacher)

// ─── Student: join via code ──────────────────────────
// POST /teachers/join
// NOTE: mounted separately — see index.js

// ─── Student: get my teachers ────────────────────────
// GET /student/teachers
router.get(
  '/my-teachers',
  protect,
  restrictTo(ROLES.STUDENT),
  getMyTeachers
);

module.exports = router;