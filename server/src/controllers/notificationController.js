// server/src/controllers/notificationController.js

const Notification = require('../models/Notification');
const User         = require('../models/User');
const College      = require('../models/College');
const ClassGroup   = require('../models/ClassGroup');
const ApiError     = require('../utils/apiError');
const ApiResponse  = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { sanitizeQuery } = require('../middleware/sanitizeInput');
const { ROLES } = require('../utils/roles');

const { sendAnnouncementEmail } = require('../services/emailService');

// ════════════════════════════════════════════════════
//  GET /notifications — paginated list for current user
// ════════════════════════════════════════════════════
const listNotifications = asyncHandler(async (req, res) => {
  const q     = sanitizeQuery(req.validatedQuery || {});
  const page  = q.page  || 1;
  const limit = q.limit || 20;
  const skip  = (page - 1) * limit;

  const filter = { recipient: req.user._id };
  if (q.unread === true) filter.isRead = false;
  if (q.type)            filter.type   = q.type;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .populate('sender', 'name avatarUrl')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: req.user._id, isRead: false }),
  ]);

  const now        = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart  = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - 7);

  const grouped = { today: [], thisWeek: [], earlier: [] };

  for (const n of notifications) {
    const created = new Date(n.createdAt);
    if (created >= todayStart)     grouped.today.push(n);
    else if (created >= weekStart) grouped.thisWeek.push(n);
    else                           grouped.earlier.push(n);
  }

  res.status(200).json(
    new ApiResponse(200, {
      notifications,
      grouped,
      unreadCount,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  );
});

// ════════════════════════════════════════════════════
const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({
    recipient: req.user._id,
    isRead:    false,
  });
  res.status(200).json(new ApiResponse(200, { count }));
});

// ════════════════════════════════════════════════════
const markOneRead = asyncHandler(async (req, res) => {
  const notif = await Notification.findOne({
    _id:       req.params.id,
    recipient: req.user._id,
  });
  if (!notif) throw new ApiError(404, 'Notification not found');

  if (!notif.isRead) {
    notif.isRead = true;
    notif.readAt = new Date();
    await notif.save();
  }
  res.status(200).json(new ApiResponse(200, { notification: notif }));
});

// ════════════════════════════════════════════════════
const markAllRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    { recipient: req.user._id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  res.status(200).json(
    new ApiResponse(200, { updated: result.modifiedCount }, 'All notifications marked as read')
  );
});

// ════════════════════════════════════════════════════
const clearRead = asyncHandler(async (req, res) => {
  const result = await Notification.deleteMany({
    recipient: req.user._id,
    isRead:    true,
  });
  res.status(200).json(
    new ApiResponse(200, { deleted: result.deletedCount }, 'Read notifications cleared')
  );
});

// ════════════════════════════════════════════════════
//  HELPER: Resolve recipient IDs based on audience filter
//  Milestone 2.6 — Admin Notifications Hub
//
//  CRITICAL FIX (Bug 33):
//    'specific' case now uses block scope {} to avoid
//    naked const inside switch — prevents strict mode error
// ════════════════════════════════════════════════════
async function resolveAudience({ audience, collegeId, classGroupId, userIds, role }) {
  switch (audience) {

    case 'all':
      return User.find({ isActive: true }).distinct('_id');

    case 'students':
      return User.find({ isActive: true, role: ROLES.STUDENT }).distinct('_id');

    case 'teachers':
      return User.find({ isActive: true, role: ROLES.TEACHER }).distinct('_id');

    case 'colleges':
      return User.find({ isActive: true, role: ROLES.COLLEGE }).distinct('_id');

    case 'admins':
      return User.find({ isActive: true, role: ROLES.ADMIN }).distinct('_id');

    case 'role': {
      if (!role) throw new ApiError(400, 'role required for audience=role');
      if (!Object.values(ROLES).includes(role)) {
        throw new ApiError(400, `Invalid role: ${role}`);
      }
      return User.find({ isActive: true, role }).distinct('_id');
    }

    case 'college_members': {
      if (!collegeId) throw new ApiError(400, 'collegeId required for audience=college_members');
      const college = await College.findById(collegeId).select('_id').lean();
      if (!college) throw new ApiError(404, 'College not found');
      return User.find({
        isActive: true,
        college:  collegeId,
      }).distinct('_id');
    }

    case 'class_members': {
      if (!classGroupId) throw new ApiError(400, 'classGroupId required for audience=class_members');
      const cls = await ClassGroup.findById(classGroupId).select('students').lean();
      if (!cls) throw new ApiError(404, 'Class not found');
      return cls.students
        .filter(s => s.isActive)
        .map(s => s.student);
    }

    case 'specific': {
      // Block scope {} required — prevents naked const in switch error
      if (!userIds?.length) throw new ApiError(400, 'userIds[] required for audience=specific');
      const validIds = await User.find({
        _id:      { $in: userIds },
        isActive: true,
      }).distinct('_id');
      if (validIds.length === 0) throw new ApiError(400, 'No valid users in userIds[]');
      return validIds;
    }

    default:
      throw new ApiError(400, `Unknown audience: ${audience}`);
  }
}

