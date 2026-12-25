// client/src/Pages/Admin/AdminQuestionReports.jsx
//
// Admin reviews and resolves teacher-submitted question reports.
// Route: /admin/question-reports
// Access: admin only

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence }  from 'framer-motion';
import {
  FiFlag, FiCheck, FiX, FiEye, FiRefreshCw,
  FiAlertCircle, FiChevronDown, FiChevronUp,
  FiFilter, FiClock, FiUser, FiMessageSquare,
} from 'react-icons/fi';
import toast               from 'react-hot-toast';
import { adminService }    from '@/services/adminService';
import QuestionDetailModal from '@/Components/QuestionDetailModal/QuestionDetailModal';
import ConfirmModal        from '@/Components/ConfirmModal/ConfirmModal';
import styles              from './AdminQuestionReports.module.scss';

/* ── Constants ──────────────────────────────────────── */
const STATUS_OPTIONS = [
  { value: 'all',       label: 'All Statuses'  },
  { value: 'pending',   label: 'Pending'       },
  { value: 'reviewed',  label: 'Reviewed'      },
  { value: 'resolved',  label: 'Resolved'      },
  { value: 'dismissed', label: 'Dismissed'     },
];

const CATEGORY_OPTIONS = [
  { value: 'all',          label: 'All Categories'    },
  { value: 'wrong_answer', label: 'Wrong Answer'      },
  { value: 'typo',         label: 'Typo / Grammar'    },
  { value: 'outdated',     label: 'Outdated Info'     },
  { value: 'misleading',   label: 'Misleading'        },
  { value: 'other',        label: 'Other'             },
];

const STATUS_CONFIG = {
  pending:   { label: 'Pending',   color: '#f59e0b', bg: 'rgba(245,158,11,0.12)'  },
  reviewed:  { label: 'Reviewed',  color: '#3b82f6', bg: 'rgba(59,130,246,0.12)'  },
  resolved:  { label: 'Resolved',  color: '#28a745', bg: 'rgba(40,167,69,0.12)'   },
  dismissed: { label: 'Dismissed', color: '#8b94ac', bg: 'rgba(139,148,172,0.12)' },
};

const CATEGORY_LABELS = {
  wrong_answer: 'Wrong Answer',
  typo:         'Typo / Grammar',
  outdated:     'Outdated Info',
  misleading:   'Misleading',
  other:        'Other',
};

const LIMIT = 20;

