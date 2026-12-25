// server/src/app.js
//
// v12.1 FIX: removed broken /api → /api/v1 redirect.
// That redirect was catching requests that didn't match the routes
// (because routes/index.js had double /v1/ prefix) and redirecting
// to /api/v1/v1/... — creating an infinite "double v1" loop.
// Now routes/index.js mounts without /v1/ prefix, so /api/v1 is the
// single source of truth. No redirect needed.

const express      = require('express');
const cors         = require('cors');
const helmet       = require('helmet');
const compression  = require('compression');
const cookieParser = require('cookie-parser');
const morgan       = require('morgan');
const hpp          = require('hpp');
const mongoose     = require('mongoose');

const env         = require('./config/env');
const corsOptions = require('./config/cors');
const logger      = require('./utils/logger');

const { sanitizeInput } = require('./middleware/sanitizeInput');
const { apiLimiter }    = require('./middleware/rateLimiter');
const errorHandler      = require('./middleware/errorHandler');
const notFound          = require('./middleware/notFound');

const app = express();

app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy:     env.isProd ? undefined : false,
  crossOriginEmbedderPolicy: false,
  hsts: env.isProd ? {
    maxAge:            31536000,
    includeSubDomains: true,
    preload:           true,
  } : false,
}));

app.use(cors(corsOptions));

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

app.use(sanitizeInput);
app.use(hpp());

app.use(compression());

if (env.isDev) {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined', {
    stream: { write: (msg) => logger.info(msg.trim()) },
    skip: (req) => req.url === '/api/health',
  }));
}

// ─── Health check (must be BEFORE rate limiters to avoid lockouts) ──
app.get('/api/health', async (req, res) => {
  try {
    const dbState  = mongoose.connection.readyState;
    const dbStatus = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    }[dbState];

    const isHealthy = dbState === 1;

    res.status(isHealthy ? 200 : 503).json({
      success:   isHealthy,
      message:   isHealthy
        ? 'Pro Riddler API is healthy'
        : 'API degraded - database issue',
      timestamp: new Date().toISOString(),
      env:       env.nodeEnv,
      database:  dbStatus,
      uptime:    Math.floor(process.uptime()),
    });
  } catch (error) {
    logger.error('Health check failed:', error);
    res.status(503).json({
      success: false,
      message: 'Health check failed',
      error:   env.isDev ? error.message : 'Internal server error',
    });
  }
});

app.use('/api', apiLimiter);

// ─── Mount all routes at /api/v1 ──────────────────────────────────
// routes/index.js mounts sub-routers WITHOUT /v1/ prefix.
// The /api/v1 prefix is applied here, single source of truth.
app.use('/api/v1', require('./routes'));

// ─── 404 catcher + error handler (must be last) ───────────────────
app.use(notFound);
app.use(errorHandler);

// ─── Process-level error handlers ─────────────────────────────────
process.on('uncaughtException', (error) => {
  logger.error('UNCAUGHT EXCEPTION - Shutting down...', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('UNHANDLED REJECTION - Shutting down...', { reason, promise });
  process.exit(1);
});

const gracefulShutdown = (signal) => {
  logger.info(`${signal} received - Starting graceful shutdown...`);

  if (app.locals.server) {
    app.locals.server.close(() => {
      logger.info('HTTP server closed');

      mongoose.connection.close(false, () => {
        logger.info('MongoDB connection closed');
        process.exit(0);
      });
    });

    setTimeout(() => {
      logger.error('Forcing shutdown after timeout');
      process.exit(1);
    }, 10000);
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT',  () => gracefulShutdown('SIGINT'));

module.exports = app;