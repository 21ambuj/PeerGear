import axios from 'axios';

// Base API configuration (auto-normalizes external URLs to include /api and strips trailing slashes)
let rawBase = (import.meta.env.VITE_API_URL || '/api').trim();
rawBase = rawBase.replace(/\/+$/, '');
if (rawBase.startsWith('http') && !rawBase.endsWith('/api')) {
  rawBase = `${rawBase}/api`;
}
const API_BASE = rawBase;

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to attach student JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('campusshare_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export const authApi = {
  login: (credentials) => api.post('/accounts/login/', credentials),
  forgotPassword: (data) => api.post('/accounts/forgot-password/', data),
  verifyResetOtp: (data) => api.post('/accounts/verify-reset-otp/', data),
  resetPassword: (data) => api.post('/accounts/reset-password/', data),
  register: (data) => api.post('/accounts/register/', data),
  verifyEmailOtp: (data) => api.post('/accounts/verify-email-otp/', data),
  resendEmailOtp: (data) => api.post('/accounts/resend-email-otp/', data),
  uploadIdCard: (data) => {
    if (typeof FormData !== 'undefined' && data instanceof FormData) {
      return api.post('/accounts/upload-id-card/', data, {
        headers: { 'Content-Type': undefined },
      });
    }
    return api.post('/accounts/upload-id-card/', data);
  },
  getProfile: () => api.get('/accounts/profile/'),
  updateProfile: (data) => api.put('/accounts/profile/', data),
  getWallet: () => api.get('/accounts/wallet/'),
  topupWallet: (amount, metadata = {}) => api.post('/accounts/wallet/', { amount, ...metadata }),
  withdrawFunds: (data) => api.post('/accounts/withdraw/', data),
  getWalletHistory: () => api.get('/accounts/wallet-history/'),
  getStudentsList: () => api.get('/accounts/students/'),
  getCampuses: (params) => api.get('/accounts/campuses/', { params }),
  addCampus: (data) => api.post('/accounts/campuses/', data),
  updateCampus: (data) => api.post('/accounts/update-campus/', data),
  createOrder: (data) => api.post('/create-order', data),
  verifyPayment: (data) => api.post('/verify-payment', data),
};

export const razorpayApi = {
  createOrder: (data) => api.post('/create-order', data),
  verifyPayment: (data) => api.post('/verify-payment', data),
};

export const adminApi = {
  login: (credentials) => api.post('/accounts/admin/login/', credentials),
  getUsers: (params) => api.get('/accounts/admin/users/', { params }),
  verifyId: (userId, data) => api.post(`/accounts/admin/users/${userId}/verify-id/`, data),
  toggleBlock: (userId, data) => api.post(`/accounts/admin/users/${userId}/toggle-block/`, data),
  updateStudent: (userId, data) => api.post(`/accounts/admin/users/${userId}/update-student/`, data),
};

export const itemsApi = {
  list: (params) => api.get('/items/', { params }),
  get: (id) => api.get(`/items/${id}/`),
  create: (data) => api.post('/items/', data),
  update: (id, data) => api.put(`/items/${id}/`, data),
  delete: (id) => api.delete(`/items/${id}/`),
  getCategories: () => api.get('/items/categories/'),
  createCategory: (data) => api.post('/items/categories/', data),
  updateCategory: (id, data) => api.put(`/items/categories/${id}/`, data),
  deleteCategory: (id) => api.delete(`/items/categories/${id}/`),
  getMyItems: () => api.get('/items/my-items/'),
};

export const rentalsApi = {
  book: (data) => api.post('/rentals/book/', data),
  myRentals: (params) => api.get('/rentals/my-rentals/', { params }),
  getStatus: (rentalId) => api.get(`/rentals/${rentalId}/status/`),
  verifyPickup: (rentalId, data) => api.post(`/rentals/${rentalId}/verify-pickup/`, data),
  verifyReturn: (rentalId, data) => api.post(`/rentals/${rentalId}/verify-return/`, data),
  submitReview: (rentalId, data) => api.post(`/rentals/${rentalId}/review/`, data),
  getDisputes: () => api.get('/rentals/disputes/'),
  resolveDispute: (disputeId, data) => api.post(`/rentals/disputes/${disputeId}/resolve/`, data),
};

export const requestsApi = {
  list: (params) => api.get('/requests/', { params }),
  create: (data) => api.post('/requests/', data),
  delete: (id) => api.delete(`/requests/${id}/`),
};

export const analyticsApi = {
  getRecommendations: (params) => api.get('/analytics/recommendations/', { params }),
  getDashboard: () => api.get('/analytics/dashboard/'),
  getExplainDemo: () => api.get('/analytics/explain-demo/'),
  getNotifications: () => api.get('/analytics/notifications/'),
  markNotificationsRead: () => api.post('/analytics/notifications/mark-read/'),
};

export const supportApi = {
  createTicket: (data) => api.post('/support/tickets/', data),
  getMyTickets: () => api.get('/support/tickets/'),
  getTicket: (ticketId) => api.get(`/support/tickets/${ticketId}/`),
  sendMessage: (ticketId, data) => api.post(`/support/tickets/${ticketId}/message/`, data),
  adminGetTickets: (params) => api.get('/support/admin/tickets/', { params }),
  adminUpdateStatus: (ticketId, data) => api.post(`/support/admin/tickets/${ticketId}/status/`, data),
};

export const financeApi = {
  getRealTransactions: (params) => api.get('/accounts/admin/transactions/real/', { params }),
  getWithdrawals: (params) => api.get('/accounts/admin/withdrawals/', { params }),
  disburseWithdrawal: (id, data) => api.post(`/accounts/admin/withdrawals/${id}/disburse/`, data),
  rejectWithdrawal: (id, data) => api.post(`/accounts/admin/withdrawals/${id}/reject/`, data),
};

export default api;
