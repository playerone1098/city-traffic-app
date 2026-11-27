# MetroPulse — Local Offline City Traffic Management App

A privacy-first, offline-ready city traffic management web application for the fictional city of **Metroville**. Users submit **anonymous** traffic pings (no accounts, no PII, no IP logging), and the city map updates in real time:

- **Red**: Heavy traffic / jammed (`<= 18 km/h` or `< 35%` of speed limit)
- **Yellow**: Moving traffic (`18–38 km/h` or `35%–70%` of speed limit)
- **Green**: Clear / free flow (`> 38 km/h` or `>= 70%` of speed limit)

> **Note:** All city names, road segments, telemetry pings, database credentials, and environment secrets in this repository are **100% fake/mock** for local development.

## Tech Stack

- **Frontend**: React + Vite (offline SVG city grid map, zero external CDNs or map tile servers)
- **Backend**: Node.js + Express (`pg` PostgreSQL driver + automatic local in-memory mock fallback if Postgres is not running)
- **Database**: PostgreSQL (`database/schema.sql`, `database/seed.sql`, `docker-compose.yml`)

## Quick Start (Local, No Internet Required)

### 1. Optional: Start Local PostgreSQL
If you have Docker or a local PostgreSQL instance:

```bash
docker compose up -d
```

Or load the SQL files manually into your local PostgreSQL database:
- `database/schema.sql`
- `database/seed.sql`

> If PostgreSQL is not running locally, the backend automatically falls back to an in-memory mock store with the exact same Metroville seed data so you can still test the full app offline.

### 2. Start the Backend

```bash
cd backend
npm install
npm start
```

The API runs on `http://localhost:4000`.

### 3. Build & Run the Frontend

To run the Vite dev server:
```bash
cd frontend
npm install
npm run dev
```

Or build the frontend once (`npm run build` inside `frontend/`) and let the Express backend serve it directly at `http://localhost:4000` with zero internet required.

## License

MIT — see [LICENSE](./LICENSE).
