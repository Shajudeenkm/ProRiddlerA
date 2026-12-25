// client/src/Components/SubjectSelector/SubjectSelector.jsx
//
// Multi-subject selector for AssignmentCreate Step 2.
// Displays selected subject chips + dropdown to add more.
// Max 10 subjects.
//
// Props:
//   selectedSlugs  — string[]        (currently selected slugs)
//   allSubjects    — Subject[]       (all active approved subjects from API)
//   onAdd          — (slug) => void
//   onRemove       — (slug) => void

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiPlus, FiX, FiSearch, FiBook } from 'react-icons/fi';
import styles from './SubjectSelector.module.scss';

const CATEGORY_LABELS = {
  programming:       'Programming',
  interview:         'Interview Prep',
  psc:               'PSC Kerala',
  general_knowledge: 'General Knowledge',
};

const CATEGORY_COLORS = {
  programming:       { bg: 'rgba(59,130,246,0.12)',  color: '#3b82f6' },
  interview:         { bg: 'rgba(139,92,246,0.12)',  color: '#8b5cf6' },
  psc:               { bg: 'rgba(228,26,43,0.12)',   color: '#e41a2b' },
  general_knowledge: { bg: 'rgba(40,167,69,0.12)',   color: '#28a745' },
};

const MAX_SUBJECTS = 10;

export default function SubjectSelector({
  selectedSlugs = [],
  allSubjects   = [],
  onAdd,
  onRemove,
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchTerm,   setSearchTerm]   = useState('');
  const dropdownRef = useRef(null);
  const searchRef   = useRef(null);

  /* Close dropdown on outside click */
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  /* Focus search when dropdown opens */
  useEffect(() => {
    if (dropdownOpen && searchRef.current) {
      setTimeout(() => searchRef.current?.focus(), 50);
    }
  }, [dropdownOpen]);

  const available = allSubjects.filter(
    (s) => !selectedSlugs.includes(s.slug)
  );

  const filtered = searchTerm.trim().length > 0
    ? available.filter((s) =>
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        CATEGORY_LABELS[s.category]?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : available;

  const handleAdd = (slug) => {
    if (selectedSlugs.length >= MAX_SUBJECTS) return;
    onAdd?.(slug);
    setSearchTerm('');
    setDropdownOpen(false);
  };

  const selectedSubjects = allSubjects.filter((s) =>
    selectedSlugs.includes(s.slug)
  );

  const atMax = selectedSlugs.length >= MAX_SUBJECTS;

  return (
    <div className={styles.wrapper}>

      {/* ── Selected chips ── */}
      <div className={styles.chipsArea}>
        <AnimatePresence>
          {selectedSubjects.map((sub) => {
            const catColor = CATEGORY_COLORS[sub.category] || CATEGORY_COLORS.programming;
            return (
              <motion.div
                key={sub.slug}
                className={styles.chip}
                style={{ background: catColor.bg, borderColor: catColor.color + '40' }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{    opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.18 }}
              >
                <span
                  className={styles.chipDot}
                  style={{ background: catColor.color }}
                />
                <span
                  className={styles.chipLabel}
                  style={{ color: catColor.color }}
                >
                  {sub.name}
                </span>
                <button
                  type="button"
                  className={styles.chipRemove}
                  style={{ color: catColor.color }}
                  onClick={() => onRemove?.(sub.slug)}
                  aria-label={`Remove ${sub.name}`}
                >
                  <FiX size={11} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Empty state */}
        {selectedSlugs.length === 0 && (
          <p className={styles.emptyChips}>
            No subjects selected. Add subjects below.
          </p>
        )}
      </div>

      {/* ── Add button + dropdown ── */}
      <div className={styles.dropdownWrapper} ref={dropdownRef}>
        <button
          type="button"
          className={`${styles.addBtn} ${atMax ? styles.addBtnDisabled : ''}`}
          onClick={() => !atMax && setDropdownOpen((v) => !v)}
          disabled={atMax}
        >
          <FiPlus size={14} />
          {atMax ? `Max ${MAX_SUBJECTS} subjects` : 'Add Subject'}
        </button>

        <AnimatePresence>
          {dropdownOpen && (
            <motion.div
              className={styles.dropdown}
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0,  scale: 1    }}
              exit={{    opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              {/* Search */}
              <div className={styles.searchRow}>
                <FiSearch size={13} className={styles.searchIcon} />
                <input
                  ref={searchRef}
                  type="text"
                  className={styles.searchInput}
                  placeholder="Search subjects..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              {/* Subject list */}
              <div className={styles.subjectList}>
                {filtered.length === 0 ? (
                  <div className={styles.noResults}>
                    <FiBook size={18} />
                    <span>No subjects found</span>
                  </div>
                ) : (
                  filtered.map((sub) => {
                    const catColor = CATEGORY_COLORS[sub.category]
                      || CATEGORY_COLORS.programming;
                    const catLabel = CATEGORY_LABELS[sub.category] || sub.category;
                    return (
                      <button
                        key={sub.slug}
                        type="button"
                        className={styles.subjectItem}
                        onClick={() => handleAdd(sub.slug)}
                      >
                        <span
                          className={styles.subjectDot}
                          style={{ background: catColor.color }}
                        />
                        <span className={styles.subjectName}>{sub.name}</span>
                        <span
                          className={styles.subjectCategory}
                          style={{ color: catColor.color,
                                   background: catColor.bg }}
                        >
                          {catLabel}
                        </span>
                        {sub.uiLanguages?.includes('ml') && (
                          <span className={styles.bilingualBadge}>EN+ML</span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Count footer */}
              <div className={styles.dropdownFooter}>
                <span>{selectedSlugs.length}/{MAX_SUBJECTS} subjects selected</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}