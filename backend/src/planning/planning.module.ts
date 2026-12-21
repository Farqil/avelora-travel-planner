import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TripsModule } from '../trips/trips.module';
import { SpendingPlan } from './entities/spending-plan.entity';
import { StayPlan } from './entities/stay-plan.entity';
import { TransportPlan } from './entities/transport-plan.entity';
import { PlanningController } from './planning.controller';
import { PlanningService } from './planning.service';

@Module({
  imports: [TypeOrmModule.forFeature([TransportPlan, StayPlan, SpendingPlan]), TripsModule],
  controllers: [PlanningController],
  providers: [PlanningService],
  // The finance summary compares spending with the plan and the budget.
  exports: [PlanningService],
})
export class PlanningModule {}
