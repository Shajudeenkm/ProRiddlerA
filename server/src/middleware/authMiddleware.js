// server/src/middleware/authMiddleware.js
const User = require('../models/User');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/jwt');

// ════════════════════════════════════════════════════
//  Security Pillar #4: Granular Auth
//  `protect`  → requires a valid access token cookie
//  Decoded user is attached to req.user
// ════════════════════════════════════════════════════

const protect = asyncHandler(async (req, res, next) => {
  // 1. Get token from httpOnly cookie (preferred) OR Authorization header (Bearer)
  let token = req.cookies?.accessToken;
  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    throw new ApiError(401, 'Not authenticated. Please log in.');
  }

  // 2. Verify token signature + expiry
  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired token');
  }

  // 3. Confirm the user still exists & is active
  const user = await User.findById(decoded.sub);
  if (!user) throw new ApiError(401, 'User no longer exists');
  if (!user.isActive) throw new ApiError(403, 'Account is deactivated');
  if (user.isLocked) throw new ApiError(423, 'Account is temporarily locked');

  // 4. Attach to request for downstream handlers
  req.user = user;
  next();
});

/**
 * Optional auth — sets req.user if a valid token is present,
 * otherwise just continues. Used for endpoints that work both
 * authenticated and anonymously (e.g., public quiz listing).
 */
const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.accessToken;
  if (!token) return next();
  try {
    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub);
    if (user && user.isActive && !user.isLocked) {
      req.user = user;
    }
  } catch (_err) {
    // Silently ignore — user just stays anonymous
  }
  next();
});

module.exports = { protect, optionalAuth };