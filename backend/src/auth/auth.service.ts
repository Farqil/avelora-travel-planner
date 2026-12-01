import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService, JwtSignOptions } from '@nestjs/jwt'
import { Prisma, User } from '../generated/prisma/client'
import * as argon2 from 'argon2'
import { randomBytes } from 'node:crypto'
import { PrismaService } from '../prisma/prisma.service'
import { LoginDto } from './dto/login.dto'
import { RegisterDto } from './dto/register.dto'
import { JwtPayload, SafeUser } from './auth.types'

export interface AuthResult {
  user: SafeUser
  accessToken: string
  refreshToken: string
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    const email = dto.email.trim().toLowerCase()
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id })
    let user: User

    try {
      user = await this.prisma.user.create({
        data: { email, displayName: dto.displayName.trim(), passwordHash },
      })
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists.')
      }
      throw error
    }

    return this.issueTokens(user)
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.trim().toLowerCase() } })
    if (!user || !(await argon2.verify(user.passwordHash, dto.password))) {
      throw new UnauthorizedException('Email or password is incorrect.')
    }
    return this.issueTokens(user)
  }

  async refresh(rawRefreshToken: string | undefined): Promise<AuthResult> {
    if (!rawRefreshToken) throw new UnauthorizedException('Refresh token is missing.')

    let payload: JwtPayload
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(rawRefreshToken, {
        secret: this.requiredSecret('JWT_REFRESH_SECRET'),
      })
    } catch {
      throw new UnauthorizedException('Refresh token is invalid or expired.')
    }

    if (payload.tokenUse !== 'refresh') throw new UnauthorizedException('Refresh token is invalid.')

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } })
    if (!user?.refreshTokenHash || !(await argon2.verify(user.refreshTokenHash, rawRefreshToken))) {
      throw new UnauthorizedException('Refresh token has been revoked.')
    }

    return this.issueTokens(user)
  }

  /**
   * Revokes the refresh token in the cookie, if it is still the user's current one.
   * Idempotent: a missing, malformed or already-revoked token is not an error.
   */
  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return

    let payload: JwtPayload
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(rawRefreshToken, {
        secret: this.requiredSecret('JWT_REFRESH_SECRET'),
        ignoreExpiration: true,
      })
    } catch {
      return
    }
    if (payload.tokenUse !== 'refresh' || !payload.sub) return

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { refreshTokenHash: true },
    })
    if (!user?.refreshTokenHash || !(await argon2.verify(user.refreshTokenHash, rawRefreshToken))) return

    // Only clear the hash if it has not been rotated by a concurrent refresh meanwhile.
    await this.prisma.user.updateMany({
      where: { id: payload.sub, refreshTokenHash: user.refreshTokenHash },
      data: { refreshTokenHash: null },
    })
  }

  async getProfile(userId: string): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, displayName: true, createdAt: true },
    })
    if (!user) throw new UnauthorizedException('Account no longer exists.')
    return user
  }

  private async issueTokens(user: User): Promise<AuthResult> {
    const common = { sub: user.id, email: user.email }
    const accessPayload: JwtPayload = { ...common, tokenUse: 'access' }
    const refreshPayload: JwtPayload = { ...common, tokenUse: 'refresh' }
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(accessPayload, {
        secret: this.requiredSecret('JWT_ACCESS_SECRET'),
        expiresIn: (this.config.get<string>('JWT_ACCESS_TTL') ?? '15m') as JwtSignOptions['expiresIn'],
      }),
      this.jwt.signAsync(refreshPayload, {
        secret: this.requiredSecret('JWT_REFRESH_SECRET'),
        expiresIn: (this.config.get<string>('JWT_REFRESH_TTL') ?? '7d') as JwtSignOptions['expiresIn'],
        jwtid: randomBytes(16).toString('hex'),
      }),
    ])

    const refreshTokenHash = await argon2.hash(refreshToken, { type: argon2.argon2id })
    await this.prisma.user.update({ where: { id: user.id }, data: { refreshTokenHash } })

    return {
      user: { id: user.id, email: user.email, displayName: user.displayName, createdAt: user.createdAt },
      accessToken,
      refreshToken,
    }
  }

  private requiredSecret(name: string): string {
    const value = this.config.get<string>(name)
    if (!value || value.length < 32 || value.startsWith('replace-with-')) {
      throw new Error(`${name} must be set to a random secret of at least 32 characters.`)
    }
    return value
  }
}
