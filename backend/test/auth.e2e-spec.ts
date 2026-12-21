import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { REFRESH_COOKIE } from '../src/auth/auth.controller';
import {
  bearer,
  createTestApp,
  getCookies,
  registerUser,
  resetDatabase,
  VALID_PASSWORD,
} from './helpers';

describe('Auth (e2e)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    ({ app, dataSource } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
  });

  afterAll(async () => {
    await resetDatabase(dataSource);
    await app.close();
  });

  describe('POST /api/auth/register', () => {
    it('creates a user, returns an access token and sets an httpOnly refresh cookie', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: '  Farqil@Test.dev ',
          name: 'Farqil',
          password: VALID_PASSWORD,
        })
        .expect(201);

      expect(res.body.user).toMatchObject({
        email: 'farqil@test.dev',
        name: 'Farqil',
      });
      expect(res.body.user.id).toEqual(expect.any(String));
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.expiresIn).toBe(900);

      const cookie = getCookies(res).join(';');
      expect(cookie).toContain(`${REFRESH_COOKIE}=`);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('Path=/api/auth');
    });

    it('stores the password as a bcrypt hash, never in plain text', async () => {
      await registerUser(app, { email: 'hash@test.dev' });
      const [row] = await dataSource.query<{ passwordHash: string }[]>(
        `SELECT "passwordHash" FROM users WHERE email = 'hash@test.dev'`,
      );
      expect(row.passwordHash).not.toBe(VALID_PASSWORD);
      expect(row.passwordHash).toMatch(/^\$2[aby]\$/);
    });

    it('rejects an email that is already registered (409)', async () => {
      await registerUser(app, { email: 'dup@test.dev' });
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'DUP@test.dev',
          name: 'Other',
          password: VALID_PASSWORD,
        })
        .expect(409);
    });

    it.each([
      [
        'an invalid email',
        { email: 'not-an-email', name: 'A B', password: VALID_PASSWORD },
      ],
      [
        'a weak password',
        { email: 'weak@test.dev', name: 'A B', password: 'password' },
      ],
      [
        'a short password',
        { email: 'short@test.dev', name: 'A B', password: 'Ab1' },
      ],
      [
        'a missing name',
        { email: 'noname@test.dev', password: VALID_PASSWORD },
      ],
      [
        'an unknown field',
        {
          email: 'x@test.dev',
          name: 'A B',
          password: VALID_PASSWORD,
          role: 'admin',
        },
      ],
    ])('rejects %s (400)', async (_label, body) => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send(body)
        .expect(400);
      expect(res.body.message).toEqual(expect.any(Array));
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with the right password (200)', async () => {
      await registerUser(app, { email: 'login@test.dev' });
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'LOGIN@test.dev', password: VALID_PASSWORD })
        .expect(200);

      expect(res.body.user.email).toBe('login@test.dev');
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(getCookies(res).join(';')).toContain(REFRESH_COOKIE);
    });

    it('rejects a wrong password (401)', async () => {
      await registerUser(app, { email: 'login@test.dev' });
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'login@test.dev', password: 'Salah12345' })
        .expect(401);
    });

    it('rejects an unknown email with the same 401', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'nobody@test.dev', password: VALID_PASSWORD })
        .expect(401);
      expect(res.body.message).toBe('Wrong email or password');
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('gives a new access token and rotates the refresh token', async () => {
      const user = await registerUser(app);

      const res = await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .set('Cookie', user.cookies)
        .expect(200);

      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user.id).toBe(user.id);
      const newCookies = getCookies(res);
      expect(newCookies.join(';')).not.toBe(user.cookies.join(';'));

      // the new access token works on a protected route.
      await request(app.getHttpServer())
        .get('/api/users/me')
        .set(...bearer(res.body.accessToken))
        .expect(200);
    });

    it('detects reuse of a rotated token and revokes every session (401)', async () => {
      const user = await registerUser(app);
      const first = await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .set('Cookie', user.cookies)
        .expect(200);

      // old token used again -> treated as stolen.
      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .set('Cookie', user.cookies)
        .expect(401);

      // ...so the newest token no longer works either.
      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .set('Cookie', getCookies(first))
        .expect(401);
    });

    it('rejects an expired refresh token (401)', async () => {
      const user = await registerUser(app);
      await dataSource.query(
        `UPDATE refresh_tokens SET "expiresAt" = now() - interval '1 day'`,
      );
      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .set('Cookie', user.cookies)
        .expect(401);
    });

    it('rejects a missing or unknown refresh token (401)', async () => {
      await request(app.getHttpServer()).post('/api/auth/refresh').expect(401);
      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .set('Cookie', `${REFRESH_COOKIE}=made-up-token`)
        .expect(401);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('revokes the refresh token and clears the cookie (204)', async () => {
      const user = await registerUser(app);
      const res = await request(app.getHttpServer())
        .post('/api/auth/logout')
        .set('Cookie', user.cookies)
        .expect(204);
      expect(getCookies(res).join(';')).toContain(`${REFRESH_COOKIE}=;`);

      await request(app.getHttpServer())
        .post('/api/auth/refresh')
        .set('Cookie', user.cookies)
        .expect(401);
    });

    it('also answers 204 without a cookie', async () => {
      await request(app.getHttpServer()).post('/api/auth/logout').expect(204);
    });
  });

  describe('Protected routes', () => {
    it('answers 401 without an access token', async () => {
      await request(app.getHttpServer()).get('/api/users/me').expect(401);
    });

    it('answers 401 with a malformed or forged token', async () => {
      await request(app.getHttpServer())
        .get('/api/users/me')
        .set('Authorization', 'Token abc')
        .expect(401);
      await request(app.getHttpServer())
        .get('/api/users/me')
        .set(...bearer('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.forged'))
        .expect(401);
    });
  });
});
