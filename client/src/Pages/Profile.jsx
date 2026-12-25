// client/src/Pages/Profile.jsx

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import Cropper from 'react-easy-crop';
import {
  FiUser, FiAward, FiTarget, FiStar, FiEdit2, FiCamera, FiTrash2,
  FiX, FiCheck, FiBook, FiSearch, FiMapPin, FiAlertCircle, FiZoomIn,
  FiMail, FiLock, FiEye, FiEyeOff, FiTrendingUp, FiCalendar,
  FiZap, FiActivity, FiClock, FiCode, FiBarChart2, FiChevronRight,
  FiLayers, FiInfo, FiBriefcase,
} from 'react-icons/fi';
import { useAuth }         from '@/store/AuthContext';
import { userService }     from '@/services/userService';
import { scoreService }    from '@/services/scoreService';
import { collegeService }  from '@/services/collegeService';
import { teacherService }  from '@/services/teacherService';
import { getCroppedImg }   from '@/utils/cropImage';
import { LANGUAGES }       from '@/utils/constants';
import ConfirmModal        from '@/Components/ConfirmModal/ConfirmModal';
import styles              from './Profile.module.scss';

const MAX_FILE_SIZE  = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg','image/jpg','image/png','image/webp','image/gif'];

/* ══════════════════════════════════════════════════════════════
   ACHIEVEMENT DEFINITIONS
══════════════════════════════════════════════════════════════ */
const ACHIEVEMENTS = [
  { id: 'first_quiz',    icon: '🎯', title: 'First Quiz',      desc: 'Complete your first quiz',                check: s => s.total >= 1 },
  { id: 'first_perfect', icon: '⭐', title: 'Perfectionist',    desc: 'Score 100% on any quiz',                  check: s => s.perfect >= 1 },
  { id: 'five_quizzes',  icon: '🔥', title: 'On Fire',         desc: 'Complete 5 quizzes',                       check: s => s.total >= 5 },
  { id: 'ten_quizzes',   icon: '💪', title: 'Dedicated',       desc: 'Complete 10 quizzes',                      check: s => s.total >= 10 },
  { id: 'twenty_five',   icon: '🏆', title: 'Champion',        desc: 'Complete 25 quizzes',                      check: s => s.total >= 25 },
  { id: 'fifty',         icon: '👑', title: 'Master',          desc: 'Complete 50 quizzes',                      check: s => s.total >= 50 },
  { id: 'polyglot',      icon: '🌐', title: 'Polyglot',        desc: 'Try 3 different languages',                check: s => s.languages >= 3 },
  { id: 'all_languages', icon: '🎓', title: 'Language Guru',   desc: 'Try all 6 languages',                      check: s => s.languages >= 6 },
  { id: 'five_perfect',  icon: '🌟', title: 'Star Student',    desc: 'Score 100% on 5 quizzes',                  check: s => s.perfect >= 5 },
  { id: 'high_scorer',   icon: '🎖️', title: 'High Scorer',     desc: 'Score 90%+ on any quiz',                   check: s => s.best >= 90 },
  { id: 'streak_3',      icon: '⚡', title: '3-Day Streak',     desc: 'Active 3 days in a row',                   check: s => s.streak >= 3 },
  { id: 'streak_7',      icon: '🚀', title: 'Week Warrior',    desc: 'Active 7 days in a row',                   check: s => s.streak >= 7 },
];

/* ══════════════════════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════════════════════ */
function calculateStreak(scores) {
  if (!scores.length) return 0;
  const dates = [...new Set(scores.map(s =>
    new Date(s.createdAt).toISOString().slice(0, 10)
  ))].sort().reverse();

  let streak = 0;
  const today = new Date().toISOString().slice(0, 10);
  let cursor = new Date(today);

  for (const d of dates) {
    const cursorStr = cursor.toISOString().slice(0, 10);
    if (d === cursorStr) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else if (d < cursorStr) {
      const diff = (new Date(cursorStr) - new Date(d)) / (1000 * 60 * 60 * 24);
      if (diff === 0) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
  }
  return streak;
}

function getWeeklyActivity(scores) {
  const weeks = {};
  scores.forEach(s => {
    const d = new Date(s.createdAt);
    const monday = new Date(d);
    monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const key = monday.toISOString().slice(0, 10);
    weeks[key] = (weeks[key] || 0) + 1;
  });
  return Object.entries(weeks)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([week, count]) => ({ week, count }));
}

function getLanguageBreakdown(scores) {
  const map = {};
  scores.forEach(s => {
    if (!map[s.language]) {
      map[s.language] = { lang: s.language, count: 0, totalPct: 0, best: 0, perfect: 0 };
    }
    map[s.language].count++;
    map[s.language].totalPct += s.percentage;
    map[s.language].best = Math.max(map[s.language].best, s.percentage);
    if (s.tier === 'perfect') map[s.language].perfect++;
  });
  return Object.values(map).map(x => ({
    ...x,
    avg: Math.round(x.totalPct / x.count),
  })).sort((a, b) => b.count - a.count);
}

