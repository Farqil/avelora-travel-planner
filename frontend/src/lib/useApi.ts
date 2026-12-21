import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

/** what useApi() returns */
interface ApiState<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  // fetch again, e.g. after a change
  reload: () => void;
  // replace the data locally, e.g. with an update's response
  setData: (data: T) => void;
}

/** a response tagged with the request it belongs to */
interface Result<T> {
  key: string;
  data: T | undefined;
  error: unknown;
}

// last response per path, shown instantly while a fresh copy loads
const cache = new Map<string, unknown>();
const CACHE_SIZE = 60;

/** forgets every cached response, e.g. on logout */
export function clearApiCache(): void {
  cache.clear();
}

// remembers a response, dropping the oldest when full
function remember(path: string, data: unknown): void {
  cache.delete(path);
  cache.set(path, data);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!);
}

/** loads a path from the api; keeps old data visible and ignores late responses */
export function useApi<T>(path: string | null): ApiState<T> {
  const [version, setVersion] = useState(0);
  // start from the cached copy, if any: no blank screen while it reloads
  const [result, setResult] = useState<Result<T> | undefined>(() =>
    path !== null && cache.has(path) ? { key: `0:${path}`, data: cache.get(path) as T, error: null } : undefined,
  );
  const key = path === null ? null : `${version}:${path}`;

  useEffect(() => {
    if (path === null || key === null) return;
    // flipped by the cleanup, so an outdated response is dropped
    let current = true;
    api<T>(path)
      .then((data) => {
        remember(path, data);
        if (current) setResult({ key, data, error: null });
      })
      .catch((error: unknown) => current && setResult((prev) => ({ key, data: prev?.data, error })));
    return () => {
      current = false;
    };
  }, [path, key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback(
    (data: T) => {
      if (path !== null) remember(path, data);
      setResult((prev) => ({ key: prev?.key ?? '', data, error: null }));
    },
    [path],
  );

  // the matching response, else a cached copy for this path, else the previous data
  const fresh = result?.key === key;
  const cached = path !== null && cache.has(path) ? (cache.get(path) as T) : undefined;
  return {
    data: fresh ? result.data : (cached ?? result?.data),
    error: result?.key === key ? result.error : null,
    loading: key !== null && result?.key !== key,
    reload,
    setData,
  };
}
