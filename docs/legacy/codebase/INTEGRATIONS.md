---
last_mapped_commit: f79825d8e3955f7f65cf46ddf0dcbf1322953c1d
last_mapped_at: 2026-10-02
---
# External Integrations

**Analysis Date:** 2026-10-02

## APIs & External Services

**Geolocation:**
- ip-api.com — Optional geo-lookup for logging player rough location (city, region, country, ISP)
  - Client: None (server-side only)
  - Invoked by: `server/geo.mjs` via `locate(ip)` function
  - Disable with: `npm run mp-server -- --no-geo`
  - Rate limit: One lookup per unique public IP (cached)
  - Data flow: Logged to console and terminal memory line; never persisted to disk

**Room List / Health Check:**
- Internal endpoints (no external service)
  - `GET /rooms` — Returns JSON list of game modes and active rooms (used by room picker at `src/mp/rooms.js`)
  - `GET /health` — Returns server stats: room count, player count, uptime (monitoring endpoint)

## Data Storage

**Game State:**
- In-memory only
  - Location: `server/server.mjs` — rooms Map, players Map, per-room state
  - Scope: Per-room (mode, seed, bots, match score, player stats, quest state)
  - Persistence: None — state lost on server restart
  - Architecture: Server is the single authority; clients only report their plane position and fire events

**Player Settings (Client-side):**
- Browser LocalStorage
  - Location: Accessed via `src/core/settings.js`
  - Keys: volume, muted, mouseSteering, invertPitch, difficulty, aceHunt, freakyMode, timeOfDay, showReferencePanels, callsign (remembered username)
  - Sync: Changes persisted immediately by UI layer (`src/ui/hud.js` and similar)
  - Scope: Per-browser, per-origin (no cloud sync)

**Session State:**
- No persistent database
  - Callsigns: Randomly generated (e.g., "Ghost Hornet") or set by user via settings; no profile/account system
  - Player ID: Assigned per connection by server; discarded on disconnect
  - Room data: Lives only in server RAM; players rejoin as new connections

## Authentication & Identity

**Auth Provider:**
- None — No formal authentication
- Implementation: 
  - Callsigns are ephemeral (per-session, randomly generated or user-typed)
  - No login required; players identified by WebSocket connection ID
  - Server validates protocol version on JOIN (protocol.js), rejects mismatches
  - No password, JWT, OAuth, or third-party identity

## Server Hosting & Transport

**HTTP/WebSocket Protocol:**
- Port: Default 8787 (configurable with `--port`)
- Host binding: Default `127.0.0.1` (local only); set to `0.0.0.0` for network access
- HTTPS/WSS: Optional self-signed certificate (via `--tls` flag or provided cert + key)
  - Certificate generation: `server/cert.mjs` uses `selfsigned` package
  - Use case: Testing HTTPS locally or behind reverse proxy (Cloudflare, nginx)

**Game Content Delivery:**
- HTTP file serving
  - Files served: `index.html`, `style.css`, `three.module.min.js`, `src/**/*.js`
  - Restrictions: Whitelist in `server/server.mjs` prevents access to `.git`, `server/`, `node_modules`, `docs`
  - Cache headers: `Cache-Control: no-cache` (always fresh)

**WebSocket Connection:**
- Endpoint: Same port as HTTP (co-hosted)
- Origin verification: Configurable `--origins` flag; defaults to any origin from the same host
- Max payload: `LIMITS.maxMsgBytes` (from `src/net/protocol.js`)
- Message format: Binary encoded (see `src/net/protocol.js` — `encode()` and `decode()`)

## Proxy & Networking

**Reverse Proxy Support:**
- Trust Proxy Mode: `--trust-proxy` flag
  - Effect: Log player's real IP from `X-Forwarded-For` header instead of proxy's IP
  - Use case: Behind Cloudflare, nginx, or other reverse proxy
  - Without flag: Logs proxy IP; geolocation applies to proxy location, not player

**CORS:**
- Access-Control-Allow-Origin: `*` (for `/rooms` and `/health` endpoints)
- WebSocket: Verifies client origin against `allowedOrigins` list or same-host rule

## Monitoring & Observability

**Server Logging:**
- Console output (terminal)
  - Gameplay events: JOIN, LEAVE, FIRE, DOWN (deaths)
  - Colored output (optional): Kill messages (`☠`), boss events (`@`), quests (`☣`)
  - Redirect to file: `npm run mp-server > server.log 2>&1`
  - Format: Timestamp (via `Date.now()`), callsign, ID, room, team (if applicable), IP, location (if --no-geo not set)

**Dashboard (Interactive Terminal):**
- Memory line: RSS, heap, external buffers, room/player/uptime stats
  - Toggle with `D` key in server terminal
  - Memory warning: Yellow at 75% heap, red at 90%
  - Disable with: `--no-mem` flag

**Network & Tick Metrics:**
- Traffic: Bytes/messages in/out, sparkline graph
- Tick time: Per-frame latency (budget: 50 ms at 20 Hz); yellow/red if overload
- Data source: `server/dashboard.mjs` — redrawn twice per second

## Environment Configuration

**Server Environment Variables:**
- `PORT` — Server port (default 8787)
- `HOST` — Bind address (default 127.0.0.1)
- Command-line options override env vars; all options documented in `server-hosting-quick-start.md`

**Client Environment:**
- No env vars — All configuration via query parameters (`?mp=mode&room=name&name=Callsign`)
- Optional: `?seed=N` for deterministic random (debug only)
- Optional: `?autostart` to skip start menu

## Webhooks & Callbacks

**Incoming:**
- None

**Outgoing:**
- None

## Third-Party Fonts

**Google Fonts:**
- Loaded via `<link>` tags in `index.html` (non-blocking, deferred to print media, fallback to `<noscript>`)
- Fonts: "Share Tech Mono" (monospace, HUD text), "Orbitron" weights 700 & 900 (display titles)
- Purpose: Terminal/sci-fi aesthetic for game UI

## Deployment Targets

**Supported Platforms:**
- Linux (tested on Raspberry Pi 5)
- macOS (Intel and Apple Silicon)
- Windows (via Node.js)
- Docker-ready (no special setup required, just Node.js)

**Quick Deploy:**
- No secrets to manage (no API keys, no .env files)
- Only config: CLI flags or env vars for port/host
- Scale: Single process (no clustering; horizontal scaling via multiple server instances on different ports)

---

*Integration audit: 2026-10-02*
