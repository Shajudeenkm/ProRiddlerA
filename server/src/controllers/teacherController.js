// \server\src\controllers\teacherController.js

const TeacherInvite   = require('../models/TeacherInvite');
const TeacherStudent  = require('../models/TeacherStudent');
const Notification    = require('../models/Notification');
const User            = require('../models/User');
const College         = require('../models/College');
const ApiError        = require('../utils/apiError');
const ApiResponse     = require('../utils/apiResponse');
const asyncHandler    = require('../utils/asyncHandler');
const { ROLES }       = require('../utils/roles');

const { sendApprovalEmail } = require('../services/emailService');

// ════════════════════════════════════════════════════
//  INVITE CODE HELPERS
// ════════════════════════════════════════════════════

// Generate unique 5-digit code
async function generateUniqueCode() {
  for (let attempt = 0; attempt < 50; attempt++) {
    const num  = Math.floor(Math.random() * 99999) + 1;
    const code = String(num).padStart(5, '0');
    const exists = await TeacherInvite.findOne({ code });
    if (!exists) return code;
  }
  throw new ApiError(500, 'Could not generate unique invite code. Try again.');
}

// Get or create invite for teacher
async function getOrCreateInvite(teacherId) {
  let invite = await TeacherInvite.findOne({ teacher: teacherId });
  if (!invite) {
    const code = await generateUniqueCode();
    invite = await TeacherInvite.create({ teacher: teacherId, code });
  }
  return invite;
}

// ════════════════════════════════════════════════════
//  GET /teacher/invite — get current invite info
// ════════════════════════════════════════════════════
const getInvite = asyncHandler(async (req, res) => {
  const invite = await getOrCreateInvite(req.user._id);

  const teacher = req.user;

  res.status(200).json(
    new ApiResponse(200, {
      code:       invite.code,
      linkPath:   `/join/${invite.code}`,
      isActive:   invite.isActive,
      usageCount: invite.usageCount,
      teacher: {
        name:      teacher.name,
        bio:       teacher.bio,
        avatarUrl: teacher.avatarUrl,
        college:   teacher.college,
      },
      // Pre-filled share message for client
      shareMessage: `Join my Pro Riddler class! 🎓\nUse code: ${invite.code}\nOr click: ${process.env.CLIENT_URL || 'http://localhost:5173'}/join/${invite.code}\n— ${teacher.name}`,
    })
  );
});

// ════════════════════════════════════════════════════
//  POST /teacher/invite/regenerate — new code
//  Old code invalidated — students with old link must use new one
// ════════════════════════════════════════════════════
const regenerateInvite = asyncHandler(async (req, res) => {
  const newCode = await generateUniqueCode();

  const invite = await TeacherInvite.findOneAndUpdate(
    { teacher: req.user._id },
    {
      code:           newCode,
      usageCount:     0,
      isActive:       true,
      regeneratedAt:  new Date(),
    },
    { new: true, upsert: true }
  );

  res.status(200).json(
    new ApiResponse(200, {
      code:       invite.code,
      linkPath:   `/join/${invite.code}`,
      shareMessage: `Join my Pro Riddler class! 🎓\nUse code: ${invite.code}\nOr click: ${process.env.CLIENT_URL || 'http://localhost:5173'}/join/${invite.code}\n— ${req.user.name}`,
    }, 'Invite code regenerated. Share your new code with students.')
  );
});

// ════════════════════════════════════════════════════
//  GET /teachers/:code/preview — public teacher profile
//  Only accessible via code — not searchable publicly
// ════════════════════════════════════════════════════
const getTeacherPreview = asyncHandler(async (req, res) => {
  const { code } = req.params;

  // Validate code format
  if (!/^\d{5}$/.test(code)) {
    throw new ApiError(400, 'Invalid invite code format');
  }

  const invite = await TeacherInvite.findOne({ code, isActive: true })
    .populate({
      path:   'teacher',
      select: 'name bio avatarUrl role college isActive',
      populate: {
        path:   'college',
        select: 'name code category address isVerified',
      },
    });

  if (!invite) {
    throw new ApiError(404, 'Invalid or expired invite code');
  }

  const teacher = invite.teacher;

  if (!teacher || !teacher.isActive || teacher.role !== ROLES.TEACHER) {
    throw new ApiError(404, 'Teacher not found');
  }

  // Count their active students (social proof)
  const studentCount = await TeacherStudent.countDocuments({
    teacher: teacher._id,
    status:  'active',
  });

  // Check if requesting user already has a relationship
  let relationship = null;
  if (req.user) {
    relationship = await TeacherStudent.findOne({
      teacher: teacher._id,
      student: req.user._id,
    }).select('status requestedAt approvedAt');
  }

  res.status(200).json(
    new ApiResponse(200, {
      teacher: {
        _id:       teacher._id,
        name:      teacher.name,
        bio:       teacher.bio || '',
        avatarUrl: teacher.avatarUrl || '',
        college:   teacher.college || null,
      },
      code,
      studentCount,
      relationship, // null if not logged in or no relationship yet
    })
  );
});

