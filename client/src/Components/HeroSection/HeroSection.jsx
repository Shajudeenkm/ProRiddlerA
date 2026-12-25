// HeroSection.jsx — Full-viewport hero with gradient + animated CTAs + stats strip.
// Guest "Get Started Free" → opens AuthPromptModal instead of /signup directly.

import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '@/store/AuthContext';
import { useAuthPrompt } from '@/Components/AuthPromptModal/AuthPromptModal';
import styles from './HeroSection.module.scss';

/* Animation variants */
const fadeUp = (delay = 0) => ({
  initial:    { opacity: 0, y: 32 },
  animate:    { opacity: 1, y: 0  },
  transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
});

const stats = [
  { num: '6',    label: 'Languages' },
  { num: '5+',   label: 'Levels'    },
  { num: '100+', label: 'Questions' },
  { num: 'Free', label: 'Always'    },
];

// Title line animation variants
const titleLines = [
  { text: 'Test Your', highlight: false },
  { text: 'Programming', highlight: true },
  { text: 'Skills Today', highlight: false },
];

export default function HeroSection() {
  const { isAuthenticated } = useAuth();
  const { prompt }          = useAuthPrompt();
  const navigate            = useNavigate();

  const handleStartClick = () => {
    if (isAuthenticated) {
      navigate('/quizzes');
    } else {
      prompt({
        feature: 'Starting your first quiz',
        title:   'Welcome to Pro Riddler!',
        message: 'Create a free account to start taking quizzes, track your progress, and compete on the leaderboard.',
      });
    }
  };

  return (
    <section className={styles.hero}>
      {/* Decorative overlays */}
      <div className={styles.overlay} />
      <div className={styles.orb} />
      <div className={styles.orb} />

      <div className={styles.content}>
        {/* Eyebrow badge */}
        <motion.div {...fadeUp(0)}>
          <span className={styles.eyebrow}>
            <span className={styles.eyebrowDot} />
            Programming Quiz Platform
          </span>
        </motion.div>

        {/* Title with staggered line animation */}
        <motion.div {...fadeUp(0.1)} className={styles.titleWrapper}>
          {titleLines.map((line, idx) => (
            <motion.h1
              key={idx}
              className={styles.titleLine}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 + idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
              {line.highlight ? <span className={styles.titleHighlight}>{line.text}</span> : line.text}
              {idx < titleLines.length - 1 && <br />}
            </motion.h1>
          ))}
        </motion.div>

        {/* Subtitle */}
        <motion.p {...fadeUp(0.35)} className={styles.subtitle}>
          Challenge yourself with curated quizzes in Python, JavaScript,
          HTML, Java, C, and C++. Track your progress and climb the leaderboard.
        </motion.p>

        {/* CTA buttons */}
        <motion.div {...fadeUp(0.5)} className={styles.cta}>
          {isAuthenticated ? (
            <motion.a
              href="/quizzes"
              className={styles.btn}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              Explore All Quizzes →
            </motion.a>
          ) : (
            <>
              {/* Primary: opens auth modal */}
              <motion.button
                type="button"
                onClick={handleStartClick}
                className={styles.btn}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                Get Started Free →
              </motion.button>
              {/* Secondary: direct to login (returning users) */}
              <motion.a
                href="/login"
                className={styles.btnOutline}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                I have an account
              </motion.a>
            </>
          )}
        </motion.div>

        {/* Stats strip */}
        <motion.div {...fadeUp(0.65)} className={styles.stats}>
          {stats.map((s, i) => (
            <div key={s.label} style={{ display: 'flex', alignItems: 'center' }}>
              <motion.div
                className={styles.statItem}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, delay: 0.7 + i * 0.08 }}
              >
                <span className={styles.statNum}>{s.num}</span>
                <span className={styles.statLabel}>{s.label}</span>
              </motion.div>
              {i < stats.length - 1 && (
                <div className={styles.statDivider} />
              )}
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}