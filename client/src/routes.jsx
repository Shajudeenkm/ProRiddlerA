// client/src/routes.jsx

import { Routes, Route } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import Layout          from '@/Components/Layout/Layout';
import ProtectedRoute  from '@/Components/ProtectedRoute/ProtectedRoute';
import PublicOnlyRoute from '@/Components/PublicOnlyRoute/PublicOnlyRoute';
import PageLoader      from '@/Components/PageLoader/PageLoader';

// ── Public pages ─────────────────────────────────────────────────
const Home               = lazy(() => import('@/Pages/Home'));
const About              = lazy(() => import('@/Pages/About'));
const Login              = lazy(() => import('@/Pages/Login'));
const CollegeLogin       = lazy(() => import('@/Pages/CollegeLogin')); // NEW
const Signup             = lazy(() => import('@/Pages/Signup'));
const ForgotPassword     = lazy(() => import('@/Pages/ForgotPassword'));
const ResetPassword      = lazy(() => import('@/Pages/ResetPassword'));
const VerifyEmail        = lazy(() => import('@/Pages/VerifyEmail'));
const LeaderboardOverall = lazy(() => import('@/Pages/LeaderboardOverall'));
const LeaderboardPage    = lazy(() => import('@/Pages/LeaderboardPage'));
const NotFound           = lazy(() => import('@/Pages/NotFound'));

// ── Auth pages ───────────────────────────────────────────────────
const Profile            = lazy(() => import('@/Pages/Profile'));
const QuizList           = lazy(() => import('@/Pages/QuizList'));
const Quiz               = lazy(() => import('@/Pages/Quiz'));
const Result             = lazy(() => import('@/Pages/Result'));
const NotificationCenter = lazy(() => import('@/Pages/NotificationCenter'));

// ── v12 NEW: All Quizzes discovery page ──────────────────────────
const AllQuizzesPage     = lazy(() => import('@/Pages/AllQuizzes/AllQuizzesPage'));

// ── Milestone 4C: Placement Directory ─────────────────────────────
const PlacementDirectory = lazy(() => import('@/Pages/Placement/PlacementDirectory'));

// ── Milestone 5: Championship ─────────────────────────────────────
const ChampionshipPage   = lazy(() => import('@/Pages/Championship/ChampionshipPage'));

// ── Admin pages ──────────────────────────────────────────────────
const AdminDashboard        = lazy(() => import('@/Pages/admin/Dashboard'));
const QuizManager           = lazy(() => import('@/Pages/admin/QuizManager'));
const QuestionManager       = lazy(() => import('@/Pages/admin/QuestionManager'));
const UserManager           = lazy(() => import('@/Pages/admin/UserManager'));
const AdminNotificationsHub = lazy(() => import('@/Pages/admin/AdminNotificationsHub'));
const AdminColleges         = lazy(() => import('@/Pages/admin/AdminColleges'));
const AdminClasses          = lazy(() => import('@/Pages/admin/AdminClasses'));
const AdminSubjects         = lazy(() => import('@/Pages/admin/AdminSubjects'));

// ── v12 NEW: Admin Question Reports ──────────────────────────────
const AdminQuestionReports  = lazy(() => import('@/Pages/admin/AdminQuestionReports'));

// ── Teacher pages ────────────────────────────────────────────────
// CRITICAL: uppercase T in Teacher folder — matches actual file system
const TeacherDashboard   = lazy(() => import('@/Pages/Teacher/TeacherDashboard'));
const TeacherStudents    = lazy(() => import('@/Pages/Teacher/TeacherStudents'));
const TeacherInvite      = lazy(() => import('@/Pages/Teacher/TeacherInvite'));
const TeacherAssignments = lazy(() => import('@/Pages/Teacher/TeacherAssignments'));
const AssignmentCreate   = lazy(() => import('@/Pages/Teacher/AssignmentCreate'));
const AssignmentDetail   = lazy(() => import('@/Pages/Teacher/AssignmentDetail'));

// ── v12 NEW: Teacher Question Manager ────────────────────────────
const TeacherQuestionManager = lazy(() => import('@/Pages/Teacher/TeacherQuestionManager'));

// ── Class Group pages ────────────────────────────────────────────
const TeacherClasses = lazy(() => import('@/Pages/teacher/classes/TeacherClasses'));
const ClassCreate    = lazy(() => import('@/Pages/teacher/classes/ClassCreate'));
const ClassDetail    = lazy(() => import('@/Pages/teacher/classes/ClassDetail'));

// ── Student pages ────────────────────────────────────────────────
const StudentAssignments = lazy(() => import('@/Pages/student/StudentAssignments'));
const TeacherJoin        = lazy(() => import('@/Pages/student/TeacherJoin'));
const ClassJoin          = lazy(() => import('@/Pages/student/ClassJoin'));

// ── College pages ────────────────────────────────────────────────
const CollegeDashboard = lazy(() => import('@/Pages/college/CollegeDashboard'));
const CollegeStudents  = lazy(() => import('@/Pages/college/CollegeStudents'));
const CollegeTeachers  = lazy(() => import('@/Pages/college/CollegeTeachers'));

