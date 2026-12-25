// QuizManager.jsx — Admin CRUD for quizzes.
// Click row → opens edit modal. + button → opens create modal.
// Modal: data-lenis-prevent stops Lenis from hijacking scroll inside.
// Body scroll locked while modal open.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiPlus, FiEdit2, FiTrash2, FiArrowLeft } from 'react-icons/fi';
import { quizService } from '@/services/quizService';
import { adminService } from '@/services/adminService';
import { LANGUAGES } from '@/utils/constants';
import styles from './QuizManager.module.scss';

const EMPTY_QUIZ = {
  language: '',
  displayName: '',
  description: '',
  iconUrl: '',
  totalLevels: 5,
  questionsPerLevel: 5,
  totalDurationSec: 300,
  passingScorePct: 50,
  maxHintsPerSession: 3,
  isPublished: true,
};

export default function QuizManager() {
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing]     = useState(null);
  const [form, setForm]           = useState(EMPTY_QUIZ);
  const [saving, setSaving]       = useState(false);

  // Lock page scroll while modal open
  useEffect(() => {
    document.body.style.overflow = modalOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [modalOpen]);

  const loadQuizzes = () => {
    setLoading(true);
    quizService.list()
      .then((data) => setQuizzes(data.quizzes))
      .catch(() => toast.error('Failed to load quizzes'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadQuizzes(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_QUIZ);
    setModalOpen(true);
  };

  const openEdit = (quiz) => {
    setEditing(quiz);
    setForm({
      language:           quiz.language,
      displayName:        quiz.displayName,
      description:        quiz.description || '',
      iconUrl:            quiz.iconUrl || '',
      totalLevels:        quiz.totalLevels,
      questionsPerLevel:  quiz.questionsPerLevel,
      totalDurationSec:   quiz.totalDurationSec,
      passingScorePct:    quiz.passingScorePct,
      maxHintsPerSession: quiz.maxHintsPerSession,
      isPublished:        quiz.isPublished,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setForm(EMPTY_QUIZ);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const v = type === 'checkbox' ? checked : type === 'number' ? Number(value) : value;
    setForm((f) => ({ ...f, [name]: v }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        // Language is locked on update
        const { language: _ignored, ...updates } = form;
        await adminService.updateQuiz(editing._id, updates);
        toast.success('Quiz updated');
      } else {
        await adminService.createQuiz(form);
        toast.success('Quiz created');
      }
      closeModal();
      loadQuizzes();
    } catch (err) {
      const status  = err.response?.status;
      const message = err.response?.data?.message;
      if (status === 409) toast.error('A quiz already exists for this language');
      else                toast.error(message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (quiz) => {
    if (!confirm(`Delete "${quiz.displayName}" quiz? This may unpublish it if questions exist.`)) return;
    try {
      const res = await adminService.deleteQuiz(quiz._id);
      toast.success(res.message || 'Quiz removed');
      loadQuizzes();
    } catch (err) {
      const message = err.response?.data?.message || 'Delete failed';
      toast.error(message);
    }
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.container}>
        <header className={styles.header}>
          <Link to="/admin" className={styles.back}><FiArrowLeft /> Dashboard</Link>
          <h1>Manage Quizzes</h1>
          <button className={`btn btn-primary ${styles.addBtn}`} onClick={openCreate}>
            <FiPlus /> New Quiz
          </button>
        </header>

        {loading ? (
          <p className={styles.muted}>Loading...</p>
        ) : quizzes.length === 0 ? (
          <p className={styles.muted}>No quizzes yet.</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Language</th>
                <th>Display Name</th>
                <th>Levels</th>
                <th>Q/Level</th>
                <th>Duration</th>
                <th>Published</th>
                <th>Questions</th>
                <th>Attempts</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {quizzes.map((q) => (
                <tr key={q._id}>
                  <td><code>{q.language}</code></td>
                  <td>{q.displayName}</td>
                  <td>{q.totalLevels}</td>
                  <td>{q.questionsPerLevel}</td>
                  <td>{Math.round(q.totalDurationSec / 60)}m</td>
                  <td>
                    <span className={q.isPublished ? styles.badgeOk : styles.badgeOff}>
                      {q.isPublished ? 'Yes' : 'No'}
                    </span>
                  </td>
                  <td>{q.totalQuestions || 0}</td>
                  <td>{q.totalAttempts  || 0}</td>
                  <td className={styles.actions}>
                    <button className={styles.iconBtn} onClick={() => openEdit(q)}  title="Edit"><FiEdit2 /></button>
                    <button className={styles.iconBtnDanger} onClick={() => handleDelete(q)} title="Delete"><FiTrash2 /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {modalOpen && (
          <div className={styles.modalBackdrop} onClick={closeModal} data-lenis-prevent>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()} data-lenis-prevent>
              <h2>{editing ? 'Edit Quiz' : 'New Quiz'}</h2>

              <form onSubmit={handleSave}>
                <div className={styles.formGrid}>
                  <div className={styles.field}>
                    <label>Language *</label>
                    <select
                      name="language"
                      value={form.language}
                      onChange={handleChange}
                      required
                      disabled={Boolean(editing)}
                      className="input"
                    >
                      <option value="">Select...</option>
                      {LANGUAGES.map((l) => (
                        <option key={l.key} value={l.key}>{l.label}</option>
                      ))}
                    </select>
                    {editing && <small className={styles.hint}>Language cannot be changed</small>}
                  </div>

                  <div className={styles.field}>
                    <label>Display Name *</label>
                    <input
                      name="displayName"
                      value={form.displayName}
                      onChange={handleChange}
                      required
                      maxLength={60}
                      className="input"
                    />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Description</label>
                    <textarea
                      name="description"
                      value={form.description}
                      onChange={handleChange}
                      rows={2}
                      maxLength={500}
                      className="input"
                    />
                  </div>

                  <div className={styles.fieldFull}>
                    <label>Icon URL</label>
                    <input
                      name="iconUrl"
                      value={form.iconUrl}
                      onChange={handleChange}
                      placeholder="/images/languages/python.png"
                      className="input"
                    />
                  </div>

                  <div className={styles.field}>
                    <label>Total Levels (1–20)</label>
                    <input type="number" name="totalLevels" min={1} max={20} value={form.totalLevels} onChange={handleChange} className="input" />
                  </div>

                  <div className={styles.field}>
                    <label>Questions per Level (1–50)</label>
                    <input type="number" name="questionsPerLevel" min={1} max={50} value={form.questionsPerLevel} onChange={handleChange} className="input" />
                  </div>

                  <div className={styles.field}>
                    <label>Total Duration (sec)</label>
                    <input type="number" name="totalDurationSec" min={30} max={3600} value={form.totalDurationSec} onChange={handleChange} className="input" />
                  </div>

                  <div className={styles.field}>
                    <label>Passing Score %</label>
                    <input type="number" name="passingScorePct" min={0} max={100} value={form.passingScorePct} onChange={handleChange} className="input" />
                  </div>

                  <div className={styles.field}>
                    <label>Max Hints/Session</label>
                    <input type="number" name="maxHintsPerSession" min={0} max={10} value={form.maxHintsPerSession} onChange={handleChange} className="input" />
                  </div>

                  <div className={styles.fieldFull}>
                    <label className={styles.checkboxRow}>
                      <input type="checkbox" name="isPublished" checked={form.isPublished} onChange={handleChange} />
                      <span>Published (visible to students)</span>
                    </label>
                  </div>
                </div>

                <div className={styles.modalActions}>
                  <button type="button" className="btn btn-outline" onClick={closeModal} disabled={saving}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : editing ? 'Update Quiz' : 'Create Quiz'}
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