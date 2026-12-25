// client/src/services/scoreService.js
// Score submission, history, leaderboard — language + subject support.

import api from './api';

export const scoreService = {
  /* Submit score for a completed session */
  submit: async (sessionId) => {
    const res = await api.post('/scores', { sessionId });
    return res.data.data;
  },

  /* My score history (paginated + language filter) */
  myScores: async ({ page = 1, limit = 10, language } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (language) params.append('language', language);
    const res = await api.get(`/scores/me?${params}`);
    return res.data.data;
  },

  /* Per-language individual attempt leaderboard */
  leaderboard: async (language, { page = 1, limit = 10, level } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (level) params.append('level', level);
    const res = await api.get(`/scores/leaderboard/${language}?${params}`);
    return res.data.data;
  },

  /* Overall aggregate leaderboard (all languages + subjects combined per user) */
  /* extended=true returns up to 50 results instead of 5                        */
  overallLeaderboard: async ({ limit = 5, extended = false } = {}) => {
    const params = new URLSearchParams({ limit, extended });
    const res = await api.get(`/scores/leaderboard-overall?${params}`);
    return res.data.data;
  },

  /* Per-language aggregate (best per level combined per user) */
  languageAggregate: async (language, { limit = 10 } = {}) => {
    const res = await api.get(`/scores/leaderboard/${language}/aggregate?limit=${limit}`);
    return res.data.data;
  },

  /* Per-subject individual attempt leaderboard */
  subjectLeaderboard: async (slug, { page = 1, limit = 10, level } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (level) params.append('level', level);
    const res = await api.get(`/scores/leaderboard-subject/${slug}?${params}`);
    return res.data.data;
  },

  /* Per-subject aggregate (best per level combined per user) */
  subjectLeaderboardAggregate: async (slug, { limit = 10 } = {}) => {
    const res = await api.get(`/scores/leaderboard-subject/${slug}/aggregate?limit=${limit}`);
    return res.data.data;
  },
};