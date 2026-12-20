import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { TripStatus } from '../entities/trip.entity';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** A calendar date like "2026-12-24" (no time, no time zone). */
const DATE_ONLY = { strict: true, strictSeparator: true };

/** POST /trips. Only the title is required (UR-04); the rest can be filled in later. */
export class CreateTripDto {
  @Transform(trim)
  @IsString()
  @Length(3, 120)
  title: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  origin?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  destination?: string | null;

  @IsOptional()
  @IsISO8601(DATE_ONLY, { message: 'startDate must be a date like 2026-12-24' })
  @Length(10, 10, { message: 'startDate must be a date like 2026-12-24' })
  startDate?: string | null;

  @IsOptional()
  @IsISO8601(DATE_ONLY, { message: 'endDate must be a date like 2026-12-24' })
  @Length(10, 10, { message: 'endDate must be a date like 2026-12-24' })
  endDate?: string | null;

  @IsOptional()
  @IsEnum(TripStatus)
  status?: TripStatus;
}

/**
 * PATCH /trips/:tripId. Every field is optional.
 * Optional text and date fields accept null to clear them; title and status can be changed but never cleared.
 */
export class UpdateTripDto {
  @ValidateIf((dto: UpdateTripDto) => dto.title !== undefined)
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @Length(3, 120)
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  origin?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  destination?: string | null;

  @IsOptional()
  @IsISO8601(DATE_ONLY, { message: 'startDate must be a date like 2026-12-24' })
  @Length(10, 10, { message: 'startDate must be a date like 2026-12-24' })
  startDate?: string | null;

  @IsOptional()
  @IsISO8601(DATE_ONLY, { message: 'endDate must be a date like 2026-12-24' })
  @Length(10, 10, { message: 'endDate must be a date like 2026-12-24' })
  endDate?: string | null;

  @ValidateIf((dto: UpdateTripDto) => dto.status !== undefined)
  @IsEnum(TripStatus)
  status?: TripStatus;
}

export const TRIP_SORTS = ['newest', 'startDate', 'title'] as const;
export type TripSort = (typeof TRIP_SORTS)[number];

/** GET /trips?search=bali&status=PLANNING&from=2026-12-01&to=2026-12-31&sort=startDate&page=1&limit=10 */
export class ListTripsQueryDto extends PaginationQueryDto {
  /** Matches title, destination or origin (case-insensitive). */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(TripStatus)
  status?: TripStatus;

  /** Trips starting on or after this date. */
  @IsOptional()
  @IsISO8601(DATE_ONLY)
  from?: string;

  /** Trips starting on or before this date. */
  @IsOptional()
  @IsISO8601(DATE_ONLY)
  to?: string;

  @IsOptional()
  @Type(() => String)
  @IsIn(TRIP_SORTS)
  sort: TripSort = 'newest';
}
