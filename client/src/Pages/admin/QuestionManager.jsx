import { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  FiPlus, FiEdit2, FiTrash2, FiArrowLeft,
  FiZap, FiAlertTriangle, FiSearch, FiChevronDown, FiChevronUp,
} from 'react-icons/fi';
import { quizService }  from '@/services/quizService';
import { adminService } from '@/services/adminService';
import { aiService }    from '@/services/aiService';
import { LANGUAGES }    from '@/utils/constants';
import styles from './QuestionManager.module.scss';

const EMPTY_QUESTION = {
  level: 1, order: 0, title: '', questionText: '',
  instruction: 'Select your answer then Confirm.',
  backgroundImage: '', codeSnippet: '',
  options: { a: '', b: '', c: '' }, correctAnswer: 'a',
  correctFeedback: '', wrongFeedback: '', hint: '',
  hintCost: 1, explanation: '', difficulty: 'easy',
  points: 10, timeLimit: 30, tags: '',
};

// Highlight matched words inside plain text
function HighlightedText({ text, matchedWords = [] }) {
  if (!text) return null;
  if (!matchedWords || matchedWords.length === 0) return <span>{text}</span>;

  const escaped = matchedWords
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .sort((a, b) => b.length - a.length);
  const re = new RegExp(`\\b(${escaped.join('|')})\\b`, 'gi');

  const parts = String(text).split(re);
  return (
    <span>
      {parts.map((part, i) =>
        matchedWords.includes(part.toLowerCase())
          ? <mark key={i} className={styles.matchMark}>{part}</mark>
          : <span key={i}>{part}</span>
      )}
    </span>
  );
}

// Highlight matched code TOKENS (identifiers, operators, numbers) inside code block
// Tokens come pre-tokenized from server (case-sensitive in code).
function HighlightedCode({ code, matchedTokens = [] }) {
  if (!code) return null;
  if (!matchedTokens || matchedTokens.length === 0) {
    return <pre className={styles.codePreview}>{code}</pre>;
  }

  // Build regex of tokens, longest first to avoid partial overlap
  const escaped = matchedTokens
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .sort((a, b) => b.length - a.length);
  // Use non-word-boundary because tokens can be operators like === or .log
  const re = new RegExp(`(${escaped.join('|')})`, 'g');

  const parts = String(code).split(re);
  return (
    <pre className={styles.codePreview}>
      {parts.map((part, i) =>
        matchedTokens.includes(part)
          ? <mark key={i} className={styles.matchCodeToken}>{part}</mark>
          : <span key={i}>{part}</span>
      )}
    </pre>
  );
}

