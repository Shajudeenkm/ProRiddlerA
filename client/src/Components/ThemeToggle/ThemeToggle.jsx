// ThemeToggle.jsx — Sun/Moon button. Animated icon swap with Framer Motion.

import { motion, AnimatePresence } from 'framer-motion';
import { FiSun, FiMoon } from 'react-icons/fi';
import { useTheme } from '@/store/ThemeContext';
import styles from './ThemeToggle.module.scss';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <div className={styles.iconWrap}>
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.span
              key="sun"
              className={`${styles.icon} ${styles.sun}`}
              initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
              animate={{ rotate: 0,    opacity: 1, scale: 1 }}
              exit={{    rotate: 90,   opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <FiSun />
            </motion.span>
          ) : (
            <motion.span
              key="moon"
              className={`${styles.icon} ${styles.moon}`}
              initial={{ rotate: 90,  opacity: 0, scale: 0.5 }}
              animate={{ rotate: 0,   opacity: 1, scale: 1 }}
              exit={{    rotate: -90, opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <FiMoon />
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </button>
  );
}