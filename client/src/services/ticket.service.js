import { api } from './api';

const cleanParams = (params = {}) => {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'all') {
      cleaned[key] = value;
    }
  });
  return cleaned;
};

export const ticketService = {
  async list(params = {}) {
    const { data } = await api.get('/tickets', { params: cleanParams(params) });
    return data.data;
  },
  async listAllAdmin(params = {}) {
    const { data } = await api.get('/admin/tickets', { params: cleanParams(params) });
    return data.data;
  },
  async exportCsv(params = {}) {
    const response = await api.get('/admin/tickets/export', {
      params: cleanParams(params),
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `supportdesk-tickets-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
  async getById(id) {
    const { data } = await api.get(`/tickets/${id}`);
    return data.data.ticket;
  },
  async getActivity(id) {
    const { data } = await api.get(`/tickets/${id}/activity`);
    return data.data.activity;
  },
  async create(payload) {
    const { data } = await api.post('/tickets', payload);
    return data.data.ticket;
  },
  async update(id, payload) {
    const { data } = await api.patch(`/tickets/${id}`, payload);
    return data.data.ticket;
  },
  async remove(id) {
    await api.delete(`/tickets/${id}`);
  },
  async getComments(id) {
    const { data } = await api.get(`/tickets/${id}/comments`);
    return data.data.comments;
  },
  async addComment(id, message) {
    const { data } = await api.post(`/tickets/${id}/comments`, { message });
    return data.data.comment;
  },
  async listAdmins() {
    const { data } = await api.get('/admin/admins');
    return data.data.admins;
  },
  async listUsers(params = {}) {
    const { data } = await api.get('/admin/users', { params: cleanParams(params) });
    return data.data;
  },
  async updateUserStatus(userId, isActive) {
    const { data } = await api.patch(`/admin/users/${userId}/status`, { isActive });
    return data.data.user;
  },
  async updateStatus(id, status) {
    const { data } = await api.patch(`/admin/tickets/${id}/status`, { status });
    return data.data.ticket;
  },
  async updatePriority(id, priority) {
    const { data } = await api.patch(`/admin/tickets/${id}/priority`, { priority });
    return data.data.ticket;
  },
  async assign(id, assignedTo) {
    const { data } = await api.patch(`/admin/tickets/${id}/assign`, {
      assignedTo: assignedTo || null,
    });
    return data.data.ticket;
  },
};
