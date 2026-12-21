import {
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ExpenseCategory } from '../../finance/entities/expense.entity';
import { Trip } from '../../trips/entities/trip.entity';
import type { SpendingCategory } from './spending-plan.entity';

// how much of the budget each person sets aside for one category (food, activities…)
@Entity('budget_allocations')
@Index(['tripId', 'category'], { unique: true })
export class BudgetAllocation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Column()
  tripId: string;

  @Column({ type: 'enum', enum: ExpenseCategory })
  category: SpendingCategory;

  // whole rupiah per person
  @Column({ type: 'integer', default: 0 })
  amountPerPerson: number;
}
