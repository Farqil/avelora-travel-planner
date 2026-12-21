import { Module } from '@nestjs/common';
import { PlanningModule } from '../planning/planning.module';
import { TripsModule } from '../trips/trips.module';
import { ItineraryController } from './itinerary.controller';
import { ItineraryService } from './itinerary.service';

/** the itinerary reads trips and the plan */
@Module({
  imports: [TripsModule, PlanningModule],
  controllers: [ItineraryController],
  providers: [ItineraryService],
})
export class ItineraryModule {}
