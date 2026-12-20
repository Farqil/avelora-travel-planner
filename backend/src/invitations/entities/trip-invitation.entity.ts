import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TripMember, TripRole } from '../../trips/entities/trip-member.entity';
import { Trip } from '../../trips/entities/trip.entity';
import { User } from '../../users/entities/user.entity';

export enum InvitationStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
  CANCELLED = 'CANCELLED',
}

/**
 * An invitation to join a trip (AR-13), addressed to an email address.
 * The invitee sees it after logging in (or signing up) with that email, so no secret link is needed.
 *
 * If guestMemberId is set, accepting links that existing guest participant to the invitee's account
 * instead of adding a new member, so the guest's history stays attached (AR-52, AR-53).
 */
@Entity('trip_invitations')
// At most one open invitation per email per trip. Answered invitations stay as history.
@Index(['tripId', 'email'], { unique: true, where: `"status" = 'PENDING'` })
export class TripInvitation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Column()
  tripId: string;

  /** Always stored lower-case, like User.email. */
  @Column()
  email: string;

  /** The role the invitee gets on accepting. Never OWNER: a trip has one owner. */
  @Column({ type: 'enum', enum: TripRole })
  role: TripRole;

  /** The guest participant this invitation claims, if any. Removing the guest removes the invitation. */
  @ManyToOne(() => TripMember, { nullable: true, onDelete: 'CASCADE' })
  guestMember: TripMember | null;

  @Column({ type: 'uuid', nullable: true })
  guestMemberId: string | null;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  invitedBy: User;

  @Column()
  invitedById: string;

  @Column({ type: 'enum', enum: InvitationStatus, default: InvitationStatus.PENDING })
  status: InvitationStatus;

  @CreateDateColumn()
  createdAt: Date;

  /** When the invitee accepted or declined, or an editor cancelled it. */
  @Column({ type: 'timestamptz', nullable: true })
  respondedAt: Date | null;
}
