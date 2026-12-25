// client/src/Pages/admin/UserManager.jsx

import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft, FiSearch, FiEdit2, FiTrash2, FiX,
  FiUser, FiUnlock, FiChevronLeft, FiChevronRight,
  FiAlertTriangle, FiMail, FiSend,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useAuth } from '@/store/AuthContext';
import { adminService } from '@/services/adminService';
import ConfirmModal from '@/Components/ConfirmModal/ConfirmModal';
import styles from './UserManager.module.scss';

/* ─── Constants ───────────────────────────────────────────── */
const ROLES = ['student', 'teacher', 'college', 'admin'];
const LIMIT = 15;

const ROLE_LABELS = {
  student: 'Student',
  teacher: 'Teacher',
  college: 'College',
  admin:   'Admin',
};

/* ─── Helpers ─────────────────────────────────────────────── */
function getInitials(name = '') {
  return name
    .trim()
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatDate(dateStr) {
  if (!dateStr) return null;
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day:   '2-digit',
    month: 'short',
    year:  'numeric',
  });
}

function getStatusInfo(user) {
  if (!user.isActive)
    return { label: 'Inactive', cls: 'statusInactive' };
  if (user.lockUntil && new Date(user.lockUntil) > new Date())
    return { label: 'Locked', cls: 'statusLocked' };
  return { label: 'Active', cls: 'statusActive' };
}

/* ─── Sub-components ──────────────────────────────────────── */
function RoleBadge({ role }) {
  const cls = `role${role.charAt(0).toUpperCase() + role.slice(1)}`;
  return (
    <span className={`${styles.roleBadge} ${styles[cls]}`}>
      {ROLE_LABELS[role] ?? role}
    </span>
  );
}

function StatusBadge({ user }) {
  const { label, cls } = getStatusInfo(user);
  return (
    <span className={`${styles.statusBadge} ${styles[cls]}`}>
      <span className={styles.statusDot} />
      {label}
    </span>
  );
}

