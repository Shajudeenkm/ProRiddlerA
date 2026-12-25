// LeaderboardPage.jsx — Leaderboard for languages AND subjects.
// Two views:
//   Individual — each quiz/assignment attempt ranked by % (paginated)
//   Overall    — each user's best per level combined (aggregate)
// Current user highlighted + "You" badge in both tables.

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, Link, useNavigate }     from 'react-router-dom';
import { motion, AnimatePresence }           from 'framer-motion';
import { FiArrowLeft }                       from 'react-icons/fi';
import toast                                 from 'react-hot-toast';
import { scoreService } from '@/services/scoreService';
import { useAuth }      from '@/store/AuthContext';
import { LANGUAGES }    from '@/utils/constants';
import { SUBJECT_CATEGORY_LABELS, SUBJECT_CATEGORY_ICONS } from '@/utils/constants';
import styles from './LeaderboardPage.module.scss';

/* ─── Constants ───────────────────────────────────────────── */
const MEDALS       = { 1: '🥇', 2: '🥈', 3: '🥉' };
const LIMIT        = 15;
const MAX_LEVELS   = 5;

/* ─── Helpers ─────────────────────────────────────────────── */
function getInitials(name = '') {
  return name.trim().split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
}

function rowBaseClass(rank) {
  if (rank === 1) return styles.rowGold;
  if (rank === 2) return styles.rowSilver;
  if (rank === 3) return styles.rowBronze;
  return '';
}

function buildRowClass(rank, isSelf) {
  return [rowBaseClass(rank), isSelf ? styles.rowSelf : '']
    .filter(Boolean).join(' ');
}

/* ─── Level chip for aggregate breakdown ──────────────────── */
function LevelChip({ level, levelData }) {
  if (!levelData) {
    return (
      <span className={`${styles.levelChip} ${styles.chipMissed}`}>
        L{level}
      </span>
    );
  }
  const cls = levelData.tier === 'perfect'
    ? styles.chipPerfect
    : levelData.passed
      ? styles.chipPass
      : styles.chipFail;

  return (
    <span
      className={`${styles.levelChip} ${cls}`}
      title={`Level ${level}: ${levelData.percentage}%`}
    >
      L{level} {levelData.percentage}%
    </span>
  );
}

