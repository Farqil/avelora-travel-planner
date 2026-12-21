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
import { Pricing } from './pricing';

// how a leg is travelled
export enum TransportMode {
  PLANE = 'PLANE',
  TRAIN = 'TRAIN',
  BUS = 'BUS',
  FERRY = 'FERRY',
  CAR = 'CAR',
  MOTORBIKE = 'MOTORBIKE',
  OTHER = 'OTHER',
}

// one leg of the journey (ar-22, ar-23): plane there, ferry over, plane back
@Entity('transport_plans')
export class TransportPlan extends PriceSource {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Index()
  @Column()
  tripId: string;

  @Column({ type: 'enum', enum: TransportMode })
  mode: TransportMode;

  // e.g. "Surabaya, East Java, Indonesia"
  @Column({ length: 120 })
  origin: string;

  @Column({ length: 120 })
  destination: string;

  // 'yyyy-mm-dd' and 'hh:mm', local time at departure
  @Column({ type: 'date', nullable: true })
  departureDate: string | null;

  @Column({ type: 'varchar', length: 5, nullable: true })
  departureTime: string | null;

  // round trip (pp): the price covers both ways, and the way back has its own day and time
  @Column({ default: false })
  roundTrip: boolean;

  @Column({ type: 'date', nullable: true })
  returnDate: string | null;

  @Column({ type: 'varchar', length: 5, nullable: true })
  returnTime: string | null;

  // airline or company and number, e.g. "Lion Air JT-650"
  @Column({ type: 'varchar', length: 100, nullable: true })
  operator: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  // whole rupiah
  @Column({ type: 'integer' })
  price: number;

  @Column({ type: 'enum', enum: Pricing })
  pricing: Pricing;

  @CreateDateColumn()
  createdAt: Date;
}
