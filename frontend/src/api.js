import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:8000',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function getErrorMessage(error, fallback = 'An unexpected error occurred.') {
  if (error?.response?.data?.detail) {
    const detail = error.response.data.detail;
    return typeof detail === 'string' ? detail : JSON.stringify(detail);
  }
  if (error?.message === 'Network Error') {
    return 'Cannot reach FastAPI backend at http://localhost:8000. Verify the server is running.';
  }
  return error?.message || fallback;
}

export default api;
