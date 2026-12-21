import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { normalize } from '../src/places/places.service';
import {
  bearer,
  createTestApp,
  registerUser,
  resetDatabase,
  TestUser,
} from './helpers';

/** city and country search for origin, destination and accommodation fields (ar-20). */
describe('Places search (e2e)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let user: TestUser;

  const search = (query: Record<string, string | number | boolean>) =>
    request(app.getHttpServer())
      .get('/api/places')
      .query(query)
      .set(...bearer(user.accessToken));
  const labels = async (query: Record<string, string | number | boolean>) =>
    ((await search(query).expect(200)).body as { label: string }[]).map(
      (place) => place.label,
    );

  beforeAll(async () => {
    ({ app, dataSource } = await createTestApp());
    await resetDatabase(dataSource);
    user = await registerUser(app, { email: 'places@test.dev', name: 'Andi' });
  });

  afterAll(async () => {
    await resetDatabase(dataSource);
    await app.close();
  });

  it('finds a city with its province and country, biggest match first', async () => {
    const res = await search({ q: 'mataram' }).expect(200);
    expect(res.body[0]).toEqual({
      id: 'city:1635882',
      kind: 'city',
      name: 'Mataram',
      region: 'West Nusa Tenggara',
      country: 'Indonesia',
      countryCode: 'ID',
      label: 'Mataram, West Nusa Tenggara, Indonesia',
      latitude: expect.any(Number),
      longitude: expect.any(Number),
    });
    expect((await labels({ q: 'Paris' }))[0]).toBe(
      'Paris, Île-de-France, France',
    );
  });

  it('finds small towns and later words of a name', async () => {
    expect(await labels({ q: 'senggigi' })).toContain(
      'Senggigi, West Nusa Tenggara, Indonesia',
    );
    // names starting with the query rank first; a later word ("labuan bajo") still matches.
    expect(await labels({ q: 'Bajo, Indonesia' })).toContain(
      'Labuan Bajo, East Nusa Tenggara, Indonesia',
    );
  });

  it('ignores accents and case', async () => {
    expect((await labels({ q: 'SAO PAULO' }))[0]).toMatch(
      /^São Paulo, .*Brazil$/,
    );
  });

  it('narrows by region or country after a comma', async () => {
    const all = await labels({ q: 'Paris', limit: 20 });
    expect(
      all.some((label) => label.endsWith('United States of America')),
    ).toBe(true);
    const inUs = await labels({ q: 'Paris, united states' });
    expect(inUs.length).toBeGreaterThan(0);
    expect(
      inUs.every(
        (label) =>
          label.startsWith('Paris') &&
          label.endsWith('United States of America'),
      ),
    ).toBe(true);
  });

  it("lists a country's biggest cities when the query is a country", async () => {
    const res = await labels({ q: 'Indonesia' });
    expect(res[0]).toBe('Jakarta, Indonesia');
  });

  it('suggests the country itself when asked to', async () => {
    const res = await search({ q: 'japan', countries: true }).expect(200);
    expect(res.body[0]).toMatchObject({
      kind: 'country',
      id: 'country:JP',
      label: 'Japan',
      latitude: null,
    });
    expect(res.body[1]).toMatchObject({ kind: 'city', countryCode: 'JP' });
    // aliases work too.
    expect(
      (await search({ q: 'usa', countries: true }).expect(200)).body[0],
    ).toMatchObject({ countryCode: 'US' });
  });

  it('respects the limit and returns nothing for an unknown place', async () => {
    expect(await labels({ q: 'san', limit: 3 })).toHaveLength(3);
    expect(await labels({ q: 'qqqzzzxx' })).toEqual([]);
    expect(await labels({ q: ', ,' })).toEqual([]);
  });

  it.each([
    ['a missing query', {}],
    ['a one-letter query', { q: 'a' }],
    ['a limit above 20', { q: 'bali', limit: 50 }],
  ])('rejects %s (400)', async (_label, query) => {
    await search(query).expect(400);
  });

  it('is for signed-in users only (401)', async () => {
    await request(app.getHttpServer())
      .get('/api/places')
      .query({ q: 'bali' })
      .expect(401);
  });

  it('normalizes text for matching', () => {
    expect(normalize('  São-Paulo  ')).toBe('sao paulo');
    expect(normalize('Île-de-France')).toBe('ile de france');
  });
});
