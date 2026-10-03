# Phase 2: Live on the Pi - Pattern Map

**Mapped:** 2026-10-03
**Files analyzed:** 20 (new + modified)
**Analogs found:** 18 / 20

All analog paths below are git-tracked source on branch `multiplayer` (no `.gsd/` mirror paths).

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `server/server.mjs` (mod: noServer upgrade + caps, trust modes, IN-03, IN-02, `/` redirect to Pages (D-09), trimmed `/health`, `--bench`, `--tier`, `--bench-team-size`, `--max-per-ip`, `--max-clients`) | server/controller | request-response + event-driven | itself (`verifyClient` l.121-125, `uploadWorld` l.652-690, `tick`/`timedTick` l.693-720, CLI l.787-830) | exact (self) |
| `server/geo.mjs` (mod: `clientIp(req, mode)` loopback-only trust) | utility | transform | itself l.7-12 | exact (self) |
| `server/bench.mjs` (NEW: perf_hooks/proc/sysfs sampler → NDJSON) | service | streaming (1 Hz rows) | `server/memwatch.mjs` (interval sampler of `process.memoryUsage()` + stats callback) | role-match |
| `server/capacity.mjs` (NEW: frozen CAPACITY tier table) | config | — | `server/sim/botDirector.mjs` l.26-27 (`Object.freeze` table) / `src/net/protocol.js` `LIMITS` | role-match |
| `server/sim/botDirector.mjs` (mod: `{ teamSize }` option, tier cycling) | service | CRUD (bot slots) | itself l.33, l.81-91 | exact (self) |
| `server/deploy/vibepilot-mp.service` (mod: flags, hardening, StateDirectory, StartLimitIntervalSec=0, log limits) | config | — | itself | exact (self) |
| `server/deploy/update.sh` (mod: track master, fail on /health) | config/script | batch | itself | exact (self) |
| `server/deploy/cloudflared-config.yml` (NEW example) | config | — | none in repo; Pi guide Option A sample | no analog |
| `src/net/servers.js` (NEW: `PUBLIC_SERVER`) | config | — | `src/net/protocol.js` constants (`DEFAULT_MODE`, `LIMITS`) | role-match |
| `src/net/net.js` (mod: default server on Pages, shared `httpOrigin()`, `needsRoomPick`) | service (client) | request-response | itself l.16-38; `src/mp/worldManifest.js` l.59-63 (`httpOrigin`) | exact |
| `src/mp/rooms.js` (mod: cross-origin `/rooms`, path-preserving links) | component | request-response | itself l.21-28, l.79, l.100 | exact (self) |
| `src/mp/worldManifest.js` (mod: import `httpOrigin` from net.js instead of local) | service (client) | file-I/O (upload) | itself l.59-63 | exact (self) |
| `src/main.js` (mod: gated dynamic import) | entry | — | itself l.42 | exact (self) |
| `tests/swarm.mjs` (NEW, CAP-01) | test/tool | streaming (WS clients) | `tests/mp-server.mjs` l.1-50 (`client()`, `postWorld`, `report`) | role-match (strong) |
| `tests/sim-bench.mjs` (NEW, CAP-04) | test/bench | batch | `tests/mp-sim.mjs` l.1-40 (`hillyWorld`, `makeRoom`) + `tests/perf-bench.mjs` l.1-30 (CLI header, parseArgs) | role-match |
| `tests/fixtures/manifest-tdm-<seed>.json` (NEW) | fixture | — | `tests/fixtures/ace-trace.json` | exact (location/convention) |
| `scripts/capture-manifest.mjs` (NEW, Playwright) | script | request-response (intercept POST) | `tests/mp-browser.mjs` l.1-10 (in-process server + chromium launch) | role-match |
| `scripts/bench-report.mjs` (NEW) | script | transform (NDJSON → MD/JSON) | `scripts/check.mjs` (node: imports, ROOT, exit code) | partial |
| `tests/mp-server.mjs` (mod: tests for caps, trust modes, IN-03, IN-02, redirect) | test | request-response | itself | exact (self) |
| `tests/mp-browser.mjs` / `tests/browser-probes.mjs` (mod: no `/src/mp/` requests in SP; sub-path room links) | test | request-response | `tests/mp-browser.mjs` | exact (self) |
| `docs/multiplayer/capacity.md`, `docs/multiplayer/server-setup-raspberry-pi.md` | docs | — | existing `docs/multiplayer/*.md` | n/a |

## Pattern Assignments

### `server/server.mjs` — options, upgrade, caps

