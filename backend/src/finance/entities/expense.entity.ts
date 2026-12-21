import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TripMember } from '../../trips/entities/trip-member.entity';
import { Trip } from '../../trips/entities/trip.entity';
import { ExpenseShare } from './expense-share.entity';

export enum ExpenseCategory {
  TRANSPORT = 'TRANSPORT',
  ACCOMMODATION = 'ACCOMMODATION',
  FOOD = 'FOOD',
  ACTIVITY = 'ACTIVITY',
  SOUVENIR = 'SOUVENIR',
  OTHER = 'OTHER',
}

/**
 * Transport and accommodation are planned up front (Planning tab) and are the trip's fixed costs.
 * Expenses in these categories record who actually paid them, but don't use up the flexible budget.
 */
export const FIXED_CATEGORIES: ExpenseCategory[] = [
  ExpenseCategory.TRANSPORT,
  ExpenseCategory.ACCOMMODATION,
];

/** PERSONAL: only the payer carries it. SHARED: split between chosen participants (AR-38). */
export enum ExpenseType {
  PERSONAL = 'PERSONAL',
  SHARED = 'SHARED',
}

/** Money actually spent during the trip (AR-37). */
@Entity('expenses')
export class Expense {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  trip: Trip;

  @Column()
  tripId: string;

  @Column({ length: 120 })
  title: string;

  @Column({ type: 'enum', enum: ExpenseCategory, default: ExpenseCategory.OTHER })
  category: ExpenseCategory;

  @Column({ type: 'enum', enum: ExpenseType })
  type: ExpenseType;

  /** Whole rupiah. Integers avoid floating-point rounding errors with money. */
  @Column({ type: 'integer' })
  amount: number;

  /** 'YYYY-MM-DD', like trip dates. */
  @Column({ type: 'date' })
  spentOn: string;

  /** The member who paid. A member with expenses can't be removed from the trip. */
  @ManyToOne(() => TripMember, { eager: true })
  paidBy: TripMember;

  @Column()
  paidById: string;

  /** Who carries how much of the amount. The shares always add up to `amount`. */
  @OneToMany(() => ExpenseShare, (share) => share.expense, { cascade: true })
  shares: ExpenseShare[];

  /** Photo or PDF of the receipt, e.g. "/uploads/receipts/<uuid>.pdf". */
  @Column({ type: 'varchar', nullable: true })
  receiptUrl: string | null;

  /** The user who recorded it: they may edit it even as a viewer. */
  @Column()
  createdById: string;

  @CreateDateColumn()
  createdAt: Date;
}
