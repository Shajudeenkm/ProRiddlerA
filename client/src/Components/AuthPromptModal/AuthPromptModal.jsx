// AuthPromptModal.jsx — Friendly prompt when a guest tries to access
// a protected feature (start quiz, leaderboard etc.).
//
// Reusable via context: useAuthPrompt().prompt({ feature: 'Take a quiz' })
//
// Usage in any component:
//   const { prompt } = useAuthPrompt();
//   <button onClick={() => prompt({ feature: 'Take a quiz' })}>Start</button>

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiLock, FiCheck, FiUserPlus, FiLogIn } from 'react-icons/fi';
import styles from './AuthPromptModal.module.scss';

/* ═══════════════════════════════════════════════════════════ */
/* Context                                                     */
/* ═══════════════════════════════════════════════════════════ */
const AuthPromptContext = createContext(null);

export function AuthPromptProvider({ children }) {
  const [config, setConfig] = useState(null);

  const prompt = useCallback((options = {}) => {
    setConfig({
      feature: options.feature || 'Continue',
      title:   options.title   || 'Sign up to continue',
      message: options.message || null,
    });
  }, []);

  const close = useCallback(() => setConfig(null), []);

  return (
    <AuthPromptContext.Provider value={{ prompt, close }}>
      {children}
      <AuthPromptModal config={config} onClose={close} />
    </AuthPromptContext.Provider>
  );
}

export function useAuthPrompt() {
  const ctx = useContext(AuthPromptContext);
  if (!ctx) throw new Error('useAuthPrompt must be used inside AuthPromptProvider');
  return ctx;
}

/* ═══════════════════════════════════════════════════════════ */
/* Modal component                                             */
/* ═══════════════════════════════════════════════════════════ */
function AuthPromptModal({ config, onClose }) {
  const location = useLocation();
  const isOpen = Boolean(config);

  /* Body scroll lock */
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [isOpen]);

  /* Escape to close */
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!config) return null;

  /* After signup/login, route back here */
  const returnState = { from: location };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className={styles.backdrop}
          data-lenis-prevent
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            className={styles.modal}
            data-lenis-prevent
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.9, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 24 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Close X */}
            <button
              type="button"
              className={styles.closeBtn}
              onClick={onClose}
              aria-label="Close"
            >
              <FiX />
            </button>

            {/* Gradient header */}
            <div className={styles.headerStrip}>
              <div className={styles.iconCircle}>
                <FiLock />
              </div>
              <h2 className={styles.headerTitle}>{config.title}</h2>
              <p className={styles.headerSub}>
                <strong>{config.feature}</strong> requires a free account
              </p>
            </div>

            {/* Body */}
            <div className={styles.body}>
              {config.message && (
                <p className={styles.message}>{config.message}</p>
              )}

              {/* Why sign up */}
              <ul className={styles.featureList}>
                <li className={styles.featureItem}>
                  <span className={styles.featureIcon}><FiCheck /></span>
                  Track your progress across all 6 languages
                </li>
                <li className={styles.featureItem}>
                  <span className={styles.featureIcon}><FiCheck /></span>
                  Compete on the global leaderboard
                </li>
                <li className={styles.featureItem}>
                  <span className={styles.featureIcon}><FiCheck /></span>
                  Earn perfect score badges — free forever
                </li>
              </ul>
            </div>

            {/* Actions */}
            <div className={styles.footer}>
              <Link
                to="/signup"
                state={returnState}
                className={styles.signupBtn}
                onClick={onClose}
              >
                <FiUserPlus /> Sign Up Free
              </Link>
              <Link
                to="/login"
                state={returnState}
                className={styles.loginBtn}
                onClick={onClose}
              >
                <FiLogIn /> I have an account
              </Link>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={onClose}
              >
                Maybe later
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}