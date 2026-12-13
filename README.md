# SupportDesk — MERN Stack Helpdesk & Ticket Management System

SupportDesk is a full-stack customer support helpdesk and ticket management application built with the MERN stack (MongoDB, Express.js, React.js, Node.js). Customers submit support requests, track progress, and communicate with administrators through ticket comments. Administrators manage all tickets, update statuses and priorities, assign ownership, configure email/SMTP delivery, and monitor real-time database statistics.

This README is the entry point. Detailed reference material lives in [`docs/`](docs/), indexed below.

---

## Problem Statement & Objectives

Growing teams often handle customer support requests across disconnected emails and chat threads, making it hard to track ownership, urgency, and resolution status. Without centralized access control, sensitive requests can also be mishandled or overlooked.

- Centralize customer support tickets in a MongoDB-backed REST API.
- Enforce strict role-based separation between **Customers** and **Administrators** on both backend and frontend.
- Provide secure authentication using bcrypt hashing, HTTP-only JWT cookies, CSRF protection, Helmet, CORS, and rate limiting.
- Deliver a clean, responsive SaaS-style interface with real loading, empty, and error states.
- Validate core backend and frontend workflows with automated tests.

---

## Features

### Super Admin Console (Platform Owner)
- Separate `super_admin` tier seeded strictly via `npm run seed:super-admin` from `server/.env` (never registerable publicly).
- Platform overview dashboard (`/super-admin/dashboard`) with real MongoDB KPIs across organizations, users, tickets (portal vs API), active API keys, and API requests (24h / 7d).
- Organization management (`/super-admin/organizations`) to search/filter workspaces, change plans (`free` / `pro`), override quotas, and **suspend/reactivate** organizations (immediately blocking logins and API keys).
- API oversight (`/super-admin/api-keys`) showing metadata only (prefix, status, last used — never raw secrets) with **Emergency Revoke**.
- Global platform settings (`/super-admin/settings`) for public organization registration toggle, maintenance banner, and default plan quotas.
- Immutable `PlatformAuditLog` (`/super-admin/audit-logs`) recording every sensitive Super Admin action.

### Developer API & Multi-Tenant Workspaces (`/api/v1/*`)
- Companies can register isolated organization workspaces at `/register-org`.
- Secure API keys (`sd_live_...`) stored solely as **SHA-256 hashes** with masked prefixes, **shown once on creation**, scopes (`tickets:read`, `tickets:write`, `comments:read`, `comments:write`), optional expiry, rotation, revocation, and plan quota enforcement (`/admin/api-keys`).
- Built-in **Quickstart code snippets** (`cURL`, `Node.js`, `Python`).
- Public versioned REST API (`POST/GET /api/v1/tickets`, `GET/PATCH /api/v1/tickets/:id`, `GET/POST /api/v1/tickets/:id/comments`) with `Authorization: Bearer` / `X-API-Key`, per-key rate limiting (`X-RateLimit-*` headers), `Idempotency-Key` support (24h TTL), and external requester mapping (`requesterName`, `requesterEmail`, `externalUserId`).
- 30-day TTL **API Logs & Usage** dashboard (`/admin/api-logs`) with request stats and filtering.
- Incoming API tickets display a distinct **`API` source badge** and external requester details in the org inbox.

### Customer Portal
- Registration (always creates a `customer` role), login/logout.
- Forgot-password / reset-password workflow using hashed, expiring tokens sent by email.
- Email verification with verified/unverified badge and resend action on Profile.
- Editable profile (full name, and password change with current-password verification).
- Personal dashboard backed by real MongoDB aggregations (total, open, in-progress, resolved, closed, recent tickets).
- Create tickets with title, description, category, priority, and an auto-generated `SD-YYYY-NNNN` ticket reference.
- Search, filter (status, priority, category), sort, and paginate personal tickets on the backend.
- Ticket details with chronological comments and an activity timeline.
- Edit open tickets; delete only open tickets with no assigned admin and no admin replies.

