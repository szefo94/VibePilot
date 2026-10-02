# Stack Research

**Domain:** Browser 3D flight-combat game (vanilla ES modules + vendored Three.js r164, no build step) with a Node.js `ws` multiplayer server moving to server-authoritative bots on a Raspberry Pi 5
**Researched:** 2026-10-02
**Confidence:** MEDIUM-HIGH overall (package versions HIGH from the npm registry; Three-in-Node HIGH, verified locally; hosting/TLS and mobile-browser facts MEDIUM, cross-checked web sources)

**Scope:** Only what this milestone adds. The existing stack (Three.js r164, `ws` 8.22, `selfsigned`, Playwright, ESLint, the binary `src/net/protocol.js`, the systemd unit in `server/deploy/`) is in `.planning/codebase/STACK.md` and is not re-researched here.

**The short version:** add almost no dependencies. Everything this milestone needs is already in Node 24 and the browser (`node:worker_threads`, `perf_hooks`, `node:test`, `--cpu-prof`, Pointer Events, DeviceMotion, localStorage). The two real additions are **Node 24 LTS** (on the Pi and on the dev PC) and **Caddy 2.11** as the TLS front on the Pi. The main engineering work is a **DOM-free `src/sim/` layer**. It is a refactor, not a library.

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended | Confidence |
|------------|---------|---------|-----------------|------------|
| **Node.js** | **24.x LTS** (pin the major) | Runtime on the Pi and on the dev PC | Node 18 (local) reached end of life in April 2025, and Node 20 in April 2026. Node 24 is LTS with support until 2028-04-30 (maintenance from 2026-10-20). Node 26 becomes Active LTS on 2026-10-28. Moving to 24 now also removes the Playwright-on-Node-18 workaround (backlog H1). Re-evaluate 26 after the milestone. Do not use `setup_lts.x` on the Pi, which would silently jump to 26; use `setup_24.x`. | MEDIUM (multiple dated sources) |
| **Three.js r164 (vendored `three.module.min.js`)**, imported directly in Node | r164 (unchanged; npm latest is 0.186.1, do not upgrade) | Vector/Quaternion/Matrix/Object3D/Box3 math for the headless bot sim | **Verified locally:** `import('three.module.min.js')` in Node 18 works without any DOM. `Vector3`, `Quaternion`, `Object3D.updateMatrixWorld`, even `Mesh`+`BoxGeometry`+`Box3.setFromObject` run fine, and 1e6 `applyQuaternion` take about 12 ms. Only `WebGLRenderer`, canvas and textures need a DOM. The vendored file is the single source of truth, so browser and server run identical math. | HIGH (verified) |
| **`ws`** | 8.22.0 (current latest, already installed) | WebSocket server, and the client for the load-test swarm | Already in use, current, and handles hundreds of connections easily. The server imports `src/net/protocol.js` today, so swarm clients can reuse the exact binary encoder. Keep `perMessageDeflate` off (the `ws` server default): compressing 20 Hz binary snapshots costs CPU on the Pi and saves little. | HIGH (npm registry) |
| **systemd** (already used: `server/deploy/vibepilot-mp.service`) | OS-provided | Process manager, restart, resource limits, logs (journald) | It already exists and is hardened (`ProtectSystem=strict`, `MemoryMax`). It gives restart-on-crash, boot start, `journalctl`, and cgroup CPU/RAM limits for free. Adding pm2 would be a second supervisor on top of systemd. | HIGH |
| **Caddy** | 2.11.x (latest v2.11.6, 2026-10-01) | TLS termination (WSS/HTTPS) and reverse proxy in front of Node on the Pi | Gets and renews Let's Encrypt certificates on its own, including **IP-address certificates** (generally available since 2026-01-15, `shortlived` profile only, 160 h lifetime, supported in Caddy 2.11). It proxies WebSockets transparently with no extra config. Node stays on `127.0.0.1:8787` and never handles certificates. A single static ARM64 binary, installed from the official apt repo. | MEDIUM (LE announcement + Caddy community + FrankenPHP write-up) |

### Supporting Libraries

The default answer is "none". Each row says when, if ever, to add it.

