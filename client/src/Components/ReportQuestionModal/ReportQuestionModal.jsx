// client/src/Components/ReportQuestionModal/ReportQuestionModal.jsx
//
// Teacher reports a question issue to admin.
// Triggered from: QuestionDetailModal, TeacherQuestionManager
//
// Rules:
//   - Only one pending report per question per teacher (409 handled)
//   - description: min 20, max 500 chars
//   - category: required select
//   - Sanitization: server-side via sanitizeInput middleware

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiFlag, FiX, FiAlertTriangle } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { questionService } from '../../services/questionService';
import styles from './ReportQuestionModal.module.scss';

const CATEGORIES = [
  { value: '',              label: 'Select a category...' },
  { value: 'wrong_answer',  label: '❌ Wrong Answer' },
  { value: 'typo',          label: '✏️ Typo / Grammar Error' },
  { value: 'outdated',      label: '📅 Outdated Information' },
  { value: 'misleading',    label: '⚠️ Misleading / Confusing' },
  { value: 'other',         label: '💬 Other Issue' },
];

const MIN_DESC = 20;
const MAX_DESC = 500;

export default function ReportQuestionModal({
  questionId,
  questionTitle = '',
  onClose,
  onSuccess,
}) {
  const [category,    setCategory]    = useState('');
  const [description, setDescription] = useState('');
  const [touched,     setTouched]     = useState(false);
  const [submitting,  setSubmitting]  = useState(false);

  /* Body scroll lock */
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  /* Escape key */
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape' && !submitting) onClose?.();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [submitting, onClose]);

  const descLength   = description.trim().length;
  const descValid    = descLength >= MIN_DESC && descLength <= MAX_DESC;
  const categoryValid = category !== '';
  const isValid      = descValid && categoryValid;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!isValid || submitting) return;

    setSubmitting(true);
    try {
      await questionService.reportQuestion(questionId, {
        category,
        description: description.trim(),
      });
      toast.success('Report submitted. Admin will review it shortly.');
      onSuccess?.();
      onClose?.();
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) {
        toast.error('You already have a pending report for this question.');
      } else if (status === 404) {
        toast.error('Question not found.');
      } else {
        toast.error(err?.response?.data?.message || 'Failed to submit report.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const truncatedTitle = questionTitle.length > 80
    ? questionTitle.slice(0, 80) + '…'
    : questionTitle;

  return (
    <AnimatePresence>
      <motion.div
        className={styles.backdrop}
        data-lenis-prevent
        onClick={(e) => { if (e.target === e.currentTarget && !submitting) onClose?.(); }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <motion.div
          className={styles.modal}
          data-lenis-prevent
          initial={{ opacity: 0, scale: 0.88, y: 24 }}
          animate={{ opacity: 1, scale: 1,    y: 0  }}
          exit={{    opacity: 0, scale: 0.88, y: 24 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.headerLeft}>
              <div className={styles.iconCircle}>
                <FiFlag />
              </div>
              <div>
                <h3 className={styles.title}>Report Question</h3>
                {truncatedTitle && (
                  <p className={styles.subtitle}>{truncatedTitle}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={onClose}
              disabled={submitting}
              aria-label="Close"
            >
              <FiX />
            </button>
          </div>

          {/* Info strip */}
          <div className={styles.infoStrip}>
            <FiAlertTriangle className={styles.infoIcon} />
            <p>
              Reports are reviewed by admins. Only one pending report
              per question is allowed at a time.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className={styles.form} noValidate>

            {/* Category */}
            <div className={styles.field}>
              <label htmlFor="report-category" className={styles.label}>
                Issue Category <span className={styles.required}>*</span>
              </label>
              <div className={styles.selectWrapper}>
                <select
                  id="report-category"
                  className={`${styles.select} ${touched && !categoryValid ? styles.inputError : ''}`}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={submitting}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value} disabled={c.value === ''}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              {touched && !categoryValid && (
                <p className={styles.errorMsg}>Please select a category.</p>
              )}
            </div>

            {/* Description */}
            <div className={styles.field}>
              <label htmlFor="report-desc" className={styles.label}>
                Description <span className={styles.required}>*</span>
              </label>
              <textarea
                id="report-desc"
                className={`${styles.textarea} ${
                  touched && !descValid ? styles.inputError : ''
                }`}
                placeholder="Describe the issue in detail (minimum 20 characters)..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={() => setTouched(true)}
                disabled={submitting}
                rows={5}
                maxLength={MAX_DESC}
              />
              <div className={styles.charRow}>
                {touched && !descValid && (
                  <p className={styles.errorMsg}>
                    {descLength < MIN_DESC
                      ? `Minimum ${MIN_DESC} characters required (${descLength} entered).`
                      : `Maximum ${MAX_DESC} characters allowed.`}
                  </p>
                )}
                <span
                  className={`${styles.charCount} ${
                    descLength > MAX_DESC - 50 ? styles.charCountWarn : ''
                  }`}
                >
                  {descLength}/{MAX_DESC}
                </span>
              </div>
            </div>

            {/* Footer */}
            <div className={styles.footer}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.submitBtn}
                disabled={!isValid || submitting}
              >
                {submitting ? (
                  <span className={styles.spinnerRow}>
                    <span className={styles.spinner} />
                    Submitting…
                  </span>
                ) : (
                  <>
                    <FiFlag />
                    Submit Report
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}