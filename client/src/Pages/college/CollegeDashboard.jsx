// client/src/Pages/college/CollegeDashboard.jsx

import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  FiUsers, FiBookOpen, FiAward, FiTrendingUp,
  FiCheck, FiX, FiMail, FiChevronRight, FiGrid,
} from 'react-icons/fi';
import { useAuth }         from '@/store/AuthContext';
import { collegeService }  from '@/services/collegeService';
import ConfirmModal        from '@/Components/ConfirmModal/ConfirmModal';
import PageLoader          from '@/Components/PageLoader/PageLoader';
import styles              from './CollegeDashboard.module.scss';

export default function CollegeDashboard() {
  const { user } = useAuth();

  const [college,   setCollege]   = useState(null);
  const [requests,  setRequests]  = useState([]);
  const [teachers,  setTeachers]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [actionId,  setActionId]  = useState(null);
  const [confirmModal, setConfirmModal] = useState({ open: false, type: '', reqId: '', name: '' });

  const [inviteOpen,  setInviteOpen]  = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName,  setInviteName]  = useState('');
  const [inviting,    setInviting]    = useState(false);

  const collegeId = user?.college;

  const load = useCallback(async () => {
    if (!collegeId) { setLoading(false); return; }
    try {
      const [collegeData, reqData, teacherData] = await Promise.all([
        collegeService.get(collegeId),
        collegeService.getRequests(collegeId, { status: 'pending', limit: 5 }),
        collegeService.getTeachers(collegeId),
      ]);
      setCollege(collegeData.college);
      setRequests(reqData.requests || []);
      setTeachers(teacherData.teachers || []);
    } catch {
      toast.error('Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [collegeId]);

  useEffect(() => { load(); }, [load]);

  const handleApprove = (req) => {
    setConfirmModal({
      open: true, type: 'approve',
      reqId: req._id,
      name: req.student?.name || 'this student',
    });
  };

  const handleReject = (req) => {
    setConfirmModal({
      open: true, type: 'reject',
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
      } else {
        await collegeService.rejectRequest(collegeId, reqId);
        toast.success('Request rejected');
      }
      setRequests(prev => prev.filter(r => r._id !== reqId));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActionId(null);
      setConfirmModal({ open: false, type: '', reqId: '', name: '' });
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) { toast.error('Email is required'); return; }
    setInviting(true);
    try {
      await collegeService.inviteTeacher(collegeId, {
        email: inviteEmail.trim(),
        name:  inviteName.trim(),
      });
      toast.success(`Invitation sent to ${inviteEmail}`);
      setInviteOpen(false);
      setInviteEmail('');
      setInviteName('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send invite');
    } finally {
      setInviting(false);
    }
  };

  if (loading) return <PageLoader label="Loading dashboard…" />;

  if (!collegeId) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.noCollege}>
          <h2>No College Linked</h2>
          <p>Your account is not linked to a college yet.</p>
        </div>
      </div>
    );
  }

  const stats = [
    {
      icon: <FiUsers />,
      value: college?.totalStudents ?? 0,
      label: 'Total Students',
      color: 'primary',
    },
    {
      icon: <FiBookOpen />,
      value: teachers.length,
      label: 'Total Teachers',
      color: 'secondary',
    },
    {
      icon: <FiAward />,
      value: requests.length,
      label: 'Pending Requests',
      color: 'accent',
    },
    {
      icon: <FiTrendingUp />,
      value: college?.avgScorePct ? `${college.avgScorePct}%` : '—',
      label: 'Avg Score',
      color: 'success',
    },
  ];

  return (
    <div className={styles.wrapper}>
      <div className={styles.container}>

        {/* ── Page header ─────────────────────────── */}
        <motion.div
          className={styles.pageHeader}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className={styles.headerLeft}>
            {college?.logoUrl && (
              <img src={college.logoUrl} alt={college.name} className={styles.collegeLogo} />
            )}
            <div>
              <h1>{college?.name || 'College Dashboard'}</h1>
              <div className={styles.codeBadge}>
                <span>{college?.code}</span>
                {college?.isVerified && (
                  <span className={styles.verifiedChip}>✓ Verified</span>
                )}
              </div>
            </div>
          </div>

          <button
            className={styles.inviteBtn}
            onClick={() => setInviteOpen(true)}
          >
            <FiMail size={15} /> Invite Teacher
          </button>
        </motion.div>

        {/* ── Stats ───────────────────────────────── */}
        <div className={styles.statsGrid}>
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              className={`${styles.statCard} ${styles[`stat_${s.color}`]}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.07 }}
            >
              <span className={styles.statIcon}>{s.icon}</span>
              <div>
                <span className={styles.statValue}>{s.value}</span>
                <span className={styles.statLabel}>{s.label}</span>
              </div>
            </motion.div>
          ))}
        </div>

        <div className={styles.grid}>

          {/* ── Pending requests ─────────────────── */}
          <motion.div
            className={styles.card}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.15 }}
          >
            <div className={styles.cardHeader}>
              <h2>Pending Join Requests</h2>
              <Link to="/college/students" className={styles.viewAll}>
                View All <FiChevronRight size={14} />
              </Link>
            </div>

            {requests.length === 0 ? (
              <div className={styles.empty}>
                <p>No pending requests</p>
              </div>
            ) : (
              <div className={styles.requestList}>
                {requests.map(req => (
                  <div key={req._id} className={styles.requestRow}>
                    <div className={styles.requestAvatar}>
                      {req.student?.avatarUrl ? (
                        <img src={req.student.avatarUrl} alt={req.student.name} />
                      ) : (
                        <span>{req.student?.name?.charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <div className={styles.requestInfo}>
                      <strong>{req.student?.name}</strong>
                      <span>{req.student?.email}</span>
                      {req.message && (
                        <em className={styles.reqMessage}>"{req.message}"</em>
                      )}
                    </div>
                    <div className={styles.requestActions}>
                      <button
                        className={styles.approveBtn}
                        onClick={() => handleApprove(req)}
                        disabled={actionId === req._id}
                        title="Approve"
                      >
                        <FiCheck size={14} />
                      </button>
                      <button
                        className={styles.rejectBtn}
                        onClick={() => handleReject(req)}
                        disabled={actionId === req._id}
                        title="Reject"
                      >
                        <FiX size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          {/* ── Teachers quick list ───────────────── */}
          <motion.div
            className={styles.card}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.2 }}
          >
            <div className={styles.cardHeader}>
              <h2>Teachers</h2>
              <Link to="/college/teachers" className={styles.viewAll}>
                Manage <FiChevronRight size={14} />
              </Link>
            </div>

            {teachers.length === 0 ? (
              <div className={styles.empty}>
                <p>No teachers yet</p>
                <button
                  className={styles.emptyBtn}
                  onClick={() => setInviteOpen(true)}
                >
                  <FiMail size={14} /> Invite First Teacher
                </button>
              </div>
            ) : (
              <div className={styles.teacherList}>
                {teachers.slice(0, 5).map(t => (
                  <div key={t._id} className={styles.teacherRow}>
                    <div className={styles.teacherAvatar}>
                      {t.avatarUrl ? (
                        <img src={t.avatarUrl} alt={t.name} />
                      ) : (
                        <span>{t.name?.charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <div className={styles.teacherInfo}>
                      <strong>{t.name}</strong>
                      <span>{t.studentCount} student{t.studentCount !== 1 ? 's' : ''}</span>
                    </div>
                  </div>
                ))}
                {teachers.length > 5 && (
                  <Link to="/college/teachers" className={styles.moreLink}>
                    +{teachers.length - 5} more teachers →
                  </Link>
                )}
              </div>
            )}
          </motion.div>
        </div>

        {/* ── Quick links ──────────────────────────── */}
        <motion.div
          className={styles.quickLinks}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.25 }}
        >
          <Link to="/college/students" className={styles.quickLink}>
            <FiUsers size={20} />
            <span>Manage Students</span>
            <FiChevronRight size={16} className={styles.arrow} />
          </Link>
          <Link to="/college/teachers" className={styles.quickLink}>
            <FiBookOpen size={20} />
            <span>Manage Teachers</span>
            <FiChevronRight size={16} className={styles.arrow} />
          </Link>
          <Link to="/college/departments" className={styles.quickLink}>
            <FiGrid size={20} />
            <span>Departments</span>
            <FiChevronRight size={16} className={styles.arrow} />
          </Link>
          <Link to="/leaderboard" className={styles.quickLink}>
            <FiAward size={20} />
            <span>View Leaderboard</span>
            <FiChevronRight size={16} className={styles.arrow} />
          </Link>
        </motion.div>
      </div>

      {/* ── Confirm modal ───────────────────────────── */}
      <ConfirmModal
        isOpen={confirmModal.open}
        variant={confirmModal.type === 'approve' ? 'info' : 'danger'}
        title={confirmModal.type === 'approve'
          ? `Approve ${confirmModal.name}?`
          : `Reject ${confirmModal.name}?`}
        message={confirmModal.type === 'approve'
          ? `${confirmModal.name} will become a member of your college.`
          : `${confirmModal.name}'s request will be rejected.`}
        confirmText={confirmModal.type === 'approve' ? 'Approve' : 'Reject'}
        cancelText="Cancel"
        loading={!!actionId}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmModal({ open: false, type: '', reqId: '', name: '' })}
      />

      {/* ── Invite teacher modal ─────────────────────── */}
      {inviteOpen && (
        <div className={styles.modalBackdrop} data-lenis-prevent>
          <div className={styles.modal} data-lenis-prevent>
            <div className={styles.modalHeader}>
              <h2><FiMail size={18} /> Invite Teacher</h2>
              <button
                className={styles.modalClose}
                onClick={() => setInviteOpen(false)}
              >
                <FiX />
              </button>
            </div>
            <form onSubmit={handleInvite}>
              <div className={styles.modalField}>
                <label>Email Address *</label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={e => setInviteEmail(e.target.value)}
                  placeholder="teacher@example.com"
                  disabled={inviting}
                  autoFocus
                />
              </div>
              <div className={styles.modalField}>
                <label>Name (optional)</label>
                <input
                  type="text"
                  value={inviteName}
                  onChange={e => setInviteName(e.target.value)}
                  placeholder="Teacher's name"
                  disabled={inviting}
                />
              </div>
              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.modalCancelBtn}
                  onClick={() => setInviteOpen(false)}
                  disabled={inviting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.modalSubmitBtn}
                  disabled={inviting}
                >
                  {inviting ? 'Sending…' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}