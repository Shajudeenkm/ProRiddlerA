// client/src/services/championshipService.js
import api from './api';

export const championshipService = {
  getActive: async () => {
    const { data } = await api.get('/championships/active');
    return data.data; // { championship, hasAttempted, userAttempt }
  },

  getLeaderboard: async () => {
    const { data } = await api.get('/championships/leaderboard');
    return data.data; // { leaderboard, championship }
  },

  getHallOfFame: async () => {
    const { data } = await api.get('/championships/hall-of-fame');
    return data.data; // { hallOfFame }
  },

  submitAttempt: async ({ championshipId, answers, timeSpentSeconds }) => {
    const { data } = await api.post('/championships/submit', {
      championshipId,
      answers,
      timeSpentSeconds,
    });
    return data.data; // { attempt }
  },
};