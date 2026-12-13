# SupportDesk – MERN Stack Helpdesk & Ticket Management System

SupportDesk is a full-stack customer support helpdesk and ticket management application built with the MERN stack (MongoDB, Express.js, React.js, Node.js). Customers can submit support requests, track progress, and communicate with administrators through ticket comments. Administrators can manage all tickets, update statuses and priorities, assign ownership, and monitor real-time database statistics.

---

## Problem Statement

Growing teams often handle customer support requests across disconnected emails and chat threads, making it hard to track ownership, urgency, and resolution status. Without centralized access control, sensitive requests can also be mishandled or overlooked.

## Project Objectives

- Centralize customer support tickets in a MongoDB-backed REST API.
- Enforce strict role-based separation between **Customers** and **Administrators** on both backend and frontend.
- Provide secure authentication using bcrypt hashing, HTTP-only JWT cookies, CSRF protection, Helmet, CORS, and rate limiting.
- Deliver a clean, responsive SaaS-style interface with real loading, empty, and error states.
- Validate core backend and frontend workflows with automated tests.

---

## Main Features

### Customer Portal
- Account registration (always creates a `customer` role) and login/logout.
- Real **Forgot Password / Reset Password** workflow using hashed expiring tokens via SMTP.
- Real **Email Verification** workflow with verified/unverified status badge and resend button on Profile.
- Editable Profile (update full name and change password with current-password verification).
- Personal dashboard backed by real MongoDB aggregations (total, open, in-progress, resolved, recent tickets).
- Create support tickets with title, description, category, priority, and auto-generated `SD-YYYY-NNNN` ticket references.
- Search, filter (status, priority, category), sort, and paginate personal tickets on the backend.
- View ticket details, chronological comments, and ticket activity timeline.
- Edit open tickets (with inline validation) and delete only open tickets with no assigned admin or admin replies.

### Administrator Console
- Separate admin dashboard with total, open, in-progress, resolved, and high-priority counts.
- Status and priority distributions plus latest comment activity from MongoDB.
- View, search, sort, paginate, and filter **all** customer tickets by status, priority, category, assignee (`Assigned to me` / `Unassigned`), and date range.
- Export filtered tickets to CSV (RFC-4180 escaped with spreadsheet formula-injection protection).
- Update ticket status (`open`, `in_progress`, `resolved`, `closed`) and priority (`low`, `medium`, `high`).
- Assign or unassign tickets to active administrator accounts.
- Ticket Activity / Audit Log recording creation, edits, status/priority changes, assignments, and replies.
- User Management console to search/filter users, inspect ticket counts, and activate/deactivate accounts (self-deactivation prevented).
- **Email & SMTP Settings** (`/admin/settings`) supporting any SMTP provider (Gmail App Password, Resend SMTP, AWS SES, Brevo, Mailgun) with AES-256-GCM encrypted password storage, per-event notification toggles, and a **Send Test Email** button.
- View customer details and delete inappropriate/duplicate tickets (cascades comments & activity logs).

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

---

## Technology Stack

- **Frontend**: React 19, Vite, JavaScript (ES6+), Tailwind CSS v4, React Router DOM v7, Axios, Lucide React
- **Backend**: Node.js, Express.js v4, JavaScript (ES Modules), Zod v4 validation, Nodemailer
- **Database**: MongoDB & Mongoose ODM v8
- **Security**: `bcrypt`, `jsonwebtoken` (HTTP-only cookies), double-submit CSRF protection, AES-256-GCM SMTP secret encryption, SHA-256 hashed reset/verification tokens, `helmet`, `cors` (403 on disallowed origins), `express-rate-limit`, `cookie-parser`, `dotenv`
- **Testing**: Node.js built-in test runner (`node:test`) + Supertest (backend), Vitest + React Testing Library + jsdom (frontend)

---

## Application Architecture

