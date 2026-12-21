import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Trip } from '../../trips/entities/trip.entity';
import { PriceSource } from './price-source';

/**
 * A place to stay (AR-24, AR-25). Priced like hotel offers are: per room per night,
 * so the total is price x nights x rooms, split equally between the travellers.
 */
@Entity('stay_plans')
export class StayPlan extends PriceSource {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Column()
  tripId: string;

  /** E.g. "Villa Senggigi". */
  @Column({ length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  location: string | null;

  /** 'YYYY-MM-DD'. Check-out is after check-in; the difference is the number of nights. */
  @Column({ type: 'date' })
  checkIn: string;

  @Column({ type: 'date' })
  checkOut: string;

  @Column({ type: 'integer', default: 1 })
  rooms: number;

  /** Whole rupiah, for one room for one night. */
  @Column({ type: 'integer' })
  pricePerNight: number;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
