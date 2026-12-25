// server/src/models/Department.js

const mongoose = require('mongoose');
const { Schema } = mongoose;

/* ════════════════════════════════════════════════════
   DEPARTMENT TYPE ENUM
   Complete list covering Kerala + all-India institutions
════════════════════════════════════════════════════ */
const DEPARTMENT_TYPES = [
  // ── Polytechnic / Technical ──────────────────────
  'diploma',           // 3yr, 6sem — KBTE Polytechnic (most common in Kerala)
  'advanced_diploma',  // 1-2yr post-diploma
  'pg_diploma',        // 1yr PG level diploma

  // ── Undergraduate Degree ─────────────────────────
  'degree',            // Generic 3yr UG (BA/BSc/BCom — Calicut, MG, Kerala Univ)
  'honors_degree',     // 4yr Honours — NEP 2020 pattern
  'integrated',        // 5yr integrated UG+PG (BEd integrated, etc.)
  'b_tech',            // 4yr, 8sem — KTU (APJ Abdul Kalam Tech Univ)
  'b_arch',            // 5yr, 10sem — Architecture
  'b_pharm',           // 4yr — Pharmacy
  'b_ed',              // 2yr — Bachelor of Education
  'b_sc',              // 3yr — BSc (Science stream)
  'b_com',             // 3yr — BCom (Commerce stream)
  'b_ca',              // 3yr — BCA (Computer Applications)
  'b_ba',              // 3yr — BBA (Business Administration)

  // ── Postgraduate ─────────────────────────────────
  'masters',           // Generic 2yr PG (MA/MSc/MCom)
  'm_tech',            // 2yr — M.Tech (KTU PG)
  'mba',               // 2yr — Master of Business Administration
  'mca',               // 2yr — MCA new pattern (3yr old pattern deprecated)
  'mphil',             // 1-2yr — M.Phil (being phased out under NEP)

  // ── Medical & Allied Health ───────────────────────
  'mbbs',              // 5.5yr — MBBS (MCI/NMC)
  'bds',               // 5yr — Bachelor of Dental Surgery
  'bsc_nursing',       // 4yr — B.Sc Nursing
  'bsc_nursing_pc',    // 2yr — B.Sc Nursing Post Certificate
  'bams',              // 5.5yr — Ayurveda (BAMS)
  'bhms',              // 5.5yr — Homeopathy (BHMS)

  // ── Research ─────────────────────────────────────
  'phd',               // 3-6yr — Doctor of Philosophy
  'integrated_phd',    // 5yr — Integrated M.Sc/PhD

  // ── Certificate / Short Term ─────────────────────
  'certificate',       // 6m-1yr certificate courses
  'pg_certificate',    // PG level certificate

  // ── Vocational / ITI / VHSE ──────────────────────
  'iti',               // 1-2yr — ITI Trade Certificate (NCVT/SCVT)
  'vhse',              // 2yr — Vocational Higher Secondary (Kerala specific)
  'apprenticeship',    // 1-4yr — Apprenticeship training

  // ── School Level (future use) ────────────────────
  'higher_secondary',  // Plus Two / Class 12
  'secondary',         // Class 10

  // ── Catch-all ────────────────────────────────────
  'other',             // Custom program not in list above
];

/* ════════════════════════════════════════════════════
   DEPARTMENT SCHEMA
════════════════════════════════════════════════════ */
const departmentSchema = new Schema(
  {
    college: {
      type:     Schema.Types.ObjectId,
      ref:      'College',
      required: [true, 'College is required'],
      index:    true,
    },

    name: {
      type:     String,
      required: [true, 'Department name is required'],
      trim:     true,
      maxlength: [100, 'Name too long (max 100 chars)'],
    },

    // The TYPE of department (Diploma, B.Tech, Degree, etc.)
    type: {
      type:     String,
      enum:     DEPARTMENT_TYPES,
      required: [true, 'Department type is required'],
    },

    // Short code — e.g. "DIP", "BTech", "DEG" (optional, admin sets)
    code: {
      type:     String,
      trim:     true,
      uppercase: true,
      maxlength: [10, 'Code too long (max 10 chars)'],
    },

    description: {
      type:      String,
      trim:      true,
      maxlength: [500, 'Description too long (max 500 chars)'],
    },

    // HOD — string fields only (no system account required)
    // If hodEmail matches a User.email → they get program_admin capabilities (future)
    hodName: {
      type:      String,
      trim:      true,
      maxlength: [100, 'HOD name too long'],
    },
    hodEmail: {
      type:      String,
      trim:      true,
      lowercase: true,
      maxlength: [100, 'HOD email too long'],
    },

    isActive: {
      type:    Boolean,
      default: true,
    },

    // Denormalized count — updated on program create/delete
    totalPrograms: {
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
   INDEXES
════════════════════════════════════════════════════ */
departmentSchema.index({ college: 1, type: 1 });
departmentSchema.index({ college: 1, isActive: 1 });
departmentSchema.index({ college: 1, createdAt: -1 });

/* ════════════════════════════════════════════════════
   EXPORTS
════════════════════════════════════════════════════ */
const Department = mongoose.model('Department', departmentSchema);

module.exports = Department;
module.exports.DEPARTMENT_TYPES = DEPARTMENT_TYPES;