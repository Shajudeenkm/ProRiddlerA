// client/src/utils/constants.js
// App-wide constants. Single source of truth for the client.

export const LANGUAGES = [
  { key: 'python',     label: 'Python',     icon: '/images/languages/python.png'     },
  { key: 'html',       label: 'HTML',       icon: '/images/languages/html.png'       },
  { key: 'javascript', label: 'JavaScript', icon: '/images/languages/javascript.png' },
  { key: 'java',       label: 'Java',       icon: '/images/languages/java.png'       },
  { key: 'c',          label: 'C',          icon: '/images/languages/c.png'          },
  { key: 'cpp',        label: 'C++',        icon: '/images/languages/cpp.png'        },
];

export const ROLES = {
  STUDENT: 'student',
  TEACHER: 'teacher',
  COLLEGE: 'college',
  ADMIN:   'admin',
};

export const ROLE_HIERARCHY = {
  student: 1,
  teacher: 2,
  college: 3,
  admin:   4,
};

// ── Subject categories (matches server SUBJECT_CATEGORIES) ────────
export const SUBJECT_CATEGORIES = [
  { value: 'programming',       label: 'Programming'       },
  { value: 'interview',         label: 'Interview Prep'    },
  { value: 'psc',               label: 'PSC'               },
  { value: 'general_knowledge', label: 'General Knowledge' },
];

export const SUBJECT_CATEGORY_LABELS = {
  programming:       'Programming',
  interview:         'Interview Prep',
  psc:               'PSC',
  general_knowledge: 'General Knowledge',
};

// Category icons (fallback when subject has no iconUrl)
export const SUBJECT_CATEGORY_ICONS = {
  programming:       '/images/languages/default.png',
  interview:         '/images/categories/interview.png',
  psc:               '/images/categories/psc.png',
  general_knowledge: '/images/categories/gk.png',
};

// UI language options (for bilingual subjects — PSC, GK)
export const UI_LANGUAGES = [
  { value: 'en', label: 'English',   flag: '🇬🇧' },
  { value: 'ml', label: 'Malayalam', flag: '🔤'  },
];

// Subject difficulty labels
export const SUBJECT_DIFFICULTY_LABELS = {
  beginner:     'Beginner',
  intermediate: 'Intermediate',
  advanced:     'Advanced',
  mixed:        'Mixed',
};

// Target role labels (for admin subject management)
export const TARGET_ROLE_LABELS = {
  all:      'Everyone',
  student:  'Students',
  graduate: 'Job Seekers / Graduates',
  teacher:  'Teachers',
};

// ── Question report categories ────────────────────────────────────
export const REPORT_CATEGORIES = [
  { value: 'wrong_answer', label: 'Wrong Answer'       },
  { value: 'typo',         label: 'Typo / Grammar'     },
  { value: 'outdated',     label: 'Outdated Info'      },
  { value: 'misleading',   label: 'Misleading'         },
  { value: 'other',        label: 'Other'              },
];

export const REPORT_CATEGORY_LABELS = {
  wrong_answer: 'Wrong Answer',
  typo:         'Typo / Grammar',
  outdated:     'Outdated Info',
  misleading:   'Misleading',
  other:        'Other',
};

// ── Department type labels ────────────────────────────────────────
export const DEPARTMENT_TYPE_LABELS = {
  diploma:          'Diploma',
  advanced_diploma: 'Advanced Diploma',
  pg_diploma:       'PG Diploma',
  degree:           'Degree',
  honors_degree:    "Honours Degree",
  integrated:       'Integrated',
  b_tech:           'B.Tech',
  b_arch:           'B.Arch',
  b_pharm:          'B.Pharm',
  b_ed:             'B.Ed',
  b_sc:             'B.Sc',
  b_com:            'B.Com',
  b_ca:             'BCA',
  b_ba:             'BBA',
  masters:          "Master's Degree",
  m_tech:           'M.Tech',
  mba:              'MBA',
  mca:              'MCA',
  mphil:            'M.Phil',
  mbbs:             'MBBS',
  bds:              'BDS',
  bsc_nursing:      'B.Sc Nursing',
  bsc_nursing_pc:   'B.Sc Nursing (PC)',
  bams:             'BAMS',
  bhms:             'BHMS',
  phd:              'Ph.D',
  integrated_phd:   'Integrated Ph.D',
  certificate:      'Certificate',
  pg_certificate:   'PG Certificate',
  iti:              'ITI',
  vhse:             'VHSE',
  apprenticeship:   'Apprenticeship',
  higher_secondary: 'Higher Secondary',
  secondary:        'Secondary',
  other:            'Other',
};

