import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { Repository } from 'typeorm';
import { AppRequest } from '../common/types';
import { Trip } from './entities/trip.entity';
import { ROLE_RANK, TripMember, TripRole } from './entities/trip-member.entity';

export const MIN_TRIP_ROLE_KEY = 'minTripRole';

/**
 * Marks a route as needing at least this role in the trip from the ":tripId" URL parameter.
 * Example: @MinTripRole(TripRole.EDITOR) lets editors and owners in, not viewers.
 */
export const MinTripRole = (role: TripRole) => SetMetadata(MIN_TRIP_ROLE_KEY, role);

/**
 * Role-based access control per trip (AR-16).
 * - Trip does not exist             -> 404 Not Found
 * - Caller is not a member          -> 403 Forbidden
 * - Caller's role is below required -> 403 Forbidden
 * On success the caller's membership is put on request.tripMember for the controller.
 */
@Injectable()
export class TripRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(Trip) private readonly trips: Repository<Trip>,
    @InjectRepository(TripMember) private readonly members: Repository<TripMember>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required =
      this.reflector.getAllAndOverride<TripRole>(MIN_TRIP_ROLE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? TripRole.VIEWER;

    const request = context.switchToHttp().getRequest<AppRequest>();
    const tripId = request.params.tripId;
    if (typeof tripId !== 'string' || !isUUID(tripId) || !(await this.trips.existsBy({ id: tripId }))) {
      throw new NotFoundException('Trip not found');
    }

    const member = await this.members.findOneBy({ tripId, userId: request.user!.id });
    if (!member) {
      throw new ForbiddenException('You are not a member of this trip');
    }
    if (ROLE_RANK[member.role] < ROLE_RANK[required]) {
      throw new ForbiddenException(`This action needs the ${required} role`);
    }

    request.tripMember = member;
    return true;
  }
}
