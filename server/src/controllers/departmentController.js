// server/src/controllers/departmentController.js

const Department = require('../models/Department');
const College    = require('../models/College');
const Program    = require('../models/Program');
const ApiError   = require('../utils/apiError');
const ApiResponse = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { sanitizeQuery } = require('../middleware/sanitizeInput');
const { ROLES } = require('../utils/roles');

/* ════════════════════════════════════════════════════
   PERMISSION HELPER
   Who can manage departments:
     - Platform admin
     - College role user who owns/is member of the college
     - Teacher who CREATED the college (College.createdBy)
════════════════════════════════════════════════════ */
async function assertDeptAccess(user, collegeId) {
  if (user.role === ROLES.ADMIN) return;

  const college = await College.findById(collegeId)
    .select('createdBy isActive')
    .lean();

  if (!college || !college.isActive) {
    throw new ApiError(404, 'College not found');
  }

  // College role user — must be member of this college
  if (user.role === ROLES.COLLEGE) {
    if (user.college?.toString() !== collegeId.toString()) {
      throw new ApiError(403, 'You do not manage this college');
    }
    return;
  }

  // Teacher — must be creator of college OR member of college
  if (user.role === ROLES.TEACHER) {
    const isCreator = college.createdBy?.toString() === user._id.toString();
    const isMember  = user.college?.toString() === collegeId.toString();
    if (!isCreator && !isMember) {
      throw new ApiError(403, 'You do not have access to this college');
    }
    return;
  }

  throw new ApiError(403, 'Insufficient permissions');
}

/* ════════════════════════════════════════════════════
   POST /departments — create
════════════════════════════════════════════════════ */
const createDepartment = asyncHandler(async (req, res) => {
  const {
    college, name, type, code, description, hodName, hodEmail,
  } = req.body;

  // Permission check
  await assertDeptAccess(req.user, college);

  // Prevent duplicate type within same college
  const existing = await Department.findOne({
    college,
    type,
    name: { $regex: new RegExp(`^${name.trim()}$`, 'i') },
    isActive: true,
  }).lean();

  if (existing) {
    throw new ApiError(409, `A "${type}" department named "${name}" already exists in this college`);
  }

  const department = await Department.create({
    college,
    name:        name.trim(),
    type,
    code:        code?.trim().toUpperCase() || undefined,
    description: description?.trim() || undefined,
    hodName:     hodName?.trim() || undefined,
    hodEmail:    hodEmail?.trim().toLowerCase() || undefined,
    createdBy:   req.user._id,
  });

  res.status(201).json(
    new ApiResponse(201, { department }, 'Department created successfully')
  );
});

/* ════════════════════════════════════════════════════
   GET /departments — list with filters
════════════════════════════════════════════════════ */
const listDepartments = asyncHandler(async (req, res) => {
  const q     = sanitizeQuery(req.validatedQuery || {});
  const page  = q.page  || 1;
  const limit = q.limit || 20;
  const skip  = (page - 1) * limit;

  const filter = {};
  if (q.college)  filter.college  = q.college;
  if (q.type)     filter.type     = q.type;
  if (q.isActive !== undefined) filter.isActive = q.isActive;
  else filter.isActive = true;  // default: active only

  // Non-admin can only see departments of their own college
  if (req.user.role !== ROLES.ADMIN) {
    if (!q.college) {
      throw new ApiError(400, 'college filter is required');
    }
    await assertDeptAccess(req.user, q.college);
  }

  const [departments, total] = await Promise.all([
    Department.find(filter)
      .populate('college', 'name code')
      .populate('createdBy', 'name')
      .sort({ type: 1, name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Department.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      departments,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  );
});

/* ════════════════════════════════════════════════════
   GET /departments/:id — single
════════════════════════════════════════════════════ */
const getDepartment = asyncHandler(async (req, res) => {
  const department = await Department.findById(req.params.id)
    .populate('college', 'name code isVerified')
    .populate('createdBy', 'name email')
    .lean();

  if (!department) throw new ApiError(404, 'Department not found');

  // Access check
  if (req.user.role !== ROLES.ADMIN) {
    await assertDeptAccess(req.user, department.college._id);
  }

  res.status(200).json(new ApiResponse(200, { department }));
});

/* ════════════════════════════════════════════════════
   PATCH /departments/:id — update
════════════════════════════════════════════════════ */
const updateDepartment = asyncHandler(async (req, res) => {
  const department = await Department.findById(req.params.id).lean();
  if (!department) throw new ApiError(404, 'Department not found');

  await assertDeptAccess(req.user, department.college);

  const allowed = ['name', 'code', 'description', 'hodName', 'hodEmail', 'isActive'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  const updated = await Department.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true }
  ).populate('college', 'name code');

  res.status(200).json(
    new ApiResponse(200, { department: updated }, 'Department updated')
  );
});

/* ════════════════════════════════════════════════════
   DELETE /departments/:id — soft delete (admin only)
════════════════════════════════════════════════════ */
const deleteDepartment = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.ADMIN) {
    throw new ApiError(403, 'Only platform admins can delete departments');
  }

  const department = await Department.findById(req.params.id);
  if (!department) throw new ApiError(404, 'Department not found');

  // Check no active programs exist
  const activePrograms = await Program.countDocuments({
    department: department._id,
    isActive:   true,
  });

  if (activePrograms > 0) {
    throw new ApiError(400,
      `Cannot delete: ${activePrograms} active program(s) exist. Deactivate programs first.`
    );
  }

  department.isActive = false;
  await department.save();

  res.status(200).json(
    new ApiResponse(200, {}, 'Department deactivated')
  );
});

/* ════════════════════════════════════════════════════
   GET /departments/:id/programs — programs under dept
════════════════════════════════════════════════════ */
const getDepartmentPrograms = asyncHandler(async (req, res) => {
  const department = await Department.findById(req.params.id)
    .select('college name type isActive')
    .lean();

  if (!department) throw new ApiError(404, 'Department not found');
  if (!department.isActive) throw new ApiError(400, 'Department is inactive');

  if (req.user.role !== ROLES.ADMIN) {
    await assertDeptAccess(req.user, department.college);
  }

  const programs = await Program.find({
    department: department._id,
    isActive:   true,
  })
    .sort({ name: 1 })
    .lean();

  res.status(200).json(
    new ApiResponse(200, {
      department: { _id: department._id, name: department.name, type: department.type },
      programs,
      count: programs.length,
    })
  );
});

module.exports = {
  createDepartment,
  listDepartments,
  getDepartment,
  updateDepartment,
  deleteDepartment,
  getDepartmentPrograms,
  assertDeptAccess,   // exported for use in programController + batchController
};