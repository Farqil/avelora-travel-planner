import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { TripMember } from '../../trips/entities/trip-member.entity';
import { AppRequest } from '../types';

/** injects the caller's membership in the current trip (needs TripRoleGuard) */
export const CurrentMember = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TripMember => {
    return ctx.switchToHttp().getRequest<AppRequest>().tripMember!;
  },
);
