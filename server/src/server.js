// server/src/server.js
const app = require('./app');
const env = require('./config/env');
const connectDB = require('./config/db');
const logger = require('./utils/logger');
const { initChampionshipCron } = require('./cron/championshipCron');

// ─── Global Crash Handlers ───────────────────────────────────────
process.on('uncaughtException', (err) => {
  logger.error(`💥 Uncaught Exception: ${err.message}\n${err.stack}`);
  process.exit(1);
});

const startServer = async () => {
  try {
    await connectDB();
    initChampionshipCron(); // Initialize cron

    const server = app.listen(env.port, () => {
      logger.info(`
╔══════════════════════════════════════════╗
║  🚀 Pro Riddler API running               ║
║  Mode:  ${env.nodeEnv.padEnd(32)}║
║  URL:   http://localhost:${env.port}             ║
║  Health: /api/health                     ║
╚══════════════════════════════════════════╝
      `);
    });

    process.on('unhandledRejection', (err) => {
      logger.error(`💥 Unhandled Rejection: ${err.message}`);
      server.close(() => process.exit(1));
    });

    process.on('SIGTERM', () => {
      logger.info('🛑 SIGTERM received, shutting down gracefully...');
      server.close(() => process.exit(0));
    });

  } catch (err) {
    logger.error(`❌ Server failed to start: ${err.message}`);
    process.exit(1);
  }
};

startServer();