// \server\src\models\AssignmentAttempt.js

const mongoose = require('mongoose');

const AssignmentAttemptSchema = new mongoose.Schema(
  {
    assignment: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'Assignment',
      required: true,
      index:    true,
    },
    student: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
      index:    true,
    },
    teacher: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
      index:    true,
    },
    college: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'College',
      default: null,
    },

    // Linked session (anti-cheat — same system as public quizzes)
    session: {
      type:   mongoose.Schema.Types.ObjectId,
      ref:    'Session',
      unique: true,
    },

    // Populated after submit
    score: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'Score',
      default: null,
    },

    attemptNumber: {
      type:    Number,
      default: 1,
      min:     1,
    },

    status: {
      type:    String,
      enum:    ['not_started', 'in_progress', 'completed', 'abandoned'],
      default: 'not_started',
      index:   true,
    },

    reAttemptPermitted: {
      type:    Boolean,
      default: false,
    },
    reAttemptPermittedAt: {
      type:    Date,
      default: null,
    },
    reAttemptPermittedBy: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'User',
      default: null,
    },

    startedAt:   { type: Date, default: null },
    completedAt: { type: Date, default: null },

    // Snapshot for fast marks list (no populate needed)
    scoreSnapshot: {
      score:        { type: Number,  default: null },
      maxScore:     { type: Number,  default: null },
      percentage:   { type: Number,  default: null },
      correctCount: { type: Number,  default: null },
      totalCount:   { type: Number,  default: null },
      hintsUsed:    { type: Number,  default: null },
      timeTakenSec: { type: Number,  default: null },
      tier:         { type: String,  enum: ['perfect', 'pass', 'fail'], default: null },
      passed:       { type: Boolean, default: null },
    },
  },
  { timestamps: true }
);

AssignmentAttemptSchema.index({ assignment: 1, student: 1 });
AssignmentAttemptSchema.index({ assignment: 1, status: 1 });
AssignmentAttemptSchema.index({ student: 1, status: 1 });
AssignmentAttemptSchema.index({ assignment: 1, student: 1, attemptNumber: 1 });

module.exports = mongoose.model('AssignmentAttempt', AssignmentAttemptSchema);