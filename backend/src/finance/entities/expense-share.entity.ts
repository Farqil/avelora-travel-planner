import { Column, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { TripMember } from '../../trips/entities/trip-member.entity';
import { Expense } from './expense.entity';

/** One participant's part of an expense (AR-39). */
@Entity('expense_shares')
@Index(['expenseId', 'memberId'], { unique: true })
export class ExpenseShare {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Expense, (expense) => expense.shares, { onDelete: 'CASCADE' })
  expense: Expense;

  @Column()
  expenseId: string;

  @ManyToOne(() => TripMember, { eager: true })
  member: TripMember;

  @Column()
  memberId: string;

  /** Whole rupiah. */
  @Column({ type: 'integer' })
  amount: number;
}
