// client/src/Components/QuickCreateQuestionModal/QuickCreateQuestionModal.jsx
//
// Inline question creator for AssignmentCreate Step 2.
// Lets teachers create new questions WITHOUT leaving the wizard.
// On success: question auto-added to selection + parent refreshes.

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiX, FiPlus, FiZap, FiCheck, FiAlertCircle,
  FiCode, FiSave, FiTrash2,
} from 'react-icons/fi';
import toast               from 'react-hot-toast';
import { adminService }    from '@/services/adminService';
import { aiService }       from '@/services/aiService';
import styles              from './QuickCreateQuestionModal.module.scss';

const EMPTY_FORM = {
  title:           '',
  questionText:    '',
  codeSnippet:     '',
  options:         { a: '', b: '', c: '', d: '' },
  correctAnswer:   'a',
  correctFeedback: '',
  wrongFeedback:   '',
  hint:            '',
  explanation:     '',
  difficulty:      'easy',
  points:          10,
  level:           1,
  hintCost:        1,
  timeLimit:       30,
  tags:            '',
};

const DIFFICULTY_OPTIONS = [
  { value: 'easy',   label: '🟢 Easy',   points: 10 },
  { value: 'medium', label: '🟡 Medium', points: 15 },
  { value: 'hard',   label: '🔴 Hard',   points: 20 },
];

