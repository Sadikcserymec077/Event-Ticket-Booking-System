# Event Ticket Booking System

A full-stack Event Ticket Booking System built using strict **Test-Driven Development (Red-Green-Refactor)**, clean **SOLID layered architecture**, and transactional PostgreSQL concurrency guarantees. Authenticated users can browse upcoming events, run multi-filter searches, book tickets with real-time seat reservation, and cancel eligible bookings, while Administrators manage the event catalog and restock seat inventory.

---

## Tech Stack

### Backend (`backend/`)
- **Runtime & Framework:** Node.js, TypeScript (`strict: true`), Express
- **Database & ORM:** PostgreSQL 16 (Docker Compose), Prisma ORM
- **Validation & Security:** Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`
- **Testing:** Vitest, Supertest (against an isolated `event_booking_test` PostgreSQL database)

### Frontend (`frontend/`)
- **Framework & Styling:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Routing & HTTP:** React Router v6, Axios (with JWT request interceptor)
- **Testing:** Vitest, jsdom, React Testing Library, `@testing-library/user-event`

---

## Architecture & Business Rules

### SOLID Backend Layering
All backend features follow strict separation of concerns:

```text
routes -> controllers -> services -> repositories -> prisma (PostgreSQL)
```

- **Routes (`src/routes/`):** Mount endpoints with authentication (`authenticate`), RBAC (`authorize('ADMIN')`), and Zod request validation (`validateBody`, `validateQuery`).
- **Controllers (`src/controllers/`):** Thin HTTP adapters wrapped in `asyncHandler` that pass validated payloads to services and return formatted responses.
- **Services (`src/services/`):** Enforce domain rules, normalize inputs, validate UUIDs (`assertValidUuid`), and map Prisma `Decimal` fields to API-safe numbers (`toEventResponse`, `toBookingResponse`).
- **Repositories (`src/repositories/`):** Encapsulate Prisma queries and ACID database transactions (`prisma.$transaction`).

### Enforced Business Rules & Invariants
1. **Unique Normalized Event Codes:** `eventCode` values are trimmed and uppercased (`EVT-001`) and checked case-insensitively on creation and update (`409 Conflict` on duplicates; updating an event while keeping its own code is allowed).
2. **Strict Ticket & Seat Validation:** Ticket bookings and admin seat restocks require strict JavaScript whole integers `>= 1` (strings, floats, `0`, and negatives are rejected with `400 Bad Request`).
3. **Past-Event Blocking:** `GET /api/events` lists only upcoming events (`dateTime > now`) sorted chronologically ascending. Booking a past event is rejected with `400 Bad Request`.
4. **Atomic Seat Reservation (Concurrency Safety):** `POST /api/events/:id/book` executes inside a PostgreSQL transaction using a conditional `updateMany` (`seatsAvailable >= tickets` and `dateTime > now`). Under concurrent requests, losing transactions see `count === 0`, roll back cleanly with `409 Conflict`, and `seatsAvailable` never becomes negative.
5. **Immutable Booking Price Snapshot:** `Booking.totalPrice` (`ticketPrice * tickets`) is captured at booking time so later admin price updates never alter historical bookings.
6. **Strict Owner-Only Pre-Event Cancellation:** Only the user who created a booking (never another user or non-owner `ADMIN`) can cancel it (`403 Forbidden`), and only before the event starts (`400 Bad Request` afterward). Concurrent double-cancellation is blocked atomically inside `prisma.$transaction` (`409 Conflict`), preventing duplicate seat refunds.

---

## API Endpoints Reference

| Method | Endpoint | Access | Behavior & Rules |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Executes PostgreSQL `SELECT 1` probe; returns `200` (`{ status: "ok", database: "connected" }`) or `503`. |
| `POST` | `/api/auth/register` | Public | Registers a `USER` (normalizes email, bcrypt cost 10, strips client `role`), returns `201` + JWT. |
| `POST` | `/api/auth/login` | Public | Authenticates email/password, returns `200` + JWT or generic `401` on invalid credentials. |
| `GET` | `/api/auth/me` | Authenticated | Returns the current user's profile (`200`) from Bearer JWT. |
| `GET` | `/api/events` | Authenticated | Lists upcoming events (`dateTime > now`) ordered chronologically ascending. |
| `GET` | `/api/events/search` | Authenticated | Filters by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` (`400` on invalid ranges). |
| `POST` | `/api/events` | `ADMIN` only | Creates an event (`201`); enforces unique normalized `eventCode` (`409`). |
| `PUT` | `/api/events/:id` | `ADMIN` only | Updates event details (`200`); rejects colliding `eventCode` with another event (`409`). |
| `DELETE` | `/api/events/:id` | `ADMIN` only | Deletes an event (`200`) or returns `404` / `409` if bookings exist. |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` only | Atomically increments `seatsAvailable` by a positive whole integer (`200`). |
| `POST` | `/api/events/:id/book` | Authenticated | Atomically reserves tickets, snapshots `totalPrice`, and creates a `CONFIRMED` booking (`201`). |
| `GET` | `/api/bookings/me` | Authenticated | Lists the logged-in user's bookings with nested event details, newest first (`200`). |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancels a `CONFIRMED` booking before event start and restores seats atomically (`200`). |

---

## Local Setup & Run Instructions

### Prerequisites
- **Node.js** v20+ and **npm** v10+
- **Docker Desktop** (for PostgreSQL 16)

### 1. Start PostgreSQL (Dev & Test Databases)
Docker Compose starts PostgreSQL 16 on port **`5433`** (avoiding collisions with local port `5432` services) and initializes both `event_booking_dev` and `event_booking_test`:

```powershell
docker compose up -d
```

### 2. Configure & Run the Backend
```powershell
cd backend
Copy-Item .env.example .env
npm install
npx prisma generate
npm run prisma:migrate
```

Apply migrations to the isolated test database (`TEST_DATABASE_URL`):
```powershell
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5433/event_booking_test?schema=public"
npx prisma migrate deploy
Remove-Item Env:DATABASE_URL
```

Seed demo accounts, sample events (including a sold-out event and a past event), and sample bookings:
```powershell
npm run prisma:seed
```

Start the backend API server (default `http://localhost:4000`):
```powershell
npm run dev
```

