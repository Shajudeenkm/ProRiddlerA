// server/src/models/TeacherStudent.js
const mongoose = require('mongoose');

const TeacherStudentSchema = new mongoose.Schema(
  {
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Teacher is required'],
      index: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student is required'],
      index: true,
    },
    college: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'active', 'rejected', 'removed'],
        message: 'Status must be pending, active, rejected, or removed',
      },
      default: 'pending',
      index: true,
    },
    joinedVia: {
      type: String,
      enum: {
        values: ['invite_link', 'invite_code', 'admin'],
        message: 'joinedVia must be invite_link, invite_code, or admin',
      },
      default: 'invite_code',
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    removedAt: {
      type: Date,
      default: null,
    },
    rejectReason: {
      type: String,
      maxlength: [500, 'Reject reason cannot exceed 500 characters'],
      default: '',
    },
  },
  { timestamps: true }
);

TeacherStudentSchema.index({ teacher: 1, student: 1 }, { unique: true });
TeacherStudentSchema.index({ teacher: 1, status: 1 });
TeacherStudentSchema.index({ student: 1, status: 1 });
TeacherStudentSchema.index({ college: 1, status: 1 });

module.exports = mongoose.model('TeacherStudent', TeacherStudentSchema);