import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, setSessionExpiredHandler } from '../api/client.js';
import { getErrorMessage } from '../api/errors.js';
import { AuthContext } from './contexts.js';

export function AuthProvider({ children }) {
  // status: loading | ready | unavailable
  const [state, setState] = useState({ status: 'loading', user: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setSessionExpiredHandler(() =>
      setState((old) => (old.user ? { status: 'ready', user: null, reason: 'expired' } : old)),
    );
  }, []);

  // Restores the session after a page load: the cookie is all the browser needs.
  useEffect(() => {
    let current = true;
    api.get('/auth/me').then(
      (res) => current && setState({ status: 'ready', user: res.data.data.user }),
      (error) => {
        if (!current) return;
        if (error.response?.status === 401) setState({ status: 'ready', user: null });
        else setState({ status: 'unavailable', user: null, message: getErrorMessage(error) });
      },
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  const signIn = useCallback(async (path, body) => {
    const res = await api.post(path, body);
    setState({ status: 'ready', user: res.data.data.user });
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      login: (body) => signIn('/auth/login', body),
      register: (body) => signIn('/auth/register', body),
      // Only the server can clear an HttpOnly cookie, so a failure keeps the user signed in.
      logout: async () => {
        await api.post('/auth/logout');
        setState({ status: 'ready', user: null, reason: 'logout' });
      },
      retry: () => {
        setState({ status: 'loading', user: null });
        setAttempt((n) => n + 1);
      },
    }),
    [state, signIn],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
