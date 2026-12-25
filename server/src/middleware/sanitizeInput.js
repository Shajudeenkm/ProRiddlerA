// server/src/middleware/sanitizeInput.js
const DOMPurify = require('isomorphic-dompurify');

// ════════════════════════════════════════════════════
//  Security Pillar #3: Input Sanitization
//  Express 5 compatible — does NOT reassign req.query
//  (which is now a getter-only property in Express 5).
// ════════════════════════════════════════════════════

/**
 * Recursively walks an object and:
 *   1. Strips MongoDB operators ($, .) from keys (NoSQL injection)
 *   2. Sanitizes HTML/XSS in string values
 */
const sanitizeValue = (value) => {
  if (typeof value === 'string') {
    // Strip XSS payloads but keep safe text
    return DOMPurify.sanitize(value, {
      ALLOWED_TAGS: [],    // strip all HTML by default
      ALLOWED_ATTR: []
    });
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value && typeof value === 'object') {
    return sanitizeObject(value);
  }
  return value;
};

const sanitizeObject = (obj) => {
  const clean = {};
  for (const key in obj) {
    // Strip Mongo operators from keys ($gt, $where, ., etc.)
    if (key.includes('$') || key.includes('.')) continue;
    clean[key] = sanitizeValue(obj[key]);
  }
  return clean;
};

/**
 * Sanitizes req.body and req.params IN-PLACE (mutation allowed).
 * Skips req.query because Express 5 makes it read-only — we read
 * from req.query but always sanitize at the controller level instead.
 */
const sanitizeInput = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    // Mutate in-place since params is also restricted in Express 5
    for (const key of Object.keys(req.params)) {
      req.params[key] = sanitizeValue(req.params[key]);
    }
  }
  next();
};

/**
 * Helper to sanitize a single query param on demand inside controllers.
 * Usage: const search = sanitizeQuery(req.query.q);
 */
const sanitizeQuery = (value) => sanitizeValue(value);

module.exports = { sanitizeInput, sanitizeQuery };