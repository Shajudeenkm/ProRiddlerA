// \server\src\controllers\authController.js

const User       = require('../models/User');
const ApiError   = require('../utils/apiError');
const ApiResponse = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const env        = require('../config/env');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  cookieOptions,
} = require('../utils/jwt');
const {
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendVerificationEmail
} = require('../services/emailService');
const { generateSecureToken, hashToken } = require('../utils/token');

// ════════════════════════════════════════════════════
//  Auth Controller — signup, login, logout, refresh, me
// ════════════════════════════════════════════════════

const msFromDuration = (str) => {
  const n = parseInt(str, 10);
  if (str.endsWith('m')) return n * 60 * 1000;
  if (str.endsWith('h')) return n * 60 * 60 * 1000;
  if (str.endsWith('d')) return n * 24 * 60 * 60 * 1000;
  return n;
};

const ACCESS_MS  = msFromDuration(env.jwt.expiresIn);
const REFRESH_MS = msFromDuration(env.jwt.refreshExpiresIn);

const sendAuthResponse = async (user, statusCode, res, req) => {
  const accessToken  = signAccessToken({ sub: user._id.toString(), role: user.role });
  const refreshToken = signRefreshToken({ sub: user._id.toString(), type: 'refresh' });

  user.refreshTokens = (user.refreshTokens || []).filter(
    (t) => t.createdAt > new Date(Date.now() - REFRESH_MS)
  );
  user.refreshTokens.push({
    token:     refreshToken,
    userAgent: req.headers['user-agent'] || '',
  });
  await user.save({ validateBeforeSave: false });

  res
    .status(statusCode)
    .cookie('accessToken',  accessToken,  cookieOptions(ACCESS_MS))
    .cookie('refreshToken', refreshToken, cookieOptions(REFRESH_MS))
    .json(new ApiResponse(statusCode, { user, accessToken }, 'Success'));
};

// ─── POST /auth/signup ───────────────────────────────
const signup = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  const existing = await User.findOne({ email });
  if (existing) throw new ApiError(409, 'Email already registered');

  const user = await User.create({
    name,
    email,
    passwordHash: password, // pre-save hook hashes it
    role,
  });

  // Welcome email — fire and forget (never block signup response)
  sendWelcomeEmail({ to: email, name }).catch(() => {});

  await sendAuthResponse(user, 201, res, req);
});

// ─── POST /auth/login ────────────────────────────────
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User
    .findOne({ email })
    .select('+passwordHash +refreshTokens');

  if (!user) throw new ApiError(401, 'Invalid credentials');
  if (!user.isActive) throw new ApiError(403, 'Account is deactivated');
  if (user.isLocked) {
    const mins = Math.ceil((user.lockUntil - Date.now()) / 60000);
    throw new ApiError(423, `Account locked. Try again in ${mins} minute(s).`);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    await user.incLoginAttempts();
    throw new ApiError(401, 'Invalid credentials');
  }

  await user.resetLoginAttempts();
  await sendAuthResponse(user, 200, res, req);
});

// ─── POST /auth/logout ───────────────────────────────
const logout = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  if (refreshToken && req.user) {
    const user = await User.findById(req.user._id).select('+refreshTokens');
    if (user) {
      user.refreshTokens = (user.refreshTokens || []).filter(
        (t) => t.token !== refreshToken
      );
      await user.save({ validateBeforeSave: false });
    }
  }

  res
    .clearCookie('accessToken',  cookieOptions(0))
    .clearCookie('refreshToken', cookieOptions(0))
    .json(new ApiResponse(200, null, 'Logged out successfully'));
});

// ─── POST /auth/refresh ──────────────────────────────
const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!token) throw new ApiError(401, 'Refresh token missing');

  let decoded;
  try { decoded = verifyRefreshToken(token); }
  catch { throw new ApiError(401, 'Invalid or expired refresh token'); }

  const user = await User.findById(decoded.sub).select('+refreshTokens');
  if (!user || !user.isActive) throw new ApiError(401, 'User not found');

  const stored = (user.refreshTokens || []).find((t) => t.token === token);
  if (!stored) throw new ApiError(401, 'Refresh token revoked');

  user.refreshTokens = user.refreshTokens.filter((t) => t.token !== token);
  await user.save({ validateBeforeSave: false });

  await sendAuthResponse(user, 200, res, req);
});

// ─── GET /auth/me ────────────────────────────────────
const me = asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, { user: req.user }, 'OK'));
});

// ─── POST /auth/forgot-password ──────────────────────
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  // Security: Don't reveal if user exists, but send email if it does
  if (user && user.isActive) {
    const { rawToken, hashedToken } = generateSecureToken();
    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${env.cors.clientUrl}/reset-password/${rawToken}`;
    await sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl });
  }

  res.json(new ApiResponse(200, null, 'If an account exists with that email, a reset link has been sent.'));
});

// ─── POST /auth/reset-password/:token ────────────────
const resetPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  const hashedToken = hashToken(token);
  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  }).select('+passwordHash');

  if (!user) throw new ApiError(400, 'Invalid or expired reset token');

  user.passwordHash = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.loginAttempts = 0;
  user.lockUntil = null;

  await user.save(); // validation runs here (password length)

  res.json(new ApiResponse(200, null, 'Password reset successful. Please login with your new password.'));
});

// ─── POST /auth/send-verification ────────────────────
const sendVerification = asyncHandler(async (req, res) => {
  if (req.user.isEmailVerified) {
    throw new ApiError(400, 'Email is already verified');
  }

  const { rawToken, hashedToken } = generateSecureToken();
  const user = await User.findById(req.user._id);

  user.emailVerificationToken = hashedToken;
  user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  await user.save({ validateBeforeSave: false });

  const verifyUrl = `${env.cors.clientUrl}/verify-email/${rawToken}`;
  await sendVerificationEmail({ to: user.email, name: user.name, verifyUrl });

  res.json(new ApiResponse(200, null, 'Verification email sent.'));
});

// ─── POST /auth/verify-email/:token ─────────────────
const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const hashedToken = hashToken(token);

  const user = await User.findOne({
    emailVerificationToken: hashedToken,
    emailVerificationExpires: { $gt: Date.now() },
  });

  if (!user) throw new ApiError(400, 'Invalid or expired verification token');

  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save({ validateBeforeSave: false });

  res.json(new ApiResponse(200, null, 'Email verified successfully.'));
});

const College = require('../models/College');

// ─── POST /auth/college-login ───────────────────────
const collegeLogin = asyncHandler(async (req, res) => {
  const { email, password, collegeCode } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash +refreshTokens');
  if (!user) throw new ApiError(401, 'Invalid credentials');

  // 1. Verify college association
  const college = await College.findOne({ code: collegeCode });
  if (!college) throw new ApiError(404, 'College not found');
  if (user.college?.toString() !== college._id.toString()) {
     throw new ApiError(403, 'User not associated with this college');
  }

  // 2. Verify account status
  if (!user.isActive) throw new ApiError(403, 'Account is deactivated');
  if (user.isLocked) {
    const mins = Math.ceil((user.lockUntil - Date.now()) / 60000);
    throw new ApiError(423, `Account locked. Try again in ${mins} minute(s).`);
  }

  // 3. Verify password
  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    await user.incLoginAttempts();
    throw new ApiError(401, 'Invalid credentials');
  }

  await user.resetLoginAttempts();
  await sendAuthResponse(user, 200, res, req);
});

module.exports = {
  signup,
  login,
  collegeLogin,
  logout,
  refresh,
  me,
  forgotPassword,
  resetPassword,
  sendVerification,
  verifyEmail
};