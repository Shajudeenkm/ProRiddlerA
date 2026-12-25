// server/src/config/cors.js
const env = require('./env');
const logger = require('../utils/logger');

// Static allowed origins
const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'https://pro-riddler.vercel.app',
];

// Dev tunnel pattern (VS Code devtunnels.ms + GitHub Codespaces + Gitpod)
const DEV_TUNNEL_PATTERNS = [
  /^https:\/\/[a-z0-9-]+-\d+\.inc\d+\.devtunnels\.ms$/,   // VS Code devtunnels
  /^https:\/\/[a-z0-9-]+\.preview\.app\.github\.dev$/,      // GitHub Codespaces
  /^https:\/\/[a-z0-9-]+\.gitpod\.io$/,                     // Gitpod
];

// Vercel deployment URLs (production + preview deployments)
const VERCEL_PATTERNS = [
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/,
];

// Production origins from env (strip trailing slash if present)
if (env.clientUrl) {
  const normalizedClientUrl = env.clientUrl.replace(/\/+$/, '');
  if (!ALLOWED_ORIGINS.includes(normalizedClientUrl)) {
    ALLOWED_ORIGINS.push(normalizedClientUrl);
  }
}

const isAllowedOrigin = (origin) => {
  // Same-origin requests (no Origin header — e.g. Postman, server-to-server)
  if (!origin) return true;

  // Check static list
  if (ALLOWED_ORIGINS.includes(origin)) return true;

  // Allow any Vercel deployment URL
  for (const pattern of VERCEL_PATTERNS) {
    if (pattern.test(origin)) return true;
  }

  // In development: allow dev tunnel patterns
  if (!env.isProd) {
    for (const pattern of DEV_TUNNEL_PATTERNS) {
      if (pattern.test(origin)) return true;
    }
  }

  return false;
};

const corsOptions = {
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      callback(null, true);
    } else {
      const err = new Error(`CORS: Origin ${origin} not allowed`);
      logger.error(err.message);
      callback(err);
    }
  },
  credentials: true,           // required for httpOnly cookies
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
  ],
  exposedHeaders: ['Content-Disposition'],  // needed for PDF/Excel downloads
  maxAge: 86400,               // preflight cache: 24 hours
};

module.exports = corsOptions;