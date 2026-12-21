import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, IsNull, Repository } from 'typeorm';
import { isUniqueViolation } from '../common/db';
import type { AuthUser } from '../common/types';
import { MailService } from '../mail/mail.service';
import { roleLabel, TripMember } from '../trips/entities/trip-member.entity';
import { Trip } from '../trips/entities/trip.entity';
import { UsersService } from '../users/users.service';
import { CreateInvitationDto } from './dto/invitation.dto';
import {
  InvitationStatus,
  TripInvitation,
} from './entities/trip-invitation.entity';

/** invitations by email (ar-13) with email notifications (ar-46) */
@Injectable()
export class InvitationsService {
  private readonly webUrl: string;

  constructor(
    private readonly dataSource: DataSource,
    private readonly mail: MailService,
    private readonly usersService: UsersService,
    @InjectRepository(TripInvitation)
    private readonly invitations: Repository<TripInvitation>,
    @InjectRepository(TripMember)
    private readonly members: Repository<TripMember>,
    @InjectRepository(Trip) private readonly trips: Repository<Trip>,
    config: ConfigService,
  ) {
    this.webUrl = config.get<string>('WEB_URL', 'http://localhost:5173');
  }

  /** invites someone by email and emails them; `me` is the inviter */
  async invite(
    me: TripMember,
    dto: CreateInvitationDto,
  ): Promise<TripInvitation> {
    const { tripId } = me;

    // no duplicates (ar-54): not already a member, no open invitation yet
    const invitee = await this.usersService.findByEmail(dto.email);
    if (
      invitee &&
      (await this.members.existsBy({ tripId, userId: invitee.id }))
    ) {
      throw new ConflictException(`${dto.email} is already on this trip`);
    }
    const alreadyInvited = new ConflictException(
      `${dto.email} already has an open invitation to this trip`,
    );
    if (
      await this.invitations.existsBy({
        tripId,
        email: dto.email,
        status: InvitationStatus.PENDING,
      })
    ) {
      throw alreadyInvited;
    }
    const guest = dto.guestMemberId
      ? await this.findClaimableGuest(tripId, dto.guestMemberId)
      : null;

    let id: string;
    try {
      ({ id } = await this.invitations.save(
        this.invitations.create({
          tripId,
          email: dto.email,
          role: dto.role,
          guestMemberId: guest?.id ?? null,
          invitedById: me.userId!,
        }),
      ));
    } catch (error) {
      // two invites racing: the partial unique index lets only one through
      if (isUniqueViolation(error)) throw alreadyInvited;
      throw error;
    }

    const trip = await this.trips.findOneByOrFail({ id: tripId });
    await this.mail.send({
      to: dto.email,
      subject: `${me.displayName} invited you to "${trip.title}" on Avelora`,
      text: [
        'Hi,',
        '',
        `${me.displayName} invited you to plan "${trip.title}" together on Avelora, as ${roleLabel(dto.role)}.`,
        ...(guest
          ? [
              `You are already on this trip as the guest "${guest.displayName}". Accepting links that history to your account.`,
            ]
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

  /** a trip's open invitations, newest first */
  listForTrip(tripId: string): Promise<TripInvitation[]> {
    return this.invitations.find({
      where: { tripId, status: InvitationStatus.PENDING },
      relations: { invitedBy: true, guestMember: true },
      order: { createdAt: 'DESC' },
    });
  }

  /** withdraws an open invitation; the row stays as history, marked cancelled */
  async cancel(tripId: string, invitationId: string): Promise<void> {
    const invitation = await this.findPending({ id: invitationId, tripId });
    await this.answer(invitation.id, InvitationStatus.CANCELLED);
  }

  /** open invitations sent to my email, with the trip and the sender */
  listMine(user: AuthUser): Promise<TripInvitation[]> {
    return this.invitations.find({
      where: { email: user.email, status: InvitationStatus.PENDING },
      relations: { trip: true, invitedBy: true, guestMember: true },
      order: { createdAt: 'DESC' },
    });
  }

  /** joins the trip; claiming a guest reuses the guest's row so their history stays */
  async accept(
    user: AuthUser,
    invitationId: string,
  ): Promise<{ tripId: string }> {
    // only the invitee may answer: for anyone else it is "not found"
    const invitation = await this.findPending({
      id: invitationId,
      email: user.email,
    });
    const account = await this.usersService.findById(user.id);
    const { tripId } = invitation;

    // all writes or none: never a member while the invitation still looks open
    await this.dataSource.transaction(async (manager) => {
      if (await manager.existsBy(TripMember, { tripId, userId: user.id })) {
        throw new ConflictException('You are already a member of this trip');
      }

      // close the invitation first; of two accepts racing, only one changes the row
      const closed = await manager.update(
        TripInvitation,
        { id: invitation.id, status: InvitationStatus.PENDING },
        { status: InvitationStatus.ACCEPTED, respondedAt: new Date() },
      );
      if (!closed.affected) {
        throw new ConflictException('This invitation was already answered');
      }

      const joined = {
        userId: user.id,
        displayName: account.name,
        role: invitation.role,
      };
      if (invitation.guestMemberId) {
        // only a guest that is still a guest can be claimed
        const claimed = await manager.update(
          TripMember,
          { id: invitation.guestMemberId, userId: IsNull() },
          joined,
        );
        if (!claimed.affected) {
          throw new ConflictException(
            'That guest already joined with an account',
          );
        }
      } else {
        await manager.insert(TripMember, { tripId, ...joined });
      }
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

  /** says no to an invitation */
  async decline(user: AuthUser, invitationId: string): Promise<void> {
    const invitation = await this.findPending({
      id: invitationId,
      email: user.email,
    });
    await this.answer(invitation.id, InvitationStatus.DECLINED);
  }

  // closes an open invitation with the given answer
  private async answer(id: string, status: InvitationStatus): Promise<void> {
    await this.invitations.update(
      { id, status: InvitationStatus.PENDING },
      { status, respondedAt: new Date() },
    );
  }

  // an open invitation: 404 if none matches, 409 if it was already answered
  private async findPending(
    where: FindOptionsWhere<TripInvitation>,
  ): Promise<TripInvitation> {
    const invitation = await this.invitations.findOne({
      where,
      relations: { trip: true, invitedBy: true },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (invitation.status !== InvitationStatus.PENDING) {
      throw new ConflictException(
        `This invitation was already ${invitation.status.toLowerCase()}`,
      );
    }
    return invitation;
  }

  // a guest of this trip with no account and no other open invitation
  private async findClaimableGuest(
    tripId: string,
    memberId: string,
  ): Promise<TripMember> {
    const guest = await this.members.findOneBy({ id: memberId, tripId });
    if (!guest) {
      throw new NotFoundException('Guest participant not found in this trip');
    }
    if (!guest.isGuest) {
      throw new BadRequestException(
        `${guest.displayName} already has an account`,
      );
    }
    if (
      await this.invitations.existsBy({
        guestMemberId: guest.id,
        status: InvitationStatus.PENDING,
      })
    ) {
      throw new ConflictException(
        `${guest.displayName} already has an open invitation`,
      );
    }
    return guest;
  }
}
