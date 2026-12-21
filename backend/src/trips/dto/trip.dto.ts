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

// a calendar date like "2026-12-24": no time, no time zone
const DATE_ONLY = { strict: true, strictSeparator: true };
const dateMessage = (field: string) => ({
  message: `${field} must be a date like 2026-12-24`,
});

/** post /trips body: only the title is required (ur-04) */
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
  @IsISO8601(DATE_ONLY, dateMessage('startDate'))
  @Length(10, 10, dateMessage('startDate'))
  startDate?: string | null;

  @IsOptional()
  @IsISO8601(DATE_ONLY, dateMessage('endDate'))
  @Length(10, 10, dateMessage('endDate'))
  endDate?: string | null;

  @IsOptional()
  @IsEnum(TripStatus)
  status?: TripStatus;
}

/** patch /trips/:tripId body: null clears a field; title and status can't be cleared */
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
  @IsISO8601(DATE_ONLY, dateMessage('startDate'))
  @Length(10, 10, dateMessage('startDate'))
  startDate?: string | null;

  @IsOptional()
  @IsISO8601(DATE_ONLY, dateMessage('endDate'))
  @Length(10, 10, dateMessage('endDate'))
  endDate?: string | null;

  @ValidateIf((dto: UpdateTripDto) => dto.status !== undefined)
  @IsEnum(TripStatus)
  status?: TripStatus;
}

export const TRIP_SORTS = ['newest', 'startDate', 'title'] as const;
export type TripSort = (typeof TRIP_SORTS)[number];

/** get /trips?search=bali&status=PLANNING&from=…&to=…&sort=startDate&page=1&limit=10 */
export class ListTripsQueryDto extends PaginationQueryDto {
  // matches title, destination or origin, case-insensitive
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(TripStatus)
  status?: TripStatus;

  // trips starting on or after this date
  @IsOptional()
  @IsISO8601(DATE_ONLY)
  from?: string;

  // trips starting on or before this date
  @IsOptional()
  @IsISO8601(DATE_ONLY)
  to?: string;

  @IsOptional()
  @Type(() => String)
  @IsIn(TRIP_SORTS)
  sort: TripSort = 'newest';
}
