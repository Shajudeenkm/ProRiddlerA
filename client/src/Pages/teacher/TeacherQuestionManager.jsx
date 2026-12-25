// client/src/Pages/Teacher/TeacherQuestionManager.jsx
//
// Teacher browses ALL questions (theirs + admin + public)
// with full review, filter, search, and report capabilities.
//
// Route: /teacher/question-manager
// Access: teacher + college + admin

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiSearch, FiFilter, FiEye, FiFlag, FiBook,
  FiAlertCircle, FiX, FiChevronDown, FiChevronRight,
  FiCode, FiZap, FiTag, FiUser, FiGrid, FiList,
  FiRefreshCw,
} from 'react-icons/fi';
import toast                   from 'react-hot-toast';
import { questionService }     from '@/services/questionService';
import { subjectService }      from '@/services/subjectService';
import QuestionDetailModal     from '@/Components/QuestionDetailModal/QuestionDetailModal';
import ReportQuestionModal     from '@/Components/ReportQuestionModal/ReportQuestionModal';
import PageLoader              from '@/Components/PageLoader/PageLoader';
import styles                  from './TeacherQuestionManager.module.scss';

const DEBOUNCE_MS = 500;

const DIFFICULTY_OPTIONS = [
  { value: 'all',    label: 'All Difficulties' },
  { value: 'easy',   label: '🟢 Easy'   },
  { value: 'medium', label: '🟡 Medium' },
  { value: 'hard',   label: '🔴 Hard'   },
];

const SOURCE_OPTIONS = [
  { value: 'all',    label: 'All Sources'     },
  { value: 'mine',   label: 'My Questions'    },
  { value: 'admin',  label: 'Admin Questions' },
  { value: 'public', label: 'Public'          },
];

const DIFF_COLORS = {
  easy:   '#28a745',
  medium: '#f59e0b',
  hard:   '#dc3545',
};

const SOURCE_CONFIG = {
  admin:  { label: 'Admin',  bg: 'rgba(8,19,92,0.1)',    color: '#08135c' },
  public: { label: 'Public', bg: 'rgba(40,167,69,0.1)',  color: '#28a745' },
  mine:   { label: 'Mine',   bg: 'rgba(242,177,21,0.12)',color: '#b58500' },
};

