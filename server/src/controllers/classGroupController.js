// server/src/controllers/classGroupController.js

'use strict';

const ClassGroup        = require('../models/ClassGroup');
const College           = require('../models/College');
const User              = require('../models/User');
const Notification      = require('../models/Notification');
const Assignment        = require('../models/Assignment');
const AssignmentAttempt = require('../models/AssignmentAttempt');
const Score             = require('../models/Score');
const ApiError          = require('../utils/apiError');
const ApiResponse       = require('../utils/apiResponse');
const asyncHandler      = require('../utils/asyncHandler');
const { sanitizeQuery } = require('../middleware/sanitizeInput');
const { ROLES }         = require('../utils/roles');

// ════════════════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════════════════

// Safe ObjectId comparison — handles populated docs and raw IDs
function idEquals(a, b) {
  if (!a || !b) return false;
  const aId = a._id ? a._id.toString() : a.toString();
  const bId = b._id ? b._id.toString() : b.toString();
  return aId === bId;
}

// Check if user can manage the class (owner OR co-teacher OR admin)
function canManage(user, classGroup) {
  if (!user || !classGroup) return false;
  if (user.role === ROLES.ADMIN) return true;
  if (idEquals(classGroup.owner, user._id)) return true;

  const coTeachers = classGroup.coTeachers || [];
  return coTeachers.some((ct) => idEquals(ct, user._id));
}

// Check if user is the owner only (destructive actions)
function isOwner(user, classGroup) {
  if (!user || !classGroup) return false;
  if (user.role === ROLES.ADMIN) return true;
  return idEquals(classGroup.owner, user._id);
}

// Generate a unique class code (retry up to 5 times on collision)
async function generateUniqueCode() {
  for (let i = 0; i < 5; i++) {
    const code   = ClassGroup.generateCode();
    const exists = await ClassGroup.findOne({ code }).lean();
    if (!exists) return code;
  }
  throw new ApiError(500, 'Could not generate unique class code. Try again.');
}

// Recalculate + save denormalized studentCount
async function syncStudentCount(classGroup) {
  classGroup.studentCount = classGroup.students.filter((s) => s.isActive).length;
  await classGroup.save({ validateBeforeSave: false });
}

// Milestone 2.5+: Inline college creation helper
// Used when class creator wants to create a new college on the fly
async function createCollegeInline(payload, user) {
  // Check if a college with same name already exists (case-insensitive)
  const existing = await College.findOne({
    name: { $regex: new RegExp(`^${payload.name.trim()}$`, 'i') },
  }).lean();
  if (existing) {
    throw new ApiError(409,
      `A college named "${payload.name}" already exists. Please search and select it instead.`
    );
  }

  const college = await College.create({
    name:         payload.name.trim(),
    category:     payload.category     || 'C',
    stateCode:    payload.stateCode    || '00',
    districtCode: payload.districtCode || '00',
    address: {
      city:    payload.city  || '',
      state:   payload.state || '',
      country: 'India',
    },
    contactEmail: payload.contactEmail || '',
    websiteUrl:   payload.websiteUrl   || '',
    createdBy:    user._id,
    isVerified:   user.role === ROLES.ADMIN,   // admin-created → auto-verified
    isActive:     true,
  });

  return college;
}

