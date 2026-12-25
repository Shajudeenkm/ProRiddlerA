// client/src/Pages/Teacher/AssignmentCreate.jsx
//
// v12 Step 2 rebuild — Multi-subject question picker
// v12.1 additions:
//   • Refresh button with 10-second cooldown
//   • "Create New Question" button → opens QuickCreateQuestionModal
//   • Wizard state preserved when create modal opens/closes
//   • Improved empty-state messaging with helpful CTAs

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link, useNavigate }    from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft, FiSave, FiPlay, FiCheck, FiX,
  FiClock, FiUsers, FiTarget, FiSearch,
  FiBookOpen, FiAlertCircle, FiInfo, FiAward,
  FiLayers, FiGrid, FiList, FiChevronDown,
  FiChevronRight, FiEye, FiZap, FiFilter,
  FiRefreshCw, FiPlus,
} from 'react-icons/fi';
import toast                       from 'react-hot-toast';
import { assignmentService }       from '@/services/assignmentService';
import { quizService }             from '@/services/quizService';
import { teacherService }          from '@/services/teacherService';
import { classGroupService }       from '@/services/classGroupService';
import { subjectService }          from '@/services/subjectService';
import ConfirmModal                from '@/Components/ConfirmModal/ConfirmModal';
import PageLoader                  from '@/Components/PageLoader/PageLoader';
import SubjectSelector             from '@/Components/SubjectSelector/SubjectSelector';
import QuestionDetailModal         from '@/Components/QuestionDetailModal/QuestionDetailModal';
import ReportQuestionModal         from '@/Components/ReportQuestionModal/ReportQuestionModal';
import QuickCreateQuestionModal    from '@/Components/QuickCreateQuestionModal/QuickCreateQuestionModal';
import styles                      from './AssignmentCreate.module.scss';

const DEBOUNCE_MS         = 500;
const REFRESH_COOLDOWN_MS = 10 * 1000;  // 10-second cooldown

const DIFFICULTY_OPTIONS = [
  { value: 'all',    label: 'All Difficulties' },
  { value: 'easy',   label: 'Easy'   },
  { value: 'medium', label: 'Medium' },
  { value: 'hard',   label: 'Hard'   },
];

