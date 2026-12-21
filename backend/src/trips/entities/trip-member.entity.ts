import { Expose } from 'class-transformer';
import {
  AfterLoad,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Trip } from './trip.entity';

// what a member may do in a trip
export enum TripRole {
  OWNER = 'OWNER',
  EDITOR = 'EDITOR',
  VIEWER = 'VIEWER',
}

// higher number = more rights, compared by TripRoleGuard
export const ROLE_RANK: Record<TripRole, number> = {
  [TripRole.VIEWER]: 1,
  [TripRole.EDITOR]: 2,
  [TripRole.OWNER]: 3,
};

// roles an invitation or role change can give; the owner is always the creator
export const ASSIGNABLE_ROLES = [TripRole.EDITOR, TripRole.VIEWER] as const;

// "EDITOR" -> "Editor", for emails
export function roleLabel(role: TripRole): string {
  return role.charAt(0) + role.slice(1).toLowerCase();
}

// a traveller in a trip: a user, or a guest without an account (userId null)
@Entity('trip_members')
// one row per user per trip (ar-54); postgres allows many nulls, so many guests are fine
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

  // indexed: "my trips" looks members up by user
  @Index()
  @Column({ type: 'uuid', nullable: true })
  userId: string | null;

  // the name shown in the trip; copied from the account when a user joins
  @Column({ length: 100 })
  displayName: string;

  @Column({ type: 'enum', enum: TripRole, default: TripRole.VIEWER })
  role: TripRole;

  @CreateDateColumn()
  joinedAt: Date;

  // a member with an account always shows the account's current name
  @AfterLoad()
  useAccountName(): void {
    if (this.user) this.displayName = this.user.name;
  }

  // true for a guest; @Expose sends this getter in json
  @Expose()
  get isGuest(): boolean {
    return this.userId === null;
  }
}
