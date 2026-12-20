import axios from 'axios';

// A relative base URL keeps requests same-origin in development and production.
// The session is an HttpOnly cookie the browser sends itself; no token is kept here.
export const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  // Required by the server's CSRF check on state-changing requests.
  headers: { 'X-CSRF-Protection': '1' },
});

let onSessionExpired = () => {};
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

// A 401 from any other request means the cookie expired or was removed.
// For /auth/login and /auth/me a 401 is an expected answer, handled by the caller.
api.interceptors.response.use(undefined, (error) => {
  const url = error.config?.url ?? '';
  if (error.response?.status === 401 && !['/auth/login', '/auth/me'].includes(url)) {
    onSessionExpired();
  }
  return Promise.reject(error);
});
