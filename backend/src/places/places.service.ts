import { Injectable, Logger } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import countries from 'i18n-iso-countries';

/** a city or country the traveller can pick (ar-20) */
export interface Place {
  // "city:1635882" (geonames id) or "country:ID"
  id: string;
  kind: 'city' | 'country';
  name: string;
  // province or state, e.g. "West Nusa Tenggara"; null for countries
  region: string | null;
  country: string;
  countryCode: string;
  // what the form shows and saves: "Mataram, West Nusa Tenggara, Indonesia"
  label: string;
  latitude: number | null;
  longitude: number | null;
}

/** one entry of the all-the-cities package */
interface RawCity {
  cityId: number;
  name: string;
  country: string;
  adminCode: string;
  population: number;
  loc: { coordinates: [number, number] };
}

/** a city with its search keys worked out once */
interface CityEntry {
  place: Place;
  key: string;
  // region and country, for "kuta, lombok" searches
  areaKey: string;
  countryKey: string;
  population: number;
}

/** a country with every english name and alias ("usa", "uk"…) */
interface CountryEntry {
  place: Place;
  keys: string[];
}

/** lowercase, no accents, single spaces: "São-Paulo" -> "sao paulo" */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** text starts with the query, or one of its words does: "labuan bajo" matches "bajo" */
function matchesWord(text: string, query: string): boolean {
  return text.startsWith(query) || text.includes(` ${query}`);
}

/** offline search over ~135,000 world cities and every country, loaded on first use */
@Injectable()
export class PlacesService {
  private readonly logger = new Logger(PlacesService.name);
  private cities: CityEntry[] | null = null;
  private countryList: CountryEntry[] | null = null;

  /** best matches for a query, countries first when asked for */
  search(query: string, limit: number, includeCountries: boolean): Place[] {
    this.load();
    // "kuta, lombok": before the comma is the place, after it the region or country
    const [first, ...rest] = query.split(',');
    const name = normalize(first);
    const area = normalize(rest.join(' '));
    if (!name) return [];

    const countryHits =
      includeCountries && !area ? this.searchCountries(name).slice(0, 3) : [];

    // rank: exact name, prefix, later word, then country; bigger cities first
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
    hits.sort(
      (a, b) => a.rank - b.rank || b.entry.population - a.entry.population,
    );

    return [
      ...countryHits,
      ...hits
        .slice(0, limit - countryHits.length)
        .map((hit) => hit.entry.place),
    ];
  }

  // countries whose name or an alias matches
  private searchCountries(name: string): Place[] {
    return this.countryList!.filter((country) =>
      country.keys.some((key) => matchesWord(key, name)),
    ).map((country) => country.place);
  }

  // builds the in-memory index once, on the first search
  private load(): void {
    if (this.cities) return;
    const started = Date.now();

    // english country names; read as json so no require() is needed
    const english = JSON.parse(
      readFileSync(require.resolve('i18n-iso-countries/langs/en.json'), 'utf8'),
    ) as countries.LocaleData;
    countries.registerLocale(english);
    const countryName = (code: string) => countries.getName(code, 'en') ?? code;
    // geonames province names keyed "ID.17"; the same relative path works from src/ and dist/
    const regions = JSON.parse(
      readFileSync(join(__dirname, '../../data/admin1.json'), 'utf8'),
    ) as Record<string, string>;

    this.countryList = Object.entries(
      countries.getNames('en', { select: 'all' }),
    ).map(([code, names]) => {
      const label = countryName(code);
      const place: Place = {
        id: `country:${code}`,
        kind: 'country',
        name: label,
        region: null,
        country: label,
        countryCode: code,
        label,
        latitude: null,
        longitude: null,
      };
      return {
        place,
        keys: (Array.isArray(names) ? names : [names]).map(normalize),
      };
    });

    // the package is a big array of objects: keep only what search needs, then let it go
    const modulePath = require.resolve('all-the-cities');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const raw = require(modulePath) as RawCity[];
    this.cities = raw.map((city) => {
      const region = regions[`${city.country}.${city.adminCode}`] ?? null;
      const country = countryName(city.country);
      const [longitude, latitude] = city.loc.coordinates;
      // skip the region when it repeats the city ("Jakarta, Jakarta")
      const label = [city.name, region !== city.name ? region : null, country]
        .filter(Boolean)
        .join(', ');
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
    this.logger.log(
      `Loaded ${this.cities.length} cities in ${Date.now() - started} ms`,
    );
  }
}
