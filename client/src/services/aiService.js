import api from './api';

export const aiService = {
  generateQuestionDetails: async ({ questionText, options, correctAnswer, language }) => {
    const res = await api.post('/ai/generate-question-details', {
      questionText, options, correctAnswer, language,
    });
    return res.data.data;
  },

  generateFullQuestion: async ({ topic, language, difficulty, count = 1 }) => {
    const res = await api.post('/ai/generate-full-question', {
      topic, language, difficulty, count,
    });
    return res.data.data;
  },
};