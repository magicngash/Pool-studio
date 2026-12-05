# Technical Architecture — CueMaster Lite

## 1. System Overview
CueMaster Lite uses a single-process Node.js HTTP server (`server.ts` + `src/server/app.ts`) serving both the REST/SSE API and the React + TypeScript frontend (`src/`).

- **Host Binding**: Listens on `0.0.0.0:3000` so both `http://localhost:3000` (laptop/HDMI) and `http://<LAN-IP>:3000` (Smart TV on Wi-Fi) reach the same server instance.
- **Zero Cloud Dependencies**: No external databases, auth providers, or third-party APIs are used.

## 2. Shared Domain Engine (`src/shared/tournament.ts`)
Both server and client import pure, deterministic functions from `src/shared/tournament.ts`:
- `createTournament(name, players, scoring)`: Validates 32 unique players and scoring rules, generates 31 linked `Match` objects (`R1-M1` through `R5-M1`) with explicit `sourceMatch1Id`, `sourceMatch2Id`, `nextMatchId`, `nextSlot`, and `table` allocations.
- `validateMatchScores(scoring, score1, score2, finalize)`: Enforces mode-specific limits and blocks ties or incomplete scores when finalizing.
- `applyMatchUpdate(state, input)`: Handles `start`, `score`, `complete`, and `reopen` actions. On winner change or reopen, `resetDownstreamFrom()` clears the stale player slot and resets dependent downstream matches recursively.
- `reconcileBracket(state)`: Guarantees bracket consistency across all 5 rounds and ensures `champion` always equals the completed Final winner (or `null`).

## 3. Persistence Layer
- **Storage File**: `data/tournament.json` (configurable via `CUEMASTER_DATA_FILE`).
- **Atomic Writes**: Every state mutation writes to `data/tournament.json.tmp` and renames to `data/tournament.json` to prevent partial-write corruption on unexpected power loss.
- **Startup Recovery**: On server startup, `loadTournamentFromDisk()` reads `data/tournament.json` and runs `reconcileBracket()` before accepting connections.

## 4. Real-Time Live Updates (SSE)
- Endpoint: `GET /api/events`
- Sends an initial `event: state` JSON payload on connection, broadcasts immediately on every `POST /api/tournament`, `PATCH /api/tournament/matches/:matchId`, `POST /api/tournament/restore`, or `POST /api/tournament/reset`, and sends `: keepalive` comments every 15 seconds.
- Client hook `useTournamentStream()` (`src/api/client.ts`) automatically reconnects with backoff if Wi-Fi drops temporarily and displays connection state on both dashboards.

## 5. HTTP API Endpoints
- `GET /api/health` — Server readiness check.
- `GET /api/network` — Returns detected LAN IPv4 addresses, `/tv` URLs, and `dataFilePath`.
- `GET /api/tournament` — Returns current tournament state (`{ tournament }`).
- `POST /api/tournament` — Creates and persists a new 32-player tournament.
- `PATCH /api/tournament/matches/:matchId` — Starts, updates live score, completes, corrects, or reopens a match.
- `POST /api/tournament/reset` — Clears active tournament (requires `{ confirm: true }`).
- `GET /api/tournament/backup` — Downloads a timestamped JSON backup file.
- `POST /api/tournament/restore` — Validates and restores a tournament from JSON backup.
