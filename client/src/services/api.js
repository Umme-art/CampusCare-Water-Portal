import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api`
  : '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    if (!config.skipAdminAuth && !config.headers.Authorization) {
      if (window.location.pathname.startsWith('/admin')) {
        const adminToken = localStorage.getItem('campuscare_admin_token');
        if (adminToken) {
          config.headers.Authorization = `Bearer ${adminToken}`;
        }
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.message ||
      error.response?.data?.errors?.[0]?.msg ||
      error.message ||
      'An unexpected error occurred';
    if (error.response?.status === 401 && window.location.pathname.startsWith('/admin')) {
      if (
        !window.location.pathname.startsWith('/admin/login') &&
        localStorage.getItem('campuscare_admin_token')
      ) {
        localStorage.removeItem('campuscare_admin_token');
        localStorage.removeItem('campuscare_admin_user');
      }
    }
    const err = new Error(message);
    err.status = error.response?.status;
    err.data = error.response?.data;
    return Promise.reject(err);
  }
);

export const publicApi = {
  getStats: () => api.get('/public/stats').then((r) => r.data),
  getDepartments: () => api.get('/public/departments').then((r) => r.data),
  getSettings: () => api.get('/public/settings').then((r) => r.data),
  sendContact: (payload) => api.post('/public/contact', payload).then((r) => r.data),
};

export const authApi = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  adminLogin: (payload) => api.post('/auth/admin/login', payload).then((r) => r.data),
  adminForgotPassword: (payload) =>
    api.post('/auth/admin/forgot-password', payload).then((r) => r.data),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  getValidationConfig: () => api.get('/auth/validation-config').then((r) => r.data),
  verifyEmail: (token) =>
    api.get(`/auth/verify-email?token=${encodeURIComponent(String(token || '').trim())}`).then((r) => r.data),
  resendVerification: (email) =>
    api.post('/auth/resend-verification', { email }).then((r) => r.data),
  meStudent: () => api.get('/auth/me', { skipAdminAuth: true }).then((r) => r.data),
  me: (tokenOverride) =>
    api
      .get('/auth/me', tokenOverride ? { headers: { Authorization: `Bearer ${tokenOverride}` } } : {})
      .then((r) => r.data),
  updateProfile: (payload) => api.put('/auth/profile', payload).then((r) => r.data),
};

export const complaintApi = {
  track: (complaintId) =>
    api.get(`/complaints/track/${encodeURIComponent(complaintId.trim())}`).then((r) => r.data),
  create: (formData) =>
    api
      .post('/complaints', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  getMine: (params) => api.get('/complaints/my', { params }).then((r) => r.data),
  getAll: (params) => api.get('/complaints', { params }).then((r) => r.data),
  getById: (id) => api.get(`/complaints/${id}`).then((r) => r.data),
  assign: (id, payload) => api.patch(`/complaints/${id}/assign`, payload).then((r) => r.data),
  updateStatus: (id, payload) => api.patch(`/complaints/${id}/status`, payload).then((r) => r.data),
  addRemark: (id, payload) => api.post(`/complaints/${id}/remarks`, payload).then((r) => r.data),
  support: (id, payload) => api.post(`/complaints/${id}/support`, payload).then((r) => r.data),
  verifyAi: (id, payload) => api.patch(`/complaints/${id}/verify-ai`, payload).then((r) => r.data),
  remove: (id, reason) =>
    api.delete(`/complaints/${id}`, { data: { reason } }).then((r) => r.data),
};

export const departmentApi = {
  getAll: () => api.get('/departments').then((r) => r.data),
  create: (payload) => api.post('/departments', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/departments/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/departments/${id}`).then((r) => r.data),
};

export const adminApi = {
  getAnalytics: () => api.get('/admin/analytics').then((r) => r.data),
  getUsers: (params) => api.get('/admin/users', { params }).then((r) => r.data),
  createStaff: (payload) => api.post('/admin/staff', payload).then((r) => r.data),
  toggleUserStatus: (id, isActive) =>
    api.patch(`/admin/users/${id}/status`, { isActive }).then((r) => r.data),
  getSettings: () => api.get('/admin/settings').then((r) => r.data),
  updateSettings: (payload) => api.put('/admin/settings', payload).then((r) => r.data),
  getDuplicates: () => api.get('/admin/duplicates').then((r) => r.data),
  mergeDuplicate: (id, payload) =>
    api.post(`/admin/duplicates/${id}/merge`, payload).then((r) => r.data),
  dismissDuplicate: (id) =>
    api.post(`/admin/duplicates/${id}/dismiss`).then((r) => r.data),
  getAuditLogs: () => api.get('/admin/audit-logs').then((r) => r.data),
};

export const notificationApi = {
  getAll: () => api.get('/notifications').then((r) => r.data),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data),
};

export const feedbackApi = {
  submit: (payload) => api.post('/feedback', payload).then((r) => r.data),
  getAll: () => api.get('/feedback').then((r) => r.data),
};

export const aiApi = {
  analyze: (payload) => api.post('/ai/analyze', payload).then((r) => r.data),
  getInsights: () => api.get('/ai/insights').then((r) => r.data),
  retrain: () => api.post('/ai/retrain').then((r) => r.data),
};

export const categoryApi = {
  getActive: () => api.get('/categories').then((r) => r.data),
  getAll: () => api.get('/categories/all').then((r) => r.data),
  create: (payload) => api.post('/categories', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/categories/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/categories/${id}`).then((r) => r.data),
  addSubcategory: (categoryId, name) =>
    api.post(`/categories/${categoryId}/subcategories`, { name }).then((r) => r.data),
  updateSubcategory: (categoryId, subId, payload) =>
    api.put(`/categories/${categoryId}/subcategories/${subId}`, payload).then((r) => r.data),
  removeSubcategory: (categoryId, subId) =>
    api.delete(`/categories/${categoryId}/subcategories/${subId}`).then((r) => r.data),
};

export const waterStationApi = {
  getAll: (params) => api.get('/water-stations', { params }).then((r) => r.data),
  create: (payload) => api.post('/water-stations', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/water-stations/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/water-stations/${id}`).then((r) => r.data),
};

export const agentApi = {
  getStatus: () => api.get('/agent/status').then((r) => r.data),
  getHistory: () => api.get('/agent/history').then((r) => r.data),
  sendMessage: (message, imageFile = null) => {
    if (imageFile) {
      const fd = new FormData();
      fd.append('message', message);
      fd.append('evidenceImage', imageFile);
      return api
        .post('/agent/chat', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
        .then((r) => r.data);
    }
    return api.post('/agent/chat', { message }).then((r) => r.data);
  },
  reset: () => api.post('/agent/reset').then((r) => r.data),
};

export default api;
