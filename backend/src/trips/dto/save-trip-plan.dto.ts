import { IsObject } from 'class-validator'

export class SaveTripPlanDto {
  @IsObject()
  plan!: Record<string, unknown>
}
