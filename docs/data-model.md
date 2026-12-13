# Data Model

MongoDB via Mongoose 8. Six collections, defined in `server/src/models/`. All schemas use `timestamps: true` (`createdAt`/`updatedAt`) except `Counter`. Sensitive fields are marked `select: false` so they are excluded from query results unless explicitly selected (`.select('+field')`).

## `User` (`models/User.js`)

| Field | Type | Constraints |
| --- | --- | --- |
| `name` | String | required, trim, 2–100 chars |
| `email` | String | required, **unique**, lowercase, trim, max 150 |
| `password` | String | required, `select: false` (bcrypt hash, cost 12) |
| `role` | String | enum `customer` \| `admin`, default `customer` |
| `isActive` | Boolean | default `true` |
| `emailVerified` | Boolean | default `false` |
| `emailVerificationTokenHash` | String | `select: false`, default `null` |
| `emailVerificationExpires` | Date | `select: false`, default `null` |
| `passwordResetTokenHash` | String | `select: false`, default `null` |
| `passwordResetExpires` | Date | `select: false`, default `null` |

Indexes: `email` (unique, from `unique: true`) and `{ role: 1 }`.

`toSafeObject()` returns the API-safe projection — `id`, `name`, `email`, `role`, `isActive`, `emailVerified`, `createdAt`, `updatedAt` — never any password hash or token field.

## `Ticket` (`models/Ticket.js`)

| Field | Type | Constraints |
| --- | --- | --- |
| `ticketNumber` | String | required, **unique**, trim — generated `SD-YYYY-NNNN` (see below) |
| `title` | String | required, trim, 5–150 chars |
| `description` | String | required, trim, 10–3000 chars |
| `category` | String | enum: `Technical Support`, `Billing`, `Account Issues`, `General Inquiry`, `Other` |
| `priority` | String | enum `low` \| `medium` \| `high`, default `medium` |
| `status` | String | enum `open` \| `in_progress` \| `resolved` \| `closed`, default `open` |
| `customer` | ObjectId → `User` | required |
| `assignedTo` | ObjectId → `User` | default `null` (`null` = unassigned) |

Indexes: `ticketNumber` (unique), `{ customer: 1, createdAt: -1 }`, `{ status: 1 }`, `{ priority: 1 }`, `{ createdAt: -1 }`, `{ assignedTo: 1 }`. Enum constants are exported from the model (`TICKET_CATEGORIES`, `TICKET_PRIORITIES`, `TICKET_STATUSES`) and reused by the Zod validators so schema and validation can't drift.

### Ticket number generation

`utils/generateTicketNumber.js` atomically increments a `Counter` document keyed `ticket-<year>` (`$inc` + `upsert`), then formats `SD-<year>-<seq padded to 4>`. The atomic increment makes numbers collision-safe under concurrency; the unique index on `ticketNumber` is the backstop.

## `Comment` (`models/Comment.js`)

| Field | Type | Constraints |
| --- | --- | --- |
| `ticket` | ObjectId → `Ticket` | required |
| `author` | ObjectId → `User` | required |
| `message` | String | required, trim, 1–2000 chars |

Index: `{ ticket: 1, createdAt: 1 }` (chronological thread reads).

## `ActivityLog` (`models/ActivityLog.js`)

| Field | Type | Constraints |
| --- | --- | --- |
| `ticket` | ObjectId → `Ticket` | required |
| `actor` | ObjectId → `User` | required |
| `action` | String | enum: `created`, `updated`, `status_changed`, `priority_changed`, `assigned`, `unassigned`, `comment_added` |
| `details` | String | required, trim, max 300 chars |

Index: `{ ticket: 1, createdAt: 1 }`.

## `Counter` (`models/Counter.js`)

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | String | required (e.g. `ticket-2026`) |
| `seq` | Number | default `0` |

No timestamps — a minimal atomic-sequence store for ticket numbers.

## `EmailSettings` (`models/EmailSettings.js`)

Singleton document with fixed `_id: "default"` holding the SMTP configuration administered at `/admin/settings`.

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | String | default `'default'` |
| `enabled` | Boolean | default `false` |
| `smtpHost` | String | trim, default `''` |
| `smtpPort` | Number | default `587` |
| `smtpSecure` | Boolean | default `false` |
| `smtpUser` | String | trim, default `''` |
| `smtpPasswordEncrypted` | String | `select: false`, default `''` — AES-256-GCM ciphertext (`iv:tag:data` hex) |
| `fromName` | String | trim, default `'SupportDesk'` |
| `fromEmail` | String | trim, lowercase, default `''` |
| `appBaseUrl` | String | trim, default `'http://localhost:5173'` (base for links in emails) |
| `notifications.emailVerification` | Boolean | default `true` |
| `notifications.ticketCreated` | Boolean | default `true` |
| `notifications.ticketReply` | Boolean | default `true` |
| `notifications.ticketStatusChanged` | Boolean | default `true` |

`toSafeObject()` exposes the settings with `hasPassword: Boolean(...)` instead of the ciphertext — the plaintext password is write-only through the API.

## Relationships

- `User` 1—N `Ticket` as `customer`; `User` 1—N `Ticket` as `assignedTo` (admins, nullable).
- `Ticket` 1—N `Comment`, 1—N `ActivityLog` (both cascade-deleted with the ticket).
- `EmailSettings` and `Counter` are standalone singletons.

See [`architecture.md`](architecture.md) for how services use these models, and [`security.md`](security.md) for how the `select: false` fields and secret encryption are handled.
