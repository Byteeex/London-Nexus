# Smart City Backend (Node/Express)

Opinionated Express API that powers the Smart City React frontend. It aggregates public datasets (jobs, tourism, universities, business POIs, business news) and now includes a simulated transit network composed with reusable OOP services. The backend also exposes authentication with JWT and supports avatar/image uploads stored on disk with metadata in MySQL.

## Requirements
- Node.js 18+ and npm.
- MySQL 8.x (or MariaDB 10.5+) with a database the API can access.
- Optional API keys:
  - [OpenTripMap](https://opentripmap.com/) for richer tourism and business POIs.
  - [Guardian Open Platform](https://open-platform.theguardian.com/) for business news headlines.

## Setup

### 1. Install dependencies
```powershell
cd backend
npm install
```

### 2. Configure environment variables
```powershell
copy .env.example .env
```
Edit `.env` to match your environment:

| Variable | Description |
|----------|-------------|
| `PORT` | HTTP port (defaults to `3001`). |
| `DB_HOST`, `DB_PORT` | MySQL host/port (defaults `127.0.0.1:3306`). |
| `DB_USER`, `DB_PASS`, `DB_NAME` | Credentials and database name (default `smartcity`). |
| `JWT_SECRET` | Long random string used to sign JWT access tokens. |
| `OPENTRIPMAP_API_KEY` | Optional key for extended tourism/business POI data. |
| `GUARDIAN_API_KEY` | Optional key for Guardian business headlines (RSS fallback is used if blank). |

Environment changes require restarting the server.

### 3. Bootstrap the database
Run the schema and migrations against your MySQL server:

```powershell
cd sql
mysql -u root -p < schema.sql
mysql -u root -p smartcity < migrations/001_add_avatar_url.sql
mysql -u root -p smartcity < migrations/002_create_images.sql
```

Notes:
- Use `phpMyAdmin` or another GUI if you prefer to import files manually.
- Migrations are idempotent; they ensure existing databases gain the latest columns. New databases created from `schema.sql` already contain them.
- To seed an administrator, insert a row into `users` with a bcrypt hash (see `schema.sql` comments for an example).

### 4. Start the API
```powershell
cd ..
npm start
```

Check the health endpoint to confirm the server is ready:

```powershell
Invoke-WebRequest http://localhost:3001/api/health | Select-Object -ExpandProperty Content
```

Expected response:
```json
{"status":"ok"}
```

Uploaded files are stored under `uploads/avatars` and `uploads/images`, which are created automatically on startup.

## Database assets
- `sql/schema.sql` - Core schema (database, `users` table, optional admin seed comment).
- `sql/migrations/001_add_avatar_url.sql` - Adds nullable `avatar_url` to `users`.
- `sql/migrations/002_create_images.sql` - Creates `images` table (foreign key to `users`).

Run the migrations whenever schema changes ship; the scripts only add missing structures.

## API reference

### Public data endpoints
| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | `/api/health` | Liveness probe. | None |
| GET | `/api/jobs/search?q=term` | Aggregated roles from Remotive & The Muse. | None |
| GET | `/api/tourism/search?q=restaurants&near=London&type=restaurant` | Tourism POIs via OpenTripMap or OSM. | None |
| GET | `/api/student/search?q=university&near=Berlin&type=university` | University/library/school search. | None |
| GET | `/api/business/search?q=office&near=London&type=centre` | Business POIs (OpenTripMap or OSM). | None |
| GET | `/api/transit` | List supported transit modes with live status summaries. | None |
| GET | `/api/transit/search?q=waterloo` | Search transit stops across tube, bus, and bike-share. | None |
| GET | `/api/transit/:mode/stops` | Retrieve stop metadata for a mode (`tube`, `bus`, `bike-share`). | None |
| GET | `/api/transit/:mode/stops/:stopId/arrivals?limit=3` | Upcoming departures or redistribution cycles for a stop. | None |
| GET | `/api/news/business?q=London` | Guardian business headlines or RSS fallback. | None |

### Transit module (OOP example)
- `services/transit/TransitService.js` defines the abstract behaviour for transport providers (stop discovery, status, arrival prediction).
- `TubeService`, `BusService`, and `BikeShareService` specialise that contract with London-specific data sets and scheduling heuristics.
- `TransitHub` coordinates registered services, powers `/api/transit` endpoints, and supports future providers via simple registration.

### Authentication & profile
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/signup` | Register user (`name`, `email`, `password`). Password stored as bcrypt hash. |
| POST | `/api/auth/login` | Authenticate and receive JWT + user payload. |
| GET | `/api/auth/me` | Return authenticated user info. Requires `Authorization: Bearer <token>`. |
| PUT | `/api/users/me/avatar-url` | Persist avatar URL string. Requires auth. |
| POST | `/api/users/me/avatar` | Upload avatar file (field `avatar`). Requires auth. |

### Uploads
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/uploads` | Upload general image (field `file`, optional `title`). Requires auth. |
| GET | `/api/uploads/mine?limit=20` | List current user's uploads ordered by creation date. Requires auth. |

Responses follow a consistent `{ data, error }` pattern. Errors are returned as `{ error: "message" }` with an appropriate HTTP status.

## Development tips
- Set temporary environment variables in PowerShell with `$env:VAR = "value"` before `npm start`.
- Use `node --watch server.js` or install `nodemon` locally if you prefer auto-restarts (not bundled by default).
- Attach a MySQL client such as MySQL Workbench while developing to inspect tables and run ad-hoc queries.

## Troubleshooting
- **ECONNREFUSED / ER_ACCESS_DENIED_ERROR**: confirm MySQL credentials, ensure the user has privileges on `DB_NAME`, and verify the host allows TCP connections.
- **Third-party API limits**: free datasets throttle requests. Cached responses are not persisted, so repeated searches may briefly fail with HTTP 429.
- **Uploads failing**: check the log output for Multer validation errors (size > 10 MB, unsupported mimetype, etc.) and ensure the process can write to `uploads/`.
- **Invalid JWT**: tokens expire after one hour. Call `POST /api/auth/login` again to obtain a new token.

When in doubt, enable verbose logging or add temporary `console.log` statements in `server.js` to inspect request flow.