// ════════════════════════════════════════════════════
//  CREATE CLASS
//  POST /classes
//
//  Milestone 2.5+: college can be:
//    - ObjectId  → use existing college
//    - null      → independent class (requires independentTeacher = true)
//    - { _new: true, name, ... } → create new college inline
// ════════════════════════════════════════════════════
const createClass = asyncHandler(async (req, res) => {
  const { name, description, semester, academicYear, college } = req.body;
  const user = req.user;

  // ─── Resolve college ──────────────────────────────────────────
  let resolvedCollege = null;
  let collegeCreated  = null;   // populated if inline-created

  // Case 1: inline college creation
  if (college && typeof college === 'object' && college._new === true) {
    if (user.role === ROLES.STUDENT) {
      throw new ApiError(403, 'Students cannot create colleges');
    }
    collegeCreated  = await createCollegeInline(college, user);
    resolvedCollege = collegeCreated._id;

    // Auto-link the creator to this college if they don't have one yet
    if (!user.college) {
      await User.findByIdAndUpdate(user._id, { college: collegeCreated._id });
    }
  }
  // Case 2: existing college ID
  else if (college && typeof college === 'string') {
    const exists = await College.findById(college).select('_id isActive').lean();
    if (!exists || !exists.isActive) {
      throw new ApiError(404, 'Selected college not found or inactive');
    }
    resolvedCollege = college;
  }
  // Case 3: null / not provided — apply original college rule
  else {
    if (user.role === ROLES.ADMIN) {
      resolvedCollege = null;
    } else if (user.college) {
      resolvedCollege = user.college;
    } else {
      if (!user.independentTeacher) {
        throw new ApiError(
          403,
          'You must be part of a college to create classes. ' +
          'Either select/create a college above, or enable Independent ' +
          'Teacher mode in your profile.'
        );
      }
      resolvedCollege = null;
    }
  }

  const code = await generateUniqueCode();

  const classGroup = await ClassGroup.create({
    name,
    description:  description  || '',
    semester:     semester     || '',
    academicYear: academicYear || '',
    college:      resolvedCollege,
    owner:        user._id,
    coTeachers:   [],
    students:     [],
    code,
    status:       'active',
  });

  res.status(201).json(
    new ApiResponse(201, {
      classGroup,
      collegeCreated,   // null unless inline-created
    }, collegeCreated
        ? `Class "${name}" + college "${collegeCreated.name}" created successfully`
        : 'Class created successfully'
    )
  );
});

// ════════════════════════════════════════════════════
//  LIST MY CLASSES
//  GET /classes?status=active&page=1&limit=20
// ════════════════════════════════════════════════════
const listClasses = asyncHandler(async (req, res) => {
  const q     = sanitizeQuery(req.validatedQuery || {});
  const page  = q.page  || 1;
  const limit = q.limit || 20;
  const skip  = (page - 1) * limit;

  const filter = req.user.role === ROLES.ADMIN
    ? {}
    : {
        $or: [
          { owner:      req.user._id },
          { coTeachers: req.user._id },
        ],
      };

  if (q.status && q.status !== 'all') filter.status = q.status;

  const [classes, total] = await Promise.all([
    ClassGroup.find(filter)
      .populate('owner',      'name email avatarUrl')
      .populate('coTeachers', 'name email avatarUrl')
      .populate('college',    'name code')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ClassGroup.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      classes,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  );
});

// ════════════════════════════════════════════════════
//  GET SINGLE CLASS
//  GET /classes/:id
// ════════════════════════════════════════════════════
const getClass = asyncHandler(async (req, res) => {
  const classGroup = await ClassGroup.findById(req.params.id)
    .populate('owner',       'name email avatarUrl role')
    .populate('coTeachers',  'name email avatarUrl role')
    .populate('college',     'name code')
    .populate('parentClass', 'name semester academicYear')
    .populate('childClass',  'name semester academicYear')
    .lean();

  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!canManage(req.user, classGroup)) {
    throw new ApiError(403, 'You do not have access to this class');
  }

  const activeStudentIds = classGroup.students
    .filter((s) => s.isActive)
    .map((s) => s.student);

  const studentDocs = await User.find({ _id: { $in: activeStudentIds } })
    .select('name email avatarUrl createdAt')
    .lean();

  res.status(200).json(
    new ApiResponse(200, {
      classGroup: {
        ...classGroup,
        studentDocs,
      },
    })
  );
});

// ════════════════════════════════════════════════════
//  UPDATE CLASS
//  PATCH /classes/:id
// ════════════════════════════════════════════════════
const updateClass = asyncHandler(async (req, res) => {
  const classGroup = await ClassGroup.findById(req.params.id);
  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!isOwner(req.user, classGroup)) {
    throw new ApiError(403, 'Only the class owner can edit class details');
  }
  if (classGroup.status === 'archived') {
    throw new ApiError(400, 'Archived classes cannot be edited');
  }

  const { name, description, semester, academicYear } = req.body;
  if (name)                       classGroup.name         = name;
  if (description  !== undefined) classGroup.description  = description;
  if (semester     !== undefined) classGroup.semester     = semester;
  if (academicYear !== undefined) classGroup.academicYear = academicYear;

  await classGroup.save();

  res.status(200).json(
    new ApiResponse(200, { classGroup }, 'Class updated successfully')
  );
});

