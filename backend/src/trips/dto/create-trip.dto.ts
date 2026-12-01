import { IsEnum, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator'
import { TripStatus } from '../../generated/prisma/client'

export class CreateTripDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  @Matches(/\S/)
  title!: string

  @IsOptional()
  @IsEnum(TripStatus)
  status?: TripStatus
}
