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
import {
  MB,
  publicPath,
  RECEIPT_TYPES,
  uploadOptions,
} from '../common/upload/upload.options';
import { TripMember } from '../trips/entities/trip-member.entity';
import { TripRoleGuard } from '../trips/trip-role.guard';
import {
  CreateExpenseDto,
  ListExpensesQueryDto,
  UpdateExpenseDto,
} from './dto/finance.dto';
import { ExpensesService } from './expenses.service';

/** a trip's expenses (ar-37 to ar-39); finance.rules.ts decides who may change what */
@Controller('trips/:tripId/expenses')
@UseGuards(TripRoleGuard)
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  /** get /api/trips/:tripId/expenses: search, filters and pages */
  @Get()
  list(@CurrentMember() me: TripMember, @Query() query: ListExpensesQueryDto) {
    return this.expensesService.list(me.tripId, query);
  }

  /** post /api/trips/:tripId/expenses */
  @Post()
  create(@CurrentMember() me: TripMember, @Body() dto: CreateExpenseDto) {
    return this.expensesService.create(me, dto);
  }

  /** get /api/trips/:tripId/expenses/:expenseId */
  @Get(':expenseId')
  findOne(
    @CurrentMember() me: TripMember,
    @Param('expenseId', ParseUUIDPipe) expenseId: string,
  ) {
    return this.expensesService.findOne(me.tripId, expenseId);
  }

  /** patch /api/trips/:tripId/expenses/:expenseId */
  @Patch(':expenseId')
  update(
    @CurrentMember() me: TripMember,
    @Param('expenseId', ParseUUIDPipe) expenseId: string,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.expensesService.update(me, expenseId, dto);
  }

  /** delete /api/trips/:tripId/expenses/:expenseId */
  @Delete(':expenseId')
  async remove(
    @CurrentMember() me: TripMember,
    @Param('expenseId', ParseUUIDPipe) expenseId: string,
  ) {
    await this.expensesService.remove(me, expenseId);
    return { message: 'Expense deleted' };
  }

  /** post /api/trips/:tripId/expenses/:expenseId/receipt: image or pdf, 5 mb */
  @Post(':expenseId/receipt')
  @UseInterceptors(
    FileInterceptor('file', uploadOptions('receipts', RECEIPT_TYPES, 5 * MB)),
  )
  uploadReceipt(
    @CurrentMember() me: TripMember,
    @Param('expenseId', ParseUUIDPipe) expenseId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('Send the receipt in the "file" field');
    }
    return this.expensesService.setReceipt(
      me,
      expenseId,
      publicPath('receipts', file),
    );
  }
}
