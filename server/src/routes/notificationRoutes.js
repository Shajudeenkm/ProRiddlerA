// server/src/routes/notificationRoutes.js

const express = require('express');
const router  = express.Router();

const {
  listNotifications,
  getUnreadCount,
  markOneRead,
  markAllRead,
  clearRead,
  broadcastToAudience,
  previewAudience,
  getBroadcastHistory,
  sendMonthlyLeaderboard,
} = require('../controllers/notificationController');

const { protect }         = require('../middleware/authMiddleware');
const { adminOnly }       = require('../middleware/adminMiddleware');
const { mutationLimiter } = require('../middleware/rateLimiter');
const validate            = require('../middleware/validateRequest');

const {
  listNotifsSchema,
  notifIdParamSchema,
  broadcastSchema,
  previewAudienceSchema,
  historyQuerySchema,
} = require('../validators/notificationValidator');

// ════════════════════════════════════════════════════
//  ROUTE ORDER: literals BEFORE params
// ════════════════════════════════════════════════════

// ─── List + counts ──────────────────────────────────
router.get(
  '/',
  protect,
  validate(listNotifsSchema, { source: 'query' }),
  listNotifications
);

router.get('/unread-count', protect, getUnreadCount);

// ─── Read state ─────────────────────────────────────
router.patch('/read-all',   protect, markAllRead);
router.delete('/clear-read', protect, clearRead);

// ─── Admin: Broadcasts (Milestone 2.6) ──────────────
router.post(
  '/broadcast',
  protect,
  adminOnly,
  mutationLimiter,
  validate(broadcastSchema),
  broadcastToAudience
);

router.post(
  '/preview-audience',
  protect,
  adminOnly,
  validate(previewAudienceSchema),
  previewAudience
);

router.get(
  '/broadcast-history',
  protect,
  adminOnly,
  validate(historyQuerySchema, { source: 'query' }),
  getBroadcastHistory
);

router.post(
  '/monthly-leaderboard',
  protect,
  adminOnly,
  mutationLimiter,
  sendMonthlyLeaderboard
);

// ─── Param routes LAST ──────────────────────────────
router.patch(
  '/:id/read',
  protect,
  validate(notifIdParamSchema, { source: 'params' }),
  markOneRead
);

module.exports = router;