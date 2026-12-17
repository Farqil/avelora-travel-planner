/** Shapes returned by the Avelora API. */

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  homeCity: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
}

export type TripStatus = 'DRAFT' | 'PLANNING' | 'UPCOMING' | 'ONGOING' | 'COMPLETED';
export type TripRole = 'OWNER' | 'EDITOR' | 'VIEWER';

export const TRIP_STATUSES: TripStatus[] = ['DRAFT', 'PLANNING', 'UPCOMING', 'ONGOING', 'COMPLETED'];

export interface TripMember {
  id: string;
  tripId: string;
  userId: string | null;
  user: User | null;
  displayName: string;
  role: TripRole;
  budgetTarget: number;
  isGuest: boolean;
  joinedAt: string;
}

export interface Trip {
  id: string;
  title: string;
  description: string | null;
  origin: string | null;
  destination: string | null;
  /** "YYYY-MM-DD" */
  startDate: string | null;
  endDate: string | null;
  status: TripStatus;
  coverUrl: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  myRole: TripRole;
}

export interface TripListItem extends Trip {
  memberCount: number;
}

export interface TripDetail extends Trip {
  members: TripMember[];
}

export type TripStats = Record<TripStatus, number> & { total: number };

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}