// ════════════════════════════════════════════════════
//  ARCHIVE CLASS
//  DELETE /classes/:id
// ════════════════════════════════════════════════════
const archiveClass = asyncHandler(async (req, res) => {
  const classGroup = await ClassGroup.findById(req.params.id);
  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!isOwner(req.user, classGroup)) {
    throw new ApiError(403, 'Only the class owner can archive this class');
  }
  if (classGroup.status === 'archived') {
    throw new ApiError(400, 'Class is already archived');
  }

  classGroup.status     = 'archived';
  classGroup.archivedAt = new Date();
  await classGroup.save();

  res.status(200).json(
    new ApiResponse(200, { classGroup }, 'Class archived successfully')
  );
});

// ════════════════════════════════════════════════════
//  RESTORE ARCHIVED CLASS
//  PATCH /classes/:id/restore
// ════════════════════════════════════════════════════
const restoreClass = asyncHandler(async (req, res) => {
  const classGroup = await ClassGroup.findById(req.params.id);
  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!isOwner(req.user, classGroup)) {
    throw new ApiError(403, 'Only the class owner can restore this class');
  }
  if (classGroup.status !== 'archived') {
    throw new ApiError(400, 'Class is not archived');
  }

  classGroup.status     = 'active';
  classGroup.archivedAt = null;
  await classGroup.save();

  res.status(200).json(
    new ApiResponse(200, { classGroup }, 'Class restored successfully')
  );
});

// ════════════════════════════════════════════════════
//  ADD STUDENTS (bulk)
//  POST /classes/:id/students/bulk
// ════════════════════════════════════════════════════
const addStudents = asyncHandler(async (req, res) => {
  const classGroup = await ClassGroup.findById(req.params.id);
  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!canManage(req.user, classGroup)) {
    throw new ApiError(403, 'You do not have access to this class');
  }
  if (classGroup.status === 'archived') {
    throw new ApiError(400, 'Cannot add students to an archived class');
  }

  const { studentIds } = req.body;

  const studentDocs = await User.find({
    _id:      { $in: studentIds },
    role:     ROLES.STUDENT,
    isActive: true,
  }).select('_id name').lean();

  if (studentDocs.length === 0) {
    throw new ApiError(400, 'No valid students found');
  }

  const existingIds = new Set(
    classGroup.students.map((s) => s.student.toString())
  );

  let added       = 0;
  let reactivated = 0;

  for (const student of studentDocs) {
    const sid = student._id.toString();

    if (existingIds.has(sid)) {
      const entry = classGroup.students.find((s) => s.student.toString() === sid);
      if (entry && !entry.isActive) {
        entry.isActive = true;
        entry.addedAt  = new Date();
        reactivated++;
      }
    } else {
      classGroup.students.push({
        student:  student._id,
        addedAt:  new Date(),
        addedVia: 'manual',
        isActive: true,
      });
      added++;
    }
  }

  await syncStudentCount(classGroup);

  res.status(200).json(
    new ApiResponse(200, {
      added,
      reactivated,
      studentCount: classGroup.studentCount,
    }, `${added} student(s) added, ${reactivated} reactivated`)
  );
});

// ════════════════════════════════════════════════════
//  REMOVE STUDENT
//  DELETE /classes/:id/students/:userId
// ════════════════════════════════════════════════════
const removeStudent = asyncHandler(async (req, res) => {
  const classGroup = await ClassGroup.findById(req.params.id);
  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!canManage(req.user, classGroup)) {
    throw new ApiError(403, 'You do not have access to this class');
  }

  const { userId } = req.params;

  const entry = classGroup.students.find(
    (s) => s.student.toString() === userId && s.isActive
  );
  if (!entry) throw new ApiError(404, 'Student not found in this class');

  entry.isActive = false;
  await syncStudentCount(classGroup);

  res.status(200).json(
    new ApiResponse(200, null, 'Student removed from class')
  );
});

