// \server\src\controllers\collegeController.js

const College        = require('../models/College');
const TeacherStudent = require('../models/TeacherStudent');
const Notification   = require('../models/Notification');
const ApiError       = require('../utils/apiError');
const ApiResponse    = require('../utils/apiResponse');
const asyncHandler   = require('../utils/asyncHandler');
const { sanitizeQuery } = require('../middleware/sanitizeInput');
const { ROLES }      = require('../utils/roles');
const { COLLEGE_CATEGORIES } = require('../validators/collegeValidator');

// ════════════════════════════════════════════════════
//  AUTO CODE GENERATOR
//  Format: {CATEGORY}-{STATE}{DISTRICT}{SERIAL}
//  e.g. C-323501 (Kerala/Thrissur/01st college)
//       E-313201 (TamilNadu/Madurai/01st engineering)
// ════════════════════════════════════════════════════
async function generateCollegeCode(category, stateCode, districtCode) {
  // Find how many colleges already exist with same category+state+district
  const count = await College.countDocuments({
    category,
    stateCode,
    districtCode,
  });

  // Serial starts at 01, max 99 per category+district
  const serial = String(count + 1).padStart(2, '0');

  // Final code: C-323501
  const code = `${category}-${stateCode}${districtCode}${serial}`;

  // Safety: if somehow duplicate (race condition), increment
  const existing = await College.findOne({ code });
  if (existing) {
    // Try next serial
    const nextSerial = String(count + 2).padStart(2, '0');
    return `${category}-${stateCode}${districtCode}${nextSerial}`;
  }

  return code;
}

// ════════════════════════════════════════════════════
//  LIST — public sees verified only
// ════════════════════════════════════════════════════
const listColleges = asyncHandler(async (req, res) => {
  const q     = sanitizeQuery(req.validatedQuery || {});
  const page  = q.page  || 1;
  const limit = q.limit || 20;
  const skip  = (page - 1) * limit;

  const filter = { isActive: true };

  const isAdmin = req.user?.role === ROLES.ADMIN;
  if (!isAdmin) {
    filter.isVerified = true;
  } else if (q.verified !== undefined) {
    filter.isVerified = q.verified;
  }

  if (q.search) {
    const rx = new RegExp(q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { code: rx }];
  }
  if (q.category)     filter.category     = q.category;
  if (q.stateCode)    filter.stateCode    = q.stateCode;
  if (q.districtCode) filter.districtCode = q.districtCode;

  const [colleges, total] = await Promise.all([
    College.find(filter)
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'name email')
      .populate('verifiedBy', 'name')
      .lean(),
    College.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      colleges,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  );
});