// ════════════════════════════════════════════════════
//  POST /notifications/broadcast — admin only
//  Milestone 2.6 — fully enhanced
// ════════════════════════════════════════════════════
const broadcastToAudience = asyncHandler(async (req, res) => {
  const {
    title,
    message,
    link         = null,
    audience     = 'all',
    role,
    collegeId,
    classGroupId,
    userIds,
    priority     = 'normal',
    type         = 'admin_announcement',
    sendEmail    = false,
  } = req.body;

  if (!title?.trim() || !message?.trim()) {
    throw new ApiError(400, 'title and message are required');
  }

  // Resolve recipient list based on audience filter
  const recipientIds = await resolveAudience({
    audience, collegeId, classGroupId, userIds, role,
  });

  if (!recipientIds.length) {
    throw new ApiError(400, 'No recipients found for the selected audience');
  }

  // Bulk insert via Notification.broadcast static method
  await Notification.broadcast({
    recipients: recipientIds,
    sender:     req.user._id,
    type,
    title:      title.trim(),
    message:    message.trim(),
    link,
    metadata: {
      audience,
      priority,
      sentBy:  req.user.name,
      sentAt:  new Date(),
      ...(collegeId    && { collegeId }),
      ...(classGroupId && { classGroupId }),
      ...(role         && { role }),
    },
  });

  // Optional email blast — fire-and-forget, never blocks response
  let emailsQueued = 0;
  if (sendEmail) {
    const users = await User.find({
      _id:      { $in: recipientIds },
      isActive: true,
    })
      .select('email name')
      .lean();

    setImmediate(() => {
      users.forEach(u => {
        sendAnnouncementEmail({
          to:      u.email,
          title:   title.trim(),
          message: message.trim(),
          link,
        }).catch(() => {});
      });
    });

    emailsQueued = users.length;
  }

  res.status(200).json(
    new ApiResponse(200, {
      sent:         recipientIds.length,
      emailsQueued,
      audience,
    }, `Notification sent to ${recipientIds.length} user${recipientIds.length !== 1 ? 's' : ''}`)
  );
});

// ════════════════════════════════════════════════════
//  POST /notifications/preview-audience — admin only
//  Returns count for audience filter WITHOUT sending
//  Used by composer "Will reach X users" preview bar
//
//  CRITICAL FIX (Bug 33):
//    Previously: previewAudienceSchema was undefined in validator
//    exports → validate(undefined) passed empty body → audience
//    was undefined → resolveAudience hit default → threw → caught
//    silently → always returned count: 0
//
//    Now: previewAudienceSchema properly exported from validator
//    + resolveAudience 'specific' case has block scope fix
// ════════════════════════════════════════════════════
const previewAudience = asyncHandler(async (req, res) => {
  const { audience, role, collegeId, classGroupId, userIds } = req.body;

  try {
    const recipientIds = await resolveAudience({
      audience: audience || 'all',
      collegeId,
      classGroupId,
      userIds,
      role,
    });

    res.status(200).json(
      new ApiResponse(200, {
        count:    recipientIds.length,
        audience: audience || 'all',
      })
    );
  } catch (err) {
    // Preview silently returns 0 — never throws to client
    // Error is logged for debugging
    console.error('[previewAudience] resolveAudience error:', err.message,
      '\n  Payload:', { audience, role, collegeId, classGroupId, userIds });

    res.status(200).json(
      new ApiResponse(200, {
        count:    0,
        audience: audience || 'all',
        _error:   err.message,   // visible in DevTools for debugging
      })
    );
  }
});

