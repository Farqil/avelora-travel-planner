import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import {
  bearer,
  createTestApp,
  registerUser,
  resetDatabase,
  TestUser,
} from './helpers';

// itinerary: built from the plan's transport, stays and dated activities
describe('Itinerary (e2e)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let owner: TestUser;
  let editor: TestUser;
  let viewer: TestUser;
  let stranger: TestUser;
  let tripId: string;

  const api = () => request(app.getHttpServer());
  const getItinerary = (by: TestUser) =>
    api()
      .get(`/api/trips/${tripId}/itinerary`)
      .set(...bearer(by.accessToken));
  const addActivity = (by: TestUser, body: Record<string, unknown>) =>
    api()
      .post(`/api/trips/${tripId}/plan/spending`)
      .set(...bearer(by.accessToken))
      .send(body);

  const snorkel = {
    category: 'ACTIVITY',
    title: 'Snorkelling at Gili Trawangan',
    date: '2027-01-16',
    startTime: '09:00',
    endTime: '12:00',
    place: 'Gili Trawangan',
    notes: 'Bring sunscreen',
    price: 400_000,
    pricing: 'PER_GROUP',
  };

  async function addMember(user: TestUser, role: 'EDITOR' | 'VIEWER') {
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
    owner = await registerUser(app, { email: 'owner@test.dev', name: 'Andi' });
    editor = await registerUser(app, {
      email: 'editor@test.dev',
      name: 'Citra',
    });
    viewer = await registerUser(app, {
      email: 'viewer@test.dev',
      name: 'Dinda',
    });
    stranger = await registerUser(app, {
      email: 'stranger@test.dev',
      name: 'Sam',
    });
    const trip = await api()
      .post('/api/trips')
      .set(...bearer(owner.accessToken))
      .send({
        title: 'Lombok Long Weekend',
        destination: 'Lombok',
        startDate: '2027-01-15',
        endDate: '2027-01-17',
      })
      .expect(201);
    tripId = trip.body.id;
    await addMember(editor, 'EDITOR');
    await addMember(viewer, 'VIEWER');
    await api()
      .post(`/api/trips/${tripId}/guests`)
      .set(...bearer(owner.accessToken))
      .send({ displayName: 'Budi' })
      .expect(201);
    // 4 travellers.
  });

  afterAll(async () => {
    await resetDatabase(dataSource);
    await app.close();
  });

  describe('GET /api/trips/:tripId/itinerary', () => {
    beforeEach(async () => {
      const plan = (path: string, body: Record<string, unknown>) =>
        api()
          .post(`/api/trips/${tripId}/plan/${path}`)
          .set(...bearer(owner.accessToken))
          .send(body)
          .expect(201);
      await plan('transports', {
        mode: 'PLANE',
        origin: 'Surabaya, East Java, Indonesia',
        destination: 'Mataram, West Nusa Tenggara, Indonesia',
        departureDate: '2027-01-15',
        departureTime: '07:45',
        operator: 'Lion Air JT-650',
        price: 900_000,
        pricing: 'PER_PERSON',
      });
      await plan('stays', {
        name: 'Villa Senggigi',
        location: 'Senggigi',
        checkIn: '2027-01-15',
        checkOut: '2027-01-17',
        pricePerNight: 1_000_000,
      });
      await addActivity(editor, snorkel).expect(201);
      await addActivity(editor, {
        category: 'FOOD',
        title: 'Seafood dinner',
        date: '2027-01-16',
        startTime: '19:00',
        price: 150_000,
        pricing: 'PER_PERSON',
      }).expect(201);
      await addActivity(editor, {
        category: 'SOUVENIR',
        title: 'Pearls',
        price: 200_000,
        pricing: 'PER_PERSON',
      }).expect(201);
    });

    it('lists every day of the trip with transport, stays and activities in order', async () => {
      const res = await getItinerary(viewer).expect(200);
      expect(res.body.trip).toMatchObject({
        title: 'Lombok Long Weekend',
        startDate: '2027-01-15',
        endDate: '2027-01-17',
      });
      expect(res.body.travellers).toBe(4);
      expect(
        res.body.days.map((d: { date: string; dayNumber: number }) => [
          d.date,
          d.dayNumber,
        ]),
      ).toEqual([
        ['2027-01-15', 1],
        ['2027-01-16', 2],
        ['2027-01-17', 3],
      ]);

      const [day1, day2, day3] = res.body.days;
      expect(day1.entries.map((e: { kind: string }) => e.kind)).toEqual([
        'transport',
        'check-in',
      ]);
      expect(day1.entries[0]).toMatchObject({
        title:
          'Surabaya, East Java, Indonesia → Mataram, West Nusa Tenggara, Indonesia',
        mode: 'PLANE',
        startTime: '07:45',
        detail: 'Lion Air JT-650',
        perPerson: 900_000,
      });
      expect(day1.stayTonight).toMatchObject({ name: 'Villa Senggigi' });

      expect(day2.entries.map((e: { title: string }) => e.title)).toEqual([
        'Snorkelling at Gili Trawangan',
        'Seafood dinner',
      ]);
      expect(day2.entries[0]).toMatchObject({
        kind: 'activity',
        startTime: '09:00',
        endTime: '12:00',
        place: 'Gili Trawangan',
        notes: 'Bring sunscreen',
        perPerson: 100_000,
        overlaps: false,
      });
      // ar-16: the day's planned spending per person.
      expect(day2.spendingPerPerson).toBe(250_000);

      expect(day3.entries.map((e: { kind: string }) => e.kind)).toEqual([
        'check-out',
      ]);
      expect(day3.stayTonight).toBeNull();

      expect(
        res.body.unscheduled.map((e: { title: string }) => e.title),
      ).toEqual(['Pearls']);
      // activities are planned spending: the plan and the itinerary agree.
      expect(res.body.spendingPerPerson).toBe(450_000);
      const plan = await api()
        .get(`/api/trips/${tripId}/plan`)
        .set(...bearer(viewer.accessToken))
        .expect(200);
      expect(plan.body.scheduledPerPerson.total).toBe(450_000);
    });

    it('shows the hotel check-in and check-out times', async () => {
      const plan = await api()
        .get(`/api/trips/${tripId}/plan`)
        .set(...bearer(owner.accessToken));
      const stayId = plan.body.stays[0].id as string;
      await api()
        .patch(`/api/trips/${tripId}/plan/stays/${stayId}`)
        .set(...bearer(editor.accessToken))
        .send({ checkInTime: '14:00', checkOutTime: '12:00', peoplePerRoom: 2 })
        .expect(200);
      const days = (await getItinerary(owner).expect(200)).body.days;
      expect(
        days[0].entries.find((e: { kind: string }) => e.kind === 'check-in')
          .startTime,
      ).toBe('14:00');
      expect(
        days[2].entries.find((e: { kind: string }) => e.kind === 'check-out')
          .startTime,
      ).toBe('12:00');
    });

    it('puts the way back of a round trip on its own day', async () => {
      await api()
        .post(`/api/trips/${tripId}/plan/transports`)
        .set(...bearer(owner.accessToken))
        .send({
          mode: 'FERRY',
          origin: 'Bangsal',
          destination: 'Gili Trawangan',
          departureDate: '2027-01-16',
          departureTime: '07:00',
          roundTrip: true,
          returnDate: '2027-01-17',
          returnTime: '16:00',
          price: 200_000,
          pricing: 'PER_PERSON',
        })
        .expect(201);
      const days = (await getItinerary(owner).expect(200)).body.days;
      const back = days[2].entries.find(
        (e: { returnLeg: boolean }) => e.returnLeg,
      );
      expect(back).toMatchObject({
        title: 'Gili Trawangan → Bangsal',
        startTime: '16:00',
        perPerson: 0,
      });
    });

    it('flags activities whose times overlap', async () => {
      await addActivity(owner, {
        category: 'ACTIVITY',
        title: 'Island tour',
        date: '2027-01-16',
        startTime: '11:00',
        endTime: '15:00',
        price: 0,
        pricing: 'PER_PERSON',
      }).expect(201);
      const day2 = (await getItinerary(owner).expect(200)).body.days[1];
      const flags = Object.fromEntries(
        day2.entries.map((e: { title: string; overlaps: boolean }) => [
          e.title,
          e.overlaps,
        ]),
      );
      expect(flags).toEqual({
        'Snorkelling at Gili Trawangan': true,
        'Island tour': true,
        'Seafood dinner': false,
      });
    });

    it('moves an activity to another day and back to unscheduled', async () => {
      const day2 = (await getItinerary(owner)).body.days[1];
      const id = day2.entries[1].sourceId as string;
      const patch = (body: Record<string, unknown>) =>
        api()
          .patch(`/api/trips/${tripId}/plan/spending/${id}`)
          .set(...bearer(editor.accessToken))
          .send(body);

      await patch({ date: '2027-01-17', startTime: '12:00' }).expect(200);
      let res = await getItinerary(owner);
      expect(
        res.body.days[2].entries.map((e: { title: string }) => e.title),
      ).toEqual(['Seafood dinner', 'Check out: Villa Senggigi'].reverse());

      // a time without a day is refused; clear both together.
      await patch({ date: null }).expect(400);
      await patch({ date: null, startTime: null }).expect(200);
      res = await getItinerary(owner);
      expect(
        res.body.unscheduled.map((e: { title: string }) => e.title),
      ).toEqual(['Seafood dinner', 'Pearls']);
    });

    it('is readable by every member but closed to others (403) and anonymous users (401)', async () => {
      await getItinerary(viewer).expect(200);
      await getItinerary(stranger).expect(403);
      await api().get(`/api/trips/${tripId}/itinerary`).expect(401);
    });

    it('exports an .ics calendar file (AR-31)', async () => {
      const res = await api()
        .get(`/api/trips/${tripId}/itinerary/calendar`)
        .set(...bearer(viewer.accessToken))
        .buffer(true)
        .parse((response, done) => {
          let body = '';
          response.on(
            'data',
            (chunk: Buffer) => (body += chunk.toString('utf8')),
          );
          response.on('end', () => done(null, body));
        })
        .expect(200);
      expect(res.headers['content-type']).toMatch(/^text\/calendar/);
      expect(res.headers['content-disposition']).toBe(
        'attachment; filename="lombok-long-weekend-itinerary.ics"',
      );
      const ics = res.body as string;
      expect(ics).toMatch(/^BEGIN:VCALENDAR\r\n/);
      expect(ics).toContain('SUMMARY:Stay: Villa Senggigi');
      expect(ics).toContain(
        'DTSTART:20270116T090000\r\nDTEND:20270116T120000\r\nSUMMARY:Snorkelling at Gili Trawangan',
      );
      // unscheduled things are not in the calendar.
      expect(ics).not.toContain('Pearls');

      await api()
        .get(`/api/trips/${tripId}/itinerary/calendar`)
        .set(...bearer(stranger.accessToken))
        .expect(403);
    });
  });

  it('shows only planned days when the trip has no dates', async () => {
    await api()
      .patch(`/api/trips/${tripId}`)
      .set(...bearer(owner.accessToken))
      .send({ startDate: null, endDate: null })
      .expect(200);
    await addActivity(owner, { ...snorkel, date: '2027-02-01' }).expect(201);
    const res = await getItinerary(owner).expect(200);
    expect(
      res.body.days.map((d: { date: string; dayNumber: number }) => [
        d.date,
        d.dayNumber,
      ]),
    ).toEqual([['2027-02-01', 1]]);
  });

  describe('activity times (AR-29)', () => {
    it.each([
      ['a time without a day', { ...snorkel, date: null }],
      ['an end time without a start time', { ...snorkel, startTime: null }],
      [
        'an end before the start',
        { ...snorkel, startTime: '12:00', endTime: '09:00' },
      ],
      ['an end equal to the start', { ...snorkel, endTime: '09:00' }],
      ['a badly written time', { ...snorkel, startTime: '9am' }],
      [
        'a place longer than 200 characters',
        { ...snorkel, place: 'x'.repeat(201) },
      ],
    ])('rejects %s (400)', async (_label, body) => {
      await addActivity(owner, body).expect(400);
    });

    it('accepts a free activity with only a day', async () => {
      const res = await addActivity(owner, {
        category: 'OTHER',
        title: 'Sunset at Bukit Merese',
        date: '2027-01-16',
        price: 0,
        pricing: 'PER_PERSON',
      }).expect(201);
      expect(res.body.spending[0]).toMatchObject({
        startTime: null,
        endTime: null,
        place: null,
        perPerson: 0,
      });
    });

    it('lets only owners and editors change the itinerary (AR-30)', async () => {
      await addActivity(viewer, snorkel).expect(403);
    });
  });
});
