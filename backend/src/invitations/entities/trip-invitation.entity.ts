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

/** where an invitation is in its life */
export enum InvitationStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
  CANCELLED = 'CANCELLED',
}

/** an invitation to a trip by email; may claim a guest (ar-13, ar-52) */
@Entity('trip_invitations')
// at most one open invitation per email per trip; answered ones stay as history
@Index(['tripId', 'email'], { unique: true, where: `"status" = 'PENDING'` })
// "my invitations" looks them up by email and status
@Index(['email', 'status'])
export class TripInvitation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Column()
  tripId: string;

  // always lower-case, like user.email
  @Column()
  email: string;

  // the role given on accepting; never owner
  @Column({ type: 'enum', enum: TripRole })
  role: TripRole;

  // the guest this invitation claims; removing the guest removes the invitation
  @ManyToOne(() => TripMember, { nullable: true, onDelete: 'CASCADE' })
  guestMember: TripMember | null;

  @Column({ type: 'uuid', nullable: true })
  guestMemberId: string | null;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  invitedBy: User;

  @Column()
  invitedById: string;

  @Column({
    type: 'enum',
    enum: InvitationStatus,
    default: InvitationStatus.PENDING,
  })
  status: InvitationStatus;

  @CreateDateColumn()
  createdAt: Date;

  // when it was accepted, declined or cancelled
  @Column({ type: 'timestamptz', nullable: true })
  respondedAt: Date | null;
}