```text
FriggaCloudLabs2/
├── package.json              # Root convenience scripts
├── .gitignore
├── README.md
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── config/           # env.js, db.js
│   │   ├── controllers/      # auth, ticket, comment, dashboard, admin
│   │   ├── middleware/       # auth, role, csrf, rateLimit, validate, error
│   │   ├── models/           # User, Ticket, Comment, ActivityLog, Counter, EmailSettings
│   │   ├── routes/           # auth, ticket, comment, dashboard, admin
│   │   ├── scripts/          # seedAdmin.js
│   │   ├── services/         # auth.service.js, ticket.service.js, email.service.js
│   │   ├── utils/            # ApiError, asyncHandler, crypto, generateTicketNumber
│   │   ├── validators/       # Zod v4 schemas
│   │   ├── app.js            # Express app (exported for Supertest)
│   │   └── server.js         # Server entry point
│   └── tests/                # Isolated test DB + Supertest specs
└── client/
    ├── .env.example
    ├── vite.config.js        # Vite proxy (/api) + Vitest configuration
    ├── package.json
    └── src/
        ├── components/       # common/, layout/, tickets/, dashboard/
        ├── context/          # AuthContext, ToastContext
        ├── hooks/            # useDebounce
        ├── pages/            # auth/, customer/, admin/, common/
        ├── services/         # api.js, auth, ticket, dashboard, settings
        ├── test/             # Vitest + RTL setup and specs
        ├── utils/            # constants.js, formatters.js
        ├── App.jsx
        └── main.jsx
```

---

## Database Schema Overview

- **`User`**: `name`, `email` (unique, lowercase), `password` (bcrypt hash, `select: false`), `role` (`customer` | `admin`), `isActive`, `emailVerified`, hashed expiring fields for email verification & password reset (`select: false`), `createdAt`, `updatedAt`. Indexed on `email` and `role`.
- **`Ticket`**: `ticketNumber` (unique `SD-YYYY-NNNN`), `title`, `description`, `category`, `priority` (`low` | `medium` | `high`), `status` (`open` | `in_progress` | `resolved` | `closed`), `customer` (ref `User`), `assignedTo` (ref `User`, nullable), `createdAt`, `updatedAt`. Indexed on `ticketNumber`, `{ customer, createdAt }`, `status`, `priority`, `createdAt`, and `assignedTo`.
- **`Comment`**: `ticket` (ref `Ticket`), `author` (ref `User`), `message`, `createdAt`, `updatedAt`. Compound index on `{ ticket, createdAt }`.
- **`ActivityLog`**: `ticket` (ref `Ticket`), `actor` (ref `User`), `action`, `details`, `createdAt`. Compound index on `{ ticket, createdAt }`.
- **`EmailSettings`**: Singleton configuration document (`_id: "default"`) storing SMTP host/port/SSL/user, `smtpPasswordEncrypted` (AES-256-GCM, `select: false`), sender info, `appBaseUrl`, and per-event notification toggles.
- **`Counter`**: Atomic sequence counter for collision-safe `SD-YYYY-NNNN` ticket numbers.

---

## API Endpoint Documentation

