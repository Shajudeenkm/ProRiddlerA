// server/src/models/Subject.js

'use strict';

const mongoose = require('mongoose');

// ════════════════════════════════════════════════════
//  SUBJECT — dynamic replacement for hardcoded
//  language enum. One Subject = one quiz category.
//
//  Categories:
//    programming      → Python, JS, Java, C, C++, HTML
//    interview        → DSA, System Design, HR, Aptitude
//    psc              → PSC Kerala (bilingual)
//    general_knowledge→ GK (bilingual)
//
//  Bilingual flow (PSC / GK only):
//    subject.uiLanguages = ['en', 'ml']
//    → Language picker shown before quiz starts
//    → Server serves master (en) or translation (ml)
//    → Fallback to English if Malayalam not available
//
//  linkedQuiz:
//    Each Subject links to one Quiz document
//    (which holds levels, questionsPerLevel, duration etc.)
//    null until admin creates the Quiz for this subject
// ════════════════════════════════════════════════════

const SUBJECT_CATEGORIES = [
  'programming',
  'interview',
  'psc',
  'general_knowledge',
];

const SUBJECT_DIFFICULTY = [
  'beginner',
  'intermediate',
  'advanced',
  'mixed',
];

const TARGET_ROLES = [
  'all',
  'student',
  'graduate',
  'teacher',
];

const SubjectSchema = new mongoose.Schema(
  {
    // ─── Identity ────────────────────────────────────
    name: {
      type:      String,
      required:  true,
      trim:      true,
      maxlength: 100,
    },

    // URL-safe slug — auto-generated from name by pre-validate hook
    // e.g. "PSC Kerala" → "psc-kerala"
    // NOT marked required:true — generated before validation runs
    slug: {
      type:      String,
      unique:    true,
      lowercase: true,
      trim:      true,
      maxlength: 120,
    },

    description: {
      type:      String,
      default:   '',
      maxlength: 500,
    },

    iconUrl: {
      type:    String,
      default: '/images/languages/default.png',
    },

    // ─── Classification ──────────────────────────────
    category: {
      type:     String,
      required: true,
      enum:     {
        values:  SUBJECT_CATEGORIES,
        message: 'category must be one of: ' + SUBJECT_CATEGORIES.join(', '),
      },
      index: true,
    },

    uiLanguages: {
      type:    [String],
      enum:    ['en', 'ml'],
      default: ['en'],
      validate: {
        validator: (arr) => arr.length >= 1 && arr.length <= 2,
        message:   'uiLanguages must have 1 or 2 entries',
      },
    },

    difficulty: {
      type:    String,
      enum:    SUBJECT_DIFFICULTY,
      default: 'mixed',
    },

    // ─── Quiz Link ───────────────────────────────────
    linkedQuiz: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'Quiz',
      default: null,
    },

    // ─── Recommendation metadata ─────────────────────
    targetRoles: {
      type:    [String],
      enum:    TARGET_ROLES,
      default: ['all'],
    },

    tags: {
      type:     [String],
      default:  [],
      validate: [(arr) => arr.length <= 20, 'Max 20 tags'],
    },

    // ─── Display ─────────────────────────────────────
    sortOrder: {
      type:    Number,
      default: 99,
      index:   true,
    },

    // ─── Visibility ──────────────────────────────────
    isActive: {
      type:    Boolean,
      default: true,
      index:   true,
    },

    isApproved: {
      type:    Boolean,
      default: false,
      index:   true,
    },

    requestedBy: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'User',
      default: null,
    },

    approvedBy: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'User',
      default: null,
    },

    approvedAt: {
      type:    Date,
      default: null,
    },

    // ─── Audit ───────────────────────────────────────
    createdBy: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },

    updatedBy: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'User',
      default: null,
    },

    // ─── Denormalized stats ───────────────────────────
    totalQuestions: { type: Number, default: 0 },
    totalAttempts:  { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON:     { virtuals: true },
    toObject:   { virtuals: true },
  }
);

// ─── Virtuals ────────────────────────────────────────────
SubjectSchema.virtual('isBilingual').get(function () {
  return this.uiLanguages.includes('ml');
});

SubjectSchema.virtual('hasQuiz').get(function () {
  return this.linkedQuiz !== null;
});

// ─── Pre-validate: auto-generate slug from name ───────────
// IMPORTANT: must be pre-VALIDATE (not pre-save) so slug
// exists before Mongoose runs required-field validation.
SubjectSchema.pre('validate', async function () {
  // Skip if slug already set and name hasn't changed
  if (this.slug && !this.isModified('name')) return;

  if (!this.name) return; // name validator will catch this

  // "PSC Kerala" → "psc-kerala"
  const baseSlug = this.name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

  if (!baseSlug) {
    this.slug = `subject-${Date.now()}`;
    return;
  }

  // Uniqueness check
  let slug      = baseSlug;
  let counter   = 1;
  const Model   = mongoose.model('Subject');
  let collision = await Model.findOne({
    slug,
    _id: { $ne: this._id },
  });

  while (collision) {
    slug      = `${baseSlug}-${counter}`;
    counter++;
    collision = await Model.findOne({
      slug,
      _id: { $ne: this._id },
    });
  }

  this.slug = slug;
});

// ─── Pre-save: admin-created subjects auto-approved ───────
SubjectSchema.pre('save', async function () {
  if (this.isNew && !this.requestedBy && !this.isApproved) {
    this.isApproved = true;
  }
});

// ─── Indexes ─────────────────────────────────────────────
// NOTE: slug already gets a unique index from `unique: true`
// Do NOT add SubjectSchema.index({ slug: 1 }) — causes duplicate warning
SubjectSchema.index({ category: 1, isActive: 1, isApproved: 1 });
SubjectSchema.index({ category: 1, sortOrder: 1 });
SubjectSchema.index({ tags: 1 });
SubjectSchema.index({ targetRoles: 1, isActive: 1 });

// ─── Exports ─────────────────────────────────────────────
module.exports                      = mongoose.model('Subject', SubjectSchema);
module.exports.SUBJECT_CATEGORIES   = SUBJECT_CATEGORIES;
module.exports.SUBJECT_DIFFICULTY   = SUBJECT_DIFFICULTY;
module.exports.TARGET_ROLES         = TARGET_ROLES;