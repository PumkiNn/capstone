import axios from 'axios';

const API_BASE = '/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' }
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 responses globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ============================================================
// AUTH API
// ============================================================
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  googleLogin: () => { window.location.href = `${API_BASE}/auth/google`; }
};

// ============================================================
// SURVEY API
// ============================================================
export const surveyAPI = {
  submit: (answers) => api.post('/submit-survey', { answers })
};

// ============================================================
// DASHBOARD API
// ============================================================
export const dashboardAPI = {
  getLatest: () => api.get('/dashboard'),
  getHistory: () => api.get('/history')
};

// ============================================================
// ADMIN API
// ============================================================
export const adminAPI = {
  getAnalytics: () => api.get('/admin/analytics'),
  getUsers: () => api.get('/admin/users')
};

export default api;
