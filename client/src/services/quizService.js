// client/src/services/quizService.js
// Quiz catalog API calls.
// Milestone 4A: Added getBySubjectSlug() for subject-based quizzes.

import api from './api';

export const quizService = {

  /**
   * List all quizzes (public — published only for non-admins).
   * Returns { quizzes, count }
   */
  list: async () => {
    const res = await api.get('/quizzes');
    return res.data.data;
  },

  /**
   * LEGACY — fetch quiz by language enum (python, html, javascript, java, c, cpp).
   * Used for original 6 programming quizzes.
   * Returns { quiz }
   */
  getByLanguage: async (language) => {
    const res = await api.get(`/quizzes/${language}`);
    return res.data.data;
  },

  /**
   * NEW (Milestone 4A) — fetch quiz by Subject slug.
   * Used for subject-based quizzes (PSC, GK, DSA, etc.)
   * @param {string} slug — e.g. 'psc-kerala', 'general-knowledge'
   * Returns { quiz } — quiz includes subject info populated
   */
  getBySubjectSlug: async (slug) => {
    const res = await api.get(`/quizzes/by-subject/${slug}`);
    return res.data.data;
  },
};