// ════════════════════════════════════════════════════
//  ADD CO-TEACHER
//  POST /classes/:id/co-teachers
// ════════════════════════════════════════════════════
const addCoTeacher = asyncHandler(async (req, res) => {
  const classGroup = await ClassGroup.findById(req.params.id);
  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!isOwner(req.user, classGroup)) {
    throw new ApiError(403, 'Only the class owner can add co-teachers');
  }

  const { teacherId } = req.body;

  const teacher = await User.findOne({
    _id:      teacherId,
    role:     ROLES.TEACHER,
    isActive: true,
  }).select('_id name email');
  if (!teacher) throw new ApiError(404, 'Teacher not found');

  if (teacherId === req.user._id.toString()) {
    throw new ApiError(400, 'You are already the owner of this class');
  }

  const alreadyAdded = classGroup.coTeachers.some(
    (id) => id.toString() === teacherId
  );
  if (alreadyAdded) throw new ApiError(409, 'This teacher is already a co-teacher');

  classGroup.coTeachers.push(teacher._id);
  await classGroup.save();

  await Notification.notify({
    recipient: teacher._id,
    sender:    req.user._id,
    type:      'teacher_request_approved',
    title:     'Added as Co-Teacher',
    message:   `${req.user.name} added you as a co-teacher for "${classGroup.name}".`,
    link:      `/teacher/classes/${classGroup._id}`,
    metadata:  { classId: classGroup._id },
  });

  res.status(200).json(
    new ApiResponse(200, { teacher }, 'Co-teacher added successfully')
  );
});

// ════════════════════════════════════════════════════
//  REMOVE CO-TEACHER
//  DELETE /classes/:id/co-teachers/:userId
// ════════════════════════════════════════════════════
const removeCoTeacher = asyncHandler(async (req, res) => {
  const classGroup = await ClassGroup.findById(req.params.id);
  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!isOwner(req.user, classGroup)) {
    throw new ApiError(403, 'Only the class owner can remove co-teachers');
  }

  const { userId } = req.params;

  const index = classGroup.coTeachers.findIndex(
    (id) => id.toString() === userId
  );
  if (index === -1) throw new ApiError(404, 'Co-teacher not found in this class');

  classGroup.coTeachers.splice(index, 1);
  await classGroup.save();

  res.status(200).json(
    new ApiResponse(200, null, 'Co-teacher removed successfully')
  );
});

// ════════════════════════════════════════════════════
//  PROMOTE CLASS
//  POST /classes/:id/promote
// ════════════════════════════════════════════════════
const promoteClass = asyncHandler(async (req, res) => {
  const classGroup = await ClassGroup.findById(req.params.id);
  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!isOwner(req.user, classGroup)) {
    throw new ApiError(403, 'Only the class owner can promote a class');
  }
  if (classGroup.status === 'archived') {
    throw new ApiError(400, 'Cannot promote an archived class');
  }
  if (classGroup.childClass) {
    throw new ApiError(400, 'This class has already been promoted');
  }

  const { newName, newSemester, academicYear, archiveOld, copyStudents } = req.body;
  const newCode = await generateUniqueCode();

  const newStudents = copyStudents
    ? classGroup.students
        .filter((s) => s.isActive)
        .map((s) => ({
          student:  s.student,
          addedAt:  new Date(),
          addedVia: 'manual',
          isActive: true,
        }))
    : [];

  const newClass = await ClassGroup.create({
    name:         newName,
    description:  classGroup.description,
    semester:     newSemester || '',
    academicYear: academicYear || '',
    college:      classGroup.college,
    owner:        classGroup.owner,
    coTeachers:   [...classGroup.coTeachers],
    students:     newStudents,
    studentCount: newStudents.length,
    code:         newCode,
    status:       'active',
    parentClass:  classGroup._id,
  });

  classGroup.childClass = newClass._id;

  if (archiveOld !== false) {
    classGroup.status     = 'archived';
    classGroup.archivedAt = new Date();
  }

  await classGroup.save();

  if (newStudents.length > 0) {
    const studentIds = newStudents.map((s) => s.student);
    await Notification.broadcast({
      recipients: studentIds,
      sender:     req.user._id,
      type:       'admin_announcement',
      title:      `Promoted to ${newName}`,
      message:    `You have been moved to the new class "${newName}" (${newSemester || 'new semester'}).`,
      link:       '/profile',
      metadata:   { newClassId: newClass._id, oldClassId: classGroup._id },
    });
  }

  res.status(201).json(
    new ApiResponse(201, {
      newClass,
      oldClass: { _id: classGroup._id, status: classGroup.status },
    }, `Class promoted to "${newName}" with ${newStudents.length} students`)
  );
});

