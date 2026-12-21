import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Contribution } from '../finance/entities/contribution.entity';
import { ExpenseShare } from '../finance/entities/expense-share.entity';
import { Expense } from '../finance/entities/expense.entity';
import { MailService } from '../mail/mail.service';
import {
  roleLabel,
  TripMember,
  TripRole,
} from '../trips/entities/trip-member.entity';
import { Trip } from '../trips/entities/trip.entity';
import { CreateGuestDto, UpdateMemberRoleDto } from './dto/member.dto';

/** guests, roles and removing members, with the rules on who may do what */
@Injectable()
export class MembersService {
  private readonly webUrl: string;

  constructor(
    private readonly mail: MailService,
    @InjectRepository(TripMember)
    private readonly members: Repository<TripMember>,
    @InjectRepository(Trip) private readonly trips: Repository<Trip>,
    config: ConfigService,
  ) {
    this.webUrl = config.get<string>('WEB_URL', 'http://localhost:5173');
  }

  /** adds a traveller without an account (ar-14); counted everywhere like anyone else */
  addGuest(tripId: string, dto: CreateGuestDto): Promise<TripMember> {
    return this.members.save(
      this.members.create({
        tripId,
        userId: null,
        displayName: dto.displayName,
        // guests can't log in, so this role is never used
        role: TripRole.VIEWER,
      }),
    );
  }

  /** the owner gives a member another role (ur-07); the member gets an email */
  async changeRole(
    tripId: string,
    memberId: string,
    dto: UpdateMemberRoleDto,
  ): Promise<TripMember> {
    const member = await this.findInTrip(tripId, memberId);
    if (member.role === TripRole.OWNER) {
      throw new BadRequestException("The owner's role can't be changed");
    }
    if (member.isGuest) {
      throw new BadRequestException(
        'Guests have no account, so they have no role. Invite them instead',
      );
    }
    // same role: nothing to do and no email
    if (member.role === dto.role) return member;

    await this.members.update(member.id, { role: dto.role });

    const trip = await this.trips.findOneByOrFail({ id: tripId });
    await this.mail.send({
      to: member.user!.email,
      subject: `You are now ${roleLabel(dto.role)} of "${trip.title}"`,
      text: [
        `Your role in "${trip.title}" changed from ${roleLabel(member.role)} to ${roleLabel(dto.role)}.`,
        '',
        `Open the trip: ${this.webUrl}/trips/${tripId}`,
      ].join('\n'),
    });

    return this.findInTrip(tripId, memberId);
  }

  /** removes a member, or lets a member leave (rules in the class comment) */
  async remove(me: TripMember, memberId: string): Promise<void> {
    const member = await this.findInTrip(me.tripId, memberId);
    if (member.role === TripRole.OWNER) {
      throw new BadRequestException(
        "The owner can't leave or be removed. Delete the trip instead",
      );
    }

    const leaving = member.id === me.id;
    const ownerRemoving = me.role === TripRole.OWNER;
    const editorRemovingGuest = me.role === TripRole.EDITOR && member.isGuest;
    if (!leaving && !ownerRemoving && !editorRemovingGuest) {
      throw new ForbiddenException(
        me.role === TripRole.EDITOR
          ? 'Editors can only remove guests'
          : 'Only the owner can remove members',
      );
    }

    // money records would lose their owner and every balance would break
    const { manager } = this.members;
    const checks = await Promise.all([
      manager.existsBy(Expense, { paidById: member.id }),
      manager.existsBy(ExpenseShare, { memberId: member.id }),
      manager.existsBy(Contribution, { memberId: member.id }),
    ]);
    if (checks.some(Boolean)) {
      throw new ConflictException(
        `${member.displayName} has expenses or contributions in this trip. Delete or move those first`,
      );
    }

    await this.members.delete(member.id);
  }

  // a member of this trip, or 404
  private async findInTrip(
    tripId: string,
    memberId: string,
  ): Promise<TripMember> {
    const member = await this.members.findOneBy({ id: memberId, tripId });
    if (!member) throw new NotFoundException('Member not found in this trip');
    return member;
  }
}
