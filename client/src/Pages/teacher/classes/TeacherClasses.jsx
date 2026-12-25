// client/src/Pages/teacher/classes/TeacherClasses.jsx

import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiPlus, FiLayers, FiUsers, FiArchive,
  FiArrowRight, FiRefreshCw, FiCode,
  FiCalendar, FiChevronDown,
} from 'react-icons/fi';
import toast                    from 'react-hot-toast';
import { classGroupService }    from '@/services/classGroupService';
import ConfirmModal             from '@/Components/ConfirmModal/ConfirmModal';
import styles                   from './TeacherClasses.module.scss';

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  show:   (i) => ({ opacity: 1, y: 0, transition: { delay: i * 0.06 } }),
};

function formatDate(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export default function TeacherClasses() {
  const navigate = useNavigate();

  const [classes,       setClasses]       = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [tab,           setTab]           = useState('active');   // 'active' | 'archived'
  const [archiveTarget, setArchiveTarget] = useState(null);       // class to archive
  const [restoreTarget, setRestoreTarget] = useState(null);       // class to restore
  const [acting,        setActing]        = useState(false);

  const load = useCallback(async (status = tab) => {
    setLoading(true);
    try {
      const data = await classGroupService.list({ status, limit: 50 });
      setClasses(data.classes || []);
    } catch {
      toast.error('Could not load classes');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => { load(tab); }, [tab]); // eslint-disable-line

  // ── Archive ──────────────────────────────────────────
  const handleArchive = async () => {
    if (!archiveTarget) return;
    setActing(true);
    try {
      await classGroupService.archive(archiveTarget._id);
      toast.success(`"${archiveTarget.name}" archived`);
      setArchiveTarget(null);
      load(tab);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not archive class');
    } finally {
      setActing(false);
    }
  };

  // ── Restore ──────────────────────────────────────────
  const handleRestore = async () => {
    if (!restoreTarget) return;
    setActing(true);
    try {
      await classGroupService.restore(restoreTarget._id);
      toast.success(`"${restoreTarget.name}" restored`);
      setRestoreTarget(null);
      load(tab);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not restore class');
    } finally {
      setActing(false);
    }
  };

  // ── Loading ──────────────────────────────────────────
  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loaderWrap}>
          <div className={styles.spinner} />
          <span>Loading classes…</span>
        </div>
      </div>
    );
  }

  const activeCount   = tab === 'active'   ? classes.length : '—';
  const archivedCount = tab === 'archived' ? classes.length : '—';

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Page header ──────────────────────────── */}
        <div className={styles.pageHeader}>
          <div className={styles.headerLeft}>
            <div className={styles.headerIcon}><FiLayers /></div>
            <div>
              <h1 className={styles.title}>
                My <span>Classes</span>
              </h1>
              <p className={styles.subtitle}>
                Manage your class groups and student rosters
              </p>
            </div>
          </div>
          <Link to="/teacher/classes/new" className={styles.createBtn}>
            <FiPlus size={16} /> New Class
          </Link>
        </div>

        {/* ── Tabs ─────────────────────────────────── */}
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${tab === 'active' ? styles.tabActive : ''}`}
            onClick={() => setTab('active')}
          >
            <FiLayers size={14} /> Active
            {tab === 'active' && classes.length > 0 && (
              <span className={styles.tabBadge}>{classes.length}</span>
            )}
          </button>
          <button
            className={`${styles.tab} ${tab === 'archived' ? styles.tabActive : ''}`}
            onClick={() => setTab('archived')}
          >
            <FiArchive size={14} /> Archived
            {tab === 'archived' && classes.length > 0 && (
              <span className={styles.tabBadge}>{classes.length}</span>
            )}
          </button>
        </div>

        {/* ── Empty state ───────────────────────────── */}
        {classes.length === 0 && (
          <motion.div
            className={styles.emptyState}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {tab === 'active' ? (
              <>
                <span className={styles.emptyEmoji}>🏫</span>
                <h3>No classes yet</h3>
                <p>Create your first class to start organizing your students.</p>
                <Link to="/teacher/classes/new" className={styles.emptyBtn}>
                  <FiPlus size={14} /> Create First Class
                </Link>
              </>
            ) : (
              <>
                <span className={styles.emptyEmoji}>📦</span>
                <h3>No archived classes</h3>
                <p>Archived classes will appear here.</p>
              </>
            )}
          </motion.div>
        )}

        {/* ── Class grid ───────────────────────────── */}
        {classes.length > 0 && (
          <div className={styles.grid}>
            <AnimatePresence>
              {classes.map((cls, i) => (
                <motion.div
                  key={cls._id}
                  className={`${styles.card} ${cls.status === 'archived' ? styles.cardArchived : ''}`}
                  custom={i}
                  variants={cardVariants}
                  initial="hidden"
                  animate="show"
                  layout
                >
                  {/* Card header */}
                  <div className={styles.cardHeader}>
                    <div className={styles.cardIcon}>
                      <FiLayers size={18} />
                    </div>
                    <div className={styles.cardMeta}>
                      {cls.status === 'archived' && (
                        <span className={styles.archivedChip}>
                          <FiArchive size={10} /> Archived
                        </span>
                      )}
                      {cls.semester && (
                        <span className={styles.semesterChip}>
                          {cls.semester}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Class name + description */}
                  <h3 className={styles.cardName}>{cls.name}</h3>
                  {cls.description && (
                    <p className={styles.cardDesc}>{cls.description}</p>
                  )}

                  {/* Stats row */}
                  <div className={styles.cardStats}>
                    <div className={styles.statItem}>
                      <FiUsers size={13} />
                      <span>{cls.studentCount || 0} student{cls.studentCount !== 1 ? 's' : ''}</span>
                    </div>
                    {cls.academicYear && (
                      <div className={styles.statItem}>
                        <FiCalendar size={13} />
                        <span>{cls.academicYear}</span>
                      </div>
                    )}
                  </div>

                  {/* Invite code */}
                  <div className={styles.codeRow}>
                    <FiCode size={12} />
                    <span className={styles.codeLabel}>Code:</span>
                    <code className={styles.codeVal}>{cls.code}</code>
                  </div>

                  {/* Co-teachers */}
                  {cls.coTeachers?.length > 0 && (
                    <div className={styles.coTeacherRow}>
                      <FiUsers size={12} />
                      <span>
                        {cls.coTeachers.length} co-teacher{cls.coTeachers.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                  )}

                  {/* Created date */}
                  <div className={styles.createdAt}>
                    Created {formatDate(cls.createdAt)}
                  </div>

                  {/* Card actions */}
                  <div className={styles.cardActions}>
                    {cls.status === 'active' ? (
                      <>
                        <button
                          className={styles.viewBtn}
                          onClick={() => navigate(`/teacher/classes/${cls._id}`)}
                        >
                          Open Class <FiArrowRight size={13} />
                        </button>
                        <button
                          className={styles.archiveBtn}
                          onClick={() => setArchiveTarget(cls)}
                          title="Archive class"
                        >
                          <FiArchive size={14} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className={styles.viewBtn}
                          onClick={() => navigate(`/teacher/classes/${cls._id}`)}
                        >
                          View <FiArrowRight size={13} />
                        </button>
                        <button
                          className={styles.restoreBtn}
                          onClick={() => setRestoreTarget(cls)}
                          title="Restore class"
                        >
                          <FiRefreshCw size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

      </div>

      {/* ── Archive confirm modal ─────────────────── */}
      <ConfirmModal
        isOpen={Boolean(archiveTarget)}
        variant="warning"
        title={`Archive "${archiveTarget?.name}"?`}
        message="The class will be archived. Students and history are preserved. You can restore it anytime."
        confirmText="Archive"
        cancelText="Cancel"
        loading={acting}
        onConfirm={handleArchive}
        onCancel={() => setArchiveTarget(null)}
      />

      {/* ── Restore confirm modal ─────────────────── */}
      <ConfirmModal
        isOpen={Boolean(restoreTarget)}
        variant="info"
        title={`Restore "${restoreTarget?.name}"?`}
        message="This class will become active again. Students can be added and assignments created."
        confirmText="Restore"
        cancelText="Cancel"
        loading={acting}
        onConfirm={handleRestore}
        onCancel={() => setRestoreTarget(null)}
      />
    </div>
  );
}