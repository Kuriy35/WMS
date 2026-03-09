import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,  // sends httpOnly cookies automatically
});

// Endpoints that should NEVER trigger the auto-refresh logic
const AUTH_ENDPOINTS = ['/auth/login', '/auth/refresh', '/auth/logout', '/auth/me'];

// ── Request interceptor: attach CSRF token from cookie ─────────────────────
api.interceptors.request.use((config) => {
  const csrfToken = document.cookie
    .split('; ')
    .find((row) => row.startsWith('XSRF-TOKEN='))
    ?.split('=')[1];

  if (
    csrfToken &&
    config.method &&
    ['post', 'put', 'patch', 'delete'].includes(config.method.toLowerCase())
  ) {
    config.headers['X-XSRF-TOKEN'] = decodeURIComponent(csrfToken);
  }
  return config;
});

// ── Response interceptor: auto-refresh on 401 (skip for auth endpoints) ────
let isRefreshing = false;
let refreshQueue: Array<() => void> = [];

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;

    // ❶ Skip retry for auth endpoints — avoids the infinite loop
    const isAuthEndpoint = AUTH_ENDPOINTS.some((ep) =>
      original?.url?.includes(ep)
    );
    if (isAuthEndpoint) {
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !original._retry) {
      if (isRefreshing) {
        return new Promise<void>((resolve) => {
          refreshQueue.push(resolve);
        }).then(() => api(original));
      }

      original._retry = true;
      isRefreshing = true;

      try {
        await api.post('/auth/refresh');
        refreshQueue.forEach((cb) => cb());
        refreshQueue = [];
        return api(original);
      } catch {
        // Refresh failed — redirect to login
        refreshQueue = [];
        window.location.href = '/login';
        return Promise.reject(error);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
