// server/src/models/Program.js

const mongoose = require('mongoose');
const { Schema } = mongoose;

/* ════════════════════════════════════════════════════
   PROGRAM SCHEMA
   Represents a BRANCH/SUBJECT under a Department type.
   Examples:
     Department: Diploma
     Programs:   Computer Hardware Engineering,
                 Computer Engineering, Electronics, Mechanical

     Department: Degree
     Programs:   BCA, BSc Computer Science, BCom
════════════════════════════════════════════════════ */
const programSchema = new Schema(
  {
    department: {
      type:     Schema.Types.ObjectId,
      ref:      'Department',
      required: [true, 'Department is required'],
      index:    true,
    },

    college: {
      type:     Schema.Types.ObjectId,
      ref:      'College',
      required: [true, 'College is required'],
      index:    true,
    },

    name: {
      type:      String,
      required:  [true, 'Program name is required'],
      trim:      true,
      maxlength: [150, 'Name too long (max 150 chars)'],
    },

    // Short code — e.g. "CHE", "CE", "EL", "BCA"
    code: {
      type:      String,
      trim:      true,
      uppercase: true,
      maxlength: [10, 'Code too long'],
    },

    description: {
      type:      String,
      trim:      true,
      maxlength: [500, 'Description too long'],
    },

    // Duration — set once, drives Batch structure
    durationYears: {
      type:     Number,
      required: [true, 'Duration in years is required'],
      min:      [1, 'Minimum 1 year'],
      max:      [7, 'Maximum 7 years'],
    },

    // Total semesters = durationYears * 2 (Kerala pattern: 2 per year)
    // Stored explicitly so admin can override for special programs
    totalSemesters: {
      type:     Number,
      required: [true, 'Total semesters required'],
      min:      [1, 'Minimum 1 semester'],
      max:      [14, 'Maximum 14 semesters'],
    },

    // Kerala semester pattern (LOCKED):
    //   Odd semesters = start of academic year (S1, S3, S5)
    //   Even semesters = second half of year (S2, S4, S6)
    //   Promote always advances by 1 semester
    //   Year boundary = odd semester start

    isActive: {
      type:    Boolean,
      default: true,
    },

    // Denormalized count — updated on batch create/delete
    totalBatches: {
      type:    Number,
      default: 0,
      min:     0,
    },

    createdBy: {
      type:     Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON:     { virtuals: true },
    toObject:   { virtuals: true },
  }
);

/* ════════════════════════════════════════════════════
   VIRTUAL: semestersPerYear (always 2 — Kerala pattern)
════════════════════════════════════════════════════ */
programSchema.virtual('semestersPerYear').get(function () {
  return 2;
});

/* ════════════════════════════════════════════════════
   PRE-SAVE: Auto-calculate totalSemesters if not set
════════════════════════════════════════════════════ */
programSchema.pre('save', async function () {
  // If totalSemesters wasn't explicitly set, derive from durationYears
  if (!this.totalSemesters && this.durationYears) {
    this.totalSemesters = this.durationYears * 2;
  }
});

/* ════════════════════════════════════════════════════
   INDEXES
════════════════════════════════════════════════════ */
programSchema.index({ department: 1, isActive: 1 });
programSchema.index({ college: 1, isActive: 1 });
programSchema.index({ college: 1, department: 1 });
programSchema.index({ college: 1, createdAt: -1 });

/* ════════════════════════════════════════════════════
   EXPORTS
════════════════════════════════════════════════════ */
const Program = mongoose.model('Program', programSchema);
module.exports = Program;