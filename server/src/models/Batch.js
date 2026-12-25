// server/src/models/Batch.js

const mongoose = require('mongoose');
const { Schema } = mongoose;

/* ════════════════════════════════════════════════════
   STUDENT SUBDOC SCHEMA
   Per-batch student entry with roll + register numbers
════════════════════════════════════════════════════ */
const batchStudentSchema = new Schema(
  {
    student: {
      type:     Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },

    // Roll number — teacher assigns, can change anytime
    // Determines display order when sorted by roll number
    rollNumber: {
      type:    String,
      trim:    true,
      default: '',
    },

    // Official college register/admission number
    // More permanent than rollNumber
    registerNumber: {
      type:    String,
      trim:    true,
      default: '',
    },

    joinedAt: {
      type:    Date,
      default: Date.now,
    },

    // Which semester this student joined at
    // 1 = normal entry, 3 = lateral entry (direct 2nd year)
    joinedAtSemester: {
      type:    Number,
      default: 1,
      min:     1,
    },

    isActive: {
      type:    Boolean,
      default: true,
    },
  },
  { _id: true }
);

/* ════════════════════════════════════════════════════
   DEMOTE REQUEST SUBDOC SCHEMA
   Teacher requests → college admin approves/rejects
════════════════════════════════════════════════════ */
const demoteRequestSchema = new Schema(
  {
    requestedBy: {
      type:     Schema.Types.ObjectId,
      ref:      'User',
      required: true,
    },

    // Which ClassGroup should be de-promoted
    classGroupId: {
      type:     Schema.Types.ObjectId,
      ref:      'ClassGroup',
      required: true,
    },

    // Human-readable reason (required from teacher)
    reason: {
      type:      String,
      trim:      true,
      required:  true,
      maxlength: [500, 'Reason too long'],
    },

    // Which semester to go BACK to
    targetSemester: {
      type:     Number,
      required: true,
      min:      1,
    },

    status: {
      type:    String,
      enum:    ['pending', 'approved', 'rejected'],
      default: 'pending',
    },

    resolvedBy: {
      type:    Schema.Types.ObjectId,
      ref:     'User',
      default: null,
    },

    resolvedAt: {
      type:    Date,
      default: null,
    },

    createdAt: {
      type:    Date,
      default: Date.now,
    },
  },
  { _id: true }
);

/* ════════════════════════════════════════════════════
   BATCH SCHEMA
   Represents one intake year group under a Program.
   Example: "2023-2026 Batch" of Computer Hardware Engineering
════════════════════════════════════════════════════ */
const batchSchema = new Schema(
  {
    program: {
      type:     Schema.Types.ObjectId,
      ref:      'Program',
      required: [true, 'Program is required'],
      index:    true,
    },

    department: {
      type:     Schema.Types.ObjectId,
      ref:      'Department',
      required: [true, 'Department is required'],
    },

    college: {
      type:     Schema.Types.ObjectId,
      ref:      'College',
      required: [true, 'College is required'],
      index:    true,
    },

    // Auto-generated: "2023-2026 Batch"
    name: {
      type:  String,
      trim:  true,
    },

    intakeYear: {
      type:     Number,
      required: [true, 'Intake year is required'],
      min:      [2000, 'Year too old'],
      max:      [2100, 'Year too far'],
    },

    graduationYear: {
      type:     Number,
      required: [true, 'Graduation year is required'],
    },

    // Current active semester (1-14)
    // Kerala pattern: odd = start of year, even = second half
    currentSemester: {
      type:    Number,
      default: 1,
      min:     1,
    },

    // Total semesters — copied from Program on create
    totalSemesters: {
      type:     Number,
      required: [true, 'Total semesters required'],
      min:      1,
    },

    status: {
      type:    String,
      enum:    ['active', 'graduated', 'discontinued'],
      default: 'active',
      index:   true,
    },

    // Expected student intake strength
    strength: {
      type:    Number,
      default: 0,
      min:     0,
    },

    // ALL ClassGroups ever created for this batch (S1, S2, S3...)
    // One per semester — grows as batch progresses
    classGroups: [
      {
        type: Schema.Types.ObjectId,
        ref:  'ClassGroup',
      },
    ],

    // Currently ACTIVE ClassGroup (the current semester's class)
    currentClassGroup: {
      type:    Schema.Types.ObjectId,
      ref:     'ClassGroup',
      default: null,
    },

    // MASTER student list — all students in this batch
    students: [batchStudentSchema],

    // De-promote requests from teachers → awaiting college admin
    demoteRequests: [demoteRequestSchema],

    graduatedAt: {
      type:    Date,
      default: null,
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
   VIRTUAL: studentCount (active students)
════════════════════════════════════════════════════ */
batchSchema.virtual('studentCount').get(function () {
  return (this.students || []).filter(s => s.isActive).length;
});

/* ════════════════════════════════════════════════════
   VIRTUAL: currentYear (which academic year the batch is in)
   Kerala: Y1=S1/S2, Y2=S3/S4, Y3=S5/S6
════════════════════════════════════════════════════ */
batchSchema.virtual('currentYear').get(function () {
  return Math.ceil(this.currentSemester / 2);
});

/* ════════════════════════════════════════════════════
   VIRTUAL: isStartOfYear
   true if currentSemester is odd (Kerala pattern)
════════════════════════════════════════════════════ */
batchSchema.virtual('isStartOfYear').get(function () {
  return this.currentSemester % 2 === 1;
});

/* ════════════════════════════════════════════════════
   PRE-SAVE: Auto-generate name + validate graduation year
════════════════════════════════════════════════════ */
batchSchema.pre('save', async function () {
  // Auto-generate name if not set
  if (!this.name && this.intakeYear && this.graduationYear) {
    this.name = `${this.intakeYear}-${this.graduationYear} Batch`;
  }
});

/* ════════════════════════════════════════════════════
   STATIC: generateBatchName
════════════════════════════════════════════════════ */
batchSchema.statics.generateName = function (intakeYear, graduationYear) {
  return `${intakeYear}-${graduationYear} Batch`;
};

/* ════════════════════════════════════════════════════
   INDEXES
════════════════════════════════════════════════════ */
batchSchema.index({ program: 1, status: 1 });
batchSchema.index({ college: 1, status: 1 });
batchSchema.index({ college: 1, intakeYear: 1 });
batchSchema.index({ department: 1, status: 1 });
batchSchema.index({ 'students.student': 1 });
batchSchema.index({ 'demoteRequests.status': 1 });

/* ════════════════════════════════════════════════════
   EXPORTS
════════════════════════════════════════════════════ */
const Batch = mongoose.model('Batch', batchSchema);
module.exports = Batch;