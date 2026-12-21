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

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

const DATE_ONLY = { strict: true, strictSeparator: true };
const DATE_MESSAGE = { message: 'must be a date like 2026-12-24' };

/** Upper limit for one amount: 1 billion rupiah, well inside a Postgres integer. */
const MAX_AMOUNT = 1_000_000_000;

/** POST /trips/:tripId/expenses */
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

  /** The member who paid. */
  @IsUUID()
  paidById: string;

  /** SHARED only: the members who split the cost equally (the payer may or may not be one of them). */
  @ValidateIf((dto: CreateExpenseDto) => dto.type === ExpenseType.SHARED)
  @IsUUID('all', { each: true })
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  participantIds?: string[];
}

/** PATCH /trips/:tripId/expenses/:expenseId — every field optional; shares are recalculated. */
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

/** GET /trips/:tripId/expenses?search=dinner&category=FOOD&type=SHARED&memberId=...&from=...&to=...&page=1 */
export class ListExpensesQueryDto extends PaginationQueryDto {
  /** Matches the title (case-insensitive). */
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

  /** Expenses this member paid or has a share in. */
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

/** POST /trips/:tripId/contributions */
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
