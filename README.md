# Virtual Event Management API

An Express REST API for Airtribe's **Backend System for a Virtual Event Management Platform** assignment. Organizers create and manage their own events; attendees discover events, register, receive a confirmation notification and manage their registrations.

## Requirements

- Node.js **22.x** (development checks used 22.16.0) and npm
- No database, Docker, cloud account or SMTP credentials are needed for local preview or automated tests.
- SMTP credentials are needed for real email delivery.

## Quick start

```bash
npm install
```

Copy `.env.example` to `.env` (`cp .env.example .env` on macOS/Linux, `Copy-Item .env.example .env` in PowerShell). Generate a local signing secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Paste the output as `JWT_SECRET` in `.env` (never commit it). Then:

```bash
npm start
# or npm run dev for watch mode
```

Base URL: `http://localhost:3000`. Visit `GET /health` to check startup. The server starts with an empty in-memory store; there are no supplied seed files. Register an organizer and an attendee to begin. A restart clears all users, events and registrations, and previously issued tokens cannot identify users in the new store.

## Technology and architecture

JavaScript ES modules, Node.js, Express 5, Joi, bcrypt, JWT, Nodemailer, Helmet, express-rate-limit, Jest and Supertest. Express 5 forwards rejected async handlers to centralized error middleware; synchronous in-memory operations do not use async/await.

```text
src/
  app.js                 Application factory (no listener or .env access on import)
  server.js              Runtime configuration and HTTP server lifecycle
  config/                Environment configuration and SMTP/preview transport
  controllers/           HTTP response handling
  services/              Authentication, events and email business logic
  models/                Record factories and safe response projections
  routes/                API routes
  middlewares/           Authentication, roles, validation, errors and 404
  validators/            Joi schemas
  store/                 Isolated in-memory Maps
  utils/                 API errors, responses and timezone conversion
tests/                   Jest/Supertest tests and dependency-free core tests
postman/                 Runnable request collection
```

Users are stored by UUID, with an email index for uniqueness. Events have an organizer UUID and an embedded array of `{userId, registeredAt}` references, not duplicated user records. General event responses expose `participantCount`, not the participant list. The event owner can read participant details through a dedicated endpoint. `createApp` accepts an isolated store, a clock, an email service and a logger for deterministic tests.

## Configuration

| Variable | Default / requirement |
|---|---|
| `PORT` | 3000 |
| `JWT_SECRET` | Required; at least 32 bytes of secret material |
| `JWT_EXPIRES_IN` | `1h`; positive duration with s/m/h/d suffix |
| `BCRYPT_ROUNDS` | 12 (allowed 10–15; tests use 10) |
| `MAIL_MODE` | `preview` or `smtp` |
| `SMTP_HOST` | Required in SMTP mode |
| `SMTP_PORT` | 587 |
| `SMTP_SECURE` | false (STARTTLS required); true for implicit TLS such as port 465 |
| `SMTP_USER`, `SMTP_PASS` | Required in SMTP mode |
| `MAIL_FROM` | `events@example.com` in preview; required valid sender in SMTP mode |

## API reference

Every protected request requires `Authorization: Bearer <token>`. JSON bodies use `Content-Type: application/json`. The endpoints have no `/api` prefix to match the assignment. UUID v4 IDs are validated. Both roles may browse events, but only organizers can create and manage their own events.

| Method | Endpoint | Access | Success |
|---|---|---|---|
| GET | `/health` | Public | 200 |
| POST | `/register` | Public | 201 |
| POST | `/login` | Public | 200 |
| GET | `/me` | Authenticated | 200 |
| GET | `/events` | Authenticated | 200 |
| GET | `/events/:id` | Authenticated | 200 |
| POST | `/events` | Organizer | 201 |
| PUT | `/events/:id` | Event owner | 200 |
| DELETE | `/events/:id` | Event owner | 200 |
| GET | `/events/my-events` | Organizer | 200 |
| GET | `/events/my-registrations` | Attendee | 200 |
| POST | `/events/:id/register` | Attendee | 201 |
| DELETE | `/events/:id/register` | Attendee (own registration) | 200 |
| GET | `/events/:id/participants` | Event owner | 200 |

### Response contract

Successful responses contain `success`, `message`, `data`; list responses additionally include `meta: {page, limit, total, totalPages}`. Errors contain `success: false`, `message`, `code` and, for schema failures, `details` (field and message). Password hashes never appear in responses.