/* ─── Individual table ────────────────────────────────────── */
function IndividualTable({
  entries, loading, currentUserId, currentUser,
  levelFilter, handleLevelFilter,
  page, totalPages, setPage, total,
}) {
  const userInList = entries.some(
    (e) => e.user?._id?.toString() === currentUserId
  );
  const showCallout = currentUser && !userInList && entries.length > 0;

  return (
    <>
      {/* Level filter */}
      <div className={styles.filterRow}>
        <span className={styles.filterLabel}>Filter by level:</span>
        {['', '1', '2', '3', '4', '5'].map((lv) => (
          <button
            key={lv}
            className={`${styles.levelTab} ${levelFilter === lv ? styles.levelTabActive : ''}`}
            onClick={() => handleLevelFilter(lv)}
          >
            {lv === '' ? 'All' : `L${lv}`}
          </button>
        ))}
      </div>

      <div className={styles.tableCard}>
        {loading && (
          <div className={styles.stateBox}>
            <div className={styles.spinner} />
            <span className={styles.stateText}>Loading…</span>
          </div>
        )}

        {!loading && entries.length === 0 && (
          <div className={styles.stateBox}>
            <span className={styles.stateIcon}>🏆</span>
            <span className={styles.stateText}>No scores yet</span>
            <span className={styles.stateSub}>Be the first!</span>
          </div>
        )}

        {!loading && entries.length > 0 && (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Player</th>
                    <th>Level</th>
                    <th>Score</th>
                    <th>%</th>
                    <th>Tier</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((row) => {
                    const isSelf = currentUserId &&
                      row.user?._id?.toString() === currentUserId;
                    return (
                      <tr
                        key={row._id}
                        className={buildRowClass(row.rank, isSelf)}
                      >
                        <td>
                          <div className={styles.rankCell}>
                            {MEDALS[row.rank]
                              ? <span className={styles.medal}>{MEDALS[row.rank]}</span>
                              : <span className={styles.rankNum}>#{row.rank}</span>
                            }
                          </div>
                        </td>
                        <td>
                          <div className={styles.playerCell}>
                            <div className={styles.playerAvatar}>
                              {getInitials(row.user?.name || 'A')}
                            </div>
                            <div className={styles.playerInfo}>
                              <span className={styles.playerName}>
                                {row.user?.name || 'Anonymous'}
                                {isSelf && (
                                  <span className={styles.youBadge}>You</span>
                                )}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>Level {row.level}</td>
                        <td>{row.score}/{row.maxScore}</td>
                        <td>
                          <div className={styles.percentBar}>
                            <span className={styles.percentNum}>{row.percentage}%</span>
                            <div className={styles.barTrack}>
                              <div
                                className={styles.barFill}
                                style={{ width: `${row.percentage}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`${styles.tier} ${styles[`tier_${row.tier}`]}`}>
                            {row.tier}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Your rank callout */}
            {showCallout && (
              <div className={styles.yourRankCallout}>
                <div className={styles.calloutAvatar}>
                  {getInitials(currentUser.name)}
                </div>
                <div>
                  <span className={styles.calloutText}>
                    You're not on this page yet — keep playing to rank up!
                  </span>
                  <span className={styles.calloutSub}>
                    Complete more quizzes to appear on the leaderboard.
                  </span>
                </div>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className={styles.pagination}>
                <span className={styles.pageInfo}>
                  Page {page} of {totalPages} · {total} entries
                </span>
                <div className={styles.pageButtons}>
                  <button
                    className={styles.pageBtn}
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    ← Prev
                  </button>
                  <button
                    className={styles.pageBtn}
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

/* ─── Aggregate table ─────────────────────────────────────── */
function AggregateTable({ aggEntries, loadingAgg, currentUserId, currentUser, lang }) {
  const userInList = aggEntries.some((e) => e._id === currentUserId);
  const showCallout = currentUser && !userInList && aggEntries.length > 0;

  return (
    <div className={styles.tableCard}>
      {/* Info note */}
      {!loadingAgg && aggEntries.length > 0 && (
        <div className={styles.aggNote}>
          <span className={styles.aggNoteIcon}>ℹ️</span>
          <span>
            <strong>Overall Rankings</strong> — Each player's best attempt per level is combined.
            Level chips show per-level performance. Grey = not attempted yet.
          </span>
        </div>
      )}

      {loadingAgg && (
        <div className={styles.stateBox}>
          <div className={styles.spinner} />
          <span className={styles.stateText}>Calculating overall rankings…</span>
        </div>
      )}

      {!loadingAgg && aggEntries.length === 0 && (
        <div className={styles.stateBox}>
          <span className={styles.stateIcon}>📊</span>
          <span className={styles.stateText}>No aggregate data yet</span>
          <span className={styles.stateSub}>
            Complete at least one {lang} quiz to appear here.
          </span>
        </div>
      )}

      {!loadingAgg && aggEntries.length > 0 && (
        <>
          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${styles.aggTable}`}>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Player</th>
                  <th>Overall %</th>
                  <th>Score</th>
                  <th>Levels</th>
                  <th>Level Breakdown</th>
                  <th>⭐ Perfect</th>
                </tr>
              </thead>
              <tbody>
                {aggEntries.map((row) => {
                  const isSelf = currentUserId && row._id === currentUserId;

                  /* Build level map for chip rendering */
                  const levelMap = {};
                  (row.levels || []).forEach((lv) => {
                    levelMap[lv.level] = lv;
                  });

                  return (
                    <tr
                      key={row._id}
                      className={buildRowClass(row.rank, isSelf)}
                    >
                      {/* Rank */}
                      <td>
                        <div className={styles.rankCell}>
                          {MEDALS[row.rank]
                            ? <span className={styles.medal}>{MEDALS[row.rank]}</span>
                            : <span className={styles.rankNum}>#{row.rank}</span>
                          }
                        </div>
                      </td>

                      {/* Player */}
                      <td>
                        <div className={styles.playerCell}>
                          <div className={styles.playerAvatar}>
                            {getInitials(row.user?.name || 'A')}
                          </div>
                          <div className={styles.playerInfo}>
                            <span className={styles.playerName}>
                              {row.user?.name || 'Anonymous'}
                              {isSelf && (
                                <span className={styles.youBadge}>You</span>
                              )}
                            </span>
                            <span className={styles.playerSub}>
                              {row.levelsCompleted} of {MAX_LEVELS} levels
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Overall % with bar */}
                      <td>
                        <div className={styles.percentBar}>
                          <span className={styles.percentNum}>
                            {row.overallPercentage}%
                          </span>
                          <div className={styles.barTrack}>
                            <div
                              className={styles.barFill}
                              style={{ width: `${row.overallPercentage}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Score */}
                      <td>
                        <strong>{row.totalScore}</strong>
                        <span style={{ color: '#aaa', fontSize: '0.8rem' }}>
                          /{row.totalMaxScore}
                        </span>
                      </td>

                      {/* Levels completed */}
                      <td style={{ fontWeight: 700, color: '#444' }}>
                        {row.levelsCompleted}/{MAX_LEVELS}
                      </td>

                      {/* Level breakdown chips */}
                      <td>
                        <div className={styles.levelChips}>
                          {Array.from({ length: MAX_LEVELS }, (_, i) => i + 1).map((lv) => (
                            <LevelChip
                              key={lv}
                              level={lv}
                              levelData={levelMap[lv]}
                            />
                          ))}
                        </div>
                      </td>

                      {/* Perfects */}
                      <td>
                        {row.perfectCount > 0
                          ? <span style={{ color: '#b58500', fontWeight: 700 }}>
                              ⭐ {row.perfectCount}
                            </span>
                          : <span style={{ color: '#ccc' }}>—</span>
                        }
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Callout if user not in list */}
          {showCallout && (
            <div className={styles.yourRankCallout}>
              <div className={styles.calloutAvatar}>
                {getInitials(currentUser.name)}
              </div>
              <div>
                <span className={styles.calloutText}>
                  You haven't completed any {lang} levels yet.
                </span>
                <span className={styles.calloutSub}>
                  Complete Level 1 to appear in the overall rankings!
                </span>
              </div>
            </div>
          )}

          <div className={styles.tableFooter}>
            <span className={styles.footerMeta}>
              {aggEntries.length} {aggEntries.length === 1 ? 'player' : 'players'} ranked
            </span>
          </div>
        </>
      )}
    </div>
  );
}

/* ─── Main page ───────────────────────────────────────────── */
export default function LeaderboardPage() {
  const { lang, slug }    = useParams(); // lang for /leaderboard/:lang, slug for /leaderboard/subject/:slug
  const navigate           = useNavigate();
  const { user: currentUser } = useAuth();

  const isSubject = Boolean(slug);
  const leaderboardKey = isSubject ? slug : lang;

  /* View mode: 'individual' | 'aggregate' */
  const [viewMode,      setViewMode]      = useState('individual');

  /* Individual state */
  const [entries,       setEntries]       = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [total,         setTotal]         = useState(0);
  const [page,          setPage]          = useState(1);
  const [levelFilter,   setLevelFilter]   = useState('');

  /* Aggregate state */
  const [aggEntries,    setAggEntries]    = useState([]);
  const [loadingAgg,    setLoadingAgg]    = useState(false);
  const [aggLoaded,     setAggLoaded]     = useState(false);

  const totalPages    = Math.ceil(total / LIMIT);
  const currentUserId = currentUser?._id;
  const currentLang   = LANGUAGES.find((l) => l.key === lang);

  // For subject leaderboard, fetch subject info (we'll need to add a subjectService call or infer from slug)
  const [subjectInfo, setSubjectInfo] = useState(null);

  /* ── Load individual entries ────────────────────────────── */
  useEffect(() => {
    if (viewMode !== 'individual') return;
    let active = true;
    setLoading(true);
    setEntries([]);

    const params = { page, limit: LIMIT };
    if (levelFilter) params.level = Number(levelFilter);

    const loadIndividual = isSubject
      ? scoreService.subjectLeaderboard(slug, params)
      : scoreService.leaderboard(lang, params);

    loadIndividual
      .then((data) => {
        if (!active) return;
        setEntries(data.leaderboard);
        setTotal(data.pagination?.total ?? 0);
      })
      .catch(() => toast.error('Failed to load leaderboard'))
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [isSubject, slug, lang, page, levelFilter, viewMode]);

  /* ── Load aggregate on first switch to that tab ─────────── */
  useEffect(() => {
    if (viewMode !== 'aggregate' || aggLoaded) return;
    let active = true;
    setLoadingAgg(true);

    const loadAggregate = isSubject
      ? scoreService.subjectLeaderboardAggregate(slug, { limit: 50 })
      : scoreService.languageAggregate(lang, { limit: 50 });

    loadAggregate
      .then((data) => {
        if (!active) return;
        setAggEntries(data.leaderboard);
        setAggLoaded(true);
      })
      .catch(() => toast.error('Failed to load overall rankings'))
      .finally(() => { if (active) setLoadingAgg(false); });

    return () => { active = false; };
  }, [isSubject, slug, lang, viewMode, aggLoaded]);

  /* ── Reset on key change ───────────────────────────── */
  useEffect(() => {
    setPage(1);
    setLevelFilter('');
    setViewMode('individual');
    setAggEntries([]);
    setAggLoaded(false);
  }, [leaderboardKey]);

  const handleLevelFilter = (val) => {
    setLevelFilter(val);
    setPage(1);
  };

  const handleLangSwitch = (key) => {
    if (key === lang) return;
    navigate(`/leaderboard/${key}`);
  };

  // Display name for header
  const displayLabel = useMemo(() => {
    if (isSubject) {
      // Capitalize first letter of slug words
      return slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    }
    return currentLang?.label ?? lang?.toUpperCase() ?? 'Leaderboard';
  }, [isSubject, slug, currentLang, lang]);

  // Display subtitle
  const displaySub = useMemo(() => {
    return isSubject ? 'Subject Leaderboard' : 'Individual attempts · Overall rankings by player';
  }, [isSubject]);

  // Back link destination
  const backLink = isSubject ? '/leaderboard' : '/leaderboard';
  const backLabel = isSubject ? 'All Leaderboards' : 'All Languages';

  return (
    <div className={styles.wrapper}>
      <div className={styles.container}>

        {/* ── Back link ───────────────────────────────────── */}
        <Link to={backLink} className={styles.backLink}>
          <FiArrowLeft /> {backLabel}
        </Link>

        {/* ── Page header ─────────────────────────────────── */}
        <motion.div
          className={styles.pageHeader}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div>
            <h1 className={styles.title}>
              <span>{displayLabel}</span> Leaderboard
            </h1>
            <p className={styles.headerSub}>
              {displaySub}
            </p>
          </div>
          {!loading && (
            <div className={styles.totalBadge}>
              {total} {total === 1 ? 'entry' : 'entries'}
            </div>
          )}
        </motion.div>

        {/* ── Language/Subject switcher ────────────────────────────── */}
        {!isSubject && (
          <div className={styles.langSwitcher}>
            {LANGUAGES.map((l) => (
              <button
                key={l.key}
                className={`${styles.langBtn} ${l.key === lang ? styles.langBtnActive : ''}`}
                onClick={() => handleLangSwitch(l.key)}
              >
                {l.label}
              </button>
            ))}
          </div>
        )}

        {/* ── View mode tabs ───────────────────────────────── */}
        <div className={styles.viewTabs}>
          <button
            className={`${styles.viewTab} ${viewMode === 'individual' ? styles.viewTabActive : ''}`}
            onClick={() => setViewMode('individual')}
          >
            🎯 Individual Attempts
          </button>
          <button
            className={`${styles.viewTab} ${viewMode === 'aggregate' ? styles.viewTabActive : ''}`}
            onClick={() => setViewMode('aggregate')}
          >
            📊 Overall Rankings
            <span className={styles.tabBadge}>All Levels</span>
          </button>
        </div>

        {/* ── Tab content ─────────────────────────────────── */}
        <AnimatePresence mode="wait">
          {viewMode === 'individual' && (
            <motion.div
              key="individual"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <IndividualTable
                entries={entries}
                loading={loading}
                currentUserId={currentUserId}
                currentUser={currentUser}
                levelFilter={levelFilter}
                handleLevelFilter={handleLevelFilter}
                page={page}
                totalPages={totalPages}
                setPage={setPage}
                total={total}
              />
            </motion.div>
          )}

          {viewMode === 'aggregate' && (
            <motion.div
              key="aggregate"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <AggregateTable
                aggEntries={aggEntries}
                loadingAgg={loadingAgg}
                currentUserId={currentUserId}
                currentUser={currentUser}
                lang={displayLabel}
              />
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}