function timeAgo(date) {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)   return 'Just now';
  if (mins < 60)  return `${mins}m ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
  const days = Math.floor(mins / 1440);
  if (days < 7)  return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

/* ══════════════════════════════════════════════════════════════
   STAT DETAIL MODAL — opens when user clicks a stat card
══════════════════════════════════════════════════════════════ */
function StatDetailModal({ open, type, scores, onClose }) {
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [open, onClose]);

  if (!open) return null;

  let title = '';
  let icon = null;
  let body = null;

  if (type === 'attempts') {
    title = 'All Quiz Attempts';
    icon = <FiTarget />;
    body = (
      <div className={styles.detailList}>
        {scores.slice(0, 50).map(s => (
          <div key={s._id} className={styles.detailRow}>
            <div className={styles.detailLeft}>
              <span className={styles.detailLang}>{s.language}</span>
              <span className={styles.detailLevel}>Level {s.level}</span>
            </div>
            <div className={styles.detailMid}>
              <strong>{s.percentage}%</strong>
              <span>{s.score}/{s.maxScore}</span>
            </div>
            <span className={`${styles.detailTier} ${styles[`tier_${s.tier}`]}`}>
              {s.tier}
            </span>
            <span className={styles.detailDate}>{timeAgo(s.createdAt)}</span>
          </div>
        ))}
        {scores.length === 0 && <p className={styles.detailEmpty}>No attempts yet</p>}
      </div>
    );
  }

  if (type === 'best') {
    title = 'Best Scores Per Language';
    icon = <FiAward />;
    const breakdown = getLanguageBreakdown(scores);
    body = (
      <div className={styles.detailList}>
        {breakdown.map(b => (
          <div key={b.lang} className={styles.detailRow}>
            <div className={styles.detailLeft}>
              <span className={styles.detailLang}>{b.lang}</span>
            </div>
            <div className={styles.detailMid}>
              <strong>{b.best}%</strong>
              <span>Best score</span>
            </div>
            <div className={styles.detailProgress}>
              <div className={styles.progressTrack}>
                <div
                  className={styles.progressFill}
                  style={{ width: `${b.best}%` }}
                />
              </div>
            </div>
          </div>
        ))}
        {breakdown.length === 0 && <p className={styles.detailEmpty}>No scores yet</p>}
      </div>
    );
  }

  if (type === 'languages') {
    title = 'Language Progress';
    icon = <FiCode />;
    const breakdown = getLanguageBreakdown(scores);
    body = (
      <div className={styles.langCardGrid}>
        {breakdown.map(b => (
          <div key={b.lang} className={styles.langCard}>
            <h4>{b.lang}</h4>
            <div className={styles.langStats}>
              <div><span>{b.count}</span><em>Attempts</em></div>
              <div><span>{b.avg}%</span><em>Average</em></div>
              <div><span>{b.best}%</span><em>Best</em></div>
              <div><span>{b.perfect}</span><em>Perfects</em></div>
            </div>
            <div className={styles.progressTrack}>
              <div
                className={styles.progressFill}
                style={{ width: `${b.avg}%` }}
              />
            </div>
          </div>
        ))}
        {breakdown.length === 0 && (
          <p className={styles.detailEmpty}>Try a quiz to see progress here</p>
        )}
      </div>
    );
  }

  if (type === 'perfect') {
    title = 'Perfect Score Quizzes';
    icon = <FiStar />;
    const perfects = scores.filter(s => s.tier === 'perfect');
    body = (
      <div className={styles.detailList}>
        {perfects.map(s => (
          <div key={s._id} className={styles.detailRow}>
            <div className={styles.detailLeft}>
              <span className={styles.detailLang}>{s.language}</span>
              <span className={styles.detailLevel}>Level {s.level}</span>
            </div>
            <div className={styles.detailMid}>
              <strong>⭐ 100%</strong>
              <span>{s.score}/{s.maxScore} points</span>
            </div>
            <span className={styles.detailDate}>{timeAgo(s.createdAt)}</span>
          </div>
        ))}
        {perfects.length === 0 && (
          <p className={styles.detailEmpty}>
            Score 100% on any quiz to see it here!
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      className={styles.detailBackdrop}
      data-lenis-prevent
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        className={styles.detailModal}
        data-lenis-prevent
        initial={{ opacity: 0, scale: 0.94, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 24 }}
        transition={{ duration: 0.22 }}
      >
        <div className={styles.detailHeader}>
          <h2><span className={styles.detailIcon}>{icon}</span> {title}</h2>
          <button className={styles.detailClose} onClick={onClose}>
            <FiX size={18} />
          </button>
        </div>
        <div className={styles.detailBody}>
          {body}
        </div>
      </motion.div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   INDEPENDENT TEACHER TOGGLE (Milestone 2.5 — NEW)
   Only shown to teachers WITHOUT a college.
   Lets them opt-in to create classes on their own.
══════════════════════════════════════════════════════════════ */
function IndependentTeacherSection({ user, refreshUser }) {
  const [enabled, setEnabled] = useState(Boolean(user.independentTeacher));
  const [saving,  setSaving]  = useState(false);

  // Don't show section if teacher belongs to a college
  if (user.college) return null;
  if (user.role !== 'teacher') return null;

  const handleToggle = async (checked) => {
    setSaving(true);
    try {
      await userService.updateProfile({ independentTeacher: checked });
      await refreshUser();
      setEnabled(checked);
      toast.success(checked
        ? 'Independent teacher mode enabled — you can now create classes!'
        : 'Independent teacher mode disabled'
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update setting');
      setEnabled(!checked); // revert UI on error
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.independentSection}>
      <h3 className={styles.sectionTitle}>
        <FiLayers size={16} /> Independent Teacher Mode
      </h3>

      <div className={styles.independentCard}>
        <div className={styles.independentInfo}>
          <strong>Create classes without a college</strong>
          <p>
            Enable this if you are an independent tutor, freelance teacher,
            or running classes outside any institution. You will be able to
            create class groups, invite students, and send assignments.
          </p>
          <p className={styles.independentNote}>
            <FiInfo size={12} />
            Joining a verified college later will keep your existing classes intact.
          </p>
        </div>

        <label className={styles.toggleSwitch}>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => handleToggle(e.target.checked)}
            disabled={saving}
          />
          <span className={styles.toggleSlider} />
        </label>
      </div>

      {enabled && (
        <div className={styles.independentActive}>
          <FiCheck size={14} />
          <span>Active — you can create classes from <Link to="/teacher/classes">My Classes</Link></span>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   COLLEGE SECTION
══════════════════════════════════════════════════════════════ */
function CollegeSection({ user, onRequestSent, onRequestCancelled }) {
  const [myRequest,       setMyRequest]       = useState(null);
  const [loadingReq,      setLoadingReq]      = useState(true);
  const [searchInput,     setSearchInput]     = useState('');
  const [searchResults,   setSearchResults]   = useState([]);
  const [searching,       setSearching]       = useState(false);
  const [joining,         setJoining]         = useState(false);
  const [cancelling,      setCancelling]      = useState(false);
  const [cancelOpen,      setCancelOpen]      = useState(false);
  const [selectedCollege, setSelectedCollege] = useState(null);
  const [joinMessage,     setJoinMessage]     = useState('');
  const [joinOpen,        setJoinOpen]        = useState(false);

  useEffect(() => {
    collegeService.getMyRequest()
      .then(data => setMyRequest(data?.request || null))
      .catch(() => {})
      .finally(() => setLoadingReq(false));
  }, []);

  useEffect(() => {
    if (!searchInput.trim() || searchInput.length < 2) {
      setSearchResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await collegeService.search({ name: searchInput.trim() });
        setSearchResults(data.colleges || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    document.body.style.overflow = joinOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [joinOpen]);

  const openJoin = (college) => {
    setSelectedCollege(college);
    setJoinMessage('');
    setJoinOpen(true);
  };

  const handleJoinRequest = async () => {
    if (!selectedCollege) return;
    setJoining(true);
    try {
      await collegeService.joinRequest(selectedCollege._id, {
        message: joinMessage.trim(),
      });
      toast.success('Join request sent!');
      setJoinOpen(false);
      setSearchInput('');
      setSearchResults([]);
      const data = await collegeService.getMyRequest();
      setMyRequest(data?.request || null);
      onRequestSent?.();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send request');
    } finally {
      setJoining(false);
    }
  };

  const handleCancel = async () => {
    setCancelling(true);
    try {
      await collegeService.cancelRequest();
      toast.success('Request cancelled');
      setMyRequest(null);
      setCancelOpen(false);
      onRequestCancelled?.();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel');
    } finally {
      setCancelling(false);
    }
  };

  if (loadingReq) {
    return (
      <div className={styles.collegeSectionLoading}>
        <p className={styles.muted}>Loading college info…</p>
      </div>
    );
  }

  if (user.collegeStatus === 'active' && user.college) {
    return (
      <div className={styles.collegeSection}>
        <h3 className={styles.sectionTitle}>
          <FiBook size={16} /> My College
        </h3>
        <div className={styles.collegeActiveCard}>
          <div className={styles.collegeActiveIcon}>🏫</div>
          <div className={styles.collegeActiveInfo}>
            <strong>You are a member of a college</strong>
            <span className={styles.muted}>College membership is active</span>
          </div>
          <span className={styles.activeChip}>Active</span>
        </div>
      </div>
    );
  }

  if (user.collegeStatus === 'pending' && myRequest) {
    return (
      <div className={styles.collegeSection}>
        <h3 className={styles.sectionTitle}>
          <FiBook size={16} /> My College
        </h3>
        <div className={styles.collegePendingCard}>
          <FiAlertCircle size={18} className={styles.pendingIcon} />
          <div className={styles.pendingInfo}>
            <strong>Request Pending</strong>
            <span>
              Waiting for approval at <b>{myRequest.college?.name}</b>
              {myRequest.college?.code && (
                <code className={styles.codeTag}>{myRequest.college.code}</code>
              )}
            </span>
            {myRequest.college?.address?.city && (
              <span className={styles.cityTag}>
                <FiMapPin size={11} /> {myRequest.college.address.city}
              </span>
            )}
          </div>
          <button
            className={styles.cancelReqBtn}
            onClick={() => setCancelOpen(true)}
            disabled={cancelling}
          >
            <FiX size={13} /> Cancel Request
          </button>
        </div>

        <ConfirmModal
          isOpen={cancelOpen}
          variant="warning"
          title="Cancel join request?"
          message="Your request to join this college will be cancelled."
          confirmText="Yes, Cancel"
          cancelText="Keep Request"
          loading={cancelling}
          onConfirm={handleCancel}
          onCancel={() => setCancelOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className={styles.collegeSection}>
      <h3 className={styles.sectionTitle}>
        <FiBook size={16} /> Join a College
      </h3>
      <p className={styles.collegeHint}>
        Search for your college and send a join request.
        A teacher or college admin will approve your request.
      </p>

      <div className={styles.collegeSearchWrap}>
        <div className={styles.collegeSearchBox}>
          <FiSearch size={15} className={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search by college name…"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            autoComplete="off"
          />
          {searching && <span className={styles.searchSpinner} />}
          {searchInput && !searching && (
            <button
              className={styles.clearBtn}
              onClick={() => { setSearchInput(''); setSearchResults([]); }}
            >
              <FiX size={13} />
            </button>
          )}
        </div>

        {searchResults.length > 0 && (
          <div className={styles.searchResults}>
            {searchResults.map(c => (
              <div key={c._id} className={styles.searchResultItem}>
                <div className={styles.resultInfo}>
                  <strong>{c.name}</strong>
                  <span>
                    <code>{c.code}</code>
                    {c.address?.city && ` · ${c.address.city}`}
                    {c.address?.state && `, ${c.address.state}`}
                  </span>
                </div>
                {c.isVerified ? (
                  <button className={styles.joinBtn} onClick={() => openJoin(c)}>
                    Request to Join
                  </button>
                ) : (
                  <span className={styles.unverifiedChip}>Unverified</span>
                )}
              </div>
            ))}
          </div>
        )}

        {searchInput.length >= 2 && !searching && searchResults.length === 0 && (
          <p className={styles.noResults}>No colleges found for "{searchInput}"</p>
        )}
      </div>

      {joinOpen && selectedCollege && (
        <div
          className={styles.joinModalBackdrop}
          data-lenis-prevent
          onClick={e => { if (e.target === e.currentTarget) setJoinOpen(false); }}
        >
          <div className={styles.joinModal} data-lenis-prevent>
            <div className={styles.joinModalHeader}>
              <h3>Request to Join</h3>
              <button
                className={styles.joinModalClose}
                onClick={() => setJoinOpen(false)}
              >
                <FiX />
              </button>
            </div>
            <div className={styles.joinModalCollege}>
              <strong>{selectedCollege.name}</strong>
              <code>{selectedCollege.code}</code>
            </div>
            <div className={styles.joinModalField}>
              <label>Message (optional)</label>
              <textarea
                rows={3}
                placeholder="Introduce yourself or add a note…"
                value={joinMessage}
                onChange={e => setJoinMessage(e.target.value)}
                maxLength={300}
                disabled={joining}
              />
              <span className={styles.charCount}>{joinMessage.length} / 300</span>
            </div>
            <div className={styles.joinModalActions}>
              <button
                className={styles.joinModalCancel}
                onClick={() => setJoinOpen(false)}
                disabled={joining}
              >
                Cancel
              </button>
              <button
                className={styles.joinModalSubmit}
                onClick={handleJoinRequest}
                disabled={joining}
              >
                {joining ? 'Sending…' : 'Send Request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   MY TEACHERS SECTION
══════════════════════════════════════════════════════════════ */
function MyTeachersSection() {
  const [teachers, setTeachers] = useState([]);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    teacherService.getMyTeachers()
      .then(data => setTeachers(data.teachers || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className={styles.teachersSectionLoading}>
      <p className={styles.muted}>Loading teachers…</p>
    </div>
  );

  if (teachers.length === 0) return null;

  return (
    <div className={styles.teachersSection}>
      <h3 className={styles.sectionTitle}>
        <FiUser size={16} /> My Teachers
      </h3>
      <div className={styles.teachersList}>
        {teachers.map(t => (
          <div key={t._id} className={styles.teacherItem}>
            <div className={styles.teacherAvatar}>
              {t.avatarUrl ? (
                <img src={t.avatarUrl} alt={t.name} />
              ) : (
                <span>{t.name?.charAt(0).toUpperCase()}</span>
              )}
            </div>
            <div className={styles.teacherInfo}>
              <strong>{t.name}</strong>
              <span>{t.email}</span>
              {t.bio && <em>{t.bio}</em>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   EMAIL EDIT SECTION
══════════════════════════════════════════════════════════════ */
function EmailEditSection({ user, refreshUser }) {
  const [editing,     setEditing]     = useState(false);
  const [newEmail,    setNewEmail]    = useState('');
  const [password,    setPassword]    = useState('');
  const [showPwd,     setShowPwd]     = useState(false);
  const [saving,      setSaving]      = useState(false);

  const handleEditOpen = () => {
    setNewEmail('');
    setPassword('');
    setEditing(true);
  };

  const handleCancel = () => {
    setEditing(false);
    setNewEmail('');
    setPassword('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const email = newEmail.trim().toLowerCase();
    if (!email) { toast.error('Enter a new email'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Invalid email format'); return;
    }
    if (email === user.email.toLowerCase()) {
      toast.error('Same as current email'); return;
    }
    if (!password) { toast.error('Enter your password'); return; }

    setSaving(true);
    try {
      await userService.updateEmail({ newEmail: email, currentPassword: password });
      await refreshUser();
      toast.success('Email updated successfully');
      handleCancel();
    } catch (err) {
      const status = err.response?.status;
      const msg    = err.response?.data?.message;
      if (status === 401) toast.error('Incorrect password');
      else if (status === 409) toast.error('Email already in use');
      else toast.error(msg || 'Failed to update email');
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className={styles.field}>
        <label>Email</label>
        <div className={styles.emailRow}>
          <p>{user.email}</p>
          <button className={styles.miniEditBtn} onClick={handleEditOpen} type="button">
            <FiEdit2 size={12} /> Change
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={styles.emailEditForm}>
      <div className={styles.field}>
        <label>Current Email</label>
        <p className={styles.muted}>{user.email}</p>
      </div>

      <div className={styles.field}>
        <label>New Email</label>
        <input
          type="email"
          value={newEmail}
          onChange={e => setNewEmail(e.target.value)}
          placeholder="new-email@example.com"
          disabled={saving}
          autoComplete="email"
          autoFocus
        />
      </div>

      <div className={styles.field}>
        <label>Confirm with Password</label>
        <div className={styles.pwdWrap}>
          <input
            type={showPwd ? 'text' : 'password'}
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Enter your current password"
            disabled={saving}
            autoComplete="current-password"
          />
          <button
            type="button"
            className={styles.pwdToggle}
            onClick={() => setShowPwd(s => !s)}
            tabIndex={-1}
          >
            {showPwd ? <FiEyeOff size={14} /> : <FiEye size={14} />}
          </button>
        </div>
      </div>

      <div className={styles.formActions}>
        <button
          type="button"
          className={styles.cancelBtn}
          onClick={handleCancel}
          disabled={saving}
        >
          Cancel
        </button>
        <button
          type="submit"
          className={styles.saveBtn}
          disabled={saving}
        >
          {saving ? 'Updating…' : 'Update Email'}
        </button>
      </div>
    </form>
  );
}

/* ══════════════════════════════════════════════════════════════
   ACTIVITY TIMELINE
══════════════════════════════════════════════════════════════ */
function ActivityTimeline({ scores }) {
  const recent = scores.slice(0, 10);

  if (recent.length === 0) return null;

  return (
    <div className={styles.timelineSection}>
      <h3 className={styles.sectionTitle}>
        <FiActivity size={16} /> Recent Activity
      </h3>
      <div className={styles.timeline}>
        {recent.map(s => (
          <div key={s._id} className={styles.timelineItem}>
            <div className={`${styles.timelineDot} ${styles[`dot_${s.tier}`]}`} />
            <div className={styles.timelineContent}>
              <div className={styles.timelineHead}>
                <strong>{s.language} · Level {s.level}</strong>
                <span className={styles.timelineDate}>
                  <FiClock size={11} /> {timeAgo(s.createdAt)}
                </span>
              </div>
              <div className={styles.timelineMeta}>
                <span className={`${styles.tier} ${styles[`tier_${s.tier}`]}`}>
                  {s.tier}
                </span>
                <span>{s.percentage}%</span>
                <span>{s.score}/{s.maxScore} pts</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   ACHIEVEMENTS GRID
══════════════════════════════════════════════════════════════ */
function AchievementsGrid({ stats }) {
  return (
    <div className={styles.achievementsSection}>
      <h3 className={styles.sectionTitle}>
        <FiZap size={16} /> Achievements
        <span className={styles.achCount}>
          {ACHIEVEMENTS.filter(a => a.check(stats)).length} / {ACHIEVEMENTS.length}
        </span>
      </h3>
      <div className={styles.achievementsGrid}>
        {ACHIEVEMENTS.map(a => {
          const unlocked = a.check(stats);
          return (
            <div
              key={a.id}
              className={`${styles.achievement} ${unlocked ? styles.unlocked : styles.locked}`}
              title={unlocked ? `Unlocked: ${a.desc}` : `Locked: ${a.desc}`}
            >
              <span className={styles.achIcon}>{a.icon}</span>
              <strong>{a.title}</strong>
              <em>{a.desc}</em>
              {unlocked && <span className={styles.achCheck}><FiCheck size={11} /></span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   PER-LANGUAGE PROGRESS BARS
══════════════════════════════════════════════════════════════ */
function LanguageProgress({ scores }) {
  const breakdown = useMemo(() => getLanguageBreakdown(scores), [scores]);

  if (breakdown.length === 0) return null;

  return (
    <div className={styles.langProgressSection}>
      <h3 className={styles.sectionTitle}>
        <FiBarChart2 size={16} /> Language Progress
      </h3>
      <div className={styles.langProgressList}>
        {breakdown.map(b => (
          <div key={b.lang} className={styles.langProgressItem}>
            <div className={styles.langProgressHead}>
              <strong>{b.lang}</strong>
              <span>{b.avg}% avg · {b.count} attempt{b.count !== 1 ? 's' : ''}</span>
            </div>
            <div className={styles.progressTrack}>
              <div
                className={styles.progressFill}
                style={{ width: `${b.avg}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   WEEKLY ACTIVITY CHART