// ════════════════════════════════════════════════════
//  GET /notifications/broadcast-history — admin only
//  Returns recent broadcasts grouped by title + sentAt
// ════════════════════════════════════════════════════
const getBroadcastHistory = asyncHandler(async (req, res) => {
  const q     = sanitizeQuery(req.validatedQuery || {});
  const limit = Math.min(parseInt(q.limit) || 30, 100);

  const history = await Notification.aggregate([
    {
      $match: {
        type:              { $in: ['admin_announcement', 'monthly_leaderboard'] },
        'metadata.sentAt': { $exists: true },
      },
    },
    {
      $group: {
        _id: {
          title:    '$title',
          sentAt:   '$metadata.sentAt',
          audience: '$metadata.audience',
        },
        message:        { $first: '$message' },
        link:           { $first: '$link' },
        type:           { $first: '$type' },
        sender:         { $first: '$sender' },
        sentBy:         { $first: '$metadata.sentBy' },
        priority:       { $first: '$metadata.priority' },
        recipientCount: { $sum: 1 },
        readCount:      { $sum: { $cond: ['$isRead', 1, 0] } },
        firstCreatedAt: { $first: '$createdAt' },
      },
    },
    { $sort: { firstCreatedAt: -1 } },
    { $limit: limit },
    {
      $project: {
        _id:            0,
        title:          '$_id.title',
        sentAt:         '$_id.sentAt',
        audience:       '$_id.audience',
        message:        1,
        link:           1,
        type:           1,
        sentBy:         1,
        priority:       1,
        recipientCount: 1,
        readCount:      1,
        readRate: {
          $round: [
            {
              $multiply: [
                { $divide: ['$readCount', { $max: ['$recipientCount', 1] }] },
                100,
              ],
            },
            0,
          ],
        },
        sentAtSort: '$firstCreatedAt',
      },
    },
  ]);

  res.status(200).json(
    new ApiResponse(200, { history, count: history.length })
  );
});

// ════════════════════════════════════════════════════
//  POST /notifications/monthly-leaderboard — admin only
// ════════════════════════════════════════════════════
const sendMonthlyLeaderboard = asyncHandler(async (req, res) => {
  const Score = require('../models/Score');

  const now        = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const top3 = await Score.aggregate([
    { $match: { createdAt: { $gte: monthStart } } },
    { $sort:  { percentage: -1, createdAt: 1 } },
    { $group: { _id: '$user', bestPct: { $first: '$percentage' } } },
    { $sort:  { bestPct: -1 } },
    { $limit: 3 },
    {
      $lookup: {
        from:         'users',
        localField:   '_id',
        foreignField: '_id',
        as:           'userInfo',
      },
    },
    { $unwind: '$userInfo' },
    { $project: { name: '$userInfo.name', bestPct: 1 } },
  ]);

  if (!top3.length) {
    throw new ApiError(400, 'No scores found this month');
  }

  const medals  = ['🥇', '🥈', '🥉'];
  const topList = top3
    .map((u, i) => `${medals[i]} ${u.name} — ${u.bestPct}%`)
    .join('\n');

  const userIds = await User.find({ isActive: true }).distinct('_id');

  await Notification.broadcast({
    recipients: userIds,
    sender:     req.user._id,
    type:       'monthly_leaderboard',
    title:      `🏆 Top Students — ${now.toLocaleString('default', { month: 'long' })}`,
    message:    `This month's top performers:\n${topList}`,
    link:       '/leaderboard',
    metadata: {
      month:    now.getMonth() + 1,
      year:     now.getFullYear(),
      top3,
      audience: 'all',
      sentBy:   req.user.name,
      sentAt:   new Date(),
      priority: 'normal',
    },
  });

  res.status(200).json(
    new ApiResponse(200, { sent: userIds.length, top3 },
      'Monthly leaderboard notification sent')
  );
});

// ════════════════════════════════════════════════════
//  EXPORTS
// ════════════════════════════════════════════════════
module.exports = {
  listNotifications,
  getUnreadCount,
  markOneRead,
  markAllRead,
  clearRead,
  broadcastToAudience,
  broadcastToAll: broadcastToAudience,   // backward compat alias
  previewAudience,
  getBroadcastHistory,
  sendMonthlyLeaderboard,
};