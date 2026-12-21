import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TripMember } from '../../trips/entities/trip-member.entity';
import { Trip } from '../../trips/entities/trip.entity';
import { ExpenseShare } from './expense-share.entity';

/** what the money was spent on */
export enum ExpenseCategory {
  TRANSPORT = 'TRANSPORT',
  ACCOMMODATION = 'ACCOMMODATION',
  FOOD = 'FOOD',
  ACTIVITY = 'ACTIVITY',
  SOUVENIR = 'SOUVENIR',
  OTHER = 'OTHER',
}

// planned up front as the fixed cost: these expenses don't use up the spendable budget
export const FIXED_CATEGORIES: ExpenseCategory[] = [
  ExpenseCategory.TRANSPORT,
  ExpenseCategory.ACCOMMODATION,
];

/** personal: the payer carries it; shared: split between chosen people (ar-38) */
export enum ExpenseType {
  PERSONAL = 'PERSONAL',
  SHARED = 'SHARED',
}

/** money actually spent during the trip (ar-37) */
@Entity('expenses')
// the expenses list filters by trip and sorts by date
@Index(['tripId', 'spentOn'])
export class Expense {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Column()
  tripId: string;

  @Column({ length: 120 })
  title: string;

  @Column({
    type: 'enum',
    enum: ExpenseCategory,
    default: ExpenseCategory.OTHER,
  })
  category: ExpenseCategory;

  @Column({ type: 'enum', enum: ExpenseType })
  type: ExpenseType;

  // whole rupiah: integers avoid floating-point rounding with money
  @Column({ type: 'integer' })
  amount: number;

  // 'yyyy-mm-dd', like trip dates
  @Column({ type: 'date' })
  spentOn: string;

  // who paid; a member with expenses can't be removed
  @ManyToOne(() => TripMember, { eager: true })
  paidBy: TripMember;

  @Index()
  @Column()
  paidById: string;

  // who carries how much; the shares always add up to the amount
  @OneToMany(() => ExpenseShare, (share) => share.expense, { cascade: true })
  shares: ExpenseShare[];

  // photo or pdf of the receipt, e.g. "/uploads/receipts/<uuid>.pdf"
  @Column({ type: 'varchar', nullable: true })
  receiptUrl: string | null;

  // who recorded it: they may edit it even as a viewer
  @Column()
  createdById: string;

  @CreateDateColumn()
  createdAt: Date;
}