// ════════════════════════════════════════════════════
//  POST /teachers/join — student joins via code
//  Body: { code: '53329' }
// ════════════════════════════════════════════════════
const joinViaCode = asyncHandler(async (req, res) => {
  const { code } = req.body;

  if (!code || !/^\d{5}$/.test(String(code))) {
    throw new ApiError(400, 'Please enter a valid 5-digit invite code');
  }

  // Students only
  if (req.user.role !== ROLES.STUDENT) {
    throw new ApiError(403, 'Only students can join a teacher class');
  }

  const invite = await TeacherInvite.findOne({
    code:     String(code).padStart(5, '0'),
    isActive: true,
  }).populate('teacher', 'name avatarUrl college');

  if (!invite) {
    throw new ApiError(404, 'Invalid or expired invite code');
  }

  const teacher = invite.teacher;

  if (!teacher || !teacher._id) {
    throw new ApiError(404, 'Teacher not found');
  }

  // Cannot join own class (edge case)
  if (teacher._id.toString() === req.user._id.toString()) {
    throw new ApiError(400, 'You cannot join your own class');
  }

  // Check existing relationship
  const existing = await TeacherStudent.findOne({
    teacher: teacher._id,
    student: req.user._id,
  });

  if (existing) {
    const messages = {
      pending:  'Your join request is already pending. Please wait for approval.',
      active:   'You are already a student in this class.',
      rejected: 'Your previous request was rejected. Contact the teacher for help.',
      removed:  'You were removed from this class. Contact the teacher to re-join.',
    };
    throw new ApiError(409, messages[existing.status] || 'Relationship already exists');
  }

  // Determine teacher's college
  const collegeId = teacher.college || null;

  // Create relationship (pending — teacher must approve)
  const relationship = await TeacherStudent.create({
    teacher:     teacher._id,
    student:     req.user._id,
    college:     collegeId,
    status:      'pending',
    joinedVia:   'invite_code',
    requestedAt: new Date(),
  });

  // Increment invite usage count
  await TeacherInvite.findByIdAndUpdate(invite._id, { $inc: { usageCount: 1 } });

  // Notify teacher
  await Notification.notify({
    recipient: teacher._id,
    sender:    req.user._id,
    type:      'teacher_request_received',
    title:     'New Join Request 👥',
    message:   `${req.user.name} wants to join your class.`,
    link:      '/teacher/students',
    metadata:  {
      studentId:      req.user._id,
      studentName:    req.user.name,
      relationshipId: relationship._id,
    },
  });

  res.status(201).json(
    new ApiResponse(201, {
      relationship: {
        _id:         relationship._id,
        status:      relationship.status,
        requestedAt: relationship.requestedAt,
        teacher: {
          _id:       teacher._id,
          name:      teacher.name,
          avatarUrl: teacher.avatarUrl,
        },
      },
    }, `Join request sent to ${teacher.name}. Waiting for approval.`)
  );
});

