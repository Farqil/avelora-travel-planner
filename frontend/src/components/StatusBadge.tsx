import { STATUS_LABEL } from '../lib/format';
import type { TripStatus } from '../lib/types';

/** a small coloured label for a trip status */
export function StatusBadge({ status }: { status: TripStatus }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABEL[status]}</span>;
}
