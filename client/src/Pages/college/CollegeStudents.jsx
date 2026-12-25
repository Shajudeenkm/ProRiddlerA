// client/src/Pages/college/CollegeStudents.jsx

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  FiSearch, FiCheck, FiX, FiUsers,
  FiFilter, FiChevronLeft, FiChevronRight,
} from 'react-icons/fi';
import { useAuth }        from '@/store/AuthContext';
import { collegeService } from '@/services/collegeService';
import ConfirmModal       from '@/Components/ConfirmModal/ConfirmModal';
import PageLoader         from '@/Components/PageLoader/PageLoader';
import styles             from './CollegeStudents.module.scss';

const TABS = [
  { key: 'pending',  label: 'Pending Requests' },
  { key: 'approved', label: 'Approved Students' },
];

export default function CollegeStudents() {
  const { user } = useAuth();
  const collegeId = user?.college;

  const [tab,       setTab]       = useState('pending');
  const [loading,   setLoading]   = useState(true);

  // Pending tab state
  const [requests,     setRequests]     = useState([]);
  const [reqPage,      setReqPage]      = useState(1);
  const [reqTotalPages, setReqTotalPages] = useState(1);
  const [reqLoading,   setReqLoading]   = useState(false);

  // Approved tab state
  const [students,     setStudents]     = useState([]);
  const [stuPage,      setStuPage]      = useState(1);
  const [stuTotalPages, setStuTotalPages] = useState(1);
  const [stuLoading,   setStuLoading]   = useState(false);
  const [search,       setSearch]       = useState('');
  const [searchInput,  setSearchInput]  = useState('');

  // Action state
  const [actionId,     setActionId]     = useState(null);
  const [confirmModal, setConfirmModal] = useState({
    open: false, type: '', reqId: '', name: '',
  });

  // ─── Load pending requests ─────────────────────────
  const loadRequests = useCallback(async (page = 1) => {
    if (!collegeId) return;
    setReqLoading(true);
    try {
      const data = await collegeService.getRequests(collegeId, {
        status: 'pending', page, limit: 15,
      });
      setRequests(data.requests || []);
      setReqTotalPages(data.pagination?.pages || 1);
      setReqPage(page);
    } catch {
      toast.error('Failed to load requests');
    } finally {
      setReqLoading(false);
      setLoading(false);
    }
  }, [collegeId]);

  // ─── Load approved students ────────────────────────
  const loadStudents = useCallback(async (page = 1, searchVal = search) => {
    if (!collegeId) return;
    setStuLoading(true);
    try {
      const data = await collegeService.getStudents(collegeId, {
        page, limit: 15, search: searchVal,
      });
      setStudents(data.students || []);
      setStuTotalPages(data.pagination?.pages || 1);
      setStuPage(page);
    } catch {
      toast.error('Failed to load students');
    } finally {
      setStuLoading(false);
      setLoading(false);
    }
  }, [collegeId, search]);

  // Initial load
  useEffect(() => {
    if (tab === 'pending')  loadRequests(1);
    if (tab === 'approved') loadStudents(1);
  }, [tab]); // eslint-disable-line

  // Search debounce
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      loadStudents(1, searchInput);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]); // eslint-disable-line

  // ─── Approve / Reject ──────────────────────────────
  const openConfirm = (type, req) => {
    setConfirmModal({
      open: true, type,
      reqId: req._id,
      name: req.student?.name || 'this student',
    });
  };

  const handleConfirm = async () => {
    const { type, reqId } = confirmModal;
    setActionId(reqId);
    try {
      if (type === 'approve') {
        await collegeService.approveRequest(collegeId, reqId);
        toast.success('Student approved!');
        setRequests(prev => prev.filter(r => r._id !== reqId));
      } else {
        await collegeService.rejectRequest(collegeId, reqId);
        toast.success('Request rejected');
        setRequests(prev => prev.filter(r => r._id !== reqId));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActionId(null);
      setConfirmModal({ open: false, type: '', reqId: '', name: '' });
    }
  };

  if (loading) return <PageLoader label="Loading students…" />;

  if (!collegeId) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.noCollege}>
          <h2>No College Linked</h2>
          <p>Your account is not linked to a college.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.container}>

        {/* ── Header ──────────────────────────────── */}
        <motion.div
          className={styles.pageHeader}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div>
            <h1><FiUsers size={22} /> College Students</h1>
            <p className={styles.subtitle}>
              Manage join requests and view approved students
            </p>
          </div>
        </motion.div>

        {/* ── Tabs ────────────────────────────────── */}
        <div className={styles.tabs}>
          {TABS.map(t => (
            <button
              key={t.key}
              className={tab === t.key ? styles.tabActive : styles.tab}
              onClick={() => setTab(t.key)}
            >
              {t.label}
              {t.key === 'pending' && requests.length > 0 && (
                <span className={styles.tabBadge}>{requests.length}</span>
              )}
            </button>
          ))}
        </div>

        {/* ── Tab content ─────────────────────────── */}
        <AnimatePresence mode="wait">

          {/* PENDING TAB */}
          {tab === 'pending' && (
            <motion.div
              key="pending"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              {reqLoading ? (
                <div className={styles.loadingWrap}>
                  <PageLoader label="Loading requests…" />
                </div>
              ) : requests.length === 0 ? (
                <div className={styles.empty}>
                  <span className={styles.emptyIcon}>✅</span>
                  <p>No pending requests</p>
                </div>
              ) : (
                <>
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Email</th>
                          <th>Message</th>
                          <th>Requested</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {requests.map(req => (
                          <tr key={req._id}>
                            <td>
                              <div className={styles.userCell}>
                                <div className={styles.avatar}>
                                  {req.student?.avatarUrl ? (
                                    <img src={req.student.avatarUrl} alt={req.student.name} />
                                  ) : (
                                    <span>{req.student?.name?.charAt(0).toUpperCase()}</span>
                                  )}
                                </div>
                                <span className={styles.userName}>
                                  {req.student?.name}
                                </span>
                              </div>
                            </td>
                            <td className={styles.emailCell}>
                              {req.student?.email}
                            </td>
                            <td className={styles.messageCell}>
                              {req.message ? (
                                <em>"{req.message}"</em>
                              ) : (
                                <span className={styles.muted}>—</span>
                              )}
                            </td>
                            <td className={styles.dateCell}>
                              {new Date(req.createdAt).toLocaleDateString('en-IN', {
                                day: '2-digit', month: 'short', year: 'numeric',
                              })}
                            </td>
                            <td>
                              <div className={styles.actionBtns}>
                                <button
                                  className={styles.approveBtn}
                                  onClick={() => openConfirm('approve', req)}
                                  disabled={actionId === req._id}
                                  title="Approve"
                                >
                                  <FiCheck size={14} /> Approve
                                </button>
                                <button
                                  className={styles.rejectBtn}
                                  onClick={() => openConfirm('reject', req)}
                                  disabled={actionId === req._id}
                                  title="Reject"
                                >
                                  <FiX size={14} /> Reject
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  {reqTotalPages > 1 && (
                    <div className={styles.pagination}>
                      <button
                        className={styles.pageBtn}
                        disabled={reqPage <= 1}
                        onClick={() => loadRequests(reqPage - 1)}
                      >
                        <FiChevronLeft size={16} /> Prev
                      </button>
                      <span>Page {reqPage} of {reqTotalPages}</span>
                      <button
                        className={styles.pageBtn}
                        disabled={reqPage >= reqTotalPages}
                        onClick={() => loadRequests(reqPage + 1)}
                      >
                        Next <FiChevronRight size={16} />
                      </button>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}

          {/* APPROVED TAB */}
          {tab === 'approved' && (
            <motion.div
              key="approved"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              {/* Search bar */}
              <div className={styles.searchBar}>
                <FiSearch size={16} className={styles.searchIcon} />
                <input
                  type="text"
                  placeholder="Search by name or email…"
                  value={searchInput}
                  onChange={e => setSearchInput(e.target.value)}
                />
                {searchInput && (
                  <button
                    className={styles.clearSearch}
                    onClick={() => { setSearchInput(''); }}
                  >
                    <FiX size={14} />
                  </button>
                )}
              </div>

              {stuLoading ? (
                <div className={styles.loadingWrap}>
                  <PageLoader label="Loading students…" />
                </div>
              ) : students.length === 0 ? (
                <div className={styles.empty}>
                  <span className={styles.emptyIcon}>👥</span>
                  <p>
                    {searchInput
                      ? 'No students match your search'
                      : 'No approved students yet'}
                  </p>
                </div>
              ) : (
                <>
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Email</th>
                          <th>Teacher</th>
                          <th>Joined</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {students.map(stu => (
                          <tr key={stu._id}>
                            <td>
                              <div className={styles.userCell}>
                                <div className={styles.avatar}>
                                  {stu.avatarUrl ? (
                                    <img src={stu.avatarUrl} alt={stu.name} />
                                  ) : (
                                    <span>{stu.name?.charAt(0).toUpperCase()}</span>
                                  )}
                                </div>
                                <span className={styles.userName}>{stu.name}</span>
                              </div>
                            </td>
                            <td className={styles.emailCell}>{stu.email}</td>
                            <td>
                              {stu.teacher ? (
                                <div className={styles.userCell}>
                                  <div className={`${styles.avatar} ${styles.avatarSm}`}>
                                    {stu.teacher.avatarUrl ? (
                                      <img src={stu.teacher.avatarUrl} alt={stu.teacher.name} />
                                    ) : (
                                      <span>{stu.teacher.name?.charAt(0).toUpperCase()}</span>
                                    )}
                                  </div>
                                  <span>{stu.teacher.name}</span>
                                </div>
                              ) : (
                                <span className={styles.muted}>—</span>
                              )}
                            </td>
                            <td className={styles.dateCell}>
                              {new Date(stu.createdAt).toLocaleDateString('en-IN', {
                                day: '2-digit', month: 'short', year: 'numeric',
                              })}
                            </td>
                            <td>
                              <span className={styles.activeChip}>Active</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  {stuTotalPages > 1 && (
                    <div className={styles.pagination}>
                      <button
                        className={styles.pageBtn}
                        disabled={stuPage <= 1}
                        onClick={() => loadStudents(stuPage - 1)}
                      >
                        <FiChevronLeft size={16} /> Prev
                      </button>
                      <span>Page {stuPage} of {stuTotalPages}</span>
                      <button
                        className={styles.pageBtn}
                        disabled={stuPage >= stuTotalPages}
                        onClick={() => loadStudents(stuPage + 1)}
                      >
                        Next <FiChevronRight size={16} />
                      </button>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Confirm modal ───────────────────────────── */}
      <ConfirmModal
        isOpen={confirmModal.open}
        variant={confirmModal.type === 'approve' ? 'info' : 'danger'}
        title={confirmModal.type === 'approve'
          ? `Approve ${confirmModal.name}?`
          : `Reject ${confirmModal.name}?`}
        message={confirmModal.type === 'approve'
          ? `${confirmModal.name} will become a verified member of your college.`
          : `${confirmModal.name}'s join request will be rejected. They can apply again later.`}
        confirmText={confirmModal.type === 'approve' ? 'Approve' : 'Reject'}
        cancelText="Cancel"
        loading={!!actionId}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmModal({ open: false, type: '', reqId: '', name: '' })}
      />
    </div>
  );
}