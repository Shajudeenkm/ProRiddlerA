// server/src/controllers/collegeConnectionController.js

const College                = require('../models/College');
const User                   = require('../models/User');
const TeacherStudent         = require('../models/TeacherStudent');
const StudentCollegeRequest  = require('../models/StudentCollegeRequest');
const Notification           = require('../models/Notification');
const ApiError               = require('../utils/apiError');
const ApiResponse            = require('../utils/apiResponse');
const asyncHandler           = require('../utils/asyncHandler');
const { sanitizeQuery }      = require('../middleware/sanitizeInput');
const { ROLES }              = require('../utils/roles');

// ════════════════════════════════════════════════════
//  HELPER — verify requester has access to college
//  admin: always
//  college role: must be createdBy OR user.college === id
//  teacher: user.college must === collegeId
// ════════════════════════════════════════════════════
function assertCollegeAccess(user, college) {
  if (user.role === ROLES.ADMIN) return;

  if (user.role === ROLES.COLLEGE) {
    const isOwner   = college.createdBy.toString() === user._id.toString();
    const isMember  = user.college?.toString() === college._id.toString();
    if (!isOwner && !isMember) {
      throw new ApiError(403, 'You do not have access to this college');
    }
    return;
  }

  if (user.role === ROLES.TEACHER) {
    if (user.college?.toString() !== college._id.toString()) {
      throw new ApiError(403, 'You are not a member of this college');
    }
    return;
  }

  throw new ApiError(403, 'Insufficient permissions');
}

// ════════════════════════════════════════════════════
//  POST /colleges/:id/join-request
//  Auth: any authenticated user (student recommended)
// ════════════════════════════════════════════════════
const joinCollegeRequest = asyncHandler(async (req, res) => {
  const { id: collegeId } = req.params;
  const student           = req.user;
  const { message = '' }  = req.body;

  // 1. College must exist and be active + verified
  const college = await College.findById(collegeId);
  if (!college || !college.isActive) {
    throw new ApiError(404, 'College not found');
  }
  if (!college.isVerified) {
    throw new ApiError(400, 'This college has not been verified yet');
  }

  // 2. Already in a college?
  if (student.collegeStatus === 'active') {
    throw new ApiError(400, 'You are already a member of a college');
  }

  // 3. Already has a pending request?
  if (student.collegeStatus === 'pending') {
    throw new ApiError(400, 'You already have a pending college request');
  }

  // 4. Create the request (unique index handles race conditions)
  let request;
  try {
    request = await StudentCollegeRequest.create({
      student: student._id,
      college: collegeId,
      message: message.trim(),
    });
  } catch (err) {
    if (err.code === 11000) {
      throw new ApiError(409, 'You have already requested to join this college');
    }
    throw err;
  }

  // 5. Update student collegeStatus → pending
  await User.findByIdAndUpdate(student._id, { collegeStatus: 'pending' });

  // 6. Notify all teachers in this college
  const teachers = await User.find({
    college: collegeId,
    role:    ROLES.TEACHER,
    isActive: true,
  }).select('_id');

  // 7. Notify college owner (createdBy) if not already in teachers list
  const teacherIds  = teachers.map(t => t._id.toString());
  const notifyIds   = new Set(teacherIds);
  notifyIds.add(college.createdBy.toString());

  const notifications = [...notifyIds].map(recipientId => ({
    recipient: recipientId,
    sender:    student._id,
    type:      'teacher_request_received',
    title:     'New College Join Request',
    message:   `${student.name} wants to join ${college.name}`,
    link:      `/college/students`,
    metadata:  {
      studentId:  student._id,
      collegeId:  college._id,
      requestId:  request._id,
    },
  }));

  if (notifications.length > 0) {
    await Notification.broadcast({
      recipients: [...notifyIds],
      sender:     student._id,
      type:       'teacher_request_received',
      title:      'New College Join Request',
      message:    `${student.name} wants to join ${college.name}`,
      link:       `/college/students`,
      metadata:   {
        studentId: student._id,
        collegeId: college._id,
        requestId: request._id,
      },
    });
  }

  res.status(201).json(
    new ApiResponse(201, { request }, 'Join request sent successfully')
  );
});

// ════════════════════════════════════════════════════
//  GET /colleges/my-request
//  Auth: any authenticated user
// ════════════════════════════════════════════════════
const getMyCollegeRequest = asyncHandler(async (req, res) => {
  const request = await StudentCollegeRequest.findOne({
    student: req.user._id,
  })
    .populate('college', 'name code category address logoUrl isVerified')
    .populate('resolvedBy', 'name role')
    .lean();

  res.status(200).json(
    new ApiResponse(200, { request })
  );
});

