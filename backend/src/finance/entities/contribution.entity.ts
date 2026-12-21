import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TripMember } from '../../trips/entities/trip-member.entity';
import { Trip } from '../../trips/entities/trip.entity';

/** money a member prepared for the trip (ar-36) */
@Entity('contributions')
export class Contribution {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Index()
  @Column()
  tripId: string;

  @ManyToOne(() => TripMember, { eager: true })
  member: TripMember;

  // indexed: removing a member checks for their contributions
  @Index()
  @Column()
  memberId: string;

  // whole rupiah
  @Column({ type: 'integer' })
  amount: number;

  @Column({ type: 'varchar', length: 200, nullable: true })
  note: string | null;

  @Column({ type: 'date' })
  paidOn: string;

  @Column()
  createdById: string;

  @CreateDateColumn()
  createdAt: Date;
}
