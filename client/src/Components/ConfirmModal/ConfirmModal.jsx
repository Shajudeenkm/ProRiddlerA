// ConfirmModal.jsx — Reusable animated confirmation dialog.
// Replaces all window.confirm() across the project.
//
// Usage:
//   <ConfirmModal
//     isOpen={showConfirm}
//     variant="danger"          ← 'danger' | 'warning' | 'info'
//     title="Deactivate User?"
//     message="They will be logged out and cannot log in."
//     confirmText="Deactivate"
//     cancelText="Cancel"
//     loading={deleting}
//     onConfirm={handleDelete}
//     onCancel={() => setShowConfirm(false)}
//   />

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiAlertTriangle, FiAlertCircle, FiInfo } from 'react-icons/fi';
import styles from './ConfirmModal.module.scss';

const ICONS = {
  danger:  <FiAlertTriangle />,
  warning: <FiAlertCircle />,
  info:    <FiInfo />,
};

export default function ConfirmModal({
  isOpen       = false,
  variant      = 'danger',
  title        = 'Are you sure?',
  message      = '',
  confirmText  = 'Confirm',
  cancelText   = 'Cancel',
  loading      = false,
  onConfirm,
  onCancel,
}) {
  /* Body scroll lock */
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [isOpen]);

  /* Close on Escape */
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !loading) onCancel?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, loading, onCancel]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className={styles.backdrop}
          data-lenis-prevent
          onClick={() => !loading && onCancel?.()}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            className={styles.modal}
            data-lenis-prevent
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.88, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: 24 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Icon */}
            <div className={styles.iconStrip}>
              <div className={`${styles.iconCircle} ${styles[variant]}`}>
                {ICONS[variant]}
              </div>
            </div>

            {/* Body */}
            <div className={styles.body}>
              <h3 className={styles.title}>{title}</h3>
              {message && <p className={styles.message}>{message}</p>}
            </div>

            {/* Footer */}
            <div className={styles.footer}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={onCancel}
                disabled={loading}
              >
                {cancelText}
              </button>
              <button
                type="button"
                className={`${styles.confirmBtn} ${styles[variant]}`}
                onClick={onConfirm}
                disabled={loading}
              >
                {loading ? 'Please wait…' : confirmText}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}