# Data sources and limitations

| Source | What it provides | Limitations |
|---|---|---|
| User input | All prices in the MVP | Not verified by Avelora. "Real-time" and "Indicative" are labels the user chooses. |
| Sample provider (`frontend/src/modules/transport.ts`) | Three invented demo options | Not real fares. Always labeled "Sample". |
| Google Flights, Rome2Rio, Omio links | Outbound search pages | Prefill is not guaranteed. Prices are NOT imported. |
| Browser localStorage | Saved plan | Per browser and device only. Cleared with site data. |

## Price labels
- **Real-time**: only valid with a live provider integration (none yet).
- **Indicative**: cached or typical prices. Must show when the data was fetched once an API is used.
- **Sample**: demo data.
- **My own quote**: entered by the user.

## Researched for a later phase (not integrated)
- Amadeus Self-Service: portal decommissioned on 17 July 2026.
- Skyscanner: approved commercial partners only.
- Duffel: check current eligibility and fees before relying on it.
- Aviasales Data API (Travelpayouts): free for partners, cached prices stored 2 to 7 days, so labeled "Indicative". Domestic Indonesian route coverage is unverified.
- No public train or bus price API found for Indonesia.
