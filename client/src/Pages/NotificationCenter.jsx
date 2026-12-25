// \client\src\Pages\NotificationCenter.jsx

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiBell, FiCheck, FiTrash2,
  FiRefreshCw, FiChevronRight,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { notificationService } from '@/services/notificationService';
import styles from './NotificationCenter.module.scss';

// Icon map per notification type
const TYPE_ICONS = {
  teacher_request_received:  '👥',
  teacher_request_approved:  '✅',
  teacher_request_rejected:  '❌',
  reattempt_permitted:       '🔄',
  removed_from_class:        '🚫',
  assignment_created:        '📋',
  assignment_closing_soon:   '⏰',
  assignment_closed:         '🔒',
  score_recorded:            '🏆',
  admin_announcement:        '📢',
  monthly_leaderboard:       '📊',
  college_verified:          '🏛️',
  question_approved:         '✨',
};

function timeAgo(date) {
  if (!date) return '';
  const diff  = Date.now() - new Date(date).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  < 1)   return 'just now';
  if (mins  < 60)  return `${mins}m ago`;
  if (hours < 24)  return `${hours}h ago`;
  if (days  < 30)  return `${days}d ago`;
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short',
  });
}

export default function NotificationCenter() {
  const navigate                  = useNavigate();

  const [groups, setGroups]       = useState({ today: [], thisWeek: [], earlier: [] });
  const [total, setTotal]         = useState(0);
  const [unread, setUnread]       = useState(0);
  const [page, setPage]           = useState(1);
  const [hasMore, setHasMore]     = useState(false);
  const [loading, setLoading]     = useState(true);
  const [clearing, setClearing]   = useState(false);
  const LIMIT = 20;

  const load = useCallback(async (pg = 1) => {
    if (pg === 1) setLoading(true);
    try {
      const data = await notificationService.list({ page: pg, limit: LIMIT });
      const g    = data.grouped;

      if (pg === 1) {
        setGroups(g);
      } else {
        // Append more
        setGroups((prev) => ({
          today:    [...prev.today,    ...(g.today    || [])],
          thisWeek: [...prev.thisWeek, ...(g.thisWeek || [])],
          earlier:  [...prev.earlier,  ...(g.earlier  || [])],
        }));
      }

      setUnread(data.unreadCount);
      setTotal(data.pagination?.total || 0);
      setHasMore(pg * LIMIT < (data.pagination?.total || 0));
      setPage(pg);
    } catch {
      toast.error('Could not load notifications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(1); }, [load]);

  // ─── Mark all read ────────────────────────────────
  const handleMarkAll = async () => {
    try {
      await notificationService.markAllRead();
      setUnread(0);
      // Update all notifs locally
      const markRead = (list) => list.map((n) => ({ ...n, isRead: true }));
      setGroups((prev) => ({
        today:    markRead(prev.today),
        thisWeek: markRead(prev.thisWeek),
        earlier:  markRead(prev.earlier),
      }));
      toast.success('All marked as read');
    } catch {
      toast.error('Could not mark all read');
    }
  };

  // ─── Clear read ───────────────────────────────────
  const handleClear = async () => {
    setClearing(true);
    try {
      const res = await notificationService.clearRead();
      toast.success(`${res.deleted} notification(s) cleared`);
      load(1);
    } catch {
      toast.error('Could not clear notifications');
    } finally {
      setClearing(false);
    }
  };

  // ─── Mark one read + navigate ─────────────────────
  const handleClick = async (notif) => {
    if (!notif.isRead) {
      await notificationService.markRead(notif._id).catch(() => {});
      // Update local state
      const mark = (list) =>
        list.map((n) => n._id === notif._id ? { ...n, isRead: true } : n);
      setGroups((prev) => ({
        today:    mark(prev.today),
        thisWeek: mark(prev.thisWeek),
        earlier:  mark(prev.earlier),
      }));
      setUnread((u) => Math.max(0, u - 1));
    }
    if (notif.link) navigate(notif.link);
  };

  const allEmpty =
    groups.today.length === 0 &&
    groups.thisWeek.length === 0 &&
    groups.earlier.length === 0;

  return (
    <div className={styles.page}>
      <div className={styles.container}>

        {/* ── Header ────────────────────────────────── */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.bellWrap}>
              <FiBell size={20} />
              {unread > 0 && (
                <span className={styles.unreadBubble}>{unread}</span>
              )}
            </div>
            <div>
              <h1 className={styles.title}>Notifications</h1>
              <p className={styles.subtitle}>
                {unread > 0
                  ? `${unread} unread notification${unread !== 1 ? 's' : ''}`
                  : 'All caught up!'}
              </p>
            </div>
          </div>

          <div className={styles.headerActions}>
            <button
              className={styles.actionBtn}
              onClick={() => load(1)}
              title="Refresh"
            >
              <FiRefreshCw size={14} />
            </button>
            {unread > 0 && (
              <button
                className={styles.actionBtn}
                onClick={handleMarkAll}
                title="Mark all as read"
              >
                <FiCheck size={14} /> Mark all read
              </button>
            )}
            <button
              className={`${styles.actionBtn} ${styles.clearBtn}`}
              onClick={handleClear}
              disabled={clearing}
              title="Clear read notifications"
            >
              <FiTrash2 size={14} />
              {clearing ? 'Clearing...' : 'Clear read'}
            </button>
          </div>
        </div>

        {/* ── Loading ───────────────────────────────── */}
        {loading && (
          <div className={styles.loaderWrap}>
            <div className={styles.spinner} />
            <span>Loading notifications...</span>
          </div>
        )}

        {/* ── Empty ─────────────────────────────────── */}
        {!loading && allEmpty && (
          <motion.div
            className={styles.emptyCard}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <span className={styles.emptyIcon}>🔔</span>
            <h3>No notifications yet</h3>
            <p>You'll see updates from your teachers and the platform here.</p>
          </motion.div>
        )}

        {/* ── Grouped lists ──────────────────────────── */}
        {!loading && !allEmpty && (
          <>
            <NotifGroup
              title="Today"
              items={groups.today}
              onClick={handleClick}
            />
            <NotifGroup
              title="This Week"
              items={groups.thisWeek}
              onClick={handleClick}
            />
            <NotifGroup
              title="Earlier"
              items={groups.earlier}
              onClick={handleClick}
            />

            {/* Load more */}
            {hasMore && (
              <div className={styles.loadMoreWrap}>
                <button
                  className={styles.loadMoreBtn}
                  onClick={() => load(page + 1)}
                >
                  Load more
                </button>
              </div>
            )}

            <p className={styles.totalMeta}>
              Showing {
                groups.today.length +
                groups.thisWeek.length +
                groups.earlier.length
              } of {total} notifications
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/* ─── Group component ────────────────────────────────── */
function NotifGroup({ title, items, onClick }) {
  if (!items || items.length === 0) return null;

  return (
    <div className={styles.group}>
      <div className={styles.groupLabel}>{title}</div>
      <div className={styles.groupCard}>
        <AnimatePresence>
          {items.map((notif, i) => (
            <motion.div
              key={notif._id}
              className={`${styles.notifRow} ${!notif.isRead ? styles.unread : ''}`}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.04 }}
              onClick={() => onClick(notif)}
            >
              {/* Unread dot */}
              {!notif.isRead && <div className={styles.unreadDot} />}

              {/* Icon */}
              <div className={styles.notifIcon}>
                {TYPE_ICONS[notif.type] || '🔔'}
              </div>

              {/* Content */}
              <div className={styles.notifContent}>
                <p className={styles.notifTitle}>{notif.title}</p>
                <p className={styles.notifMsg}>{notif.message}</p>
                <span className={styles.notifTime}>
                  {timeAgo(notif.createdAt)}
                </span>
              </div>

              {/* Arrow (if has link) */}
              {notif.link && (
                <FiChevronRight
                  size={16}
                  className={styles.notifArrow}
                />
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}