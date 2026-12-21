import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TripMember } from './trip-member.entity';

/** where a trip is in its life */
export enum TripStatus {
  DRAFT = 'DRAFT',
  PLANNING = 'PLANNING',
  UPCOMING = 'UPCOMING',
  ONGOING = 'ONGOING',
  COMPLETED = 'COMPLETED',
}

/** a trip: the shared workspace everything else belongs to */
@Entity('trips')
export class Trip {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  // departure city (ar-19)
  @Column({ type: 'varchar', length: 120, nullable: true })
  origin: string | null;

  // destination city or country (ar-20)
  @Column({ type: 'varchar', length: 120, nullable: true })
  destination: string | null;

  // 'yyyy-mm-dd': a trip date has no time zone
  @Column({ type: 'date', nullable: true })
  startDate: string | null;

  @Column({ type: 'date', nullable: true })
  endDate: string | null;

  @Column({ type: 'enum', enum: TripStatus, default: TripStatus.DRAFT })
  status: TripStatus;

  @Column({ type: 'varchar', nullable: true })
  coverUrl: string | null;

  // same budget for every traveller, in rupiah; 0 = not set (ar-32)
  @Column({ type: 'integer', default: 0 })
  budgetPerPerson: number;

  @Column()
  createdById: string;

  @OneToMany(() => TripMember, (member) => member.trip)
  members: TripMember[];

  // not columns: filled by the list query
  memberCount?: number;
  myMembership?: TripMember;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
