// server/src/models/Score.js
const mongoose = require('mongoose');

const ScoreSchema = new mongoose.Schema(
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
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      required: true,
      unique: true,
    },

    teacherAtAttempt: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    collegeAtAttempt: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
      index: true,
    },

    language: {
      type: String,
      default: null,
      index: true,
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      default: null,
      index: true,
    },
    subjectSlug: {
      type: String,
      default: null,
      index: true,
    },

    level: { 
      type: Number, 
      required: true, 
      min: 1,
    },

    score: { 
      type: Number, 
      required: true, 
      min: 0,
    },
    maxScore: { 
      type: Number, 
      required: true, 
      min: 0,
    },
    percentage: { 
      type: Number, 
      required: true, 
      min: 0, 
      max: 100,
    },
    correctCount: { 
      type: Number, 
      required: true, 
      min: 0,
    },
    totalCount: { 
      type: Number, 
      required: true, 
      min: 0,
    },

    hintsUsed: { 
      type: Number, 
      default: 0,
      min: 0,
    },
    timeTakenSec: { 
      type: Number, 
      default: 0,
      min: 0,
    },

    passed: { 
      type: Boolean, 
      required: true,
    },
    tier: {
      type: String,
      enum: {
        values: ['perfect', 'pass', 'fail'],
        message: 'Tier must be perfect, pass, or fail',
      },
      required: true,
    },

    answers: {
      type: [{
        question: { 
          type: mongoose.Schema.Types.ObjectId, 
          ref: 'Question',
        },
        selected: { type: String, default: null },
        isCorrect: { type: Boolean },
        hintUsed: { type: Boolean, default: false },
        timeTakenSec: { 
          type: Number, 
          default: 0,
          min: 0,
        },
      }],
      default: [],
    },
  },
  { timestamps: true }
);

ScoreSchema.pre('validate', async function () {
  if (!this.language && !this.subject) {
    this.invalidate(
      'language',
      'Either language or subject must be provided',
      this.language
    );
  }
});

ScoreSchema.index({ language: 1, percentage: -1, createdAt: -1 });
ScoreSchema.index({ subjectSlug: 1, percentage: -1, createdAt: -1 });
ScoreSchema.index({ user: 1, language: 1, level: 1 });
ScoreSchema.index({ user: 1, subject: 1, level: 1 });
ScoreSchema.index({ teacherAtAttempt: 1, createdAt: -1 });
ScoreSchema.index({ collegeAtAttempt: 1, createdAt: -1 });
ScoreSchema.index({ tier: 1, createdAt: -1 });

module.exports = mongoose.model('Score', ScoreSchema);