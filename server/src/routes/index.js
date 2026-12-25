// server/src/routes/index.js
//
// CRITICAL: This router is mounted at /api/v1 in app.js.
// Do NOT add /v1/ prefix here — it would double the path.
// Mount points here are relative to /api/v1.

'use strict';

const express = require('express');
const router  = express.Router();

// ── Existing routes ───────────────────────────────────────────────
const authRoutes          = require('./authRoutes');
const quizRoutes          = require('./quizRoutes');
const userRoutes          = require('./userRoutes');
const adminRoutes         = require('./adminRoutes');
const questionRoutes      = require('./questionRoutes');
const scoreRoutes         = require('./scoreRoutes');
const aiRoutes            = require('./aiRoutes');
const collegeRoutes       = require('./collegeRoutes');
const teacherRoutes       = require('./teacherRoutes');
const teacherPublicRoutes = require('./teacherPublicRoutes');
const assignmentRoutes    = require('./assignmentRoutes');
const notificationRoutes  = require('./notificationRoutes');
const classGroupRoutes    = require('./classGroupRoutes');

// ── Milestone 3: Academic Hierarchy ──────────────────────────────
const departmentRoutes    = require('./departmentRoutes');
const programRoutes       = require('./programRoutes');
const batchRoutes         = require('./batchRoutes');

// ── Milestone 4A: Subjects ────────────────────────────────────────
const subjectRoutes       = require('./subjectRoutes');

// ── Milestone 4C: Placement ───────────────────────────────────────
const placementRoutes     = require('./placementRoutes');

// ── Milestone 5: Championship ─────────────────────────────────────
const championshipRoutes  = require('./championshipRoutes');

// ── Mount all routes (NO /v1/ prefix — already applied in app.js) ──
router.use('/auth',          authRoutes);
router.use('/quizzes',       quizRoutes);
router.use('/users',         userRoutes);
router.use('/admin',         adminRoutes);
router.use('/questions',     questionRoutes);
router.use('/scores',        scoreRoutes);
router.use('/ai',            aiRoutes);
router.use('/colleges',      collegeRoutes);
router.use('/teacher',       teacherRoutes);
router.use('/teachers',      teacherPublicRoutes);
router.use('/assignments',   assignmentRoutes);
router.use('/notifications', notificationRoutes);
router.use('/classes',       classGroupRoutes);

// Milestone 3
router.use('/departments',   departmentRoutes);
router.use('/programs',      programRoutes);
router.use('/batches',       batchRoutes);

// Milestone 4A
router.use('/subjects',      subjectRoutes);

// Milestone 4C
router.use('/placement',     placementRoutes);

// Milestone 5
router.use('/championships', championshipRoutes);

module.exports = router;