// client/src/Pages/admin/AdminColleges.jsx

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiHome, FiPlus, FiSearch, FiCheck, FiX,
  FiEdit2, FiTrash2, FiShield, FiRefreshCw,
  FiChevronLeft, FiChevronRight, FiUsers,
  FiMapPin, FiExternalLink, FiAlertCircle,
  FiCheckCircle, FiFilter,
} from 'react-icons/fi';
import toast          from 'react-hot-toast';
import { collegeService } from '@/services/collegeService';
import ConfirmModal       from '@/Components/ConfirmModal/ConfirmModal';
import styles             from './AdminColleges.module.scss';

/* ════════════════════════════════════════════════════
   CONSTANTS
════════════════════════════════════════════════════ */
const CATEGORIES = [
  { value: 'C', label: 'College of Arts & Science' },
  { value: 'E', label: 'Engineering' },
  { value: 'P', label: 'Polytechnic' },
  { value: 'A', label: 'Arts' },
  { value: 'G', label: 'Government' },
  { value: 'M', label: 'Medical' },
  { value: 'L', label: 'Law' },
  { value: 'B', label: 'Business' },
];

const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map(c => [c.value, c.label]));

const FILTER_OPTIONS = [
  { value: '',     label: 'All Colleges' },
  { value: 'true', label: 'Verified Only' },
  { value: 'false', label: 'Unverified Only' },
];

const PAGE_SIZE = 15;

