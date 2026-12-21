// shimmering placeholders while a page loads, shaped like the content to come
export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="skeleton-page" role="status" aria-label={label}>
      <span className="skeleton skeleton-line" style={{ width: '38%' }} />
      <div className="skeleton-grid">
        <span className="skeleton skeleton-card" />
        <span className="skeleton skeleton-card" />
        <span className="skeleton skeleton-card" />
      </div>
      <span className="skeleton skeleton-block" />
    </div>
  );
}
