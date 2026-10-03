---
phase: 02-live-on-the-pi
plan: 02
subsystem: infra
tags: [ws, websocket, systemd, cloudflared, node24, rate-limit, security]

requires:
  - phase: 01-server-run-bots-in-tdm
    provides: "server.mjs rooms, POST /world upload tokens (world.mjs), lastPvpHit, 01-SECURITY residuals IN-03 / IN-02 / DOWN observation"
provides:
  - "geo.mjs clientIp(req, trust) with loopback-only trust modes 'cloudflare' | 'xff', isLoopback(addr)"
  - "server.mjs noServer WebSocketServer + http 'upgrade' handler: Origin allow-list (403), maxPerIp / maxClients (429) counted before the handshake"
  - "startMpServer options trustProxy, maxPerIp, maxClients, maxRooms, clientUrl; connections() on the server object; isClientUrl export"
  - "IN-03 (403 before reading, 4 uploads in flight, 503 + Retry-After), IN-02 (first WORLD_HASH only), DOWN credit via lastPvpHit"
  - "/health trimmed to counts through a proxy; clientUrl redirect to Pages (D-09)"
  - "CLI --trust-proxy <mode>, --max-per-ip (6), --max-clients (384), --max-rooms (32), --client-url"
  - "server/deploy: hardened Node 24 unit, master-tracking update.sh, cloudflared example, journald limits; updated Pi guide and quick-start"
affects: [02-03 Pages client wiring, 02-06 go-live, 02-08 caps from measurements, phase 3 MATCH-08]

actuals:
  tokens: 15615
  tasks: 3
  commits: 4
plan_head_before: 2d4044c6d3bde200cab1def8177f119dc3911736
plan_head_after: ffe8be42eba33a06484bc26f01c303ec31a961ae

tech-stack:
  added: []
  patterns:
    - "Connection admission at http 'upgrade' (noServer ws): count synchronously, release once via a guarded release() on socket and ws close"
    - "Forwarded-IP headers trusted only from a loopback peer and only for the configured mode"
    - "Refusals anyone can trigger are logged at most once a minute per key (logRefusal)"
    - "Programmatic startMpServer defaults stay unlimited; the CLI sets public-server defaults"

key-files:
  created:
    - server/deploy/cloudflared-config.example.yml
    - server/deploy/journald-vibepilot.conf
  modified:
    - server/geo.mjs
    - server/server.mjs
    - tests/mp-server.mjs
    - server/deploy/vibepilot-mp.service
    - server/deploy/update.sh
    - docs/multiplayer/server-setup-raspberry-pi.md
    - docs/multiplayer/server-hosting-quick-start.md

key-decisions:
  - "uploadsInFlight is per server instance (inside startMpServer), MAX_CONCURRENT_UPLOADS = 4 at module level: one cap for every room of that server, and test servers in one process can't leak counts into each other"
  - "--max-rooms must be at least 1 (a server with no rooms is useless); --max-per-ip / --max-clients accept 0 = no limit"
  - "The untokened-upload 403 log line is throttled to once a minute per client IP, like refused upgrades (anyone can trigger both)"
  - "With clientUrl, the redirect keeps the request's query and overwrites mp with wss://<host>/ (ws:// without trust mode or TLS); a Host failing ^[a-z0-9.-]+(:\\d+)?$ gives mp= (empty); the Location base is always clientUrl"
  - "/health is full only for a loopback peer with neither cf-connecting-ip nor x-forwarded-for; anything else gets { uptimeS, rooms: count, players }"
  - "update.sh runs inside main() so git pull replacing the script mid-run can't corrupt the run"

patterns-established:
  - "clientIp(req, trust) is the single source of a player's address (cap key, log line, geo)"
  - "Deploy files carry placeholders only (<TUNNEL-ID>, mp.<your-domain>); real values live on the Pi"

requirements-completed: [HOST-01, HOST-02, HOST-03]