### 3. Configure & Run the Frontend
Open a second terminal from the repository root:
```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

### Demo Credentials (from `backend/prisma/seed.ts`)
| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@eventbook.com` | `Admin@123` |
| **User** | `user@eventbook.com` | `User@123` |

---

## Application Screenshots

### 1. Authentication (Login & Registration)
![Login and Registration](docs/screenshots/01-login-register.png)

### 2. Upcoming Events Dashboard & Multi-Filter Search
![Events Dashboard](docs/screenshots/02-events-dashboard.png)

### 3. Ticket Booking Modal with Live Total Calculation
![Book Tickets Modal](docs/screenshots/03-book-tickets-modal.png)

### 4. My Bookings & Pre-Event Cancellation
![My Bookings](docs/screenshots/04-my-bookings.png)

### 5. Admin Panel (Event CRUD & Seat Restocking)
![Admin Panel](docs/screenshots/05-admin-panel.png)

---

## Test Report

### Running Tests & Coverage
```powershell
# Backend integration tests (runs against isolated event_booking_test PostgreSQL)
cd backend
npm test
npm run test:coverage

# Frontend component & routing tests (jsdom + React Testing Library)
cd frontend
npm test
npm run test:coverage
```

### Summary Results

| Suite | Test Files | Total Tests | Status | Statements / Lines | Branches | Functions |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Backend (`Vitest + Supertest + PostgreSQL`)** | 7 | 72 | **72 / 72 Passed** | `88.24%` | `80.86%` | `98.36%` |
| **Frontend (`Vitest + React Testing Library`)** | 4 | 23 | **23 / 23 Passed** | `95.73%` | `84.49%` | `89.79%` |
| **Total** | **11** | **95** | **95 / 95 Passed** | — | — | — |

### Backend Output (`backend/npm run test:coverage`)
```text
 ✓ tests/events.query.test.ts (15 tests)
 ✓ tests/auth.test.ts (13 tests)
 ✓ tests/bookings.manage.test.ts (12 tests)
 ✓ tests/events.crud.test.ts (16 tests)
 ✓ tests/bookings.create.test.ts (9 tests)
 ✓ tests/events.add-seats.test.ts (6 tests)
 ✓ tests/health.test.ts (1 test)

 Test Files  7 passed (7)
      Tests  72 passed (72)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|
File               | % Stmts | % Branch | % Funcs | % Lines |
-------------------|---------|----------|---------|---------|
All files          |   88.24 |    80.86 |   98.36 |   88.24 |
 src               |     100 |      100 |     100 |     100 |
 src/config        |   91.42 |     9.09 |     100 |   91.42 |
 src/controllers   |   92.38 |    91.66 |     100 |   92.38 |
 src/middlewares   |   80.43 |    73.33 |     100 |   80.43 |
 src/repositories  |   96.81 |     87.5 |     100 |   96.81 |
 src/routes        |     100 |      100 |     100 |     100 |
 src/services      |   79.74 |       86 |     100 |   79.74 |
 src/utils         |   81.31 |    80.95 |     100 |   81.31 |
 src/validators    |   98.82 |     90.9 |     100 |   98.82 |
-------------------|---------|----------|---------|---------|
```

