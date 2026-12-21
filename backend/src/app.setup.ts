import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

/** shared http setup: used by main.ts and the e2e tests, so tests match production */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService);

  // every endpoint lives under /api, e.g. post /api/auth/login
  app.setGlobalPrefix('api');

  // security headers; cross-origin images allowed so the web app can show uploads
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  // only the web app may call the api from a browser, with cookies (refresh token)
  app.enableCors({
    origin: config.get<string>('WEB_URL', 'http://localhost:5173'),
    credentials: true,
  });

  // reads the httponly refresh-token cookie
  app.use(cookieParser());

  // validates every body and query against its dto
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // applies @Exclude rules (e.g. user.passwordHash) to every response
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  // uploaded files are served from /uploads/<folder>/<random-name>
  const uploadDir = resolve(config.get<string>('UPLOAD_DIR', 'uploads'));
  mkdirSync(uploadDir, { recursive: true });
  app.useStaticAssets(uploadDir, { prefix: '/uploads/', index: false });
}