/* ── Inline resolve form ────────────────────────────── */
function ResolveForm({ reportId, currentStatus, onResolved, onCancel }) {
  const [newStatus, setNewStatus]   = useState(
    currentStatus === 'pending' ? 'reviewed' : 'resolved'
  );
  const [adminNote, setAdminNote]   = useState('');
  const [saving,    setSaving]      = useState(false);

  const STATUS_ACTIONS = currentStatus === 'pending'
    ? [
        { value: 'reviewed',  label: 'Mark Reviewed'  },
        { value: 'resolved',  label: 'Mark Resolved'  },
        { value: 'dismissed', label: 'Dismiss'        },
      ]
    : currentStatus === 'reviewed'
      ? [
          { value: 'resolved',  label: 'Mark Resolved' },
          { value: 'dismissed', label: 'Dismiss'       },
        ]
      : [];

  const handleSubmit = async () => {
    setSaving(true);
    try {
      await adminService.resolveReport(reportId, {
        status: newStatus,
        adminNote: adminNote.trim() || undefined,
      });
      toast.success(`Report marked as ${newStatus}`);
      onResolved();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update report');
    } finally {
      setSaving(false);
    }
  };

  if (!STATUS_ACTIONS.length) return null;

  return (
    <motion.div
      className={styles.resolveForm}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{    opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
    >
      {/* Action selector */}
      <div className={styles.resolveActions}>
        {STATUS_ACTIONS.map(a => (
          <button
            key={a.value}
            type="button"
            className={`${styles.resolveActionBtn} ${newStatus === a.value ? styles.resolveActionBtnActive : ''}`}
            style={newStatus === a.value ? {
              background: STATUS_CONFIG[a.value]?.bg,
              borderColor: STATUS_CONFIG[a.value]?.color,
              color:       STATUS_CONFIG[a.value]?.color,
            } : {}}
            onClick={() => setNewStatus(a.value)}
          >
            {a.label}
          </button>
        ))}
      </div>

      {/* Optional note */}
      <div className={styles.resolveNote}>
        <label className={styles.resolveNoteLabel}>
          Admin Note (optional)
        </label>
        <textarea
          className={styles.resolveNoteInput}
          placeholder="Add a note for the reporter (optional, max 500 chars)…"
          value={adminNote}
          onChange={e => setAdminNote(e.target.value)}
          maxLength={500}
          rows={2}
        />
        <span className={styles.charCount}>{adminNote.length}/500</span>
      </div>

      {/* Buttons */}
      <div className={styles.resolveFooter}>
        <button
          type="button"
          className={styles.resolveCancelBtn}
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </button>
        <button
          type="button"
          className={styles.resolveConfirmBtn}
          style={{
            background:   STATUS_CONFIG[newStatus]?.color,
            borderColor:  STATUS_CONFIG[newStatus]?.color,
          }}
          onClick={handleSubmit}
          disabled={saving}
        >
          {saving ? (
            <span className={styles.spinner} />
          ) : (
            `Confirm — ${STATUS_ACTIONS.find(a => a.value === newStatus)?.label}`
          )}
        </button>
      </div>
    </motion.div>
  );
}

/* ── Single report row ──────────────────────────────── */
function ReportRow({ report, onResolved, onViewQuestion }) {
  const [expanded,      setExpanded]      = useState(false);
  const [showResolve,   setShowResolve]   = useState(false);

  const cfg      = STATUS_CONFIG[report.status] || STATUS_CONFIG.pending;
  const question = report.question || {};
  const reporter = report.reportedBy || {};
  const resolver = report.resolvedBy || {};

  const canResolve = report.status === 'pending' || report.status === 'reviewed';

  const timeAgo = (dateStr) => {
    if (!dateStr) return '—';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins  = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days  = Math.floor(diff / 86400000);
    if (mins  < 60)  return `${mins}m ago`;
    if (hours < 24)  return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <div className={`${styles.reportRow} ${showResolve ? styles.reportRowActive : ''}`}>

      {/* Main row content */}
      <div className={styles.reportMain}>

        {/* Question info */}
        <div className={styles.reportQuestion}>
          <p className={styles.reportQuestionText}>
            {question.questionText?.slice(0, 100) ||
             question.title         ||
             'Question text unavailable'}
            {(question.questionText?.length || 0) > 100 ? '…' : ''}
          </p>
          <div className={styles.reportQuestionMeta}>
            {question.level && (
              <span className={styles.metaChip}>Level {question.level}</span>
            )}
            {question.difficulty && (
              <span className={styles.metaChip}>{question.difficulty}</span>
            )}
            <button
              className={styles.viewQBtn}
              onClick={() => onViewQuestion(question)}
              title="View full question"
            >
              <FiEye size={12} /> View
            </button>
          </div>
        </div>

        {/* Reporter */}
        <div className={styles.reportReporter}>
          <FiUser size={12} className={styles.reporterIcon} />
          <span>{reporter.name || 'Unknown'}</span>
        </div>

        {/* Category */}
        <div className={styles.reportCategory}>
          <span className={styles.categoryChip}>
            {CATEGORY_LABELS[report.category] || report.category}
          </span>
        </div>

        {/* Status */}
        <div className={styles.reportStatus}>
          <span
            className={styles.statusChip}
            style={{ color: cfg.color, background: cfg.bg }}
          >
            {cfg.label}
          </span>
        </div>

        {/* Time */}
        <div className={styles.reportTime}>
          <FiClock size={11} />
          <span>{timeAgo(report.createdAt)}</span>
        </div>

        {/* Actions */}
        <div className={styles.reportActions}>
          {/* Expand description */}
          <button
            className={styles.expandBtn}
            onClick={() => setExpanded(v => !v)}
            title="View description"
          >
            <FiMessageSquare size={13} />
            {expanded ? <FiChevronUp size={12} /> : <FiChevronDown size={12} />}
          </button>

          {/* Resolve */}
          {canResolve && (
            <button
              className={`${styles.resolveBtn} ${showResolve ? styles.resolveBtnActive : ''}`}
              onClick={() => setShowResolve(v => !v)}
            >
              <FiCheck size={13} />
              {showResolve ? 'Cancel' : 'Resolve'}
            </button>
          )}

          {/* Resolved info */}
          {!canResolve && resolver.name && (
            <span className={styles.resolvedBy}>
              by {resolver.name}
            </span>
          )}
        </div>
      </div>

      {/* Expandable: description + admin note */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            className={styles.reportExpanded}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{    opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
          >
            <div className={styles.expandedInner}>
              <div className={styles.descSection}>
                <p className={styles.descLabel}>Reporter's Description</p>
                <p className={styles.descText}>{report.description}</p>
              </div>
              {report.adminNote && (
                <div className={styles.noteSection}>
                  <p className={styles.descLabel}>Admin Note</p>
                  <p className={styles.descText}>{report.adminNote}</p>
                </div>
              )}
              {report.resolvedAt && (
                <p className={styles.resolvedAt}>
                  Resolved {timeAgo(report.resolvedAt)}
                  {resolver.name ? ` by ${resolver.name}` : ''}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Resolve form */}
      <AnimatePresence>
        {showResolve && (
          <ResolveForm
            reportId={report._id}
            currentStatus={report.status}
            onResolved={() => {
              setShowResolve(false);
              onResolved();
            }}
            onCancel={() => setShowResolve(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Main Component ─────────────────────────────────── */
export default function AdminQuestionReports() {

  /* ── Filters ─────────────────────────────────────── */
  const [statusFilter,   setStatusFilter]   = useState('pending');
  const [categoryFilter, setCategoryFilter] = useState('all');

  /* ── Stats ───────────────────────────────────────── */
  const [stats,        setStats]        = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);

  /* ── Reports list ────────────────────────────────── */
  const [reports,        setReports]        = useState([]);
  const [total,          setTotal]          = useState(0);
  const [page,           setPage]           = useState(1);
  const [hasMore,        setHasMore]        = useState(false);
  const [loadingReports, setLoadingReports] = useState(false);
  const [initialLoad,    setInitialLoad]    = useState(true);

  /* ── Detail modal ────────────────────────────────── */
  const [detailQuestion, setDetailQuestion] = useState(null);

  /* ════════════════════════════════════════════════
     LOAD STATS
  ════════════════════════════════════════════════ */
  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const data = await adminService.getReportStats();
      setStats(data);
    } catch {
      setStats(null);
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => { loadStats(); }, [loadStats]);

  /* ════════════════════════════════════════════════
     LOAD REPORTS
  ════════════════════════════════════════════════ */
  const loadReports = useCallback(async (pg = 1, reset = true) => {
    setLoadingReports(true);
    try {
      const data = await adminService.listReports({
        status:   statusFilter,
        category: categoryFilter,
        page:     pg,
        limit:    LIMIT,
      });

      const list = data?.reports || data || [];

      if (reset) {
        setReports(list);
      } else {
        setReports(prev => [...prev, ...list]);
      }

      setTotal(data?.pagination?.total || list.length);
      setHasMore(list.length === LIMIT);
      setPage(pg);
    } catch {
      toast.error('Could not load reports');
    } finally {
      setLoadingReports(false);
      setInitialLoad(false);
    }
  }, [statusFilter, categoryFilter]);

  /* Re-load when filters change */
  useEffect(() => {
    setInitialLoad(true);
    loadReports(1, true);
  }, [loadReports]);

  /* ── On report resolved: refresh both stats + list ── */
  const handleResolved = () => {
    loadStats();
    loadReports(1, true);
  };

  /* ════════════════════════════════════════════════
     RENDER
  ════════════════════════════════════════════════ */
  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Header ── */}
        <div className={styles.pageHeader}>
          <div className={styles.headerLeft}>
            <h1>Question <span>Reports</span></h1>
            <p>Review and resolve teacher-submitted question issues</p>
          </div>
          <button
            className={styles.refreshBtn}
            onClick={() => { loadStats(); loadReports(1, true); }}
            disabled={loadingReports}
          >
            <FiRefreshCw size={14}
              className={loadingReports ? styles.spinning : ''} />
            Refresh
          </button>
        </div>

        {/* ── Stats strip ── */}
        <div className={styles.statsStrip}>
          {[
            {
              label: 'Total',
              value: loadingStats ? '—' : (stats?.total ?? 0),
              color: 'var(--color-text)',
              bg:    'var(--color-card)',
            },
            {
              label: 'Pending',
              value: loadingStats ? '—' : (stats?.byStatus?.pending ?? 0),
              color: '#f59e0b',
              bg:    'rgba(245,158,11,0.08)',
              click: () => setStatusFilter('pending'),
            },
            {
              label: 'Reviewed',
              value: loadingStats ? '—' : (stats?.byStatus?.reviewed ?? 0),
              color: '#3b82f6',
              bg:    'rgba(59,130,246,0.08)',
              click: () => setStatusFilter('reviewed'),
            },
            {
              label: 'Resolved',
              value: loadingStats ? '—' : (stats?.byStatus?.resolved ?? 0),
              color: '#28a745',
              bg:    'rgba(40,167,69,0.08)',
              click: () => setStatusFilter('resolved'),
            },
            {
              label: 'Dismissed',
              value: loadingStats ? '—' : (stats?.byStatus?.dismissed ?? 0),
              color: '#8b94ac',
              bg:    'rgba(139,148,172,0.08)',
              click: () => setStatusFilter('dismissed'),
            },
          ].map(s => (
            <button
              key={s.label}
              className={`${styles.statCard} ${
                statusFilter === s.label.toLowerCase() ? styles.statCardActive : ''
              }`}
              style={{ '--stat-color': s.color, '--stat-bg': s.bg }}
              onClick={s.click}
              disabled={!s.click}
            >
              <span className={styles.statValue}>{s.value}</span>
              <span className={styles.statLabel}>{s.label}</span>
            </button>
          ))}
        </div>

        {/* ── Category breakdown (from stats) ── */}
        {stats?.byCategory && (
          <div className={styles.categoryBreakdown}>
            {Object.entries(stats.byCategory).map(([cat, count]) => {
              if (!count) return null;
              return (
                <button
                  key={cat}
                  className={`${styles.catPill} ${
                    categoryFilter === cat ? styles.catPillActive : ''
                  }`}
                  onClick={() => setCategoryFilter(
                    categoryFilter === cat ? 'all' : cat
                  )}
                >
                  {CATEGORY_LABELS[cat] || cat}
                  <span className={styles.catCount}>{count}</span>
                </button>
              );
            })}
            {categoryFilter !== 'all' && (
              <button
                className={styles.catPillClear}
                onClick={() => setCategoryFilter('all')}
              >
                <FiX size={12} /> Clear
              </button>
            )}
          </div>
        )}

        {/* ── Filters bar ── */}
        <div className={styles.filtersBar}>
          <div className={styles.filterLeft}>
            <FiFilter size={13} className={styles.filterIcon} />
            <select
              className={styles.filterSelect}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              {STATUS_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <select
              className={styles.filterSelect}
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
            >
              {CATEGORY_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <span className={styles.resultsCount}>
            {loadingReports ? 'Loading…' : `${total} report${total !== 1 ? 's' : ''}`}
          </span>
        </div>

        {/* ── Table header ── */}
        {reports.length > 0 && (
          <div className={styles.tableHeader}>
            <span className={styles.colQuestion}>Question</span>
            <span className={styles.colReporter}>Reporter</span>
            <span className={styles.colCategory}>Category</span>
            <span className={styles.colStatus}>Status</span>
            <span className={styles.colTime}>Submitted</span>
            <span className={styles.colActions}>Actions</span>
          </div>
        )}

        {/* ── Reports list ── */}
        {initialLoad && loadingReports ? (
          <div className={styles.skeletonList}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className={styles.skeleton} />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className={styles.emptyState}>
            <FiCheck size={40} />
            <h3>No reports found</h3>
            <p>
              {statusFilter !== 'all' || categoryFilter !== 'all'
                ? 'No reports match your current filters.'
                : 'No question reports have been submitted yet.'}
            </p>
            {(statusFilter !== 'all' || categoryFilter !== 'all') && (
              <button
                className={styles.clearFiltersBtn}
                onClick={() => {
                  setStatusFilter('all');
                  setCategoryFilter('all');
                }}
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className={styles.reportsList}>
            <AnimatePresence>
              {reports.map((report, idx) => (
                <motion.div
                  key={report._id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.03, 0.25) }}
                >
                  <ReportRow
                    report={report}
                    onResolved={handleResolved}
                    onViewQuestion={q => setDetailQuestion(q)}
                  />
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Load more */}
            {hasMore && (
              <button
                className={styles.loadMoreBtn}
                onClick={() => loadReports(page + 1, false)}
                disabled={loadingReports}
              >
                {loadingReports
                  ? <span className={styles.spinner} />
                  : 'Load More Reports'}
              </button>
            )}
          </div>
        )}

      </div>

      {/* ── Question Detail Modal (read-only admin view) ── */}
      {detailQuestion && (
        <QuestionDetailModal
          question={detailQuestion}
          isSelected={false}
          onClose={() => setDetailQuestion(null)}
          showAnswer={true}
        />
      )}
    </div>
  );
}