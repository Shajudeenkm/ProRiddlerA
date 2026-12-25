// client/src/services/userService.js

import api from './api';

export const userService = {

  /**
   * Update profile (name, bio)
   */
  updateProfile: async ({ name, bio }) => {
    const res = await api.patch('/users/me', { name, bio });
    return res.data.data;
  },

  /**
   * Update email — requires current password
   */
  updateEmail: async ({ newEmail, currentPassword }) => {
    const res = await api.patch('/users/me/email', {
      newEmail,
      currentPassword,
    });
    return res.data.data;
  },

  /**
   * Upload avatar
   * Accepts a File or Blob — wraps into FormData internally
   */
  uploadAvatar: async (file) => {
    const form = new FormData();
    form.append('avatar', file);
    const res = await api.post('/users/avatar', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  /**
   * Delete current avatar
   */
  deleteAvatar: async () => {
    const res = await api.delete('/users/avatar');
    return res.data.data;
  },
};