### Administrator Console
- Dashboard with total/open/in-progress/resolved/high-priority counts, status and priority distributions, recent tickets, and latest comments.
- View, search, sort, paginate, and filter **all** tickets by status, priority, category, assignee (including "Assigned to me" / "Unassigned"), and date range.
- Export filtered tickets to CSV with spreadsheet formula-injection protection.
- Update ticket status (`open`, `in_progress`, `resolved`, `closed`) and priority (`low`, `medium`, `high`).
- Assign or unassign tickets to active administrator accounts.
- Activity/audit log recording creation, edits, status/priority changes, assignments, and replies.
- User management: search/filter users, inspect ticket counts, activate/deactivate accounts (self-deactivation is prevented).
- **Email & SMTP settings** (`/admin/settings`): any SMTP provider (Gmail App Password, Resend, AWS SES, Brevo, Mailgun) with the password encrypted at rest (AES-256-GCM), per-event notification toggles, and a **Send Test Email** button.
- Delete any ticket (cascades its comments and activity logs).

---

## User Roles & Permissions

| Capability | Customer | Administrator |
| --- | :---: | :---: |
| Register publicly | Yes (always `customer`) | No (seeded via script) |
| View own dashboard & tickets | Yes | N/A (Admin Console) |
| View other customers' tickets | **No (403)** | Yes |
| Create tickets | Yes | No |
| Edit ticket details | Own, while `open` | Any |
| Delete ticket | Own, `open`, no admin activity | Any |
| Change status / priority / assignee | **No (403)** | Yes |
| Comment on ticket | Own tickets only | Any ticket |
| View admin dashboard & stats | **No (403)** | Yes |

Enforcement details — middleware, ownership scoping, and guards — are in [`docs/security.md`](docs/security.md).

---

## Technology Stack

- **Frontend**: React 19, Vite 6, JavaScript (ES modules), Tailwind CSS 4, React Router DOM 7, Axios, Lucide React
- **Backend**: Node.js, Express 4, Zod 4 input validation, Nodemailer
- **Database**: MongoDB & Mongoose 8
- **Security**: `bcrypt`, `jsonwebtoken` (HTTP-only cookies), double-submit CSRF, AES-256-GCM SMTP-secret encryption, SHA-256 hashed reset/verification tokens, `helmet`, `cors` (403 on disallowed origins), `express-rate-limit`, `cookie-parser`, `dotenv`
- **Testing**: Node.js built-in test runner (`node:test`) + Supertest (backend); Vitest + React Testing Library + jsdom (frontend)

---

## Architecture Overview

Every `/api` request follows one path: **route** (with an ordered middleware chain — authenticate → role authorize → CSRF → validate) → **controller** (wrapped in `asyncHandler`) → **service** (database logic) → **Mongoose model**. The frontend mirrors this with a single axios service instance, `AuthContext` session restore, and role-guarded routes.

Mount points in `server/src/app.js`: `/api/auth`, `/api/tickets`, `/api/dashboard`, `/api/admin` (comments nest under `/api/tickets/:id/comments`), plus `GET /api/health`. Full request lifecycle, folder responsibilities, and the frontend routing/auth contract are in [`docs/architecture.md`](docs/architecture.md); the collections are in [`docs/data-model.md`](docs/data-model.md); every endpoint is in [`docs/api-reference.md`](docs/api-reference.md).

---

## Documentation Index

| Document | What it covers |
| --- | --- |
| [`docs/api-reference.md`](docs/api-reference.md) | Response envelope, CSRF/auth cookie contracts, the full endpoint table (33 routes), error shapes |
| [`docs/architecture.md`](docs/architecture.md) | Request lifecycle, folder responsibilities, middleware chain, frontend router and auth/CSRF client contract |
| [`docs/data-model.md`](docs/data-model.md) | The six collections — fields, constraints, indexes, refs, `select: false` fields, ticket-number generation |
| [`docs/setup-and-deployment.md`](docs/setup-and-deployment.md) | Prerequisites, full env-var tables, install, MongoDB start, seed admin, dev commands, production deployment modes |
| [`docs/security.md`](docs/security.md) | Password/JWT/CSRF/rate-limit controls, RBAC and ownership enforcement, validation, secret handling, email-error logging, known advisories |
| [`docs/development.md`](docs/development.md) | Test commands and what the suites cover, isolated test database, project structure, conventions, future improvements |