export const DEPARTMENT_TYPE_OPTIONS = Object.entries(DEPARTMENT_TYPE_LABELS).map(
  ([value, label]) => ({ value, label })
);

export const ROUTES = {
  // ── Public ──────────────────────────────────────────────────────
  HOME:               '/',
  ABOUT:              '/about',
  LOGIN:              '/login',
  SIGNUP:             '/signup',

  // ── Auth ────────────────────────────────────────────────────────
  PROFILE:            '/profile',
  NOTIFICATIONS:      '/notifications',

  // ── Quiz ────────────────────────────────────────────────────────
  QUIZ_LIST:          (lang)        => `/quiz/${lang}`,
  QUIZ:               (lang, level) => `/quiz/${lang}/${level}`,
  RESULT:             (lang, level) => `/quiz/${lang}/${level}/result`,

  // ── All Quizzes discovery (v12) ──────────────────────────────────
  ALL_QUIZZES: '/quizzes',

  // ── Subjects (Milestone 4A) ──────────────────────────────────────
  SUBJECTS:           '/subjects',
  SUBJECT:            (slug)        => `/subjects/${slug}`,

  // ── Leaderboard ─────────────────────────────────────────────────
  LEADERBOARD_OVERALL:  '/leaderboard',
  LEADERBOARD:          (lang) => `/leaderboard/${lang}`,
  LEADERBOARD_SUBJECT:  (slug) => `/leaderboard/subject/${slug}`,  // v12

  // ── Admin ────────────────────────────────────────────────────────
  ADMIN:                    '/admin',
  ADMIN_QUIZZES:            '/admin/quizzes',
  ADMIN_QUESTIONS:          '/admin/questions',
  ADMIN_USERS:              '/admin/users',
  ADMIN_NOTIFICATIONS:      '/admin/notifications',
  ADMIN_COLLEGES:           '/admin/colleges',
  ADMIN_CLASSES:            '/admin/classes',
  ADMIN_SUBJECTS:           '/admin/subjects',
  ADMIN_QUESTION_REPORTS:   '/admin/question-reports',  // v12

  // ── Teacher ──────────────────────────────────────────────────────
  TEACHER:                    '/teacher',
  TEACHER_STUDENTS:           '/teacher/students',
  TEACHER_INVITE:             '/teacher/invite',
  TEACHER_ASSIGNMENTS:        '/teacher/assignments',
  TEACHER_ASSIGNMENTS_NEW:    '/teacher/assignments/new',
  TEACHER_ASSIGNMENT:         (id) => `/teacher/assignments/${id}`,
  TEACHER_QUESTION_MANAGER:   '/teacher/question-manager',  // v12

  // ── Class Groups ─────────────────────────────────────────────────
  TEACHER_CLASSES:     '/teacher/classes',
  TEACHER_CLASSES_NEW: '/teacher/classes/new',
  TEACHER_CLASS:       (id) => `/teacher/classes/${id}`,
  TEACHER_CLASS_EDIT:  (id) => `/teacher/classes/${id}/edit`,
  JOIN_CLASS:          (code) => `/join-class/${code}`,

  // ── College ──────────────────────────────────────────────────────
  COLLEGE:            '/college',
  COLLEGE_STUDENTS:   '/college/students',
  COLLEGE_TEACHERS:   '/college/teachers',

  // ── Milestone 3: Academic Hierarchy ──────────────────────────────
  COLLEGE_DEPARTMENTS:     '/college/departments',
  COLLEGE_DEPARTMENTS_NEW: '/college/departments/new',
  COLLEGE_DEPARTMENT:      (id) => `/college/departments/${id}`,
  COLLEGE_PROGRAM:         (id) => `/college/programs/${id}`,
  COLLEGE_BATCH:           (id) => `/college/batches/${id}`,

  // ── Student ──────────────────────────────────────────────────────
  ASSIGNMENTS:        '/assignments',
  JOIN_TEACHER:       (code) => `/join/${code}`,
};

export const QUIZ_DURATION_SEC = 300;
export const HINT_WARNING_AT   = 1;

export const STALE = {
  USER:        5 * 60 * 1000,
  QUIZ_LIST:   60 * 1000,
  QUESTIONS:   0,
  LEADERBOARD: 0,
  CLASSES:     30 * 1000,
  DEPARTMENTS: 60 * 1000,
  PROGRAMS:    60 * 1000,
  BATCHES:     30 * 1000,
  SUBJECTS:    60 * 1000,
};