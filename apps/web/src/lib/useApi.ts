import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

interface ApiState<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  /** Fetch again, e.g. after a change. */
  reload: () => void;
  /** Replace the data locally, e.g. with the response of an update. */
  setData: (data: T) => void;
}

interface Result<T> {
  /** Which request this result belongs to. */
  key: string;
  data: T | undefined;
  error: unknown;
}

/**
 * Loads `path` from the API and reloads whenever it changes. Pass null to load nothing.
 * - The previous data stays visible while the next request runs (no flicker when filtering).
 * - A response that arrives after a newer request started is ignored, so fast typing in a
 *   search box can't show stale results.
 */
export function useApi<T>(path: string | null): ApiState<T> {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result<T>>();
  const key = path === null ? null : `${version}:${path}`;

  useEffect(() => {
    if (path === null || key === null) return;
    let current = true;
    api<T>(path)
      .then((data) => current && setResult({ key, data, error: null }))
      .catch((error: unknown) => current && setResult((prev) => ({ key, data: prev?.data, error })));
    return () => {
      current = false;
    };
  }, [path, key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback(
    (data: T) => setResult((prev) => ({ key: prev?.key ?? '', data, error: null })),
    [],
  );

  return {
    data: result?.data,
    error: result?.key === key ? result.error : null,
    loading: key !== null && result?.key !== key,
    reload,
    setData,
  };
}