| Library | Version | Purpose | When to Use | Confidence |
|---------|---------|---------|-------------|------------|
| `node:worker_threads` (built in) | Node 24 | Move room simulation off the socket thread | **Only if** the benchmark shows the main thread's event-loop utilization above ~50% at target load. Design `RoomSim` as a plain `step(dt)` object from day one so it can move into a worker later without a rewrite. | HIGH |
| `node:perf_hooks` (built in): `performance.eventLoopUtilization()`, `monitorEventLoopDelay()` | Node 24 | Per-process saturation metrics during load tests | Always, in the server's benchmark/metrics mode. ELU is the right "how full is this core" number for a single-threaded server. Loop-delay p99 shows tick jitter. | HIGH |
| `process.cpuUsage()`, `process.memoryUsage()`, `process.resourceUsage()` (built in) | Node 24 | CPU time and RSS per sampling window | Always. Sample every 1 s and divide by rooms, players and bots to get per-unit costs. `server/memwatch.mjs` and `server/dashboard.mjs` already sample some of this; extend them rather than adding `pidusage`. | HIGH |
| `node --cpu-prof` (built in) | Node 24 | CPU flame profile of the bot sim on the Pi | When a tick blows its budget. Open the `.cpuprofile` in Chrome DevTools. No `clinic`/`0x` needed. | HIGH |
| `node:test` + `node:assert` (built in) | Node 24 | Unit tests for the pure `src/sim/` modules (flight step, AI decisions, CTF rules, save migrations) | Use for new sim and persistence logic. These modules run in Node without a browser, so tests take milliseconds and need no Playwright. | HIGH |
| `bufferutil` | 4.1.0 | Native WebSocket frame masking/unmasking for `ws` | **Skip by default.** Add only if `--cpu-prof` on the Pi shows `ws` unmasking as a hotspot. It is a native addon (ARM64 prebuild risk) and the gain is small at these message sizes. `utf-8-validate` is not needed on Node 18.14 or newer (`ws` uses `buffer.isUtf8`). | MEDIUM |
| `idb-keyval` | 6.3.0 | Promise wrapper over IndexedDB | **Not needed.** Consider it (vendored as one ES file) only if a future feature stores blobs bigger than a few hundred KB (replays, ghost tracks). Progression saves are a few KB. | HIGH (version), recommendation opinionated |

### Development / Ops Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| **Custom swarm load generator** (`tests/load/swarm.mjs`, uses `ws` + `src/net/protocol.js`) | Simulates N rooms x M players that JOIN, report STATE at the real client rate and FIRE, and measures received SNAP rate and bytes | Recommended over Artillery and k6. The protocol is a custom binary format, and only a Node client can import `protocol.js` unchanged, so swarm clients send byte-identical traffic. Run it from the **PC, not the Pi**, so the generator does not steal the server's CPU. Use `worker_threads` in the swarm if one PC process cannot drive more than ~500 sockets. |
| **Server bench mode** (`--bench` flag or `/metrics` JSON endpoint) | The server writes one CSV/JSON row per second: rooms, players, bots, ELU, loop-delay p50/p99, tick ms p50/p99/max, CPU %, RSS, heap, bytes in/out per second (global and per room) | This produces the capacity numbers. The data sources mostly exist already (`dashboard.mjs` tracks tick time and traffic; `memwatch.mjs` tracks memory). |
| **Headless sim micro-bench** (`tests/sim-bench.mjs`) | Runs K rooms x B bots of `RoomSim.step()` with no networking and reports µs per bot-tick | Run the **same script** on the dev PC, the Pi 5 and (optionally) a 1-hour rented VPS. This gives a measured CPU ratio for extrapolating to VPS tiers instead of guessing from Geekbench. |
| `sysstat` (`pidstat -u -r -h 1 -p <pid>`), `vcgencmd measure_temp` / `get_throttled` | OS-level cross-check on the Pi during load runs | `apt install sysstat`. Record `get_throttled` (must stay `0x0`) and temperature during every run, because a throttling Pi produces false capacity numbers. An active cooler is mandatory for sustained benchmarks. |
| `ifstat` / `vnstat` (optional) | NIC-level bandwidth cross-check | App-level byte counters are enough. Use these only to confirm them, including WebSocket/TLS framing overhead behind Caddy. |
| ESLint `no-restricted-globals` + `no-restricted-imports` (existing ESLint 10) | Enforce that `src/sim/**` never touches `window`, `document`, `localStorage`, or imports `core/scene.js`, `ui/*`, `audio.js`, `effects/*` | No new dependency. One flat-config block turns the sim/DOM boundary from a convention into a lint error, which matters because browser modules and shared code are edited on `master` and merged later. |

