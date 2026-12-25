// server/src/controllers/questionReportController.js
//
// Admin-side question report management.
// Teacher-side report submission is in questionController.js (reportQuestion).
//
// Endpoints:
//   GET  /admin/question-reports         — list all reports (filterable)
//   GET  /admin/question-reports/stats   — pending count + breakdown
//   PATCH /admin/question-reports/:id    — resolve (reviewed/resolved/dismissed)

'use strict';

const QuestionReport             = require('../models/QuestionReport');
const Question                   = require('../models/Question');
const ApiError                   = require('../utils/apiError');
const ApiResponse                = require('../utils/apiResponse');
const asyncHandler               = require('../utils/asyncHandler');
const { sanitizeQuery }          = require('../middleware/sanitizeInput');
const { REPORT_STATUSES }        = require('../models/QuestionReport');

// ════════════════════════════════════════════════════
//  GET /admin/question-reports/stats
//  Returns pending count + breakdown by category
//  Used by Admin Dashboard attention strip
// ════════════════════════════════════════════════════
const getReportStats = asyncHandler(async (req, res) => {
  const [statusBreakdown, categoryBreakdown, pendingCount] = await Promise.all([
    QuestionReport.aggregate([
      {
        $group: {
          _id:   '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    QuestionReport.aggregate([
      {
        $match: { status: 'pending' },
      },
      {
        $group: {
          _id:   '$category',
          count: { $sum: 1 },
        },
      },
    ]),
    QuestionReport.countDocuments({ status: 'pending' }),
  ]);

  // Normalize status breakdown into object
  const byStatus = {};
  for (const s of REPORT_STATUSES) byStatus[s] = 0;
  for (const item of statusBreakdown) byStatus[item._id] = item.count;

  // Normalize category breakdown
  const byCategory = {};
  for (const item of categoryBreakdown) byCategory[item._id] = item.count;

  res.status(200).json(
    new ApiResponse(200, {
      pendingCount,
      byStatus,
      byCategory,
      total: statusBreakdown.reduce((s, i) => s + i.count, 0),
    }, 'Report stats retrieved')
  );
});

// ════════════════════════════════════════════════════
//  GET /admin/question-reports
//  Paginated list of all reports
//  Filters: status, category, questionId
// ════════════════════════════════════════════════════
const listReports = asyncHandler(async (req, res) => {
  const q     = sanitizeQuery(req.validatedQuery || {});
  const page  = q.page  || 1;
  const limit = q.limit || 20;
  const skip  = (page - 1) * limit;

  const filter = {};
  if (q.status   && q.status   !== 'all') filter.status   = q.status;
  if (q.category && q.category !== 'all') filter.category = q.category;
  if (q.questionId)                       filter.question  = q.questionId;

  const [reports, total] = await Promise.all([
    QuestionReport.find(filter)
      .populate('question',   'title questionText quiz level difficulty')
      .populate('reportedBy', 'name email role avatarUrl')
      .populate('resolvedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    QuestionReport.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      reports,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    }, 'Reports retrieved')
  );
});

// ════════════════════════════════════════════════════
//  PATCH /admin/question-reports/:id
//  Admin resolves a report
//  status: reviewed | resolved | dismissed
//  adminNote: optional note visible to reporter (future)
// ════════════════════════════════════════════════════
const resolveReport = asyncHandler(async (req, res) => {
  const { id }                   = req.params;
  const { status, adminNote }    = req.body;

  const report = await QuestionReport.findById(id);
  if (!report) throw new ApiError(404, 'Report not found');

  if (report.status === 'resolved' || report.status === 'dismissed') {
    throw new ApiError(400, `Report is already ${report.status}`);
  }

  report.status     = status;
  report.resolvedBy = req.user._id;
  report.resolvedAt = new Date();
  if (adminNote) report.adminNote = adminNote.trim();

  await report.save();

  // If resolved → optionally deactivate the question
  // (admin decides by setting status='resolved' — question edit is separate)
  // We do NOT auto-deactivate here — admin must manually edit the question
  // This keeps the report system non-destructive

  const populated = await QuestionReport.findById(report._id)
    .populate('question',   'title questionText level')
    .populate('reportedBy', 'name email')
    .populate('resolvedBy', 'name email')
    .lean();

  res.status(200).json(
    new ApiResponse(200, { report: populated },
      `Report marked as ${status}`)
  );
});

module.exports = {
  getReportStats,
  listReports,
  resolveReport,
};