All responses follow a consistent envelope:
- Success: `{ "success": true, "message": "...", "data": { ... } }`
- Error: `{ "success": false, "message": "...", "errors": [] }`

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server and MongoDB status check |
| `GET` | `/api/auth/csrf-token` | Public | Issues `XSRF-TOKEN` cookie and returns token |
| `POST` | `/api/auth/register` | Public (rate-limited) | Register a customer account |
| `POST` | `/api/auth/login` | Public (rate-limited) | Log in and set HTTP-only JWT cookie |
| `POST` | `/api/auth/logout` | Public (CSRF-protected) | Clear auth cookie |
| `POST` | `/api/auth/forgot-password` | Public (rate-limited, CSRF) | Request a password reset link (generic 200 response) |
| `POST` | `/api/auth/reset-password` | Public (rate-limited, CSRF) | Reset password using hashed expiring token |
| `POST` | `/api/auth/verify-email` | Public (CSRF-protected) | Verify user email using hashed expiring token |
| `POST` | `/api/auth/resend-verification` | Authenticated (rate-limited, CSRF) | Resend email verification link |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile |
| `PATCH` | `/api/auth/profile` | Authenticated | Update authenticated user's full name |
| `PATCH` | `/api/auth/password` | Authenticated | Change password (verifies current password) |
| `POST` | `/api/tickets` | Customer | Create a ticket (`status: "open"`) and trigger confirmation email |
| `GET` | `/api/tickets` | Customer / Admin | List tickets (scoped for customer) with search, filters, sort, pagination |
| `GET` | `/api/tickets/:id` | Owner / Admin | Get single ticket details |
| `GET` | `/api/tickets/:id/activity` | Owner / Admin | Ticket activity / audit log |
| `PATCH` | `/api/tickets/:id` | Owner (open) / Admin | Edit ticket details |
| `DELETE` | `/api/tickets/:id` | Owner (open, no admin activity) / Admin | Delete ticket, comments, and activity logs |
| `GET` | `/api/tickets/:id/comments` | Owner / Admin | List comments chronologically |
| `POST` | `/api/tickets/:id/comments` | Owner / Admin | Add a comment and trigger reply email notification |
| `GET` | `/api/dashboard/customer` | Customer | Customer ticket counts and recent tickets |
| `GET` | `/api/dashboard/admin` | Admin | Overall counts, distributions, recent tickets, activity |
| `GET` | `/api/admin/tickets` | Admin | List all tickets with search, category, status, priority, assignee, date range, pagination |
| `GET` | `/api/admin/tickets/export` | Admin | Download filtered tickets as CSV |
| `GET` | `/api/admin/admins` | Admin | List active admin users for assignment dropdown |
| `GET` | `/api/admin/users` | Admin | List users with ticket counts, search, role/status filters, pagination |
| `PATCH` | `/api/admin/users/:id/status` | Admin | Activate/deactivate a user account |
| `PATCH` | `/api/admin/tickets/:id/status` | Admin | Update ticket status and notify customer |
| `PATCH` | `/api/admin/tickets/:id/priority` | Admin | Update ticket priority |
| `PATCH` | `/api/admin/tickets/:id/assign` | Admin | Assign or unassign ticket |
| `GET` | `/api/admin/settings/email` | Admin | Retrieve SMTP & notification settings (password never returned) |
| `PATCH` | `/api/admin/settings/email` | Admin | Save SMTP & notification settings (password encrypted at rest) |
| `POST` | `/api/admin/settings/email/test` | Admin | Send a test email to verify SMTP credentials |

---

## Screenshots

> Add screenshots after running the app locally and capturing your key views:
> - Login & Register pages
> - Customer Dashboard & My Tickets
> - Ticket Details & Comments
> - Admin Dashboard & All Tickets management

---

## Getting Started (Local Setup)

### 1. Prerequisites
- **Node.js** 18+ (verified on v24.20.0)
- **npm** 9+
- **MongoDB** 7.x running locally (or a MongoDB Atlas URI)

### 2. Install Dependencies
```bash
cd server && npm install
cd ../client && npm install
cd ..
```

### 3. Configure Environment Variables
Copy the example files and fill in your values:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Key variables in `server/.env`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/supportdesk
MONGODB_TEST_URI=mongodb://127.0.0.1:27017/supportdesk_test
JWT_SECRET=replace_with_a_long_random_secret_at_least_32_characters
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
COOKIE_SAME_SITE=lax
# Optional: separate key used to encrypt SMTP passwords stored in MongoDB
EMAIL_ENCRYPTION_KEY=replace_with_a_separate_random_key
ADMIN_NAME=SupportDesk Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change_this_password
```
> Never commit `.env` files or real credentials.

### 4. Start MongoDB
- If MongoDB runs as a Windows/Linux service, ensure it is started.
- Or run `mongod` manually pointing to a local folder (example on Windows PowerShell):
  ```powershell
  New-Item -ItemType Directory -Force -Path .\.data\db | Out-Null
  & "C:\Program Files\MongoDB\Server\7.0\bin\mongod.exe" --dbpath .\.data\db --bind_ip 127.0.0.1 --port 27017
  ```

### 5. Seed the Default Administrator Account
```bash
npm run seed:admin
```
The script reads `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` from `server/.env` and safely skips if the admin already exists. Public registration can never create an administrator.

### 6. Run the Application
In two terminals:
```bash
# Terminal 1 – Backend API (http://localhost:5000)
npm run dev:server

