import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { In, Repository } from 'typeorm';
import { ROLE_RANK, TripMember, TripRole } from '../trips/entities/trip-member.entity';

/**
 * Permission rules for money records, on top of TripRoleGuard (any member may read):
 * - Owners and editors record and change anything for anyone.
 * - Viewers record only their own expenses and contributions, and change only what they recorded.
 */
export function canActForOthers(me: TripMember): boolean {
  return ROLE_RANK[me.role] >= ROLE_RANK[TripRole.EDITOR];
}

export function assertCanManage(me: TripMember, record: { createdById: string }): void {
  if (!canActForOthers(me) && record.createdById !== me.userId) {
    throw new ForbiddenException('You can only change what you recorded yourself');
  }
}

/** Every id must be a member of this trip, so money can't be booked on another trip's people. */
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
