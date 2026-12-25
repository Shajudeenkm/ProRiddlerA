// server/src/controllers/programController.js

const Program    = require('../models/Program');
const Department = require('../models/Department');
const Batch      = require('../models/Batch');
const ApiError   = require('../utils/apiError');
const ApiResponse = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { sanitizeQuery } = require('../middleware/sanitizeInput');
const { ROLES } = require('../utils/roles');
const { assertDeptAccess } = require('./departmentController');

/* ════════════════════════════════════════════════════
   POST /programs — create
════════════════════════════════════════════════════ */
const createProgram = asyncHandler(async (req, res) => {
  const {
    department: departmentId,
    college,
    name,
    code,
    description,
    durationYears,
    totalSemesters,
  } = req.body;

  // Verify department exists and belongs to stated college
  const department = await Department.findById(departmentId)
    .select('college isActive name type')
    .lean();

  if (!department || !department.isActive) {
    throw new ApiError(404, 'Department not found or inactive');
  }

  if (department.college.toString() !== college.toString()) {
    throw new ApiError(400, 'Department does not belong to the stated college');
  }

  // Permission check
  await assertDeptAccess(req.user, college);

  // Prevent duplicate program name within same department
  const existing = await Program.findOne({
    department: departmentId,
    name: { $regex: new RegExp(`^${name.trim()}$`, 'i') },
    isActive: true,
  }).lean();

  if (existing) {
    throw new ApiError(409, `Program "${name}" already exists in this department`);
  }

  // Auto-calculate totalSemesters if not provided
  const semesters = totalSemesters || durationYears * 2;

  const program = await Program.create({
    department:     departmentId,
    college,
    name:           name.trim(),
    code:           code?.trim().toUpperCase() || undefined,
    description:    description?.trim() || undefined,
    durationYears,
    totalSemesters: semesters,
    createdBy:      req.user._id,
  });

  // Increment department.totalPrograms
  await Department.findByIdAndUpdate(
    departmentId,
    { $inc: { totalPrograms: 1 } }
  );

  res.status(201).json(
    new ApiResponse(201, { program }, 'Program created successfully')
  );
});

/* ════════════════════════════════════════════════════
   GET /programs — list with filters
════════════════════════════════════════════════════ */
const listPrograms = asyncHandler(async (req, res) => {
  const q     = sanitizeQuery(req.validatedQuery || {});
  const page  = q.page  || 1;
  const limit = q.limit || 20;
  const skip  = (page - 1) * limit;

  const filter = { isActive: true };
  if (q.department) filter.department = q.department;
  if (q.college)    filter.college    = q.college;
  if (q.isActive !== undefined) filter.isActive = q.isActive;

  // Non-admin must provide college filter
  if (req.user.role !== ROLES.ADMIN && !q.college && !q.department) {
    throw new ApiError(400, 'college or department filter required');
  }

  const [programs, total] = await Promise.all([
    Program.find(filter)
      .populate('department', 'name type')
      .populate('college', 'name code')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Program.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      programs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  );
});

/* ════════════════════════════════════════════════════
   GET /programs/:id — single
════════════════════════════════════════════════════ */
const getProgram = asyncHandler(async (req, res) => {
  const program = await Program.findById(req.params.id)
    .populate('department', 'name type code')
    .populate('college', 'name code isVerified')
    .populate('createdBy', 'name')
    .lean();

  if (!program) throw new ApiError(404, 'Program not found');

  if (req.user.role !== ROLES.ADMIN) {
    await assertDeptAccess(req.user, program.college._id);
  }

  res.status(200).json(new ApiResponse(200, { program }));
});

/* ════════════════════════════════════════════════════
   PATCH /programs/:id — update
════════════════════════════════════════════════════ */
const updateProgram = asyncHandler(async (req, res) => {
  const program = await Program.findById(req.params.id).lean();
  if (!program) throw new ApiError(404, 'Program not found');

  await assertDeptAccess(req.user, program.college);

  const allowed = ['name', 'code', 'description', 'durationYears', 'totalSemesters', 'isActive'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  const updated = await Program.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true }
  )
    .populate('department', 'name type')
    .populate('college', 'name');

  res.status(200).json(
    new ApiResponse(200, { program: updated }, 'Program updated')
  );
});

/* ════════════════════════════════════════════════════
   DELETE /programs/:id — soft delete (admin only)
════════════════════════════════════════════════════ */
const deleteProgram = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.ADMIN) {
    throw new ApiError(403, 'Only platform admins can delete programs');
  }

  const program = await Program.findById(req.params.id);
  if (!program) throw new ApiError(404, 'Program not found');

  // Check no active batches exist
  const activeBatches = await Batch.countDocuments({
    program:  program._id,
    status:   'active',
  });

  if (activeBatches > 0) {
    throw new ApiError(400,
      `Cannot delete: ${activeBatches} active batch(es) exist. Graduate or discontinue batches first.`
    );
  }

  program.isActive = false;
  await program.save();

  // Decrement department counter
  await Department.findByIdAndUpdate(
    program.department,
    { $inc: { totalPrograms: -1 } }
  );

  res.status(200).json(new ApiResponse(200, {}, 'Program deactivated'));
});

/* ════════════════════════════════════════════════════
   GET /programs/:id/batches — batches under program
════════════════════════════════════════════════════ */
const getProgramBatches = asyncHandler(async (req, res) => {
  const program = await Program.findById(req.params.id)
    .select('college name durationYears totalSemesters isActive')
    .lean();

  if (!program) throw new ApiError(404, 'Program not found');

  if (req.user.role !== ROLES.ADMIN) {
    await assertDeptAccess(req.user, program.college);
  }

  const batches = await Batch.find({ program: program._id })
    .populate('currentClassGroup', 'name code semester semesterNumber status')
    .sort({ intakeYear: -1 })
    .lean();

  // Attach virtual studentCount to each batch
  const batchesWithCount = batches.map(b => ({
    ...b,
    studentCount: (b.students || []).filter(s => s.isActive).length,
    currentYear:  Math.ceil(b.currentSemester / 2),
  }));

  res.status(200).json(
    new ApiResponse(200, {
      program: {
        _id:            program._id,
        name:           program.name,
        durationYears:  program.durationYears,
        totalSemesters: program.totalSemesters,
      },
      batches:    batchesWithCount,
      count:      batchesWithCount.length,
    })
  );
});

module.exports = {
  createProgram,
  listPrograms,
  getProgram,
  updateProgram,
  deleteProgram,
  getProgramBatches,
};