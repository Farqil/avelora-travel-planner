<a id="readme-top"></a>

<div align="center">

[![NestJS][nest-badge]][nest-url]
[![React][react-badge]][react-url]
[![PostgreSQL][pg-badge]][pg-url]
[![TypeScript][ts-badge]][ts-url]
[![Tests][tests-badge]](#testing)

<br />

<a href="https://github.com/Farqil/avelora-travel-planner">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo/logo-full-dark.svg">
    <img src="docs/logo/logo-full.svg" alt="Avelora" width="260">
  </picture>
</a>

<p>
  <br />
  A collaborative travel planner: build the itinerary together, give every traveller their own budget,
  and split shared expenses fairly.
  <br />
  <a href="#getting-started"><strong>Get started »</strong></a>
  <br />
  <br />
  <a href="https://github.com/Farqil/avelora-travel-planner/issues/new?labels=bug">Report Bug</a>
  ·
  <a href="https://github.com/Farqil/avelora-travel-planner/issues/new?labels=enhancement">Request Feature</a>
</p>

</div>

<details>
  <summary>Table of Contents</summary>
  <ol>
    <li><a href="#about-the-project">About The Project</a></li>
    <li><a href="#features">Features</a></li>
    <li><a href="#user-stories">User Stories</a></li>
    <li><a href="#built-with">Built With</a></li>
    <li><a href="#project-structure">Project Structure</a></li>
    <li><a href="#getting-started">Getting Started</a></li>
    <li><a href="#api-overview">API Overview</a></li>
    <li><a href="#security">Security</a></li>
    <li><a href="#testing">Testing</a></li>
    <li><a href="#database-schema">Database Schema</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li><a href="#documentation">Documentation</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>

## About The Project

Planning a group trip usually means one chat thread, three spreadsheets and nobody knowing who still owes whom.
Avelora keeps the whole trip in one shared workspace: destination and dates, a day-by-day itinerary,
transport and accommodation options, and the money.

Money is where Avelora differs from a plain expense splitter. First the group plans the trip: every
transport leg (flight, train, ferry, rental car, one way or round trip), every place to stay, and how
much each person sets aside for food, activities, souvenirs and the rest. Transport and accommodation
are the fixed cost; the rest is the spendable budget. The itinerary is the schedule: activities can
carry a price, which is tracked against what was set aside. Then Avelora keeps three ideas apart:

| Concept | Meaning |
|---|---|
| **Personal budget** | One budget per person, the same for every traveller. The owner or an editor sets it, and it can't be lower than the planned cost per person. Only what is left after transport and accommodation is spendable, on food, activities, souvenirs and the rest. |
| **Contribution** | Money a traveller has prepared or deposited for the trip. |
| **Expense** | Money actually spent, either personal or shared between chosen travellers. |

Shared costs are split only between the people who took part, and personal costs stay personal, so
two travellers on the same trip can have very different totals. At the end, Avelora works out who
pays whom to settle up, in at most one transfer fewer than there are travellers.

Friends without an account can join as **guest participants**. When they sign up later, their history
and balances move to the new account without creating a duplicate.

This project is also my individual final project for the *Framework Programming* course at the
Department of Informatics, Institut Teknologi Sepuluh Nopember.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Features

| | Feature | Status |
|---|---|---|
| 🔐 | Register, login, JWT access token + rotating refresh token, logout | ✅ Done |
| 👤 | Profile with photo upload | ✅ Done |
| 🧳 | Trips: create, edit, delete, status, cover photo, search, filter, sort, pagination | ✅ Done |
| 🛡️ | Per-trip roles: Owner / Editor / Viewer enforced by a guard (403) | ✅ Done |
| 🤝 | Invite by email, guest participants, change roles, remove members or leave | ✅ Done |
| 🔗 | A guest who signs up later takes over their guest spot, with no duplicate member | ✅ Done |
| 🗓️ | Day-by-day itinerary: flights (and the way back of a round trip) and hotel check-in/out times from the plan, activities with time, place and an optional price, clash warnings, print/PDF and calendar (.ics) export | ✅ Done |
| 🧭 | Travel plan: transport legs (one way or round trip), accommodations (rooms, people per room, check-in/out times), budget allocation per category, price source labels ready for provider APIs | ✅ Done |
| ✏️ | View by default, edit with a pencil: owners and editors switch a card or the itinerary into edit mode, which ends on "Done" or a click outside | ✅ Done |
| 🌍 | City search for origin, destination and accommodation: about 135,000 cities of the world with their province and country | ✅ Done |
| 💰 | Budget per person (at least the planned cost), contributions, personal and shared expenses with receipts | ✅ Done |
| 🧮 | Per-person summary (flexible budget left, cost, paid, balance) and settle-up transfers | ✅ Done |
| ✉️ | Email notifications: invitation sent, invitation accepted, role changed | ✅ Done |
| ✉️ | Email to each participant of a new shared expense, with their share | ✅ Done |

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## User Stories

Each story lists what the user can do and which core requirement it covers.

1. **As a traveller, I want to create an account and log in securely** (Authentication)
   - Register with name, email and a strong password; the password is stored as a bcrypt hash
   - Log in to get a short-lived JWT access token; a rotating refresh token in an httpOnly cookie keeps the session
   - Edit my profile (name, phone, home city) and upload a profile photo; my name updates in every trip

2. **As a traveller, I want to create and manage my trips** (CRUD, File Upload)
   - Create a trip with a title, origin and destination picked from a world city search, dates and a status
   - Edit or delete a trip, and upload a cover photo (JPG, PNG or WEBP up to 5 MB)
   - See every trip I belong to on the home page and in My Trips

3. **As a traveller, I want to find a trip quickly** (Search & Filtering)
   - Search by title, destination or origin
   - Filter by status and start date range, sort by newest, start date or title
   - Browse the results page by page; filters stay in the URL

4. **As a trip owner, I want to plan the trip together with my friends** (Authorization, Email)
   - Invite people by email as Editor or Viewer; they get an email and accept from their Invitations page
   - See a counter on the Invitations menu when an invitation is waiting
   - Add friends without an account as guests; when they sign up later they take over their guest spot
   - Change roles and remove members; Viewers can read but not change the plan (403)

5. **As a trip planner, I want to plan transport, accommodation and the budget per person** (CRUD, business logic)
   - Add transport legs, one way or round trip, priced per person or for the group
   - Add accommodation with nights, rooms, people per room and check-in/out times; the total is split per person
   - Set aside a budget per person for food, activities, souvenirs and other spending
   - Set one budget per person; the API refuses a budget below the planned cost

6. **As a traveller, I want a day-by-day itinerary** (CRUD, export)
   - See every day of the trip with flights, the way back, hotel check-in/out and activities in time order
   - Add activities with a time, place, description and an optional price that is tracked against the budget allocation
   - Change hotel check-in/out times right in the itinerary; clashing times are flagged
   - Print the itinerary or save it as PDF, and add it to my calendar (.ics)

7. **As a traveller, I want to record what we actually spend** (CRUD, File Upload, Search & Filtering, Email)
   - Record personal or shared expenses; shared costs are split equally between the people chosen
   - Attach a receipt photo or PDF to an expense
   - Search and filter expenses by title, category, type and person, page by page
   - Everyone in a shared expense gets an email with their share

8. **As a traveller, I want to know who owes whom** (business logic)
   - See each person's spending against the budget left to spend, what they paid and their balance
   - Record contributions, the money each person put in
   - Get the fewest transfers needed to settle up

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Built With

| Layer | Technology |
|---|---|
| API | [NestJS 11][nest-url], [TypeORM](https://typeorm.io), [PostgreSQL 17][pg-url] |
| Auth | `@nestjs/jwt`, bcrypt (`bcryptjs`), httpOnly refresh-token cookie |
| Validation | `class-validator`, `class-transformer` |
| Files & email | Multer (local disk), Nodemailer + [Mailpit](https://mailpit.axllent.org) in development |
| Web | [React 19][react-url], [Vite](https://vite.dev), React Router |
| Tests | Jest, Supertest, `@nestjs/testing` |
| Tooling | pnpm workspaces, Docker Compose |

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Project Structure

```text
avelora-mvp/
├── backend/                 NestJS REST API
│   ├── src/
│   │   ├── auth/            register, login, refresh, logout
│   │   ├── users/           profile and avatar upload
│   │   ├── trips/           trips, trip role guard
│   │   ├── members/         guests, roles, removing members
│   │   ├── invitations/     invite by email, accept, decline
│   │   ├── planning/        transport, accommodation, spending plans, budget per person
│   │   ├── places/          city and country search (GeoNames data, in memory)
│   │   ├── itinerary/       day-by-day schedule built from the plan, .ics export
│   │   ├── finance/         expenses, shares, contributions, summary, settlement
│   │   ├── mail/            email sending
│   │   └── common/          guards, decorators, pagination, upload rules
│   └── test/                end-to-end tests (Jest + Supertest)
├── frontend/                React + Vite single-page app
│   └── src/
│       ├── auth/            session state and route guards
│       ├── lib/             API client, types, form validation
│       ├── layouts/         auth layout and app shell
│       └── pages/
├── docs/                    requirements, design system, data sources
├── infra/                   database init script
└── docker-compose.yml       PostgreSQL + Mailpit
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Getting Started

### Prerequisites

* Node.js 22 or newer
* pnpm 12 (`corepack enable` installs the version pinned in `package.json`)
* Docker with Docker Compose

### Installation

1. Clone the repository
   ```sh
   git clone git@github.com:Farqil/avelora-travel-planner.git
   cd avelora-travel-planner
   ```
2. Install dependencies
   ```sh
   pnpm install
   ```
3. Start PostgreSQL and Mailpit
   ```sh
   pnpm services
   ```
4. Create the API's environment file and adjust it if needed
   ```sh
   cp backend/.env.example backend/.env
   ```
5. Run the API and the web app, each in its own terminal
   ```sh
   pnpm dev:api
   pnpm dev:web
   ```

| Service | URL |
|---|---|
| Web app | http://localhost:5173 |
| API | http://localhost:3000/api |
| Mailpit inbox (emails sent by the app) | http://localhost:8025 |

The web dev server forwards `/api` and `/uploads` to the API, so the browser only talks to one origin.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## API Overview

All endpoints are under `/api` and need `Authorization: Bearer <access token>` unless marked public.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/register` | Create an account (public) |
| `POST` | `/auth/login` | Log in (public) |
| `POST` | `/auth/refresh` | New access token from the refresh cookie (public) |
| `POST` | `/auth/logout` | Revoke the refresh token (public) |
| `GET` | `/users/me` | Current profile |
| `PATCH` | `/users/me` | Update name, phone, home city |
| `POST` | `/users/me/avatar` | Upload a profile photo (JPG/PNG/WEBP, max 2 MB) |
| `POST` | `/trips` | Create a trip; the creator becomes its Owner |
| `GET` | `/trips` | My trips. Query: `search`, `status`, `from`, `to`, `sort` (`newest`, `startDate`, `title`), `page`, `limit` |
| `GET` | `/trips/stats` | Number of my trips per status |
| `GET` | `/trips/:tripId` | Trip with its members (any member) |
| `PATCH` | `/trips/:tripId` | Edit a trip (Owner, Editor) |
| `DELETE` | `/trips/:tripId` | Delete a trip (Owner) |
| `POST` | `/trips/:tripId/cover` | Upload a cover photo (Owner, Editor; JPG/PNG/WEBP, max 5 MB) |
| `POST` | `/trips/:tripId/guests` | Add a guest participant without an account (Owner, Editor) |
| `PATCH` | `/trips/:tripId/members/:memberId` | Change a member's role to Editor or Viewer (Owner); emails the member |
| `DELETE` | `/trips/:tripId/members/:memberId` | Remove a member (Owner; Editors may remove guests). With your own id: leave the trip |
| `POST` | `/trips/:tripId/invitations` | Invite an email as Editor or Viewer, optionally claiming a guest (Owner, Editor); emails the invitee |
| `GET` | `/trips/:tripId/invitations` | Open invitations of the trip (Owner, Editor) |
| `DELETE` | `/trips/:tripId/invitations/:invitationId` | Cancel an open invitation (Owner, Editor) |
| `GET` | `/invitations` | Open invitations sent to my email |
| `POST` | `/invitations/:invitationId/accept` | Join the trip; emails the inviter |
| `POST` | `/invitations/:invitationId/decline` | Decline the invitation |
| `GET` | `/trips/:tripId/expenses` | Expenses. Query: `search`, `category`, `type`, `memberId`, `from`, `to`, `page`, `limit` |
| `POST` | `/trips/:tripId/expenses` | Record a `PERSONAL` or `SHARED` expense; shared ones are split equally and emailed to participants |
| `GET` | `/trips/:tripId/expenses/:expenseId` | One expense with its shares |
| `PATCH` | `/trips/:tripId/expenses/:expenseId` | Change an expense; shares are recalculated (Owner, Editor, or who recorded it) |
| `DELETE` | `/trips/:tripId/expenses/:expenseId` | Delete an expense (Owner, Editor, or who recorded it) |
| `POST` | `/trips/:tripId/expenses/:expenseId/receipt` | Upload a receipt (JPG/PNG/WEBP/PDF, max 5 MB) |
| `GET` | `/trips/:tripId/contributions` | Money each traveller prepared or deposited |
| `POST` | `/trips/:tripId/contributions` | Record a contribution (Viewers: only their own) |
| `DELETE` | `/trips/:tripId/contributions/:contributionId` | Delete a contribution (Owner, Editor, or who recorded it) |
| `GET` | `/places?q=mataram` | Search cities of the world (and countries with `countries=true`); add a region or country after a comma: `Kuta, Lombok` |
| `GET` | `/trips/:tripId/plan` | Transport legs, accommodations, spending plans, cost per person by category, budget and spendable budget per person |
| `POST` | `/trips/:tripId/plan/transports` | Add a transport leg, priced `PER_PERSON` or `PER_GROUP` (Owner, Editor) |
| `PATCH` | `/trips/:tripId/plan/transports/:id` | Change a transport leg (Owner, Editor) |
| `DELETE` | `/trips/:tripId/plan/transports/:id` | Remove a transport leg (Owner, Editor) |
| `POST` | `/trips/:tripId/plan/stays` | Add an accommodation: check-in, check-out, rooms, price per room per night (Owner, Editor) |
| `PATCH` | `/trips/:tripId/plan/stays/:id` | Change an accommodation (Owner, Editor) |
| `DELETE` | `/trips/:tripId/plan/stays/:id` | Remove an accommodation (Owner, Editor) |
| `PUT` | `/trips/:tripId/plan/allocations` | Set the budget per person for food, activities, souvenirs and other spending (Owner, Editor) |
| `POST` | `/trips/:tripId/plan/spending` | Add an itinerary activity: day, start and end time, place, optional price `PER_PERSON` or `PER_GROUP` (Owner, Editor) |
| `PATCH` | `/trips/:tripId/plan/spending/:id` | Change an activity (Owner, Editor) |
| `DELETE` | `/trips/:tripId/plan/spending/:id` | Remove an activity (Owner, Editor) |
| `PATCH` | `/trips/:tripId/budget` | Set the budget per person; refused (`400`) below the planned cost per person (Owner, Editor) |
| `GET` | `/trips/:tripId/itinerary` | Day-by-day schedule: transport, check-in/out, activities, where you sleep, clash flags, spending per day |
| `GET` | `/trips/:tripId/itinerary/calendar` | The itinerary as an `.ics` calendar file |
| `GET` | `/trips/:tripId/finance` | Totals, per-person flexible budget left, cost, paid, balance, and settle-up transfers |

More endpoints are added with each phase of the [roadmap](#roadmap).

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Security

* Passwords are hashed with bcrypt and never returned by the API.
* The **access token** is a JWT valid for 15 minutes. The web app keeps it in memory only.
* The **refresh token** is a random value in an `httpOnly` cookie limited to `/api/auth`. The database stores only its SHA-256 hash. It is rotated on every use, and reusing an old one revokes every session of that user.
* A global guard rejects requests without a valid token (`401`). Trip routes add a role guard (`403` for non-members or too low a role).
* Every request body and query is validated against a DTO; unknown fields are rejected.
* Uploads are checked for type (`400`) and size (`413`) and saved under random names.
* Helmet security headers and a CORS policy that only allows the web app.
* All database access goes through TypeORM's parameterised queries.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Testing

Tests run against a separate `avelora_test` database (created by Docker Compose) and clean it between tests.

```sh
pnpm test        # all tests
pnpm test:cov    # with a coverage report in backend/coverage
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Database Schema

Current tables.

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has sessions"
    users ||--o{ trip_members : "joins as"
    trips ||--o{ trip_members : "has"
    trips ||--o{ trip_invitations : "has"
    users ||--o{ trip_invitations : "sends"
    trip_members |o--o{ trip_invitations : "claimed by"
    trips ||--o{ transport_plans : "travels by"
    trips ||--o{ stay_plans : "stays at"
    trips ||--o{ spending_plans : "schedules"
    trips ||--o{ budget_allocations : "sets aside"
    trips ||--o{ expenses : "has"
    trip_members ||--o{ expenses : "paid"
    expenses ||--|{ expense_shares : "split into"
    trip_members ||--o{ expense_shares : "carries"
    trips ||--o{ contributions : "has"
    trip_members ||--o{ contributions : "prepared"

    users {
        uuid id PK
        string email UK
        string passwordHash
        string name
        string phone
        string homeCity
        string avatarUrl
    }
    refresh_tokens {
        uuid id PK
        uuid userId FK
        string tokenHash UK
        timestamptz expiresAt
        timestamptz revokedAt
    }
    trips {
        uuid id PK
        string title
        string origin
        string destination
        date startDate
        date endDate
        enum status "DRAFT PLANNING UPCOMING ONGOING COMPLETED"
        string coverUrl
        int budgetPerPerson "same for every traveller"
    }
    trip_members {
        uuid id PK
        uuid tripId FK
        uuid userId FK "null for guests"
        string displayName
        enum role "OWNER EDITOR VIEWER"
    }
    trip_invitations {
        uuid id PK
        uuid tripId FK
        string email
        enum role "EDITOR VIEWER"
        uuid guestMemberId FK "guest to link, nullable"
        uuid invitedById FK
        enum status "PENDING ACCEPTED DECLINED CANCELLED"
        timestamptz respondedAt
    }
    transport_plans {
        uuid id PK
        uuid tripId FK
        enum mode "PLANE TRAIN BUS FERRY CAR MOTORBIKE OTHER"
        string origin
        string destination
        date departureDate
        string departureTime
        boolean roundTrip
        date returnDate
        string returnTime
        string operator
        int price
        enum pricing "PER_PERSON PER_GROUP"
        enum priceLabel "OWN_QUOTE INDICATIVE SAMPLE REALTIME"
        string provider
        string externalRef
        timestamptz priceFetchedAt
        string bookingUrl
    }
    stay_plans {
        uuid id PK
        uuid tripId FK
        string name
        string location
        date checkIn
        date checkOut
        string checkInTime
        string checkOutTime
        int rooms
        int peoplePerRoom
        int pricePerNight
        enum priceLabel "OWN_QUOTE INDICATIVE SAMPLE REALTIME"
        string provider
        string externalRef
        timestamptz priceFetchedAt
        string bookingUrl
    }
    spending_plans {
        uuid id PK
        uuid tripId FK
        enum category "FOOD ACTIVITY SOUVENIR OTHER"
        string title
        date date
        string startTime
        string endTime
        string place
        int price
        enum pricing "PER_PERSON PER_GROUP"
    }
    budget_allocations {
        uuid id PK
        uuid tripId FK
        enum category "FOOD ACTIVITY SOUVENIR OTHER"
        int amountPerPerson
    }
    expenses {
        uuid id PK
        uuid tripId FK
        string title
        enum category "TRANSPORT ACCOMMODATION FOOD ACTIVITY SOUVENIR OTHER"
        enum type "PERSONAL SHARED"
        int amount "whole rupiah"
        date spentOn
        uuid paidById FK
        string receiptUrl
        uuid createdById
    }
    expense_shares {
        uuid id PK
        uuid expenseId FK
        uuid memberId FK
        int amount
    }
    contributions {
        uuid id PK
        uuid tripId FK
        uuid memberId FK
        int amount
        date paidOn
        string note
    }
```

**How guests become users.** Every trip participant is a `trip_members` row; a guest is a row with
`userId = null`. An invitation can name that guest in `guestMemberId`. When the invitee accepts, the
same row gets their `userId`, so anything recorded for the guest stays attached and no second member
is created. Expenses, shares and contributions point at the member row, so they move along too.
A partial unique index allows only one open invitation per email per trip, and
`(tripId, userId)` is unique, so nobody can join a trip twice.

**How the budget is set.** Transport and accommodation are the *fixed cost*. A transport leg is priced
per person (a ticket) or for the group (a rental car, divided by the number of travellers). An
accommodation costs price per room per night × nights × rooms, divided by the number of travellers.
A round trip has one price for both ways. On top of the fixed cost, the group sets aside a *budget
allocation* per person for food, activities, souvenirs and other spending. Divisions round up. The
*planned cost per person* is the fixed cost plus the allocation. The owner or an editor sets one budget
per person for everyone; the API refuses a budget below the planned cost. Budget minus fixed cost is the
*spendable budget*: transport and accommodation are paid once and fixed, so only food, activities,
souvenirs and the rest come out of it. Prices on itinerary activities are not added to the plan; they
are tracked against the allocation of their category.
If the plan grows later, the plan is saved and flagged so the budget can be raised. The calculation is
in `backend/src/planning/planning.math.ts`.

**How the itinerary is built.** The itinerary is not a second copy of the plan: it is read from it.
Each transport leg sits on its departure day at its departure time (a round trip also adds the way back
on its return day), each stay adds a check-in and a check-out line at its check-in/out times and a
"tonight" note for every night, and each activity with a day sits on that day. Every day between the trip's start and end dates is listed, even empty ones; anything planned
outside those dates gets its own day, marked as outside the trip. Within a day, check-out comes first,
then everything with a time in time order, then untimed activities, then check-in. Two entries whose
times overlap are both flagged. An activity's price per person is summed per category and shown next
to the budget allocation, so the group sees how much of each allocation the schedule already uses. The logic is a pure function in
`backend/src/itinerary/itinerary.builder.ts`.

**Itinerary export.** *Print / Save as PDF* opens a plain document view of the itinerary for the
browser's print dialog. *Add to calendar* downloads an `.ics` file (RFC 5545) that Google Calendar,
Outlook and Apple Calendar import: one event per transport leg and activity, one all-day event per
stay. Times are written as floating local times, so 09:00 stays 09:00 wherever the traveller is.

**City search.** Origin, destination and accommodation fields suggest places as you type: about 135,000
cities and towns of the world with a population of 1,000 or more, with their province and country,
plus every country for a trip's destination. The data ships with the API (the `all-the-cities` package
and GeoNames province names in `backend/data/admin1.json`), so search works offline with no API key.
It is loaded into memory on the first search. Typing a place that is not in the list is still allowed.

**Ready for provider APIs.** Transport legs and accommodations carry where their price came from:
`priceLabel`, `provider`, `externalRef`, `priceFetchedAt` and `bookingUrl`. Anything a traveller types
in is `OWN_QUOTE`; the API does not let a client set the label, so only a future integration with a
transport or hotel provider can mark a price as `INDICATIVE` or `REALTIME`.

**How the money adds up.** Amounts are whole rupiah stored as integers. A `PERSONAL` expense has one
share, for the payer. A `SHARED` expense is split equally between the chosen participants; leftover
rupiah go one each to the first participants, so the shares always add up to the amount. For each
traveller, *trip cost* is the sum of their shares; only shares outside transport and accommodation count
against the spendable budget, because the fixed part already covers those. *Balance* is what they paid minus their trip cost,
and settling up matches the biggest debtor with the biggest creditor until everyone is at zero.
Contributions are tracked separately and don't change balances. The calculations live in
`backend/src/finance/finance.math.ts`.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Roadmap

- [x] **Phase 0 · Setup**: monorepo, Docker, NestJS, TypeORM
- [x] **Phase 1 · Auth & profile**: JWT + refresh tokens, profile, avatar upload, web foundation
- [x] **Phase 2 · Trips**: CRUD, status, search, filter, pagination, cover upload, role guard, trip workspace UI
- [x] **Phase 3 · Collaboration**: members, guests, email invitations, roles, guest-to-account linking
- [x] **Phase 4a · Travel planning**: transport legs, accommodations, spending plans, city search, budget per person
- [x] **Phase 4b · Itinerary**: daily schedule, activities, clash warnings, print/PDF and calendar export
- [x] **Phase 5 · Finance**: budgets, contributions, shared expenses, receipts, settlement
- [ ] **Phase 6 · Testing**: end-to-end coverage of every module
- [ ] **Later**: checklist and notes, PDF export, voting, AI recommendations, multiple currencies

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Documentation

* [App & user requirements](docs/app_n_ur.txt)
* [Design system](docs/DESIGN.md)
* [Data sources and price labels](docs/DATA_SOURCES.md)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Acknowledgments

* README layout inspired by [Best-README-Template](https://github.com/othneildrew/Best-README-Template)
* Badges by [Shields.io](https://shields.io)
* Fonts: [DM Serif Display and DM Sans](https://fonts.google.com) via Fontsource

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- Badge links -->
[nest-badge]: https://img.shields.io/badge/NestJS-11-B49A78?style=for-the-badge&logo=nestjs&logoColor=E6E5DF&labelColor=293D50
[nest-url]: https://nestjs.com
[react-badge]: https://img.shields.io/badge/React-19-B49A78?style=for-the-badge&logo=react&logoColor=E6E5DF&labelColor=293D50
[react-url]: https://react.dev
[pg-badge]: https://img.shields.io/badge/PostgreSQL-17-B49A78?style=for-the-badge&logo=postgresql&logoColor=E6E5DF&labelColor=293D50
[pg-url]: https://www.postgresql.org
[ts-badge]: https://img.shields.io/badge/TypeScript-strict-B49A78?style=for-the-badge&logo=typescript&logoColor=E6E5DF&labelColor=293D50
[ts-url]: https://www.typescriptlang.org
[tests-badge]: https://img.shields.io/badge/Tests-Jest_%2B_Supertest-B49A78?style=for-the-badge&logo=jest&logoColor=E6E5DF&labelColor=293D50
