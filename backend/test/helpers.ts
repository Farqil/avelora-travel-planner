import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

/** boots the real app against the test database, set up like main.ts */
export async function createTestApp(): Promise<{
  app: NestExpressApplication;
  dataSource: DataSource;
}> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  return { app, dataSource: app.get(DataSource) };
}

/** empties every table so each test starts from a clean database. */
export async function resetDatabase(dataSource: DataSource): Promise<void> {
  const tables = dataSource.entityMetadatas
    .map((entity) => `"${entity.tableName}"`)
    .join(', ');
  await dataSource.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}

/** deletes files the tests uploaded. */
export function removeTestUploads(): void {
  rmSync(resolve(process.env.UPLOAD_DIR ?? 'uploads-test'), {
    recursive: true,
    force: true,
  });
}

export const VALID_PASSWORD = 'Rahasia123';

export interface TestUser {
  id: string;
  email: string;
  name: string;
  accessToken: string;
  /** the set-cookie header value(s), to send back as "cookie". */
  cookies: string[];
}

/** registers a user through the api and returns its tokens. */
export async function registerUser(
  app: NestExpressApplication,
  overrides: Partial<{ email: string; name: string; password: string }> = {},
): Promise<TestUser> {
  const body = {
    email:
      overrides.email ??
      `user${Math.random().toString(36).slice(2, 8)}@test.dev`,
    name: overrides.name ?? 'Test User',
    password: overrides.password ?? VALID_PASSWORD,
  };
  const res = await request(app.getHttpServer())
    .post('/api/auth/register')
    .send(body)
    .expect(201);

  return {
    id: res.body.user.id,
    email: res.body.user.email,
    name: res.body.user.name,
    accessToken: res.body.accessToken,
    cookies: getCookies(res),
  };
}

export function getCookies(res: request.Response): string[] {
  const header = res.headers['set-cookie'] as string | string[] | undefined;
  if (!header) return [];
  return Array.isArray(header) ? header : [header];
}

/** "authorization: bearer <token>" header for supertest's .set(). */
export function bearer(token: string): [string, string] {
  return ['Authorization', `Bearer ${token}`];
}

/** a tiny but real png (1x1 pixel). */
export const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
  'base64',
);
