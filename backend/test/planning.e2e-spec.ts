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

// planning: fixed cost, planned spending and the budget per person
describe('Planning: transport, accommodation, spending and budget per person (e2e)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let owner: TestUser;
  let editor: TestUser;
  let viewer: TestUser;
  let stranger: TestUser;
  let tripId: string;

  const api = () => request(app.getHttpServer());
  const getPlan = (by: TestUser) =>
    api()
      .get(`/api/trips/${tripId}/plan`)
      .set(...bearer(by.accessToken));
  const addTransport = (by: TestUser, body: Record<string, unknown>) =>
    api()
      .post(`/api/trips/${tripId}/plan/transports`)
      .set(...bearer(by.accessToken))
      .send(body);
  const addStay = (by: TestUser, body: Record<string, unknown>) =>
    api()
      .post(`/api/trips/${tripId}/plan/stays`)
      .set(...bearer(by.accessToken))
      .send(body);
  const addSpending = (by: TestUser, body: Record<string, unknown>) =>
    api()
      .post(`/api/trips/${tripId}/plan/spending`)
      .set(...bearer(by.accessToken))
      .send(body);
  const setBudget = (by: TestUser, budgetPerPerson: unknown) =>
    api()
      .patch(`/api/trips/${tripId}/budget`)
      .set(...bearer(by.accessToken))
      .send({ budgetPerPerson });

  const flight = {
    mode: 'PLANE',
    origin: 'Surabaya (SUB)',
    destination: 'Lombok (LOP)',
    departureDate: '2027-01-10',
    departureTime: '07:45',
    operator: 'Lion Air JT-123',
    price: 800_000,
    pricing: 'PER_PERSON',
  };
  const car = {
    mode: 'CAR',
    origin: 'Lombok airport',
    destination: 'Senggigi',
    price: 400_000,
    pricing: 'PER_GROUP',
  };
  // 3 nights x 1 room x 1.000.000 = 3.000.000 for the group.
  const villa = {
    name: 'Villa Senggigi',
    location: 'Senggigi, Lombok',
    checkIn: '2027-01-10',
    checkOut: '2027-01-13',
    pricePerNight: 1_000_000,
  };
  const dinner = {
    category: 'FOOD',
    title: 'Seafood dinner',
    date: '2027-01-11',
    price: 150_000,
    pricing: 'PER_PERSON',
  };
  // rp 400.000 for the group of 4 -> rp 100.000 each.
  const boat = {
    category: 'ACTIVITY',
    title: 'Snorkelling boat to the Gilis',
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
      .send({ title: 'Lombok' })
      .expect(201);
    tripId = trip.body.id;
    await addMember(editor, 'EDITOR');
    await addMember(viewer, 'VIEWER');
    await api()
      .post(`/api/trips/${tripId}/guests`)
      .set(...bearer(owner.accessToken))
      .send({ displayName: 'Budi' })
      .expect(201);
    // 4 travellers: andi, citra, dinda and the guest budi.
  });

  afterAll(async () => {
    await resetDatabase(dataSource);
    await app.close();
  });

  it('starts empty, with no budget set', async () => {
    const res = await getPlan(viewer).expect(200);
    expect(res.body).toEqual({
      transports: [],
      stays: [],
      spending: [],
      travellers: 4,
      fixedPerPerson: { transport: 0, accommodation: 0, total: 0 },
      spendingPerPerson: {
        FOOD: 0,
        ACTIVITY: 0,
        SOUVENIR: 0,
        OTHER: 0,
        total: 0,
      },
      scheduledPerPerson: {
        FOOD: 0,
        ACTIVITY: 0,
        SOUVENIR: 0,
        OTHER: 0,
        total: 0,
      },
      plannedPerPerson: 0,
      budgetPerPerson: 0,
      flexiblePerPerson: null,
      unplannedPerPerson: null,
      budgetBelowPlan: false,
    });
  });

  describe('transport', () => {
    it('adds several legs, sorted by departure, and works out the cost per person', async () => {
      await addTransport(owner, car).expect(201);
      const res = await addTransport(editor, {
        ...flight,
        notes: '  20 kg baggage ',
      }).expect(201);

      // the dated flight comes first; the undated car ride last.
      expect(res.body.transports.map((t: { mode: string }) => t.mode)).toEqual([
        'PLANE',
        'CAR',
      ]);
      expect(res.body.transports[0]).toMatchObject({
        origin: 'Surabaya (SUB)',
        departureTime: '07:45',
        notes: '20 kg baggage',
        perPerson: 800_000,
        // typed in by hand: labelled as the traveller's own quote.
        priceLabel: 'OWN_QUOTE',
        provider: null,
      });
      // a group price is split over 4 travellers.
      expect(res.body.transports[1].perPerson).toBe(100_000);
      expect(res.body.fixedPerPerson).toEqual({
        transport: 900_000,
        accommodation: 0,
        total: 900_000,
      });
    });

    it('plans a round trip (pp) with one price and a way back', async () => {
      const res = await addTransport(owner, {
        ...flight,
        roundTrip: true,
        returnDate: '2027-01-13',
        returnTime: '18:30',
        price: 1_500_000,
      }).expect(201);
      expect(res.body.transports[0]).toMatchObject({
        roundTrip: true,
        returnDate: '2027-01-13',
        returnTime: '18:30',
        perPerson: 1_500_000,
      });
      const id = res.body.transports[0].id as string;
      const patch = (body: Record<string, unknown>) =>
        api()
          .patch(`/api/trips/${tripId}/plan/transports/${id}`)
          .set(...bearer(owner.accessToken))
          .send(body);
      // back before the way there
      await patch({ returnDate: '2027-01-09' }).expect(400);
      // one way again clears the way back
      const oneWay = await patch({ roundTrip: false }).expect(200);
      expect(oneWay.body.transports[0]).toMatchObject({
        roundTrip: false,
        returnDate: null,
        returnTime: null,
      });
    });

    it.each([
      ['a return date without a round trip', { returnDate: '2027-01-13' }],
      [
        'a return time without a return date',
        { roundTrip: true, returnTime: '18:00' },
      ],
    ])('rejects %s (400)', async (_label, extra) => {
      await addTransport(owner, { ...flight, ...extra }).expect(400);
    });

    it('updates and deletes a leg', async () => {
      const added = await addTransport(owner, flight).expect(201);
      const id = added.body.transports[0].id as string;

      const updated = await api()
        .patch(`/api/trips/${tripId}/plan/transports/${id}`)
        .set(...bearer(editor.accessToken))
        .send({ price: 700_000, operator: 'Citilink' })
        .expect(200);
      expect(updated.body.transports[0]).toMatchObject({
        price: 700_000,
        operator: 'Citilink',
        origin: 'Surabaya (SUB)',
      });
      expect(updated.body.fixedPerPerson.transport).toBe(700_000);

      const removed = await api()
        .delete(`/api/trips/${tripId}/plan/transports/${id}`)
        .set(...bearer(owner.accessToken))
        .expect(200);
      expect(removed.body.transports).toEqual([]);
      await api()
        .delete(`/api/trips/${tripId}/plan/transports/${id}`)
        .set(...bearer(owner.accessToken))
        .expect(404);
    });

    it('accepts an empty patch and changes nothing', async () => {
      const added = await addTransport(owner, flight).expect(201);
      const id = added.body.transports[0].id as string;
      const res = await api()
        .patch(`/api/trips/${tripId}/plan/transports/${id}`)
        .set(...bearer(owner.accessToken))
        .send({})
        .expect(200);
      expect(res.body.transports[0]).toMatchObject({
        price: 800_000,
        operator: 'Lion Air JT-123',
      });
    });

    it.each([
      ['an unknown mode', { ...flight, mode: 'ROCKET' }],
      ['a missing origin', { ...flight, origin: ' ' }],
      ['a bad date', { ...flight, departureDate: '10-01-2027' }],
      ['a bad time', { ...flight, departureTime: '7.45' }],
      ['a negative price', { ...flight, price: -1 }],
      ['an unknown pricing', { ...flight, pricing: 'PER_ROOM' }],
      [
        'a booking link without http',
        { ...flight, bookingUrl: 'tiket.com/abc' },
      ],
      [
        'a price label set by the client',
        { ...flight, priceLabel: 'REALTIME' },
      ],
    ])('rejects %s (400)', async (_label, body) => {
      await addTransport(owner, body).expect(400);
    });
  });

  describe('accommodation', () => {
    it('works out nights, total and the cost per person', async () => {
      const res = await addStay(owner, {
        ...villa,
        rooms: 2,
        bookingUrl: 'https://example.com/villa',
      }).expect(201);
      expect(res.body.stays[0]).toMatchObject({
        name: 'Villa Senggigi',
        rooms: 2,
        nights: 3,
        total: 6_000_000,
        perPerson: 1_500_000,
        priceLabel: 'OWN_QUOTE',
      });
      expect(res.body.fixedPerPerson).toEqual({
        transport: 0,
        accommodation: 1_500_000,
        total: 1_500_000,
      });
    });

    it('splits group prices again when a traveller joins', async () => {
      await addStay(owner, villa).expect(201);
      await api()
        .post(`/api/trips/${tripId}/guests`)
        .set(...bearer(owner.accessToken))
        .send({ displayName: 'Eka' })
        .expect(201);
      const res = await getPlan(owner).expect(200);
      expect(res.body.travellers).toBe(5);
      expect(res.body.stays[0].perPerson).toBe(600_000);
    });

    it('updates and deletes a stay, checking the dates after the change', async () => {
      const added = await addStay(owner, villa).expect(201);
      const id = added.body.stays[0].id as string;
      const patch = (body: Record<string, unknown>) =>
        api()
          .patch(`/api/trips/${tripId}/plan/stays/${id}`)
          .set(...bearer(editor.accessToken))
          .send(body);

      const updated = await patch({ checkOut: '2027-01-12' }).expect(200);
      expect(updated.body.stays[0]).toMatchObject({
        nights: 2,
        total: 2_000_000,
      });
      // check-in moved onto the stored check-out.
      await patch({ checkIn: '2027-01-12' }).expect(400);

      await api()
        .delete(`/api/trips/${tripId}/plan/stays/${id}`)
        .set(...bearer(owner.accessToken))
        .expect(200);
      await patch({ rooms: 2 }).expect(404);
    });

    it.each([
      ['a check-out before check-in', { ...villa, checkOut: '2027-01-09' }],
      ['zero nights', { ...villa, checkOut: villa.checkIn }],
      ['a missing name', { ...villa, name: '' }],
      ['zero rooms', { ...villa, rooms: 0 }],
      ['a negative price', { ...villa, pricePerNight: -1 }],
    ])('rejects %s (400)', async (_label, body) => {
      await addStay(owner, body).expect(400);
    });
  });

  describe('food, activities, souvenirs and more', () => {
    it('adds plans and works out the planned spending per person, by category', async () => {
      await addSpending(owner, boat).expect(201);
      await addSpending(editor, {
        category: 'SOUVENIR',
        title: 'Pearls',
        price: 200_000,
        pricing: 'PER_PERSON',
      }).expect(201);
      const res = await addSpending(owner, {
        ...dinner,
        notes: '  Jimbaran beach ',
      }).expect(201);

      // dated plans first, by date; undated ones after.
      expect(
        res.body.spending.map((item: { title: string }) => item.title),
      ).toEqual(['Seafood dinner', 'Snorkelling boat to the Gilis', 'Pearls']);
      expect(res.body.spending[0]).toMatchObject({
        category: 'FOOD',
        notes: 'Jimbaran beach',
        perPerson: 150_000,
      });
      expect(res.body.spending[1].perPerson).toBe(100_000);
      // activities are tracked, not part of the plan: the plan is the allocation
      expect(res.body.scheduledPerPerson).toEqual({
        FOOD: 150_000,
        ACTIVITY: 100_000,
        SOUVENIR: 200_000,
        OTHER: 0,
        total: 450_000,
      });
      expect(res.body.plannedPerPerson).toBe(0);
      // not part of the fixed cost.
      expect(res.body.fixedPerPerson.total).toBe(0);
    });

    it('updates and deletes a plan', async () => {
      const added = await addSpending(owner, dinner).expect(201);
      const id = added.body.spending[0].id as string;
      const patch = (body: Record<string, unknown>) =>
        api()
          .patch(`/api/trips/${tripId}/plan/spending/${id}`)
          .set(...bearer(editor.accessToken))
          .send(body);

      const updated = await patch({
        price: 200_000,
        category: 'OTHER',
        date: null,
      }).expect(200);
      expect(updated.body.spending[0]).toMatchObject({
        price: 200_000,
        category: 'OTHER',
        date: null,
        title: 'Seafood dinner',
      });
      expect(updated.body.scheduledPerPerson).toMatchObject({
        FOOD: 0,
        OTHER: 200_000,
      });
      await patch({ category: 'TRANSPORT' }).expect(400);

      await api()
        .delete(`/api/trips/${tripId}/plan/spending/${id}`)
        .set(...bearer(owner.accessToken))
        .expect(200);
      await patch({ price: 1 }).expect(404);
    });

    it.each([
      [
        'transport, which has its own section',
        { ...dinner, category: 'TRANSPORT' },
      ],
      [
        'accommodation, which has its own section',
        { ...dinner, category: 'ACCOMMODATION' },
      ],
      ['a missing title', { ...dinner, title: '' }],
      ['a negative price', { ...dinner, price: -1 }],
      ['a bad date', { ...dinner, date: 'tomorrow' }],
      ['an unknown pricing', { ...dinner, pricing: 'PER_TABLE' }],
    ])('rejects %s (400)', async (_label, body) => {
      await addSpending(owner, body).expect(400);
    });
  });

  it('lets viewers read but not change the plan (403), and hides it from non-members', async () => {
    await addTransport(viewer, flight).expect(403);
    await addStay(viewer, villa).expect(403);
    await addSpending(viewer, dinner).expect(403);
    await getPlan(stranger).expect(403);
    await api().get(`/api/trips/${tripId}/plan`).expect(401);
  });

  describe('PUT /api/trips/:tripId/plan/allocations', () => {
    it('sets the budget per category and keeps the others', async () => {
      const put = (body: Record<string, unknown>) =>
        api()
          .put(`/api/trips/${tripId}/plan/allocations`)
          .set(...bearer(owner.accessToken))
          .send(body);
      await put({ FOOD: 500_000, SOUVENIR: 200_000 }).expect(200);
      const res = await put({ FOOD: 400_000 }).expect(200);
      expect(res.body.spendingPerPerson).toEqual({
        FOOD: 400_000,
        ACTIVITY: 0,
        SOUVENIR: 200_000,
        OTHER: 0,
        total: 600_000,
      });
      expect(res.body.plannedPerPerson).toBe(600_000);
      await put({ FOOD: -1 }).expect(400);
      await api()
        .put(`/api/trips/${tripId}/plan/allocations`)
        .set(...bearer(viewer.accessToken))
        .send({ FOOD: 1 })
        .expect(403);
    });
  });

  describe('PATCH /api/trips/:tripId/budget', () => {
    beforeEach(async () => {
      await addTransport(owner, flight).expect(201);
      await addStay(owner, villa).expect(201);
      await api()
        .put(`/api/trips/${tripId}/plan/allocations`)
        .set(...bearer(owner.accessToken))
        .send({ FOOD: 150_000, ACTIVITY: 100_000 })
        .expect(200);
      // per person: fixed 1.550.000 + allocation 250.000 = plan 1.800.000
    });

    it('sets one budget for everyone; only what is left after transport and accommodation is spendable (200)', async () => {
      const res = await setBudget(editor, 2_000_000).expect(200);
      expect(res.body).toMatchObject({
        budgetPerPerson: 2_000_000,
        fixedPerPerson: {
          transport: 800_000,
          accommodation: 750_000,
          total: 1_550_000,
        },
        spendingPerPerson: { total: 250_000 },
        plannedPerPerson: 1_800_000,
        flexiblePerPerson: 450_000,
        unplannedPerPerson: 200_000,
        budgetBelowPlan: false,
      });

      const trip = await api()
        .get(`/api/trips/${tripId}`)
        .set(...bearer(viewer.accessToken))
        .expect(200);
      expect(trip.body.budgetPerPerson).toBe(2_000_000);
    });

    it('accepts a budget exactly equal to the plan', async () => {
      const res = await setBudget(owner, 1_800_000).expect(200);
      expect(res.body).toMatchObject({
        flexiblePerPerson: 250_000,
        unplannedPerPerson: 0,
      });
    });

    it('rejects a budget below the planned cost per person (400) and keeps the old one', async () => {
      // covers transport and accommodation, but not the planned dinner and boat.
      const res = await setBudget(owner, 1_700_000).expect(400);
      expect(res.body.message[0]).toMatch(/at least Rp\s1\.800\.000/);
      expect((await getPlan(owner)).body.budgetPerPerson).toBe(0);
    });

    it('is for owners and editors only (403)', async () => {
      await setBudget(viewer, 2_000_000).expect(403);
    });

    it('validates the amount (400)', async () => {
      await setBudget(owner, -5).expect(400);
      await setBudget(owner, 'lots').expect(400);
    });

    it('warns when the plan grows past the budget, without blocking the plan', async () => {
      await setBudget(owner, 1_800_000).expect(200);
      const res = await addTransport(owner, car).expect(201);
      expect(res.body).toMatchObject({
        fixedPerPerson: { total: 1_650_000 },
        plannedPerPerson: 1_900_000,
        budgetPerPerson: 1_800_000,
        flexiblePerPerson: 150_000,
        unplannedPerPerson: -100_000,
        budgetBelowPlan: true,
      });
    });
  });
});
