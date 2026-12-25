// client/src/Components/QuestionDetailModal/QuestionDetailModal.jsx
//
// Full question review modal.
// Used in 2 contexts with different behaviour:
//
//   PICKER context (AssignmentCreate Step 2):
//     showAnswer = false  — correctAnswer HIDDEN
//     Shows: Select / Remove toggle button
//
//   MANAGER context (TeacherQuestionManager):
//     showAnswer = true   — correctAnswer SHOWN (own questions only)
//     Shows: Edit button (if source='mine')
//
// Props:
//   question    — question doc from picker/search response
//   isSelected  — boolean (for picker toggle)
//   onSelect    — () => void
//   onDeselect  — () => void
//   onReport    — () => void (opens ReportQuestionModal)
//   onClose     — () => void
//   showAnswer  — boolean (default false)

import { useState, useEffect, useMemo } from 'react';
import { formatQuestionDisplay } from '@/utils/formatQuestion';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiX, FiFlag, FiCheck, FiMinus, FiCode,
  FiTag, FiBookOpen, FiZap,
} from 'react-icons/fi';
import styles from './QuestionDetailModal.module.scss';

const DIFFICULTY_CONFIG = {
  easy:   { label: 'Easy',   color: '#28a745' },
  medium: { label: 'Medium', color: '#f59e0b' },
  hard:   { label: 'Hard',   color: '#dc3545' },
};

const SOURCE_CONFIG = {
  admin:  { label: 'Admin',  bg: 'rgba(8,19,92,0.12)',   color: '#08135c' },
  public: { label: 'Public', bg: 'rgba(40,167,69,0.12)', color: '#28a745' },
  mine:   { label: 'Mine',   bg: 'rgba(242,177,21,0.15)',color: '#b58500' },
};

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function QuestionDetailModal({
  question,
  isSelected  = false,
  onSelect,
  onDeselect,
  onReport,
  onClose,
  showAnswer  = false,
}) {
  const [showExplanation, setShowExplanation] = useState(false);

  /* Body scroll lock */
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  /* Escape key */
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  if (!question) return null;

  const displayQuestion = useMemo(() => formatQuestionDisplay(question), [question]);

  const diffCfg   = DIFFICULTY_CONFIG[question.difficulty] || DIFFICULTY_CONFIG.easy;
  const sourceCfg = SOURCE_CONFIG[question.source] || SOURCE_CONFIG.public;

  const options = question.options
    ? (question.options instanceof Map
        ? Object.fromEntries(question.options)
        : question.options)
    : {};

  const optionKeys  = Object.keys(options).sort();
  const correctKey  = question.correctAnswer?.toLowerCase();

  const tags = Array.isArray(question.tags) ? question.tags : [];

  return (
    <AnimatePresence>
      <motion.div
        className={styles.backdrop}
        data-lenis-prevent
        onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <motion.div
          className={styles.modal}
          data-lenis-prevent
          initial={{ opacity: 0, scale: 0.9, y: 30 }}
          animate={{ opacity: 1, scale: 1,   y: 0  }}
          exit={{    opacity: 0, scale: 0.9, y: 30 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* ── Header ── */}
          <div className={styles.header}>
            <div className={styles.headerMeta}>
              {/* Subject chip */}
              {question.subjectName && (
                <span className={styles.chip}>
                  <FiBookOpen size={11} />
                  {question.subjectName}
                </span>
              )}
              {/* Level chip */}
              {question.level && (
                <span className={styles.chip}>
                  Level {question.level}
                </span>
              )}
              {/* Source chip */}
              <span
                className={styles.sourceChip}
                style={{ background: sourceCfg.bg, color: sourceCfg.color }}
              >
                {sourceCfg.label}
              </span>
              {/* Difficulty chip */}
              <span
                className={styles.diffChip}
                style={{ color: diffCfg.color,
                         background: `${diffCfg.color}18` }}
              >
                {diffCfg.label}
              </span>
              {/* Points */}
              {question.points && (
                <span className={styles.pointsChip}>
                  <FiZap size={11} />
                  {question.points} pts
                </span>
              )}
            </div>

            <button
              type="button"
              className={styles.closeBtn}
              onClick={onClose}
              aria-label="Close"
            >
              <FiX />
            </button>
          </div>

          {/* ── Scrollable body ── */}
          <div className={styles.body}>

            {/* Question text */}
            <div className={styles.section}>
              <p className={styles.questionText}>{displayQuestion.questionText}</p>
            </div>

            {/* Code snippet */}
            {displayQuestion.displayCodeSnippet && (
              <div className={styles.section}>
                <div className={styles.codeHeader}>
                  <FiCode size={13} />
                  <span>Code</span>
                </div>
                <pre className={styles.codeBlock}>
                  <code>{displayQuestion.displayCodeSnippet}</code>
                </pre>
              </div>
            )}

            {/* Options */}
            <div className={styles.section}>
              <p className={styles.sectionLabel}>Options</p>
              <div className={styles.optionsList}>
                {optionKeys.map((key, idx) => {
                  const isCorrect = showAnswer && key === correctKey;
                  return (
                    <div
                      key={key}
                      className={`${styles.optionRow} ${
                        isCorrect ? styles.optionCorrect : ''
                      }`}
                    >
                      <span className={`${styles.optionLetter} ${
                        isCorrect ? styles.optionLetterCorrect : ''
                      }`}>
                        {OPTION_LABELS[idx] || key.toUpperCase()}
                      </span>
                      <span className={styles.optionText}>
                        {options[key]}
                      </span>
                      {isCorrect && (
                        <span className={styles.correctBadge}>
                          <FiCheck size={12} /> Correct
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
              {!showAnswer && (
                <p className={styles.answerHidden}>
                  Correct answer is hidden in assignment builder view.
                </p>
              )}
            </div>

            {/* Tags */}
            {tags.length > 0 && (
              <div className={styles.section}>
                <div className={styles.tagsRow}>
                  <FiTag size={13} className={styles.tagIcon} />
                  {tags.map((tag) => (
                    <span key={tag} className={styles.tag}>{tag}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Explanation (manager context only, toggle) */}
            {showAnswer && question.explanation && (
              <div className={styles.section}>
                <button
                  type="button"
                  className={styles.toggleExplBtn}
                  onClick={() => setShowExplanation((v) => !v)}
                >
                  {showExplanation ? 'Hide Explanation' : 'Show Explanation'}
                </button>
                <AnimatePresence>
                  {showExplanation && (
                    <motion.div
                      className={styles.explanation}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{    opacity: 0, height: 0 }}
                      transition={{ duration: 0.22 }}
                    >
                      <p>{question.explanation}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

          </div>

          {/* ── Footer ── */}
          <div className={styles.footer}>
            {/* Report button — always shown */}
            <button
              type="button"
              className={styles.reportBtn}
              onClick={onReport}
            >
              <FiFlag size={14} />
              Report Issue
            </button>

            {/* Select / Remove toggle (picker context) */}
            {onSelect && onDeselect && (
              isSelected ? (
                <button
                  type="button"
                  className={`${styles.actionBtn} ${styles.removeBtn}`}
                  onClick={onDeselect}
                >
                  <FiMinus size={14} />
                  Remove
                </button>
              ) : (
                <button
                  type="button"
                  className={`${styles.actionBtn} ${styles.selectBtn}`}
                  onClick={onSelect}
                >
                  <FiCheck size={14} />
                  Select for Assignment
                </button>
              )
            )}
          </div>

        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}