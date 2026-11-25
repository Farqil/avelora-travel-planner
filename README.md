# Avelora (MVP)

Web-based trip planner and budget tool. No AI. No API integration yet.

## Run
```
npm install
npm run dev      # development
npm run build    # type-check + production build into dist/
npm test         # unit tests for budget and trip logic (Vitest)
```

## Structure
```
src/
  types.ts               shared types (Plan, TransportOption, PriceSource)
  modules/
    trip.ts              defaults, validation, parsing, money formatting
    budget.ts            calculation: total = price per person x travelers + extras
    transport.ts         PriceProvider interface, sample provider, outbound links
    storage.ts           TripStorage interface + localStorage implementation
  components/            one component per MVP section
docs/DATA_SOURCES.md     data sources and their limitations
```

## Extension points
- **Price API**: implement `PriceProvider` in `modules/transport.ts`. Label results `indicative` or `realtime` and set `fetchedAt`. API tokens must live on a server proxy, never in the browser.
- **Accounts**: implement `TripStorage` remotely and swap it in `App.tsx`.
