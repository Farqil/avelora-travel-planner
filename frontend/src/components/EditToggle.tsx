import { Check, Pencil } from 'lucide-react';

// pencil to start editing; "done" (or a click anywhere outside the card) to finish
export function EditToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return on ? (
    <button type="button" className="btn btn-small" onClick={onToggle}>
      <Check size={16} aria-hidden="true" /> Done
    </button>
  ) : (
    <button type="button" className="icon-button" aria-label="Edit" title="Edit" onClick={onToggle}>
      <Pencil size={17} />
    </button>
  );
}
