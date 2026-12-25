// \client\src\Pages\teacher\TeacherAssignments.jsx

import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft, FiPlus, FiPlay, FiSquare,
  FiTrash2, FiEye, FiShare2, FiCopy,
  FiCheck, FiClock, FiFilter,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { assignmentService } from '@/services/assignmentService';
import { quizService }       from '@/services/quizService';
import ConfirmModal           from '@/Components/ConfirmModal/ConfirmModal';
import styles                 from './TeacherAssignments.module.scss';

const STATUS_TABS = [
  { key: 'all',    label: 'All'    },
  { key: 'draft',  label: 'Drafts' },
  { key: 'active', label: 'Active' },
  { key: 'closed', label: 'Closed' },
];

const APP_URL = import.meta.env.VITE_APP_URL || 'http://localhost:5173';

function statusChip(status) {
  const map = {
    draft:  { label: 'Draft',  cls: styles.chipDraft  },
    active: { label: 'Active', cls: styles.chipActive  },
    closed: { label: 'Closed', cls: styles.chipClosed  },
  };
  const s = map[status] || { label: status, cls: '' };
  return <span className={`${styles.chip} ${s.cls}`}>{s.label}</span>;
}

function formatDeadline(date) {
  if (!date) return 'No deadline';
  const d = new Date(date);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function TeacherAssignments() {
  const navigate                   = useNavigate();

  const [tab, setTab]              = useState('all');
  const [assignments, setAssign]   = useState([]);
  const [loading, setLoading]      = useState(true);
  const [total, setTotal]          = useState(0);
  const [page, setPage]            = useState(1);
  const LIMIT = 10;

  // Confirm modal
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmData, setConfirmData] = useState({});
  const [acting, setActing]           = useState(false);

  // Share state
  const [copiedId, setCopiedId]    = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await assignmentService.list({ status: tab, page, limit: LIMIT });
      setAssign(data.assignments || []);
      setTotal(data.pagination?.total || 0);
    } catch {
      toast.error('Could not load assignments');
    } finally {
      setLoading(false);
    }
  }, [tab, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [tab]);

  const totalPages = Math.ceil(total / LIMIT);

  // ─── Activate ─────────────────────────────────────
  const openActivate = (a) => {
    setConfirmData({
      action: 'activate', id: a._id, title: a.title,
      title_modal: `Activate "${a.title}"?`,
      message: `This will notify all assigned students immediately.`,
      confirmText: 'Activate',
      variant: 'info',
    });
    setConfirmOpen(true);
  };

  // ─── Close ────────────────────────────────────────
  const openClose = (a) => {
    setConfirmData({
      action: 'close', id: a._id,
      title_modal: `Close "${a.title}"?`,
      message: "Students who haven't completed will be notified it's closed.",
      confirmText: 'Close Assignment',
      variant: 'warning',
    });
    setConfirmOpen(true);
  };

  // ─── Delete ───────────────────────────────────────
  const openDelete = (a) => {
    setConfirmData({
      action: 'delete', id: a._id,
      title_modal: `Delete "${a.title}"?`,
      message: 'This draft will be permanently deleted.',
      confirmText: 'Delete',
      variant: 'danger',
    });
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setActing(true);
    try {
      if (confirmData.action === 'activate') {
        await assignmentService.activate(confirmData.id);
        toast.success('Assignment activated! Students notified.');
      } else if (confirmData.action === 'close') {
        await assignmentService.close(confirmData.id);
        toast.success('Assignment closed.');
      } else if (confirmData.action === 'delete') {
        await assignmentService.delete(confirmData.id);
        toast.success('Assignment deleted.');
      }
      setConfirmOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActing(false);
    }
  };

  // ─── Share toggle ──────────────────────────────────
  const handleShare = async (a) => {
    try {
      const data = await assignmentService.toggleShare(a._id);
      if (data.shareEnabled) {
        const link = `${APP_URL}/assignments/join/${data.shareToken}`;
        await navigator.clipboard.writeText(link);
        setCopiedId(a._id);
        toast.success('Share link enabled & copied!');
        setTimeout(() => setCopiedId(''), 3000);
      } else {
        toast.success('Share link disabled.');
      }
      load();
    } catch {
      toast.error('Could not update share link');
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Header ────────────────────────────────── */}
        <Link to="/teacher" className={styles.back}>
          <FiArrowLeft /> Back to Dashboard
        </Link>

        <div className={styles.header}>
          <div>
            <h1 className={styles.title}>
              My <span>Assignments</span>
            </h1>
            <p className={styles.subtitle}>
              Create, manage, and track your class assignments.
            </p>
          </div>
          <button
            className={styles.createBtn}
            onClick={() => navigate('/teacher/assignments/new')}
          >
            <FiPlus /> New Assignment
          </button>
        </div>

        {/* ── Status tabs ───────────────────────────── */}
        <div className={styles.tabs}>
          {STATUS_TABS.map((t) => (
            <button
              key={t.key}
              className={`${styles.tab} ${tab === t.key ? styles.tabActive : ''}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* ── Assignment list ───────────────────────── */}
        {loading ? (
          <div className={styles.stateBox}>
            <div className={styles.spinner} />
            <span>Loading assignments...</span>
          </div>
        ) : assignments.length === 0 ? (
          <div className={styles.emptyBox}>
            <span className={styles.emptyIcon}>📋</span>
            <strong>No {tab === 'all' ? '' : tab} assignments</strong>
            <p>
              {tab === 'draft' || tab === 'all'
                ? 'Create an assignment to get started.'
                : `No ${tab} assignments found.`}
            </p>
            <button
              className={styles.createBtn}
              onClick={() => navigate('/teacher/assignments/new')}
            >
              <FiPlus /> Create Assignment
            </button>
          </div>
        ) : (
          <div className={styles.list}>
            <AnimatePresence>
              {assignments.map((a, i) => (
                <motion.div
                  key={a._id}
                  className={styles.card}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  {/* Card header */}
                  <div className={styles.cardHeader}>
                    <div className={styles.cardMeta}>
                      {statusChip(a.status)}
                      <span className={styles.quizTag}>
                        {a.quiz?.displayName || '—'} · Level {a.level}
                      </span>
                    </div>
                    <div className={styles.cardActions}>

                      {/* Share button (active only) */}
                      {a.status === 'active' && (
                        <button
                          className={`${styles.iconBtn} ${a.shareEnabled ? styles.iconBtnActive : ''}`}
                          onClick={() => handleShare(a)}
                          title={a.shareEnabled ? 'Disable share link' : 'Enable share link'}
                        >
                          {copiedId === a._id
                            ? <FiCheck />
                            : a.shareEnabled ? <FiCopy /> : <FiShare2 />
                          }
                        </button>
                      )}

                      {/* View results */}
                      {a.status !== 'draft' && (
                        <button
                          className={styles.iconBtn}
                          onClick={() => navigate(`/teacher/assignments/${a._id}`)}
                          title="View results"
                        >
                          <FiEye />
                        </button>
                      )}

                      {/* Activate (draft only) */}
                      {a.status === 'draft' && (
                        <button
                          className={`${styles.iconBtn} ${styles.activateBtn}`}
                          onClick={() => openActivate(a)}
                          title="Activate"
                        >
                          <FiPlay />
                        </button>
                      )}

                      {/* Close (active only) */}
                      {a.status === 'active' && (
                        <button
                          className={`${styles.iconBtn} ${styles.closeBtn}`}
                          onClick={() => openClose(a)}
                          title="Close assignment"
                        >
                          <FiSquare />
                        </button>
                      )}

                      {/* Delete (draft only) */}
                      {a.status === 'draft' && (
                        <button
                          className={`${styles.iconBtn} ${styles.deleteBtn}`}
                          onClick={() => openDelete(a)}
                          title="Delete draft"
                        >
                          <FiTrash2 />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Card body */}
                  <div className={styles.cardBody}>
                    <h3
                      className={styles.cardTitle}
                      onClick={() => a.status !== 'draft'
                        ? navigate(`/teacher/assignments/${a._id}`)
                        : null
                      }
                      style={{ cursor: a.status !== 'draft' ? 'pointer' : 'default' }}
                    >
                      {a.title}
                    </h3>
                    {a.description && (
                      <p className={styles.cardDesc}>{a.description}</p>
                    )}
                  </div>

                  {/* Card footer */}
                  <div className={styles.cardFooter}>
                    <div className={styles.footerStat}>
                      <FiClock size={12} />
                      <span>
                        {a.closesAt
                          ? `Closes ${formatDeadline(a.closesAt)}`
                          : 'No deadline'}
                      </span>
                    </div>
                    <div className={styles.footerStat}>
                      <span className={styles.footerQ}>
                        {a.questionCount || a.questions?.length || 0} questions
                      </span>
                    </div>

                    {/* Progress bar (active/closed) */}
                    {a.status !== 'draft' && (
                      <div className={styles.progressWrap}>
                        <div className={styles.progressBar}>
                          <div
                            className={styles.progressFill}
                            style={{
                              width: a.totalAssigned
                                ? `${Math.round((a.totalAttempted / a.totalAssigned) * 100)}%`
                                : '0%',
                            }}
                          />
                        </div>
                        <span className={styles.progressLabel}>
                          {a.totalAttempted}/{a.totalAssigned} completed
                        </span>
                      </div>
                    )}

                    {/* Share link active indicator */}
                    {a.shareEnabled && (
                      <span className={styles.sharedBadge}>
                        <FiShare2 size={10} /> Link active
                      </span>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        {/* ── Pagination ─────────────────────────────── */}
        {totalPages > 1 && (
          <div className={styles.pagination}>
            <span className={styles.pageInfo}>
              {total} assignment{total !== 1 ? 's' : ''} · Page {page} of {totalPages}
            </span>
            <div className={styles.pageButtons}>
              <button
                className={styles.pageBtn}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                ‹
              </button>
              <button
                className={styles.pageBtn}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                ›
              </button>
            </div>
          </div>
        )}

      </div>

      {/* ── Confirm modal ──────────────────────────── */}
      <ConfirmModal
        isOpen={confirmOpen}
        variant={confirmData.variant}
        title={confirmData.title_modal}
        message={confirmData.message}
        confirmText={confirmData.confirmText}
        cancelText="Cancel"
        loading={acting}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}