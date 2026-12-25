// \client\src\Pages\teacher\TeacherStudents.jsx

import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft, FiSearch, FiCheck, FiX,
  FiTrash2, FiUsers, FiClock, FiUserCheck,
  FiRefreshCw, FiChevronLeft, FiChevronRight,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { teacherService } from '@/services/teacherService';
import ConfirmModal from '@/Components/ConfirmModal/ConfirmModal';
import styles from './TeacherStudents.module.scss';

const TABS = [
  { key: 'pending', label: 'Pending',  icon: <FiClock /> },
  { key: 'active',  label: 'Students', icon: <FiUserCheck /> },
  { key: 'all',     label: 'All',      icon: <FiUsers /> },
];

const LIMIT = 15;

function getInitials(name) {
  return (name || '?').split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

function timeAgo(date) {
  if (!date) return '—';
  const diff = Date.now() - new Date(date).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  < 1)  return 'just now';
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

export default function TeacherStudents() {
  const [tab, setTab]                = useState('pending');
  const [relationships, setRels]     = useState([]);
  const [loading, setLoading]        = useState(true);
  const [pendingCount, setPending]   = useState(0);
  const [total, setTotal]            = useState(0);
  const [page, setPage]              = useState(1);
  const [search, setSearch]          = useState('');
  const [searchInput, setSearchInput] = useState('');
  const debounceRef                  = useRef(null);

  // Confirm modal
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmData, setConfirmData] = useState({});
  const [acting, setActing]           = useState(false);

  const totalPages = Math.ceil(total / LIMIT);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await teacherService.getStudents({
        status: tab,
        page,
        limit:  LIMIT,
      });
      setRels(data.relationships || []);
      setPending(data.pendingCount || 0);
      setTotal(data.pagination?.total || 0);
    } catch {
      toast.error('Could not load students');
    } finally {
      setLoading(false);
    }
  }, [tab, page]);

  useEffect(() => { load(); }, [load]);

  // Reset page on tab change
  useEffect(() => { setPage(1); }, [tab]);

  // Search debounce (client-side filter for now)
  const handleSearchChange = (e) => {
    setSearchInput(e.target.value);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearch(e.target.value.toLowerCase());
    }, 300);
  };

  const filtered = relationships.filter((r) => {
    if (!search) return true;
    const name  = r.student?.name?.toLowerCase()  || '';
    const email = r.student?.email?.toLowerCase() || '';
    return name.includes(search) || email.includes(search);
  });

  // ─── Approve ──────────────────────────────────────
  const handleApprove = async (rel) => {
    setActing(true);
    try {
      await teacherService.approveStudent(rel._id);
      toast.success(`${rel.student?.name} approved!`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not approve');
    } finally {
      setActing(false);
    }
  };

  // ─── Reject ───────────────────────────────────────
  const openReject = (rel) => {
    setConfirmData({
      type:        'reject',
      rel,
      title:       `Reject ${rel.student?.name}?`,
      message:     'They will be notified that their request was not approved.',
      confirmText: 'Reject',
      variant:     'warning',
    });
    setConfirmOpen(true);
  };

  // ─── Remove ───────────────────────────────────────
  const openRemove = (rel) => {
    setConfirmData({
      type:        'remove',
      rel,
      title:       `Remove ${rel.student?.name}?`,
      message:     'They will lose access to your assignments and be notified.',
      confirmText: 'Remove',
      variant:     'danger',
    });
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setActing(true);
    try {
      if (confirmData.type === 'reject') {
        await teacherService.rejectStudent(confirmData.rel._id);
        toast.success('Request rejected');
      } else {
        await teacherService.removeStudent(confirmData.rel._id);
        toast.success(`${confirmData.rel.student?.name} removed`);
      }
      setConfirmOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActing(false);
    }
  };

  const statusBadge = (status) => {
    const map = {
      pending:  { label: 'Pending',  cls: styles.badgePending  },
      active:   { label: 'Active',   cls: styles.badgeActive   },
      rejected: { label: 'Rejected', cls: styles.badgeRejected },
      removed:  { label: 'Removed',  cls: styles.badgeRemoved  },
    };
    const b = map[status] || { label: status, cls: '' };
    return <span className={`${styles.badge} ${b.cls}`}>{b.label}</span>;
  };

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Back ──────────────────────────────────── */}
        <Link to="/teacher" className={styles.back}>
          <FiArrowLeft /> Back to Dashboard
        </Link>

        {/* ── Header ────────────────────────────────── */}
        <div className={styles.header}>
          <div>
            <h1 className={styles.title}>
              My <span>Students</span>
            </h1>
            <p className={styles.subtitle}>
              Manage join requests and your active class members.
            </p>
          </div>
          <button className={styles.refreshBtn} onClick={load} title="Refresh">
            <FiRefreshCw size={16} />
          </button>
        </div>

        {/* ── Tabs ──────────────────────────────────── */}
        <div className={styles.tabs}>
          {TABS.map((t) => (
            <button
              key={t.key}
              className={`${styles.tab} ${tab === t.key ? styles.tabActive : ''}`}
              onClick={() => setTab(t.key)}
            >
              {t.icon}
              {t.label}
              {t.key === 'pending' && pendingCount > 0 && (
                <span className={styles.pendingPill}>{pendingCount}</span>
              )}
            </button>
          ))}
        </div>

        {/* ── Search ────────────────────────────────── */}
        <div className={styles.searchWrap}>
          <FiSearch className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search by name or email..."
            value={searchInput}
            onChange={handleSearchChange}
          />
        </div>

        {/* ── Table card ────────────────────────────── */}
        <div className={styles.tableCard}>
          {loading ? (
            <div className={styles.stateBox}>
              <div className={styles.spinner} />
              <span>Loading...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className={styles.stateBox}>
              <span className={styles.emptyIcon}>
                {tab === 'pending' ? '📬' : '👥'}
              </span>
              <strong className={styles.emptyText}>
                {tab === 'pending'
                  ? 'No pending requests'
                  : search
                    ? 'No results found'
                    : 'No students yet'}
              </strong>
              <p className={styles.emptySub}>
                {tab === 'pending'
                  ? 'Share your invite code to get join requests.'
                  : 'Approved students will appear here.'}
              </p>
              {tab === 'pending' && (
                <Link to="/teacher/invite" className={styles.inviteLink}>
                  Get Invite Code →
                </Link>
              )}
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Status</th>
                    <th>Requested</th>
                    <th>Last Login</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence>
                    {filtered.map((rel) => (
                      <motion.tr
                        key={rel._id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        {/* Student */}
                        <td>
                          <div className={styles.studentCell}>
                            <div className={styles.avatar}>
                              {rel.student?.avatarUrl
                                ? <img src={rel.student.avatarUrl} alt="" />
                                : getInitials(rel.student?.name)
                              }
                            </div>
                            <div>
                              <span className={styles.studentName}>
                                {rel.student?.name || '—'}
                              </span>
                              <span className={styles.studentEmail}>
                                {rel.student?.email || '—'}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Status */}
                        <td>{statusBadge(rel.status)}</td>

                        {/* Requested */}
                        <td className={styles.dateCell}>
                          {timeAgo(rel.requestedAt)}
                        </td>

                        {/* Last login */}
                        <td className={styles.dateCell}>
                          {rel.student?.lastLoginAt
                            ? timeAgo(rel.student.lastLoginAt)
                            : <span className={styles.never}>Never</span>
                          }
                        </td>

                        {/* Actions */}
                        <td>
                          <div className={styles.actions}>
                            {rel.status === 'pending' && (
                              <>
                                <button
                                  className={styles.approveBtn}
                                  onClick={() => handleApprove(rel)}
                                  disabled={acting}
                                  title="Approve"
                                >
                                  <FiCheck />
                                </button>
                                <button
                                  className={styles.rejectBtn}
                                  onClick={() => openReject(rel)}
                                  disabled={acting}
                                  title="Reject"
                                >
                                  <FiX />
                                </button>
                              </>
                            )}
                            {rel.status === 'active' && (
                              <button
                                className={styles.removeBtn}
                                onClick={() => openRemove(rel)}
                                disabled={acting}
                                title="Remove from class"
                              >
                                <FiTrash2 />
                              </button>
                            )}
                            {(rel.status === 'rejected' || rel.status === 'removed') && (
                              <span className={styles.noAction}>—</span>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          )}

          {/* ── Pagination ─────────────────────────── */}
          {totalPages > 1 && (
            <div className={styles.pagination}>
              <span className={styles.pageInfo}>
                {total} student{total !== 1 ? 's' : ''} · Page {page} of {totalPages}
              </span>
              <div className={styles.pageButtons}>
                <button
                  className={styles.pageBtn}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  <FiChevronLeft />
                </button>
                <button
                  className={styles.pageBtn}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                >
                  <FiChevronRight />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Confirm modal ──────────────────────────── */}
      <ConfirmModal
        isOpen={confirmOpen}
        variant={confirmData.variant}
        title={confirmData.title}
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