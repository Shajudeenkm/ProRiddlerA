// LeaderboardOverall.jsx — Platform-wide rankings.
// Top 5 overall + "See Full List" expand.
// Current user highlighted + "You" badge + rank callout if not in visible list.
// Per-language cards with top aggregate player.
// Per-subject cards with top aggregate player (v12).

import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FiArrowRight, FiChevronDown, FiChevronUp, FiAward } from 'react-icons/fi';
import { scoreService } from '@/services/scoreService';
import { subjectService } from '@/services/subjectService';
import { useAuth }      from '@/store/AuthContext';
import { LANGUAGES }    from '@/utils/constants';
import { SUBJECT_CATEGORY_LABELS, SUBJECT_CATEGORY_ICONS } from '@/utils/constants';
import styles from './LeaderboardOverall.module.scss';

/* ─── Constants ───────────────────────────────────────────── */
const MEDALS       = { 1: '🥇', 2: '🥈', 3: '🥉' };
const DEFAULT_SHOW = 5;
const FULL_LIMIT   = 50;

/* ─── Helpers ─────────────────────────────────────────────── */
function getInitials(name = '') {
  return name.trim().split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
}

function formatTime(sec) {
  if (!sec) return '—';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function rowClass(rank) {
  if (rank === 1) return styles.rowGold;
  if (rank === 2) return styles.rowSilver;
  if (rank === 3) return styles.rowBronze;
  return '';
}

/* ─── Top Table Row ───────────────────────────────────────── */
function TopRow({ entry, currentUserId }) {
  const isSelf = currentUserId && entry._id === currentUserId;

  return (
    <tr
      key={entry._id}
      className={[
        rowClass(entry.rank),
        isSelf ? styles.rowSelf : '',
      ].filter(Boolean).join(' ')}
    >
      {/* Rank */}
      <td>
        <div className={styles.rankCell}>
          {MEDALS[entry.rank]
            ? <span className={styles.medal}>{MEDALS[entry.rank]}</span>
            : <span className={styles.rankNum}>#{entry.rank}</span>
          }
        </div>
      </td>

      {/* Player */}
      <td>
        <div className={styles.playerCell}>
          <div className={styles.playerAvatar}>
            {getInitials(entry.user?.name || 'A')}
          </div>
          <div>
            <span className={styles.playerName}>
              {entry.user?.name || 'Anonymous'}
              {isSelf && <span className={styles.youBadge}>You</span>}
            </span>
            <span className={styles.playerSub}>
              {entry.languageCount} {entry.languageCount === 1 ? 'language' : 'languages'}
            </span>
          </div>
        </div>
      </td>

      {/* Overall % */}
      <td>
        <div className={styles.percentBar}>
          <span className={styles.percentNum}>{entry.overallPercentage}%</span>
          <div className={styles.barTrack}>
            <div
              className={styles.barFill}
              style={{ width: `${entry.overallPercentage}%` }}
            />
          </div>
        </div>
      </td>

      {/* Score */}
      <td>
        <strong>{entry.totalScore}</strong>
        <span style={{ color: '#aaa', fontSize: '0.8rem' }}>/{entry.totalMaxScore}</span>
      </td>

      {/* Levels */}
      <td>{entry.levelsCompleted}</td>

      {/* Languages */}
      <td>
        <div className={styles.langPills}>
          {(entry.languagesPlayed || []).slice(0, 4).map((l) => (
            <span key={l} className={styles.langPill}>{l}</span>
          ))}
          {(entry.languagesPlayed || []).length > 4 && (
            <span className={styles.langPill}>+{entry.languagesPlayed.length - 4}</span>
          )}
        </div>
      </td>

      {/* Perfects */}
      <td>
        {entry.perfectCount > 0
          ? <span className={styles.perfectStar}>⭐ {entry.perfectCount}</span>
          : <span style={{ color: '#ccc' }}>—</span>
        }
      </td>

      {/* Time */}
      <td style={{ fontSize: '0.82rem', color: '#888' }}>
        {formatTime(entry.totalTimeSec)}
      </td>
    </tr>
  );
}

/* ─── Main Component ──────────────────────────────────────── */
export default function LeaderboardOverall() {
  const { user: currentUser } = useAuth();

  /* Top list state */
  const [players,      setPlayers]      = useState([]);
  const [fullPlayers,  setFullPlayers]  = useState([]);
  const [totalPlayers, setTotalPlayers] = useState(0);
  const [loadingTop,   setLoadingTop]   = useState(true);
  const [expanded,     setExpanded]     = useState(false);
  const [loadingFull,  setLoadingFull]  = useState(false);

  /* Lang cards state */
  const [langData,     setLangData]     = useState({});
  const [loadingLangs, setLoadingLangs] = useState(true);

  /* Subject cards state (v12) */
  const [subjectData,     setSubjectData]     = useState({});
  const [loadingSubjects, setLoadingSubjects] = useState(true);

  /* ── Load top 5 on mount ────────────────────────────────── */
  useEffect(() => {
    let active = true;
    setLoadingTop(true);

    scoreService.overallLeaderboard({ limit: DEFAULT_SHOW })
      .then((data) => {
        if (!active) return;
        setPlayers(data.leaderboard);
        setTotalPlayers(data.totalPlayers ?? 0);
      })
      .catch(() => {})
      .finally(() => { if (active) setLoadingTop(false); });

    return () => { active = false; };
  }, []);

  /* ── Load full list when expanded ───────────────────────── */
  const handleExpand = useCallback(async () => {
    if (expanded) { setExpanded(false); return; }

    /* Already loaded */
    if (fullPlayers.length > 0) { setExpanded(true); return; }

    setLoadingFull(true);
    try {
      const data = await scoreService.overallLeaderboard({
        limit: FULL_LIMIT,
        extended: true,
      });
      setFullPlayers(data.leaderboard);
      setExpanded(true);
    } catch {
      /* silent */
    } finally {
      setLoadingFull(false);
    }
  }, [expanded, fullPlayers.length]);

  /* ── Per-language top player ────────────────────────────── */
  useEffect(() => {
    let active = true;
    setLoadingLangs(true);

    Promise.all(
      LANGUAGES.map((l) =>
        scoreService.languageAggregate(l.key, { limit: 1 })
          .then((data) => ({ key: l.key, data }))
          .catch(() => ({ key: l.key, data: { leaderboard: [], count: 0 } }))
      )
    )
      .then((results) => {
        if (!active) return;
        const map = {};
        results.forEach(({ key, data }) => {
          map[key] = { top: data.leaderboard[0] || null, count: data.count ?? 0 };
        });
        setLangData(map);
      })
      .finally(() => { if (active) setLoadingLangs(false); });

    return () => { active = false; };
  }, []);

  /* ── Per-subject top player (v12) ───────────────────────── */
  useEffect(() => {
    let active = true;
    setLoadingSubjects(true);

    subjectService.listSubjects({ isApproved: true, isActive: true, limit: 50 })
      .then(({ subjects }) => {
        if (!active) return;
        Promise.all(
          subjects.map((s) =>
            scoreService.subjectLeaderboardAggregate(s.slug, { limit: 1 })
              .then((data) => ({ slug: s.slug, subject: s, data }))
              .catch(() => ({ slug: s.slug, subject: s, data: { leaderboard: [], count: 0 } }))
          )
        )
          .then((results) => {
            if (!active) return;
            const map = {};
            results.forEach(({ slug, subject, data }) => {
              map[slug] = {
                top: data.leaderboard[0] || null,
                count: data.count ?? 0,
                subject,
              };
            });
            setSubjectData(map);
          })
          .finally(() => { if (active) setLoadingSubjects(false); });
      })
      .catch(() => { if (active) setLoadingSubjects(false); });

    return () => { active = false; };
  }, []);

  /* ── Determine visible rows ─────────────────────────────── */
  const visibleRows  = expanded ? fullPlayers : players;
  const currentUserId = currentUser?._id;

  /* Is current user in top 5? */
  const userInTop5   = players.some((p) => p._id === currentUserId);
  /* Is current user in full list? */
  const userEntry    = fullPlayers.find((p) => p._id === currentUserId);
  /* Should we show rank callout? */
  const showCallout  = currentUser && !userInTop5 && !expanded;

  const cardVariants = {
    hidden:  { opacity: 0, y: 24 },
    visible: (i) => ({
      opacity: 1, y: 0,
      transition: { duration: 0.4, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] },
    }),
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.container}>

        {/* ── Page header ─────────────────────────────────── */}
        <motion.div
          className={styles.pageHeader}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <span className={styles.eyebrow}>Platform Rankings</span>
          <h1 className={styles.pageTitle}>
            Overall <span>Leaderboard</span>
          </h1>
          <p className={styles.pageSubtitle}>
            Top students ranked by aggregate performance across all languages and levels.
            Best attempt per level counts.
          </p>
        </motion.div>

        {/* ════════════════════════════════════════════════ */}
        {/* TOP STUDENTS                                     */}
        {/* ════════════════════════════════════════════════ */}
        <div className={styles.topSection}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              🏆 Top Students — All Languages Combined
            </h2>
            {!loadingTop && totalPlayers > 0 && (
              <span className={styles.sectionMeta}>
                {totalPlayers} total {totalPlayers === 1 ? 'player' : 'players'}
              </span>
            )}
          </div>

          <div className={styles.topCard}>
            {/* Loading */}
            {loadingTop && (
              <div className={styles.stateBox}>
                <div className={styles.spinner} />
                <span className={styles.stateText}>Loading rankings…</span>
              </div>
            )}

            {/* Empty */}
            {!loadingTop && players.length === 0 && (
              <div className={styles.stateBox}>
                <span className={styles.stateIcon}>🏆</span>
                <span className={styles.stateText}>No scores yet</span>
                <span className={styles.stateSub}>Be the first to complete a quiz!</span>
              </div>
            )}

            {/* Table */}
            {!loadingTop && players.length > 0 && (
              <>
                <div className={styles.topTableWrap}>
                  <table className={styles.topTable}>
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Student</th>
                        <th>Overall %</th>
                        <th>Score</th>
                        <th>Levels</th>
                        <th>Languages</th>
                        <th>⭐ Perfect</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {/* Always show top 5 */}
                      {players.map((entry) => (
                        <TopRow
                          key={entry._id}
                          entry={entry}
                          currentUserId={currentUserId}
                        />
                      ))}

                      {/* Extended rows (6+) */}
                      <AnimatePresence>
                        {expanded && fullPlayers.slice(DEFAULT_SHOW).map((entry) => (
                          <motion.tr
                            key={entry._id}
                            className={[
                              entry._id === currentUserId ? styles.rowSelf : '',
                            ].filter(Boolean).join(' ')}
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.25 }}
                            component="tr"
                          >
                            {/* Re-use same cell structure */}
                          </motion.tr>
                        ))}
                      </AnimatePresence>
                    </tbody>
                  </table>

                  {/* Extended rows rendered as regular rows */}
                  {expanded && fullPlayers.length > DEFAULT_SHOW && (
                    <table className={styles.topTable} style={{ borderTop: '2px dashed #e8ecf5' }}>
                      <tbody>
                        {fullPlayers.slice(DEFAULT_SHOW).map((entry) => (
                          <TopRow
                            key={entry._id}
                            entry={entry}
                            currentUserId={currentUserId}
                          />
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Your rank callout — shows if you're not in top 5 and list is collapsed */}
                {showCallout && (
                  <div className={styles.yourRankCallout}>
                    <div className={styles.playerAvatar} style={{ width: 30, height: 30, fontSize: '0.75rem', background: 'var(--color-primary, #e41a2b)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700 }}>
                      {getInitials(currentUser.name)}
                    </div>
                    <div>
                      <span className={styles.yourRankText}>
                        Your rank is not in the top 5 yet — keep playing!
                      </span>
                      <span className={styles.yourRankSub}>
                        Expand the list to see your position.
                      </span>
                    </div>
                  </div>
                )}

                {/* Table footer — see more / collapse */}
                <div className={styles.tableFooter}>
                  <span className={styles.tableFooterMeta}>
                    {expanded
                      ? `Showing all ${fullPlayers.length} players`
                      : `Showing top ${players.length} of ${totalPlayers} players`
                    }
                  </span>
                  {totalPlayers > DEFAULT_SHOW && (
                    <button
                      className={styles.seeMoreBtn}
                      onClick={handleExpand}
                      disabled={loadingFull}
                    >
                      {loadingFull
                        ? 'Loading…'
                        : expanded
                          ? <><FiChevronUp /> Show Less</>
                          : <><FiChevronDown /> See Full List ({totalPlayers} players)</>
                      }
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* ════════════════════════════════════════════════ */}
        {/* PER-LANGUAGE CARDS                               */}
        {/* ════════════════════════════════════════════════ */}
        <div className={styles.langSection}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>📊 Top Player by Language</h2>
          </div>

          <div className={styles.langGrid}>
            {LANGUAGES.map((lang, i) => {
              const info  = langData[lang.key];
              const top   = info?.top   ?? null;
              const count = info?.count ?? 0;

              return (
                <motion.a
                  key={lang.key}
                  custom={i}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: '-30px' }}
                  variants={cardVariants}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  href={`/leaderboard/${lang.key}`}
                  className={styles.langCard}
                >
                    <div className={styles.langCardHeader}>
                      <span className={styles.langName}>{lang.label}</span>
                      <div className={styles.langInitial}>{lang.label.charAt(0)}</div>
                    </div>

                    <div className={styles.langCardBody}>
                      {top ? (
                        <div className={styles.topPlayer}>
                          <span className={styles.medalIcon}>🥇</span>
                          <div className={styles.topPlayerInfo}>
                            <span className={styles.topPlayerName}>
                              {top.user?.name || 'Anonymous'}
                              {/* You badge on lang card if current user is #1 */}
                              {currentUserId && top._id === currentUserId && (
                                <span className={styles.youBadge}>You</span>
                              )}
                            </span>
                            <span className={styles.topPlayerScore}>
                              {top.overallPercentage}% · {top.levelsCompleted} levels · ⭐{top.perfectCount}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className={styles.noScores}>
                          {loadingLangs ? 'Loading…' : 'No scores yet — be first!'}
                        </p>
                      )}

                      <div className={styles.langStats}>
                        <div className={styles.langStat}>
                          <span className={styles.langStatValue}>{count}</span>
                          <span className={styles.langStatLabel}>Players</span>
                        </div>
                        {top && (
                          <>
                            <div className={styles.langStat}>
                              <span className={styles.langStatValue}>{top.overallPercentage}%</span>
                              <span className={styles.langStatLabel}>Top Score</span>
                            </div>
                            <div className={styles.langStat}>
                              <span className={styles.langStatValue}>{top.levelsCompleted}</span>
                              <span className={styles.langStatLabel}>Levels</span>
                            </div>
                          </>
                        )}
                      </div>

                      <div className={styles.viewLink}>
                        View Full Rankings <FiArrowRight />
                      </div>
                    </div>
                </motion.a>
              );
            })}
          </div>
        </div>

        {/* ════════════════════════════════════════════════ */}
        {/* PER-SUBJECT CARDS (v12)                          */}
        {/* ════════════════════════════════════════════════ */}
        <div className={styles.langSection}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>🏷️ Top Player by Subject</h2>
          </div>

          <div className={styles.langGrid}>
            {Object.entries(subjectData).map(([slug, info], i) => {
              const top   = info?.top   ?? null;
              const count = info?.count ?? 0;
              const subject = info?.subject;
              const categoryLabel = subject?.category ? SUBJECT_CATEGORY_LABELS[subject.category] : 'Subject';

              return (
                <motion.a
                  key={slug}
                  custom={i}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: '-30px' }}
                  variants={cardVariants}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  href={`/leaderboard/subject/${slug}`}
                  className={styles.langCard}
                >
                    <div className={styles.langCardHeader}>
                      <span className={styles.langName}>{subject?.displayName || slug}</span>
                      <div className={styles.langInitial} style={{ background: subject?.iconUrl ? 'transparent' : 'var(--color-primary)', color: subject?.iconUrl ? 'transparent' : '#fff' }}>
                        {subject?.iconUrl ? (
                          <img src={subject.iconUrl} alt="" style={{ width: 24, height: 24, borderRadius: 4 }} />
                        ) : (
                          categoryLabel.charAt(0)
                        )}
                      </div>
                    </div>

                    <div className={styles.langCardBody}>
                      {top ? (
                        <div className={styles.topPlayer}>
                          <span className={styles.medalIcon}>🥇</span>
                          <div className={styles.topPlayerInfo}>
                            <span className={styles.topPlayerName}>
                              {top.user?.name || 'Anonymous'}
                              {/* You badge on subject card if current user is #1 */}
                              {currentUserId && top._id === currentUserId && (
                                <span className={styles.youBadge}>You</span>
                              )}
                            </span>
                            <span className={styles.topPlayerScore}>
                              {top.overallPercentage}% · {top.levelsCompleted} levels · ⭐{top.perfectCount}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className={styles.noScores}>
                          {loadingSubjects ? 'Loading…' : 'No scores yet — be first!'}
                        </p>
                      )}

                      <div className={styles.langStats}>
                        <div className={styles.langStat}>
                          <span className={styles.langStatValue}>{count}</span>
                          <span className={styles.langStatLabel}>Players</span>
                        </div>
                        {top && (
                          <>
                            <div className={styles.langStat}>
                              <span className={styles.langStatValue}>{top.overallPercentage}%</span>
                              <span className={styles.langStatLabel}>Top Score</span>
                            </div>
                            <div className={styles.langStat}>
                              <span className={styles.langStatValue}>{top.levelsCompleted}</span>
                              <span className={styles.langStatLabel}>Levels</span>
                            </div>
                          </>
                        )}
                      </div>

                      <div className={styles.viewLink}>
                        View Full Rankings <FiArrowRight />
                      </div>

                      {/* Category badge */}
                      <div className={styles.categoryBadge} style={{ background: 'var(--color-primary)', color: '#fff' }}>
                        {categoryLabel}
                      </div>
                    </div>
                </motion.a>
              );
            })}
            {Object.keys(subjectData).length === 0 && !loadingSubjects && (
              <div className={styles.noSubjects}>
                No approved subjects with leaderboards yet.
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}