import { Transform } from 'class-transformer';
import { IsIn, IsString, Length } from 'class-validator';
import {
  ASSIGNABLE_ROLES,
  TripRole,
} from '../../trips/entities/trip-member.entity';

/** post /trips/:tripId/guests body (ar-14) */
export class CreateGuestDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 100)
  displayName: string;
}

/** patch /trips/:tripId/members/:memberId body (ar-16) */
export class UpdateMemberRoleDto {
  @IsIn(ASSIGNABLE_ROLES, { message: 'role must be EDITOR or VIEWER' })
  role: TripRole;
}
