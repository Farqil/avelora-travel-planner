import {
  Body,
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentMember } from '../common/decorators/current-member.decorator';
import { TripMember, TripRole } from '../trips/entities/trip-member.entity';
import { MinTripRole, TripRoleGuard } from '../trips/trip-role.guard';
import { CreateGuestDto, UpdateMemberRoleDto } from './dto/member.dto';
import { MembersService } from './members.service';

/**
 * Trip participants (AR-14 to AR-16). Members are listed by GET /trips/:tripId;
 * registered users join through invitations (InvitationsController).
 */
@Controller('trips/:tripId')
@UseGuards(TripRoleGuard)
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  /** POST /api/trips/:tripId/guests — add a participant without an account. */
  @Post('guests')
  @MinTripRole(TripRole.EDITOR)
  addGuest(@CurrentMember() me: TripMember, @Body() dto: CreateGuestDto) {
    return this.membersService.addGuest(me.tripId, dto);
  }

  /** PATCH /api/trips/:tripId/members/:memberId — change a member's role (owner only). */
  @Patch('members/:memberId')
  @MinTripRole(TripRole.OWNER)
  changeRole(
    @CurrentMember() me: TripMember,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.membersService.changeRole(me.tripId, memberId, dto);
  }

  /** DELETE /api/trips/:tripId/members/:memberId — remove a member, or leave with your own id. */
  @Delete('members/:memberId')
  async remove(
    @CurrentMember() me: TripMember,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ) {
    await this.membersService.remove(me, memberId);
    return { message: 'Member removed' };
  }
}
