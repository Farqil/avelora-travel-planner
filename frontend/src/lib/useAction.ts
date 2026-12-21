import { useCallback, useState } from 'react';
import { useToast } from './feedback';

// busy and error state for a button that calls the api; an optional toast on success
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const toast = useToast();

  // runs the action; true when it worked, and toasts `success` if given
  const run = useCallback(
    async (action: () => Promise<unknown>, success?: string): Promise<boolean> => {
      setBusy(true);
      setError(null);
      try {
        await action();
        if (success) toast(success);
        return true;
      } catch (err) {
        setError(err);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );

  return { busy, error, run };
}