export default function TeacherQuestionManager() {

  /* ── Filters ─────────────────────────────────────── */
  const [searchTerm,   setSearchTerm]   = useState('');
  const [difficulty,   setDifficulty]   = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [levelFilter,  setLevelFilter]  = useState('');
  const [subjectFilter,setSubjectFilter]= useState('');

  /* ── Data ────────────────────────────────────────── */
  const [questions,     setQuestions]     = useState([]);
  const [total,         setTotal]         = useState(0);
  const [page,          setPage]          = useState(1);
  const [hasMore,       setHasMore]       = useState(false);
  const [loading,       setLoading]       = useState(false);
  const [initialLoad,   setInitialLoad]   = useState(true);

  /* ── Subjects (for sidebar filter) ──────────────── */
  const [subjects,      setSubjects]      = useState([]);
  const [loadingSubj,   setLoadingSubj]   = useState(false);

  /* ── Reports ─────────────────────────────────────── */
  const [myReports,     setMyReports]     = useState([]);
  const [loadingReports,setLoadingReports]= useState(false);
  const [showReports,   setShowReports]   = useState(false);

  /* ── Modals ──────────────────────────────────────── */
  const [detailQuestion,  setDetailQuestion]  = useState(null);
  const [reportQuestion,  setReportQuestion]  = useState(null);

  const searchTimerRef = useRef(null);
  const LIMIT = 20;

  /* ════════════════════════════════════════════════
     LOAD SUBJECTS
  ════════════════════════════════════════════════ */
  useEffect(() => {
    setLoadingSubj(true);
    subjectService.listSubjects({ isActive: true, isApproved: true })
      .then(data => {
        const arr = Array.isArray(data) ? data : (data?.subjects || []);
        setSubjects(arr);
      })
      .catch(() => setSubjects([]))
      .finally(() => setLoadingSubj(false));
  }, []);

  /* ════════════════════════════════════════════════
     LOAD MY REPORTS
  ════════════════════════════════════════════════ */
  const loadMyReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const data = await questionService.getMyReports();
      setMyReports(Array.isArray(data) ? data : (data?.reports || []));
    } catch {
      setMyReports([]);
    } finally {
      setLoadingReports(false);
    }
  }, []);

  useEffect(() => { loadMyReports(); }, [loadMyReports]);

  /* ════════════════════════════════════════════════
     SEARCH QUESTIONS
  ════════════════════════════════════════════════ */
  const fetchQuestions = useCallback(async (opts = {}) => {
    const q    = opts.q          ?? searchTerm;
    const diff = opts.difficulty ?? difficulty;
    const src  = opts.source     ?? sourceFilter;
    const lv   = opts.level      ?? levelFilter;
    const pg   = opts.page       ?? 1;

    // Need at least a search term
    if (!q.trim() || q.trim().length < 2) {
      setQuestions([]);
      setTotal(0);
      setHasMore(false);
      setInitialLoad(false);
      return;
    }

    setLoading(true);
    try {
      const data = await questionService.searchQuestions({
        q:          q.trim(),
        difficulty: diff !== 'all' ? diff : undefined,
        level:      lv   || undefined,
        page:       pg,
        limit:      LIMIT,
      });

      const qs = data?.questions || data || [];

      // Client-side source filter (API doesn't support source filter directly)
      const filtered = src === 'all'
        ? qs
        : qs.filter(q => q.source === src);

      if (pg === 1) {
        setQuestions(filtered);
      } else {
        setQuestions(prev => [...prev, ...filtered]);
      }

      setTotal(data?.total || filtered.length);
      setHasMore(filtered.length === LIMIT);
      setPage(pg);
    } catch {
      toast.error('Could not load questions');
    } finally {
      setLoading(false);
      setInitialLoad(false);
    }
  }, [searchTerm, difficulty, sourceFilter, levelFilter]);

  /* Debounced search on input change */
  const handleSearchChange = (val) => {
    setSearchTerm(val);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (val.trim().length < 2) {
      setQuestions([]);
      setTotal(0);
      setHasMore(false);
      setInitialLoad(false);
      return;
    }
    searchTimerRef.current = setTimeout(() => {
      fetchQuestions({ q: val.trim(), page: 1 });
    }, DEBOUNCE_MS);
  };

  /* Re-fetch when filters change (only if search active) */
  useEffect(() => {
    if (!searchTerm.trim() || searchTerm.trim().length < 2) return;
    fetchQuestions({ page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [difficulty, sourceFilter, levelFilter]);

  /* Cleanup debounce */
  useEffect(() => () => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
  }, []);

  /* ════════════════════════════════════════════════
     MODAL HANDLERS
  ════════════════════════════════════════════════ */
  const openDetail = (q)  => setDetailQuestion(q);
  const closeDetail = ()  => setDetailQuestion(null);

  const openReport = (q) => {
    setDetailQuestion(null);
    setReportQuestion(q);
  };
  const closeReport = () => {
    setReportQuestion(null);
    loadMyReports(); // refresh reports after submitting
  };

  /* ════════════════════════════════════════════════
     REPORT STATUS HELPERS
  ════════════════════════════════════════════════ */
  const getReportForQuestion = (questionId) =>
    myReports.find(r => r.question?._id === questionId || r.question === questionId);

  const STATUS_CONFIG = {
    pending:   { label: 'Report Pending',   color: '#f59e0b' },
    reviewed:  { label: 'Under Review',     color: '#3b82f6' },
    resolved:  { label: 'Report Resolved',  color: '#28a745' },
    dismissed: { label: 'Report Dismissed', color: '#8b94ac' },
  };

  /* ════════════════════════════════════════════════
     RENDER
  ════════════════════════════════════════════════ */
  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Page Header ── */}
        <div className={styles.pageHeader}>
          <div className={styles.headerLeft}>
            <h1>Question <span>Manager</span></h1>
            <p>Browse, review, and report questions across all subjects</p>
          </div>
          <button
            className={styles.reportsToggle}
            onClick={() => setShowReports(v => !v)}
          >
            <FiFlag size={14} />
            My Reports
            {myReports.filter(r => r.status === 'pending').length > 0 && (
              <span className={styles.reportsBadge}>
                {myReports.filter(r => r.status === 'pending').length}
              </span>
            )}
          </button>
        </div>

        {/* ── My Reports Panel (collapsible) ── */}
        <AnimatePresence>
          {showReports && (
            <motion.div
              className={styles.reportsPanel}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{    opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
            >
              <div className={styles.reportsPanelInner}>
                <div className={styles.reportsPanelHeader}>
                  <h3>My Submitted Reports</h3>
                  <button
                    className={styles.refreshBtn}
                    onClick={loadMyReports}
                    disabled={loadingReports}
                  >
                    <FiRefreshCw size={13}
                      className={loadingReports ? styles.spinning : ''} />
                  </button>
                </div>

                {loadingReports ? (
                  <p className={styles.reportsLoading}>Loading reports…</p>
                ) : myReports.length === 0 ? (
                  <p className={styles.reportsEmpty}>
                    You haven't submitted any reports yet.
                  </p>
                ) : (
                  <div className={styles.reportsList}>
                    {myReports.map(r => {
                      const cfg = STATUS_CONFIG[r.status] || STATUS_CONFIG.pending;
                      return (
                        <div key={r._id} className={styles.reportItem}>
                          <div className={styles.reportItemLeft}>
                            <p className={styles.reportItemTitle}>
                              {r.question?.title || r.question?.questionText?.slice(0,60) || 'Question'}
                            </p>
                            <p className={styles.reportItemMeta}>
                              {r.category?.replace(/_/g,' ')} · {
                                new Date(r.createdAt).toLocaleDateString('en-IN')
                              }
                            </p>
                            {r.adminNote && (
                              <p className={styles.reportItemNote}>
                                Admin note: {r.adminNote}
                              </p>
                            )}
                          </div>
                          <span
                            className={styles.reportStatus}
                            style={{ color: cfg.color, background: `${cfg.color}18` }}
                          >
                            {cfg.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Main Layout ── */}
        <div className={styles.mainLayout}>

          {/* ── LEFT: Filters Sidebar ── */}
          <aside className={styles.sidebar}>
            <div className={styles.sidebarSection}>
              <p className={styles.sidebarLabel}>
                <FiFilter size={12} /> Difficulty
              </p>
              <div className={styles.filterGroup}>
                {DIFFICULTY_OPTIONS.map(o => (
                  <button
                    key={o.value}
                    className={`${styles.filterBtn} ${difficulty === o.value ? styles.filterBtnActive : ''}`}
                    onClick={() => setDifficulty(o.value)}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.sidebarSection}>
              <p className={styles.sidebarLabel}>
                <FiUser size={12} /> Source
              </p>
              <div className={styles.filterGroup}>
                {SOURCE_OPTIONS.map(o => (
                  <button
                    key={o.value}
                    className={`${styles.filterBtn} ${sourceFilter === o.value ? styles.filterBtnActive : ''}`}
                    onClick={() => setSourceFilter(o.value)}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.sidebarSection}>
              <p className={styles.sidebarLabel}>
                <FiBook size={12} /> Level
              </p>
              <select
                className={styles.sidebarSelect}
                value={levelFilter}
                onChange={e => setLevelFilter(e.target.value)}
              >
                <option value="">All Levels</option>
                {Array.from({ length: 10 }, (_, i) => i + 1).map(lv => (
                  <option key={lv} value={lv}>Level {lv}</option>
                ))}
              </select>
            </div>

            <div className={styles.sidebarSection}>
              <p className={styles.sidebarLabel}>
                <FiGrid size={12} /> Subject
              </p>
              {loadingSubj ? (
                <p className={styles.sidebarLoading}>Loading…</p>
              ) : (
                <select
                  className={styles.sidebarSelect}
                  value={subjectFilter}
                  onChange={e => setSubjectFilter(e.target.value)}
                >
                  <option value="">All Subjects</option>
                  {subjects.map(s => (
                    <option key={s._id} value={s.slug}>{s.name}</option>
                  ))}
                </select>
              )}
            </div>

            {/* Clear filters */}
            {(difficulty !== 'all' || sourceFilter !== 'all' || levelFilter || subjectFilter) && (
              <button
                className={styles.clearFiltersBtn}
                onClick={() => {
                  setDifficulty('all');
                  setSourceFilter('all');
                  setLevelFilter('');
                  setSubjectFilter('');
                }}
              >
                <FiX size={12} /> Clear Filters
              </button>
            )}
          </aside>

          {/* ── RIGHT: Search + Results ── */}
          <div className={styles.mainContent}>

            {/* Search bar */}
            <div className={styles.searchBar}>
              <div className={styles.searchInputWrap}>
                <FiSearch size={16} className={styles.searchIcon} />
                <input
                  type="text"
                  className={styles.searchInput}
                  placeholder="Search questions by title, text, or topic… (min 2 characters)"
                  value={searchTerm}
                  onChange={e => handleSearchChange(e.target.value)}
                  autoFocus
                />
                {searchTerm && (
                  <button
                    className={styles.clearSearchBtn}
                    onClick={() => {
                      setSearchTerm('');
                      setQuestions([]);
                      setTotal(0);
                      setHasMore(false);
                    }}
                  >
                    <FiX size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Results header */}
            {!initialLoad && searchTerm.trim().length >= 2 && (
              <div className={styles.resultsHeader}>
                <span className={styles.resultsCount}>
                  {loading ? 'Searching…' : `${total} question${total !== 1 ? 's' : ''} found`}
                </span>
              </div>
            )}

            {/* Empty / initial state */}
            {!loading && questions.length === 0 && (
              <div className={styles.emptyState}>
                {searchTerm.trim().length < 2 ? (
                  <>
                    <FiSearch size={40} />
                    <h3>Search for questions</h3>
                    <p>
                      Type at least 2 characters to search across all questions
                      in the database. Use the filters on the left to narrow results.
                    </p>
                  </>
                ) : (
                  <>
                    <FiAlertCircle size={40} />
                    <h3>No questions found</h3>
                    <p>Try a different search term or adjust your filters.</p>
                    <button
                      className={styles.clearAllBtn}
                      onClick={() => {
                        setSearchTerm('');
                        setDifficulty('all');
                        setSourceFilter('all');
                        setLevelFilter('');
                        setSubjectFilter('');
                        setQuestions([]);
                      }}
                    >
                      Clear All
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Question list */}
            {questions.length > 0 && (
              <div className={styles.questionList}>
                <AnimatePresence>
                  {questions.map((q, idx) => {
                    const diffColor  = DIFF_COLORS[q.difficulty] || '#8b94ac';
                    const sourceCfg  = SOURCE_CONFIG[q.source] || SOURCE_CONFIG.public;
                    const myReport   = getReportForQuestion(q._id);
                    const tags       = Array.isArray(q.tags) ? q.tags.slice(0, 3) : [];
                    const extraTags  = Array.isArray(q.tags) ? q.tags.length - 3 : 0;

                    return (
                      <motion.div
                        key={q._id}
                        className={styles.qCard}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(idx * 0.03, 0.3) }}
                      >
                        {/* Left: content */}
                        <div className={styles.qContent}>
                          <p className={styles.qTitle}>
                            {q.questionText || q.title || 'Untitled question'}
                          </p>

                          {/* Meta chips */}
                          <div className={styles.qMeta}>
                            {q.subjectName && (
                              <span className={styles.subjectChip}>
                                <FiBook size={10} />
                                {q.subjectName}
                              </span>
                            )}
                            {q.level && (
                              <span className={styles.levelChip}>
                                Level {q.level}
                              </span>
                            )}
                            <span
                              className={styles.diffChip}
                              style={{ color: diffColor, background: `${diffColor}18` }}
                            >
                              {q.difficulty || 'easy'}
                            </span>
                            <span
                              className={styles.sourceChip}
                              style={{ color: sourceCfg.color, background: sourceCfg.bg }}
                            >
                              {sourceCfg.label}
                            </span>
                            {q.points != null && (
                              <span className={styles.pointsChip}>
                                <FiZap size={10} /> {q.points} pts
                              </span>
                            )}
                            {q.codeSnippet && (
                              <span className={styles.codeChip}>
                                <FiCode size={10} /> Code
                              </span>
                            )}
                          </div>

                          {/* Tags */}
                          {tags.length > 0 && (
                            <div className={styles.tagsRow}>
                              <FiTag size={11} className={styles.tagIcon} />
                              {tags.map(t => (
                                <span key={t} className={styles.tag}>{t}</span>
                              ))}
                              {extraTags > 0 && (
                                <span className={styles.tagMore}>+{extraTags}</span>
                              )}
                            </div>
                          )}

                          {/* My report status (if reported) */}
                          {myReport && (
                            <div className={styles.reportedBadge}
                              style={{
                                color:      STATUS_CONFIG[myReport.status]?.color,
                                background: `${STATUS_CONFIG[myReport.status]?.color}15`,
                              }}
                            >
                              <FiFlag size={11} />
                              {STATUS_CONFIG[myReport.status]?.label || 'Reported'}
                            </div>
                          )}
                        </div>

                        {/* Right: actions */}
                        <div className={styles.qActions}>
                          <button
                            className={styles.actionBtn}
                            onClick={() => openDetail(q)}
                            title="View full question details"
                          >
                            <FiEye size={14} />
                            <span>View</span>
                          </button>

                          {/* Only show report if no pending report exists */}
                          {(!myReport || myReport.status !== 'pending') && (
                            <button
                              className={`${styles.actionBtn} ${styles.actionBtnReport}`}
                              onClick={() => openReport(q)}
                              title="Report an issue with this question"
                            >
                              <FiFlag size={14} />
                              <span>Report</span>
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {/* Load more */}
                {hasMore && (
                  <button
                    className={styles.loadMoreBtn}
                    onClick={() => fetchQuestions({ page: page + 1 })}
                    disabled={loading}
                  >
                    {loading ? (
                      <span className={styles.spinner} />
                    ) : (
                      'Load More Questions'
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Loading skeleton */}
            {loading && questions.length === 0 && (
              <div className={styles.skeletonList}>
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className={styles.skeleton} />
                ))}
              </div>
            )}

          </div>
        </div>
      </div>

      {/* ── Question Detail Modal ── */}
      {detailQuestion && (
        <QuestionDetailModal
          question={detailQuestion}
          isSelected={false}
          onReport={() => openReport(detailQuestion)}
          onClose={closeDetail}
          showAnswer={detailQuestion.source === 'mine'}
        />
      )}

      {/* ── Report Question Modal ── */}
      {reportQuestion && (
        <ReportQuestionModal
          questionId={reportQuestion._id}
          questionTitle={reportQuestion.questionText || reportQuestion.title || ''}
          onClose={closeReport}
          onSuccess={() => {
            toast.success('Report submitted successfully');
            loadMyReports();
          }}
        />
      )}
    </div>
  );
}