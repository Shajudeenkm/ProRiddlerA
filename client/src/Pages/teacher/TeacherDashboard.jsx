// client/src/Pages/teacher/TeacherDashboard.jsx

import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FiUsers, FiClipboard, FiLink, FiUserCheck,
  FiClock, FiCheck, FiX, FiArrowRight,
  FiPlus, FiBarChart2, FiBookOpen, FiShield,
  FiLayers, FiCode, FiUserPlus, FiFileText, FiZap,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { teacherService }    from '@/services/teacherService';
import { assignmentService } from '@/services/assignmentService';
import { classGroupService } from '@/services/classGroupService';
import { useAuth } from '@/store/AuthContext';
import styles from './TeacherDashboard.module.scss';

function timeAgo(date) {
  if (!date) return '—';
  const diff  = Date.now() - new Date(date).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  < 1)  return 'just now';
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

function getInitials(name) {
  return (name || '?').split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  show:   (i) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08 } }),
};

export default function TeacherDashboard() {
  const { user }                 = useAuth();
  const navigate                 = useNavigate();

  const [stats, setStats]        = useState(null);
  const [pending, setPending]    = useState([]);
  const [assignments, setAssign] = useState([]);
  const [classes,    setClasses] = useState([]);    // NEW: top classes
  const [loading, setLoading]    = useState(true);
  const [acting, setActing]      = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dashData, pendingData, assignData, classData] = await Promise.all([
        teacherService.getDashboard(),
        teacherService.getStudents({ status: 'pending', limit: 5 }),
        assignmentService.list({ status: 'active', limit: 4 }),
        classGroupService.list({ status: 'active', limit: 3 })   // NEW
          .catch(() => ({ classes: [] })),                       // silent fail
      ]);
      setStats(dashData.stats);
      setPending(pendingData.relationships || []);
      setAssign(assignData.assignments     || []);
      setClasses(classData.classes         || []);
    } catch {
      toast.error('Could not load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleApprove = async (rel) => {
    setActing(rel._id);
    try {
      await teacherService.approveStudent(rel._id);
      toast.success(`${rel.student?.name} approved!`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not approve');
    } finally {
      setActing(null);
    }
  };

  const handleReject = async (rel) => {
    setActing(rel._id);
    try {
      await teacherService.rejectStudent(rel._id);
      toast.success('Request rejected');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not reject');
    } finally {
      setActing(null);
    }
  };

  // ── Stat cards config ───────────────────────────
  const statCards = stats
    ? [
        {
          icon:    <FiUsers />,
          value:   stats.totalStudents,
          label:   'Active Students',
          accent:  '#08135c',
          link:    '/teacher/students',
        },
        {
          icon:    <FiClock />,
          value:   stats.pendingRequests,
          label:   'Pending Requests',
          accent:  '#f2b115',
          link:    '/teacher/students?tab=pending',
          alert:   stats.pendingRequests > 0,
        },
        {
          icon:    <FiClipboard />,
          value:   stats.totalAssignments,
          label:   'Total Assignments',
          accent:  '#e41a2b',
          link:    '/teacher/assignments',
        },
        {
          icon:    <FiBarChart2 />,
          value:   stats.totalAttempts,
          label:   'Completed Attempts',
          accent:  '#28a745',
          link:    '/teacher/assignments',
        },
      ]
    : [];

  // ── Quick action cards ──────────────────────────
  const quickActions = [
    {
      icon:  <FiLink />,
      title: 'Invite Students',
      desc:  'Share your 5-digit code or link',
      to:    '/teacher/invite',
      color: 'navy',
    },
    {
      icon:  <FiPlus />,
      title: 'New Assignment',
      desc:  'Create and send a quiz to your class',
      to:    '/teacher/assignments/new',
      color: 'red',
    },
    {
      icon:  <FiLayers />,
      title: 'New Class',
      desc:  'Organize students into a class group',
      to:    '/teacher/classes/new',
      color: 'yellow',
    },
    {
      icon:  <FiBookOpen />,
      title: 'View Results',
      desc:  'See marks and performance analytics',
      to:    '/teacher/assignments',
      color: 'green',
    },
  ];

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loaderWrap}>
          <div className={styles.spinner} />
          <span>Loading dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Page header ──────────────────────────── */}
        <div className={styles.pageHeader}>
          <div className={styles.headerLeft}>
            <div className={styles.shieldIcon}><FiShield /></div>
            <div>
              <h1 className={styles.title}>
                Teacher <span>Dashboard</span>
              </h1>
              <p className={styles.subtitle}>
                Welcome back, <strong>{user?.name}</strong>
              </p>
            </div>
          </div>

          <Link to="/teacher/invite" className={styles.inviteShortcut}>
            <FiLink size={14} />
            My Invite Code
          </Link>
        </div>

        {/* ── Stat cards ───────────────────────────── */}
        <div className={styles.statsGrid}>
          {statCards.map((card, i) => (
            <motion.div
              key={card.label}
              className={`${styles.statCard} ${card.alert ? styles.statAlert : ''}`}
              style={{ '--accent': card.accent }}
              custom={i}
              initial="hidden"
              animate="show"
              variants={cardVariants}
              onClick={() => navigate(card.link)}
            >
              <div
                className={styles.statIcon}
                style={{ background: card.accent }}
              >
                {card.icon}
              </div>
              <div className={styles.statInfo}>
                <div className={styles.statValue}>{card.value ?? '—'}</div>
                <div className={styles.statLabel}>{card.label}</div>
              </div>
              {card.alert && <div className={styles.alertDot} />}
            </motion.div>
          ))}
        </div>

        {/* ── My Classes (NEW Milestone 2.5) ─────────── */}
        <motion.div
          className={styles.section}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.30 }}
        >
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <FiLayers size={16} />
              My Classes
              {classes.length > 0 && (
                <span className={styles.countBadge}>{classes.length}</span>
              )}
            </h2>
            <Link to="/teacher/classes" className={styles.viewAll}>
              View all <FiArrowRight size={13} />
            </Link>
          </div>

          {classes.length === 0 ? (
            <div className={styles.emptyState}>
              <span>🏫</span>
              <p>No classes yet</p>
              <Link to="/teacher/classes/new" className={styles.createLink}>
                Create your first class →
              </Link>
            </div>
          ) : (
            <div className={styles.classGrid}>
              {classes.map((cls) => (
                <div key={cls._id} className={styles.classCard}>
                  <div className={styles.classHead}>
                    <div className={styles.classIconBox}>
                      <FiLayers size={16} />
                    </div>
                    <div className={styles.classMeta}>
                      <strong className={styles.className}>
                        {cls.name}
                      </strong>
                      {cls.semester && (
                        <span className={styles.classSem}>
                          {cls.semester}
                          {cls.academicYear && ` · ${cls.academicYear}`}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className={styles.classStats}>
                    <span><FiUsers size={11} /> {cls.studentCount || 0} students</span>
                    <code className={styles.classCode}>
                      <FiCode size={10} /> {cls.code}
                    </code>
                  </div>

                  <div className={styles.classActions}>
                    <Link
                      to={`/teacher/classes/${cls._id}`}
                      className={styles.classOpenBtn}
                    >
                      Open Class <FiArrowRight size={11} />
                    </Link>
                    <Link
                      to={`/teacher/assignments/new`}
                      className={styles.classQuickBtn}
                      title="Create assignment for this class"
                    >
                      <FiFileText size={13} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>

        {/* ── Two-column layout ─────────────────────── */}
        <div className={styles.twoCol}>

          {/* Pending requests */}
          <motion.div
            className={styles.section}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
          >
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <FiClock size={16} />
                Pending Requests
                {pending.length > 0 && (
                  <span className={styles.countBadge}>{pending.length}</span>
                )}
              </h2>
              <Link to="/teacher/students" className={styles.viewAll}>
                View all <FiArrowRight size={13} />
              </Link>
            </div>

            {pending.length === 0 ? (
              <div className={styles.emptyState}>
                <span>📬</span>
                <p>No pending requests</p>
              </div>
            ) : (
              <div className={styles.requestList}>
                {pending.map((rel) => (
                  <div key={rel._id} className={styles.requestRow}>
                    <div className={styles.requestAvatar}>
                      {rel.student?.avatarUrl
                        ? <img src={rel.student.avatarUrl} alt="" />
                        : getInitials(rel.student?.name)
                      }
                    </div>
                    <div className={styles.requestInfo}>
                      <span className={styles.requestName}>
                        {rel.student?.name}
                      </span>
                      <span className={styles.requestTime}>
                        {timeAgo(rel.requestedAt)}
                      </span>
                    </div>
                    <div className={styles.requestActions}>
                      <button
                        className={styles.approveBtn}
                        onClick={() => handleApprove(rel)}
                        disabled={acting === rel._id}
                        title="Approve"
                      >
                        <FiCheck />
                      </button>
                      <button
                        className={styles.rejectBtn}
                        onClick={() => handleReject(rel)}
                        disabled={acting === rel._id}
                        title="Reject"
                      >
                        <FiX />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          {/* Active assignments */}
          <motion.div
            className={styles.section}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 }}
          >
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <FiClipboard size={16} />
                Active Assignments
              </h2>
              <Link to="/teacher/assignments" className={styles.viewAll}>
                View all <FiArrowRight size={13} />
              </Link>
            </div>

            {assignments.length === 0 ? (
              <div className={styles.emptyState}>
                <span>📋</span>
                <p>No active assignments</p>
                <Link to="/teacher/assignments/new" className={styles.createLink}>
                  Create one →
                </Link>
              </div>
            ) : (
              <div className={styles.assignList}>
                {assignments.map((a) => (
                  <Link
                    key={a._id}
                    to={`/teacher/assignments/${a._id}`}
                    className={styles.assignRow}
                  >
                    <div className={styles.assignIcon}>
                      <FiClipboard />
                    </div>
                    <div className={styles.assignInfo}>
                      <span className={styles.assignTitle}>{a.title}</span>
                      <span className={styles.assignMeta}>
                        {a.quiz?.displayName} · Level {a.level}
                        {a.closesAt && (
                          <> · closes {timeAgo(a.closesAt)}</>
                        )}
                      </span>
                    </div>
                    <div className={styles.assignStats}>
                      <span className={styles.assignAttempts}>
                        {a.totalAttempted}/{a.totalAssigned}
                      </span>
                      <span className={styles.assignAttemptsLabel}>done</span>
                    </div>
                    <FiArrowRight
                      size={14}
                      className={styles.assignArrow}
                    />
                  </Link>
                ))}
              </div>
            )}
          </motion.div>

        </div>

        {/* ── Quick actions ─────────────────────────── */}
        <motion.div
          className={styles.actionsSection}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55 }}
        >
          <h2 className={styles.actionsTitle}>
            <FiZap size={16} /> Quick Actions
          </h2>
          <div className={styles.actionsGrid}>
            {quickActions.map((action, i) => (
              <motion.div
                key={action.title}
                custom={i}
                initial="hidden"
                animate="show"
                variants={cardVariants}
              >
                <Link
                  to={action.to}
                  className={`${styles.actionCard} ${styles[`action_${action.color}`]}`}
                >
                  <div className={styles.actionIcon}>{action.icon}</div>
                  <div className={styles.actionText}>
                    <strong>{action.title}</strong>
                    <p>{action.desc}</p>
                  </div>
                  <FiArrowRight className={styles.actionArrow} />
                </Link>
              </motion.div>
            ))}
          </div>
        </motion.div>

      </div>
    </div>
  );
}