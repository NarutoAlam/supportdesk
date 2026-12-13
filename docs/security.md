# Security

How SupportDesk protects passwords, sessions, requests, data access, and secrets — and where the known weak spots are.

## Passwords

- Hashing: `bcrypt` with **12 salt rounds** (`SALT_ROUNDS`, also used by `seed:admin`). Hashes are stored in `User.password`, which is `select: false` — excluded from every query unless explicitly selected with `.select('+password')` (login, password change/reset only).
- API responses never include hashes: user payloads go through `toSafeObject()` (`id`, `name`, `email`, `role`, `isActive`, `emailVerified`, timestamps). Ticket populations select only `name email role` for customer/assignee.
- **No password history**: changing your password only checks that the new one differs from the current one (`bcrypt.compare` against the current hash in `changeUserPassword`). There is no reuse-prevention history — a known limitation, listed below.
- Password policy (Zod): 8–72 chars, at least one letter and one digit (reg enforces the same alphabet rules on register/change/reset).

## Sessions (JWT cookies)

- `signAuthToken` issues `{ sub: userId, role }` signed with `JWT_SECRET`, expiring per `JWT_EXPIRES_IN` (default `1d`), stored in the **httpOnly** cookie `supportdesk_token` (`secure` in production only, `sameSite` from `COOKIE_SAME_SITE`, `maxAge` 24h).
- `authenticate` re-loads the user from MongoDB on **every** request by `payload.sub` and rejects missing/invalid tokens and inactive accounts with 401 — so deactivating a user takes effect immediately, mid-session.
- Login returns the same generic 401 ("Invalid email or password.") for unknown email, wrong password, and inactive accounts (no enumeration). Forgot-password always returns a generic 200.

## CSRF

Double-submit cookie (`middleware/csrf.middleware.js`):

- `issueCsrfToken` sets a JS-readable `XSRF-TOKEN` cookie (`httpOnly: false` by design — the client must read it) and returns the same value in `data.csrfToken`. Login/register responses also carry a fresh token.
- `verifyCsrf` compares cookie vs. `X-CSRF-Token` header with `crypto.timingSafeEqual`; mismatch/absence → 403.
- Safe methods (**GET/HEAD/OPTIONS**) skip verification by design — this is correct HTTP semantics, not a gap: CSRF only matters for state-changing requests.
- Disabled entirely in tests unless `ENFORCE_CSRF_IN_TEST=true` (the suite has a dedicated test that enables it).
- The `XSRF-TOKEN` cookie is `secure` in production only, `sameSite` from config, path `/`.

## Rate Limiting

`authRateLimiter` (`express-rate-limit`): **25 requests / 15 minutes** (standard headers, legacy off), applied to register, login, forgot-password, reset-password, and resend-verification. In tests the cap is raised to 1000 so the suite isn't throttled. Ticket and admin endpoints are not rate-limited — they sit behind authentication, and authenticated abuse is an operational concern rather than a credential-guessing one.

## Authorization & Ownership

Two layers, both enforced server-side (the frontend payload never controls `role` or `customer`):

1. **Role gates** — `authorize('customer')` on ticket creation; `authorize('admin')` wrapping the entire `/api/admin` router and the `/api/dashboard/admin` route; `authorize('customer')` on the customer dashboard.
2. **Ownership scoping** — in the service layer:
   - Ticket *listing* scopes customers to `{ customer: req.user._id }`; admins get an empty scope (all tickets).
   - Single-ticket operations (view, activity, edit, delete, comments) call `assertTicketAccess`: 404 if the ticket doesn't exist, 403 unless the caller is an admin or the ticket's customer.
   - `listAllTickets` (admin) passes an empty scope — intentional, since the route is already admin-gated.
   - Customer *edit/delete* further restricted: edit only while `open`; delete only when `open`, unassigned, and with no admin comment — enforced in `updateTicketForUser`/`deleteTicketForUser`. Admins bypass these restrictions.
   - Assignment verifies the target is an **active admin** (`role: 'admin', isActive: true`), not just any user id.
   - `PATCH /api/admin/users/:id/status` blocks an admin from deactivating **their own** account.

