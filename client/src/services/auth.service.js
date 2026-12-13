import { api, ensureCsrfToken } from './api';

export const authService = {
  async initCsrf() {
    return ensureCsrfToken();
  },
  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    return data.data.user;
  },
  async registerOrg(payload) {
    const { data } = await api.post('/auth/register-org', payload);
    return data.data.user;
  },
  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    return data.data.user;
  },
  async logout() {
    await api.post('/auth/logout');
  },
  async me() {
    const { data } = await api.get('/auth/me');
    return data.data.user;
  },
  async updateProfile(payload) {
    const { data } = await api.patch('/auth/profile', payload);
    return data.data.user;
  },
  async changePassword(payload) {
    const { data } = await api.patch('/auth/password', payload);
    return data;
  },
  async forgotPassword(email) {
    const { data } = await api.post('/auth/forgot-password', { email });
    return data;
  },
  async resetPassword(payload) {
    const { data } = await api.post('/auth/reset-password', payload);
    return data;
  },
  async verifyEmail(token) {
    const { data } = await api.post('/auth/verify-email', { token });
    return data.data.user;
  },
  async resendVerification() {
    const { data } = await api.post('/auth/resend-verification');
    return data;
  },
};
