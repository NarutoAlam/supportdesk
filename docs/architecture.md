# Architecture

SupportDesk is a two-package monorepo: an Express API (`server/`) and a React SPA (`client/`). This document describes how a request travels through the system on each side.

## Backend: Request Lifecycle

```
HTTP request
  → app.js global middleware (helmet → cors → json/urlencoded → cookieParser → request logging)
  → route file (auth.routes / ticket.routes / dashboard.routes / admin.routes, comments nested under tickets)
  → ordered middleware chain per route:
        authenticate → authorize(role) → verifyCsrf → validate/validateObjectId → (authRateLimiter on sensitive auth routes)
  → controller (asyncHandler-wrapped) — thin: reads req, calls a service, shapes the response envelope
  → service — database logic, ownership scoping, activity logging, email triggers
  → Mongoose model — queries against MongoDB
  → (any thrown ApiError) → errorHandler → { success: false, message, errors }
```

### `server/src/app.js`

- Builds the Express app via `createApp()` (exported for Supertest) and a ready-made `app`.
- Global middleware, in order: `helmet()`, CORS with an explicit origin allowlist (`env.clientUrls`; disallowed origins get a 403 `ApiError`, credentials enabled, `X-CSRF-Token` allowed), body parsers (`express.json` limited to 1 MB, urlencoded), `cookieParser`, and a request-timing logger for `/api` paths (skipped in tests).
- `GET /api/health` is defined inline before the routers: 200 + `status: "ok"` when MongoDB reports `connected`, otherwise 503 + `status: "degraded"`.
- Routers mount at `/api/auth`, `/api/tickets`, `/api/dashboard`, `/api/admin`.
- If `client/dist` exists (production single-origin deploy), it is served statically with an SPA fallback for non-`/api` paths.
- `notFoundHandler` and `errorHandler` close the chain.

### Middleware (`server/src/middleware/`)

| File | Role |
| --- | --- |
| `auth.middleware.js` | `authenticate`: verifies the `supportdesk_token` JWT cookie, loads the user (by `payload.sub`), rejects missing/invalid/inactive with 401, attaches `req.user` |
| `role.middleware.js` | `authorize(...roles)`: 401 if unauthenticated, 403 if `req.user.role` is not allowed |
| `csrf.middleware.js` | `verifyCsrf`: double-submit check on state-changing methods; safe methods and tests skip it. `issueCsrfToken` sets/returns the `XSRF-TOKEN` cookie |
| `validate.middleware.js` | `validate(schema, source)`: Zod-parses body/query, replaces it with sanitized data, 400 with field errors on failure. `validateObjectId(param)`: ObjectId format check |
| `rateLimit.middleware.js` | `authRateLimiter`: 25 requests / 15 min (1000 in tests) on register/login/forgot/reset/resend-verification |
| `error.middleware.js` | `notFoundHandler` (404) and `errorHandler` (central error normalization — see [`api-reference.md`](api-reference.md)) |

### Controllers, Services, Models

- **Controllers** (`controllers/` — `auth`, `ticket`, `comment`, `dashboard`, `admin`): one exported handler per endpoint, each wrapped in `asyncHandler` (`utils/asyncHandler.js`) which forwards rejections to `next()`. Controllers read `req.body`/`req.query`/`req.params`/`req.user`, delegate, and send the standard envelope. A few admin handlers (`updateStatus`, `updatePriority`, user listing, CSV export) query models directly; ticket/user business flows go through services.
- **Services** (`services/`): where the real logic lives.
  - `auth.service.js` — registration, login, JWT issuing (`signAuthToken`), cookie set/clear, profile/password updates, password-reset and email-verification token flows.
  - `ticket.service.js` — ticket CRUD, filter building (`buildTicketFilter`), `assertTicketAccess` ownership gate, activity logging, assignment.
  - `email.service.js` — Nodemailer sender built from the `EmailSettings` document; renders and sends verification, reset, ticket-created, ticket-reply, status-change, and test emails.
