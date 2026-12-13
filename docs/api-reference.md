# API Reference

All endpoints are mounted under `/api` (`server/src/app.js`). There are 33 routes: `GET /api/health` plus the router files below.

## Response Envelope

Every JSON response uses the same shape:

```json
// Success
{ "success": true, "message": "...", "data": { ... } }

// Error
{ "success": false, "message": "...", "errors": [ { "field": "...", "message": "..." } ] }
```

`errors` is present on errors (empty array when there is nothing field-specific to report). The CSV export is the one non-JSON success response.

## Authentication

- The session JWT lives in an **httpOnly cookie** named `supportdesk_token`.
- `authenticate` (`middleware/auth.middleware.js`) verifies the JWT, loads the user from MongoDB by `payload.sub`, and rejects missing/invalid tokens and inactive accounts with **401**. The loaded user is attached as `req.user`.
- `authorize(...roles)` (`middleware/role.middleware.js`) returns **403** when `req.user.role` is not in the allowed list. `/api/admin` applies `authorize('admin')` at the router level, so every admin route is admin-only.
- Public registration always creates a `customer`. There is no API path to register as an admin — the first admin is created by `seed:admin` (see [`setup-and-deployment.md`](setup-and-deployment.md)).

## CSRF

Double-submit cookie protection (`middleware/csrf.middleware.js`):

1. `GET /api/auth/csrf-token` sets an `XSRF-TOKEN` cookie (readable by JS, `httpOnly: false`) and returns the token in `data.csrfToken`. Login/register responses also carry a fresh token.
2. State-changing requests must repeat that value in the `X-CSRF-Token` header.
3. The server compares cookie vs. header with `crypto.timingSafeEqual` — mismatch or absence is **403**.

Safe methods (GET/HEAD/OPTIONS) skip verification entirely by design, and CSRF is disabled in tests unless `ENFORCE_CSRF_IN_TEST=true`. The frontend's axios layer handles this automatically (see [`architecture.md`](architecture.md)).

## Validation

- `validate(schema, source)` runs a Zod schema against `req.body` (default) or `req.query`, replaces the source with the sanitized result, and fails with **400** plus per-field `errors` (`{ field, message }`).
- `validateObjectId('id')` checks URL params are valid MongoDB ObjectIds before any query runs (**400** otherwise).
- Schemas live in `server/src/validators/` (`auth`, `ticket`, `comment`, `settings`).

## Error Shapes

`errorHandler` (`middleware/error.middleware.js`) normalizes errors centrally:

| Situation | Status | Behavior |
| --- | --- | --- |
| `ApiError` thrown by app code | its `statusCode` | message + `errors` passed through |
| Mongoose `CastError` | 400 | "Invalid identifier format" |
| Duplicate key (`code 11000`) | 409 | "A record with that … already exists" |
| Mongoose `ValidationError` | 400 | field list from schema errors |
| Unmatched route | 404 | `notFoundHandler`: "Route not found: METHOD url" |
| Unhandled error, production | 500 | message masked to "An unexpected server error occurred.", errors cleared |
| Unhandled error, non-production | 500 | original message/stack behavior preserved |

## Endpoints

Access key: **Public** = no authentication; **Authenticated** = any logged-in user; **Customer/Admin** = role-gated; **Owner** = ticket owner (customer) or any admin, enforced in the service layer via `assertTicketAccess`.

### Health

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Server + MongoDB status; `200` when connected, `503` when the database is unavailable |

### Auth — `/api/auth` (`routes/auth.routes.js`)

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/csrf-token` | Public | Issues the `XSRF-TOKEN` cookie and returns the token |
| POST | `/register` | Public, rate-limited | Register a customer; sets the auth cookie, returns user + CSRF token |
| POST | `/login` | Public, rate-limited | Log in; sets the auth cookie, returns user + CSRF token |
| POST | `/logout` | Public, CSRF | Clear the auth cookie |
| POST | `/forgot-password` | Public, rate-limited, CSRF | Request a reset link; always returns a generic 200 (no account enumeration) |
| POST | `/reset-password` | Public, rate-limited, CSRF | Reset password with a hashed, expiring token |
| POST | `/verify-email` | Public, CSRF | Verify email with a hashed, expiring token |
| POST | `/resend-verification` | Authenticated, rate-limited, CSRF | Re-send the verification email |
| GET | `/me` | Authenticated | Current user profile |
| PATCH | `/profile` | Authenticated, CSRF | Update the authenticated user's full name |
| PATCH | `/password` | Authenticated, CSRF | Change password (verifies current password first) |

### Tickets — `/api/tickets` (`routes/ticket.routes.js`)

The router applies `authenticate` to every route. Ownership is enforced in the service: customers only ever see/handle their own tickets; admins see all.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/` | Customer, CSRF | Create a ticket (`status: "open"`); triggers the "ticket created" email |
| GET | `/` | Authenticated (scoped) | List tickets with search, status/priority/category filters, sort, pagination; customers see only their own |
| GET | `/:id` | Owner | Single ticket details |
| GET | `/:id/activity` | Owner | Ticket activity/audit log |
| PATCH | `/:id` | Owner, CSRF | Edit ticket fields; customers only while the ticket is `open` |
| DELETE | `/:id` | Owner, CSRF | Delete ticket + comments + activity; customers only when `open`, unassigned, and without admin replies; admins unrestricted |
| GET | `/:id/comments` | Owner | List comments chronologically |
| POST | `/:id/comments` | Owner, CSRF | Add a comment; triggers a reply email to the other party |

### Dashboard — `/api/dashboard` (`routes/dashboard.routes.js`)

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/customer` | Customer | Own ticket counts by status + 5 most recent tickets |
| GET | `/admin` | Admin | All-ticket counts, status/priority distributions, recent tickets, latest comments |

### Admin — `/api/admin` (`routes/admin.routes.js`)

The whole router is wrapped in `authenticate` + `authorize('admin')`.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/tickets` | Admin | List all tickets with search, category, status, priority, assignee, date-range filters and pagination |
| GET | `/tickets/export` | Admin | Download filtered tickets as CSV (capped at 5,000 rows; spreadsheet formula-injection guarded) |
| PATCH | `/tickets/:id/status` | Admin, CSRF | Update status; logs activity and emails the customer |
| PATCH | `/tickets/:id/priority` | Admin, CSRF | Update priority; logs activity |
| PATCH | `/tickets/:id/assign` | Admin, CSRF | Assign/unassign to an active admin; logs activity |
| GET | `/admins` | Admin | Active admins (for the assignment dropdown) |
| GET | `/users` | Admin | List users with ticket counts, search, role/status filters, pagination |
| PATCH | `/users/:id/status` | Admin, CSRF | Activate/deactivate a user (self-deactivation prevented) |
| GET | `/settings/email` | Admin | SMTP & notification settings (password never returned) |
| PATCH | `/settings/email` | Admin, CSRF | Save SMTP & notification settings (password stored encrypted) |
| POST | `/settings/email/test` | Admin, CSRF | Send a test email to verify SMTP credentials |
