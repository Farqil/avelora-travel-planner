import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsUUID, MaxLength } from 'class-validator';
import { ASSIGNABLE_ROLES, TripRole } from '../../trips/entities/trip-member.entity';

/** POST /trips/:tripId/invitations */
export class CreateInvitationDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsIn(ASSIGNABLE_ROLES, { message: 'role must be EDITOR or VIEWER' })
  role: TripRole;

  /** Optional: the guest participant this person is. Accepting links the guest to their account. */
  @IsOptional()
  @IsUUID()
  guestMemberId?: string;
}
