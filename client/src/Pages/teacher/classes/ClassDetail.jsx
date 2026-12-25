// client/src/Pages/teacher/classes/ClassDetail.jsx

import { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useNavigate }     from 'react-router-dom';
import { motion, AnimatePresence }          from 'framer-motion';
import {
  FiArrowLeft, FiLayers, FiUsers, FiCode,
  FiUserPlus, FiUserMinus, FiArchive, FiRefreshCw,
  FiChevronsUp, FiShare2, FiBarChart2, FiEdit2,
  FiCheck, FiX, FiAlertCircle, FiCopy, FiCalendar,
  FiTrash2, FiFileText, FiArrowRight, FiClock,
  FiTarget, FiAward,
} from 'react-icons/fi';
import toast                 from 'react-hot-toast';
import { classGroupService } from '@/services/classGroupService';
import { teacherService }    from '@/services/teacherService';
import ConfirmModal          from '@/Components/ConfirmModal/ConfirmModal';
import { useAuth }           from '@/store/AuthContext';
import styles                from './ClassDetail.module.scss';

function formatDate(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

function getInitials(name) {
  return (name || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

// Safe ID comparison — handles populated docs vs raw ObjectIds
function idEquals(a, b) {
  if (!a || !b) return false;
  const aId = a._id ? a._id.toString() : a.toString();
  const bId = b._id ? b._id.toString() : b.toString();
  return aId === bId;
}

/* ══════════════════════════════════════════════════════════════
   REPORTS TAB SUB-COMPONENT (Milestone 2.5 NEW)
══════════════════════════════════════════════════════════════ */
function ReportsTab({ classId, className }) {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    classGroupService.getReports(classId)
      .then(d => { if (active) setData(d); })
      .catch(() => { if (active) toast.error('Could not load reports'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId]);

  if (loading) {
    return (
      <div className={styles.loaderWrap}>
        <div className={styles.spinner} />
        <span>Loading reports…</span>
      </div>
    );
  }

  if (!data || data.assignmentCount === 0) {
    return (
      <div className={styles.emptyState}>
        <span className={styles.emptyEmoji}>📋</span>
        <h3>No assignments sent yet</h3>
        <p>
          When you assign a quiz to <strong>{className}</strong>,
          reports will appear here showing each student's performance.
        </p>
        <Link to="/teacher/assignments/new" className={styles.emptyBtn}>
          <FiFileText size={14} /> Create Assignment
        </Link>
      </div>
    );
  }

  const { summary, reports, studentCount, assignmentCount } = data;

  return (
    <div className={styles.reportsTab}>

      {/* Class-wide summary stats */}
      <div className={styles.reportsSummary}>
        <h3 className={styles.reportsSummaryTitle}>
          <FiBarChart2 size={14} /> Class Performance Summary
        </h3>
        <div className={styles.reportsStatGrid}>
          <div className={`${styles.reportsStatCard} ${styles.rsc_navy}`}>
            <span className={styles.rscValue}>{assignmentCount}</span>
            <span className={styles.rscLabel}>Assignments</span>
          </div>
          <div className={`${styles.reportsStatCard} ${styles.rsc_red}`}>
            <span className={styles.rscValue}>{studentCount}</span>
            <span className={styles.rscLabel}>Students</span>
          </div>
          <div className={`${styles.reportsStatCard} ${styles.rsc_yellow}`}>
            <span className={styles.rscValue}>{summary.overallAvgPct}%</span>
            <span className={styles.rscLabel}>Overall Avg</span>
          </div>
          <div className={`${styles.reportsStatCard} ${styles.rsc_green}`}>
            <span className={styles.rscValue}>{summary.passRate}%</span>
            <span className={styles.rscLabel}>Pass Rate</span>
          </div>
          <div className={`${styles.reportsStatCard} ${styles.rsc_purple}`}>
            <span className={styles.rscValue}>{summary.totalCompleted}</span>
            <span className={styles.rscLabel}>Completed</span>
          </div>
          <div className={`${styles.reportsStatCard} ${styles.rsc_blue}`}>
            <span className={styles.rscValue}>{summary.totalPassed}</span>
            <span className={styles.rscLabel}>Passed</span>
          </div>
        </div>
      </div>

      {/* Per-assignment list */}
      <div className={styles.reportsListSection}>
        <h3 className={styles.reportsListTitle}>
          <FiFileText size={14} /> Assignment Reports
        </h3>

        <div className={styles.reportsList}>
          {reports.map((r, i) => (
            <motion.div
              key={r._id}
              className={styles.reportCard}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <div className={styles.reportCardLeft}>
                <div className={styles.reportIcon}>
                  <FiFileText size={16} />
                </div>
                <div className={styles.reportInfo}>
                  <div className={styles.reportTitleRow}>
                    <strong className={styles.reportTitle}>{r.title}</strong>
                    <span className={`${styles.reportStatusChip} ${styles[`rs_${r.status}`]}`}>
                      {r.status}
                    </span>
                  </div>
                  <div className={styles.reportMeta}>
                    {r.quiz && (
                      <span>{r.quiz.displayName} · Level {r.level}</span>
                    )}
                    <span className={styles.reportMode}>
                      <FiAward size={11} /> {r.mode}
                    </span>
                    <span>Created {formatDate(r.createdAt)}</span>
                    {r.closesAt && (
                      <span>
                        <FiClock size={11} /> Closes {formatDate(r.closesAt)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className={styles.reportCardStats}>
                <div className={styles.reportStat}>
                  <strong>{r.totalCompleted}/{r.totalAssigned}</strong>
                  <span>Done</span>
                </div>
                <div className={styles.reportStat}>
                  <strong>{r.avgPct}%</strong>
                  <span>Avg</span>
                </div>
                <div className={styles.reportStat}>
                  <strong>{r.passRate}%</strong>
                  <span>Pass</span>
                </div>
              </div>

              <Link
                to={`/teacher/assignments/${r._id}`}
                className={styles.reportViewBtn}
                title="View full assignment results"
              >
                Open <FiArrowRight size={13} />
              </Link>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Create new assignment CTA */}
      <div className={styles.reportsCta}>
        <FiTarget size={16} />
        <div>
          <strong>Send another assignment to this class</strong>
          <span>Quiz your students again — track progress over time</span>
        </div>
        <Link
          to="/teacher/assignments/new"
          className={styles.reportsCtaBtn}
        >
          <FiFileText size={13} /> Create Assignment
        </Link>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════════════════════════ */
export default function ClassDetail() {
  const { id }       = useParams();
  const navigate     = useNavigate();
  const { user }     = useAuth();

  /* ── Data state ─────────────────────────────────────── */
  const [classGroup,    setClassGroup]    = useState(null);
  const [analytics,     setAnalytics]    = useState(null);
  const [loading,       setLoading]      = useState(true);
  // Milestone 2.5: tabs now include 'reports'
  const [activeTab,     setActiveTab]    = useState('students');

  /* ── Edit state ─────────────────────────────────────── */
  const [editOpen,      setEditOpen]     = useState(false);
  const [editName,      setEditName]     = useState('');
  const [editDesc,      setEditDesc]     = useState('');
  const [editSemester,  setEditSemester] = useState('');
  const [editYear,      setEditYear]     = useState('');
  const [editSaving,    setEditSaving]   = useState(false);

  /* ── Add students state ─────────────────────────────── */
  const [addOpen,       setAddOpen]      = useState(false);
  const [allStudents,   setAllStudents]  = useState([]);
  const [loadingStu,    setLoadingStu]   = useState(false);
  const [selectedStu,   setSelectedStu] = useState([]);
  const [addSaving,     setAddSaving]   = useState(false);
  const [stuSearch,     setStuSearch]   = useState('');

  /* ── Co-teacher state ───────────────────────────────── */
  const [coTeachOpen,   setCoTeachOpen]  = useState(false);
  const [coTeachId,     setCoTeachId]    = useState('');
  const [coTeachSaving, setCoTeachSaving] = useState(false);

  /* ── Promote state ──────────────────────────────────── */
  const [promoteOpen,   setPromoteOpen]  = useState(false);
  const [newName,       setNewName]      = useState('');
  const [newSemester,   setNewSemester]  = useState('');
  const [newYear,       setNewYear]      = useState('');
  const [archiveOld,    setArchiveOld]   = useState(true);
  const [copyStudents,  setCopyStudents] = useState(true);
  const [promoteSaving, setPromoteSaving] = useState(false);

  /* ── Confirm modals ─────────────────────────────────── */
  const [removeTarget,  setRemoveTarget] = useState(null);
  const [archiveOpen,   setArchiveOpen]  = useState(false);
  const [acting,        setActing]       = useState(false);

  /* ── Code copied ────────────────────────────────────── */
  const [codeCopied,    setCodeCopied]   = useState(false);

  // ── Load class ─────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await classGroupService.get(id);
      setClassGroup(data.classGroup);
      setEditName(data.classGroup.name     || '');
      setEditDesc(data.classGroup.description  || '');
      setEditSemester(data.classGroup.semester || '');
      setEditYear(data.classGroup.academicYear || '');
      setNewName(data.classGroup.name ? `${data.classGroup.name} (Next)` : '');
      setNewSemester('');
      setNewYear(data.classGroup.academicYear || '');
    } catch {
      toast.error('Could not load class');
      navigate('/teacher/classes');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  const loadAnalytics = useCallback(async () => {
    try {
      const data = await classGroupService.getAnalytics(id);
      setAnalytics(data);
    } catch { /* silent */ }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (activeTab === 'analytics') loadAnalytics();
  }, [activeTab, loadAnalytics]);

  // ── Copy invite code ─────────────────────────────────
  const handleCopyCode = () => {
    if (!classGroup?.code) return;
    navigator.clipboard.writeText(classGroup.code)
      .then(() => {
        setCodeCopied(true);
        setTimeout(() => setCodeCopied(false), 2000);
        toast.success('Invite code copied!');
      })
      .catch(() => toast.error('Could not copy'));
  };

  const handleCopyLink = () => {
    const link = `${window.location.origin}/join-class/${classGroup?.code}`;
    navigator.clipboard.writeText(link)
      .then(() => toast.success('Join link copied!'))
      .catch(() => toast.error('Could not copy'));
  };

  // ── Edit class ────────────────────────────────────────
  const handleEdit = async (e) => {
    e.preventDefault();
    if (!editName.trim()) return;
    setEditSaving(true);
    try {
      const data = await classGroupService.update(id, {
        name:         editName.trim(),
        description:  editDesc.trim(),
        semester:     editSemester.trim(),
        academicYear: editYear.trim(),
      });
      setClassGroup(prev => ({ ...prev, ...data.classGroup }));
      toast.success('Class updated');
      setEditOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update class');
    } finally {
      setEditSaving(false);
    }
  };

  // ── Load all approved students for add modal ──────────
  const openAddStudents = async () => {
    setAddOpen(true);
    setSelectedStu([]);
    setStuSearch('');
    setLoadingStu(true);
    try {
      const data = await teacherService.getStudents({ status: 'active', limit: 200 });
      const all  = data.relationships || data.students || [];

      const existingIds = new Set(
        (classGroup?.studentDocs || []).map(s => s._id.toString())
      );
      const filtered = all.filter(rel => {
        const stu = rel.student || rel;
        return !existingIds.has(stu._id?.toString());
      });
      setAllStudents(filtered);
    } catch {
      toast.error('Could not load students');
    } finally {
      setLoadingStu(false);
    }
  };

  const toggleSelectStu = (sid) => {
    setSelectedStu(prev =>
      prev.includes(sid) ? prev.filter(x => x !== sid) : [...prev, sid]
    );
  };

  const handleAddStudents = async () => {
    if (!selectedStu.length) return;
    setAddSaving(true);
    try {
      await classGroupService.addStudents(id, selectedStu);
      toast.success(`${selectedStu.length} student(s) added`);
      setAddOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add students');
    } finally {
      setAddSaving(false);
    }
  };

  // ── Remove student ────────────────────────────────────
  const handleRemoveStudent = async () => {
    if (!removeTarget) return;
    setActing(true);
    try {
      await classGroupService.removeStudent(id, removeTarget);
      toast.success('Student removed from class');
      setRemoveTarget(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not remove student');
    } finally {
      setActing(false);
    }
  };

  // ── Add co-teacher ────────────────────────────────────
  const handleAddCoTeacher = async (e) => {
    e.preventDefault();
    if (!coTeachId.trim()) return;
    setCoTeachSaving(true);
    try {
      await classGroupService.addCoTeacher(id, coTeachId.trim());
      toast.success('Co-teacher added');
      setCoTeachOpen(false);
      setCoTeachId('');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add co-teacher');
    } finally {
      setCoTeachSaving(false);
    }
  };

  // ── Remove co-teacher ─────────────────────────────────
  const handleRemoveCoTeacher = async (teacherId) => {
    try {
      await classGroupService.removeCoTeacher(id, teacherId);
      toast.success('Co-teacher removed');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not remove co-teacher');
    }
  };

  // ── Archive ───────────────────────────────────────────
  const handleArchive = async () => {
    setActing(true);
    try {
      await classGroupService.archive(id);
      toast.success('Class archived');
      setArchiveOpen(false);
      navigate('/teacher/classes');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not archive');
    } finally {
      setActing(false);
    }
  };

  // ── Promote ───────────────────────────────────────────
  const handlePromote = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setPromoteSaving(true);
    try {
      const data = await classGroupService.promote(id, {
        newName:      newName.trim(),
        newSemester:  newSemester.trim(),
        academicYear: newYear.trim(),
        archiveOld,
        copyStudents,
      });
      toast.success(`Promoted to "${newName.trim()}"!`);
      setPromoteOpen(false);
      const newId = data.newClass?._id;
      if (newId) navigate(`/teacher/classes/${newId}`);
      else       navigate('/teacher/classes');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not promote class');
    } finally {
      setPromoteSaving(false);
    }
  };

  // ── Loading ───────────────────────────────────────────
  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loaderWrap}>
          <div className={styles.spinner} />
          <span>Loading class…</span>
        </div>
      </div>
    );
  }

  if (!classGroup) return null;

  // Milestone 2.5: FIXED owner check uses safe idEquals helper
  const isOwner    = idEquals(classGroup.owner, user?._id);
  const isArchived = classGroup.status === 'archived';
  const students   = classGroup.studentDocs || [];
  const coTeachers = classGroup.coTeachers  || [];

  const filteredAllStu = allStudents.filter(rel => {
    const stu = rel.student || rel;
    const q   = stuSearch.toLowerCase();
    return (
      (stu.name  || '').toLowerCase().includes(q) ||
      (stu.email || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Back ──────────────────────────────────── */}
        <Link to="/teacher/classes" className={styles.back}>
          <FiArrowLeft /> Back to Classes
        </Link>

        {/* ── Page header ───────────────────────────── */}
        <div className={styles.pageHeader}>
          <div className={styles.headerLeft}>
            <div className={styles.headerIcon}><FiLayers /></div>
            <div>
              <div className={styles.nameRow}>
                <h1 className={styles.title}>{classGroup.name}</h1>
                {isArchived && (
                  <span className={styles.archivedBadge}>
                    <FiArchive size={11} /> Archived
                  </span>
                )}
              </div>
              <div className={styles.metaRow}>
                {classGroup.semester && (
                  <span className={styles.metaChip}>{classGroup.semester}</span>
                )}
                {classGroup.academicYear && (
                  <span className={styles.metaChip}>{classGroup.academicYear}</span>
                )}
                <span className={styles.metaChip}>
                  <FiUsers size={11} /> {classGroup.studentCount || 0} students
                </span>
                {classGroup.college && (
                  <span className={styles.metaChip}>
                    🏫 {classGroup.college.name}
                  </span>
                )}
              </div>
            </div>
          </div>

          {!isArchived && isOwner && (
            <div className={styles.headerActions}>
              <Link
                to="/teacher/assignments/new"
                className={styles.assignBtn}
                title="Create an assignment for this class"
              >
                <FiFileText size={14} /> New Assignment
              </Link>
              <button
                className={styles.editBtn}
                onClick={() => setEditOpen(true)}
              >
                <FiEdit2 size={14} /> Edit
              </button>
              <button
                className={styles.promoteBtn}
                onClick={() => setPromoteOpen(true)}
                disabled={!!classGroup.childClass}
                title={classGroup.childClass ? 'Already promoted' : 'Promote to next semester'}
              >
                <FiChevronsUp size={14} /> Promote
              </button>
            </div>
          )}
        </div>

        {/* ── Invite code strip ─────────────────────── */}
        <div className={styles.codeStrip}>
          <div className={styles.codeLeft}>
            <FiCode size={14} />
            <span className={styles.codeLabel}>Class Invite Code</span>
            <code className={styles.codeVal}>{classGroup.code}</code>
          </div>
          <div className={styles.codeRight}>
            <button
              className={`${styles.copyBtn} ${codeCopied ? styles.copyBtnDone : ''}`}
              onClick={handleCopyCode}
            >
              {codeCopied ? <FiCheck size={13} /> : <FiCopy size={13} />}
              {codeCopied ? 'Copied!' : 'Copy Code'}
            </button>
            <button className={styles.copyBtn} onClick={handleCopyLink}>
              <FiShare2 size={13} /> Copy Link
            </button>
          </div>
        </div>

        {/* ── Tabs (Milestone 2.5: added 'reports') ── */}
        <div className={styles.tabs}>
          {[
            { key: 'students',  label: 'Students',  icon: <FiUsers size={13} /> },
            { key: 'reports',   label: 'Reports',   icon: <FiFileText size={13} /> },
            { key: 'analytics', label: 'Analytics', icon: <FiBarChart2 size={13} /> },
            { key: 'settings',  label: 'Settings',  icon: <FiEdit2 size={13} /> },
          ].map(t => (
            <button
              key={t.key}
              className={`${styles.tab} ${activeTab === t.key ? styles.tabActive : ''}`}
              onClick={() => setActiveTab(t.key)}
            >
              {t.icon} {t.label}
              {t.key === 'students' && students.length > 0 && (
                <span className={styles.tabBadge}>{students.length}</span>
              )}
            </button>
          ))}
        </div>

        {/* ══ TAB CONTENT ════════════════════════════ */}
        <AnimatePresence mode="wait">

          {/* ── STUDENTS TAB ───────────────────────── */}
          {activeTab === 'students' && (
            <motion.div
              key="students"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              {!isArchived && (
                <div className={styles.tabToolbar}>
                  <span className={styles.tabCount}>
                    {students.length} active student{students.length !== 1 ? 's' : ''}
                  </span>
                  <button
                    className={styles.addBtn}
                    onClick={openAddStudents}
                  >
                    <FiUserPlus size={14} /> Add Students
                  </button>
                </div>
              )}

              {students.length === 0 ? (
                <div className={styles.emptyState}>
                  <span className={styles.emptyEmoji}>👩‍🎓</span>
                  <h3>No students yet</h3>
                  <p>
                    Share the invite code{' '}
                    <code className={styles.inlineCode}>{classGroup.code}</code>{' '}
                    or add students manually.
                  </p>
                  {!isArchived && (
                    <button
                      className={styles.emptyBtn}
                      onClick={openAddStudents}
                    >
                      <FiUserPlus size={14} /> Add Students
                    </button>
                  )}
                </div>
              ) : (
                <div className={styles.studentGrid}>
                  {students.map((stu, i) => (
                    <motion.div
                      key={stu._id}
                      className={styles.studentCard}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04 }}
                    >
                      <div className={styles.stuAvatar}>
                        {stu.avatarUrl
                          ? <img src={stu.avatarUrl} alt={stu.name} />
                          : getInitials(stu.name)
                        }
                      </div>
                      <div className={styles.stuInfo}>
                        <strong>{stu.name}</strong>
                        <span>{stu.email}</span>
                        <span className={styles.stuJoined}>
                          <FiCalendar size={10} />
                          Joined {formatDate(stu.createdAt)}
                        </span>
                      </div>
                      {!isArchived && (
                        <button
                          className={styles.removeBtn}
                          onClick={() => setRemoveTarget(stu._id)}
                          title="Remove from class"
                        >
                          <FiUserMinus size={14} />
                        </button>
                      )}
                    </motion.div>
                  ))}
                </div>
              )}

              {/* Co-teachers section */}
              <div className={styles.coTeacherSection}>
                <div className={styles.coTeacherHeader}>
                  <h3 className={styles.coTeacherTitle}>
                    <FiUsers size={14} /> Co-Teachers
                    <span className={styles.coCount}>{coTeachers.length}</span>
                  </h3>
                  {!isArchived && isOwner && (
                    <button
                      className={styles.addCoBtn}
                      onClick={() => setCoTeachOpen(true)}
                    >
                      <FiUserPlus size={13} /> Add Co-Teacher
                    </button>
                  )}
                </div>

                {coTeachers.length === 0 ? (
                  <p className={styles.noCoTeachers}>
                    No co-teachers yet. Co-teachers can manage students and create assignments.
                  </p>
                ) : (
                  <div className={styles.coTeacherList}>
                    {coTeachers.map(ct => (
                      <div key={ct._id} className={styles.coTeacherRow}>
                        <div className={styles.coAvatar}>
                          {ct.avatarUrl
                            ? <img src={ct.avatarUrl} alt={ct.name} />
                            : getInitials(ct.name)
                          }
                        </div>
                        <div className={styles.coInfo}>
                          <strong>{ct.name}</strong>
                          <span>{ct.email}</span>
                        </div>
                        {isOwner && !isArchived && (
                          <button
                            className={styles.removeBtn}
                            onClick={() => handleRemoveCoTeacher(ct._id)}
                            title="Remove co-teacher"
                          >
                            <FiX size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* ── REPORTS TAB (Milestone 2.5 NEW) ─────── */}
          {activeTab === 'reports' && (
            <motion.div
              key="reports"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <ReportsTab classId={id} className={classGroup.name} />
            </motion.div>
          )}

          {/* ── ANALYTICS TAB ──────────────────────── */}
          {activeTab === 'analytics' && (
            <motion.div
              key="analytics"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              {!analytics ? (
                <div className={styles.loaderWrap}>
                  <div className={styles.spinner} />
                  <span>Loading analytics…</span>
                </div>
              ) : (
                <>
                  <div className={styles.analyticsGrid}>
                    {[
                      { label: 'Students',      value: analytics.studentCount,  color: 'navy'   },
                      { label: 'Total Attempts', value: analytics.totalAttempts, color: 'red'    },
                      { label: 'Avg Score',      value: `${analytics.avgPct}%`,  color: 'yellow' },
                      { label: 'Pass Rate',      value: `${analytics.passRate}%`,color: 'green'  },
                      { label: 'Perfects',       value: analytics.totalPerfects, color: 'purple' },
                      { label: 'Best Score',     value: `${analytics.bestPct}%`, color: 'blue'   },
                    ].map((stat, i) => (
                      <motion.div
                        key={stat.label}
                        className={`${styles.analyticCard} ${styles[`ac_${stat.color}`]}`}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                      >
                        <div className={styles.acValue}>{stat.value ?? '—'}</div>
                        <div className={styles.acLabel}>{stat.label}</div>
                      </motion.div>
                    ))}
                  </div>

                  {analytics.totalAttempts === 0 && (
                    <div className={styles.emptyState}>
                      <span className={styles.emptyEmoji}>📊</span>
                      <h3>No quiz data yet</h3>
                      <p>Analytics will appear once students start taking quizzes.</p>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}

          {/* ── SETTINGS TAB ───────────────────────── */}
          {activeTab === 'settings' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <div className={styles.settingsGrid}>

                <div className={styles.settingsCard}>
                  <h3 className={styles.settingsTitle}>Class Information</h3>
                  <div className={styles.infoRow}>
                    <span>Name</span>
                    <strong>{classGroup.name}</strong>
                  </div>
                  <div className={styles.infoRow}>
                    <span>Semester</span>
                    <strong>{classGroup.semester || '—'}</strong>
                  </div>
                  <div className={styles.infoRow}>
                    <span>Academic Year</span>
                    <strong>{classGroup.academicYear || '—'}</strong>
                  </div>
                  <div className={styles.infoRow}>
                    <span>College</span>
                    <strong>{classGroup.college?.name || '— (Independent)'}</strong>
                  </div>
                  <div className={styles.infoRow}>
                    <span>Created</span>
                    <strong>{formatDate(classGroup.createdAt)}</strong>
                  </div>
                  <div className={styles.infoRow}>
                    <span>Status</span>
                    <span className={`${styles.statusChip} ${isArchived ? styles.statusArchived : styles.statusActive}`}>
                      {classGroup.status}
                    </span>
                  </div>
                  {classGroup.parentClass && (
                    <div className={styles.infoRow}>
                      <span>Promoted From</span>
                      <strong>{classGroup.parentClass.name}</strong>
                    </div>
                  )}
                  {classGroup.childClass && (
                    <div className={styles.infoRow}>
                      <span>Next Class</span>
                      <Link
                        to={`/teacher/classes/${classGroup.childClass._id}`}
                        className={styles.chainLink}
                      >
                        {classGroup.childClass.name} →
                      </Link>
                    </div>
                  )}
                </div>

                {isOwner && (
                  <div className={`${styles.settingsCard} ${styles.dangerCard}`}>
                    <h3 className={`${styles.settingsTitle} ${styles.dangerTitle}`}>
                      <FiAlertCircle size={14} /> Danger Zone
                    </h3>
                    {!isArchived ? (
                      <>
                        <p className={styles.dangerDesc}>
                          Archiving preserves all student data and assignment history.
                          You can restore this class at any time.
                        </p>
                        <button
                          className={styles.archiveBtn}
                          onClick={() => setArchiveOpen(true)}
                        >
                          <FiArchive size={14} /> Archive Class
                        </button>
                      </>
                    ) : (
                      <>
                        <p className={styles.dangerDesc}>
                          This class is archived. Restore it to allow new students and assignments.
                        </p>
                        <button
                          className={styles.restoreBtn}
                          onClick={async () => {
                            try {
                              await classGroupService.restore(id);
                              toast.success('Class restored');
                              load();
                            } catch (err) {
                              toast.error(err.response?.data?.message || 'Could not restore');
                            }
                          }}
                        >
                          <FiRefreshCw size={14} /> Restore Class
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>

      {/* ══════════════════════════════════════════════
          MODALS
      ══════════════════════════════════════════════ */}

      <AnimatePresence>
        {editOpen && (
          <motion.div
            className={styles.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={e => { if (e.target === e.currentTarget && !editSaving) setEditOpen(false); }}
            data-lenis-prevent
          >
            <motion.div
              className={styles.modal}
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1,    opacity: 1 }}
              exit={{ scale: 0.92,    opacity: 0 }}
              transition={{ type: 'spring', damping: 22, stiffness: 280 }}
              data-lenis-prevent
            >
              <div className={styles.modalHeader}>
                <h2><FiEdit2 size={16} /> Edit Class</h2>
                <button
                  className={styles.modalClose}
                  onClick={() => setEditOpen(false)}
                  disabled={editSaving}
                >
                  <FiX />
                </button>
              </div>

              <form onSubmit={handleEdit}>
                <div className={styles.modalField}>
                  <label>Class Name *</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    maxLength={100}
                    disabled={editSaving}
                    autoFocus
                  />
                </div>
                <div className={styles.modalField}>
                  <label>Description</label>
                  <textarea
                    rows={3}
                    value={editDesc}
                    onChange={e => setEditDesc(e.target.value)}
                    maxLength={300}
                    disabled={editSaving}
                  />
                </div>
                <div className={styles.modalRow}>
                  <div className={styles.modalField}>
                    <label>Semester</label>
                    <input
                      type="text"
                      value={editSemester}
                      onChange={e => setEditSemester(e.target.value)}
                      maxLength={30}
                      disabled={editSaving}
                    />
                  </div>
                  <div className={styles.modalField}>
                    <label>Academic Year</label>
                    <input
                      type="text"
                      value={editYear}
                      onChange={e => setEditYear(e.target.value)}
                      maxLength={20}
                      disabled={editSaving}
                    />
                  </div>
                </div>
                <div className={styles.modalActions}>
                  <button
                    type="button"
                    className={styles.modalCancelBtn}
                    onClick={() => setEditOpen(false)}
                    disabled={editSaving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={styles.modalSaveBtn}
                    disabled={!editName.trim() || editSaving}
                  >
                    {editSaving
                      ? <><span className={styles.btnSpinner} /> Saving…</>
                      : <><FiCheck size={13} /> Save Changes</>
                    }
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {addOpen && (
          <motion.div
            className={styles.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={e => { if (e.target === e.currentTarget && !addSaving) setAddOpen(false); }}
            data-lenis-prevent
          >
            <motion.div
              className={`${styles.modal} ${styles.modalLg}`}
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1,    opacity: 1 }}
              exit={{ scale: 0.92,    opacity: 0 }}
              transition={{ type: 'spring', damping: 22, stiffness: 280 }}
              data-lenis-prevent
            >
              <div className={styles.modalHeader}>
                <h2><FiUserPlus size={16} /> Add Students</h2>
                <button
                  className={styles.modalClose}
                  onClick={() => setAddOpen(false)}
                  disabled={addSaving}
                >
                  <FiX />
                </button>
              </div>

              <div className={styles.stuSearchWrap}>
                <input
                  type="text"
                  placeholder="Search students…"
                  value={stuSearch}
                  onChange={e => setStuSearch(e.target.value)}
                  autoFocus
                />
                <span className={styles.stuSelectedCount}>
                  {selectedStu.length} selected
                </span>
              </div>

              {loadingStu ? (
                <div className={styles.modalLoader}>
                  <div className={styles.spinner} />
                  <span>Loading students…</span>
                </div>
              ) : filteredAllStu.length === 0 ? (
                <div className={styles.modalEmpty}>
                  {stuSearch
                    ? `No students match "${stuSearch}"`
                    : 'All your approved students are already in this class'
                  }
                </div>
              ) : (
                <div className={styles.stuList}>
                  {filteredAllStu.map(rel => {
                    const stu        = rel.student || rel;
                    const isSelected = selectedStu.includes(stu._id);
                    return (
                      <div
                        key={stu._id}
                        className={`${styles.stuRow} ${isSelected ? styles.stuRowSelected : ''}`}
                        onClick={() => toggleSelectStu(stu._id)}
                      >
                        <div className={`${styles.stuCheck} ${isSelected ? styles.stuCheckOn : ''}`}>
                          {isSelected && <FiCheck size={12} />}
                        </div>
                        <div className={styles.stuAv}>
                          {stu.avatarUrl
                            ? <img src={stu.avatarUrl} alt={stu.name} />
                            : getInitials(stu.name)
                          }
                        </div>
                        <div className={styles.stuMeta}>
                          <strong>{stu.name}</strong>
                          <span>{stu.email}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className={styles.modalActions}>
                <button
                  className={styles.modalCancelBtn}
                  onClick={() => setAddOpen(false)}
                  disabled={addSaving}
                >
                  Cancel
                </button>
                <button
                  className={styles.modalSaveBtn}
                  onClick={handleAddStudents}
                  disabled={!selectedStu.length || addSaving}
                >
                  {addSaving
                    ? <><span className={styles.btnSpinner} /> Adding…</>
                    : `Add ${selectedStu.length || ''} Student${selectedStu.length !== 1 ? 's' : ''}`
                  }
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {coTeachOpen && (
          <motion.div
            className={styles.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={e => { if (e.target === e.currentTarget && !coTeachSaving) setCoTeachOpen(false); }}
            data-lenis-prevent
          >
            <motion.div
              className={styles.modal}
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1,    opacity: 1 }}
              exit={{ scale: 0.92,    opacity: 0 }}
              transition={{ type: 'spring', damping: 22, stiffness: 280 }}
              data-lenis-prevent
            >
              <div className={styles.modalHeader}>
                <h2><FiUserPlus size={16} /> Add Co-Teacher</h2>
                <button
                  className={styles.modalClose}
                  onClick={() => setCoTeachOpen(false)}
                  disabled={coTeachSaving}
                >
                  <FiX />
                </button>
              </div>

              <form onSubmit={handleAddCoTeacher}>
                <div className={styles.modalField}>
                  <label>Teacher User ID</label>
                  <input
                    type="text"
                    value={coTeachId}
                    onChange={e => setCoTeachId(e.target.value)}
                    placeholder="Paste the teacher's user ID (24-char hex)"
                    disabled={coTeachSaving}
                    autoFocus
                  />
                  <span className={styles.modalHint}>
                    The teacher must already have an account on Pro Riddler.
                    Ask them to share their user ID from their profile.
                  </span>
                </div>
                <div className={styles.modalActions}>
                  <button
                    type="button"
                    className={styles.modalCancelBtn}
                    onClick={() => setCoTeachOpen(false)}
                    disabled={coTeachSaving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={styles.modalSaveBtn}
                    disabled={coTeachId.trim().length !== 24 || coTeachSaving}
                  >
                    {coTeachSaving
                      ? <><span className={styles.btnSpinner} /> Adding…</>
                      : 'Add Co-Teacher'
                    }
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {promoteOpen && (
          <motion.div
            className={styles.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={e => { if (e.target === e.currentTarget && !promoteSaving) setPromoteOpen(false); }}
            data-lenis-prevent
          >
            <motion.div
              className={styles.modal}
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1,    opacity: 1 }}
              exit={{ scale: 0.92,    opacity: 0 }}
              transition={{ type: 'spring', damping: 22, stiffness: 280 }}
              data-lenis-prevent
            >
              <div className={styles.modalHeader}>
                <h2><FiChevronsUp size={16} /> Promote Class</h2>
                <button
                  className={styles.modalClose}
                  onClick={() => setPromoteOpen(false)}
                  disabled={promoteSaving}
                >
                  <FiX />
                </button>
              </div>

              <form onSubmit={handlePromote}>
                <p className={styles.promoteDesc}>
                  This creates a new class for the next semester. Students can be
                  automatically copied to the new class.
                </p>

                <div className={styles.modalField}>
                  <label>New Class Name *</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                    maxLength={100}
                    disabled={promoteSaving}
                    autoFocus
                  />
                </div>
                <div className={styles.modalRow}>
                  <div className={styles.modalField}>
                    <label>New Semester</label>
                    <input
                      type="text"
                      value={newSemester}
                      onChange={e => setNewSemester(e.target.value)}
                      placeholder="e.g. Semester 2"
                      maxLength={30}
                      disabled={promoteSaving}
                    />
                  </div>
                  <div className={styles.modalField}>
                    <label>Academic Year</label>
                    <input
                      type="text"
                      value={newYear}
                      onChange={e => setNewYear(e.target.value)}
                      placeholder="e.g. 2025-2026"
                      maxLength={20}
                      disabled={promoteSaving}
                    />
                  </div>
                </div>

                <div className={styles.promoteToggles}>
                  <label className={styles.promoteToggleRow}>
                    <input
                      type="checkbox"
                      checked={copyStudents}
                      onChange={e => setCopyStudents(e.target.checked)}
                      disabled={promoteSaving}
                    />
                    <div>
                      <strong>Copy all students</strong>
                      <span>
                        {classGroup.studentCount || 0} student{classGroup.studentCount !== 1 ? 's' : ''} will be added to the new class
                      </span>
                    </div>
                  </label>
                  <label className={styles.promoteToggleRow}>
                    <input
                      type="checkbox"
                      checked={archiveOld}
                      onChange={e => setArchiveOld(e.target.checked)}
                      disabled={promoteSaving}
                    />
                    <div>
                      <strong>Archive this class</strong>
                      <span>
                        "{classGroup.name}" will be archived after promotion
                      </span>
                    </div>
                  </label>
                </div>

                <div className={styles.modalActions}>
                  <button
                    type="button"
                    className={styles.modalCancelBtn}
                    onClick={() => setPromoteOpen(false)}
                    disabled={promoteSaving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={styles.modalSaveBtn}
                    disabled={!newName.trim() || promoteSaving}
                  >
                    {promoteSaving
                      ? <><span className={styles.btnSpinner} /> Promoting…</>
                      : <><FiChevronsUp size={13} /> Promote Class</>
                    }
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmModal
        isOpen={Boolean(removeTarget)}
        variant="danger"
        title="Remove student?"
        message="This student will be removed from the class. They can rejoin using the invite code."
        confirmText="Remove"
        cancelText="Cancel"
        loading={acting}
        onConfirm={handleRemoveStudent}
        onCancel={() => setRemoveTarget(null)}
      />

      <ConfirmModal
        isOpen={archiveOpen}
        variant="warning"
        title={`Archive "${classGroup.name}"?`}
        message="The class will be archived. All student data and history is preserved. You can restore it anytime."
        confirmText="Archive"
        cancelText="Cancel"
        loading={acting}
        onConfirm={handleArchive}
        onCancel={() => setArchiveOpen(false)}
      />
    </div>
  );
}