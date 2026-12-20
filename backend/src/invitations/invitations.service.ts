import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import type { AuthUser } from '../common/types';
import { MailService } from '../mail/mail.service';
import { roleLabel, TripMember } from '../trips/entities/trip-member.entity';
import { Trip } from '../trips/entities/trip.entity';
import { UsersService } from '../users/users.service';
import { CreateInvitationDto } from './dto/invitation.dto';
import { InvitationStatus, TripInvitation } from './entities/trip-invitation.entity';

@Injectable()
export class InvitationsService {
  private readonly webUrl: string;

  constructor(
    private readonly dataSource: DataSource,
    private readonly mail: MailService,
    private readonly usersService: UsersService,
    @InjectRepository(TripInvitation) private readonly invitations: Repository<TripInvitation>,
    @InjectRepository(TripMember) private readonly members: Repository<TripMember>,
    @InjectRepository(Trip) private readonly trips: Repository<Trip>,
    config: ConfigService,
  ) {
    this.webUrl = config.get<string>('WEB_URL', 'http://localhost:5173');
  }

  /**
   * Invites someone by email (AR-13) and emails them (AR-46).
   * `me` is the inviter's membership, already checked by TripRoleGuard.
   */
  async invite(me: TripMember, dto: CreateInvitationDto): Promise<TripInvitation> {
    const { tripId } = me;

    // Duplicate prevention (AR-54): no second membership, no second open invitation.
    const invitee = await this.usersService.findByEmail(dto.email);
    if (invitee && (await this.members.existsBy({ tripId, userId: invitee.id }))) {
      throw new ConflictException(`${dto.email} is already on this trip`);
    }
    if (
      await this.invitations.existsBy({ tripId, email: dto.email, status: InvitationStatus.PENDING })
    ) {
      throw new ConflictException(`${dto.email} already has an open invitation to this trip`);
    }
    const guest = dto.guestMemberId
      ? await this.findClaimableGuest(tripId, dto.guestMemberId)
      : null;

    const { id } = await this.invitations.save(
      this.invitations.create({
        tripId,
        email: dto.email,
        role: dto.role,
        guestMemberId: guest?.id ?? null,
        invitedById: me.userId!,
      }),
    );

    const trip = await this.trips.findOneByOrFail({ id: tripId });
    await this.mail.send({
      to: dto.email,
      subject: `${me.displayName} invited you to "${trip.title}" on Avelora`,
      text: [
        'Hi,',
        '',
        `${me.displayName} invited you to plan "${trip.title}" together on Avelora, as ${roleLabel(dto.role)}.`,
        ...(guest
          ? [`You are already on this trip as the guest "${guest.displayName}". Accepting links that history to your account.`]
          : []),
        '',
        `See and accept your invitations: ${this.webUrl}/invitations`,
        `No account yet? Sign up with this email address (${dto.email}) and the invitation will be waiting.`,
      ].join('\n'),
    });

    return this.invitations.findOneOrFail({
      where: { id },
      relations: { invitedBy: true, guestMember: true },
    });
  }

  /** Open invitations of a trip, newest first, for its members page. */
  listForTrip(tripId: string): Promise<TripInvitation[]> {
    return this.invitations.find({
      where: { tripId, status: InvitationStatus.PENDING },
      relations: { invitedBy: true, guestMember: true },
      order: { createdAt: 'DESC' },
    });
  }

  /** Withdraws an open invitation. The row stays, marked CANCELLED. */
  async cancel(tripId: string, invitationId: string): Promise<void> {
    const invitation = await this.findPending({ id: invitationId, tripId });
    await this.invitations.update(invitation.id, {
      status: InvitationStatus.CANCELLED,
      respondedAt: new Date(),
    });
  }

  /** Open invitations sent to the logged-in user's email, with the trip and who sent them. */
  listMine(user: AuthUser): Promise<TripInvitation[]> {
    return this.invitations.find({
      where: { email: user.email, status: InvitationStatus.PENDING },
      relations: { trip: true, invitedBy: true, guestMember: true },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Joins the trip. If the invitation claims a guest, the guest's existing member row gets this
   * user's account instead of a new row being added: anything recorded for the guest (later:
   * expenses, contributions) keeps pointing at the same member id (AR-52, AR-53).
   */
  async accept(user: AuthUser, invitationId: string): Promise<{ tripId: string }> {
    // Only the invitee may answer: an invitation for another email is "not found" for everyone else.
    const invitation = await this.findPending({ id: invitationId, email: user.email });
    const account = await this.usersService.findById(user.id);
    const { tripId } = invitation;

    // Both writes or neither: the user never ends up a member while the invitation still looks open.
    await this.dataSource.transaction(async (manager) => {
      if (await manager.existsBy(TripMember, { tripId, userId: user.id })) {
        throw new ConflictException('You are already a member of this trip');
      }

      const joined = { userId: user.id, displayName: account.name, role: invitation.role };
      if (invitation.guestMemberId) {
        await manager.update(TripMember, invitation.guestMemberId, joined);
      } else {
        await manager.insert(TripMember, { tripId, ...joined });
      }

      await manager.update(TripInvitation, invitation.id, {
        status: InvitationStatus.ACCEPTED,
        respondedAt: new Date(),
      });
    });

    await this.mail.send({
      to: invitation.invitedBy.email,
      subject: `${account.name} joined "${invitation.trip.title}"`,
      text: [
        `${account.name} accepted your invitation and joined "${invitation.trip.title}" as ${roleLabel(invitation.role)}.`,
        '',
        `Open the trip: ${this.webUrl}/trips/${tripId}`,
      ].join('\n'),
    });

    return { tripId };
  }

  async decline(user: AuthUser, invitationId: string): Promise<void> {
    const invitation = await this.findPending({ id: invitationId, email: user.email });
    await this.invitations.update(invitation.id, {
      status: InvitationStatus.DECLINED,
      respondedAt: new Date(),
    });
  }

  /** An invitation that is still open. 404 if it doesn't match, 409 if it was already answered. */
  private async findPending(where: FindOptionsWhere<TripInvitation>): Promise<TripInvitation> {
    const invitation = await this.invitations.findOne({
      where,
      relations: { trip: true, invitedBy: true },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (invitation.status !== InvitationStatus.PENDING) {
      throw new ConflictException(`This invitation was already ${invitation.status.toLowerCase()}`);
    }
    return invitation;
  }

  /** A guest of this trip that has no account yet and no other open invitation. */
  private async findClaimableGuest(tripId: string, memberId: string): Promise<TripMember> {
    const guest = await this.members.findOneBy({ id: memberId, tripId });
    if (!guest) throw new NotFoundException('Guest participant not found in this trip');
    if (!guest.isGuest) {
      throw new BadRequestException(`${guest.displayName} already has an account`);
    }
    if (
      await this.invitations.existsBy({ guestMemberId: guest.id, status: InvitationStatus.PENDING })
    ) {
      throw new ConflictException(`${guest.displayName} already has an open invitation`);
    }
    return guest;
  }
}
