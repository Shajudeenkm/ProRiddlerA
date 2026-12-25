// server/src/models/Assignment.js
//
// v12 — Multi-subject support (Option B):
//   • quiz:          now optional (null for mixed assignments)
//   • level:         now optional (null for mixed assignments)
//   • sourceQuizzes: NEW — array of quiz refs used in this assignment
//                    populated when teacher mixes multiple subjects
//   • isMixed:       virtual — true when sourceQuizzes.length > 1
//   All existing fields unchanged.

'use strict';

const mongoose = require('mongoose');
const crypto   = require('crypto');

// ─── Subdocs ──────────────────────────────────────────────────────

const AssignedStudentSubdoc = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const CopyRequestSubdoc = new mongoose.Schema(
  {
    requester:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status:      { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    requestedAt: { type: Date, default: Date.now },
    resolvedAt:  { type: Date, default: null },
  },
  { _id: true }
);

// v12: tracks which quizzes (and their subjects) contributed questions
const SourceQuizSubdoc = new mongoose.Schema(
  {
    quiz: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'Quiz',
      required: true,
    },
    // subject populated for display (subject name label per question)
    subject: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'Subject',
      default: null,
    },
  },
  { _id: false }
);

// ─── Main schema ──────────────────────────────────────────────────

const AssignmentSchema = new mongoose.Schema(
  {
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
      index:   true,
    },

    // ── v12: quiz is now OPTIONAL (null for mixed assignments) ───
    // Single-subject: quiz = ObjectId, sourceQuizzes = []
    // Mixed-subject:  quiz = null,     sourceQuizzes = [{quiz, subject}, ...]
    quiz: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'Quiz',
      default: null,
      index:   true,
    },

    // v12: all quizzes whose questions appear in this assignment
    // Used to resolve subject labels per question for students
    sourceQuizzes: {
      type:    [SourceQuizSubdoc],
      default: [],
    },

    // ── v12: level is now OPTIONAL (null for mixed assignments) ─
    // Mixed assignments span multiple levels across subjects
    level: {
      type:    Number,
      default: null,
      min:     1,
      max:     20,
    },

    title: {
      type:      String,
      required:  true,
      trim:      true,
      maxlength: 120,
    },
    description: {
      type:      String,
      trim:      true,
      maxlength: 500,
      default:   '',
    },

    questions: [
      { type: mongoose.Schema.Types.ObjectId, ref: 'Question' },
    ],

    // ─── Audience ────────────────────────────────────────────────
    assignedTo: {
      type:    String,
      enum:    ['all', 'specific', 'classes'],
      default: 'all',
    },
    specificStudents: [AssignedStudentSubdoc],
    classGroups: [
      { type: mongoose.Schema.Types.ObjectId, ref: 'ClassGroup' },
    ],

    status: {
      type:    String,
      enum:    ['draft', 'active', 'closed'],
      default: 'draft',
      index:   true,
    },

    opensAt:     { type: Date, default: null },
    closesAt:    { type: Date, default: null, index: true },
    activatedAt: { type: Date, default: null },
    closedAt:    { type: Date, default: null },

    allowReAttempt: { type: Boolean, default: false },
    maxAttempts: {
      type:    Number,
      default: 1,
      min:     1,
      max:     10,
    },

    passingScorePct: {
      type:    Number,
      default: 50,
      min:     0,
      max:     100,
    },
    totalPoints: { type: Number, default: 0 },

    allowHints: { type: Boolean, default: true },
    customHintsAllowed: {
      type:    Number,
      min:     0,
      max:     10,
      default: null,
    },

    mode: {
      type:    String,
      enum:    ['practice', 'exam'],
      default: 'exam',
    },

    // ── Share link ───────────────────────────────────────────────
    shareToken: {
      type:    String,
      unique:  true,
      sparse:  true,
      default: undefined,   // undefined NOT null — sparse index fix (Bug 31)
    },
    shareEnabled: {
      type:    Boolean,
      default: false,
    },

    copyRequests: [CopyRequestSubdoc],

    // ── Denormalized analytics ───────────────────────────────────
    totalAssigned:  { type: Number, default: 0 },
    totalAttempted: { type: Number, default: 0 },
    totalPassed:    { type: Number, default: 0 },
    avgScorePct:    { type: Number, default: 0 },

    createdBy: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },
  },
  { timestamps: true }
);

// ─── Indexes ──────────────────────────────────────────────────────
AssignmentSchema.index({ teacher: 1, status: 1 });
AssignmentSchema.index({ teacher: 1, quiz: 1, level: 1 });
AssignmentSchema.index({ college: 1, status: 1 });
AssignmentSchema.index({ closesAt: 1, status: 1 });
AssignmentSchema.index({ classGroups: 1, status: 1 });
AssignmentSchema.index({ 'sourceQuizzes.quiz': 1 });       // v12
AssignmentSchema.index({ 'sourceQuizzes.subject': 1 });    // v12

// ─── Virtuals ────────────────────────────────────────────────────

// Is this a mixed-subject assignment?
AssignmentSchema.virtual('isMixed').get(function () {
  return this.sourceQuizzes && this.sourceQuizzes.length > 1;
});

// Is the assignment currently open for attempts?
AssignmentSchema.virtual('isOpen').get(function () {
  const now         = Date.now();
  const afterOpen   = !this.opensAt  || this.opensAt  <= now;
  const beforeClose = !this.closesAt || this.closesAt >= now;
  return this.status === 'active' && afterOpen && beforeClose;
});

// ─── Statics ──────────────────────────────────────────────────────
AssignmentSchema.statics.generateShareToken = function () {
  return crypto.randomBytes(4).toString('hex');
};

module.exports = mongoose.model('Assignment', AssignmentSchema);