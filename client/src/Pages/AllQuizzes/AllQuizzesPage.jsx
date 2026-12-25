// client/src/Pages/AllQuizzes/AllQuizzesPage.jsx
//
// All Quizzes discovery page — authenticated users (any role)
// Route: /quizzes
// Shows all active approved subjects as cards with play button.
// Bilingual subjects show LanguagePickerModal before navigating.

import { useState, useMemo } from 'react';
import { useNavigate }       from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery }          from '@tanstack/react-query';
import {
  FiSearch, FiX, FiPlay, FiLayers,
  FiGlobe, FiBook, FiUsers, FiFilter,
} from 'react-icons/fi';
import { subjectService }    from '@/services/subjectService';
import PageLoader            from '@/Components/PageLoader/PageLoader';
import styles                from './AllQuizzesPage.module.scss';

/* ── Constants ──────────────────────────────────────── */
const CATEGORY_TABS = [
  { value: 'all',               label: 'All'           },
  { value: 'programming',       label: 'Programming'   },
  { value: 'interview',         label: 'Interview Prep'},
  { value: 'psc',               label: 'PSC Kerala'    },
  { value: 'general_knowledge', label: 'General Knowledge' },
];

const DIFFICULTY_OPTIONS = [
  { value: 'all',         label: 'All Levels'    },
  { value: 'beginner',    label: 'Beginner'      },
  { value: 'intermediate',label: 'Intermediate'  },
  { value: 'advanced',    label: 'Advanced'      },
];

const LANGUAGE_OPTIONS = [
  { value: 'all',       label: 'All Languages' },
  { value: 'en_only',   label: 'English Only'  },
  { value: 'bilingual', label: 'Bilingual (EN+ML)' },
];

const SORT_OPTIONS = [
  { value: 'sortOrder', label: 'Popular'  },
  { value: 'name_asc',  label: 'A → Z'   },
  { value: 'name_desc', label: 'Z → A'   },
  { value: 'newest',    label: 'Newest'   },
];

const CATEGORY_CONFIG = {
  programming:       { color: '#3b82f6', bg: 'rgba(59,130,246,0.1)',  emoji: '💻' },
  interview:         { color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)',  emoji: '🎯' },
  psc:               { color: '#e41a2b', bg: 'rgba(228,26,43,0.1)',   emoji: '📋' },
  general_knowledge: { color: '#28a745', bg: 'rgba(40,167,69,0.1)',   emoji: '🌍' },
};

const LANG_ICONS = {
  python:     '/images/languages/python.png',
  javascript: '/images/languages/javascript.png',
  html:       '/images/languages/html.png',
  java:       '/images/languages/java.png',
  c:          '/images/languages/c.png',
  cpp:        '/images/languages/cpp.png',
};

