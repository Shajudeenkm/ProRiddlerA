// server/src/models/QuestionReport.js
//
// Teachers report questions to admin.
// Admin reviews + resolves reports.
// All description inputs sanitized by existing sanitizeInput middleware.

'use strict';

const mongoose = require('mongoose');

const REPORT_CATEGORIES = [
  'wrong_answer',   // correct answer marked incorrectly
  'typo',           // spelling / grammar mistake
  'outdated',       // information no longer accurate
  'misleading',     // question or options are confusing
  'other',          // anything else
];

const REPORT_STATUSES = [
  'pending',    // newly submitted, admin has not seen it
  'reviewed',   // admin opened it
  'resolved',   // admin fixed the question
  'dismissed',  // admin decided no action needed
];

const questionReportSchema = new mongoose.Schema(
  {
    question: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'Question',
      required: [true, 'Question reference is required'],
      index:    true,
    },

    reportedBy: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: [true, 'Reporter reference is required'],
      index:    true,
    },

    category: {
      type:     String,
      enum:     REPORT_CATEGORIES,
      required: [true, 'Report category is required'],
    },

    description: {
      type:      String,
      required:  [true, 'Description is required'],
      minlength: [20,  'Description must be at least 20 characters'],
      maxlength: [500, 'Description cannot exceed 500 characters'],
      trim:      true,
    },

    status: {
      type:    String,
      enum:    REPORT_STATUSES,
      default: 'pending',
      index:   true,
    },

    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref:  'User',
    },

    resolvedAt: {
      type: Date,
    },

    adminNote: {
      type:      String,
      maxlength: [500, 'Admin note cannot exceed 500 characters'],
      trim:      true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index: find all reports for a question fast
questionReportSchema.index({ question: 1, status: 1 });

// Compound index: find all reports by a teacher fast
questionReportSchema.index({ reportedBy: 1, createdAt: -1 });

// Compound index: admin dashboard — pending reports sorted by newest
questionReportSchema.index({ status: 1, createdAt: -1 });

// Prevent a teacher from submitting duplicate reports for the same question
questionReportSchema.index(
  { question: 1, reportedBy: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'pending' },
    // Only enforce uniqueness when report is pending
    // Once resolved/dismissed, teacher can report again if new issue found
  }
);

const QuestionReport = mongoose.model('QuestionReport', questionReportSchema);

module.exports = QuestionReport;
module.exports.REPORT_CATEGORIES = REPORT_CATEGORIES;
module.exports.REPORT_STATUSES   = REPORT_STATUSES;