// ════════════════════════════════════════════════════
//  GET /teacher/students — list teacher's students
//  Query: status=pending|active|all, page, limit, search
// ════════════════════════════════════════════════════
const getMyStudents = asyncHandler(async (req, res) => {
  const q      = req.validatedQuery || {};
  const page   = q.page  || 1;
  const limit  = q.limit || 20;
  const skip   = (page - 1) * limit;
  const status = q.status || 'active';

  const filter = { teacher: req.user._id };
  if (status !== 'all') filter.status = status;

  const [relationships, total] = await Promise.all([
    TeacherStudent.find(filter)
      .populate('student', 'name email avatarUrl isActive lastLoginAt')
      .populate('college', 'name code')
      .sort({ requestedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    TeacherStudent.countDocuments(filter),
  ]);

  // Pending count (for badge)
  const pendingCount = await TeacherStudent.countDocuments({
    teacher: req.user._id,
    status:  'pending',
  });

  res.status(200).json(
    new ApiResponse(200, {
      relationships,
      pendingCount,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  );
});

// ════════════════════════════════════════════════════
//  PATCH /teacher/students/:id/approve
// ════════════════════════════════════════════════════
const approveStudent = asyncHandler(async (req, res) => {
  const rel = await TeacherStudent.findById(req.params.id)
    .populate('student', 'name email');

  if (!rel) throw new ApiError(404, 'Request not found');

  // Only the teacher of this relationship can approve
  if (rel.teacher.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Not your student request');
  }

  if (rel.status !== 'pending') {
    throw new ApiError(400, `Request is already ${rel.status}`);
  }

  rel.status     = 'active';
  rel.approvedAt = new Date();
  // Set college from teacher's profile if not already set
  if (!rel.college && req.user.college) {
    rel.college = req.user.college;
  }
  await rel.save();

  // Update college student count
  if (rel.college) {
    await College.findByIdAndUpdate(rel.college, { $inc: { totalStudents: 1 } });
  }

  // Notify student
  await Notification.notify({
    recipient: rel.student._id,
    sender:    req.user._id,
    type:      'teacher_request_approved',
    title:     'Request Approved ✅',
    message:   `${req.user.name} approved your join request. You are now in their class!`,
    link:      '/profile',
    metadata:  { teacherId: req.user._id, teacherName: req.user.name },
  });
  // Fire-and-forget approval email
    sendApprovalEmail({
    to:          rel.student.email,
    studentName: rel.student.name,
    teacherName: req.user.name,
    }).catch(() => {}); // never block response on email failure

  res.status(200).json(
    new ApiResponse(200, { relationship: rel }, `${rel.student.name} approved successfully`)
  );
});

// ════════════════════════════════════════════════════
//  PATCH /teacher/students/:id/reject
// ════════════════════════════════════════════════════
const rejectStudent = asyncHandler(async (req, res) => {
  const rel = await TeacherStudent.findById(req.params.id)
    .populate('student', 'name email');

  if (!rel) throw new ApiError(404, 'Request not found');

  if (rel.teacher.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Not your student request');
  }

  if (rel.status !== 'pending') {
    throw new ApiError(400, `Request is already ${rel.status}`);
  }

  rel.status       = 'rejected';
  rel.rejectReason = req.body.reason || null;
  await rel.save();

  // Notify student
  await Notification.notify({
    recipient: rel.student._id,
    sender:    req.user._id,
    type:      'teacher_request_rejected',
    title:     'Join Request Not Approved',
    message:   `${req.user.name} could not approve your request at this time.`,
    link:      '/profile',
    metadata:  { teacherId: req.user._id, teacherName: req.user.name },
  });

  res.status(200).json(
    new ApiResponse(200, { relationship: rel }, 'Request rejected')
  );
});

// ════════════════════════════════════════════════════
//  DELETE /teacher/students/:id — remove student
// ════════════════════════════════════════════════════
const removeStudent = asyncHandler(async (req, res) => {
  const rel = await TeacherStudent.findById(req.params.id)
    .populate('student', 'name');

  if (!rel) throw new ApiError(404, 'Student relationship not found');

  if (rel.teacher.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Not your student');
  }

  rel.status    = 'removed';
  rel.removedAt = new Date();
  await rel.save();

  // Decrement college student count
  if (rel.college) {
    await College.findByIdAndUpdate(rel.college, { $inc: { totalStudents: -1 } });
  }

  // Notify student
  await Notification.notify({
    recipient: rel.student._id,
    sender:    req.user._id,
    type:      'removed_from_class',
    title:     'Removed from Class',
    message:   `You have been removed from ${req.user.name}'s class.`,
    link:      '/profile',
    metadata:  { teacherId: req.user._id, teacherName: req.user.name },
  });

  res.status(200).json(
    new ApiResponse(200, null, `${rel.student.name} removed from your class`)
  );
});

// ════════════════════════════════════════════════════
//  GET /teacher/dashboard — stats overview
// ════════════════════════════════════════════════════
const getDashboard = asyncHandler(async (req, res) => {
  const Assignment        = require('../models/Assignment');
  const AssignmentAttempt = require('../models/AssignmentAttempt');

  const teacherId = req.user._id;

  const [
    totalStudents,
    pendingRequests,
    totalAssignments,
    activeAssignments,
    totalAttempts,
  ] = await Promise.all([
    TeacherStudent.countDocuments({ teacher: teacherId, status: 'active' }),
    TeacherStudent.countDocuments({ teacher: teacherId, status: 'pending' }),
    Assignment.countDocuments({ teacher: teacherId }),
    Assignment.countDocuments({ teacher: teacherId, status: 'active' }),
    AssignmentAttempt.countDocuments({ teacher: teacherId, status: 'completed' }),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      stats: {
        totalStudents,
        pendingRequests,
        totalAssignments,
        activeAssignments,
        totalAttempts,
      },
    })
  );
});

// ════════════════════════════════════════════════════
//  GET /student/teachers — student sees their teachers
// ════════════════════════════════════════════════════
const getMyTeachers = asyncHandler(async (req, res) => {
  const relationships = await TeacherStudent.find({
    student: req.user._id,
    status:  { $in: ['active', 'pending'] },
  })
    .populate('teacher', 'name bio avatarUrl college')
    .populate({
      path:   'teacher',
      populate: { path: 'college', select: 'name code' },
    })
    .sort({ approvedAt: -1 })
    .lean();

  res.status(200).json(
    new ApiResponse(200, { relationships })
  );
});

module.exports = {
  getInvite,
  regenerateInvite,
  getTeacherPreview,
  joinViaCode,
  getMyStudents,
  approveStudent,
  rejectStudent,
  removeStudent,
  getDashboard,
  getMyTeachers,
};