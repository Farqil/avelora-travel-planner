import { Body, Controller, Get, Post, Req, Res, UseGuards } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Request, Response } from 'express'
import { AuthenticatedRequest } from './auth.types'
import { AuthResult, AuthService } from './auth.service'
import { LoginDto } from './dto/login.dto'
import { RegisterDto } from './dto/register.dto'
import { JwtAuthGuard } from './jwt-auth.guard'

const REFRESH_COOKIE = 'avelora_refresh'

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly config: ConfigService) {}

  @Post('register')
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.register(dto)
    this.setRefreshCookie(response, result.refreshToken)
    return this.publicResult(result)
  }

  @Post('login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.login(dto)
    this.setRefreshCookie(response, result.refreshToken)
    return this.publicResult(result)
  }

  @Post('refresh')
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.refresh(request.cookies?.[REFRESH_COOKIE])
    this.setRefreshCookie(response, result.refreshToken)
    return this.publicResult(result)
  }

  // Uses the refresh cookie rather than the access token, so signing out still
  // works (and the cookie is still cleared) after the access token has expired.
  @Post('logout')
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    try {
      await this.auth.logout(request.cookies?.[REFRESH_COOKIE])
    } finally {
      response.clearCookie(REFRESH_COOKIE, this.cookieOptions())
    }
    return { message: 'Logged out.' }
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@Req() request: AuthenticatedRequest) {
    return this.auth.getProfile(request.user.sub)
  }

  private publicResult(result: AuthResult) {
    return { user: result.user, accessToken: result.accessToken }
  }

  private setRefreshCookie(response: Response, token: string) {
    response.cookie(REFRESH_COOKIE, token, {
      ...this.cookieOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    })
  }

  private cookieOptions() {
    return {
      httpOnly: true,
      secure: this.config.get<string>('NODE_ENV') === 'production',
      sameSite: 'lax' as const,
      path: '/api/auth',
    }
  }
}