coverage:
  - id: D1
    description: "Real client IP from CF-Connecting-IP / last X-Forwarded-For, trusted only from loopback; a header never moves the count without trust"
    requirement: HOST-03
    verification:
      - kind: unit
        ref: "tests/mp-server.mjs#clientIpTrustModes"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#perIpCapSpoofIgnoredWithoutTrust"
        status: pass
    human_judgment: false
  - id: D2
    description: "Per-IP and server-wide caps at the HTTP upgrade (429), counted synchronously before the handshake and released once; Origin allow-list (403)"
    requirement: HOST-03
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#perIpCapRefuses"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#perIpCapPerRealIp"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#perIpCapParallel"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#perIpCapReleases"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#globalCapRefuses"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#originRejected"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#tlsWss"
        status: pass
    human_judgment: false
  - id: D3
    description: "IN-03: untokened POST /world refused before the body is read; at most 4 uploads in flight, 503 + Retry-After: 2 with the token re-offered"
    requirement: HOST-03
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#worldUntokenedRefusedFast"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#worldUploadsCapped"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#worldTokenRejected"
        status: pass
    human_judgment: false
  - id: D4
    description: "IN-02 first WORLD_HASH only; DOWN credit only after a relayed HIT"
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#worldHashFirstOnly"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#downCreditNeedsHit"
        status: pass
    human_judgment: false
  - id: D5
    description: "/health counts only through the tunnel, full locally; clientUrl redirect to Pages (D-09); maxRooms option; CLI flags validated"
    requirement: HOST-02
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#healthTrimmedForProxy"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#healthFullLocal"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#clientUrlRedirect"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#maxRoomsOption"
        status: pass
      - kind: other
        ref: "node server/server.mjs --trust-proxy bogus (exit 1); node server/server.mjs --help"
        status: pass
    human_judgment: false
  - id: D6
    description: "Hardened Node 24 systemd unit restarts on crash and boot; update.sh tracks master; tunnel ingress and journald limits; Pi guide"
    requirement: HOST-01
    verification:
      - kind: other
        ref: "Task 3 <verify> (bash -n update.sh + unit/ingress/guide greps)"
        status: pass
    human_judgment: true
    rationale: "Restart on kill -9 and reboot, the sandbox (systemd-analyze security, Node starting under it) and the tunnel can only be proven on the Pi at go-live (02-06)"

duration: 24min
completed: 2026-10-03
status: complete
---

# Phase 2 Plan 02: Public exposure — real client IPs, connection caps, Phase 1 residuals, the production unit Summary

**The server now counts players by the CF-Connecting-IP the local tunnel sets (trusted only from loopback), refuses excess connections per IP and in total at the HTTP upgrade, closes IN-03/IN-02/DOWN-credit, hides room details through the tunnel, redirects visitors to Pages, and ships as a sandboxed Node 24 systemd service with a master-tracking update script.**

## Performance

- **Duration:** 24 min
- **Started:** 2026-10-03T15:13:46Z
- **Completed:** 2026-10-03T15:38:26Z
- **Tasks:** 3
- **Files modified:** 9 (2 created)

## Accomplishments

