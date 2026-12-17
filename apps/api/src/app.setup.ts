import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Everything the HTTP app needs besides its modules.
 * main.ts and the e2e tests both call this, so tests run against the same setup as production.
 */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService);

  // All endpoints live under /api, e.g. POST /api/auth/login.
  app.setGlobalPrefix('api');

  // Security headers. crossOriginResourcePolicy is relaxed so the web app can show uploaded images.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  // Only the web app may call the API from a browser, with cookies (refresh token).
  app.enableCors({
    origin: config.get<string>('WEB_URL', 'http://localhost:5173'),
    credentials: true,
  });

  // Reads the httpOnly refresh-token cookie.
  app.use(cookieParser());

  // Validates every request body / query against its DTO class.
  // whitelist: unknown fields are stripped; forbidNonWhitelisted: and rejected with 400.
  // transform: query strings like "?page=2" become numbers.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Applies class-transformer rules (e.g. @Exclude on User.passwordHash) to every response.
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  // Uploaded files are served from /uploads/<folder>/<random-name>.
  const uploadDir = resolve(config.get<string>('UPLOAD_DIR', 'uploads'));
  mkdirSync(uploadDir, { recursive: true });
  app.useStaticAssets(uploadDir, { prefix: '/uploads/', index: false });
}
