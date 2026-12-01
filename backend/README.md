# Avelora API

NestJS REST API for account authentication and trip management.

## Requirements

- Node.js 20.19 or newer, or Node.js 22.12 or newer on the 22.x line
- Docker Desktop (or a local PostgreSQL server)

## Local setup

1. Run `npm run setup:env`. It creates `.env` from `.env.example` and generates separate random JWT secrets. Existing non-placeholder secrets are preserved.
2. Start a local PostgreSQL database with `npm run db:up` (requires Docker Desktop), or set `DATABASE_URL` to your own PostgreSQL instance.
3. Install dependencies with `npm install`.
4. Generate the Prisma client and apply the checked-in database migrations:

   ```sh
   npm run prisma:generate
   npm run prisma:migrate
   ```

5. Start the API with `npm run start:dev`.

The API is served under `/api`. Initial endpoints:

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout` — revokes the refresh token from the cookie and clears the cookie; works without a valid access token
- `GET /api/auth/me` (requires a bearer access token)
- `GET /api/trips?page=1&limit=10&search=Kyoto&status=UPCOMING` — paginated, owner-scoped list with search and status filter (requires a bearer access token)
- `POST /api/trips` — create a trip with `{ "title": "Summer in Kyoto" }`
- `GET /api/trips/:id` — get trip details and its saved plan
- `PATCH /api/trips/:id` — update `title` and/or `status`
- `DELETE /api/trips/:id` — delete a trip and its plan
- `PUT /api/trips/:id/plan` — save the planner workspace JSON
- `GET /api/trips/current` and `PUT /api/trips/current` — compatibility endpoints for the original single-trip client

All trip endpoints require a bearer access token and only return or modify trips owned by that user. The list endpoint accepts page (1-based), limit (maximum 50), search (title/origin/destination), and status (`DRAFT`, `PLANNING`, `UPCOMING`, `ONGOING`, or `COMPLETED`).

Access tokens are returned in JSON and held in frontend memory. Refresh tokens are rotated and stored in an HTTP-only cookie. Passwords and refresh tokens are stored as Argon2id hashes. The multi-trip migration removes the one-trip-per-user unique index without deleting existing trip rows. If you already have the Foundation database, run `npm run prisma:migrate` in `backend/` to apply it.
