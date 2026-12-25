// \server\src\routes\teacherPublicRoutes.js
// Mounted at /api/v1/teachers (plural — student-facing + public)

const express = require('express');
const router  = express.Router();

const {
  getTeacherPreview,
  joinViaCode,
  getMyTeachers,
} = require('../controllers/teacherController');

const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { restrictTo }            = require('../middleware/adminMiddleware');
const { mutationLimiter }       = require('../middleware/rateLimiter');
const validate                  = require('../middleware/validateRequest');
const { ROLES }                 = require('../utils/roles');
const Joi                       = require('joi');

const joinSchema = Joi.object({
  code: Joi.string()
    .pattern(/^\d{5}$/)
    .required()
    .messages({ 'string.pattern.base': 'Code must be exactly 5 digits' }),
});

// ─── Route order: literals before params ────────────────

// POST /teachers/join — student submits invite code
router.post(
  '/join',
  protect,
  restrictTo(ROLES.STUDENT),
  mutationLimiter,
  validate(joinSchema),
  joinViaCode
);

// GET /teachers/my-teachers — student sees their teachers
router.get(
  '/my-teachers',
  protect,
  restrictTo(ROLES.STUDENT),
  getMyTeachers
);

// GET /teachers/:code/preview — public teacher profile via code
// optionalAuth: logged-in users get relationship status too
router.get(
  '/:code/preview',
  optionalAuth,
  getTeacherPreview
);

module.exports = router;