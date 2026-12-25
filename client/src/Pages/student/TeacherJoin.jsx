// \client\src\Pages\student\TeacherJoin.jsx

import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiUser, FiUsers, FiCheckCircle, FiClock,
  FiArrowRight, FiAlertCircle, FiHome,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { teacherService } from '@/services/teacherService';
import { useAuth } from '@/store/AuthContext';
import styles from './TeacherJoin.module.scss';

// Store join intent for guests (sessionStorage)
const INTENT_KEY = 'proriddler_join_intent';

export default function TeacherJoin() {
  const { code }                   = useParams();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const navigate                   = useNavigate();

  const [preview, setPreview]      = useState(null);
  const [loading, setLoading]      = useState(true);
  const [error, setError]          = useState('');
  const [joining, setJoining]      = useState(false);
  const [joined, setJoined]        = useState(false);
  const [relationship, setRel]     = useState(null);

  // Load teacher preview
  const loadPreview = useCallback(async () => {
    if (!code || !/^\d{5}$/.test(code)) {
      setError('Invalid invite code format.');
      setLoading(false);
      return;
    }
    try {
      const data = await teacherService.getTeacherPreview(code);
      setPreview(data);
      setRel(data.relationship);
    } catch (err) {
      const msg = err.response?.data?.message || 'Invalid or expired invite code.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [code]);

  // After auth loads, check for stored intent
  useEffect(() => {
    if (authLoading) return;

    // If guest stored intent before login → execute it now
    if (isAuthenticated && user?.role === 'student') {
      const intent = sessionStorage.getItem(INTENT_KEY);
      if (intent) {
        try {
          const parsed = JSON.parse(intent);
          if (parsed.code === code) {
            sessionStorage.removeItem(INTENT_KEY);
            // Auto-join after login
            handleJoin(true);
            return;
          }
        } catch { /* ignore */ }
        sessionStorage.removeItem(INTENT_KEY);
      }
    }

    loadPreview();
  }, [authLoading, isAuthenticated, code]); // eslint-disable-line

  const handleJoin = async (silent = false) => {
    setJoining(true);
    try {
      const data = await teacherService.joinViaCode(code);
      setJoined(true);
      setRel(data.relationship);
      if (!silent) toast.success('Join request sent! Waiting for approval.');
      loadPreview(); // refresh relationship status
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not send join request.';
      toast.error(msg);
    } finally {
      setJoining(false);
    }
  };

  const handleGuestAction = (target) => {
    // Store intent so after login/signup we auto-join
    sessionStorage.setItem(INTENT_KEY, JSON.stringify({ code, target }));
    navigate(target, { state: { from: { pathname: `/join/${code}` } } });
  };

  // ─── Loading ────────────────────────────────────────
  if (authLoading || loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loaderWrap}>
          <div className={styles.spinner} />
          <span>Loading invite...</span>
        </div>
      </div>
    );
  }

  // ─── Error ──────────────────────────────────────────
  if (error) {
    return (
      <div className={styles.page}>
        <motion.div
          className={styles.errorCard}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className={styles.errorIcon}><FiAlertCircle /></div>
          <h2>Invalid Invite</h2>
          <p>{error}</p>
          <Link to="/" className={styles.homeBtn}>
            <FiHome /> Go Home
          </Link>
        </motion.div>
      </div>
    );
  }

  const teacher      = preview?.teacher;
  const studentCount = preview?.studentCount || 0;

  // ─── Relationship status (already joined / pending / etc.) ──
  const relStatus = rel?.status || relationship?.status;

  const statusMessages = {
    active:   { icon: <FiCheckCircle />, text: "You're already in this class!", color: 'success' },
    pending:  { icon: <FiClock />,       text: 'Your request is pending approval.', color: 'warning' },
    rejected: { icon: <FiAlertCircle />, text: 'Your previous request was rejected.', color: 'error' },
    removed:  { icon: <FiAlertCircle />, text: 'You were removed from this class.', color: 'error' },
  };

  const statusInfo = statusMessages[relStatus];

  return (
    <div className={styles.page}>
      {/* Background orbs */}
      <div className={styles.orbRed} />
      <div className={styles.orbYellow} />

      <motion.div
        className={styles.card}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        {/* Header strip */}
        <div className={styles.cardHeader}>
          <div className={styles.platformBadge}>Pro Riddler</div>
          <p className={styles.cardHeaderSub}>Class Invitation</p>
        </div>

        {/* Teacher info */}
        <div className={styles.cardBody}>
          <div className={styles.teacherRow}>
            <div className={styles.avatarCircle}>
              {teacher?.avatarUrl
                ? <img src={teacher.avatarUrl} alt={teacher.name} />
                : <span>{teacher?.name?.[0]?.toUpperCase() || 'T'}</span>
              }
            </div>
            <div className={styles.teacherInfo}>
              <h2 className={styles.teacherName}>{teacher?.name}</h2>
              {teacher?.college && (
                <p className={styles.teacherCollege}>
                  {teacher.college.name}
                  {teacher.college.code && (
                    <span className={styles.collegeCode}>{teacher.college.code}</span>
                  )}
                </p>
              )}
              <div className={styles.studentCount}>
                <FiUsers size={13} />
                <span>{studentCount} student{studentCount !== 1 ? 's' : ''} in class</span>
              </div>
            </div>
          </div>

          {/* Bio */}
          {teacher?.bio && (
            <p className={styles.teacherBio}>{teacher.bio}</p>
          )}

          {/* Invite code display */}
          <div className={styles.codeDisplay}>
            <span className={styles.codeLabel}>Invite Code</span>
            <div className={styles.codeValue}>
              {code.split('').map((d, i) => (
                <span key={i} className={styles.codeDigit}>{d}</span>
              ))}
            </div>
          </div>

          {/* ── Already has relationship ─────────────── */}
          <AnimatePresence mode="wait">
            {statusInfo && (
              <motion.div
                key="status"
                className={`${styles.statusBanner} ${styles[statusInfo.color]}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                {statusInfo.icon}
                <span>{statusInfo.text}</span>
              </motion.div>
            )}

            {/* ── Just joined ──────────────────────── */}
            {joined && !statusInfo && (
              <motion.div
                key="joined"
                className={`${styles.statusBanner} ${styles.success}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <FiCheckCircle />
                <span>Request sent! Waiting for {teacher?.name} to approve.</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Actions ──────────────────────────────── */}
          <div className={styles.actions}>

            {/* Guest user */}
            {!isAuthenticated && !joined && (
              <>
                <button
                  className={styles.primaryBtn}
                  onClick={() => handleGuestAction('/signup')}
                >
                  Sign Up Free to Join
                  <FiArrowRight />
                </button>
                <button
                  className={styles.outlineBtn}
                  onClick={() => handleGuestAction('/login')}
                >
                  I have an account — Log In
                </button>
                <p className={styles.guestNote}>
                  Your join request will be sent automatically after login.
                </p>
              </>
            )}

            {/* Logged in student — no relationship yet */}
            {isAuthenticated && user?.role === 'student' && !relStatus && !joined && (
              <button
                className={styles.primaryBtn}
                onClick={() => handleJoin(false)}
                disabled={joining}
              >
                {joining ? 'Sending request...' : `Request to Join ${teacher?.name}'s Class`}
                {!joining && <FiArrowRight />}
              </button>
            )}

            {/* Logged in student — rejected/removed — can retry */}
            {isAuthenticated && user?.role === 'student' &&
              (relStatus === 'rejected' || relStatus === 'removed') && (
              <button
                className={styles.primaryBtn}
                onClick={() => handleJoin(false)}
                disabled={joining}
              >
                {joining ? 'Sending...' : 'Send New Request'}
                {!joining && <FiArrowRight />}
              </button>
            )}

            {/* Teacher viewer */}
            {isAuthenticated && user?.role === 'teacher' && (
              <div className={styles.teacherView}>
                <FiUser size={18} />
                <p>
                  You are viewing this as a teacher.
                  {preview?.canRequestCopy && (
                    <> Check assignments from this teacher from the invite link.</>
                  )}
                </p>
              </div>
            )}

            {/* Active — go to assignments */}
            {relStatus === 'active' && (
              <Link to="/assignments" className={styles.primaryBtn}>
                View My Assignments <FiArrowRight />
              </Link>
            )}

            {/* Home link */}
            <Link to="/" className={styles.homeLink}>
              <FiHome size={13} /> Back to Home
            </Link>
          </div>

          {/* Benefits strip */}
          {!isAuthenticated && (
            <div className={styles.benefits}>
              {[
                '✓ Track your assignment scores',
                '✓ Receive quizzes from your teacher',
                '✓ Appear on the class leaderboard',
              ].map((b) => (
                <div key={b} className={styles.benefit}>{b}</div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}