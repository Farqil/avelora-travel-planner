import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Trip } from '../../trips/entities/trip.entity';
import { PriceSource } from './price-source';

// a place to stay (ar-24, ar-25): price per room per night, like hotel offers
@Entity('stay_plans')
export class StayPlan extends PriceSource {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Index()
  @Column()
  tripId: string;

  // e.g. "Villa Senggigi"
  @Column({ length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  location: string | null;

  // 'yyyy-mm-dd'; check-out minus check-in = nights
  @Column({ type: 'date' })
  checkIn: string;

  @Column({ type: 'date' })
  checkOut: string;

  @Column({ type: 'integer', default: 1 })
  rooms: number;

  // how many people share one room
  @Column({ type: 'integer', nullable: true })
  peoplePerRoom: number | null;

  // 'hh:mm' check-in and check-out times, shown on the itinerary
  @Column({ type: 'varchar', length: 5, nullable: true })
  checkInTime: string | null;

  @Column({ type: 'varchar', length: 5, nullable: true })
  checkOutTime: string | null;

  // whole rupiah, one room for one night
  @Column({ type: 'integer' })
  pricePerNight: number;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
