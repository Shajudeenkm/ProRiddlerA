// About.jsx — Standalone about page with hero, stats, features, CTA.

import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FiTarget, FiShield, FiAward, FiCode, FiCheck, FiArrowRight,
} from 'react-icons/fi';
import styles from './About.module.scss';

/* ─── Stats config ────────────────────────────────────────── */
const STATS = [
  { value: '6',    label: 'Languages'  },
  { value: '5',    label: 'Levels'     },
  { value: '100+', label: 'Questions'  },
  { value: 'Free', label: 'Forever'    },
];

/* ─── Features config ─────────────────────────────────────── */
const FEATURES = [
  'Server-side answer verification — zero cheating possible',
  'Live leaderboard updated after every attempt',
  'Role-based dashboards for students, teachers, colleges',
  'Smart hint system that costs you points — use wisely',
];

/* ─── Animation helpers ───────────────────────────────────── */
const fadeUp = (delay = 0) => ({
  initial:    { opacity: 0, y: 24 },
  animate:    { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] },
});

export default function About() {
  return (
    <div className={styles.wrapper}>

      {/* ── Hero header ───────────────────────────────────── */}
      <motion.div className={styles.header} {...fadeUp(0)}>
        <span className={styles.eyebrow}>About Us</span>
        <h1 className={styles.title}>
          About <span>Pro Riddler</span>
        </h1>
        <p className={styles.tagline}>
          A focused programming quiz platform built for learners, teachers,
          and institutions who care about real skill — not noise.
        </p>
      </motion.div>

      {/* ── Stat strip ────────────────────────────────────── */}
      <motion.div className={styles.statStrip} {...fadeUp(0.1)}>
        {STATS.map((s) => (
          <div key={s.label} className={styles.statBox}>
            <span className={styles.statValue}>{s.value}</span>
            <span className={styles.statLabel}>{s.label}</span>
          </div>
        ))}
      </motion.div>

      {/* ── Main content card ─────────────────────────────── */}
      <motion.div className={styles.container} {...fadeUp(0.2)}>

        {/* Mission */}
        <div className={styles.sectionHead}>
          <span className={styles.sectionIcon}>
            <FiTarget />
          </span>
          <h2 className={styles.sectionTitle}>Our Mission</h2>
        </div>
        <p className={styles.text}>
          To make learning programming engaging, measurable, and competitive —
          without drowning learners in noise. Every question is hand-checked,
          every level scaled, and every score real.
        </p>

        {/* What we built */}
        <div className={styles.sectionHead}>
          <span className={`${styles.sectionIcon} ${styles.sectionIconNavy}`}>
            <FiCode />
          </span>
          <h2 className={styles.sectionTitle}>What We Built</h2>
        </div>
        <p className={styles.text}>
          Pro Riddler covers <strong>6 programming languages</strong> — Python,
          JavaScript, HTML, Java, C, and C++ — across <strong>5 difficulty levels</strong> each.
          Whether you're brushing up on Python basics or testing your JavaScript reflexes,
          our timed challenges and curated questions help you grow as a developer.
        </p>

        {/* What makes us different */}
        <div className={styles.sectionHead}>
          <span className={`${styles.sectionIcon} ${styles.sectionIconYellow}`}>
            <FiAward />
          </span>
          <h2 className={styles.sectionTitle}>What Makes Us Different</h2>
        </div>
        <ul className={styles.featureList}>
          {FEATURES.map((feature) => (
            <li key={feature} className={styles.featureItem}>
              <span className={styles.featureCheck}>
                <FiCheck />
              </span>
              <span className={styles.featureText}>{feature}</span>
            </li>
          ))}
        </ul>

        {/* Built by */}
        <div className={styles.builtByCard}>
          <div className={styles.builtByAvatar}>S</div>
          <div className={styles.builtByInfo}>
            <span className={styles.builtByLabel}>Built By</span>
            <h3 className={styles.builtByName}>Shajudeen</h3>
            <p className={styles.builtByText}>
              Full-stack developer focused on building useful tools for learners.{' '}
              <a
                href="https://shajudeenkm.com"
                target="_blank"
                rel="noreferrer"
                className={styles.builtByLink}
              >
                shajudeenkm.com
              </a>
            </p>
          </div>
        </div>

      </motion.div>

      {/* ── Final CTA ─────────────────────────────────────── */}
      <motion.div className={styles.ctaSection} {...fadeUp(0.3)}>
        <h2 className={styles.ctaTitle}>Ready to test your skills?</h2>
        <p className={styles.ctaText}>
          Pick a language, start a quiz, climb the leaderboard.
        </p>
        <div className={styles.ctaButtons}>
          <Link to="/quiz/python" className={styles.ctaPrimary}>
            Start a Quiz <FiArrowRight />
          </Link>
          <Link to="/leaderboard" className={styles.ctaSecondary}>
            View Leaderboard
          </Link>
        </div>
      </motion.div>

    </div>
  );
}