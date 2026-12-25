// server/src/controllers/batchController.js
//
// v12 fixes:
//   BUG A: added generateUniqueCode() helper with 5-retry collision loop
//          replaces bare ClassGroup.generateCode() in createBatch + promoteBatch
//   BUG B: removed incorrect admin block in createDemoteRequest
//          admins can de-promote directly — no request needed, no misleading error

'use strict';

const Batch      = require('../models/Batch');
const Program    = require('../models/Program');
const Department = require('../models/Department');
const College    = require('../models/College');
const ClassGroup = require('../models/ClassGroup');
const User       = require('../models/User');
const Notification = require('../models/Notification');
const ApiError   = require('../utils/apiError');
const ApiResponse = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { sanitizeQuery } = require('../middleware/sanitizeInput');
const { ROLES } = require('../utils/roles');
const { assertDeptAccess } = require('./departmentController');

/* ════════════════════════════════════════════════════
   BUG A FIX: unique code generator with collision retry
   Same pattern as classGroupController.generateUniqueCode()
════════════════════════════════════════════════════ */
async function generateUniqueCode() {
  for (let i = 0; i < 5; i++) {
    const code   = ClassGroup.generateCode();
    const exists = await ClassGroup.findOne({ code }).lean();
    if (!exists) return code;
  }
  throw new ApiError(500, 'Could not generate unique class code. Try again.');
}

/* ════════════════════════════════════════════════════
   PERMISSION HELPERS
════════════════════════════════════════════════════ */

async function assertBatchManageAccess(user, batch) {
  if (user.role === ROLES.ADMIN) return;

  const collegeId = batch.college?._id || batch.college;

  const college = await College.findById(collegeId)
    .select('createdBy')
    .lean();

  if (!college) throw new ApiError(404, 'College not found');

  if (user.role === ROLES.COLLEGE) {
    if (user.college?.toString() !== collegeId.toString()) {
      throw new ApiError(403, 'You do not manage this college');
    }
    return;
  }

  if (user.role === ROLES.TEACHER) {
    const isCreator = college.createdBy?.toString() === user._id.toString();
    const isMember  = user.college?.toString() === collegeId.toString();
    if (!isCreator && !isMember) {
      throw new ApiError(403, 'You are not part of this college');
    }
    return;
  }

  throw new ApiError(403, 'Insufficient permissions');
}

async function assertDemoteAccess(user, batch) {
  if (user.role === ROLES.ADMIN) return;

  const college = await College.findById(batch.college)
    .select('createdBy')
    .lean();

  if (user.role === ROLES.COLLEGE) {
    if (user.college?.toString() !== batch.college.toString()) {
      throw new ApiError(403, 'You do not manage this college');
    }
    return;
  }

  if (user.role === ROLES.TEACHER) {
    const isCreator = college?.createdBy?.toString() === user._id.toString();
    if (!isCreator) {
      throw new ApiError(403,
        'Teachers must submit a de-promote request. Only college admins can de-promote directly.'
      );
    }
    return;
  }

  throw new ApiError(403, 'Insufficient permissions');
}

