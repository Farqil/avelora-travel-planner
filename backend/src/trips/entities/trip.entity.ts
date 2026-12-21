import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TripMember } from './trip-member.entity';

export enum TripStatus {
  DRAFT = 'DRAFT',
  PLANNING = 'PLANNING',
  UPCOMING = 'UPCOMING',
  ONGOING = 'ONGOING',
  COMPLETED = 'COMPLETED',
}

@Entity('trips')
export class Trip {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** Departure city (AR-19). */
  @Column({ type: 'varchar', length: 120, nullable: true })
  origin: string | null;

  /** Destination city or country (AR-20). */
  @Column({ type: 'varchar', length: 120, nullable: true })
  destination: string | null;

  /** 'YYYY-MM-DD' strings: a trip date has no time zone. */
  @Column({ type: 'date', nullable: true })
  startDate: string | null;

  @Column({ type: 'date', nullable: true })
  endDate: string | null;

  @Column({ type: 'enum', enum: TripStatus, default: TripStatus.DRAFT })
  status: TripStatus;

  @Column({ type: 'varchar', nullable: true })
  coverUrl: string | null;

  /**
   * Budget per person in rupiah, the same for every traveller (AR-32). Owners and editors set it on
   * the Planning tab, and it can't be lower than the planned cost per person. 0 = not set yet.
   */
  @Column({ type: 'integer', default: 0 })
  budgetPerPerson: number;

  @Column()
  createdById: string;

  @OneToMany(() => TripMember, (member) => member.trip)
  members: TripMember[];

  /** Not a column: filled by list queries with the number of members. */
  memberCount?: number;

  /** Not a column: the caller's own membership, filled by list queries. */
  myMembership?: TripMember;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