---

## Quick Start

Full instructions, env-var tables, and deployment notes are in [`docs/setup-and-deployment.md`](docs/setup-and-deployment.md). The short version:

**Prerequisites:** Node.js 18+, npm 9+, MongoDB 7.x running locally (or a MongoDB Atlas URI).

```bash
# 1. Install dependencies (server, client, then root convenience scripts)
cd server && npm install
cd ../client && npm install
cd ..

# 2. Configure environment (see docs/setup-and-deployment.md for every variable)
cp server/.env.example server/.env
cp client/.env.example client/.env

# 3. Start MongoDB (Windows example — local data folder)
New-Item -ItemType Directory -Force -Path .\.data\db | Out-Null
& "C:\Program Files\MongoDB\Server\7.0\bin\mongod.exe" --dbpath .\.data\db --bind_ip 127.0.0.1 --port 27017

# 4. Seed the administrator account (from server/.env ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD)
npm run seed:admin

# 5. Run the app (two terminals)
npm run dev:server   # Terminal 1 — API on http://localhost:5000
npm run dev:client   # Terminal 2 — frontend on http://localhost:5173 (proxies /api to :5000)
```

Public registration can never create an administrator; the seed script is the only way the first admin account is created.

---

## Screenshots

Captured screens live in `screenshorts/`. To capture a missing one: run the app (`npm run dev:server` + `npm run dev:client`), sign in with the role noted for the slot, save the image under the exact filename shown, and refresh this page. Full steps are in [`docs/development.md`](docs/development.md#screenshots).

| Screen | Sign in as | Image |
| --- | --- | --- |
| Sign-in page | — (logged out, `/login`) | ![Sign-in page](screenshorts/signinPage.png) |
| Customer dashboard | Customer (`/dashboard`) | ![Customer dashboard](screenshorts/coustomerDashboard.png) |
| Register page | — (logged out, `/register`) | ![Register Page](screenshorts/registerPage.png) |
| Ticket details & comments | Owner customer (`/tickets/:id`, with at least one admin reply visible) | ![Ticket Details](screenshorts/ticketDetails.png) |
| Admin dashboard | Admin (`/admin/dashboard`) | ![Admin Dashboard](screenshorts/adminDashboard.png) |
| All tickets (admin) | Admin (`/admin/tickets`, with filters visible) | ![Admin Tickets](screenshorts/adminTickets.png) |

---

## Security Summary

- **Passwords**: `bcrypt` cost 12; hashes excluded from queries/responses (`select: false`).
- **Sessions**: JWT in an `httpOnly` cookie; `secure` is set in production only, so HTTP localhost works in development.
- **CSRF**: double-submit (`XSRF-TOKEN` cookie matched against the `X-CSRF-Token` header with `crypto.timingSafeEqual`) on state-changing requests; safe methods (GET/HEAD/OPTIONS) skip it by design.
- **RBAC/ownership**: route-level role checks plus per-ticket ownership scoping; an admin can access any ticket, a customer only their own (403 otherwise).
- **Hardening**: `helmet`, CORS origin allowlist (403 for disallowed origins), rate limiting on auth/reset endpoints, Zod validation, ObjectId checks, regex-escaped search, centralized error handling that masks 500s in production.
- **Secrets & tokens**: SMTP passwords AES-256-GCM encrypted at rest and never returned; reset/verification tokens stored only as SHA-256 hashes with expiry.
- **Email failures**: sends are attempted and failures are logged (`console.error`, all environments) but never block the operation — see [`docs/security.md`](docs/security.md).

---

## Running Tests

Tests run against the isolated `supportdesk_test` database and never modify development data.

```bash
npm run test:server   # 34 backend tests (node:test + Supertest)
npm run test:client   # 8 frontend tests (Vitest + React Testing Library)
npm test              # both
```

What each suite covers, and the exact counts, are documented in [`docs/development.md`](docs/development.md).

---

## Known Limitations

- **Real-time updates**: comments use REST polling/requests, not WebSockets/live chat.
- **File attachments**: ticket descriptions and comments are text-based; binary storage is out of current scope.
- **Dependency advisories**: `mongoose@8` has advisories fixed only in a major upgrade to 9.x (relevant before deploying with Atlas `mongodb+srv://` URIs). `zod` is on 4.6.7.

---

## Future Improvements

- File attachment uploads using object storage (e.g., S3-compatible bucket).
- Signed outbound **Webhooks** (HMAC-SHA256 + SSRF guard) for ticket and comment events.
- Embeddable **JS Help Widget** using publishable keys (`sd_pk_...`) and per-org allowed origins.
- Interactive **OpenAPI / Swagger UI** documentation at `/api/docs`.
- Ticket SLA tracking and escalation notifications.
- Mongoose 9 migration before production MongoDB Atlas deployment.
- ESLint/Prettier and a GitHub Actions CI pipeline.

---

## AI-Assisted Development – Code0

> Development activities carried out with Code0 in VS Code. Each row records the real task, what Code0 did, how the result was independently verified, and the final status. Review/survey-only rows say so explicitly — no code change is claimed where none was made.

| Development Activity | How Code0 Was Used | Independent Verification | Final Outcome |
| --- | --- | --- | --- |
| Backend route / controller refinement | Walked every route → middleware → controller → service → model flow (auth, tickets, comments, dashboard, admin) and audited authentication, role checks, and ticket ownership. Found four notification emails silently swallowing failures with `.catch(() => {})` and replaced them with `try/catch` + `console.error` logging (`9a19681`) | A PR Reviewer check re-read all four sites: the `await` sits inside the `try`, each `catch` logs a descriptive message, and the success path is unchanged (the database write happens before the email; 201/200 responses still return). A search confirms no `.catch(() => {})` remains in `server/src`; backend suite passes 34/34 | **Done.** Email failures are now logged in all environments instead of disappearing, while the operation itself still succeeds. Two honest caveats: the sends are `await`ed, so a slow SMTP server can delay a response (bounded by transport timeouts), and the outer catches act as a second safety net behind the mailer's own internal error logging |
| Input validation & error edge cases | Reviewed the Zod schemas, `validate`/`validateObjectId` middleware, search-input regex escaping, the CSV formula-injection guard, and the centralized `errorHandler` shapes (CastError 400, duplicate-key 409, ValidationError 400, production 500 masking) | Each behavior traced in code; the existing suites already cover these cases (invalid ObjectIds, CSRF enforcement, duplicate email 409, invalid payloads 400) and pass | **Reviewed — no change needed.** Validation and error handling were already consistent and sound; recording this so the review itself is on record |
| Frontend component polish or refactoring | Read-only survey of the client so it could be documented accurately: the full route table in `App.jsx`, `ProtectedRoute` and `AuthContext` behavior, the axios CSRF + 401 contract in `services/api.js`, and `DashboardLayout` usage across customer/admin pages | Survey findings checked file-by-file against `client/src` (routes, context, services, page structure) | **Survey only — no frontend code changed.** Useful as an accurate map of the current UI; polish/refactoring remains future work if wanted |
| Automated test case review / expansion | Ran the existing suites as a regression gate throughout the backend and documentation work. **No new tests were written** | Backend suite: 34/34 pass. Frontend suite: 8/8 pass. One run also caught a syntax error introduced mid-edit (a missing brace in `admin.controller.js`) before it could ship — fixed, then re-ran green | **Used as verification, not expanded.** The suites proved they catch real breakage; adding further tests remains a possible follow-up |
| Documentation & code quality review | Reworked the README from a single monolith into an entry point and drafted six focused `docs/` files (API reference, architecture, data model, setup/deployment, security, development), correcting stale claims found during the review — e.g. CSRF protection on GET routes, the production-only cookie `secure` flag, and the old "no-op if SMTP is disabled" email wording. Screenshot slots were added and the captured images wired in afterwards | Every factual claim tied to a specific file/line read in the working tree; test counts (34 backend / 8 frontend) confirmed by running both suites | **Done.** README entry point + `docs/` folder + screenshots merged to `main` (this README). Originally developed on the `code0/supportdesk-documentation` branch |
