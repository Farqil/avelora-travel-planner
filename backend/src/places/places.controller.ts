import { Controller, Get, Query } from '@nestjs/common';
import { SearchPlacesDto } from './places.dto';
import { PlacesService } from './places.service';

/** city and country search for origin, destination and stay fields (ar-20) */
@Controller('places')
export class PlacesController {
  constructor(private readonly placesService: PlacesService) {}

  /** get /api/places?q=mataram: signed-in users only, like the rest of the api */
  @Get()
  search(@Query() query: SearchPlacesDto) {
    return this.placesService.search(query.q, query.limit, query.countries);
  }
}