```json
{
  "success": false,
  "message": "Event not found",
  "code": "EVENT_NOT_FOUND"
}
```

| Status | Meaning |
|---|---|
| 400 | Invalid body, query, ID, JSON or event time |
| 401 | Missing/invalid/expired token or invalid login |
| 403 | Wrong role or non-owner operation |
| 404 | Missing event, registration or route |
| 409 | Duplicate email or event registration |
| 413 | Body exceeds 32 KB |
| 415 | Unsupported request encoding |
| 429 | Authentication request limit exceeded |
| 500 | Unexpected server error (no stack trace returned) |

### 1. Register an account

`POST /register`

```json
{"name":"Example Organizer","email":"organizer@example.com","password":"Demo-password-123","role":"organizer"}
```

Response (illustrative UUID/timestamps):

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Example Organizer",
    "email": "organizer@example.com",
    "role": "organizer",
    "createdAt": "2026-12-04T08:00:00.000Z",
    "updatedAt": "2026-12-04T08:00:00.000Z"
  }
}
```

Register another account with role `attendee`. Email is trimmed and lowercased; name is 2–100 characters; role defaults to `attendee`. Password must be at least 8 characters and no more than 72 UTF-8 bytes (bcrypt's limit). Unexpected fields are rejected.

### 2. Login

`POST /login`

```json
{"email":"organizer@example.com","password":"Demo-password-123"}
```

Response: `200`, message `Login successful`, `data: {token, tokenType: "Bearer", user}`; the user is the safe profile shown above. Use the token on subsequent requests. `GET /me` returns the same safe profile.

### 3. Create an event

`POST /events` as organizer. Use a date in the future; update the example date if needed.

```json
{
  "title": "Introduction to AWS Serverless",
  "description": "A virtual workshop on AWS Lambda",
  "date": "2030-12-20",
  "time": "10:00",
  "timezone": "Asia/Kolkata"
}
```

Response:

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440001",
    "title": "Introduction to AWS Serverless",
    "description": "A virtual workshop on AWS Lambda",
    "date": "2030-12-20",
    "time": "10:00",
    "timezone": "Asia/Kolkata",
    "organizerId": "550e8400-e29b-41d4-a716-446655440000",
    "startsAt": "2030-12-20T04:30:00.000Z",
    "createdAt": "2026-12-04T08:00:00.000Z",
    "updatedAt": "2026-12-04T08:00:00.000Z",
    "participantCount": 0
  }
}
```

Title 2–150 characters, description 1–2000 characters, date `YYYY-MM-DD`, time `HH:mm` (24-hour), timezone defaults to `Asia/Kolkata`. The derived `startsAt` is UTC. Nonexistent daylight-saving times are rejected; ambiguous times use the earlier instant. User-supplied IDs, owner and participant fields are rejected.

### 4. Browse and manage events

`GET /events` returns an array of event objects and pagination metadata. `GET /events/:id` returns a single event object. `GET /events/my-events` uses the same list contract, restricted to the current organizer.

All three list endpoints (`/events`, `/events/my-events`, `/events/my-registrations`) support these query parameters:

| Parameter | Meaning |
|---|---|
| `page` | Positive integer (default 1) |
| `limit` | 1–100 (default 10) |
| `search` | Case-insensitive substring of title or description |
| `date` | Exact local event date, `YYYY-MM-DD` |
| `upcoming` | `true` for future, `false` for past or started |
| `sortBy` | `date` (default; sorts by UTC start), `title`, `createdAt` |
| `order` | `asc` (default) or `desc` |

Example: `GET /events?search=aws&upcoming=true&page=1&limit=10&sortBy=date&order=asc`.

List response example (empty result):

```json
{"success":true,"message":"Events retrieved","data":[],"meta":{"page":1,"limit":10,"total":0,"totalPages":0}}
```

`PUT /events/:id` supports partial updates per the assignment convention. Example body: `{"description":"Updated workshop details"}`. At least one allowed field is required. Omitted fields remain unchanged. Scheduling changes must result in a future time; metadata-only changes to historical events are allowed. Returns the updated event.

`DELETE /events/:id` removes the event and its embedded registrations. Returns `data: {id}`.

### 5. Register and manage participation

