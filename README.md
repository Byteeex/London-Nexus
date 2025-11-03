# Smart City Web Application

Full-stack demo that showcases a Smart City experience. The project combines a Node.js/Express API, a MySQL database for user accounts and uploads, and a polished React (Vite) frontend that consumes real public datasets (jobs, tourism, universities, business points of interest, and business news).

## Repository layout
- `backend/` - Express API, authentication, file uploads, SQL scripts, environment template.
- `smartcity-ui/` - Vite + React 18 single-page app built with Material UI and Framer Motion.
- `smartcity_*.puml` - PlantUML diagrams that document classes, entities, and use cases.

## Prerequisites
- Node.js 18 or newer, npm, and Git.
- MySQL 8.x (or MariaDB 10.5+) running locally or reachable from the backend.
- Internet access for the third-party APIs queried by the backend.
- Optional: PlantUML CLI or any online viewer if you want to render the UML diagrams.

## Quick start
Follow the sections below in order. Commands are shown for PowerShell on Windows.

### 1. Prepare MySQL
1. Start MySQL (WAMP/XAMPP, Docker, or native service).
2. Create the database and tables:
   ```powershell
   cd backend/sql
   mysql -u root -p < schema.sql
   mysql -u root -p smartcity < migrations/001_add_avatar_url.sql
   mysql -u root -p smartcity < migrations/002_create_images.sql
   ```
   Importing via phpMyAdmin works too. The migrations are idempotent, so running them after the schema is safe and keeps older databases in sync.
3. (Optional) Seed an admin account by inserting a bcrypt hash (see the comments inside `schema.sql`).

### 2. Configure the backend
1. Copy the example environment file:
   ```powershell
   cd ..  # still inside backend
   copy .env.example .env
   ```
2. Edit `.env` and set:
   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME` to match MySQL.
   - `JWT_SECRET` to a long random string.
   - Optional keys:
     - `OPENTRIPMAP_API_KEY` for richer tourism and business POI results.
     - `GUARDIAN_API_KEY` for Guardian business news (RSS fallback is used otherwise).
3. Install dependencies and boot the API:
   ```powershell
   npm install
   npm start
   ```
4. Verify the server: browse to `http://localhost:3001/api/health` or run
   ```powershell
   Invoke-WebRequest http://localhost:3001/api/health | Select-Object -ExpandProperty Content
   ```
   Expected response: `{"status":"ok"}`.

### 3. Run the React frontend
1. (Optional) Create `.env` if you want to override the API base URL:
   ```powershell
   cd ../smartcity-ui
   New-Item -Path .env -ItemType File -Force | Out-Null
   Add-Content -Path .env -Value "VITE_API_BASE=http://localhost:3001"
   ```
   Without `.env` the frontend already defaults to `http://localhost:3001`.
2. Install dependencies and start Vite:
   ```powershell
   npm install
   npm run dev
   ```
3. Open the URL printed by Vite (typically `http://localhost:5173`). Sign up or log in, then explore Jobs, Tourism, Student, Business, Admin, and Uploads pages.
4. Production-style preview: `npm run build` followed by `npm run preview`.

## Backend highlights
- REST API that aggregates jobs (Remotive + The Muse), tourism POIs (OpenTripMap or OpenStreetMap), university data (Hipolabs), business POIs, and business news (Guardian or RSS).
- Object-oriented transit module exposing tube, bus, and bike-share status/arrivals via `/api/transit`.
- JWT-based authentication with signup, login, session validation, avatar URL update, and file uploads.
- Multer-powered uploads saved to `backend/uploads` with metadata in MySQL.
- Rate limiting, request logging, permissive CORS for local development, and environment-driven configuration.

See `backend/README.md` for endpoint documentation and deeper implementation details.

## Frontend highlights
- Material UI dashboard with navigation drawer, theme toggle, responsive layout, and animated transitions.
- Interactive mobility map (`/transport`) powered by Leaflet that combines transit stops with hospitality and business overlays.
- Auth-aware routes talking to the backend through a configurable API base.
- Rich pages for Jobs, Tourism, Student, Business, Admin, and Uploads.
- Modern Vite tooling with hot module reload, production builds, and preview server.

See `smartcity-ui/README.md` for component structure, styling notes, and extension ideas.

## Troubleshooting
- **MySQL connection errors**: verify credentials in `backend/.env`, ensure the MySQL service is running, and test with `mysql -u root -p -e "SHOW DATABASES"`.
- **CORS or network failures**: confirm both servers run, ensure `VITE_API_BASE` matches the backend URL, and restart the frontend after editing `.env`.
- **Empty datasets**: public APIs enforce rate limits. Wait a minute or try a different query.
- **Uploads rejected**: check that `backend/uploads/avatars` and `backend/uploads/images` exist and are writable (they are created automatically on server start).
- **Guardian or OpenTripMap results missing**: add the relevant API key to `.env` and restart the backend.

## Next steps
- Review the UML diagrams to understand the architecture (`smartcity_class.puml`, `smartcity_er.puml`, `smartcity_usecase.puml`).
- Extend the backend with additional providers or scheduled jobs.
- Harden production deployments with HTTPS, managed secrets, object storage (S3/Azure Blob) for uploads, and real logging/monitoring.