// ════════════════════════════════════════════════════
//  SEARCH — duplicate check before create
// ════════════════════════════════════════════════════
const searchColleges = asyncHandler(async (req, res) => {
  const q = sanitizeQuery(req.validatedQuery || {});

  if (!q.name && !q.code && !q.stateCode) {
    return res.status(200).json(new ApiResponse(200, { colleges: [] }));
  }

  const conditions = [];

  if (q.name) {
    const rx = new RegExp(q.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    conditions.push({ name: rx });
  }
  if (q.code) {
    conditions.push({ code: q.code.toUpperCase() });
  }
  if (q.stateCode && q.districtCode) {
    // Show existing colleges in same district (helpful for teachers)
    conditions.push({ stateCode: q.stateCode, districtCode: q.districtCode });
  }

  const colleges = await College.find({
    ...(conditions.length ? { $or: conditions } : {}),
    isActive: true,
  })
    .select('name code category stateCode districtCode address isVerified')
    .sort({ name: 1 })
    .limit(15)
    .lean();

  // Also return what the next code would be (preview for teacher)
  let previewCode = null;
  if (q.stateCode && q.districtCode) {
    const category = q.category || 'C';
    previewCode = await generateCollegeCode(category, q.stateCode, q.districtCode);
  }

  res.status(200).json(
    new ApiResponse(200, {
      colleges,
      count:       colleges.length,
      previewCode, // shows teacher what code their college will get
    })
  );
});

// ════════════════════════════════════════════════════
//  GET SINGLE
// ════════════════════════════════════════════════════
const getCollege = asyncHandler(async (req, res) => {
  const college = await College.findById(req.params.id)
    .populate('createdBy', 'name email')
    .populate('verifiedBy', 'name')
    .lean();

  if (!college) throw new ApiError(404, 'College not found');

  const isAdmin = req.user?.role === ROLES.ADMIN;
  if (!college.isVerified && !isAdmin) {
    throw new ApiError(404, 'College not found');
  }

  // Attach category label
  college.categoryLabel = COLLEGE_CATEGORIES[college.category] || college.category;

  res.status(200).json(new ApiResponse(200, { college }));
});

// ════════════════════════════════════════════════════
//  CREATE — teacher or admin
// ════════════════════════════════════════════════════
const createCollege = asyncHandler(async (req, res) => {
  const {
    name,
    category = 'C',
    stateCode,
    districtCode,
    address,
    contactEmail,
    contactPhone,
    logoUrl,
    websiteUrl,
  } = req.body;

  // Name duplicate check
  const existingName = await College.findOne({
    name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
  });
  if (existingName) {
    throw new ApiError(409, `A college named "${name}" already exists (code: ${existingName.code})`);
  }

  // Auto-generate code
  const code = await generateCollegeCode(category, stateCode, districtCode);
  const serialNumber = (await College.countDocuments({ category, stateCode, districtCode })) + 1;

  const isAdminCreating = req.user.role === ROLES.ADMIN;

  const college = await College.create({
    name,
    code,
    category,
    stateCode,
    districtCode,
    serialNumber,
    address:      address || {},
    contactEmail: contactEmail || '',
    contactPhone: contactPhone || '',
    logoUrl:      logoUrl || '',
    websiteUrl:   websiteUrl || '',
    createdBy:    req.user._id,
    // Admin-created → auto-verified
    isVerified:  isAdminCreating,
    verifiedBy:  isAdminCreating ? req.user._id : null,
    verifiedAt:  isAdminCreating ? new Date() : null,
  });

  const message = isAdminCreating
    ? `College created with code ${code}`
    : `College submitted with code ${code}. Awaiting admin verification.`;

  res.status(201).json(new ApiResponse(201, { college }, message));
});

// ════════════════════════════════════════════════════
//  UPDATE — owner or admin
// ════════════════════════════════════════════════════
const updateCollege = asyncHandler(async (req, res) => {
  const college = await College.findById(req.params.id);
  if (!college) throw new ApiError(404, 'College not found');

  const isAdmin   = req.user.role === ROLES.ADMIN;
  const isCreator = college.createdBy.toString() === req.user._id.toString();
  if (!isAdmin && !isCreator) {
    throw new ApiError(403, 'Only the college creator or admin can edit this college');
  }

  // Immutable fields
  const {
    code: _code,
    category: _cat,
    stateCode: _sc,
    districtCode: _dc,
    isVerified: _v,
    serialNumber: _sn,
    ...updates
  } = req.body;

  // Name uniqueness check
  if (updates.name && updates.name !== college.name) {
    const dup = await College.findOne({
      name: new RegExp(`^${updates.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      _id:  { $ne: college._id },
    });
    if (dup) throw new ApiError(409, 'A college with this name already exists');
  }

  Object.assign(college, updates);
  await college.save();

  res.status(200).json(new ApiResponse(200, { college }));
});

// ════════════════════════════════════════════════════
//  VERIFY — admin only
// ════════════════════════════════════════════════════
const verifyCollege = asyncHandler(async (req, res) => {
  const college = await College.findById(req.params.id);
  if (!college) throw new ApiError(404, 'College not found');

  if (college.isVerified) {
    throw new ApiError(400, 'College is already verified');
  }

  college.isVerified = true;
  college.verifiedBy = req.user._id;
  college.verifiedAt = new Date();
  await college.save();

  // Notify creator
  await Notification.notify({
    recipient: college.createdBy,
    sender:    req.user._id,
    type:      'college_verified',
    title:     'College Verified ✅',
    message:   `"${college.name}" (${college.code}) has been verified and is now publicly listed.`,
    link:      `/colleges/${college._id}`,
    metadata:  { collegeId: college._id, code: college.code },
  });

  res.status(200).json(
    new ApiResponse(200, { college }, `College verified — code: ${college.code}`)
  );
});

// ════════════════════════════════════════════════════
//  DELETE — admin only (soft)
// ════════════════════════════════════════════════════
const deleteCollege = asyncHandler(async (req, res) => {
  const college = await College.findById(req.params.id);
  if (!college) throw new ApiError(404, 'College not found');

  college.isActive = false;
  await college.save();

  res.status(200).json(new ApiResponse(200, null, 'College deactivated'));
});

// ════════════════════════════════════════════════════
//  WITHIN-COLLEGE LEADERBOARD
// ════════════════════════════════════════════════════
const getCollegeLeaderboard = asyncHandler(async (req, res) => {
  const college = await College.findById(req.params.id).lean();
  if (!college || !college.isVerified) {
    throw new ApiError(404, 'College not found');
  }

  const Score = require('../models/Score');
  const q     = sanitizeQuery(req.validatedQuery || {});
  const limit = Math.min(parseInt(q.limit) || 50, 100);

  // All active students in this college
  const studentIds = await TeacherStudent.find({
    college: req.params.id,
    status:  'active',
  }).distinct('student');

  if (!studentIds.length) {
    return res.status(200).json(
      new ApiResponse(200, {
        leaderboard:   [],
        college,
        totalStudents: 0,
      })
    );
  }

  const matchFilter = { user: { $in: studentIds } };
  if (q.language) matchFilter.language = q.language;

  const pipeline = [
    { $match: matchFilter },
    { $sort:  { percentage: -1, createdAt: 1 } },
    {
      $group: {
        _id:          { user: '$user', language: '$language', level: '$level' },
        bestScore:    { $first: '$score' },
        bestMaxScore: { $first: '$maxScore' },
        correctCount: { $first: '$correctCount' },
        totalCount:   { $first: '$totalCount' },
        tier:         { $first: '$tier' },
        hintsUsed:    { $first: '$hintsUsed' },
        timeTaken:    { $first: '$timeTakenSec' },
      },
    },
    {
      $group: {
        _id:             '$_id.user',
        totalScore:      { $sum: '$bestScore' },
        totalMaxScore:   { $sum: '$bestMaxScore' },
        totalCorrect:    { $sum: '$correctCount' },
        totalQuestions:  { $sum: '$totalCount' },
        levelsCompleted: { $sum: 1 },
        perfectCount:    { $sum: { $cond: [{ $eq: ['$tier', 'perfect'] }, 1, 0] } },
        totalHints:      { $sum: '$hintsUsed' },
        totalTimeSec:    { $sum: '$timeTaken' },
        languagesPlayed: { $addToSet: '$_id.language' },
      },
    },
    {
      $addFields: {
        overallPercentage: {
          $round: [
            {
              $multiply: [
                { $divide: ['$totalScore', { $max: ['$totalMaxScore', 1] }] },
                100,
              ],
            },
            1,
          ],
        },
        languageCount: { $size: '$languagesPlayed' },
      },
    },
    { $sort: { overallPercentage: -1, levelsCompleted: -1, totalTimeSec: 1 } },
    { $limit: limit },
    {
      $lookup: {
        from:         'users',
        localField:   '_id',
        foreignField: '_id',
        as:           'userInfo',
      },
    },
    { $unwind: { path: '$userInfo', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id:               1,
        user:              { name: '$userInfo.name', avatarUrl: '$userInfo.avatarUrl' },
        totalScore:        1,
        totalMaxScore:     1,
        overallPercentage: 1,
        totalCorrect:      1,
        totalQuestions:    1,
        levelsCompleted:   1,
        languagesPlayed:   1,
        languageCount:     1,
        perfectCount:      1,
        totalHints:        1,
        totalTimeSec:      1,
      },
    },
  ];

  const leaderboard = await Score.aggregate(pipeline);
  const ranked      = leaderboard.map((e, i) => ({ rank: i + 1, ...e }));

  res.status(200).json(
    new ApiResponse(200, {
      leaderboard:   ranked,
      college:       { name: college.name, code: college.code, category: college.category },
      totalStudents: studentIds.length,
      count:         ranked.length,
    })
  );
});

// ════════════════════════════════════════════════════
//  COLLEGE VS COLLEGE LEADERBOARD
// ════════════════════════════════════════════════════
const getCollegeVsLeaderboard = asyncHandler(async (req, res) => {
  const Score = require('../models/Score');
  const q     = sanitizeQuery(req.validatedQuery || {});
  const limit = Math.min(parseInt(q.limit) || 20, 50);

  const pipeline = [
    {
      $lookup: {
        from:         'teacherstudents',
        localField:   'user',
        foreignField: 'student',
        as:           'relationship',
      },
    },
    { $unwind: { path: '$relationship', preserveNullAndEmptyArrays: false } },
    {
      $match: {
        'relationship.status':  'active',
        'relationship.college': { $ne: null },
      },
    },
    { $sort: { percentage: -1, createdAt: 1 } },
    {
      $group: {
        _id: {
          college:  '$relationship.college',
          user:     '$user',
          language: '$language',
          level:    '$level',
        },
        bestScore:    { $first: '$score' },
        bestMaxScore: { $first: '$maxScore' },
        passed:       { $first: '$passed' },
        tier:         { $first: '$tier' },
      },
    },
    {
      $group: {
        _id:             '$_id.college',
        totalScore:      { $sum: '$bestScore' },
        totalMaxScore:   { $sum: '$bestMaxScore' },
        totalAttempts:   { $sum: 1 },
        totalStudents:   { $addToSet: '$_id.user' },
        passCount:       { $sum: { $cond: ['$passed', 1, 0] } },
        perfectCount:    { $sum: { $cond: [{ $eq: ['$tier', 'perfect'] }, 1, 0] } },
        languagesPlayed: { $addToSet: '$_id.language' },
      },
    },
    {
      $addFields: {
        avgScorePct: {
          $round: [
            { $multiply: [{ $divide: ['$totalScore', { $max: ['$totalMaxScore', 1] }] }, 100] },
            1,
          ],
        },
        totalStudentsCount: { $size: '$totalStudents' },
        languageCount:      { $size: '$languagesPlayed' },
        consistencyScore: {
          $round: [
            { $multiply: [{ $divide: ['$passCount', { $max: ['$totalAttempts', 1] }] }, 100] },
            1,
          ],
        },
      },
    },
    { $sort: { avgScorePct: -1, consistencyScore: -1, totalAttempts: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from:         'colleges',
        localField:   '_id',
        foreignField: '_id',
        as:           'collegeInfo',
      },
    },
    { $unwind: { path: '$collegeInfo', preserveNullAndEmptyArrays: true } },
    {
      $match: {
        'collegeInfo.isVerified': true,
        'collegeInfo.isActive':   true,
      },
    },
    {
      $project: {
        _id: 1,
        college: {
          name:     '$collegeInfo.name',
          code:     '$collegeInfo.code',
          category: '$collegeInfo.category',
          logoUrl:  '$collegeInfo.logoUrl',
          city:     '$collegeInfo.address.city',
          state:    '$collegeInfo.address.state',
        },
        avgScorePct:        1,
        consistencyScore:   1,
        totalAttempts:      1,
        totalStudentsCount: 1,
        passCount:          1,
        perfectCount:       1,
        languagesPlayed:    1,
        languageCount:      1,
      },
    },
  ];

  const leaderboard = await Score.aggregate(pipeline);
  const ranked      = leaderboard.map((e, i) => ({ rank: i + 1, ...e }));

  res.status(200).json(
    new ApiResponse(200, { leaderboard: ranked, count: ranked.length })
  );
});

// ════════════════════════════════════════════════════
//  POST /colleges/:id/logo — upload college logo
// ════════════════════════════════════════════════════
const uploadCollegeLogo = asyncHandler(async (req, res) => {
  const {
    uploadToCloudinary,
    deleteFromCloudinary,
    extractPublicId,
  } = require('../config/cloudinary');

  if (!req.file) throw new ApiError(400, 'No image file provided');

  const college = await College.findById(req.params.id);
  if (!college) throw new ApiError(404, 'College not found');

  const isAdmin   = req.user.role === ROLES.ADMIN;
  const isCreator = college.createdBy.toString() === req.user._id.toString();
  if (!isAdmin && !isCreator) {
    throw new ApiError(403, 'Only the college creator or admin can upload logo');
  }

  // Delete old logo
  if (college.logoUrl) {
    const oldId = extractPublicId(college.logoUrl);
    if (oldId) deleteFromCloudinary(oldId).catch(() => {});
  }

  const result = await uploadToCloudinary(req.file.buffer, {
    folder:    'proriddler/colleges',
    public_id: `proriddler/colleges/${college._id}`,
    overwrite: true,
    transformation: [
      { width: 400, height: 400, crop: 'limit' },
      { quality: 'auto', fetch_format: 'webp' },
    ],
  });

  college.logoUrl = result.secure_url;
  await college.save();

  res.status(200).json(
    new ApiResponse(200, { logoUrl: result.secure_url }, 'College logo uploaded')
  );
});

module.exports = {
  listColleges,
  searchColleges,
  getCollege,
  createCollege,
  updateCollege,
  verifyCollege,
  deleteCollege,
  getCollegeLeaderboard,
  getCollegeVsLeaderboard,
  uploadCollegeLogo,          
};