# PlaceTrack

A MERN app (MongoDB, Express, React, Node.js) that helps students track internship and placement applications, so assessment and interview deadlines are not lost across emails and portals.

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
MongoDB, Express 5, React 19, Node.js, the official MongoDB Node.js driver, Zod, JSON Web Tokens, bcryptjs, Helmet, express-rate-limit, Vite, Node's built-in test runner.

## Architecture
```
React (Vite)  ──HTTP/JSON──>  Express API  ──MongoDB driver──>  MongoDB
```
A request passes through: route → authentication → validation → controller → MongoDB collections. Errors from any step go to one error handler. User IDs and application IDs are UUID strings. Each application embeds its status history, so a status update and its history entry are written atomically as one MongoDB document.

```
server/src
  config/        environment and database connection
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
Requirements: Node.js 20.19 or newer (or 22.12+), and MongoDB 6.0 or newer, local or hosted (for example, MongoDB Atlas).

```bash
npm run install:all
cp server/.env.example server/.env    # Windows PowerShell: Copy-Item server\.env.example server\.env
# Set MONGODB_URI and JWT_SECRET in server/.env
```

The example URI connects to a local MongoDB instance at `mongodb://127.0.0.1:27017/placetrack`. For Atlas, use the connection string for a database named `placetrack`; keep credentials out of source control.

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
This runs 12 HTTP integration tests against a real MongoDB database named `placetrack_test`, whose `users` and `applications` collections are **emptied** before and after, plus a database-independent validation test. The default is `mongodb://127.0.0.1:27017/placetrack_test`; set `TEST_MONGODB_URI` to change it (the database name must end in `_test`). The test suite refuses to run against a database without that suffix.

The tests cover database health, registration, sign-in, rejected tokens, create/update/delete, access between users, invalid input (including unknown update fields), search/sort/pagination, the summary, clearing a date, literal search punctuation and embedded history removal. The main screens were also checked in Chrome at desktop and phone widths.
All 13 tests passed against a local MongoDB 8 instance.

To run validation tests without MongoDB, use `node --test tests/validation.test.js` from `server/`. The API integration tests require a MongoDB server.

## CodeZero AI IDE usage

I used CodeZero AI IDE with its Copilot provider during development. I independently checked its findings and suggestions:

| Activity | How CodeZero helped | Independent verification and outcome |
|---|---|---|
| Traced application updates | Mapped the client save flow through the API route, validation schema and controller. | Read the route and controller to confirm validation runs before the update; narrowed the issue to PATCH input validation. |
| Diagnosed misspelled PATCH fields | Identified that Zod strips unknown object keys by default and suggested strict update validation. | Reproduced `{ company: 'Acme', compnay: 'Typo' }` being accepted before the fix. Added `.strict()` and a regression test that rejects the typo while accepting a valid partial update. |
| Reviewed the validation change | Reviewed the strict schema and regression tests for compatibility and coverage; noted that create requests remain non-strict. | Ran the validation and API tests against a dedicated local test database; unknown PATCH fields return 400 and valid partial updates remain supported. |
| Reviewed deployment setup | CodeZero reviewed the original GitHub Pages and Render plan and surfaced configuration and free-tier considerations. | Checked the frontend API base URL, Express CORS/port settings and health route; added a Pages workflow and Render Blueprint without committing credentials. |

### Bug found during testing
On a 390px screen the action buttons squeezed the application text into a very narrow column. Giving the text column a minimum flex width makes the buttons wrap below it.

### Database design
MongoDB uses a `users` collection with a unique email index and an `applications` collection indexed by owner/status, owner/update time and owner/next date. Application status history is embedded as an array in each application document; this makes status-plus-history changes atomic and means deleting an application also deletes its history. Application inputs are validated by Zod before reaching the database, and all database filters include the authenticated owner ID.

## Deployment

The frontend can be published to GitHub Pages with the manual workflow in `.github/workflows/pages.yml`. First deploy the API using `render.yaml`, then in repository Settings → Pages set the build-and-deployment source to **GitHub Actions**. Run the workflow with the Render API URL including `/api` as `api_url` (for example, `https://your-service.onrender.com/api`).

Render does not host MongoDB for this service. Create a MongoDB Atlas database named `placetrack`, then set `MONGODB_URI` in the Render service's private environment settings. Also set `CLIENT_ORIGIN=https://nikhil1081.github.io`; Render generates the `JWT_SECRET` from the Blueprint. Keep the Atlas user password only in the Atlas connection string stored in Render's environment settings. Restrict Atlas network access to the Render service's outbound IP ranges where available. Do not commit database credentials or place secrets in the frontend. The free Render web service may sleep when idle.

## Screenshots
Taken from the app running locally (production build on `localhost:5173` and API on `localhost:5000`).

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
Existing PostgreSQL data is not automatically copied to MongoDB; this backend expects a fresh MongoDB database.