- `clientIp(req, trust)`: `'cloudflare'` reads only CF-Connecting-IP, `'xff'` only the last X-Forwarded-For entry, both only from a loopback peer; any other value or peer → the socket address.
- `ws` runs with `noServer: true`; one `http.on('upgrade')` handler checks the Origin allow-list (403), then `maxPerIp` / `maxClients` (429, handshakes in flight included). The count is taken synchronously, so ten parallel upgrades with `maxPerIp 2` open exactly 2. It is released exactly once. `verifyClient` is gone.
- POST /world: no live token → 403 + `Connection: close` at once, body never read (36 ms against a 3 MB slow body in the test); a fifth concurrent upload → 503 + `Retry-After: 2`, token given back and re-offered.
- WORLD_HASH: only the first per connection counts (no log flood, no extra vote). DOWN `{ by }` credits a kill only when `c.lastPvpHit?.by === m.by`.
- `/health` gives `{ uptimeS, rooms: n, players: n }` through a proxy or from a non-loopback peer; full stats only to a direct local request (update.sh).
- `clientUrl` (`--client-url`): no game files are served; `/` and `/index.html` → 302 to the Pages URL with the query kept and `mp=wss://<host>/` (strict Host regex, fixed base, no open redirect).
- CLI: `--trust-proxy <cloudflare|xff>` (anything else exits 1), `--max-per-ip` (default 6), `--max-clients` (default 384), `--max-rooms` (default 32), `--client-url`, each with env vars and validation. The start lines show proxy mode, caps and the redirect, plus a warning when loopback runs without a trust mode.
- Deploy: unit with the production flags, `StartLimitIntervalSec=0`, `StateDirectory`, `LimitNOFILE`, log rate limits and the full sandbox list (no W^X directive). `update.sh` tracks master, reinstalls a changed unit/journald file, never touches drop-ins and retries `/health`. Also: a cloudflared ingress example to `http://127.0.0.1:8787`, and journald limits of 200M / 14 days.
- Docs: the Pi guide covers NodeSource `setup_24.x`, a default-branch clone, flag-by-flag unit notes with kill/reboot checks, Option A as the way in (B rejected, C for short tests), the Pages redirect, push → update.sh order and journal limits. The quick-start documents the new flags and scenario E with the production flag set.

## Task Commits

1. **Task 1: Real client IP → per-IP and global caps at the upgrade** - `70f20cf` (feat) — tracer; gate re-ran `npm run lint && npm run test:mp` green before expanding
2. **Task 2: Phase 1 residuals, /health trim, D-09 redirect, maxRooms, CLI flags, quick-start** - `d38913b` (test, RED: 7 failing), `266d133` (feat, GREEN)
3. **Task 3: Production deploy files and the Pi guide** - `ffe8be4` (chore)

**Plan metadata:** (this docs commit)

## Files Created/Modified

- `server/geo.mjs` - `isLoopback()`, `clientIp(req, trust)` with loopback-only trust modes
- `server/server.mjs` - upgrade handler and caps, `connections()`, IN-03/IN-02/DOWN fixes, trimmed `/health`, clientUrl redirect, `maxRooms`, CLI flags, start lines, `isClientUrl`
- `tests/mp-server.mjs` - 16 new checks (8 caps/IP, 8 residuals/redirect/health/rooms); match/collision checks now send the relayed HIT their DOWN credits
- `server/deploy/vibepilot-mp.service` - production flags, restart policy, sandboxing, StateDirectory, log limits
- `server/deploy/update.sh` - master tracking, unit/journald reinstall on change, retrying health check
- `server/deploy/cloudflared-config.example.yml` - named-tunnel ingress with placeholders
- `server/deploy/journald-vibepilot.conf` - SystemMaxUse=200M, MaxRetentionSec=14day
- `docs/multiplayer/server-setup-raspberry-pi.md` - Node 24, master clone, service flags, tunnel option A, Pages play links, deploy order
- `docs/multiplayer/server-hosting-quick-start.md` - new flags, trust modes, scenario E production set, /health forms

## Decisions Made

- `uploadsInFlight` is counted per server instance. The plan said module-level, but the per-instance count is the same server-wide cap in production, and it keeps the many in-process test servers independent.
- `--max-rooms` has a minimum of 1. 0 = no limit applies to `--max-per-ip` and `--max-clients` only.
- Untokened-upload 403s are logged once a minute per IP, matching refused upgrades.
- `update.sh` body runs in `main()` because `git pull` may rewrite the running script.
- The deploy files' comments are plain ASCII, so systemd and YAML parsers never see multi-byte punctuation.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Throttled the untokened /world 403 log line**
- **Found during:** Task 2
- **Issue:** Anyone can trigger the IN-03 path, and the existing log line would let a request loop flood the journal (the IN-02 lesson the plan applies to upgrade refusals).
- **Fix:** Upgrade refusals and untokened uploads share one `logRefusal(key, line)`: at most one line a minute per IP, with stale keys pruned past 1000 entries.
- **Files modified:** server/server.mjs
- **Committed in:** 266d133

