import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach JWT access token automatically once authentication is enabled (Phase 2).
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('reuseloop_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export async function checkApiHealth() {
  const response = await apiClient.get('/health/', {
    validateStatus: (status) => status === 200 || status === 503,
  });
  return {
    httpStatus: response.status,
    data: response.data,
  };
}

export default apiClient;
