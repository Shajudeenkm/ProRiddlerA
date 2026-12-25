// server/src/models/StudentCollegeRequest.js

const mongoose = require('mongoose');

// ════════════════════════════════════════════════════
//  STUDENT COLLEGE REQUEST
//  Tracks a student's request to join a college.
//  One active request per student at a time (unique index).
//  Approved by: teacher | college-role user | admin
// ════════════════════════════════════════════════════

const StudentCollegeRequestSchema = new mongoose.Schema(
  {
    student: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
      index:    true,
    },
    college: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'College',
      required: true,
      index:    true,
    },
    status: {
      type:    String,
      enum:    ['pending', 'approved', 'rejected'],
      default: 'pending',
      index:   true,
    },
    resolvedBy: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'User',
      default: null,
    },
    resolvedAt: {
      type:    Date,
      default: null,
    },
    resolvedByRole: {
      type:    String,
      enum:    ['teacher', 'college', 'admin', null],
      default: null,
    },
    // Optional message from student when requesting
    message: {
      type:      String,
      maxlength: 300,
      default:   '',
      trim:      true,
    },
  },
  { timestamps: true }
);

// ─── Indexes ─────────────────────────────────────────────
// One request per student per college (unique pair)
StudentCollegeRequestSchema.index(
  { student: 1, college: 1 },
  { unique: true }
);

// College panel: filter by status
StudentCollegeRequestSchema.index({ college: 1, status: 1 });

// Student profile: see own request status
StudentCollegeRequestSchema.index({ student: 1, status: 1 });

module.exports = mongoose.model('StudentCollegeRequest', StudentCollegeRequestSchema);