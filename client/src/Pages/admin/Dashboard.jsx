// client/src/Pages/admin/Dashboard.jsx

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FiUsers, FiBookOpen, FiHelpCircle, FiAward,
  FiArrowRight, FiShield, FiBell, FiHome, FiLayers,
  FiCheckCircle, FiClock, FiGrid, FiAlertCircle,
  FiFileText, FiTrendingUp,
} from 'react-icons/fi';
import { useAuth }         from '@/store/AuthContext';
import { adminService }    from '@/services/adminService';
import { quizService }     from '@/services/quizService';
import { collegeService }  from '@/services/collegeService';
import { subjectService }  from '@/services/subjectService';
import styles from './Dashboard.module.scss';

// ─── Animation variants ──────────────────────────────────────
const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  show:   (i) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.05, duration: 0.32 },
  }),
};

// ═══════════════════════════════════════════════════
//  STAT CARD — fully clickable
// ═══════════════════════════════════════════════════
function StatCard({ icon: Icon, label, value, sub, color, to, badge, index }) {
  const navigate = useNavigate();
  const clickable = Boolean(to);

  return (
    <motion.div
      className={`${styles.statCard} ${clickable ? styles.statCardClickable : ''}`}
      style={{ '--accent': color }}
      variants={cardVariants}
      initial="hidden"
      animate="show"
      custom={index}
      onClick={clickable ? () => navigate(to) : undefined}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={clickable ? (e) => e.key === 'Enter' && navigate(to) : undefined}
    >
      <div className={styles.statIcon} style={{ background: color }}>
        <Icon />
      </div>
      <div className={styles.statInfo}>
        <span className={styles.statValueRow}>
          <span className={styles.statValue}>
            {value === null || value === undefined ? '—' : value}
          </span>
          {badge != null && badge > 0 && (
            <span className={styles.statBadge}>{badge}</span>
          )}
        </span>
        <span className={styles.statLabel}>{label}</span>
        {sub && <span className={styles.statSub}>{sub}</span>}
      </div>
      {clickable && <FiArrowRight className={styles.statArrow} />}
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════
//  ACTION CARD
// ═══════════════════════════════════════════════════
function ActionCard({ icon: Icon, title, description, to, color, badge, index }) {
  const navigate = useNavigate();
  return (
    <motion.div
      className={styles.actionCard}
      style={{ '--accent': color }}
      variants={cardVariants}
      initial="hidden"
      animate="show"
      custom={index}
      onClick={() => navigate(to)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && navigate(to)}
    >
      <div className={styles.actionIcon} style={{ background: color }}>
        <Icon />
      </div>
      <div className={styles.actionInfo}>
        <div className={styles.actionTitleRow}>
          <h3 className={styles.actionTitle}>{title}</h3>
          {badge != null && badge > 0 && (
            <span className={styles.actionBadge}>{badge}</span>
          )}
        </div>
        <p className={styles.actionDesc}>{description}</p>
      </div>
      <FiArrowRight className={styles.actionArrow} />
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════
//  ATTENTION ROW — shows for each pending item type
// ═══════════════════════════════════════════════════
function AttentionRow({ icon: Icon, label, count, to, color }) {
  const navigate = useNavigate();
  return (
    <button
      className={styles.attentionRow}
      style={{ '--accent': color }}
      onClick={() => navigate(to)}
    >
      <span className={styles.attentionDot} style={{ background: color }} />
      <Icon className={styles.attentionIcon} />
      <span className={styles.attentionText}>
        <strong>{count}</strong> {label}
      </span>
      <FiArrowRight className={styles.attentionArrow} />
    </button>
  );
}

// ═══════════════════════════════════════════════════
//  MAIN DASHBOARD
// ═══════════════════════════════════════════════════
export default function Dashboard() {
  const { user } = useAuth();

  const [stats, setStats] = useState({
    users:              null,
    quizzes:            null,
    questions:          null,
    attempts:           null,
    colleges:           null,
    verifiedColleges:   null,
    pendingColleges:    null,
    totalSubjects:      null,
    pendingSubjects:    null,
    approvedSubjects:   null,
  });
  const [reportStats, setReportStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingReports, setLoadingReports] = useState(true);

  useEffect(() => {
    async function loadStats() {
      setLoadingStats(true);
      try {
        const [
          usersData, quizzesData, collegesData,
          verifiedData, subjectsAll, subjectsPending,
        ] = await Promise.all([
          adminService.listUsers({ page: 1, limit: 1 }).catch(() => null),
          quizService.list().catch(() => null),
          collegeService.list({ limit: 1 }).catch(() => null),
          collegeService.list({ verified: true, limit: 1 }).catch(() => null),
          subjectService.listSubjects({ limit: 1 }).catch(() => null),
          subjectService.listSubjects({ isApproved: false, limit: 1 }).catch(() => null),
        ]);

        const totalUsers = usersData?.pagination?.total ?? 0;

        const quizzes        = quizzesData?.quizzes ?? [];
        const totalQuizzes   = quizzes.length;
        const totalQuestions = quizzes.reduce((acc, q) => acc + (q.totalQuestions ?? 0), 0);
        const totalAttempts  = quizzes.reduce((acc, q) => acc + (q.totalAttempts  ?? 0), 0);

        const totalColleges    = collegesData?.pagination?.total ?? null;
        const verifiedColleges = verifiedData?.pagination?.total ?? null;
        const pendingColleges  = totalColleges !== null && verifiedColleges !== null
          ? totalColleges - verifiedColleges
          : null;

        const totalSubjects    = subjectsAll?.pagination?.total     ?? null;
        const pendingSubjects  = subjectsPending?.pagination?.total ?? null;
        const approvedSubjects = totalSubjects !== null && pendingSubjects !== null
          ? totalSubjects - pendingSubjects
          : null;

        setStats({
          users:            totalUsers,
          quizzes:          totalQuizzes,
          questions:        totalQuestions,
          attempts:         totalAttempts,
          colleges:         totalColleges,
          verifiedColleges,
          pendingColleges,
          totalSubjects,
          pendingSubjects,
          approvedSubjects,
        });
      } catch {
        // silent
      } finally {
        setLoadingStats(false);
      }
    }

    async function loadReportStats() {
      setLoadingReports(true);
      try {
        const data = await adminService.getReportStats();
        setReportStats(data);
      } catch {
        // silent
      } finally {
        setLoadingReports(false);
      }
    }

    loadStats();
    loadReportStats();
  }, []);

  const fmt = (val) => loadingStats ? '…' : (val ?? '—');

  // ── Items that need admin attention ───────────────────
  const attentionItems = [];
  if (!loadingStats && stats.pendingColleges > 0) {
    attentionItems.push({
      icon:  FiHome,
      label: stats.pendingColleges === 1
        ? 'college awaiting verification'
        : 'colleges awaiting verification',
      count: stats.pendingColleges,
      to:    '/admin/colleges',
      color: '#dc3545',
    });
  }
  if (!loadingStats && stats.pendingSubjects > 0) {
    attentionItems.push({
      icon:  FiGrid,
      label: stats.pendingSubjects === 1
        ? 'subject pending approval'
        : 'subjects pending approval',
      count: stats.pendingSubjects,
      to:    '/admin/subjects',
      color: '#f59e0b',
    });
  }
  // Pending question reports (fetched separately)
  if (!loadingStats && reportStats?.pendingCount > 0) {
    attentionItems.push({
      icon:  FiFileText,
      label: reportStats.pendingCount === 1
        ? 'question report pending'
        : 'question reports pending',
      count: reportStats.pendingCount,
      to:    '/admin/question-reports',
      color: '#ec4899',
    });
  }

  return (
    <div className={styles.page}>

      {/* ══════════════════════════════════════════
          PAGE HEADER
      ══════════════════════════════════════════ */}
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>
            Admin <span>Dashboard</span>
          </h1>
          <p className={styles.subtitle}>
            Welcome back, <strong>{user?.name ?? 'Admin'}</strong>.
            Full platform access — manage everything.
          </p>
        </div>
        <div className={styles.shieldWrap}>
          <FiShield className={styles.shieldIcon} />
          <span className={styles.shieldLabel}>Platform Admin</span>
        </div>
      </div>

      {/* ══════════════════════════════════════════
          ATTENTION STRIP (only if needed)
      ══════════════════════════════════════════ */}
      {attentionItems.length > 0 && (
        <motion.section
          className={styles.attentionSection}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className={styles.attentionHeader}>
            <FiAlertCircle className={styles.attentionHeaderIcon} />
            <h2>Needs Attention</h2>
          </div>
          <div className={styles.attentionList}>
            {attentionItems.map((item, i) => (
              <AttentionRow key={i} {...item} />
            ))}
          </div>
        </motion.section>
      )}

      {/* ══════════════════════════════════════════
          PLATFORM OVERVIEW (clickable stats)
      ══════════════════════════════════════════ */}
      <h2 className={styles.sectionTitle}>Platform Overview</h2>

      <section className={styles.statsGrid}>
        <StatCard
          icon={FiUsers}
          label="Total Users"
          value={fmt(stats.users)}
          color="#08135c"
          to="/admin/users"
          index={0}
        />
        <StatCard
          icon={FiBookOpen}
          label="Active Quizzes"
          value={fmt(stats.quizzes)}
          color="#e41a2b"
          to="/admin/quizzes"
          index={1}
        />
        <StatCard
          icon={FiHelpCircle}
          label="Questions"
          value={fmt(stats.questions)}
          color="#f2b115"
          to="/admin/questions"
          index={2}
        />
        <StatCard
          icon={FiAward}
          label="Total Attempts"
          value={fmt(stats.attempts)}
          sub="across all quizzes"
          color="#28a745"
          index={3}
        />
        <StatCard
          icon={FiGrid}
          label="Total Subjects"
          value={fmt(stats.totalSubjects)}
          sub={
            !loadingStats && stats.approvedSubjects !== null
              ? `${stats.approvedSubjects} approved`
              : undefined
          }
          color="#0ea5e9"
          to="/admin/subjects"
          badge={stats.pendingSubjects}
          index={4}
        />
        <StatCard
          icon={FiHome}
          label="Colleges"
          value={fmt(stats.colleges)}
          sub={
            !loadingStats && stats.verifiedColleges !== null
              ? `${stats.verifiedColleges} verified · ${stats.pendingColleges} pending`
              : undefined
          }
          color="#7c3aed"
          to="/admin/colleges"
          index={5}
        />
        <StatCard
          icon={FiCheckCircle}
          label="Verified Colleges"
          value={fmt(stats.verifiedColleges)}
          color="#0891b2"
          to="/admin/colleges"
          index={6}
        />
        <StatCard
          icon={FiClock}
          label="Pending Verification"
          value={fmt(stats.pendingColleges)}
          color={stats.pendingColleges > 0 ? '#dc3545' : '#d97706'}
          to="/admin/colleges"
          badge={stats.pendingColleges}
          index={7}
        />
      </section>

      {/* ══════════════════════════════════════════
          CONTENT MANAGEMENT
      ══════════════════════════════════════════ */}
      <h2 className={styles.sectionTitle}>Content Management</h2>

      <section className={styles.actionsGrid}>
        <ActionCard
          icon={FiUsers}
          title="User Management"
          description="View all users, change roles, activate/deactivate accounts, unlock locked users, send email changes."
          to="/admin/users"
          color="#08135c"
          index={0}
        />
        <ActionCard
          icon={FiBookOpen}
          title="Quiz Manager"
          description="Create, edit, publish language quizzes. Configure levels, durations, scoring, and visibility."
          to="/admin/quizzes"
          color="#e41a2b"
          index={1}
        />
        <ActionCard
          icon={FiHelpCircle}
          title="Question Manager"
          description="Add questions manually or with AI. Detect duplicates, approve teacher submissions, add Malayalam translations."
          to="/admin/questions"
          color="#f2b115"
          index={2}
        />
      </section>

      {/* ══════════════════════════════════════════
          ACADEMIC STRUCTURE
      ══════════════════════════════════════════ */}
      <h2 className={styles.sectionTitle}>Academic Structure</h2>

      <section className={styles.actionsGrid}>
        <ActionCard
          icon={FiGrid}
          title="Subject Management"
          description="Create and approve subjects: Programming, Interview Prep, PSC Kerala, GK. Manage bilingual subjects (EN/ML)."
          to="/admin/subjects"
          color="#0ea5e9"
          badge={stats.pendingSubjects}
          index={0}
        />
        <ActionCard
          icon={FiHome}
          title="College Manager"
          description="View, verify, create, and manage colleges. Approve pending verification requests. Manage college admins."
          to="/admin/colleges"
          color="#7c3aed"
          badge={stats.pendingColleges}
          index={1}
        />
        <ActionCard
          icon={FiLayers}
          title="Class Overview"
          description="Browse all class groups platform-wide. Filter by college, teacher, or status. View class analytics."
          to="/admin/classes"
          color="#0891b2"
          index={2}
        />
        <ActionCard
          icon={FiLayers}
          title="Departments & Programs"
          description="Manage departments, programs, batches, and student promotions. Full academic hierarchy access."
          to="/college/departments"
          color="#10b981"
          index={3}
        />
      </section>

      {/* ══════════════════════════════════════════
          PLATFORM OPERATIONS
      ══════════════════════════════════════════ */}
      <h2 className={styles.sectionTitle}>Platform Operations</h2>

      <section className={styles.actionsGrid}>
        <ActionCard
          icon={FiBell}
          title="Notifications Hub"
          description="Send broadcasts to all users, specific roles, colleges, classes, or individual users. View broadcast history."
          to="/admin/notifications"
          color="#8b5cf6"
          index={0}
        />
        <ActionCard
          icon={FiFileText}
          title="Question Reports"
          description="Review and resolve question reports submitted by users. Track wrong answers, typos, outdated content, and more."
          to="/admin/question-reports"
          color="#ec4899"
          badge={reportStats?.pendingCount}
          index={1}
        />
        <ActionCard
          icon={FiFileText}
          title="Assignment Overview"
          description="View all assignments platform-wide across teachers. Monitor active assignments and student progress."
          to="/teacher/assignments"
          color="#ec4899"
          index={2}
        />
        <ActionCard
          icon={FiTrendingUp}
          title="Leaderboards"
          description="View overall leaderboard, language-specific rankings, and college vs college performance."
          to="/leaderboard"
          color="#f59e0b"
          index={3}
        />
      </section>

    </div>
  );
}