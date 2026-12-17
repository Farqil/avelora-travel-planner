import { STATUS_LABEL } from '../lib/format';
import type { TripStatus } from '../lib/types';

export function StatusBadge({ status }: { status: TripStatus }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABEL[status]}</span>;
}
