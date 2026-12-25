// client/src/Pages/college/BatchDetail.jsx

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft, FiUsers, FiRefreshCw,
  FiChevronUp, FiChevronDown, FiAlertCircle,
  FiCheck, FiX, FiSearch, FiEdit2,
  FiTrash2, FiClock, FiExternalLink,
  FiCheckCircle,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useAuth }        from '@/store/AuthContext';
import { batchService }   from '@/services/batchService';
import { teacherService } from '@/services/teacherService';
import ConfirmModal       from '@/Components/ConfirmModal/ConfirmModal';
import styles             from './BatchDetail.module.scss';

/* ════════════════════════════════════════════════════
   HELPERS
════════════════════════════════════════════════════ */
function timeAgo(date) {
  if (!date) return '—';
  const diff  = Date.now() - new Date(date).getTime();
  const days  = Math.floor(diff / 86400000);
  if (days < 1)  return 'today';
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

/* ════════════════════════════════════════════════════
   PROMOTE MODAL
════════════════════════════════════════════════════ */
function PromoteModal({ open, onClose, onConfirm, batch, promoting }) {
  const nextSem = (batch?.currentSemester || 1) + 1;

  const [form, setForm] = useState({
    newClassName: '',
    copyStudents: true,
    archiveOld:   true,
  });

  useEffect(() => {
    if (open) setForm({ newClassName: '', copyStudents: true, archiveOld: true });
  }, [open]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const h = e => { if (e.key === 'Escape' && !promoting) onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [open, promoting, onClose]);

  if (!open) return null;

  return (
    <div
      className={styles.backdrop}
      data-lenis-prevent
      onClick={e => { if (e.target === e.currentTarget && !promoting) onClose(); }}
    >
      <motion.div
        className={styles.formModal}
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        data-lenis-prevent
      >
        <div className={styles.modalHeader}>
          <h2>Promote to S{nextSem}</h2>
          <button onClick={onClose} disabled={promoting} className={styles.modalClose}>✕</button>
        </div>

        <div className={styles.promoteInfo}>
          <FiChevronUp size={16} style={{ color: 'var(--color-success)' }} />
          <span>
            Current: <strong>S{batch?.currentSemester}</strong>
            {' → '}
            New: <strong>S{nextSem}</strong>
            {' · Year '}
            <strong>{Math.ceil(nextSem / 2)}</strong>
          </span>
        </div>

        <div className={styles.form}>
          {/* New class name */}
          <div className={styles.formGroup}>
            <label>New Class Name (optional)</label>
            <input
              type="text"
              value={form.newClassName}
              onChange={e => setForm(p => ({ ...p, newClassName: e.target.value }))}
              placeholder={`Auto: ${batch?.program?.code || 'Class'} ${batch?.intakeYear} S${nextSem}`}
              disabled={promoting}
              maxLength={100}
            />
          </div>

          {/* Toggles */}
          <div className={styles.toggleGroup}>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={form.copyStudents}
                onChange={e => setForm(p => ({ ...p, copyStudents: e.target.checked }))}
                disabled={promoting}
              />
              <div>
                <span className={styles.checkLabel}>Copy students to new class</span>
                <span className={styles.checkSub}>
                  All active students will be added to S{nextSem} class
                </span>
              </div>
            </label>

            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={form.archiveOld}
                onChange={e => setForm(p => ({ ...p, archiveOld: e.target.checked }))}
                disabled={promoting}
              />
              <div>
                <span className={styles.checkLabel}>Archive current S{batch?.currentSemester} class</span>
                <span className={styles.checkSub}>
                  Old class will be archived (can be restored)
                </span>
              </div>
            </label>
          </div>

          <div className={styles.modalActions}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={onClose}
              disabled={promoting}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.promoteBtn}
              onClick={() => onConfirm(form)}
              disabled={promoting}
            >
              {promoting
                ? <><span className={styles.spinner} /> Promoting…</>
                : <><FiChevronUp size={13} /> Promote to S{nextSem}</>
              }
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   DEMOTE REQUEST MODAL (teacher only)
════════════════════════════════════════════════════ */
function DemoteRequestModal({ open, onClose, onSubmit, batch, submitting }) {
  const [form, setForm] = useState({ reason: '', targetSemester: 1 });
  const [errors, setErrors] = useState({});

  const minTarget = 1;
  const maxTarget = (batch?.currentSemester || 2) - 1;

  useEffect(() => {
    if (open) {
      setForm({ reason: '', targetSemester: maxTarget || 1 });
      setErrors({});
    }
  }, [open, maxTarget]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const h = e => { if (e.key === 'Escape' && !submitting) onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [open, submitting, onClose]);

  const validate = () => {
    const errs = {};
    if (!form.reason.trim() || form.reason.trim().length < 10) {
      errs.reason = 'Please provide a detailed reason (min 10 chars)';
    }
    if (!form.targetSemester || form.targetSemester < minTarget || form.targetSemester > maxTarget) {
      errs.targetSemester = `Must be between S${minTarget} and S${maxTarget}`;
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    onSubmit({
      classGroupId:   batch?.currentClassGroup?._id || batch?.currentClassGroup,
      reason:         form.reason.trim(),
      targetSemester: form.targetSemester,
    });
  };

  if (!open) return null;

  return (
    <div
      className={styles.backdrop}
      data-lenis-prevent
      onClick={e => { if (e.target === e.currentTarget && !submitting) onClose(); }}
    >
      <motion.div
        className={styles.formModal}
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        data-lenis-prevent
      >
        <div className={styles.modalHeader}>
          <h2>Request De-promote</h2>
          <button onClick={onClose} disabled={submitting} className={styles.modalClose}>✕</button>
        </div>

        <div className={styles.demoteWarning}>
          <FiAlertCircle size={15} />
          <span>
            This is a <strong>request</strong> — a college admin must approve it.
            Current semester: <strong>S{batch?.currentSemester}</strong>
          </span>
        </div>

        <div className={styles.form}>
          <div className={styles.formGroup}>
            <label>Target Semester (go back to) <span className={styles.req}>*</span></label>
            <select
              value={form.targetSemester}
              onChange={e => setForm(p => ({ ...p, targetSemester: Number(e.target.value) }))}
              disabled={submitting}
              className={errors.targetSemester ? styles.inputError : ''}
            >
              {Array.from({ length: maxTarget }, (_, i) => i + 1).map(s => (
                <option key={s} value={s}>S{s}</option>
              ))}
            </select>
            {errors.targetSemester && (
              <span className={styles.fieldError}>{errors.targetSemester}</span>
            )}
          </div>

          <div className={styles.formGroup}>
            <label>Reason <span className={styles.req}>*</span></label>
            <textarea
              rows={4}
              value={form.reason}
              onChange={e => setForm(p => ({ ...p, reason: e.target.value }))}
              placeholder="Explain why the semester should be rolled back. Be specific."
              maxLength={500}
              disabled={submitting}
              className={errors.reason ? styles.inputError : ''}
            />
            <span className={styles.charCount}>{form.reason.length}/500</span>
            {errors.reason && (
              <span className={styles.fieldError}>{errors.reason}</span>
            )}
          </div>

          <div className={styles.modalActions}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.demoteReqBtn}
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting
                ? <><span className={styles.spinner} /> Submitting…</>
                : <><FiChevronDown size={13} /> Submit Request</>
              }
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   EDIT STUDENT MODAL (roll + register number)
════════════════════════════════════════════════════ */
function EditStudentModal({ open, onClose, onSave, student, saving }) {
  const [form, setForm] = useState({ rollNumber: '', registerNumber: '' });

  useEffect(() => {
    if (open && student) {
      setForm({
        rollNumber:     student.rollNumber     || '',
        registerNumber: student.registerNumber || '',
      });
    }
  }, [open, student]);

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

  if (!open || !student) return null;

  return (
    <div
      className={styles.backdrop}
      data-lenis-prevent
      onClick={e => { if (e.target === e.currentTarget && !saving) onClose(); }}
    >
      <motion.div
        className={`${styles.formModal} ${styles.formModalSm}`}
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        data-lenis-prevent
      >
        <div className={styles.modalHeader}>
          <h2>Edit Student — {student.student?.name}</h2>
          <button onClick={onClose} disabled={saving} className={styles.modalClose}>✕</button>
        </div>

        <div className={styles.form}>
          <div className={styles.formRow2}>
            <div className={styles.formGroup}>
              <label>Roll Number</label>
              <input
                type="text"
                value={form.rollNumber}
                onChange={e => setForm(p => ({ ...p, rollNumber: e.target.value }))}
                placeholder="e.g. 01, 02, 101"
                maxLength={20}
                disabled={saving}
              />
            </div>
            <div className={styles.formGroup}>
              <label>Register Number</label>
              <input
                type="text"
                value={form.registerNumber}
                onChange={e => setForm(p => ({ ...p, registerNumber: e.target.value }))}
                placeholder="Official reg. number"
                maxLength={30}
                disabled={saving}
              />
            </div>
          </div>

          <div className={styles.modalActions}>
            <button type="button" className={styles.cancelBtn} onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button
              type="button"
              className={styles.saveBtn}
              onClick={() => onSave(student, form)}
              disabled={saving}
            >
              {saving
                ? <><span className={styles.spinner} /> Saving…</>
                : <><FiCheck size={13} /> Save</>
              }
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   ADD STUDENTS MODAL
════════════════════════════════════════════════════ */
function AddStudentsModal({ open, onClose, onAdd, batchId, adding }) {
  const [search,   setSearch]   = useState('');
  const [results,  setResults]  = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [selected, setSelected] = useState([]);
  const timerRef = useRef(null);

  useEffect(() => {
    if (open) { setSearch(''); setResults([]); setSelected([]); }
  }, [open]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  useEffect(() => {
    if (!open || search.trim().length < 2) { setResults([]); return; }
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await teacherService.getStudents({
          status: 'active',
          search: search.trim(),
          limit:  30,
        });
        setResults(data?.relationships || []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timerRef.current);
  }, [search, open]);

  useEffect(() => {
    if (!open) return;
    const h = e => { if (e.key === 'Escape' && !adding) onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [open, adding, onClose]);

  const toggle = student => {
    setSelected(prev =>
      prev.some(s => s._id === student._id)
        ? prev.filter(s => s._id !== student._id)
        : [...prev, student]
    );
  };

  if (!open) return null;

  return (
    <div
      className={styles.backdrop}
      data-lenis-prevent
      onClick={e => { if (e.target === e.currentTarget && !adding) onClose(); }}
    >
      <motion.div
        className={`${styles.formModal} ${styles.formModalLg}`}
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        data-lenis-prevent
      >
        <div className={styles.modalHeader}>
          <h2>Add Students</h2>
          <button onClick={onClose} disabled={adding} className={styles.modalClose}>✕</button>
        </div>

        <div className={styles.modalSearch}>
          <FiSearch size={14} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search approved students (2+ chars)…"
            autoFocus
          />
          {selected.length > 0 && (
            <span className={styles.selectedCount}>{selected.length} selected</span>
          )}
        </div>

        <div className={styles.modalResults}>
          {search.trim().length < 2 ? (
            <p className={styles.modalHint}>Start typing to search students…</p>
          ) : loading ? (
            <div className={styles.loaderRow}>
              <div className={styles.miniSpinner} />
              <span>Searching…</span>
            </div>
          ) : results.length === 0 ? (
            <p className={styles.modalHint}>No students found</p>
          ) : (
            results.map(rel => {
              const student = rel.student;
              const isPicked = selected.some(s => s._id === student._id);
              return (
                <button
                  key={student._id}
                  className={`${styles.studentResultRow} ${isPicked ? styles.studentPicked : ''}`}
                  onClick={() => toggle(student)}
                >
                  <div className={`${styles.pickCheck} ${isPicked ? styles.pickChecked : ''}`}>
                    {isPicked && <FiCheck size={11} />}
                  </div>
                  <div className={styles.studentResultAvatar}>
                    {student.avatarUrl
                      ? <img src={student.avatarUrl} alt={student.name} />
                      : student.name?.charAt(0).toUpperCase()
                    }
                  </div>
                  <div className={styles.studentResultInfo}>
                    <strong>{student.name}</strong>
                    <span>{student.email}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className={styles.modalActions}>
          <button type="button" className={styles.cancelBtn} onClick={onClose} disabled={adding}>
            Cancel
          </button>
          <button
            type="button"
            className={styles.saveBtn}
            onClick={() => onAdd(selected.map(s => s._id))}
            disabled={adding || selected.length === 0}
          >
            {adding
              ? <><span className={styles.spinner} /> Adding…</>
              : <><FiCheck size={13} /> Add {selected.length} Student{selected.length !== 1 ? 's' : ''}</>
            }
          </button>
        </div>
      </motion.div>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   MAIN PAGE
════════════════════════════════════════════════════ */
export default function BatchDetail() {
  const { id }   = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [batch,        setBatch]        = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [activeTab,    setActiveTab]    = useState('students'); // students | demote

  // Student table state
  const [studentFilter, setStudentFilter] = useState('');

  // Modals
  const [promoteOpen,      setPromoteOpen]      = useState(false);
  const [demoteReqOpen,    setDemoteReqOpen]    = useState(false);
  const [addStudentsOpen,  setAddStudentsOpen]  = useState(false);
  const [editStudent,      setEditStudent]      = useState(null);
  const [removeTarget,     setRemoveTarget]     = useState(null);

  // Action states
  const [promoting,    setPromoting]    = useState(false);
  const [submittingDemote, setSubmittingDemote] = useState(false);
  const [addingStudents,   setAddingStudents]   = useState(false);
  const [savingStudent,    setSavingStudent]    = useState(false);
  const [removingStudent,  setRemovingStudent]  = useState(false);

  const isTeacher = user?.role === 'teacher';
  const isAdmin   = user?.role === 'admin';
  const isCollege = user?.role === 'college';

  // Can promote directly (teacher + college admin + admin)
  const canPromote = isTeacher || isAdmin || isCollege;
  // Can de-promote directly (only college admin + admin)
  const canDemoteDirect = isAdmin || isCollege;
  // Can submit de-promote request (teacher only)
  const canDemoteRequest = isTeacher;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await batchService.get(id);
      setBatch(data.batch);
    } catch {
      toast.error('Failed to load batch');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  /* ── Promote ─────────────────────────────────────── */
  const handlePromote = async (form) => {
    setPromoting(true);
    try {
      const data = await batchService.promote(id, form);
      toast.success(`Promoted to S${data.batch?.currentSemester}`);
      setPromoteOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Promote failed');
    } finally {
      setPromoting(false);
    }
  };

  /* ── Demote request ──────────────────────────────── */
  const handleDemoteRequest = async (payload) => {
    setSubmittingDemote(true);
    try {
      await batchService.createDemoteRequest(id, payload);
      toast.success('De-promote request submitted to college admin');
      setDemoteReqOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit request');
    } finally {
      setSubmittingDemote(false);
    }
  };

  /* ── Resolve demote request (college admin) ──────── */
  const handleResolveDemote = async (reqId, action) => {
    try {
      await batchService.resolveDemoteRequest(id, reqId, { action });
      toast.success(`Request ${action === 'approve' ? 'approved' : 'rejected'}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    }
  };

  /* ── Add students ────────────────────────────────── */
  const handleAddStudents = async (studentIds) => {
    if (!studentIds.length) return;
    setAddingStudents(true);
    try {
      const data = await batchService.addStudents(id, { studentIds });
      toast.success(`${data.added} added, ${data.reactivated} reactivated`);
      setAddStudentsOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add students');
    } finally {
      setAddingStudents(false);
    }
  };

  /* ── Edit student (roll/register) ────────────────── */
  const handleSaveStudent = async (studentSubdoc, form) => {
    setSavingStudent(true);
    try {
      await batchService.updateStudent(
        id,
        studentSubdoc.student._id || studentSubdoc.student,
        form
      );
      toast.success('Student updated');
      setEditStudent(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update');
    } finally {
      setSavingStudent(false);
    }
  };

  /* ── Remove student ──────────────────────────────── */
  const handleRemoveConfirm = async () => {
    if (!removeTarget) return;
    setRemovingStudent(true);
    try {
      await batchService.removeStudent(
        id,
        removeTarget.student._id || removeTarget.student
      );
      toast.success('Student removed from batch');
      setRemoveTarget(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove');
    } finally {
      setRemovingStudent(false);
    }
  };

  /* ── Filtered students ───────────────────────────── */
  const filteredStudents = (batch?.students || [])
    .filter(s => s.isActive)
    .filter(s => {
      if (!studentFilter.trim()) return true;
      const q = studentFilter.toLowerCase();
      return (
        s.student?.name?.toLowerCase().includes(q) ||
        s.student?.email?.toLowerCase().includes(q) ||
        s.rollNumber?.toLowerCase().includes(q) ||
        s.registerNumber?.toLowerCase().includes(q)
      );
    });

  /* ── Pending demote requests ─────────────────────── */
  const pendingRequests = (batch?.demoteRequests || [])
    .filter(r => r.status === 'pending');

  /* ── Loading / error states ──────────────────────── */
  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loaderWrap}>
          <div className={styles.loaderSpinner} />
          <span>Loading batch…</span>
        </div>
      </div>
    );
  }

  if (!batch) {
    return (
      <div className={styles.page}>
        <div className={styles.emptyState}>
          <span>❌</span>
          <h3>Batch not found</h3>
        </div>
      </div>
    );
  }

  const programId = batch.program?._id || batch.program;
  const canPromoteNow = batch.status === 'active'
    && batch.currentSemester < batch.totalSemesters;

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* Back */}
        <button
          className={styles.backBtn}
          onClick={() => navigate(`/college/programs/${programId}`)}
        >
          <FiArrowLeft size={14} />
          {batch.program?.name || 'Program'}
        </button>

        {/* Batch header */}
        <div className={styles.batchHeader}>
          <div className={styles.batchHeaderLeft}>
            <div className={styles.batchYearBadge}>
              <span>{batch.intakeYear}</span>
              <span className={styles.batchYearSep}>—</span>
              <span>{batch.graduationYear}</span>
            </div>
            <div>
              <h1 className={styles.batchTitle}>{batch.name}</h1>
              <div className={styles.batchMeta}>
                <span>
                  <FiClock size={12} />
                  S{batch.currentSemester} of S{batch.totalSemesters}
                  {' · Year '}{Math.ceil(batch.currentSemester / 2)}
                </span>
                <span>
                  <FiUsers size={12} />
                  {batch.studentCount} active students
                </span>
                {batch.currentClassGroup && (
                  <button
                    className={styles.classLink}
                    onClick={() => navigate(`/teacher/classes/${batch.currentClassGroup._id}`)}
                  >
                    <FiExternalLink size={11} />
                    {batch.currentClassGroup.name}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className={styles.batchHeaderActions}>
            <button className={styles.refreshBtn} onClick={load}>
              <FiRefreshCw size={14} />
            </button>

            {/* De-promote: request (teacher) or direct prompt (admin/college) */}
            {canDemoteDirect && batch.currentSemester > 1 && (
              <button
                className={styles.demoteBtn}
                onClick={() => setDemoteReqOpen(true)}
                title="Request de-promote"
              >
                <FiChevronDown size={14} /> De-promote
              </button>
            )}
            {canDemoteRequest && !canDemoteDirect && batch.currentSemester > 1 && (
              <button
                className={styles.demoteReqBtnHeader}
                onClick={() => setDemoteReqOpen(true)}
              >
                <FiChevronDown size={14} /> Request De-promote
              </button>
            )}

            {/* Promote */}
            {canPromote && canPromoteNow && (
              <button
                className={styles.promoteBtn}
                onClick={() => setPromoteOpen(true)}
              >
                <FiChevronUp size={14} /> Promote to S{batch.currentSemester + 1}
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${activeTab === 'students' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('students')}
          >
            <FiUsers size={14} />
            Students
            <span className={styles.tabCount}>{batch.studentCount}</span>
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'demote' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('demote')}
          >
            <FiChevronDown size={14} />
            De-promote Requests
            {pendingRequests.length > 0 && (
              <span className={`${styles.tabCount} ${styles.tabCountAlert}`}>
                {pendingRequests.length}
              </span>
            )}
          </button>
        </div>

        {/* ── Students tab ────────────────────────── */}
        {activeTab === 'students' && (
          <div className={styles.studentsPanel}>
            <div className={styles.studentsToolbar}>
              <div className={styles.searchWrap}>
                <FiSearch size={14} className={styles.searchIcon} />
                <input
                  type="text"
                  value={studentFilter}
                  onChange={e => setStudentFilter(e.target.value)}
                  placeholder="Search by name, email, roll no…"
                  className={styles.searchInput}
                />
                {studentFilter && (
                  <button
                    className={styles.searchClear}
                    onClick={() => setStudentFilter('')}
                  >
                    <FiX size={13} />
                  </button>
                )}
              </div>
              <button
                className={styles.addStudentsBtn}
                onClick={() => setAddStudentsOpen(true)}
              >
                <FiUsers size={13} /> Add Students
              </button>
            </div>

            {/* Students table */}
            {filteredStudents.length === 0 ? (
              <div className={styles.emptyStudents}>
                <FiUsers size={28} />
                <p>
                  {studentFilter
                    ? `No students matching "${studentFilter}"`
                    : 'No students in this batch yet'
                  }
                </p>
              </div>
            ) : (
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Roll</th>
                      <th>Student</th>
                      <th>Reg. No</th>
                      <th>Joined</th>
                      <th>Sem. Joined</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((s, idx) => (
                      <motion.tr
                        key={s._id?.toString() || idx}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: idx * 0.02 }}
                      >
                        <td className={styles.tdNum}>{idx + 1}</td>
                        <td className={styles.tdRoll}>
                          {s.rollNumber
                            ? <code>{s.rollNumber}</code>
                            : <span className={styles.noData}>—</span>
                          }
                        </td>
                        <td className={styles.tdStudent}>
                          <div className={styles.studentCell}>
                            <div className={styles.studentCellAvatar}>
                              {s.student?.avatarUrl
                                ? <img src={s.student.avatarUrl} alt="" />
                                : s.student?.name?.charAt(0).toUpperCase()
                              }
                            </div>
                            <div>
                              <strong>{s.student?.name || 'Unknown'}</strong>
                              <span>{s.student?.email}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          {s.registerNumber
                            ? <code>{s.registerNumber}</code>
                            : <span className={styles.noData}>—</span>
                          }
                        </td>
                        <td className={styles.tdDate}>{timeAgo(s.joinedAt)}</td>
                        <td>
                          <span className={styles.semChip}>S{s.joinedAtSemester}</span>
                        </td>
                        <td>
                          <div className={styles.rowActions}>
                            <button
                              className={styles.rowEditBtn}
                              onClick={() => setEditStudent(s)}
                              title="Edit roll/register number"
                            >
                              <FiEdit2 size={13} />
                            </button>
                            <button
                              className={styles.rowRemoveBtn}
                              onClick={() => setRemoveTarget(s)}
                              title="Remove from batch"
                            >
                              <FiTrash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── Demote requests tab ──────────────────── */}
        {activeTab === 'demote' && (
          <div className={styles.demotePanel}>
            {(batch.demoteRequests || []).length === 0 ? (
              <div className={styles.emptyStudents}>
                <FiCheckCircle size={28} />
                <p>No de-promote requests</p>
              </div>
            ) : (
              <div className={styles.requestsList}>
                {[...batch.demoteRequests]
                  .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                  .map(req => (
                    <div
                      key={req._id}
                      className={`${styles.requestCard} ${styles[`req_${req.status}`]}`}
                    >
                      <div className={styles.requestHeader}>
                        <div className={styles.requestInfo}>
                          <strong>{req.requestedBy?.name || 'Unknown'}</strong>
                          <span>→ S{req.targetSemester}</span>
                          <span className={`${styles.reqStatus} ${styles[`reqStatus_${req.status}`]}`}>
                            {req.status}
                          </span>
                        </div>
                        <span className={styles.requestDate}>
                          {timeAgo(req.createdAt)}
                        </span>
                      </div>

                      <p className={styles.requestReason}>{req.reason}</p>

                      {/* Resolve buttons (college admin only) */}
                      {req.status === 'pending' && canDemoteDirect && (
                        <div className={styles.requestActions}>
                          <button
                            className={styles.approveBtn}
                            onClick={() => handleResolveDemote(req._id, 'approve')}
                          >
                            <FiCheck size={13} /> Approve
                          </button>
                          <button
                            className={styles.rejectBtn}
                            onClick={() => handleResolveDemote(req._id, 'reject')}
                          >
                            <FiX size={13} /> Reject
                          </button>
                        </div>
                      )}

                      {req.status !== 'pending' && req.resolvedBy && (
                        <p className={styles.resolvedBy}>
                          {req.status === 'approved' ? '✅ Approved' : '❌ Rejected'} by{' '}
                          <strong>{req.resolvedBy?.name}</strong>
                          {' · '}{timeAgo(req.resolvedAt)}
                        </p>
                      )}
                    </div>
                  ))
                }
              </div>
            )}
          </div>
        )}

      </div>

      {/* ── Modals ────────────────────────────────── */}
      <AnimatePresence>
        {promoteOpen && (
          <PromoteModal
            open={promoteOpen}
            onClose={() => setPromoteOpen(false)}
            onConfirm={handlePromote}
            batch={batch}
            promoting={promoting}
          />
        )}
        {demoteReqOpen && (
          <DemoteRequestModal
            open={demoteReqOpen}
            onClose={() => setDemoteReqOpen(false)}
            onSubmit={handleDemoteRequest}
            batch={batch}
            submitting={submittingDemote}
          />
        )}
        {addStudentsOpen && (
          <AddStudentsModal
            open={addStudentsOpen}
            onClose={() => setAddStudentsOpen(false)}
            onAdd={handleAddStudents}
            batchId={id}
            adding={addingStudents}
          />
        )}
        {editStudent && (
          <EditStudentModal
            open={Boolean(editStudent)}
            onClose={() => setEditStudent(null)}
            onSave={handleSaveStudent}
            student={editStudent}
            saving={savingStudent}
          />
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={Boolean(removeTarget)}
        variant="danger"
        title={`Remove ${removeTarget?.student?.name}?`}
        message="This student will be removed from the batch. Their history is preserved. You can re-add them later."
        confirmText="Remove"
        cancelText="Cancel"
        loading={removingStudent}
        onConfirm={handleRemoveConfirm}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}