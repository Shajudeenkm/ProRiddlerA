// client/src/Pages/student/ClassJoin.jsx

import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link }      from 'react-router-dom';
import { motion, AnimatePresence }           from 'framer-motion';
import {
  FiUsers, FiCheckCircle, FiClock,
  FiArrowRight, FiAlertCircle, FiHome,
  FiLayers, FiCalendar,
} from 'react-icons/fi';
import toast                  from 'react-hot-toast';
import { classGroupService }  from '@/services/classGroupService';
import { useAuth }            from '@/store/AuthContext';
import { useAuthPrompt }      from '@/Components/AuthPromptModal/AuthPromptModal';
import styles                 from './ClassJoin.module.scss';

// Session storage key — stores join intent for guests
const INTENT_KEY = 'proriddler_class_join_intent';

export default function ClassJoin() {
  const { code }                                         = useParams();
  const { user, isAuthenticated, loading: authLoading }  = useAuth();
  const { prompt }                                       = useAuthPrompt();
  const navigate                                         = useNavigate();

  const [preview,  setPreview]  = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');
  const [joining,  setJoining]  = useState(false);
  const [joined,   setJoined]   = useState(false);

  // ── Validate code format (6 hex chars) ───────────────
  const isValidCode = code && /^[0-9a-f]{6}$/i.test(code);

  // ── Load class preview ────────────────────────────────
  const loadPreview = useCallback(async () => {
    if (!isValidCode) {
      setError('Invalid class code format.');
      setLoading(false);
      return;
    }
    try {
      const data = await classGroupService.previewByCode(code);
      setPreview(data.preview);
    } catch (err) {
      const msg = err.response?.data?.message || 'Class not found or no longer active.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [code, isValidCode]);

  // ── Auto-join after login (intent stored in sessionStorage) ──
  useEffect(() => {
    if (authLoading) return;

    if (isAuthenticated && user?.role === 'student') {
      const raw = sessionStorage.getItem(INTENT_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed.code === code) {
            sessionStorage.removeItem(INTENT_KEY);
            handleJoin(true);
            return;
          }
        } catch { /* ignore */ }
        sessionStorage.removeItem(INTENT_KEY);
      }
    }

    loadPreview();
  }, [authLoading, isAuthenticated, code]); // eslint-disable-line

  // ── Join class ────────────────────────────────────────
  const handleJoin = async (silent = false) => {
    setJoining(true);
    try {
      await classGroupService.joinViaCode(code);
      setJoined(true);
      if (!silent) toast.success('Joined class successfully!');
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not join class.';
      if (err.response?.status === 409) {
        // Already in class — treat as success
        setJoined(true);
        if (!silent) toast.success('You are already in this class!');
      } else {
        toast.error(msg);
      }
    } finally {
      setJoining(false);
    }
  };

  // ── Guest action — store intent then redirect ─────────
  const handleGuestJoin = () => {
    sessionStorage.setItem(INTENT_KEY, JSON.stringify({ code }));
    // Use AuthPromptModal if available, otherwise direct to signup
    prompt({
      feature: `Joining "${preview?.name || 'this class'}"`,
      title:   'Sign up to join this class!',
      message: 'Create a free student account to join your teacher\'s class and access assignments.',
    });
  };

  // ── Loading ───────────────────────────────────────────
  if (authLoading || loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loaderWrap}>
          <div className={styles.spinner} />
          <span>Loading class…</span>
        </div>
      </div>
    );
  }

  // ── Error state ───────────────────────────────────────
  if (error) {
    return (
      <div className={styles.page}>
        <motion.div
          className={styles.errorCard}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className={styles.errorIcon}><FiAlertCircle /></div>
          <h2>Class Not Found</h2>
          <p>{error}</p>
          <Link to="/" className={styles.homeBtn}>
            <FiHome /> Go Home
          </Link>
        </motion.div>
      </div>
    );
  }

  const cls          = preview;
  const owner        = cls?.owner;
  const studentCount = cls?.studentCount || 0;

  return (
    <div className={styles.page}>
      {/* Background orbs */}
      <div className={styles.orbRed}    aria-hidden="true" />
      <div className={styles.orbYellow} aria-hidden="true" />

      <motion.div
        className={styles.card}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        {/* ── Header strip ──────────────────────────── */}
        <div className={styles.cardHeader}>
          <div className={styles.platformBadge}>Pro Riddler</div>
          <p className={styles.cardHeaderSub}>Class Invitation</p>
        </div>

        {/* ── Card body ─────────────────────────────── */}
        <div className={styles.cardBody}>

          {/* Class icon + name */}
          <div className={styles.classRow}>
            <div className={styles.classIcon}>
              <FiLayers size={28} />
            </div>
            <div className={styles.classInfo}>
              <h2 className={styles.className}>{cls?.name}</h2>
              {cls?.semester && (
                <span className={styles.semesterBadge}>
                  <FiCalendar size={11} /> {cls.semester}
                </span>
              )}
              {cls?.academicYear && (
                <span className={styles.semesterBadge}>
                  {cls.academicYear}
                </span>
              )}
            </div>
          </div>

          {/* Description */}
          {cls?.description && (
            <p className={styles.classDesc}>{cls.description}</p>
          )}

          {/* Teacher info */}
          {owner && (
            <div className={styles.teacherStrip}>
              <div className={styles.teacherAvatar}>
                {owner.avatarUrl
                  ? <img src={owner.avatarUrl} alt={owner.name} />
                  : <span>{owner.name?.[0]?.toUpperCase() || 'T'}</span>
                }
              </div>
              <div className={styles.teacherInfo}>
                <span className={styles.teacherLabel}>Teacher</span>
                <strong>{owner.name}</strong>
                {owner.bio && (
                  <p className={styles.teacherBio}>{owner.bio}</p>
                )}
              </div>
            </div>
          )}

          {/* Student count */}
          <div className={styles.statsRow}>
            <div className={styles.statItem}>
              <FiUsers size={14} />
              <span>{studentCount} student{studentCount !== 1 ? 's' : ''} enrolled</span>
            </div>
          </div>

          {/* Invite code display */}
          <div className={styles.codeDisplay}>
            <span className={styles.codeLabel}>Class Code</span>
            <div className={styles.codeValue}>
              {(code || '').split('').map((ch, i) => (
                <span key={i} className={styles.codeChar}>{ch}</span>
              ))}
            </div>
          </div>

          {/* ── Status / result banner ────────────────── */}
          <AnimatePresence mode="wait">
            {joined && (
              <motion.div
                key="joined"
                className={`${styles.statusBanner} ${styles.success}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                <FiCheckCircle />
                <div>
                  <strong>Joined successfully!</strong>
                  <span>You are now a member of {cls?.name}.</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Non-student role notice ───────────────── */}
          {isAuthenticated && user?.role !== 'student' && !joined && (
            <div className={styles.roleNotice}>
              <FiAlertCircle size={16} />
              <p>
                Only student accounts can join classes.
                You are logged in as a <strong>{user.role}</strong>.
              </p>
            </div>
          )}

          {/* ── Actions ──────────────────────────────── */}
          <div className={styles.actions}>

            {/* Guest */}
            {!isAuthenticated && !joined && (
              <>
                <button
                  className={styles.primaryBtn}
                  onClick={handleGuestJoin}
                >
                  Sign Up to Join This Class
                  <FiArrowRight size={15} />
                </button>
                <Link
                  to={`/login?from=/join-class/${code}`}
                  className={styles.outlineBtn}
                >
                  I have an account — Log In
                </Link>
                <p className={styles.guestNote}>
                  Your join will be processed automatically after login.
                </p>
              </>
            )}

            {/* Student — not yet joined */}
            {isAuthenticated && user?.role === 'student' && !joined && (
              <button
                className={styles.primaryBtn}
                onClick={() => handleJoin(false)}
                disabled={joining}
              >
                {joining
                  ? 'Joining…'
                  : `Join ${cls?.name}`
                }
                {!joining && <FiArrowRight size={15} />}
              </button>
            )}

            {/* After join — navigation options */}
            {joined && (
              <>
                <Link to="/assignments" className={styles.primaryBtn}>
                  View My Assignments <FiArrowRight size={15} />
                </Link>
                <Link to="/profile" className={styles.outlineBtn}>
                  Go to Profile
                </Link>
              </>
            )}

            {/* Non-student */}
            {isAuthenticated && user?.role !== 'student' && (
              <Link to="/" className={styles.outlineBtn}>
                <FiHome size={14} /> Back to Home
              </Link>
            )}

            {/* Always show home link */}
            {!joined && (
              <Link to="/" className={styles.homeLink}>
                <FiHome size={13} /> Back to Home
              </Link>
            )}
          </div>

          {/* ── Benefits (guest only) ─────────────────── */}
          {!isAuthenticated && (
            <div className={styles.benefits}>
              {[
                '✓ Get quiz assignments from your teacher',
                '✓ Track your scores and progress',
                '✓ Appear on the class leaderboard',
              ].map(b => (
                <div key={b} className={styles.benefit}>{b}</div>
              ))}
            </div>
          )}

        </div>
      </motion.div>
    </div>
  );
}