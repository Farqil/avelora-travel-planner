import { NestExpressApplication } from '@nestjs/platform-express';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { MailMessage, MailService } from '../src/mail/mail.service';
import {
  bearer,
  createTestApp,
  PNG_1PX,
  registerUser,
  removeTestUploads,
  resetDatabase,
  TestUser,
} from './helpers';

interface Share {
  memberId: string;
  amount: number;
}

/** the requirements' trip: andi (owner), budi (guest), citra (editor), dinda (viewer) */
describe('Finance: expenses, contributions, summary, settlement (e2e)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let sendMail: jest.SpyInstance<Promise<boolean>, [MailMessage]>;
  let andi: TestUser;
  let citra: TestUser;
  let dinda: TestUser;
  let stranger: TestUser;
  let tripId: string;
  /** member ids. */
  let m: { andi: string; budi: string; citra: string; dinda: string };

  const api = () => request(app.getHttpServer());
  const DATE = '2026-12-24';

  /** adds a registered user straight in the database */
  async function addMember(
    user: TestUser,
    role: 'EDITOR' | 'VIEWER',
  ): Promise<string> {
    const rows: { id: string }[] = await dataSource.query(
      `INSERT INTO trip_members ("tripId", "userId", "displayName", role) VALUES ($1, $2, $3, $4) RETURNING id`,
      [tripId, user.id, user.name, role],
    );
    return rows[0].id;
  }

  function addExpense(by: TestUser, body: Record<string, unknown>) {
    return api()
      .post(`/api/trips/${tripId}/expenses`)
      .set(...bearer(by.accessToken))
      .send({ spentOn: DATE, ...body });
  }

  function sharedExpense(
    by: TestUser,
    title: string,
    amount: number,
    paidById: string,
    extra = {},
  ) {
    return addExpense(by, {
      title,
      amount,
      paidById,
      type: 'SHARED',
      participantIds: [m.andi, m.budi, m.citra, m.dinda],
      ...extra,
    });
  }

  const sharesOf = (body: { shares: Share[] }) =>
    Object.fromEntries(body.shares.map((s) => [s.memberId, s.amount]));

  beforeAll(async () => {
    ({ app, dataSource } = await createTestApp());
    sendMail = jest.spyOn(app.get(MailService), 'send');
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
    andi = await registerUser(app, { email: 'andi@test.dev', name: 'Andi' });
    citra = await registerUser(app, { email: 'citra@test.dev', name: 'Citra' });
    dinda = await registerUser(app, { email: 'dinda@test.dev', name: 'Dinda' });
    stranger = await registerUser(app, {
      email: 'stranger@test.dev',
      name: 'Sam Stranger',
    });

    const trip = await api()
      .post('/api/trips')
      .set(...bearer(andi.accessToken))
      .send({ title: 'Lombok Long Weekend' })
      .expect(201);
    tripId = trip.body.id;
    const budi = await api()
      .post(`/api/trips/${tripId}/guests`)
      .set(...bearer(andi.accessToken))
      .send({ displayName: 'Budi' })
      .expect(201);

    m = {
      andi: trip.body.members[0].id,
      budi: budi.body.id,
      citra: await addMember(citra, 'EDITOR'),
      dinda: await addMember(dinda, 'VIEWER'),
    };
    sendMail.mockClear();
  });

  afterAll(async () => {
    await resetDatabase(dataSource);
    removeTestUploads();
    await app.close();
  });

  describe('POST /api/trips/:tripId/expenses', () => {
    it('splits a shared expense equally between the participants (201)', async () => {
      const res = await sharedExpense(andi, 'Car rental', 4_000_000, m.andi, {
        category: 'TRANSPORT',
      }).expect(201);

      expect(res.body).toMatchObject({
        title: 'Car rental',
        category: 'TRANSPORT',
        type: 'SHARED',
        amount: 4_000_000,
        spentOn: DATE,
        paidById: m.andi,
        paidBy: { displayName: 'Andi' },
        receiptUrl: null,
      });
      expect(sharesOf(res.body)).toEqual({
        [m.andi]: 1_000_000,
        [m.budi]: 1_000_000,
        [m.citra]: 1_000_000,
        [m.dinda]: 1_000_000,
      });
    });

    it('emails each participant with an account their share, but not the guest or the recorder', async () => {
      await sharedExpense(andi, 'Car rental', 4_000_000, m.andi).expect(201);

      expect(sendMail.mock.calls.map(([mail]) => mail.to).sort()).toEqual([
        'citra@test.dev',
        'dinda@test.dev',
      ]);
      const mail = sendMail.mock.calls[0][0];
      expect(mail.subject).toBe(
        'New shared expense in "Lombok Long Weekend": Car rental',
      );
      expect(mail.text).toMatch(/Your share: Rp\s1\.000\.000/);
    });

    it('gives the leftover rupiah to the first participants so the shares add up', async () => {
      const res = await addExpense(andi, {
        title: 'Snacks',
        amount: 100_000,
        paidById: m.andi,
        type: 'SHARED',
        participantIds: [m.andi, m.citra, m.dinda],
      }).expect(201);
      expect(res.body.shares.map((s: Share) => s.amount).sort()).toEqual([
        33_333, 33_333, 33_334,
      ]);
    });

    it('puts a personal expense entirely on the payer, without email (201)', async () => {
      const res = await addExpense(andi, {
        title: 'Souvenir',
        amount: 150_000,
        paidById: m.citra,
        type: 'PERSONAL',
        category: 'OTHER',
      }).expect(201);
      expect(sharesOf(res.body)).toEqual({ [m.citra]: 150_000 });
      expect(sendMail).not.toHaveBeenCalled();
    });

    it.each([
      [
        'a zero amount',
        { title: 'X', amount: 0, paidById: 'P', type: 'PERSONAL' },
      ],
      [
        'a decimal amount',
        { title: 'X', amount: 10.5, paidById: 'P', type: 'PERSONAL' },
      ],
      ['a missing title', { amount: 1000, paidById: 'P', type: 'PERSONAL' }],
      [
        'an unknown type',
        { title: 'X', amount: 1000, paidById: 'P', type: 'GIFT' },
      ],
      [
        'an unknown category',
        {
          title: 'X',
          amount: 1000,
          paidById: 'P',
          type: 'PERSONAL',
          category: 'FUN',
        },
      ],
      [
        'a shared expense without participants',
        { title: 'X', amount: 1000, paidById: 'P', type: 'SHARED' },
      ],
      [
        'duplicate participants',
        {
          title: 'X',
          amount: 1000,
          paidById: 'P',
          type: 'SHARED',
          participantIds: ['P', 'P'],
        },
      ],
      [
        'an invalid date',
        {
          title: 'X',
          amount: 1000,
          paidById: 'P',
          type: 'PERSONAL',
          spentOn: '24/12/2026',
        },
      ],
    ])('rejects %s (400)', async (_label, body) => {
      // 'p' stands for a real member id, filled in here because ids are created per test.
      const withIds = JSON.parse(
        JSON.stringify(body).replaceAll('"P"', `"${m.andi}"`),
      ) as Record<string, unknown>;
      await addExpense(andi, withIds).expect(400);
    });

    it('rejects a payer or participant from another trip (400)', async () => {
      const other = await api()
        .post('/api/trips')
        .set(...bearer(stranger.accessToken))
        .send({ title: 'Other trip' })
        .expect(201);
      const outsider = other.body.members[0].id as string;

      await addExpense(andi, {
        title: 'X',
        amount: 1000,
        paidById: outsider,
        type: 'PERSONAL',
      }).expect(400);
      await addExpense(andi, {
        title: 'X',
        amount: 1000,
        paidById: m.andi,
        type: 'SHARED',
        participantIds: [m.andi, outsider],
      }).expect(400);
    });

    it('lets a viewer record what they paid, but not for someone else (201 / 403)', async () => {
      await addExpense(dinda, {
        title: 'Coffee',
        amount: 30_000,
        paidById: m.dinda,
        type: 'PERSONAL',
      }).expect(201);
      const res = await addExpense(dinda, {
        title: 'Coffee',
        amount: 30_000,
        paidById: m.andi,
        type: 'PERSONAL',
      }).expect(403);
      expect(res.body.message).toBe(
        'Viewers can only record expenses they paid themselves',
      );
    });

    it('is closed to non-members (403) and anonymous users (401)', async () => {
      await addExpense(stranger, {
        title: 'X',
        amount: 1000,
        paidById: m.andi,
        type: 'PERSONAL',
      }).expect(403);
      await api().post(`/api/trips/${tripId}/expenses`).send({}).expect(401);
    });
  });

  describe('GET /api/trips/:tripId/expenses (search, filter, pagination)', () => {
    beforeEach(async () => {
      await sharedExpense(andi, 'Car rental', 4_000_000, m.andi, {
        category: 'TRANSPORT',
        spentOn: '2026-12-24',
      }).expect(201);
      await sharedExpense(andi, 'Villa', 2_000_000, m.citra, {
        category: 'ACCOMMODATION',
        spentOn: '2026-12-25',
      }).expect(201);
      await addExpense(andi, {
        title: 'Seafood dinner',
        amount: 1_000_000,
        paidById: m.dinda,
        type: 'PERSONAL',
        category: 'FOOD',
        spentOn: '2026-12-26',
      }).expect(201);
    });

    const list = (query = '') =>
      api()
        .get(`/api/trips/${tripId}/expenses${query}`)
        .set(...bearer(dinda.accessToken))
        .expect(200);
    const titles = (res: request.Response) =>
      res.body.data.map((e: { title: string }) => e.title);

    it('lists every expense with payer and shares, newest spending first', async () => {
      const res = await list();
      expect(res.body.meta).toEqual({
        page: 1,
        limit: 10,
        total: 3,
        totalPages: 1,
      });
      expect(titles(res)).toEqual(['Seafood dinner', 'Villa', 'Car rental']);
      expect(res.body.data[2].shares).toHaveLength(4);
      expect(res.body.data[2].paidBy.displayName).toBe('Andi');
    });

    it('searches the title and filters by category, type and dates', async () => {
      expect(titles(await list('?search=VILL'))).toEqual(['Villa']);
      expect(titles(await list('?category=FOOD'))).toEqual(['Seafood dinner']);
      expect(titles(await list('?type=SHARED'))).toEqual([
        'Villa',
        'Car rental',
      ]);
      expect(titles(await list('?from=2026-12-25&to=2026-12-25'))).toEqual([
        'Villa',
      ]);
    });

    it('filters by member: what they paid or have a share in, keeping every share', async () => {
      const res = await list(`?memberId=${m.budi}`);
      expect(titles(res)).toEqual(['Villa', 'Car rental']);
      expect(res.body.data[0].shares).toHaveLength(4);
      expect(titles(await list(`?memberId=${m.dinda}`))).toEqual([
        'Seafood dinner',
        'Villa',
        'Car rental',
      ]);
    });

    it('paginates', async () => {
      const res = await list('?limit=2&page=2');
      expect(res.body.meta).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
      expect(titles(res)).toEqual(['Car rental']);
    });

    it.each(['category=FUN', 'memberId=abc', 'page=0', 'from=soon'])(
      'rejects "%s" (400)',
      async (query) => {
        await api()
          .get(`/api/trips/${tripId}/expenses?${query}`)
          .set(...bearer(andi.accessToken))
          .expect(400);
      },
    );

    it('gets one expense (200) and 404s for an unknown one', async () => {
      const first = (await list()).body.data[0];
      await api()
        .get(`/api/trips/${tripId}/expenses/${first.id}`)
        .set(...bearer(andi.accessToken))
        .expect(200);
      await api()
        .get(
          `/api/trips/${tripId}/expenses/00000000-0000-4000-8000-000000000000`,
        )
        .set(...bearer(andi.accessToken))
        .expect(404);
    });
  });

  describe('PATCH and DELETE /api/trips/:tripId/expenses/:expenseId', () => {
    const patch = (by: TestUser, id: string, body: Record<string, unknown>) =>
      api()
        .patch(`/api/trips/${tripId}/expenses/${id}`)
        .set(...bearer(by.accessToken))
        .send(body);
    const del = (by: TestUser, id: string) =>
      api()
        .delete(`/api/trips/${tripId}/expenses/${id}`)
        .set(...bearer(by.accessToken));

    it('recalculates the shares when the amount or participants change (200)', async () => {
      const expense = (
        await sharedExpense(andi, 'Car rental', 4_000_000, m.andi).expect(201)
      ).body;

      const cheaper = await patch(andi, expense.id, {
        amount: 2_000_000,
      }).expect(200);
      expect(sharesOf(cheaper.body)).toEqual({
        [m.andi]: 500_000,
        [m.budi]: 500_000,
        [m.citra]: 500_000,
        [m.dinda]: 500_000,
      });

      const fewer = await patch(andi, expense.id, {
        participantIds: [m.andi, m.citra],
        title: 'Car',
      }).expect(200);
      expect(fewer.body.title).toBe('Car');
      expect(sharesOf(fewer.body)).toEqual({
        [m.andi]: 1_000_000,
        [m.citra]: 1_000_000,
      });

      const personal = await patch(andi, expense.id, {
        type: 'PERSONAL',
      }).expect(200);
      expect(sharesOf(personal.body)).toEqual({ [m.andi]: 2_000_000 });
    });

    it('lets an editor change anyone’s expense, and a viewer only their own', async () => {
      const andis = (
        await sharedExpense(andi, 'Car rental', 4_000_000, m.andi).expect(201)
      ).body;
      const dindas = (
        await addExpense(dinda, {
          title: 'Coffee',
          amount: 30_000,
          paidById: m.dinda,
          type: 'PERSONAL',
        }).expect(201)
      ).body;

      await patch(citra, andis.id, { title: 'Car rental (edited)' }).expect(
        200,
      );
      await patch(dinda, dindas.id, { amount: 35_000 }).expect(200);
      const res = await patch(dinda, andis.id, { title: 'Mine now' }).expect(
        403,
      );
      expect(res.body.message).toBe(
        'You can only change what you recorded yourself',
      );
      await patch(dinda, dindas.id, { paidById: m.andi }).expect(403);
    });

    it('deletes an expense with its shares (200), then 404', async () => {
      const andis = (
        await sharedExpense(andi, 'Car rental', 4_000_000, m.andi).expect(201)
      ).body;
      const dindas = (
        await addExpense(dinda, {
          title: 'Coffee',
          amount: 30_000,
          paidById: m.dinda,
          type: 'PERSONAL',
        }).expect(201)
      ).body;

      await del(dinda, andis.id).expect(403);
      await del(dinda, dindas.id).expect(200, { message: 'Expense deleted' });
      await del(andi, andis.id).expect(200);
      await del(andi, andis.id).expect(404);
      const [{ count }] = await dataSource.query(
        'SELECT COUNT(*)::int AS count FROM expense_shares',
      );
      expect(count).toBe(0);
    });
  });

  describe('POST /api/trips/:tripId/expenses/:expenseId/receipt', () => {
    let expenseId: string;
    const upload = (
      by: TestUser,
      buffer: Buffer,
      filename: string,
      contentType: string,
    ) =>
      api()
        .post(`/api/trips/${tripId}/expenses/${expenseId}/receipt`)
        .set(...bearer(by.accessToken))
        .attach('file', buffer, { filename, contentType });
    const receiptFiles = () => {
      try {
        return readdirSync(
          resolve(process.env.UPLOAD_DIR ?? 'uploads-test', 'receipts'),
        );
      } catch {
        return [];
      }
    };

    beforeEach(async () => {
      expenseId = (
        await sharedExpense(andi, 'Villa', 2_000_000, m.andi).expect(201)
      ).body.id;
    });

    it('attaches an image receipt and serves it (201)', async () => {
      const res = await upload(
        andi,
        PNG_1PX,
        'receipt.png',
        'image/png',
      ).expect(201);
      expect(res.body.receiptUrl).toMatch(
        /^\/uploads\/receipts\/[0-9a-f-]{36}\.png$/,
      );
      await api().get(res.body.receiptUrl).expect(200);
    });

    it('accepts a PDF and replaces the old receipt file', async () => {
      const first = await upload(
        andi,
        PNG_1PX,
        'receipt.png',
        'image/png',
      ).expect(201);
      const second = await upload(
        andi,
        Buffer.from('%PDF-1.4 test'),
        'receipt.pdf',
        'application/pdf',
      ).expect(201);
      expect(second.body.receiptUrl).toMatch(/\.pdf$/);
      await api().get(first.body.receiptUrl).expect(404);
    });

    it('rejects other file types (400), big files (413) and a missing file (400)', async () => {
      await upload(
        andi,
        Buffer.from('hello'),
        'notes.txt',
        'text/plain',
      ).expect(400);
      await upload(
        andi,
        Buffer.alloc(5 * 1024 * 1024 + 1),
        'big.png',
        'image/png',
      ).expect(413);
      await api()
        .post(`/api/trips/${tripId}/expenses/${expenseId}/receipt`)
        .set(...bearer(andi.accessToken))
        .expect(400);
    });

    it("refuses a viewer on someone else's expense (403) and keeps no orphan file", async () => {
      const before = receiptFiles().length;
      await upload(dinda, PNG_1PX, 'receipt.png', 'image/png').expect(403);
      expect(receiptFiles()).toHaveLength(before);
    });
  });

  describe('Contributions', () => {
    const add = (by: TestUser, body: Record<string, unknown>) =>
      api()
        .post(`/api/trips/${tripId}/contributions`)
        .set(...bearer(by.accessToken))
        .send({ paidOn: DATE, ...body });

    it('records, lists and deletes contributions', async () => {
      const own = await add(dinda, {
        memberId: m.dinda,
        amount: 500_000,
        note: '  Transfer to Andi ',
      }).expect(201);
      expect(own.body).toMatchObject({
        memberId: m.dinda,
        amount: 500_000,
        note: 'Transfer to Andi',
        member: { displayName: 'Dinda' },
      });
      await add(citra, { memberId: m.budi, amount: 1_000_000 }).expect(201); // editor, for the guest

      const list = await api()
        .get(`/api/trips/${tripId}/contributions`)
        .set(...bearer(andi.accessToken))
        .expect(200);
      expect(list.body).toHaveLength(2);

      await api()
        .delete(`/api/trips/${tripId}/contributions/${own.body.id}`)
        .set(...bearer(dinda.accessToken))
        .expect(200, { message: 'Contribution deleted' });
    });

    it('limits viewers to their own contributions (403)', async () => {
      await add(dinda, { memberId: m.andi, amount: 1000 }).expect(403);
      const andis = await add(andi, { memberId: m.andi, amount: 1000 }).expect(
        201,
      );
      await api()
        .delete(`/api/trips/${tripId}/contributions/${andis.body.id}`)
        .set(...bearer(dinda.accessToken))
        .expect(403);
    });

    it('validates input (400) and unknown ids (404)', async () => {
      await add(andi, { memberId: m.andi, amount: -5 }).expect(400);
      await add(andi, { memberId: m.andi }).expect(400);
      await api()
        .delete(
          `/api/trips/${tripId}/contributions/00000000-0000-4000-8000-000000000000`,
        )
        .set(...bearer(andi.accessToken))
        .expect(404);
    });
  });

  describe('GET /api/trips/:tripId/finance (summary and settlement)', () => {
    /** the requirements' example: budget rp 2.200.000, fixed rp 1.500.000 */
    beforeEach(async () => {
      const plan = (path: string, body: Record<string, unknown>) =>
        api()
          .post(`/api/trips/${tripId}/plan/${path}`)
          .set(...bearer(andi.accessToken))
          .send(body)
          .expect(201);
      await plan('transports', {
        mode: 'PLANE',
        origin: 'Surabaya',
        destination: 'Lombok',
        price: 1_000_000,
        pricing: 'PER_PERSON',
      });
      await plan('stays', {
        name: 'Villa',
        checkIn: '2027-01-10',
        checkOut: '2027-01-12',
        pricePerNight: 1_000_000,
      });
      await api()
        .patch(`/api/trips/${tripId}/budget`)
        .set(...bearer(andi.accessToken))
        .send({ budgetPerPerson: 2_200_000 })
        .expect(200);

      await sharedExpense(andi, 'Shared transport', 4_000_000, m.andi, {
        category: 'TRANSPORT',
      }).expect(201);
      await sharedExpense(andi, 'Shared stay', 2_000_000, m.citra, {
        category: 'ACCOMMODATION',
      }).expect(201);
      await addExpense(dinda, {
        title: 'My meals',
        amount: 1_000_000,
        paidById: m.dinda,
        type: 'PERSONAL',
        category: 'FOOD',
      }).expect(201);
      await addExpense(andi, {
        title: 'Diving',
        amount: 500_000,
        paidById: m.andi,
        type: 'PERSONAL',
        category: 'ACTIVITY',
      }).expect(201);
      await api()
        .post(`/api/trips/${tripId}/contributions`)
        .set(...bearer(andi.accessToken))
        .send({ memberId: m.budi, amount: 1_500_000, paidOn: DATE })
        .expect(201);
    });

    const summary = (by: TestUser) =>
      api()
        .get(`/api/trips/${tripId}/finance`)
        .set(...bearer(by.accessToken));

    it('adds up budgets, costs and balances per person and for the trip', async () => {
      const res = await summary(dinda).expect(200);

      expect(res.body).toMatchObject({
        budgetPerPerson: 2_200_000,
        fixedPerPerson: 1_500_000,
        flexiblePerPerson: 700_000,
      });
      expect(res.body.totals).toEqual({
        spent: 7_500_000,
        shared: 6_000_000,
        personal: 1_500_000,
        contributed: 1_500_000,
        byCategory: {
          TRANSPORT: 4_000_000,
          ACCOMMODATION: 2_000_000,
          FOOD: 1_000_000,
          ACTIVITY: 500_000,
          SOUVENIR: 0,
          OTHER: 0,
        },
      });

      const byName = Object.fromEntries(
        res.body.members.map((row: { displayName: string }) => [
          row.displayName,
          row,
        ]),
      );
      // costs differ per person; only non-fixed categories use the spendable budget
      expect(byName.Andi).toMatchObject({
        cost: 2_000_000,
        personalCost: 500_000,
        sharedCost: 1_500_000,
        paid: 4_500_000,
        balance: 2_500_000,
        flexibleSpent: 500_000,
        flexibleLeft: 200_000,
        overBudget: false,
      });
      expect(byName.Budi).toMatchObject({
        cost: 1_500_000,
        paid: 0,
        balance: -1_500_000,
        contributed: 1_500_000,
        isGuest: true,
        flexibleSpent: 0,
        flexibleLeft: 700_000,
      });
      expect(byName.Citra).toMatchObject({
        cost: 1_500_000,
        paid: 2_000_000,
        balance: 500_000,
      });
      expect(byName.Dinda).toMatchObject({
        cost: 2_500_000,
        paid: 1_000_000,
        balance: -1_500_000,
        flexibleSpent: 1_000_000,
        flexibleLeft: -300_000,
        overBudget: true,
      });
      expect(byName.Dinda.costByCategory).toMatchObject({
        TRANSPORT: 1_000_000,
        ACCOMMODATION: 500_000,
        FOOD: 1_000_000,
      });
    });

    it('works out who pays whom, settling everyone in at most n - 1 transfers', async () => {
      const res = await summary(andi).expect(200);
      expect(res.body.settlements).toEqual([
        {
          fromMemberId: m.budi,
          toMemberId: m.andi,
          amount: 1_500_000,
          fromName: 'Budi',
          toName: 'Andi',
        },
        {
          fromMemberId: m.dinda,
          toMemberId: m.andi,
          amount: 1_000_000,
          fromName: 'Dinda',
          toName: 'Andi',
        },
        {
          fromMemberId: m.dinda,
          toMemberId: m.citra,
          amount: 500_000,
          fromName: 'Dinda',
          toName: 'Citra',
        },
      ]);
    });

    it('is for members only (403)', async () => {
      await summary(stranger).expect(403);
    });

    it("keeps the guest's money when the guest joins with an account (AR-53)", async () => {
      const invitation = await api()
        .post(`/api/trips/${tripId}/invitations`)
        .set(...bearer(andi.accessToken))
        .send({ email: 'budi@test.dev', role: 'VIEWER', guestMemberId: m.budi })
        .expect(201);
      const budi = await registerUser(app, {
        email: 'budi@test.dev',
        name: 'Budi Santoso',
      });
      await api()
        .post(`/api/invitations/${invitation.body.id}/accept`)
        .set(...bearer(budi.accessToken))
        .expect(200);

      const res = await summary(budi).expect(200);
      const row = res.body.members.find(
        (r: { memberId: string }) => r.memberId === m.budi,
      );
      expect(row).toMatchObject({
        displayName: 'Budi Santoso',
        isGuest: false,
        cost: 1_500_000,
        contributed: 1_500_000,
      });
    });

    it('blocks removing a member who has money records (409), but deleting the trip removes everything', async () => {
      const res = await api()
        .delete(`/api/trips/${tripId}/members/${m.dinda}`)
        .set(...bearer(andi.accessToken))
        .expect(409);
      expect(res.body.message).toContain('has expenses or contributions');

      await api()
        .delete(`/api/trips/${tripId}`)
        .set(...bearer(andi.accessToken))
        .expect(200);
      const [{ count }] = await dataSource.query(
        'SELECT COUNT(*)::int AS count FROM expenses',
      );
      expect(count).toBe(0);
    });
  });
});
