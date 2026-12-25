// client/src/Pages/QuizList.jsx
//
// v10 — Mode-aware level start flow:
//
//   PRACTICE MODE on level click:
//     1. checkActiveSession() — does an active session exist?
//     2a. Yes → show ResumeOrFreshModal:
//          • "Resume" → navigate without forceFresh
//          • "Start Fresh" → discard session → navigate with forceFresh
//     2b. No → navigate immediately (fresh)
//
//   CHAMPIONSHIP MODE on level click:
//     1. checkActiveSession() — does an active session exist?
//     2a. Yes (resume available) → silent resume → show rules modal anyway
//          • Rules modal: "Continue Quiz" / "Maybe Later"
//     2b. No → show ChampionshipRulesModal:
//          • Lists rules + question count + warnings
//          • "Start Now" / "Maybe Later"
//
//   Cascade note from server (e.g. "Level has 12 questions — running with 10")
//   shown as toast in both flows.

import { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation, Link, useMatch } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft, FiZap, FiAward, FiInfo, FiClock, FiPlay,
  FiRefreshCw, FiX, FiAlertTriangle, FiLock,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { quizService }     from '@/services/quizService';
import { questionService } from '@/services/questionService';
import { UI_LANGUAGES }    from '@/utils/constants';
import styles from './QuizList.module.scss';

const fadeUp = (delay = 0) => ({
  initial:    { opacity: 0, y: 24 },
  animate:    { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] },
});

const cardVariants = {
  hidden:  { opacity: 0, y: 28, scale: 0.95 },
  visible: (i) => ({
    opacity: 1, y: 0, scale: 1,
    transition: { duration: 0.4, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] },
  }),
};

const PRACTICE_COUNTS         = [5, 10, 15, 20, 25, 30];
const CHAMPIONSHIP_TIERS      = [20, 15, 10, 5];
const SECONDS_PER_QUESTION    = 45;

/* Pre-compute expected championship count for display */
function expectedChampionshipCount(questionsPerLevel) {
  // questionsPerLevel from quiz is the default; actual count from server
  // is cascade-based. Show the highest tier ≤ default as expected.
  for (const tier of CHAMPIONSHIP_TIERS) {
    if (questionsPerLevel >= tier) return tier;
  }
  return questionsPerLevel;
}