# Terminal 2 – Frontend App (http://localhost:5173)
npm run dev:client
```
The Vite dev server proxies `/api` requests to `http://localhost:5000` so cookies and CSRF tokens work seamlessly on localhost.

---

## Running Tests

Tests run against the isolated `MONGODB_TEST_URI` database (`supportdesk_test`) and never modify development data.

**Run tests (cross-platform — Windows PowerShell, macOS, Linux):**
```bash
npm run test:server
npm run test:client
# or both together:
npm test
```

### Verified Test Results
- **Backend (`node tests/run.js` + Supertest)**: **34 passed, 0 failed** (auth, duplicate email, invalid password, unauthorized access, role enforcement, CSRF verification, invalid ObjectId handling, ticket CRUD, ownership isolation, open ticket with admin comment deletion guard, non-admin assignment rejection, activity log, admin filters/pagination, CSV export, profile update & password change, user management & inactive-user blocking, AES-256-GCM SMTP secret encryption, admin email settings RBAC, forgot/reset password & token expiry/reuse protection, email verification, dashboard counts, cascade delete).
- **Frontend (Vitest + React Testing Library)**: **8 passed, 0 failed** (status badge rendering, loading/error states, login/register/create-ticket/profile-password validation, `ProtectedRoute` unauthenticated & role redirects).

### Production Deployment Notes
- **Single-origin deployment (recommended)**: Run `npm run build:client` and start the server (`npm run start:server`). Express automatically serves `client/dist` with SPA fallback routing for non-`/api` paths.
- **Cross-origin deployment**: Set comma-separated `CLIENT_URL` origins and `COOKIE_SAME_SITE=none` in `server/.env` over HTTPS. The frontend caches the CSRF token in memory as a fallback when cookies are cross-origin.
- **Health monitoring**: `GET /api/health` returns `200` when MongoDB is connected and `503` when disconnected.
- **Email delivery**: Sign in as Admin → **Email Settings** (`/admin/settings`) to configure SMTP credentials (e.g., Resend SMTP, AWS SES, or Gmail App Password), enable notifications, and send a test email.
- **Dependency security note**: `zod` has been upgraded to **`4.6.7`** (resolving `GHSA-mrhx-c7xc-m3w5`). `server` retains `mongoose@8.24.13` (`mongodb@6.20.0`), which has remaining advisories fixed only in a major upgrade to `mongoose@9.x` (recommended before deploying with `mongodb+srv://` Atlas URIs). Client has **0** production vulnerabilities.

---

## Security Implementation

- **Password hashing**: `bcrypt` with cost factor 12; password hashes are excluded from queries and API responses (`select: false`).
- **HTTP-only JWT cookies**: Signed JWT stored in an `httpOnly`, `sameSite: 'lax'`, `secure` (in production) cookie.
- **CSRF protection**: Double-submit cookie strategy (`XSRF-TOKEN` cookie matched against `X-CSRF-Token` header via `crypto.timingSafeEqual` on all state-changing requests).
- **Backend RBAC**: Every route verifies JWT session and role/ownership from MongoDB; frontend payloads never control `role` or `customer`.
- **Hardening**: `helmet` headers, explicit `cors` origin allowlist with credentials (disallowed origins return HTTP `403`), `express-rate-limit` on sensitive authentication and password-reset endpoints.
- **Email & secret safety**: SMTP passwords are encrypted at rest with AES-256-GCM and never returned in API responses; password reset and email verification tokens are stored only as SHA-256 hashes with expiry.
- **Input safety**: `zod` v4 validation on all payloads and queries, ObjectId validation before queries, regex escaping on search queries, centralized error handling hiding internal stack traces in production.

