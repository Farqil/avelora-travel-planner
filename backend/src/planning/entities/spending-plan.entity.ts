import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ExpenseCategory } from '../../finance/entities/expense.entity';
import { Trip } from '../../trips/entities/trip.entity';
import { Pricing } from './pricing';

// what the spendable budget is for: everything but transport and accommodation
export const SPENDING_CATEGORIES = [
  ExpenseCategory.FOOD,
  ExpenseCategory.ACTIVITY,
  ExpenseCategory.SOUVENIR,
  ExpenseCategory.OTHER,
] as const;
export type SpendingCategory = (typeof SPENDING_CATEGORIES)[number];

/** a planned meal, activity, souvenir or other cost; with a day it is on the itinerary */
@Entity('spending_plans')
export class SpendingPlan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Index()
  @Column()
  tripId: string;

  @Column({ type: 'enum', enum: ExpenseCategory })
  category: SpendingCategory;

  @Column({ length: 120 })
  title: string;

  // 'yyyy-mm-dd', optional: souvenirs usually have no day
  @Column({ type: 'date', nullable: true })
  date: string | null;

  // 'hh:mm' local time; only with a date, and an end only with a start
  @Column({ type: 'varchar', length: 5, nullable: true })
  startTime: string | null;

  @Column({ type: 'varchar', length: 5, nullable: true })
  endTime: string | null;

  // typed freely: "Pantai Senggigi"
  @Column({ type: 'varchar', length: 200, nullable: true })
  place: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  // estimated, whole rupiah
  @Column({ type: 'integer' })
  price: number;

  @Column({ type: 'enum', enum: Pricing })
  pricing: Pricing;

  @CreateDateColumn()
  createdAt: Date;
}
