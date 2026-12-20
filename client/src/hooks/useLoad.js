import { useCallback, useEffect, useState } from 'react';

// Runs `load` whenever `key` changes. A slow, outdated response is ignored.
export function useLoad(load, key) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({});
  const id = `${key}|${attempt}`;

  useEffect(() => {
    let current = true;
    load().then(
      (data) => current && setResult({ id, data }),
      (error) => current && setResult({ id, error }),
    );
    return () => {
      current = false;
    };
    // `load` is a new function on every render; `id` says when to run it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const setData = useCallback((data) => setResult((old) => ({ ...old, data })), []);
  const loading = result.id !== id;

  return {
    loading,
    data: loading ? undefined : result.data,
    error: loading ? undefined : result.error,
    reload,
    setData,
  };
}
