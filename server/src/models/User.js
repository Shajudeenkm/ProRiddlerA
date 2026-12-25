// server/src/models/User.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { ROLES, ROLE_VALUES } = require('../utils/roles');

const batchMembershipSchema = new mongoose.Schema(
  {
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: true,
    },
    isActive: { type: Boolean, default: true },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,        // creates index automatically — NO schema.index() needed
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
      minlength: 6,
    },
    role: {
      type: String,
      enum: {
        values: ROLE_VALUES,
        message: 'Role must be one of: ' + ROLE_VALUES.join(', '),
      },
      default: ROLES.STUDENT,
      index: true,
    },
    college: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
      index: true,
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    avatarUrl: { type: String, default: '', maxlength: 500 },
    bio: { type: String, default: '', maxlength: 300 },
    isActive: { type: Boolean, default: true, index: true },
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationToken: { type: String, select: false },
    emailVerificationExpires: { type: Date, select: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    collegeStatus: {
      type: String,
      enum: ['none', 'pending', 'active'],
      default: 'none',
      index: true,
    },
    independentTeacher: { type: Boolean, default: false },
    // ── Milestone 4B: Graduate fields ──
    seekingEmployment: { type: Boolean, default: false },
    targetField:       { type: String, default: '', maxlength: 50 },
    experience:        { type: Number, default: 0, min: 0, max: 50 },
    batches: {
      type: [batchMembershipSchema],
      default: [],
      validate: {
        validator: function (batches) {
          return batches.filter(b => b.isActive).length <= 1;
        },
        message: 'User can have only one active batch at a time',
      },
    },
    activeBatch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      default: null,
      // index: true removed here — declared in schema.index() below ONLY
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },
    program: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      default: null,
    },
    admissionYear: {
      type: Number,
      default: null,
      min: [1950, 'Admission year cannot be before 1950'],
      max: [new Date().getFullYear() + 1, 'Admission year cannot be in the future'],
    },
    lastLoginAt: { type: Date, default: null },
    loginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, default: null, select: false },
    refreshTokens: {
      type: [{
        token: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
        userAgent: { type: String, default: '' },
      }],
      default: [],
      select: false,
      validate: {
        validator: function (tokens) { return tokens.length <= 10; },
        message: 'Maximum 10 active sessions allowed',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.passwordHash;
        delete ret.refreshTokens;
        delete ret.loginAttempts;
        delete ret.lockUntil;
        delete ret.__v;
        return ret;
      },
    },
  }
);

UserSchema.virtual('isLocked').get(function () {
  return !!(this.lockUntil && this.lockUntil > Date.now());
});

// Compound indexes only — no duplicates of field-level indexes above
UserSchema.index({ activeBatch: 1 });           // activeBatch has no index:true above
UserSchema.index({ role: 1, college: 1 });
UserSchema.index({ role: 1, isActive: 1 });
UserSchema.index({ department: 1, role: 1 });
UserSchema.index({ program: 1, role: 1 });

UserSchema.pre('save', async function () {
  if (!this.isModified('passwordHash')) return;
  const salt = await bcrypt.genSalt(env.bcrypt.saltRounds);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
});

UserSchema.methods.comparePassword = async function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

UserSchema.methods.generateAccessToken = function () {
  return jwt.sign(
    { sub: this._id.toString(), role: this.role },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
};

UserSchema.methods.generateRefreshToken = function () {
  return jwt.sign(
    { sub: this._id.toString(), type: 'refresh' },
    env.jwt.refreshSecret,
    { expiresIn: env.jwt.refreshExpiresIn }
  );
};

UserSchema.methods.incLoginAttempts = async function () {
  const MAX = 5;
  const LOCK_TIME = 15 * 60 * 1000;
  if (this.lockUntil && this.lockUntil < Date.now()) {
    this.loginAttempts = 1;
    this.lockUntil = null;
  } else {
    this.loginAttempts += 1;
    if (this.loginAttempts >= MAX && !this.isLocked) {
      this.lockUntil = new Date(Date.now() + LOCK_TIME);
    }
  }
  await this.save({ validateBeforeSave: false });
};

UserSchema.methods.resetLoginAttempts = async function () {
  this.loginAttempts = 0;
  this.lockUntil = null;
  this.lastLoginAt = new Date();
  await this.save({ validateBeforeSave: false });
};

UserSchema.methods.setActiveBatch = async function (batchId) {
  if (!batchId) throw new Error('Batch ID is required');
  this.batches.forEach(m => { m.isActive = false; });
  const existing = this.batches.find(
    m => m.batch.toString() === batchId.toString()
  );
  if (existing) {
    existing.isActive = true;
  } else {
    this.batches.push({ batch: batchId, isActive: true, joinedAt: new Date() });
  }
  this.activeBatch = batchId;
  await this.save({ validateBeforeSave: false });
};

module.exports = mongoose.model('User', UserSchema);