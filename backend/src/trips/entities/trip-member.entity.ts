import { Expose } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Trip } from './trip.entity';

export enum TripRole {
  OWNER = 'OWNER',
  EDITOR = 'EDITOR',
  VIEWER = 'VIEWER',
}

/** Higher number = more rights. Used by TripRoleGuard. */
export const ROLE_RANK: Record<TripRole, number> = {
  [TripRole.VIEWER]: 1,
  [TripRole.EDITOR]: 2,
  [TripRole.OWNER]: 3,
};

/** Roles that can be given by an invitation or a role change. A trip has exactly one OWNER, its creator. */
export const ASSIGNABLE_ROLES = [TripRole.EDITOR, TripRole.VIEWER] as const;

/** "EDITOR" -> "Editor", for emails. */
export function roleLabel(role: TripRole): string {
  return role.charAt(0) + role.slice(1).toLowerCase();
}

/**
 * A participant of a trip. Either a registered user (userId set) or a guest without an account (userId null).
 * Expenses, splits and contributions point at the member, not the user, so a guest's data
 * stays the same when the guest later joins with a real account (AR-52, AR-53).
 */
@Entity('trip_members')
// One row per user per trip (AR-54). Postgres allows many NULLs, so many guests are fine.
@Index(['tripId', 'userId'], { unique: true })
export class TripMember {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, (trip) => trip.members, { onDelete: 'CASCADE' })
  trip: Trip;

  @Column()
  tripId: string;

  @ManyToOne(() => User, { nullable: true, eager: true })
  user: User | null;

  @Column({ type: 'uuid', nullable: true })
  userId: string | null;

  /** Shown everywhere in the trip. Copied from the user's name when a user joins. */
  @Column({ length: 100 })
  displayName: string;

  @Column({ type: 'enum', enum: TripRole, default: TripRole.VIEWER })
  role: TripRole;

  /** Personal budget target in rupiah (AR-32). */
  @Column({ type: 'integer', default: 0 })
  budgetTarget: number;

  @CreateDateColumn()
  joinedAt: Date;

  /** Sent in every JSON response (getters are left out unless marked with @Expose). */
  @Expose()
  get isGuest(): boolean {
    return this.userId === null;
  }
}
