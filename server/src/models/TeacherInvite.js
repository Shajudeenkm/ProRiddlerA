// server/src/models/TeacherInvite.js
const mongoose = require('mongoose');

const TeacherInviteSchema = new mongoose.Schema(
  {
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Teacher is required'],
      unique: true,
      index: true,
    },
    code: {
      type: String,
      required: [true, 'Code is required'],
      unique: true,
      match: [/^\d{5}$/, 'Code must be exactly 5 digits'],
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    usageCount: {
      type: Number,
      default: 0,
      min: [0, 'Usage count cannot be negative'],
    },
    regeneratedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

TeacherInviteSchema.virtual('linkPath').get(function () {
  return `/join/${this.code}`;
});

module.exports = mongoose.model('TeacherInvite', TeacherInviteSchema);