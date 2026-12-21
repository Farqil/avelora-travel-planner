import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

/** GET /places?q=mataram&limit=8&countries=true */
export class SearchPlacesDto {
  /** A city, optionally narrowed after a comma: "Kuta, Lombok" or "Paris, United States". */
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 100)
  q: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit: number = 8;

  /** Also suggest countries, e.g. for a trip's destination ("Japan"). */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => value === 'true' || value === true)
  @IsBoolean()
  countries: boolean = false;
}
