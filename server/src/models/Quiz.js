// server/src/models/Quiz.js
const mongoose = require('mongoose');

const SUPPORTED_LANGUAGES = [
  'python', 'html', 'javascript', 'java', 'c', 'cpp',
];

const QuizSchema = new mongoose.Schema(
  {
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      default: null,
      index: true,
    },

    language: {
      type: String,
      lowercase: true,
      trim: true,
      enum: {
        values: [...SUPPORTED_LANGUAGES, null],
        message: 'Language must be one of: ' + SUPPORTED_LANGUAGES.join(', '),
      },
      unique: true,
      sparse: true,
      default: undefined,
    },

    displayName: {
      type: String,
      required: [true, 'Display name is required'],
      trim: true,
      minlength: [2, 'Display name must be at least 2 characters'],
      maxlength: [60, 'Display name cannot exceed 60 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    iconUrl: {
      type: String,
      default: '/images/languages/default.png',
      maxlength: 500,
    },
    bannerUrl: { 
      type: String, 
      default: '',
      maxlength: 500,
    },

    totalLevels: { 
      type: Number, 
      default: 5, 
      min: [1, 'Must have at least 1 level'],
      max: [10, 'Cannot exceed 10 levels'],
    },
    questionsPerLevel: { 
      type: Number, 
      default: 5, 
      min: [1, 'Must have at least 1 question per level'],
      max: [200, 'Cannot exceed 200 questions per level'],
    },
    totalDurationSec: { 
      type: Number, 
      default: 300, 
      min: [30, 'Duration must be at least 30 seconds'],
      max: [3600, 'Duration cannot exceed 1 hour'],
    },
    passingScorePct: { 
      type: Number, 
      default: 50, 
      min: [0, 'Passing score cannot be negative'],
      max: [100, 'Passing score cannot exceed 100%'],
    },
    maxHintsPerSession: { 
      type: Number, 
      default: 3, 
      min: [0, 'Hints cannot be negative'],
      max: [10, 'Cannot exceed 10 hints'],
    },

    isPublished: { 
      type: Boolean, 
      default: false, 
      index: true,
    },
    isPremium: { 
      type: Boolean, 
      default: false,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    totalQuestions: { 
      type: Number, 
      default: 0,
      min: 0,
    },
    totalAttempts: { 
      type: Number, 
      default: 0,
      min: 0,
    },
    averageScorePct: { 
      type: Number, 
      default: 0,
      min: 0,
      max: 100,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

QuizSchema.virtual('questions', {
  ref: 'Question',
  localField: '_id',
  foreignField: 'quiz',
});

QuizSchema.virtual('identifier').get(function () {
  return this.subject ? this.subject.toString() : this.language;
});

QuizSchema.pre('validate', async function () {
  const hasSubject = Boolean(this.subject);
  const hasLanguage = Boolean(this.language);

  if (!hasSubject && !hasLanguage) {
    throw new Error('Quiz must have either a subject or a language');
  }

  if (hasSubject && hasLanguage) {
    throw new Error('Quiz cannot have both subject and language');
  }
});

QuizSchema.index({ isPublished: 1, language: 1 });
QuizSchema.index({ isPublished: 1, subject: 1 });
QuizSchema.index({ subject: 1, isPublished: 1 });
QuizSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Quiz', QuizSchema);
module.exports.SUPPORTED_LANGUAGES = SUPPORTED_LANGUAGES;