function ScanPairCard({ pair, index, onEdit, onDelete, onDismiss }) {
  const [expanded, setExpanded] = useState(false);
  const { matchedWords = [], matchedTokens = [] } = pair;

  return (
    <div className={styles.scanPair}>
      <div className={styles.scanPairHeader}>
        <span className={styles.scanBadge}>{pair.similarity}% similar</span>
        <span className={styles.scanReason}>{pair.reason}</span>
        <div className={styles.scanPairActions}>
          <button
            className={styles.scanExpandBtn}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? <FiChevronUp /> : <FiChevronDown />}
            {expanded ? 'Hide' : 'View Details'}
          </button>
          <button
            className={styles.scanDismissBtn}
            onClick={() => onDismiss(index)}
          >
            Dismiss
          </button>
        </div>
      </div>

      {(matchedWords.length > 0 || matchedTokens.length > 0) && (
        <div className={styles.matchedBar}>
          {matchedWords.length > 0 && (
            <>
              <span className={styles.matchedLabel}>Words:</span>
              {matchedWords.slice(0, 10).map((w) => (
                <span key={`w-${w}`} className={styles.matchedChip}>{w}</span>
              ))}
            </>
          )}
          {matchedTokens.length > 0 && (
            <>
              <span className={styles.matchedLabel} style={{ marginLeft: 12 }}>Code:</span>
              {matchedTokens.slice(0, 10).map((t) => (
                <span key={`t-${t}`} className={styles.matchedCodeChip}>{t}</span>
              ))}
            </>
          )}
        </div>
      )}

      <div className={styles.scanPairSummary}>
        <div className={styles.scanSummaryQ}>
          <div className={styles.scanSummaryTitle}>{pair.questionA.title}</div>
          <p><HighlightedText text={pair.questionA.questionText} matchedWords={matchedWords} /></p>
        </div>
        <div className={styles.scanVs}>↔</div>
        <div className={styles.scanSummaryQ}>
          <div className={styles.scanSummaryTitle}>{pair.questionB.title}</div>
          <p><HighlightedText text={pair.questionB.questionText} matchedWords={matchedWords} /></p>
        </div>
      </div>

      {expanded && (
        <div className={styles.scanExpandedBody}>
          {[pair.questionA, pair.questionB].map((q, qi) => (
            <div key={q._id} className={styles.scanDetailCard}>
              <div className={styles.scanDetailHeader}>
                <span className={styles.scanDetailLabel}>
                  {qi === 0 ? 'A' : 'B'} · {q.title}
                </span>
                <div className={styles.scanDetailActions}>
                  <button className={styles.iconBtn} onClick={() => onEdit(q._id)} title="Edit"><FiEdit2 /></button>
                  <button className={styles.iconBtnDanger} onClick={() => onDelete(q._id, q.title)} title="Delete"><FiTrash2 /></button>
                </div>
              </div>

              {q.codeSnippet && (
                <div className={styles.scanCodeWrap}>
                  <strong className={styles.scanCodeLabel}>Code Snippet</strong>
                  <HighlightedCode code={q.codeSnippet} matchedTokens={matchedTokens} />
                </div>
              )}

              {q.options && Object.keys(q.options).length > 0 && (
                <>
                  <strong className={styles.scanCodeLabel}>Options</strong>
                  <ul className={styles.scanDetailOptions}>
                    {Object.entries(q.options).map(([k, v]) => (
                      <li key={k} className={k === q.correctAnswer ? styles.correctOpt : ''}>
                        <strong>{k.toUpperCase()}.</strong> {v}
                        {k === q.correctAnswer && <span className={styles.correctTag}>✓</span>}
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <div className={styles.scanDetailMeta}>
                {q.difficulty && <span>Difficulty: <strong>{q.difficulty}</strong></span>}
                {q.hint       && <span>Has hint: <strong>✓</strong></span>}
                {q.points     && <span>Points: <strong>{q.points}</strong></span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function QuestionManager() {
  const [quizzes, setQuizzes]     = useState([]);
  const [language, setLanguage]   = useState('python');
  const [level, setLevel]         = useState(1);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading]     = useState(false);

  const [modalOpen, setModalOpen]           = useState(false);
  const [editing, setEditing]               = useState(null);
  const [form, setForm]                     = useState(EMPTY_QUESTION);
  const [saving, setSaving]                 = useState(false);
  const [saveDuplicates, setSaveDuplicates] = useState([]);

  const [aiModalOpen, setAiModalOpen]               = useState(false);
  const [aiTopic, setAiTopic]                       = useState('');
  const [aiDifficulty, setAiDifficulty]             = useState('easy');
  const [aiCount, setAiCount]                       = useState(1);
  const [aiBuilding, setAiBuilding]                 = useState(false);
  const [variations, setVariations]                 = useState([]);
  const [activeVariation, setActiveVariation]       = useState(0);
  const [variationDuplicates, setVariationDuplicates] = useState({});

  const [aiFilling, setAiFilling] = useState(false);

  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [scanPairs, setScanPairs]         = useState([]);
  const [scanning, setScanning]           = useState(false);

  const nextQuestionNumber = useMemo(() => questions.length + 1, [questions]);
  const currentQuiz = useMemo(
    () => quizzes.find((q) => q.language === language),
    [quizzes, language]
  );

  useEffect(() => {
    const anyOpen = modalOpen || aiModalOpen || scanModalOpen;
    document.body.style.overflow = anyOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [modalOpen, aiModalOpen, scanModalOpen]);

  useEffect(() => {
    quizService.list().then((data) => setQuizzes(data.quizzes)).catch(() => {});
  }, []);

  const loadQuestions = useCallback(() => {
    if (!language || !level) return;
    setLoading(true);
    adminService.listQuestions(language, level)
      .then((data) => setQuestions(data.questions))
      .catch((err) => {
        if (err.response?.status === 404) setQuestions([]);
        else toast.error('Failed to load questions');
      })
      .finally(() => setLoading(false));
  }, [language, level]);

  useEffect(() => { loadQuestions(); }, [loadQuestions]);

  const checkDuplicatesFor = useCallback(async (
    questionText, codeSnippet = '', title = '', excludeId = null
  ) => {
    if (!currentQuiz || !questionText?.trim()) return [];
    try {
      const data = await adminService.checkDuplicate({
        quizId: currentQuiz._id,
        level, questionText, codeSnippet, title, excludeId,
      });
      return data.similar || [];
    } catch {
      return [];
    }
  }, [currentQuiz, level]);

  const handleScan = async () => {
    if (!currentQuiz) { toast.error('No quiz found for this language'); return; }
    setScanning(true);
    try {
      const data = await adminService.scanDuplicates({ quizId: currentQuiz._id, level });
      setScanPairs(data.pairs || []);
      setScanModalOpen(true);
      if ((data.pairs || []).length === 0) toast.success('No duplicates found ✅');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Scan failed');
    } finally {
      setScanning(false);
    }
  };

  const dismissPair = (index) => {
    setScanPairs((prev) => prev.filter((_, i) => i !== index));
  };

  const editFromScan = async (questionId) => {
    setScanModalOpen(false);
    try {
      const data = await adminService.getQuestion(questionId);
      const full = data.question;
      setEditing(full);
      setSaveDuplicates([]);
      setForm({
        level: full.level, order: full.order || 0, title: full.title,
        questionText: full.questionText, instruction: full.instruction || '',
        backgroundImage: full.backgroundImage || '', codeSnippet: full.codeSnippet || '',
        options: full.options || { a: '', b: '' }, correctAnswer: full.correctAnswer || 'a',
        correctFeedback: full.correctFeedback || '', wrongFeedback: full.wrongFeedback || '',
        hint: full.hint || '', hintCost: full.hintCost ?? 1,
        explanation: full.explanation || '', difficulty: full.difficulty || 'easy',
        points: full.points ?? 10, timeLimit: full.timeLimit ?? 30,
        tags: (full.tags || []).join(', '),
      });
      setModalOpen(true);
    } catch { toast.error('Failed to load question'); }
  };

  const deleteFromScan = async (questionId, title) => {
    if (!confirm(`Delete "${title}"? This soft-deletes it.`)) return;
    try {
      await adminService.deleteQuestion(questionId);
      toast.success('Question deactivated');
      setScanPairs((prev) =>
        prev.filter(
          (p) =>
            p.questionA._id.toString() !== questionId.toString() &&
            p.questionB._id.toString() !== questionId.toString()
        )
      );
      loadQuestions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  const openCreate = () => {
    setEditing(null);
    setSaveDuplicates([]);
    setForm({
      ...EMPTY_QUESTION,
      level,
      title: `Question ${nextQuestionNumber}`,
      order: nextQuestionNumber,
    });
    setModalOpen(true);
  };

  const openEdit = async (q) => {
    try {
      const data = await adminService.getQuestion(q._id);
      const full = data.question;
      setEditing(full);
      setSaveDuplicates([]);
      setForm({
        level: full.level, order: full.order || 0, title: full.title,
        questionText: full.questionText, instruction: full.instruction || '',
        backgroundImage: full.backgroundImage || '', codeSnippet: full.codeSnippet || '',
        options: full.options || { a: '', b: '' }, correctAnswer: full.correctAnswer || 'a',
        correctFeedback: full.correctFeedback || '', wrongFeedback: full.wrongFeedback || '',
        hint: full.hint || '', hintCost: full.hintCost ?? 1,
        explanation: full.explanation || '', difficulty: full.difficulty || 'easy',
        points: full.points ?? 10, timeLimit: full.timeLimit ?? 30,
        tags: (full.tags || []).join(', '),
      });
      setModalOpen(true);
    } catch { toast.error('Failed to load question'); }
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setSaveDuplicates([]);
    setForm(EMPTY_QUESTION);
  };

  const openAiModal = () => {
    setAiTopic(''); setAiDifficulty('easy'); setAiCount(1);
    setVariations([]); setVariationDuplicates({}); setActiveVariation(0);
    setAiModalOpen(true);
  };

  const closeAiModal = () => {
    setAiModalOpen(false); setAiTopic('');
    setVariations([]); setVariationDuplicates({});
  };

  const handleAiGenerate = async () => {
    if (!aiTopic.trim() || aiTopic.trim().length < 3) {
      toast.error('Write a topic prompt (at least 3 characters)');
      return;
    }
    setAiBuilding(true);
    setVariations([]); setVariationDuplicates({}); setActiveVariation(0);

    try {
      const data = await aiService.generateFullQuestion({
        topic: aiTopic.trim(), language, difficulty: aiDifficulty, count: aiCount,
      });
      setVariations(data.variations);

      const dupChecks = await Promise.all(
        data.variations.map((v) =>
          checkDuplicatesFor(v.questionText, v.codeSnippet || '', '')
        )
      );
      const dupMap = {};
      dupChecks.forEach((dups, i) => { if (dups.length) dupMap[i] = dups; });
      setVariationDuplicates(dupMap);

      const dupCount = Object.keys(dupMap).length;
      if (dupCount > 0) {
        toast(`⚠ ${dupCount} variation(s) similar to existing questions`, { duration: 5000 });
      } else {
        toast.success(`✨ Generated ${data.count} variation(s). Pick one to review.`);
      }
    } catch (err) {
      const status  = err.response?.status;
      const message = err.response?.data?.message;
      if (status === 503)      toast.error('AI service not configured on server');
      else if (status === 429) toast.error('AI rate limit hit — wait a moment');
      else                     toast.error(message || 'AI build failed');
    } finally {
      setAiBuilding(false);
    }
  };

  const useVariation = (idx) => {
    const v = variations[idx];
    if (!v) return;
    setEditing(null);
    setSaveDuplicates(variationDuplicates[idx] || []);
    setForm({
      ...EMPTY_QUESTION,
      level,
      title:           `Question ${nextQuestionNumber}`,
      order:           nextQuestionNumber,
      questionText:    v.questionText    || '',
      codeSnippet:     v.codeSnippet     || '',
      options:         v.options         || { a: '', b: '', c: '' },
      correctAnswer:   v.correctAnswer   || 'a',
      correctFeedback: v.correctFeedback || '',
      wrongFeedback:   v.wrongFeedback   || '',
      hint:            v.hint            || '',
      explanation:     v.explanation     || '',
      difficulty:      v.difficulty      || 'easy',
      tags:            v.tags?.length    ? v.tags.join(', ') : '',
    });
    setAiModalOpen(false);
    setModalOpen(true);
  };

  const handleAiFill = async () => {
    if (!form.questionText.trim()) { toast.error('Type the question first'); return; }
    const emptyOpt = Object.entries(form.options).find(([, v]) => !v.trim());
    if (emptyOpt) { toast.error(`Fill all options first (Option ${emptyOpt[0].toUpperCase()} is empty)`); return; }
    if (!form.options[form.correctAnswer]) { toast.error('Mark the correct answer first'); return; }

    setAiFilling(true);
    try {
      const g = await aiService.generateQuestionDetails({
        questionText: form.questionText,
        options:      form.options,
        correctAnswer: form.correctAnswer,
        language,
      });
      setForm((f) => ({
        ...f,
        correctFeedback: g.correctFeedback || f.correctFeedback,
        wrongFeedback:   g.wrongFeedback   || f.wrongFeedback,
        hint:            g.hint            || f.hint,
        explanation:     g.explanation     || f.explanation,
        difficulty:      g.difficulty      || f.difficulty,
        tags:            g.tags?.length ? g.tags.join(', ') : f.tags,
      }));
      toast.success('✨ AI filled fields. Review & edit before saving.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'AI fill failed');
    } finally {
      setAiFilling(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'number' ? Number(value) : value }));
  };

  const handleOptionChange = (key, value) => {
    setForm((f) => ({ ...f, options: { ...f.options, [key]: value } }));
  };

  const addOption = () => {
    const keys = Object.keys(form.options);
    if (keys.length >= 6) return;
    const next = String.fromCharCode(97 + keys.length);
    setForm((f) => ({ ...f, options: { ...f.options, [next]: '' } }));
  };

  const removeOption = (key) => {
    const keys = Object.keys(form.options);
    if (keys.length <= 2) return;
    const { [key]: _ignored, ...rest } = form.options;
    setForm((f) => ({
      ...f,
      options: rest,
      correctAnswer: f.correctAnswer === key ? Object.keys(rest)[0] : f.correctAnswer,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();

    const emptyOpt = Object.entries(form.options).find(([, v]) => !v.trim());
    if (emptyOpt) { toast.error(`Option ${emptyOpt[0].toUpperCase()} cannot be empty`); return; }
    if (!form.options[form.correctAnswer]) { toast.error('Correct answer must match one of the option keys'); return; }
    if (!currentQuiz && !editing) { toast.error(`No quiz found for ${language}. Create the quiz first.`); return; }

    const similar = await checkDuplicatesFor(
      form.questionText, form.codeSnippet, form.title,
      editing ? editing._id : null
    );

    if (similar.length > 0) {
      const list = similar
        .map((s, i) => `${i + 1}. ${s.title} (${Math.round(s.similarity * 100)}% similar — ${s.reason})`)
        .join('\n');
      const proceed = confirm(`⚠ Similar question(s) already exist:\n\n${list}\n\nSave anyway?`);
      if (!proceed) { setSaveDuplicates(similar); return; }
    }

    const payload = {
      ...form,
      tags:            form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      backgroundImage: form.backgroundImage || null,
      codeSnippet:     form.codeSnippet     || null,
      hint:            form.hint            || null,
      explanation:     form.explanation     || null,
    };

    setSaving(true);
    try {
      if (editing) {
        await adminService.updateQuestion(editing._id, payload);
        toast.success('Question updated');
      } else {
        await adminService.createQuestion({ ...payload, quiz: currentQuiz._id });
        toast.success('Question created');
      }
      closeModal();
      loadQuestions();
    } catch (err) {
      const message = err.response?.data?.message || 'Save failed';
      const errors  = err.response?.data?.errors;
      if (errors?.length) toast.error(`${errors[0].field}: ${errors[0].message}`);
      else                 toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (q) => {
    if (!confirm(`Delete "${q.title}"? This soft-deletes it.`)) return;
    try {
      await adminService.deleteQuestion(q._id);
      toast.success('Question deactivated');
      loadQuestions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.container}>

        <header className={styles.header}>
          <Link to="/admin" className={styles.back}><FiArrowLeft /> Dashboard</Link>
          <h1>Manage Questions</h1>
          <div className={styles.headerActions}>
            <button className={styles.scanBtn} onClick={handleScan} disabled={scanning}>
              <FiSearch /> {scanning ? 'Scanning...' : 'Check Duplicates'}
            </button>
            <button className={styles.aiPageBtn} onClick={openAiModal}>
              <FiZap /> AI Generate
            </button>
            <button className={`btn btn-primary ${styles.addBtn}`} onClick={openCreate}>
              <FiPlus /> New Question
            </button>
          </div>
        </header>

        <div className={styles.filterRow}>
          <div>
            <label>Language</label>
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="input">
              {LANGUAGES.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
            </select>
          </div>
          <div>
            <label>Level</label>
            <select value={level} onChange={(e) => setLevel(Number(e.target.value))} className="input">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>Level {n}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <p className={styles.muted}>Loading...</p>
        ) : questions.length === 0 ? (
          <p className={styles.muted}>No questions for {language} level {level}.</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Order</th>
                <th>Title</th>
                <th>Question</th>
                <th>Difficulty</th>
                <th>Points</th>
                <th>Has Hint</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {questions.map((q) => (
                <tr key={q._id}>
                  <td>{q.order}</td>
                  <td>{q.title}</td>
                  <td className={styles.qtext}>{q.questionText.slice(0, 60)}{q.questionText.length > 60 ? '…' : ''}</td>
                  <td><span className={styles[`diff_${q.difficulty}`]}>{q.difficulty}</span></td>
                  <td>{q.points}</td>
                  <td>{q.hint ? '✓' : '—'}</td>
                  <td className={styles.actions}>
                    <button className={styles.iconBtn} onClick={() => openEdit(q)} title="Edit"><FiEdit2 /></button>
                    <button className={styles.iconBtnDanger} onClick={() => handleDelete(q)} title="Delete"><FiTrash2 /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {scanModalOpen && (
          <div className={styles.modalBackdrop} onClick={() => setScanModalOpen(false)} data-lenis-prevent>
            <div className={`${styles.modal} ${styles.scanModal}`} onClick={(e) => e.stopPropagation()} data-lenis-prevent>
              <h2>🔍 Duplicate Scan Results</h2>
              <p className={styles.aiDescription}>
                Scanned <strong>{language}</strong> Level <strong>{level}</strong>.
                {scanPairs.length > 0 && ' Yellow = matched words. Green = matched code tokens.'}
              </p>

              {scanPairs.length === 0 ? (
                <div className={styles.scanClean}>
                  <span>✅</span>
                  <p>No duplicate pairs found. All questions are unique.</p>
                </div>
              ) : (
                <>
                  <p className={styles.scanSummary}>
                    ⚠ <strong>{scanPairs.length}</strong> potential duplicate pair(s):
                  </p>
                  <div className={styles.scanList}>
                    {scanPairs.map((pair, i) => (
                      <ScanPairCard
                        key={i}
                        pair={pair}
                        index={i}
                        onEdit={editFromScan}
                        onDelete={deleteFromScan}
                        onDismiss={dismissPair}
                      />
                    ))}
                  </div>
                </>
              )}

              <div className={styles.modalActions}>
                <button type="button" className="btn btn-primary" onClick={() => setScanModalOpen(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {aiModalOpen && (
          <div className={styles.modalBackdrop} onClick={closeAiModal} data-lenis-prevent>
            <div className={`${styles.modal} ${styles.aiModal}`} onClick={(e) => e.stopPropagation()} data-lenis-prevent>
              <h2>✨ AI Generate Question</h2>

              {variations.length === 0 ? (
                <>
                  <p className={styles.aiDescription}>
                    Describe the topic — AI will create up to 3 variations.
                  </p>

                  <div className={styles.field}>
                    <label>Topic / Prompt *</label>
                    <textarea
                      value={aiTopic}
                      onChange={(e) => setAiTopic(e.target.value)}
                      placeholder={`e.g. "Difference between let and const in JavaScript"`}
                      rows={4} maxLength={500} className="input"
                      disabled={aiBuilding} autoFocus
                    />
                    <small className={styles.hint}>{aiTopic.length} / 500 characters</small>
                  </div>

                  <div className={styles.aiOptionsRow}>
                    <div className={styles.field}>
                      <label>Difficulty</label>
                      <select value={aiDifficulty} onChange={(e) => setAiDifficulty(e.target.value)} className="input" disabled={aiBuilding}>
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                    </div>
                    <div className={styles.field}>
                      <label>Variations</label>
                      <select value={aiCount} onChange={(e) => setAiCount(Number(e.target.value))} className="input" disabled={aiBuilding}>
                        <option value={1}>1 variation</option>
                        <option value={2}>2 variations</option>
                        <option value={3}>3 variations</option>
                      </select>
                    </div>
                  </div>

                  <div className={styles.aiInfoRow}>
                    <strong>Language:</strong> {LANGUAGES.find((l) => l.key === language)?.label} &nbsp;|&nbsp;
                    <strong>Level:</strong> {level} &nbsp;|&nbsp;
                    <strong>Will become:</strong> Question {nextQuestionNumber}
                  </div>

                  <div className={styles.modalActions}>
                    <button type="button" className="btn btn-outline" onClick={closeAiModal} disabled={aiBuilding}>Cancel</button>
                    <button type="button" className={styles.aiBtn} onClick={handleAiGenerate} disabled={aiBuilding}>
                      {aiBuilding
                        ? `✨ Generating ${aiCount} variation(s)...`
                        : `✨ Generate ${aiCount} Variation${aiCount > 1 ? 's' : ''}`}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className={styles.aiDescription}>
                    {variations.length} variation(s) generated. Pick one.
                  </p>

                  <div className={styles.varTabs}>
                    {variations.map((_, i) => (
                      <button key={i} type="button"
                        className={i === activeVariation ? styles.varTabActive : styles.varTab}
                        onClick={() => setActiveVariation(i)}
                      >
                        Variation {i + 1}
                        {variationDuplicates[i]?.length > 0 && (
                          <span className={styles.dupChip}><FiAlertTriangle /> similar</span>
                        )}
                      </button>
                    ))}
                  </div>

                  {variations[activeVariation] && (() => {
                    const v    = variations[activeVariation];
                    const dups = variationDuplicates[activeVariation] || [];
                    return (
                      <div className={styles.varPreview}>
                        {dups.length > 0 && (
                          <div className={styles.dupWarn}>
                            <FiAlertTriangle />
                            <div>
                              <strong>Similar question(s) already exist:</strong>
                              <ul>
                                {dups.map((d) => (
                                  <li key={d._id}>
                                    {d.title} — <em>{Math.round(d.similarity * 100)}% similar ({d.reason})</em>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}

                        <div className={styles.previewBlock}>
                          <strong>Question:</strong>
                          <p>{v.questionText}</p>
                        </div>

                        {v.codeSnippet && (
                          <div className={styles.previewBlock}>
                            <strong>Code:</strong>
                            <pre className={styles.codePreview}>{v.codeSnippet}</pre>
                          </div>
                        )}

                        <div className={styles.previewBlock}>
                          <strong>Options:</strong>
                          <ul className={styles.previewOptions}>
                            {Object.entries(v.options).map(([k, val]) => (
                              <li key={k} className={k === v.correctAnswer ? styles.correctOpt : ''}>
                                <strong>{k.toUpperCase()}.</strong> {val}
                                {k === v.correctAnswer && <span className={styles.correctTag}>✓ correct</span>}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className={styles.previewMeta}>
                          <span><strong>Difficulty:</strong> {v.difficulty}</span>
                          <span><strong>Tags:</strong> {v.tags?.join(', ') || '—'}</span>
                        </div>
                      </div>
                    );
                  })()}

                  <div className={styles.modalActions}>
                    <button type="button" className="btn btn-outline" onClick={() => setVariations([])} disabled={aiBuilding}>
                      ← Generate New
                    </button>
                    <button type="button" className={styles.aiBtn} onClick={() => useVariation(activeVariation)}>
                      Use Variation {activeVariation + 1} →
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {modalOpen && (
          <div className={styles.modalBackdrop} onClick={closeModal} data-lenis-prevent>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()} data-lenis-prevent>
              <h2>{editing ? 'Edit Question' : 'New Question'}</h2>

              {saveDuplicates.length > 0 && (
                <div className={styles.dupWarn}>
                  <FiAlertTriangle />
                  <div>
                    <strong>Similar question(s) already exist:</strong>
                    <ul>
                      {saveDuplicates.map((d) => (
                        <li key={d._id}>
                          {d.title} — <em>{Math.round(d.similarity * 100)}% similar ({d.reason})</em>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              <form onSubmit={handleSave}>
                <div className={styles.formGrid}>
                  <div className={styles.field}>
                    <label>Level *</label>
                    <input type="number" name="level" min={1} max={20} value={form.level} onChange={handleChange} required className="input" />
                  </div>
                  <div className={styles.field}>
                    <label>Order</label>
                    <input type="number" name="order" min={0} value={form.order} onChange={handleChange} className="input" />
                  </div>
                  <div className={styles.field}>
                    <label>Difficulty</label>
                    <select name="difficulty" value={form.difficulty} onChange={handleChange} className="input">
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label>Points (1–100)</label>
                    <input type="number" name="points" min={1} max={100} value={form.points} onChange={handleChange} className="input" />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Title * (max 120)</label>
                    <input name="title" value={form.title} onChange={handleChange} required maxLength={120} className="input" />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Question Text * (max 1500)</label>
                    <textarea name="questionText" value={form.questionText} onChange={handleChange} required rows={2} maxLength={1500} className="input" />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Code Snippet (optional, max 2000)</label>
                    <textarea name="codeSnippet" value={form.codeSnippet} onChange={handleChange} rows={4} maxLength={2000} className="input" placeholder="def hello():&#10;    print('hi')" />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Options * (2–6) — Tick the correct one</label>
                    {Object.entries(form.options).map(([key, val]) => (
                      <div key={key} className={styles.optionRow}>
                        <input type="radio" name="correctAnswer" value={key} checked={form.correctAnswer === key} onChange={handleChange} title="Mark correct answer" />
                        <span className={styles.optKey}>{key.toUpperCase()}</span>
                        <input type="text" value={val} onChange={(e) => handleOptionChange(key, e.target.value)} required maxLength={300} className="input" placeholder={`Option ${key.toUpperCase()}`} />
                        {Object.keys(form.options).length > 2 && (
                          <button type="button" className={styles.removeOpt} onClick={() => removeOption(key)} title="Remove">×</button>
                        )}
                      </div>
                    ))}
                    {Object.keys(form.options).length < 6 && (
                      <button type="button" className={styles.addOptBtn} onClick={addOption}>+ Add Option</button>
                    )}
                  </div>

                  <div className={styles.fieldFull}>
                    <button type="button" onClick={handleAiFill} disabled={aiFilling || saving} className={styles.aiBtn}>
                      {aiFilling ? '✨ Filling...' : '✨ AI Fill Feedback / Hint / Explanation'}
                    </button>
                    <small className={styles.hint}>Use when you wrote question + options manually.</small>
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Correct Feedback *</label>
                    <input name="correctFeedback" value={form.correctFeedback} onChange={handleChange} required maxLength={500} className="input" />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Wrong Feedback *</label>
                    <input name="wrongFeedback" value={form.wrongFeedback} onChange={handleChange} required maxLength={500} className="input" />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Hint (optional, max 400)</label>
                    <input name="hint" value={form.hint} onChange={handleChange} maxLength={400} className="input" />
                  </div>

                  <div className={styles.field}>
                    <label>Hint Cost (0–10)</label>
                    <input type="number" name="hintCost" min={0} max={10} value={form.hintCost} onChange={handleChange} className="input" />
                  </div>

                  <div className={styles.field}>
                    <label>Time Limit (sec)</label>
                    <input type="number" name="timeLimit" min={5} max={600} value={form.timeLimit} onChange={handleChange} className="input" />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Explanation (shown on result page, optional)</label>
                    <textarea name="explanation" value={form.explanation} onChange={handleChange} rows={2} maxLength={1500} className="input" />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Background Image (filename only, optional)</label>
                    <input name="backgroundImage" value={form.backgroundImage} onChange={handleChange} maxLength={200} className="input" placeholder="bg-1.jpg" />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Tags (comma-separated, max 10)</label>
                    <input name="tags" value={form.tags} onChange={handleChange} className="input" placeholder="keywords, basics, syntax" />
                  </div>
                </div>

                <div className={styles.modalActions}>
                  <button type="button" className="btn btn-outline" onClick={closeModal} disabled={saving}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : editing ? 'Update Question' : 'Create Question'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}