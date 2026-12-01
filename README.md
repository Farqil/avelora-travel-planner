# Avelora

A travel planning application with a React frontend and a NestJS REST API.

## Project layout

```text
frontend/   React, Vite, and TypeScript application
backend/    NestJS API, PostgreSQL schema, and Prisma migrations
docs/       Product requirements, design notes, and data-source notes
```

## Run locally

Use two terminals from the repository root.

### 1. Start the API and database

```powershell
cd backend
npm install
npm run setup:env
npm run db:up
npm run prisma:generate
npm run prisma:migrate
npm run start:dev
```

### 2. Start the frontend

```powershell
cd frontend
npm install
npm run dev
```

The frontend uses `http://localhost:3000` for the API by default. Set `VITE_API_URL` in `frontend/.env` if the API runs at another origin.

See [backend/README.md](backend/README.md) for API endpoints and database migration notes, and [docs/app_n_ur.txt](docs/app_n_ur.txt) for the product requirements.
