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

Money is where Avelora differs from a plain expense splitter. It keeps three ideas apart:

| Concept | Meaning |
|---|---|
| **Personal budget** | The target each traveller sets for themselves. The group total is the sum of these, not one shared number. |
| **Contribution** | Money a traveller has prepared or deposited for the trip. |
| **Expense** | Money actually spent, either personal or shared between chosen travellers. |

Shared costs are split only between the people who took part, and personal costs stay personal, so
two travellers on the same trip can have very different totals. At the end, Avelora works out the
fewest transfers needed to settle up.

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
| 🗓️ | Day-by-day itinerary with estimated costs | ⏳ Planned |
| 💰 | Personal budgets, contributions, shared expenses with receipts, settlement | ⏳ Planned |
| ✉️ | Email notifications: invitation sent, invitation accepted, role changed | ✅ Done |
| ✉️ | Email notifications for shared expenses | ⏳ Planned |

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

Current tables. The schema grows with each phase.

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has sessions"
    users ||--o{ trip_members : "joins as"
    trips ||--o{ trip_members : "has"
    trips ||--o{ trip_invitations : "has"
    users ||--o{ trip_invitations : "sends"
    trip_members |o--o{ trip_invitations : "claimed by"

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
    }
    trip_members {
        uuid id PK
        uuid tripId FK
        uuid userId FK "null for guests"
        string displayName
        enum role "OWNER EDITOR VIEWER"
        int budgetTarget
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
```

**How guests become users.** Every trip participant is a `trip_members` row; a guest is a row with
`userId = null`. An invitation can name that guest in `guestMemberId`. When the invitee accepts, the
same row gets their `userId`, so anything recorded for the guest stays attached and no second member
is created. A partial unique index allows only one open invitation per email per trip, and
`(tripId, userId)` is unique, so nobody can join a trip twice.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Roadmap

- [x] **Phase 0 · Setup**: monorepo, Docker, NestJS, TypeORM
- [x] **Phase 1 · Auth & profile**: JWT + refresh tokens, profile, avatar upload, web foundation
- [x] **Phase 2 · Trips**: CRUD, status, search, filter, pagination, cover upload, role guard, trip workspace UI
- [x] **Phase 3 · Collaboration**: members, guests, email invitations, roles, guest-to-account linking
- [ ] **Phase 4 · Itinerary**: daily schedule with estimated costs
- [ ] **Phase 5 · Finance**: budgets, contributions, shared expenses, receipts, settlement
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
