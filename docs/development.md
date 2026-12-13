# Development Guide

How to run the tests, what they cover, how the repository is laid out, and the conventions the code follows.

## Running Tests

```bash
npm run test:server   # backend: node:test + Supertest (34 tests)
npm run test:client   # frontend: Vitest + React Testing Library (8 tests)
npm test              # both, server first
```

### Backend (`server/tests/`)

- Runner: Node's built-in test runner (`node:test`) via `node tests/run.js`, which discovers every `*.test.js` file, runs them **serially** (`--test-concurrency=1`), and forces `NODE_ENV=test`. Supertest drives the real Express app (`src/app.js`).
- **Isolated database**: `setupTestDb` refuses to run unless `MONGODB_TEST_URI` contains "test" (`helpers/testDb.js`), then connects to `mongodbTestUri` (`supportdesk_test` by default) and wipes all six collections before each suite. Development data is never touched.
- Test users are created through the real API (`registerTestCustomer`) or inserted directly (`createTestAdmin`, bcrypt cost 4 for fixture speed) and logged in via `request.agent` so cookies persist per client.
- CSRF is disabled in tests (`ENFORCE_CSRF_IN_TEST` unset) except the one dedicated test that turns it on.

| Suite | Covers (6 + 6 + 9 + 13 = 34) |
| --- | --- |
| `auth.test.js` — Authentication API | Registration sets an httpOnly cookie and ignores a client-supplied `role`; duplicate email → 409; login success; wrong password → 401; unauthenticated `/me` → 401; logout clears the cookie |
| `email.test.js` — Email Workflows & Admin SMTP Settings | AES-256-GCM encrypt/decrypt round-trip; customers blocked from email settings; saved password encrypted and never returned; forgot-password generic 200 (no enumeration); reset token works once, rejects reuse/expiry; email verification token works, rejects invalid |
| `features.test.js` — Extended Features, Filters, CSRF & Security | Invalid ObjectIds → 400; CSRF enforced when enabled; assigning to a non-admin blocked; customer delete blocked when an admin has replied; activity log + unauthorized access; admin filtering (category, search, `assignedTo`, date range, pagination); CSV export (admin only); profile update + password change validation; user listing, self-deactivation guard, inactive-user blocking |
| `tickets.test.js` — Tickets, Comments & Admin API | Invalid creation → 400; ticket created with `SD-YYYY-NNNN`; list isolation between customers A/B; owner view vs other-customer 403; edit-while-open; cross-customer delete blocked; empty comment → 400; comment ownership; customers blocked from admin endpoints; admin status/priority/assign flow; delete guards (in-progress/assigned); dashboard counts; admin delete cascades comments |

### Frontend (`client/src/test/`)

- Runner: Vitest (`vitest run`) in jsdom, globals on, `css: false`, setup file `@testing-library/jest-dom/vitest` (`vite.config.js` test block). One spec file, `app.test.jsx`, with `AuthContext` mocked per-test via a mutable `mockAuthState`.
- **8 tests**: `TicketStatusBadge` labels for all four statuses; `LoadingSpinner`/`ErrorState` rendering; Login empty-submit validation; Register mismatched-password validation; CreateTicket empty-submit validation; `ProtectedRoute` redirects unauthenticated users to `/login`; `ProtectedRoute` redirects a customer away from an admin route to `/unauthorized`; Profile change-password validation.

## Project Structure

```text
server/
├── .env.example
├── package.json            # dev / start / seed:admin / test scripts
├── src/
│   ├── config/             # env.js (config + fail-fast checks), db.js (connect/disconnect/state)
│   ├── controllers/        # auth, ticket, comment, dashboard, admin
│   ├── middleware/         # auth, role, csrf, rateLimit, validate, error
│   ├── models/             # User, Ticket, Comment, ActivityLog, Counter, EmailSettings
│   ├── routes/             # auth, ticket, comment (nested), dashboard, admin
│   ├── scripts/            # seedAdmin.js
│   ├── services/           # auth, ticket, email
│   ├── utils/              # ApiError, asyncHandler, crypto, generateTicketNumber
│   ├── validators/         # Zod schemas: auth, ticket, comment, settings
│   ├── app.js              # Express app factory (exported for Supertest)
│   └── server.js           # entry point: connect DB → listen → graceful shutdown
└── tests/                  # run.js + 4 suites + helpers/testDb.js
```

