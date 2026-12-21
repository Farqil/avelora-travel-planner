import { createContext, useContext } from 'react';

// a short message after an action, e.g. "expense added"
export type ToastTone = 'success' | 'error' | 'info';

// what a confirm dialog asks
export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
}

// what the feedback provider offers to components
export interface Feedback {
  toast: (message: string, tone?: ToastTone) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

export const FeedbackContext = createContext<Feedback | null>(null);

// the feedback actions, from any component
function useFeedback(): Feedback {
  const context = useContext(FeedbackContext);
  if (!context) throw new Error('useToast and useConfirm need <FeedbackProvider>');
  return context;
}

// shows a toast: toast('saved')
export function useToast() {
  return useFeedback().toast;
}

// asks before a risky action: if (!(await confirm({ title }))) return
export function useConfirm() {
  return useFeedback().confirm;
}
