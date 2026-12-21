import { Request } from 'express';
import type { TripMember } from '../trips/entities/trip-member.entity';

/** what the access token says about the logged-in user */
export interface AuthUser {
  id: string;
  email: string;
}

/** an express request after our guards have run */
export interface AppRequest extends Request {
  user?: AuthUser;
  // set by TripRoleGuard: the caller's membership in the trip from the url
  tripMember?: TripMember;
}