export default function QuizList() {
  const { lang, slug } = useParams();
  const navigate       = useNavigate();
  const location       = useLocation();

  const isSubjectRoute = useMatch('/quiz/by-subject/:slug');

  const uiLanguageFromState = location.state?.uiLanguage || 'en';
  const subjectFromState    = location.state?.subject    || null;

  const [quiz,    setQuiz]    = useState(null);
  const [loading, setLoading] = useState(true);

  const [mode,           setMode]           = useState('championship');
  const [practiceCount,  setPracticeCount]  = useState(10);

  // ── Modal state ─────────────────────────────────────────
  const [pendingLevel,      setPendingLevel]      = useState(null);
  const [showRulesModal,    setShowRulesModal]    = useState(false);
  const [showResumeModal,   setShowResumeModal]   = useState(false);
  const [activeSessionInfo, setActiveSessionInfo] = useState(null);
  const [busy,              setBusy]              = useState(false);

  /* ── Fetch quiz data ───────────────────────────────────── */
  useEffect(() => {
    let active = true;
    setLoading(true);

    const fetcher = isSubjectRoute
      ? quizService.getBySubjectSlug(slug)
      : quizService.getByLanguage(lang);

    fetcher
      .then((data) => { if (active) setQuiz(data.quiz); })
      .catch((err) => {
        const status = err.response?.status;
        const target = isSubjectRoute ? slug : lang;
        if (status === 404) toast.error(`No quiz found for "${target}"`);
        else                toast.error('Failed to load quiz');
        navigate('/');
      })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [lang, slug, isSubjectRoute, navigate]);

  /* ── Loading ──────────────────────────────────────────── */
  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.loadingSpinner} />
        Loading quiz…
      </div>
    );
  }

  if (!quiz) return null;

  /* ── Derived values ──────────────────────────────────── */
  const levels      = Array.from({ length: quiz.totalLevels }, (_, i) => i + 1);
  const isBilingual = quiz.subject?.uiLanguages?.length > 1;
  const currentLang = UI_LANGUAGES.find((l) => l.value === uiLanguageFromState) || UI_LANGUAGES[0];

  const buildLevelUrl = (level) =>
    isSubjectRoute ? `/quiz/by-subject/${slug}/${level}` : `/quiz/${lang}/${level}`;

  /* ── Compute expected counts/durations for rules modal ── */
  const expectedQuestions = mode === 'practice'
    ? practiceCount
    : expectedChampionshipCount(quiz.questionsPerLevel || 5);

  const expectedMinutes = Math.ceil((expectedQuestions * SECONDS_PER_QUESTION) / 60);

  /* ── Level click handler ─────────────────────────────── */
  const handleLevelClick = async (level) => {
    setPendingLevel(level);
    setBusy(true);

    try {
      // Peek at active session (doesn't consume resume count)
      const info = await questionService.checkActiveSession(
        isSubjectRoute ? slug : lang,
        level,
        { isSubject: Boolean(isSubjectRoute) }
      );

      setActiveSessionInfo(info);

      if (info.hasActive) {
        // Active session exists
        if (mode === 'practice' && info.mode === 'practice') {
          // Show Resume / Start Fresh choice
          setShowResumeModal(true);
        } else if (mode === 'championship' || mode === 'exam') {
          // Auto-resume championship — show rules so user knows
          setShowRulesModal(true);
        } else {
          // Mode mismatch — show resume choice anyway
          setShowResumeModal(true);
        }
      } else {
        // No active session
        if (mode === 'practice') {
          // Practice: start immediately (no rules popup)
          startQuiz(level, false);
        } else {
          // Championship: show rules first
          setShowRulesModal(true);
        }
      }
    } catch (err) {
      toast.error('Could not check session. Try again.');
    } finally {
      setBusy(false);
    }
  };

  /* ── Navigate to quiz ────────────────────────────────── */
  const startQuiz = (level, forceFresh = false) => {
    navigate(buildLevelUrl(level), {
      state: {
        subject:       subjectFromState || quiz.subject || null,
        uiLanguage:    uiLanguageFromState,
        mode,
        questionCount: mode === 'practice' ? practiceCount : null,
        forceFresh,
      },
    });
  };

  /* ── Resume choice handlers ──────────────────────────── */
  const handleResume = () => {
    setShowResumeModal(false);
    startQuiz(pendingLevel, false);
  };

  const handleStartFresh = async () => {
    if (!activeSessionInfo?.sessionId) return;
    setBusy(true);
    try {
      await questionService.discardSession(activeSessionInfo.sessionId);
      toast.success('Old session discarded');
      setShowResumeModal(false);
      startQuiz(pendingLevel, true);
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not discard session';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  /* ── Rules modal handlers ────────────────────────────── */
  const handleStartNow = () => {
    setShowRulesModal(false);
    startQuiz(pendingLevel, false);
  };

  const handleMaybeLater = () => {
    setShowRulesModal(false);
    setShowResumeModal(false);
    setPendingLevel(null);
    setActiveSessionInfo(null);
  };

  return (
    <div className={styles.wrapper}>

      {/* ── Header ─────────────────────────────────────── */}
      <div className={styles.header}>
        <motion.div {...fadeUp(0)}>
          <Link to="/" className={styles.backLink}>
            <FiArrowLeft /> Back to Home
          </Link>
        </motion.div>

        <motion.h1 {...fadeUp(0.05)} className={styles.title}>
          {quiz.displayName} <span>Quiz</span>
        </motion.h1>

        {isBilingual && (
          <motion.div {...fadeUp(0.08)} className={styles.langBadge}>
            <span className={styles.langFlag}>{currentLang.flag}</span>
            <span>{currentLang.label}</span>
          </motion.div>
        )}

        {quiz.description && (
          <motion.p {...fadeUp(0.1)} className={styles.description}>
            {quiz.description}
          </motion.p>
        )}

        <motion.div {...fadeUp(0.15)} className={styles.stats}>
          <div className={styles.statBox}>
            <span className={styles.statValue}>{quiz.totalLevels}</span>
            <span className={styles.statLabel}>Levels</span>
          </div>
          <div className={styles.statBox}>
            <span className={styles.statValue}>{quiz.questionsPerLevel}</span>
            <span className={styles.statLabel}>Questions</span>
          </div>
          <div className={styles.statBox}>
            <span className={styles.statValue}>{Math.round(quiz.totalDurationSec / 60)}</span>
            <span className={styles.statLabel}>Minutes</span>
          </div>
          <div className={styles.statBox}>
            <span className={styles.statValue}>{quiz.maxHintsPerSession}</span>
            <span className={styles.statLabel}>Hints</span>
          </div>
        </motion.div>
      </div>

      {/* ── Mode selector ──────────────────────────────── */}
      <motion.div {...fadeUp(0.18)} className={styles.modeSection}>
        <h2 className={styles.modeTitle}>Choose Your Mode</h2>

        <div className={styles.modeGrid}>
          <button
            type="button"
            className={`${styles.modeCard} ${mode === 'practice' ? styles.modeCardActive : ''}`}
            onClick={() => setMode('practice')}
          >
            <div className={styles.modeIconBox}><FiZap /></div>
            <h3 className={styles.modeName}>Practice Mode</h3>
            <p className={styles.modeDesc}>
              Choose how many questions. Instant feedback. Doesn't count toward leaderboard.
            </p>
            <span className={styles.modeChip}>Recommended</span>
          </button>

          <button
            type="button"
            className={`${styles.modeCard} ${mode === 'championship' ? styles.modeCardActive : ''}`}
            onClick={() => setMode('championship')}
          >
            <div className={styles.modeIconBox}><FiAward /></div>
            <h3 className={styles.modeName}>Championship</h3>
            <p className={styles.modeDesc}>
              Up to 20 questions. Counts toward leaderboard. No exit allowed.
            </p>
            <span className={styles.modeChip}>Ranked</span>
          </button>
        </div>

        {mode === 'practice' && (
          <motion.div
            className={styles.practiceCountBox}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <label className={styles.practiceLabel}>
              <FiInfo size={14} />
              How many questions per session?
            </label>
            <div className={styles.countChips}>
              {PRACTICE_COUNTS.map((count) => (
                <button
                  key={count}
                  type="button"
                  className={`${styles.countChip} ${practiceCount === count ? styles.countChipActive : ''}`}
                  onClick={() => setPracticeCount(count)}
                >
                  {count}
                </button>
              ))}
            </div>
            <small className={styles.practiceHint}>
              Random questions pulled from this level's question pool.
            </small>
          </motion.div>
        )}
      </motion.div>

      {/* ── Level selector ─────────────────────────────── */}
      <div className={styles.levels}>
        <motion.h2 {...fadeUp(0.22)} className={styles.levelsTitle}>
          Choose a Level
        </motion.h2>

        <div className={styles.levelGrid}>
          {levels.map((level, i) => (
            <motion.button
              key={level}
              className={styles.levelCard}
              custom={i}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: '-30px' }}
              variants={cardVariants}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => handleLevelClick(level)}
              disabled={busy}
            >
              <div className={styles.levelIcon}>{level}</div>
              <span className={styles.levelNumber}>Level {level}</span>
              <span className={styles.levelHint}>
                {mode === 'practice'
                  ? `${practiceCount} questions`
                  : `Up to ${expectedChampionshipCount(quiz.questionsPerLevel || 5)} questions`}
              </span>
            </motion.button>
          ))}
        </div>

        {!isSubjectRoute && (
          <motion.div {...fadeUp(0.35)}>
            <Link to={`/leaderboard/${lang}`} className={styles.leaderboardLink}>
              View Leaderboard →
            </Link>
          </motion.div>
        )}
      </div>

      {/* ════════════════════════════════════════════════════ */}
      {/* CHAMPIONSHIP RULES MODAL                             */}
      {/* ════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {showRulesModal && (
          <motion.div
            className={styles.modalBackdrop}
            data-lenis-prevent
            onClick={(e) => { if (e.target === e.currentTarget) handleMaybeLater(); }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className={styles.modal}
              data-lenis-prevent
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <button
                className={styles.modalClose}
                onClick={handleMaybeLater}
                aria-label="Close"
              >
                <FiX />
              </button>

              <div className={styles.modalHeader}>
                <div className={styles.modalIcon}><FiAward /></div>
                <h3 className={styles.modalTitle}>
                  {activeSessionInfo?.hasActive
                    ? 'Resume Championship'
                    : 'Championship Mode'}
                </h3>
                <p className={styles.modalSubtitle}>
                  Level {pendingLevel} • {quiz.displayName}
                </p>
              </div>

              {activeSessionInfo?.hasActive && (
                <div className={styles.resumeNotice}>
                  <FiInfo />
                  You have an unfinished session — {activeSessionInfo.answeredCount}/{activeSessionInfo.totalQuestions} answered.
                  Continuing will resume from where you left off.
                </div>
              )}

              <div className={styles.rulesGrid}>
                <div className={styles.rule}>
                  <span className={styles.ruleIcon}>📝</span>
                  <div>
                    <strong>{expectedQuestions} questions</strong>
                    <small>Each worth 10 points</small>
                  </div>
                </div>

                <div className={styles.rule}>
                  <span className={styles.ruleIcon}>⏱️</span>
                  <div>
                    <strong>{expectedMinutes} minutes total</strong>
                    <small>Timer keeps running if you close</small>
                  </div>
                </div>

                <div className={styles.rule}>
                  <span className={styles.ruleIcon}>💡</span>
                  <div>
                    <strong>{quiz.maxHintsPerSession} hints available</strong>
                    <small>Each costs 2 points</small>
                  </div>
                </div>

                <div className={styles.rule}>
                  <span className={styles.ruleIcon}><FiLock /></span>
                  <div>
                    <strong>No exit allowed</strong>
                    <small>Once started, you must finish</small>
                  </div>
                </div>

                <div className={styles.rule}>
                  <span className={styles.ruleIcon}><FiRefreshCw /></span>
                  <div>
                    <strong>2 resume attempts</strong>
                    <small>3rd close = auto-submit</small>
                  </div>
                </div>

                <div className={styles.rule}>
                  <span className={styles.ruleIcon}>🏆</span>
                  <div>
                    <strong>Ranked attempt</strong>
                    <small>Score appears on leaderboard</small>
                  </div>
                </div>
              </div>

              <div className={styles.modalWarning}>
                <FiAlertTriangle />
                Make sure you have a stable connection and won't be interrupted.
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={handleMaybeLater}
                  disabled={busy}
                >
                  Maybe Later
                </button>
                <button
                  type="button"
                  className={styles.btnPrimary}
                  onClick={handleStartNow}
                  disabled={busy}
                >
                  <FiPlay /> {activeSessionInfo?.hasActive ? 'Continue Quiz' : 'Start Now'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ════════════════════════════════════════════════════ */}
      {/* PRACTICE RESUME / FRESH MODAL                        */}
      {/* ════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {showResumeModal && activeSessionInfo?.hasActive && (
          <motion.div
            className={styles.modalBackdrop}
            data-lenis-prevent
            onClick={(e) => { if (e.target === e.currentTarget) handleMaybeLater(); }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className={styles.modal}
              data-lenis-prevent
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <button
                className={styles.modalClose}
                onClick={handleMaybeLater}
                aria-label="Close"
              >
                <FiX />
              </button>

              <div className={styles.modalHeader}>
                <div className={styles.modalIcon}><FiRefreshCw /></div>
                <h3 className={styles.modalTitle}>Active Practice Session</h3>
                <p className={styles.modalSubtitle}>
                  Level {pendingLevel} • {quiz.displayName}
                </p>
              </div>

              <div className={styles.resumeSummary}>
                <div className={styles.resumeRow}>
                  <FiClock />
                  <span>
                    You answered <strong>{activeSessionInfo.answeredCount}</strong> of <strong>{activeSessionInfo.totalQuestions}</strong> questions
                  </span>
                </div>
                <div className={styles.resumeRow}>
                  <FiInfo />
                  <span>What would you like to do?</span>
                </div>
              </div>

              <div className={styles.choiceGrid}>
                <button
                  type="button"
                  className={styles.choiceCard}
                  onClick={handleResume}
                  disabled={busy}
                >
                  <div className={styles.choiceIcon}><FiPlay /></div>
                  <strong>Resume Session</strong>
                  <small>Continue from question {activeSessionInfo.answeredCount + 1}</small>
                </button>

                <button
                  type="button"
                  className={`${styles.choiceCard} ${styles.choiceCardFresh}`}
                  onClick={handleStartFresh}
                  disabled={busy}
                >
                  <div className={styles.choiceIcon}><FiRefreshCw /></div>
                  <strong>Start Fresh</strong>
                  <small>Discard and start with {practiceCount} new questions</small>
                </button>
              </div>

              <button
                type="button"
                className={styles.modalCancel}
                onClick={handleMaybeLater}
                disabled={busy}
              >
                Cancel
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}