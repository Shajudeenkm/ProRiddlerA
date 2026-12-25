// server/src/models/Session.js
const mongoose = require('mongoose');

const AnswerSchema = new mongoose.Schema(
  {
    question: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Question', 
      required: true,
    },
    selected: { type: String, default: null },
    isCorrect: { type: Boolean, default: null },
    hintUsed: { type: Boolean, default: false },
    answeredAt: { type: Date, default: null },
    timeTakenSec: { 
      type: Number, 
      default: 0,
      min: 0,
    },
  },
  { _id: false }
);

const SessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    quiz: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true,
      index: true,
    },
    level: { 
      type: Number, 
      required: true, 
      min: 1,
    },

    questions: {
      type: [AnswerSchema],
      default: [],
      validate: {
        validator: function(arr) {
          return arr.length >= 1 && arr.length <= 100;
        },
        message: 'Session must have between 1 and 100 questions',
      },
    },

    hintsUsed: { 
      type: Number, 
      default: 0,
      min: 0,
    },
    maxHintsAllowed: { 
      type: Number, 
      default: 3,
      min: 0,
      max: 10,
    },

    status: {
      type: String,
      enum: {
        values: ['active', 'completed', 'expired', 'abandoned'],
        message: 'Status must be active, completed, expired, or abandoned',
      },
      default: 'active',
      index: true,
    },

    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },

    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
    },

    score: { 
      type: Number, 
      default: 0,
      min: 0,
    },
    maxScore: { 
      type: Number, 
      default: 0,
      min: 0,
    },
    correctCount: { 
      type: Number, 
      default: 0,
      min: 0,
    },

    uiLanguage: {
      type: String,
      enum: {
        values: ['en', 'ml'],
        message: 'UI language must be en or ml',
      },
      default: 'en',
    },

    mode: {
      type: String,
      enum: {
        values: ['practice', 'championship'],
        message: 'Mode must be practice or championship',
      },
      default: 'championship',
    },

    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      default: null,
    },
    assignmentMode: {
      type: String,
      enum: {
        values: ['practice', 'exam', null],
        message: 'Assignment mode must be practice or exam',
      },
      default: null,
    },

    durationSec: {
      type: Number,
      default: 0,
      min: 0,
      max: 7200,
    },

    totalTimeSpentSec: {
      type: Number,
      default: 0,
      min: 0,
    },

    resumeCount: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    lastResumeAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
SessionSchema.index({ user: 1, status: 1 });
SessionSchema.index({ user: 1, quiz: 1, status: 1 });
SessionSchema.index({ user: 1, mode: 1, status: 1 });
SessionSchema.index({ user: 1, uiLanguage: 1 });
SessionSchema.index({ assignmentId: 1 });
SessionSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Session', SessionSchema);