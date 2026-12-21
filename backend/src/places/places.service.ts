import { Injectable, Logger } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import countries from 'i18n-iso-countries';

/** A city or a country the traveller can pick (AR-20). */
export interface Place {
  /** "city:1635882" (GeoNames id) or "country:ID". */
  id: string;
  kind: 'city' | 'country';
  name: string;
  /** Province or state, e.g. "West Nusa Tenggara". Null for countries and when unknown. */
  region: string | null;
  country: string;
  countryCode: string;
  /** What the form shows and saves: "Mataram, West Nusa Tenggara, Indonesia". */
  label: string;
  latitude: number | null;
  longitude: number | null;
}

/** The shape of one entry in the all-the-cities package. */
interface RawCity {
  cityId: number;
  name: string;
  country: string;
  adminCode: string;
  population: number;
  loc: { coordinates: [number, number] };
}

interface CityEntry {
  place: Place;
  key: string;
  /** Region and country names, normalized, for "Kuta, Lombok" style searches. */
  areaKey: string;
  countryKey: string;
  population: number;
}

interface CountryEntry {
  place: Place;
  /** Every English name and alias: "united states of america", "usa", "us"... */
  keys: string[];
}

/** Lowercase, no accents, words separated by single spaces: "São Paulo" -> "sao paulo". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** True when `text` starts with `query`, or one of its words does: "labuan bajo" matches "bajo". */
function matchesWord(text: string, query: string): boolean {
  return text.startsWith(query) || text.includes(` ${query}`);
}

/**
 * Searches about 135,000 cities and towns of the world (population 1,000 or more, from GeoNames)
 * and every country. The data ships with the app, so search works offline, without an API key or
 * rate limit. It is loaded on the first search and then kept in memory.
 */
@Injectable()
export class PlacesService {
  private readonly logger = new Logger(PlacesService.name);
  private cities: CityEntry[] | null = null;
  private countryList: CountryEntry[] | null = null;

  search(query: string, limit: number, includeCountries: boolean): Place[] {
    this.load();
    // "Kuta, Lombok": the part before the comma is the place, the rest its region or country.
    const [first, ...rest] = query.split(',');
    const name = normalize(first);
    const area = normalize(rest.join(' '));
    if (!name) return [];

    const countryHits = includeCountries && !area ? this.searchCountries(name).slice(0, 3) : [];

    // Rank: exact name, then name starting with the query, then a later word, then cities of a
    // matching country. Bigger cities first within each rank.
    const hits: { entry: CityEntry; rank: number }[] = [];
    for (const entry of this.cities!) {
      if (area && !matchesWord(entry.areaKey, area)) continue;
      let rank: number;
      if (entry.key === name) rank = 0;
      else if (entry.key.startsWith(name)) rank = 1;
      else if (entry.key.includes(` ${name}`)) rank = 2;
      else if (!area && matchesWord(entry.countryKey, name)) rank = 3;
      else continue;
      hits.push({ entry, rank });
    }
    hits.sort((a, b) => a.rank - b.rank || b.entry.population - a.entry.population);

    return [...countryHits, ...hits.slice(0, limit - countryHits.length).map((hit) => hit.entry.place)];
  }

  private searchCountries(name: string): Place[] {
    return this.countryList!.filter((country) => country.keys.some((key) => matchesWord(key, name))).map(
      (country) => country.place,
    );
  }

  private load(): void {
    if (this.cities) return;
    const started = Date.now();

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    countries.registerLocale(require('i18n-iso-countries/langs/en.json') as countries.LocaleData);
    const countryName = (code: string) => countries.getName(code, 'en') ?? code;
    // GeoNames province/state names, keyed "ID.17". Same folder in src/ (tests) and dist/ (build).
    const regions = JSON.parse(readFileSync(join(__dirname, '../../data/admin1.json'), 'utf8')) as Record<
      string,
      string
    >;

    this.countryList = Object.entries(countries.getNames('en', { select: 'all' })).map(([code, names]) => {
      const place: Place = {
        id: `country:${code}`,
        kind: 'country',
        name: countryName(code),
        region: null,
        country: countryName(code),
        countryCode: code,
        label: countryName(code),
        latitude: null,
        longitude: null,
      };
      return { place, keys: (Array.isArray(names) ? names : [names]).map(normalize) };
    });

    // The package builds a big array of objects; keep only what search needs, then let it go.
    const modulePath = require.resolve('all-the-cities');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const raw = require(modulePath) as RawCity[];
    this.cities = raw.map((city) => {
      const region = regions[`${city.country}.${city.adminCode}`] ?? null;
      const country = countryName(city.country);
      const [longitude, latitude] = city.loc.coordinates;
      const label = [city.name, region !== city.name ? region : null, country].filter(Boolean).join(', ');
      return {
        place: {
          id: `city:${city.cityId}`,
          kind: 'city',
          name: city.name,
          region,
          country,
          countryCode: city.country,
          label,
          latitude,
          longitude,
        },
        key: normalize(city.name),
        areaKey: normalize(`${region ?? ''} ${country}`),
        countryKey: normalize(country),
        population: city.population,
      };
    });
    delete require.cache[modulePath];
    this.logger.log(`Loaded ${this.cities.length} cities in ${Date.now() - started} ms`);
  }
}