---

## How each question is answered

### (1) Deterministic flight/AI/combat in Node, sharing ES modules with the browser

**Recommendation: extract a DOM-free `src/sim/` layer that the browser and the server both import. Bootstrap Three's math as the `THREE` global in Node the same way `src/core/three.js` does in the browser.**

- **Three in Node works today (verified).** The blocker is the import graph, not Three. `rival.js` imports 25 modules (including `core/scene.js`, `ui/labels.js`, `ui/notifications.js`, `effects/effects.js`). `core/scene.js` runs `document.createElement('canvas')` and `new WebGLRenderer` at import time, and `world/terrain.js` imports `scene`. A single transitive import of `core/scene.js` crashes Node.
- **Pattern:** split each system into a pure state+step half (`src/sim/flight.js`, `src/sim/botBrain.js`, `src/sim/weaponsSim.js`, `src/sim/heightfield.js`) and a thin view half that stays in `src/entities/`, `src/player/`, `src/effects/` and syncs a mesh from sim state. The sim emits events (hit, kill, fire) through a callback or queue. The view layer and the network layer subscribe to them. Sim modules never call notifications, audio, or effects.
- **Node bootstrap** (`server/sim-env.mjs`, imported first):
  ```js
  import * as T from '../three.module.min.js';
  globalThis.THREE = { ...T };  // mirrors src/core/three.js (minus ColorManagement, irrelevant headless)
  ```
  The game code uses the `THREE` global, so this keeps sim modules unchanged between environments. ES module evaluation order guarantees it runs before the sim modules when it is the first import.
- **Terrain on the server:** split `world/terrain.js` into a pure seeded heightfield (`heightAt`, `maxHeightNear`, `heightGrid`) and the mesh builder. Server bots need `heightAt` to avoid flying into mountains. Today the server "knows no terrain".
- **RNG:** the browser patches the global `Math.random` with mulberry32 (`src/debug/seed-random.js`). On the server, **never patch `Math.random` globally**, because many rooms share one process. Give each `RoomSim` its own mulberry32 instance (copy the 6-line function into `src/sim/rng.js`) and pass it in. No `seedrandom` or `pure-rand` needed.
- **Determinism, scoped correctly:** with server authority, clients render server snapshots, so bit-exact lockstep across browsers is **not** required. Do not chase it. `Math.sin`/`cos`/`atan2` results can differ between JS engines (V8 in Chrome and Node vs JavaScriptCore in Safari vs SpiderMonkey). What matters: a fixed timestep on the server (accumulator plus fixed `dt`, e.g. 1/60 s sub-steps inside a 20 Hz network tick), a seeded RNG per room, and the same code paths. That keeps the game reproducible in tests (`node:test` with a fixed seed gives the same outcome).
- **Do not** use Node module-loader hooks (`module.register`/`registerHooks`) to stub `scene.js` and the DOM in production. It is a tempting shortcut that hides the coupling and breaks the first time a stubbed module is actually called. It is acceptable only as a throwaway spike to measure bot cost before the refactor.

### (2) Load-testing the `ws` server and measuring CPU/RAM/bandwidth per room

**Recommendation: a custom Node swarm (`ws` + `protocol.js`) on the PC, plus built-in Node metrics on the server, plus a pure-sim micro-bench run on the PC, the Pi, and a rented VPS for calibration.**

