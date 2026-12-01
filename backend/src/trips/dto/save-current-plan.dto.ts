import { IsObject } from 'class-validator'

export class SaveCurrentPlanDto {
  @IsObject()
  plan!: Record<string, unknown>
}
