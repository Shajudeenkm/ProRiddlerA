// server/src/routes/userRoutes.js

const router = require('express').Router();

const {
  updateMyProfile,
  updateMyEmail,
  uploadAvatar,
  deleteAvatar,
} = require('../controllers/userController');

const validate            = require('../middleware/validateRequest');
const { protect }         = require('../middleware/authMiddleware');
const { mutationLimiter } = require('../middleware/rateLimiter');
const { avatarUpload }    = require('../config/multer');
const {
  updateProfileSchema,
  updateEmailSchema,
} = require('../validators/userValidator');

// ─── Route order: literals before params ────────────────

// PATCH /users/me — update name + bio
router.patch(
  '/me',
  protect,
  validate(updateProfileSchema),
  updateMyProfile
);

// PATCH /users/me/email — update email (requires current password)
router.patch(
  '/me/email',
  protect,
  mutationLimiter,
  validate(updateEmailSchema),
  updateMyEmail
);

// POST /users/avatar — upload profile image
router.post(
  '/avatar',
  protect,
  mutationLimiter,
  avatarUpload.single('avatar'),
  uploadAvatar
);

// DELETE /users/avatar — remove profile image
router.delete(
  '/avatar',
  protect,
  deleteAvatar
);

module.exports = router;