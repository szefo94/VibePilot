# Phase 2: Live on the Pi - Research

**Researched:** 2026-10-03
**Domain:** Home-server hosting (tunnel/TLS, systemd), public-exposure hardening of a Node `ws` server, cross-origin GitHub Pages client, load testing and capacity modelling
**Confidence:** MEDIUM-HIGH (code facts HIGH from reading the repo this session; the GitHub Pages config HIGH from the GitHub API; Cloudflare/Caddy/Node/Raspberry Pi facts from official docs; Tailscale Funnel client-IP behaviour and some hosting details are LOW and flagged)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
#### Capacity: what "the Pi holds" means
- **D-01:** A load counts as held only when it is **smooth**: p99 server tick ≤ 25 ms (half a 20 Hz tick), event-loop utilisation ≤ 70 %, and no thermal throttling on the Pi, sustained for 15 minutes.
- **D-02:** The stress test is **stepped, in two sweeps**:
  - Sweep A (humans): 10, 20, 30 … simulated human clients spread over rooms, with bots filling each room to 5 v 5, stepping up until the D-01 limit breaks.
  - Sweep B (bots): one room's bot count 10, 20, 40, 80 … using a test-only cap override, to measure the per-bot cost.
  - Each step runs 3–5 minutes; the highest load that holds is then re-run for 15 minutes to confirm (CAP-03).
