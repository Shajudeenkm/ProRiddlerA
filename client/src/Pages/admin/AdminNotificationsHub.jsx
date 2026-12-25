// client/src/Pages/admin/AdminNotificationsHub.jsx

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiBell, FiSend, FiUsers, FiHome, FiLayers,
  FiUserCheck, FiTarget, FiZap, FiAlertCircle,
  FiCheck, FiX, FiSearch, FiClock, FiEye,
  FiMail, FiTrendingUp, FiFileText, FiCopy,
  FiInfo, FiAward, FiBookOpen, FiChevronDown,
  FiExternalLink, FiRefreshCw,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { notificationService } from '@/services/notificationService';
import { collegeService }      from '@/services/collegeService';
import { classGroupService }   from '@/services/classGroupService';
import { adminService }        from '@/services/adminService';
import ConfirmModal            from '@/Components/ConfirmModal/ConfirmModal';
import styles                  from './AdminNotificationsHub.module.scss';

/* ════════════════════════════════════════════════════
   AUDIENCE OPTIONS CONFIG
════════════════════════════════════════════════════ */
const AUDIENCE_OPTIONS = [
  {
    value: 'all',
    label: 'Everyone',
    desc:  'All active users on the platform',
    icon:  <FiUsers />,
    color: 'navy',
  },
  {
    value: 'students',
    label: 'All Students',
    desc:  'Every active student account',
    icon:  <FiBookOpen />,
    color: 'red',
  },
  {
    value: 'teachers',
    label: 'All Teachers',
    desc:  'Every active teacher account',
    icon:  <FiUserCheck />,
    color: 'yellow',
  },
  {
    value: 'colleges',
    label: 'College Admins',
    desc:  'All users with college admin role',
    icon:  <FiHome />,
    color: 'green',
  },
  {
    value: 'admins',
    label: 'Platform Admins',
    desc:  'All platform administrators',
    icon:  <FiAward />,
    color: 'purple',
  },
  {
    value: 'college_members',
    label: 'Specific College',
    desc:  'All members of a chosen college',
    icon:  <FiHome />,
    color: 'navy',
  },
  {
    value: 'class_members',
    label: 'Specific Class',
    desc:  'Students in a particular class group',
    icon:  <FiLayers />,
    color: 'yellow',
  },
  {
    value: 'specific',
    label: 'Specific Users',
    desc:  'Pick individual users to notify',
    icon:  <FiTarget />,
    color: 'red',
  },
];

/* ════════════════════════════════════════════════════
   NOTIFICATION TEMPLATES (system presets)
════════════════════════════════════════════════════ */
const TEMPLATES = [
  {
    id:       'welcome_new_feature',
    label:    'New Feature Launch',
    icon:     <FiZap />,
    title:    '🎉 New feature available!',
    message:  'We just launched a new feature. Visit your dashboard to try it out.',
    link:     '/profile',
    priority: 'important',
  },
  {
    id:       'maintenance',
    label:    'Scheduled Maintenance',
    icon:     <FiAlertCircle />,
    title:    '⚠️ Scheduled maintenance',
    message:  'Pro Riddler will be unavailable for 30 minutes tonight at 11 PM IST for system upgrades.',
    link:     null,
    priority: 'urgent',
  },
  {
    id:       'monthly_recap',
    label:    'Monthly Recap',
    icon:     <FiTrendingUp />,
    title:    '📊 Your monthly recap is ready',
    message:  'Check out your performance this month — see how you compare and discover top performers.',
    link:     '/leaderboard',
    priority: 'normal',
  },
  {
    id:       'reminder_assignment',
    label:    'Assignment Reminder',
    icon:     <FiClock />,
    title:    '⏰ Don\'t forget your pending assignments',
    message:  'You have assignments waiting. Complete them before the deadline to keep your streak going!',
    link:     '/assignments',
    priority: 'normal',
  },
  {
    id:       'welcome_message',
    label:    'Welcome Message',
    icon:     <FiMail />,
    title:    'Welcome to Pro Riddler! 👋',
    message:  'Thanks for joining. Take a quiz, track your progress, and climb the leaderboard.',
    link:     '/',
    priority: 'normal',
  },
  {
    id:       'celebration',
    label:    'Platform Milestone',
    icon:     <FiAward />,
    title:    '🏆 Milestone reached!',
    message:  'Pro Riddler community has crossed a major milestone. Thank you for being part of it!',
    link:     null,
    priority: 'normal',
  },
];

