import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PlanningService, TripPlan } from '../planning/planning.service';
import { Trip } from '../trips/entities/trip.entity';
import { buildCalendar } from './ics';
import { buildItinerary, ItineraryDay, ItineraryEntry } from './itinerary.builder';

/** GET /trips/:tripId/itinerary */
export interface Itinerary {
  trip: { id: string; title: string; destination: string | null; startDate: string | null; endDate: string | null };
  travellers: number;
  days: ItineraryDay[];
  /** Planned activities without a day yet: give them one to put them on the schedule. */
  unscheduled: ItineraryEntry[];
  /** All planned activities, per traveller, scheduled or not. Same as the plan's spending total. */
  spendingPerPerson: number;
}

@Injectable()
export class ItineraryService {
  constructor(
    @InjectRepository(Trip) private readonly trips: Repository<Trip>,
    private readonly planning: PlanningService,
  ) {}

  async get(tripId: string): Promise<Itinerary> {
    return (await this.build(tripId)).itinerary;
  }

  /** The itinerary as an .ics calendar file (AR-31), and a file name for it. */
  async calendar(tripId: string): Promise<{ content: string; fileName: string }> {
    const { itinerary, plan } = await this.build(tripId);
    const slug = itinerary.trip.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trip';
    return {
      content: buildCalendar(itinerary.trip, itinerary.days, plan.stays),
      fileName: `${slug}-itinerary.ics`,
    };
  }

  private async build(tripId: string): Promise<{ itinerary: Itinerary; plan: TripPlan }> {
    const [trip, plan] = await Promise.all([this.trips.findOneByOrFail({ id: tripId }), this.planning.getPlan(tripId)]);
    const { days, unscheduled } = buildItinerary({
      startDate: trip.startDate,
      endDate: trip.endDate,
      transports: plan.transports,
      stays: plan.stays,
      activities: plan.spending,
    });
    const itinerary: Itinerary = {
      trip: { id: trip.id, title: trip.title, destination: trip.destination, startDate: trip.startDate, endDate: trip.endDate },
      travellers: plan.travellers,
      days,
      unscheduled,
      spendingPerPerson: plan.spendingPerPerson.total,
    };
    return { itinerary, plan };
  }
}