/* ─── Edit Modal ──────────────────────────────────────────── */
function EditModal({ user, currentUser, onClose, onSaved }) {
  const isSelf = user._id === currentUser._id;

  const [role,            setRole]            = useState(user.role);
  const [isActive,        setIsActive]        = useState(user.isActive);
  const [saving,          setSaving]          = useState(false);
  const [unlocking,       setUnlocking]       = useState(false);
  const [requestingEmail, setRequestingEmail] = useState(false);

  const isLocked = user.lockUntil && new Date(user.lockUntil) > new Date();

  // Body scroll lock
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  // Escape closes
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape' && !saving && !unlocking) onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [saving, unlocking, onClose]);

  const handleSave = async () => {
    if (isSelf && role !== currentUser.role) {
      toast.error('You cannot change your own role.');
      return;
    }
    setSaving(true);
    try {
      const data = await adminService.updateUser(user._id, { role, isActive });
      toast.success(`${user.name} updated successfully.`);
      onSaved(data.user);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleUnlock = async () => {
    setUnlocking(true);
    try {
      const data = await adminService.updateUser(user._id, {
        loginAttempts: 0,
        lockUntil: null,
      });
      toast.success(`${user.name}'s account has been unlocked.`);
      onSaved(data.user);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unlock failed');
    } finally {
      setUnlocking(false);
    }
  };

  const handleRequestEmailChange = async () => {
    if (isSelf) {
      toast.error('Use your own profile to change your email.');
      return;
    }
    setRequestingEmail(true);
    try {
      await adminService.requestEmailChange(user._id);
      toast.success(`Email change request sent to ${user.name}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send request');
    } finally {
      setRequestingEmail(false);
    }
  };

  return (
    <div
      className={styles.backdrop}
      data-lenis-prevent
      onClick={onClose}
    >
      <motion.div
        className={styles.modal}
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.93, y: 20 }}
        animate={{ opacity: 1, scale: 1,    y: 0 }}
        exit={{    opacity: 0, scale: 0.93, y: 20 }}
        transition={{ duration: 0.2 }}
      >
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>
            <FiUser /> Edit User
          </h2>
          <button className={styles.modalClose} onClick={onClose} aria-label="Close">
            <FiX />
          </button>
        </div>

        <div className={styles.modalBody}>
          <div className={styles.modalUserInfo}>
            <div className={styles.modalAvatar}>
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} />
              ) : (
                <span>{getInitials(user.name)}</span>
              )}
            </div>
            <div>
              <span className={styles.modalUserName}>
                {user.name}
                {isSelf && <span className={styles.youTag}>You</span>}
              </span>
              <span className={styles.modalUserEmail}>{user.email}</span>
            </div>
          </div>

          {isSelf && (
            <div className={styles.selfNote}>
              <FiAlertTriangle />
              You cannot change your own role or deactivate your account.
            </div>
          )}

          <div className={styles.field}>
            <label className={styles.label}>Role</label>
            <select
              className={styles.select}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              disabled={isSelf}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </select>
          </div>

          <div className={styles.toggleRow}>
            <div>
              <span className={styles.toggleLabel}>Account Active</span>
              <span className={styles.toggleSub}>
                Inactive users cannot log in
              </span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                disabled={isSelf}
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>

          {/* Email change request action */}
          {!isSelf && (
            <button
              className={styles.actionBtn}
              onClick={handleRequestEmailChange}
              disabled={requestingEmail}
              title="Notify user to update their email address"
            >
              <FiSend />
              {requestingEmail
                ? 'Sending request…'
                : 'Request Email Change'}
            </button>
          )}

          {/* Unlock action */}
          {isLocked && (
            <button
              className={styles.unlockBtn}
              onClick={handleUnlock}
              disabled={unlocking}
            >
              <FiUnlock />
              {unlocking ? 'Unlocking…' : 'Unlock Account (Clear Lockout)'}
            </button>
          )}
        </div>

        <div className={styles.modalFooter}>
          <button
            className={styles.cancelBtn}
            onClick={onClose}
            disabled={saving || unlocking}
          >
            Cancel
          </button>
          <button
            className={styles.saveBtn}
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

/* ─── Pagination Bar ──────────────────────────────────────── */
function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null;

  const pages = [];
  let start = Math.max(1, page - 2);
  let end   = Math.min(totalPages, start + 4);
  if (end - start < 4) start = Math.max(1, end - 4);
  for (let i = start; i <= end; i++) pages.push(i);

  return (
    <div className={styles.pagination}>
      <span className={styles.pageInfo}>
        Page {page} of {totalPages}
      </span>
      <div className={styles.pageButtons}>
        <button
          className={styles.pageBtn}
          onClick={() => onPage(page - 1)}
          disabled={page === 1}
          aria-label="Previous page"
        >
          <FiChevronLeft />
        </button>
        {pages.map((p) => (
          <button
            key={p}
            className={`${styles.pageBtn} ${p === page ? styles.active : ''}`}
            onClick={() => onPage(p)}
          >
            {p}
          </button>
        ))}
        <button
          className={styles.pageBtn}
          onClick={() => onPage(page + 1)}
          disabled={page === totalPages}
          aria-label="Next page"
        >
          <FiChevronRight />
        </button>
      </div>
    </div>
  );
}

/* ─── Main Page ───────────────────────────────────────────── */
export default function UserManager() {
  const navigate              = useNavigate();
  const { user: currentUser } = useAuth();

  /* List state */
  const [users,      setUsers]      = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [total,      setTotal]      = useState(0);
  const [page,       setPage]       = useState(1);
  const totalPages = Math.ceil(total / LIMIT);

  /* Filter state */
  const [search,     setSearch]     = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  /* Modal state */
  const [editUser,   setEditUser]   = useState(null);

  /* Delete confirm state */
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting,     setDeleting]     = useState(false);

  /* Debounce ref */
  const debounceRef = useRef(null);

  /* Fetch */
  const fetchUsers = useCallback(async (pg, srch, role) => {
    setLoading(true);
    try {
      const params = { page: pg, limit: LIMIT };
      if (srch) params.search = srch.trim();
      if (role) params.role   = role;
      const data = await adminService.listUsers(params);
      setUsers(data.users);
      setTotal(data.pagination?.total ?? data.users.length);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers(page, search, roleFilter);
  }, [page, roleFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearch(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPage(1);
      fetchUsers(1, val, roleFilter);
    }, 400);
  };

  const handleRoleFilter = (e) => {
    setRoleFilter(e.target.value);
    setPage(1);
  };

  const handleClear = () => {
    setSearch('');
    setRoleFilter('');
    setPage(1);
    fetchUsers(1, '', '');
  };

  const handlePage = (p) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaved = (updatedUser) => {
    setUsers((prev) =>
      prev.map((u) => (u._id === updatedUser._id ? updatedUser : u))
    );
  };

  /* Delete */
  const handleDeleteClick = (user) => {
    if (user._id === currentUser._id) {
      toast.error('You cannot deactivate your own account.');
      return;
    }
    setDeleteTarget(user);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminService.deleteUser(deleteTarget._id);
      toast.success(`${deleteTarget.name} has been deactivated.`);
      setDeleteTarget(null);
      fetchUsers(page, search, roleFilter);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = search || roleFilter;

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <button className={styles.backBtn} onClick={() => navigate('/admin')}>
            <FiArrowLeft /> Admin
          </button>
          <h1 className={styles.title}>
            User <span>Management</span>
          </h1>
          {!loading && <span className={styles.totalBadge}>{total} users</span>}
        </div>
      </div>

      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <FiSearch />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search by name or email…"
            value={search}
            onChange={handleSearchChange}
            autoComplete="off"
          />
        </div>
        <select
          className={styles.filterSelect}
          value={roleFilter}
          onChange={handleRoleFilter}
        >
          <option value="">All Roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
          ))}
        </select>
        {hasFilters && (
          <button className={styles.clearBtn} onClick={handleClear}>
            Clear Filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className={styles.tableCard}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last Login</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr className={styles.stateRow}>
                  <td colSpan={6}>
                    <div className={styles.spinner} />
                    <p>Loading users…</p>
                  </td>
                </tr>
              )}

              {!loading && users.length === 0 && (
                <tr className={styles.stateRow}>
                  <td colSpan={6}>
                    <span className={styles.emptyIcon}>👤</span>
                    <span className={styles.emptyText}>
                      {hasFilters ? 'No users match your filters' : 'No users found'}
                    </span>
                    <span className={styles.emptySubtext}>
                      {hasFilters && (
                        <button
                          className={styles.clearBtn}
                          onClick={handleClear}
                          style={{ display: 'inline-block', marginTop: '0.5rem' }}
                        >
                          Clear Filters
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
              )}

              {!loading && users.map((u) => {
                const isSelf = u._id === currentUser._id;
                return (
                  <tr key={u._id} className={isSelf ? styles.selfRow : ''}>
                    <td>
                      <div className={styles.userCell}>
                        <div className={styles.avatar}>
                          {u.avatarUrl ? (
                            <img src={u.avatarUrl} alt={u.name} />
                          ) : (
                            <span>{getInitials(u.name)}</span>
                          )}
                        </div>
                        <div>
                          <span className={styles.userName}>
                            {u.name}
                            {isSelf && <span className={styles.youTag}>You</span>}
                          </span>
                          <span className={styles.userEmail}>{u.email}</span>
                        </div>
                      </div>
                    </td>
                    <td><RoleBadge role={u.role} /></td>
                    <td><StatusBadge user={u} /></td>
                    <td>
                      {u.lastLoginAt
                        ? <span className={styles.dateText}>{formatDate(u.lastLoginAt)}</span>
                        : <span className={styles.neverText}>Never</span>
                      }
                    </td>
                    <td>
                      <span className={styles.dateText}>{formatDate(u.createdAt)}</span>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <button
                          className={styles.editBtn}
                          onClick={() => setEditUser(u)}
                          title={`Edit ${u.name}`}
                          aria-label={`Edit ${u.name}`}
                        >
                          <FiEdit2 />
                        </button>
                        <button
                          className={styles.deleteBtn}
                          onClick={() => handleDeleteClick(u)}
                          disabled={isSelf}
                          title={isSelf ? 'Cannot deactivate yourself' : `Deactivate ${u.name}`}
                          aria-label={`Deactivate ${u.name}`}
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={totalPages} onPage={handlePage} />
      </div>

      {/* Edit Modal */}
      <AnimatePresence>
        {editUser && (
          <EditModal
            user={editUser}
            currentUser={currentUser}
            onClose={() => setEditUser(null)}
            onSaved={handleSaved}
          />
        )}
      </AnimatePresence>

      {/* Delete Confirm Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        variant="danger"
        title={`Deactivate ${deleteTarget?.name ?? 'user'}?`}
        message="They will be logged out and cannot log in until reactivated by an admin."
        confirmText="Deactivate"
        cancelText="Keep Active"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}