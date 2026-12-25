// server/src/controllers/assignmentController.js
//
// v12 — Multi-subject assignment support:
//   • createAssignment: quiz + level now optional, sourceQuizzes[] stored
//   • getPickerQuestions: REBUILT — accepts multiple subjectSlugs,
//                         returns questions grouped by subject+level,
//                         cross-subject search across all questions in DB
//   • v12.1 FIX: picker now falls back to Quiz.language match if
//                Subject.linkedQuiz is missing (handles unseeded subjects)

'use strict';

const Assignment        = require('../models/Assignment');
const AssignmentAttempt = require('../models/AssignmentAttempt');
const TeacherStudent    = require('../models/TeacherStudent');
const ClassGroup        = require('../models/ClassGroup');
const Question          = require('../models/Question');
const Quiz              = require('../models/Quiz');
const Subject           = require('../models/Subject');
const Notification      = require('../models/Notification');
const User              = require('../models/User');
const ApiError          = require('../utils/apiError');
const ApiResponse       = require('../utils/apiResponse');
const asyncHandler      = require('../utils/asyncHandler');
const { sanitizeQuery } = require('../middleware/sanitizeInput');
const { ROLES }         = require('../utils/roles');

const { sendAssignmentEmail } = require('../services/emailService');

// ════════════════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════════════════

async function requireOwnership(assignmentId, teacherId) {
  const assignment = await Assignment.findById(assignmentId);
  if (!assignment) throw new ApiError(404, 'Assignment not found');
  if (assignment.teacher.toString() !== teacherId.toString()) {
    throw new ApiError(403, 'You do not own this assignment');
  }
  return assignment;
}

async function resolveStudents(assignment) {
  if (assignment.assignedTo === 'specific') {
    return assignment.specificStudents.map((s) => s.student);
  }

  if (assignment.assignedTo === 'classes') {
    if (!assignment.classGroups?.length) return [];

    const classes = await ClassGroup.find({
      _id:    { $in: assignment.classGroups },
      status: { $in: ['active', 'archived'] },
    }).select('students').lean();

    const studentIdSet = new Set();
    for (const cls of classes) {
      (cls.students || [])
        .filter((s) => s.isActive)
        .forEach((s) => studentIdSet.add(s.student.toString()));
    }
    return Array.from(studentIdSet);
  }

  return TeacherStudent.find({
    teacher: assignment.teacher,
    status:  'active',
  }).distinct('student');
}

// ════════════════════════════════════════════════════
//  CREATE
//  v12: quiz + level optional for mixed assignments
// ════════════════════════════════════════════════════
const createAssignment = asyncHandler(async (req, res) => {
  const {
    quiz, level, sourceQuizzes,
    title, description, questions,
    assignedTo, specificStudents, classGroups,
    opensAt, closesAt,
    allowReAttempt, maxAttempts, passingScorePct, college,
    allowHints, customHintsAllowed, mode,
  } = req.body;

  const questionDocs = await Question.find({
    _id:      { $in: questions },
    isActive: true,
  }).select('points quiz level').lean();

  if (questionDocs.length !== questions.length) {
    throw new ApiError(400, 'Some selected questions are invalid or inactive');
  }

  if (quiz) {
    const quizDoc = await Quiz.findById(quiz);
    if (!quizDoc) throw new ApiError(404, 'Quiz not found');
  }

  let resolvedSourceQuizzes = sourceQuizzes || [];
  if (!resolvedSourceQuizzes.length && !quiz) {
    const quizIds = [...new Set(questionDocs.map((q) => q.quiz?.toString()).filter(Boolean))];
    const quizDocs = await Quiz.find({ _id: { $in: quizIds } }).select('_id subject').lean();

    resolvedSourceQuizzes = quizDocs.map((qd) => ({
      quiz:    qd._id,
      subject: qd.subject || null,
    }));
  }

  if (assignedTo === 'classes') {
    if (!classGroups?.length) throw new ApiError(400, 'Select at least 1 class');

    const ownedOrCoTaught = await ClassGroup.find({
      _id: { $in: classGroups },
      $or: [{ owner: req.user._id }, { coTeachers: req.user._id }],
    }).select('_id').lean();

    if (ownedOrCoTaught.length !== classGroups.length) {
      throw new ApiError(403, 'You can only assign to classes you own or co-teach');
    }
  }

  const totalPoints     = questionDocs.reduce((s, q) => s + (q.points || 0), 0);
  const resolvedCollege = college || req.user.college || null;

  const assignment = await Assignment.create({
    teacher:          req.user._id,
    college:          resolvedCollege,
    quiz:             quiz || null,
    level:            level || null,
    sourceQuizzes:    resolvedSourceQuizzes,
    title,
    description:      description || '',
    questions,
    assignedTo:       assignedTo || 'all',
    specificStudents: assignedTo === 'specific' ? (specificStudents || []) : [],
    classGroups:      assignedTo === 'classes'  ? (classGroups      || []) : [],
    opensAt:          opensAt  || null,
    closesAt:         closesAt || null,
    allowReAttempt:   allowReAttempt || false,
    maxAttempts:      allowReAttempt ? (maxAttempts || 2) : 1,
    passingScorePct:  passingScorePct ?? 50,
    totalPoints,
    allowHints:         allowHints !== undefined ? allowHints : true,
    customHintsAllowed: allowHints === false ? 0 : (customHintsAllowed ?? null),
    mode:               mode || 'exam',
    createdBy:          req.user._id,
    status:             'draft',
  });

  await Question.updateMany(
    { _id: { $in: questions } },
    { $inc: { usedInAssignments: 1 } }
  );

  res.status(201).json(
    new ApiResponse(201, { assignment }, 'Assignment created as draft')
  );
});