/* ── Language Picker Modal (inline — small) ─────────── */
function LanguagePickerModal({ subject, onSelect, onClose }) {
  return (
    <AnimatePresence>
      <motion.div
        className={styles.langBackdrop}
        data-lenis-prevent
        onClick={e => { if (e.target === e.currentTarget) onClose(); }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
      >
        <motion.div
          className={styles.langModal}
          data-lenis-prevent
          initial={{ opacity: 0, scale: 0.88, y: 20 }}
          animate={{ opacity: 1, scale: 1,    y: 0  }}
          exit={{    opacity: 0, scale: 0.88, y: 20 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className={styles.langHeader}>
            <h3>Choose Language</h3>
            <button className={styles.langClose} onClick={onClose}>
              <FiX />
            </button>
          </div>
          <p className={styles.langSub}>
            {subject.name} is available in multiple languages
          </p>
          <div className={styles.langBtns}>
            <button
              className={styles.langBtn}
              onClick={() => onSelect('en')}
            >
              <span className={styles.langFlag}>🇬🇧</span>
              <span>English</span>
            </button>
            <button
              className={`${styles.langBtn} ${styles.langBtnML}`}
              onClick={() => onSelect('ml')}
            >
              <span className={styles.langFlag}>🔤</span>
              <span>മലയാളം</span>
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

/* ── Main Component ─────────────────────────────────── */
export default function AllQuizzesPage() {
  const navigate = useNavigate();

  /* ── Filters ─────────────────────────────────────── */
  const [search,     setSearch]     = useState('');
  const [category,   setCategory]   = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [language,   setLanguage]   = useState('all');
  const [sort,       setSort]       = useState('sortOrder');

  /* ── Language picker ─────────────────────────────── */
  const [langPickerSubject, setLangPickerSubject] = useState(null);

  /* ── Load subjects ───────────────────────────────── */
  const { data, isLoading, isError } = useQuery({
    queryKey: ['subjects', 'all-quizzes'],
    queryFn: () => subjectService.listSubjects({
      isActive:   true,
      isApproved: true,
      limit:      100,
    }),
    staleTime: 60 * 1000,
  });

  const allSubjects = useMemo(() => {
    const raw = Array.isArray(data) ? data : (data?.subjects || []);
    return raw;
  }, [data]);

  /* ── Filter + sort ───────────────────────────────── */
  const filtered = useMemo(() => {
    let list = [...allSubjects];

    // Search
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(s =>
        s.name.toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q) ||
        (s.tags || []).some(t => t.toLowerCase().includes(q))
      );
    }

    // Category
    if (category !== 'all') {
      list = list.filter(s => s.category === category);
    }

    // Difficulty
    if (difficulty !== 'all') {
      list = list.filter(s => s.difficulty === difficulty);
    }

    // Language
    if (language === 'bilingual') {
      list = list.filter(s => s.uiLanguages?.includes('ml'));
    } else if (language === 'en_only') {
      list = list.filter(s => !s.uiLanguages?.includes('ml'));
    }

    // Sort
    if (sort === 'name_asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === 'name_desc') {
      list.sort((a, b) => b.name.localeCompare(a.name));
    } else if (sort === 'newest') {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else {
      // Default: available quizzes first, then by sortOrder
      list.sort((a, b) => {
        const aHasQuiz = Boolean(a.linkedQuiz);
        const bHasQuiz = Boolean(b.linkedQuiz);
        if (aHasQuiz !== bHasQuiz) return bHasQuiz - aHasQuiz;
        return (a.sortOrder || 99) - (b.sortOrder || 99);
      });
    }

    return list;
  }, [allSubjects, search, category, difficulty, language, sort]);

  const hasFilters = search || category !== 'all' || difficulty !== 'all' || language !== 'all';

  /* ── Navigation ──────────────────────────────────── */
  const handlePlay = (subject) => {
    if (!subject.linkedQuiz) return; // Coming Soon

    const isBilingual = subject.uiLanguages?.includes('ml');
    if (isBilingual) {
      setLangPickerSubject(subject);
    } else {
      navigate(`/quiz/by-subject/${subject.slug}`);
    }
  };

  const handleLanguageSelect = (uiLanguage) => {
    if (!langPickerSubject) return;
    navigate(`/quiz/by-subject/${langPickerSubject.slug}`, {
      state: { uiLanguage },
    });
    setLangPickerSubject(null);
  };

  /* ── Loading ─────────────────────────────────────── */
  if (isLoading) return <PageLoader label="Loading quizzes…" />;

  if (isError) return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.errorState}>
          <FiX size={40} />
          <h3>Could not load quizzes</h3>
          <p>Please refresh the page and try again.</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Header ── */}
        <div className={styles.pageHeader}>
          <div>
            <h1>Explore <span>Quizzes</span></h1>
            <p>{allSubjects.length} subject{allSubjects.length !== 1 ? 's' : ''} available</p>
          </div>
        </div>

        {/* ── Category tabs ── */}
        <div className={styles.categoryTabs}>
          {CATEGORY_TABS.map(tab => (
            <button
              key={tab.value}
              className={`${styles.categoryTab} ${category === tab.value ? styles.categoryTabActive : ''}`}
              onClick={() => setCategory(tab.value)}
            >
              {tab.label}
              {tab.value !== 'all' && (
                <span className={styles.tabCount}>
                  {allSubjects.filter(s =>
                    tab.value === 'all' || s.category === tab.value
                  ).length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── Filters bar ── */}
        <div className={styles.filtersBar}>
          {/* Search */}
          <div className={styles.searchWrap}>
            <FiSearch size={14} className={styles.searchIcon} />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Search quizzes…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button className={styles.clearSearch} onClick={() => setSearch('')}>
                <FiX size={13} />
              </button>
            )}
          </div>

          {/* Difficulty */}
          <select
            className={styles.filterSelect}
            value={difficulty}
            onChange={e => setDifficulty(e.target.value)}
          >
            {DIFFICULTY_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>

          {/* Language */}
          <select
            className={styles.filterSelect}
            value={language}
            onChange={e => setLanguage(e.target.value)}
          >
            {LANGUAGE_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>

          {/* Sort */}
          <select
            className={styles.filterSelect}
            value={sort}
            onChange={e => setSort(e.target.value)}
          >
            {SORT_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>

          {/* Clear filters */}
          {hasFilters && (
            <button
              className={styles.clearFilters}
              onClick={() => {
                setSearch('');
                setCategory('all');
                setDifficulty('all');
                setLanguage('all');
                setSort('sortOrder');
              }}
            >
              <FiX size={12} /> Clear
            </button>
          )}
        </div>

        {/* ── Results count ── */}
        <div className={styles.resultsRow}>
          <span className={styles.resultsCount}>
            {filtered.length} quiz{filtered.length !== 1 ? 'zes' : ''} found
          </span>
        </div>

        {/* ── Subject Grid ── */}
        {filtered.length === 0 ? (
          <div className={styles.emptyState}>
            <FiSearch size={40} />
            <h3>No quizzes found</h3>
            <p>Try adjusting your filters or search term.</p>
            {hasFilters && (
              <button
                className={styles.clearFiltersBtn}
                onClick={() => {
                  setSearch('');
                  setCategory('all');
                  setDifficulty('all');
                  setLanguage('all');
                }}
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <motion.div
            className={styles.grid}
            layout
          >
            <AnimatePresence mode="popLayout">
              {filtered.map((subject, idx) => {
                const catCfg    = CATEGORY_CONFIG[subject.category] || CATEGORY_CONFIG.programming;
                const isBilingual = subject.uiLanguages?.includes('ml');
                const hasQuiz   = !!subject.linkedQuiz;
                const langIcon  = LANG_ICONS[subject.slug];

                return (
                  <motion.button
                    key={subject._id}
                    className={`${styles.card} ${!hasQuiz ? styles.cardDisabled : ''}`}
                    layout
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0  }}
                    exit={{    opacity: 0, scale: 0.95 }}
                    transition={{ delay: Math.min(idx * 0.04, 0.3), duration: 0.25 }}
                    whileHover={hasQuiz ? { y: -4, transition: { duration: 0.2 } } : {}}
                    type="button"
                    onClick={() => handleCardClick(subject)}
                  >
                    {/* Coming Soon overlay */}
                    {!hasQuiz && (
                      <div className={styles.comingSoon}>
                        <span>Coming Soon</span>
                      </div>
                    )}

                    {/* Card header */}
                    <div className={styles.cardHeader}
                      style={{ background: catCfg.bg }}>
                      {langIcon ? (
                        <img
                          src={langIcon}
                          alt={subject.name}
                          className={styles.cardIcon}
                          onError={e => { e.target.style.display = 'none'; }}
                        />
                      ) : (
                        <span className={styles.cardEmoji}>{catCfg.emoji}</span>
                      )}

                      {/* Bilingual badge */}
                      {isBilingual && (
                        <span className={styles.bilingualBadge}>
                          <FiGlobe size={10} /> EN+ML
                        </span>
                      )}
                    </div>

                    {/* Card body */}
                    <div className={styles.cardBody}>
                      <div className={styles.cardMeta}>
                        <span
                          className={styles.categoryBadge}
                          style={{ color: catCfg.color, background: catCfg.bg }}
                        >
                          {subject.category?.replace(/_/g, ' ')}
                        </span>
                        <span className={styles.diffBadge}>
                          {subject.difficulty || 'intermediate'}
                        </span>
                      </div>

                      <h3 className={styles.cardTitle}>{subject.name}</h3>

                      {subject.description && (
                        <p className={styles.cardDescription}>
                          {subject.description}
                        </p>
                      )}

                      {/* Stats */}
                      <div className={styles.cardStats}>
                        {subject.linkedQuiz?.totalLevels && (
                          <span className={styles.stat}>
                            <FiLayers size={11} />
                            {subject.linkedQuiz.totalLevels} Levels
                          </span>
                        )}
                        {subject.linkedQuiz?.totalQuestions != null && (
                          <span className={styles.stat}>
                            <FiBook size={11} />
                            {subject.linkedQuiz.totalQuestions} Qs
                          </span>
                        )}
                        {subject.linkedQuiz?.totalAttempts != null && (
                          <span className={styles.stat}>
                            <FiUsers size={11} />
                            {subject.linkedQuiz.totalAttempts} attempts
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Card footer */}
                    <div className={styles.cardFooter}>
                      <button
                        className={`${styles.playBtn} ${!hasQuiz ? styles.playBtnDisabled : ''}`}
                        onClick={() => hasQuiz && handlePlay(subject)}
                        disabled={!hasQuiz}
                      >
                        {hasQuiz ? (
                          <>
                            <FiPlay size={13} />
                            Play Now
                          </>
                        ) : (
                          'Coming Soon'
                        )}
                      </button>
                    </div>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}

      </div>

      {/* ── Language Picker Modal ── */}
      {langPickerSubject && (
        <LanguagePickerModal
          subject={langPickerSubject}
          onSelect={handleLanguageSelect}
          onClose={() => setLangPickerSubject(null)}
        />
      )}
    </div>
  );
}