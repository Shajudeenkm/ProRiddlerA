// server/src/utils/jwt.js
const jwt = require('jsonwebtoken');
const env = require('../config/env');

// ════════════════════════════════════════════════════
//  JWT helpers — used by auth controller + middleware
// ════════════════════════════════════════════════════

const signAccessToken = (payload) =>
  jwt.sign(payload, env.jwt.secret, { expiresIn: env.jwt.expiresIn });

const signRefreshToken = (payload) =>
  jwt.sign(payload, env.jwt.refreshSecret, { expiresIn: env.jwt.refreshExpiresIn });

const verifyAccessToken = (token) =>
  jwt.verify(token, env.jwt.secret);

const verifyRefreshToken = (token) =>
  jwt.verify(token, env.jwt.refreshSecret);

const decodeToken = (token) => jwt.decode(token);

/**
 * Standard cookie options for httpOnly auth cookies.
 * `secure: true` is auto-enabled in production (requires HTTPS).
 */
const cookieOptions = (maxAgeMs) => ({
  httpOnly: true,
  secure: env.isProd,
  sameSite: env.isProd ? 'strict' : 'lax',
  maxAge: maxAgeMs,
  path: '/'
});

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken,
  cookieOptions
};