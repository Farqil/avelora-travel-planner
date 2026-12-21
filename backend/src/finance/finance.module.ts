import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlanningModule } from '../planning/planning.module';
import { TripsModule } from '../trips/trips.module';
import { Contribution } from './entities/contribution.entity';
import { ExpenseShare } from './entities/expense-share.entity';
import { Expense } from './entities/expense.entity';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './expenses.service';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';

@Module({
  // TripsModule gives the Trip/TripMember repositories and TripRoleGuard; MailService is global.
  imports: [TypeOrmModule.forFeature([Expense, ExpenseShare, Contribution]), TripsModule, PlanningModule],
  controllers: [ExpensesController, FinanceController],
  providers: [ExpensesService, FinanceService],
})
export class FinanceModule {}
