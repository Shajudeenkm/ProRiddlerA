// server/src/middleware/rateLimiter.js
const rateLimit = require('express-rate-limit');
const env = require('../config/env');

// ════════════════════════════════════════════════════
//  Security Pillar #1: Rate Limiting
// ════════════════════════════════════════════════════

// General API limiter
const apiLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.max,
  message: { success: false, message: 'Too many requests. Try again later.' },
  standardHeaders: true,
  legacyHeaders: false
});

// Strict limiter for auth endpoints (brute-force protection)
const authLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.authMax,
  message: { success: false, message: 'Too many authentication attempts. Try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true
});

// Tight limiter for sensitive mutations (e.g., score submissions)
const mutationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { success: false, message: 'Submitting too fast. Slow down.' }
});

module.exports = { apiLimiter, authLimiter, mutationLimiter };