// ════════════════════════════════════════════════════
//  LIST
// ════════════════════════════════════════════════════
const listAssignments = asyncHandler(async (req, res) => {
  const q     = sanitizeQuery(req.validatedQuery || {});
  const page  = q.page  || 1;
  const limit = q.limit || 10;
  const skip  = (page - 1) * limit;

  const filter = { teacher: req.user._id };
  if (q.status && q.status !== 'all') filter.status = q.status;
  if (q.quizId)       filter.quiz        = q.quizId;
  if (q.classGroupId) filter.classGroups = q.classGroupId;

  const [assignments, total] = await Promise.all([
    Assignment.find(filter)
      .populate('quiz',                  'language displayName')
      .populate('sourceQuizzes.quiz',    'language displayName')
      .populate('sourceQuizzes.subject', 'name slug')
      .populate('classGroups',           'name code')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Assignment.countDocuments(filter),
  ]);

  const enriched = assignments.map((a) => ({
    ...a,
    questionCount: a.questions?.length || 0,
    isMixed:       (a.sourceQuizzes?.length || 0) > 1,
  }));

  res.status(200).json(
    new ApiResponse(200, {
      assignments: enriched,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  );
});

// ════════════════════════════════════════════════════
//  GET SINGLE
// ════════════════════════════════════════════════════
const getAssignment = asyncHandler(async (req, res) => {
  const assignment = await requireOwnership(req.params.id, req.user._id);

  const populated = await Assignment.findById(assignment._id)
    .populate('quiz',                  'language displayName questionsPerLevel')
    .populate('sourceQuizzes.quiz',    'language displayName')
    .populate('sourceQuizzes.subject', 'name slug category')
    .populate('questions',             'title difficulty points level isActive quiz')
    .populate('classGroups',           'name code studentCount')
    .lean();

  const attemptSummary = await AssignmentAttempt.aggregate([
    { $match: { assignment: assignment._id } },
    {
      $group: {
        _id:           null,
        totalAttempts: { $sum: 1 },
        completed:     { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
        passed:        { $sum: { $cond: [{ $eq: ['$scoreSnapshot.passed', true] }, 1, 0] } },
        avgPct:        { $avg: '$scoreSnapshot.percentage' },
      },
    },
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      assignment: { ...populated, isMixed: (populated.sourceQuizzes?.length || 0) > 1 },
      summary: attemptSummary[0] || { totalAttempts: 0, completed: 0, passed: 0, avgPct: 0 },
    })
  );
});

// ════════════════════════════════════════════════════
//  UPDATE (draft only)
// ════════════════════════════════════════════════════
const updateAssignment = asyncHandler(async (req, res) => {
  const assignment = await requireOwnership(req.params.id, req.user._id);

  if (assignment.status !== 'draft') {
    throw new ApiError(400, 'Only draft assignments can be edited');
  }

  const {
    questions: newQuestions,
    sourceQuizzes: newSourceQuizzes,
    specificStudents,
    classGroups,
    assignedTo,
    ...rest
  } = req.body;

  if (newQuestions) {
    const questionDocs = await Question.find({
      _id:      { $in: newQuestions },
      isActive: true,
    }).select('points').lean();

    if (questionDocs.length !== newQuestions.length) {
      throw new ApiError(400, 'Some selected questions are invalid or inactive');
    }
    assignment.questions   = newQuestions;
    assignment.totalPoints = questionDocs.reduce((s, q) => s + (q.points || 0), 0);
  }

  if (newSourceQuizzes !== undefined) {
    assignment.sourceQuizzes = newSourceQuizzes;
  }

  if (assignedTo) {
    assignment.assignedTo       = assignedTo;
    assignment.specificStudents = assignedTo === 'specific' ? (specificStudents || []) : [];
    assignment.classGroups      = assignedTo === 'classes'  ? (classGroups      || []) : [];

    if (assignedTo === 'classes' && classGroups?.length) {
      const ownedOrCoTaught = await ClassGroup.find({
        _id: { $in: classGroups },
        $or: [{ owner: req.user._id }, { coTeachers: req.user._id }],
      }).select('_id').lean();

      if (ownedOrCoTaught.length !== classGroups.length) {
        throw new ApiError(403, 'You can only assign to classes you own or co-teach');
      }
    }
  }

  Object.assign(assignment, rest);
  await assignment.save();

  res.status(200).json(new ApiResponse(200, { assignment }));
});

// ════════════════════════════════════════════════════
//  ACTIVATE
// ════════════════════════════════════════════════════
const activateAssignment = asyncHandler(async (req, res) => {
  const assignment = await requireOwnership(req.params.id, req.user._id);

  if (assignment.status === 'active')  throw new ApiError(400, 'Already active');
  if (assignment.status === 'closed')  throw new ApiError(400, 'Closed assignments cannot be reactivated');
  if (!assignment.questions?.length)   throw new ApiError(400, 'Add at least one question before activating');

  if (req.body.opensAt)  assignment.opensAt  = new Date(req.body.opensAt);
  if (req.body.closesAt) assignment.closesAt = new Date(req.body.closesAt);

  assignment.status      = 'active';
  assignment.activatedAt = new Date();

  const studentIds         = await resolveStudents(assignment);
  assignment.totalAssigned = studentIds.length;
  await assignment.save();

  if (studentIds.length > 0) {
    let quizDisplay = '';
    if (assignment.quiz) {
      const quiz = await Quiz.findById(assignment.quiz).select('displayName');
      quizDisplay = quiz?.displayName || '';
    } else if (assignment.sourceQuizzes?.length) {
      quizDisplay = 'Mixed Subjects';
    }

    const levelDisplay = assignment.level ? ` L${assignment.level}` : '';

    await Notification.broadcast({
      recipients: studentIds,
      sender:     req.user._id,
      type:       'assignment_created',
      title:      'New Assignment Available',
      message:    `${req.user.name} assigned: "${assignment.title}" (${quizDisplay}${levelDisplay})`,
      link:       '/assignments',
      metadata:   { assignmentId: assignment._id, closesAt: assignment.closesAt },
    });

    const studentDocs = await User.find({ _id: { $in: studentIds } }).select('name email').lean();
    for (const student of studentDocs) {
      sendAssignmentEmail({
        to:              student.email,
        studentName:     student.name,
        teacherName:     req.user.name,
        assignmentTitle: assignment.title,
        level:           assignment.level,
        closesAt:        assignment.closesAt,
        link:            '/assignments',
      }).catch(() => {});
    }
  }

  res.status(200).json(
    new ApiResponse(200, { assignment, notified: studentIds.length },
      `Assignment activated — ${studentIds.length} student(s) notified`)
  );
});

// ════════════════════════════════════════════════════
//  CLOSE
// ════════════════════════════════════════════════════
const closeAssignment = asyncHandler(async (req, res) => {
  const assignment = await requireOwnership(req.params.id, req.user._id);

  if (assignment.status !== 'active') {
    throw new ApiError(400, 'Only active assignments can be closed');
  }

  assignment.status   = 'closed';
  assignment.closedAt = new Date();
  await assignment.save();

  const studentIds   = await resolveStudents(assignment);
  const completedIds = await AssignmentAttempt.find({
    assignment: assignment._id, status: 'completed',
  }).distinct('student');

  const pendingIds = studentIds.filter(
    (id) => !completedIds.some((c) => c.toString() === id.toString())
  );

  if (pendingIds.length > 0) {
    await Notification.broadcast({
      recipients: pendingIds,
      sender:     req.user._id,
      type:       'assignment_closed',
      title:      'Assignment Closed',
      message:    `"${assignment.title}" has been closed.`,
      link:       '/assignments',
      metadata:   { assignmentId: assignment._id },
    });
  }

  res.status(200).json(new ApiResponse(200, { assignment }, 'Assignment closed'));
});

// ════════════════════════════════════════════════════
//  DELETE (draft only)
// ════════════════════════════════════════════════════
const deleteAssignment = asyncHandler(async (req, res) => {
  const assignment = await requireOwnership(req.params.id, req.user._id);

  if (assignment.status !== 'draft') {
    throw new ApiError(400, 'Only draft assignments can be deleted. Close it first.');
  }

  await Assignment.findByIdAndDelete(assignment._id);
  res.status(200).json(new ApiResponse(200, null, 'Assignment deleted'));
});

// ════════════════════════════════════════════════════
//  PERMIT RE-ATTEMPT
// ════════════════════════════════════════════════════
const permitReAttempt = asyncHandler(async (req, res) => {
  const assignment = await requireOwnership(req.params.id, req.user._id);

  if (!assignment.allowReAttempt) {
    throw new ApiError(400, 'This assignment does not allow re-attempts');
  }

  const studentId = req.params.sid;

  const relationship = await TeacherStudent.findOne({
    teacher: req.user._id, student: studentId, status: 'active',
  });
  const inAnyClass = await ClassGroup.findOne({
    owner: req.user._id,
    'students.student':  studentId,
    'students.isActive': true,
  }).lean();

  if (!relationship && !inAnyClass) {
    throw new ApiError(404, 'Student not in your class');
  }

  const attemptCount = await AssignmentAttempt.countDocuments({
    assignment: assignment._id, student: studentId,
  });
  if (attemptCount >= assignment.maxAttempts) {
    throw new ApiError(400, `Maximum attempts (${assignment.maxAttempts}) reached`);
  }

  const attempt = await AssignmentAttempt.findOne({
    assignment: assignment._id, student: studentId, status: 'completed',
  }).sort({ attemptNumber: -1 });

  if (!attempt) throw new ApiError(404, 'Student has no completed attempt');

  attempt.reAttemptPermitted   = true;
  attempt.reAttemptPermittedAt = new Date();
  attempt.reAttemptPermittedBy = req.user._id;
  await attempt.save();

  await Notification.notify({
    recipient: studentId,
    sender:    req.user._id,
    type:      'reattempt_permitted',
    title:     'Re-attempt Permitted',
    message:   `${req.user.name} allowed you to re-attempt "${assignment.title}".`,
    link:      '/assignments',
    metadata:  { assignmentId: assignment._id },
  });

  res.status(200).json(
    new ApiResponse(200, { attempt }, 'Re-attempt permitted. Student notified.')
  );
});

// ════════════════════════════════════════════════════
//  RESULTS
// ════════════════════════════════════════════════════
const getResults = asyncHandler(async (req, res) => {
  const assignment    = await requireOwnership(req.params.id, req.user._id);
  const allStudentIds = await resolveStudents(assignment);

  const attempts = await AssignmentAttempt.find({ assignment: assignment._id })
    .populate('student', 'name email avatarUrl')
    .sort({ 'scoreSnapshot.percentage': -1, completedAt: 1 })
    .lean();

  const attemptMap = new Map();
  for (const att of attempts) {
    const sid = att.student?._id?.toString();
    if (sid) {
      if (!attemptMap.has(sid)) attemptMap.set(sid, []);
      attemptMap.get(sid).push(att);
    }
  }

  const allStudents = await User.find({ _id: { $in: allStudentIds } })
    .select('name email avatarUrl').lean();

  const results = allStudents.map((student) => {
    const sid  = student._id.toString();
    const atts = attemptMap.get(sid) || [];
    const best = atts.find((a) => a.status === 'completed');
    return {
      student,
      status:             best ? 'completed' : (atts.length ? 'in_progress' : 'not_started'),
      attempts:           atts.length,
      bestScore:          best?.scoreSnapshot?.score        ?? null,
      bestMaxScore:       best?.scoreSnapshot?.maxScore     ?? null,
      bestPct:            best?.scoreSnapshot?.percentage   ?? null,
      correctCount:       best?.scoreSnapshot?.correctCount ?? null,
      totalCount:         best?.scoreSnapshot?.totalCount   ?? null,
      hintsUsed:          best?.scoreSnapshot?.hintsUsed    ?? null,
      timeTakenSec:       best?.scoreSnapshot?.timeTakenSec ?? null,
      tier:               best?.scoreSnapshot?.tier         ?? null,
      passed:             best?.scoreSnapshot?.passed       ?? null,
      completedAt:        best?.completedAt   ?? null,
      reAttemptPermitted: best?.reAttemptPermitted ?? false,
    };
  });

  const completed = results.filter((r) => r.status === 'completed');
  const passed    = completed.filter((r) => r.passed);
  const avgPct    = completed.length
    ? Math.round(completed.reduce((s, r) => s + (r.bestPct || 0), 0) / completed.length) : 0;

  res.status(200).json(
    new ApiResponse(200, {
      assignment: {
        _id:             assignment._id,
        title:           assignment.title,
        status:          assignment.status,
        totalPoints:     assignment.totalPoints,
        passingScorePct: assignment.passingScorePct,
        allowReAttempt:  assignment.allowReAttempt,
        closesAt:        assignment.closesAt,
        mode:            assignment.mode,
        allowHints:      assignment.allowHints,
        isMixed:         (assignment.sourceQuizzes?.length || 0) > 1,
      },
      results,
      summary: {
        totalAssigned:  allStudents.length,
        totalCompleted: completed.length,
        totalPassed:    passed.length,
        totalPending:   allStudents.length - completed.length,
        avgPct,
        passRate: completed.length
          ? Math.round((passed.length / completed.length) * 100) : 0,
      },
    })
  );
});

// ════════════════════════════════════════════════════
//  QUESTION PICKER (v12.1 — with language fallback)
//
//  Modes:
//  A) Legacy single-quiz: ?quizId=xxx&level=1
//  B) Multi-subject:      ?subjectSlugs=psc-kerala,python&difficulty=easy
//  C) Cross-subject search: ?search=IT+Act (truly all DB)
//
//  v12.1 FIX: If Subject.linkedQuiz is NOT set, fallback to Quiz.language
//  matching the subject slug (e.g. slug="python" → Quiz.language="python")
//  This handles legacy data where subjects exist but linkedQuiz wasn't linked.
// ════════════════════════════════════════════════════
const getPickerQuestions = asyncHandler(async (req, res) => {
  const q = sanitizeQuery(req.validatedQuery || {});

  const {
    quizId,
    level,
    subjectSlugs: subjectSlugsRaw,
    search,
    difficulty,
  } = q;

  const adminUsers = await User.find({ role: ROLES.ADMIN }).select('_id').lean();
  const adminIds   = new Set(adminUsers.map((u) => u._id.toString()));

  // ── Build quiz ID set from subjectSlugs ──────────────────────
  let targetQuizIds  = [];
  let subjectInfoMap = new Map(); // quizId → { name, slug, category }

  if (subjectSlugsRaw) {
    const slugs = subjectSlugsRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    if (slugs.length) {
      // Find subjects — no linkedQuiz filter so we handle both cases
      const subjects = await Subject.find({
        slug:     { $in: slugs },
        isActive: true,
      }).select('_id name slug category linkedQuiz').lean();

      const fallbackSlugs = [];

      for (const sub of subjects) {
        if (sub.linkedQuiz) {
          const qid = sub.linkedQuiz.toString();
          targetQuizIds.push(sub.linkedQuiz);
          subjectInfoMap.set(qid, {
            subjectName:     sub.name,
            subjectSlug:     sub.slug,
            subjectCategory: sub.category,
          });
        } else {
          fallbackSlugs.push(sub);
        }
      }

      // FALLBACK: Match Quiz.language === Subject.slug
      if (fallbackSlugs.length) {
        const fallbackLanguages = fallbackSlugs.map((s) => s.slug);
        const fallbackQuizzes   = await Quiz.find({
          language: { $in: fallbackLanguages },
        }).select('_id language').lean();

        const langToQuiz = new Map(
          fallbackQuizzes.map((fq) => [fq.language, fq])
        );

        for (const sub of fallbackSlugs) {
          const matched = langToQuiz.get(sub.slug);
          if (matched) {
            const qid = matched._id.toString();
            targetQuizIds.push(matched._id);
            subjectInfoMap.set(qid, {
              subjectName:     sub.name,
              subjectSlug:     sub.slug,
              subjectCategory: sub.category,
            });
          }
        }
      }
    }
  }

  // Legacy single quizId
  if (quizId && !targetQuizIds.length) {
    targetQuizIds.push(quizId);
    const quiz = await Quiz.findById(quizId).select('subject language displayName').lean();
    if (quiz?.subject) {
      const sub = await Subject.findById(quiz.subject).select('name slug category').lean();
      if (sub) {
        subjectInfoMap.set(quizId, {
          subjectName:     sub.name,
          subjectSlug:     sub.slug,
          subjectCategory: sub.category,
        });
      }
    } else if (quiz) {
      subjectInfoMap.set(quizId, {
        subjectName:     quiz.displayName,
        subjectSlug:     quiz.language || quizId,
        subjectCategory: 'programming',
      });
    }
  }

  // ── Build base filter ────────────────────────────────────────
  const baseFilter = {
    isActive:      true,
    isTranslation: { $ne: true },
  };

  if (difficulty && difficulty !== 'all') {
    baseFilter.difficulty = difficulty;
  }
  if (level) {
    baseFilter.level = Number(level);
  }

  // ── Fetch questions ──────────────────────────────────────────
  let questions = [];

  const SELECT_FIELDS =
    'title questionText codeSnippet difficulty points timeLimit tags level quiz isPublic createdBy options';

  if (search) {
    // Cross-subject search: truly search ALL questions in DB
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex   = new RegExp(escaped, 'i');

    questions = await Question.find({
      ...baseFilter,
      $or: [
        { title:        regex },
        { questionText: regex },
        { tags:         regex },
      ],
    })
      .select(SELECT_FIELDS)
      .sort({ level: 1, order: 1 })
      .limit(200)
      .lean();

    // Populate subject info for all quizzes found in search results
    const searchQuizIds = [...new Set(
      questions.map((qs) => qs.quiz?.toString()).filter(Boolean)
    )];

    if (searchQuizIds.length) {
      const searchQuizzes = await Quiz.find({ _id: { $in: searchQuizIds } })
        .select('_id subject language displayName')
        .lean();

      const subjectIds = searchQuizzes.map((qz) => qz.subject).filter(Boolean);
      const subjects   = subjectIds.length
        ? await Subject.find({ _id: { $in: subjectIds } })
            .select('_id name slug category')
            .lean()
        : [];
      const subjectMap = new Map(subjects.map((s) => [s._id.toString(), s]));

      for (const qz of searchQuizzes) {
        const qid = qz._id.toString();
        if (subjectInfoMap.has(qid)) continue;
        if (qz.subject) {
          const sub = subjectMap.get(qz.subject.toString());
          if (sub) {
            subjectInfoMap.set(qid, {
              subjectName:     sub.name,
              subjectSlug:     sub.slug,
              subjectCategory: sub.category,
            });
            continue;
          }
        }
        // Fallback for language-only quizzes
        subjectInfoMap.set(qid, {
          subjectName:     qz.displayName || qz.language,
          subjectSlug:     qz.language    || qid,
          subjectCategory: 'programming',
        });
      }
    }
  } else if (targetQuizIds.length) {
    questions = await Question.find({
      ...baseFilter,
      quiz: { $in: targetQuizIds },
    })
      .select(SELECT_FIELDS)
      .sort({ level: 1, order: 1 })
      .lean();
  } else {
    return res.status(200).json(
      new ApiResponse(200, {
        questions: [],
        grouped:   [],
        total:     0,
        message:   'Select subjects or enter a search term to load questions',
      })
    );
  }

  // ── Enrich + deduplicate ─────────────────────────────────────
  const seen   = new Set();
  const merged = [];

  for (const question of questions) {
    const id = question._id.toString();
    if (seen.has(id)) continue;
    seen.add(id);

    const qid     = question.quiz?.toString();
    const subInfo = subjectInfoMap.get(qid) || {
      subjectName:     'Other',
      subjectSlug:     qid || 'unknown',
      subjectCategory: 'other',
    };

    let source = 'public';
    if (adminIds.has(question.createdBy?.toString()))              source = 'admin';
    else if (question.createdBy?.toString() === req.user._id.toString()) source = 'mine';

    merged.push({
      _id:             question._id,
      title:           question.title,
      questionText:    question.questionText,
      codeSnippet:     question.codeSnippet || null,
      difficulty:      question.difficulty,
      points:          question.points,
      timeLimit:       question.timeLimit,
      tags:            question.tags || [],
      level:           question.level,
      options:         question.options instanceof Map
                         ? Object.fromEntries(question.options)
                         : (question.options || {}),
      isPublic:        question.isPublic,
      source,
      quizId:          question.quiz,
      subjectName:     subInfo.subjectName,
      subjectSlug:     subInfo.subjectSlug,
      subjectCategory: subInfo.subjectCategory,
    });
  }

  // ── Group by subjectName → level ─────────────────────────────
  const groupMap = new Map();

  for (const qs of merged) {
    const groupKey = qs.subjectName;

    if (!groupMap.has(groupKey)) {
      groupMap.set(groupKey, {
        subjectName:     qs.subjectName,
        subjectSlug:     qs.subjectSlug,
        subjectCategory: qs.subjectCategory,
        quizId:          qs.quizId,
        levels:          new Map(),
      });
    }

    const group    = groupMap.get(groupKey);
    const levelKey = qs.level;

    if (!group.levels.has(levelKey)) {
      group.levels.set(levelKey, []);
    }
    group.levels.get(levelKey).push(qs);
  }

  const grouped = [...groupMap.values()].map((group) => ({
    subjectName:     group.subjectName,
    subjectSlug:     group.subjectSlug,
    subjectCategory: group.subjectCategory,
    quizId:          group.quizId,
    levels: [...group.levels.entries()]
      .sort(([a], [b]) => a - b)
      .map(([lvl, qs]) => ({
        level:         lvl,
        questionCount: qs.length,
        questions:     qs,
      })),
    totalQuestions: [...group.levels.values()].reduce((s, qs) => s + qs.length, 0),
  }));

  res.status(200).json(
    new ApiResponse(200, {
      questions: merged,
      grouped,
      total:     merged.length,
    }, `${merged.length} question(s) loaded`)
  );
});

// ════════════════════════════════════════════════════
//  STUDENT: their assignments
// ════════════════════════════════════════════════════
const getStudentAssignments = asyncHandler(async (req, res) => {
  const teacherIds = await TeacherStudent.find({
    student: req.user._id, status: 'active',
  }).distinct('teacher');

  const myClassIds = await ClassGroup.find({
    'students.student':  req.user._id,
    'students.isActive': true,
    status:              'active',
  }).distinct('_id');

  if (!teacherIds.length && !myClassIds.length) {
    return res.status(200).json(new ApiResponse(200, { assignments: [], count: 0 }));
  }

  const audienceClauses = [];

  if (teacherIds.length) {
    audienceClauses.push({ teacher: { $in: teacherIds }, assignedTo: 'all' });
  }
  audienceClauses.push({
    assignedTo: 'specific',
    'specificStudents.student': req.user._id,
  });
  if (myClassIds.length) {
    audienceClauses.push({ assignedTo: 'classes', classGroups: { $in: myClassIds } });
  }

  const assignments = await Assignment.find({ status: 'active', $or: audienceClauses })
    .populate('teacher',               'name avatarUrl')
    .populate('quiz',                  'language displayName')
    .populate('sourceQuizzes.quiz',    'language displayName')
    .populate('sourceQuizzes.subject', 'name slug')
    .populate('classGroups',           'name')
    .sort({ activatedAt: -1 })
    .lean();

  const myAttempts = await AssignmentAttempt.find({
    assignment: { $in: assignments.map((a) => a._id) },
    student:    req.user._id,
  }).select('assignment status attemptNumber scoreSnapshot reAttemptPermitted').lean();

  const attemptMap = new Map();
  for (const att of myAttempts) {
    attemptMap.set(att.assignment.toString(), att);
  }

  const enriched = assignments.map((a) => {
    const att    = attemptMap.get(a._id.toString());
    const isOpen = a.status === 'active'
      && (!a.opensAt  || new Date(a.opensAt)  <= new Date())
      && (!a.closesAt || new Date(a.closesAt) >= new Date());

    let studentStatus = 'not_started';
    if (att?.status === 'completed')        studentStatus = 'completed';
    else if (att?.status === 'in_progress') studentStatus = 'in_progress';

    const canAttempt = isOpen && (
      !att ||
      (att.status === 'completed' && a.allowReAttempt && att.reAttemptPermitted)
    );

    return {
      ...a,
      questionCount: a.questions?.length || 0,
      isMixed:       (a.sourceQuizzes?.length || 0) > 1,
      studentStatus,
      canAttempt,
      isOpen,
      myAttempt: att ? {
        status:             att.status,
        attemptNumber:      att.attemptNumber,
        scoreSnapshot:      att.scoreSnapshot,
        reAttemptPermitted: att.reAttemptPermitted,
      } : null,
      timeLeft: a.closesAt ? Math.max(0, new Date(a.closesAt) - new Date()) : null,
    };
  });

  res.status(200).json(
    new ApiResponse(200, { assignments: enriched, count: enriched.length })
  );
});

// ════════════════════════════════════════════════════
//  SHARE LINK
// ════════════════════════════════════════════════════
const toggleShareLink = asyncHandler(async (req, res) => {
  const assignment = await requireOwnership(req.params.id, req.user._id);

  if (assignment.status === 'draft') {
    throw new ApiError(400, 'Activate the assignment before sharing');
  }

  if (!assignment.shareToken) {
    assignment.shareToken = Assignment.generateShareToken();
  }
  assignment.shareEnabled = !assignment.shareEnabled;
  await assignment.save();

  const link = assignment.shareEnabled
    ? `${process.env.CLIENT_URL}/assignments/join/${assignment.shareToken}`
    : null;

  res.status(200).json(
    new ApiResponse(200, {
      shareEnabled: assignment.shareEnabled,
      shareToken:   assignment.shareToken,
      shareLink:    link,
    }, assignment.shareEnabled ? 'Share link enabled' : 'Share link disabled')
  );
});

// ════════════════════════════════════════════════════
//  OPEN SHARE LINK
// ════════════════════════════════════════════════════
const openShareLink = asyncHandler(async (req, res) => {
  const { token } = req.params;

  const assignment = await Assignment.findOne({
    shareToken: token, shareEnabled: true, status: 'active',
  })
    .populate('teacher',               'name avatarUrl bio')
    .populate('quiz',                  'language displayName')
    .populate('sourceQuizzes.quiz',    'language displayName')
    .populate('sourceQuizzes.subject', 'name slug')
    .lean();

  if (!assignment) throw new ApiError(404, 'This link is invalid or no longer active');

  const now    = new Date();
  const isOpen = (!assignment.opensAt  || assignment.opensAt  <= now)
              && (!assignment.closesAt || assignment.closesAt >= now);

  const preview = {
    _id:             assignment._id,
    title:           assignment.title,
    description:     assignment.description,
    level:           assignment.level,
    questionCount:   assignment.questions?.length || 0,
    totalPoints:     assignment.totalPoints,
    passingScorePct: assignment.passingScorePct,
    allowReAttempt:  assignment.allowReAttempt,
    mode:            assignment.mode,
    allowHints:      assignment.allowHints,
    closesAt:        assignment.closesAt,
    isOpen,
    isMixed:         (assignment.sourceQuizzes?.length || 0) > 1,
    teacher: {
      _id:       assignment.teacher._id,
      name:      assignment.teacher.name,
      avatarUrl: assignment.teacher.avatarUrl,
      bio:       assignment.teacher.bio,
    },
    quiz:          assignment.quiz,
    sourceQuizzes: assignment.sourceQuizzes,
  };

  if (!req.user) {
    return res.status(200).json(
      new ApiResponse(200, {
        preview,
        action: 'login_required',
        intent: { type: 'assignment_join', token },
      })
    );
  }

  const viewer = req.user;

  if (viewer.role === ROLES.TEACHER) {
    const existing = assignment.copyRequests?.find(
      (r) => r.requester.toString() === viewer._id.toString()
    );
    return res.status(200).json(
      new ApiResponse(200, {
        preview,
        viewerRole:     'teacher',
        copyRequest:    existing || null,
        canRequestCopy: !existing || existing.status === 'rejected',
      })
    );
  }

  if (viewer.role === ROLES.STUDENT) {
    const relationship = await TeacherStudent.findOne({
      teacher: assignment.teacher._id, student: viewer._id, status: 'active',
    });
    const myAttempt = await AssignmentAttempt.findOne({
      assignment: assignment._id, student: viewer._id,
    }).select('status attemptNumber scoreSnapshot reAttemptPermitted').lean();

    let canAttempt = false;
    let action     = 'join_teacher_first';

    if (relationship) {
      action     = 'attempt';
      canAttempt = isOpen && (
        !myAttempt ||
        (myAttempt.status === 'completed' && assignment.allowReAttempt && myAttempt.reAttemptPermitted)
      );
    }

    return res.status(200).json(
      new ApiResponse(200, {
        preview, viewerRole: 'student',
        inTeacherClass: !!relationship,
        canAttempt, action,
        myAttempt: myAttempt || null,
      })
    );
  }

  res.status(200).json(new ApiResponse(200, { preview, viewerRole: 'admin' }));
});

// ════════════════════════════════════════════════════
//  REQUEST COPY
// ════════════════════════════════════════════════════
const requestCopy = asyncHandler(async (req, res) => {
  const { token } = req.params;

  if (req.user.role !== ROLES.TEACHER) {
    throw new ApiError(403, 'Only teachers can request assignment copies');
  }

  const assignment = await Assignment.findOne({ shareToken: token, shareEnabled: true });
  if (!assignment) throw new ApiError(404, 'Assignment not found');

  if (assignment.teacher.toString() === req.user._id.toString()) {
    throw new ApiError(400, 'You already own this assignment');
  }

  const existing = assignment.copyRequests?.find(
    (r) => r.requester.toString() === req.user._id.toString()
  );

  if (existing && existing.status === 'pending')  throw new ApiError(409, 'You already have a pending copy request');
  if (existing && existing.status === 'approved') throw new ApiError(409, 'Your copy request was already approved');

  if (existing) {
    existing.status      = 'pending';
    existing.requestedAt = new Date();
    existing.resolvedAt  = null;
  } else {
    assignment.copyRequests.push({
      requester:   req.user._id,
      status:      'pending',
      requestedAt: new Date(),
    });
  }

  await assignment.save();

  await Notification.notify({
    recipient: assignment.teacher,
    sender:    req.user._id,
    type:      'assignment_created',
    title:     'Assignment Copy Request',
    message:   `${req.user.name} wants to use your assignment "${assignment.title}" as a template.`,
    link:      `/teacher/assignments/${assignment._id}`,
    metadata:  {
      assignmentId:  assignment._id,
      requesterName: req.user.name,
      requesterId:   req.user._id,
    },
  });

  res.status(200).json(
    new ApiResponse(200, null, 'Copy request sent. You will be notified when approved.')
  );
});

// ════════════════════════════════════════════════════
//  RESOLVE COPY REQUEST
// ════════════════════════════════════════════════════
const resolveCopyRequest = asyncHandler(async (req, res) => {
  const assignment = await requireOwnership(req.params.id, req.user._id);
  const { requestId, action } = req.body;

  if (!['approve', 'reject'].includes(action)) {
    throw new ApiError(400, 'Action must be approve or reject');
  }

  const copyReq = assignment.copyRequests.id(requestId);
  if (!copyReq) throw new ApiError(404, 'Copy request not found');
  if (copyReq.status !== 'pending') throw new ApiError(400, `Request already ${copyReq.status}`);

  copyReq.status     = action === 'approve' ? 'approved' : 'rejected';
  copyReq.resolvedAt = new Date();
  await assignment.save();

  if (action === 'approve') {
    const copy = await Assignment.create({
      teacher:            copyReq.requester,
      quiz:               assignment.quiz,
      level:              assignment.level,
      sourceQuizzes:      assignment.sourceQuizzes,
      title:              `${assignment.title} (Copy)`,
      description:        assignment.description,
      questions:          assignment.questions,
      assignedTo:         'all',
      allowReAttempt:     assignment.allowReAttempt,
      maxAttempts:        assignment.maxAttempts,
      passingScorePct:    assignment.passingScorePct,
      totalPoints:        assignment.totalPoints,
      allowHints:         assignment.allowHints,
      customHintsAllowed: assignment.customHintsAllowed,
      mode:               assignment.mode,
      status:             'draft',
      createdBy:          copyReq.requester,
      college:            null,
    });

    await Notification.notify({
      recipient: copyReq.requester,
      sender:    req.user._id,
      type:      'teacher_request_approved',
      title:     'Copy Request Approved',
      message:   `${req.user.name} approved your request. "${copy.title}" is now in your drafts.`,
      link:      `/teacher/assignments/${copy._id}`,
      metadata:  { assignmentId: copy._id, originalId: assignment._id },
    });

    return res.status(200).json(
      new ApiResponse(200, { copy }, 'Copy approved and created in their drafts')
    );
  }

  await Notification.notify({
    recipient: copyReq.requester,
    sender:    req.user._id,
    type:      'teacher_request_rejected',
    title:     'Copy Request Not Approved',
    message:   `${req.user.name} could not approve your copy request for "${assignment.title}".`,
    link:      null,
    metadata:  { assignmentId: assignment._id },
  });

  res.status(200).json(new ApiResponse(200, null, 'Copy request rejected'));
});

// ════════════════════════════════════════════════════
//  EXPORT PDF
// ════════════════════════════════════════════════════
const exportPDF = asyncHandler(async (req, res) => {
  const { generatePDF } = require('../services/exportService');
  const assignment      = await requireOwnership(req.params.id, req.user._id);
  const allStudentIds   = await resolveStudents(assignment);

  const populated = await Assignment.findById(assignment._id)
    .populate('quiz', 'language displayName')
    .lean();

  const allStudents = await User.find({ _id: { $in: allStudentIds } })
    .select('name email').lean();

  const attempts = await AssignmentAttempt.find({ assignment: assignment._id })
    .populate('student', 'name email')
    .sort({ 'scoreSnapshot.percentage': -1 })
    .lean();

  const attemptMap = new Map();
  for (const att of attempts) {
    const sid = att.student?._id?.toString();
    if (sid && !attemptMap.has(sid)) attemptMap.set(sid, att);
  }

  const results = allStudents.map((student) => {
    const att = attemptMap.get(student._id.toString());
    return {
      student,
      status:       att?.status                     ?? 'not_started',
      bestScore:    att?.scoreSnapshot?.score        ?? null,
      bestMaxScore: att?.scoreSnapshot?.maxScore     ?? null,
      bestPct:      att?.scoreSnapshot?.percentage   ?? null,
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
    ? Math.round(completed.reduce((s, r) => s + (r.bestPct || 0), 0) / completed.length) : 0;

  const pdfBuffer = await generatePDF({
    assignment: { ...populated, level: assignment.level },
    results,
    summary: {
      totalAssigned:  allStudents.length,
      totalCompleted: completed.length,
      totalPassed:    passed.length,
      avgPct,
      passRate: completed.length
        ? Math.round((passed.length / completed.length) * 100) : 0,
    },
    teacher: { name: req.user.name },
  });

  const filename = `${assignment.title.replace(/[^a-z0-9]/gi, '_')}_results.pdf`;
  res.setHeader('Content-Type',        'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length',       pdfBuffer.length);
  res.end(pdfBuffer);
});

// ════════════════════════════════════════════════════
//  EXPORT EXCEL
// ════════════════════════════════════════════════════
const exportExcel = asyncHandler(async (req, res) => {
  const { generateExcel } = require('../services/exportService');
  const assignment        = await requireOwnership(req.params.id, req.user._id);
  const allStudentIds     = await resolveStudents(assignment);

  const populated = await Assignment.findById(assignment._id)
    .populate('quiz', 'language displayName')
    .lean();

  const allStudents = await User.find({ _id: { $in: allStudentIds } })
    .select('name email').lean();

  const attempts = await AssignmentAttempt.find({ assignment: assignment._id })
    .populate('student', 'name email')
    .sort({ 'scoreSnapshot.percentage': -1 })
    .lean();

  const attemptMap = new Map();
  for (const att of attempts) {
    const sid = att.student?._id?.toString();
    if (sid && !attemptMap.has(sid)) attemptMap.set(sid, att);
  }

  const results = allStudents.map((student) => {
    const att = attemptMap.get(student._id.toString());
    return {
      student,
      status:       att?.status                     ?? 'not_started',
      bestScore:    att?.scoreSnapshot?.score        ?? null,
      bestMaxScore: att?.scoreSnapshot?.maxScore     ?? null,
      bestPct:      att?.scoreSnapshot?.percentage   ?? null,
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
    ? Math.round(completed.reduce((s, r) => s + (r.bestPct || 0), 0) / completed.length) : 0;

  const wb = await generateExcel({
    assignment: { ...populated, level: assignment.level },
    results,
    summary: {
      totalAssigned:  allStudents.length,
      totalCompleted: completed.length,
      totalPassed:    passed.length,
      avgPct,
      passRate: completed.length
        ? Math.round((passed.length / completed.length) * 100) : 0,
    },
    teacher: { name: req.user.name },
  });

  const filename = `${assignment.title.replace(/[^a-z0-9]/gi, '_')}_results.xlsx`;
  res.setHeader('Content-Type',        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await wb.xlsx.write(res);
  res.end();
});

// ════════════════════════════════════════════════════
//  EXPORTS
// ════════════════════════════════════════════════════
module.exports = {
  createAssignment,
  listAssignments,
  getAssignment,
  updateAssignment,
  activateAssignment,
  closeAssignment,
  deleteAssignment,
  permitReAttempt,
  getResults,
  getPickerQuestions,
  getStudentAssignments,
  toggleShareLink,
  openShareLink,
  requestCopy,
  resolveCopyRequest,
  exportPDF,
  exportExcel,
};