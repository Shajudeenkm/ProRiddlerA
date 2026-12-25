// client/src/Pages/Result.jsx
//
// v10 rebuild:
//   • Tier-based header (perfect/pass/fail)
//   • Animated score circle
//   • Stats grid (Correct / Hints / Time)
//   • Action buttons (Home / Play Again / Next Level / Leaderboard)
//   • Collapsible "Answer Analysis" — works for BOTH practice + championship
//   • Per-question breakdown with user pick + correct answer + explanation
//   • Theme-aware

import { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation, useMatch } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiHome, FiRefreshCw, FiArrowRight, FiAward, FiCheck, FiX,
  FiClock, FiZap, FiBookOpen, FiChevronDown, FiChevronUp,
} from 'react-icons/fi';
import styles from './Result.module.scss';

function formatTime(sec) {
  if (!sec || sec < 0) return '0s';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

const TIER_CONFIG = {
  perfect: {
    label:   'Perfect Score!',
    badge:   '⭐ PERFECT',
    icon:    '🏆',
    color:   '#28a745',
    message: 'Flawless performance! You aced every question.',
  },
  pass: {
    label:   'Well Done!',
    badge:   '✓ PASSED',
    icon:    '🎉',
    color:   '#f2b115',
    message: 'Great job — you passed this level. Keep going!',
  },
  fail: {
    label:   'Keep Practicing',
    badge:   '✗ TRY AGAIN',
    icon:    '💪',
    color:   '#dc3545',
    message: 'Review the explanations below and try again. You got this!',
  },
};

export default function Result() {
  const { lang, slug, level } = useParams();
  const navigate              = useNavigate();
  const location              = useLocation();

  const isSubjectRoute = useMatch('/quiz/by-subject/:slug/:level/result');

  const summary = location.state?.summary;
  const review  = location.state?.review || [];
  const mode    = location.state?.mode   || 'championship';

  const [showAnalysis, setShowAnalysis] = useState(false);
  const [expandedIds,  setExpandedIds]  = useState(new Set());

  // If no state, bounce back to quiz list
  useEffect(() => {
    if (!summary) {
      const back = isSubjectRoute ? `/quiz/by-subject/${slug}` : `/quiz/${lang}`;
      navigate(back, { replace: true });
    }
  }, [summary, isSubjectRoute, slug, lang, navigate]);

  if (!summary) return null;

  const tier   = summary.tier   || 'fail';
  const config = TIER_CONFIG[tier];

  /* ── URLs ──────────────────────────────────────────────── */
  const backUrl = isSubjectRoute ? `/quiz/by-subject/${slug}` : `/quiz/${lang}`;
  const nextLevelUrl = isSubjectRoute
    ? `/quiz/by-subject/${slug}/${Number(level) + 1}`
    : `/quiz/${lang}/${Number(level) + 1}`;
  const leaderboardUrl = isSubjectRoute
    ? `/leaderboard` // subjects share overall leaderboard for now
    : `/leaderboard/${lang}`;

  const toggleQuestion = (idx) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const expandAll   = () => setExpandedIds(new Set(review.map((_, i) => i)));
  const collapseAll = () => setExpandedIds(new Set());

  return (
    <div className={styles.wrapper}>
      <motion.div
        className={styles.card}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        {/* ── Header ───────────────────────────────────── */}
        <div
          className={styles.tierBadge}
          style={{ background: `${config.color}22`, color: config.color }}
        >
          {config.badge}
        </div>

        <h1 className={styles.title} style={{ color: config.color }}>
          {config.label} <span>{config.icon}</span>
        </h1>

        <p className={styles.subtitle}>{config.message}</p>

        <div className={styles.divider} style={{ background: config.color }} />

        {/* ── Score circle ─────────────────────────────── */}
        <motion.div
          className={styles.scoreCircle}
          style={{ borderColor: config.color }}
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.15 }}
        >
          <div className={styles.scorePercent} style={{ color: config.color }}>
            {summary.percentage}%
          </div>
          <div className={styles.scoreFraction}>
            {summary.score} / {summary.maxScore}
          </div>
        </motion.div>

        {/* ── Stats strip ──────────────────────────────── */}
        <div className={styles.stats}>
          <div className={styles.statItem}>
            <div className={styles.statIcon}><FiCheck /></div>
            <div className={styles.statLabel}>Correct</div>
            <div className={styles.statValue}>
              {summary.correctCount} / {summary.totalCount}
            </div>
          </div>

          <div className={styles.statItem}>
            <div className={styles.statIcon}><FiZap /></div>
            <div className={styles.statLabel}>Hints</div>
            <div className={styles.statValue}>{summary.hintsUsed || 0}</div>
          </div>

          <div className={styles.statItem}>
            <div className={styles.statIcon}><FiClock /></div>
            <div className={styles.statLabel}>Time</div>
            <div className={styles.statValue}>{formatTime(summary.timeTakenSec)}</div>
          </div>
        </div>

        {/* ── Action buttons ───────────────────────────── */}
        <div className={styles.actions}>
          <button className={styles.btnGhost} onClick={() => navigate('/')}>
            <FiHome /> Home
          </button>
          <button className={styles.btnSecondary} onClick={() => navigate(backUrl)}>
            <FiRefreshCw /> Play Again
          </button>
          {summary.passed && Number(level) < 5 && (
            <button className={styles.btnPrimary} onClick={() => navigate(nextLevelUrl)}>
              Next Level <FiArrowRight />
            </button>
          )}
        </div>

        <button className={styles.leaderboardLink} onClick={() => navigate(leaderboardUrl)}>
          <FiAward /> View Leaderboard
        </button>
      </motion.div>

      {/* ── Answer Analysis Section ──────────────────────── */}
      {review.length > 0 && (
        <motion.div
          className={styles.analysisCard}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
        >
          <button
            className={styles.analysisToggle}
            onClick={() => setShowAnalysis((s) => !s)}
          >
            <span className={styles.analysisToggleLeft}>
              <FiBookOpen />
              <span>Answer Analysis</span>
              <span className={styles.analysisCount}>
                {summary.correctCount}/{summary.totalCount} correct
              </span>
            </span>
            {showAnalysis ? <FiChevronUp /> : <FiChevronDown />}
          </button>

          <AnimatePresence>
            {showAnalysis && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3 }}
                className={styles.analysisBody}
              >
                <div className={styles.analysisControls}>
                  <button onClick={expandAll}    className={styles.miniBtn}>Expand all</button>
                  <button onClick={collapseAll}  className={styles.miniBtn}>Collapse all</button>
                </div>

                <div className={styles.questionList}>
                  {review.map((item) => {
                    const isExpanded   = expandedIds.has(item.index - 1);
                    const optionEntries = Object.entries(item.options || {});

                    return (
                      <div
                        key={item.index}
                        className={[
                          styles.qItem,
                          item.isCorrect ? styles.qCorrect : styles.qWrong,
                        ].join(' ')}
                      >
                        {/* Question header — always visible */}
                        <button
                          className={styles.qHeader}
                          onClick={() => toggleQuestion(item.index - 1)}
                        >
                          <div className={styles.qHeaderLeft}>
                            <span className={styles.qIndex}>Q{item.index}</span>
                            <span className={styles.qStatusIcon}>
                              {item.isCorrect ? <FiCheck /> : <FiX />}
                            </span>
                            <span className={styles.qHeaderText}>
                              {item.questionText.length > 80
                                ? item.questionText.slice(0, 80) + '…'
                                : item.questionText}
                            </span>
                          </div>
                          <div className={styles.qHeaderRight}>
                            {item.hintUsed && <span title="Hint used" className={styles.hintBadge}>💡</span>}
                            <span className={styles.qTime}>{formatTime(item.timeTakenSec)}</span>
                            {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
                          </div>
                        </button>

                        {/* Expanded details */}
                        <AnimatePresence>
                          {isExpanded && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.25 }}
                              className={styles.qDetails}
                            >
                              <div className={styles.qFullText}>
                                {item.questionText}
                              </div>

                              {item.codeSnippet && (
                                <pre className={styles.qCode}>{item.codeSnippet}</pre>
                              )}

                              <div className={styles.qOptions}>
                                {optionEntries.map(([key, text]) => {
                                  const isUserPick = item.userAnswer === key;
                                  const isCorrectAns = item.correctAnswer === key;

                                  return (
                                    <div
                                      key={key}
                                      className={[
                                        styles.qOption,
                                        isCorrectAns ? styles.qOptionCorrect : '',
                                        isUserPick && !isCorrectAns ? styles.qOptionWrongPick : '',
                                        isUserPick && isCorrectAns ? styles.qOptionUserCorrect : '',
                                      ].filter(Boolean).join(' ')}
                                    >
                                      <span className={styles.qOptionKey}>{key.toUpperCase()}</span>
                                      <span className={styles.qOptionText}>{text}</span>
                                      <div className={styles.qOptionBadges}>
                                        {isUserPick && (
                                          <span className={styles.qOptionBadge}>Your pick</span>
                                        )}
                                        {isCorrectAns && (
                                          <span className={`${styles.qOptionBadge} ${styles.qOptionBadgeCorrect}`}>
                                            ✓ Correct
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              {item.feedback && (
                                <div className={styles.qFeedback}>
                                  <strong>{item.isCorrect ? '✓' : '✗'} </strong>
                                  {item.feedback}
                                </div>
                              )}

                              {item.explanation && (
                                <div className={styles.qExplanation}>
                                  <strong>💡 Explanation:</strong> {item.explanation}
                                </div>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}