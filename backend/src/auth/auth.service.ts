import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { IsNull, LessThan, Repository } from 'typeorm';
import { isUniqueViolation } from '../common/db';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshToken } from './entities/refresh-token.entity';

/** what a successful register, login or refresh gives back */
export interface AuthResult {
  user: User;
  accessToken: string;
  // goes to the browser as an httponly cookie, never in the json body
  refreshToken: string;
  refreshExpiresAt: Date;
}

const BCRYPT_ROUNDS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

/** sha-256 of a refresh token: only the hash is stored, so a db leak leaks no tokens */
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
  ) {}

  /** creates an account with a bcrypt-hashed password, then logs in */
  async register(dto: RegisterDto): Promise<AuthResult> {
    if (await this.usersService.findByEmail(dto.email)) {
      throw new ConflictException('Email is already registered');
    }
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      const user = await this.usersService.create({
        email: dto.email,
        name: dto.name,
        passwordHash,
      });
      return this.issueTokens(user);
    } catch (error) {
      // two sign-ups with the same email at once: the unique index catches the second
      if (isUniqueViolation(error)) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }

  /** checks email and password; the same message for both so emails can't be probed */
  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.usersService.findByEmailWithPassword(dto.email);
    const valid =
      user && (await bcrypt.compare(dto.password, user.passwordHash));
    if (!user || !valid) {
      throw new UnauthorizedException('Wrong email or password');
    }
    return this.issueTokens(await this.usersService.findById(user.id));
  }

  /** swaps a refresh token for new tokens once; reuse logs the user out everywhere */
  async refresh(rawToken: string | undefined): Promise<AuthResult> {
    if (!rawToken) throw new UnauthorizedException('Missing refresh token');

    const stored = await this.refreshTokens.findOneBy({
      tokenHash: hashToken(rawToken),
    });
    if (!stored) throw new UnauthorizedException('Invalid refresh token');
    if (stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    // revoke it atomically: of two requests racing with one token, only one wins
    const { affected } = await this.refreshTokens.update(
      { id: stored.id, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    if (!affected) {
      await this.revokeAllForUser(stored.userId);
      throw new UnauthorizedException('Refresh token was already used');
    }
    return this.issueTokens(await this.usersService.findById(stored.userId));
  }

  /** revokes the refresh token; logging out twice is fine */
  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    await this.refreshTokens.update(
      { tokenHash: hashToken(rawToken), revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  // logs the user out everywhere
  private async revokeAllForUser(userId: string): Promise<void> {
    await this.refreshTokens.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  // signs an access token and stores a new random refresh token
  private async issueTokens(user: User): Promise<AuthResult> {
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
    });

    // a random string, not a jwt: it is only ever looked up in the database
    const refreshToken = randomBytes(48).toString('base64url');
    const days = Number(this.config.get('REFRESH_TTL_DAYS', 7));
    const refreshExpiresAt = new Date(Date.now() + days * DAY_MS);
    await this.refreshTokens.save(
      this.refreshTokens.create({
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: refreshExpiresAt,
      }),
    );
    // housekeeping: drop this user's expired tokens so the table stays small
    await this.refreshTokens.delete({
      userId: user.id,
      expiresAt: LessThan(new Date()),
    });

    return { user, accessToken, refreshToken, refreshExpiresAt };
  }
}
