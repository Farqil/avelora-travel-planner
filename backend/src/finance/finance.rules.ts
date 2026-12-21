import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { In, Repository } from 'typeorm';
import {
  ROLE_RANK,
  TripMember,
  TripRole,
} from '../trips/entities/trip-member.entity';

// money rules: owners and editors act for anyone, viewers only for themselves

/** true for owners and editors: they may record money for other members */
export function canActForOthers(me: TripMember): boolean {
  return ROLE_RANK[me.role] >= ROLE_RANK[TripRole.EDITOR];
}

/** viewers may only change what they recorded themselves */
export function assertCanManage(
  me: TripMember,
  record: { createdById: string },
): void {
  if (!canActForOthers(me) && record.createdById !== me.userId) {
    throw new ForbiddenException(
      'You can only change what you recorded yourself',
    );
  }
}

/** every id must be a member of this trip, so money can't land on another trip's people */
export async function assertMembersOfTrip(
  members: Repository<TripMember>,
  tripId: string,
  memberIds: string[],
): Promise<void> {
  const unique = [...new Set(memberIds)];
  const found = await members.countBy({ tripId, id: In(unique) });
  if (found !== unique.length) {
    throw new BadRequestException(['Every member must belong to this trip']);
  }
}