export default function AssignmentCreate() {
  const navigate = useNavigate();

  /* ── Step 1 state ─────────────────────────────────── */
  const [title,       setTitle]       = useState('');
  const [description, setDescription] = useState('');

  /* ── Step 2 state (v12 picker) ────────────────────── */
  const [selectedSlugs,   setSelectedSlugs]   = useState([]);
  const [allSubjects,     setAllSubjects]     = useState([]);
  const [loadingSubjects, setLoadingSubjects] = useState(false);

  const [searchTerm,    setSearchTerm]   = useState('');
  const [difficulty,    setDifficulty]   = useState('all');
  const [groupedData,   setGroupedData]  = useState([]);
  const [flatData,      setFlatData]     = useState([]);
  const [pickerLoading, setPickerLoading]= useState(false);
  const [openGroups,    setOpenGroups]   = useState(new Set());

  const [selectedIds, setSelectedIds] = useState(new Set());

  const [detailQuestion,    setDetailQuestion]    = useState(null);
  const [reportQuestion,    setReportQuestion]    = useState(null);
  const [quickCreateOpen,   setQuickCreateOpen]   = useState(false);
  const [sourceQuizzes,     setSourceQuizzes]     = useState([]);

  /* Refresh cooldown */
  const [refreshCooldown,   setRefreshCooldown]   = useState(0);

  const searchTimerRef    = useRef(null);
  const cooldownTimerRef  = useRef(null);

  /* ── Step 3 state ─────────────────────────────────── */
  const [closesAt,           setClosesAt]           = useState('');
  const [passingScorePct,    setPassingScorePct]    = useState(50);
  const [allowReAttempt,     setAllowReAttempt]     = useState(false);
  const [maxAttempts,        setMaxAttempts]        = useState(2);
  const [allowHints,         setAllowHints]         = useState(true);
  const [customHintsAllowed, setCustomHintsAllowed] = useState(null);
  const [mode,               setMode]               = useState('exam');

  /* ── Step 4 state ─────────────────────────────────── */
  const [assignedTo,       setAssignedTo]       = useState('all');
  const [specificStudents, setSpecificStudents] = useState([]);
  const [students,         setStudents]         = useState([]);
  const [loadingStudents,  setLoadingStudents]  = useState(false);
  const [studentSearch,    setStudentSearch]    = useState('');
  const [classes,          setClasses]          = useState([]);
  const [loadingClasses,   setLoadingClasses]   = useState(false);
  const [selectedClassIds, setSelectedClassIds] = useState([]);
  const [classSearch,      setClassSearch]      = useState('');

  /* ── Global ────────────────────────────────────────── */
  const [quizzes,        setQuizzes]        = useState([]);
  const [loadingQuizzes, setLoadingQuizzes] = useState(true);

  /* ── Submit ────────────────────────────────────────── */
  const [saving,      setSaving]      = useState(false);
  const [saveMode,    setSaveMode]    = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  /* ── Wizard step ───────────────────────────────────── */
  const [step, setStep] = useState(1);

  /* ════════════════════════════════════════════════════
     DATA LOADING
  ════════════════════════════════════════════════════ */

  // Load quizzes
  useEffect(() => {
    quizService.list()
      .then(data => {
        const list = Array.isArray(data) ? data : (data?.quizzes || []);
        setQuizzes(list);
      })
      .catch(() => toast.error('Could not load quizzes'))
      .finally(() => setLoadingQuizzes(false));
  }, []);

  // Load subjects
  useEffect(() => {
    setLoadingSubjects(true);
    subjectService.listSubjects({ isActive: true, isApproved: true })
      .then(data => {
        const arr = Array.isArray(data) ? data : (data?.subjects || []);
        setAllSubjects(arr);
      })
      .catch(() => setAllSubjects([]))
      .finally(() => setLoadingSubjects(false));
  }, []);

  // Load students
  useEffect(() => {
    setLoadingStudents(true);
    teacherService.getStudents({ status: 'active', limit: 200 })
      .then(data => {
        const arr = data?.relationships || data?.students || [];
        setStudents(arr);
      })
      .catch(() => toast.error('Could not load students'))
      .finally(() => setLoadingStudents(false));
  }, []);

  // Load classes
  useEffect(() => {
    setLoadingClasses(true);
    classGroupService.list({ status: 'active', limit: 200 })
      .then(data => { setClasses(data?.classes || []); })
      .catch(() => setClasses([]))
      .finally(() => setLoadingClasses(false));
  }, []);

  /* ════════════════════════════════════════════════════
     PICKER FETCH LOGIC
  ════════════════════════════════════════════════════ */

  const fetchPickerQuestions = useCallback(async (overrides = {}) => {
    const slugs  = overrides.slugs  ?? selectedSlugs;
    const search = overrides.search ?? searchTerm;
    const diff   = overrides.diff   ?? difficulty;

    if (!slugs.length && !search.trim()) {
      setGroupedData([]);
      setFlatData([]);
      setSourceQuizzes([]);
      return;
    }

    setPickerLoading(true);
    try {
      const params = { difficulty: diff };
      if (search.trim().length >= 2) {
        params.search = search.trim();
      } else if (slugs.length) {
        params.subjectSlugs = slugs.join(',');
      } else {
        setPickerLoading(false);
        return;
      }

      const data = await assignmentService.getPickerQuestions(params);
      setGroupedData(data.grouped   || []);
      setFlatData(data.questions    || []);

      // Build sourceQuizzes for assignment payload
      const sq = (data.grouped || [])
        .filter(g => g.quizId)
        .map(g => ({
          quiz:    g.quizId,
          subject: allSubjects.find(s => s.slug === g.subjectSlug)?._id || null,
        }));
      setSourceQuizzes(sq);

      // Auto-open groups if few
      if ((data.grouped || []).length <= 3) {
        const keys = new Set();
        (data.grouped || []).forEach(g => {
          (g.levels || []).forEach(lv => {
            keys.add(`${g.subjectSlug}-${lv.level}`);
          });
        });
        setOpenGroups(keys);
      }
    } catch {
      toast.error('Could not load questions');
      setGroupedData([]);
      setFlatData([]);
    } finally {
      setPickerLoading(false);
    }
  }, [selectedSlugs, searchTerm, difficulty, allSubjects]);

  /* Re-fetch on slug/difficulty change */
  useEffect(() => {
    if (step !== 2) return;
    if (!selectedSlugs.length && !searchTerm.trim()) return;
    fetchPickerQuestions({ slugs: selectedSlugs, diff: difficulty });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSlugs, difficulty, step]);

  /* Debounced search */
  const handleSearchChange = (val) => {
    setSearchTerm(val);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

    if (val.trim().length < 2) {
      if (selectedSlugs.length) {
        fetchPickerQuestions({ search: '', slugs: selectedSlugs });
      } else {
        setGroupedData([]);
        setFlatData([]);
      }
      return;
    }
    searchTimerRef.current = setTimeout(() => {
      fetchPickerQuestions({ search: val.trim() });
    }, DEBOUNCE_MS);
  };

  /* Cleanup */
  useEffect(() => () => {
    if (searchTimerRef.current)   clearTimeout(searchTimerRef.current);
    if (cooldownTimerRef.current) clearInterval(cooldownTimerRef.current);
  }, []);

  /* ════════════════════════════════════════════════════
     REFRESH BUTTON WITH 10-SECOND COOLDOWN
  ════════════════════════════════════════════════════ */
  const handleRefresh = () => {
    if (refreshCooldown > 0) {
      toast(`Wait ${refreshCooldown}s before refreshing again`, { icon: '⏱️' });
      return;
    }
    fetchPickerQuestions();
    toast.success('Questions refreshed');

    // Start cooldown
    setRefreshCooldown(REFRESH_COOLDOWN_MS / 1000);
    if (cooldownTimerRef.current) clearInterval(cooldownTimerRef.current);
    cooldownTimerRef.current = setInterval(() => {
      setRefreshCooldown(prev => {
        if (prev <= 1) {
          clearInterval(cooldownTimerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  /* ════════════════════════════════════════════════════
     SUBJECT SELECTOR HANDLERS
  ════════════════════════════════════════════════════ */
  const handleAddSubject = (slug) => {
    if (selectedSlugs.includes(slug)) return;
    if (selectedSlugs.length >= 10) {
      toast.error('Maximum 10 subjects allowed');
      return;
    }
    setSelectedSlugs(prev => [...prev, slug]);
  };

  const handleRemoveSubject = (slug) => {
    setSelectedSlugs(prev => prev.filter(s => s !== slug));
  };

  /* Group toggle */
  const toggleGroup = (key) => {
    setOpenGroups(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  /* Question selection */
  const toggleQuestion = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    const ids = (searchTerm.trim().length >= 2 ? flatData : groupedData.flatMap(
      g => g.levels.flatMap(lv => lv.questions)
    )).map(q => q._id);
    setSelectedIds(prev => {
      const next = new Set(prev);
      ids.forEach(id => next.add(id));
      return next;
    });
  };

  const clearAll = () => setSelectedIds(new Set());

  /* Modal handlers */
  const openDetail  = (q) => setDetailQuestion(q);
  const closeDetail = ()  => setDetailQuestion(null);

  const openReport = (q) => {
    setDetailQuestion(null);
    setReportQuestion(q);
  };
  const closeReport = () => setReportQuestion(null);

  /* Quick Create modal — preserves wizard state */
  const openQuickCreate  = () => setQuickCreateOpen(true);
  const closeQuickCreate = () => setQuickCreateOpen(false);

  /* When a new question is created, refresh picker and auto-select it */
  const handleQuestionCreated = async (newQuestionId) => {
    // Reload picker to include the new question
    await fetchPickerQuestions();

    // Auto-add new question to selection
    if (newQuestionId) {
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.add(newQuestionId);
        return next;
      });
    }
  };

  /* Derive available quizzes for QuickCreate modal from selected subjects */
  const availableQuizzesForCreate = useMemo(() => {
    if (!groupedData.length) return [];
    return groupedData.map(g => ({
      _id:         g.quizId,
      displayName: g.subjectName,
      subjectName: g.subjectName,
      subjectSlug: g.subjectSlug,
    })).filter(q => q._id);
  }, [groupedData]);

  /* Detect current language for AI generation (only programming subjects) */
  const currentLanguage = useMemo(() => {
    if (!groupedData.length) return null;
    const programmingGroup = groupedData.find(g => g.subjectCategory === 'programming');
    if (!programmingGroup) return null;
    // Try to find quiz language
    const quiz = quizzes.find(q => q._id === programmingGroup.quizId);
    return quiz?.language || programmingGroup.subjectSlug;
  }, [groupedData, quizzes]);

  /* ════════════════════════════════════════════════════
     STEP 4 — AUDIENCE LOGIC
  ════════════════════════════════════════════════════ */

  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return students;
    const q = studentSearch.toLowerCase();
    return students.filter(rel => {
      const stu = rel.student || rel;
      return (
        (stu.name  || '').toLowerCase().includes(q) ||
        (stu.email || '').toLowerCase().includes(q)
      );
    });
  }, [students, studentSearch]);

  const filteredClasses = useMemo(() => {
    if (!classSearch.trim()) return classes;
    const q = classSearch.toLowerCase();
    return classes.filter(c =>
      (c.name     || '').toLowerCase().includes(q) ||
      (c.semester || '').toLowerCase().includes(q) ||
      (c.code     || '').toLowerCase().includes(q)
    );
  }, [classes, classSearch]);

  const classStudentCount = useMemo(() => {
    if (!selectedClassIds.length) return 0;
    return classes
      .filter(c => selectedClassIds.includes(c._id))
      .reduce((sum, c) => sum + (c.studentCount || 0), 0);
  }, [selectedClassIds, classes]);

  const toggleStudent = (id) => {
    setSpecificStudents(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleClass = (id) => {
    setSelectedClassIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  /* ════════════════════════════════════════════════════
     VALIDATION
  ════════════════════════════════════════════════════ */
  const canGoToStep2 = title.trim().length >= 3;
  const canGoToStep3 = selectedIds.size > 0;
  const canGoToStep4 = canGoToStep3;

  const canSubmit = canGoToStep4 && (
    assignedTo === 'all' ||
    (assignedTo === 'specific' && specificStudents.length > 0) ||
    (assignedTo === 'classes'  && selectedClassIds.length > 0)
  );

  /* ════════════════════════════════════════════════════
     PAYLOAD BUILD
  ════════════════════════════════════════════════════ */
  const buildPayload = () => {
    const isMixed = sourceQuizzes.length > 1;
    return {
      title:           title.trim(),
      description:     description.trim(),
      quiz:            isMixed ? null : (sourceQuizzes[0]?.quiz || null),
      level:           null,
      sourceQuizzes:   sourceQuizzes,
      questions:       Array.from(selectedIds),
      assignedTo,
      specificStudents: assignedTo === 'specific' ? specificStudents : [],
      classGroups:      assignedTo === 'classes'  ? selectedClassIds : [],
      closesAt:        closesAt ? new Date(closesAt).toISOString() : null,
      allowReAttempt,
      maxAttempts:     allowReAttempt ? Number(maxAttempts) : 1,
      passingScorePct: Number(passingScorePct),
      allowHints,
      customHintsAllowed: allowHints ? customHintsAllowed : 0,
      mode,
    };
  };

  /* ════════════════════════════════════════════════════
     SUBMIT
  ════════════════════════════════════════════════════ */
  const handleSave = async (saveAs) => {
    if (!canSubmit) { toast.error('Please complete all required fields'); return; }
    setSaving(true);
    setSaveMode(saveAs);
    try {
      const created = await assignmentService.create(buildPayload());
      const id = created.assignment?._id || created._id;
      if (saveAs === 'activate' && id) {
        await assignmentService.activate(id);
        toast.success('Assignment created and activated! Students notified.');
      } else {
        toast.success('Draft saved successfully');
      }
      navigate(id ? `/teacher/assignments/${id}` : '/teacher/assignments');
    } catch (err) {
      const msg = err.response?.data?.message
        || err.response?.data?.errors?.[0]?.message
        || 'Failed to create assignment';
      toast.error(msg);
    } finally {
      setSaving(false);
      setSaveMode(null);
      setConfirmOpen(false);
    }
  };

  /* ════════════════════════════════════════════════════
     HELPERS
  ════════════════════════════════════════════════════ */
  const audienceSummary = () => {
    if (assignedTo === 'all') {
      return `All ${students.length} students in your class will be notified immediately.`;
    }
    if (assignedTo === 'specific') {
      return `${specificStudents.length} selected student${specificStudents.length !== 1 ? 's' : ''} will be notified immediately.`;
    }
    if (assignedTo === 'classes') {
      const names = classes
        .filter(c => selectedClassIds.includes(c._id))
        .map(c => `"${c.name}"`).join(', ');
      return `Students from ${selectedClassIds.length} class${selectedClassIds.length !== 1 ? 'es' : ''} (${names}) — approximately ${classStudentCount} students — will be notified.`;
    }
    return '';
  };

  if (loadingQuizzes) return <PageLoader label="Loading quiz catalog…" />;

  /* ════════════════════════════════════════════════════
     INLINE SUBCOMPONENTS (no extra files)
  ════════════════════════════════════════════════════ */

  // Single question card
  const QuestionCard = ({ q }) => {
    const isSelected = selectedIds.has(q._id);
    const diffColors = { easy: '#28a745', medium: '#f59e0b', hard: '#dc3545' };
    const diffColor  = diffColors[q.difficulty] || '#8b94ac';
    return (
      <div
        className={`${styles.qCard} ${isSelected ? styles.qSelected : ''}`}
        onClick={() => toggleQuestion(q._id)}
      >
        <div className={`${styles.qCheckbox} ${isSelected ? styles.qCheckboxChecked : ''}`}>
          {isSelected && <FiCheck size={12} />}
        </div>
        <div className={styles.qBody}>
          <p className={styles.qText}>
            {(q.questionText || q.title || 'Untitled question').slice(0, 120)}
            {(q.questionText || '').length > 120 ? '…' : ''}
          </p>
          <div className={styles.qMeta}>
            {q.subjectName && (
              <span className={styles.subjectChip}>{q.subjectName}</span>
            )}
            <span
              className={styles.diffChip}
              style={{ color: diffColor, background: `${diffColor}18` }}
            >
              {q.difficulty || 'easy'}
            </span>
            {q.source && (
              <span className={`${styles.sourceChip} ${styles[`source_${q.source}`]}`}>
                {q.source}
              </span>
            )}
            {q.points != null && (
              <span className={styles.metaItem}>
                <FiZap size={10} /> {q.points} pts
              </span>
            )}
            {q.codeSnippet && (
              <span className={styles.codeIndicator}>
                {'</>'}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          className={styles.detailBtn}
          onClick={(e) => { e.stopPropagation(); openDetail(q); }}
          title="View question details"
        >
          <FiEye size={14} />
        </button>
      </div>
    );
  };

  // Grouped view
  const GroupedView = () => (
    <div className={styles.groupedContainer}>
      {groupedData.map(group => (
        <div key={group.subjectSlug} className={styles.subjectGroup}>
          <div className={styles.subjectGroupHeader}>
            <div className={styles.subjectGroupLeft}>
              <span className={styles.subjectGroupName}>{group.subjectName}</span>
              <span className={styles.subjectGroupMeta}>
                {group.subjectCategory} · {group.totalQuestions} questions
              </span>
            </div>
          </div>
          {(group.levels || []).map(lv => {
            const key       = `${group.subjectSlug}-${lv.level}`;
            const isOpen    = openGroups.has(key);
            const selCount  = lv.questions.filter(q => selectedIds.has(q._id)).length;
            return (
              <div key={key} className={styles.levelGroup}>
                <button
                  type="button"
                  className={styles.levelGroupHeader}
                  onClick={() => toggleGroup(key)}
                >
                  <span className={styles.levelGroupLeft}>
                    {isOpen
                      ? <FiChevronDown size={14} />
                      : <FiChevronRight size={14} />
                    }
                    <span className={styles.levelLabel}>Level {lv.level}</span>
                    <span className={styles.levelCount}>
                      {lv.questionCount} question{lv.questionCount !== 1 ? 's' : ''}
                    </span>
                  </span>
                  {selCount > 0 && (
                    <span className={styles.levelSelCount}>
                      {selCount} selected
                    </span>
                  )}
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      className={styles.levelGroupBody}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{    height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      {lv.questions.map(q => (
                        <QuestionCard key={q._id} q={q} />
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );

  // Flat search results
  const FlatView = () => (
    <div className={styles.qList}>
      {flatData.map(q => (
        <QuestionCard key={q._id} q={q} />
      ))}
    </div>
  );

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Back ── */}
        <Link to="/teacher/assignments" className={styles.back}>
          <FiArrowLeft /> Back to Assignments
        </Link>

        {/* ── Header ── */}
        <div className={styles.pageHeader}>
          <h1>Create <span>Assignment</span></h1>
          <p>Build a custom quiz assignment for your class</p>
        </div>

        {/* ── Stepper ── */}
        <div className={styles.stepper}>
          {[
            { n: 1, label: 'Basics'    },
            { n: 2, label: 'Questions' },
            { n: 3, label: 'Settings'  },
            { n: 4, label: 'Audience'  },
          ].map(s => (
            <div
              key={s.n}
              className={`${styles.stepItem} ${
                step === s.n ? styles.stepActive :
                step > s.n   ? styles.stepDone : ''
              }`}
              onClick={() => {
                if (s.n === 1) setStep(1);
                else if (s.n === 2 && canGoToStep2) setStep(2);
                else if (s.n === 3 && canGoToStep3) setStep(3);
                else if (s.n === 4 && canGoToStep4) setStep(4);
              }}
            >
              <span className={styles.stepNum}>
                {step > s.n ? <FiCheck size={14} /> : s.n}
              </span>
              <span className={styles.stepLabel}>{s.label}</span>
            </div>
          ))}
        </div>

        {/* ── Step content ── */}
        <div className={styles.panel}>
          <AnimatePresence mode="wait">

            {/* ─── STEP 1: BASICS ── */}
            {step === 1 && (
              <motion.div key="step1"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}
              >
                <h2 className={styles.stepHeading}>
                  <FiInfo /> Assignment Basics
                </h2>

                <div className={styles.field}>
                  <label>Title <span className={styles.required}>*</span></label>
                  <input type="text" value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Week 3 Python Practice Quiz"
                    maxLength={120} autoFocus />
                  <span className={styles.hint}>{title.length}/120 characters</span>
                </div>

                <div className={styles.field}>
                  <label>Description (optional)</label>
                  <textarea rows={3} value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Add context, instructions, or learning goals…"
                    maxLength={500} />
                  <span className={styles.hint}>{description.length}/500 characters</span>
                </div>

                <div className={styles.stepActions}>
                  <button className={styles.nextBtn}
                    onClick={() => setStep(2)} disabled={!canGoToStep2}>
                    Next: Pick Questions →
                  </button>
                </div>
              </motion.div>
            )}

            {/* ─── STEP 2: QUESTIONS (v12 REBUILT) ── */}
            {step === 2 && (
              <motion.div key="step2"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}
              >
                <h2 className={styles.stepHeading}>
                  <FiTarget /> Select Questions
                  {selectedIds.size > 0 && (
                    <span className={styles.selectedBadge}>
                      {selectedIds.size} selected
                    </span>
                  )}
                </h2>

                {/* Two-panel layout */}
                <div className={styles.pickerLayout}>

                  {/* LEFT: Subject Selector */}
                  <div className={styles.pickerLeft}>
                    <p className={styles.panelTitle}>
                      <FiBookOpen size={13} /> Subjects
                    </p>
                    {loadingSubjects ? (
                      <p className={styles.subLoader}>Loading subjects…</p>
                    ) : (
                      <SubjectSelector
                        selectedSlugs={selectedSlugs}
                        allSubjects={allSubjects}
                        onAdd={handleAddSubject}
                        onRemove={handleRemoveSubject}
                      />
                    )}

                    {selectedIds.size > 0 && (
                      <div className={styles.selectionStats}>
                        <span className={styles.selStatNum}>{selectedIds.size}</span>
                        <span className={styles.selStatLabel}>
                          question{selectedIds.size !== 1 ? 's' : ''} selected
                        </span>
                        <button
                          type="button"
                          className={styles.clearSelBtn}
                          onClick={clearAll}
                        >
                          Clear all
                        </button>
                      </div>
                    )}

                    {/* Quick action: Create Question */}
                    {selectedSlugs.length > 0 && (
                      <button
                        type="button"
                        className={styles.createNewQuestionBtn}
                        onClick={openQuickCreate}
                      >
                        <FiPlus size={13} />
                        Create New Question
                      </button>
                    )}
                  </div>

                  {/* RIGHT: Question Browser */}
                  <div className={styles.pickerRight}>

                    {/* Toolbar */}
                    <div className={styles.pickerToolbar}>
                      <div className={styles.searchWrap}>
                        <FiSearch size={13} className={styles.searchIcon} />
                        <input
                          type="text"
                          placeholder="Search all questions…"
                          value={searchTerm}
                          onChange={e => handleSearchChange(e.target.value)}
                          className={styles.pickerSearchInput}
                        />
                        {searchTerm && (
                          <button
                            type="button"
                            className={styles.clearSearchBtn}
                            onClick={() => handleSearchChange('')}
                          >
                            <FiX size={13} />
                          </button>
                        )}
                      </div>

                      <div className={styles.filterRow}>
                        <FiFilter size={13} className={styles.filterIcon} />
                        <select
                          className={styles.diffSelect}
                          value={difficulty}
                          onChange={e => setDifficulty(e.target.value)}
                        >
                          {DIFFICULTY_OPTIONS.map(o => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>

                        <button
                          type="button"
                          className={styles.selectAllBtn}
                          onClick={selectAllVisible}
                          disabled={pickerLoading}
                        >
                          Select All
                        </button>

                        {/* Refresh button with cooldown */}
                        <button
                          type="button"
                          className={`${styles.refreshBtn} ${refreshCooldown > 0 ? styles.refreshBtnCooldown : ''}`}
                          onClick={handleRefresh}
                          disabled={pickerLoading || refreshCooldown > 0}
                          title={refreshCooldown > 0 ? `Wait ${refreshCooldown}s` : 'Refresh questions'}
                        >
                          <FiRefreshCw size={13}
                            className={pickerLoading ? styles.spinning : ''} />
                          {refreshCooldown > 0
                            ? `${refreshCooldown}s`
                            : 'Refresh'}
                        </button>
                      </div>
                    </div>

                    {/* Content area */}
                    <div className={styles.pickerContent}>

                      {/* Empty — no subjects + no search */}
                      {!selectedSlugs.length && !searchTerm.trim() && (
                        <div className={styles.emptyBox}>
                          <FiGrid size={32} />
                          <strong>Select subjects to browse questions</strong>
                          <p>
                            Choose one or more subjects from the left panel,
                            or search across all questions in the database.
                          </p>
                        </div>
                      )}

                      {/* Loading */}
                      {pickerLoading && (
                        <div className={styles.pickerLoading}>
                          <span className={styles.pickerSpinner} />
                          <span>Loading questions…</span>
                        </div>
                      )}

                      {/* Search results (flat) */}
                      {!pickerLoading && searchTerm.trim().length >= 2 && (
                        <>
                          {flatData.length === 0 ? (
                            <div className={styles.emptyBox}>
                              <FiSearch size={28} />
                              <strong>No results for "{searchTerm}"</strong>
                              <p>
                                Try a different search term, or create a new question
                                using the button on the left.
                              </p>
                            </div>
                          ) : (
                            <>
                              <p className={styles.resultsLabel}>
                                {flatData.length} result{flatData.length !== 1 ? 's' : ''} for "{searchTerm}"
                              </p>
                              <FlatView />
                            </>
                          )}
                        </>
                      )}

                      {/* Grouped by subject + level */}
                      {!pickerLoading && !searchTerm.trim() && selectedSlugs.length > 0 && (
                        <>
                          {groupedData.length === 0 ? (
                            <div className={styles.emptyBox}>
                              <FiAlertCircle size={28} />
                              <strong>No questions available yet</strong>
                              <p>
                                The selected subject{selectedSlugs.length > 1 ? 's' : ''}
                                {selectedSlugs.length > 1 ? ' have' : ' has'} no questions yet.
                                You can:
                              </p>
                              <ul className={styles.emptyTips}>
                                <li>Click <strong>"Refresh"</strong> to reload</li>
                                <li>Click <strong>"Create New Question"</strong> to add the first one</li>
                                <li>Try a different difficulty filter</li>
                                <li>Search across all subjects using the search bar</li>
                              </ul>
                              <button
                                type="button"
                                className={styles.emptyActionBtn}
                                onClick={openQuickCreate}
                              >
                                <FiPlus size={13} /> Create First Question
                              </button>
                            </div>
                          ) : (
                            <GroupedView />
                          )}
                        </>
                      )}

                    </div>
                  </div>
                </div>

                {/* Bottom bar */}
                <div className={styles.pickerBottomBar}>
                  <span className={styles.pickerCount}>
                    {selectedIds.size > 0
                      ? `${selectedIds.size} question${selectedIds.size !== 1 ? 's' : ''} selected`
                      : 'No questions selected'
                    }
                  </span>
                  <div className={styles.stepActions} style={{ marginTop: 0 }}>
                    <button className={styles.backBtn} onClick={() => setStep(1)}>
                      ← Back
                    </button>
                    <button
                      className={styles.nextBtn}
                      onClick={() => setStep(3)}
                      disabled={!canGoToStep3}
                    >
                      Next: Settings →
                    </button>
                  </div>
                </div>

              </motion.div>
            )}

            {/* ─── STEP 3: SETTINGS ── */}
            {step === 3 && (
              <motion.div key="step3"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}
              >
                <h2 className={styles.stepHeading}>
                  <FiClock /> Settings &amp; Deadline
                </h2>

                <div className={styles.field}>
                  <label>Assignment Mode</label>
                  <div className={styles.modeCards}>
                    <button type="button"
                      className={`${styles.modeCard} ${mode === 'practice' ? styles.modeActive : ''}`}
                      onClick={() => setMode('practice')}>
                      <FiBookOpen size={22} />
                      <strong>Practice Mode</strong>
                      <span>Shows correct answer and explanation immediately after each question</span>
                    </button>
                    <button type="button"
                      className={`${styles.modeCard} ${mode === 'exam' ? styles.modeActive : ''}`}
                      onClick={() => setMode('exam')}>
                      <FiAward size={22} />
                      <strong>Exam Mode</strong>
                      <span>Hides feedback until completion — results revealed only at the end</span>
                    </button>
                  </div>
                </div>

                <div className={styles.field}>
                  <label>Closing Date &amp; Time (optional)</label>
                  <input type="datetime-local" value={closesAt}
                    onChange={e => setClosesAt(e.target.value)} />
                  <span className={styles.hint}>
                    Students cannot attempt after this time. Leave empty for no deadline.
                  </span>
                </div>

                <div className={styles.field}>
                  <label>Passing Score (%)</label>
                  <div className={styles.sliderRow}>
                    <input type="range" min={0} max={100} step={5}
                      value={passingScorePct}
                      onChange={e => setPassingScorePct(Number(e.target.value))}
                      className={styles.slider} />
                    <span className={styles.sliderValue}>{passingScorePct}%</span>
                  </div>
                </div>

                <div className={styles.toggleRow}>
                  <div>
                    <span className={styles.toggleLabel}>Allow Hints</span>
                    <span className={styles.toggleSub}>
                      Students can use hints (with point penalty per hint used)
                    </span>
                  </div>
                  <label className={styles.toggle}>
                    <input type="checkbox" checked={allowHints}
                      onChange={e => {
                        setAllowHints(e.target.checked);
                        if (!e.target.checked) setCustomHintsAllowed(null);
                      }} />
                    <span className={styles.toggleSlider} />
                  </label>
                </div>

                {allowHints && (
                  <div className={styles.field}>
                    <label>Max Hints Per Quiz (optional)</label>
                    <select value={customHintsAllowed ?? ''}
                      onChange={e => setCustomHintsAllowed(
                        e.target.value === '' ? null : Number(e.target.value)
                      )}>
                      <option value="">Use quiz default</option>
                      <option value={0}>0 — no hints allowed</option>
                      <option value={1}>1 hint</option>
                      <option value={2}>2 hints</option>
                      <option value={3}>3 hints</option>
                      <option value={5}>5 hints</option>
                      <option value={10}>10 hints</option>
                    </select>
                  </div>
                )}

                <div className={styles.toggleRow}>
                  <div>
                    <span className={styles.toggleLabel}>Allow Re-attempts</span>
                    <span className={styles.toggleSub}>
                      Students can retry the assignment multiple times
                    </span>
                  </div>
                  <label className={styles.toggle}>
                    <input type="checkbox" checked={allowReAttempt}
                      onChange={e => setAllowReAttempt(e.target.checked)} />
                    <span className={styles.toggleSlider} />
                  </label>
                </div>

                {allowReAttempt && (
                  <div className={styles.field}>
                    <label>Maximum Attempts</label>
                    <select value={maxAttempts}
                      onChange={e => setMaxAttempts(Number(e.target.value))}>
                      <option value={2}>2 attempts</option>
                      <option value={3}>3 attempts</option>
                      <option value={5}>5 attempts</option>
                      <option value={10}>10 attempts</option>
                    </select>
                  </div>
                )}

                <div className={styles.stepActions}>
                  <button className={styles.backBtn} onClick={() => setStep(2)}>← Back</button>
                  <button className={styles.nextBtn} onClick={() => setStep(4)}>
                    Next: Audience →
                  </button>
                </div>
              </motion.div>
            )}

            {/* ─── STEP 4: AUDIENCE ── */}
            {step === 4 && (
              <motion.div key="step4"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}
              >
                <h2 className={styles.stepHeading}><FiUsers /> Assign To</h2>

                <div className={styles.audienceRow}>
                  <button type="button"
                    className={`${styles.audienceCard} ${assignedTo === 'all' ? styles.audienceActive : ''}`}
                    onClick={() => setAssignedTo('all')}>
                    <FiUsers size={20} />
                    <strong>All My Students</strong>
                    <span>{students.length} student{students.length !== 1 ? 's' : ''}</span>
                  </button>
                  <button type="button"
                    className={`${styles.audienceCard} ${assignedTo === 'specific' ? styles.audienceActive : ''}`}
                    onClick={() => setAssignedTo('specific')}>
                    <FiTarget size={20} />
                    <strong>Specific Students</strong>
                    <span>{specificStudents.length} selected</span>
                  </button>
                  <button type="button"
                    className={`${styles.audienceCard} ${assignedTo === 'classes' ? styles.audienceActive : ''}`}
                    onClick={() => setAssignedTo('classes')}>
                    <FiLayers size={20} />
                    <strong>Class(es)</strong>
                    <span>
                      {selectedClassIds.length === 0
                        ? `${classes.length} available`
                        : `${selectedClassIds.length} selected · ~${classStudentCount} students`}
                    </span>
                  </button>
                </div>

                {assignedTo === 'specific' && (
                  <>
                    {loadingStudents ? (
                      <div className={styles.subLoader}>Loading students…</div>
                    ) : students.length === 0 ? (
                      <div className={styles.emptyBox}>
                        <FiAlertCircle size={28} />
                        <strong>No students in your class yet</strong>
                        <p>Invite students from <Link to="/teacher/invite">your invite page</Link>.</p>
                      </div>
                    ) : (
                      <>
                        <div className={styles.qToolbar}>
                          <div className={styles.searchWrap}>
                            <FiSearch size={14} />
                            <input type="text" placeholder="Search students…"
                              value={studentSearch}
                              onChange={e => setStudentSearch(e.target.value)} />
                          </div>
                          <span className={styles.countChip}>{specificStudents.length} selected</span>
                        </div>
                        <div className={styles.studentList}>
                          {filteredStudents.map(rel => {
                            const stu = rel.student || rel;
                            const isSel = specificStudents.includes(stu._id);
                            return (
                              <div key={stu._id}
                                className={`${styles.studentRow} ${isSel ? styles.studentSelected : ''}`}
                                onClick={() => toggleStudent(stu._id)}>
                                <div className={`${styles.qCheckbox} ${isSel ? styles.qCheckboxChecked : ''}`}>
                                  {isSel && <FiCheck size={12} />}
                                </div>
                                <div className={styles.studentAvatar}>
                                  {stu.avatarUrl
                                    ? <img src={stu.avatarUrl} alt="" />
                                    : (stu.name || '?').charAt(0).toUpperCase()}
                                </div>
                                <div className={styles.studentInfo}>
                                  <strong>{stu.name || '—'}</strong>
                                  <span>{stu.email || ''}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </>
                )}

                {assignedTo === 'classes' && (
                  <>
                    {loadingClasses ? (
                      <div className={styles.subLoader}>Loading classes…</div>
                    ) : classes.length === 0 ? (
                      <div className={styles.emptyBox}>
                        <FiAlertCircle size={28} />
                        <strong>No classes available</strong>
                        <p>
                          <Link to="/teacher/classes/new">Create your first class</Link>{' '}
                          to assign quizzes to entire class groups.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className={styles.qToolbar}>
                          <div className={styles.searchWrap}>
                            <FiSearch size={14} />
                            <input type="text"
                              placeholder="Search classes…"
                              value={classSearch}
                              onChange={e => setClassSearch(e.target.value)} />
                          </div>
                          <span className={styles.countChip}>
                            {selectedClassIds.length} selected · ~{classStudentCount} students
                          </span>
                          <button type="button" className={styles.smallBtnGhost}
                            onClick={() => setSelectedClassIds([])}>
                            Clear
                          </button>
                        </div>
                        {filteredClasses.length === 0 ? (
                          <div className={styles.emptyBox}>
                            <p>No classes match "{classSearch}"</p>
                          </div>
                        ) : (
                          <div className={styles.classGrid}>
                            {filteredClasses.map(c => {
                              const isSel = selectedClassIds.includes(c._id);
                              return (
                                <motion.div key={c._id}
                                  className={`${styles.classCard} ${isSel ? styles.classSelected : ''}`}
                                  onClick={() => toggleClass(c._id)}
                                  initial={{ opacity: 0, y: 6 }}
                                  animate={{ opacity: 1, y: 0 }}>
                                  <div className={`${styles.classCheckTop} ${isSel ? styles.classCheckChecked : ''}`}>
                                    {isSel && <FiCheck size={12} />}
                                  </div>
                                  <div className={`${styles.classIconBig} ${isSel ? styles.classIconSelected : ''}`}>
                                    <FiLayers size={20} />
                                  </div>
                                  <div className={styles.classBody}>
                                    <strong className={styles.className}>{c.name}</strong>
                                    {c.semester && (
                                      <span className={styles.classSemester}>
                                        {c.semester}{c.academicYear && ` · ${c.academicYear}`}
                                      </span>
                                    )}
                                    <div className={styles.classMeta}>
                                      <span><FiUsers size={11} /> {c.studentCount || 0} students</span>
                                      <code className={styles.classCode}>{c.code}</code>
                                    </div>
                                  </div>
                                </motion.div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {/* Summary card */}
                <div className={styles.summaryCard}>
                  <h3>Assignment Summary</h3>
                  <ul>
                    <li><FiBookOpen size={12} />
                      {sourceQuizzes.length > 1
                        ? `${sourceQuizzes.length} subjects (mixed assignment)`
                        : (groupedData[0]?.subjectName || 'Quiz')
                      }
                    </li>
                    <li><FiTarget size={12} />
                      {selectedIds.size} question{selectedIds.size !== 1 ? 's' : ''}
                    </li>
                    <li><FiAward size={12} />
                      {mode === 'practice' ? 'Practice Mode' : 'Exam Mode'}
                    </li>
                    <li><FiInfo size={12} />
                      {allowHints
                        ? customHintsAllowed != null
                          ? `${customHintsAllowed} hint${customHintsAllowed !== 1 ? 's' : ''} allowed`
                          : 'Hints allowed (quiz default)'
                        : 'No hints allowed'}
                    </li>
                    <li><FiUsers size={12} />
                      {assignedTo === 'all'      && `All ${students.length} students`}
                      {assignedTo === 'specific' && `${specificStudents.length} specific student${specificStudents.length !== 1 ? 's' : ''}`}
                      {assignedTo === 'classes'  && `${selectedClassIds.length} class${selectedClassIds.length !== 1 ? 'es' : ''} · ~${classStudentCount} students`}
                    </li>
                    <li><FiClock size={12} />
                      {closesAt ? `Closes ${new Date(closesAt).toLocaleString('en-IN')}` : 'No deadline'}
                    </li>
                  </ul>
                </div>

                <div className={styles.stepActions}>
                  <button className={styles.backBtn} onClick={() => setStep(3)}>← Back</button>
                  <button className={styles.draftBtn}
                    onClick={() => handleSave('draft')}
                    disabled={saving || !canSubmit}>
                    {saving && saveMode === 'draft'
                      ? <><span className={styles.btnSpinner} /> Saving…</>
                      : <><FiSave size={14} /> Save as Draft</>}
                  </button>
                  <button className={styles.activateBtn}
                    onClick={() => setConfirmOpen(true)}
                    disabled={saving || !canSubmit}>
                    <FiPlay size={14} /> Save &amp; Activate
                  </button>
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>

      {/* ── Confirm modal ── */}
      <ConfirmModal
        isOpen={confirmOpen}
        variant="info"
        title="Activate this assignment?"
        message={audienceSummary()}
        confirmText="Yes, Activate"
        cancelText="Cancel"
        loading={saving && saveMode === 'activate'}
        onConfirm={() => handleSave('activate')}
        onCancel={() => setConfirmOpen(false)}
      />

      {/* ── Question Detail Modal ── */}
      {detailQuestion && (
        <QuestionDetailModal
          question={detailQuestion}
          isSelected={selectedIds.has(detailQuestion._id)}
          onSelect={() => { toggleQuestion(detailQuestion._id); }}
          onDeselect={() => { toggleQuestion(detailQuestion._id); }}
          onReport={() => openReport(detailQuestion)}
          onClose={closeDetail}
          showAnswer={false}
        />
      )}

      {/* ── Report Question Modal ── */}
      {reportQuestion && (
        <ReportQuestionModal
          questionId={reportQuestion._id}
          questionTitle={reportQuestion.questionText || reportQuestion.title || ''}
          onClose={closeReport}
          onSuccess={() => toast.success('Report submitted successfully')}
        />
      )}

      {/* ── Quick Create Question Modal (v12.1) ── */}
      <QuickCreateQuestionModal
        isOpen={quickCreateOpen}
        onClose={closeQuickCreate}
        onCreated={handleQuestionCreated}
        availableQuizzes={availableQuizzesForCreate}
        language={currentLanguage}
      />
    </div>
  );
}