> **Local development vs. production cookies**: In development (`NODE_ENV=development`), `secure: false` allows HTTP localhost testing over the Vite proxy. In production (`NODE_ENV=production`), `secure: true` enforces HTTPS-only cookie transmission.

---

## Known Limitations

- **Real-time updates**: Ticket comments use standard REST API requests rather than WebSockets/live chat.
- **File attachments**: Ticket descriptions and comments are text-based; binary attachment storage is outside the current scope.

## Future Improvements

- File attachment uploads using object storage (e.g., S3-compatible bucket).
- Ticket SLA tracking and escalation notifications.
- Mongoose 9 migration before production MongoDB Atlas (`mongodb+srv://`) deployment.
- ESLint/Prettier and GitHub Actions CI pipeline.

---

## AI-Assisted Development – Code0

> Development activities carried out with Code0 in VS Code. Each row records the real task, what Code0 did, how the result was independently verified, and the final status. Review/survey-only rows say so explicitly — no code change is claimed where none was made.

| Development Activity | How Code0 Was Used | Independent Verification | Final Outcome |
| --- | --- | --- | --- |
| Backend route / controller refinement | Walked every route → middleware → controller → service → model flow (auth, tickets, comments, dashboard, admin) and audited authentication, role checks, and ticket ownership. Found four notification emails silently swallowing failures with `.catch(() => {})` and replaced them with `try/catch` + `console.error` logging (`9a19681`) | A PR Reviewer check re-read all four sites: the `await` sits inside the `try`, each `catch` logs a descriptive message, and the success path is unchanged (the database write happens before the email; 201/200 responses still return). A search confirms no `.catch(() => {})` remains in `server/src`; backend suite passes 34/34 | **Done.** Email failures are now logged in all environments instead of disappearing, while the operation itself still succeeds. Two honest caveats: the sends are `await`ed, so a slow SMTP server can delay a response (bounded by transport timeouts), and the outer catches act as a second safety net behind the mailer's own internal error logging |
| Input validation & error edge cases | Reviewed the Zod schemas, `validate`/`validateObjectId` middleware, search-input regex escaping, the CSV formula-injection guard, and the centralized `errorHandler` shapes (CastError 400, duplicate-key 409, ValidationError 400, production 500 masking) | Each behavior traced in code; the existing suites already cover these cases (invalid ObjectIds, CSRF enforcement, duplicate email 409, invalid payloads 400) and pass | **Reviewed — no change needed.** Validation and error handling were already consistent and sound; recording this so the review itself is on record |
| Frontend component polish or refactoring | Read-only survey of the client so it could be documented accurately: the full route table in `App.jsx`, `ProtectedRoute` and `AuthContext` behavior, the axios CSRF + 401 contract in `services/api.js`, and `DashboardLayout` usage across customer/admin pages | Survey findings checked file-by-file against `client/src` (routes, context, services, page structure) | **Survey only — no frontend code changed.** Useful as an accurate map of the current UI; polish/refactoring remains future work if wanted |
| Automated test case review / expansion | Ran the existing suites as a regression gate throughout the backend and documentation work. **No new tests were written** | Backend suite: 34/34 pass. Frontend suite: 8/8 pass. One run also caught a syntax error introduced mid-edit (a missing brace in `admin.controller.js`) before it could ship — fixed, then re-ran green | **Used as verification, not expanded.** The suites proved they catch real breakage; adding further tests remains a possible follow-up |
| Documentation & code quality review | Reworked the README from a single monolith into an entry point and drafted six focused `docs/` files (API reference, architecture, data model, setup/deployment, security, development), correcting stale claims found during the review — e.g. CSRF protection on GET routes, the production-only cookie `secure` flag, and the old "no-op if SMTP is disabled" email wording. Screenshot slots were added and the captured images wired in afterwards | Every factual claim tied to a specific file/line read in the working tree; test counts (34 backend / 8 frontend) confirmed by running both suites | **Done on the `code0/supportdesk-documentation` branch** (README entry point + `docs/` folder + screenshots), pending merge; this table records that status here so the record is complete on either branch |
