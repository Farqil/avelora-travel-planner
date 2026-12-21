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

/** the lowest role a route needs, e.g. @MinTripRole(TripRole.EDITOR) */
export const MinTripRole = (role: TripRole) =>
  SetMetadata(MIN_TRIP_ROLE_KEY, role);

/** per-trip access: unknown trip -> 404, not a member or role too low -> 403 */
@Injectable()
export class TripRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(Trip) private readonly trips: Repository<Trip>,
    @InjectRepository(TripMember)
    private readonly members: Repository<TripMember>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // viewer is the default: any member may read
    const required =
      this.reflector.getAllAndOverride<TripRole>(MIN_TRIP_ROLE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? TripRole.VIEWER;

    const request = context.switchToHttp().getRequest<AppRequest>();
    const tripId = request.params.tripId;
    if (typeof tripId !== 'string' || !isUUID(tripId)) {
      throw new NotFoundException('Trip not found');
    }

    // one query on the happy path: a membership means the trip exists
    const member = await this.members.findOneBy({
      tripId,
      userId: request.user!.id,
    });
    if (!member) {
      // only now tell "no such trip" apart from "not yours"
      if (!(await this.trips.existsBy({ id: tripId }))) {
        throw new NotFoundException('Trip not found');
      }
      throw new ForbiddenException('You are not a member of this trip');
    }
    if (ROLE_RANK[member.role] < ROLE_RANK[required]) {
      throw new ForbiddenException(`This action needs the ${required} role`);
    }

    request.tripMember = member;
    return true;
  }
}
