// AboutSection.jsx — Feature cards on homepage explaining the platform.

import { motion } from 'framer-motion';
import { FiAward, FiClock, FiUsers, FiTarget } from 'react-icons/fi';
import styles from './AboutSection.module.scss';

const FEATURES = [
  {
    icon:  <FiTarget />,
    title: 'Focused Quizzes',
    text:  'Hand-picked questions across 6 languages — no fluff, just real coding knowledge.',
    num:   '01',
  },
  {
    icon:  <FiClock />,
    title: 'Timed Challenges',
    text:  '5-minute sessions to keep you sharp, focused and on your toes every time.',
    num:   '02',
  },
  {
    icon:  <FiAward />,
    title: 'Real Leaderboard',
    text:  'Compete with players worldwide and climb the rankings to prove your skills.',
    num:   '03',
  },
  {
    icon:  <FiUsers />,
    title: 'For All Levels',
    text:  'From complete beginners to seasoned pros — there is always a level for you.',
    num:   '04',
  },
];

const cardVariants = {
  hidden:  { opacity: 0, y: 28 },
  visible: (i) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      delay: i * 0.1,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

export default function AboutSection() {
  return (
    <section className={styles.section}>
      <div className={styles.container}>

        {/* Section head */}
        <motion.span
          className={styles.eyebrow}
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4 }}
        >
          Why Choose Us
        </motion.span>

        <motion.h2
          className={styles.title}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.05 }}
        >
          Why Pro Riddler?
        </motion.h2>

        <motion.p
          className={styles.subtitle}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          Everything you need to sharpen your programming knowledge
        </motion.p>

        {/* Cards */}
        <div className={styles.grid}>
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              className={styles.card}
              custom={i}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: '-40px' }}
              variants={cardVariants}
            >
              {/* Watermark number */}
              <span className={styles.num}>{f.num}</span>

              <div className={styles.icon}>{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
}