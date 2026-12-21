import {
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TripMember } from '../../trips/entities/trip-member.entity';
import { Expense } from './expense.entity';

/** one person's part of an expense (ar-39) */
@Entity('expense_shares')
// one share per person per expense
@Index(['expenseId', 'memberId'], { unique: true })
export class ExpenseShare {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Expense, (expense) => expense.shares, {
    onDelete: 'CASCADE',
  })
  expense: Expense;

  @Column()
  expenseId: string;

  @ManyToOne(() => TripMember, { eager: true })
  member: TripMember;

  // indexed: "expenses of a member" and member removal look shares up by member
  @Index()
  @Column()
  memberId: string;

  // whole rupiah
  @Column({ type: 'integer' })
  amount: number;
}
