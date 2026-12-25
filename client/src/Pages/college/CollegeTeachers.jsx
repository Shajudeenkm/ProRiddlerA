// client/src/Pages/college/CollegeTeachers.jsx

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  FiBookOpen, FiMail, FiUsers, FiX,
} from 'react-icons/fi';
import { useAuth }        from '@/store/AuthContext';
import { collegeService } from '@/services/collegeService';
import PageLoader         from '@/Components/PageLoader/PageLoader';
import styles             from './CollegeTeachers.module.scss';

export default function CollegeTeachers() {
  const { user }  = useAuth();
  const collegeId = user?.college;

  const [teachers,   setTeachers]   = useState([]);
  const [loading,    setLoading]    = useState(true);

  // Invite modal
  const [inviteOpen,  setInviteOpen]  = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName,  setInviteName]  = useState('');
  const [inviting,    setInviting]    = useState(false);

  const load = useCallback(async () => {
    if (!collegeId) { setLoading(false); return; }
    try {
      const data = await collegeService.getTeachers(collegeId);
      setTeachers(data.teachers || []);
    } catch {
      toast.error('Failed to load teachers');
    } finally {
      setLoading(false);
    }
  }, [collegeId]);

  useEffect(() => { load(); }, [load]);

  // Close modal on Escape
  useEffect(() => {
    if (!inviteOpen) return;
    const handler = (e) => { if (e.key === 'Escape') setInviteOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [inviteOpen]);

  // Body scroll lock when modal open
  useEffect(() => {
    document.body.style.overflow = inviteOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [inviteOpen]);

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

  if (loading) return <PageLoader label="Loading teachers…" />;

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
            <h1><FiBookOpen size={22} /> College Teachers</h1>
            <p className={styles.subtitle}>
              {teachers.length} teacher{teachers.length !== 1 ? 's' : ''} in your college
            </p>
          </div>
          <button
            className={styles.inviteBtn}
            onClick={() => setInviteOpen(true)}
          >
            <FiMail size={15} /> Invite Teacher
          </button>
        </motion.div>

        {/* ── Teachers grid ────────────────────────── */}
        {teachers.length === 0 ? (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>👨‍🏫</span>
            <p>No teachers in your college yet</p>
            <button
              className={styles.emptyBtn}
              onClick={() => setInviteOpen(true)}
            >
              <FiMail size={14} /> Invite First Teacher
            </button>
          </div>
        ) : (
          <div className={styles.grid}>
            {teachers.map((t, i) => (
              <motion.div
                key={t._id}
                className={styles.teacherCard}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: i * 0.06 }}
              >
                {/* Avatar */}
                <div className={styles.cardAvatar}>
                  {t.avatarUrl ? (
                    <img src={t.avatarUrl} alt={t.name} />
                  ) : (
                    <span>{t.name?.charAt(0).toUpperCase()}</span>
                  )}
                </div>

                {/* Info */}
                <div className={styles.cardInfo}>
                  <h3>{t.name}</h3>
                  <span className={styles.cardEmail}>{t.email}</span>
                  {t.bio && (
                    <p className={styles.cardBio}>{t.bio}</p>
                  )}
                </div>

                {/* Stats */}
                <div className={styles.cardStats}>
                  <div className={styles.statItem}>
                    <FiUsers size={14} />
                    <span>
                      {t.studentCount} student{t.studentCount !== 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                {/* Joined date */}
                <div className={styles.cardFooter}>
                  <span className={styles.joinedDate}>
                    Joined {new Date(t.createdAt).toLocaleDateString('en-IN', {
                      month: 'short', year: 'numeric',
                    })}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* ── Invite modal ─────────────────────────────── */}
      {inviteOpen && (
        <div
          className={styles.modalBackdrop}
          data-lenis-prevent
          onClick={(e) => { if (e.target === e.currentTarget) setInviteOpen(false); }}
        >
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

            <p className={styles.modalSubtitle}>
              Send an email invitation to a teacher to join your college.
            </p>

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
                  className={styles.cancelBtn}
                  onClick={() => setInviteOpen(false)}
                  disabled={inviting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.submitBtn}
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