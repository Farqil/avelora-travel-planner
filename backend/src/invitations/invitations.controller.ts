import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentMember } from '../common/decorators/current-member.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/types';
import { TripMember, TripRole } from '../trips/entities/trip-member.entity';
import { MinTripRole, TripRoleGuard } from '../trips/trip-role.guard';
import { CreateInvitationDto } from './dto/invitation.dto';
import { InvitationsService } from './invitations.service';

/**
 * Two sides of an invitation:
 * - /trips/:tripId/invitations: owners and editors invite people and manage open invitations.
 * - /invitations: the logged-in user sees invitations sent to their email and answers them.
 */
@Controller()
export class InvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  /** POST /api/trips/:tripId/invitations — invite by email; optionally claim a guest. */
  @Post('trips/:tripId/invitations')
  @UseGuards(TripRoleGuard)
  @MinTripRole(TripRole.EDITOR)
  create(@CurrentMember() me: TripMember, @Body() dto: CreateInvitationDto) {
    return this.invitationsService.invite(me, dto);
  }

  /** GET /api/trips/:tripId/invitations — open invitations of the trip. */
  @Get('trips/:tripId/invitations')
  @UseGuards(TripRoleGuard)
  @MinTripRole(TripRole.EDITOR)
  listForTrip(@CurrentMember() me: TripMember) {
    return this.invitationsService.listForTrip(me.tripId);
  }

  @Delete('trips/:tripId/invitations/:invitationId')
  @UseGuards(TripRoleGuard)
  @MinTripRole(TripRole.EDITOR)
  async cancel(
    @CurrentMember() me: TripMember,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ) {
    await this.invitationsService.cancel(me.tripId, invitationId);
    return { message: 'Invitation cancelled' };
  }

  /** GET /api/invitations — my open invitations. */
  @Get('invitations')
  listMine(@CurrentUser() user: AuthUser) {
    return this.invitationsService.listMine(user);
  }

  @Post('invitations/:invitationId/accept')
  @HttpCode(200)
  async accept(
    @CurrentUser() user: AuthUser,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ) {
    const { tripId } = await this.invitationsService.accept(user, invitationId);
    return { message: 'Invitation accepted', tripId };
  }

  @Post('invitations/:invitationId/decline')
  @HttpCode(200)
  async decline(
    @CurrentUser() user: AuthUser,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ) {
    await this.invitationsService.decline(user, invitationId);
    return { message: 'Invitation declined' };
  }
}