### Frontend Output (`frontend/npm run test:coverage`)
```text
 ✓ src/__tests__/bookings.page.test.tsx (5 tests)
 ✓ src/__tests__/events.dashboard.test.tsx (6 tests)
 ✓ src/__tests__/auth.test.tsx (6 tests)
 ✓ src/__tests__/admin.panel.test.tsx (6 tests)

 Test Files  4 passed (4)
      Tests  23 passed (23)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|
File               | % Stmts | % Branch | % Funcs | % Lines |
-------------------|---------|----------|---------|---------|
All files          |   95.73 |    84.49 |   89.79 |   95.73 |
 src               |     100 |      100 |     100 |     100 |
 src/api           |   85.71 |    79.31 |     100 |   85.71 |
 src/components    |    96.9 |    83.47 |     100 |    96.9 |
 src/components/ui |   96.74 |     92.3 |     100 |   96.74 |
 src/context       |   92.78 |    95.83 |     100 |   92.78 |
 src/pages         |   96.65 |    83.47 |   72.22 |   96.65 |
 src/utils         |    86.2 |       60 |     100 |    86.2 |
-------------------|---------|----------|---------|---------|
```

---

## My AI Usage

### AI Tools Used
- **Gemini:** Used as the architecture and TDD workflow planner, breaking the project into strict phase-gated Red-Green-Refactor milestones and reviewing edge cases before implementation.
- **Antigravity IDE Agent:** Used inside the workspace for test scaffolding, layered TypeScript implementation, database migration/seed execution, refactoring passes, and verification commands.

### How They Were Used
- **Phase-Gated Planning & Contracts:** Designed the PostgreSQL/Prisma schema (`User`, `Event`, `Booking`), REST route contracts, and isolated `event_booking_dev` / `event_booking_test` database setup before writing feature code.
- **Test Scaffolding (RED Steps):** Generated Vitest + Supertest integration test suites (`auth.test.ts`, `events.crud.test.ts`, `events.query.test.ts`, `bookings.create.test.ts`, `events.add-seats.test.ts`, `bookings.manage.test.ts`) and React Testing Library UI suites (`auth.test.tsx`, `events.dashboard.test.tsx`, `bookings.page.test.tsx`, `admin.panel.test.tsx`) first and verified every expected failure before implementing endpoints or pages.
- **Layered Implementation (GREEN Steps):** Implemented Zod validators, Express controllers/routes, Prisma repositories, JWT/RBAC middlewares, and responsive Tailwind CSS React pages (`EventsDashboardPage`, `MyBookingsPage`, `AdminPanelPage`, `LoginPage`, `RegisterPage`) while keeping existing test assertions untouched.
- **Modular Refactoring (REFACTOR Steps):** Extracted shared backend utilities (`asyncHandler`, `validateBody`/`validateQuery`, `assertValidUuid`, `decimalToNumber`/`calculateBookingTotal`) and shared frontend UI primitives (`AlertBanner`, `LoadingSpinner`, `EmptyState`, `Modal`) without altering behavior.

### Workflow Reflection
Enforcing strict phase gates and Red-Green-Refactor cycles prevented AI over-generation and kept every commit focused on one verifiable milestone. Observing each RED test failure against real PostgreSQL and `jsdom` caught subtle issues early—such as local port `5432` collisions with Docker PostgreSQL (resolved cleanly on port `5433`), Prisma `Decimal` serialization vs. JavaScript numbers, and controlled numeric input clearing in booking modals. Manually reviewing and testing concurrency-critical transactions (`tx.event.updateMany` with `seatsAvailable >= tickets` on booking and `tx.booking.updateMany` with `status: "CONFIRMED"` on cancellation) ensured strong engineering ownership over data integrity.

Verbatim AI planning and session logs are preserved untouched in [`prompts/`](prompts/gemini-session.pdf).