**Options signature to extend** (l.72-73) — add new options with defaults here (`maxPerIp`, `maxClients`, `bench`, `benchTeamSize`, `tier`, `clientUrl`), and change `trustProxy = false` to a mode (`null | 'cloudflare' | 'xff'`):
```js
export function startMpServer({ port = DEFAULT_PORT, host = '127.0.0.1', allowedOrigins = [], serveGame = true, tls = null, log = console.log, geo = false, trustProxy = false, fancy = false, match = MATCH,
    emptyRoomTtlMs = 30000 } = {}) {
```

**Code to replace** (l.121-125) — `verifyClient` moves into an `http.on('upgrade')` handler with `noServer: true` (use RESEARCH.md "Per-IP + global cap at upgrade" excerpt; keep the same origin expression verbatim):
```js
const wss = new WebSocketServer({
    server: http,
    maxPayload: LIMITS.maxMsgBytes,
    verifyClient: ({ origin, req }) => !allowedOrigins.length || allowedOrigins.includes(origin) || origin === `http://${req.headers.host}` || origin === `https://${req.headers.host}`,
});
wss.on('error', () => {});
```
Note `wss.on('connection', (ws, req) => { ... c.ip = clientIp(req, trustProxy); ... clients.add(c);` (l.725-729) is unchanged; the upgrade handler must `wss.emit('connection', ws, req)`.

**`/` redirect (D-09) — replace** l.99-104 (currently 302 to `/?mp=tdm` on the Pi). New behavior: `Location: <clientUrl>?mp` when `clientUrl` set; `serveGame` off in production.
**`/health` trim** l.106 — same one-line `res.writeHead(...).end(JSON.stringify(...))` style; return counts only unless loopback without `cf-connecting-ip`.

**Byte counting hook** (l.130) — add per-room `outBytes` here:
```js
const sendRaw = (c, msg) => { c.ws.send(msg); traffic.outBytes += msg.length; traffic.outMsgs++; };
```

**Tick timing hook** (l.720) — record into `createHistogram()` here; per-room slices go inside the `for (const room of rooms.values())` loop of `tick()` (l.695-718):
```js
const timedTick = () => { const t0 = performance.now(); tick(); const ms = performance.now() - t0; tickLoad.sum += ms; tickLoad.n++; tickLoad.max = Math.max(tickLoad.max, ms); };
```

**IN-03 fix site** (`uploadWorld`, l.652-690): reuse existing `finish(code, body, why, cut = true)` — call `finish(403, ..., true)` immediately when `!uploader`, *before* `req.on('data', ...)`. Add module-level `uploadsInFlight` counter checked at the top with a 503 + `Retry-After: 2` in the same `headers` object style:
```js
const finish = (code, body, why, cut = false) => {
    if (done) return;
    done = true; clearTimeout(timer); release(code === 200);
    if (why) log(paint('33', `⚠ world upload ${code}: ${why}`) + ...);
    res.writeHead(code, cut ? { ...headers, Connection: 'close' } : headers).end(JSON.stringify(body), () => { if (cut) req.destroy(); });
};
```
Caution: `timer` is declared after `finish`; an early-403 path must declare/handle `timer` before calling `finish` (TDZ).

**IN-02 fix site** (l.386-391): add `if (c.worldHash) return;` before `c.worldHash = m.h;`.

**Caps in `join()`** (l.157): copy reject style:
```js
if (rooms.size >= LIMITS.maxRooms) return reject(c, 'server full');
```
→ add server-wide humans cap from `CAPACITY[tier]` with the same `reject(c, 'server full')`.

**CLI** (l.787-822): add options to the `parseArgs({ options: {...} })` object (`'max-per-ip'`, `'max-clients'`, `bench`, `'bench-team-size'`, `tier`, `'client-url'`, `'trust-proxy'` becomes `type: 'string'`), validate like `port` (l.798-799: `console.error(...); process.exit(1);`), pass into `startMpServer({...})` at l.822; document each in the `USAGE` string (ends l.~785). `--bench-team-size` refused unless `--bench` set, same error style.

### `server/geo.mjs` — `clientIp`
**Current** (l.7-12):
```js
/** The client's IP: the socket's, or behind a reverse proxy / tunnel (trustProxy) the one it forwards. */
export function clientIp(req, trustProxy = false) {
    const forwarded = trustProxy && (req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim());
    const ip = forwarded || req.socket.remoteAddress || '?';
    return ip.startsWith('::ffff:') ? ip.slice(7) : ip; // IPv4 seen through an IPv6 socket
}
```
Replace with RESEARCH.md "Trusted client IP" excerpt; keep the one-line JSDoc + trailing `::ffff:` strip. `isPrivateIp` (l.14-19) shows the loopback test style (`a === 127`, `ip === '::1'`) to reuse.

### `server/bench.mjs` (NEW)
**Analog:** `server/memwatch.mjs`
- File header: multi-line `//` comment explaining output with a sample line (l.1-9).
- Factory export with options object + defaults and a `stats` callback, returning `{ ..., stop() }` (l.16-20):
```js
export function startMemWatch({ intervalMs = 2000, history = 60, stats = () => ({ rooms: 0, players: 0 }), out = process.stdout, panel = () => [] } = {}) {
    const live = !!out.isTTY;
    const samples = [];
    const started = Date.now();
```
- Sampling inside interval: `const m = process.memoryUsage(), s = stats();` (l.24).
Pattern for bench: `export function startBench({ file, intervalMs = 1000, stats, rooms } = {})` returning `{ recordTick(ms), recordRoom(key, ms, bytes), mark(step, phase), stop() }`; sysfs/`/proc` reads wrapped in try/catch returning `null` (project error convention: degrade, never throw). Wire from `startMpServer` like memwatch is wired from the CLI (server.mjs l.820-830).

### `server/capacity.mjs` (NEW)
**Analog:** `server/sim/botDirector.mjs` l.26-27 — JSDoc one-liner + `Object.freeze`:
```js
/** Tier of each team slot, strongest first: 1 ace, 2 average, 2 weak. */
export const BOT_SLOTS = Object.freeze(['hard', 'medium', 'medium', 'easy', 'easy']);
```
Export `CAPACITY = Object.freeze({ pi5: Object.freeze({...}), ... })` and a `DEFAULT_TIER`. Header comment cites `docs/multiplayer/capacity.md` as the source of numbers.

### `server/sim/botDirector.mjs`
**Sites:** l.33 `export function createBotDirector(sim, rng) {` → `(sim, rng, { teamSize = TEAM_SIZE } = {})`; l.85 `Math.min(TEAM_SIZE, TEAM_SIZE - ...)` → `teamSize`; l.89 `tierName: BOT_SLOTS[mine.length]` → `BOT_SLOTS[mine.length % BOT_SLOTS.length]`. Callers: server.mjs `startSim` (grep `createBotDirector`), `tests/mp-sim.mjs` `makeRoom` (l.~38).

### `server/deploy/vibepilot-mp.service` / `update.sh`
Keep existing header comment block style (l.1-5: guide pointer + install commands) and the `# ...` explanatory comment above non-obvious lines (e.g. l.15 on `HOST=127.0.0.1`). `ExecStart=/usr/bin/node server/server.mjs` gets the flags. `update.sh`: keep `set -euo pipefail`, `sudo -u vibepilot git -C "$APP" pull --ff-only`, final `curl -fsS http://127.0.0.1:8787/health` (already non-zero on failure under `set -e`); update comment "Pull the latest multiplayer branch" → master (D-07).

### `src/net/servers.js` (NEW) + `src/net/net.js`
**net.js current** (l.16-20, 38):
```js
const params = new URLSearchParams(location.search);
const sameHost = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/`;
const mpParam = params.get('mp');
const url = mpParam === null ? '' : /^wss?:\/\//.test(mpParam) ? mpParam : sameHost;
...
export const needsRoomPick = () => !!url && url === sameHost && !params.has('room');
```
Import `PUBLIC_SERVER` from `./servers.js` (same import line style as l.15). Fix stale header comment l.5 ("a bare ?mp means pvp" — `DEFAULT_MODE` is `'tdm'`). Move `httpOrigin()` here as a named export:
**From `src/mp/worldManifest.js` l.59-63:**
```js
/** The server's HTTP origin from net.url: ws → http, wss → https, path dropped. */
function httpOrigin() {
    const u = new URL(net.url, location.href);
    return `${u.protocol === 'wss:' ? 'https:' : u.protocol === 'ws:' ? 'http:' : u.protocol}//${u.host}`;
}
```
`servers.js`: single JSDoc'd `export const PUBLIC_SERVER = 'wss://mp.<domain>/';` — hostname only, never an IP.

### `src/mp/rooms.js`
**Sites:** l.21-28 `roomUrl` uses `new URL('/', location.href)` → build from `location.pathname`, keep `mp=<url>` when explicit; l.79 `fetch('/rooms', { cache: 'no-store' })` → `` fetch(`${httpOrigin()}/rooms`, ...) ``; l.100 `new URL('/?sp', location.href)` → page path without `mp`. Keep the existing try/catch "Cannot reach the server — retrying…" fallback (l.85-87) as the error pattern.

### `src/main.js`
**Site** l.42:
```js
import './mp/index.js'; // multiplayer branch: the only core edit; everything else registers via game/hooks.js (no-op without ?mp)
```
→ after the last static import: `if (new URLSearchParams(location.search).has('mp')) await import('./mp/index.js');` with an updated trailing comment.

### `tests/swarm.mjs` (NEW)
**Analog:** `tests/mp-server.mjs`
- Imports (l.3-6): `import { WebSocket } from 'ws';` + `{ LIMITS, MSG, PROTOCOL_VERSION, WORLD, decode, encode, ... } from '../src/net/protocol.js'` + `{ manifestHash } from '../src/net/hash.js'`.
- Client connect + HELLO (l.19-29) — add `{ origin }` to `new WebSocket(url, { origin })`:
```js
const ws = new WebSocket(url), inbox = [];
ws.on('message', raw => { const m = JSON.parse(raw); ... });
ws.on('open', () => ws.send(encode(MSG.HELLO, { v: PROTOCOL_VERSION, mode: 'skies', room: 'test', name: 'A', seed: 111, ...hello })));
```
- Manifest upload (l.42-43, `postWorld`):
```js
const postWorld = (http, room, token, body) => fetch(`${http}/world?room=${encodeURIComponent(room)}${token === undefined ? '' : `&token=${token}`}`,
    { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body }).then(...);
```
  Room key format is `tdm:<room>` (server `rooms` keys are `${mode}:${room}`, server.mjs l.74).
- STATE send (l.48 `report`): `c.ws.send(encode(MSG.STATE, { p: [x, y, z], q, s, hp }))`.
- CLI header comment + `parseArgs` from `tests/perf-bench.mjs` l.1-30 (option list documented in header, `node:util` parseArgs).
- Output: NDJSON rows; never print `--url` host (redact `<server>`).

### `tests/sim-bench.mjs` (NEW)
**Analog:** `tests/mp-sim.mjs` l.3-40 — imports (`mulberry32` from `../src/sim/rng.js`, `createRoomSim` from `../server/sim/roomSim.mjs`, `createBotDirector`), `hillyWorld()` (l.19-35) and `makeRoom(seed, humans)` (l.38+). Move `hillyWorld` to a shared helper (e.g. `tests/helpers/world.mjs`) and import in both. Print `os.cpus()[0].model`, `os.arch()`, `process.version` first, then results as JSON (project convention: probe results as JSON).

### `scripts/capture-manifest.mjs` (NEW)
**Analog:** `tests/mp-browser.mjs` l.3-10:
```js
import { chromium } from 'playwright-core';
import { startMpServer } from '../server/server.mjs';
const mp = await startMpServer({ port: PORT, log: () => {} });
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
```
Then `page.on('request', r => r.url().includes('/world') && r.method() === 'POST' && ...r.postData())`, write to `tests/fixtures/manifest-tdm-<seed>.json`.

### `scripts/bench-report.mjs` (NEW)
**Analog:** `scripts/check.mjs` — header comment (l.1-2), `node:fs/promises` + `node:path` imports, `const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));` (l.8), summary `console.log` then `process.exit(failures ? 1 : 0)`.

### `tests/mp-server.mjs` (extend)
Same file; reuse `check(name, ok, info)` (l.15), `client(hello, url)`, `postWorld`, `until`. New server instances for cap tests: `await startMpServer({ port: 0, log: () => {}, maxPerIp: 2, trustProxy: 'cloudflare' })` (pattern l.12). Spoofed headers: `new WebSocket(url, { headers: { 'cf-connecting-ip': '1.2.3.4' }, origin })`.

## Shared Patterns

### Test output
**Source:** `tests/mp-server.mjs` l.15
```js
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };
```
Apply to: all new test/probe code.

### Server logging
**Source:** server.mjs `paint` (l.~133) + `log(...)` injected option; warnings as `log(paint('33', '⚠ ...'))`. Apply to trust-mode startup warning, cap rejections (rate-limit them; IN-02 lesson).

### HTTP JSON responses
**Source:** server.mjs l.105-106 — `res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }).end(JSON.stringify(...))`. Apply to `/health`, `/world` 503, redirect.

### CLI flags
**Source:** server.mjs l.787-800 `parseArgs` + `USAGE` + `console.error(...); process.exit(1)` validation; CLI wins over env (`args.x ?? process.env.X ?? default`). Apply to server flags, swarm, sim-bench, bench-report.

### Error handling
Degrade, don't throw: sysfs/`/proc`/`vcgencmd` reads → `null`; event callbacks wrapped in try/catch (server.mjs l.677 comment "a throw here would be uncaught and end the process (CR-02)").

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `server/deploy/cloudflared-config.yml` | config | — | No cloudflared config committed; use Pi guide Option A sample with `service: http://127.0.0.1:8787` |
| `scripts/bench-report.mjs` (core merge/stats logic) | script | transform | No NDJSON/report tooling yet; only the script skeleton comes from `scripts/check.mjs` — follow RESEARCH.md "Report and caps" |

## Metadata

**Analog search scope:** `server/`, `server/sim/`, `server/deploy/`, `src/net/`, `src/mp/`, `src/main.js`, `tests/`, `scripts/`
**Files scanned:** ~18
**Pattern extraction date:** 2026-10-03
