// server/src/models/College.js
const mongoose = require('mongoose');

const CollegeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'College name is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [120, 'Name cannot exceed 120 characters'],
    },

    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z]-\d{2}\d{2}-\d{2}$/, 'Invalid college code format'],
    },

    category: {
      type: String,
      enum: {
        values: ['C', 'E', 'P', 'A', 'G', 'M', 'L', 'B'],
        message: 'Category must be one of: C, E, P, A, G, M, L, B',
      },
      default: 'C',
      index: true,
    },
    stateCode: {
      type: String,
      match: [/^\d{2}$/, 'State code must be 2 digits'],
      index: true,
    },
    districtCode: {
      type: String,
      match: [/^\d{2}$/, 'District code must be 2 digits'],
      index: true,
    },
    serialNumber: {
      type: Number,
      default: 1,
      min: [1, 'Serial number must be at least 1'],
      max: [99, 'Serial number cannot exceed 99'],
    },

    address: {
      city: { 
        type: String, 
        trim: true, 
        default: '',
        maxlength: 100,
      },
      state: { 
        type: String, 
        trim: true, 
        default: '',
        maxlength: 100,
      },
      country: { 
        type: String, 
        trim: true, 
        default: 'India',
        maxlength: 100,
      },
    },

    contactEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
      match: [/^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email format'],
    },
    contactPhone: {
      type: String,
      trim: true,
      maxlength: 20,
      default: '',
    },
    logoUrl: { 
      type: String, 
      default: '',
      maxlength: 500,
    },
    websiteUrl: { 
      type: String, 
      default: '',
      maxlength: 200,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    isVerified: {
      type: Boolean,
      default: false,
      index: true,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    totalTeachers: { 
      type: Number, 
      default: 0,
      min: 0,
    },
    totalStudents: { 
      type: Number, 
      default: 0,
      min: 0,
    },

    totalAttempts: { 
      type: Number, 
      default: 0,
      min: 0,
    },
    avgScorePct: { 
      type: Number, 
      default: 0,
      min: 0,
      max: 100,
    },
    totalPerfects: { 
      type: Number, 
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

CollegeSchema.index({ name: 'text', code: 'text' });
CollegeSchema.index({ isVerified: 1, isActive: 1 });
CollegeSchema.index({ category: 1, stateCode: 1, districtCode: 1 });
CollegeSchema.index({ createdAt: -1 });

module.exports = mongoose.model('College', CollegeSchema);