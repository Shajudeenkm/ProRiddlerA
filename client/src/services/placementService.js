// client/src/services/placementService.js
import api from './api';

export const placementService = {
  listStudents: async ({ targetField, minExperience, search, page = 1, limit = 20 } = {}) => {
    const params = new URLSearchParams();
    if (targetField) params.set('targetField', targetField);
    if (minExperience !== undefined) params.set('minExperience', minExperience);
    if (search) params.set('search', search);
    params.set('page', page);
    params.set('limit', limit);

    const { data } = await api.get(`/placement/students?${params.toString()}`);
    return data.data; // { students, pagination }
  },
};