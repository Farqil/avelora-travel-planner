import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentMember } from '../common/decorators/current-member.decorator';
import { TripMember } from '../trips/entities/trip-member.entity';
import { TripRoleGuard } from '../trips/trip-role.guard';
import { CreateContributionDto } from './dto/finance.dto';
import { FinanceService } from './finance.service';

/** Contributions and the money summary of a trip. Any member may read. */
@Controller('trips/:tripId')
@UseGuards(TripRoleGuard)
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  /** GET /api/trips/:tripId/finance — budgets, costs, balances and who pays whom. */
  @Get('finance')
  summary(@CurrentMember() me: TripMember) {
    return this.financeService.summary(me.tripId);
  }

  @Get('contributions')
  listContributions(@CurrentMember() me: TripMember) {
    return this.financeService.listContributions(me.tripId);
  }

  @Post('contributions')
  addContribution(@CurrentMember() me: TripMember, @Body() dto: CreateContributionDto) {
    return this.financeService.addContribution(me, dto);
  }

  @Delete('contributions/:contributionId')
  async removeContribution(
    @CurrentMember() me: TripMember,
    @Param('contributionId', ParseUUIDPipe) contributionId: string,
  ) {
    await this.financeService.removeContribution(me, contributionId);
    return { message: 'Contribution deleted' };
  }
}
