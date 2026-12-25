// NotFound.jsx — Friendly 404 page with riddler personality.
// Auto-redirects to home after 10 seconds with visual countdown ring.
// User can cancel the redirect.

import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FiHome, FiPlay, FiX, FiCheck } from 'react-icons/fi';
import { LANGUAGES } from '@/utils/constants';
import styles from './NotFound.module.scss';

/* ─── Constants ───────────────────────────────────────────── */
const REDIRECT_SECONDS = 10;
const RING_RADIUS      = 18;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS; // ~113

/* ─── Animation helpers ───────────────────────────────────── */
const fadeUp = (delay = 0) => ({
  initial:    { opacity: 0, y: 24 },
  animate:    { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] },
});

const scaleIn = (delay = 0) => ({
  initial:    { opacity: 0, scale: 0.6 },
  animate:    { opacity: 1, scale: 1 },
  transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
});

export default function NotFound() {
  const navigate = useNavigate();
  const [remaining, setRemaining] = useState(REDIRECT_SECONDS);
  const [cancelled, setCancelled] = useState(false);
  const timerRef = useRef(null);

  /* ── Countdown ──────────────────────────────────────────── */
  useEffect(() => {
    if (cancelled) return;

    if (remaining <= 0) {
      navigate('/', { replace: true });
      return;
    }

    timerRef.current = setTimeout(() => {
      setRemaining((r) => r - 1);
    }, 1000);

    return () => clearTimeout(timerRef.current);
  }, [remaining, cancelled, navigate]);

  /* ── Cancel handler ─────────────────────────────────────── */
  const handleCancel = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setCancelled(true);
  };

  /* ── Calculated dash offset for the ring ────────────────── */
  const progress = (REDIRECT_SECONDS - remaining) / REDIRECT_SECONDS;
  const dashOffset = RING_CIRCUMFERENCE * progress;

  /* Pick first 4 languages for suggestion chips */
  const suggestions = LANGUAGES.slice(0, 4);

  return (
    <div className={styles.wrapper}>
      <div className={styles.content}>

        {/* Big 404 */}
        <motion.div {...scaleIn(0)}>
          <span className={styles.bigNumber}>404</span>
        </motion.div>

        {/* Riddler quip */}
        <motion.div {...fadeUp(0.15)}>
          <span className={styles.riddler}>
            🧩 The Riddler is Confused
          </span>
        </motion.div>

        {/* Heading */}
        <motion.h1 {...fadeUp(0.2)} className={styles.heading}>
          This page is a mystery we can't solve.
        </motion.h1>

        {/* Message */}
        <motion.p {...fadeUp(0.25)} className={styles.message}>
          The link you followed may be broken, or the page may have been moved.
          Don't worry — let's get you back on track.
        </motion.p>

        {/* Auto-redirect countdown OR cancelled note */}
        <AnimatePresence mode="wait">
          {!cancelled ? (
            <motion.div
              key="countdown"
              className={styles.countdown}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
            >
              {/* SVG ring with countdown */}
              <div className={styles.countdownRing}>
                <svg className={styles.countdownSvg} viewBox="0 0 44 44">
                  {/* Background ring */}
                  <circle
                    className={styles.countdownCircle}
                    cx="22"
                    cy="22"
                    r={RING_RADIUS}
                  />
                  {/* Progress ring (drains as countdown goes) */}
                  <circle
                    className={styles.countdownProgress}
                    cx="22"
                    cy="22"
                    r={RING_RADIUS}
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <span className={styles.countdownNum}>{remaining}</span>
              </div>

              {/* Text */}
              <div className={styles.countdownText}>
                Redirecting to <strong>Home</strong> in {remaining} second{remaining !== 1 ? 's' : ''}…
              </div>

              {/* Cancel button */}
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={handleCancel}
              >
                <FiX /> Cancel
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="cancelled"
              className={styles.cancelledNote}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              <FiCheck /> Auto-redirect cancelled. Stay as long as you like.
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main actions */}
        <motion.div {...fadeUp(0.3)} className={styles.actions}>
          <Link to="/" className={styles.primaryBtn}>
            <FiHome /> Go Home
          </Link>
          <Link to="/quiz/python" className={styles.secondaryBtn}>
            <FiPlay /> Take a Quiz
          </Link>
        </motion.div>

        {/* Suggestion chips */}
        <motion.div {...fadeUp(0.4)}>
          <div className={styles.suggestLabel}>
            Or try one of these
          </div>
          <div className={styles.suggestChips}>
            {suggestions.map((l) => (
              <Link
                key={l.key}
                to={`/quiz/${l.key}`}
                className={styles.chip}
              >
                {l.label}
              </Link>
            ))}
            <Link to="/leaderboard" className={styles.chip}>
              🏆 Leaderboard
            </Link>
          </div>
        </motion.div>

      </div>
    </div>
  );
}