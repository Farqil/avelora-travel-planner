import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { TripMember } from '../../trips/entities/trip-member.entity';
import { Trip } from '../../trips/entities/trip.entity';

/**
 * Money a member prepared or deposited for the trip (AR-36), e.g. a transfer to the group's cash.
 * It is tracked next to expenses but does not change who owes whom.
 */
@Entity('contributions')
export class Contribution {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Column()
  tripId: string;

  @ManyToOne(() => TripMember, { eager: true })
  member: TripMember;

  @Column()
  memberId: string;

  /** Whole rupiah. */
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