```text
client/
├── .env.example            # VITE_API_URL
├── vite.config.js          # dev server (port 5173, /api proxy), Vitest config
├── package.json            # dev / build / preview / test scripts
└── src/
    ├── components/
    │   ├── common/         # ProtectedRoute, LoadingSpinner, SkeletonLoader, EmptyState,
    │   │                   # ErrorState, ToastNotification, ConfirmDialog, FormInput,
    │   │                   # Select, Textarea, Pagination
    │   ├── layout/         # DashboardLayout (sidebar + navbar shell)
    │   ├── tickets/        # TicketTable, TicketStatusBadge, PriorityBadge, CommentList,
    │   │                   # CommentForm, FilterDropdown, SearchInput
    │   └── dashboard/      # StatCard, DistributionCard
    ├── context/            # AuthContext (session), ToastContext (notifications)
    ├── hooks/              # useDebounce
    ├── pages/
    │   ├── auth/           # Login, Register, ForgotPassword, ResetPassword, VerifyEmail,
    │   │                   # Unauthorized, NotFound
    │   ├── customer/       # CustomerDashboard, MyTickets, CreateTicket
    │   ├── admin/          # AdminDashboard, AllTickets, Users, EmailSettings
    │   └── common/         # TicketDetails, Profile (shared by both roles)
    ├── services/           # api.js (axios instance) + auth/ticket/dashboard/settings services
    ├── test/               # app.test.jsx, setup.js
    ├── utils/              # constants (status/priority meta), formatters
    ├── App.jsx             # BrowserRouter + provider tree + route table
    ├── index.css           # Tailwind 4 entry
    └── main.jsx            # StrictMode root render
```

## Conventions

- **ES modules everywhere** (`"type": "module"` in both packages); `.js` extensions on relative imports in the server.
- **Controllers thin, services own the logic.** Handlers are `asyncHandler`-wrapped and only shape `{ success, message, data }` responses; business rules (ownership, guards, activity logging, email triggers) live in `services/`. A few admin handlers query models directly — follow the neighboring pattern when extending them.
- **Errors**: throw `ApiError(status, message, errors?)`; `errorHandler` normalizes everything else. Never send ad-hoc error shapes.
- **Validation before logic**: Zod schema first (route middleware), ObjectId check before any `:id` query, regex escaping for search. Enum values are imported from the models, not re-typed.
- **Secrets**: never return password hashes or token fields — `select: false` + `toSafeObject()`. SMTP passwords are AES-256-GCM ciphertext at rest.
- **Emails never block**: sends are awaited inside try/catch at the call site and failures are logged (`console.error`, all environments) — see [`security.md`](security.md).
- **Test DB safety**: any new suite must go through `setupTestDb` (URI contains "test") and clean up in `teardownTestDb`.

## Future Improvements

- File attachment uploads using object storage (e.g., S3-compatible bucket).
- Ticket SLA tracking and escalation notifications.
- Mongoose 9 migration before production MongoDB Atlas (`mongodb+srv://`) deployment.
- ESLint/Prettier and a GitHub Actions CI pipeline.
- Password history / reuse prevention (only the current password is checked today).

## Screenshots

Captures referenced from the README's **Screenshots** section. To add or refresh one:

1. Run the app (`npm run dev:server` + `npm run dev:client`), seed an admin if needed.
2. Save the image into `screenshorts/` under the filename the README slot expects, then verify the README renders it.
3. Available now: `screenshorts/signinPage.png` (Sign-in page), `screenshorts/coustomerDashboard.png` (Customer dashboard).
4. Still to capture: Register page, Ticket details & comments, Admin dashboard, All tickets (admin) — file names are listed next to each slot in the README.