// ── Milestone 3: Academic Hierarchy ──────────────────────────────
const DepartmentList   = lazy(() => import('@/Pages/college/DepartmentList'));
const DepartmentCreate = lazy(() => import('@/Pages/college/DepartmentCreate'));
const DepartmentDetail = lazy(() => import('@/Pages/college/DepartmentDetail'));
const ProgramDetail    = lazy(() => import('@/Pages/college/ProgramDetail'));
const BatchDetail      = lazy(() => import('@/Pages/college/BatchDetail'));

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader fullscreen label="Loading page…" />}>
      <Routes>

        {/* ── Public only ────────────────────────────────────── */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login"         element={<Login />} />
          <Route path="/college-login" element={<CollegeLogin />} />
          <Route path="/signup"        element={<Signup />} />
        </Route>

        {/* ── Public invite links ────────────────────────────── */}
        <Route path="/join/:code"       element={<TeacherJoin />} />
        <Route path="/join-class/:code" element={<ClassJoin />} />

        {/* ── Public token pages (work logged-in or not) ─────── */}
        <Route path="/forgot-password"    element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/verify-email/:token"   element={<VerifyEmail />} />

        {/* ── Quiz playing — no Layout (full-screen quiz) ───── */}
        <Route element={<ProtectedRoute />}>
          {/* LITERAL before PARAM */}
          <Route path="/quiz/by-subject/:slug/:level"        element={<Quiz />} />
          <Route path="/quiz/by-subject/:slug/:level/result" element={<Result />} />
          <Route path="/quiz/:lang/:level"                   element={<Quiz />} />
          <Route path="/quiz/:lang/:level/result"            element={<Result />} />
        </Route>

        {/* ── Pages WITH Layout ──────────────────────────────── */}
        <Route element={<Layout />}>

          <Route path="/"      element={<Home />} />
          <Route path="/about" element={<About />} />

          {/* Leaderboard — LITERAL before PARAM */}
          <Route path="/leaderboard"                  element={<LeaderboardOverall />} />
          <Route path="/leaderboard/subject/:slug"    element={<LeaderboardPage />} />
          <Route path="/leaderboard/:lang"            element={<LeaderboardPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/profile"       element={<Profile />} />
            <Route path="/notifications" element={<NotificationCenter />} />

            {/* All Quizzes discovery — any authenticated user */}
            <Route path="/quizzes" element={<AllQuizzesPage />} />

            {/* v12 NEW: Weekly Championship */}
            <Route path="/championship" element={<ChampionshipPage />} />

            {/* LITERAL before PARAM — subject quiz list */}
            <Route path="/quiz/by-subject/:slug" element={<QuizList />} />
            <Route path="/quiz/:lang"            element={<QuizList />} />
          </Route>

          {/* Student only */}
          <Route element={<ProtectedRoute roles={['student']} />}>
            <Route path="/assignments" element={<StudentAssignments />} />
          </Route>

          {/* Teacher only */}
          <Route element={<ProtectedRoute roles={['teacher']} />}>
            <Route path="/teacher"          element={<TeacherDashboard />} />
            <Route path="/teacher/students" element={<TeacherStudents />} />
            <Route path="/teacher/invite"   element={<TeacherInvite />} />

            {/* LITERALS before PARAMS */}
            <Route path="/teacher/assignments"     element={<TeacherAssignments />} />
            <Route path="/teacher/assignments/new" element={<AssignmentCreate />} />
            <Route path="/teacher/assignments/:id" element={<AssignmentDetail />} />

            <Route path="/teacher/classes"     element={<TeacherClasses />} />
            <Route path="/teacher/classes/new" element={<ClassCreate />} />
            <Route path="/teacher/classes/:id" element={<ClassDetail />} />

            {/* v12 NEW */}
            <Route path="/teacher/question-manager" element={<TeacherQuestionManager />} />
          </Route>

          {/* Recruiter + College + Admin placement pages */}
          <Route element={<ProtectedRoute roles={['recruiter', 'college', 'admin']} />}>
            <Route path="/placement/directory" element={<PlacementDirectory />} />
          </Route>

          {/* College + Admin shared pages */}
          <Route element={<ProtectedRoute roles={['college', 'admin']} />}>
            <Route path="/college"          element={<CollegeDashboard />} />
            <Route path="/college/students" element={<CollegeStudents />} />
            <Route path="/college/teachers" element={<CollegeTeachers />} />

            {/* LITERALS before PARAMS */}
            <Route path="/college/departments"     element={<DepartmentList />} />
            <Route path="/college/departments/new" element={<DepartmentCreate />} />
            <Route path="/college/departments/:id" element={<DepartmentDetail />} />
            <Route path="/college/programs/:id"    element={<ProgramDetail />} />
            <Route path="/college/batches/:id"     element={<BatchDetail />} />
          </Route>

          {/* Admin only */}
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin"               element={<AdminDashboard />} />
            <Route path="/admin/quizzes"       element={<QuizManager />} />
            <Route path="/admin/questions"     element={<QuestionManager />} />
            <Route path="/admin/users"         element={<UserManager />} />
            <Route path="/admin/notifications" element={<AdminNotificationsHub />} />
            <Route path="/admin/colleges"      element={<AdminColleges />} />
            <Route path="/admin/classes"       element={<AdminClasses />} />
            <Route path="/admin/subjects"      element={<AdminSubjects />} />

            {/* v12 NEW — LITERAL before any param routes */}
            <Route path="/admin/question-reports" element={<AdminQuestionReports />} />
          </Route>

          <Route path="*" element={<NotFound />} />

        </Route>

      </Routes>
    </Suspense>
  );
}