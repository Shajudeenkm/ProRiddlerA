// client/src/Pages/admin/AdminSubjects.jsx

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  FiPlus, FiEdit2, FiTrash2, FiCheck, FiX,
  FiSearch, FiFilter, FiGrid, FiCheckCircle,
  FiXCircle, FiClock, FiTag, FiBookOpen,
} from 'react-icons/fi';
import { subjectService } from '@/services/subjectService';
import { quizService }    from '@/services/quizService';
import {
  SUBJECT_CATEGORIES,
  SUBJECT_CATEGORY_LABELS,
  UI_LANGUAGES,
  SUBJECT_DIFFICULTY_LABELS,
  TARGET_ROLE_LABELS,
} from '@/utils/constants';
import ConfirmModal from '@/Components/ConfirmModal/ConfirmModal';
import PageLoader   from '@/Components/PageLoader/PageLoader';
import styles       from './AdminSubjects.module.scss';

const DIFFICULTIES = ['beginner', 'intermediate', 'advanced', 'mixed'];
const TARGET_ROLES = ['all', 'student', 'graduate', 'teacher'];

// ════════════════════════════════════════════════════
//  ADMIN SUBJECTS — full CRUD + approval queue
// ════════════════════════════════════════════════════
export default function AdminSubjects() {
  const [subjects,       setSubjects]       = useState([]);
  const [quizzes,        setQuizzes]        = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [statusFilter,   setStatusFilter]   = useState('all'); // 'all' | 'approved' | 'pending' | 'inactive'
  const [search,         setSearch]         = useState('');

  // Modals
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing,    setEditing]    = useState(null);  // null = create, object = edit
  const [confirm,    setConfirm]    = useState({ open: false, type: '', subject: null });

  // ── Load subjects + quizzes ────────────────────────────
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [subjResult, quizList] = await Promise.all([
        subjectService.listSubjects({ limit: 100 }),
        quizService.list(),
      ]);
      setSubjects(subjResult.subjects || []);
      setQuizzes(quizList.quizzes || quizList || []);
    } catch (err) {
      toast.error('Failed to load subjects');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── Filter logic ────────────────────────────────────────
  const filtered = subjects.filter((s) => {
    if (activeCategory !== 'all' && s.category !== activeCategory) return false;

    if (statusFilter === 'approved' && !s.isApproved) return false;
    if (statusFilter === 'pending'  &&  s.isApproved) return false;
    if (statusFilter === 'inactive' &&  s.isActive)   return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const match = s.name?.toLowerCase().includes(q)
                 || s.description?.toLowerCase().includes(q)
                 || s.tags?.some((t) => t.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });

  // ── Stats ───────────────────────────────────────────────
  const stats = {
    total:    subjects.length,
    approved: subjects.filter((s) => s.isApproved).length,
    pending:  subjects.filter((s) => !s.isApproved).length,
    withQuiz: subjects.filter((s) => s.linkedQuiz).length,
  };

  // ── Actions ─────────────────────────────────────────────
  const handleCreate = () => { setEditing(null); setEditorOpen(true); };
  const handleEdit   = (s) => { setEditing(s);   setEditorOpen(true); };

  const handleApprove = (subject) => {
    setConfirm({ open: true, type: 'approve', subject });
  };

  const handleReject = (subject) => {
    setConfirm({ open: true, type: 'reject', subject });
  };

  const handleDelete = (subject) => {
    setConfirm({ open: true, type: 'delete', subject });
  };

  const handleConfirm = async () => {
    const { type, subject } = confirm;
    try {
      if (type === 'approve') {
        await subjectService.approveSubject(subject._id, true);
        toast.success(`Approved: ${subject.name}`);
      } else if (type === 'reject') {
        await subjectService.approveSubject(subject._id, false);
        toast.success(`Rejected: ${subject.name}`);
      } else if (type === 'delete') {
        await subjectService.deleteSubject(subject._id);
        toast.success(`Deactivated: ${subject.name}`);
      }
      setConfirm({ open: false, type: '', subject: null });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    }
  };

  if (loading) return <PageLoader fullscreen label="Loading subjects…" />;

  return (
    <div className={styles.wrapper}>
      <div className={styles.container}>

        {/* ── Page header ─────────────────────────── */}
        <motion.div
          className={styles.pageHeader}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <div>
            <h1><FiGrid /> Subject Management</h1>
            <p>Manage quiz subjects, categories, and approval queue</p>
          </div>
          <button className={styles.createBtn} onClick={handleCreate}>
            <FiPlus /> New Subject
          </button>
        </motion.div>

        {/* ── Stats grid ──────────────────────────── */}
        <div className={styles.statsGrid}>
          <div className={`${styles.statCard} ${styles.stat_primary}`}>
            <span className={styles.statIcon}><FiGrid /></span>
            <div>
              <strong>{stats.total}</strong>
              <span>Total Subjects</span>
            </div>
          </div>
          <div className={`${styles.statCard} ${styles.stat_success}`}>
            <span className={styles.statIcon}><FiCheckCircle /></span>
            <div>
              <strong>{stats.approved}</strong>
              <span>Approved</span>
            </div>
          </div>
          <div className={`${styles.statCard} ${styles.stat_warning}`}>
            <span className={styles.statIcon}><FiClock /></span>
            <div>
              <strong>{stats.pending}</strong>
              <span>Pending Review</span>
            </div>
          </div>
          <div className={`${styles.statCard} ${styles.stat_info}`}>
            <span className={styles.statIcon}><FiBookOpen /></span>
            <div>
              <strong>{stats.withQuiz}</strong>
              <span>With Quizzes</span>
            </div>
          </div>
        </div>

        {/* ── Filters bar ─────────────────────────── */}
        <div className={styles.filtersBar}>
          <div className={styles.searchBox}>
            <FiSearch size={16} />
            <input
              type="text"
              placeholder="Search by name, description, tags…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className={styles.statusSelect}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="approved">Approved Only</option>
            <option value="pending">Pending Approval</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {/* ── Category tabs ───────────────────────── */}
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${activeCategory === 'all' ? styles.tabActive : ''}`}
            onClick={() => setActiveCategory('all')}
          >
            All ({subjects.length})
          </button>
          {SUBJECT_CATEGORIES.map((cat) => {
            const count = subjects.filter((s) => s.category === cat.value).length;
            return (
              <button
                key={cat.value}
                className={`${styles.tab} ${activeCategory === cat.value ? styles.tabActive : ''}`}
                onClick={() => setActiveCategory(cat.value)}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </div>

        {/* ── Subjects grid ───────────────────────── */}
        {filtered.length === 0 ? (
          <div className={styles.empty}>
            <FiGrid size={48} />
            <h3>No subjects match your filters</h3>
            <p>Try adjusting your search or category filter.</p>
          </div>
        ) : (
          <div className={styles.grid}>
            {filtered.map((subject, i) => (
              <motion.div
                key={subject._id}
                className={styles.card}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.03 }}
              >
                {/* Card top */}
                <div className={styles.cardTop}>
                  <span className={`${styles.categoryChip} ${styles[`cat_${subject.category}`]}`}>
                    {SUBJECT_CATEGORY_LABELS[subject.category]}
                  </span>
                  <div className={styles.cardBadges}>
                    {!subject.isApproved && (
                      <span className={styles.badgePending}>Pending</span>
                    )}
                    {!subject.isActive && (
                      <span className={styles.badgeInactive}>Inactive</span>
                    )}
                    {subject.uiLanguages?.length > 1 && (
                      <span className={styles.badgeBilingual}>EN / ML</span>
                    )}
                  </div>
                </div>

                {/* Card body */}
                <h3 className={styles.cardTitle}>{subject.name}</h3>
                {subject.description && (
                  <p className={styles.cardDesc}>{subject.description}</p>
                )}

                {/* Meta info */}
                <div className={styles.cardMeta}>
                  <span className={styles.metaItem}>
                    <strong>Difficulty:</strong> {SUBJECT_DIFFICULTY_LABELS[subject.difficulty]}
                  </span>
                  <span className={styles.metaItem}>
                    <strong>Quiz:</strong> {subject.linkedQuiz ? (
                      <span className={styles.metaLinked}>Linked ✓</span>
                    ) : (
                      <span className={styles.metaUnlinked}>Not linked</span>
                    )}
                  </span>
                </div>

                {/* Tags */}
                {subject.tags?.length > 0 && (
                  <div className={styles.tagList}>
                    {subject.tags.slice(0, 4).map((tag) => (
                      <span key={tag} className={styles.tag}>
                        <FiTag size={9} /> {tag}
                      </span>
                    ))}
                    {subject.tags.length > 4 && (
                      <span className={styles.tagMore}>+{subject.tags.length - 4}</span>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className={styles.cardActions}>
                  {!subject.isApproved ? (
                    <>
                      <button
                        className={styles.approveBtn}
                        onClick={() => handleApprove(subject)}
                        title="Approve"
                      >
                        <FiCheck size={14} /> Approve
                      </button>
                      <button
                        className={styles.rejectBtn}
                        onClick={() => handleReject(subject)}
                        title="Reject"
                      >
                        <FiX size={14} />
                      </button>
                    </>
                  ) : (
                    <button
                      className={styles.editBtn}
                      onClick={() => handleEdit(subject)}
                    >
                      <FiEdit2 size={13} /> Edit
                    </button>
                  )}
                  <button
                    className={styles.deleteBtn}
                    onClick={() => handleDelete(subject)}
                    title="Deactivate"
                  >
                    <FiTrash2 size={14} />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* ── Editor Modal ────────────────────────────── */}
      {editorOpen && (
        <SubjectEditor
          subject={editing}
          quizzes={quizzes}
          onClose={() => { setEditorOpen(false); setEditing(null); }}
          onSave={() => { setEditorOpen(false); setEditing(null); load(); }}
        />
      )}

      {/* ── Confirm Modal ───────────────────────────── */}
      <ConfirmModal
        isOpen={confirm.open}
        variant={confirm.type === 'delete' || confirm.type === 'reject' ? 'danger' : 'info'}
        title={
          confirm.type === 'approve' ? `Approve "${confirm.subject?.name}"?` :
          confirm.type === 'reject'  ? `Reject "${confirm.subject?.name}"?`  :
          `Deactivate "${confirm.subject?.name}"?`
        }
        message={
          confirm.type === 'approve' ? 'This subject will become visible to all users.' :
          confirm.type === 'reject'  ? 'This subject will be deactivated and hidden from users.' :
          'This subject will be deactivated. You can reactivate it later from the inactive filter.'
        }
        confirmText={
          confirm.type === 'approve' ? 'Approve' :
          confirm.type === 'reject'  ? 'Reject'  : 'Deactivate'
        }
        cancelText="Cancel"
        onConfirm={handleConfirm}
        onCancel={() => setConfirm({ open: false, type: '', subject: null })}
      />
    </div>
  );
}

// ════════════════════════════════════════════════════
//  SUBJECT EDITOR — modal for create/edit
// ════════════════════════════════════════════════════
function SubjectEditor({ subject, quizzes, onClose, onSave }) {
  const isEdit = Boolean(subject);

  const [form, setForm] = useState({
    name:        subject?.name        || '',
    description: subject?.description || '',
    category:    subject?.category    || 'programming',
    iconUrl:     subject?.iconUrl     || '/images/languages/default.png',
    difficulty:  subject?.difficulty  || 'mixed',
    uiLanguages: subject?.uiLanguages || ['en'],
    linkedQuiz:  subject?.linkedQuiz?._id || subject?.linkedQuiz || '',
    targetRoles: subject?.targetRoles || ['all'],
    tags:        subject?.tags        || [],
    sortOrder:   subject?.sortOrder   ?? 99,
    isActive:    subject?.isActive    ?? true,
  });

  const [tagInput, setTagInput] = useState('');
  const [saving,   setSaving]   = useState(false);

  // Body lock + escape
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape' && !saving) onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [saving, onClose]);

  // Field updater
  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  // Language toggle
  const toggleLang = (lang) => {
    const next = form.uiLanguages.includes(lang)
      ? form.uiLanguages.filter((l) => l !== lang)
      : [...form.uiLanguages, lang];
    if (next.length === 0) return; // must have at least one
    update('uiLanguages', next);
  };

  // Role toggle
  const toggleRole = (role) => {
    const next = form.targetRoles.includes(role)
      ? form.targetRoles.filter((r) => r !== role)
      : [...form.targetRoles, role];
    if (next.length === 0) return;
    update('targetRoles', next);
  };

  // Tag handlers
  const addTag = () => {
    const t = tagInput.trim().toLowerCase();
    if (!t || form.tags.includes(t)) return;
    if (form.tags.length >= 20) { toast.error('Max 20 tags'); return; }
    update('tags', [...form.tags, t]);
    setTagInput('');
  };

  const removeTag = (tag) => update('tags', form.tags.filter((t) => t !== tag));

  // Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    if (form.name.trim().length < 2) { toast.error('Name must be at least 2 characters'); return; }

    setSaving(true);
    try {
      const payload = {
        ...form,
        name:       form.name.trim(),
        linkedQuiz: form.linkedQuiz || null,
      };

      if (isEdit) {
        await subjectService.updateSubject(subject._id, payload);
        toast.success('Subject updated');
      } else {
        await subjectService.createSubject(payload);
        toast.success('Subject created');
      }
      onSave();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={styles.modalBackdrop}
      data-lenis-prevent
      onClick={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
    >
      <div className={styles.modal} data-lenis-prevent>
        <div className={styles.modalHeader}>
          <h2>{isEdit ? 'Edit Subject' : 'Create New Subject'}</h2>
          <button className={styles.modalClose} onClick={onClose} disabled={saving}>
            <FiX size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {/* Name */}
          <div className={styles.field}>
            <label>Subject Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="e.g. PSC Kerala, DSA Interview Prep"
              maxLength={100}
              disabled={saving}
              required
            />
          </div>

          {/* Description */}
          <div className={styles.field}>
            <label>Description</label>
            <textarea
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              placeholder="Brief description shown on the subject card"
              maxLength={500}
              rows={3}
              disabled={saving}
            />
            <small>{form.description.length} / 500</small>
          </div>

          <div className={styles.row}>
            {/* Category */}
            <div className={styles.field}>
              <label>Category *</label>
              <select
                value={form.category}
                onChange={(e) => update('category', e.target.value)}
                disabled={saving}
              >
                {SUBJECT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>

            {/* Difficulty */}
            <div className={styles.field}>
              <label>Difficulty</label>
              <select
                value={form.difficulty}
                onChange={(e) => update('difficulty', e.target.value)}
                disabled={saving}
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>{SUBJECT_DIFFICULTY_LABELS[d]}</option>
                ))}
              </select>
            </div>
          </div>

          {/* UI Languages */}
          <div className={styles.field}>
            <label>Available Languages *</label>
            <div className={styles.chipGroup}>
              {UI_LANGUAGES.map((lang) => (
                <button
                  key={lang.value}
                  type="button"
                  className={`${styles.chip} ${form.uiLanguages.includes(lang.value) ? styles.chipActive : ''}`}
                  onClick={() => toggleLang(lang.value)}
                  disabled={saving}
                >
                  {lang.flag} {lang.label}
                </button>
              ))}
            </div>
            <small>Bilingual subjects show a language picker before the quiz</small>
          </div>

          {/* Linked Quiz */}
          <div className={styles.field}>
            <label>Linked Quiz</label>
            <select
              value={form.linkedQuiz}
              onChange={(e) => update('linkedQuiz', e.target.value)}
              disabled={saving}
            >
              <option value="">— No quiz yet (Coming Soon)</option>
              {quizzes.map((q) => (
                <option key={q._id} value={q._id}>
                  {q.displayName || q.language} ({q.totalLevels || 5} levels)
                </option>
              ))}
            </select>
            <small>Link to an existing Quiz, or leave empty to show "Coming Soon"</small>
          </div>

          {/* Target Roles */}
          <div className={styles.field}>
            <label>Recommended For</label>
            <div className={styles.chipGroup}>
              {TARGET_ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  className={`${styles.chip} ${form.targetRoles.includes(role) ? styles.chipActive : ''}`}
                  onClick={() => toggleRole(role)}
                  disabled={saving}
                >
                  {TARGET_ROLE_LABELS[role]}
                </button>
              ))}
            </div>
          </div>

          {/* Tags */}
          <div className={styles.field}>
            <label>Tags</label>
            <div className={styles.tagInput}>
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); addTag(); }
                }}
                placeholder="Type and press Enter"
                maxLength={40}
                disabled={saving}
              />
              <button type="button" onClick={addTag} disabled={saving}>Add</button>
            </div>
            {form.tags.length > 0 && (
              <div className={styles.tagsDisplay}>
                {form.tags.map((tag) => (
                  <span key={tag} className={styles.tagPill}>
                    {tag}
                    <button type="button" onClick={() => removeTag(tag)}>
                      <FiX size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className={styles.row}>
            {/* Sort order */}
            <div className={styles.field}>
              <label>Sort Order</label>
              <input
                type="number"
                value={form.sortOrder}
                onChange={(e) => update('sortOrder', parseInt(e.target.value, 10) || 99)}
                min={0}
                max={999}
                disabled={saving}
              />
              <small>Lower numbers appear first</small>
            </div>

            {/* Active toggle */}
            <div className={styles.field}>
              <label>Status</label>
              <label className={styles.toggleRow}>
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => update('isActive', e.target.checked)}
                  disabled={saving}
                />
                <span>Active (visible to users)</span>
              </label>
            </div>
          </div>

          {/* Actions */}
          <div className={styles.formActions}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.submitBtn}
              disabled={saving}
            >
              {saving ? 'Saving…' : (isEdit ? 'Save Changes' : 'Create Subject')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}