// ════════════════════════════════════════════════════
//  PREVIEW CLASS VIA CODE
//  GET /classes/code/:code
// ════════════════════════════════════════════════════
const previewByCode = asyncHandler(async (req, res) => {
  const { code } = req.params;

  const classGroup = await ClassGroup.findOne({ code, status: 'active' })
    .populate('owner', 'name avatarUrl bio')
    .lean();

  if (!classGroup) {
    throw new ApiError(404, 'Class not found or no longer active');
  }

  const activeCount = classGroup.students.filter((s) => s.isActive).length;

  res.status(200).json(
    new ApiResponse(200, {
      preview: {
        _id:          classGroup._id,
        name:         classGroup.name,
        description:  classGroup.description,
        semester:     classGroup.semester,
        academicYear: classGroup.academicYear,
        studentCount: activeCount,
        owner: {
          name:      classGroup.owner.name,
          avatarUrl: classGroup.owner.avatarUrl,
          bio:       classGroup.owner.bio,
        },
      },
    })
  );
});

// ════════════════════════════════════════════════════
//  JOIN CLASS VIA CODE
//  POST /classes/code/:code/join
// ════════════════════════════════════════════════════
const joinViaCode = asyncHandler(async (req, res) => {
  const { code } = req.params;

  const classGroup = await ClassGroup.findOne({ code, status: 'active' });
  if (!classGroup) {
    throw new ApiError(404, 'Class not found or no longer active');
  }

  const userId = req.user._id.toString();

  const existing = classGroup.students.find(
    (s) => s.student.toString() === userId
  );

  if (existing) {
    if (existing.isActive) {
      throw new ApiError(409, 'You are already in this class');
    }
    existing.isActive = true;
    existing.addedAt  = new Date();
    existing.addedVia = 'invite_code';
    await syncStudentCount(classGroup);

    return res.status(200).json(
      new ApiResponse(200, null, 'Rejoined class successfully')
    );
  }

  classGroup.students.push({
    student:  req.user._id,
    addedAt:  new Date(),
    addedVia: 'invite_code',
    isActive: true,
  });

  await syncStudentCount(classGroup);

  await Notification.notify({
    recipient: classGroup.owner,
    sender:    req.user._id,
    type:      'teacher_request_received',
    title:     'Student joined your class',
    message:   `${req.user.name} joined "${classGroup.name}" via invite code.`,
    link:      `/teacher/classes/${classGroup._id}`,
    metadata:  { classId: classGroup._id, studentId: req.user._id },
  });

  res.status(200).json(
    new ApiResponse(200, {
      classId:   classGroup._id,
      className: classGroup.name,
    }, 'Joined class successfully')
  );
});

// ════════════════════════════════════════════════════
//  STUDENT: GET MY CLASSES
//  GET /classes/mine
// ════════════════════════════════════════════════════
const getMyClasses = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const classes = await ClassGroup.find({
    'students.student':  userId,
    'students.isActive': true,
    status: 'active',
  })
    .populate('owner', 'name email avatarUrl')
    .select('name description semester academicYear owner studentCount code createdAt students')
    .lean();

  const filtered = classes.filter((cls) =>
    cls.students
      ? cls.students.some(
          (s) => s.student.toString() === userId.toString() && s.isActive
        )
      : false
  );

  const cleaned = filtered.map(({ students, ...rest }) => rest);

  res.status(200).json(
    new ApiResponse(200, { classes: cleaned, count: cleaned.length })
  );
});

// ════════════════════════════════════════════════════
//  CLASS LEADERBOARD
//  GET /classes/:id/leaderboard
// ════════════════════════════════════════════════════
const getClassLeaderboard = asyncHandler(async (req, res) => {
  const classGroup = await ClassGroup.findById(req.params.id).lean();
  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!canManage(req.user, classGroup)) {
    throw new ApiError(403, 'You do not have access to this class');
  }

  const activeStudentIds = classGroup.students
    .filter((s) => s.isActive)
    .map((s) => s.student);

  if (!activeStudentIds.length) {
    return res.status(200).json(
      new ApiResponse(200, { leaderboard: [], total: 0 })
    );
  }

  const leaderboard = await Score.aggregate([
    { $match: { user: { $in: activeStudentIds } } },
    {
      $group: {
        _id:           '$user',
        totalAttempts: { $sum: 1 },
        avgPct:        { $avg: '$percentage' },
        bestPct:       { $max: '$percentage' },
        totalPerfects: { $sum: { $cond: [{ $eq: ['$tier', 'perfect'] }, 1, 0] } },
        totalPassed:   { $sum: { $cond: [{ $eq: ['$passed', true] }, 1, 0] } },
      },
    },
    { $sort: { avgPct: -1, totalAttempts: -1 } },
    { $limit: 50 },
  ]);

  const userDocs = await User.find({ _id: { $in: activeStudentIds } })
    .select('name email avatarUrl')
    .lean();

  const userMap = new Map(userDocs.map((u) => [u._id.toString(), u]));

  const enriched = leaderboard.map((entry, i) => ({
    rank:          i + 1,
    user:          userMap.get(entry._id.toString()) || { name: 'Unknown' },
    totalAttempts: entry.totalAttempts,
    avgPct:        Math.round(entry.avgPct),
    bestPct:       entry.bestPct,
    totalPerfects: entry.totalPerfects,
    totalPassed:   entry.totalPassed,
  }));

  res.status(200).json(
    new ApiResponse(200, {
      leaderboard: enriched,
      total:       enriched.length,
      className:   classGroup.name,
    })
  );
});

