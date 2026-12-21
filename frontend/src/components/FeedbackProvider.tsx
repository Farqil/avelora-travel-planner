import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { FeedbackContext } from '../lib/feedback';
import type { ConfirmOptions, ToastTone } from '../lib/feedback';

// one toast on screen
interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

// the open confirm dialog and how to answer it
interface PendingConfirm extends ConfirmOptions {
  resolve: (answer: boolean) => void;
}

const TOAST_ICON = { success: CheckCircle2, error: XCircle, info: Info };
const TOAST_MS = 3800;

// toasts and the confirm dialog for the whole app
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const nextId = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);

  // removes one toast
  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), []);

  // adds a toast that hides itself after a few seconds
  const toast = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      const id = ++nextId.current;
      setToasts((all) => [...all.slice(-2), { id, message, tone }]);
      window.setTimeout(() => dismiss(id), TOAST_MS);
    },
    [dismiss],
  );

  // opens the dialog and waits for the answer
  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })),
    [],
  );

  // the native <dialog> gives focus trapping and escape-to-close for free
  useEffect(() => {
    if (pending && !dialog.current?.open) dialog.current?.showModal();
  }, [pending]);

  // answers the dialog and closes it
  function answer(value: boolean) {
    pending?.resolve(value);
    setPending(null);
    dialog.current?.close();
  }

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      {/* toasts are announced to screen readers */}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => {
          const Icon = TOAST_ICON[t.tone];
          return (
            <div key={t.id} className={`toast toast-${t.tone}`}>
              <Icon size={18} aria-hidden="true" />
              <span>{t.message}</span>
              <button type="button" className="icon-button" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>

      <dialog
        ref={dialog}
        className="dialog"
        aria-labelledby="confirm-title"
        onCancel={(e) => {
          e.preventDefault();
          answer(false);
        }}
        onClick={(e) => e.target === dialog.current && answer(false)}
      >
        {pending && (
          <div className="dialog-body">
            <span className={`dialog-icon${pending.danger ? ' danger' : ''}`} aria-hidden="true">
              <AlertTriangle size={20} />
            </span>
            <div>
              <h3 id="confirm-title">{pending.title}</h3>
              {pending.message && <p className="muted">{pending.message}</p>}
            </div>
            <div className="dialog-actions">
              <button type="button" className="btn btn-ghost" onClick={() => answer(false)}>
                Cancel
              </button>
              <button
                type="button"
                className={pending.danger ? 'btn btn-danger' : 'btn'}
                autoFocus
                onClick={() => answer(true)}
              >
                {pending.confirmLabel ?? 'Confirm'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </FeedbackContext.Provider>
  );
}
