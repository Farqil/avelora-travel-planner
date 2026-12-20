interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, totalPages, total, onChange }: PaginationProps) {
  if (total === 0) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <span className="muted">
        Page {page} of {Math.max(totalPages, 1)} · {total} {total === 1 ? 'trip' : 'trips'}
      </span>
      <div className="row">
        <button className="btn btn-ghost btn-small" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          ← Previous
        </button>
        <button className="btn btn-ghost btn-small" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
          Next →
        </button>
      </div>
    </nav>
  );
}
