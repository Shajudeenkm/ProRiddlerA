// client/src/Pages/Quiz.jsx
//
// v10 FINAL — Complete session/timer control:
//
// TIMER PERSISTENCE:
//   • Computes initial remaining time from server's totalTimeSpentSec
//   • Survives page refresh, browser close, network drops
//   • After each verify, syncs to server-authoritative totalTimeSpentSec
//   • Initialized ONCE per session (timerInitedRef guard)
//
// MODE-AWARE EXIT:
//   • Practice mode: Exit button visible → ConfirmModal "Save & Exit"
//   • Championship/Exam: Exit button HIDDEN (must finish)
//
// RESUME HANDLING:
//   • Reads forceFresh from location.state (passed by QuizList)
//   • Auto-jumps to first unanswered question
//   • Shows resume warning if resumeCount approaching max
//   • Auto-submits if server returned autoSubmitted: true (3rd resume)
//
// CASCADE NOTE:
//   • If championship had to scale down (20→15→10→5), shows toast
//
// PRESERVED:
//   • Theme toggle, dynamic timer, progress dots, keyboard shortcuts
//   • Bilingual (masterId fix), smooth animations, shake on wrong

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useParams, useNavigate, useLocation, useMatch } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiSun, FiMoon, FiArrowLeft, FiArrowRight, FiCheck, FiClock, FiZap,
  FiAlertCircle,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { questionService } from '@/services/questionService';
import { scoreService }    from '@/services/scoreService';
import { useTimer }        from '@/hooks/useTimer';
import { useTheme }        from '@/store/ThemeContext';
import { formatQuestionDisplay } from '@/utils/formatQuestion';
import ConfirmModal        from '@/Components/ConfirmModal/ConfirmModal';
import styles from './Quiz.module.scss';

