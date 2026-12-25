// ThemeContext.jsx — Light/Dark theme provider.
// - Persists choice in localStorage
// - Falls back to system preference if no saved choice
// - Sets data-theme="dark" on <html> for CSS variable swap
// - Updates color-scheme meta for native browser controls

import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'proriddler-theme';

const ThemeContext = createContext(null);

/* ─── Get initial theme ───────────────────────────────────── */
function getInitialTheme() {
  if (typeof window === 'undefined') return 'light';

  // 1. Check saved preference
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') return saved;

  // 2. Fallback to system preference
  if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }

  return 'light';
}

/* ─── Apply theme to document ─────────────────────────────── */
function applyTheme(theme) {
  const html = document.documentElement;

  // Add transition guard to prevent flash on switch
  html.classList.add('no-transition');

  html.setAttribute('data-theme', theme);

  // Update theme-color meta tag (mobile browser chrome)
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#0e1220' : '#e41a2b');
  }

  // Remove transition guard next tick
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      html.classList.remove('no-transition');
    });
  });
}

/* ─── Provider ────────────────────────────────────────────── */
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getInitialTheme);

  // Apply on mount + when theme changes
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Listen for system theme changes (when user hasn't manually chosen)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e) => {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) setTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const setThemeManual = useCallback((value) => {
    if (value !== 'light' && value !== 'dark') return;
    localStorage.setItem(STORAGE_KEY, value);
    setTheme(value);
  }, []);

  const value = {
    theme,
    isDark: theme === 'dark',
    toggleTheme,
    setTheme: setThemeManual,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}