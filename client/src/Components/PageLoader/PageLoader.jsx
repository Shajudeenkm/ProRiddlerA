// PageLoader.jsx — Two variants:
//   <PageLoader />              → inline (Suspense fallback)
//   <PageLoader fullscreen />   → fullscreen overlay
//   <PageLoader topBar />       → top progress bar (route transitions)

import { motion } from 'framer-motion';
import styles from './PageLoader.module.scss';

export default function PageLoader({
  fullscreen = false,
  topBar     = false,
  label      = 'Loading',
}) {
  if (topBar) {
    return (
      <motion.div
        className={styles.topBar}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        exit={{    opacity: 0 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
    );
  }

  const containerClass = fullscreen ? styles.fullscreen : styles.inline;

  return (
    <div className={containerClass}>
      <div className={styles.brand}>
        Pro <span>Riddler</span>
      </div>

      <div className={styles.spinner}>
        <div className={styles.spinnerRing} />
        <div className={styles.spinnerRing} />
        <div className={styles.spinnerRing} />
      </div>

      <div className={styles.label}>{label}</div>
    </div>
  );
}