- **D-03:** Per-room and per-bot costs (CPU, memory, outgoing bytes) are reported so any room mix can be computed later (Phase 3's MATCH-08 cap uses them).
- **D-04:** Swarm clients run **from the owner's PC over the LAN** (CPU/RAM limits) **and over the internet** from a rented VPS against the public address (real network path). The bandwidth limit also uses the measured home upload speed.
- **D-05:** CPU calibration for the VPS table uses a **real 1-hour rented VPS** (e.g. Hetzner hourly, ARM and/or x86) running the sim micro-benchmark — the **same rental** also runs the internet swarm (one rental). The owner provides the account; this is an owner action / checkpoint.

### Claude's Discretion
- **Way into the Pi (HOST-02):** *(RESOLVED after research → D-06: Cloudflare named Tunnel on the owner's domain; DuckDNS + Caddy and Tailscale Funnel rejected; HOST-02 reworded.)* At research time this was open: the roadmap/requirement said DuckDNS + Caddy, the Pi guide recommended a Cloudflare Tunnel.
- **Branch rule after HOST-04:** *(RESOLVED after research → D-07: single trunk — fast-forward `master`, retire `multiplayer`; the owner reviews and pushes.)* Single-player without `?mp` must be unchanged; never push (owner pushes).
- *(Added after research: D-08 — no "Multiplayer" button, MP code imported only with `?mp`; D-09 — the Pi's own address redirects to Pages and serves only WS, `/rooms`, `/health`, `POST /world`.)*
- **Public exposure limits:** sensible defaults for connections per IP, max rooms, whether `/rooms` and `/health` stay public, and what is logged about players; include the IN-03 `/world` fix (reject untokened uploads before reading the body, global concurrent-upload cap) since this phase exposes the server publicly.
- Swarm tool design (reuse `src/net/protocol.js`), bench-mode metrics plumbing, Pi temperature/throttle source (`vcgencmd`), report format.

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| HOST-01 | Server runs on the Pi 5 on Node 24 LTS under systemd, restarting on crash and boot | § Pi service: NodeSource `setup_24.x` (not `setup_lts.x`, which jumps to Node 26 on 2026-10-28), unit file changes, `Restart=always`, `WantedBy=multi-user.target`, hardening list (no `MemoryDenyWriteExecute` for V8), journald limits |
| HOST-02 | `wss://` with a valid certificate from the HTTPS Pages site, no warnings | § Way in: comparison table, recommendation (Cloudflare named tunnel + cheap domain), decision D-06 (tunnel) and the reworded HOST-02, `cloudflared` ingress to `127.0.0.1:8787` |
| HOST-03 | Server caps connections per IP | § Exposure: per-IP cap in an `upgrade` handler, real client IP from `CF-Connecting-IP` (tunnel) or `X-Forwarded-For` (Caddy) **only** when the peer is loopback; global connection cap; IN-03, IN-02 fixes |
| HOST-04 | MP client served from Pages behind `?mp`, connects to the Pi; one save; MP code reaches `master` | § Pages → Pi: master is an ancestor of multiplayer (0 behind / 168 ahead, fast-forward), 4 client code changes needed (default server URL, cross-origin `/rooms`, room links keep `/VibePilot/` path, gated import), `--origins https://szefo94.github.io`, branch-rule options |
| CAP-01 | Swarm tool drives many rooms of real WS clients from another machine using `protocol.js` | § Swarm design: per-client state machine (HELLO → WORLD_HASH → manifest upload → STATE 20 Hz / PING / FIRE / BOT_HIT / DOWN), real World Manifest fixture, `Origin` header, multi-process, generator self-check |
| CAP-02 | Bench mode: ELU, p99 tick, CPU, memory, outgoing bandwidth per room, Pi temp and throttling | § Bench mode: `perf_hooks` ELU + `monitorEventLoopDelay` + `createHistogram`, per-room tick slice and bytes, `/proc/net/dev` tx, sysfs temperature, throttle via `vcgencmd`/sysfs/cpufreq |
| CAP-03 | 15-min+ run documents max rooms/players/bots; caps set from data | § Sweeps and caps: step/hold orchestration, D-01 gate per step, report format, cost model, new caps (`maxRooms`, global humans, bots per room) + `server/capacity.mjs` for MATCH-08 |
| CAP-04 | 2/4/8/16 GB VPS table = min(CPU, RAM, bandwidth), calibrated by a micro-benchmark on PC, Pi, rented VPS | § CAP-04: `tests/sim-bench.mjs` design, Hetzner hourly prices (post-2026-06-15), formulas, one-rental runbook |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Vanilla ES modules, vendored Three.js r164, **no build step**, no frameworks.
- Server host is the Raspberry Pi 5 (ARM64) on the owner's public line; capacity and server bots must fit its CPU.
- Persistence is browser storage only (no accounts, no database).
- **Git: commit locally, never push.** Pushing `master` updates the live game. Leave `VibePilot.7z` and `backup/` untouched.
- **Quality gate:** ESLint plus the relevant browser/MP suites pass before every commit (`npm run lint`, `npm run test:mp`, `npm run test:mp-browser`, `npm run test:browser`; browser suites need `BROWSER_PATH`).
- Conventions: 4-space indent, camelCase, UPPER_SNAKE constants, named exports, `.mjs` for Node scripts, JSDoc on non-obvious contracts, PASS/FAIL test output, no thrown user-facing errors (degrade, `console.warn`).
- No module-level side effects beyond imports/constants; multiplayer-only modules must not build Three.js geometries at module load (STATE.md 01-03).
- Work starts through a GSD command (this phase runs under `/gsd-plan-phase` → `/gsd-execute-phase`).
- Owner's public IP must never appear in any file (CONTEXT specifics; T-01-30).

## Summary

The code side of this phase is moderate and well-scoped; the operational side (owner actions on the Pi, router/domain, VPS) is where the risk is. Three facts found this session shape the plan:

1. **The way in.** The owner wants the home IP private. DuckDNS + Caddy cannot do that: the DuckDNS name *is* a public lookup of the home IP, and the Pages client has to carry that name in committed code. A **Cloudflare named tunnel** hides the IP, needs no router ports, works behind CGNAT, overwrites `CF-Connecting-IP` with the real client IP (so HOST-03 works), and the server's 10 s heartbeat ping keeps WebSockets clear of Cloudflare's idle timeout. Its cost is a domain (~€10/year, owner action). Tailscale Funnel is free and hides the IP, but its bandwidth limits are unpublished and it is unclear whether the backend can see the real client IP. Without that, the per-IP cap would apply to everyone at once. **Recommended Cloudflare Tunnel — the owner chose it (D-06), and HOST-02 is reworded.**
2. **Branch merge is a fast-forward.** `master` is a strict ancestor of `multiplayer` (`git rev-list --left-right --count master...multiplayer` → `0 168`). The client difference is one line in `src/main.js` plus 20 new files under `src/mp/` and `src/net/`. Pages builds from `master` root (legacy build, `.nojekyll`) at `https://szefo94.github.io/VibePilot/`. Four small client changes are needed before Pages can host the MP client. The bare `?mp` currently points at `wss://szefo94.github.io/`. The room picker fetches `/rooms` from the page origin. Room links rebuild the URL from `/`, which drops `/VibePilot/`. MP code is imported statically for single-player too.
3. **Capacity tooling needs a real World Manifest.** Server bots step only once a room has a manifest and at least one human. The swarm must report a hash and upload a real manifest, captured once from the browser and stored as a fixture, or the bots never fly. Sweep B also needs more than `TEAM_SIZE` bots per team, but `BOT_SLOTS` has only 5 tiers, so the override must also map extra slots to tiers.

**Primary recommendation:** Do the work in three groups. (a) Code on `multiplayer`: exposure hardening (trusted-proxy client IP, per-IP and global caps, IN-03, IN-02), bench mode plus a bot-cap override, swarm plus a manifest fixture plus a report script, the sim micro-bench, and the Pages client wiring with a gated MP import. (b) Owner checkpoints: first-step facts plus the domain and named tunnel (D-06), the go-ahead for the fast-forward of `master` (D-07), the Pi install, the VPS hour. (c) Pi deployment and the two sweeps, ending in `server/capacity.mjs` and the CAP-04 table.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| TLS / public hostname / hiding home IP | Edge (Cloudflare named tunnel, D-06) | Pi OS (`cloudflared` service) | Node never handles certificates; stays on `127.0.0.1:8787` |
| Real client IP | Edge sets `CF-Connecting-IP` (the `xff` trust mode stays only for self-hosters behind their own reverse proxy) | Node server (trusts header only from loopback peer) | Behind a proxy every socket peer is 127.0.0.1 |
| Per-IP + global connection caps (HOST-03) | Node server (`upgrade` handler) | Edge DDoS absorption (tunnel) | Only the app knows game connections; edge can't count WS per IP for us |
| Origin allow-list | Node server (`verifyClient`/upgrade) | — | Stops random web pages from connecting; not an auth control |
| MP client code, server URL choice, room picker | Browser (Pages, `master`) | — | One origin = one save (HOST-04) |
| Process supervision, restart, logs, limits | Pi OS (systemd + journald) | — | Already the project's choice; no pm2 |
| Bench metrics (ELU, tick p99, bytes, temp) | Node server (`--bench`) | Pi OS sysfs/`vcgencmd` | In-process numbers are exact; OS adds temp/throttle/NIC bytes |
| Load generation | Load machine (PC on LAN, VPS on internet) | — | Never on the Pi (steals CPU) |
| CPU calibration | Headless `tests/sim-bench.mjs` on PC / Pi / VPS | — | Same deterministic work everywhere → speed ratio |
| Capacity caps consumed by MATCH-08 | Node server (`server/capacity.mjs`) | Browser (Phase 3 UI reads advertised limits) | Server enforces; client only displays |

## Way into the Pi (HOST-02) — decision input for the owner

| | **Cloudflare named tunnel** | **Tailscale Funnel** | **DuckDNS + Caddy** |
|---|---|---|---|
| Home IP visible to players | **No** (DNS → Cloudflare edge) | **No** (DNS → Tailscale relays) | **Yes** — `x.duckdns.org` resolves to it, and the name must be committed in the Pages client |
| Router ports | None (outbound only) | None | TCP 80 + 443 forwarded to the Pi |
| Works behind CGNAT | Yes | Yes | **No** |
| Stable URL | Yes, `mp.<your-domain>` | Yes, `<machine>.<tailnet>.ts.net` | Yes, `<name>.duckdns.org` |
| Cost | Domain ~€10/yr [ASSUMED]; tunnel free | Free ("available for all plans") [CITED: tailscale.com/docs/features/tailscale-funnel] | Free |
| TLS | Cloudflare edge cert, automatic | Device cert for `ts.net`, TLS terminated by `tailscaled` on the Pi [CITED: tailscale funnel docs] | Caddy + Let's Encrypt via http-01, automatic |
| WebSockets | Supported on all plans; idle connections are closed, so a heartbeat is recommended (the server already pings every 10 s); Cloudflare deploys can drop sockets [CITED: developers.cloudflare.com/network/websockets] | Not documented [CITED: funnel docs say nothing] — verify with a probe | Proxied with no config [CITED: caddyserver.com reverse_proxy] |
| Real client IP for HOST-03 | `CF-Connecting-IP`, which Cloudflare sets [CITED: developers.cloudflare.com/fundamentals/reference/http-headers] | **Unknown.** RemoteAddr is a relay; serve docs list only `Tailscale-User-*` identity headers [CITED: tailscale.com/docs/features/tailscale-serve]. If no XFF reaches Node, the per-IP cap cannot tell players apart [ASSUMED] | `X-Forwarded-For` written by Caddy; untrusted incoming values are ignored by default [CITED: caddyserver.com reverse_proxy] |
| Bandwidth | No published cap on WS traffic [ASSUMED] | "subject to non-configurable bandwidth limits" (numbers unpublished) [CITED: funnel docs] | Home upload only |
| Abuse/DDoS | Absorbed at the edge; the home line is never the target | Relay in front | Home line takes it directly (PITFALLS #12) |
| LAN testing from home | Works (goes out to Cloudflare and back; no NAT hairpin needed) | Works | Needs router NAT loopback |
| Owner effort | Buy domain, move NS to Cloudflare, `cloudflared tunnel create/route dns`, service install (already written in the Pi guide, Option A) | `tailscale up`, enable HTTPS + Funnel, `tailscale funnel --bg 8787` | DuckDNS token + 5-min updater timer, router forwards, Caddy apt install, Caddyfile |

**Decision (D-06):** Cloudflare named tunnel with the owner's own domain. It is the only option that satisfies IP privacy, CGNAT-independence and a trustworthy per-IP cap at once. The existing Pi guide already documents it (Option A). Tailscale Funnel and DuckDNS + Caddy are rejected; the table above is kept only as the evidence for the choice.

Do **not** use a quick tunnel (`trycloudflare.com`) for production. It has a hard limit of 200 in-flight requests, and each open WebSocket is one. Its URL also changes on every restart. [CITED: Cloudflare quick-tunnel docs via search; MEDIUM]

**HOST-02 wording (done, D-06):** REQUIREMENTS.md now reads "Players connect over `wss://` through a Cloudflare named Tunnel on the owner's domain (valid certificate, no open router ports, home IP not published), from the HTTPS GitHub Pages site, with no certificate warnings". The roadmap's Phase 2 success criterion 1 and "First step" text are revised to the tunnel. The old STATE.md "[Init]" DuckDNS + Caddy decision is superseded by PROJECT.md's Key Decisions row for the Cloudflare named Tunnel.

**First-step facts still matter for the bench, even with a tunnel:** Pi RAM (`free -h`), model (`cat /proc/device-tree/model`), OS (`cat /etc/os-release`), Node (`node -v`), real upload (Ookla `speedtest`, or `iperf3` against the rented VPS), CGNAT (router WAN IP ≠ `curl -4 ifconfig.me`, or WAN in `100.64.0.0/10`). Upload is the bandwidth limit. With the tunnel (D-06) CGNAT no longer affects the way in; it is recorded only to document the line.

## Pages → Pi (HOST-04)

### Verified facts
- Pages: `{"build_type":"legacy","source":{"branch":"master","path":"/"},"html_url":"https://szefo94.github.io/VibePilot/","https_enforced":true}`; repo public [VERIFIED: `gh api repos/szefo94/VibePilot/pages`]. Page origin is **`https://szefo94.github.io`**; the game lives under the path **`/VibePilot/`**.
- `master...multiplayer` = `0 168` [VERIFIED: git rev-list]. The merge is a fast-forward with no conflicts.
- Client diff `master..multiplayer` under `src/`: `src/main.js | 1 +` plus 20 new files in `src/mp/` and `src/net/` [VERIFIED: git diff --stat]. The one-line change is `import './mp/index.js'; // multiplayer branch: the only core edit; everything else registers via game/hooks.js (no-op without ?mp)`. No single-player module imports `src/mp/` or `src/net/` [VERIFIED: grep, empty].
- `master` already has `.nojekyll` [VERIFIED: git ls-tree master].

### Client code that breaks on Pages (must change)
1. **Server URL.** `src/net/net.js:18-20` [VERIFIED]:
   ```js
   const sameHost = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/`;
   const mpParam = params.get('mp');
   const url = mpParam === null ? '' : /^wss?:\/\//.test(mpParam) ? mpParam : sameHost;
   ```
   On Pages, a bare `?mp` or `?mp=tdm` gives `wss://szefo94.github.io/`, which is wrong. Add a committed default server (e.g. `export const PUBLIC_SERVER = 'wss://mp.<domain>/'` in a small `src/net/servers.js`). Use it when the page is not served by an MP server, e.g. `/\.github\.io$/i.test(location.hostname)`. Keep the explicit `?mp=wss://…` override. (The file comment "a bare ?mp means pvp" is stale: `DEFAULT_MODE` is `'tdm'`, protocol.js:75.)
2. **Room picker visibility.** `net.js:38` `export const needsRoomPick = () => !!url && url === sameHost && !params.has('room');`. On Pages the picker never shows. Change it to "connecting to the default/known server and no `room` param".
3. **Room picker fetch and links.** `src/mp/rooms.js:79` `fetch('/rooms', …)` hits github.io. Use the server's HTTP origin; `worldManifest.js:60-64` already derives it (`httpOrigin()`), so move it to `net.js` and share it. `rooms.js:22-23` `roomUrl` does `new URL('/', location.href)`, which drops `/VibePilot/` and sets `mp=<mode>`. That loses the server choice when it came from `?mp=wss://…`. Build from `location.pathname`, and keep `mp=<url>` when the current URL is explicit. `rooms.js:100` `new URL('/?sp', …)` has the same path bug. On Pages, "single-player" is just the page without `?mp`.
4. **Gated import.** Replace the static `import './mp/index.js'` with a top-level-await dynamic import that runs only with `?mp`: `if (new URLSearchParams(location.search).has('mp')) await import('./mp/index.js');`. Put it at the same point in `main.js`, after the static imports and before the body. Single-player then never fetches or evaluates MP modules. That is the strongest "SP unchanged" guarantee and can be tested (no `/src/mp/` or `/src/net/` requests in SP). Module order stays the same as the static import: the dependencies are already evaluated, and `mp/index.js`'s body runs before `main.js`'s body [ASSUMED; prove with test:browser + test:mp-browser].

### Already fine
- `POST /world` is a cross-origin `text/plain` request (a CORS simple request, no preflight) with `Access-Control-Allow-Origin: *` (server.mjs:653). `/rooms` sends `Access-Control-Allow-Origin: *` (server.mjs:105) [VERIFIED].
- `mp.css` loads via `import.meta.url` (index.js:68), so it works under `/VibePilot/`.
- Mixed content: Pages is HTTPS, so only `wss://` works. Every option above gives `wss://`.
- `--origins https://szefo94.github.io` admits Pages. `verifyClient` at server.mjs:124 [VERIFIED] is `!allowedOrigins.length || allowedOrigins.includes(origin) || origin === \`http://${req.headers.host}\` || origin === \`https://${req.headers.host}\``. Once `--origins` is set, a **client that sends no Origin (the Node swarm) is rejected** unless it sets `origin`.

### Branch rule options (owner `checkpoint:decision` before the merge)
| Option | How | Pros | Cons |
|---|---|---|---|
| **A. One trunk (chosen — D-07)** | `git checkout master && git merge --ff-only multiplayer`; all later phases commit on `master`; `multiplayer` retired (or kept pointing at master); Pi clones `master` | Trivial now (ff); no two-way merges; matches Phases 5/6 being master-only | `server/`, `tests/`, `.planning/`, `.claude/`, `MULTIPLAYER.md` become part of the Pages tree (repo is already public, so nothing new is exposed [VERIFIED: visibility public]; whether Pages serves dot-dirs is [ASSUMED]) |
| B. Client trunk + server branch | master gets `src/mp`, `src/net`, main.js; server stays on `multiplayer`; merge master→multiplayer as today | Pages tree stays small | Two-way flow forever; protocol.js shared across both, so version skew is likely |
| C. Periodic release merges | Keep working on `multiplayer`; ff `master` at each phase end | Pages updates only at checkpoints | Shared-code fixes for SP must still go master-first → same two-way problem |

Deploy order with one trunk: the owner pushes `master` (Pages updates), then runs `update.sh` on the Pi right away. Clients and server must share `PROTOCOL_VERSION`. Pages caches for a few minutes [ASSUMED max-age=600], so a cached old client gets "protocol X ≠ server Y — reload the page" until it reloads. That message is acceptable.

## Pi service (HOST-01)

### Existing unit (`server/deploy/vibepilot-mp.service`) [VERIFIED: read this session]
`User=vibepilot`, `WorkingDirectory=/opt/vibepilot/app`, `ExecStart=/usr/bin/node server/server.mjs`, `Environment=PORT=8787`, `Environment=HOST=127.0.0.1`, `Restart=always`, `RestartSec=3`, `NoNewPrivileges=true`, `ProtectSystem=strict`, `ProtectHome=true`, `PrivateTmp=true`, `MemoryMax=300M`, `WantedBy=multi-user.target`. It runs **without** `--trust-proxy`, `--origins`, `--no-geo` or `--no-mem`.

### Changes
- **Node 24:** `curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash - && sudo apt install -y nodejs`. NodeSource supports arm64 and Debian 13 trixie [CITED: search results; MEDIUM]. The Pi guide's step 4 still says `setup_lts.x`. That would install **Node 26** once 26 becomes LTS on 2026-10-28 (STACK.md), so fix the guide.
- **ExecStart flags:** `--origins https://szefo94.github.io --trust-proxy=cloudflare --no-geo --no-mem`, plus the new cap flags. Keep `HOST=127.0.0.1`.
- **Memory:** `--max-old-space-size=<n>` below `MemoryMax`. Set both from the bench (RSS at the confirmed load + 50 %).
- **Restart and boot:** `Restart=always` + `RestartSec=3` already restarts after `kill -9` and after a clean exit (the server exits 0 on SIGTERM). Default start limits (5 starts / 10 s) cannot trip at 3 s spacing. Add `StartLimitIntervalSec=0` in `[Unit]` so a crash loop never gives up for good. Boot: `systemctl enable` + `WantedBy=multi-user.target` (present).
- **Hardening to add:** `PrivateDevices=true`, `ProtectKernelTunables=true`, `ProtectKernelModules=true`, `ProtectKernelLogs=true`, `ProtectControlGroups=true`, `ProtectClock=true`, `ProtectHostname=true`, `RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX`, `RestrictNamespaces=true`, `RestrictRealtime=true`, `RestrictSUIDSGID=true`, `LockPersonality=true`, `CapabilityBoundingSet=`, `SystemCallArchitectures=native`, `UMask=0077`, `LimitNOFILE=65536`. **Do not add `MemoryDenyWriteExecute=true`**: V8's JIT needs writable+executable pages, and Node fails to start [ASSUMED, well known; verify with `systemd-analyze security` + a start test]. `PrivateDevices=true` hides `/dev/vcio`, so `vcgencmd` can't run *inside* the service (see bench). Leave it off only for a bench drop-in if needed.
- **Writable bench output:** with `ProtectSystem=strict`, add `StateDirectory=vibepilot` so `--bench /var/lib/vibepilot/bench-<run>.ndjson` can be written.
- **Logs:** journald is the log. In the unit, `LogRateLimitIntervalSec=30s` + `LogRateLimitBurst=2000` (per-unit rate limit, systemd ≥ 240). Add `/etc/systemd/journald.conf.d/vibepilot.conf` with `SystemMaxUse=200M` and `MaxRetentionSec=14day`, so IP addresses aren't kept indefinitely [ASSUMED values; owner preference]. With stdout not a TTY, memwatch writes one line a minute (memwatch.mjs:8).
- **update.sh:** clone/track `master` after the branch rule (one-time `git -C /opt/vibepilot/app checkout master`). Keep `pull --ff-only` → `npm ci --omit=dev` → `systemctl restart` → `curl /health`. Exit non-zero if `/health` fails.
- **cloudflared ingress:** `service: http://127.0.0.1:8787`, not `localhost`. Node binds IPv4 127.0.0.1 only, and `localhost` may resolve to `::1` first [ASSUMED; cheap to avoid]. The Pi guide's sample uses `http://localhost:8787`, so change it.
- **Firewall:** with a tunnel, `ufw` allows only SSH inbound (Pi guide step 3 already). The LAN bench needs a temporary `ufw allow from 192.168.0.0/16 to any port 8787 proto tcp` + `HOST=0.0.0.0` drop-in; remove both afterwards.

## Exposure hardening (HOST-03 + Phase 1 residuals)

### Client IP behind a proxy — fix before the cap
`server/geo.mjs:8-12` [VERIFIED]:
```js
export function clientIp(req, trustProxy = false) {
    const forwarded = trustProxy && (req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim());
    const ip = forwarded || req.socket.remoteAddress || '?';
```
Problems:
- Behind Caddy, a client can send its own `CF-Connecting-IP`. Caddy passes unknown headers through, so the client picks its own "IP" and dodges the cap.
- With `--trust-proxy` on a directly exposed port, any header is trusted.
- Without `--trust-proxy` behind a tunnel, every player is `127.0.0.1`, so a per-IP cap of N becomes a server-wide cap of N.

Fix:
- Make `trustProxy` a mode: `'cloudflare'` reads only `cf-connecting-ip`; `'xff'` reads `x-forwarded-for` (Caddy replaces untrusted values with the peer address, so the value is a single trusted address).
- Honour the mode only when `req.socket.remoteAddress` is loopback.
- Log a startup warning when `host` is loopback and no trust mode is set.

### Per-IP cap and global cap (HOST-03)
- Do it at the HTTP `upgrade`, before the WebSocket handshake. Switch the `WebSocketServer` to `noServer: true`, then in `http.on('upgrade')` compute the IP, check `perIp.get(ip) >= maxPerIp` or `clients >= maxClients`, and on reject write `HTTP/1.1 429 Too Many Requests\r\n\r\n` and destroy the socket. Otherwise increment, `wss.handleUpgrade(...)`, and decrement on `close` (and on handshake failure). This also replaces `verifyClient`, whose use `ws` discourages in favour of the `upgrade` event [CITED: github.com/websockets/ws doc/ws.md]. The increment happens synchronously in the upgrade handler, so parallel handshakes cannot race past the cap (they could in `verifyClient` + `connection` counting).
- Defaults (discretion): `maxPerIp = 6`. A household or a mobile-CGNAT IP can host several real players, and a reconnecting tab briefly holds two sockets until the 10–20 s heartbeat reaps the old one. Set `maxClients` from the capacity result (humans cap + ~20 % for pending handshakes, 30 s `helloGraceMs`). Both are CLI flags (`--max-per-ip`, `--max-clients`). Bench runs from one VPS/PC IP need `--max-per-ip 0` (unlimited).
- Room/humans caps: `join()` already rejects `'server full'` at `rooms.size >= LIMITS.maxRooms` (server.mjs:157) and `'room full'` at `LIMITS.maxPlayers`. Add a server-wide humans cap (`'server full'`) from CAP-03. Empty rooms kept for `emptyRoomTtlMs` (30 s) still count toward `maxRooms`; that is fine at small numbers.

### IN-03 `/world` (recommended before going public)
In `uploadWorld` (server.mjs:652-690) [VERIFIED], `req.on('data')` is attached even when `uploader` is undefined, and the 403 is sent only at `'end'`. So an untokened request is read up to `WORLD.maxBytes * 4` (4 MB) and can stay open `WORLD.uploadTimeoutMs` (15 s). Fix:
- If `!uploader`, send the 403 with `Connection: close` at once and `req.destroy()` after the response ends (the existing `finish(..., cut=true)` path) **before** attaching `data`.
- Add a module-level `uploadsInFlight` counter. At ≥ `MAX_CONCURRENT_UPLOADS` (e.g. 4) reply 503 + `Retry-After: 2`. The token is burned and the tick re-offers WORLD_NEED (the existing behaviour, STATE 01-04).

### IN-02 log flood
`judgeWorld` logs each new mismatching hash, and a client can flip `WORLD_HASH` up to the 60 msg/s budget. The real client reports once per connection: `worldManifest.js` `report()` sets `st.sent = true` and resets it only on `online` [VERIFIED: read this session]. So the server should accept **only the first `WORLD_HASH` per connection** (`if (c.worldHash) return;`). That also stops one tab casting several votes in the WR-06 majority vote. The per-IP cap limits how many tabs one IP can bring.

### Public endpoints and logging (discretion)
- `/rooms`: keep public (Pages needs it), CORS `*`, read-only.
- `/health` exposes room keys, seeds and uptime. Keep it for `update.sh`, but trim it to counts (`{uptimeS, rooms, players}`) or serve the full form only to loopback peers *without* proxy headers. Behind a tunnel every request comes from loopback, so check for the absence of `cf-connecting-ip`.
- `--no-geo` in production. Today each new public IP is sent to `ip-api.com` over plain HTTP (geo.mjs:3-5, 32). Logs keep `name#id` + IP; journald retention bounds them.
- The Pi still serves the game at `/`. Players who use it get a separate save. Optional: a `--client-url https://szefo94.github.io/VibePilot/` flag makes bare `/` redirect to Pages with `?mp`.
- Residual Observation (client `by` on DOWN not checked against `lastPvpHit`, team score unaffected): optional one-line fix, require `c.lastPvpHit?.by === m.by`.

## Bench mode (CAP-02)

Flag `--bench <file|->` (NDJSON, one row per second), plus test-only `--bench-team-size <n>`, refused unless `--bench` is set. Data sources:

| Metric | Source | Notes |
|---|---|---|
| ELU | `performance.eventLoopUtilization(prev)` delta | `{idle, active, utilization}` [CITED: nodejs.org v24 perf_hooks] |
| Event-loop delay p50/p99/max | `monitorEventLoopDelay({ resolution: 10 })`, `percentile(99)`, `reset()` each row | nanoseconds [CITED] |
| Tick p50/p99/max | `createHistogram()`; record `Math.max(1, Math.round(ms * 1000))` µs in `timedTick` (server.mjs:720) | values must be integers ≥ `lowest` (1) [CITED]; keep 15-min cumulative histogram too |
| Tick interval jitter | time between `timedTick` starts | `setInterval(…, 50)` drifts under load (PITFALLS #10); clients feel this |
| Per-room tick slice | `performance.now()` around each room's body in `tick()` (server.mjs:695-718) | Gives CPU per room; the sim cost is inside it |
| CPU % | `process.cpuUsage(prev)` (user+system µs / wall) | Can exceed 100 % with libuv threads; also sample cloudflared's `/proc/<pid>/stat` (the tunnel burns Pi CPU too) |
| Memory | `process.memoryUsage()` rss / heapUsed / external | |
| Bytes out per room | count `msg.length` in `sendRaw` (server.mjs:131) into `c.room.outBytes` | App-level; SNAP is encoded once per room per tick (server.mjs:716) |
| NIC bytes out | `/proc/net/dev` tx_bytes delta for the default interface | Real upload incl. WS/TLS/tunnel overhead; readable unprivileged |
| Temperature | `/sys/class/thermal/thermal_zone0/temp` (m°C) | Readable inside the hardened unit |
| Throttle | `vcgencmd get_throttled` (needs `/dev/vcio`; blocked by `PrivateDevices`), else sysfs `…/soc:firmware/get_throttled` [ASSUMED path on Pi 5], else infer from `/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq` dropping | Record `null` = unknown, and treat unknown as fail in the D-01 gate. Bits [CITED: raspberrypi.com/documentation/computers/os.html]: `0x1` undervoltage now, `0x2` freq capped now, `0x4` throttled now, `0x8` soft temp limit now, `0x10000/0x20000/0x40000/0x80000` the same "has occurred" since boot |
| Counts | rooms, humans, bots (sum of `sim.bots.size`), clients | |

Simplest throttle route: the owner runs a tiny sampler in a login shell (user in group `video`) during each run: `while sleep 1; do echo "$(date +%s) $(vcgencmd get_throttled) $(vcgencmd measure_temp) $(vcgencmd measure_clock arm)"; done > pi-health.log`. The report script merges it by timestamp. That keeps the service hardened.

### Test-only bot cap override (Sweep B)
`botDirector.mjs:83` [VERIFIED] `const want = Math.max(0, Math.min(TEAM_SIZE, TEAM_SIZE - (humansPerTeam[team] | 0)));` and `:89` `tierName: BOT_SLOTS[mine.length]` with `BOT_SLOTS = Object.freeze(['hard', 'medium', 'medium', 'easy', 'easy'])` (`:27`). Add `createBotDirector(sim, rng, { teamSize = TEAM_SIZE } = {})`, thread it through `startMpServer({ benchTeamSize })`, and map slot `i ≥ 5` to `BOT_SLOTS[i % BOT_SLOTS.length]`. Otherwise `tierName` is `undefined`. `join()`'s "both teams full" (server.mjs:173) and `LIMITS.maxPlayers` still bound humans (fine: Sweep B uses 1–2 humans). Note `MAX_CHASERS = 2` (roomSim.mjs:71): with 40 bots per team, most bots fight bots, which is the realistic expensive path.

## Swarm tool (CAP-01)

`tests/swarm.mjs` (Node, `ws` + `src/net/protocol.js` + `src/net/hash.js`), run from the PC (LAN) or the VPS (internet).

- **CLI:** `--url wss://host/` (never committed) `--origin https://szefo94.github.io` `--humans 10,20,30,…` (Sweep A) or `--bots 10,20,40,80` (Sweep B, needs the server's `--bench-team-size`) `--per-room 2` `--step-min 4` `--hold-min 15` `--procs <cores>` `--manifest tests/fixtures/manifest-tdm-<seed>.json` `--out bench/<run>-swarm.ndjson`.
- **Per client:** `new WebSocket(url, { origin })`. On open, send `HELLO {v: PROTOCOL_VERSION, mode: 'tdm', room, name, seed: <fixture seed>}`. On WELCOME, send `WORLD_HASH {h: manifestHash(fixture)}`. On `WORLD_NEED {token}`, `POST <httpOrigin>/world?room=tdm:<room>&token=…` with the fixture body as `text/plain`.
- **Flight:** fly a smooth loop (radius 300–900 around a random point inside `VALIDATION` bounds, cruise ≈ 0.6 × `maxSpeed` per frame = ~29 u/s, well under `VALIDATION.maxUnitsPerSec` × `slack`). Send `STATE {p, q, s, hp, mh, f}` at `LIMITS.stateHz` (20 Hz) with jitter, and `PING` every 2 s. On `SPAWN`/`CORRECT`, reset to the given pose. On `BOT_FIRE`, subtract `dmg`; at ≤ 0 send `DOWN {}` and stop STATE until `SPAWN`.
- **Combat:** every 250 ms take the nearest enemy bot from the last `SNAP.bots` (`[id, x, y, z, …]`, team from `BOT_ROSTER`) within ~500 units. Set `f` gun bit and send `BOT_HIT {bot, w: 'bullet', dmg: 4, p: [x, y, z]}` at a human-like hit rate (1–3/s). Every ~8 s send `FIRE {w: 'missile', p, d, tb: botId}`, then a `BOT_HIT` missile ~1 s later. This keeps the server's hit checks, combat, missile ghosts and kill credit on the hot path (PITFALLS #13 "idle bots"). Stay under `LIMITS.maxMsgPerSec` (60).
- **World Manifest fixture:** captured once from the real game, never synthesised. The shape and hash must match `buildManifest()` for a real seed, and units drive bot farming. Use a Playwright script in the `tests/mp-browser.mjs` pattern: open `?mp=ws://127.0.0.1:<port>&room=cap&seed=<N>` against an in-process server and grab `request.postData()` of the `/world` POST. Commit it as `tests/fixtures/manifest-tdm-<N>.json` (~110–215 KB; `ace-trace.json` is 193 KB already). The swarm's HELLO seed must equal the fixture seed, or the server answers 400 (`createRoomWorld expect {seed, mode}`, STATE 01-04).
- **Metrics (client side, per second):** SNAP inter-arrival p50/p99/max (the smoothness the player feels), RTT from PONG, counts of REJECT/CORRECT/close codes/reconnects, bytes in. The generator's own ELU: if it exceeds 0.7, mark the step **generator-bound** (invalid).
- **Scale-out:** `child_process.fork` one worker per `--procs`, rooms partitioned, the parent aggregates rows. Hundreds of clients parsing 3–8 KB SNAPs at 20 Hz is tens of MB/s of `JSON.parse`. That fits a few cores [ASSUMED], and the self-check catches it if not.
- **Orchestration:** for each step, connect → 60 s warm-up (excluded) → 3–5 min measure → disconnect → 30 s cool-down (rooms TTL out). Emit a `{step, phase}` marker row in both the swarm and server NDJSON so the report can join them by time. After the sweep, re-run the highest step that passed for `--hold-min 15`.

### Report and caps (CAP-03)
`scripts/bench-report.mjs` merges `server.ndjson` + `swarm.ndjson` + `pi-health.log` into Markdown + JSON:
- One row per step: rooms, humans, bots, ELU p50/p99 over the window, tick p50/p99/max, loop-delay p99, CPU %, RSS, bytes/s out (app) and NIC, per-room bytes/s, temp max, throttle bits, SNAP inter-arrival p99 (client side), verdict `held`/`broke (<which D-01 rule>)`/`invalid (generator-bound)`.
- Fitted costs (D-03): per-bot tick µs (slope of Sweep B, plus a note on curvature, since target search and collisions may be super-linear), per-room tick µs at 2 humans + 8 bots, per-human cost, per-room RSS MB, per-room egress kbit/s.
- **Redact the host** in the report (print `<server>`). The LAN URL is a private address and the public one a tunnel name, but keep both out by rule.
- Put the human-readable results in `docs/multiplayer/capacity.md` and the raw NDJSON under `.planning/phases/02-live-on-the-pi/bench/` (or gitignored if large).
- **Caps from data:** `capacityRooms = min(cpuRooms, bwRooms, ramRooms)` with `cpuRooms` = the rooms at the highest *held* Sweep A step (×0.8 headroom), `bwRooms = 0.7 × measured upload / per-room NIC egress`, `ramRooms = (MemoryMax − baseline RSS) / per-room RSS`. Write `server/capacity.mjs` exporting a frozen table, e.g. `CAPACITY = { pi5: { maxRooms, maxHumans, maxBotsPerRoom, maxPilotsPerTeam }, 'vps-2gb': {...}, … }`, select it with `--tier pi5`, and enforce it in `join()`. Phase 3 (MATCH-08) reads the selected tier's `maxPilotsPerTeam` / `maxHumans`, e.g. advertised in WELCOME or `/rooms`. Leave `LIMITS.maxPlayers`/`TEAM_SIZE` (protocol.js) as the gameplay values. The capacity caps sit beside them in server code.

## CAP-04: micro-benchmark and VPS table

### `tests/sim-bench.mjs` (headless, deterministic)
- Reuse `hillyWorld()` from `tests/mp-sim.mjs` (move it to a shared helper), or load the manifest fixture through `createRoomWorld`. Build K rooms with `createRoomSim({ world, rng: mulberry32(seed) })` + `createBotDirector(…, { teamSize })` + 2 scripted fake humans (`updateHuman` with a moving pose) so bots fight. Then `sim.step(1)` × 60 × T seconds per room, plus `encode(MSG.SNAP, …)` once per 3 steps (20 Hz) to include serialisation.
- Report µs per room-step, µs per bot-step, and SNAP encode µs, as the median of 3 runs after a 5 s warm-up. Print `os.cpus()[0].model`, `os.arch()`, `node -v`.
- The same seed gives the same work on every machine (BOT-04 determinism), so `speedRatio = µs_pi / µs_target` is a fair single-core ratio.

### VPS (owner rental, D-05)
Hetzner prices after the 2026-06-15 adjustment, Germany/Finland, EUR [CITED: docs.hetzner.com/general/infrastructure-and-availability/price-adjustment]:

| Plan | Arch | vCPU / RAM [CITED: sparecores/search; MEDIUM] | €/hour | €/month |
|---|---|---|---|---|
| CX23 | x86 (shared) | 2 / 4 GB | 0.0088 | 5.49 |
| CX33 | x86 | 4 / 8 GB | 0.0136 | 8.49 |
| CX43 | x86 | 8 / 16 GB | 0.0256 | 15.99 |
| CAX11 | ARM Ampere | 2 / 4 GB | 0.0096 | 5.99 |
| CAX21 | ARM Ampere | 4 / 8 GB | 0.0168 | 10.49 |
| CAX31 | ARM Ampere | 8 / 16 GB | 0.0336 | 20.99 |

Notes:
- Hetzner Cloud has no 2 GB plan; the smallest is 4 GB. The "2 GB" row is a generic tier (other providers), estimated from the per-core ratio with 1 vCPU [ASSUMED mapping].
- Rent **one CX33 and one CAX11 in the same session** (plan 02-07: the CX33's 4 vCPU give the internet swarm more headroom than a CX23 for about half a cent more per hour; it also gives the x86 micro-benchmark): a few cents in total. Per-vCPU speed within a family is assumed equal across sizes [ASSUMED].
- Delete the servers afterwards. Hetzner bills a server until it is deleted, even when stopped [ASSUMED].
- 20 TB traffic is included per plan [CITED: search; MEDIUM].

### One-rental runbook (≤ 60 min)
1. `node tests/sim-bench.mjs` on both VMs, ×3 (10 min).
2. Upload test: the Pi runs `iperf3 -c <vps>` (upload direction from the Pi's view), the VPS runs `iperf3 -s` (5 min). Cross-check with Ookla `speedtest` on the Pi.
3. Internet swarm from the larger VM against `wss://<public host>/`, Sweep A steps up to the bandwidth break, with the server at `--max-per-ip 0` (35 min). Before this run, confirm that Cloudflare Bot Fight Mode is off [ASSUMED risk: it may challenge scripted clients].
4. Copy NDJSON off and delete both VMs.

### Table method
For each tier T (vCPU `n`, RAM `R`):
- `cpuRooms_T = cpuRooms_pi × speedRatio_T` while the server is single-threaded. One process uses one core, so extra vCPUs add nothing until rooms are sharded (`worker_threads` or one process per core, STACK.md). Show a second "if sharded" column `× min(n − 1, …)` as a projection, clearly labelled.
- `ramRooms_T = (R − 0.5 GB OS − baseline RSS) / perRoomRSS`.
- `bwRooms_T = 0.7 × port bandwidth / per-room egress`. Hetzner's port is far above the need, so bandwidth is effectively unlimited; state the monthly traffic as `per-room kbit/s × 2.6 TB/month per Mbit/s`.
- `rooms_T = min(...)`, `humans_T = rooms_T × 10`, `bots_T` from the per-bot cost.
- State the error bars: shared-vCPU steal, ±20 % run-to-run. Key the table by vCPU type and count, not only GB (PITFALLS #13).

## Standard Stack

### Core (already in the repo; no new npm packages)
| Component | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Node.js | 24.x LTS (dev PC has v24.19.0 [VERIFIED: node -v]) | Server, swarm, bench | Pinned major; `setup_24.x` on the Pi |
| `ws` | 8.22.0 [VERIFIED: npm ls] | Server and swarm clients | Already used; `origin` client option, `noServer` + `handleUpgrade` |
| `node:perf_hooks` | built-in | ELU, loop delay, histograms | Stable [CITED: nodejs.org] |
| systemd + journald | OS | Supervision, logs, limits | Existing unit |
| cloudflared | Cloudflare apt repo (latest) | Tunnel (recommended way in) | Official package; arm64 build |
| playwright-core | 1.63.0 [VERIFIED: npm ls] | One-time manifest fixture capture; cross-origin browser tests | Already a devDependency |

### Supporting (OS tools on the Pi/VPS, not npm)
| Tool | Purpose | When |
|---|---|---|
| `vcgencmd` | Throttle bits, temp, clock | Every bench run (login shell sampler) |
| `iperf3` / Ookla `speedtest` | Upload bandwidth | First step + VPS hour |
| `sysstat` (`pidstat`) | Optional cross-check of CPU per process (node, cloudflared) | Bench runs |
| Caddy 2.11 | Not used — DuckDNS + Caddy rejected (D-06) | — |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Cloudflare tunnel | Tailscale Funnel | Rejected (D-06): free, no domain; unknown client IP + unpublished bandwidth |
| Cloudflare tunnel | DuckDNS + Caddy | Rejected (D-06): free; exposes home IP, needs ports, fails under CGNAT |
| Custom swarm | k6/Artillery WS | They can't speak the game protocol (manifest upload, hit claims) without re-implementing it; the custom tool reuses `protocol.js` (CAP-01 says "real protocol module") |
| Single process | `worker_threads` shards | Only if the Pi result shows one core is the limit at the target load (STACK.md) — not this phase unless numbers demand |

**Installation:** none on npm. Pi: `setup_24.x` + `apt install nodejs`; `cloudflared` per the Pi guide Option A.

## Package Legitimacy Audit

No npm/PyPI/crates packages are added in this phase. The `ws`, `selfsigned` and `playwright-core` already in `package-lock.json` are unchanged.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none new) | — | — | — | — | — | — |

System packages come from vendor apt repos already named in the Pi guide (NodeSource `deb.nodesource.com`, Cloudflare `pkg.cloudflare.com`).
**Packages removed due to [SLOP] verdict:** none. **Packages flagged [SUS]:** none.

## Architecture Patterns

### System Architecture Diagram
```text
Player browser (https://szefo94.github.io/VibePilot/?mp)
   │  loads static client from GitHub Pages (master)          ┌── SP (no ?mp): never imports src/mp, src/net
   │  net.js: ?mp → PUBLIC_SERVER (wss://mp.<domain>/)        │
   ▼                                                          
Cloudflare edge (TLS, sets CF-Connecting-IP, absorbs floods)
   │  outbound tunnel (QUIC/HTTP2) from the Pi
   ▼
cloudflared (Pi) ──► http://127.0.0.1:8787 ──► Node server (systemd, Node 24)
                                                  │ HTTP: /rooms (CORS *), /health (trimmed), POST /world (token, IN-03)
                                                  │ upgrade: trusted client IP → per-IP cap → global cap → origin check → ws
                                                  ▼
                                    rooms ─► RoomSim + BotDirector (60 Hz steps inside 20 Hz tick) ─► SNAP per room
                                                  │
                                    --bench: 1 Hz NDJSON (ELU, loop delay, tick hist, per-room tick/bytes, rss, NIC tx, temp)

Load machines (PC on LAN / VPS on internet): tests/swarm.mjs ─► N rooms × (H humans: HELLO, WORLD_HASH, POST /world,
   STATE 20 Hz, PING, FIRE, BOT_HIT, DOWN) ─► swarm NDJSON (SNAP inter-arrival, RTT, rejects, own ELU)
bench-report.mjs: server + swarm + pi-health logs ─► capacity.md + server/capacity.mjs caps ─► Phase 3 MATCH-08
tests/sim-bench.mjs on PC / Pi / VPS ─► µs per bot-step ─► speed ratios ─► CAP-04 table
```

### Recommended file layout (new/changed)
```text
server/
├── server.mjs          # noServer upgrade + caps, trust modes, IN-03/IN-02, --bench, --tier, --bench-team-size
├── geo.mjs             # clientIp(req, mode) with loopback-only trust
├── bench.mjs           # NEW: metrics sampler (perf_hooks, /proc, sysfs) → NDJSON rows
├── capacity.mjs        # NEW: CAPACITY tiers from the measurements
├── sim/botDirector.mjs # { teamSize } option, tier cycling
└── deploy/             # vibepilot-mp.service (flags, hardening), update.sh (master), cloudflared config.yml example
src/net/net.js          # default public server, shared httpOrigin(), needsRoomPick on Pages
src/net/servers.js      # NEW: PUBLIC_SERVER constant (tunnel hostname, no IP)
src/mp/rooms.js         # cross-origin /rooms, path-preserving room links
src/main.js             # gated dynamic import of ./mp/index.js
tests/swarm.mjs         # NEW: CAP-01
tests/sim-bench.mjs     # NEW: CAP-04 micro-bench
tests/fixtures/manifest-tdm-<seed>.json  # NEW: captured real manifest
scripts/capture-manifest.mjs  # NEW: Playwright capture of the manifest
scripts/bench-report.mjs      # NEW: CAP-03 report
docs/multiplayer/capacity.md  # NEW: results + VPS table
docs/multiplayer/server-setup-raspberry-pi.md  # setup_24.x, 127.0.0.1 ingress, flags, bench runbook
```

### Anti-Patterns to Avoid
- **Trusting forwarded headers from anyone.** Trust only when the TCP peer is loopback, and only the header the chosen proxy sets.
- **Per-IP cap without trust behind a tunnel.** Every player looks like 127.0.0.1, so the cap becomes server-wide.
- **Counting connections in `verifyClient` + `connection`.** Parallel handshakes race past the cap; count in the `upgrade` handler.
- **Benchmarking with synthetic or no manifest.** The bots never step (BOT-07: no manifest → no steps), or they skip farming.
- **Load generator on the Pi, or a saturated generator.** Both give false limits; the self-check marks such steps invalid.
- **Committing the DuckDNS name or any IP.** Even the URL `--url` stays a CLI arg; reports redact it.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| TLS/ACME/cert renewal | Node `--tls-cert` + renew loop | Cloudflare edge (D-06) | 6-day certs, renewals, redirects |
| Percentiles | Sorting arrays every second | `perf_hooks.createHistogram` / `monitorEventLoopDelay` | HdrHistogram, O(1) record, stable API |
| Process supervision | pm2 / custom watchdog | systemd `Restart=always` | Already present; journald included |
| Hiding the home IP / DDoS | Rate-limit proxy on the Pi | Cloudflare tunnel | The edge absorbs floods; the home line never gets them |
| WS protocol in the swarm | Hand-written message JSON | `encode`/`decode`/`MSG`/`PROTOCOL_VERSION` from `src/net/protocol.js` | Keeps the swarm in step with v12+ |

**Key insight:** every number in this phase must come from the real server path (sockets, `JSON.stringify`, tunnel). The only place for synthetic work is the CPU-ratio micro-bench, which is a ratio, not a capacity.

## Common Pitfalls

### Pitfall 1: Per-IP cap that caps everyone (or no one)
**What goes wrong:** Behind the tunnel, without trust, all players share 127.0.0.1, so the 7th player is refused server-wide. With trust on a direct port, attackers set `CF-Connecting-IP` themselves.
**How to avoid:** Use trust modes and loopback-only trust, plus a startup warning. Test both paths in `tests/mp-server.mjs`.
**Warning signs:** "server busy" for different players at once; every log line shows 127.0.0.1.

### Pitfall 2: Swarm rejected by the origin check
**What goes wrong:** `ws` clients send no `Origin`; with `--origins` set, `verifyClient` refuses them (server.mjs:124).
**How to avoid:** `new WebSocket(url, { origin: 'https://szefo94.github.io' })` [CITED: ws doc `origin` option].

### Pitfall 3: Bots never fly in the bench
**What goes wrong:** No manifest, a wrong seed (400 on upload), or no human in a room means no sim steps. ELU looks great and the result is wrong.
**How to avoid:** Use the real fixture with matching HELLO seed. The report asserts `bots > 0` and that bot positions change.

### Pitfall 4: `BOT_SLOTS[i]` undefined beyond 5 bots per team
**How to avoid:** Cycle the tiers in the override; add an mp-sim test with `teamSize: 20`.

### Pitfall 5: Node 26 sneaks onto the Pi
**What goes wrong:** The guide's `setup_lts.x` installs 26 after 2026-10-28.
**How to avoid:** Use `setup_24.x` and record `node -v` in the first-step facts.

### Pitfall 6: Hardening flag that kills V8
**What goes wrong:** `MemoryDenyWriteExecute=true` makes Node fail at start (JIT) [ASSUMED].
**How to avoid:** Leave it out; check `systemctl status` after `daemon-reload`.

### Pitfall 7: Throttling invisible inside the service
**What goes wrong:** `PrivateDevices=true` blocks `vcgencmd`; the run reports "no throttle" because it never saw it.
**How to avoid:** Run a sampler outside the service, or use the sysfs/cpufreq fallback; unknown counts as fail.

### Pitfall 8: Single-player changed by the merge
**What goes wrong:** The static `import './mp/index.js'` evaluates 20 MP modules in SP. Any module-load side effect (e.g. Three.js uuid draws, STATE 01-03) shifts `?seed=` maps.
**How to avoid:** Use the gated dynamic import. A browser probe asserts no `/src/mp/`/`/src/net/` requests without `?mp`. Run the existing SP probes and aceTrace on the merged tree.

### Pitfall 9: Room links leave `/VibePilot/`
**What goes wrong:** `new URL('/', location.href)` on Pages goes to `https://szefo94.github.io/?mp=…` (404 or the wrong site).
**How to avoid:** Build links from `location.pathname`; test with a page served under a sub-path in mp-browser.

### Pitfall 10: Version skew after a push
**What goes wrong:** Pages updates on push; the Pi updates only on `update.sh`. Clients see a protocol mismatch.
**How to avoid:** The runbook says push, then `update.sh` at once. The REJECT text already tells players to reload.

### Pitfall 11: Home upload is the real limit
**What goes wrong:** LAN results look great, but the internet path tops out on upload.
**How to avoid:** `bwRooms` from measured upload and NIC egress (not app bytes alone); the internet run from the VPS confirms it.

### Pitfall 12: Cloudflare deploys drop sockets
**What goes wrong:** Occasional mass disconnects [CITED: Cloudflare WS docs].
**How to avoid:** The client already reconnects with backoff (net.js:67-70, 2 s → 30 s). The empty-room TTL of 30 s keeps the room for the rejoin (STATE 01-06).

## Code Examples

### Trusted client IP (geo.mjs)
```js
// Behind a tunnel (cloudflare) or Caddy (xff), only a loopback peer is the proxy; anyone else's headers are ignored.
const LOOPBACK = /^(127\.|::1$|::ffff:127\.)/;
export function clientIp(req, trust = null) {
    const peer = req.socket.remoteAddress || '?';
    let ip = peer;
    if (trust && LOOPBACK.test(peer)) {
        const h = trust === 'cloudflare' ? req.headers['cf-connecting-ip'] : String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1);
        if (typeof h === 'string' && h.trim()) ip = h.trim();
    }
    return ip.startsWith('::ffff:') ? ip.slice(7) : ip;
}
```

### Per-IP + global cap at upgrade (server.mjs)
```js
const wss = new WebSocketServer({ noServer: true, maxPayload: LIMITS.maxMsgBytes });
const perIp = new Map();
http.on('upgrade', (req, socket, head) => {
    const ip = clientIp(req, trustProxy), n = perIp.get(ip) ?? 0;
    const origin = req.headers.origin;
    const originOk = !allowedOrigins.length || allowedOrigins.includes(origin) || origin === `http://${req.headers.host}` || origin === `https://${req.headers.host}`;
    if (!originOk) { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; }
    if ((maxPerIp && n >= maxPerIp) || clients.size >= maxClients) { socket.end('HTTP/1.1 429 Too Many Requests\r\n\r\n'); return; }
    perIp.set(ip, n + 1); // counted before the handshake: parallel upgrades can't race past the cap
    let released = false;
    const release = () => { if (released) return; released = true; const k = (perIp.get(ip) ?? 1) - 1; if (k) perIp.set(ip, k); else perIp.delete(ip); };
    socket.once('close', release);
    wss.handleUpgrade(req, socket, head, ws => { ws.once('close', release); wss.emit('connection', ws, req); });
});
```
(`LIMITS.maxMsgBytes` is `8192` [VERIFIED: src/net/protocol.js:41 `maxMsgBytes: 8192,    // hard cap per message`]; `maxPerIp`/`maxClients`/`trustProxy` are new options [ASSUMED names].)

### IN-03: refuse before reading
```js
if (!uploader) { // no live token: answer now, never read the body
    res.writeHead(403, { ...headers, Connection: 'close' }).end(JSON.stringify({ error: 'no upload token' }), () => req.destroy());
    return;
}
if (uploadsInFlight >= MAX_CONCURRENT_UPLOADS) { room.world.uploading = false; room.world.dropToken(); res.writeHead(503, { ...headers, 'Retry-After': '2', Connection: 'close' }).end('{}', () => req.destroy()); return; }
uploadsInFlight++; // decremented in finish() and on 'close'
```
(`room.world.uploading`, `dropToken()` exist [VERIFIED: server.mjs:658, 661].)

### Bench sampler core (server/bench.mjs)
```js
import { createHistogram, monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { readFileSync } from 'node:fs';
const loop = monitorEventLoopDelay({ resolution: 10 }); loop.enable();
const tickHist = createHistogram(); // µs
let elu = performance.eventLoopUtilization(), cpu = process.cpuUsage(), t0 = performance.now();
export const recordTick = ms => tickHist.record(Math.max(1, Math.round(ms * 1000)));
const temp = () => { try { return +readFileSync('/sys/class/thermal/thermal_zone0/temp', 'utf8') / 1000; } catch { return null; } };
export function row(extra) {
    const e = performance.eventLoopUtilization(elu), c = process.cpuUsage(cpu), now = performance.now(), wallUs = (now - t0) * 1000;
    const r = { t: Date.now(), elu: e.utilization, cpu: (c.user + c.system) / wallUs,
        loopP99ms: loop.percentile(99) / 1e6, tickP50ms: tickHist.percentile(50) / 1000, tickP99ms: tickHist.percentile(99) / 1000,
        tickMaxMs: tickHist.max / 1000, rss: process.memoryUsage().rss, tempC: temp(), ...extra };
    elu = performance.eventLoopUtilization(); cpu = process.cpuUsage(); t0 = now; loop.reset(); tickHist.reset();
    return r;
}
```

### Gated MP import (src/main.js)
```js
// Multiplayer only with ?mp: single-player never fetches or evaluates src/mp or src/net
if (new URLSearchParams(location.search).has('mp')) await import('./mp/index.js');
```

### systemd unit (deltas)
```ini
[Unit]
StartLimitIntervalSec=0
[Service]
ExecStart=/usr/bin/node --max-old-space-size=<from bench> server/server.mjs --origins https://szefo94.github.io --trust-proxy=cloudflare --no-geo --no-mem --tier pi5
StateDirectory=vibepilot
LimitNOFILE=65536
LogRateLimitIntervalSec=30s
LogRateLimitBurst=2000
PrivateDevices=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectKernelLogs=true
ProtectControlGroups=true
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
RestrictNamespaces=true
LockPersonality=true
CapabilityBoundingSet=
# NOT MemoryDenyWriteExecute (V8 JIT)
```

### cloudflared ingress
```yaml
ingress:
  - hostname: mp.<your-domain>
    service: http://127.0.0.1:8787
  - service: http_status:404
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `setup_lts.x` | `setup_24.x` pinned | Node 26 → LTS 2026-10-28 | Avoid an unplanned major jump on the Pi |
| `verifyClient` | `noServer` + `upgrade` + `handleUpgrade` | ws docs discourage `verifyClient` | Caps before the handshake, no race |
| Hetzner CX22/CAX11 old prices | CX23 €5.49/mo, CAX11 €5.99/mo | 2026-06-15 | Rental cost is still cents per hour |
| Pi-served MP client (own origin) | Pages client + cross-origin `wss://` | This phase | One save (PROF phase depends on it) |

**Deprecated/outdated in repo docs:** Pi guide step 4 (`setup_lts.x`); Pi guide ingress `http://localhost:8787`; the guide's claim "GitHub Pages stays single-player"; the guide's clone of `-b multiplayer`; the capacity section ("relay room … 60 MB"), which predates server bots and is to be replaced by measured numbers.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Tailscale Funnel's backend may not see the real client IP (no XFF) | Way in | Moot — Funnel rejected (D-06) |
| A2 | Cloudflare imposes no practical bandwidth cap on this WS traffic; game WS use is within the ToS | Way in | Throttled or policy issue; low |
| A3 | A domain costs ~€10/year | Way in | Owner cost only |
| A4 | Pages (legacy build, `.nojekyll`) serves dot-directories after the ff merge | Branch rule | Only `.planning/` visibility; repo is already public |
| A5 | Pages client cache ~10 min (max-age=600) | Branch rule | Longer protocol-mismatch window after a deploy |
| A6 | A top-level-await dynamic import keeps the same module order as the static import | Pages | MP init ordering bug; covered by test:mp-browser |
| A7 | `/sys/devices/platform/soc/soc:firmware/get_throttled` exists on Pi 5 | Bench | Use the vcgencmd sampler or cpufreq fallback |
| A8 | `MemoryDenyWriteExecute` breaks Node | Pi service | None if left out |
| A9 | `localhost` may resolve to `::1` for cloudflared | Pi service | Tunnel 502s; avoided by using 127.0.0.1 |
| A10 | Per-vCPU speed is equal across sizes within a Hetzner family; billing until deletion | CAP-04 | Table error; small cost |
| A11 | "2 GB tier" maps to 1 vCPU (no Hetzner 2 GB plan) | CAP-04 | The tier row is an estimate |
| A12 | Cloudflare Bot Fight Mode (if on) may challenge the VPS swarm | Runbook | Internet run fails; check the setting first |
| A13 | A few cores can drive hundreds of swarm clients | Swarm | Generator-bound steps (self-check catches it) |
| A14 | `maxPerIp = 6`, journald 14-day retention, 200 MB cap are sensible defaults | Exposure | Owner preference |
| A15 | Pi has 16 GB RAM (guide says so; not verified) | First step | RAM limit row; recorded in the first step |

## Open Questions (RESOLVED)

1. **Way in.** Will the owner buy a domain for the Cloudflare tunnel?
   - **RESOLVED → D-06:** Cloudflare named Tunnel on the owner's own domain. Tailscale Funnel and DuckDNS + Caddy are rejected; no Funnel probe is needed. HOST-02 is reworded in REQUIREMENTS.md. Plans 02-01 (domain + tunnel), 02-02 (trust mode, ingress example) and 02-06 (go-live).
2. **Branch rule.** One trunk or keep `multiplayer`?
   - **RESOLVED → D-07:** single trunk. `master` is fast-forwarded to `multiplayer` behind an owner checkpoint, then `multiplayer` is retired; ROADMAP branch notes for later phases are updated (plan 02-06).
3. **Humans per room in Sweep A.** D-02 says "spread over rooms" but not how many per room.
   - **RESOLVED → plan 02-05** (`tests/swarm.mjs --per-room`, default 2: 2 humans + 8 bots, the bot-heavy typical case) **and plan 02-07** (Sweep A at 2 per room plus one step at 5 per room at the highest held human count, which gives the per-human cost). The report records the choice.
4. **A "Multiplayer" button in the SP start menu on Pages?**
   - **RESOLVED → D-08:** no button; MP is reached through the `?mp` link only, and the MP code is imported only when `?mp` is present (plan 02-03).
5. **Should the Pi keep serving the game?**
   - **RESOLVED → D-09:** no. Visiting the Pi's own address redirects to the Pages site (`--client-url`, with `mp=wss://<its host>/` in the link); the Pi serves only the WebSocket, `/rooms`, `/health` and `POST /world` (plan 02-02). Without `--client-url` (LAN/dev) the server still serves the game as before.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js (dev PC) | swarm, bench, tests | ✓ | v24.19.0 | — |
| ws / playwright-core | swarm / capture, browser tests | ✓ | 8.22.0 / 1.63.0 | — |
| Chromium for browser suites | test:browser, test:mp-browser, manifest capture | needs `BROWSER_PATH` (unset in this shell) | — | set BROWSER_PATH as in Phase 1 |
| gh CLI | (read-only checks) | ✓ | — | — |
| ssh (to the Pi) | deployment | ✓ | — | — |
| iperf3 (PC) | upload test | ✗ | — | run iperf3 on the Pi + VPS only, or Ookla speedtest on the Pi |
| cloudflared (Pi) | HOST-02 | unknown (owner) | — | none — D-06 fixes the tunnel as the way in (owner installs it in 02-01 / 02-06) |
| Node 24 on the Pi | HOST-01 | unknown (owner first step) | — | `setup_24.x` |
| Raspberry Pi 5 + active cooler + 27 W PSU | CAP-03 | owner hardware (cooler/PSU unverified) | — | Without the cooler, D-01 fails by throttling |
| Rented VPS (Hetzner) | CAP-04, internet swarm | owner account | — | No fallback: D-05 locks a real rental |
| Domain on Cloudflare | Tunnel | owner action (D-06) | — | none — the owner buys it (plan 02-01) |

**Missing with no fallback:** the owner's VPS hour (D-05), Pi access for the HOST-01/02 checkpoints.
**Missing with fallback:** iperf3 on the PC (use speedtest on the Pi).

## Validation Architecture

(`workflow.nyquist_validation` is `false` in `.planning/config.json`; included because the orchestrator asked for it.)

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Custom Node scripts with PASS/FAIL lines (no test runner); Playwright-core for browser suites |
| Config file | none (scripts in `package.json`) |
| Quick run command | `npm run lint && npm run test:mp` |
| Full suite command | `npm run lint && npm run test:mp && npm run test:sim && npm run test:browser && npm run test:mp-browser` (browser suites with `BROWSER_PATH`) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| HOST-03 | 7th connection from one IP refused (429); different `CF-Connecting-IP` values accepted only from loopback with `trust:'cloudflare'`; a spoofed header ignored without trust; global `maxClients` refuses; count drops on close | integration | `npm run test:mp` (new `perIpCap*` checks in tests/mp-server.mjs) | ❌ add |
| HOST-03 / IN-03 | untokened POST /world gets 403 before the body is read (socket closed quickly); 5th concurrent upload gets 503 | integration | `npm run test:mp` | ❌ add |
| HOST-03 / IN-02 | a second WORLD_HASH on a connection is ignored (no log, no vote) | integration | `npm run test:mp` | ❌ add |
| HOST-04 | page served from origin A connects to server B via `?mp=ws://B`; room picker lists B's `/rooms`; manifest POST cross-origin succeeds; links keep the sub-path | browser | `npm run test:mp-browser` (new cross-origin case, static server on a 2nd port under `/VibePilot/`) | ❌ add |
| HOST-04 | SP without `?mp` requests no `/src/mp/` or `/src/net/` files; SP probes + aceTrace pass on the merged tree | browser + node | `npm run test:browser && npm run test:sim` | partial (add request-log probe) |
| HOST-04 | bare `?mp` on a `*.github.io` host picks `PUBLIC_SERVER` | unit (browser) | `npm run test:mp-browser` (route a fake github.io host via Playwright `route`) or a pure-function test of the URL picker | ❌ add |
| CAP-02 | `startMpServer({ bench })` emits rows with elu, tickP99ms, rss, per-room bytes, counts | integration | `npm run test:mp` | ❌ add |
| CAP-02 | `teamSize: 20` director fills 40 bots with valid tiers | unit | `node tests/mp-sim.mjs` | ❌ add |
| CAP-01 | swarm smoke: 2 rooms × 2 humans for ~10 s against an in-process server; manifests accepted, bots step, 0 REJECT, SNAP inter-arrival recorded | integration | `node tests/swarm.mjs --self-test` (or a check in test:mp) | ❌ add |
| CAP-04 | sim-bench runs a 5 s smoke and prints µs/bot-step | smoke | `node tests/sim-bench.mjs --quick` | ❌ add |
| HOST-01 | service restarts after `kill -9` and after reboot | manual (Pi) | `sudo systemctl kill -s KILL vibepilot-mp; sleep 5; systemctl is-active vibepilot-mp`; `sudo reboot` then `curl -fsS 127.0.0.1:8787/health` | manual |
| HOST-02 | phone on mobile data joins from Pages over `wss://`, no cert warning | manual | owner checklist | manual |
| CAP-03 | 15-min hold meets D-01 | manual run + automated report | `node scripts/bench-report.mjs …` verdict column | manual |

### Sampling Rate
- **Per task commit:** `npm run lint && npm run test:mp`
- **Per wave merge:** full suite (with `BROWSER_PATH`)
- **Phase gate:** full suite green on `multiplayer` and on the fast-forwarded `master`, before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `tests/fixtures/manifest-tdm-<seed>.json` + `scripts/capture-manifest.mjs` (needed by swarm tests)
- [ ] Shared `hillyWorld()` helper (from tests/mp-sim.mjs) for sim-bench
- [ ] Cross-origin harness in tests/mp-browser.mjs (second static server under `/VibePilot/`)

## Security Domain

`security_enforcement: true`, ASVS level 1, block on high.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No accounts (project constraint) |
| V3 Session Management | partial | Single-use World Manifest tokens (existing) |
| V4 Access Control | yes | Origin allow-list; host-only/serverBots message gates (existing); upload token bound to client+room |
| V5 Input Validation | yes | `decode` reviver + per-field checks (existing); trust-mode header parsing |
| V7 Error handling & logging | yes | No IP geolocation in prod (`--no-geo`); journald retention + rate limit; IN-02 |
| V9 Communications | yes | TLS at the Cloudflare edge (D-06); Node on loopback only |
| V11/V13 Business logic / API DoS | yes | Per-IP + global caps, msg budget 60/s, `maxPayload` 8192, IN-03 upload cap |
| V14 Configuration | yes | systemd sandboxing, `ufw` SSH-only, no secrets in git (tunnel credentials JSON stays in `/etc/cloudflared`) |
| V6 Cryptography | no | Nothing hand-rolled; TLS by the proxy |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Connection flood from one IP | DoS | Per-IP cap at upgrade; global cap; edge absorption |
| Spoofed `CF-Connecting-IP` / `X-Forwarded-For` | Spoofing | Trust only from a loopback peer, only the proxy's header |
| Home IP disclosure | Info disclosure | Tunnel; no IPs in repo/docs/reports (T-01-30) |
| Slow/large untokened `/world` bodies | DoS | IN-03: refuse before reading; concurrent cap |
| Log flooding via hash flips | DoS / Repudiation | IN-02: first hash per connection; journald rate limit |
| Multi-tab majority-vote manifest swap (WR-06) | Tampering | First-hash-only + per-IP cap reduce votes; full fix out of scope |
| Swarm/bench flags left on in production | EoP / DoS | `--bench-team-size` refused without `--bench`; production unit has no bench flags; `--max-per-ip 0` only in bench drop-ins |
| Compromised Pi → LAN | EoP | Unprivileged user, sandboxing, SSH keys only, optional guest VLAN |
| Tunnel credential leak | Spoofing | `/etc/cloudflared/*.json` root-only, never committed |
| Supply chain | Tampering | No new npm deps; vendor apt repos only |

## Sources

### Primary (HIGH confidence)
- Repo files read this session: `server/server.mjs`, `server/geo.mjs`, `server/dashboard.mjs`, `server/memwatch.mjs` (head), `server/deploy/vibepilot-mp.service`, `server/deploy/update.sh`, `server/sim/botDirector.mjs`, `server/sim/roomSim.mjs` (header/constants), `src/net/protocol.js`, `src/net/net.js`, `src/mp/rooms.js`, `src/mp/worldManifest.js`, `src/mp/index.js` (head + init), `tests/mp-server.mjs` (head), `tests/mp-sim.mjs` (head), `docs/multiplayer/server-setup-raspberry-pi.md`
- `gh api repos/szefo94/VibePilot/pages` and repo visibility; `git rev-list`, `git diff --stat`, `git ls-tree`
- [Node.js v24 perf_hooks](https://nodejs.org/docs/latest-v24.x/api/perf_hooks.html): ELU, monitorEventLoopDelay, createHistogram
- [Raspberry Pi OS docs, vcgencmd](https://www.raspberrypi.com/documentation/computers/os.html): get_throttled bit table
- [Hetzner price adjustment 2026-06-15](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/)
- [Cloudflare WebSockets](https://developers.cloudflare.com/network/websockets/) and [Cloudflare HTTP headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/)
- [Caddy reverse_proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)
- [Tailscale Funnel](https://tailscale.com/docs/features/tailscale-funnel), [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve)
- [ws documentation](https://github.com/websockets/ws/blob/master/doc/ws.md)

### Secondary (MEDIUM confidence)
- Quick tunnel limits (200 in-flight, random URL): [flaviocopes.com quick tunnels](https://flaviocopes.com/cloudflare-quick-tunnels/), search summary
- Cloudflare 100 s idle behaviour: [websocket.org Cloudflare guide](https://websocket.org/guides/infrastructure/cloudflare/), [stackharbor](https://stackharbor.com/en/knowledge-base/cffix-websockets-sse-behind-cloudflare/)
- Hetzner plan specs: [Spare Cores CX23](https://sparecores.com/server/hcloud/cx23), [CX33](https://sparecores.com/server/hcloud/cx33)
- NodeSource on trixie arm64: [computingforgeeks](https://computingforgeeks.com/nodejs-24-debian/), Node-RED forum
- Funnel ports/bandwidth secondary: [SSD Nodes](https://www.ssdnodes.com/learn/tailscale-funnel-limits-and-ports)
- Project research: `.planning/research/STACK.md`, `.planning/research/PITFALLS.md` (#9–#13)

### Tertiary (LOW confidence)
- Funnel client-IP behaviour (PR discussions in search results); sysfs throttle path; Pages dot-dir serving and cache age

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. No new packages; the APIs are from official docs.
- Architecture (Pages wiring, caps, bench, swarm): HIGH. Derived from code read this session.
- Way-in comparison: MEDIUM. Cloudflare and Caddy facts are from official docs; Funnel's client IP is unknown.
- Capacity method: MEDIUM-HIGH. The method is sound; the numbers come only from the runs.
- Pitfalls: HIGH for code-derived ones, MEDIUM for hosting ones.

**Research date:** 2026-10-03
**Valid until:** ~2026-11-02. Node 26 LTS lands 2026-10-28, and hosting prices change.
