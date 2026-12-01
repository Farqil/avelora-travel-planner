import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common'
import { AuthenticatedRequest } from '../auth/auth.types'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { CreateTripDto } from './dto/create-trip.dto'
import { ListTripsQueryDto } from './dto/list-trips-query.dto'
import { SaveCurrentPlanDto } from './dto/save-current-plan.dto'
import { SaveTripPlanDto } from './dto/save-trip-plan.dto'
import { UpdateTripDto } from './dto/update-trip.dto'
import { TripsService } from './trips.service'

@Controller('trips')
@UseGuards(JwtAuthGuard)
export class TripsController {
  constructor(private readonly trips: TripsService) {}

  // Retain the original single-trip API for clients created during Foundation.
  @Get('current')
  loadCurrent(@Req() request: AuthenticatedRequest) {
    return this.trips.loadCurrent(request.user.sub)
  }

  @Put('current')
  saveCurrent(@Req() request: AuthenticatedRequest, @Body() dto: SaveCurrentPlanDto) {
    return this.trips.saveCurrent(request.user.sub, dto.plan)
  }

  @Get()
  list(@Req() request: AuthenticatedRequest, @Query() query: ListTripsQueryDto) {
    return this.trips.list(request.user.sub, query)
  }

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() dto: CreateTripDto) {
    return this.trips.create(request.user.sub, dto)
  }

  @Get(':id')
  get(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.trips.get(request.user.sub, id)
  }

  @Patch(':id')
  update(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTripDto,
  ) {
    return this.trips.update(request.user.sub, id, dto)
  }

  @Delete(':id')
  remove(@Req() request: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.trips.remove(request.user.sub, id)
  }

  @Put(':id/plan')
  savePlan(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveTripPlanDto,
  ) {
    return this.trips.savePlan(request.user.sub, id, dto.plan)
  }
}
