// \client\src\Pages\student\StudentAssignments.jsx

import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiClipboard, FiClock, FiCheck, FiLock,
  FiPlay, FiEye, FiChevronRight, FiUsers,
  FiAward, FiRefreshCw,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { assignmentService } from '@/services/assignmentService';
import { questionService }   from '@/services/questionService';
import { scoreService }      from '@/services/scoreService';
import { useAuth }           from '@/store/AuthContext';
import styles                from './StudentAssignments.module.scss';

function formatDeadline(date) {
  if (!date) return null;
  const d       = new Date(date);
  const now     = new Date();
  const diffMs  = d - now;
  const diffHrs = Math.floor(diffMs / 3600000);
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMs < 0)       return { label: 'Closed',           urgent: false };
  if (diffMin < 60)     return { label: `${diffMin}m left`,  urgent: true  };
  if (diffHrs < 24)     return { label: `${diffHrs}h left`,  urgent: true  };
  return {
    label: d.toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    }),
    urgent: false,
  };
}

function TierBadge({ tier }) {
  if (!tier) return null;
  const map = {
    perfect: { label: '⭐ Perfect', cls: styles.tierPerfect },
    pass:    { label: '✓ Passed',  cls: styles.tierPass    },
    fail:    { label: '✗ Failed',  cls: styles.tierFail    },
  };
  const b = map[tier];
  if (!b) return null;
  return <span className={`${styles.tier} ${b.cls}`}>{b.label}</span>;
}

export default function StudentAssignments() {
  const { user }                 = useAuth();
  const navigate                 = useNavigate();

  const [assignments, setAssign] = useState([]);
  const [loading, setLoading]    = useState(true);
  const [starting, setStarting]  = useState(null); // assignment._id being started

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await assignmentService.getMine();
      setAssign(data.assignments || []);
    } catch {
      toast.error('Could not load assignments');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // ─── Start assignment quiz ─────────────────────────
  const handleStart = async (assignment) => {
    if (!assignment.canAttempt) return;
    setStarting(assignment._id);
    try {
      // Start a session for this assignment's quiz+level
      const session = await questionService.startSession(
        assignment.quiz?.language,
        assignment.level
      );

      // Navigate to quiz with assignment context
      navigate(
        `/quiz/${assignment.quiz?.language}/${assignment.level}`,
        {
          state: {
            sessionId:    session.sessionId,
            assignmentId: assignment._id,
          },
        }
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not start assignment');
    } finally {
      setStarting(null);
    }
  };

  // Group assignments: active (canAttempt) / pending / completed
  const active    = assignments.filter((a) => a.canAttempt);
  const pending   = assignments.filter((a) => !a.canAttempt && a.studentStatus !== 'completed');
  const completed = assignments.filter((a) => a.studentStatus === 'completed');

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loaderWrap}>
          <div className={styles.spinner} />
          <span>Loading assignments...</span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Header ────────────────────────────────── */}
        <div className={styles.header}>
          <div>
            <h1 className={styles.title}>
              My <span>Assignments</span>
            </h1>
            <p className={styles.subtitle}>
              Quizzes assigned by your teachers.
            </p>
          </div>
          <button
            className={styles.refreshBtn}
            onClick={load}
            title="Refresh"
          >
            <FiRefreshCw size={15} />
          </button>
        </div>

        {/* ── Empty ─────────────────────────────────── */}
        {assignments.length === 0 && (
          <motion.div
            className={styles.emptyCard}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <span className={styles.emptyIcon}>📋</span>
            <h3>No assignments yet</h3>
            <p>
              Join a teacher's class to receive assignments.
            </p>
            <Link to="/profile" className={styles.joinLink}>
              <FiUsers size={14} /> Find a teacher
            </Link>
          </motion.div>
        )}

        {/* ── Available to attempt ───────────────────── */}
        {active.length > 0 && (
          <Section title="Available Now" icon={<FiPlay />} accent="red">
            {active.map((a, i) => (
              <AssignmentCard
                key={a._id}
                assignment={a}
                index={i}
                onStart={handleStart}
                starting={starting}
              />
            ))}
          </Section>
        )}

        {/* ── Pending / In progress ──────────────────── */}
        {pending.length > 0 && (
          <Section title="Upcoming / In Progress" icon={<FiClock />} accent="yellow">
            {pending.map((a, i) => (
              <AssignmentCard
                key={a._id}
                assignment={a}
                index={i}
                onStart={handleStart}
                starting={starting}
              />
            ))}
          </Section>
        )}

        {/* ── Completed ──────────────────────────────── */}
        {completed.length > 0 && (
          <Section title="Completed" icon={<FiCheck />} accent="green">
            {completed.map((a, i) => (
              <AssignmentCard
                key={a._id}
                assignment={a}
                index={i}
                onStart={handleStart}
                starting={starting}
              />
            ))}
          </Section>
        )}
      </div>
    </div>
  );
}

