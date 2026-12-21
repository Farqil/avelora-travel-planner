import { Controller, Get, StreamableFile, UseGuards } from '@nestjs/common';
import { CurrentMember } from '../common/decorators/current-member.decorator';
import { TripMember } from '../trips/entities/trip-member.entity';
import { TripRoleGuard } from '../trips/trip-role.guard';
import { ItineraryService } from './itinerary.service';

/** itinerary tab: built from the plan (ar-27 to ar-31) */
@Controller('trips/:tripId/itinerary')
@UseGuards(TripRoleGuard)
export class ItineraryController {
  constructor(private readonly itineraryService: ItineraryService) {}

  /** get /api/trips/:tripId/itinerary: any member */
  @Get()
  get(@CurrentMember() me: TripMember) {
    return this.itineraryService.get(me.tripId);
  }

  /** get /api/trips/:tripId/itinerary/calendar: an .ics file */
  @Get('calendar')
  async calendar(@CurrentMember() me: TripMember) {
    const { content, fileName } = await this.itineraryService.calendar(
      me.tripId,
    );
    return new StreamableFile(Buffer.from(content, 'utf8'), {
      type: 'text/calendar; charset=utf-8',
      disposition: `attachment; filename="${fileName}"`,
    });
  }
}
