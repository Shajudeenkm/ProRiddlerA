// client/src/Components/CategoryGrid/CategoryGrid.jsx
// Milestone 4A: Fetches subjects from API
// • Bilingual subjects (PSC/GK) → language picker modal
// • Routes language-based quizzes → /quiz/:lang
// • Routes subject-based quizzes  → /quiz/by-subject/:slug
// • Guests see all — AuthPromptModal on click

import { useState, useEffect } from 'react';
import { useNavigate }         from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiChevronRight, FiArrowRight } from 'react-icons/fi';
import { useAuth }            from '@/store/AuthContext';
import { useAuthPrompt }      from '@/Components/AuthPromptModal/AuthPromptModal';
import { subjectService }     from '@/services/subjectService';
import { UI_LANGUAGES, SUBJECT_CATEGORY_LABELS } from '@/utils/constants';
import styles                 from './CategoryGrid.module.scss';

// ─── Animation variants ───────────────────────────────────────────
const cardVariants = {
  hidden:  { opacity: 0, y: 30, scale: 0.96 },
  visible: (i) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.45,
      delay: i * 0.05,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

// ─── Category color palette (light + dark adaptive) ───────────────
const CATEGORY_STYLES = {
  programming:       { dot: '#08135c', label: 'Programming' },
  interview:         { dot: '#e41a2b', label: 'Interview'   },
  psc:               { dot: '#28a745', label: 'PSC'         },
  general_knowledge: { dot: '#f2b115', label: 'GK'          },
};

// ─── Fallback letter icon when no iconUrl ─────────────────────────
const SubjectIcon = ({ subject }) => {
  const hasCustomIcon = subject.iconUrl && !subject.iconUrl.includes('default.png');
  if (hasCustomIcon) {
    return (
      <img
        src={subject.iconUrl}
        alt={subject.name}
        className={styles.iconImg}
        onError={(e) => { e.target.style.display = 'none'; }}
      />
    );
  }
  return (
    <span className={styles.iconLetter}>
      {subject.name.charAt(0).toUpperCase()}
    </span>
  );
};

// ─── URL builder ──────────────────────────────────────────────────
// Language-based quiz (legacy) → /quiz/python
// Subject-based quiz (new)     → /quiz/by-subject/psc-kerala
function buildQuizUrl(subject) {
  const quiz = subject.linkedQuiz;
  if (!quiz) return null;
  if (quiz.language) return `/quiz/${quiz.language}`;
  if (subject.slug)  return `/quiz/by-subject/${subject.slug}`;
  return null;
}

// ─── Language Picker Modal ────────────────────────────────────────
function LanguagePickerModal({ subject, onSelect, onClose }) {
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const available = UI_LANGUAGES.filter(
    (l) => subject.uiLanguages?.includes(l.value)
  );

  return (
    <div
      className={styles.pickerBackdrop}
      data-lenis-prevent
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        className={styles.pickerModal}
        data-lenis-prevent
        initial={{ scale: 0.88, opacity: 0, y: 20 }}
        animate={{ scale: 1,    opacity: 1, y: 0  }}
        exit={{   scale: 0.88, opacity: 0, y: 20  }}
        transition={{ type: 'spring', damping: 22, stiffness: 280 }}
      >
        <div className={styles.pickerHeader}>
          <div className={styles.pickerSubjectName}>
            <SubjectIcon subject={subject} />
            <span>{subject.name}</span>
          </div>
          <button className={styles.pickerClose} onClick={onClose} aria-label="Close">
            <FiX size={18} />
          </button>
        </div>

        <p className={styles.pickerPrompt}>Choose your language to continue</p>

        <div className={styles.pickerLangGrid}>
          {available.map((lang) => (
            <motion.button
              key={lang.value}
              className={styles.pickerLangBtn}
              onClick={() => onSelect(lang.value)}
              whileHover={{ x: 4 }}
              whileTap={{ scale: 0.98 }}
            >
              <span className={styles.pickerFlag}>{lang.flag}</span>
              <span className={styles.pickerLangLabel}>{lang.label}</span>
              <FiChevronRight size={18} className={styles.pickerArrow} />
            </motion.button>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════
export default function CategoryGrid() {
  const { isAuthenticated }  = useAuth();
  const { prompt }           = useAuthPrompt();
  const navigate             = useNavigate();

  const [subjects,       setSubjects]       = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [pickerSubject,  setPickerSubject]  = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');

  // ── Fetch subjects on mount ───────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const fetch = async () => {
      try {
        const result = await subjectService.listSubjects({ limit: 100 });
        if (!cancelled) setSubjects(result.subjects || []);
      } catch {
        // Silent — empty array (no crash)
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetch();
    return () => { cancelled = true; };
  }, []);

  // ── Filter by category tab ────────────────────────────────────
  const categories = ['all', ...new Set(subjects.map((s) => s.category))];

  // Sort: available quizzes first (has linkedQuiz), then Coming Soon
  const sortedSubjects = [...subjects].sort((a, b) => {
    const aHasQuiz = Boolean(a.linkedQuiz);
    const bHasQuiz = Boolean(b.linkedQuiz);
    if (aHasQuiz !== bHasQuiz) return bHasQuiz - aHasQuiz; // true (1) comes first
    // Secondary sort by sortOrder
    return (a.sortOrder || 99) - (b.sortOrder || 99);
  });

  const filtered = activeCategory === 'all'
    ? sortedSubjects
    : sortedSubjects.filter((s) => s.category === activeCategory);

  // ── Card click handler ────────────────────────────────────────
  const handleCardClick = (subject) => {
    if (!isAuthenticated) {
      prompt({
        feature: `Taking the ${subject.name} quiz`,
        title:   'Ready to start your quiz?',
        message: `Sign up free to take the ${subject.name} quiz, track your scores, and compete on the leaderboard.`,
      });
      return;
    }

    if (!subject.linkedQuiz) return;

    // Bilingual → show language picker first
    if (subject.uiLanguages?.length > 1) {
      setPickerSubject(subject);
      return;
    }

    // Single language → direct navigate
    const url = buildQuizUrl(subject);
    if (url) navigate(url, { state: { subject, uiLanguage: 'en' } });
  };

  // ── After language selected from picker ───────────────────────
  const handleLanguageSelect = (uiLanguage) => {
    if (!pickerSubject) return;
    const url = buildQuizUrl(pickerSubject);
    setPickerSubject(null);
    if (url) navigate(url, { state: { subject: pickerSubject, uiLanguage } });
  };

  // ── Loading skeleton ──────────────────────────────────────────
  if (loading) {
    return (
      <section className={styles.section}>
        <div className={styles.container}>
          <div className={styles.skeletonGrid}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={styles.skeletonCard} />
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.section}>
      <div className={styles.container}>

        {/* ── Section header ──────────────────────────── */}
        <motion.span
          className={styles.eyebrow}
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4 }}
        >
          {subjects.length} Subjects Available
        </motion.span>

        <motion.h2
          className={styles.title}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.05 }}
        >
          Choose Your Category
        </motion.h2>

        <motion.p
          className={styles.subtitle}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          Programming, Interview Prep, PSC, General Knowledge — all in one place
        </motion.p>

        {/* ── Category filter tabs ─────────────────────── */}
        {categories.length > 2 && (
          <motion.div
            className={styles.tabs}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: 0.15 }}
          >
            {categories.map((cat) => (
              <button
                key={cat}
                className={`${styles.tab} ${activeCategory === cat ? styles.tabActive : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat === 'all' ? 'All' : SUBJECT_CATEGORY_LABELS[cat] || cat}
              </button>
            ))}
          </motion.div>
        )}

        {/* ── Subject cards grid ───────────────────────── */}
        {filtered.length === 0 ? (
          <div className={styles.empty}>
            <p>No subjects available in this category yet.</p>
          </div>
        ) : (
          <div className={styles.grid}>
            {filtered.map((subject, i) => {
              const catStyle    = CATEGORY_STYLES[subject.category] || CATEGORY_STYLES.programming;
              const hasQuiz     = Boolean(subject.linkedQuiz);
              const isBilingual = subject.uiLanguages?.length > 1;

              return (
                <motion.button
                  key={subject._id}
                  custom={i}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: '-40px' }}
                  variants={cardVariants}
                  whileHover={hasQuiz ? { y: -6 } : {}}
                  whileTap={hasQuiz ? { scale: 0.98 } : {}}
                  type="button"
                  className={`${styles.card} ${!hasQuiz ? styles.cardDisabled : ''}`}
                  onClick={() => handleCardClick(subject)}
                  style={{ '--cat-color': catStyle.dot }}
                >
                    {/* Top badges row */}
                    <div className={styles.cardTopRow}>
                      <span className={styles.categoryChip}>
                        <span className={styles.categoryDot} />
                        {SUBJECT_CATEGORY_LABELS[subject.category] || subject.category}
                      </span>

                      {isBilingual && (
                        <span className={styles.bilingualBadge}>EN · ML</span>
                      )}
                    </div>

                    {/* Icon */}
                    <div className={styles.iconBox}>
                      <SubjectIcon subject={subject} />
                    </div>

                    {/* Name */}
                    <h3 className={styles.cardTitle}>{subject.name}</h3>

                    {/* Description */}
                    {subject.description && (
                      <p className={styles.cardSub}>{subject.description}</p>
                    )}

                    {/* Footer */}
                    <div className={styles.cardFooter}>
                      {hasQuiz ? (
                        <>
                          <span className={styles.levelCount}>
                            {subject.linkedQuiz?.totalLevels || 5} Levels
                          </span>
                          <span className={styles.startBtn}>
                            {isBilingual ? 'Choose Language' : 'Start Quiz'}
                            <FiArrowRight size={14} className={styles.startArrow} />
                          </span>
                        </>
                      ) : (
                        <span className={styles.comingSoon}>Coming Soon</span>
                      )}
                    </div>
                </motion.button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Language Picker Modal ────────────────────────── */}
      <AnimatePresence>
        {pickerSubject && (
          <LanguagePickerModal
            subject={pickerSubject}
            onSelect={handleLanguageSelect}
            onClose={() => setPickerSubject(null)}
          />
        )}
      </AnimatePresence>
    </section>
  );
}