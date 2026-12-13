import { api } from './api';

export const platformService = {
  // Org Admin API Keys & Logs
  async listApiKeys() {
    const { data } = await api.get('/admin/api-keys');
    return data.data;
  },
  async createApiKey(payload) {
    const { data } = await api.post('/admin/api-keys', payload);
    return data.data;
  },
  async rotateApiKey(id) {
    const { data } = await api.post(`/admin/api-keys/${id}/rotate`);
    return data.data;
  },
  async revokeApiKey(id) {
    const { data } = await api.delete(`/admin/api-keys/${id}`);
    return data.data.apiKey;
  },
  async listApiLogs(params = {}) {
    const { data } = await api.get('/admin/api-logs', { params });
    return data.data;
  },

  // Super Admin Platform APIs
  async getSuperDashboard() {
    const { data } = await api.get('/super-admin/dashboard');
    return data.data;
  },
  async listOrganizations(params = {}) {
    const { data } = await api.get('/super-admin/organizations', { params });
    return data.data;
  },
  async updateOrgStatus(id, isActive) {
    const { data } = await api.patch(`/super-admin/organizations/${id}/status`, {
      isActive,
    });
    return data.data.organization;
  },
  async updateOrgPlan(id, payload) {
    const { data } = await api.patch(`/super-admin/organizations/${id}/plan`, payload);
    return data.data.organization;
  },
  async listPlatformUsers(params = {}) {
    const { data } = await api.get('/super-admin/users', { params });
    return data.data;
  },
  async updatePlatformUserStatus(id, isActive) {
    const { data } = await api.patch(`/super-admin/users/${id}/status`, { isActive });
    return data.data.user;
  },
  async listAllApiKeys(params = {}) {
    const { data } = await api.get('/super-admin/api-keys', { params });
    return data.data.keys;
  },
  async emergencyRevokeKey(id) {
    const { data } = await api.delete(`/super-admin/api-keys/${id}`);
    return data.data.apiKey;
  },
  async getPlatformSettings() {
    const { data } = await api.get('/super-admin/settings');
    return data.data.settings;
  },
  async updatePlatformSettings(payload) {
    const { data } = await api.patch('/super-admin/settings', payload);
    return data.data.settings;
  },
  async listAuditLogs(params = {}) {
    const { data } = await api.get('/super-admin/audit-logs', { params });
    return data.data;
  },
};
