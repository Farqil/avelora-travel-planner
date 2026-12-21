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

/** trip participants (ar-14 to ar-16); users join through invitations */
@Controller('trips/:tripId')
@UseGuards(TripRoleGuard)
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  /** post /api/trips/:tripId/guests: adds someone without an account */
  @Post('guests')
  @MinTripRole(TripRole.EDITOR)
  addGuest(@CurrentMember() me: TripMember, @Body() dto: CreateGuestDto) {
    return this.membersService.addGuest(me.tripId, dto);
  }

  /** patch /api/trips/:tripId/members/:memberId: changes a role (owner only) */
  @Patch('members/:memberId')
  @MinTripRole(TripRole.OWNER)
  changeRole(
    @CurrentMember() me: TripMember,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.membersService.changeRole(me.tripId, memberId, dto);
  }

  /** delete /api/trips/:tripId/members/:memberId: remove, or leave with your own id */
  @Delete('members/:memberId')
  async remove(
    @CurrentMember() me: TripMember,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ) {
    await this.membersService.remove(me, memberId);
    return { message: 'Member removed' };
  }
}
