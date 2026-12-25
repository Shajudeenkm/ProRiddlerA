// \server\src\models\Notification.js

const mongoose = require('mongoose');

const NOTIFICATION_TYPES = [
  'teacher_request_received',
  'teacher_request_approved',
  'teacher_request_rejected',
  'reattempt_permitted',
  'removed_from_class',
  'assignment_created',
  'assignment_closing_soon',
  'assignment_closed',
  'score_recorded',
  'admin_announcement',
  'monthly_leaderboard',
  'college_verified',
  'question_approved',
];

const NotificationSchema = new mongoose.Schema(
  {
    recipient: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
      index:    true,
    },
    sender: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'User',
      default: null,
    },
    type: {
      type:     String,
      enum:     NOTIFICATION_TYPES,
      required: true,
      index:    true,
    },
    title: {
      type:      String,
      required:  true,
      trim:      true,
      maxlength: 100,
    },
    message: {
      type:      String,
      required:  true,
      trim:      true,
      maxlength: 500,
    },
    link: {
      type:    String,
      default: null,
    },
    isRead: {
      type:    Boolean,
      default: false,
      index:   true,
    },
    readAt: {
      type:    Date,
      default: null,
    },
    metadata: {
      type:    mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

// Query indexes
NotificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
NotificationSchema.index({ recipient: 1, type: 1, createdAt: -1 });

// Auto-delete after 90 days
NotificationSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 90 * 24 * 60 * 60 }
);

// Static: single notification
NotificationSchema.statics.notify = async function ({
  recipient,
  sender = null,
  type,
  title,
  message,
  link = null,
  metadata = {},
}) {
  return this.create({ recipient, sender, type, title, message, link, metadata });
};

// Static: bulk notification
NotificationSchema.statics.broadcast = async function ({
  recipients,
  sender = null,
  type,
  title,
  message,
  link = null,
  metadata = {},
}) {
  const docs = recipients.map((recipient) => ({
    recipient,
    sender,
    type,
    title,
    message,
    link,
    metadata,
  }));
  return this.insertMany(docs, { ordered: false });
};

module.exports = mongoose.model('Notification', NotificationSchema);
module.exports.NOTIFICATION_TYPES = NOTIFICATION_TYPES;