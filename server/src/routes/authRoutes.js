// server/src/routes/authRoutes.js
const router = require('express').Router();

const authCtrl = require('../controllers/authController');
const validate = require('../middleware/validateRequest');
const { protect } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimiter');
const {
  signupSchema,
  loginSchema,
  collegeLoginSchema,
  refreshSchema,
  forgotPasswordSchema,
  resetPasswordSchema
} = require('../validators/authValidator');

// ════════════════════════════════════════════════════
//  Mounted at: /api/auth
//  Order matters: rate-limit → validate → controller
// ════════════════════════════════════════════════════

router.post(
  '/signup',
  authLimiter,                 // Pillar #1
  validate(signupSchema),      // Pillar #3
  authCtrl.signup
);

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  authCtrl.login
);

router.post(
  '/college-login',
  authLimiter,
  validate(collegeLoginSchema),
  authCtrl.collegeLogin
);

router.post(
  '/refresh',
  authLimiter,
  validate(refreshSchema),
  authCtrl.refresh
);

router.post(
  '/logout',
  protect,                     // must be logged in to log out
  authCtrl.logout
);

router.get(
  '/me',
  protect,                     // Pillar #4 — session check, not auth attempt
  authCtrl.me
);

// ─── Password Reset & Email Verification ─────────────

router.post(
  '/forgot-password',
  authLimiter,
  validate(forgotPasswordSchema),
  authCtrl.forgotPassword
);

router.post(
  '/reset-password/:token',
  authLimiter,
  validate(resetPasswordSchema),
  authCtrl.resetPassword
);

router.post(
  '/send-verification',
  protect,
  authCtrl.sendVerification
);

router.post(
  '/verify-email/:token',
  authCtrl.verifyEmail
);

module.exports = router;