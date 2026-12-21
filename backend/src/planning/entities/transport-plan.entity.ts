import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Trip } from '../../trips/entities/trip.entity';
import { PriceSource } from './price-source';
import { Pricing } from './pricing';

export enum TransportMode {
  PLANE = 'PLANE',
  TRAIN = 'TRAIN',
  BUS = 'BUS',
  FERRY = 'FERRY',
  CAR = 'CAR',
  MOTORBIKE = 'MOTORBIKE',
  OTHER = 'OTHER',
}

/**
 * One leg of the journey (AR-22, AR-23). A trip can have several:
 * plane there, ferry to the island, plane back.
 */
@Entity('transport_plans')
export class TransportPlan extends PriceSource {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Column()
  tripId: string;

  @Column({ type: 'enum', enum: TransportMode })
  mode: TransportMode;

  /** Where this leg starts, e.g. "Surabaya (SUB)". */
  @Column({ length: 120 })
  origin: string;

  @Column({ length: 120 })
  destination: string;

  /** 'YYYY-MM-DD' and 'HH:MM', local time at departure: no time-zone conversion. */
  @Column({ type: 'date', nullable: true })
  departureDate: string | null;

  @Column({ type: 'varchar', length: 5, nullable: true })
  departureTime: string | null;

  /** Airline, train or bus company, flight number... e.g. "Lion Air JT-650". */
  @Column({ type: 'varchar', length: 100, nullable: true })
  operator: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  /** Whole rupiah. */
  @Column({ type: 'integer' })
  price: number;

  @Column({ type: 'enum', enum: Pricing })
  pricing: Pricing;

  @CreateDateColumn()
  createdAt: Date;
}
