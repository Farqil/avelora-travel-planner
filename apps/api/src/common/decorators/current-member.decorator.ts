import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { TripMember } from '../../trips/entities/trip-member.entity';
import { AppRequest } from '../types';

/** Injects the caller's membership in the current trip. Only works behind TripRoleGuard. */
export const CurrentMember = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TripMember => {
    return ctx.switchToHttp().getRequest<AppRequest>().tripMember!;
  },
);