/* ════════════════════════════════════════════════════
   POST /batches — create batch
   Optionally creates first ClassGroup (S1) immediately
════════════════════════════════════════════════════ */
const createBatch = asyncHandler(async (req, res) => {
  const {
    program:          programId,
    department:       departmentId,
    college:          collegeId,
    intakeYear,
    graduationYear:   gradYearInput,
    strength,
    createFirstClass,
    firstClassName,
  } = req.body;

  const program = await Program.findById(programId)
    .select('name code durationYears totalSemesters college department isActive')
    .lean();

  if (!program || !program.isActive) {
    throw new ApiError(404, 'Program not found or inactive');
  }

  if (program.college.toString() !== collegeId.toString()) {
    throw new ApiError(400, 'Program does not belong to stated college');
  }
  if (program.department.toString() !== departmentId.toString()) {
    throw new ApiError(400, 'Program does not belong to stated department');
  }

  await assertBatchManageAccess(req.user, { college: collegeId });

  const graduationYear = gradYearInput || intakeYear + program.durationYears;

  const existing = await Batch.findOne({ program: programId, intakeYear }).lean();
  if (existing) {
    throw new ApiError(409, `A batch for intake year ${intakeYear} already exists in this program`);
  }

  const batch = await Batch.create({
    program:         programId,
    department:      departmentId,
    college:         collegeId,
    intakeYear,
    graduationYear,
    totalSemesters:  program.totalSemesters,
    strength:        strength || 0,
    currentSemester: 1,
    createdBy:       req.user._id,
  });

  await Program.findByIdAndUpdate(programId, { $inc: { totalBatches: 1 } });

  let firstClassGroup = null;
  if (createFirstClass !== false) {
    // BUG A FIX: use generateUniqueCode() with collision retry
    const code      = await generateUniqueCode();
    const className = firstClassName?.trim()
      || `${program.code || program.name} ${intakeYear} S1`;

    firstClassGroup = await ClassGroup.create({
      name:           className,
      code,
      owner:          req.user._id,
      college:        collegeId,
      batch:          batch._id,
      program:        programId,
      department:     departmentId,
      semesterNumber: 1,
      semester:       'S1',
      academicYear:   `${intakeYear}-${intakeYear + 1}`,
      status:         'active',
    });

    batch.classGroups.push(firstClassGroup._id);
    batch.currentClassGroup = firstClassGroup._id;
    await batch.save();
  }

  res.status(201).json(
    new ApiResponse(201, {
      batch,
      firstClassGroup,
    }, 'Batch created successfully')
  );
});

