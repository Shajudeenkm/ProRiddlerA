// client/src/Pages/admin/AdminClasses.jsx

import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiLayers, FiSearch, FiX, FiRefreshCw,
  FiUsers, FiHome, FiFilter, FiChevronLeft,
  FiChevronRight, FiEye, FiArchive, FiClock,
  FiCheckCircle, FiAlertCircle, FiCalendar,
} from 'react-icons/fi';
import toast                  from 'react-hot-toast';
import { classGroupService }  from '@/services/classGroupService';
import styles                 from './AdminClasses.module.scss';

/* ════════════════════════════════════════════════════
   CONSTANTS
════════════════════════════════════════════════════ */
const PAGE_SIZE = 20;

const STATUS_FILTERS = [
  { value: 'all',      label: 'All Classes' },
  { value: 'active',   label: 'Active' },
  { value: 'archived', label: 'Archived' },
];

/* ════════════════════════════════════════════════════
   HELPERS
════════════════════════════════════════════════════ */
function timeAgo(date) {
  if (!date) return '—';
  const diff   = Date.now() - new Date(date).getTime();
  const days   = Math.floor(diff / 86400000);
  const months = Math.floor(days / 30);
  if (days  < 1)   return 'today';
  if (days  < 30)  return `${days}d ago`;
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

function getInitials(name) {
  return (name || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

/* ════════════════════════════════════════════════════
   STAT CARD (summary row)
════════════════════════════════════════════════════ */
function SummaryCard({ icon: Icon, label, value, color }) {
  return (
    <div className={styles.summaryCard} style={{ '--accent': color }}>
      <div className={styles.summaryIcon} style={{ background: color }}>
        <Icon size={18} />
      </div>
      <div>
        <div className={styles.summaryValue}>{value ?? '—'}</div>
        <div className={styles.summaryLabel}>{label}</div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   CLASS ROW CARD
════════════════════════════════════════════════════ */
function ClassCard({ cls }) {
  const navigate = useNavigate();
  const isArchived = cls.status === 'archived';

  return (
    <motion.div
      className={`${styles.classCard} ${isArchived ? styles.classCardArchived : ''}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      layout
    >
      {/* Left — initials avatar */}
      <div className={styles.classAvatar}>
        <span>{getInitials(cls.name)}</span>
      </div>

      {/* Center — info */}
      <div className={styles.classInfo}>
        <div className={styles.classNameRow}>
          <h3 className={styles.className}>{cls.name}</h3>

          {/* Status badge */}
          {isArchived ? (
            <span className={styles.badgeArchived}>
              <FiArchive size={10} /> Archived
            </span>
          ) : (
            <span className={styles.badgeActive}>
              <FiCheckCircle size={10} /> Active
            </span>
          )}

          {/* Semester chip */}
          {cls.semester && (
            <span className={styles.semesterChip}>{cls.semester}</span>
          )}
        </div>

        <div className={styles.classMeta}>
          {/* Invite code */}
          <span className={styles.metaCode}>
            <code>{cls.code}</code>
          </span>

          {/* College */}
          {cls.college?.name && (
            <span className={styles.metaCollege}>
              <FiHome size={11} /> {cls.college.name}
            </span>
          )}

          {/* Owner */}
          {cls.owner?.name && (
            <span className={styles.metaOwner}>
              <FiUsers size={11} /> {cls.owner.name}
            </span>
          )}

          {/* Academic year */}
          {cls.academicYear && (
            <span className={styles.metaYear}>
              <FiCalendar size={11} /> {cls.academicYear}
            </span>
          )}

          {/* Created */}
          <span className={styles.metaDate}>
            <FiClock size={11} /> {timeAgo(cls.createdAt)}
          </span>
        </div>

        <div className={styles.classStats}>
          <span>
            <FiUsers size={11} />
            {cls.studentCount ?? cls.students?.length ?? 0} students
          </span>
          {cls.coTeachers?.length > 0 && (
            <span>
              <FiUsers size={11} />
              {cls.coTeachers.length} co-teacher{cls.coTeachers.length !== 1 ? 's' : ''}
            </span>
          )}
          {cls.assignmentCount != null && (
            <span>
              <FiLayers size={11} />
              {cls.assignmentCount} assignment{cls.assignmentCount !== 1 ? 's' : ''}
            </span>
          )}
          {cls.avgClassScore != null && (
            <span className={styles.avgScore}>
              Avg {cls.avgClassScore}%
            </span>
          )}
        </div>
      </div>

      {/* Right — action */}
      <div className={styles.classActions}>
        <button
          className={styles.viewBtn}
          onClick={() => navigate(`/teacher/classes/${cls._id}`)}
          title="Open class detail"
        >
          <FiEye size={14} /> View
        </button>
      </div>
    </motion.div>
  );
}

/* ════════════════════════════════════════════════════
   EMPTY STATE
════════════════════════════════════════════════════ */
function EmptyState({ search, status }) {
  return (
    <div className={styles.emptyState}>
      <span className={styles.emptyIcon}>🏫</span>
      <h3>No classes found</h3>
      <p>
        {search
          ? `No results for "${search}"`
          : status === 'archived'
            ? 'No archived classes on the platform'
            : status === 'active'
              ? 'No active classes yet'
              : 'No classes on the platform yet'}
      </p>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   MAIN PAGE
════════════════════════════════════════════════════ */
export default function AdminClasses() {
  const [classes,    setClasses]    = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [search,     setSearch]     = useState('');
  const [status,     setStatus]     = useState('all');
  const [page,       setPage]       = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total,      setTotal]      = useState(0);

  // Summary stats (derived from first full load)
  const [summary, setSummary] = useState({
    total: null, active: null, archived: null, avgStudents: null,
  });

  const searchTimer = useRef(null);
  const firstLoad   = useRef(true);

  /* ── Load ───────────────────────────────────────── */
  const load = useCallback(async (pg = 1, q = search, st = status) => {
    setLoading(true);
    try {
      const data = await classGroupService.list({
        status: st,
        page:   pg,
        limit:  PAGE_SIZE,
        search: q || undefined,
      });

      const list = data.classes || [];
      setClasses(list);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.pages || 1);
      setPage(pg);

      // Build summary stats on first load (status='all', no search)
      if (firstLoad.current && st === 'all' && !q) {
        firstLoad.current = false;
        const activeCount   = list.filter(c => c.status === 'active').length;
        const archivedCount = list.filter(c => c.status === 'archived').length;
        const avgStudents   = list.length > 0
          ? Math.round(
              list.reduce((acc, c) => acc + (c.studentCount ?? c.students?.length ?? 0), 0)
              / list.length
            )
          : 0;
        setSummary({
          total:       data.pagination?.total || 0,
          active:      activeCount,
          archived:    archivedCount,
          avgStudents,
        });
      }
    } catch {
      toast.error('Failed to load classes');
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => { load(1); }, []); // eslint-disable-line

  /* ── Debounced search ───────────────────────────── */
  const handleSearch = (val) => {
    setSearch(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => load(1, val, status), 400);
  };

  /* ── Status filter ──────────────────────────────── */
  const handleStatus = (val) => {
    setStatus(val);
    load(1, search, val);
  };

  /* ── Pagination ─────────────────────────────────── */
  const goPage = (pg) => {
    if (pg >= 1 && pg <= totalPages) load(pg);
  };

  /* ── Render ─────────────────────────────────────── */
  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Page header ─────────────────────── */}
        <div className={styles.pageHeader}>
          <div className={styles.headerLeft}>
            <div className={styles.headerIcon}><FiLayers /></div>
            <div>
              <h1 className={styles.title}>
                Class <span>Overview</span>
              </h1>
              <p className={styles.subtitle}>
                Platform-wide read-only view of all class groups
              </p>
            </div>
          </div>
          <button
            className={styles.refreshBtn}
            onClick={() => load(page)}
            title="Refresh"
          >
            <FiRefreshCw size={14} /> Refresh
          </button>
        </div>

        {/* ── Summary cards ───────────────────── */}
        <div className={styles.summaryGrid}>
          <SummaryCard
            icon={FiLayers}
            label="Total Classes"
            value={summary.total}
            color="#08135c"
          />
          <SummaryCard
            icon={FiCheckCircle}
            label="Active"
            value={summary.active}
            color="#28a745"
          />
          <SummaryCard
            icon={FiArchive}
            label="Archived"
            value={summary.archived}
            color="#6b7280"
          />
          <SummaryCard
            icon={FiUsers}
            label="Avg Students / Class"
            value={summary.avgStudents}
            color="#0891b2"
          />
        </div>

        {/* ── Toolbar ─────────────────────────── */}
        <div className={styles.toolbar}>
          {/* Search */}
          <div className={styles.searchWrap}>
            <FiSearch size={15} className={styles.searchIcon} />
            <input
              type="text"
              value={search}
              onChange={e => handleSearch(e.target.value)}
              placeholder="Search by class name or code…"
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

          {/* Status filter */}
          <div className={styles.filterRow}>
            <FiFilter size={14} className={styles.filterIcon} />
            {STATUS_FILTERS.map(opt => (
              <button
                key={opt.value}
                className={`${styles.filterChip} ${status === opt.value ? styles.filterActive : ''}`}
                onClick={() => handleStatus(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Result count */}
        {!loading && (
          <p className={styles.resultCount}>
            Showing <strong>{classes.length}</strong> of <strong>{total}</strong> classes
            {search && <> for "<em>{search}</em>"</>}
          </p>
        )}

        {/* ── Class list ──────────────────────── */}
        {loading ? (
          <div className={styles.loaderWrap}>
            <div className={styles.loaderSpinner} />
            <span>Loading classes…</span>
          </div>
        ) : classes.length === 0 ? (
          <EmptyState search={search} status={status} />
        ) : (
          <AnimatePresence mode="popLayout">
            <div className={styles.classList}>
              {classes.map(cls => (
                <ClassCard key={cls._id} cls={cls} />
              ))}
            </div>
          </AnimatePresence>
        )}

        {/* ── Pagination ──────────────────────── */}
        {totalPages > 1 && (
          <div className={styles.pagination}>
            <button
              className={styles.pageBtn}
              onClick={() => goPage(page - 1)}
              disabled={page === 1 || loading}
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
              disabled={page === totalPages || loading}
            >
              <FiChevronRight size={16} />
            </button>
          </div>
        )}

      </div>
    </div>
  );
}