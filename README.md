# MetroPulse — Local Offline City Traffic & Map Simulation App

A privacy-first, offline-ready city traffic management and simulation platform for the fictional city of **Metroville**, architected as **three separate services**:

1. **Simulation Engine Microservice (`simulation-service/`, port `4100`)**:
   - Owns the Metroville road-network graph, signalized intersections, vehicle agents, Greenshields-style speed/density physics, road incidents, scenarios (`normal`, `rush_hour`, `incident`, `free_flow`), and simulated telemetry pings.
2. **Webapp Backend API (`backend/`, port `4000`)**:
   - Standalone Express REST API managing PostgreSQL / in-memory fallback persistence, anonymous crowd telemetry hashing, and orchestration/proxying to `simulation-service`. Does **not** serve frontend static files.
3. **Webapp Frontend (`frontend/`, port `5173`)**:
   - Standalone React + Vite application rendering the interactive SVG city map, live moving vehicles, traffic signal phases, incident markers, simulation controls, and anonymous ping submission form.

- **Red**: Heavy traffic / jammed (`<= 18 km/h` or `< 35%` of speed limit)
- **Yellow**: Moving traffic (`18–38 km/h` or `35%–70%` of speed limit)
- **Green**: Clear / free flow (`> 38 km/h` or `>= 70%` of speed limit)

> **Note:** All city names, road segments, telemetry pings, database credentials, and environment secrets in this repository are **100% fake/mock** for local development.

## Quick Start (3 Separate Services, Local & Offline)

### 1. Start the Simulation Engine Microservice (`:4100`)

```bash
cd simulation-service
npm install
npm start
```

### 2. Start the Webapp Backend API (`:4000`)

```bash
cd backend
npm install
npm start
```

> If PostgreSQL (`docker compose up -d postgres`) is not running locally, the backend automatically falls back to an in-memory mock store with the same Metroville seed data.

### 3. Start the Webapp Frontend (`:5173`)

```bash
cd frontend
npm install
npm start
```

Open `http://127.0.0.1:5173` in your browser. For standalone preview/build without Vite's dev proxy, copy `frontend/.env.example` to `frontend/.env` (`VITE_API_BASE_URL=http://127.0.0.1:4000`).

## Running Tests

From each service directory:

```bash
cd simulation-service && npm test
cd backend && npm test
cd frontend && npm test
```

## License

MIT — see [LICENSE](./LICENSE).
