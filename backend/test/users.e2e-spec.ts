import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import {
  bearer,
  createTestApp,
  PNG_1PX,
  registerUser,
  removeTestUploads,
  resetDatabase,
  TestUser,
} from './helpers';

describe('Users / profile (e2e)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let user: TestUser;

  beforeAll(async () => {
    ({ app, dataSource } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
    user = await registerUser(app, {
      email: 'farqil@test.dev',
      name: 'Farqil',
    });
  });

  afterAll(async () => {
    await resetDatabase(dataSource);
    removeTestUploads();
    await app.close();
  });

  describe('GET /api/users/me', () => {
    it('returns the logged-in user without the password hash', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/users/me')
        .set(...bearer(user.accessToken))
        .expect(200);

      expect(res.body).toMatchObject({
        id: user.id,
        email: 'farqil@test.dev',
        name: 'Farqil',
        avatarUrl: null,
      });
      expect(res.body.passwordHash).toBeUndefined();
    });

    it('answers 404 when the account behind a valid token no longer exists', async () => {
      await dataSource.query('DELETE FROM users');
      await request(app.getHttpServer())
        .get('/api/users/me')
        .set(...bearer(user.accessToken))
        .expect(404);
    });
  });

  describe('PATCH /api/users/me', () => {
    it('renames the user in every trip they are in', async () => {
      const server = app.getHttpServer();
      const trip = await request(server)
        .post('/api/trips')
        .set(...bearer(user.accessToken))
        .send({ title: 'Bali trip' })
        .expect(201);
      await request(server)
        .patch('/api/users/me')
        .set(...bearer(user.accessToken))
        .send({ name: 'Andi Pratama' })
        .expect(200);
      const res = await request(server)
        .get(`/api/trips/${trip.body.id}`)
        .set(...bearer(user.accessToken))
        .expect(200);
      expect(res.body.members[0].displayName).toBe('Andi Pratama');
    });

    it('updates name, phone and home city (200)', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/users/me')
        .set(...bearer(user.accessToken))
        .send({
          name: 'Farqil A.',
          phone: '+62 812-3456-7890',
          homeCity: 'Surabaya',
        })
        .expect(200);

      expect(res.body).toMatchObject({
        name: 'Farqil A.',
        phone: '+62 812-3456-7890',
        homeCity: 'Surabaya',
      });
    });

    it('rejects invalid data (400)', async () => {
      await request(app.getHttpServer())
        .patch('/api/users/me')
        .set(...bearer(user.accessToken))
        .send({ phone: 'call me maybe' })
        .expect(400);
    });

    it('does not let a user change their email through the profile (400)', async () => {
      await request(app.getHttpServer())
        .patch('/api/users/me')
        .set(...bearer(user.accessToken))
        .send({ email: 'other@test.dev' })
        .expect(400);
    });
  });

  describe('POST /api/users/me/avatar', () => {
    it('uploads a PNG, links it to the user and serves it (201)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/users/me/avatar')
        .set(...bearer(user.accessToken))
        .attach('file', PNG_1PX, {
          filename: 'me.png',
          contentType: 'image/png',
        })
        .expect(201);

      expect(res.body.avatarUrl).toMatch(
        /^\/uploads\/avatars\/[0-9a-f-]{36}\.png$/,
      );

      const file = await request(app.getHttpServer())
        .get(res.body.avatarUrl)
        .expect(200);
      expect(file.headers['content-type']).toBe('image/png');

      const me = await request(app.getHttpServer())
        .get('/api/users/me')
        .set(...bearer(user.accessToken));
      expect(me.body.avatarUrl).toBe(res.body.avatarUrl);
    });

    it('rejects a file that is not an image (400)', async () => {
      await request(app.getHttpServer())
        .post('/api/users/me/avatar')
        .set(...bearer(user.accessToken))
        .attach('file', Buffer.from('hello'), {
          filename: 'notes.txt',
          contentType: 'text/plain',
        })
        .expect(400);
    });

    it('rejects a file whose extension does not match its type (400)', async () => {
      await request(app.getHttpServer())
        .post('/api/users/me/avatar')
        .set(...bearer(user.accessToken))
        .attach('file', PNG_1PX, {
          filename: 'me.exe',
          contentType: 'image/png',
        })
        .expect(400);
    });

    it('rejects an image larger than 2 MB (413)', async () => {
      const big = Buffer.alloc(2 * 1024 * 1024 + 1);
      await request(app.getHttpServer())
        .post('/api/users/me/avatar')
        .set(...bearer(user.accessToken))
        .attach('file', big, { filename: 'big.png', contentType: 'image/png' })
        .expect(413);
    });

    it('rejects a request without a file (400)', async () => {
      await request(app.getHttpServer())
        .post('/api/users/me/avatar')
        .set(...bearer(user.accessToken))
        .expect(400);
    });

    it('rejects an upload without authentication (401)', async () => {
      await request(app.getHttpServer())
        .post('/api/users/me/avatar')
        .attach('file', PNG_1PX, {
          filename: 'me.png',
          contentType: 'image/png',
        })
        .expect(401);
    });
  });
});
