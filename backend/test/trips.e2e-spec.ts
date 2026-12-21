import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { TripRole } from '../src/trips/entities/trip-member.entity';
import {
  bearer,
  createTestApp,
  PNG_1PX,
  registerUser,
  removeTestUploads,
  resetDatabase,
  TestUser,
} from './helpers';

describe('Trips (e2e)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let owner: TestUser;
  let stranger: TestUser;

  const api = () => request(app.getHttpServer());

  /** creates a trip as `user` through the api and returns its body. */
  async function createTrip(
    user: TestUser,
    body: Record<string, unknown> = {},
  ) {
    const res = await api()
      .post('/api/trips')
      .set(...bearer(user.accessToken))
      .send({ title: 'Bali Getaway', ...body })
      .expect(201);
    return res.body as { id: string } & Record<string, unknown>;
  }

  /** adds a member straight in the database, a shortcut for permission tests */
  async function addMember(tripId: string, user: TestUser, role: TripRole) {
    await dataSource.query(
      `INSERT INTO trip_members ("tripId", "userId", "displayName", role) VALUES ($1, $2, $3, $4)`,
      [tripId, user.id, user.name, role],
    );
  }

  beforeAll(async () => {
    ({ app, dataSource } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
    owner = await registerUser(app, {
      email: 'owner@test.dev',
      name: 'Olivia Owner',
    });
    stranger = await registerUser(app, {
      email: 'stranger@test.dev',
      name: 'Sam Stranger',
    });
  });

  afterAll(async () => {
    await resetDatabase(dataSource);
    removeTestUploads();
    await app.close();
  });

  describe('POST /api/trips', () => {
    it('creates a trip with only a title, as DRAFT, with the creator as OWNER (201)', async () => {
      const trip = await createTrip(owner, { title: '  Weekend in Malang  ' });

      expect(trip).toMatchObject({
        title: 'Weekend in Malang',
        status: 'DRAFT',
        myRole: 'OWNER',
        startDate: null,
        createdById: owner.id,
      });
      expect(trip.members).toEqual([
        expect.objectContaining({
          userId: owner.id,
          displayName: 'Olivia Owner',
          role: 'OWNER',
          isGuest: false,
        }),
      ]);
    });

    it('stores origin, destination, dates and status (201)', async () => {
      const trip = await createTrip(owner, {
        origin: 'Surabaya',
        destination: 'Bali, Indonesia',
        startDate: '2026-12-24',
        endDate: '2026-12-28',
        status: 'PLANNING',
      });
      expect(trip).toMatchObject({
        origin: 'Surabaya',
        destination: 'Bali, Indonesia',
        startDate: '2026-12-24',
        endDate: '2026-12-28',
        status: 'PLANNING',
      });
    });

    it.each([
      ['a missing title', {}],
      ['a title that is too short', { title: 'ab' }],
      ['an invalid date', { title: 'Trip', startDate: '24-12-2026' }],
      [
        'a date with a time',
        { title: 'Trip', startDate: '2026-12-24T10:00:00Z' },
      ],
      ['an unknown status', { title: 'Trip', status: 'CANCELLED' }],
      [
        'an end date before the start date',
        { title: 'Trip', startDate: '2026-12-24', endDate: '2026-12-20' },
      ],
    ])('rejects %s (400)', async (_label, body) => {
      await api()
        .post('/api/trips')
        .set(...bearer(owner.accessToken))
        .send(body)
        .expect(400);
    });

    it('needs authentication (401)', async () => {
      await api().post('/api/trips').send({ title: 'Bali' }).expect(401);
    });
  });

  describe('GET /api/trips (search, filter, pagination)', () => {
    beforeEach(async () => {
      await createTrip(owner, {
        title: 'Bali Getaway',
        destination: 'Bali',
        startDate: '2026-12-24',
        status: 'PLANNING',
      });
      await createTrip(owner, {
        title: 'Tokyo Winter',
        destination: 'Japan',
        startDate: '2027-01-10',
        status: 'UPCOMING',
      });
      await createTrip(owner, {
        title: 'Bromo Sunrise',
        origin: 'Malang',
        destination: 'Bromo',
        startDate: '2026-11-01',
        status: 'COMPLETED',
      });
      await createTrip(stranger, {
        title: 'Someone else in Bali',
        destination: 'Bali',
      });
    });

    it('lists only my trips, with my role and member count', async () => {
      const res = await api()
        .get('/api/trips')
        .set(...bearer(owner.accessToken))
        .expect(200);

      expect(res.body.meta).toEqual({
        page: 1,
        limit: 10,
        total: 3,
        totalPages: 1,
      });
      expect(res.body.data).toHaveLength(3);
      expect(res.body.data[0]).toMatchObject({
        myRole: 'OWNER',
        memberCount: 1,
      });
      expect(
        res.body.data.map((t: { title: string }) => t.title),
      ).not.toContain('Someone else in Bali');
    });

    it('searches title, destination and origin, case-insensitively', async () => {
      const byDestination = await api()
        .get('/api/trips?search=bali')
        .set(...bearer(owner.accessToken));
      expect(
        byDestination.body.data.map((t: { title: string }) => t.title),
      ).toEqual(['Bali Getaway']);

      const byOrigin = await api()
        .get('/api/trips?search=MALANG')
        .set(...bearer(owner.accessToken));
      expect(byOrigin.body.data.map((t: { title: string }) => t.title)).toEqual(
        ['Bromo Sunrise'],
      );
    });

    it('treats % and _ in the search as normal characters', async () => {
      const res = await api()
        .get('/api/trips?search=%25')
        .set(...bearer(owner.accessToken))
        .expect(200);
      expect(res.body.data).toHaveLength(0);
    });

    it('filters by status', async () => {
      const res = await api()
        .get('/api/trips?status=UPCOMING')
        .set(...bearer(owner.accessToken));
      expect(res.body.data.map((t: { title: string }) => t.title)).toEqual([
        'Tokyo Winter',
      ]);
    });

    it('filters by start-date range and sorts by start date', async () => {
      const res = await api()
        .get('/api/trips?from=2026-12-01&to=2027-12-31&sort=startDate')
        .set(...bearer(owner.accessToken));
      expect(res.body.data.map((t: { title: string }) => t.title)).toEqual([
        'Bali Getaway',
        'Tokyo Winter',
      ]);
    });

    it('sorts by title, ignoring upper/lower case', async () => {
      await createTrip(owner, { title: 'alor island' });
      const res = await api()
        .get('/api/trips?sort=title')
        .set(...bearer(owner.accessToken));
      expect(res.body.data.map((t: { title: string }) => t.title)).toEqual([
        'alor island',
        'Bali Getaway',
        'Bromo Sunrise',
        'Tokyo Winter',
      ]);
    });

    it('paginates', async () => {
      const page1 = await api()
        .get('/api/trips?limit=2&page=1&sort=title')
        .set(...bearer(owner.accessToken));
      const page2 = await api()
        .get('/api/trips?limit=2&page=2&sort=title')
        .set(...bearer(owner.accessToken));

      expect(page1.body.meta).toEqual({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
      expect(page1.body.data).toHaveLength(2);
      expect(page2.body.data.map((t: { title: string }) => t.title)).toEqual([
        'Tokyo Winter',
      ]);
    });

    it.each([
      ['page=0'],
      ['limit=500'],
      ['status=LOST'],
      ['from=yesterday'],
      ['sort=price'],
    ])('rejects an invalid query "%s" (400)', async (query) => {
      await api()
        .get(`/api/trips?${query}`)
        .set(...bearer(owner.accessToken))
        .expect(400);
    });

    it('counts my trips per status', async () => {
      const res = await api()
        .get('/api/trips/stats')
        .set(...bearer(owner.accessToken))
        .expect(200);
      expect(res.body).toEqual({
        DRAFT: 0,
        PLANNING: 1,
        UPCOMING: 1,
        ONGOING: 0,
        COMPLETED: 1,
        total: 3,
      });
    });
  });

  describe('GET /api/trips/:tripId', () => {
    it('returns the trip to a member (200)', async () => {
      const trip = await createTrip(owner);
      await addMember(trip.id, stranger, TripRole.VIEWER);

      const res = await api()
        .get(`/api/trips/${trip.id}`)
        .set(...bearer(stranger.accessToken))
        .expect(200);
      expect(res.body).toMatchObject({ id: trip.id, myRole: 'VIEWER' });
      expect(res.body.members).toHaveLength(2);
    });

    it('answers 403 to a user who is not a member', async () => {
      const trip = await createTrip(owner);
      await api()
        .get(`/api/trips/${trip.id}`)
        .set(...bearer(stranger.accessToken))
        .expect(403);
    });

    it('answers 404 for a trip that does not exist or a malformed id', async () => {
      await api()
        .get('/api/trips/00000000-0000-4000-8000-000000000000')
        .set(...bearer(owner.accessToken))
        .expect(404);
      await api()
        .get('/api/trips/not-a-uuid')
        .set(...bearer(owner.accessToken))
        .expect(404);
    });
  });

  describe('PATCH /api/trips/:tripId', () => {
    it('lets the owner edit the trip (200)', async () => {
      const trip = await createTrip(owner, { startDate: '2026-12-24' });
      const res = await api()
        .patch(`/api/trips/${trip.id}`)
        .set(...bearer(owner.accessToken))
        .send({
          title: 'Bali & Lombok',
          endDate: '2026-12-30',
          status: 'UPCOMING',
        })
        .expect(200);
      expect(res.body).toMatchObject({
        title: 'Bali & Lombok',
        startDate: '2026-12-24',
        endDate: '2026-12-30',
        status: 'UPCOMING',
      });
    });

    it('lets an editor edit the trip (200)', async () => {
      const trip = await createTrip(owner);
      await addMember(trip.id, stranger, TripRole.EDITOR);
      await api()
        .patch(`/api/trips/${trip.id}`)
        .set(...bearer(stranger.accessToken))
        .send({ destination: 'Lombok' })
        .expect(200);
    });

    it('clears optional fields with null', async () => {
      const trip = await createTrip(owner, {
        destination: 'Bali',
        startDate: '2026-12-24',
      });
      const res = await api()
        .patch(`/api/trips/${trip.id}`)
        .set(...bearer(owner.accessToken))
        .send({ destination: null, startDate: null })
        .expect(200);
      expect(res.body).toMatchObject({ destination: null, startDate: null });
    });

    it('checks a new end date against the stored start date (400)', async () => {
      const trip = await createTrip(owner, { startDate: '2026-12-24' });
      await api()
        .patch(`/api/trips/${trip.id}`)
        .set(...bearer(owner.accessToken))
        .send({ endDate: '2026-12-01' })
        .expect(400);
    });

    it('does not allow clearing the title (400)', async () => {
      const trip = await createTrip(owner);
      await api()
        .patch(`/api/trips/${trip.id}`)
        .set(...bearer(owner.accessToken))
        .send({ title: null })
        .expect(400);
    });

    it('does not let a viewer edit (403)', async () => {
      const trip = await createTrip(owner);
      await addMember(trip.id, stranger, TripRole.VIEWER);
      await api()
        .patch(`/api/trips/${trip.id}`)
        .set(...bearer(stranger.accessToken))
        .send({ title: 'Hijacked' })
        .expect(403);
    });

    it('does not let a non-member edit (403)', async () => {
      const trip = await createTrip(owner);
      await api()
        .patch(`/api/trips/${trip.id}`)
        .set(...bearer(stranger.accessToken))
        .send({ title: 'Hijacked' })
        .expect(403);
    });
  });

  describe('DELETE /api/trips/:tripId', () => {
    it('lets the owner delete the trip and its members (200)', async () => {
      const trip = await createTrip(owner);
      await addMember(trip.id, stranger, TripRole.EDITOR);

      await api()
        .delete(`/api/trips/${trip.id}`)
        .set(...bearer(owner.accessToken))
        .expect(200);
      await api()
        .get(`/api/trips/${trip.id}`)
        .set(...bearer(owner.accessToken))
        .expect(404);

      const [{ count }] = await dataSource.query<{ count: number }[]>(
        'SELECT COUNT(*)::int AS count FROM trip_members',
      );
      expect(count).toBe(0);
    });

    it('does not let an editor delete the trip (403)', async () => {
      const trip = await createTrip(owner);
      await addMember(trip.id, stranger, TripRole.EDITOR);
      await api()
        .delete(`/api/trips/${trip.id}`)
        .set(...bearer(stranger.accessToken))
        .expect(403);
    });
  });

  describe('POST /api/trips/:tripId/cover', () => {
    it('uploads a cover image, replacing the old one (201)', async () => {
      const trip = await createTrip(owner);
      const first = await api()
        .post(`/api/trips/${trip.id}/cover`)
        .set(...bearer(owner.accessToken))
        .attach('file', PNG_1PX, {
          filename: 'cover.png',
          contentType: 'image/png',
        })
        .expect(201);
      expect(first.body.coverUrl).toMatch(
        /^\/uploads\/covers\/[0-9a-f-]{36}\.png$/,
      );

      const second = await api()
        .post(`/api/trips/${trip.id}/cover`)
        .set(...bearer(owner.accessToken))
        .attach('file', PNG_1PX, {
          filename: 'cover2.png',
          contentType: 'image/png',
        })
        .expect(201);

      // the new file is served; the replaced one was deleted.
      await api().get(second.body.coverUrl).expect(200);
      await api().get(first.body.coverUrl).expect(404);
    });

    it('rejects a non-image file (400)', async () => {
      const trip = await createTrip(owner);
      await api()
        .post(`/api/trips/${trip.id}/cover`)
        .set(...bearer(owner.accessToken))
        .attach('file', Buffer.from('%PDF-1.4'), {
          filename: 'cover.pdf',
          contentType: 'application/pdf',
        })
        .expect(400);
    });

    it('rejects an image larger than 5 MB (413)', async () => {
      const trip = await createTrip(owner);
      await api()
        .post(`/api/trips/${trip.id}/cover`)
        .set(...bearer(owner.accessToken))
        .attach('file', Buffer.alloc(5 * 1024 * 1024 + 1), {
          filename: 'big.jpg',
          contentType: 'image/jpeg',
        })
        .expect(413);
    });

    it('rejects a request without a file (400)', async () => {
      const trip = await createTrip(owner);
      await api()
        .post(`/api/trips/${trip.id}/cover`)
        .set(...bearer(owner.accessToken))
        .expect(400);
    });

    it('does not let a viewer change the cover (403)', async () => {
      const trip = await createTrip(owner);
      await addMember(trip.id, stranger, TripRole.VIEWER);
      await api()
        .post(`/api/trips/${trip.id}/cover`)
        .set(...bearer(stranger.accessToken))
        .attach('file', PNG_1PX, {
          filename: 'cover.png',
          contentType: 'image/png',
        })
        .expect(403);
    });
  });

  describe('Complete flow', () => {
    it('register → login → create trip → upload cover → find it by search → delete', async () => {
      const login = await api()
        .post('/api/auth/login')
        .send({ email: 'owner@test.dev', password: 'Rahasia123' })
        .expect(200);
      const token = login.body.accessToken as string;

      const created = await api()
        .post('/api/trips')
        .set(...bearer(token))
        .send({
          title: 'Labuan Bajo',
          destination: 'Flores',
          startDate: '2027-03-01',
          endDate: '2027-03-05',
        })
        .expect(201);

      await api()
        .post(`/api/trips/${created.body.id}/cover`)
        .set(...bearer(token))
        .attach('file', PNG_1PX, {
          filename: 'bajo.png',
          contentType: 'image/png',
        })
        .expect(201);

      const found = await api()
        .get('/api/trips?search=flores')
        .set(...bearer(token))
        .expect(200);
      expect(found.body.data).toEqual([
        expect.objectContaining({
          id: created.body.id,
          coverUrl: expect.stringMatching(/^\/uploads\/covers\//),
        }),
      ]);

      await api()
        .delete(`/api/trips/${created.body.id}`)
        .set(...bearer(token))
        .expect(200);
      const after = await api()
        .get('/api/trips')
        .set(...bearer(token))
        .expect(200);
      expect(after.body.meta.total).toBe(0);
    });
  });
});
