import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  onChange: (page: number) => void;
  // what is counted, singular and plural
  noun?: [string, string];
}

// previous / next buttons and "page x of y"
export function Pagination({ page, totalPages, total, onChange, noun = ['trip', 'trips'] }: PaginationProps) {
  if (total === 0) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <span className="muted">
        Page {page} of {Math.max(totalPages, 1)} · {total} {total === 1 ? noun[0] : noun[1]}
      </span>
      <div className="row">
        <button className="btn btn-ghost btn-small" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft size={16} aria-hidden="true" /> Previous
        </button>
        <button className="btn btn-ghost btn-small" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
          Next <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