Note: admin status/priority/assign handlers do not call `assertTicketAccess` — intentional, because admins may act on any ticket. If a future "support agent" role is added between customer and admin, those handlers will need explicit access checks.

## Input Validation

- **Zod schemas** (`validators/` — auth, ticket, comment, settings) validate every body and query payload before controllers run; `validate` replaces `req.body`/`req.query` with the sanitized result and returns 400 with per-field errors. Enums reuse the model's exported constants.
- **ObjectId checks** — `validateObjectId('id')` runs before any `:id` query.
- **Search escaping** — user search input is regex-escaped (`escapeRegex`) in both the ticket service and admin user listing before being used in `$regex` queries, preventing ReDoS-style patterns.
- **CSV export** — `csvCell` prefixes values starting with `= + - @` (or tab/CR) with a `'` to neutralize spreadsheet formula injection, and double-quotes embedded quotes. Export is capped at 5,000 rows.

## Secrets & Tokens

- **SMTP password**: encrypted at rest with **AES-256-GCM** (`utils/crypto.js`): random 12-byte IV, stored as `iv:tag:ciphertext` hex. Key = SHA-256 of `EMAIL_ENCRYPTION_KEY` (falling back to `JWT_SECRET`). The ciphertext is `select: false`, and `EmailSettings.toSafeObject()` exposes only `hasPassword: boolean` — the plaintext is write-only via the API.
- **Reset/verification tokens**: raw token = 32 random bytes hex; only its SHA-256 hash is stored (`hashToken`), with expiry (reset 1h, verify 24h). Tokens are single-use: cleared to `null` on successful use. Queries use `.select('+…TokenHash +…Expires')` explicitly.
- **JWT secret**: ≥32 characters enforced in production (`env.js`); the dev/test fallback string must never reach production.
- **Errors**: `errorHandler` masks 500 messages in production ("An unexpected server error occurred.") and clears field errors; operational `ApiError`s pass through intentionally.

## Email Error Logging

Sends are **attempted, never blocking, and always logged** (all environments — no production gate):

| Site | Log line on failure |
| --- | --- |
| `auth.service.js` `registerCustomer` | `Failed to send verification email to <email>: <message>` |
| `ticket.service.js` `createTicket` | `Failed to send ticket created email for <ticketNumber>: <message>` |
| `comment.controller.js` `addComment` | `Failed to send comment reply email for ticket <id>: <message>` |
| `admin.controller.js` `updateStatus` | `Failed to send ticket status email for ticket <id>: <message>` |
| `email.service.js` (internal sender) | `[Email Error] <message>` |

The operation (registration, ticket creation, comment, status change) still succeeds; a misconfigured or unreachable SMTP server surfaces in the server log instead of silently dropping notifications. Activity-log failures are likewise logged (`Failed to record activity log:`) rather than failing the request.

## Headers & CORS

- `helmet()` on every response.
- CORS: explicit origin allowlist from `CLIENT_URL` (comma-separated), `credentials: true`, methods/headers pinned; disallowed origins get a 403 `ApiError` (requests without an `Origin` header — curl, server-to-server — are allowed through).
- Auth cookie works over HTTP localhost in development (`secure: false` off-production) and HTTPS-only in production.

## Known Advisories & Limitations

- **`mongoose@8`** (`mongodb@6`): remaining advisories are fixed only in a major upgrade to `mongoose@9.x` — recommended before deploying with Atlas `mongodb+srv://` URIs. Client production dependencies currently have **0** vulnerabilities.
- **`zod@4.6.7`**: current; resolved GHSA-mrhx-c7xc-m3w5.
- **No password history** (see Passwords) — reuse of a previous password is only blocked against the *current* one.
- **No account lockout** beyond rate limiting — 25 auth attempts/15 min is the brute-force brake.
- **Email toggles are per-event booleans**, not per-recipient preferences.