- **Measurement matrix (each cell is a 2-3 minute steady-state run after warm-up):** rooms ∈ {1, 2, 4, 8, 16, 32} × humans per room ∈ {0, 2, 5, 10} × bots per room ∈ {0, 4, 8, 16}. Record ELU, tick p99, CPU %, RSS, and egress bytes per second. Derive **cost per bot-tick (µs)**, **cost per human (µs per tick)**, **RAM per room (MB)**, and **egress per room (kbit/s)**.
- **Capacity rule:** a room-hosting process is "full" when tick p99 exceeds about 50% of the 50 ms budget, or ELU exceeds about 0.7. Hitting 100% causes snapshot jitter long before the server crashes. Set the bot cap from these numbers.
- **Bandwidth is likely the binding limit at home.** The existing guide estimates 1–2 Mbit/s **upload** per full room. Server-side bots add bot snapshots to every client's stream. Measure egress per room, compare it with the owner's measured upload speed, and cap rooms accordingly.
- **Extrapolating to 2/4/8/16 GB VPS tiers:** RAM is unlikely to be the limit (a relay room is about 60 MB today, per `server-setup-raspberry-pi.md`). The limits are **vCPU count × per-core speed** and **bandwidth**. Method: (a) per-core capacity = rooms at the threshold on one Pi core; (b) per-core speed ratio = `sim-bench` µs/bot-tick on the Pi ÷ the same on the VPS, measured on a 1-hour rental (Pi 5 Geekbench 6 single-core is about 770; typical x86 VPS vCPUs are roughly 1.5–2.5× faster per core, ARM Ampere vCPUs about 1.3–1.5×; **LOW confidence, measure it**); (c) cores scale only if the server shards rooms across `worker_threads` or processes. Without that, every tier is capped at one core. Write the estimate as a table of `min(CPU-bound, RAM-bound, bandwidth-bound)` per tier, with the typical vCPU count paired with each RAM tier.
- **Why not Artillery (2.0.34) or k6:** both are good HTTP/WS tools, but they would need the binary protocol re-implemented inside their scripting layers (k6's `k6/websockets` supports ArrayBuffer and is stable, but it cannot import Node modules). Artillery also pulls in a very large dependency tree. A 150-line swarm that imports the real `protocol.js` is cheaper and more accurate. `autocannon` is HTTP-only and the wrong tool.

### (3) Hosting the Node server on a Raspberry Pi 5 at a home public IP

**Recommendation: Raspberry Pi OS Lite 64-bit, Node 24 via NodeSource `setup_24.x`, the existing systemd unit (Node on 127.0.0.1:8787), and Caddy 2.11 on :443/:80 as the TLS front. The certificate type depends on whether the home IP is static.**

| Situation | TLS / name approach | Notes |
|-----------|---------------------|-------|
| **Static public IPv4** (no domain) | **Caddy + Let's Encrypt IP certificate**: site address is the bare IP; `tls { issuer acme { profile shortlived } }` | Valid for 160 h. Caddy renews about every 2 days automatically. Validation is **http-01 or tls-alpn-01 only** (no dns-01), so the router must forward **TCP 443 (and 80)** to the Pi. Rate limit: 5 certificates per identical identifier set per 7 days, so **persist Caddy's data dir** (`/var/lib/caddy`) and never wipe it in deploy scripts. |
| **Dynamic public IPv4** (typical home ISP) | **DuckDNS** free subdomain (`vibepilot.duckdns.org`), updated by a 5-minute systemd timer or cron `curl`, + Caddy with a normal Let's Encrypt certificate for that name | An IP certificate would break whenever the ISP changes the IP, and clients would need the new IP. A DDNS name survives IP changes. The http-01 challenge works on the forwarded port, so no DNS plugin or custom Caddy build is needed. Alternatives: dynv6 (also free); avoid No-IP's free tier (it requires monthly confirmation). |
| **CGNAT** (router WAN IP ≠ the IP shown by `curl ifconfig.me`) | Port forwarding cannot work. Keep the **existing** Cloudflare Tunnel / Tailscale Funnel options from `docs/multiplayer/server-setup-raspberry-pi.md` | Check this **first**, before any port-forwarding work. Alternatively ask the ISP for a public IPv4, or use IPv6 (Let's Encrypt IP certificates support IPv6, but many mobile clients lack v6). |

- **Why TLS is mandatory, not optional:** (a) the game on GitHub Pages is HTTPS, so browsers block `ws://` as mixed content and it can only reach `wss://`; (b) **tilt controls need a secure context** (DeviceMotion/DeviceOrientation, and iOS `requestPermission()`); (c) `selfsigned` certificates force every player to click through a warning, so keep them only for LAN tests.
- **Why Caddy and not Node doing TLS itself:** the server already supports `--tls-cert/--tls-key`, but certificates that expire every 6 days require an ACME client and a reload loop. Caddy does that, plus HTTP→HTTPS redirect, plus WebSocket proxying, with a 3-line config. The alternatives are certbot (supports IP certificates since 3/2026) + a reload hook + Node TLS, which is more moving parts, or `acme.sh`, which is fine but needs the same glue.
- **systemd additions to the existing unit:** `Environment=NODE_ENV=production`, `LimitNOFILE=65536`, keep `MemoryMax` but raise it to fit the bench numbers, and add `--max-old-space-size` below `MemoryMax`. Also add `CPUWeight=` if the Pi does other work. Run Caddy as its own packaged service (`caddy.service`). The server's `--trust-proxy` flag already exists for `X-Forwarded-For` behind Caddy.
- **Origins:** start the server with `--origins https://<user>.github.io,https://<pi-host>`. With the IP or DDNS name, the origin check is the main barrier against random web pages connecting.
- **Router and firewall:** forward TCP 443 → Pi:443 and TCP 80 → Pi:80. Open only 22 (LAN-only if possible), 80 and 443 in `ufw`. Never forward 8787. Give the Pi a DHCP reservation so the forward survives router reboots.

### (4) Persisting pilot progression in the browser

**Recommendation: localStorage, one versioned JSON document under a namespaced key, read and written through the existing `src/core/storage.js` wrapper. Add a sequential migration chain and an export/import save code. Do not use IndexedDB.**

- **Why localStorage:** the save is small (XP, level, unlocks, campaign chapter flags, stats; well under 50 KB against a ~5 MB quota). Sync reads at boot keep the menu logic simple, and `storage.js` already handles denied storage and memory fallback. **IndexedDB is no more durable:** Safari/WebKit's 7-day ITP rule deletes **all** script-writable storage (localStorage and IndexedDB together) for sites not interacted with in 7 days of browser use, unless the site is a Home Screen web app. IndexedDB only adds async complexity.
- **Schema pattern** (`src/game/save.js`, pure and unit-tested with `node:test`):
  - One key, e.g. `vp.save` (prefix it: every `*.github.io/<repo>` project of the same user shares the `https://<user>.github.io` origin and its localStorage).
  - Shape `{ v: <int>, createdAt, updatedAt, pilot: {...}, campaign: {...}, stats: {...} }`.
  - `MIGRATIONS = [m0to1, m1to2, ...]`: on load, run `MIGRATIONS[v..current]` in order, then **validate and clamp every field** (`Number.isSafeInteger`, known enum values), since saves are user-editable. Then write back.
  - Before migrating, copy the raw old value to `vp.save.bak`. If parsing fails, keep the corrupt string in `vp.save.corrupt` and start fresh; never throw at boot.
  - Write on meaningful events (match end, mission end, unlock), not every frame.
  - Multiple tabs: listen to the `storage` event and reload the in-memory save, so the last writer does not silently overwrite a newer save.
- **Durability:** call `navigator.storage.persist()` once after the first earned progress. It is supported in Chrome and Safari 17+, decided automatically, with no prompt. Also offer **Export / Import save code** (base64 of the JSON, plus a checksum) in settings. That is the only real protection against Safari eviction and "cleared site data", and it lets players move a pilot between devices without accounts.
- **Origin pitfall (roadmap-relevant):** the save is per origin. Single-player runs on `https://<user>.github.io/...`, while multiplayer today is served from the Pi (`location.host` decides the WSS URL in `src/net/net.js`). **These are different origins, so the same player has two separate saves.** To make "progression carries across matches" true, MP clients should load the game from the one canonical origin (Pages) and connect with `?mp=wss://<pi-host>/`. `net.js` already supports this, but the MP code lives on the `multiplayer` branch, which Pages does not deploy. Resolve this in the roadmap (deploy MP client code to Pages behind `?mp`, or accept split saves).

### (5) Mobile tilt and virtual-joystick input

**Recommendation: no libraries. Pointer Events for the virtual pad; `devicemotion` `accelerationIncludingGravity` (gravity vector) for tilt, compensated for `screen.orientation.angle`; iOS permission requested from the "Play" tap.**

- **Virtual pad:** extend the existing on-screen wheels using Pointer Events (`pointerdown`/`move`/`up`/`cancel`, `setPointerCapture`, track by `pointerId` for multi-touch), `touch-action: none` on the control layer, and `passive: false` only where `preventDefault` is needed. Presets are data: `{ id, leftPad: 'stick'|'throttle-slider', rightPad, tilt: off|pitch|pitch+roll, deadzone, expo, sensitivity, layout positions }` stored in the settings key. **Do not add nipplejs** (1.0.4 exists): it would need vendoring as a non-module script, and the game already has a remappable wheel implementation to build on.
- **Tilt:** prefer the gravity vector (`DeviceMotionEvent.accelerationIncludingGravity`, low-pass filtered with α≈0.15–0.25) over `deviceorientation` beta/gamma Euler angles. Euler angles hit gimbal lock and axis swaps near vertical, and their meaning changes with landscape-left vs landscape-right. Rotate the vector by `screen.orientation.angle` (90 or 270) and listen to `screen.orientation` `change`. **Recentre** by storing a reference gravity vector on tap and steering from the delta, apply deadzone and expo curve, and clamp. Keep the existing accelerometer path if it already does this, and audit it against these points.
- **Permissions (iOS):** `DeviceMotionEvent.requestPermission()` (and `DeviceOrientationEvent.requestPermission()` if used) **must be called inside a user-gesture handler** (the Play/Start tap) and only works in a **secure context**. Feature-detect `typeof DeviceMotionEvent.requestPermission === 'function'`. If permission is denied, fall back to the virtual-pad preset and show a one-line hint.
- **Platform gaps to design around (iOS Safari 26):** no `screen.orientation.lock()` (show a "rotate to landscape" overlay instead), no `navigator.vibrate` (haptics are Android-only; feature-detect and no-op), and no element fullscreen on iPhone (Android can use `requestFullscreen()` + `screen.orientation.lock('landscape')`). Do not use the Generic Sensor API (`GravitySensor`, `Accelerometer` classes): it is Chromium-only.
- **Testing:** emulation (Chrome DevTools sensors, Playwright `isMobile`/`hasTouch`) can check layout and pointer logic. **Preset quality can only be judged on real phones**, as PROJECT.md already says. Plan for a manual test matrix of at least one iPhone and one Android.

---

## Installation

```bash
# Dev PC (Windows): install Node 24 LTS (nodejs.org installer or `winget install OpenJS.NodeJS.LTS`, then check `node -v` is v24)
# No new npm runtime dependencies:
npm install            # ws 8.22.0 + selfsigned 5.5.0 stay as they are

# Raspberry Pi 5 (Raspberry Pi OS Lite 64-bit)
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -   # pin major 24, NOT setup_lts.x
sudo apt install -y nodejs git sysstat
# Caddy from the official apt repo (debian-keyring/cloudsmith instructions on caddyserver.com/docs/install)
sudo apt install -y caddy
```

Example `/etc/caddy/Caddyfile`. Static-IP variant first, DDNS variant commented:

```caddyfile
203.0.113.7 {                       # your public IPv4
    tls {
        issuer acme {
            profile shortlived      # required for IP-address certificates
        }
    }
    reverse_proxy 127.0.0.1:8787    # WebSocket upgrade is proxied automatically
}
# vibepilot.duckdns.org {
#     reverse_proxy 127.0.0.1:8787
# }
```

Optional, only if profiling demands it:

```bash
npm install bufferutil@4.1.0     # native ws masking; ARM64 build risk, measure first
```

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Custom `ws` swarm reusing `protocol.js` | Artillery 2.0.34 / k6 (`k6/websockets`) | If the protocol becomes JSON or a standard one, or if you need distributed cloud load generation |
| Caddy 2.11 TLS front | certbot / acme.sh + Node `--tls-cert` | If you must avoid a second daemon; accept writing a renew-and-reload hook (6-day certificates) |
| Caddy + port forward | Cloudflare Tunnel / Tailscale Funnel (already documented) | Under CGNAT, if the owner does not want to expose the home IP, or if they buy a domain (Cloudflare Tunnel also hides the IP and absorbs abuse) |
| DuckDNS for a dynamic IP | Let's Encrypt IP certificate | Only if the ISP gives a static IP |
| In-process `RoomSim` | `worker_threads` per room shard | When ELU > 0.5 at target load, or for VPS tiers with more than 1 vCPU |
| Multiple Node processes (one per core, rooms pinned per process, Caddy path/port routing) | `worker_threads` | If shared in-process state (room list) is easier to split by process than to message across threads; both work, so pick one after the benchmark |
| localStorage | IndexedDB (`idb-keyval` vendored) | Only for large binary data (replays, ghost tracks) |
| Built-in Pointer Events pad | nipplejs 1.0.4 | Never for this project: an existing implementation and no build step |
| Gravity vector (devicemotion) | `deviceorientation` beta/gamma | Acceptable if the existing tilt code uses it and passes real-phone tests; don't rewrite working code for purity |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Upgrading Three.js to 0.186 | r164 is pinned on purpose (last release with `useLegacyLights`; see `src/core/three.js`). An upgrade changes the visuals and gains nothing for headless math | Keep the vendored r164, import the same file in Node |
| Patching global `Math.random` on the server | Many rooms share one process; one global seed destroys per-room reproducibility | One mulberry32 instance per `RoomSim` |
| Node loader hooks or a jsdom/happy-dom shim to run browser modules unchanged | Hides DOM coupling, adds a heavy dependency, and breaks on the first real DOM call in a hot path | The `src/sim/` split, enforced by ESLint rules |
| Headless WebGL (`headless-gl`, `node-canvas`) on the Pi | The server never renders; native builds on ARM are painful | Math-only Three |
| A physics engine (cannon-es, Rapier, ammo.js) | The arcade flight model is custom and deterministic already. An engine changes the flight feel and adds a WASM/large dependency | Existing flight code moved into `src/sim/flight.js` |
| pm2 / forever / nodemon in production | A second supervisor over systemd, its own log rotation, extra RAM | The existing systemd unit (+ journald) |
| uWebSockets.js / socket.io / Colyseus / Geckos.io | Not needed at this scale (tens of rooms). uWS is a native binary installed from GitHub, not npm. socket.io/Colyseus impose their own protocol and room model over the existing one. Geckos (WebRTC) needs UDP/TURN through a home router | `ws` 8.22 |
| `perMessageDeflate: true` | CPU cost per message on the Pi, little gain on binary snapshots, a known source of memory fragmentation in `ws` under load | Keep it off; shrink payloads by quantizing in `protocol.js` |
| JSON/msgpack for snapshots | The binary protocol already exists and is smaller | Extend `protocol.js` (quantized positions, compressed quaternions, per-client interest culling if bandwidth binds) |
| Self-signed certificates for public play | Every player sees a scary warning; iOS players will not get past it, and tilt needs a trusted secure context | Caddy + Let's Encrypt (IP certificate or DDNS) |
| Exposing port 8787 or running Node as root on :443 | Bypasses TLS; root plus a public socket is a needless risk | Node on 127.0.0.1, Caddy on 443 |
| `setup_lts.x` NodeSource script on the Pi | Silently moves to Node 26 when it becomes LTS (2026-10-28) on the next reinstall | `setup_24.x` (pin the major) |
| IndexedDB "for durability" | Same Safari eviction as localStorage, more async code | localStorage + `navigator.storage.persist()` + export code |
| `screen.orientation.lock`, `navigator.vibrate`, Generic Sensor API as hard requirements | Unsupported on iOS Safari 26 | Feature-detect; rotate overlay; Android-only haptics |

## Stack Patterns by Variant

**If the benchmark shows one Pi core handles the target (e.g. 8 rooms × 10 slots with bots) at ELU < 0.5:**
- Keep a single process, with `RoomSim` in-process.
- Because sharding adds cross-thread messaging and complexity for no gain.

**If one core saturates before the target:**
- Shard rooms across `worker_threads` (each worker owns whole rooms, including their sockets' sim state). The main thread keeps HTTP, `/rooms`, the room → worker map and the socket I/O, and forwards decoded messages. Or run one process per core behind Caddy.
- Because Node runs JavaScript on one core. The Pi 5's other three cores sit idle otherwise, and VPS extrapolation to more vCPUs is only valid with sharding.

**If the home IP is dynamic or behind CGNAT:**
- DuckDNS + Caddy (dynamic), or the existing Cloudflare Tunnel / Tailscale Funnel (CGNAT).
- Because Let's Encrypt IP certificates name one IP, and port forwarding cannot traverse CGNAT.

**If upload bandwidth, not CPU, is the binding limit:**
- Quantize snapshots, send distant planes at a lower rate (interest management), and cap rooms by measured egress.
- Because a home connection's upload is usually 10–50 Mbit/s and is shared with the household.

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| Node 24.x | ws 8.22.0, selfsigned 5.5.0, playwright-core 1.63.0, ESLint 10.x | Moving from Node 18 to 24 also fixes the Playwright workaround. Check `globals` 17 has the `node` set used by `eslint.config.js` (it does today) |
| three r164 `three.module.min.js` | Node 18 to 24 | Verified on Node 18.14 locally (math, Object3D, BufferGeometry, Box3). Do not import `WebGLRenderer`-dependent paths from sim code |
| Caddy 2.11.x | Let's Encrypt `shortlived` profile, IP identifiers | Profile support and IP certificates in 2.11; an IPv6 IP-certificate fix landed later in 2026, so stay on the latest 2.11.x |
| ws 8.x server | Browser `WebSocket`, `ws` client (swarm) | `perMessageDeflate` off on both sides; `maxPayload` already set from `LIMITS.maxMsgBytes` |
| iOS Safari 13+ to 26 | `DeviceMotionEvent.requestPermission()` | Required from a user gesture on a secure origin |
| Safari 17+ | `navigator.storage.persist()` | Granted automatically based on interaction; the Home Screen web app is the documented exemption from 7-day eviction |

## Sources

- npm registry (`npm view`, 2026-10-02): ws 8.22.0, bufferutil 4.1.0, utf-8-validate 6.0.6, artillery 2.0.34, autocannon 8.0.0, clinic 13.0.0, pidusage 4.0.1, idb-keyval 6.3.0, dexie 4.4.6, nipplejs 1.0.4, three 0.186.1, selfsigned 5.5.0, playwright-core 1.63.0, pm2 7.0.4: **HIGH**
- Local verification: Node 18.14 importing `C:/Programowanie/VibePilot/three.module.min.js`, r164 math, Object3D, Mesh/BoxGeometry/Box3 work headless: **HIGH**
- Codebase reads: `server/server.mjs` already imports `src/net/protocol.js`; `src/core/scene.js` touches `document` at import; `src/world/terrain.js` imports `scene`; `server/deploy/vibepilot-mp.service`; `docs/multiplayer/server-setup-raspberry-pi.md`: **HIGH**
- [Node 26 Active LTS on Oct 28](https://bex.co/blog/2026/09/26/node-26-active-lts-builder-default-bump-git-push-paas), [Node.js EOL dates](https://endoflife.ai/article-nodejs-eol), [HeroDevs Node EOL](https://www.herodevs.com/blog-posts/node-js-end-of-life-dates-you-should-be-aware-of): **MEDIUM**
- [Let's Encrypt: 6-day and IP Address Certificates are Generally Available (2026-01-15)](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability), [Certbot IP certs (EFF, 2026-03)](https://www.eff.org/deeplinks/2026/03/certbot-and-lets-encrypt-now-support-ip-address-certificates), [Help Net Security](https://www.helpnetsecurity.com/2026/01/20/lets-encrypt-6-day-tls-certificates/): **MEDIUM**
- [Caddy issue #7399 (IP cert with shortlived)](https://github.com/caddyserver/caddy/issues/7399), [Caddy community: shortlived certificates](https://caddy.community/t/shortlived-certificates-from-lets-encrypt/33399), [FrankenPHP/Caddy 2.11 IP HTTPS](https://laravel-news.com/frankenphp-https-ip-address), Caddy releases API (v2.11.6, 2026-10-01): **MEDIUM**
- [WebKit: Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/), [MDN storage quotas and eviction](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria): **MEDIUM**
- [caniuse: screen orientation lock](https://caniuse.com/wf-screen-orientation-lock), [caniuse: navigator.vibrate](https://caniuse.com/mdn-api_navigator_vibrate): **MEDIUM**
- [k6/websockets docs](https://grafana.com/docs/k6/latest/javascript-api/k6-websockets/): **MEDIUM**
- [Benchmarking Raspberry Pi 5 (raspberrypi.com)](https://www.raspberrypi.com/news/benchmarking-raspberry-pi-5/), [Pi forums GB6 ~764-774 single-core](https://forums.raspberrypi.com/viewtopic.php?t=363656): **MEDIUM** for the Pi figure; **LOW** for the VPS speed ratios (an estimate to replace with the `sim-bench` calibration run)

---
*Stack research for: VibePilot milestone (server bots, capacity, CTF/co-op, progression, campaign, mobile controls)*
*Researched: 2026-10-02*
