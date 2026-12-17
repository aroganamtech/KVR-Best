import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Use sessionStorage so multiple tabs in the same browser can be logged in as different roles simultaneously!
api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('geo_token') || localStorage.getItem('geo_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && (error.response.status === 401 || (error.response.status === 403 && (error.response.data?.message?.includes('token') || error.response.data?.message?.includes('invalid') || error.response.data?.message?.includes('active'))))) {
      // Token expired, invalid or from previous database session
      sessionStorage.removeItem('geo_token');
      sessionStorage.removeItem('geo_user');
      localStorage.removeItem('geo_token');
      localStorage.removeItem('geo_user');
      // Back to the admin login (/kvradmin) unless already there
      const loginPath = '/kvradmin';
      if (window.location.pathname.replace(/\/$/, '') !== loginPath) {
        window.location.href = loginPath;
      }
    }
    return Promise.reject(error);
  }
);

export default api;