/* ─── Section wrapper ────────────────────────────────── */
function Section({ title, icon, accent, children }) {
  const accentMap = {
    red:    v => v.$color_primary,
    yellow: '#f2b115',
    green:  '#28a745',
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <span
          className={styles.sectionIcon}
          style={{
            color: accent === 'red' ? '#e41a2b'
                 : accent === 'yellow' ? '#f2b115' : '#28a745',
          }}
        >
          {icon}
        </span>
        <h2 className={styles.sectionTitle}>{title}</h2>
      </div>
      <div className={styles.cardGrid}>{children}</div>
    </div>
  );
}

/* ─── Assignment card ────────────────────────────────── */
function AssignmentCard({ assignment: a, index, onStart, starting }) {
  const deadline    = formatDeadline(a.closesAt);
  const isStarting  = starting === a._id;
  const myAttempt   = a.myAttempt;
  const score       = myAttempt?.scoreSnapshot;

  return (
    <motion.div
      className={`${styles.card} ${a.canAttempt ? styles.cardAvailable : ''}`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
    >
      {/* Card top */}
      <div className={styles.cardTop}>
        <div className={styles.cardIcon}>
          <FiClipboard />
        </div>
        <div className={styles.cardMeta}>
          <span className={styles.teacherName}>
            {a.teacher?.name || 'Teacher'}
          </span>
          <span className={styles.quizInfo}>
            {a.quiz?.displayName} · Level {a.level}
          </span>
        </div>

        {/* Deadline */}
        {deadline && (
          <span className={`${styles.deadline} ${deadline.urgent ? styles.deadlineUrgent : ''}`}>
            <FiClock size={11} />
            {deadline.label}
          </span>
        )}
      </div>

      {/* Title */}
      <h3 className={styles.cardTitle}>{a.title}</h3>

      {/* Stats row */}
      <div className={styles.cardStats}>
        <div className={styles.stat}>
          <FiClipboard size={12} />
          <span>{a.questionCount} questions</span>
        </div>
        <div className={styles.stat}>
          <FiAward size={12} />
          <span>Pass: {a.passingScorePct}%</span>
        </div>
        {a.allowReAttempt && (
          <div className={styles.stat}>
            <FiRefreshCw size={12} />
            <span>Re-attempts allowed</span>
          </div>
        )}
      </div>

      {/* Score (if completed) */}
      {score && (
        <div className={styles.scoreRow}>
          <div className={styles.scorePct}>
            <span className={styles.scorePctNum}>{score.percentage}%</span>
            <div className={styles.scorePctBar}>
              <div
                className={styles.scorePctFill}
                style={{ width: `${score.percentage}%` }}
              />
            </div>
          </div>
          <TierBadge tier={score.tier} />
        </div>
      )}

      {/* CTA */}
      <div className={styles.cardFooter}>
        {a.canAttempt ? (
          <button
            className={styles.startBtn}
            onClick={() => onStart(a)}
            disabled={isStarting}
          >
            {isStarting ? (
              <><div className={styles.btnSpinner} /> Starting...</>
            ) : myAttempt?.reAttemptPermitted ? (
              <><FiRefreshCw size={14} /> Re-attempt</>
            ) : (
              <><FiPlay size={14} /> Start Quiz</>
            )}
          </button>
        ) : a.studentStatus === 'completed' ? (
          <div className={styles.completedRow}>
            <span className={styles.completedLabel}>
              <FiCheck size={13} /> Completed
            </span>
            <span className={styles.score}>
              {score?.score}/{score?.maxScore} pts
            </span>
          </div>
        ) : a.studentStatus === 'in_progress' ? (
          <button
            className={styles.resumeBtn}
            onClick={() => onStart(a)}
            disabled={isStarting}
          >
            <FiPlay size={14} /> Resume
          </button>
        ) : (
          <div className={styles.lockedRow}>
            <FiLock size={13} />
            <span>
              {!a.isOpen
                ? a.closesAt && new Date(a.closesAt) < new Date()
                  ? 'Assignment closed'
                  : 'Not open yet'
                : 'Completed'}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
}