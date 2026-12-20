import { Request } from 'express';
import type { TripMember } from '../trips/entities/trip-member.entity';

/** What the access token carries about the logged-in user. */
export interface AuthUser {
  id: string;
  email: string;
}

/** An Express request after our guards have run. */
export interface AppRequest extends Request {
  user?: AuthUser;
  /** Set by TripRoleGuard: the caller's membership in the trip from the URL. */
  tripMember?: TripMember;
}