// ════════════════════════════════════════════════════
//  CLASS ANALYTICS
//  GET /classes/:id/analytics
// ════════════════════════════════════════════════════
const getClassAnalytics = asyncHandler(async (req, res) => {
  const classGroup = await ClassGroup.findById(req.params.id).lean();
  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!canManage(req.user, classGroup)) {
    throw new ApiError(403, 'You do not have access to this class');
  }

  const activeStudentIds = classGroup.students
    .filter((s) => s.isActive)
    .map((s) => s.student);

  const [stats] = await Score.aggregate([
    { $match: { user: { $in: activeStudentIds } } },
    {
      $group: {
        _id:           null,
        totalAttempts: { $sum: 1 },
        avgPct:        { $avg: '$percentage' },
        bestPct:       { $max: '$percentage' },
        totalPerfects: { $sum: { $cond: [{ $eq: ['$tier', 'perfect'] }, 1, 0] } },
        totalPassed:   { $sum: { $cond: [{ $eq: ['$passed',  true]   }, 1, 0] } },
      },
    },
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      className:      classGroup.name,
      studentCount:   activeStudentIds.length,
      totalAttempts:  stats?.totalAttempts  || 0,
      avgPct:         stats ? Math.round(stats.avgPct) : 0,
      bestPct:        stats?.bestPct        || 0,
      totalPerfects:  stats?.totalPerfects  || 0,
      totalPassed:    stats?.totalPassed    || 0,
      passRate: stats?.totalAttempts
        ? Math.round((stats.totalPassed / stats.totalAttempts) * 100)
        : 0,
    })
  );
});

// ════════════════════════════════════════════════════
//  CLASS REPORTS — list all assignments for class
//  GET /classes/:id/reports
// ════════════════════════════════════════════════════
const getClassReports = asyncHandler(async (req, res) => {
  const classGroup = await ClassGroup.findById(req.params.id).lean();
  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!canManage(req.user, classGroup)) {
    throw new ApiError(403, 'You do not have access to this class');
  }

  const activeStudentIds = classGroup.students
    .filter((s) => s.isActive)
    .map((s) => s.student);

  const assignments = await Assignment.find({
    classGroups: classGroup._id,
  })
    .populate('quiz',    'language displayName')
    .populate('teacher', 'name avatarUrl')
    .sort({ createdAt: -1 })
    .lean();

  const reports = await Promise.all(
    assignments.map(async (assignment) => {
      const attempts = await AssignmentAttempt.find({
        assignment: assignment._id,
        student:    { $in: activeStudentIds },
      }).lean();

      const completed = attempts.filter((a) => a.status === 'completed');
      const passed    = completed.filter((a) => a.scoreSnapshot?.passed);
      const avgPct    = completed.length
        ? Math.round(
            completed.reduce((s, a) => s + (a.scoreSnapshot?.percentage || 0), 0)
            / completed.length
          )
        : 0;

      return {
        _id:             assignment._id,
        title:           assignment.title,
        quiz:            assignment.quiz,
        level:           assignment.level,
        status:          assignment.status,
        mode:            assignment.mode,
        createdAt:       assignment.createdAt,
        closesAt:        assignment.closesAt,
        teacher:         assignment.teacher,
        totalAssigned:   activeStudentIds.length,
        totalCompleted:  completed.length,
        totalPassed:     passed.length,
        avgPct,
        passRate: completed.length
          ? Math.round((passed.length / completed.length) * 100)
          : 0,
      };
    })
  );

  const totalCompleted = reports.reduce((s, r) => s + r.totalCompleted, 0);
  const totalPassed    = reports.reduce((s, r) => s + r.totalPassed,    0);
  const overallAvg     = reports.length
    ? Math.round(reports.reduce((s, r) => s + r.avgPct, 0) / reports.length)
    : 0;

  res.status(200).json(
    new ApiResponse(200, {
      className:        classGroup.name,
      studentCount:     activeStudentIds.length,
      assignmentCount:  reports.length,
      summary: {
        totalCompleted,
        totalPassed,
        overallAvgPct: overallAvg,
        passRate: totalCompleted
          ? Math.round((totalPassed / totalCompleted) * 100)
          : 0,
      },
      reports,
    })
  );
});

