// \server\src\config\env.js

require('dotenv').config();
const Joi = require('joi');

// ════════════════════════════════════════════════════
//  Validate every environment variable on boot.
//  If any required var is missing, server REFUSES to start.
//  Security Pillar #2: Strict Secrets Management.
// ════════════════════════════════════════════════════

const envSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),

  PORT: Joi.number().default(5000),

  MONGO_URI: Joi.string().required().messages({
    'any.required': 'MONGO_URI is missing in .env',
  }),

  JWT_SECRET: Joi.string().min(32).required().messages({
    'string.min':   'JWT_SECRET must be at least 32 characters',
    'any.required': 'JWT_SECRET is missing in .env',
  }),

  JWT_REFRESH_SECRET: Joi.string().min(32).required(),

  JWT_EXPIRES_IN:         Joi.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),
  COOKIE_EXPIRES_IN:      Joi.number().default(7),

  CLIENT_URL: Joi.string().uri().default('http://localhost:5173'),

  BCRYPT_SALT_ROUNDS:      Joi.number().min(10).max(15).default(12),
  RATE_LIMIT_WINDOW_MS:    Joi.number().default(15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: Joi.number().default(100),
  AUTH_RATE_LIMIT_MAX:     Joi.number().default(100),

  DEFAULT_ADMIN_EMAIL:    Joi.string().email().required(),
  DEFAULT_ADMIN_PASSWORD: Joi.string().min(8).required(),

  GROQ_API_KEY: Joi.string().optional()
    .description('Groq API key for AI question generation'),

  // ─── Cloudinary (optional — avatar upload) ──────────
  // Server starts without these but avatar upload will fail
  CLOUDINARY_CLOUD_NAME: Joi.string().optional().allow(''),
  CLOUDINARY_API_KEY:    Joi.string().optional().allow(''),
  CLOUDINARY_API_SECRET:  Joi.string().optional().allow(''),

  // ─── Resend (optional — system emails) ──────────────
  // Server starts without this but email notifications won't send
  RESEND_API_KEY: Joi.string().optional().allow(''),

}).unknown(true);

const { value: env, error } = envSchema.validate(process.env, {
  abortEarly:    false,
  stripUnknown:  false,
});

if (error) {
  console.error('\n❌ Invalid environment configuration:\n');
  error.details.forEach((d) => console.error(`   • ${d.message}`));
  console.error('\n💡 Fix your .env file and try again.\n');
  process.exit(1);
}

// ─── Warn (not crash) if optional services missing ────
const warnings = [];
if (!env.CLOUDINARY_CLOUD_NAME) warnings.push('CLOUDINARY_CLOUD_NAME not set — avatar upload disabled');
if (!env.CLOUDINARY_API_KEY)    warnings.push('CLOUDINARY_API_KEY not set — avatar upload disabled');
if (!env.CLOUDINARY_API_SECRET) warnings.push('CLOUDINARY_API_SECRET not set — avatar upload disabled');
if (!env.RESEND_API_KEY)        warnings.push('RESEND_API_KEY not set — system emails disabled');
if (!env.GROQ_API_KEY)          warnings.push('GROQ_API_KEY not set — AI features disabled');

if (warnings.length) {
  console.warn('\n⚠️  Optional services not configured:');
  warnings.forEach((w) => console.warn(`   • ${w}`));
  console.warn('');
}

module.exports = {
  nodeEnv: env.NODE_ENV,
  port:    env.PORT,
  isProd:  env.NODE_ENV === 'production',
  isDev:   env.NODE_ENV === 'development',

  mongo: {
    uri: env.MONGO_URI,
  },

  jwt: {
    secret:           env.JWT_SECRET,
    refreshSecret:    env.JWT_REFRESH_SECRET,
    expiresIn:        env.JWT_EXPIRES_IN,
    refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,
    cookieExpiresIn:  env.COOKIE_EXPIRES_IN,
  },

  cors: {
    clientUrl: env.CLIENT_URL,
  },

  bcrypt: {
    saltRounds: env.BCRYPT_SALT_ROUNDS,
  },

  rateLimit: {
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max:      env.RATE_LIMIT_MAX_REQUESTS,
    authMax:  env.AUTH_RATE_LIMIT_MAX,
  },

  defaultAdmin: {
    email:    env.DEFAULT_ADMIN_EMAIL,
    password: env.DEFAULT_ADMIN_PASSWORD,
  },

  groq: {
    apiKey: env.GROQ_API_KEY || null,
  },

  // ─── Cloudinary ─────────────────────────────────────
  cloudinary: {
    cloudName: env.CLOUDINARY_CLOUD_NAME || null,
    apiKey:    env.CLOUDINARY_API_KEY    || null,
    apiSecret: env.CLOUDINARY_API_SECRET  || null,
    // true only when all 3 vars present
    enabled:   !!(
      env.CLOUDINARY_CLOUD_NAME &&
      env.CLOUDINARY_API_KEY    &&
      env.CLOUDINARY_API_SECRET
    ),
  },

  // ─── Resend (server-side emails) ────────────────────
  resend: {
    apiKey:  env.RESEND_API_KEY || null,
    enabled: !!env.RESEND_API_KEY,
  },
};