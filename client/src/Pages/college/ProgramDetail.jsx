// client/src/Pages/college/ProgramDetail.jsx

import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate }  from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft, FiPlus, FiRefreshCw,
  FiUsers, FiClock, FiChevronRight,
  FiCheckCircle, FiArchive, FiAlertCircle,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useAuth }         from '@/store/AuthContext';
import { programService }  from '@/services/programService';
import { batchService }    from '@/services/batchService';
import styles              from './ProgramDetail.module.scss';

/* ════════════════════════════════════════════════════
   BATCH CREATE MODAL
════════════════════════════════════════════════════ */
function BatchCreateModal({ open, onClose, onSaved, program }) {
  const currentYear = new Date().getFullYear();

  const [form, setForm] = useState({
    intakeYear:       currentYear,
    strength:         60,
    createFirstClass: true,
    firstClassName:   '',
  });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  // Auto-calculate graduation year
  const graduationYear = form.intakeYear + (program?.durationYears || 3);

  useEffect(() => {
    if (!open) return;
    setForm({
      intakeYear:       currentYear,
      strength:         60,
      createFirstClass: true,
      firstClassName:   '',
    });
    setErrors({});
  }, [open, currentYear]);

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

  const set = field => e => {
    const val = e.target.type === 'checkbox'
      ? e.target.checked
      : e.target.type === 'number'
        ? Number(e.target.value)
        : e.target.value;
    setForm(prev => ({ ...prev, [field]: val }));
    setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.intakeYear || form.intakeYear < 2000) {
      errs.intakeYear = 'Valid intake year required';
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
        program:          program._id,
        department:       program.department?._id || program.department,
        college:          program.college?._id    || program.college,
        intakeYear:       form.intakeYear,
        graduationYear,
        strength:         form.strength,
        createFirstClass: form.createFirstClass,
        firstClassName:   form.firstClassName.trim() || undefined,
      };
      const result = await batchService.create(payload);
      toast.success(`${form.intakeYear}-${graduationYear} Batch created`);
      onSaved(result.batch || result);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create batch');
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
          <h2>Create New Batch</h2>
          <button onClick={onClose} disabled={saving} className={styles.modalClose}>✕</button>
        </div>

        <div className={styles.programContext}>
          <span className={styles.contextLabel}>Program</span>
          <strong>{program?.name}</strong>
          <span className={styles.contextMeta}>
            {program?.durationYears}yr · {program?.totalSemesters} semesters
          </span>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>

          {/* Intake year */}
          <div className={styles.formRow2}>
            <div className={styles.formGroup}>
              <label>Intake Year <span className={styles.req}>*</span></label>
              <input
                type="number"
                value={form.intakeYear}
                onChange={set('intakeYear')}
                min={2000}
                max={2100}
                disabled={saving}
                className={errors.intakeYear ? styles.inputError : ''}
              />
              {errors.intakeYear && (
                <span className={styles.fieldError}>{errors.intakeYear}</span>
              )}
            </div>
            <div className={styles.formGroup}>
              <label>Graduation Year</label>
              <input
                type="number"
                value={graduationYear}
                readOnly
                disabled
                className={styles.readOnly}
              />
              <span className={styles.fieldHint}>
                Auto: {form.intakeYear} + {program?.durationYears}yr
              </span>
            </div>
          </div>

          {/* Strength */}
          <div className={styles.formGroup}>
            <label>Expected Strength (students)</label>
            <input
              type="number"
              value={form.strength}
              onChange={set('strength')}
              min={0}
              max={500}
              disabled={saving}
            />
          </div>

          {/* Create first class toggle */}
          <div className={styles.toggleRow}>
            <div className={styles.toggleInfo}>
              <span className={styles.toggleLabel}>
                Create S1 Class immediately
              </span>
              <span className={styles.toggleSub}>
                A ClassGroup for Semester 1 will be created automatically
              </span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={form.createFirstClass}
                onChange={set('createFirstClass')}
                disabled={saving}
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>

          {/* Optional class name */}
          {form.createFirstClass && (
            <div className={styles.formGroup}>
              <label>S1 Class Name (optional)</label>
              <input
                type="text"
                value={form.firstClassName}
                onChange={set('firstClassName')}
                placeholder={`${program?.code || program?.name} ${form.intakeYear} S1`}
                disabled={saving}
                maxLength={100}
              />
              <span className={styles.fieldHint}>
                Leave blank to use default name shown above
              </span>
            </div>
          )}

          <div className={styles.batchPreview}>
            <FiCheckCircle size={14} />
            <span>
              Batch: <strong>{form.intakeYear}-{graduationYear}</strong>
              {' · '}
              S1 → S{program?.totalSemesters}
              {' · '}
              {form.strength} seats
            </span>
          </div>

          <div className={styles.modalActions}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className={styles.saveBtn} disabled={saving}>
              {saving
                ? <><span className={styles.spinner} /> Creating…</>
                : <><FiPlus size={13} /> Create Batch</>
              }
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   BATCH CARD
════════════════════════════════════════════════════ */
function BatchCard({ batch, index }) {
  const navigate    = useNavigate();
  const isActive    = batch.status === 'active';
  const isGraduated = batch.status === 'graduated';
  const currentYear = Math.ceil(batch.currentSemester / 2);

  return (
    <motion.div
      className={`${styles.batchCard} ${!isActive ? styles.batchCardInactive : ''}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      onClick={() => navigate(`/college/batches/${batch._id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && navigate(`/college/batches/${batch._id}`)}
    >
      {/* Left: year badge */}
      <div className={styles.batchYear}>
        <span className={styles.batchIntake}>{batch.intakeYear}</span>
        <span className={styles.batchGrad}>{batch.graduationYear}</span>
      </div>

      {/* Center: info */}
      <div className={styles.batchInfo}>
        <div className={styles.batchNameRow}>
          <h3 className={styles.batchName}>{batch.name}</h3>

          {/* Status badge */}
          {isGraduated ? (
            <span className={styles.badgeGrad}>
              <FiCheckCircle size={10} /> Graduated
            </span>
          ) : batch.status === 'discontinued' ? (
            <span className={styles.badgeDiscont}>
              <FiAlertCircle size={10} /> Discontinued
            </span>
          ) : (
            <span className={styles.badgeActive}>
              <FiCheckCircle size={10} /> Active
            </span>
          )}
        </div>

        <div className={styles.batchMeta}>
          <span>
            <FiClock size={11} />
            {isActive
              ? `Year ${currentYear} · S${batch.currentSemester} of S${batch.totalSemesters}`
              : isGraduated
                ? `Graduated ${batch.graduationYear}`
                : 'Discontinued'
            }
          </span>
          <span>
            <FiUsers size={11} />
            {batch.studentCount ?? 0} students
          </span>
          {batch.currentClassGroup && (
            <span>
              Current class: <strong>{batch.currentClassGroup.name}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Right: arrow */}
      <div className={styles.batchArrow}>
        <FiChevronRight size={18} />
      </div>
    </motion.div>
  );
}

/* ════════════════════════════════════════════════════
   MAIN PAGE
════════════════════════════════════════════════════ */
export default function ProgramDetail() {
  const { id }   = useParams();
  const navigate = useNavigate();

  const [program,    setProgram]    = useState(null);
  const [batches,    setBatches]    = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [formOpen,   setFormOpen]   = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [progData, batchData] = await Promise.all([
        programService.get(id),
        programService.getBatches(id),
      ]);
      setProgram(progData.program);
      setBatches(batchData.batches || []);
    } catch {
      toast.error('Failed to load program');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const handleBatchSaved = batch => {
    setBatches(prev => [batch, ...prev]);
    setProgram(prev => prev
      ? { ...prev, totalBatches: (prev.totalBatches || 0) + 1 }
      : prev
    );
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

  if (!program) {
    return (
      <div className={styles.page}>
        <div className={styles.emptyState}>
          <span>❌</span>
          <h3>Program not found</h3>
        </div>
      </div>
    );
  }

  const deptId = program.department?._id || program.department;
  const activeBatches    = batches.filter(b => b.status === 'active');
  const inactiveBatches  = batches.filter(b => b.status !== 'active');

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* Back */}
        <button
          className={styles.backBtn}
          onClick={() => navigate(`/college/departments/${deptId}`)}
        >
          <FiArrowLeft size={14} />
          {program.department?.name || 'Department'}
        </button>

        {/* Header */}
        <div className={styles.programHeader}>
          <div className={styles.programHeaderLeft}>
            <div className={styles.programAvatar}>
              {(program.code || program.name).slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h1 className={styles.programTitle}>{program.name}</h1>
              <div className={styles.programMeta}>
                {program.code && <code>{program.code}</code>}
                <span><FiClock size={12} /> {program.durationYears} years</span>
                <span>{program.totalSemesters} semesters (S1–S{program.totalSemesters})</span>
                <span><FiUsers size={12} /> {program.totalBatches} batches</span>
              </div>
              {program.description && (
                <p className={styles.programDesc}>{program.description}</p>
              )}
            </div>
          </div>
          <div className={styles.programHeaderActions}>
            <button className={styles.refreshBtn} onClick={load}>
              <FiRefreshCw size={14} />
            </button>
            <button
              className={styles.createBtn}
              onClick={() => setFormOpen(true)}
            >
              <FiPlus size={14} /> New Batch
            </button>
          </div>
        </div>

        {/* Summary strip */}
        <div className={styles.summaryStrip}>
          <div className={styles.summaryItem}>
            <strong>{activeBatches.length}</strong>
            <span>Active Batches</span>
          </div>
          <div className={styles.summaryItem}>
            <strong>
              {batches.reduce((acc, b) => acc + (b.studentCount ?? 0), 0)}
            </strong>
            <span>Total Students</span>
          </div>
          <div className={styles.summaryItem}>
            <strong>{inactiveBatches.length}</strong>
            <span>Graduated / Discontinued</span>
          </div>
        </div>

        {/* Batches */}
        {batches.length === 0 ? (
          <div className={styles.emptyState}>
            <span>📅</span>
            <h3>No batches yet</h3>
            <p>
              Create the first batch to start adding students and managing
              semester progression.
            </p>
            <button className={styles.createBtn} onClick={() => setFormOpen(true)}>
              <FiPlus size={14} /> Create First Batch
            </button>
          </div>
        ) : (
          <>
            {/* Active batches */}
            {activeBatches.length > 0 && (
              <section className={styles.batchSection}>
                <h2 className={styles.sectionTitle}>
                  <FiCheckCircle size={15} /> Active Batches
                </h2>
                <div className={styles.batchList}>
                  <AnimatePresence>
                    {activeBatches.map((b, i) => (
                      <BatchCard key={b._id} batch={b} index={i} />
                    ))}
                  </AnimatePresence>
                </div>
              </section>
            )}

            {/* Graduated / discontinued */}
            {inactiveBatches.length > 0 && (
              <section className={styles.batchSection}>
                <h2 className={styles.sectionTitle}>
                  <FiArchive size={15} /> Graduated / Discontinued
                </h2>
                <div className={styles.batchList}>
                  <AnimatePresence>
                    {inactiveBatches.map((b, i) => (
                      <BatchCard key={b._id} batch={b} index={i} />
                    ))}
                  </AnimatePresence>
                </div>
              </section>
            )}
          </>
        )}

      </div>

      <AnimatePresence>
        {formOpen && (
          <BatchCreateModal
            open={formOpen}
            onClose={() => setFormOpen(false)}
            onSaved={handleBatchSaved}
            program={program}
          />
        )}
      </AnimatePresence>
    </div>
  );
}