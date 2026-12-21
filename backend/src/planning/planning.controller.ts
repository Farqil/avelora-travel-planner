import {
  Body,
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
  SetBudgetDto,
  UpdateSpendingDto,
  UpdateStayDto,
  UpdateTransportDto,
} from './dto/planning.dto';
import { PlanningService } from './planning.service';

/**
 * Planning tab: transport legs, accommodation, food/activity/souvenir plans and the budget per person.
 * Every member reads; owners and editors change. Every change returns the whole plan.
 */
@Controller('trips/:tripId')
@UseGuards(TripRoleGuard)
export class PlanningController {
  constructor(private readonly planningService: PlanningService) {}

  /** GET /api/trips/:tripId/plan */
  @Get('plan')
  getPlan(@CurrentMember() me: TripMember) {
    return this.planningService.getPlan(me.tripId);
  }

  @Post('plan/transports')
  @MinTripRole(TripRole.EDITOR)
  addTransport(@CurrentMember() me: TripMember, @Body() dto: CreateTransportDto) {
    return this.planningService.addTransport(me.tripId, dto);
  }

  @Patch('plan/transports/:id')
  @MinTripRole(TripRole.EDITOR)
  updateTransport(
    @CurrentMember() me: TripMember,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTransportDto,
  ) {
    return this.planningService.updateTransport(me.tripId, id, dto);
  }

  @Delete('plan/transports/:id')
  @MinTripRole(TripRole.EDITOR)
  removeTransport(@CurrentMember() me: TripMember, @Param('id', ParseUUIDPipe) id: string) {
    return this.planningService.removeTransport(me.tripId, id);
  }

  @Post('plan/stays')
  @MinTripRole(TripRole.EDITOR)
  addStay(@CurrentMember() me: TripMember, @Body() dto: CreateStayDto) {
    return this.planningService.addStay(me.tripId, dto);
  }

  @Patch('plan/stays/:id')
  @MinTripRole(TripRole.EDITOR)
  updateStay(
    @CurrentMember() me: TripMember,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStayDto,
  ) {
    return this.planningService.updateStay(me.tripId, id, dto);
  }

  @Delete('plan/stays/:id')
  @MinTripRole(TripRole.EDITOR)
  removeStay(@CurrentMember() me: TripMember, @Param('id', ParseUUIDPipe) id: string) {
    return this.planningService.removeStay(me.tripId, id);
  }

  @Post('plan/spending')
  @MinTripRole(TripRole.EDITOR)
  addSpending(@CurrentMember() me: TripMember, @Body() dto: CreateSpendingDto) {
    return this.planningService.addSpending(me.tripId, dto);
  }

  @Patch('plan/spending/:id')
  @MinTripRole(TripRole.EDITOR)
  updateSpending(
    @CurrentMember() me: TripMember,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSpendingDto,
  ) {
    return this.planningService.updateSpending(me.tripId, id, dto);
  }

  @Delete('plan/spending/:id')
  @MinTripRole(TripRole.EDITOR)
  removeSpending(@CurrentMember() me: TripMember, @Param('id', ParseUUIDPipe) id: string) {
    return this.planningService.removeSpending(me.tripId, id);
  }

  /** PATCH /api/trips/:tripId/budget — at least the planned cost per person. */
  @Patch('budget')
  @MinTripRole(TripRole.EDITOR)
  setBudget(@CurrentMember() me: TripMember, @Body() dto: SetBudgetDto) {
    return this.planningService.setBudget(me.tripId, dto);
  }
}