/* ════════════════════════════════════════════════════
   HELPERS
════════════════════════════════════════════════════ */
function timeAgo(date) {
  if (!date) return '—';
  const diff  = Date.now() - new Date(date).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  < 1)  return 'just now';
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

function getInitials(name) {
  return (name || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

/* ════════════════════════════════════════════════════
   MAIN COMPONENT
════════════════════════════════════════════════════ */
export default function AdminNotificationsHub() {
  /* ── Composer state ────────────────────────────── */
  const [title,       setTitle]       = useState('');
  const [message,     setMessage]     = useState('');
  const [link,        setLink]        = useState('');
  const [priority,    setPriority]    = useState('normal');
  const [sendEmail,   setSendEmail]   = useState(false);
  const [audience,    setAudience]    = useState('all');

  /* ── Conditional pickers ───────────────────────── */
  const [selectedRole,        setSelectedRole]        = useState('');
  const [selectedCollege,     setSelectedCollege]     = useState(null);  // {_id, name, code}
  const [selectedClass,       setSelectedClass]       = useState(null);  // {_id, name, code}
  const [selectedUsers,       setSelectedUsers]       = useState([]);    // [{_id, name, email}]

  /* ── Picker modals ─────────────────────────────── */
  const [collegePickerOpen, setCollegePickerOpen] = useState(false);
  const [classPickerOpen,   setClassPickerOpen]   = useState(false);
  const [userPickerOpen,    setUserPickerOpen]    = useState(false);

  /* ── Preview count ─────────────────────────────── */
  const [audienceCount, setAudienceCount]   = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  /* ── History ───────────────────────────────────── */
  const [history,        setHistory]        = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [expandedHistId, setExpandedHistId] = useState(null);

  /* ── Submit state ──────────────────────────────── */
  const [sending,     setSending]     = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  /* ── Load history on mount ─────────────────────── */
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const data = await notificationService.getBroadcastHistory({ limit: 20 });
      setHistory(data.history || []);
    } catch {
      // silent
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  /* ── Preview audience count whenever filter changes ── */
  useEffect(() => {
    const payload = buildAudiencePayload();
    if (!payload) {
      setAudienceCount(null);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);

    const timer = setTimeout(async () => {
      try {
        const data = await notificationService.previewAudience(payload);
        if (!cancelled) setAudienceCount(data.count || 0);
      } catch {
        if (!cancelled) setAudienceCount(0);
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audience, selectedRole, selectedCollege, selectedClass, selectedUsers]);

  /* ── Build payload helpers ─────────────────────── */
  function buildAudiencePayload() {
    const base = { audience };

    if (audience === 'role') {
      if (!selectedRole) return null;
      return { ...base, role: selectedRole };
    }
    if (audience === 'college_members') {
      if (!selectedCollege) return null;
      return { ...base, collegeId: selectedCollege._id };
    }
    if (audience === 'class_members') {
      if (!selectedClass) return null;
      return { ...base, classGroupId: selectedClass._id };
    }
    if (audience === 'specific') {
      if (!selectedUsers.length) return null;
      return { ...base, userIds: selectedUsers.map(u => u._id) };
    }
    return base;  // 'all', 'students', 'teachers', 'colleges', 'admins'
  }

  /* ── Validation ────────────────────────────────── */
  const isValid = (
    title.trim().length >= 2 &&
    message.trim().length >= 2 &&
    buildAudiencePayload() !== null &&
    audienceCount > 0
  );

  /* ── Apply template ────────────────────────────── */
  const applyTemplate = (tpl) => {
    setTitle(tpl.title);
    setMessage(tpl.message);
    setLink(tpl.link || '');
    setPriority(tpl.priority);
    toast.success(`Template "${tpl.label}" applied`);
  };

  /* ── Clear composer ────────────────────────────── */
  const clearComposer = () => {
    setTitle('');
    setMessage('');
    setLink('');
    setPriority('normal');
    setSendEmail(false);
    setAudience('all');
    setSelectedRole('');
    setSelectedCollege(null);
    setSelectedClass(null);
    setSelectedUsers([]);
  };

  /* ── Send broadcast ────────────────────────────── */
  const handleSend = async () => {
    if (!isValid) {
      toast.error('Please complete all required fields');
      return;
    }

    const audiencePayload = buildAudiencePayload();
    const payload = {
      title:    title.trim(),
      message:  message.trim(),
      link:     link.trim() || null,
      priority,
      sendEmail,
      ...audiencePayload,
    };

    setSending(true);
    try {
      const data = await notificationService.broadcast(payload);
      toast.success(
        `✅ Sent to ${data.sent} user${data.sent !== 1 ? 's' : ''}` +
        (data.emailsQueued ? ` · ${data.emailsQueued} emails queued` : '')
      );
      clearComposer();
      loadHistory();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send broadcast');
    } finally {
      setSending(false);
      setConfirmOpen(false);
    }
  };

  /* ── Audience config for current selection ─────── */
  const currentAudience = AUDIENCE_OPTIONS.find(a => a.value === audience);

  /* ── Render ────────────────────────────────────── */
  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Page header ───────────────────────── */}
        <div className={styles.pageHeader}>
          <div className={styles.headerLeft}>
            <div className={styles.headerIcon}><FiBell /></div>
            <div>
              <h1 className={styles.title}>
                Notifications <span>Hub</span>
              </h1>
              <p className={styles.subtitle}>
                Send custom announcements and broadcasts to users across the platform
              </p>
            </div>
          </div>
        </div>

        {/* ════════════════════════════════════════
            COMPOSER + TEMPLATES (2-column on desktop)
        ════════════════════════════════════════ */}
        <div className={styles.layoutGrid}>

          {/* ─── LEFT: Composer ─────────────────── */}
          <div className={styles.composerPanel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <FiSend size={15} /> Compose Broadcast
              </h2>
              {(title || message) && (
                <button
                  className={styles.clearBtn}
                  onClick={clearComposer}
                  disabled={sending}
                >
                  <FiRefreshCw size={12} /> Clear
                </button>
              )}
            </div>

            {/* Title */}
            <div className={styles.field}>
              <label>
                Title <span className={styles.req}>*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. New feature available!"
                maxLength={100}
                disabled={sending}
              />
              <span className={styles.charCount}>{title.length}/100</span>
            </div>

            {/* Message */}
            <div className={styles.field}>
              <label>
                Message <span className={styles.req}>*</span>
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Write a clear, concise message…"
                maxLength={500}
                disabled={sending}
              />
              <span className={styles.charCount}>{message.length}/500</span>
            </div>

            {/* Link */}
            <div className={styles.field}>
              <label>Action Link (optional)</label>
              <input
                type="text"
                value={link}
                onChange={e => setLink(e.target.value)}
                placeholder="/profile · /leaderboard · /assignments"
                maxLength={300}
                disabled={sending}
              />
              <span className={styles.hint}>
                Where users go when they click the notification. Use relative paths.
              </span>
            </div>

            {/* Priority */}
            <div className={styles.field}>
              <label>Priority</label>
              <div className={styles.priorityRow}>
                {[
                  { val: 'normal',    label: 'Normal',    color: 'navy' },
                  { val: 'important', label: 'Important', color: 'yellow' },
                  { val: 'urgent',    label: 'Urgent',    color: 'red' },
                ].map(p => (
                  <button
                    key={p.val}
                    type="button"
                    className={`${styles.priorityPill} ${styles[`pri_${p.color}`]} ${priority === p.val ? styles.priorityActive : ''}`}
                    onClick={() => setPriority(p.val)}
                    disabled={sending}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Audience selector */}
            <div className={styles.field}>
              <label>Audience <span className={styles.req}>*</span></label>
              <div className={styles.audienceGrid}>
                {AUDIENCE_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`${styles.audienceCard} ${styles[`aud_${opt.color}`]} ${audience === opt.value ? styles.audienceActive : ''}`}
                    onClick={() => setAudience(opt.value)}
                    disabled={sending}
                  >
                    <span className={styles.audIcon}>{opt.icon}</span>
                    <strong>{opt.label}</strong>
                    <em>{opt.desc}</em>
                  </button>
                ))}
              </div>
            </div>

            {/* Conditional picker for college_members */}
            {audience === 'college_members' && (
              <div className={styles.field}>
                <label>Select College <span className={styles.req}>*</span></label>
                {selectedCollege ? (
                  <div className={styles.selectedItem}>
                    <FiHome />
                    <div>
                      <strong>{selectedCollege.name}</strong>
                      <span>Code: <code>{selectedCollege.code}</code></span>
                    </div>
                    <button
                      type="button"
                      className={styles.clearItemBtn}
                      onClick={() => setSelectedCollege(null)}
                      disabled={sending}
                    >
                      <FiX size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={styles.pickerBtn}
                    onClick={() => setCollegePickerOpen(true)}
                    disabled={sending}
                  >
                    <FiSearch size={14} /> Choose a college…
                  </button>
                )}
              </div>
            )}

            {/* Conditional picker for class_members */}
            {audience === 'class_members' && (
              <div className={styles.field}>
                <label>Select Class <span className={styles.req}>*</span></label>
                {selectedClass ? (
                  <div className={styles.selectedItem}>
                    <FiLayers />
                    <div>
                      <strong>{selectedClass.name}</strong>
                      <span>Code: <code>{selectedClass.code}</code></span>
                    </div>
                    <button
                      type="button"
                      className={styles.clearItemBtn}
                      onClick={() => setSelectedClass(null)}
                      disabled={sending}
                    >
                      <FiX size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={styles.pickerBtn}
                    onClick={() => setClassPickerOpen(true)}
                    disabled={sending}
                  >
                    <FiSearch size={14} /> Choose a class…
                  </button>
                )}
              </div>
            )}

            {/* Conditional picker for specific users */}
            {audience === 'specific' && (
              <div className={styles.field}>
                <label>
                  Selected Users{' '}
                  <span className={styles.req}>*</span>
                  {selectedUsers.length > 0 && (
                    <span className={styles.fieldCount}>
                      {selectedUsers.length} selected
                    </span>
                  )}
                </label>
                {selectedUsers.length > 0 ? (
                  <div className={styles.userChipList}>
                    {selectedUsers.slice(0, 8).map(u => (
                      <span key={u._id} className={styles.userChip}>
                        {u.name}
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedUsers(prev => prev.filter(x => x._id !== u._id))
                          }
                          disabled={sending}
                        >
                          <FiX size={11} />
                        </button>
                      </span>
                    ))}
                    {selectedUsers.length > 8 && (
                      <span className={styles.moreChip}>
                        +{selectedUsers.length - 8} more
                      </span>
                    )}
                    <button
                      type="button"
                      className={styles.addMoreBtn}
                      onClick={() => setUserPickerOpen(true)}
                      disabled={sending}
                    >
                      <FiSearch size={11} /> Pick more
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={styles.pickerBtn}
                    onClick={() => setUserPickerOpen(true)}
                    disabled={sending}
                  >
                    <FiSearch size={14} /> Pick users…
                  </button>
                )}
              </div>
            )}

            {/* Email blast toggle */}
            <div className={styles.toggleRow}>
              <div>
                <span className={styles.toggleLabel}>
                  <FiMail size={13} /> Also send by Email
                </span>
                <span className={styles.toggleSub}>
                  Queues an email to every recipient. Use sparingly to avoid spam.
                </span>
              </div>
              <label className={styles.toggle}>
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={e => setSendEmail(e.target.checked)}
                  disabled={sending}
                />
                <span className={styles.toggleSlider} />
              </label>
            </div>

            {/* Audience preview */}
            <div className={styles.previewBar}>
              <div className={styles.previewLeft}>
                <FiUsers size={14} />
                <span>
                  Will reach{' '}
                  <strong>
                    {previewLoading
                      ? '…'
                      : audienceCount === null
                        ? '—'
                        : `${audienceCount} ${audienceCount === 1 ? 'user' : 'users'}`
                    }
                  </strong>
                </span>
              </div>
              {audienceCount === 0 && !previewLoading && (
                <span className={styles.previewWarn}>
                  <FiAlertCircle size={11} /> No recipients found
                </span>
              )}
            </div>

            {/* Send button */}
            <button
              type="button"
              className={styles.sendBtn}
              onClick={() => setConfirmOpen(true)}
              disabled={!isValid || sending}
            >
              {sending ? (
                <><span className={styles.spinner} /> Sending…</>
              ) : (
                <><FiSend size={14} /> Send Broadcast</>
              )}
            </button>
          </div>

          {/* ─── RIGHT: Templates ───────────────── */}
          <div className={styles.templatesPanel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>
                <FiFileText size={15} /> Templates
              </h2>
            </div>
            <p className={styles.templatesHint}>
              Click a template to quickly fill the composer
            </p>

            <div className={styles.templatesList}>
              {TEMPLATES.map(tpl => (
                <button
                  key={tpl.id}
                  type="button"
                  className={styles.templateCard}
                  onClick={() => applyTemplate(tpl)}
                  disabled={sending}
                >
                  <span className={styles.tplIcon}>{tpl.icon}</span>
                  <div className={styles.tplBody}>
                    <strong>{tpl.label}</strong>
                    <span>{tpl.title}</span>
                  </div>
                  <span className={`${styles.tplPriority} ${styles[`tplPri_${tpl.priority}`]}`}>
                    {tpl.priority}
                  </span>
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* ════════════════════════════════════════
            HISTORY TABLE
        ════════════════════════════════════════ */}
        <div className={styles.historySection}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              <FiClock size={15} /> Broadcast History
            </h2>
            <button
              type="button"
              className={styles.clearBtn}
              onClick={loadHistory}
              disabled={historyLoading}
            >
              <FiRefreshCw size={12} /> Refresh
            </button>
          </div>

          {historyLoading ? (
            <div className={styles.loaderRow}>
              <div className={styles.spinner} />
              <span>Loading history…</span>
            </div>
          ) : history.length === 0 ? (
            <div className={styles.emptyState}>
              <span>📭</span>
              <p>No broadcasts sent yet</p>
            </div>
          ) : (
            <div className={styles.historyList}>
              {history.map((h, i) => {
                const isExpanded = expandedHistId === `${h.title}-${h.sentAt}`;
                return (
                  <div key={`${h.title}-${h.sentAt}-${i}`} className={styles.historyCard}>
                    <div
                      className={styles.historyHeader}
                      onClick={() =>
                        setExpandedHistId(isExpanded ? null : `${h.title}-${h.sentAt}`)
                      }
                    >
                      <div className={styles.historyLeft}>
                        <span className={`${styles.historyPriority} ${styles[`hpri_${h.priority || 'normal'}`]}`}>
                          {h.priority || 'normal'}
                        </span>
                        <div className={styles.historyMain}>
                          <strong>{h.title}</strong>
                          <span className={styles.historyMeta}>
                            <span className={`${styles.audChip} ${styles[`audc_${h.audience || 'all'}`]}`}>
                              {h.audience || 'all'}
                            </span>
                            <span>{h.recipientCount} recipients</span>
                            <span>{h.readRate}% read</span>
                            <span>{timeAgo(h.sentAt)}</span>
                          </span>
                        </div>
                      </div>
                      <FiChevronDown
                        className={`${styles.historyChev} ${isExpanded ? styles.historyChevOpen : ''}`}
                      />
                    </div>

                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className={styles.historyDetails}
                        >
                          <div className={styles.historyMessage}>
                            {h.message}
                          </div>
                          {h.link && (
                            <a
                              href={h.link}
                              className={styles.historyLink}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <FiExternalLink size={11} /> {h.link}
                            </a>
                          )}
                          <div className={styles.historyStats}>
                            <span>By <strong>{h.sentBy || 'System'}</strong></span>
                            <span>Sent {new Date(h.sentAt).toLocaleString('en-IN')}</span>
                            <span>
                              <strong>{h.readCount}</strong> / {h.recipientCount} read
                            </span>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

      {/* ════════════════════════════════════════════
          MODALS — pickers
      ════════════════════════════════════════════ */}
      <CollegePickerModal
        open={collegePickerOpen}
        onClose={() => setCollegePickerOpen(false)}
        onPick={(c) => { setSelectedCollege(c); setCollegePickerOpen(false); }}
      />
      <ClassPickerModal
        open={classPickerOpen}
        onClose={() => setClassPickerOpen(false)}
        onPick={(c) => { setSelectedClass(c); setClassPickerOpen(false); }}
      />
      <UserPickerModal
        open={userPickerOpen}
        onClose={() => setUserPickerOpen(false)}
        selectedUsers={selectedUsers}
        onConfirm={(users) => { setSelectedUsers(users); setUserPickerOpen(false); }}
      />

      {/* ── Confirm send modal ────────────────────── */}
      <ConfirmModal
        isOpen={confirmOpen}
        variant={priority === 'urgent' ? 'danger' : priority === 'important' ? 'warning' : 'info'}
        title={`Send to ${audienceCount} user${audienceCount !== 1 ? 's' : ''}?`}
        message={
          `Audience: ${currentAudience?.label}\n` +
          `Priority: ${priority.toUpperCase()}\n` +
          (sendEmail ? `📧 Email blast will also be queued.\n` : '') +
          `\nThis cannot be undone.`
        }
        confirmText="Yes, Send Now"
        cancelText="Review"
        loading={sending}
        onConfirm={handleSend}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

/* ════════════════════════════════════════════════════
   COLLEGE PICKER MODAL
════════════════════════════════════════════════════ */
function CollegePickerModal({ open, onClose, onPick }) {
  const [search,    setSearch]    = useState('');
  const [results,   setResults]   = useState([]);
  const [loading,   setLoading]   = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!open) { setSearch(''); setResults([]); return; }
    if (search.trim().length < 2) { setResults([]); return; }

    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await collegeService.search(search.trim());
        setResults(data?.colleges || []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timerRef.current);
  }, [search, open]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className={styles.backdrop}
      onClick={e => e.target === e.currentTarget && onClose()}
      data-lenis-prevent
    >
      <motion.div
        className={styles.pickerModal}
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        data-lenis-prevent
      >
        <div className={styles.modalHeader}>
          <h3><FiHome size={15} /> Choose College</h3>
          <button onClick={onClose} className={styles.modalClose}>
            <FiX />
          </button>
        </div>
        <div className={styles.modalSearchWrap}>
          <FiSearch size={14} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by college name (2+ chars)…"
            autoFocus
          />
        </div>
        <div className={styles.modalResults}>
          {search.trim().length < 2 ? (
            <p className={styles.modalHint}>Start typing to search…</p>
          ) : loading ? (
            <div className={styles.loaderRow}>
              <div className={styles.spinner} /> <span>Searching…</span>
            </div>
          ) : results.length === 0 ? (
            <p className={styles.modalHint}>No colleges found</p>
          ) : (
            results.map(c => (
              <button
                key={c._id}
                className={styles.modalResultItem}
                onClick={() => onPick(c)}
              >
                <div className={styles.modalItemIcon}><FiHome /></div>
                <div className={styles.modalItemBody}>
                  <strong>{c.name}</strong>
                  <span>
                    <code>{c.code}</code>
                    {c.address?.city && ` · ${c.address.city}`}
                    {c.isVerified && (
                      <span className={styles.verifiedTag}>✓ Verified</span>
                    )}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   CLASS PICKER MODAL
════════════════════════════════════════════════════ */
function ClassPickerModal({ open, onClose, onPick }) {
  const [allClasses, setAllClasses] = useState([]);
  const [search,     setSearch]     = useState('');
  const [loading,    setLoading]    = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    classGroupService.list({ status: 'active', limit: 100 })
      .then(data => setAllClasses(data?.classes || []))
      .catch(() => setAllClasses([]))
      .finally(() => setLoading(false));
  }, [open]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open) return null;

  const filtered = search.trim()
    ? allClasses.filter(c => {
        const q = search.toLowerCase();
        return c.name?.toLowerCase().includes(q) ||
               c.semester?.toLowerCase().includes(q) ||
               c.code?.toLowerCase().includes(q);
      })
    : allClasses;

  return (
    <div
      className={styles.backdrop}
      onClick={e => e.target === e.currentTarget && onClose()}
      data-lenis-prevent
    >
      <motion.div
        className={styles.pickerModal}
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        data-lenis-prevent
      >
        <div className={styles.modalHeader}>
          <h3><FiLayers size={15} /> Choose Class</h3>
          <button onClick={onClose} className={styles.modalClose}>
            <FiX />
          </button>
        </div>
        <div className={styles.modalSearchWrap}>
          <FiSearch size={14} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter classes…"
            autoFocus
          />
        </div>
        <div className={styles.modalResults}>
          {loading ? (
            <div className={styles.loaderRow}>
              <div className={styles.spinner} /> <span>Loading…</span>
            </div>
          ) : filtered.length === 0 ? (
            <p className={styles.modalHint}>
              {search ? 'No classes match' : 'No classes found'}
            </p>
          ) : (
            filtered.map(c => (
              <button
                key={c._id}
                className={styles.modalResultItem}
                onClick={() => onPick(c)}
              >
                <div className={styles.modalItemIcon}><FiLayers /></div>
                <div className={styles.modalItemBody}>
                  <strong>{c.name}</strong>
                  <span>
                    <code>{c.code}</code>
                    {c.semester && ` · ${c.semester}`}
                    <span className={styles.verifiedTag}>
                      {c.studentCount || 0} students
                    </span>
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}

/* ════════════════════════════════════════════════════
   USER PICKER MODAL (multi-select)
════════════════════════════════════════════════════ */
function UserPickerModal({ open, onClose, selectedUsers, onConfirm }) {
  const [search,    setSearch]    = useState('');
  const [results,   setResults]   = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [picked,    setPicked]    = useState([]);
  const timerRef = useRef(null);

  useEffect(() => {
    if (open) {
      setPicked(selectedUsers);
      setSearch('');
      setResults([]);
    }
  }, [open, selectedUsers]);

  useEffect(() => {
    if (!open || search.trim().length < 2) { setResults([]); return; }

    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await adminService.listUsers({
          search: search.trim(),
          limit:  20,
        });
        setResults(data?.users || []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timerRef.current);
  }, [search, open]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open) return null;

  const togglePick = (u) => {
    setPicked(prev =>
      prev.some(x => x._id === u._id)
        ? prev.filter(x => x._id !== u._id)
        : [...prev, { _id: u._id, name: u.name, email: u.email }]
    );
  };

  return (
    <div
      className={styles.backdrop}
      onClick={e => e.target === e.currentTarget && onClose()}
      data-lenis-prevent
    >
      <motion.div
        className={`${styles.pickerModal} ${styles.pickerModalLg}`}
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        data-lenis-prevent
      >
        <div className={styles.modalHeader}>
          <h3><FiTarget size={15} /> Pick Users</h3>
          <button onClick={onClose} className={styles.modalClose}>
            <FiX />
          </button>
        </div>
        <div className={styles.modalSearchWrap}>
          <FiSearch size={14} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name or email (2+ chars)…"
            autoFocus
          />
          <span className={styles.pickedCount}>
            {picked.length} selected
          </span>
        </div>
        <div className={styles.modalResults}>
          {search.trim().length < 2 ? (
            <p className={styles.modalHint}>Start typing to search users…</p>
          ) : loading ? (
            <div className={styles.loaderRow}>
              <div className={styles.spinner} /> <span>Searching…</span>
            </div>
          ) : results.length === 0 ? (
            <p className={styles.modalHint}>No users found</p>
          ) : (
            results.map(u => {
              const isPicked = picked.some(x => x._id === u._id);
              return (
                <button
                  key={u._id}
                  className={`${styles.modalResultItem} ${isPicked ? styles.modalItemPicked : ''}`}
                  onClick={() => togglePick(u)}
                >
                  <div className={`${styles.modalCheckBox} ${isPicked ? styles.checked : ''}`}>
                    {isPicked && <FiCheck size={11} />}
                  </div>
                  <div className={styles.modalItemAvatar}>
                    {u.avatarUrl
                      ? <img src={u.avatarUrl} alt={u.name} />
                      : getInitials(u.name)
                    }
                  </div>
                  <div className={styles.modalItemBody}>
                    <strong>{u.name}</strong>
                    <span>
                      {u.email}
                      <span className={styles.roleTag}>{u.role}</span>
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
        <div className={styles.modalActions}>
          <button
            type="button"
            className={styles.modalCancelBtn}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.modalConfirmBtn}
            onClick={() => onConfirm(picked)}
            disabled={picked.length === 0}
          >
            <FiCheck size={13} /> Confirm {picked.length} User{picked.length !== 1 ? 's' : ''}
          </button>
        </div>
      </motion.div>
    </div>
  );
}