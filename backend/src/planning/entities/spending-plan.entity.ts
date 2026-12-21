import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ExpenseCategory } from '../../finance/entities/expense.entity';
import { Trip } from '../../trips/entities/trip.entity';
import { Pricing } from './pricing';

/** What the flexible part of the budget is for: everything but transport and accommodation. */
export const SPENDING_CATEGORIES = [
  ExpenseCategory.FOOD,
  ExpenseCategory.ACTIVITY,
  ExpenseCategory.SOUVENIR,
  ExpenseCategory.OTHER,
] as const;
export type SpendingCategory = (typeof SPENDING_CATEGORIES)[number];

/**
 * A planned food, activity, souvenir or other cost (AR-29, AR-33, AR-34), e.g. "Seafood dinner
 * in Jimbaran, Rp 150.000 per person" or "Snorkelling boat, Rp 1.200.000 for the group".
 * Unlike transport and accommodation, these come out of the flexible part of the budget.
 */
@Entity('spending_plans')
export class SpendingPlan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Column()
  tripId: string;

  @Column({ type: 'enum', enum: ExpenseCategory })
  category: SpendingCategory;

  @Column({ length: 120 })
  title: string;

  /** 'YYYY-MM-DD', optional: some plans have a day, souvenirs usually don't. */
  @Column({ type: 'date', nullable: true })
  date: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  /** Estimated price in whole rupiah. */
  @Column({ type: 'integer' })
  price: number;

  @Column({ type: 'enum', enum: Pricing })
  pricing: Pricing;

  @CreateDateColumn()
  createdAt: Date;
}
