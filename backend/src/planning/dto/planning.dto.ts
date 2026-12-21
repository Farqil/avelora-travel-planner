import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Pricing } from '../entities/pricing';
import { SPENDING_CATEGORIES, type SpendingCategory } from '../entities/spending-plan.entity';
import { TransportMode } from '../entities/transport-plan.entity';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const DATE_ONLY = { strict: true, strictSeparator: true };
const DATE_MESSAGE = { message: 'must be a date like 2026-12-24' };
const MAX_AMOUNT = 1_000_000_000;
/** 'HH:MM', 00:00 to 23:59. */
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const TIME_MESSAGE = (field: string) => ({ message: `${field} must be a time like 07:45` });

/**
 * Fields a traveller types in. Price-origin fields (priceLabel, provider...) are not accepted here:
 * manual entries are always "My own quote"; a provider integration will set them itself.
 */
export class CreateTransportDto {
  @IsEnum(TransportMode)
  mode: TransportMode;

  @Transform(trim)
  @IsString()
  @Length(1, 120)
  origin: string;

  @Transform(trim)
  @IsString()
  @Length(1, 120)
  destination: string;

  @IsOptional()
  @IsISO8601(DATE_ONLY, DATE_MESSAGE)
  @Length(10, 10, DATE_MESSAGE)
  departureDate?: string | null;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'departureTime must be a time like 07:45' })
  departureTime?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  operator?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: true }, { message: 'bookingUrl must be a full link starting with http(s)://' })
  @MaxLength(500)
  bookingUrl?: string | null;

  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  price: number;

  @IsEnum(Pricing)
  pricing: Pricing;
}

export class CreateStayDto {
  @Transform(trim)
  @IsString()
  @Length(1, 120)
  name: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  location?: string | null;

  @IsISO8601(DATE_ONLY, DATE_MESSAGE)
  @Length(10, 10, DATE_MESSAGE)
  checkIn: string;

  @IsISO8601(DATE_ONLY, DATE_MESSAGE)
  @Length(10, 10, DATE_MESSAGE)
  checkOut: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  rooms?: number;

  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  pricePerNight: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: true }, { message: 'bookingUrl must be a full link starting with http(s)://' })
  @MaxLength(500)
  bookingUrl?: string | null;
}

/** A planned food, activity, souvenir or other cost: paid from the flexible budget. */
export class CreateSpendingDto {
  @IsIn(SPENDING_CATEGORIES, { message: `category must be one of: ${SPENDING_CATEGORIES.join(', ')}` })
  category: SpendingCategory;

  @Transform(trim)
  @IsString()
  @Length(1, 120)
  title: string;

  @IsOptional()
  @IsISO8601(DATE_ONLY, DATE_MESSAGE)
  @Length(10, 10, DATE_MESSAGE)
  date?: string | null;

  @IsOptional()
  @Matches(TIME, TIME_MESSAGE('startTime'))
  startTime?: string | null;

  @IsOptional()
  @Matches(TIME, TIME_MESSAGE('endTime'))
  endTime?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  place?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  /** 0 for free things. */
  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  price: number;

  @IsEnum(Pricing)
  pricing: Pricing;
}

/** PATCH: the same fields, all optional. */
export class UpdateTransportDto {
  @IsOptional() @IsEnum(TransportMode) mode?: TransportMode;
  @IsOptional() @Transform(trim) @IsString() @Length(1, 120) origin?: string;
  @IsOptional() @Transform(trim) @IsString() @Length(1, 120) destination?: string;
  @IsOptional() @IsISO8601(DATE_ONLY, DATE_MESSAGE) @Length(10, 10, DATE_MESSAGE) departureDate?: string | null;
  @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'departureTime must be a time like 07:45' }) departureTime?: string | null;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(100) operator?: string | null;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) notes?: string | null;
  @IsOptional() @IsUrl({ require_protocol: true }) @MaxLength(500) bookingUrl?: string | null;
  @IsOptional() @IsInt() @Min(0) @Max(MAX_AMOUNT) price?: number;
  @IsOptional() @IsEnum(Pricing) pricing?: Pricing;
}

export class UpdateStayDto {
  @IsOptional() @Transform(trim) @IsString() @Length(1, 120) name?: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(200) location?: string | null;
  @IsOptional() @IsISO8601(DATE_ONLY, DATE_MESSAGE) @Length(10, 10, DATE_MESSAGE) checkIn?: string;
  @IsOptional() @IsISO8601(DATE_ONLY, DATE_MESSAGE) @Length(10, 10, DATE_MESSAGE) checkOut?: string;
  @IsOptional() @IsInt() @Min(1) @Max(50) rooms?: number;
  @IsOptional() @IsInt() @Min(0) @Max(MAX_AMOUNT) pricePerNight?: number;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) notes?: string | null;
  @IsOptional() @IsUrl({ require_protocol: true }) @MaxLength(500) bookingUrl?: string | null;
}

/** PATCH /trips/:tripId/budget — one budget per person for everyone (AR-32). */
export class SetBudgetDto {
  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  budgetPerPerson: number;
}

export class UpdateSpendingDto {
  @IsOptional() @IsIn(SPENDING_CATEGORIES) category?: SpendingCategory;
  @IsOptional() @Transform(trim) @IsString() @Length(1, 120) title?: string;
  @IsOptional() @IsISO8601(DATE_ONLY, DATE_MESSAGE) @Length(10, 10, DATE_MESSAGE) date?: string | null;
  @IsOptional() @Matches(TIME, TIME_MESSAGE('startTime')) startTime?: string | null;
  @IsOptional() @Matches(TIME, TIME_MESSAGE('endTime')) endTime?: string | null;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(200) place?: string | null;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) notes?: string | null;
  @IsOptional() @IsInt() @Min(0) @Max(MAX_AMOUNT) price?: number;
  @IsOptional() @IsEnum(Pricing) pricing?: Pricing;
}
