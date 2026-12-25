// server/src/models/ClassGroup.js
const mongoose = require('mongoose');

const ClassGroupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    description: { type: String, default: '', maxlength: 500 },
    code: {
      type: String,
      required: true,
      unique: true,      // creates index automatically — NO schema.index() needed
      lowercase: true,
      match: /^[a-f0-9]{6}$/,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    coTeachers: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'User',
      default: [],
      index: true,
    },
    college: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
      index: true,
    },
    students: {
      type: [{
        student: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        addedAt: { type: Date, default: Date.now },
        addedVia: {
          type: String,
          enum: ['manual', 'invite_code'],
          default: 'manual',
        },
        isActive: { type: Boolean, default: true },
      }],
      default: [],
    },
    semester: { type: String, default: '', maxlength: 20 },
    academicYear: {
      type: String,
      default: '',
      match: /^$|^\d{4}-\d{4}$/,
    },
    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active',
      index: true,
    },
    archivedAt: { type: Date, default: null },
    studentCount: { type: Number, default: 0, min: 0 },
    assignmentCount: { type: Number, default: 0, min: 0 },
    avgClassScore: { type: Number, default: 0, min: 0, max: 100 },
    parentClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassGroup',
      default: null,
    },
    childClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassGroup',
      default: null,
    },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      default: null,
      index: true,
    },
    program: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      default: null,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    semesterNumber: { type: Number, default: null, min: 1, max: 14 },
  },
  { timestamps: true }
);

// Compound indexes only — code and owner already indexed above via unique:true and index:true
ClassGroupSchema.index({ owner: 1, status: 1 });
ClassGroupSchema.index({ coTeachers: 1, status: 1 });
ClassGroupSchema.index({ college: 1, status: 1 });
ClassGroupSchema.index({ 'students.student': 1, status: 1 });
ClassGroupSchema.index({ batch: 1, status: 1 });
ClassGroupSchema.index({ batch: 1, semesterNumber: 1 });

ClassGroupSchema.statics.generateCode = function () {
  const crypto = require('crypto');
  return crypto.randomBytes(3).toString('hex');
};

module.exports = mongoose.model('ClassGroup', ClassGroupSchema);