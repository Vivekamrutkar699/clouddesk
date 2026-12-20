import axios from 'axios';

// A relative base URL keeps requests same-origin in development and production.
export const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  // Required by the server's CSRF check on state-changing requests.
  headers: { 'X-CSRF-Protection': '1' },
});