/* ════════════════════════════════════════════════════
   HELPERS
════════════════════════════════════════════════════ */
function timeAgo(date) {
  if (!date) return '—';
  const diff  = Date.now() - new Date(date).getTime();
  const days  = Math.floor(diff / 86400000);
  const months = Math.floor(days / 30);
  if (days  < 1)  return 'today';
  if (days  < 30) return `${days}d ago`;
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

/* ════════════════════════════════════════════════════
   EMPTY STATE
════════════════════════════════════════════════════ */
function EmptyState({ search, filter }) {
  return (
    <div className={styles.emptyState}>
      <span className={styles.emptyIcon}>🏫</span>
      <h3>No colleges found</h3>
      <p>
        {search
          ? `No results for "${search}"`
          : filter === 'true'
            ? 'No verified colleges yet'
            : filter === 'false'
              ? 'All colleges are verified!'
              : 'No colleges on the platform yet. Create the first one.'}
      </p>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   COLLEGE FORM MODAL (Create + Edit)
════════════════════════════════════════════════════ */
function CollegeFormModal({ open, onClose, onSaved, editing }) {
  const isEdit = Boolean(editing);

  const [form, setForm] = useState({
    name: '', category: 'C', stateCode: '', districtCode: '',
    city: '', state: '', country: 'India',
    contactEmail: '', contactPhone: '', websiteUrl: '',
  });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  // Populate form when editing
  useEffect(() => {
    if (!open) return;
    if (isEdit && editing) {
      setForm({
        name:         editing.name         || '',
        category:     editing.category     || 'C',
        stateCode:    editing.stateCode     || '',
        districtCode: editing.districtCode  || '',
        city:         editing.address?.city    || '',
        state:        editing.address?.state   || '',
        country:      editing.address?.country || 'India',
        contactEmail: editing.contactEmail  || '',
        contactPhone: editing.contactPhone  || '',
        websiteUrl:   editing.websiteUrl    || '',
      });
    } else {
      setForm({
        name: '', category: 'C', stateCode: '', districtCode: '',
        city: '', state: '', country: 'India',
        contactEmail: '', contactPhone: '', websiteUrl: '',
      });
    }
    setErrors({});
  }, [open, isEdit, editing]);

  // Body scroll lock
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  // Escape key
  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (e.key === 'Escape' && !saving) onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, saving, onClose]);

  const set = (field) => (e) => {
    setForm(prev => ({ ...prev, [field]: e.target.value }));
    setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim())         errs.name         = 'Name is required';
    if (!form.stateCode.trim())    errs.stateCode     = 'State code required (2 letters)';
    if (!form.districtCode.trim()) errs.districtCode  = 'District code required (2 letters)';
    if (form.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactEmail)) {
      errs.contactEmail = 'Invalid email address';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = {
        name:         form.name.trim(),
        category:     form.category,
        stateCode:    form.stateCode.trim().toUpperCase(),
        districtCode: form.districtCode.trim().toUpperCase(),
        address: {
          city:    form.city.trim(),
          state:   form.state.trim(),
          country: form.country.trim(),
        },
        contactEmail: form.contactEmail.trim() || undefined,
        contactPhone: form.contactPhone.trim() || undefined,
        websiteUrl:   form.websiteUrl.trim()   || undefined,
      };

      let result;
      if (isEdit) {
        result = await collegeService.update(editing._id, payload);
        toast.success('College updated successfully');
      } else {
        result = await collegeService.create(payload);
        toast.success('College created successfully');
      }
      onSaved(result.college || result);
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save college';
      const errs = err.response?.data?.errors;
      if (errs?.length) {
        const fieldErrs = {};
        errs.forEach(e => { fieldErrs[e.field] = e.message; });
        setErrors(fieldErrs);
        toast.error(`${errs[0].field}: ${errs[0].message}`);
      } else {
        toast.error(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className={styles.backdrop}
      data-lenis-prevent
      onClick={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
    >
      <motion.div
        className={styles.formModal}
        initial={{ scale: 0.92, opacity: 0, y: 20 }}
        animate={{ scale: 1,    opacity: 1, y: 0  }}
        exit={{ scale: 0.92,    opacity: 0, y: 20 }}
        transition={{ type: 'spring', damping: 24, stiffness: 280 }}
        data-lenis-prevent
      >
        {/* Header */}
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>
            <FiHome size={16} />
            {isEdit ? 'Edit College' : 'Create College'}
          </h2>
          <button
            className={styles.modalClose}
            onClick={onClose}
            disabled={saving}
          >
            <FiX />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className={styles.form}>

          {/* Name */}
          <div className={styles.formGroup}>
            <label>College Name <span className={styles.req}>*</span></label>
            <input
              type="text"
              value={form.name}
              onChange={set('name')}
              placeholder="e.g. Government Polytechnic Chelakkara"
              disabled={saving}
              className={errors.name ? styles.inputError : ''}
            />
            {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
          </div>

          {/* Category + State + District (3-col) */}
          <div className={styles.formRow3}>
            <div className={styles.formGroup}>
              <label>Category <span className={styles.req}>*</span></label>
              <select value={form.category} onChange={set('category')} disabled={saving || isEdit}>
                {CATEGORIES.map(c => (
                  <option key={c.value} value={c.value}>{c.value} — {c.label}</option>
                ))}
              </select>
              {isEdit && (
                <span className={styles.fieldHint}>Category cannot be changed after creation</span>
              )}
            </div>

            <div className={styles.formGroup}>
              <label>State Code <span className={styles.req}>*</span></label>
              <input
                type="text"
                value={form.stateCode}
                onChange={set('stateCode')}
                placeholder="KL"
                maxLength={3}
                disabled={saving || isEdit}
                className={errors.stateCode ? styles.inputError : ''}
              />
              {errors.stateCode && <span className={styles.fieldError}>{errors.stateCode}</span>}
              {isEdit && <span className={styles.fieldHint}>Immutable</span>}
            </div>

            <div className={styles.formGroup}>
              <label>District Code <span className={styles.req}>*</span></label>
              <input
                type="text"
                value={form.districtCode}
                onChange={set('districtCode')}
                placeholder="TR"
                maxLength={3}
                disabled={saving || isEdit}
                className={errors.districtCode ? styles.inputError : ''}
              />
              {errors.districtCode && <span className={styles.fieldError}>{errors.districtCode}</span>}
              {isEdit && <span className={styles.fieldHint}>Immutable</span>}
            </div>
          </div>

          {/* Address (city + state + country) */}
          <div className={styles.formRow3}>
            <div className={styles.formGroup}>
              <label>City</label>
              <input
                type="text"
                value={form.city}
                onChange={set('city')}
                placeholder="Chelakkara"
                disabled={saving}
              />
            </div>
            <div className={styles.formGroup}>
              <label>State</label>
              <input
                type="text"
                value={form.state}
                onChange={set('state')}
                placeholder="Kerala"
                disabled={saving}
              />
            </div>
            <div className={styles.formGroup}>
              <label>Country</label>
              <input
                type="text"
                value={form.country}
                onChange={set('country')}
                placeholder="India"
                disabled={saving}
              />
            </div>
          </div>

          {/* Contact (email + phone) */}
          <div className={styles.formRow2}>
            <div className={styles.formGroup}>
              <label>Contact Email</label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={set('contactEmail')}
                placeholder="principal@college.edu"
                disabled={saving}
                className={errors.contactEmail ? styles.inputError : ''}
              />
              {errors.contactEmail && (
                <span className={styles.fieldError}>{errors.contactEmail}</span>
              )}
            </div>
            <div className={styles.formGroup}>
              <label>Contact Phone</label>
              <input
                type="text"
                value={form.contactPhone}
                onChange={set('contactPhone')}
                placeholder="+91 9876543210"
                disabled={saving}
              />
            </div>
          </div>

          {/* Website */}
          <div className={styles.formGroup}>
            <label>Website URL</label>
            <input
              type="url"
              value={form.websiteUrl}
              onChange={set('websiteUrl')}
              placeholder="https://college.edu.in"
              disabled={saving}
            />
          </div>

          {/* Actions */}
          <div className={styles.modalActions}>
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
              className={styles.saveBtn}
              disabled={saving}
            >
              {saving ? (
                <><span className={styles.spinner} /> Saving…</>
              ) : (
                <><FiCheck size={14} /> {isEdit ? 'Save Changes' : 'Create College'}</>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   COLLEGE ROW CARD
════════════════════════════════════════════════════ */
function CollegeCard({ college, onVerify, onEdit, onDelete, verifying }) {
  return (
    <motion.div
      className={styles.collegeCard}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      layout
    >
      {/* Left — logo / initials */}
      <div className={styles.cardLogo}>
        {college.logoUrl ? (
          <img src={college.logoUrl} alt={college.name} />
        ) : (
          <span>{college.name.slice(0, 2).toUpperCase()}</span>
        )}
      </div>

      {/* Center — info */}
      <div className={styles.cardInfo}>
        <div className={styles.cardNameRow}>
          <h3 className={styles.cardName}>{college.name}</h3>
          {college.isVerified ? (
            <span className={styles.verifiedBadge}>
              <FiCheckCircle size={11} /> Verified
            </span>
          ) : (
            <span className={styles.unverifiedBadge}>
              <FiAlertCircle size={11} /> Unverified
            </span>
          )}
        </div>

        <div className={styles.cardMeta}>
          <span className={styles.metaCode}>
            <code>{college.code}</code>
          </span>
          <span className={styles.metaCat}>
            {CATEGORY_MAP[college.category] || college.category}
          </span>
          {college.address?.city && (
            <span className={styles.metaLocation}>
              <FiMapPin size={11} /> {college.address.city}
              {college.address.state && `, ${college.address.state}`}
            </span>
          )}
          <span className={styles.metaDate}>
            Created {timeAgo(college.createdAt)}
          </span>
        </div>

        <div className={styles.cardStats}>
          <span><FiUsers size={11} /> {college.totalStudents ?? 0} students</span>
          <span><FiUsers size={11} /> {college.totalTeachers ?? 0} teachers</span>
          {college.websiteUrl && (
            <a
              href={college.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.websiteLink}
              onClick={e => e.stopPropagation()}
            >
              <FiExternalLink size={11} /> Website
            </a>
          )}
        </div>
      </div>

      {/* Right — actions */}
      <div className={styles.cardActions}>
        {/* Verify / Unverify */}
        <button
          className={college.isVerified ? styles.unverifyBtn : styles.verifyBtn}
          onClick={() => onVerify(college)}
          disabled={verifying === college._id}
          title={college.isVerified ? 'Revoke verification' : 'Verify college'}
        >
          {verifying === college._id ? (
            <span className={styles.spinner} />
          ) : college.isVerified ? (
            <><FiX size={13} /> Unverify</>
          ) : (
            <><FiShield size={13} /> Verify</>
          )}
        </button>

        {/* Edit */}
        <button
          className={styles.editBtn}
          onClick={() => onEdit(college)}
          title="Edit college"
        >
          <FiEdit2 size={14} />
        </button>

        {/* Delete */}
        <button
          className={styles.deleteBtn}
          onClick={() => onDelete(college)}
          title="Deactivate college"
        >
          <FiTrash2 size={14} />
        </button>
      </div>
    </motion.div>
  );
}

/* ════════════════════════════════════════════════════
   MAIN PAGE
════════════════════════════════════════════════════ */
export default function AdminColleges() {
  const [colleges,     setColleges]     = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [search,       setSearch]       = useState('');
  const [filter,       setFilter]       = useState('');   // '' | 'true' | 'false'
  const [page,         setPage]         = useState(1);
  const [totalPages,   setTotalPages]   = useState(1);
  const [total,        setTotal]        = useState(0);

  // Modals
  const [formOpen,     setFormOpen]     = useState(false);
  const [editing,      setEditing]      = useState(null);   // college being edited
  const [deleteTarget, setDeleteTarget] = useState(null);   // college to delete
  const [verifyTarget, setVerifyTarget] = useState(null);   // college to verify/unverify

  // Action states
  const [deleting,     setDeleting]     = useState(false);
  const [verifying,    setVerifying]    = useState(null);   // id of college being verified

  const searchTimer = useRef(null);

  /* ── Load colleges ──────────────────────────────── */
  const load = useCallback(async (pg = 1, q = search, f = filter) => {
    setLoading(true);
    try {
      const params = { page: pg, limit: PAGE_SIZE, search: q };
      if (f !== '') params.verified = f;
      const data = await collegeService.list(params);
      setColleges(data.colleges || []);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.pages || 1);
      setPage(pg);
    } catch {
      toast.error('Failed to load colleges');
    } finally {
      setLoading(false);
    }
  }, [search, filter]);

  useEffect(() => { load(1); }, []);  // eslint-disable-line

  /* ── Debounced search ───────────────────────────── */
  const handleSearch = (val) => {
    setSearch(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => load(1, val, filter), 400);
  };

  /* ── Filter change ──────────────────────────────── */
  const handleFilter = (val) => {
    setFilter(val);
    load(1, search, val);
  };

  /* ── Verify / Unverify ──────────────────────────── */
  const handleVerifyConfirm = async () => {
    if (!verifyTarget) return;
    setVerifying(verifyTarget._id);
    setVerifyTarget(null);
    try {
      await collegeService.verify(verifyTarget._id);
      toast.success(
        verifyTarget.isVerified
          ? `${verifyTarget.name} verification revoked`
          : `${verifyTarget.name} verified successfully`
      );
      // Optimistic update
      setColleges(prev => prev.map(c =>
        c._id === verifyTarget._id
          ? { ...c, isVerified: !c.isVerified }
          : c
      ));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification action failed');
    } finally {
      setVerifying(null);
    }
  };

  /* ── Delete ─────────────────────────────────────── */
  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await collegeService.delete(deleteTarget._id);
      toast.success(`${deleteTarget.name} deactivated`);
      setColleges(prev => prev.filter(c => c._id !== deleteTarget._id));
      setTotal(t => t - 1);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  /* ── After create/edit saved ────────────────────── */
  const handleSaved = (college) => {
    if (editing) {
      // Update in-place
      setColleges(prev => prev.map(c => c._id === college._id ? college : c));
    } else {
      // Prepend new college
      setColleges(prev => [college, ...prev]);
      setTotal(t => t + 1);
    }
    setEditing(null);
  };

  /* ── Pagination ─────────────────────────────────── */
  const goPage = (pg) => { if (pg >= 1 && pg <= totalPages) load(pg); };

  /* ── Render ─────────────────────────────────────── */
  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Page header ─────────────────────── */}
        <div className={styles.pageHeader}>
          <div className={styles.headerLeft}>
            <div className={styles.headerIcon}><FiHome /></div>
            <div>
              <h1 className={styles.title}>
                College <span>Manager</span>
              </h1>
              <p className={styles.subtitle}>
                {total} college{total !== 1 ? 's' : ''} on the platform
              </p>
            </div>
          </div>
          <button
            className={styles.createBtn}
            onClick={() => { setEditing(null); setFormOpen(true); }}
          >
            <FiPlus size={15} /> Create College
          </button>
        </div>

        {/* ── Toolbar (search + filter) ────────── */}
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <FiSearch size={15} className={styles.searchIcon} />
            <input
              type="text"
              value={search}
              onChange={e => handleSearch(e.target.value)}
              placeholder="Search by name or code…"
              className={styles.searchInput}
            />
            {search && (
              <button
                className={styles.searchClear}
                onClick={() => handleSearch('')}
              >
                <FiX size={14} />
              </button>
            )}
          </div>

          <div className={styles.filterRow}>
            <FiFilter size={14} className={styles.filterIcon} />
            {FILTER_OPTIONS.map(opt => (
              <button
                key={opt.value}
                className={`${styles.filterChip} ${filter === opt.value ? styles.filterActive : ''}`}
                onClick={() => handleFilter(opt.value)}
              >
                {opt.label}
              </button>
            ))}
            <button
              className={styles.refreshBtn}
              onClick={() => load(page)}
              title="Refresh"
            >
              <FiRefreshCw size={14} />
            </button>
          </div>
        </div>

        {/* ── College list ─────────────────────── */}
        {loading ? (
          <div className={styles.loaderWrap}>
            <div className={styles.loaderSpinner} />
            <span>Loading colleges…</span>
          </div>
        ) : colleges.length === 0 ? (
          <EmptyState search={search} filter={filter} />
        ) : (
          <AnimatePresence mode="popLayout">
            <div className={styles.collegeList}>
              {colleges.map(college => (
                <CollegeCard
                  key={college._id}
                  college={college}
                  verifying={verifying}
                  onVerify={(c) => setVerifyTarget(c)}
                  onEdit={(c) => { setEditing(c); setFormOpen(true); }}
                  onDelete={(c) => setDeleteTarget(c)}
                />
              ))}
            </div>
          </AnimatePresence>
        )}

        {/* ── Pagination ───────────────────────── */}
        {totalPages > 1 && (
          <div className={styles.pagination}>
            <button
              className={styles.pageBtn}
              onClick={() => goPage(page - 1)}
              disabled={page === 1}
            >
              <FiChevronLeft size={16} />
            </button>
            <span className={styles.pageInfo}>
              Page <strong>{page}</strong> of <strong>{totalPages}</strong>
              <span className={styles.pageTotal}> · {total} total</span>
            </span>
            <button
              className={styles.pageBtn}
              onClick={() => goPage(page + 1)}
              disabled={page === totalPages}
            >
              <FiChevronRight size={16} />
            </button>
          </div>
        )}

      </div>

      {/* ── Create / Edit modal ──────────────────── */}
      <AnimatePresence>
        {formOpen && (
          <CollegeFormModal
            open={formOpen}
            onClose={() => { setFormOpen(false); setEditing(null); }}
            onSaved={handleSaved}
            editing={editing}
          />
        )}
      </AnimatePresence>

      {/* ── Verify / Unverify confirm ────────────── */}
      <ConfirmModal
        isOpen={Boolean(verifyTarget)}
        variant={verifyTarget?.isVerified ? 'warning' : 'info'}
        title={
          verifyTarget?.isVerified
            ? `Revoke verification for "${verifyTarget?.name}"?`
            : `Verify "${verifyTarget?.name}"?`
        }
        message={
          verifyTarget?.isVerified
            ? 'This college will be marked as unverified. It will no longer appear in public listings.'
            : 'This college will be publicly verified and visible on leaderboards and listings.'
        }
        confirmText={verifyTarget?.isVerified ? 'Revoke' : 'Verify'}
        cancelText="Cancel"
        loading={false}
        onConfirm={handleVerifyConfirm}
        onCancel={() => setVerifyTarget(null)}
      />

      {/* ── Delete confirm ───────────────────────── */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        variant="danger"
        title={`Deactivate "${deleteTarget?.name}"?`}
        message="This college will be deactivated. All associated data is preserved but the college will no longer be accessible. This action can be reversed by the database admin."
        confirmText="Deactivate"
        cancelText="Cancel"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}