# Setup & Deployment

## Prerequisites

- **Node.js** 18+ (developed and verified against v24)
- **npm** 9+
- **MongoDB** 7.x running locally, or a MongoDB Atlas connection URI

## Install

```bash
cd server && npm install
cd ../client && npm install
cd ..   # root: convenience scripts only (dev:server, dev:client, test, …)
```

## Environment Variables

Copy the examples and fill in your values. Never commit a real `.env`.

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### Server (`server/.env` → `server/src/config/env.js`)

`env.js` loads `server/.env` explicitly (resolved relative to the config file), fails fast if required variables are missing, and enforces a ≥32-character `JWT_SECRET` in production.

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | API listen port |
| `NODE_ENV` | No | `development` | `production` enables secure cookies, 500 masking, and the JWT length rule; `test` relaxes required vars |
| `MONGODB_URI` | **Yes** (except test) | `mongodb://127.0.0.1:27017/supportdesk` | Throws at startup if unset outside tests |
| `MONGODB_TEST_URI` | No | `mongodb://127.0.0.1:27017/supportdesk_test` | Isolated database used by the test suites |
| `JWT_SECRET` | **Yes** | _(test-only fallback string)_ | Signs session tokens; ≥32 chars enforced in production |
| `JWT_EXPIRES_IN` | No | `1d` | Session token lifetime |
| `CLIENT_URL` | No | `http://localhost:5173` | Comma-separated CORS origin allowlist |
| `COOKIE_SAME_SITE` | No | `lax` | `lax` for same-origin; `none` for separate-domain HTTPS deploys (requires HTTPS) |
| `EMAIL_ENCRYPTION_KEY` | No | _(falls back to `JWT_SECRET`)_ | Key material for encrypting SMTP passwords at rest; set a separate value in production |
| `ADMIN_NAME` | No | `SupportDesk Admin` | Used by `seed:admin` |
| `ADMIN_EMAIL` | Seed only | — | Required to run `seed:admin`; the script exits with an error if unset |
| `ADMIN_PASSWORD` | Seed only | — | Min 8 chars, enforced by the seed script |

### Client (`client/.env`)

| Variable | Default | Notes |
| --- | --- | --- |
| `VITE_API_URL` | `/api` | Leave as `/api` in development — the Vite proxy forwards to the API so cookies/CSRF work same-origin. For a separate API domain, set the full URL, e.g. `https://api.example.com/api` |

## Start MongoDB

If MongoDB runs as a Windows/Linux service, just make sure it is started. Otherwise run `mongod` manually against a local data folder — Windows PowerShell example:

```powershell
New-Item -ItemType Directory -Force -Path .\.data\db | Out-Null
& "C:\Program Files\MongoDB\Server\7.0\bin\mongod.exe" --dbpath .\.data\db --bind_ip 127.0.0.1 --port 27017
```

(The `.data/db` folder in the repo root is a git-ignored scratch location for exactly this.)

## Seed the Administrator

Public registration always creates a `customer`, so the first admin comes from the seed script:

```bash
npm run seed:admin   # npm --prefix server run seed:admin
```

It reads `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `server/.env`, hashes the password with bcrypt (cost 12), and creates the account with `role: 'admin'`. It is idempotent: if the email already belongs to an admin it logs "already exists. Skipping."; if the email belongs to a non-admin it errors and tells you to pick a different `ADMIN_EMAIL`.

## Run in Development

Two terminals:

```bash
npm run dev:server   # Terminal 1 — API on http://localhost:5000 (node --watch, auto-restarts)
npm run dev:client   # Terminal 2 — Vite on http://localhost:5173
```

The Vite dev server (port 5173, `client/vite.config.js`) proxies `/api` to `http://localhost:5000`, so the frontend and API look same-origin and the cookie/CSRF flow works over plain HTTP. In development `NODE_ENV=development`, so session cookies are not `secure` — that is intentional for localhost.

## Production Deployment

### Single-origin (recommended)

Build the client and let Express serve it:

```bash
npm run build:client    # vite build → client/dist
npm run start:server    # NODE_ENV=production PORT=5000 …
```

`server/src/app.js` detects `client/dist` and serves it statically with an SPA fallback for all non-`/api` paths. One process, one origin — cookies stay `SameSite=Lax`, and no CORS exceptions are needed beyond the default.

### Cross-origin

Host the API and frontend on different origins:

- Set `CLIENT_URL` to a comma-separated allowlist of the frontend origins.
- Set `COOKIE_SAME_SITE=none` and serve everything over **HTTPS** (`secure` cookies are sent in production).
- Set `VITE_API_URL` to the full API base URL at client build time.
- The frontend caches the CSRF token in memory as a fallback when the cookie is not readable cross-origin (see [`architecture.md`](architecture.md)).

### Health & operations

- `GET /api/health` returns `200` with `database: "connected"` when MongoDB is reachable and `503`/`"degraded"` otherwise — suitable for uptime checks and load-balancer probes.
- The server shuts down gracefully on `SIGINT`/`SIGTERM`: it closes the HTTP server, disconnects Mongoose, then exits (`server/src/server.js`).
- Email delivery is configured at runtime by an admin under **Email Settings** (`/admin/settings`) — SMTP host/port/credentials, sender identity, and per-event notification toggles. No restart is needed after saving; use **Send Test Email** to verify credentials. See [`security.md`](security.md) for how the SMTP password is stored.

## Dependency Note

`zod` is on **4.6.7** (resolving GHSA-mrhx-c7xc-m3w5). The server pins `mongoose@8` (`mongodb@6`), which has remaining advisories fixed only in a major upgrade to `mongoose@9.x` — recommended before deploying against `mongodb+srv://` Atlas URIs. Full test status is in [`development.md`](development.md).