**2. [Rule 2 - Missing critical] No-op error handler on upgraded sockets**
- **Found during:** Task 1
- **Issue:** Node's http server removes its socket error listener on 'upgrade'. A reset on a socket being refused would be an unhandled 'error' and end the process.
- **Fix:** `socket.on('error', () => {})` first thing in the upgrade handler; refusals end with a proper `Connection: close` response, then destroy on 'finish'.
- **Files modified:** server/server.mjs
- **Committed in:** 70f20cf

**3. [Rule 1 - Bug] downCreditNeedsHit test placed its "enemy" on the shooter's team**
- **Found during:** Task 2 (GREEN run)
- **Issue:** The third TDM joiner goes to Red on a tie, so R's HIT on it was friendly fire and dropped.
- **Fix:** Added a fourth client so B2 is on Blue; the check also asserts the teams.
- **Files modified:** tests/mp-server.mjs
- **Committed in:** 266d133

**4. [Rule 2 - Missing critical] update.sh guarded against self-modification and non-root runs**
- **Found during:** Task 3
- **Issue:** The plan has `update.sh` run `git pull` on its own checkout. Bash reads a script as it runs, so the pull could change the file mid-run. The script also needs root for install/systemctl.
- **Fix:** The body runs as `main "$@"; exit`, and the script refuses to run without root.
- **Files modified:** server/deploy/update.sh
- **Committed in:** ffe8be4

---

**Total deviations:** 4 auto-fixed (3 missing critical, 1 bug). **Impact on plan:** robustness and security only; no scope creep, no new packages.

## Issues Encountered

None. `npm run lint` passed, and `npm run test:mp` passed (mp-server + mp-sim, all old checks plus the 16 new). `npm run test:mp-browser` was also run once after Task 2 because the upgrade path changed: 31 PASS, all passed.

## User Setup Required

None in this plan. Buying the domain, creating the tunnel and installing on the Pi are owner actions at go-live (02-06), following the updated Pi guide.

## Next Phase Readiness

- 02-03 can point the Pages client at `wss://mp.<your-domain>/`. The Pi's `/` already redirects there with `mp=` filled in, and `/rooms` stays CORS `*`.
- 02-08 sets `MemoryMax`, `--max-clients` and `--max-rooms` from measurements; all three are flags now.
- Unverified until the Pi: restart on `kill -9` and reboot, Node starting under the sandbox (`systemd-analyze security`), tunnel ingress (HOST-01/HOST-02 flagged assumptions).
- Bench runs from one IP need `--max-per-ip 0` (documented in the quick-start).

## Self-Check: PASSED

- Files: server/geo.mjs, server/server.mjs, tests/mp-server.mjs, server/deploy/{vibepilot-mp.service, update.sh, cloudflared-config.example.yml, journald-vibepilot.conf}, docs/multiplayer/{server-setup-raspberry-pi.md, server-hosting-quick-start.md} — all present
- Commits: 70f20cf, d38913b, 266d133, ffe8be4 — all in `git log`
- Acceptance: noServer 1, handleUpgrade 1, verifyClient (code) 0, isLoopback in geo 2; uploadsInFlight 5, MAX_CONCURRENT_UPLOADS 4, `lastPvpHit?.by === m.by` 1, `'max-per-ip'`/`'client-url'`/`'max-rooms'` present; `--trust-proxy bogus` exits 1; `--help` lists all new flags; Task 3 verify chain PASS; no MemoryDenyWriteExecute in the unit; no real IPs, hostnames or tunnel IDs in changed files

---
*Phase: 02-live-on-the-pi*
*Completed: 2026-10-03*
