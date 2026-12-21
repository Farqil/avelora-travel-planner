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
import { roleLabel, TripMember, TripRole } from '../trips/entities/trip-member.entity';
import { Trip } from '../trips/entities/trip.entity';
import { CreateGuestDto, UpdateMemberRoleDto } from './dto/member.dto';

/**
 * Who may do what (on top of TripRoleGuard's minimum role):
 * - add a guest:          OWNER, EDITOR
 * - change a role:        OWNER only, never the owner's own role, never a guest's
 * - remove a member:      OWNER removes anyone but themselves; EDITOR removes guests;
 *                         anyone except the OWNER may leave (remove themselves);
 *                         never while the member has expenses or contributions
 */
@Injectable()
export class MembersService {
  private readonly webUrl: string;

  constructor(
    private readonly mail: MailService,
    @InjectRepository(TripMember) private readonly members: Repository<TripMember>,
    @InjectRepository(Trip) private readonly trips: Repository<Trip>,
    config: ConfigService,
  ) {
    this.webUrl = config.get<string>('WEB_URL', 'http://localhost:5173');
  }

  /**
   * Adds a participant without an account (AR-14). Guests can't log in, so their role is never used;
   * they are counted in the trip (and later in budgets and expenses) like everyone else.
   */
  addGuest(tripId: string, dto: CreateGuestDto): Promise<TripMember> {
    return this.members.save(
      this.members.create({
        tripId,
        userId: null,
        displayName: dto.displayName,
        role: TripRole.VIEWER,
      }),
    );
  }

  /** The owner gives a member another role (UR-07) and the member gets an email about it. */
  async changeRole(tripId: string, memberId: string, dto: UpdateMemberRoleDto): Promise<TripMember> {
    const member = await this.findInTrip(tripId, memberId);
    if (member.role === TripRole.OWNER) {
      throw new BadRequestException("The owner's role can't be changed");
    }
    if (member.isGuest) {
      throw new BadRequestException('Guests have no account, so they have no role. Invite them instead');
    }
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

  /** Removes a member, or lets a member leave. See the class comment for who may do it. */
  async remove(me: TripMember, memberId: string): Promise<void> {
    const member = await this.findInTrip(me.tripId, memberId);
    if (member.role === TripRole.OWNER) {
      throw new BadRequestException("The owner can't leave or be removed. Delete the trip instead");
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

    // Their money records would lose their owner and every balance would be wrong.
    const { manager } = this.members;
    const hasMoney =
      (await manager.existsBy(Expense, { paidById: member.id })) ||
      (await manager.existsBy(ExpenseShare, { memberId: member.id })) ||
      (await manager.existsBy(Contribution, { memberId: member.id }));
    if (hasMoney) {
      throw new ConflictException(
        `${member.displayName} has expenses or contributions in this trip. Delete or move those first`,
      );
    }

    await this.members.delete(member.id);
  }

  private async findInTrip(tripId: string, memberId: string): Promise<TripMember> {
    const member = await this.members.findOneBy({ id: memberId, tripId });
    if (!member) throw new NotFoundException('Member not found in this trip');
    return member;
  }
}