export default function Quiz() {
  const { lang, slug, level } = useParams();
  const navigate              = useNavigate();
  const location              = useLocation();
  const { isDark, toggleTheme } = useTheme();

  const isSubjectRoute = useMatch('/quiz/by-subject/:slug/:level');

  const uiLanguage    = location.state?.uiLanguage    || 'en';
  const mode          = location.state?.mode          || 'championship';
  const questionCount = location.state?.questionCount || null;
  const forceFresh    = location.state?.forceFresh    || false;

  /* ── Session state ──────────────────────────────────────── */
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  /* ── Per-question state ─────────────────────────────────── */
  const [currentIdx,    setCurrentIdx]    = useState(0);
  const [selected,      setSelected]      = useState(null);
  const [feedback,      setFeedback]      = useState(null);
  const [hintRevealed,  setHintRevealed]  = useState(null);
  const [hintsUsed,     setHintsUsed]     = useState(0);
  const [verifying,     setVerifying]     = useState(false);
  const [submitting,    setSubmitting]    = useState(false);
  const [shake,         setShake]         = useState(false);
  const [correctAnswer, setCorrectAnswer] = useState(null);

  /* ── Exit confirm modal ─────────────────────────────────── */
  const [showExit, setShowExit] = useState(false);

  const questionStartRef = useRef(Date.now());
  const autoSubmittedRef = useRef(false);
  const timerInitedRef   = useRef(false);

  /* ── Derived mode flags ─────────────────────────────────── */
  const sessionMode = session?.mode || mode;
  const isPractice  = sessionMode === 'practice';
  const isChampOrExam = !isPractice; // championship OR exam

  const backUrl = isSubjectRoute ? `/quiz/by-subject/${slug}` : `/quiz/${lang}`;

  /* ── Auto-submit on timer expiry ───────────────────────── */
  const handleAutoSubmit = useCallback(async () => {
    if (!session) return;
    toast.error('Time up! Submitting your answers…');
    await handleSubmit();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  /* ── Timer with placeholder duration; reset on session load ── */
  const { display: timeLeft, remaining, pause, reset: resetTimer } =
    useTimer(300, handleAutoSubmit);

  /* ── Reset timer ONCE when session first loads ──────────── */
  useEffect(() => {
    if (!session || timerInitedRef.current) return;

    // Server-authoritative duration + time already spent
    const duration  = session.durationSec || 0;
    const spent     = session.totalTimeSpentSec || 0;
    const remaining = Math.max(0, duration - spent);

    if (remaining > 0) {
      resetTimer(remaining);
    } else if (duration > 0 && spent >= duration) {
      // Time already exhausted → auto-submit
      autoSubmittedRef.current = true;
      setTimeout(() => handleSubmit(), 50);
    } else {
      // Fallback for legacy sessions with no durationSec
      const fallback = session.questions.length * 45;
      resetTimer(fallback);
    }

    timerInitedRef.current = true;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  /* ── Start session on mount ─────────────────────────────── */
  useEffect(() => {
    let active = true;
    setLoading(true);

    const quizIdentifier = isSubjectRoute ? slug : lang;

    questionService.startSession(quizIdentifier, Number(level), {
      isSubject:     Boolean(isSubjectRoute),
      uiLanguage,
      mode,
      questionCount,
      forceFresh,
    })
      .then((data) => {
        if (!active) return;

        // ── Auto-submitted on 3rd resume? ────────────────────
        if (data.autoSubmitted) {
          autoSubmittedRef.current = true;
          toast.error(
            'Session auto-submitted after maximum resume attempts',
            { icon: '🔒', duration: 4000 }
          );
          // Submit to get final score + navigate to result
          setTimeout(async () => {
            try {
              const submitData = await scoreService.submit(data.sessionId);
              const resultUrl = isSubjectRoute
                ? `/quiz/by-subject/${slug}/${level}/result`
                : `/quiz/${lang}/${level}/result`;
              navigate(resultUrl, {
                state: {
                  summary:    submitData.summary,
                  scoreId:    submitData.score._id,
                  review:     submitData.review || null,
                  mode:       sessionMode,
                  uiLanguage,
                },
                replace: true,
              });
            } catch (err) {
              toast.error('Failed to finalize session');
              navigate(backUrl);
            }
          }, 800);
          return;
        }

        setSession(data);
        setHintsUsed(data.hintsUsed || 0);

        // ── Cascade note (championship scaled down) ──────────
        if (data.cascadeNote) {
          toast(data.cascadeNote, { icon: 'ℹ️', duration: 4000 });
        }

        // ── Resume warnings ──────────────────────────────────
        if (data.resumed) {
          const used     = data.resumeCount || 0;
          const max      = data.maxResumesAllowed || 2;
          const remaining = max - used;

          if ((sessionMode === 'championship' || data.assignmentMode === 'exam') && remaining <= 1) {
            toast.error(
              `Warning: ${remaining} resume attempt${remaining === 1 ? '' : 's'} remaining. Next close will auto-submit.`,
              { icon: '⚠️', duration: 5000 }
            );
          }
        }

        // ── Find first unanswered question ───────────────────
        const answers = data.answers || [];
        let firstUnanswered = answers.findIndex((a) => !a || a.answeredAt === null);

        if (firstUnanswered === -1) {
          // All questions answered but not yet submitted → submit now
          autoSubmittedRef.current = true;
          setTimeout(() => {
            if (active) handleSubmit();
          }, 50);
          return;
        }

        if (data.resumed && firstUnanswered > 0) {
          setCurrentIdx(firstUnanswered);
          toast.success(
            `Resuming from Question ${firstUnanswered + 1}`,
            { icon: '⏯️', duration: 2500 }
          );
        }

        questionStartRef.current = Date.now();
      })
      .catch((err) => {
        const status  = err.response?.status;
        const message = err.response?.data?.message;
        if (status === 404) toast.error(message || `No questions for level ${level}`);
        else if (status === 400) toast.error(message || 'Invalid request');
        else                toast.error(message || 'Failed to start quiz');
        navigate(backUrl);
      })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, slug, level, isSubjectRoute, navigate]);

  /* ── Derived values ─────────────────────────────────────── */
  const currentQuestionRaw = session?.questions?.[currentIdx];
  const currentQuestion = useMemo(() => formatQuestionDisplay(currentQuestionRaw), [currentQuestionRaw]);

  /* ── Move to next unanswered question ───────────────────── */
  const goToNext = useCallback(() => {
    if (!session) return;

    const answers = session.answers || [];
    let nextIdx = -1;
    for (let i = currentIdx + 1; i < session.questions.length; i += 1) {
      if (!answers[i] || answers[i].answeredAt === null) {
        nextIdx = i;
        break;
      }
    }

    if (nextIdx === -1) {
      handleSubmit();
      return;
    }

    setCurrentIdx(nextIdx);
    setSelected(null);
    setFeedback(null);
    setHintRevealed(null);
    setCorrectAnswer(null);
    questionStartRef.current = Date.now();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, currentIdx]);

  /* ── Hint request ───────────────────────────────────────── */
  const handleHint = async () => {
    if (!currentQuestion) return;
    if (hintRevealed || feedback) return;
    if (hintsUsed >= session.maxHintsAllowed) {
      toast.error('No hints remaining');
      return;
    }
    try {
      const questionId = currentQuestion.masterId || currentQuestion._id;
      const data = await questionService.useHint(questionId, session.sessionId);
      setHintRevealed(data.hint);
      setHintsUsed(data.hintsUsed);
      toast.success(`Hint revealed (−${data.hintCost} pt)`, { icon: '💡' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to get hint');
    }
  };

  /* ── Confirm answer ─────────────────────────────────────── */
  const handleConfirm = async () => {
    if (!currentQuestion) return;
    if (!selected || feedback) return;
    setVerifying(true);
    const timeTaken = Math.round((Date.now() - questionStartRef.current) / 1000);
    try {
      const questionId = currentQuestion.masterId || currentQuestion._id;
      const data = await questionService.verifyAnswer(
        questionId,
        session.sessionId,
        selected,
        timeTaken,
      );
      setFeedback({ isCorrect: data.isCorrect, feedback: data.feedback });

      // ── Sync timer to server-authoritative time ─────────────
      // Server caps timeTaken to remaining → reset timer to match
      if (data.durationSec > 0 && typeof data.totalTimeSpentSec === 'number') {
        const newRemaining = Math.max(0, data.durationSec - data.totalTimeSpentSec);
        if (typeof resetTimer === 'function') {
          resetTimer(newRemaining);
        }
      }

      // ── Update local answers state ──────────────────────────
      setSession((prev) => {
        if (!prev) return prev;
        const newAnswers = [...(prev.answers || [])];
        newAnswers[currentIdx] = {
          selected,
          isCorrect:    data.isCorrect,
          hintUsed:     Boolean(hintRevealed),
          answeredAt:   new Date().toISOString(),
          timeTakenSec: timeTaken,
        };
        return {
          ...prev,
          answers: newAnswers,
          totalTimeSpentSec: data.totalTimeSpentSec || prev.totalTimeSpentSec,
        };
      });

      // ── Server signaled time expired → auto-submit ──────────
      if (data.timeExpired) {
        toast.error('Time up! Submitting…');
        setTimeout(() => handleSubmit(), 600);
        return;
      }

      if (!data.isCorrect) {
        setShake(true);
        setTimeout(() => setShake(false), 450);
        if (data.correctAnswer) setCorrectAnswer(data.correctAnswer);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to verify answer');
    } finally {
      setVerifying(false);
    }
  };

  /* ── Submit score ───────────────────────────────────────── */
  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    if (typeof pause === 'function') pause();
    try {
      const data = await scoreService.submit(session.sessionId);
      toast.success(`Quiz complete! Score: ${data.summary.percentage}%`);

      const resultUrl = isSubjectRoute
        ? `/quiz/by-subject/${slug}/${level}/result`
        : `/quiz/${lang}/${level}/result`;

      navigate(resultUrl, {
        state: {
          summary:    data.summary,
          scoreId:    data.score._id,
          review:     data.review     || null,
          mode:       sessionMode,
          uiLanguage: session.uiLanguage || uiLanguage,
        },
        replace: true,
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit score');
      setSubmitting(false);
    }
  };

  /* ── Exit quiz (practice only) ──────────────────────────── */
  const handleExitConfirm = () => {
    setShowExit(false);
    navigate(backUrl);
  };

  /* ── Keyboard shortcuts ─────────────────────────────────── */
  useEffect(() => {
    if (!currentQuestion || showExit) return;

    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      const key = e.key.toLowerCase();
      const optionKeys = Object.keys(currentQuestion.options);

      if (!feedback && optionKeys.includes(key)) {
        e.preventDefault();
        setSelected(key);
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (feedback) goToNext();
        else if (selected && !verifying) handleConfirm();
        return;
      }

      if (key === 'h' && !feedback && !hintRevealed) {
        e.preventDefault();
        handleHint();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion, selected, feedback, hintRevealed, verifying, showExit, currentIdx]);

  /* ── Render: loading / auto-submitted ───────────────────── */
  if (loading || autoSubmittedRef.current) {
    return (
      <div className={styles.loading}>
        <div className={styles.loadingSpinner} />
        {autoSubmittedRef.current ? 'Finalizing your quiz…' : 'Loading quiz…'}
      </div>
    );
  }

  if (!session || !currentQuestion) return null;

  /* ── Derived render values ──────────────────────────────── */
  const answers       = session.answers || [];
  const answeredCount = answers.filter((a) => a && a.answeredAt).length;
  const isLast        = currentIdx === session.questions.length - 1;
  const optionEntries = Object.entries(currentQuestion.options);
  const isTimeWarning = remaining <= 30;
  const progressPct   = (answeredCount / session.questions.length) * 100;
  const hintsLeft     = session.maxHintsAllowed - hintsUsed;

  return (
    <div className={styles.wrapper}>
      <div className={styles.topBar}>
        <div className={styles.progress}>
          Q {currentIdx + 1} / {session.questions.length}
        </div>

        <div className={styles.progressDots}>
          {session.questions.map((_, i) => {
            const isAnswered = answers[i] && answers[i].answeredAt;
            return (
              <span
                key={i}
                className={[
                  styles.dot,
                  isAnswered ? styles.dotDone : '',
                  i === currentIdx ? styles.dotActive : '',
                ].filter(Boolean).join(' ')}
              />
            );
          })}
        </div>

        <div className={`${styles.timer} ${isTimeWarning ? styles.timerWarning : ''}`}>
          <FiClock /> {timeLeft}
        </div>

        <div className={styles.hints}>
          <FiZap /> {hintsLeft}/{session.maxHintsAllowed}
        </div>

        <button
          type="button"
          className={styles.themeBtn}
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Light mode' : 'Dark mode'}
        >
          {isDark ? <FiSun /> : <FiMoon />}
        </button>
      </div>

      <div className={styles.progressBar}>
        <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
      </div>

      {/* Championship/Exam mode: persistent warning strip */}
      {isChampOrExam && (
        <div className={styles.champWarning}>
          <FiAlertCircle />
          <span>
            {sessionMode === 'championship' ? 'Championship mode' : 'Exam mode'} —
            Timer keeps running if you close. Resumes left: <strong>
              {Math.max(0, (session.maxResumesAllowed || 2) - (session.resumeCount || 0))}
            </strong>
          </span>
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={currentIdx}
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
          transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
          className={`${styles.card} ${shake ? styles.cardShake : ''}`}
        >
          <span className={styles.questionTitle}>Question {currentIdx + 1}</span>

          <p className={styles.questionText}>{currentQuestion.questionText}</p>

          {currentQuestion.displayCodeSnippet && (
            <pre className={styles.code}>{currentQuestion.displayCodeSnippet}</pre>
          )}

          {currentQuestion.instruction && (
            <p className={styles.instruction}>{currentQuestion.instruction}</p>
          )}

          <div className={styles.options}>
            {optionEntries.map(([key, text], idx) => {
              const isSelected    = selected === key;
              const showAsCorrect = feedback?.isCorrect  && isSelected;
              const showAsWrong   = feedback && !feedback.isCorrect && isSelected;
              const showAsReveal  = feedback && !feedback.isCorrect && correctAnswer === key;

              return (
                <motion.button
                  key={key}
                  type="button"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05, duration: 0.25 }}
                  disabled={Boolean(feedback) || verifying}
                  onClick={() => !feedback && setSelected(key)}
                  className={[
                    styles.option,
                    isSelected    ? styles.optionSelected : '',
                    showAsCorrect ? styles.optionCorrect  : '',
                    showAsWrong   ? styles.optionWrong    : '',
                    showAsReveal  ? styles.optionReveal   : '',
                  ].filter(Boolean).join(' ')}
                >
                  <span className={styles.optionKey}>{key.toUpperCase()}</span>
                  <span className={styles.optionText}>{text}</span>
                </motion.button>
              );
            })}
          </div>

          <AnimatePresence>
            {hintRevealed && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={styles.hintBox}
              >
                <span className={styles.hintIcon}>💡</span>
                <span><strong>Hint:</strong> {hintRevealed}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {feedback && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className={`${styles.feedback} ${feedback.isCorrect ? styles.feedbackCorrect : styles.feedbackWrong}`}
              >
                <strong>
                  {feedback.isCorrect ? <FiCheck /> : '✕'}
                  {feedback.isCorrect ? 'Correct!' : 'Incorrect'}
                </strong>
                {feedback.feedback && <p>{feedback.feedback}</p>}
              </motion.div>
            )}
          </AnimatePresence>

          <div className={styles.actions}>
            {!feedback ? (
              <>
                <button
                  type="button"
                  className={styles.hintBtn}
                  onClick={handleHint}
                  disabled={Boolean(hintRevealed) || hintsUsed >= session.maxHintsAllowed}
                >
                  {hintRevealed ? '✓ Hint Used' : '💡 Get Hint'}
                </button>
                <button
                  type="button"
                  className={styles.confirmBtn}
                  onClick={handleConfirm}
                  disabled={!selected || verifying}
                >
                  {verifying ? 'Checking…' : 'Confirm Answer'}
                </button>
              </>
            ) : (
              <button
                type="button"
                className={styles.nextBtn}
                onClick={goToNext}
                disabled={submitting}
              >
                {submitting
                  ? 'Submitting…'
                  : isLast
                    ? <>Submit Quiz <FiCheck /></>
                    : <>Next Question <FiArrowRight /></>}
              </button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      <div className={styles.kbdHint}>
        <kbd>A</kbd>–<kbd>D</kbd> to pick · <kbd>Enter</kbd> to {feedback ? 'continue' : 'confirm'} · <kbd>H</kbd> for hint
      </div>

      {/* Exit button ONLY in practice mode */}
      {isPractice && (
        <button className={styles.exitLink} onClick={() => setShowExit(true)}>
          <FiArrowLeft style={{ verticalAlign: 'middle' }} /> Exit Quiz
        </button>
      )}

      <ConfirmModal
        isOpen={showExit}
        variant="warning"
        title="Exit Practice Quiz?"
        message="Your progress will be saved. You can resume this session later from the level page."
        confirmText="Save & Exit"
        cancelText="Continue Playing"
        onConfirm={handleExitConfirm}
        onCancel={() => setShowExit(false)}
      />
    </div>
  );
}