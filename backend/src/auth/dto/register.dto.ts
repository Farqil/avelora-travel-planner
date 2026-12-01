import { IsEmail, IsString, Length, MaxLength, MinLength } from 'class-validator'

export class RegisterDto {
  @IsEmail()
  @MaxLength(254)
  email!: string

  @IsString()
  @Length(2, 80)
  displayName!: string

  @IsString()
  @MinLength(10)
  @MaxLength(128)
  password!: string
}
