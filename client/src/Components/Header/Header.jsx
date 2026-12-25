// client/src/Components/Header/Header.jsx

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Link, NavLink, useNavigate, useLocation,
} from 'react-router-dom';
import {
  FiMenu, FiX, FiUser, FiLogOut, FiBell,
  FiShield, FiBookOpen, FiHome, FiLayers,
  FiGrid, FiAlertTriangle, FiCompass,
  FiFileText, FiUsers, FiBarChart2,
  FiTool, FiSearch, FiChevronDown,
  FiBook, FiFlag,
} from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import toast                       from 'react-hot-toast';
import { useAuth }                 from '@/store/AuthContext';
import ThemeToggle                 from '@/Components/ThemeToggle/ThemeToggle';
import { notificationService }     from '@/services/notificationService';
import { ROUTES }                  from '@/utils/constants';
import styles                      from './Header.module.scss';

const POLL_INTERVAL = 60 * 1000;

// ════════════════════════════════════════════════════
//  NAV ITEMS — builds based on role
// ════════════════════════════════════════════════════
function buildNavItems(role, unread) {
  const isStudent = role === 'student';
  const isTeacher = role === 'teacher';
  const isCollege = role === 'college';
  const isAdmin   = role === 'admin';

  const publicLinks = [
    { label: 'Home',        to: ROUTES.HOME,                icon: <FiHome size={14} />,     exact: true },
    { label: 'Explore',     to: ROUTES.ALL_QUIZZES,         icon: <FiCompass size={14} />              },
    { label: 'Leaderboard', to: ROUTES.LEADERBOARD_OVERALL, icon: <FiBarChart2 size={14} />            },
    { label: 'About',       to: ROUTES.ABOUT,               icon: null                                 },
  ];

  if (!role) return { publicLinks, roleGroups: [] };

  const roleGroups = [];

  if (isStudent) {
    roleGroups.push({
      label: 'Student',
      icon:  <FiBook size={15} />,
      items: [
        { label: 'My Assignments', to: ROUTES.ASSIGNMENTS,   icon: <FiFileText size={14} /> },
        { label: 'Notifications',  to: ROUTES.NOTIFICATIONS, icon: <FiBell size={14} />,    badge: unread },
        { label: 'Profile',        to: ROUTES.PROFILE,       icon: <FiUser size={14} />     },
      ],
    });
  }

  if (isTeacher) {
    roleGroups.push({
      label: 'Teaching',
      icon:  <FiBookOpen size={15} />,
      items: [
        { label: 'Dashboard',        to: ROUTES.TEACHER,                  icon: <FiHome size={14} />    },
        { label: 'My Classes',       to: ROUTES.TEACHER_CLASSES,          icon: <FiLayers size={14} />  },
        { label: 'Students',         to: ROUTES.TEACHER_STUDENTS,         icon: <FiUsers size={14} />   },
        { label: 'Assignments',      to: ROUTES.TEACHER_ASSIGNMENTS,      icon: <FiFileText size={14} />},
        { label: 'Question Manager', to: ROUTES.TEACHER_QUESTION_MANAGER, icon: <FiTool size={14} />    },
        { label: 'Invite Link',      to: ROUTES.TEACHER_INVITE,           icon: <FiSearch size={14} />  },
      ],
    });
    roleGroups.push({
      label: 'Account',
      icon:  <FiUser size={15} />,
      items: [
        { label: 'Notifications', to: ROUTES.NOTIFICATIONS, icon: <FiBell size={14} />, badge: unread },
        { label: 'Profile',       to: ROUTES.PROFILE,       icon: <FiUser size={14} />               },
      ],
    });
  }

  if (isCollege) {
    roleGroups.push({
      label: 'College',
      icon:  <FiHome size={15} />,
      items: [
        { label: 'College Hub',   to: ROUTES.COLLEGE,             icon: <FiHome size={14} />     },
        { label: 'Students',      to: ROUTES.COLLEGE_STUDENTS,    icon: <FiUsers size={14} />    },
        { label: 'Teachers',      to: ROUTES.COLLEGE_TEACHERS,    icon: <FiBookOpen size={14} />},
        { label: 'Departments',   to: ROUTES.COLLEGE_DEPARTMENTS, icon: <FiGrid size={14} />     },
      ],
    });
    roleGroups.push({
      label: 'Teaching',
      icon:  <FiBookOpen size={15} />,
      items: [
        { label: 'My Classes',   to: ROUTES.TEACHER_CLASSES,     icon: <FiLayers size={14} />   },
        { label: 'Assignments',  to: ROUTES.TEACHER_ASSIGNMENTS, icon: <FiFileText size={14} /> },
        { label: 'Students',     to: ROUTES.TEACHER_STUDENTS,    icon: <FiUsers size={14} />    },
      ],
    });
    roleGroups.push({
      label: 'Account',
      icon:  <FiUser size={15} />,
      items: [
        { label: 'Notifications', to: ROUTES.NOTIFICATIONS, icon: <FiBell size={14} />, badge: unread },
        { label: 'Profile',       to: ROUTES.PROFILE,       icon: <FiUser size={14} />               },
      ],
    });
  }

  if (isAdmin) {
    roleGroups.push({
      label: 'Admin',
      icon:  <FiShield size={15} />,
      items: [
        { label: 'Dashboard',        to: ROUTES.ADMIN,                  icon: <FiShield size={14} />   },
        { label: 'Users',            to: ROUTES.ADMIN_USERS,            icon: <FiUsers size={14} />    },
        { label: 'Quizzes',          to: ROUTES.ADMIN_QUIZZES,          icon: <FiBook size={14} />     },
        { label: 'Questions',        to: ROUTES.ADMIN_QUESTIONS,        icon: <FiFileText size={14} /> },
        { label: 'Subjects',         to: ROUTES.ADMIN_SUBJECTS,         icon: <FiGrid size={14} />     },
        { label: 'Colleges',         to: ROUTES.ADMIN_COLLEGES,         icon: <FiHome size={14} />     },
        { label: 'Classes',          to: ROUTES.ADMIN_CLASSES,          icon: <FiLayers size={14} />   },
        { label: 'Question Reports', to: ROUTES.ADMIN_QUESTION_REPORTS, icon: <FiFlag size={14} />     },
        { label: 'Notifications',    to: ROUTES.ADMIN_NOTIFICATIONS,    icon: <FiBell size={14} />     },
      ],
    });
    roleGroups.push({
      label: 'Account',
      icon:  <FiUser size={15} />,
      items: [
        { label: 'Notifications', to: ROUTES.NOTIFICATIONS, icon: <FiBell size={14} />, badge: unread },
        { label: 'Profile',       to: ROUTES.PROFILE,       icon: <FiUser size={14} />               },
      ],
    });
  }

  return { publicLinks, roleGroups };
}