`POST /events/:id/register` as attendee (no body required). The attendee identity is obtained from the authenticated token. The event must be upcoming, and duplicate registration is rejected. Once a registration is saved, the API attempts an asynchronous confirmation email.

Response: `201`, `message: "Event registration successful"`, `data: {event, registration: {userId, registeredAt}, notification: {status}}`.

`notification.status` is `sent` (SMTP accepted the recipient, not a guarantee of inbox delivery), `preview` (message composed, not delivered) or `failed` (registration still saved). The API does not roll back on mail failure or automatically retry; duplicate registrations do not send duplicate emails.

`GET /events/my-registrations` returns registered event objects and pagination metadata. `DELETE /events/:id/register` cancels the current attendee's registration, returning `data: {eventId}`. An absent registration returns 404. Cancellation is allowed even after an event starts.

`GET /events/:id/participants` as the owning organizer returns `data: [{userId, name, email, registeredAt}]`. Other users cannot read this list.

## Email notifications

Preview mode uses Nodemailer's stream transport to compose the actual message without contacting a server. No real email is sent, and the API explicitly reports `preview`. To meet the assignment's real-email requirement, configure an SMTP provider and change the mode to `smtp`:

```dotenv
MAIL_MODE=smtp
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-provider-user
SMTP_PASS=your-provider-password
MAIL_FROM=verified-sender@example.com
```

These are placeholders; use your own provider's host, verified sender and credentials. For Gmail SMTP, use `smtp.gmail.com`, port 587 and an app password if your account supports it. Never share secrets or put them in Git. Send to a real attendee mailbox when demonstrating delivery; the Postman collection uses example.com addresses by default for preview only. SMTP requires TLS. SMTP errors are logged without credentials or raw provider details. The notification includes event title, date, time and timezone.

## Tests and quality checks

```bash
npm run test           # Jest + Supertest API and mail integration tests
npm run test:coverage  # actual coverage report in coverage/
npm run lint
npm run test:core      # supplemental Node built-in tests; no npm dependencies
npm run format        # optional formatting
```

Tests use a fresh app/store, a fixed event clock, a test-only JWT secret, bcrypt cost 10 and mocked mail. A separate test uses the real Nodemailer stream transport. No .env, SMTP service or database is needed. Tests cover security, CRUD, validation, ownership, filtering, pagination, registration, duplicate/concurrent requests, failure handling and isolated state.

**Verification status:** The supplied project was authored in an environment where npm registry DNS resolution failed. The supplemental dependency-free suite passed **28/28** tests and JavaScript syntax checks passed. Jest/Supertest, lint and full coverage were not run; no coverage result is claimed. `package-lock.json` could not be generated there. Run `npm install`, commit the generated lockfile, then run `npm run test`, `npm run lint` and `npm run test:coverage` before submission. Real SMTP delivery requires separate verification using your provider credentials.

## Postman walkthrough

Import `postman/collection.json`. Start the server in preview mode. Run the requests in collection order: health, organizer signup/login, attendee signup/login, profile, event create/read/list/update, event registration, participant list, own registrations, cancellation and deletion. Login scripts capture both tokens and event creation captures `eventId`. The first request refreshes demo email addresses and the event date so the collection can be rerun. Configure `baseUrl` if needed. To test real SMTP, replace the demo attendee email with a mailbox you own (see the collection instructions).

## Design assumptions and limitations

- Self-service organizer registration is permitted for this educational assignment; no administrator approval is implemented.
- In-memory state is single-process, nonpersistent and unsuitable for multi-instance production use.
- A synchronous check-and-insert prevents duplicate event registrations within one process. Signup checks again after asynchronous hashing.
- JWTs expire; there are no refresh tokens or revocation lists. The account must still exist in the current store.
- Authentication is limited to 30 requests per IP per 15 minutes; adapt proxy settings explicitly if deploying behind a reverse proxy.
- Event participant email addresses are visible to the owner only. No public listing or unauthenticated access to event data.
- SMTP failures do not roll back registration. Persistent queues, notification retries, meeting links and event capacity limits are outside this assignment.

## Submission

1. Run the test, coverage and lint commands after installing packages.
2. Verify real email delivery with a real SMTP provider.
3. Review `.gitignore` and ensure no `.env` or secrets are tracked.
4. Commit the generated lockfile and source to a **public** GitHub repository.
5. Submit the repository URL to Airtribe before the deadline.
