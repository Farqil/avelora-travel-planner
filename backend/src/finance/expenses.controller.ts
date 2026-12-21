import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentMember } from '../common/decorators/current-member.decorator';
import { MB, publicPath, RECEIPT_TYPES, uploadOptions } from '../common/upload/upload.options';
import { TripMember } from '../trips/entities/trip-member.entity';
import { TripRoleGuard } from '../trips/trip-role.guard';
import { CreateExpenseDto, ListExpensesQueryDto, UpdateExpenseDto } from './dto/finance.dto';
import { ExpensesService } from './expenses.service';

/**
 * Expenses of a trip (AR-37 to AR-39). Every member may read and record;
 * who may change what is decided in finance.rules.ts.
 */
@Controller('trips/:tripId/expenses')
@UseGuards(TripRoleGuard)
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  /** GET /api/trips/:tripId/expenses — search, filters and pagination. */
  @Get()
  list(@CurrentMember() me: TripMember, @Query() query: ListExpensesQueryDto) {
    return this.expensesService.list(me.tripId, query);
  }

  @Post()
  create(@CurrentMember() me: TripMember, @Body() dto: CreateExpenseDto) {
    return this.expensesService.create(me, dto);
  }

  @Get(':expenseId')
  findOne(@CurrentMember() me: TripMember, @Param('expenseId', ParseUUIDPipe) expenseId: string) {
    return this.expensesService.findOne(me.tripId, expenseId);
  }

  @Patch(':expenseId')
  update(
    @CurrentMember() me: TripMember,
    @Param('expenseId', ParseUUIDPipe) expenseId: string,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.expensesService.update(me, expenseId, dto);
  }

  @Delete(':expenseId')
  async remove(@CurrentMember() me: TripMember, @Param('expenseId', ParseUUIDPipe) expenseId: string) {
    await this.expensesService.remove(me, expenseId);
    return { message: 'Expense deleted' };
  }

  /** POST /api/trips/:tripId/expenses/:expenseId/receipt — field "file": JPG/PNG/WEBP/PDF up to 5 MB. */
  @Post(':expenseId/receipt')
  @UseInterceptors(FileInterceptor('file', uploadOptions('receipts', RECEIPT_TYPES, 5 * MB)))
  uploadReceipt(
    @CurrentMember() me: TripMember,
    @Param('expenseId', ParseUUIDPipe) expenseId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file) throw new BadRequestException('Send the receipt in the "file" field');
    return this.expensesService.setReceipt(me, expenseId, publicPath('receipts', file));
  }
}