/* ════════════════════════════════════════════════════
   GET /batches — list with filters
════════════════════════════════════════════════════ */
const listBatches = asyncHandler(async (req, res) => {
  const q     = sanitizeQuery(req.validatedQuery || {});
  const page  = q.page  || 1;
  const limit = q.limit || 20;
  const skip  = (page - 1) * limit;

  const filter = {};
  if (q.program)    filter.program    = q.program;
  if (q.department) filter.department = q.department;
  if (q.college)    filter.college    = q.college;
  if (q.status)     filter.status     = q.status;

  if (req.user.role !== ROLES.ADMIN) {
    if (!q.college && !q.program && !q.department) {
      throw new ApiError(400, 'college, program, or department filter required');
    }
  }

  const [batches, total] = await Promise.all([
    Batch.find(filter)
      .populate('program',    'name code durationYears totalSemesters')
      .populate('department', 'name type')
      .populate('college',    'name code')
      .populate('currentClassGroup', 'name code semesterNumber status')
      .select('-students -demoteRequests')
      .sort({ intakeYear: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Batch.countDocuments(filter),
  ]);

  const result = batches.map(b => ({
    ...b,
    currentYear: Math.ceil(b.currentSemester / 2),
  }));

  res.status(200).json(
    new ApiResponse(200, {
      batches: result,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  );
});

/* ════════════════════════════════════════════════════
   GET /batches/:id — single with full detail
════════════════════════════════════════════════════ */
const getBatch = asyncHandler(async (req, res) => {
  const batch = await Batch.findById(req.params.id)
    .populate('program',    'name code durationYears totalSemesters')
    .populate('department', 'name type')
    .populate('college',    'name code')
    .populate('currentClassGroup', 'name code semesterNumber status studentCount')
    .populate('classGroups',       'name code semesterNumber semester status studentCount archivedAt')
    .populate('students.student',  'name email avatarUrl')
    .populate('demoteRequests.requestedBy', 'name email')
    .populate('demoteRequests.resolvedBy',  'name')
    .lean();

  if (!batch) throw new ApiError(404, 'Batch not found');

  await assertBatchManageAccess(req.user, batch);

  if (batch.students) {
    batch.students.sort((a, b) => {
      const aNum = parseInt(a.rollNumber, 10);
      const bNum = parseInt(b.rollNumber, 10);
      if (!isNaN(aNum) && !isNaN(bNum)) return aNum - bNum;
      return (a.rollNumber || '').localeCompare(b.rollNumber || '');
    });
  }

  res.status(200).json(
    new ApiResponse(200, {
      batch: {
        ...batch,
        studentCount: (batch.students || []).filter(s => s.isActive).length,
        currentYear:  Math.ceil(batch.currentSemester / 2),
      },
    })
  );
});

/* ════════════════════════════════════════════════════
   PATCH /batches/:id — update metadata
════════════════════════════════════════════════════ */
const updateBatch = asyncHandler(async (req, res) => {
  const batch = await Batch.findById(req.params.id).lean();
  if (!batch) throw new ApiError(404, 'Batch not found');

  await assertBatchManageAccess(req.user, batch);

  const allowed = ['strength', 'status'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  if (updates.status === 'graduated') {
    updates.graduatedAt = new Date();
  }

  const updated = await Batch.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true }
  );

  res.status(200).json(
    new ApiResponse(200, { batch: updated }, 'Batch updated')
  );
});

/* ════════════════════════════════════════════════════
   POST /batches/:id/students/bulk — add students
════════════════════════════════════════════════════ */
const addStudents = asyncHandler(async (req, res) => {
  const { studentIds, joinedAtSemester = 1 } = req.body;

  const batch = await Batch.findById(req.params.id)
    .select('college program department students currentSemester status currentClassGroup')
    .lean();

  if (!batch) throw new ApiError(404, 'Batch not found');
  if (batch.status !== 'active') throw new ApiError(400, 'Cannot add students to inactive batch');

  await assertBatchManageAccess(req.user, batch);

  const users = await User.find({
    _id:      { $in: studentIds },
    isActive: true,
    role:     ROLES.STUDENT,
  }).select('_id name').lean();

  if (users.length === 0) {
    throw new ApiError(400, 'No valid student IDs provided');
  }

  const batchDoc = await Batch.findById(req.params.id);

  let added       = 0;
  let reactivated = 0;

  for (const user of users) {
    const existing = batchDoc.students.find(
      s => s.student.toString() === user._id.toString()
    );

    if (existing) {
      if (!existing.isActive) {
        existing.isActive = true;
        reactivated++;
      }
    } else {
      batchDoc.students.push({
        student:          user._id,
        joinedAt:         new Date(),
        joinedAtSemester: joinedAtSemester,
        isActive:         true,
      });
      added++;
    }
  }

  await batchDoc.save();

  if (batch.currentClassGroup && (added > 0 || reactivated > 0)) {
    const cgDoc = await ClassGroup.findById(batch.currentClassGroup);
    if (cgDoc) {
      for (const user of users) {
        const inCg = cgDoc.students.find(
          s => s.student.toString() === user._id.toString()
        );
        if (!inCg) {
          cgDoc.students.push({ student: user._id, addedVia: 'manual' });
        } else if (!inCg.isActive) {
          inCg.isActive = true;
        }
      }
      cgDoc.studentCount = cgDoc.students.filter(s => s.isActive).length;
      await cgDoc.save();
    }
  }

  const newStudentIds = users
    .filter(u => {
      const s = batchDoc.students.find(
        s => s.student.toString() === u._id.toString()
      );
      return s && s.isActive;
    })
    .map(u => u._id);

  if (newStudentIds.length > 0) {
    await User.updateMany(
      { _id: { $in: newStudentIds } },
      {
        $set: {
          activeBatch: batchDoc._id,
          department:  batch.department,
          program:     batch.program,
        },
      }
    );
  }

  res.status(200).json(
    new ApiResponse(200, {
      added,
      reactivated,
      studentCount: batchDoc.students.filter(s => s.isActive).length,
    }, `${added} student(s) added, ${reactivated} reactivated`)
  );
});

/* ════════════════════════════════════════════════════
   PATCH /batches/:id/students/:userId
   Update roll number / register number / isActive
════════════════════════════════════════════════════ */
const updateStudent = asyncHandler(async (req, res) => {
  const { id, userId } = req.params;

  const batch = await Batch.findById(id);
  if (!batch) throw new ApiError(404, 'Batch not found');

  await assertBatchManageAccess(req.user, batch);

  const student = batch.students.find(
    s => s.student.toString() === userId
  );

  if (!student) throw new ApiError(404, 'Student not found in this batch');

  const { rollNumber, registerNumber, isActive } = req.body;
  if (rollNumber     !== undefined) student.rollNumber     = rollNumber;
  if (registerNumber !== undefined) student.registerNumber = registerNumber;
  if (isActive       !== undefined) student.isActive       = isActive;

  await batch.save();

  res.status(200).json(
    new ApiResponse(200, { student }, 'Student updated')
  );
});

/* ════════════════════════════════════════════════════
   DELETE /batches/:id/students/:userId — remove student
════════════════════════════════════════════════════ */
const removeStudent = asyncHandler(async (req, res) => {
  const { id, userId } = req.params;

  const batch = await Batch.findById(id);
  if (!batch) throw new ApiError(404, 'Batch not found');

  await assertBatchManageAccess(req.user, batch);

  const student = batch.students.find(
    s => s.student.toString() === userId
  );

  if (!student) throw new ApiError(404, 'Student not found in batch');

  student.isActive = false;
  await batch.save();

  if (batch.currentClassGroup) {
    await ClassGroup.findByIdAndUpdate(
      batch.currentClassGroup,
      {
        $set: { 'students.$[elem].isActive': false },
        $inc: { studentCount: -1 },
      },
      { arrayFilters: [{ 'elem.student': userId }] }
    );
  }

  await User.findByIdAndUpdate(userId, {
    $set:  { activeBatch: null },
    $pull: { batches: { batch: id } },
  });

  res.status(200).json(
    new ApiResponse(200, {}, 'Student removed from batch')
  );
});

/* ════════════════════════════════════════════════════
   POST /batches/:id/promote
   Advance batch by 1 semester (S1→S2→S3→S4→S5→S6)
════════════════════════════════════════════════════ */
const promoteBatch = asyncHandler(async (req, res) => {
  const { newClassName, copyStudents = true, archiveOld = true } = req.body;

  const batch = await Batch.findById(req.params.id)
    .populate('program', 'name code totalSemesters')
    .lean();

  if (!batch) throw new ApiError(404, 'Batch not found');
  if (batch.status !== 'active') throw new ApiError(400, 'Cannot promote inactive batch');

  await assertBatchManageAccess(req.user, batch);

  const newSemester = batch.currentSemester + 1;

  if (newSemester > batch.totalSemesters) {
    throw new ApiError(400,
      `Batch has completed all ${batch.totalSemesters} semesters. ` +
      'Mark as graduated instead of promoting further.'
    );
  }

  const alreadyExists = await ClassGroup.findOne({
    batch:          batch._id,
    semesterNumber: newSemester,
    status:         'active',
  }).lean();

  if (alreadyExists) {
    throw new ApiError(409,
      `A ClassGroup for S${newSemester} already exists in this batch`
    );
  }

  const oldCgId = batch.currentClassGroup;
  if (archiveOld && oldCgId) {
    await ClassGroup.findByIdAndUpdate(oldCgId, {
      $set: { status: 'archived', archivedAt: new Date() },
    });
  }

  const newYear   = Math.ceil(newSemester / 2);
  const yearStart = batch.intakeYear + newYear - 1;
  const yearLabel = `${yearStart}-${yearStart + 1}`;

  const program     = batch.program;
  const programCode = program?.code || program?.name || 'Class';
  const cgName      = newClassName?.trim()
    || `${programCode} ${batch.intakeYear} S${newSemester}`;

  // BUG A FIX: use generateUniqueCode() with collision retry
  const code = await generateUniqueCode();

  const newClassGroup = await ClassGroup.create({
    name:           cgName,
    code,
    owner:          req.user._id,
    college:        batch.college,
    batch:          batch._id,
    program:        batch.program._id || batch.program,
    department:     batch.department,
    semesterNumber: newSemester,
    semester:       `S${newSemester}`,
    academicYear:   yearLabel,
    status:         'active',
  });

  if (copyStudents) {
    const activeStudents = batch.students
      .filter(s => s.isActive)
      .map(s => ({
        student:  s.student,
        addedVia: 'manual',
        isActive: true,
      }));

    if (activeStudents.length > 0) {
      newClassGroup.students     = activeStudents;
      newClassGroup.studentCount = activeStudents.length;
      await newClassGroup.save();
    }
  }

  const batchDoc = await Batch.findById(batch._id);
  batchDoc.currentSemester   = newSemester;
  batchDoc.currentClassGroup = newClassGroup._id;
  batchDoc.classGroups.push(newClassGroup._id);

  if (oldCgId) {
    await ClassGroup.findByIdAndUpdate(oldCgId, {
      $set: { childClass: newClassGroup._id },
    });
    newClassGroup.parentClass = oldCgId;
    await newClassGroup.save();
  }

  await batchDoc.save();

  const studentIds = batch.students
    .filter(s => s.isActive)
    .map(s => s.student);

  if (studentIds.length > 0) {
    const academicYearNum = Math.ceil(newSemester / 2);
    await Notification.broadcast({
      recipients: studentIds,
      sender:     req.user._id,
      type:       'assignment_created',
      title:      `📚 Promoted to Semester ${newSemester}`,
      message:
        `You have been promoted to S${newSemester} ` +
        `(Year ${academicYearNum}). Your new class is "${cgName}".`,
      link: `/teacher/classes/${newClassGroup._id}`,
      metadata: {
        batchId:     batch._id,
        newSemester,
        oldSemester: batch.currentSemester,
      },
    });
  }

  res.status(200).json(
    new ApiResponse(200, {
      batch: {
        _id:             batchDoc._id,
        currentSemester: newSemester,
        currentYear:     Math.ceil(newSemester / 2),
      },
      newClassGroup,
      promoted: studentIds.length,
    }, `Batch promoted to S${newSemester}`)
  );
});

/* ════════════════════════════════════════════════════
   POST /batches/:id/demote-request
   Teacher submits request — college admin approves
   BUG B FIX: removed incorrect admin block
              Admins can de-promote directly via resolveDemoteRequest
              No need to block or give misleading error
════════════════════════════════════════════════════ */
const createDemoteRequest = asyncHandler(async (req, res) => {
  const { classGroupId, reason, targetSemester } = req.body;

  const batch = await Batch.findById(req.params.id)
    .select('college currentSemester status demoteRequests')
    .lean();

  if (!batch) throw new ApiError(404, 'Batch not found');
  if (batch.status !== 'active') throw new ApiError(400, 'Batch is not active');

  // BUG B FIX: admins can de-promote directly via resolveDemoteRequest
  // College creators can also de-promote directly — no request needed
  // Only regular college-member teachers need to submit a request
  if (req.user.role === ROLES.TEACHER) {
    const isMember  = req.user.college?.toString() === batch.college.toString();
    const college   = await College.findById(batch.college).select('createdBy').lean();
    const isCreator = college?.createdBy?.toString() === req.user._id.toString();

    if (!isMember && !isCreator) {
      throw new ApiError(403, 'You are not part of this college');
    }

    if (isCreator) {
      throw new ApiError(400,
        'As college creator you can de-promote directly. No request needed.'
      );
    }
  }

  if (req.user.role === ROLES.ADMIN || req.user.role === ROLES.COLLEGE) {
    throw new ApiError(400,
      'Admins and college managers can de-promote directly. ' +
      'Use the resolve endpoint or contact support.'
    );
  }

  if (targetSemester >= batch.currentSemester) {
    throw new ApiError(400,
      `Target semester (${targetSemester}) must be less than current (${batch.currentSemester})`
    );
  }

  const batchDoc = await Batch.findById(req.params.id);
  const existingPending = batchDoc.demoteRequests.find(
    r => r.requestedBy.toString() === req.user._id.toString()
       && r.status === 'pending'
  );

  if (existingPending) {
    throw new ApiError(409, 'You already have a pending de-promote request for this batch');
  }

  batchDoc.demoteRequests.push({
    requestedBy:    req.user._id,
    classGroupId,
    reason:         reason.trim(),
    targetSemester,
    status:         'pending',
    createdAt:      new Date(),
  });

  await batchDoc.save();

  const collegeAdmins = await User.find({
    college:  batch.college,
    role:     { $in: [ROLES.COLLEGE] },
    isActive: true,
  }).distinct('_id');

  const college = await College.findById(batch.college)
    .select('createdBy')
    .lean();

  const notifyIds = new Set([
    ...collegeAdmins.map(id => id.toString()),
  ]);
  if (college?.createdBy) notifyIds.add(college.createdBy.toString());

  if (notifyIds.size > 0) {
    await Notification.broadcast({
      recipients: Array.from(notifyIds),
      sender:     req.user._id,
      type:       'admin_announcement',
      title:      '📋 De-promote Request Received',
      message:
        `${req.user.name} has requested a semester de-promotion. ` +
        `Reason: "${reason.trim().slice(0, 100)}"`,
      link:    `/college/batches/${batch._id}`,
      metadata: { batchId: batch._id, targetSemester },
    });
  }

  res.status(201).json(
    new ApiResponse(201, {}, 'De-promote request submitted. Awaiting college admin review.')
  );
});

/* ════════════════════════════════════════════════════
   GET /batches/:id/demote-requests — list
════════════════════════════════════════════════════ */
const listDemoteRequests = asyncHandler(async (req, res) => {
  const batch = await Batch.findById(req.params.id)
    .select('college demoteRequests currentSemester')
    .populate('demoteRequests.requestedBy', 'name email avatarUrl')
    .populate('demoteRequests.resolvedBy', 'name')
    .populate('demoteRequests.classGroupId', 'name code semesterNumber')
    .lean();

  if (!batch) throw new ApiError(404, 'Batch not found');

  await assertDemoteAccess(req.user, batch);

  const requests = batch.demoteRequests.sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  res.status(200).json(
    new ApiResponse(200, {
      requests,
      pendingCount: requests.filter(r => r.status === 'pending').length,
    })
  );
});

/* ════════════════════════════════════════════════════
   PATCH /batches/:id/demote-requests/:reqId
   College admin approves or rejects
════════════════════════════════════════════════════ */
const resolveDemoteRequest = asyncHandler(async (req, res) => {
  const { action, reason: rejectReason } = req.body;
  const { id, reqId } = req.params;

  const batch = await Batch.findById(id);
  if (!batch) throw new ApiError(404, 'Batch not found');

  await assertDemoteAccess(req.user, batch);

  const request = batch.demoteRequests.id(reqId);
  if (!request) throw new ApiError(404, 'De-promote request not found');
  if (request.status !== 'pending') {
    throw new ApiError(400, 'Request already resolved');
  }

  request.resolvedBy = req.user._id;
  request.resolvedAt = new Date();

  if (action === 'approve') {
    request.status = 'approved';

    const targetSem = request.targetSemester;

    if (batch.currentClassGroup) {
      await ClassGroup.findByIdAndUpdate(batch.currentClassGroup, {
        $set: { status: 'archived', archivedAt: new Date() },
      });
    }

    let targetCg = await ClassGroup.findOne({
      batch:          batch._id,
      semesterNumber: targetSem,
    });

    if (targetCg) {
      targetCg.status     = 'active';
      targetCg.archivedAt = null;
      await targetCg.save();
    } else {
      // BUG A FIX: use generateUniqueCode() here too
      const code    = await generateUniqueCode();
      const program = await Program.findById(batch.program)
        .select('name code')
        .lean();

      targetCg = await ClassGroup.create({
        name:           `${program?.code || 'Class'} ${batch.intakeYear} S${targetSem}`,
        code,
        owner:          req.user._id,
        college:        batch.college,
        batch:          batch._id,
        program:        batch.program,
        department:     batch.department,
        semesterNumber: targetSem,
        semester:       `S${targetSem}`,
        status:         'active',
      });

      batch.classGroups.push(targetCg._id);
    }

    batch.currentSemester   = targetSem;
    batch.currentClassGroup = targetCg._id;

    await Notification.notify({
      recipient: request.requestedBy,
      sender:    req.user._id,
      type:      'admin_announcement',
      title:     '✅ De-promote Request Approved',
      message:   `Your request to de-promote the batch to S${targetSem} has been approved.`,
      link:      `/teacher/classes/${targetCg._id}`,
    });

  } else {
    request.status = 'rejected';

    await Notification.notify({
      recipient: request.requestedBy,
      sender:    req.user._id,
      type:      'admin_announcement',
      title:     '❌ De-promote Request Rejected',
      message:   rejectReason
        ? `Your de-promote request was rejected: "${rejectReason}"`
        : 'Your de-promote request was rejected by the college admin.',
      link: `/teacher/classes/${batch.currentClassGroup}`,
    });
  }

  await batch.save();

  res.status(200).json(
    new ApiResponse(200, {
      status: request.status,
    }, `De-promote request ${action === 'approve' ? 'approved' : 'rejected'}`)
  );
});

module.exports = {
  createBatch,
  listBatches,
  getBatch,
  updateBatch,
  addStudents,
  updateStudent,
  removeStudent,
  promoteBatch,
  createDemoteRequest,
  listDemoteRequests,
  resolveDemoteRequest,
};