══════════════════════════════════════════════════════════════ */
function WeeklyChart({ scores }) {
  const weeks = useMemo(() => getWeeklyActivity(scores), [scores]);
  if (weeks.length === 0) return null;

  const max = Math.max(...weeks.map(w => w.count));

  return (
    <div className={styles.chartSection}>
      <h3 className={styles.sectionTitle}>
        <FiCalendar size={16} /> Weekly Activity
      </h3>
      <div className={styles.chart}>
        {weeks.map(w => {
          const h = max > 0 ? (w.count / max) * 100 : 0;
          const d = new Date(w.week);
          const label = d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
          return (
            <div key={w.week} className={styles.chartCol}>
              <span className={styles.chartValue}>{w.count}</span>
              <div className={styles.chartBarTrack}>
                <div
                  className={styles.chartBarFill}
                  style={{ height: `${Math.max(h, 4)}%` }}
                />
              </div>
              <span className={styles.chartLabel}>{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   MAIN PROFILE COMPONENT
══════════════════════════════════════════════════════════════ */
export default function Profile() {
  const { user, refreshUser } = useAuth();

  /* Tabs */
  const [tab,           setTab]           = useState('info');
  const [editing,       setEditing]       = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileForm,   setProfileForm]   = useState({
    name: user?.name || '',
    bio:  user?.bio  || '',
    seekingEmployment: user?.seekingEmployment || false,
    targetField:       user?.targetField       || '',
    experience:        user?.experience        || 0,
  });

  /* Avatar + crop */
  const fileInputRef = useRef(null);
  const [rawImageSrc,  setRawImageSrc]  = useState(null);
  const [cropOpen,     setCropOpen]     = useState(false);
  const [crop,         setCrop]         = useState({ x: 0, y: 0 });
  const [zoom,         setZoom]         = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [uploading,    setUploading]    = useState(false);
  const [deleteOpen,   setDeleteOpen]   = useState(false);
  const [deletingAvatar, setDeleting]   = useState(false);

  /* Stats */
  const [allScores,    setAllScores]    = useState([]);
  const [loadingStats, setLoadingStats] = useState(true);

  /* History */
  const [scores,        setScores]        = useState([]);
  const [page,          setPage]          = useState(1);
  const [totalPages,    setTotalPages]    = useState(1);
  const [langFilter,    setLangFilter]    = useState('');
  const [loadingScores, setLoadingScores] = useState(false);

  /* Stat detail modal */
  const [detailType, setDetailType] = useState(null);

  const stats = useMemo(() => {
    if (!allScores.length) {
      return { total: 0, best: 0, languages: 0, perfect: 0, streak: 0 };
    }
    const languages = new Set(allScores.map(s => s.language));
    const best      = Math.max(...allScores.map(s => s.percentage));
    const perfect   = allScores.filter(s => s.tier === 'perfect').length;
    const streak    = calculateStreak(allScores);
    return { total: allScores.length, best, languages: languages.size, perfect, streak };
  }, [allScores]);

  /* Body scroll lock when crop modal open */
  useEffect(() => {
    document.body.style.overflow = cropOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [cropOpen]);

  /* Escape closes crop modal */
  useEffect(() => {
    if (!cropOpen) return;
    const handler = (e) => {
      if (e.key === 'Escape' && !uploading) closeCropModal();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [cropOpen, uploading]);

  /* Load all scores on mount */
  useEffect(() => {
    let active = true;
    setLoadingStats(true);
    scoreService.myScores({ page: 1, limit: 100 })
      .then(data => { if (active) setAllScores(data.scores); })
      .catch(() => {})
      .finally(() => { if (active) setLoadingStats(false); });
    return () => { active = false; };
  }, []);

  /* Load history */
  useEffect(() => {
    if (tab !== 'history') return;
    let active = true;
    setLoadingScores(true);
    scoreService.myScores({ page, limit: 10, language: langFilter || undefined })
      .then(data => {
        if (!active) return;
        setScores(data.scores);
        setTotalPages(data.pagination?.pages || 1);
      })
      .catch(() => toast.error('Failed to load scores'))
      .finally(() => { if (active) setLoadingScores(false); });
    return () => { active = false; };
  }, [tab, page, langFilter]);

  const handleProfileChange = (e) => {
    const { name, value, type, checked } = e.target;
    setProfileForm(p => ({
      ...p,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!profileForm.name.trim()) { toast.error('Name is required'); return; }
    setSavingProfile(true);
    try {
      await userService.updateProfile({
        name: profileForm.name.trim(),
        bio:  profileForm.bio.trim(),
        seekingEmployment: profileForm.seekingEmployment,
        targetField:       profileForm.targetField.trim(),
        experience:        profileForm.experience,
      });
      await refreshUser();
      toast.success('Profile updated');
      setEditing(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const cancelEdit = () => {
    setProfileForm({
      name: user.name,
      bio: user.bio || '',
      seekingEmployment: user.seekingEmployment || false,
      targetField: user.targetField || '',
      experience: user.experience || 0,
    });
    setEditing(false);
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error('Only JPG, PNG, WebP, or GIF images allowed');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error('Image must be less than 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      setRawImageSrc(ev.target.result);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPixels(null);
      setCropOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const closeCropModal = () => {
    setCropOpen(false);
    setRawImageSrc(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
  };

  const onCropComplete = useCallback((_, croppedPixels) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  const handleUploadCropped = async () => {
    if (uploading) return;
    if (!croppedAreaPixels || !rawImageSrc) {
      toast.error('Please adjust the crop area first');
      return;
    }
    setUploading(true);
    try {
      const blob = await getCroppedImg(rawImageSrc, croppedAreaPixels);
      if (!blob || blob.size === 0) {
        throw new Error('Crop produced an empty image. Try again.');
      }
      const file = new File([blob], 'avatar.jpg', {
        type: 'image/jpeg',
        lastModified: Date.now(),
      });
      await userService.uploadAvatar(file);
      await refreshUser();
      toast.success('Profile picture updated!');
      closeCropModal();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAvatar = async () => {
    setDeleting(true);
    try {
      await userService.deleteAvatar();
      await refreshUser();
      toast.success('Profile picture removed');
      setDeleteOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not remove picture');
    } finally {
      setDeleting(false);
    }
  };

  const handleLangFilter = (e) => {
    setLangFilter(e.target.value);
    setPage(1);
  };

  if (!user) return null;

  const isStudent = user.role === 'student';
  const isTeacher = user.role === 'teacher';

  /* Stat card config */
  const statCards = [
    { type: 'attempts',  icon: <FiTarget />, value: loadingStats ? '…' : stats.total,      label: 'Attempts',   color: 'primary' },
    { type: 'best',      icon: <FiAward />,  value: loadingStats ? '…' : `${stats.best}%`, label: 'Best Score', color: 'accent' },
    { type: 'languages', icon: <FiCode />,   value: loadingStats ? '…' : stats.languages,  label: 'Languages',  color: 'secondary' },
    { type: 'perfect',   icon: <FiStar />,   value: loadingStats ? '…' : stats.perfect,    label: 'Perfects',   color: 'success' },
  ];

  return (
    <div className={styles.wrapper}>
      <div className={styles.container}>

        {/* Header card */}
        <motion.div
          className={styles.headerCard}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className={styles.avatarWrap}>
            <div className={styles.avatar}>
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} />
              ) : (
                <span>{user.name.charAt(0).toUpperCase()}</span>
              )}
            </div>

            <button
              type="button"
              className={styles.cameraBtn}
              onClick={() => fileInputRef.current?.click()}
              title="Change profile picture"
              aria-label="Upload new avatar"
            >
              <FiCamera size={14} />
            </button>

            {user.avatarUrl && (
              <button
                type="button"
                className={styles.deleteAvatarBtn}
                onClick={() => setDeleteOpen(true)}
                title="Remove profile picture"
                aria-label="Remove avatar"
              >
                <FiTrash2 size={12} />
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
              onChange={handleFileSelect}
              style={{ display: 'none' }}
            />
          </div>

          <div className={styles.headerInfo}>
            <h1>{user.name}</h1>
            <p className={styles.email}>{user.email}</p>
            <div className={styles.headerMeta}>
              <span className={styles.roleBadge}>{user.role}</span>
              {stats.streak > 0 && (
                <span className={styles.streakBadge}>
                  <FiZap size={11} /> {stats.streak} day streak
                </span>
              )}
            </div>
          </div>
        </motion.div>

        {/* Stats grid — CLICKABLE */}
        <div className={styles.statsGrid}>
          {statCards.map((s, i) => (
            <motion.button
              key={s.label}
              type="button"
              className={`${styles.statCard} ${styles[`stat_${s.color}`]}`}
              onClick={() => setDetailType(s.type)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: i * 0.07 }}
              whileHover={{ y: -4 }}
            >
              <span className={styles.statIcon}>{s.icon}</span>
              <div>
                <span className={styles.statValue}>{s.value}</span>
                <span className={styles.statLabel}>{s.label}</span>
              </div>
              <FiChevronRight className={styles.statArrow} size={16} />
            </motion.button>
          ))}
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          <button
            className={tab === 'info' ? styles.tabActive : styles.tab}
            onClick={() => setTab('info')}
          >
            Profile Info
          </button>
          <button
            className={tab === 'stats' ? styles.tabActive : styles.tab}
            onClick={() => setTab('stats')}
          >
            Statistics
          </button>
          <button
            className={tab === 'achievements' ? styles.tabActive : styles.tab}
            onClick={() => setTab('achievements')}
          >
            Achievements
          </button>
          <button
            className={tab === 'history' ? styles.tabActive : styles.tab}
            onClick={() => setTab('history')}
          >
            Score History
          </button>
          <button
            className={tab === 'career' ? styles.tabActive : styles.tab}
            onClick={() => setTab('career')}
          >
            Career / Job Seeker
          </button>
        </div>

        {/* Tab content */}
        <AnimatePresence mode="wait">
          {tab === 'info' && (
            <motion.div
              key="info"
              className={styles.panel}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              {!editing ? (
                <>
                  <div className={styles.field}>
                    <label>Name</label>
                    <p>{user.name}</p>
                  </div>
                  <EmailEditSection user={user} refreshUser={refreshUser} />
                  <div className={styles.field}>
                    <label>Bio</label>
                    <p>
                      {user.bio || <span className={styles.muted}>No bio yet</span>}
                    </p>
                  </div>

                  <div className={styles.avatarTip}>
                    <FiCamera size={14} />
                    <span>Click the camera icon on your avatar to change your profile picture.</span>
                  </div>

                  <button className={styles.editBtn} onClick={() => setEditing(true)}>
                    <FiEdit2 /> Edit Profile
                  </button>
                </>
              ) : (
                <form onSubmit={handleProfileSave}>
                  <div className={styles.field}>
                    <label>Name</label>
                    <input
                      type="text"
                      name="name"
                      value={profileForm.name}
                      onChange={handleProfileChange}
                      disabled={savingProfile}
                      placeholder="Your name"
                      autoComplete="name"
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Bio</label>
                    <textarea
                      name="bio"
                      value={profileForm.bio}
                      onChange={handleProfileChange}
                      rows={4}
                      maxLength={300}
                      disabled={savingProfile}
                      placeholder="Tell us a bit about yourself…"
                    />
                    <span className={styles.charCount}>
                      {profileForm.bio.length} / 300
                    </span>
                  </div>
                  <div className={styles.formActions}>
                    <button
                      type="button"
                      className={styles.cancelBtn}
                      onClick={cancelEdit}
                      disabled={savingProfile}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className={styles.saveBtn}
                      disabled={savingProfile}
                    >
                      {savingProfile ? 'Saving…' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              )}

              {/* Independent Teacher toggle — only for teachers without college */}
              {isTeacher && (
                <IndependentTeacherSection user={user} refreshUser={refreshUser} />
              )}

              {isStudent && <MyTeachersSection />}
              {isStudent && (
                <CollegeSection
                  user={user}
                  onRequestSent={refreshUser}
                  onRequestCancelled={refreshUser}
                />
              )}
            </motion.div>
          )}

          {tab === 'stats' && (
            <motion.div
              key="stats"
              className={styles.panel}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              {allScores.length === 0 ? (
                <div className={styles.empty}>
                  <span className={styles.emptyIcon}>📊</span>
                  <p>No statistics yet. Take a quiz to get started!</p>
                  <Link to="/quiz/python" className={styles.firstQuizBtn}>
                    Take Your First Quiz →
                  </Link>
                </div>
              ) : (
                <>
                  <LanguageProgress scores={allScores} />
                  <WeeklyChart scores={allScores} />
                  <ActivityTimeline scores={allScores} />
                </>
              )}
            </motion.div>
          )}

          {tab === 'achievements' && (
            <motion.div
              key="achievements"
              className={styles.panel}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              <AchievementsGrid stats={stats} />
            </motion.div>
          )}

          {tab === 'career' && (
            <motion.div
              key="career"
              className={styles.panel}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              <div className={styles.careerSection}>
                <h3 className={styles.sectionTitle}>
                  <FiBriefcase size={16} /> Career Profile
                </h3>
                <p className={styles.careerIntro}>
                  Help employers find you. Your career preferences are visible to verified
                  recruiters and college placement cells.
                </p>

                {!editing ? (
                  <>
                    <div className={styles.field}>
                      <label>Seeking Employment</label>
                      <p>
                        {profileForm.seekingEmployment ? (
                          <span className={styles.activeBadge}>Yes, I'm looking</span>
                        ) : (
                          <span className={styles.muted}>Not currently looking</span>
                        )}
                      </p>
                    </div>
                    <div className={styles.field}>
                      <label>Target Field</label>
                      <p>
                        {profileForm.targetField || <span className={styles.muted}>Not specified</span>}
                      </p>
                    </div>
                    <div className={styles.field}>
                      <label>Years of Experience</label>
                      <p>
                        {profileForm.experience > 0 ? (
                          <>
                            {profileForm.experience} year{profileForm.experience !== 1 ? 's' : ''}
                          </>
                        ) : (
                          <span className={styles.muted}>Not specified</span>
                        )}
                      </p>
                    </div>
                    <button className={styles.editBtn} onClick={() => setEditing(true)}>
                      <FiEdit2 /> Edit Career Profile
                    </button>
                  </>
                ) : (
                  <form onSubmit={handleProfileSave}>
                    <div className={styles.field}>
                      <label>Seeking Employment</label>
                      <div className={styles.toggleRow}>
                        <label className={styles.toggleSwitch}>
                          <input
                            type="checkbox"
                            name="seekingEmployment"
                            checked={profileForm.seekingEmployment}
                            onChange={handleProfileChange}
                            disabled={savingProfile}
                          />
                          <span className={styles.toggleSlider} />
                        </label>
                        <span>{profileForm.seekingEmployment ? 'Yes, I am looking' : 'No, not looking'}</span>
                      </div>
                    </div>
                    <div className={styles.field}>
                      <label>Target Field</label>
                      <input
                        type="text"
                        name="targetField"
                        value={profileForm.targetField}
                        onChange={handleProfileChange}
                        placeholder="e.g., Full Stack Developer"
                        maxLength={50}
                        disabled={savingProfile}
                      />
                      <span className={styles.charCount}>
                        {profileForm.targetField.length} / 50
                      </span>
                    </div>
                    <div className={styles.field}>
                      <label>Years of Experience</label>
                      <input
                        type="number"
                        name="experience"
                        value={profileForm.experience}
                        onChange={handleProfileChange}
                        min={0}
                        max={50}
                        disabled={savingProfile}
                      />
                    </div>
                    <div className={styles.formActions}>
                      <button
                        type="button"
                        className={styles.cancelBtn}
                        onClick={cancelEdit}
                        disabled={savingProfile}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className={styles.saveBtn}
                        disabled={savingProfile}
                      >
                        {savingProfile ? 'Saving…' : 'Save Changes'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          )}

          {tab === 'history' && (
            <motion.div
              key="history"
              className={styles.panel}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              <div className={styles.filterRow}>
                <label>Filter by language:</label>
                <select value={langFilter} onChange={handleLangFilter}>
                  <option value="">All Languages</option>
                  {LANGUAGES.map(l => (
                    <option key={l.key} value={l.key}>{l.label}</option>
                  ))}
                </select>
              </div>

              {loadingScores && (
                <div className={styles.empty}>
                  <p className={styles.muted}>Loading scores…</p>
                </div>
              )}

              {!loadingScores && scores.length === 0 && (
                <div className={styles.empty}>
                  <span className={styles.emptyIcon}>🏆</span>
                  <p>No quiz attempts yet.</p>
                  <Link to="/quiz/python" className={styles.firstQuizBtn}>
                    Take Your First Quiz →
                  </Link>
                </div>
              )}

              {!loadingScores && scores.length > 0 && (
                <>
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Language</th>
                          <th>Level</th>
                          <th>Score</th>
                          <th>%</th>
                          <th>Tier</th>
                          <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scores.map(s => (
                          <tr key={s._id}>
                            <td>{s.quiz?.displayName || s.language}</td>
                            <td>Level {s.level}</td>
                            <td>{s.score} / {s.maxScore}</td>
                            <td><strong>{s.percentage}%</strong></td>
                            <td>
                              <span className={`${styles.tier} ${styles[`tier_${s.tier}`]}`}>
                                {s.tier}
                              </span>
                            </td>
                            <td>
                              {new Date(s.createdAt).toLocaleDateString('en-IN', {
                                day: '2-digit', month: 'short', year: 'numeric',
                              })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {totalPages > 1 && (
                    <div className={styles.pagination}>
                      <button
                        className={styles.pageBtn}
                        disabled={page <= 1}
                        onClick={() => setPage(p => p - 1)}
                      >
                        ← Prev
                      </button>
                      <span>Page {page} of {totalPages}</span>
                      <button
                        className={styles.pageBtn}
                        disabled={page >= totalPages}
                        onClick={() => setPage(p => p + 1)}
                      >
                        Next →
                      </button>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Crop modal */}
      <AnimatePresence>
        {cropOpen && rawImageSrc && (
          <motion.div
            className={styles.cropBackdrop}
            data-lenis-prevent
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <motion.div
              className={styles.cropModal}
              data-lenis-prevent
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className={styles.cropHeader}>
                <h2>Adjust Profile Picture</h2>
                <button
                  className={styles.cropClose}
                  onClick={closeCropModal}
                  disabled={uploading}
                  aria-label="Close crop modal"
                >
                  <FiX size={18} />
                </button>
              </div>

              <div className={styles.cropArea}>
                <Cropper
                  image={rawImageSrc}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="round"
                  showGrid={false}
                  minZoom={0.5}
                  maxZoom={3}
                  restrictPosition={false}
                  objectFit="contain"
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={onCropComplete}
                />
              </div>

              <p className={styles.cropHint}>
                Drag to reposition · Use slider to zoom in or out
              </p>

              <div className={styles.zoomRow}>
                <FiZoomIn size={16} className={styles.zoomIcon} />
                <input
                  type="range"
                  min={0.5}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={e => setZoom(Number(e.target.value))}
                  className={styles.zoomSlider}
                  aria-label="Zoom"
                  disabled={uploading}
                />
                <span className={styles.zoomValue}>{zoom.toFixed(1)}×</span>
              </div>

              <div className={styles.cropActions}>
                <button
                  className={styles.cropCancelBtn}
                  onClick={closeCropModal}
                  disabled={uploading}
                >
                  Cancel
                </button>
                <button
                  className={styles.cropUploadBtn}
                  onClick={handleUploadCropped}
                  disabled={uploading || !croppedAreaPixels}
                >
                  {uploading ? (
                    <><div className={styles.btnSpinner} /> Uploading…</>
                  ) : (
                    <><FiCheck size={15} /> Upload Photo</>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stat detail modal */}
      <AnimatePresence>
        {detailType && (
          <StatDetailModal
            open={!!detailType}
            type={detailType}
            scores={allScores}
            onClose={() => setDetailType(null)}
          />
        )}
      </AnimatePresence>

      {/* Delete avatar confirm */}
      <ConfirmModal
        isOpen={deleteOpen}
        variant="danger"
        title="Remove profile picture?"
        message="Your profile picture will be removed. You can upload a new one anytime."
        confirmText="Remove"
        cancelText="Cancel"
        loading={deletingAvatar}
        onConfirm={handleDeleteAvatar}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}