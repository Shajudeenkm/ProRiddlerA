// \client\src\Pages\teacher\AssignmentDetail.jsx

import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft, FiDownload, FiRefreshCw,
  FiCheck, FiX, FiClock, FiAward,
  FiUsers, FiPercent, FiFileText,
  FiUnlock, FiShare2, FiCopy,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { assignmentService } from '@/services/assignmentService';
import { useAuth }           from '@/store/AuthContext';
import ConfirmModal          from '@/Components/ConfirmModal/ConfirmModal';
import styles                from './AssignmentDetail.module.scss';

const APP_URL = import.meta.env.VITE_APP_URL || 'http://localhost:5173';

function formatTime(sec) {
  if (!sec && sec !== 0) return '—';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

function formatDate(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function getInitials(name) {
  return (name || '?').split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

function TierBadge({ tier }) {
  if (!tier) return <span className={styles.tierNone}>—</span>;
  const map = {
    perfect: styles.tierPerfect,
    pass:    styles.tierPass,
    fail:    styles.tierFail,
  };
  return (
    <span className={`${styles.tier} ${map[tier] || ''}`}>
      {tier === 'perfect' ? '⭐ Perfect' : tier === 'pass' ? '✓ Pass' : '✗ Fail'}
    </span>
  );
}

function StatusBadge({ status }) {
  const map = {
    completed:   { label: 'Completed',   cls: styles.statusCompleted  },
    in_progress: { label: 'In Progress', cls: styles.statusProgress   },
    not_started: { label: 'Not Started', cls: styles.statusNotStarted },
  };
  const b = map[status] || { label: status, cls: '' };
  return <span className={`${styles.statusBadge} ${b.cls}`}>{b.label}</span>;
}

export default function AssignmentDetail() {
  const { id }                     = useParams();
  const { user }                   = useAuth();
  const navigate                   = useNavigate();

  const [data, setData]            = useState(null);
  const [loading, setLoading]      = useState(true);
  const [search, setSearch]        = useState('');
  const [sortBy, setSortBy]        = useState('pct_desc');

  // Confirm modal (for re-attempt)
  const [confirmOpen, setConfirm]  = useState(false);
  const [targetStudent, setTarget] = useState(null);
  const [permitting, setPermit]    = useState(false);

  // Share
  const [copied, setCopied]        = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await assignmentService.getResults(id);
      setData(res);
    } catch (err) {
      toast.error('Could not load assignment results');
      if (err.response?.status === 403) navigate('/teacher/assignments');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { load(); }, [load]);

  // ─── Export ───────────────────────────────────────
  const downloadPdf = () => {
    assignmentService.exportPdf(id);
  };

  const downloadExcel = () => {
    assignmentService.exportExcel(id);
  };

  // ─── Share ────────────────────────────────────────
  const handleShare = async () => {
    try {
      const res = await assignmentService.toggleShare(id);
      if (res.shareEnabled) {
        const link = `${APP_URL}/assignments/join/${res.shareToken}`;
        await navigator.clipboard.writeText(link);
        setCopied(true);
        toast.success('Share link enabled & copied!');
        setTimeout(() => setCopied(false), 3000);
      } else {
        toast.success('Share link disabled.');
      }
      load();
    } catch {
      toast.error('Could not update share link');
    }
  };

  // ─── Permit re-attempt ────────────────────────────
  const openPermit = (result) => {
    setTarget(result);
    setConfirm(true);
  };

  const handlePermit = async () => {
    if (!targetStudent) return;
    setPermit(true);
    try {
      await assignmentService.permitReAttempt(id, targetStudent.student._id);
      toast.success(`Re-attempt permitted for ${targetStudent.student.name}`);
      setConfirm(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not permit re-attempt');
    } finally {
      setPermit(false);
    }
  };

  // ─── Filter + sort ────────────────────────────────
  const filtered = (data?.results || [])
    .filter((r) => {
      if (!search) return true;
      const name  = r.student?.name?.toLowerCase()  || '';
      const email = r.student?.email?.toLowerCase() || '';
      return name.includes(search.toLowerCase()) ||
             email.includes(search.toLowerCase());
    })
    .sort((a, b) => {
      if (sortBy === 'pct_desc')  return (b.bestPct ?? -1) - (a.bestPct ?? -1);
      if (sortBy === 'pct_asc')   return (a.bestPct ?? -1) - (b.bestPct ?? -1);
      if (sortBy === 'name_asc')
        return (a.student?.name || '').localeCompare(b.student?.name || '');
      if (sortBy === 'time_asc')
        return (a.timeTakenSec ?? 999999) - (b.timeTakenSec ?? 999999);
      return 0;
    });

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loaderWrap}>
          <div className={styles.spinner} />
          <span>Loading results...</span>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { assignment, summary } = data;

  const summaryStats = [
    {
      icon:  <FiUsers />,
      value: summary.totalAssigned,
      label: 'Assigned',
      color: '#08135c',
    },
    {
      icon:  <FiCheck />,
      value: summary.totalCompleted,
      label: 'Completed',
      color: '#28a745',
    },
    {
      icon:  <FiAward />,
      value: summary.totalPassed,
      label: 'Passed',
      color: '#f2b115',
    },
    {
      icon:  <FiPercent />,
      value: `${summary.avgPct ?? 0}%`,
      label: 'Avg Score',
      color: '#e41a2b',
    },
    {
      icon:  <FiPercent />,
      value: `${summary.passRate ?? 0}%`,
      label: 'Pass Rate',
      color: '#28a745',
    },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Back ──────────────────────────────────── */}
        <Link to="/teacher/assignments" className={styles.back}>
          <FiArrowLeft /> Back to Assignments
        </Link>

        {/* ── Header ────────────────────────────────── */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <h1 className={styles.title}>{assignment.title}</h1>
            <div className={styles.headerMeta}>
              <span className={`${styles.statusPill} ${
                assignment.status === 'active' ? styles.pillActive :
                assignment.status === 'closed' ? styles.pillClosed : styles.pillDraft
              }`}>
                {assignment.status}
              </span>
              <span className={styles.metaText}>
                {assignment.totalPoints} pts · {assignment.passingScorePct}% to pass
              </span>
              {assignment.closesAt && (
                <span className={styles.metaText}>
                  <FiClock size={12} /> {formatDate(assignment.closesAt)}
                </span>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className={styles.headerActions}>
            <button className={styles.refreshBtn} onClick={load} title="Refresh">
              <FiRefreshCw size={15} />
            </button>

            {assignment.status === 'active' && (
              <button
                className={`${styles.actionBtn} ${styles.shareBtn}`}
                onClick={handleShare}
              >
                {copied ? <FiCopy /> : <FiShare2 />}
                {copied ? 'Copied!' : 'Share Link'}
              </button>
            )}

            <button
              className={`${styles.actionBtn} ${styles.pdfBtn}`}
              onClick={downloadPdf}
            >
              <FiFileText size={14} /> PDF
            </button>

            <button
              className={`${styles.actionBtn} ${styles.excelBtn}`}
              onClick={downloadExcel}
            >
              <FiDownload size={14} /> Excel
            </button>
          </div>
        </div>

        {/* ── Summary stats ─────────────────────────── */}
        <div className={styles.summaryGrid}>
          {summaryStats.map((s) => (
            <div
              key={s.label}
              className={styles.summaryCard}
              style={{ '--accent': s.color }}
            >
              <div
                className={styles.summaryIcon}
                style={{ background: s.color }}
              >
                {s.icon}
              </div>
              <div className={styles.summaryInfo}>
                <div className={styles.summaryValue}>{s.value}</div>
                <div className={styles.summaryLabel}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ── Toolbar ───────────────────────────────── */}
        <div className={styles.toolbar}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search student..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className={styles.sortSelect}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="pct_desc">Score: High → Low</option>
            <option value="pct_asc">Score: Low → High</option>
            <option value="name_asc">Name: A → Z</option>
            <option value="time_asc">Time: Fastest</option>
          </select>
          <span className={styles.countLabel}>
            {filtered.length} student{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* ── Results table ─────────────────────────── */}
        <div className={styles.tableCard}>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th>%</th>
                  <th>Correct</th>
                  <th>Hints</th>
                  <th>Time</th>
                  <th>Tier</th>
                  <th>Date</th>
                  {assignment.allowReAttempt && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={assignment.allowReAttempt ? 11 : 10}
                      className={styles.emptyCell}
                    >
                      {search ? 'No students match your search.' : 'No results yet.'}
                    </td>
                  </tr>
                ) : (
                  filtered.map((r, i) => (
                    <motion.tr
                      key={r.student?._id || i}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.03 }}
                      className={
                        r.tier === 'perfect' ? styles.rowPerfect :
                        r.passed === true    ? styles.rowPass    :
                        r.passed === false   ? styles.rowFail    : ''
                      }
                    >
                      {/* Rank */}
                      <td className={styles.rankCell}>
                        {i < 3 && r.status === 'completed'
                          ? ['🥇','🥈','🥉'][i]
                          : i + 1}
                      </td>

                      {/* Student */}
                      <td>
                        <div className={styles.studentCell}>
                          <div className={styles.avatar}>
                            {r.student?.avatarUrl
                              ? <img src={r.student.avatarUrl} alt="" />
                              : getInitials(r.student?.name)
                            }
                          </div>
                          <div>
                            <span className={styles.studentName}>
                              {r.student?.name || '—'}
                            </span>
                            <span className={styles.studentEmail}>
                              {r.student?.email || ''}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Status */}
                      <td><StatusBadge status={r.status} /></td>

                      {/* Score */}
                      <td className={styles.scoreCell}>
                        {r.bestScore != null
                          ? `${r.bestScore}/${r.bestMaxScore}`
                          : '—'}
                      </td>

                      {/* % with bar */}
                      <td>
                        {r.bestPct != null ? (
                          <div className={styles.pctCell}>
                            <span className={styles.pctNum}>{r.bestPct}%</span>
                            <div className={styles.pctBar}>
                              <div
                                className={styles.pctFill}
                                style={{ width: `${r.bestPct}%` }}
                              />
                            </div>
                          </div>
                        ) : '—'}
                      </td>

                      {/* Correct */}
                      <td className={styles.numCell}>
                        {r.correctCount != null
                          ? `${r.correctCount}/${r.totalCount}`
                          : '—'}
                      </td>

                      {/* Hints */}
                      <td className={styles.numCell}>{r.hintsUsed ?? '—'}</td>

                      {/* Time */}
                      <td className={styles.numCell}>
                        {formatTime(r.timeTakenSec)}
                      </td>

                      {/* Tier */}
                      <td><TierBadge tier={r.tier} /></td>

                      {/* Date */}
                      <td className={styles.dateCell}>
                        {r.completedAt
                          ? new Date(r.completedAt).toLocaleDateString('en-IN', {
                              day: '2-digit', month: 'short',
                            })
                          : '—'}
                      </td>

                      {/* Re-attempt action */}
                      {assignment.allowReAttempt && (
                        <td>
                          {r.status === 'completed' && !r.reAttemptPermitted ? (
                            <button
                              className={styles.permitBtn}
                              onClick={() => openPermit(r)}
                              title="Allow re-attempt"
                            >
                              <FiUnlock size={13} /> Allow
                            </button>
                          ) : r.reAttemptPermitted ? (
                            <span className={styles.permittedLabel}>
                              <FiCheck size={12} /> Allowed
                            </span>
                          ) : '—'}
                        </td>
                      )}
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Table footer */}
          <div className={styles.tableFooter}>
            <span className={styles.footerMeta}>
              {summary.totalCompleted} of {summary.totalAssigned} completed ·{' '}
              {summary.totalPassed} passed · avg {summary.avgPct ?? 0}%
            </span>
            <div className={styles.exportRow}>
              <button className={styles.exportBtn} onClick={downloadPdf}>
                <FiFileText size={13} /> Download PDF
              </button>
              <button className={styles.exportBtn} onClick={downloadExcel}>
                <FiDownload size={13} /> Download Excel
              </button>
            </div>
          </div>
        </div>

        {/* ── Assignment info card ───────────────────── */}
        <div className={styles.infoCard}>
          <h3 className={styles.infoTitle}>Assignment Info</h3>
          <div className={styles.infoGrid}>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Quiz</span>
              <span className={styles.infoValue}>
                {assignment.quiz?.displayName || '—'}
              </span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Level</span>
              <span className={styles.infoValue}>{assignment.level}</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Total Points</span>
              <span className={styles.infoValue}>{assignment.totalPoints}</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Passing Score</span>
              <span className={styles.infoValue}>{assignment.passingScorePct}%</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Re-attempts</span>
              <span className={styles.infoValue}>
                {assignment.allowReAttempt
                  ? `Allowed (max ${assignment.maxAttempts})`
                  : 'Not allowed'}
              </span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Deadline</span>
              <span className={styles.infoValue}>
                {formatDate(assignment.closesAt)}
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* ── Permit re-attempt modal ────────────────── */}
      <ConfirmModal
        isOpen={confirmOpen}
        variant="info"
        title={`Allow Re-attempt?`}
        message={`${targetStudent?.student?.name} will be notified and can attempt "${assignment.title}" again.`}
        confirmText="Allow Re-attempt"
        cancelText="Cancel"
        loading={permitting}
        onConfirm={handlePermit}
        onCancel={() => setConfirm(false)}
      />
    </div>
  );
}