# PlaceTrack

A PERN app (PostgreSQL, Express, React, Node.js) that helps students track internship and placement applications, so assessment and interview deadlines are not lost across emails and portals.

## Features
- Register and sign in (bcrypt password hashing, JWT sessions)
- Add, edit and delete applications with company, role, status, date, job link and notes
- Pipeline: Saved → Applied → Assessment → Interview → Offer / Rejected
- Counts per status (click one to filter)
- Reminders for dates in the next 7 days and a warning for overdue ones
- Search, sort and pagination
- Status changes are recorded with a timestamp
- Each user can see and change only their own records

## Technologies
PostgreSQL, Express 5, React 19, Node.js, node-postgres (`pg`), Zod, JSON Web Tokens, bcryptjs, Helmet, express-rate-limit, Vite, Node's built-in test runner.

## Architecture
```
React (Vite)  ──HTTP/JSON──>  Express API  ──SQL (pg)──>  PostgreSQL
```
A request passes through: route → authentication → validation → controller → model. Errors from any step go to one error handler.

```
server/src
  config/        environment and database connection
  db/schema.sql  tables, constraints and indexes (applied at start-up)
  validators/    Zod input rules
  middleware/    auth, validation, errors
  routes/        URL to controller mapping
  controllers/   request logic
  utils/
server/tests/    API integration tests
client/src
  api/           fetch wrapper
  context/       signed-in user
  pages/         sign-in and dashboard
  components/    form, list, summary
  utils/         data-loading hook and formatting
```

### API
| Method | Path | Purpose |
|---|---|---|
| POST | /api/auth/register | Create an account |
| POST | /api/auth/login | Sign in |
| GET | /api/auth/me | Current user |
| GET | /api/applications | List (`search`, `status`, `sort`, `page`, `limit`) |
| GET | /api/applications/stats?today=YYYY-MM-DD | Summary |
| POST | /api/applications | Create |
| PATCH | /api/applications/:id | Update |
| DELETE | /api/applications/:id | Delete |
| GET | /api/health | Health check |

All `/api/applications` routes need `Authorization: Bearer <token>`.

## Setup
Requirements: Node.js 20.19 or newer (or 22.12+), and PostgreSQL 14 or newer, local or hosted (Neon, Supabase, Render).

Create the databases once:
```bash
createdb placetrack
createdb placetrack_test
```

```bash
npm run install:all
cp server/.env.example server/.env    # then set DATABASE_URL and JWT_SECRET
```

## Run
In two terminals:
```bash
npm run dev:server    # API on http://localhost:5000
npm run dev:client    # App on http://localhost:5173
```

## Testing
```bash
npm test
```
This runs 11 integration tests against a real PostgreSQL database named `placetrack_test`, whose tables are **emptied** before and after, plus a database-independent schema validation test. The default is `postgresql://postgres@127.0.0.1:5432/placetrack_test`; set `TEST_DATABASE_URL` to change it (the name must end in `_test`).

The tests cover registration, sign-in, rejected tokens, create/update/delete, access between users, invalid input (including unknown update fields), search/sort/pagination, the summary, clearing a date, literal `%`/`_` in search, and cascading deletes. The main screens were also checked in Chrome at desktop and phone widths.

To run the schema test without PostgreSQL, use `node --test tests/validation.test.js` from `server/`. The full suite was verified against a local PostgreSQL 16 test database using `TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:5433/placetrack_test`; all 12 tests passed.

## CodeZero AI IDE usage

I used CodeZero AI IDE with its Copilot provider during development. I independently checked its findings and suggestions:

| Activity | How CodeZero helped | Independent verification and outcome |
|---|---|---|
| Traced application updates | Mapped the client save flow through the API route, validation schema and controller. | Read the route and controller to confirm validation runs before the update; narrowed the issue to PATCH input validation. |
| Diagnosed misspelled PATCH fields | Identified that Zod strips unknown object keys by default and suggested strict update validation. | Reproduced `{ company: 'Acme', compnay: 'Typo' }` being accepted before the fix. Added `.strict()` and a regression test that rejects the typo while accepting a valid partial update. |
| Reviewed the validation change | Reviewed the strict schema and regression tests for compatibility and coverage; noted that create requests remain non-strict. | The standalone schema test passes. The API integration test is present but could not be verified here because PostgreSQL was unavailable; scope remains limited to PATCH. |

### Bug found during testing
On a 390px screen the action buttons squeezed the application text into a very narrow column. Giving the text column a minimum flex width makes the buttons wrap below it.

### Database design
`users` 1—N `applications` 1—N `application_history`. Foreign keys cascade on delete, `status` has a CHECK constraint, and `next_date` is a `date` column. Creating an application and its first history row happen in one transaction; an update locks the row (`FOR UPDATE`) before comparing statuses. All values reach SQL as `$n` parameters; only a fixed allow-list of column names is ever placed in query text.

## Screenshots
Taken from the app running locally (production build on `localhost:5173`, API on `localhost:5000`, PostgreSQL 17).

| Dashboard | Validation |
|---|---|
| ![Dashboard](docs/screenshots/2-dashboard.png) | ![Validation](docs/screenshots/3-validation.png) |

| Sign in | Filter by status | Phone |
|---|---|---|
| ![Sign in](docs/screenshots/1-sign-in.png) | ![Filter](docs/screenshots/4-filter-interview.png) | ![Mobile](docs/screenshots/5-mobile.png) |

## Known limitations
- The token is kept in `localStorage`, so a cross-site scripting bug could read it. An httpOnly cookie with CSRF protection would be safer.
- No password reset or email verification.
- Sign-out does not revoke a token; it expires after 7 days.
- Reminders appear only inside the app; there is no email or push notification.
- Status history is stored but not yet shown in the UI.
- The rate limiter keeps counts in memory, so it does not work across several server instances.
- The browser checks are not part of the automated test suite.

## AI development experience
The initial implementation of this project was generated with Claude (Anthropic).

### Work done with Code0
<!-- Fill this in with 3–5 tasks you actually did in Code0. -->
| # | Task | How Code0 helped | What I verified myself | Outcome |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
