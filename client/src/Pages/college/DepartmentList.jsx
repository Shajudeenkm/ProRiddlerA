// client/src/Pages/college/DepartmentList.jsx

import { useState, useEffect, useCallback } from 'react';
import { useNavigate }   from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiLayers, FiPlus, FiChevronRight,
  FiRefreshCw, FiUsers, FiBook,
  FiEdit2, FiAlertCircle,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useAuth }            from '@/store/AuthContext';
import { departmentService }  from '@/services/departmentService';
import { DEPARTMENT_TYPE_LABELS } from '@/utils/constants';
import ConfirmModal           from '@/Components/ConfirmModal/ConfirmModal';
import styles                 from './DepartmentList.module.scss';

/* ════════════════════════════════════════════════════
   DEPARTMENT CARD
════════════════════════════════════════════════════ */
function DepartmentCard({ dept, onEdit, index }) {
  const navigate = useNavigate();

  return (
    <motion.div
      className={styles.deptCard}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      onClick={() => navigate(`/college/departments/${dept._id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && navigate(`/college/departments/${dept._id}`)}
    >
      {/* Type badge */}
      <div className={styles.deptTypeBadge}>
        {DEPARTMENT_TYPE_LABELS[dept.type] || dept.type}
      </div>

      {/* Name */}
      <h3 className={styles.deptName}>{dept.name}</h3>

      {/* Code if set */}
      {dept.code && (
        <span className={styles.deptCode}><code>{dept.code}</code></span>
      )}

      {/* Description */}
      {dept.description && (
        <p className={styles.deptDesc}>{dept.description}</p>
      )}

      {/* HOD strip */}
      {dept.hodName && (
        <div className={styles.hodStrip}>
          <FiUsers size={12} />
          <span>HOD: {dept.hodName}</span>
          {dept.hodEmail && (
            <a
              href={`mailto:${dept.hodEmail}`}
              className={styles.hodEmail}
              onClick={e => e.stopPropagation()}
            >
              {dept.hodEmail}
            </a>
          )}
        </div>
      )}

      {/* Stats row */}
      <div className={styles.deptStats}>
        <span><FiBook size={12} /> {dept.totalPrograms} program{dept.totalPrograms !== 1 ? 's' : ''}</span>
      </div>

      {/* Footer */}
      <div className={styles.deptFooter}>
        <button
          className={styles.editBtn}
          onClick={e => { e.stopPropagation(); onEdit(dept); }}
          title="Edit department"
        >
          <FiEdit2 size={13} />
        </button>
        <span className={styles.viewLink}>
          View Programs <FiChevronRight size={13} />
        </span>
      </div>
    </motion.div>
  );
}

/* ════════════════════════════════════════════════════
   DEPARTMENT FORM MODAL (Create + Edit)
════════════════════════════════════════════════════ */
import { DEPARTMENT_TYPE_OPTIONS } from '@/utils/constants';

function DeptFormModal({ open, onClose, onSaved, editing, collegeId }) {
  const isEdit = Boolean(editing);

  const [form, setForm]   = useState({
    name: '', type: 'diploma', code: '',
    description: '', hodName: '', hodEmail: '',
  });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    if (isEdit) {
      setForm({
        name:        editing.name        || '',
        type:        editing.type        || 'diploma',
        code:        editing.code        || '',
        description: editing.description || '',
        hodName:     editing.hodName     || '',
        hodEmail:    editing.hodEmail    || '',
      });
    } else {
      setForm({ name: '', type: 'diploma', code: '', description: '', hodName: '', hodEmail: '' });
    }
    setErrors({});
  }, [open, isEdit, editing]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = e => { if (e.key === 'Escape' && !saving) onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, saving, onClose]);

  const set = field => e => {
    setForm(prev => ({ ...prev, [field]: e.target.value }));
    setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    if (!form.type)        errs.type = 'Type is required';
    if (form.hodEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.hodEmail)) {
      errs.hodEmail = 'Invalid email';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        college:     collegeId,
        name:        form.name.trim(),
        type:        form.type,
        code:        form.code.trim() || undefined,
        description: form.description.trim() || undefined,
        hodName:     form.hodName.trim() || undefined,
        hodEmail:    form.hodEmail.trim().toLowerCase() || undefined,
      };
      let result;
      if (isEdit) {
        result = await departmentService.update(editing._id, payload);
        toast.success('Department updated');
      } else {
        result = await departmentService.create(payload);
        toast.success('Department created');
      }
      onSaved(result.department || result);
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save';
      toast.error(msg);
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
          <h2>{isEdit ? 'Edit Department' : 'New Department'}</h2>
          <button onClick={onClose} disabled={saving} className={styles.modalClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {/* Name */}
          <div className={styles.formGroup}>
            <label>Name <span className={styles.req}>*</span></label>
            <input
              type="text"
              value={form.name}
              onChange={set('name')}
              placeholder="e.g. Diploma, Degree, B.Tech"
              disabled={saving}
              className={errors.name ? styles.inputError : ''}
            />
            {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
          </div>

          {/* Type — immutable after create */}
          <div className={styles.formRow2}>
            <div className={styles.formGroup}>
              <label>Type <span className={styles.req}>*</span></label>
              <select
                value={form.type}
                onChange={set('type')}
                disabled={saving || isEdit}
              >
                {DEPARTMENT_TYPE_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              {isEdit && (
                <span className={styles.fieldHint}>Type cannot be changed after creation</span>
              )}
            </div>

            <div className={styles.formGroup}>
              <label>Short Code</label>
              <input
                type="text"
                value={form.code}
                onChange={set('code')}
                placeholder="DIP, DEG, BTECH"
                maxLength={10}
                disabled={saving}
              />
            </div>
          </div>

          {/* Description */}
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

          {/* HOD */}
          <div className={styles.formRow2}>
            <div className={styles.formGroup}>
              <label>HOD Name</label>
              <input
                type="text"
                value={form.hodName}
                onChange={set('hodName')}
                placeholder="Head of Department name"
                disabled={saving}
              />
            </div>
            <div className={styles.formGroup}>
              <label>HOD Email</label>
              <input
                type="email"
                value={form.hodEmail}
                onChange={set('hodEmail')}
                placeholder="hod@college.edu"
                disabled={saving}
                className={errors.hodEmail ? styles.inputError : ''}
              />
              {errors.hodEmail && (
                <span className={styles.fieldError}>{errors.hodEmail}</span>
              )}
            </div>
          </div>

          <div className={styles.modalActions}>
            <button type="button" className={styles.cancelBtn} onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className={styles.saveBtn} disabled={saving}>
              {saving ? <><span className={styles.spinner} /> Saving…</> : isEdit ? 'Save Changes' : 'Create Department'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   MAIN PAGE
════════════════════════════════════════════════════ */
export default function DepartmentList() {
  const { user }     = useAuth();
  const navigate     = useNavigate();
  const collegeId    = user?.college;

  const [departments, setDepartments] = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [formOpen,    setFormOpen]    = useState(false);
  const [editing,     setEditing]     = useState(null);

  const load = useCallback(async () => {
    if (!collegeId) return;
    setLoading(true);
    try {
      const data = await departmentService.list({ college: collegeId, limit: 100 });
      setDepartments(data.departments || []);
    } catch {
      toast.error('Failed to load departments');
    } finally {
      setLoading(false);
    }
  }, [collegeId]);

  useEffect(() => { load(); }, [load]);

  if (!collegeId) {
    return (
      <div className={styles.page}>
        <div className={styles.noCollege}>
          <FiAlertCircle size={32} />
          <h2>No College Linked</h2>
          <p>You must be linked to a college to manage departments.</p>
        </div>
      </div>
    );
  }

  const handleSaved = dept => {
    if (editing) {
      setDepartments(prev => prev.map(d => d._id === dept._id ? dept : d));
    } else {
      setDepartments(prev => [dept, ...prev]);
    }
    setEditing(null);
  };

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* Header */}
        <div className={styles.pageHeader}>
          <div className={styles.headerLeft}>
            <div className={styles.headerIcon}><FiLayers /></div>
            <div>
              <h1 className={styles.title}>
                Academic <span>Structure</span>
              </h1>
              <p className={styles.subtitle}>
                Manage departments, programs, and batches
              </p>
            </div>
          </div>
          <div className={styles.headerActions}>
            <button className={styles.refreshBtn} onClick={load} title="Refresh">
              <FiRefreshCw size={14} />
            </button>
            <button
              className={styles.createBtn}
              onClick={() => { setEditing(null); setFormOpen(true); }}
            >
              <FiPlus size={15} /> New Department
            </button>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className={styles.loaderWrap}>
            <div className={styles.loaderSpinner} />
            <span>Loading departments…</span>
          </div>
        ) : departments.length === 0 ? (
          <div className={styles.emptyState}>
            <span>🏛️</span>
            <h3>No departments yet</h3>
            <p>Create your first department to start organizing programs and batches.</p>
            <button
              className={styles.createBtn}
              onClick={() => setFormOpen(true)}
            >
              <FiPlus size={14} /> Create First Department
            </button>
          </div>
        ) : (
          <div className={styles.deptGrid}>
            <AnimatePresence>
              {departments.map((dept, i) => (
                <DepartmentCard
                  key={dept._id}
                  dept={dept}
                  index={i}
                  onEdit={d => { setEditing(d); setFormOpen(true); }}
                />
              ))}
            </AnimatePresence>
          </div>
        )}

      </div>

      <AnimatePresence>
        {formOpen && (
          <DeptFormModal
            open={formOpen}
            onClose={() => { setFormOpen(false); setEditing(null); }}
            onSaved={handleSaved}
            editing={editing}
            collegeId={collegeId}
          />
        )}
      </AnimatePresence>
    </div>
  );
}