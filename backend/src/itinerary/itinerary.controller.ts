import { Controller, Get, StreamableFile, UseGuards } from '@nestjs/common';
import { CurrentMember } from '../common/decorators/current-member.decorator';
import { TripMember } from '../trips/entities/trip-member.entity';
import { TripRoleGuard } from '../trips/trip-role.guard';
import { ItineraryService } from './itinerary.service';

/**
 * Itinerary tab (AR-27 to AR-31): every member reads it. It is built from the plan, so it is
 * changed on the plan: activities through /plan/spending, by owners and editors.
 */
@Controller('trips/:tripId/itinerary')
@UseGuards(TripRoleGuard)
export class ItineraryController {
  constructor(private readonly itineraryService: ItineraryService) {}

  /** GET /api/trips/:tripId/itinerary */
  @Get()
  get(@CurrentMember() me: TripMember) {
    return this.itineraryService.get(me.tripId);
  }

  /** GET /api/trips/:tripId/itinerary/calendar — an .ics file for Google Calendar, Outlook or Apple Calendar. */
  @Get('calendar')
  async calendar(@CurrentMember() me: TripMember) {
    const { content, fileName } = await this.itineraryService.calendar(me.tripId);
    return new StreamableFile(Buffer.from(content, 'utf8'), {
      type: 'text/calendar; charset=utf-8',
      disposition: `attachment; filename="${fileName}"`,
    });
  }
}