// ════════════════════════════════════════════════════
//  DELETE /colleges/my-request
//  Auth: student — cancel own pending request
// ════════════════════════════════════════════════════
const cancelMyCollegeRequest = asyncHandler(async (req, res) => {
  const request = await StudentCollegeRequest.findOne({
    student: req.user._id,
  });

  if (!request) {
    throw new ApiError(404, 'No college request found');
  }
  if (request.status !== 'pending') {
    throw new ApiError(400, 'Only pending requests can be cancelled');
  }

  await StudentCollegeRequest.deleteOne({ _id: request._id });

  // Reset collegeStatus
  await User.findByIdAndUpdate(req.user._id, { collegeStatus: 'none' });

  res.status(200).json(
    new ApiResponse(200, null, 'Request cancelled successfully')
  );
});

// ════════════════════════════════════════════════════
//  GET /colleges/:id/requests
//  Auth: teacher | college | admin from that college
// ════════════════════════════════════════════════════
const getCollegeRequests = asyncHandler(async (req, res) => {
  const { id: collegeId } = req.params;
  const q                 = sanitizeQuery(req.validatedQuery || {});
  const page              = q.page  || 1;
  const limit             = q.limit || 20;
  const skip              = (page - 1) * limit;

  const college = await College.findById(collegeId);
  if (!college || !college.isActive) {
    throw new ApiError(404, 'College not found');
  }

  assertCollegeAccess(req.user, college);

  const filter = { college: collegeId };
  if (q.status) filter.status = q.status;

  const [requests, total] = await Promise.all([
    StudentCollegeRequest.find(filter)
      .populate('student', 'name email avatarUrl role createdAt')
      .populate('resolvedBy', 'name role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    StudentCollegeRequest.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      requests,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  );
});

// ════════════════════════════════════════════════════
//  PATCH /colleges/:id/requests/:reqId/approve
//  Auth: teacher | college | admin from that college
// ════════════════════════════════════════════════════
const approveCollegeRequest = asyncHandler(async (req, res) => {
  const { id: collegeId, reqId } = req.params;

  const college = await College.findById(collegeId);
  if (!college || !college.isActive) {
    throw new ApiError(404, 'College not found');
  }

  assertCollegeAccess(req.user, college);

  const request = await StudentCollegeRequest.findById(reqId);
  if (!request) throw new ApiError(404, 'Request not found');
  if (request.college.toString() !== collegeId) {
    throw new ApiError(400, 'Request does not belong to this college');
  }
  if (request.status !== 'pending') {
    throw new ApiError(400, 'Only pending requests can be approved');
  }

  // Update request
  request.status         = 'approved';
  request.resolvedBy     = req.user._id;
  request.resolvedAt     = new Date();
  request.resolvedByRole = req.user.role;
  await request.save();

  // Update student — set college + collegeStatus
  await User.findByIdAndUpdate(request.student, {
    college:       collegeId,
    collegeStatus: 'active',
  });

  // Update college denormalized count
  await College.findByIdAndUpdate(collegeId, {
    $inc: { totalStudents: 1 },
  });

  // Notify student
  await Notification.notify({
    recipient: request.student,
    sender:    req.user._id,
    type:      'teacher_request_approved',
    title:     'College Join Approved! 🎉',
    message:   `You are now a member of ${college.name} (${college.code})`,
    link:      `/profile`,
    metadata:  { collegeId: college._id, collegeCode: college.code },
  });

  const populated = await request.populate('student', 'name email avatarUrl');

  res.status(200).json(
    new ApiResponse(200, { request: populated }, 'Student approved successfully')
  );
});

// ════════════════════════════════════════════════════
//  PATCH /colleges/:id/requests/:reqId/reject
//  Auth: teacher | college | admin from that college
// ════════════════════════════════════════════════════
const rejectCollegeRequest = asyncHandler(async (req, res) => {
  const { id: collegeId, reqId } = req.params;

  const college = await College.findById(collegeId);
  if (!college || !college.isActive) {
    throw new ApiError(404, 'College not found');
  }

  assertCollegeAccess(req.user, college);

  const request = await StudentCollegeRequest.findById(reqId);
  if (!request) throw new ApiError(404, 'Request not found');
  if (request.college.toString() !== collegeId) {
    throw new ApiError(400, 'Request does not belong to this college');
  }
  if (request.status !== 'pending') {
    throw new ApiError(400, 'Only pending requests can be rejected');
  }

  request.status         = 'rejected';
  request.resolvedBy     = req.user._id;
  request.resolvedAt     = new Date();
  request.resolvedByRole = req.user.role;
  await request.save();

  // Reset student collegeStatus
  await User.findByIdAndUpdate(request.student, {
    collegeStatus: 'none',
  });

  // Notify student
  await Notification.notify({
    recipient: request.student,
    sender:    req.user._id,
    type:      'teacher_request_rejected',
    title:     'College Join Request Rejected',
    message:   `Your request to join ${college.name} was not approved`,
    link:      `/profile`,
    metadata:  { collegeId: college._id },
  });

  res.status(200).json(
    new ApiResponse(200, null, 'Request rejected')
  );
});

// ════════════════════════════════════════════════════
//  GET /colleges/:id/students
//  Auth: teacher | college | admin from that college
//  teacher sees ALL college students
//  (lead teacher filter handled client-side for MVP)
// ════════════════════════════════════════════════════
const getCollegeStudents = asyncHandler(async (req, res) => {
  const { id: collegeId } = req.params;
  const q                 = sanitizeQuery(req.validatedQuery || {});
  const page              = q.page  || 1;
  const limit             = q.limit || 20;
  const skip              = (page - 1) * limit;

  const college = await College.findById(collegeId);
  if (!college || !college.isActive) {
    throw new ApiError(404, 'College not found');
  }

  assertCollegeAccess(req.user, college);

  const filter = {
    college: collegeId,
    role:    ROLES.STUDENT,
    isActive: true,
  };

  // Optional search
  if (q.search) {
    const rx = new RegExp(
      q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'
    );
    filter.$or = [{ name: rx }, { email: rx }];
  }

  // Optional filter by teacher
  if (q.teacherId) {
    filter.teacher = q.teacherId;
  }

  const [students, total] = await Promise.all([
    User.find(filter)
      .select('name email avatarUrl createdAt teacher collegeStatus')
      .populate('teacher', 'name email avatarUrl')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      students,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  );
});

// ════════════════════════════════════════════════════
//  GET /colleges/:id/teachers
//  Auth: college | admin
// ════════════════════════════════════════════════════
const getCollegeTeachers = asyncHandler(async (req, res) => {
  const { id: collegeId } = req.params;

  const college = await College.findById(collegeId);
  if (!college || !college.isActive) {
    throw new ApiError(404, 'College not found');
  }

  // Only college role or admin can see teacher list
  if (req.user.role !== ROLES.ADMIN && req.user.role !== ROLES.COLLEGE) {
    throw new ApiError(403, 'Only college admin or platform admin can view teachers');
  }
  assertCollegeAccess(req.user, college);

  const teachers = await User.find({
    college:  collegeId,
    role:     ROLES.TEACHER,
    isActive: true,
  })
    .select('name email avatarUrl bio createdAt')
    .sort({ name: 1 })
    .lean();

  // Attach student count per teacher
  const teacherIds = teachers.map(t => t._id);
  const counts     = await TeacherStudent.aggregate([
    {
      $match: {
        teacher: { $in: teacherIds },
        status:  'active',
      },
    },
    {
      $group: {
        _id:          '$teacher',
        studentCount: { $sum: 1 },
      },
    },
  ]);

  const countMap = {};
  counts.forEach(c => { countMap[c._id.toString()] = c.studentCount; });

  const enriched = teachers.map(t => ({
    ...t,
    studentCount: countMap[t._id.toString()] || 0,
  }));

  res.status(200).json(
    new ApiResponse(200, {
      teachers: enriched,
      total:    enriched.length,
    })
  );
});

// ════════════════════════════════════════════════════
//  POST /colleges/:id/invite-teacher
//  Auth: college | admin
// ════════════════════════════════════════════════════
const inviteTeacher = asyncHandler(async (req, res) => {
  const { id: collegeId } = req.params;
  const { email, name }   = req.body;

  const college = await College.findById(collegeId);
  if (!college || !college.isActive) {
    throw new ApiError(404, 'College not found');
  }

  if (req.user.role !== ROLES.ADMIN && req.user.role !== ROLES.COLLEGE) {
    throw new ApiError(403, 'Only college admin or platform admin can invite teachers');
  }
  assertCollegeAccess(req.user, college);

  // Check if email already belongs to a teacher in this college
  const existing = await User.findOne({
    email:   email.toLowerCase(),
    college: collegeId,
    role:    ROLES.TEACHER,
  });
  if (existing) {
    throw new ApiError(409, 'This teacher is already a member of your college');
  }

  // Fire-and-forget email (emailService optional)
  try {
    const emailService = require('../services/emailService');
    await emailService.sendCollegeTeacherInvite(email, college, name);
  } catch (_err) {
    // Email not configured — silently skip
  }

  res.status(200).json(
    new ApiResponse(200, null, `Invitation sent to ${email}`)
  );
});

module.exports = {
  joinCollegeRequest,
  getMyCollegeRequest,
  cancelMyCollegeRequest,
  getCollegeRequests,
  approveCollegeRequest,
  rejectCollegeRequest,
  getCollegeStudents,
  getCollegeTeachers,
  inviteTeacher,
};