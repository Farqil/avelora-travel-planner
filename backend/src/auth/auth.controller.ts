import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { AuthResult, AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

export const REFRESH_COOKIE = 'avelora_refresh';

/** reads the refresh token from its cookie */
const refreshCookie = (req: Request) =>
  (req.cookies as Record<string, string | undefined>)[REFRESH_COOKIE];

/** auth endpoints: access token in the body, refresh token in an httponly cookie */
@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  /** post /api/auth/register: creates an account and logs in */
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.respond(await this.authService.register(dto), res);
  }

  /** post /api/auth/login */
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.respond(await this.authService.login(dto), res);
  }

  /** post /api/auth/refresh: swaps the cookie for new tokens */
  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.respond(
      await this.authService.refresh(refreshCookie(req)),
      res,
    );
  }

  /** post /api/auth/logout: revokes the refresh token and clears the cookie */
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(refreshCookie(req));
    res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
  }

  // sets the refresh cookie and returns the user and access token
  private respond(result: AuthResult, res: Response) {
    res.cookie(REFRESH_COOKIE, result.refreshToken, {
      httpOnly: true,
      secure: this.config.get('NODE_ENV') === 'production',
      sameSite: 'lax',
      path: '/api/auth',
      expires: result.refreshExpiresAt,
    });
    return {
      user: result.user,
      accessToken: result.accessToken,
      expiresIn: Number(this.config.get('JWT_ACCESS_TTL', 900)),
    };
  }
}
