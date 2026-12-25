// client/src/Pages/Championship/ChampionshipPage.jsx
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FiAward, FiClock, FiCheckCircle, FiZap, FiShield } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { championshipService } from '@/services/championshipService';
import styles from './ChampionshipPage.module.scss';

export default function ChampionshipPage() {
  const [activeData, setActiveData] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [hallOfFame, setHallOfFame]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [playing, setPlaying]       = useState(false);

  // Playing state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [timeSpent, setTimeSpent]   = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    let timer;
    if (playing) {
      timer = setInterval(() => setTimeSpent(t => t + 1), 1000);
    }
    return () => clearInterval(timer);
  }, [playing]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [activeRes, lbRes, hofRes] = await Promise.all([
        championshipService.getActive().catch(() => null),
        championshipService.getLeaderboard().catch(() => ({ leaderboard: [] })),
        championshipService.getHallOfFame().catch(() => ({ hallOfFame: [] })),
      ]);
      setActiveData(activeRes);
      setLeaderboard(lbRes?.leaderboard || []);
      setHallOfFame(hofRes?.hallOfFame || []);
    } catch {
      toast.error('Failed to load championship data');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAnswer = (optIdx) => {
    setSelectedAnswers(prev => ({ ...prev, [currentIdx]: optIdx }));
  };

  const handleSubmit = async () => {
    if (submitting || !activeData?.championship) return;
    setSubmitting(true);
    try {
      await championshipService.submitAttempt({
        championshipId: activeData.championship._id,
        answers: selectedAnswers,
        timeSpentSeconds: timeSpent,
      });
      toast.success('Championship attempt submitted!');
      setPlaying(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.wrapper}>
        <div className={styles.container}>
          <p className={styles.loading}>Loading Championship Arena…</p>
        </div>
      </div>
    );
  }

  const championship = activeData?.championship;
  const questions = championship?.questions || [];

  return (
    <div className={styles.wrapper}>
      <div className={styles.container}>
        {/* Header Hero */}
        <div className={styles.hero}>
          <div className={styles.heroContent}>
            <span className={styles.badge}><FiZap /> Weekly Championship</span>
            <h1>{championship?.title || 'Weekly Arena'}</h1>
            <p>{championship?.description || 'Compete on difficulty-weighted questions.'}</p>
          </div>
        </div>

        {/* If user is playing */}
        {playing && questions.length > 0 ? (
          <div className={styles.arena}>
            <div className={styles.arenaHeader}>
              <span>Question {currentIdx + 1} of {questions.length}</span>
              <span className={styles.timer}><FiClock /> {timeSpent}s</span>
            </div>

            <div className={styles.questionCard}>
              <h3>{questions[currentIdx].questionText}</h3>
              {questions[currentIdx].codeSnippet && (
                <pre className={styles.codeSnippet}>{questions[currentIdx].codeSnippet}</pre>
              )}

              <div className={styles.options}>
                {questions[currentIdx].options.map((opt, oIdx) => (
                  <button
                    key={oIdx}
                    className={`${styles.optionBtn} ${selectedAnswers[currentIdx] === oIdx ? styles.selected : ''}`}
                    onClick={() => handleSelectAnswer(oIdx)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.arenaActions}>
              <button
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx(i => i - 1)}
              >
                Previous
              </button>

              {currentIdx < questions.length - 1 ? (
                <button onClick={() => setCurrentIdx(i => i + 1)}>
                  Next
                </button>
              ) : (
                <button className={styles.submitBtn} disabled={submitting} onClick={handleSubmit}>
                  {submitting ? 'Submitting…' : 'Submit Championship'}
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Normal View */
          <div className={styles.mainLayout}>
            {/* Active Challenge Card */}
            <div className={styles.activeCard}>
              <h2>Active Challenge</h2>
              {activeData?.hasAttempted ? (
                <div className={styles.attemptedNotice}>
                  <FiCheckCircle size={32} />
                  <div>
                    <h3>Attempt Completed!</h3>
                    <p>Score: {activeData.userAttempt.score}/{activeData.userAttempt.maxScore} (Weighted: {activeData.userAttempt.weightedScore} pts)</p>
                  </div>
                </div>
              ) : championship ? (
                <div className={styles.startBlock}>
                  <p>10 Curated Questions · Weighted Difficulty · Single Attempt</p>
                  <button className={styles.startBtn} onClick={() => setPlaying(true)}>
                    Enter Arena →
                  </button>
                </div>
              ) : (
                <p>No active championship this week.</p>
              )}
            </div>

            {/* Leaderboard & Hall of Fame */}
            <div className={styles.sections}>
              <div className={styles.section}>
                <h2><FiAward /> This Week's Leaderboard</h2>
                <div className={styles.lbList}>
                  {leaderboard.length === 0 ? (
                    <p className={styles.empty}>No submissions yet this week.</p>
                  ) : (
                    leaderboard.map((entry, idx) => (
                      <div key={entry._id} className={styles.lbItem}>
                        <span className={styles.rank}>#{idx + 1}</span>
                        <span className={styles.name}>{entry.user?.name || 'Anonymous'}</span>
                        <span className={styles.score}>{entry.weightedScore} pts ({entry.timeSpentSeconds}s)</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className={styles.section}>
                <h2><FiShield /> Hall of Fame</h2>
                <div className={styles.lbList}>
                  {hallOfFame.length === 0 ? (
                    <p className={styles.empty}>Past champions will appear here.</p>
                  ) : (
                    hallOfFame.map((item) => (
                      <div key={item.championship._id} className={styles.lbItem}>
                        <span className={styles.name}>{item.championship.weekIdentifier}</span>
                        <span className={styles.score}>🏆 {item.winner?.user?.name || 'Unclaimed'}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
