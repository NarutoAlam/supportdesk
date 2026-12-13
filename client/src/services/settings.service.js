import { api } from './api';

export const settingsService = {
  async getEmailSettings() {
    const { data } = await api.get('/admin/settings/email');
    return data.data.settings;
  },
  async updateEmailSettings(payload) {
    const { data } = await api.patch('/admin/settings/email', payload);
    return data.data.settings;
  },
  async sendTestEmail(toEmail) {
    const { data } = await api.post('/admin/settings/email/test', { toEmail });
    return data;
  },
};
