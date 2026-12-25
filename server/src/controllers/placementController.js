// server/src/controllers/placementController.js
const User         = require('../models/User');
const ApiResponse  = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { sanitizeQuery } = require('../middleware/sanitizeInput');

// ════════════════════════════════════════════════════
//  GET /api/v1/placement/students
//  Recruiter / College portal: search seeking students
// ════════════════════════════════════════════════════
const listStudentsForRecruiters = asyncHandler(async (req, res) => {
  const { targetField, minExperience, search, page = 1, limit = 20 } = sanitizeQuery(req.query);

  const query = {
    role: 'student',
    isActive: true,
    seekingEmployment: true,
  };

  if (targetField) {
    query.targetField = { $regex: targetField, $options: 'i' };
  }

  if (minExperience !== undefined) {
    query.experience = { $gte: Number(minExperience) };
  }

  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { bio: { $regex: search, $options: 'i' } },
    ];
  }

  const students = await User.find(query)
    .select('name email avatarUrl bio targetField experience college department program admissionYear')
    .populate('college', 'name code')
    .populate('department', 'name')
    .populate('program', 'name')
    .sort({ experience: -1, updatedAt: -1 })
    .skip((page - 1) * limit)
    .limit(Number(limit));

  const total = await User.countDocuments(query);

  res.json(new ApiResponse(200, {
    students,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      pages: Math.ceil(total / limit),
    },
  }, 'Students fetched successfully'));
});

module.exports = {
  listStudentsForRecruiters,
};