// ════════════════════════════════════════════════════
//  DROPDOWN — controlled by parent (only one open at a time)
// ════════════════════════════════════════════════════
function NavDropdown({ group, openLabel, setOpenLabel }) {
  const ref      = useRef(null);
  const location = useLocation();
  const open     = openLabel === group.label;

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpenLabel(null);
      }
    };
    const id = setTimeout(() => document.addEventListener('click', handler), 0);
    return () => {
      clearTimeout(id);
      document.removeEventListener('click', handler);
    };
  }, [open, setOpenLabel]);

  // Close on route change
  useEffect(() => { setOpenLabel(null); }, [location.pathname, setOpenLabel]);

  const hasActiveSub = group.items.some(
    (item) => location.pathname === item.to ||
              (item.to !== '/' && location.pathname.startsWith(item.to))
  );

  const handleToggle = (e) => {
    e.stopPropagation();
    setOpenLabel(open ? null : group.label);
  };

  return (
    <div className={styles.dropdown} ref={ref}>
      <button
        type="button"
        className={`${styles.dropBtn} ${hasActiveSub ? styles.dropBtnActive : ''} ${open ? styles.dropBtnOpen : ''}`}
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="true"
      >
        {group.icon}
        <span>{group.label}</span>
        <motion.span
          className={styles.chevron}
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <FiChevronDown size={13} />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className={styles.dropMenu}
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0,  scale: 1     }}
            exit={{    opacity: 0, y: -8, scale: 0.97  }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.exact}
                className={({ isActive }) =>
                  `${styles.dropItem} ${isActive ? styles.dropItemActive : ''}`
                }
                onClick={() => setOpenLabel(null)}
              >
                <span className={styles.dropItemIcon}>{item.icon}</span>
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span className={styles.dropItemBadge}>
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </NavLink>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ════════════════════════════════════════════════════
//  MAIN HEADER
// ════════════════════════════════════════════════════
export default function Header() {
  const [menuOpen,   setMenuOpen]   = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [unread,     setUnread]     = useState(0);
  const [bellRing,   setBellRing]   = useState(false);
  const [mobileOpen, setMobileOpen] = useState(null);
  const [openDropdown, setOpenDropdown] = useState(null);  

  const pollRef    = useRef(null);
  const prevUnread = useRef(0);

  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    setMobileOpen(null);
  }, []);

  // Close drawer on route change
  useEffect(() => { closeMenu(); }, [location.pathname, closeMenu]);

  // Escape key
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (logoutOpen) { setLogoutOpen(false); return; }
      closeMenu();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [logoutOpen, closeMenu]);

  // Body scroll lock
  useEffect(() => {
    document.body.style.overflow = (menuOpen || logoutOpen) ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen, logoutOpen]);

  // Notification polling
  const fetchUnread = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const count = await notificationService.getUnreadCount();
      setUnread(count);

      const prev = prevUnread.current;
      if (count > prev && prev !== null) {
        const delta = count - prev;
        setBellRing(true);
        setTimeout(() => setBellRing(false), 900);

        if (location.pathname !== ROUTES.NOTIFICATIONS) {
          toast(
            (t) => (
              <div
                style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                onClick={() => { toast.dismiss(t.id); navigate(ROUTES.NOTIFICATIONS); }}
              >
                <FiBell size={16} style={{ color: '#e41a2b', flexShrink: 0 }} />
                <span style={{ fontSize: '0.88rem' }}>
                  <strong>
                    {delta === 1 ? '1 new notification' : `${delta} new notifications`}
                  </strong>
                  <br />
                  <span style={{ opacity: 0.72, fontSize: '0.78rem' }}>Tap to view</span>
                </span>
              </div>
            ),
            {
              duration: 5000,
              icon:     null,
              style: {
                background:   'var(--color-card)',
                color:        'var(--color-text)',
                border:       '1px solid var(--color-border)',
                borderLeft:   '4px solid #e41a2b',
                borderRadius: '10px',
                padding:      '10px 14px',
                boxShadow:    'var(--shadow-md)',
              },
            }
          );
        }
      }
      prevUnread.current = count;
    } catch { /* silent */ }
  }, [isAuthenticated, location.pathname, navigate]);

  useEffect(() => {
    if (!isAuthenticated) {
      setUnread(0);
      prevUnread.current = 0;
      clearInterval(pollRef.current);
      return;
    }
    fetchUnread();
    pollRef.current = setInterval(fetchUnread, POLL_INTERVAL);
    return () => clearInterval(pollRef.current);
  }, [isAuthenticated, fetchUnread]);

  useEffect(() => {
    if (location.pathname === ROUTES.NOTIFICATIONS) {
      setUnread(0);
      prevUnread.current = 0;
    }
  }, [location.pathname]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      toast.success('Logged out successfully');
      setLogoutOpen(false);
      closeMenu();
      setUnread(0);
      prevUnread.current = 0;
      navigate(ROUTES.HOME);
    } catch {
      toast.error('Logout failed — please try again');
    } finally {
      setLoggingOut(false);
    }
  };

  const role = user?.role;

  // Memoise nav items so they don't get rebuilt on every render
  const { publicLinks, roleGroups } = useMemo(
    () => buildNavItems(role, unread),
    [role, unread]
  );

  const roleDisplay = {
    student: { label: 'Student', cls: styles.roleStudent },
    teacher: { label: 'Teacher', cls: styles.roleTeacher },
    college: { label: 'College', cls: styles.roleCollege },
    admin:   { label: 'Admin',   cls: styles.roleAdmin   },
  }[role] || { label: '', cls: '' };

  return (
    <>
      {/* ════════════════════════════════════════════
          HEADER BAR
      ════════════════════════════════════════════ */}
      <header className={styles.header}>
        <div className={styles.inner}>

          {/* Logo */}
          <Link to={ROUTES.HOME} className={styles.logo} onClick={closeMenu}>
            Pro <span>Riddler</span>
          </Link>

          {/* Desktop Nav */}
          <nav className={styles.desktopNav} aria-label="Main navigation">
            {publicLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.exact}
                className={({ isActive }) =>
                  `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                }
              >
                {item.label}
              </NavLink>
            ))}

            {roleGroups.map((group) => (
              <NavDropdown
                key={group.label}
                group={group}
                openLabel={openDropdown}
                setOpenLabel={setOpenDropdown}
              />
            ))}
          </nav>

          {/* Desktop Right */}
          <div className={styles.desktopRight}>
            {isAuthenticated ? (
              <>
                <Link
                  to={ROUTES.NOTIFICATIONS}
                  className={`${styles.iconBtn} ${bellRing ? styles.bellRing : ''}`}
                  aria-label={`Notifications${unread > 0 ? ` — ${unread} unread` : ''}`}
                >
                  <FiBell size={18} />
                  {unread > 0 && (
                    <span className={styles.badge}>
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </Link>

                <Link to={ROUTES.PROFILE} className={styles.userChip}>
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.name} className={styles.chipAvatar} />
                  ) : (
                    <span className={styles.chipInitial}>
                      {user.name?.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className={styles.chipName}>{user.name.split(' ')[0]}</span>
                  <span className={`${styles.chipRole} ${roleDisplay.cls}`}>
                    {roleDisplay.label}
                  </span>
                </Link>

                <ThemeToggle />

                <button
                  type="button"
                  className={styles.logoutIconBtn}
                  onClick={() => setLogoutOpen(true)}
                  aria-label="Logout"
                  title="Log out"
                >
                  <FiLogOut size={16} />
                </button>
              </>
            ) : (
              <>
                <Link to={ROUTES.LOGIN}  className={styles.loginBtn}>Log In</Link>
                <Link to={ROUTES.SIGNUP} className={styles.signupBtn}>Get Started</Link>
                <ThemeToggle />
              </>
            )}
          </div>

          {/* Mobile Right */}
          <div className={styles.mobileRight}>
            {isAuthenticated && (
              <Link
                to={ROUTES.NOTIFICATIONS}
                className={`${styles.iconBtn} ${styles.mobileBell} ${bellRing ? styles.bellRing : ''}`}
                aria-label="Notifications"
              >
                <FiBell size={18} />
                {unread > 0 && (
                  <span className={styles.badge}>
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </Link>
            )}
            <ThemeToggle />
            <button
              type="button"
              className={styles.hamburger}
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={menuOpen ? 'close' : 'open'}
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0,   opacity: 1 }}
                  exit={{    rotate:  90, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  style={{ display: 'flex' }}
                >
                  {menuOpen ? <FiX size={22} /> : <FiMenu size={22} />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>

        </div>
      </header>

      {/* MOBILE DRAWER */}
      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              className={styles.overlay}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{    opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={closeMenu}
              aria-hidden="true"
            />

            <motion.div
              className={styles.drawer}
              initial={{ x: '100%' }}
              animate={{ x: 0       }}
              exit={{    x: '100%'  }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              data-lenis-prevent
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
            >
              <div className={styles.drawerHead}>
                <Link to={ROUTES.HOME} className={styles.drawerLogo} onClick={closeMenu}>
                  Pro <span>Riddler</span>
                </Link>
                <button
                  type="button"
                  className={styles.drawerClose}
                  onClick={closeMenu}
                  aria-label="Close menu"
                >
                  <FiX size={20} />
                </button>
              </div>

              {isAuthenticated && (
                <div className={styles.drawerUser}>
                  <div className={styles.drawerAvatar}>
                    {user.avatarUrl
                      ? <img src={user.avatarUrl} alt={user.name} />
                      : <span>{user.name?.charAt(0).toUpperCase()}</span>
                    }
                  </div>
                  <div className={styles.drawerUserMeta}>
                    <strong>{user.name}</strong>
                    <em>{user.email}</em>
                  </div>
                  <span className={`${styles.drawerRoleChip} ${roleDisplay.cls}`}>
                    {roleDisplay.label}
                  </span>
                </div>
              )}

              <div className={styles.drawerSep} />

              <nav className={styles.drawerNav} aria-label="Mobile navigation">
                {publicLinks.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.exact}
                    className={({ isActive }) =>
                      `${styles.drawerLink} ${isActive ? styles.drawerLinkActive : ''}`
                    }
                    onClick={closeMenu}
                  >
                    <span className={styles.drawerLinkIcon}>{item.icon}</span>
                    {item.label}
                  </NavLink>
                ))}

                {isAuthenticated && (
                  <>
                    <div className={styles.drawerSep} />

                    {roleGroups.map((group) => {
                      const isExpanded = mobileOpen === group.label;
                      return (
                        <div key={group.label} className={styles.drawerGroup}>
                          <button
                            type="button"
                            className={`${styles.drawerGroupBtn} ${isExpanded ? styles.drawerGroupBtnOpen : ''}`}
                            onClick={() =>
                              setMobileOpen(isExpanded ? null : group.label)
                            }
                            aria-expanded={isExpanded}
                          >
                            <span className={styles.drawerLinkIcon}>{group.icon}</span>
                            <span>{group.label}</span>
                            <motion.span
                              className={styles.drawerChevron}
                              animate={{ rotate: isExpanded ? 180 : 0 }}
                              transition={{ duration: 0.2 }}
                            >
                              <FiChevronDown size={14} />
                            </motion.span>
                          </button>

                          <AnimatePresence initial={false}>
                            {isExpanded && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{    height: 0,      opacity: 0 }}
                                transition={{ duration: 0.22, ease: 'easeInOut' }}
                                className={styles.drawerGroupItems}
                                style={{ overflow: 'hidden' }}
                              >
                                {group.items.map((item) => (
                                  <NavLink
                                    key={item.to}
                                    to={item.to}
                                    end={item.exact}
                                    className={({ isActive }) =>
                                      `${styles.drawerSubLink} ${isActive ? styles.drawerSubLinkActive : ''}`
                                    }
                                    onClick={closeMenu}
                                  >
                                    <span className={styles.drawerLinkIcon}>{item.icon}</span>
                                    <span>{item.label}</span>
                                    {item.badge > 0 && (
                                      <span className={styles.drawerBadge}>
                                        {item.badge > 99 ? '99+' : item.badge}
                                      </span>
                                    )}
                                  </NavLink>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}

                    <div className={styles.drawerSep} />

                    <button
                      type="button"
                      className={styles.drawerLogout}
                      onClick={() => { closeMenu(); setTimeout(() => setLogoutOpen(true), 280); }}
                    >
                      <FiLogOut size={16} />
                      Log Out
                    </button>
                  </>
                )}

                {!isAuthenticated && (
                  <>
                    <div className={styles.drawerSep} />
                    <Link to={ROUTES.LOGIN}  className={styles.drawerLoginBtn}  onClick={closeMenu}>
                      Log In
                    </Link>
                    <Link to={ROUTES.SIGNUP} className={styles.drawerSignupBtn} onClick={closeMenu}>
                      Get Started Free
                    </Link>
                  </>
                )}
              </nav>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* LOGOUT CONFIRM */}
      <AnimatePresence>
        {logoutOpen && (
          <motion.div
            className={styles.logoutBackdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{    opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => {
              if (e.target === e.currentTarget && !loggingOut) setLogoutOpen(false);
            }}
            data-lenis-prevent
          >
            <motion.div
              className={styles.logoutModal}
              initial={{ scale: 0.9, opacity: 0, y: 24 }}
              animate={{ scale: 1,   opacity: 1, y: 0  }}
              exit={{    scale: 0.9, opacity: 0, y: 24 }}
              transition={{ type: 'spring', damping: 24, stiffness: 280 }}
              data-lenis-prevent
            >
              <div className={styles.logoutIconWrap}>
                <FiAlertTriangle size={28} />
              </div>
              <h2 className={styles.logoutTitle}>Log out?</h2>
              <p className={styles.logoutMsg}>
                You will be signed out of your account on this device.
                Any unsaved progress will be lost.
              </p>
              <div className={styles.logoutActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setLogoutOpen(false)}
                  disabled={loggingOut}
                >
                  Stay Logged In
                </button>
                <button
                  type="button"
                  className={styles.confirmBtn}
                  onClick={handleLogout}
                  disabled={loggingOut}
                >
                  {loggingOut ? (
                    <><span className={styles.spin} /> Logging out…</>
                  ) : (
                    <><FiLogOut size={14} /> Log Out</>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}