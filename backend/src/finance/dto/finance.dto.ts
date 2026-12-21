import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ExpenseCategory, ExpenseType } from '../entities/expense.entity';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const DATE_ONLY = { strict: true, strictSeparator: true };
const DATE_MESSAGE = { message: 'must be a date like 2026-12-24' };

// one amount is at most 1 billion rupiah, well inside a postgres integer
const MAX_AMOUNT = 1_000_000_000;

/** post /trips/:tripId/expenses body */
export class CreateExpenseDto {
  @Transform(trim)
  @IsString()
  @Length(1, 120)
  title: string;

  @IsOptional()
  @IsEnum(ExpenseCategory)
  category?: ExpenseCategory;

  @IsEnum(ExpenseType)
  type: ExpenseType;

  @IsInt()
  @Min(1)
  @Max(MAX_AMOUNT)
  amount: number;

  @IsISO8601(DATE_ONLY, DATE_MESSAGE)
  @Length(10, 10, DATE_MESSAGE)
  spentOn: string;

  // the member who paid
  @IsUUID()
  paidById: string;

  // shared only: who splits it equally (the payer may or may not be one of them)
  @ValidateIf((dto: CreateExpenseDto) => dto.type === ExpenseType.SHARED)
  @IsUUID('all', { each: true })
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  participantIds?: string[];
}

/** patch /trips/:tripId/expenses/:expenseId body: all optional, shares recalculated */
export class UpdateExpenseDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 120)
  title?: string;

  @IsOptional()
  @IsEnum(ExpenseCategory)
  category?: ExpenseCategory;

  @IsOptional()
  @IsEnum(ExpenseType)
  type?: ExpenseType;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_AMOUNT)
  amount?: number;

  @IsOptional()
  @IsISO8601(DATE_ONLY, DATE_MESSAGE)
  @Length(10, 10, DATE_MESSAGE)
  spentOn?: string;

  @IsOptional()
  @IsUUID()
  paidById?: string;

  @IsOptional()
  @IsUUID('all', { each: true })
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  participantIds?: string[];
}

/** get /trips/:tripId/expenses with search, filters and pages */
export class ListExpensesQueryDto extends PaginationQueryDto {
  // matches the title, case-insensitive
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(ExpenseCategory)
  category?: ExpenseCategory;

  @IsOptional()
  @IsEnum(ExpenseType)
  type?: ExpenseType;

  // expenses this member paid or has a share in
  @IsOptional()
  @IsUUID()
  memberId?: string;

  @IsOptional()
  @IsISO8601(DATE_ONLY)
  from?: string;

  @IsOptional()
  @IsISO8601(DATE_ONLY)
  to?: string;
}

/** post /trips/:tripId/contributions body */
export class CreateContributionDto {
  @IsUUID()
  memberId: string;

  @IsInt()
  @Min(1)
  @Max(MAX_AMOUNT)
  amount: number;

  @IsISO8601(DATE_ONLY, DATE_MESSAGE)
  @Length(10, 10, DATE_MESSAGE)
  paidOn: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  note?: string;
}