- **Ownership model**: route middleware checks *role*, the service checks *ownership*. Ticket listing scopes customers to `{ customer: req.user._id }` (admins get an empty scope = all tickets), and single-ticket operations call `assertTicketAccess` (admin: any ticket; customer: only their own, else 403).
- **Validators** (`validators/`): Zod schemas for auth, tickets, comments, and settings payloads/queries.
- **Utils** (`utils/`): `ApiError` (operational error carrying `statusCode`/`errors`), `asyncHandler`, crypto helpers (token hashing, AES-256-GCM secret encryption), and ticket-number generation.

## Frontend: Routing & Auth Contract

### Router (`client/src/App.jsx`)

`BrowserRouter` with `ToastProvider > AuthProvider` wrapping the route tree:

| Path | Access |
| --- | --- |
| `/` | Inline redirect by role: admin → `/admin/dashboard`, customer → `/dashboard`, anonymous → `/login` |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/unauthorized` | Public |
| `/dashboard`, `/tickets`, `/tickets/new`, `/tickets/:id`, `/profile` | `ProtectedRoute allowedRoles={['customer']}` |
| `/admin/dashboard`, `/admin/tickets`, `/admin/tickets/:id`, `/admin/users`, `/admin/settings`, `/admin/profile` | `ProtectedRoute allowedRoles={['admin']}` |
| `*` | `NotFound` catch-all |

`TicketDetails` and `Profile` are shared components mounted under both role trees. Every authenticated page renders inside `DashboardLayout` (role-based sidebar + sticky navbar shell); auth pages render standalone.

`ProtectedRoute` (`components/common/ProtectedRoute.jsx`): shows a full-screen spinner while the session check is pending; redirects unauthenticated users to `/login` (preserving `location.state.from`); redirects authenticated users with the wrong role to `/unauthorized`.

### Session Restore (`context/AuthContext.jsx`)

On mount the provider registers the axios 401 handler, then runs `checkSession`: `authService.initCsrf()` followed by `authService.me()` (`GET /api/auth/me`). Any failure sets `user = null`. It exposes `user`, `loading`, `isAuthenticated`, `login`, `register`, `logout`, `updateUser`, and `refreshUser`. `useAuth` throws outside the provider.

### Axios Layer (`services/api.js`)

One instance for the whole app:

- `baseURL` from `VITE_API_URL` (default `/api`); `withCredentials: true` so the httpOnly auth cookie travels with every request.
- **Request interceptor**: for `post`/`put`/`patch`/`delete` only, awaits `ensureCsrfToken()` and sets the `X-CSRF-Token` header.
- **Token resolution order** (`ensureCsrfToken`): readable `XSRF-TOKEN` cookie → in-memory cache → `GET /auth/csrf-token`, de-duplicated through a single in-flight promise. Tokens returned in any response body (`data.data.csrfToken`) are harvested into the cache.
- **Response interceptor**: on **401** — except from `/auth/me`, `/auth/login`, `/auth/register` — it invokes the handler registered by `AuthContext`, which clears the user; `ProtectedRoute` then redirects to `/login`. No silent retry/refresh.

Feature services (`auth.service.js`, `ticket.service.js`, `dashboard.service.js`, `settings.service.js`) sit on top of this instance and unwrap the `data.data.*` envelope.

## Folder Map

```text
server/src/
├── config/          env.js (typed env config), db.js (connect/disconnect/state label)
├── controllers/     auth, ticket, comment, dashboard, admin
├── middleware/      auth, role, csrf, rateLimit, validate, error
├── models/          User, Ticket, Comment, ActivityLog, Counter, EmailSettings
├── routes/          auth, ticket, comment (nested), dashboard, admin
├── scripts/         seedAdmin.js
├── services/        auth, ticket, email
├── utils/           ApiError, asyncHandler, crypto, generateTicketNumber
├── validators/      Zod schemas (auth, ticket, comment, settings)
├── app.js           Express app factory (exported for tests)
└── server.js        entry point (connect DB, listen)
```

See [`data-model.md`](data-model.md) for the collections and [`api-reference.md`](api-reference.md) for the endpoint contract.
