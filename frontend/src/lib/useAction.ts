import { useCallback, useState } from 'react';

/**
 * State for a button that calls the API: `busy` while it runs, `error` if it failed.
 * Usage: const save = useAction(); ... onClick={() => save.run(() => api(...))}
 */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const run = useCallback(async (action: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (err) {
      setError(err);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, run };
}
