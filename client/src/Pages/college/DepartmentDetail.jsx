// client/src/Pages/college/DepartmentDetail.jsx

import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft, FiPlus, FiChevronRight,
  FiRefreshCw, FiBook, FiClock, FiUsers,
  FiEdit2,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { departmentService } from '@/services/departmentService';
import { programService }    from '@/services/programService';
import { DEPARTMENT_TYPE_LABELS } from '@/utils/constants';
import styles from './DepartmentDetail.module.scss';

/* ════════════════════════════════════════════════════
   PROGRAM FORM MODAL
════════════════════════════════════════════════════ */
function ProgramFormModal({ open, onClose, onSaved, editing, department }) {
  const isEdit = Boolean(editing);
  const [form, setForm] = useState({
    name: '', code: '', description: '',
    durationYears: 3, totalSemesters: 6,
  });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    if (isEdit) {
      setForm({
        name:           editing.name           || '',
        code:           editing.code           || '',
        description:    editing.description    || '',
        durationYears:  editing.durationYears  || 3,
        totalSemesters: editing.totalSemesters || 6,
      });
    } else {
      setForm({ name: '', code: '', description: '', durationYears: 3, totalSemesters: 6 });
    }
    setErrors({});
  }, [open, isEdit, editing]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const h = e => { if (e.key === 'Escape' && !saving) onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [open, saving, onClose]);

  const set = f => e => {
    const val = e.target.type === 'number' ? Number(e.target.value) : e.target.value;
    setForm(prev => ({
      ...prev,
      [f]: val,
      // Auto-calc totalSemesters when durationYears changes (unless editing)
      ...(f === 'durationYears' && !isEdit
        ? { totalSemesters: Number(e.target.value) * 2 }
        : {}),
    }));
    setErrors(prev => ({ ...prev, [f]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim())       errs.name           = 'Name is required';
    if (!form.durationYears)     errs.durationYears  = 'Duration required';
    if (!form.totalSemesters)    errs.totalSemesters = 'Semesters required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        department:     department._id,
        college:        department.college?._id || department.college,
        name:           form.name.trim(),
        code:           form.code.trim() || undefined,
        description:    form.description.trim() || undefined,
        durationYears:  form.durationYears,
        totalSemesters: form.totalSemesters,
      };
      let result;
      if (isEdit) {
        result = await programService.update(editing._id, payload);
        toast.success('Program updated');
      } else {
        result = await programService.create(payload);
        toast.success('Program created');
      }
      onSaved(result.program || result);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className={styles.backdrop}
      data-lenis-prevent
      onClick={e => { if (e.target === e.currentTarget && !saving) onClose(); }}
    >
      <motion.div
        className={styles.formModal}
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        data-lenis-prevent
      >
        <div className={styles.modalHeader}>
          <h2>{isEdit ? 'Edit Program' : 'New Program'}</h2>
          <button onClick={onClose} disabled={saving} className={styles.modalClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formGroup}>
            <label>Program Name <span className={styles.req}>*</span></label>
            <input
              type="text"
              value={form.name}
              onChange={set('name')}
              placeholder="e.g. Computer Hardware Engineering"
              disabled={saving}
              className={errors.name ? styles.inputError : ''}
            />
            {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
          </div>

          <div className={styles.formRow2}>
            <div className={styles.formGroup}>
              <label>Short Code</label>
              <input
                type="text"
                value={form.code}
                onChange={set('code')}
                placeholder="CHE, BCA, EL"
                maxLength={10}
                disabled={saving}
              />
            </div>
            <div className={styles.formGroup}>
              <label>Duration (Years) <span className={styles.req}>*</span></label>
              <select value={form.durationYears} onChange={set('durationYears')} disabled={saving}>
                {[1,2,3,4,5,6,7].map(y => (
                  <option key={y} value={y}>{y} year{y !== 1 ? 's' : ''}</option>
                ))}
              </select>
            </div>
          </div>

          <div className={styles.formRow2}>
            <div className={styles.formGroup}>
              <label>Total Semesters <span className={styles.req}>*</span></label>
              <input
                type="number"
                value={form.totalSemesters}
                onChange={set('totalSemesters')}
                min={1} max={14}
                disabled={saving}
              />
              <span className={styles.fieldHint}>
                Kerala pattern: {form.durationYears} years × 2 = {form.durationYears * 2} semesters
              </span>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label>Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={set('description')}
              placeholder="Brief description (optional)"
              maxLength={500}
              disabled={saving}
            />
          </div>

          <div className={styles.modalActions}>
            <button type="button" className={styles.cancelBtn} onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className={styles.saveBtn} disabled={saving}>
              {saving
                ? <><span className={styles.spinner} /> Saving…</>
                : isEdit ? 'Save Changes' : 'Create Program'
              }
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   PROGRAM CARD
════════════════════════════════════════════════════ */
function ProgramCard({ program, onEdit, index }) {
  const navigate = useNavigate();

  return (
    <motion.div
      className={styles.programCard}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      onClick={() => navigate(`/college/programs/${program._id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && navigate(`/college/programs/${program._id}`)}
    >
      <div className={styles.programLeft}>
        <div className={styles.programAvatar}>
          {(program.code || program.name).slice(0, 2).toUpperCase()}
        </div>
        <div className={styles.programInfo}>
          <h3 className={styles.programName}>{program.name}</h3>
          <div className={styles.programMeta}>
            {program.code && <code>{program.code}</code>}
            <span><FiClock size={11} /> {program.durationYears}yr / {program.totalSemesters} sem</span>
            <span><FiUsers size={11} /> {program.totalBatches} batch{program.totalBatches !== 1 ? 'es' : ''}</span>
          </div>
          {program.description && (
            <p className={styles.programDesc}>{program.description}</p>
          )}
        </div>
      </div>

      <div className={styles.programActions}>
        <button
          className={styles.editBtn}
          onClick={e => { e.stopPropagation(); onEdit(program); }}
          title="Edit program"
        >
          <FiEdit2 size={13} />
        </button>
        <span className={styles.viewLink}>
          Batches <FiChevronRight size={13} />
        </span>
      </div>
    </motion.div>
  );
}

/* ════════════════════════════════════════════════════
   MAIN PAGE
════════════════════════════════════════════════════ */
export default function DepartmentDetail() {
  const { id }   = useParams();
  const navigate = useNavigate();

  const [department, setDepartment] = useState(null);
  const [programs,   setPrograms]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [formOpen,   setFormOpen]   = useState(false);
  const [editing,    setEditing]    = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [deptData, progData] = await Promise.all([
        departmentService.get(id),
        departmentService.getPrograms(id),
      ]);
      setDepartment(deptData.department);
      setPrograms(progData.programs || []);
    } catch {
      toast.error('Failed to load department');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const handleSaved = prog => {
    if (editing) {
      setPrograms(prev => prev.map(p => p._id === prog._id ? prog : p));
    } else {
      setPrograms(prev => [prog, ...prev]);
      setDepartment(prev => prev
        ? { ...prev, totalPrograms: (prev.totalPrograms || 0) + 1 }
        : prev
      );
    }
    setEditing(null);
  };

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loaderWrap}>
          <div className={styles.loaderSpinner} />
          <span>Loading…</span>
        </div>
      </div>
    );
  }

  if (!department) {
    return (
      <div className={styles.page}>
        <div className={styles.emptyState}>
          <span>❌</span>
          <h3>Department not found</h3>
          <button className={styles.backBtn} onClick={() => navigate('/college/departments')}>
            <FiArrowLeft size={14} /> Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* Back + Header */}
        <button className={styles.backBtn} onClick={() => navigate('/college/departments')}>
          <FiArrowLeft size={14} /> Departments
        </button>

        <div className={styles.deptHeader}>
          <div className={styles.deptHeaderLeft}>
            <span className={styles.typeBadge}>
              {DEPARTMENT_TYPE_LABELS[department.type] || department.type}
            </span>
            <h1 className={styles.deptTitle}>{department.name}</h1>
            {department.code && <code className={styles.deptCode}>{department.code}</code>}
            {department.hodName && (
              <div className={styles.hodInfo}>
                <FiUsers size={13} />
                HOD: <strong>{department.hodName}</strong>
                {department.hodEmail && (
                  <a href={`mailto:${department.hodEmail}`} className={styles.hodEmailLink}>
                    {department.hodEmail}
                  </a>
                )}
              </div>
            )}
          </div>
          <div className={styles.deptHeaderActions}>
            <button className={styles.refreshBtn} onClick={load}>
              <FiRefreshCw size={14} />
            </button>
            <button
              className={styles.createBtn}
              onClick={() => { setEditing(null); setFormOpen(true); }}
            >
              <FiPlus size={14} /> New Program
            </button>
          </div>
        </div>

        {/* Stats strip */}
        <div className={styles.statsStrip}>
          <div className={styles.statItem}>
            <FiBook size={14} />
            <span><strong>{programs.length}</strong> Programs</span>
          </div>
          <div className={styles.statItem}>
            <FiUsers size={14} />
            <span>
              <strong>
                {programs.reduce((acc, p) => acc + (p.totalBatches || 0), 0)}
              </strong> Total Batches
            </span>
          </div>
        </div>

        {/* Programs list */}
        {programs.length === 0 ? (
          <div className={styles.emptyState}>
            <span>📚</span>
            <h3>No programs yet</h3>
            <p>Add the first program to this department.</p>
            <button
              className={styles.createBtn}
              onClick={() => setFormOpen(true)}
            >
              <FiPlus size={14} /> Create Program
            </button>
          </div>
        ) : (
          <div className={styles.programsList}>
            <AnimatePresence>
              {programs.map((prog, i) => (
                <ProgramCard
                  key={prog._id}
                  program={prog}
                  index={i}
                  onEdit={p => { setEditing(p); setFormOpen(true); }}
                />
              ))}
            </AnimatePresence>
          </div>
        )}

      </div>

      <AnimatePresence>
        {formOpen && (
          <ProgramFormModal
            open={formOpen}
            onClose={() => { setFormOpen(false); setEditing(null); }}
            onSaved={handleSaved}
            editing={editing}
            department={department}
          />
        )}
      </AnimatePresence>
    </div>
  );
}