import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TripsModule } from '../trips/trips.module';
import { BudgetAllocation } from './entities/budget-allocation.entity';
import { SpendingPlan } from './entities/spending-plan.entity';
import { StayPlan } from './entities/stay-plan.entity';
import { TransportPlan } from './entities/transport-plan.entity';
import { PlanningController } from './planning.controller';
import { PlanningService } from './planning.service';

// the plan and the budget; finance and itinerary read the plan through PlanningService
@Module({
  imports: [
    TypeOrmModule.forFeature([
      TransportPlan,
      StayPlan,
      SpendingPlan,
      BudgetAllocation,
    ]),
    TripsModule,
  ],
  controllers: [PlanningController],
  providers: [PlanningService],
  exports: [PlanningService],
})
export class PlanningModule {}
