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

/** invitations: /trips/:tripId/invitations for the inviter, /invitations for the invitee */
@Controller()
export class InvitationsController {
  constructor(private readonly invitationsService: InvitationsService) {}

  /** post /api/trips/:tripId/invitations: invite by email, optionally claiming a guest */
  @Post('trips/:tripId/invitations')
  @UseGuards(TripRoleGuard)
  @MinTripRole(TripRole.EDITOR)
  create(@CurrentMember() me: TripMember, @Body() dto: CreateInvitationDto) {
    return this.invitationsService.invite(me, dto);
  }

  /** get /api/trips/:tripId/invitations: the trip's open invitations */
  @Get('trips/:tripId/invitations')
  @UseGuards(TripRoleGuard)
  @MinTripRole(TripRole.EDITOR)
  listForTrip(@CurrentMember() me: TripMember) {
    return this.invitationsService.listForTrip(me.tripId);
  }

  /** delete /api/trips/:tripId/invitations/:invitationId: withdraws one */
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

  /** get /api/invitations: invitations sent to my email */
  @Get('invitations')
  listMine(@CurrentUser() user: AuthUser) {
    return this.invitationsService.listMine(user);
  }

  /** post /api/invitations/:invitationId/accept: joins the trip */
  @Post('invitations/:invitationId/accept')
  @HttpCode(200)
  async accept(
    @CurrentUser() user: AuthUser,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ) {
    const { tripId } = await this.invitationsService.accept(user, invitationId);
    return { message: 'Invitation accepted', tripId };
  }

  /** post /api/invitations/:invitationId/decline */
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
