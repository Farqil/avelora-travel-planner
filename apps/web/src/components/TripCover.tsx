import type { ReactNode } from 'react';

interface TripCoverProps {
  coverUrl: string | null;
  /** Used for the placeholder initial when there is no photo. */
  label: string;
  children?: ReactNode;
}

/** The trip's photo, or a navy plate with an arch holding the destination's initial. */
export function TripCover({ coverUrl, label, children }: TripCoverProps) {
  return (
    <div className="cover">
      {coverUrl ? (
        <img src={coverUrl} alt="" />
      ) : (
        <span className="cover-placeholder" aria-hidden="true">
          {label.trim().charAt(0).toUpperCase() || 'A'}
        </span>
      )}
      {children}
    </div>
  );
}
