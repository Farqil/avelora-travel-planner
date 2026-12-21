# Data sources and limitations

| Source | What it provides | Limitations |
|---|---|---|
| User input (Planning tab) | Every transport and accommodation price today | Not verified by Avelora. Saved as "My own quote"; the API does not let a client pick another label. |
| PostgreSQL (`transport_plans`, `stay_plans`) | The saved plan, shared by every member of the trip | Each row keeps `priceLabel`, `provider`, `externalRef`, `priceFetchedAt` and `bookingUrl`, ready for a provider integration. |
| `all-the-cities` npm package (MIT), from GeoNames `cities1000` | About 135,000 cities and towns with population ≥ 1,000: name, country code, province code, population, coordinates | Places under 1,000 people, islands and airports are missing; the form still accepts typed text. Snapshot data, not updated live. |
| `backend/data/admin1.json`, from GeoNames `admin1CodesASCII` via the `cities.json` package (CC BY 4.0) | Province and state names, e.g. `ID.17` → West Nusa Tenggara | 889 cities have no province name and show city and country only. Attribution: GeoNames, geonames.org. |
| `i18n-iso-countries` npm package (MIT) | English country names and aliases (USA, UK…) | Official names can be long, e.g. "United States of America". |
| Booking link | A link a traveller pastes (tiket.com, Traveloka, Agoda…) | Only stored and shown. Prices are NOT imported. |

## Price labels
- **Real-time**: only valid with a live provider integration (none yet).
  Only the server sets labels other than "My own quote".
- **Indicative**: cached or typical prices. Must show when the data was fetched once an API is used.
- **Sample**: demo data (not used yet).
- **My own quote**: entered by the user.

## Researched for a later phase (not integrated)
- Amadeus Self-Service: portal decommissioned on 17 July 2026.
- Skyscanner: approved commercial partners only.
- Duffel: check current eligibility and fees before relying on it.
- Aviasales Data API (Travelpayouts): free for partners, cached prices stored 2 to 7 days, so labeled "Indicative". Domestic Indonesian route coverage is unverified.
- No public train or bus price API found for Indonesia.
