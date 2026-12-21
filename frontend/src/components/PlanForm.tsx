import type { FormEvent, ReactNode } from 'react';
import { ErrorAlert } from './ErrorAlert';

/** The add/edit card used by every plan list: title, two-column fields, save and cancel. */
export function PlanForm({
  id,
  title,
  error,
  busy,
  editing,
  submitLabel,
  onSubmit,
  onCancel,
  children,
}: {
  /** For scrolling to the form from elsewhere on the page. */
  id?: string;
  title: string;
  error: unknown;
  busy: boolean;
  editing: boolean;
  submitLabel: string;
  onSubmit: (event: FormEvent) => void;
  onCancel: () => void;
  children: ReactNode;
}) {
  return (
    <div id={id} className="card card-stone plan-form">
      <p className="eyebrow">{title}</p>
      <form className="form-grid" style={{ gap: 12 }} onSubmit={onSubmit}>
        {Boolean(error) && (
          <div className="full">
            <ErrorAlert error={error} />
          </div>
        )}
        {children}
        <div className="full row">
          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save changes' : submitLabel}
          </button>
          {editing && (
            <button className="btn btn-ghost" type="button" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
