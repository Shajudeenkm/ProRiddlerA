// server/src/models/Question.js
const mongoose = require('mongoose');

const QuestionSchema = new mongoose.Schema(
  {
    quiz: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: [true, 'Quiz reference is required'],
      index: true,
    },
    level: {
      type: Number,
      required: [true, 'Level is required'],
      min: [1, 'Level must be at least 1'],
      max: [20, 'Level cannot exceed 20'],
      index: true,
    },

    order: { 
      type: Number, 
      default: 0,
      min: 0,
    },

    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    questionText: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
      maxlength: [1500, 'Question text cannot exceed 1500 characters'],
    },
    instruction: {
      type: String,
      default: 'Select your answer then Confirm.',
      maxlength: [200, 'Instruction cannot exceed 200 characters'],
    },

    backgroundImage: { 
      type: String, 
      default: null,
      maxlength: 500,
    },
    codeSnippet: { 
      type: String, 
      default: null, 
      maxlength: [2000, 'Code snippet cannot exceed 2000 characters'],
    },

    options: {
      type: Map,
      of: String,
      required: [true, 'Options are required'],
      validate: {
        validator: (v) => v && v.size >= 2 && v.size <= 6,
        message: 'Must have between 2 and 6 options',
      },
    },

    correctAnswer: {
      type: String,
      required: [true, 'Correct answer is required'],
      lowercase: true,
      trim: true,
      match: [/^[a-f]$/, 'Correct answer must be a letter between a-f'],
    },
    correctFeedback: { 
      type: String, 
      required: [true, 'Correct feedback is required'], 
      maxlength: [500, 'Correct feedback cannot exceed 500 characters'],
    },
    wrongFeedback: { 
      type: String, 
      required: [true, 'Wrong feedback is required'], 
      maxlength: [500, 'Wrong feedback cannot exceed 500 characters'],
    },

    hint: { 
      type: String, 
      default: null, 
      maxlength: [400, 'Hint cannot exceed 400 characters'],
    },
    hintCost: { 
      type: Number, 
      default: 1, 
      min: [0, 'Hint cost cannot be negative'],
      max: [10, 'Hint cost cannot exceed 10'],
    },
    explanation: { 
      type: String, 
      default: null, 
      maxlength: [1500, 'Explanation cannot exceed 1500 characters'],
    },

    difficulty: {
      type: String,
      enum: {
        values: ['easy', 'medium', 'hard'],
        message: 'Difficulty must be easy, medium, or hard',
      },
      default: 'easy',
      index: true,
    },
    points: { 
      type: Number, 
      default: 10, 
      min: [1, 'Points must be at least 1'],
      max: [100, 'Points cannot exceed 100'],
    },
    timeLimit: { 
      type: Number, 
      default: 30, 
      min: [5, 'Time limit must be at least 5 seconds'],
      max: [600, 'Time limit cannot exceed 600 seconds'],
    },

    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => arr.length <= 10,
        message: 'Cannot exceed 10 tags',
      },
    },

    isPublic: {
      type: Boolean,
      default: true,
      index: true,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },

    usedInAssignments: {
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
      index: true,
    },

    parentQuestion: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      default: null,
      index: true,
    },

    linkedTranslations: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'Question',
      default: [],
    },

    isTranslation: {
      type: Boolean,
      default: false,
      index: true,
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
    isActive: { 
      type: Boolean, 
      default: true, 
      index: true,
    },
  },
  { timestamps: true }
);

QuestionSchema.index({ quiz: 1, level: 1, order: 1 });
QuestionSchema.index({ quiz: 1, level: 1, isActive: 1 });
QuestionSchema.index({ quiz: 1, level: 1, isPublic: 1, isActive: 1 });
QuestionSchema.index({ createdBy: 1, isActive: 1 });
QuestionSchema.index({ createdBy: 1, isPublic: 1 });
QuestionSchema.index({ isPublic: 1, approvedBy: 1, createdAt: -1 });
QuestionSchema.index({ parentQuestion: 1, uiLanguage: 1 });
QuestionSchema.index({ quiz: 1, level: 1, isTranslation: 1, isActive: 1 });
QuestionSchema.index({ quiz: 1, uiLanguage: 1, isActive: 1 });

QuestionSchema.methods.toPublicJSON = function () {
  const obj = this.toObject();
  delete obj.correctAnswer;
  delete obj.correctFeedback;
  delete obj.wrongFeedback;
  delete obj.explanation;
  delete obj.__v;
  if (obj.options instanceof Map) {
    obj.options = Object.fromEntries(obj.options);
  } else if (this.options) {
    obj.options = Object.fromEntries(this.options);
  }
  return obj;
};

QuestionSchema.statics.getWithTranslation = async function (masterId, uiLanguage) {
  if (uiLanguage === 'en') {
    return this.findById(masterId);
  }
  const translation = await this.findOne({
    parentQuestion: masterId,
    uiLanguage,
    isActive: true,
  });
  return translation || this.findById(masterId);
};

QuestionSchema.statics.resolveForLanguage = async function (masterIds, uiLanguage) {
  if (uiLanguage === 'en' || !uiLanguage) {
    return this.find({ _id: { $in: masterIds }, isActive: true });
  }

  const translations = await this.find({
    parentQuestion: { $in: masterIds },
    uiLanguage,
    isActive: true,
  }).lean();

  const translationMap = new Map();
  for (const t of translations) {
    translationMap.set(t.parentQuestion.toString(), t);
  }

  const masters = await this.find({
    _id: { $in: masterIds },
    isActive: true,
  }).lean();

  const masterMap = new Map();
  for (const m of masters) {
    masterMap.set(m._id.toString(), m);
  }

  return masterIds.map((id) => {
    const idStr = id.toString();
    return translationMap.get(idStr) || masterMap.get(idStr);
  }).filter(Boolean);
};

module.exports = mongoose.model('Question', QuestionSchema);