export default function QuickCreateQuestionModal({
  isOpen,
  onClose,
  onCreated,        // (newQuestionId) => void — called after successful create
  availableQuizzes, // [{ _id, displayName, subjectName, subjectSlug }] — derived from selected subjects
  language,         // current quiz language for AI generation
}) {
  const [selectedQuizId, setSelectedQuizId] = useState('');
  const [form,           setForm]           = useState(EMPTY_FORM);
  const [saving,         setSaving]         = useState(false);
  const [aiFilling,      setAiFilling]      = useState(false);
  const [aiGenerating,   setAiGenerating]   = useState(false);
  const [aiTopic,        setAiTopic]        = useState('');
  const [showAiPrompt,   setShowAiPrompt]   = useState(false);

  /* ── Body scroll lock + ESC ── */
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, saving, onClose]);

  /* ── Auto-select first quiz if only one available ── */
  useEffect(() => {
    if (!selectedQuizId && availableQuizzes?.length === 1) {
      setSelectedQuizId(availableQuizzes[0]._id);
    }
  }, [availableQuizzes, selectedQuizId]);

  /* ── Auto-update points when difficulty changes ── */
  const handleDifficultyChange = (val) => {
    const opt = DIFFICULTY_OPTIONS.find(o => o.value === val);
    setForm(f => ({ ...f, difficulty: val, points: opt?.points || 10 }));
  };

  /* ── Form field handlers ── */
  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setForm(f => ({ ...f, [name]: type === 'number' ? Number(value) : value }));
  };

  const handleOptionChange = (key, value) => {
    setForm(f => ({ ...f, options: { ...f.options, [key]: value } }));
  };

  const addOption = () => {
    const keys = Object.keys(form.options);
    if (keys.length >= 6) return;
    const next = String.fromCharCode(97 + keys.length); // 'a', 'b', 'c', ...
    setForm(f => ({ ...f, options: { ...f.options, [next]: '' } }));
  };

  const removeOption = (key) => {
    const keys = Object.keys(form.options);
    if (keys.length <= 2) return;
    const { [key]: _ignored, ...rest } = form.options;
    setForm(f => ({
      ...f,
      options:       rest,
      correctAnswer: f.correctAnswer === key ? Object.keys(rest)[0] : f.correctAnswer,
    }));
  };

  /* ── AI Generate (full question from topic) ── */
  const handleAiGenerate = async () => {
    if (!aiTopic.trim() || aiTopic.trim().length < 3) {
      toast.error('Topic must be at least 3 characters');
      return;
    }
    if (!language) {
      toast.error('No language detected — AI generation requires a programming subject');
      return;
    }
    setAiGenerating(true);
    try {
      const data = await aiService.generateFullQuestion({
        topic:      aiTopic.trim(),
        language,
        difficulty: form.difficulty,
        count:      1,
      });
      const v = data.variations?.[0];
      if (!v) throw new Error('No variation generated');

      setForm(f => ({
        ...f,
        questionText:    v.questionText    || f.questionText,
        codeSnippet:     v.codeSnippet     || f.codeSnippet,
        options:         v.options         || f.options,
        correctAnswer:   v.correctAnswer   || f.correctAnswer,
        correctFeedback: v.correctFeedback || f.correctFeedback,
        wrongFeedback:   v.wrongFeedback   || f.wrongFeedback,
        hint:            v.hint            || f.hint,
        explanation:     v.explanation     || f.explanation,
        difficulty:      v.difficulty      || f.difficulty,
        tags:            v.tags?.length    ? v.tags.join(', ') : f.tags,
      }));
      setShowAiPrompt(false);
      setAiTopic('');
      toast.success('✨ AI generated question. Review before saving.');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'AI generation failed');
    } finally {
      setAiGenerating(false);
    }
  };

  /* ── AI Fill (fill empty fields based on question + options) ── */
  const handleAiFill = async () => {
    if (!form.questionText.trim()) {
      toast.error('Type the question first');
      return;
    }
    const emptyOpt = Object.entries(form.options).find(([, v]) => !v.trim());
    if (emptyOpt) {
      toast.error(`Fill all options first (Option ${emptyOpt[0].toUpperCase()} is empty)`);
      return;
    }
    if (!form.options[form.correctAnswer]) {
      toast.error('Mark the correct answer first');
      return;
    }

    setAiFilling(true);
    try {
      const g = await aiService.generateQuestionDetails({
        questionText:  form.questionText,
        options:       form.options,
        correctAnswer: form.correctAnswer,
        language,
      });
      setForm(f => ({
        ...f,
        correctFeedback: g.correctFeedback || f.correctFeedback,
        wrongFeedback:   g.wrongFeedback   || f.wrongFeedback,
        hint:            g.hint            || f.hint,
        explanation:     g.explanation     || f.explanation,
        difficulty:      g.difficulty      || f.difficulty,
        tags:            g.tags?.length ? g.tags.join(', ') : f.tags,
      }));
      toast.success('✨ AI filled empty fields');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'AI fill failed');
    } finally {
      setAiFilling(false);
    }
  };

  /* ── Validation ── */
  const validate = () => {
    if (!selectedQuizId) return 'Select a subject/quiz';
    if (!form.title.trim() || form.title.trim().length < 3) return 'Title must be 3+ characters';
    if (!form.questionText.trim()) return 'Question text required';
    const emptyOpt = Object.entries(form.options).find(([, v]) => !v.trim());
    if (emptyOpt) return `Option ${emptyOpt[0].toUpperCase()} is empty`;
    if (!form.options[form.correctAnswer]) return 'Mark a correct answer';
    if (!form.correctFeedback.trim()) return 'Correct feedback required';
    if (!form.wrongFeedback.trim()) return 'Wrong feedback required';
    return null;
  };

  /* ── Save ── */
  const handleSave = async (e) => {
    e?.preventDefault();
    const err = validate();
    if (err) { toast.error(err); return; }

    const payload = {
      quiz:            selectedQuizId,
      level:           Number(form.level),
      order:           0,
      title:           form.title.trim(),
      questionText:    form.questionText.trim(),
      codeSnippet:     form.codeSnippet.trim() || null,
      options:         form.options,
      correctAnswer:   form.correctAnswer,
      correctFeedback: form.correctFeedback.trim(),
      wrongFeedback:   form.wrongFeedback.trim(),
      hint:            form.hint.trim()        || null,
      hintCost:        Number(form.hintCost),
      explanation:     form.explanation.trim() || null,
      difficulty:      form.difficulty,
      points:          Number(form.points),
      timeLimit:       Number(form.timeLimit),
      tags:            form.tags.split(',').map(t => t.trim()).filter(Boolean),
      instruction:     'Select your answer then Confirm.',
    };

    setSaving(true);
    try {
      const data        = await adminService.createQuestion(payload);
      const newQuestion = data?.question || data;
      toast.success('✅ Question created and added to selection');
      onCreated?.(newQuestion?._id);
      // Reset form for next question
      setForm(EMPTY_FORM);
      // Don't close — let teacher add more if they want
    } catch (err) {
      const msg     = err?.response?.data?.message || 'Failed to create question';
      const errors  = err?.response?.data?.errors;
      if (errors?.length) toast.error(`${errors[0].field}: ${errors[0].message}`);
      else                toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  /* ── Render ── */
  if (!isOpen) return null;

  const noQuizzes = !availableQuizzes || availableQuizzes.length === 0;

  return (
    <AnimatePresence>
      <motion.div
        className={styles.backdrop}
        data-lenis-prevent
        onClick={(e) => {
          if (e.target === e.currentTarget && !saving) onClose?.();
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <motion.div
          className={styles.modal}
          data-lenis-prevent
          initial={{ opacity: 0, scale: 0.92, y: 20 }}
          animate={{ opacity: 1, scale: 1,   y: 0  }}
          exit={{    opacity: 0, scale: 0.92, y: 20 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >

          {/* ── Header ── */}
          <div className={styles.header}>
            <div>
              <h3>
                <FiPlus /> Create New Question
              </h3>
              <p>Quickly add a question — it will be auto-selected for your assignment</p>
            </div>
            <button
              className={styles.closeBtn}
              onClick={onClose}
              disabled={saving}
              aria-label="Close"
            >
              <FiX />
            </button>
          </div>

          {/* ── No quizzes warning ── */}
          {noQuizzes && (
            <div className={styles.warningBox}>
              <FiAlertCircle size={20} />
              <div>
                <strong>No subjects selected</strong>
                <p>Add at least one subject in the left panel before creating questions.</p>
              </div>
            </div>
          )}

          {/* ── Body (scrollable) ── */}
          {!noQuizzes && (
            <form className={styles.body} onSubmit={handleSave}>

              {/* Quiz selector */}
              <div className={styles.field}>
                <label>
                  Subject / Quiz <span className={styles.required}>*</span>
                </label>
                <select
                  value={selectedQuizId}
                  onChange={(e) => setSelectedQuizId(e.target.value)}
                  className={styles.input}
                  required
                >
                  <option value="">— Select subject —</option>
                  {availableQuizzes.map(q => (
                    <option key={q._id} value={q._id}>
                      {q.subjectName || q.displayName}
                    </option>
                  ))}
                </select>
              </div>

              {/* AI Generate prompt (collapsible) */}
              <AnimatePresence>
                {showAiPrompt ? (
                  <motion.div
                    className={styles.aiPromptBox}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{    opacity: 0, height: 0 }}
                  >
                    <label>AI Topic Prompt</label>
                    <div className={styles.aiInputRow}>
                      <input
                        type="text"
                        value={aiTopic}
                        onChange={(e) => setAiTopic(e.target.value)}
                        placeholder={`e.g. "Difference between let and const"`}
                        className={styles.input}
                        autoFocus
                        disabled={aiGenerating}
                      />
                      <button
                        type="button"
                        className={styles.aiGenBtn}
                        onClick={handleAiGenerate}
                        disabled={aiGenerating || !aiTopic.trim()}
                      >
                        {aiGenerating
                          ? <span className={styles.spinner} />
                          : <><FiZap size={13} /> Generate</>
                        }
                      </button>
                      <button
                        type="button"
                        className={styles.cancelAiBtn}
                        onClick={() => { setShowAiPrompt(false); setAiTopic(''); }}
                      >
                        <FiX size={13} />
                      </button>
                    </div>
                    <small>AI will fill question + options + feedback + hint</small>
                  </motion.div>
                ) : (
                  <button
                    type="button"
                    className={styles.aiToggleBtn}
                    onClick={() => setShowAiPrompt(true)}
                    disabled={!language}
                    title={!language ? 'AI generation only works for programming subjects' : 'Generate question from topic with AI'}
                  >
                    <FiZap size={13} /> Generate with AI
                  </button>
                )}
              </AnimatePresence>

              {/* Title + Level + Difficulty + Points row */}
              <div className={styles.gridRow}>
                <div className={styles.field}>
                  <label>Title <span className={styles.required}>*</span></label>
                  <input
                    type="text"
                    name="title"
                    value={form.title}
                    onChange={handleChange}
                    placeholder="Short descriptive label"
                    maxLength={120}
                    className={styles.input}
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label>Level</label>
                  <select
                    name="level"
                    value={form.level}
                    onChange={handleChange}
                    className={styles.input}
                  >
                    {Array.from({ length: 10 }, (_, i) => i + 1).map(lv => (
                      <option key={lv} value={lv}>Level {lv}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.field}>
                  <label>Difficulty</label>
                  <select
                    value={form.difficulty}
                    onChange={(e) => handleDifficultyChange(e.target.value)}
                    className={styles.input}
                  >
                    {DIFFICULTY_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.field}>
                  <label>Points</label>
                  <input
                    type="number"
                    name="points"
                    value={form.points}
                    onChange={handleChange}
                    min={1}
                    max={100}
                    className={styles.input}
                  />
                </div>
              </div>

              {/* Question text */}
              <div className={styles.field}>
                <label>Question Text <span className={styles.required}>*</span></label>
                <textarea
                  name="questionText"
                  value={form.questionText}
                  onChange={handleChange}
                  placeholder="What is the question asking?"
                  rows={3}
                  maxLength={1500}
                  className={styles.input}
                  required
                />
              </div>

              {/* Code snippet (optional) */}
              <div className={styles.field}>
                <label>
                  <FiCode size={12} /> Code Snippet (optional)
                </label>
                <textarea
                  name="codeSnippet"
                  value={form.codeSnippet}
                  onChange={handleChange}
                  placeholder="print('hello world')"
                  rows={3}
                  maxLength={2000}
                  className={`${styles.input} ${styles.codeInput}`}
                />
              </div>

              {/* Options */}
              <div className={styles.field}>
                <label>
                  Options <span className={styles.required}>*</span>
                  <span className={styles.hint}>· Tick the correct answer</span>
                </label>
                <div className={styles.optionsList}>
                  {Object.entries(form.options).map(([key, val]) => (
                    <div key={key} className={styles.optionRow}>
                      <label className={styles.optionRadio}>
                        <input
                          type="radio"
                          name="correctAnswer"
                          value={key}
                          checked={form.correctAnswer === key}
                          onChange={handleChange}
                        />
                        <span className={styles.optionLetter}>
                          {key.toUpperCase()}
                        </span>
                      </label>
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => handleOptionChange(key, e.target.value)}
                        placeholder={`Option ${key.toUpperCase()}`}
                        maxLength={300}
                        className={styles.input}
                        required
                      />
                      {Object.keys(form.options).length > 2 && (
                        <button
                          type="button"
                          className={styles.removeOptBtn}
                          onClick={() => removeOption(key)}
                          title={`Remove option ${key.toUpperCase()}`}
                        >
                          <FiTrash2 size={12} />
                        </button>
                      )}
                    </div>
                  ))}
                  {Object.keys(form.options).length < 6 && (
                    <button
                      type="button"
                      className={styles.addOptBtn}
                      onClick={addOption}
                    >
                      <FiPlus size={12} /> Add Option
                    </button>
                  )}
                </div>
              </div>

              {/* AI Fill button */}
              {language && (
                <button
                  type="button"
                  className={styles.aiFillBtn}
                  onClick={handleAiFill}
                  disabled={aiFilling}
                >
                  {aiFilling
                    ? <><span className={styles.spinner} /> Filling…</>
                    : <><FiZap size={13} /> AI Fill Feedback / Hint / Explanation</>
                  }
                </button>
              )}

              {/* Feedback */}
              <div className={styles.gridRow2}>
                <div className={styles.field}>
                  <label>Correct Feedback <span className={styles.required}>*</span></label>
                  <input
                    type="text"
                    name="correctFeedback"
                    value={form.correctFeedback}
                    onChange={handleChange}
                    placeholder="Shown when answer is correct"
                    maxLength={500}
                    className={styles.input}
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label>Wrong Feedback <span className={styles.required}>*</span></label>
                  <input
                    type="text"
                    name="wrongFeedback"
                    value={form.wrongFeedback}
                    onChange={handleChange}
                    placeholder="Shown when answer is wrong (don't reveal answer)"
                    maxLength={500}
                    className={styles.input}
                    required
                  />
                </div>
              </div>

              {/* Hint + Explanation */}
              <div className={styles.field}>
                <label>Hint (optional)</label>
                <input
                  type="text"
                  name="hint"
                  value={form.hint}
                  onChange={handleChange}
                  placeholder="Subtle nudge — never reveals the answer"
                  maxLength={400}
                  className={styles.input}
                />
              </div>

              <div className={styles.field}>
                <label>Explanation (optional)</label>
                <textarea
                  name="explanation"
                  value={form.explanation}
                  onChange={handleChange}
                  placeholder="Full teaching explanation shown on result page"
                  rows={2}
                  maxLength={1500}
                  className={styles.input}
                />
              </div>

              {/* Tags */}
              <div className={styles.field}>
                <label>Tags (comma-separated)</label>
                <input
                  type="text"
                  name="tags"
                  value={form.tags}
                  onChange={handleChange}
                  placeholder="basics, syntax, variables"
                  className={styles.input}
                />
              </div>

              {/* Footer */}
              <div className={styles.footer}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={onClose}
                  disabled={saving}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className={styles.saveBtn}
                  disabled={saving}
                >
                  {saving
                    ? <><span className={styles.spinner} /> Saving…</>
                    : <><FiSave size={13} /> Create & Add to Selection</>
                  }
                </button>
              </div>

            </form>
          )}

        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}