// ════════════════════════════════════════════════════
//  CLASS REPORT — single assignment
//  GET /classes/:id/reports/:assignmentId
// ════════════════════════════════════════════════════
const getClassAssignmentReport = asyncHandler(async (req, res) => {
  const { id, assignmentId } = req.params;

  const classGroup = await ClassGroup.findById(id).lean();
  if (!classGroup) throw new ApiError(404, 'Class not found');
  if (!canManage(req.user, classGroup)) {
    throw new ApiError(403, 'You do not have access to this class');
  }

  const assignment = await Assignment.findById(assignmentId)
    .populate('quiz',    'language displayName')
    .populate('teacher', 'name avatarUrl')
    .lean();
  if (!assignment) throw new ApiError(404, 'Assignment not found');

  const activeStudentIds = classGroup.students
    .filter((s) => s.isActive)
    .map((s) => s.student);

  const studentDocs = await User.find({ _id: { $in: activeStudentIds } })
    .select('name email avatarUrl')
    .lean();

  const attempts = await AssignmentAttempt.find({
    assignment: assignment._id,
    student:    { $in: activeStudentIds },
  })
    .populate('student', 'name email avatarUrl')
    .lean();

  const attemptMap = new Map();
  for (const att of attempts) {
    const sid = att.student?._id?.toString();
    if (sid && !attemptMap.has(sid)) attemptMap.set(sid, att);
  }

  const results = studentDocs.map((student) => {
    const att = attemptMap.get(student._id.toString());
    return {
      student,
      status:       att?.status                    ?? 'not_started',
      bestScore:    att?.scoreSnapshot?.score      ?? null,
      bestMaxScore: att?.scoreSnapshot?.maxScore   ?? null,
      bestPct:      att?.scoreSnapshot?.percentage ?? null,
      correctCount: att?.scoreSnapshot?.correctCount ?? null,
      totalCount:   att?.scoreSnapshot?.totalCount   ?? null,
      hintsUsed:    att?.scoreSnapshot?.hintsUsed    ?? null,
      timeTakenSec: att?.scoreSnapshot?.timeTakenSec ?? null,
      tier:         att?.scoreSnapshot?.tier         ?? null,
      passed:       att?.scoreSnapshot?.passed       ?? null,
      completedAt:  att?.completedAt                 ?? null,
    };
  });

  const completed = results.filter((r) => r.status === 'completed');
  const passed    = completed.filter((r) => r.passed);
  const avgPct    = completed.length
    ? Math.round(completed.reduce((s, r) => s + (r.bestPct || 0), 0) / completed.length)
    : 0;

  res.status(200).json(
    new ApiResponse(200, {
      className:  classGroup.name,
      assignment: {
        _id:             assignment._id,
        title:           assignment.title,
        status:          assignment.status,
        mode:            assignment.mode,
        level:           assignment.level,
        quiz:            assignment.quiz,
        teacher:         assignment.teacher,
        totalPoints:     assignment.totalPoints,
        passingScorePct: assignment.passingScorePct,
        closesAt:        assignment.closesAt,
      },
      results,
      summary: {
        totalAssigned:  studentDocs.length,
        totalCompleted: completed.length,
        totalPassed:    passed.length,
        totalPending:   studentDocs.length - completed.length,
        avgPct,
        passRate: completed.length
          ? Math.round((passed.length / completed.length) * 100)
          : 0,
      },
    })
  );
});

// ════════════════════════════════════════════════════
//  EXPORTS
// ════════════════════════════════════════════════════
module.exports = {
  createClass,
  listClasses,
  getClass,
  updateClass,
  archiveClass,
  restoreClass,
  addStudents,
  removeStudent,
  addCoTeacher,
  removeCoTeacher,
  promoteClass,
  previewByCode,
  joinViaCode,
  getMyClasses,
  getClassLeaderboard,
  getClassAnalytics,
  getClassReports,
  getClassAssignmentReport,
};