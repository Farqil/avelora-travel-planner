import {
  Body,
  Put,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentMember } from '../common/decorators/current-member.decorator';
import { TripMember, TripRole } from '../trips/entities/trip-member.entity';
import { MinTripRole, TripRoleGuard } from '../trips/trip-role.guard';
import {
  CreateSpendingDto,
  CreateStayDto,
  CreateTransportDto,
  SetAllocationsDto,
  SetBudgetDto,
  UpdateSpendingDto,
  UpdateStayDto,
  UpdateTransportDto,
} from './dto/planning.dto';
import { PlanningService } from './planning.service';

// planning tab: members read, owners and editors change, every change returns the plan
@Controller('trips/:tripId')
@UseGuards(TripRoleGuard)
export class PlanningController {
  constructor(private readonly planningService: PlanningService) {}

  // get /api/trips/:tripId/plan
  @Get('plan')
  getPlan(@CurrentMember() me: TripMember) {
    return this.planningService.getPlan(me.tripId);
  }

  // ---- transport legs ----

  // post /api/trips/:tripId/plan/transports
  @Post('plan/transports')
  @MinTripRole(TripRole.EDITOR)
  addTransport(
    @CurrentMember() me: TripMember,
    @Body() dto: CreateTransportDto,
  ) {
    return this.planningService.addTransport(me.tripId, dto);
  }

  // patch /api/trips/:tripId/plan/transports/:id
  @Patch('plan/transports/:id')
  @MinTripRole(TripRole.EDITOR)
  updateTransport(
    @CurrentMember() me: TripMember,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTransportDto,
  ) {
    return this.planningService.updateTransport(me.tripId, id, dto);
  }

  // delete /api/trips/:tripId/plan/transports/:id
  @Delete('plan/transports/:id')
  @MinTripRole(TripRole.EDITOR)
  removeTransport(
    @CurrentMember() me: TripMember,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.planningService.removeTransport(me.tripId, id);
  }

  // ---- accommodation ----

  // post /api/trips/:tripId/plan/stays
  @Post('plan/stays')
  @MinTripRole(TripRole.EDITOR)
  addStay(@CurrentMember() me: TripMember, @Body() dto: CreateStayDto) {
    return this.planningService.addStay(me.tripId, dto);
  }

  // patch /api/trips/:tripId/plan/stays/:id
  @Patch('plan/stays/:id')
  @MinTripRole(TripRole.EDITOR)
  updateStay(
    @CurrentMember() me: TripMember,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStayDto,
  ) {
    return this.planningService.updateStay(me.tripId, id, dto);
  }

  // delete /api/trips/:tripId/plan/stays/:id
  @Delete('plan/stays/:id')
  @MinTripRole(TripRole.EDITOR)
  removeStay(
    @CurrentMember() me: TripMember,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.planningService.removeStay(me.tripId, id);
  }

  // put /api/trips/:tripId/plan/allocations: budget per person per category
  @Put('plan/allocations')
  @MinTripRole(TripRole.EDITOR)
  setAllocations(
    @CurrentMember() me: TripMember,
    @Body() dto: SetAllocationsDto,
  ) {
    return this.planningService.setAllocations(me.tripId, dto);
  }

  // ---- itinerary activities (scheduled, optionally priced) ----

  // post /api/trips/:tripId/plan/spending
  @Post('plan/spending')
  @MinTripRole(TripRole.EDITOR)
  addSpending(@CurrentMember() me: TripMember, @Body() dto: CreateSpendingDto) {
    return this.planningService.addSpending(me.tripId, dto);
  }

  // patch /api/trips/:tripId/plan/spending/:id
  @Patch('plan/spending/:id')
  @MinTripRole(TripRole.EDITOR)
  updateSpending(
    @CurrentMember() me: TripMember,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSpendingDto,
  ) {
    return this.planningService.updateSpending(me.tripId, id, dto);
  }

  // delete /api/trips/:tripId/plan/spending/:id
  @Delete('plan/spending/:id')
  @MinTripRole(TripRole.EDITOR)
  removeSpending(
    @CurrentMember() me: TripMember,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.planningService.removeSpending(me.tripId, id);
  }

  // patch /api/trips/:tripId/budget: at least the planned cost per person
  @Patch('budget')
  @MinTripRole(TripRole.EDITOR)
  setBudget(@CurrentMember() me: TripMember, @Body() dto: SetBudgetDto) {
    return this.planningService.setBudget(me.tripId, dto);
  }
}
