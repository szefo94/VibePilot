# Pitfalls Research

**Domain:** Browser 3D flight-combat game (vanilla JS + Three.js r164, no build step) with a bot-filled Node `ws` multiplayer server hosted on a home Raspberry Pi 5
**Researched:** 2026-10-02
**Confidence:** MEDIUM overall. Codebase-derived findings are HIGH because they come from reading the code directly. Platform and hosting facts were cross-checked against official or multiple sources (MEDIUM). Design advice for aerial CTF and bot difficulty is MEDIUM to LOW: it comes from analogous games and has not been measured in VibePilot.

Phase labels below are descriptive because the roadmap does not exist yet. The roadmapper should map them to real phase numbers:
`CORE` headless core extraction · `SRVBOT` server-authoritative bots · `HOST` hosting/TLS/exposure · `BENCH` capacity benchmark · `LOOP` match loop + rotation · `CTF` · `COOP` co-op vs bots · `PROG` progression persistence · `CAMP` SP campaign · `MOBILE` mobile controls · `PC` PC controls/backlog.

---

## Critical Pitfalls

### Pitfall 1: Doing the headless-core refactor on the `multiplayer` branch

**What goes wrong:**
Moving bots to the server means splitting `src/entities/rival.js`, `src/player/flight.js`, `src/world/terrain.js` and `src/combat/*` into pure logic and a rendering layer. Those files are shared code that lives on `master`. If the split is made on `multiplayer` (where `server/` lives), every later `master → multiplayer` merge conflicts with the moved code. Single-player keeps the old monolith, so the fork becomes permanent.

**Why it happens:**
Server work naturally happens where the server is, and the refactor feels like "multiplayer work".

**How to avoid:**
Make the CORE phase a `master`-only phase. Extract the pure modules (flight integration, rival AI decisions, terrain `heightAt`, hit shapes, seeded RNG) on `master`, keep SP working and deployed, then merge into `multiplayer`. The server-side runner (`server/sim/*.mjs`) is the only code that should be written on `multiplayer`. Gate the CORE phase on "SP browser probes pass on master".

**Warning signs:**
A commit on `multiplayer` touches `src/entities/rival.js` or `src/player/flight.js`. A merge from `master` produces conflicts in shared files.

**Phase to address:** CORE (must come before SRVBOT).

**Confidence:** HIGH (branch policy in PROJECT.md and memory).

---

### Pitfall 2: Importing browser modules into Node and hitting top-level side effects

**What goes wrong:**
`rival.js` imports `core/scene.js`, `ui/labels.js`, `ui/notifications.js`, `ui/threatTone.js`, `effects/effects.js`, `combat/resources.js` (meshes and materials) and `player/plane.js`. It also calls `document.getElementById('rival-warning')` at module top level (line 105). `terrain.js` imports `scene`. As a result, `import` from Node crashes before any logic runs. Stubbing `document` and `window` globally makes the crash go away but hides real dependencies. The server then silently builds meshes, materials and CanvasTextures per bot (`flag.js` uses `document.createElement('canvas')`).

**Why it happens:**
The no-build-step ES module design makes "just import it from Node" look free. Three.js math classes really do work in Node, which encourages the assumption that the rest does too.

**How to avoid:**
- Pure modules import only `config.js`, the THREE math classes (`Vector3`, `Quaternion`, `Matrix4`; never `Object3D` or `Mesh`) and other pure modules. Enforce this with an ESLint `no-restricted-imports` rule on a `src/sim/**` (or similar) folder that bans `core/scene.js`, `ui/**`, `effects/**`, `audio.js` and `document`/`window` globals.
- Represent a bot as a plain state object (`{ pos, quat, vel, speed, hp, ai }`). The browser `Object3D` becomes a view that copies from it, so bots never depend on `au.group.localToWorld`.
- Add a Node smoke test (`node tests/sim-headless.mjs`) that imports every `src/sim` module with no DOM shim. If it fails, the build fails.

**Warning signs:**
`globalThis.document = …` or `jsdom` appears in server code. Server RSS grows per bot. `THREE.Mesh` appears in a server heap snapshot.

**Phase to address:** CORE.

**Confidence:** HIGH (imports read from `rival.js`, `terrain.js`, `flag.js`).

---

### Pitfall 3: Forking bot logic into a server copy

**What goes wrong:**
Under time pressure the server gets a "simplified" `serverBot.mjs` that reimplements rival flight and AI. Single-player aces (Ace Hunt) and MP bots then drift apart: balance fixes, the BACKLOG boss/AI tuning and bug fixes land in one copy only. The MP bots feel different from SP aces, and the CONCERNS.md scratch-vector aliasing bugs get duplicated.

**How to avoid:**
Use a single AI/flight implementation in `src/sim/` that both the browser (SP and the old host path during transition) and the server import. Do not migrate behaviour while moving it: the first SRVBOT milestone is "the same AI, now ticking in Node". Retune afterwards.

**Warning signs:**
A server file has more than about 100 lines of flight math. A tuning constant is defined in two places.

**Phase to address:** CORE and SRVBOT.

**Confidence:** HIGH.

---

### Pitfall 4: Partial authority, where bots are on the server but their world is still on the host

**What goes wrong:**
Today the host simulates the bots, the moving world units (`WORLD`, 2 Hz), the bosses and minions (`BOSS`), the collectibles bots heal on, and bot-vs-bot fights. TDM bots also farm enemy-base units to level up (`rival.js` "farms", `coop.js` sync). If only the bots move to the server, either:
- the server bots cannot see units, collectibles or bosses, so their behaviour changes (no farming, no healing), or
- they keep querying the host, so the host-leave problem the move was meant to fix comes back through another path.

Co-op (shared Ace Hunt plus the Freaky plot) still breaks on host leave.

**How to avoid:**
Inventory what each mode's bots read and write: targets, units, collectibles, flag, bosses. Decide explicitly, per mode, what becomes server-owned in this milestone. The recommended cut is TDM and CTF bots fully server-side, with bot farming of base units either dropped or replaced by a server-side XP trickle. Co-op enemies become server-side as part of COOP. Bosses stay host-simulated, with host migration as a documented, known limitation. Write this boundary into the SRVBOT phase success criteria.

**Warning signs:**
A server bot code path calls something that needs `groundUnits`, `collectibles` or `airUnits` from `registry.js`. "Host" logic is still required in a mode marked "server-authoritative".

**Phase to address:** SRVBOT (decision) and COOP.

**Confidence:** HIGH (`bots.js` header, `protocol.js` MSG table).

---

### Pitfall 5: The server knows no terrain, so bots fly into islands and the flag drops underground

**What goes wrong:**
The server "knows no terrain" (PROJECT.md), but bot AI calls `heightAt()` for terrain avoidance (rival.js imports it), and CTF needs it to place dropped flags. Without terrain on the server, bots crash into peaks. Clamping bots to a safe altitude makes them trivially predictable and unable to chase low flyers.

There is also a subtler risk. The server must generate the same terrain from the seed as every client. V8 implements `Math.sin` and `Math.exp` identically on every platform (Node on ARM matches Chrome on x86). Safari (JavaScriptCore) and Firefox can differ in the last bits. If terrain generation has a discrete threshold (place an islet if noise > x), a one-ulp difference can move an islet on iPhones only. The server-side bot would then fly through a mountain the iPhone player sees.

**How to avoid:**
- Make `terrain.js`'s field generation and `heightAt` pure and seeded (no `scene` import, no `Math.random`) so the server can import it.
- Add a terrain checksum to JOIN: the client sends a hash of `heightGrid` samples, and the server compares it with its own hash and logs a mismatch with the user agent. Run this check in the MP browser suite on WebKit, not just Chromium.
- Check `Math.random` usage in terrain and populate code. Seeded generation must use the project's seeded RNG everywhere.

**Warning signs:**
Bot deaths with no shooter (`BOT_DOWN` without a killer). Players report "bot flew through the hill". The checksum differs only for Safari or Firefox user agents.

**Phase to address:** CORE (pure terrain) and SRVBOT (checksum).

**Confidence:** HIGH that terrain is needed. MEDIUM on cross-engine float drift (a known class of issue; whether it bites depends on VibePilot's generator).

---

### Pitfall 6: Chasing determinism or client-side bot prediction

**What goes wrong:**
The team tries to run the same bot sim on the client "for smoothness" and correct it from the server, a lockstep or predict-reconcile approach. Bot AI is full of `Math.random()` (break direction, aim spread, hit rolls, waypoints; 9+ call sites in `rival.js`) and depends on unsynchronised inputs (other players' interpolated positions), so client and server copies diverge within a second. That produces constant snapping, which looks worse than plain interpolation.

**How to avoid:**
Clients never simulate server bots. Use the existing pattern: snapshot interpolation with `INTERP_DELAY` (150 ms in `bots.js`) plus a capped extrapolation (at most 250 ms of dead reckoning, then freeze). Determinism is only needed for map generation (Pitfall 5), not for bots.

**Warning signs:**
A plan step says "run AI on both sides". Visible bot rubber-banding.

**Phase to address:** SRVBOT.

**Confidence:** MEDIUM.

---

### Pitfall 7: Bot behaviour changes silently when the tick rate drops from 60 fps to 20–30 Hz

**What goes wrong:**
In the browser, `updateRival(au, dt)` runs every rendered frame (about 60 Hz). On the server it will tick at the server rate (currently `tickHz: 20`). Any logic that does "at most one X per update" becomes rate-limited by the tick. Examples are one gun round per call (`w.burstLeft--` once per call), one missile-lock step, or one flare check. Bot DPS and turn behaviour change by up to 3×, and nobody notices because nothing errors. The reaction clock (`ai.react = tier.reactInterval`) is already time-based, which is good. The burst and fire path needs checking.

Steering also changes: a large `dt` with a PD-style turn controller overshoots and oscillates (wobbling bots), and larger `dt` with ballistic integration changes bomb drop points.

**How to avoid:**
- Run the sim on the server at a fixed internal step (for example 30 Hz, or 60 Hz sub-stepped inside a 20 Hz network tick, reusing the "deterministic bounded sub-steps" the player flight already has). Decouple the sim rate from the snapshot rate.
- Write a headless parity test: run one bot duel for 60 s of simulated time at 60 Hz and at the server step, then compare rounds fired, hits, average speed and turn radius within a tolerance band. `tests/boss-balance.mjs` is the precedent for this kind of measured test.

**Warning signs:**
Server bots "never shoot", or fly in visibly squarer turns. Kill rates per bot drop after the migration.

**Phase to address:** SRVBOT.

**Confidence:** MEDIUM (mechanism confirmed in code; magnitude unmeasured).

---

### Pitfall 8: Getting hit validation wrong for player-shoots-bot and bot-shoots-player

**What goes wrong:**
Today the shooter's client detects hits on its interpolated view of the bot (drawn about 150 ms in the past) and sends `BOT_HIT`. The server only clamps damage (`min(200, …)`). After the move, the tempting "proper" fix is to validate hits against the bot's current server position. A bot doing 150 m/s is about 20–30 m away from where the shooter saw it, so legitimate hits get rejected and gunfights feel broken. The opposite mistake is full server-side lag compensation (rewinding every bot and raycasting every bullet on the Pi). That is costly, and pointless because bullets are client-simulated.

In the other direction, bots currently fire real bullets only at the host's local plane (`T.local`) and use a skill hit roll against remote players. On the server every player is remote, so the host loses physical bullets and everyone gets dice rolls. The hit roll ignores the player's evasive manoeuvring, which feels unfair ("I was dodging and still got hit").

**How to avoid:**
- Keep "favour the shooter": the client claims the hit and the server sanity-checks it. Checks are that the shooter is alive, the bot is alive, the fire rate and ammo are plausible, and the claimed hit point is within weapon range plus a tolerance of the bot's position somewhere in the last ~300 ms. Keep a ring buffer of 6–10 past bot positions per bot; that is cheap.
- For bot guns against players, make the hit roll depend on geometry: angle-off-tail, range, the target's angular rate as seen by the bot, and whether flares are active. Do not use skill alone. Bot missiles stay server-simulated, and the server applies the hit. Flares still need to be reported by the client with a timestamp (`flareAt` exists).

**Warning signs:**
"My bullets go through bots" reports. A high server reject count on `BOT_HIT`. Mobile players dying to bots at the same rate whether they evade or not.

**Phase to address:** SRVBOT.

**Confidence:** MEDIUM.

---

### Pitfall 9: Bandwidth growing as O(players × bots) of verbose JSON over home upload

**What goes wrong:**
The protocol is JSON (`encode = JSON.stringify`). A `BOT` entry `{id,name,lvl,team,p[3],q[4],s,hp,mh,f,tg}` is about 130–160 bytes. At 10 Hz to every human:
- TDM 5 humans + 5 bots: 5 × 5 × 150 B × 10 Hz ≈ 37 KB/s for bots, plus player `SNAP`s at 20 Hz, giving about 0.8–1 Mbit/s per room (matching the setup doc's 1–2 Mbit/s).
- Co-op with 4 humans and 30 enemies: 4 × 30 × 150 × 10 ≈ 180 KB/s, about 1.5 Mbit/s per room for bots alone.
- Raising the bot cap is quadratic in room size. Home upload, not the Pi's CPU, will be the first wall.

Turning on `permessage-deflate` to compensate costs CPU and causes zlib memory fragmentation in Node under concurrency (documented in `ws`).

**How to avoid:**
- Split static from dynamic fields: send `name`, `lvl`, `team` and `mh` only on spawn or change (a `BOT_META` message). Send dynamic fields as positional arrays, `[id, x, y, z, qx, qy, qz, qw, s, hp, flags]`, with the existing rounding. That alone is roughly a 3× reduction.
- Encode each room snapshot once and send the same string to all clients. `server.mjs` already does this for `SNAP`; do not lose it by building per-client payloads (interest management is not worth it at 10 players).
- Keep `permessage-deflate` off unless measured.
- Budget bandwidth in BENCH: bytes per second per room as a function of humans and bots, and the upload Mbit/s it implies.

**Warning signs:**
The dashboard traffic sparkline grows faster than linearly with bots. Lag spikes appear when a second room fills.

**Phase to address:** SRVBOT (format) and BENCH (measure).

**Confidence:** HIGH for the arithmetic. The per-entry byte size is estimated from the `protocol.js` field list.

---

### Pitfall 10: One Node thread runs every room, and empty rooms keep burning CPU

**What goes wrong:**
- Node runs every room's sim on one core. The Pi 5's other three cores sit idle. A heavy tick in one room (a missile salvo, or O(n²) target search with many bots) delays message handling for every room, which shows up as input lag and late snapshots everywhere.
- Rooms with zero humans keep simulating bots forever. With up to 32 rooms, abandoned rooms quietly eat the budget.
- Per-tick allocations (`new THREE.Vector3` in waypoints, `flagWaypoint()` clones, `{...}` snapshot objects) cause GC pauses that stall all rooms at once. CONCERNS.md already lists hot-path allocations.
- `setInterval(tick, 50)` drifts and bunches under load; the sim then sees irregular `dt`.

**How to avoid:**
- Suspend the sim when a room has 0 humans. Destroy the room after N seconds empty.
- Run a fixed-step accumulator driven by `performance.now()`, and clamp catch-up steps (drop time rather than spiral).
- Pre-allocate per-bot scratch vectors (owned per bot, not the shared `_sv1`/`_sv2`/`_sv3`, which is also the aliasing fix in CONCERNS.md).
- Design for `worker_threads` (one worker per N rooms) but do not build it until BENCH shows that one core is the limit.
- Track p99 tick time and event-loop lag (`perf_hooks.monitorEventLoopDelay`) on the dashboard, not just average and max.

**Warning signs:**
Tick time rises with no players connected. Periodic 20–100 ms spikes in tick max (GC). Event-loop delay p99 above about 10 ms.

**Phase to address:** SRVBOT and BENCH.

**Confidence:** HIGH.

---

### Pitfall 11: WSS without a domain (mixed content, self-signed certs, dynamic IP, and origin churn)

**What goes wrong:**
- The game on GitHub Pages is HTTPS, so browsers block `ws://` outright as mixed content. `wss://` with the existing self-signed `--tls` cert fails silently: a WebSocket TLS error gives no "proceed anyway" prompt. The "open `https://ip:8787` first and accept the warning" workaround is fragile on desktop and unworkable for most phone users.
- Let's Encrypt has issued IP-address certificates since January 2026 (GA), but only with the 6-day `shortlived` profile. Renewal must be fully automated, and the HTTP-01 or TLS-ALPN-01 challenge needs inbound port 80 or 443 reachable. Some ISPs block those ports.
- Orange fibre in Poland gives a dynamic public IPv4, and the default IPv6 config can put IPv4 behind CGNAT (464XLAT). When the IP changes, the cert no longer matches, the shared URL dies, and any localStorage tied to the IP origin is gone (Pitfall 15).
- Free wildcard DNS (`sslip.io`, `nip.io`) shares one Let's Encrypt rate-limit bucket across all users because it is not on the Public Suffix List, and sslip.io has exhausted it before.
- Tailscale Funnel works without a domain, but it relays through DERP with unpublished, non-configurable bandwidth limits. Quick Cloudflare tunnels (`trycloudflare.com`) give a new random URL every run.
- Chrome now gates connections from public origins to private IPs and `.local` names (Local Network Access, extended to WebSockets around Chrome 147). LAN testing from the Pages site to `wss://192.168.x.x` triggers a permission prompt or a block.
- NAT loopback: the owner, at home, connecting to his own public IP may fail if the router does not hairpin, so "it works for friends but not for me", or the reverse.

**How to avoid:**
Make a decision in HOST before building anything that depends on the URL. The recommended order:
1. A free DuckDNS-style subdomain (on the PSL, so it has its own rate-limit bucket, and it supports DNS-01) with Caddy or certbot, plus a dynamic-DNS updater. This gives a stable name and survives IP changes. A domain is not a hard requirement here, only a free name.
2. Let's Encrypt IP cert via Caddy or certbot with the `shortlived` profile, plus a watchdog for IP changes. This is only acceptable if the IP is effectively static.
3. A Cloudflare named tunnel (needs a domain) remains the zero-port-forward option already documented.

Whatever the choice: terminate TLS in Caddy rather than Node, add the Pages origin to `--origins`, and confirm the router gives a real public IPv4 (WAN IP equals what-is-my-IP, and is not in `100.64.0.0/10`) before planning around port forwarding.

**Warning signs:**
"Works on my laptop, not on my phone". WebSocket `1006` close codes with no server log. Cert-expiry errors 6 days after setup. WAN IP in `100.64.x.x`.

**Phase to address:** HOST, and early, because PROG (storage origin), MOBILE (tilt needs a secure context) and all real-phone testing depend on it.

**Confidence:** MEDIUM (LE GA and Funnel limits come from official or secondary sources; the ISP facts come from Polish forums).

---

### Pitfall 12: Exposing the home network

**What goes wrong:**
Port-forwarding Node directly puts the owner's home IP in every player's DevTools. Gamers DDoS hosts they dislike, and a home connection has no mitigation. Node's static file server, `/health`, `/rooms` (CORS `*`) and the WS upgrade become internet-facing. A connection flood or slow-loris attack takes the household offline. The Pi sits on the same LAN as personal devices, so a compromise means lateral movement. The server also geolocates player IPs via ip-api.com (plain HTTP, free tier non-commercial) and logs them: a privacy liability if logs are shared.

**How to avoid:**
- Prefer an outbound tunnel (which hides the home IP) when possible. If port-forwarding, forward only 443 to Caddy, never SSH or 8787.
- Keep Node bound to `127.0.0.1` behind the proxy. Add per-IP connection caps and message-rate caps in `server.mjs` (beyond `maxMsgBytes`), plus an idle-timeout on unauthenticated sockets.
- Put the Pi on a guest VLAN or a separate network if the router supports it.
- Default geolocation off (`--no-geo`) for the public deployment. Log rotation via journald limits.

**Warning signs:**
Unknown IPs hitting `/` paths outside the whitelist. Connection counts far above player counts. The household notices the internet dropping during game nights.

**Phase to address:** HOST.

**Confidence:** MEDIUM.

---

### Pitfall 13: Benchmark mistakes that produce a wrong bot cap and bad VPS estimates

**What goes wrong:**
- **Average instead of tail.** The average tick is fine while p99 blows the 50 ms budget during missile salvos.
- **Idle bots.** Benchmarking bots that patrol but never fight. Combat (target search, missiles, hit rolls, respawns) is the expensive path.
- **No real sockets.** Measuring the sim without real WebSocket clients skips `JSON.stringify`, `ws.send` and TCP backpressure costs.
- **Wrong machine for the load generator.** Running it on the Pi itself steals CPU. Running the benchmark on the Windows dev PC and scaling by guess is no better.
- **Thermal throttling.** Ignoring it: the Pi 5 throttles without the Active Cooler or under a weak PSU (`vcgencmd get_throttled`). Short runs miss heat soak.
- **Wrong axis for VPS tiers.** RAM is almost never the limit for this server (a room is about 60 MB). VPS tiers sold by RAM ("2/4/8/16 GB") differ mainly in vCPU count and type. Shared vCPUs have steal time, and a single-threaded Node process cannot use extra vCPUs without workers.
- **Ignoring bandwidth.** It is the real limit at home, while it is plentiful on a VPS.

**How to avoid:**
- Build a headless load tool (`tests/mp-load.mjs`) that runs from another machine. It opens N real WS clients that fly scripted paths and fire, and it creates rooms with configurable humans and bots.
- Report p50, p99 and max tick, event-loop delay p99, RSS, bytes out per second, and CPU temperature and throttle state, sustained for 15+ minutes per configuration.
- Define capacity as "max rooms × bots where tick p99 stays under 50% of budget and no throttling".
- Extrapolate to VPS by single-core score ratio (Pi 5 is about 770–900 Geekbench 6 single-core) and by worker count, stated with explicit error bars. Better still, rent a cheap VPS for an hour and run the same tool to calibrate; that is a test, not a deployment.

**Warning signs:**
A capacity number with no percentile attached. A benchmark shorter than 5 minutes. A VPS table keyed only by GB.

**Phase to address:** BENCH (after SRVBOT, before raising bot caps or adding co-op hordes).

**Confidence:** HIGH for the method. MEDIUM for the Geekbench figures.

---

### Pitfall 14: Aerial CTF that is uncatchable, suicidal, or stalemated

**What goes wrong:**
- **Uncatchable carrier.** Planes cannot stop, and a same-speed tail chase never closes. A carrier at max speed with dive boost escapes every chaser (the "Tribes capper" problem, only worse because there is no terrain friction).
- **Suicidal pickups.** A low pickup next to a solid pole (`flag.js` makes the pole a collision cone) at speed means pilots die grabbing the flag. A tiny pickup radius makes pickups feel random.
- **Dropped flags in bad places.** A flag dropped when the carrier dies over the sea or a mountain can land in water or inside terrain. The server needs terrain to place it (Pitfall 5).
- **Stalemates.** With classic "both flags taken, nobody can score", matches never end.
- **Base camping.** Spawn camping and flag-base camping by a parked orbit of defenders, or by bots that all pick "defend".
- **Pickup races.** Client-detected pickups from two players arrive at once; whoever's packet wins is arbitrary.

**How to avoid:**
- Handicap the carrier: speed capped at about 80–85% of max, no dive boost, no flares (or one), always visible on everyone's radar, and possibly no missiles. Halo's precedent is that carriers cannot use their main weapon.
- Make the pickup a generous fly-through volume (a ring or sphere of 30–50 m radius) placed clear of the pole, with a minimum altitude so it cannot be grabbed while skimming the sea.
- Server-authoritative flag state machine: `home → carried(by) → dropped(pos, returnAt) → home`. The server arbitrates pickup by first valid claim and computes drop positions with `max(heightAt, waterLevel)` plus an offset. Auto-return after about 20–30 s or when dropped unreachable.
- Add a stalemate breaker: a time limit with captures-then-tiebreak, and after N minutes both carriers get slower and revealed.
- Base AA defence (existing base turrets) punishes camping near an enemy flag. Spawn protection lasts a few seconds.
- Bot roles: assign roles per team (1–2 attack, 1 defend, rest intercept the carrier). Retarget all non-carrier bots to the enemy carrier when your flag is taken.

**Warning signs:**
Average capture time under 30 s (carrier too strong) or a capture rate near zero (too weak). Many deaths within 50 m of the pole. Matches hitting the time limit at 0–0.

**Phase to address:** CTF.

**Confidence:** MEDIUM (design analogues from Halo and Tribes; numbers are starting points to tune by playtest and bot-vs-bot simulation).

---

### Pitfall 15: Progression saves lost to origin splits, Safari ITP, corruption and multi-tab clobbering

**What goes wrong:**
- **Origin split.** localStorage is per origin. Single-player runs on `https://<user>.github.io`, while MP is served by the Pi (a tunnel URL, IP or ts.net name). These are different origins, so MP progression never meets SP progression. Every time the Pi's URL changes (dynamic IP, quick tunnel), MP progress resets to zero.
- **Safari ITP.** Safari deletes all script-writable storage (localStorage, IndexedDB) for a site after 7 days of Safari use without interaction with that site. Casual iPhone players returning after a week lose everything.
- **Corruption.** Non-atomic multi-key writes interrupted by a tab close leave half-updated state. `NaN` or `undefined` XP gets serialised and poisons future loads (`storageGetInt` guards integers, but JSON blobs have no guard). There is no schema version, so a later field rename silently resets players.
- **Multi-tab clobber.** An SP tab and an MP tab, or two MP tabs, each hold a copy in memory and write the whole blob, so the last writer erases the other tab's gains.
- **MP trusting local progression.** If unlocks or levels from localStorage affect MP combat (HP, damage, weapons), they are one DevTools edit away from god mode.

**How to avoid:**
- Pick one origin for the game. Recommended: serve the client from GitHub Pages for both SP and MP, with MP connecting cross-origin over WSS to the Pi (Pi origin allow-list). The alternative is a stable Pi hostname that never changes. Decide this in HOST, because PROG depends on it.
- Store a single versioned record, `{ v: 1, xp, level, unlocks, campaign: {...}, updatedAt }`, under one key, written atomically. Validate it with a schema-and-clamp function on load, run explicit migrations `v1 → v2`, and keep a `.bak` copy of the last good record, restoring it on parse failure.
- Write on milestones (match end, mission end, level up), not every tick. Listen to the `storage` event to merge or reload in other tabs, or use `navigator.locks` for read-modify-write.
- Call `navigator.storage.persist()`. Offer "Export / import pilot" as a text code; this is the cheap insurance against ITP and origin loss.
- Keep MP-relevant progression cosmetic or a sidegrade. The server clamps anything that reaches it (the `MAX_REPORTED_HP` precedent).

**Warning signs:**
Testers say "my level reset". Different levels on Pages and Pi. JSON parse errors in the console on load.

**Phase to address:** PROG (and HOST for the origin decision).

**Confidence:** HIGH (origin and corruption mechanics) and MEDIUM (ITP specifics).

---

### Pitfall 16: Mobile controls that only work on the owner's phone

**What goes wrong:**
- **iOS motion permission.** `DeviceMotionEvent.requestPermission()` must be called inside a real tap handler, works only in a secure context, and WebKit may ask again on later visits. Calling it on load or from a timer silently fails. A "denied" answer can only be undone by clearing website data, so tilt is gone for that player.
- **HTTP LAN testing.** Testing on a LAN over `http://192.168.x.x:8787` means `isSecureContext` is false, so tilt is unavailable (`touch.js` already checks this). The team concludes "tilt is broken" when the real issue is HTTP.
- **iPhone fullscreen and orientation.** iPhone Safari has no element Fullscreen API (iPad does) and has never implemented `screen.orientation.lock`. The ⛶ button and the `lock('landscape')` call do nothing on iPhone; only a rotate-device overlay works.
- **Safari chrome and gestures.** Browser toolbars and notch or Dynamic Island cutouts overlap controls (`100vh` is wrong, so use `100dvh` and `env(safe-area-inset-*)` with `viewport-fit=cover`). A left-edge swipe triggers back navigation mid-flight. Double-tap zoom, long-press callouts and text selection also fire on the virtual pad without `touch-action: none` and `-webkit-touch-callout: none`.
- **Lost touches.** A finger sliding off a button loses tracking without pointer capture (`setPointerCapture`). Multi-touch on a stick, fire and missile together is the core gameplay case.
- **Tilt calibration.** Players hold phones at 30–50°, not flat, so recentre must happen at spawn and be one tap. Flipping between `landscape-primary` and `landscape-secondary` inverts the axes unless re-read on `orientationchange`. Orientation angles (`DeviceOrientationEvent` beta and gamma) gimbal-lock near vertical, so prefer the gravity vector (already the primary path).
- **iOS Low Power Mode.** It throttles `requestAnimationFrame` to 30 fps. Any frame-count-based logic or tuning slows down, and phones also thermally throttle after 10+ minutes.
- **Preset bias.** Choosing "the best preset" from the owner's one phone. iOS and Android sensors differ in rate, noise and axis sign conventions.

**How to avoid:**
- Request permission from an explicit "Enable tilt" button on the start screen and remember the choice, but re-request per session on iOS. Fall back to the virtual pad automatically when permission is denied or unavailable, with a clear message.
- Use the HTTPS endpoint from HOST for all phone testing.
- Feature-detect fullscreen and orientation lock, and hide the ⛶ button on iPhone.
- Apply pointer events with pointer capture, `touch-action: none` on the game root, safe-area padding, and dead zones away from the left edge.
- Test matrix: at least one iPhone (Safari) and one mid-range Android (Chrome), 15-minute sessions, Low Power Mode on and off. Record preset preference from a few testers rather than one.
- Store presets as versioned settings (the same migration discipline as Pitfall 15).

**Warning signs:**
"Tilt does nothing" reports from iPhone only. The HUD clipped under the notch in screenshots. Accidental back navigation in playtests. FPS halves on one tester's phone.

**Phase to address:** MOBILE (needs HOST HTTPS first for real-device testing).

**Confidence:** MEDIUM (WebKit facts from MDN and secondary sources; permission persistence behaviour varies by iOS version, so treat it as "may re-ask").

---

### Pitfall 17: Bot difficulty that snowballs, ganks humans, or punishes mobile players

**What goes wrong:**
- **Snowballing bots.** Bots level up from kills (`rewardAce`: levels add HP, skill and ammo). In TDM, a bot that gets a streak becomes a tanky ace that humans cannot kill, which is the opposite of fun.
- **Unfair-feeling bots.** Bots with perfect lead and instant reaction feel like aimbots. Bots that are too passive make TDM feel empty.
- **Ganking humans.** If all bots prefer human targets, every human is permanently focused by 3+ bots.
- **Mixed-skill rooms.** A PC mouse player and a mobile tilt player in the same room get the same bot skill, so the mobile player is farmed.
- **Difficulty only applied to HP.** Damage sponges are the least fun way to make bots harder.

**How to avoid:**
- Cap bot level per life, or reset it on death, in team modes. Make the shooter's reward for a high-level bot bigger, not the bot's survivability.
- Use target-selection fairness: limit attackers per target (at most 2 bots on one human). Weight bot-vs-bot fights so bots fight each other visibly.
- Use per-target skill: the bot's aim and hit roll uses the target's input type or recent K/D (soft assist for mobile and struggling players). Keep difficulty levers in reaction time, aim error and aggression, not HP.
- Expose a room difficulty setting for co-op. Measure "time to kill a bot" and "human deaths per minute to bots" with a bot-vs-bot simulation harness (the `boss-balance.mjs` approach).

**Warning signs:**
One bot at the top of the scoreboard every match. Human deaths per minute far above bot deaths per minute. Mobile testers quitting after the first match.

**Phase to address:** SRVBOT (fairness hooks), CTF, and COOP (tuning).

**Confidence:** MEDIUM.

---

## Moderate Pitfalls

### Match loop and mode rotation (LOOP)
- **Client-owned timers.** Match timers and rotation running on the host client die with the host. All phase transitions (lobby → match → results → next) must be server-clock-driven; the server already has `matchTimers`.
- **Rotation onto a new seed or map.** This triggers the existing "server reloads the client onto its seed" path, a hard page reload with lost audio unlock and lost tilt permission on iOS. Prefer in-page world rebuilds for rotation, or rotate only modes on the same seed.
- **Late joiners and leavers.** A player joining during results or mid-match needs a defined state. A team left short by leavers needs bots to backfill immediately, then yield when a human joins.
- **AFK humans.** They block "everyone ready" checks. Use timeouts, never unanimous-ready requirements.
- **Version skew.** If Pages serves the client and the Pi serves the server, a `master` push updates clients before the Pi runs `update.sh`. Protocol mismatches then kick everyone. Keep a protocol-version check with a friendly "server is updating" message, and keep the server backward-compatible for one version.

### Co-op vs bots (COOP)
- **No real loss.** Infinite respawns make "lose" impossible. Use a shared lives pool, or a defended objective with HP, as the loss condition.
- **Scaling.** Wave scaling by player count needs to use humans present at wave start. Recompute on leave, or the last 2 players face a wave sized for 4.
- **Spawn points.** Enemy spawns must avoid players' view and a minimum distance (the existing `safeSpawn.js`).
- **Bandwidth.** Co-op hordes are the worst bandwidth case (Pitfall 9), so cap enemies in flight per wave from BENCH numbers.

### Single-player campaign (CAMP)
- **Soft-lock gates.** A mission that unlocks the next one can soft-lock players. Four bosses are already above the target damage band (dragon at 171% HP lost). Campaign gates should allow skipping after N failures, or difficulty downshift.
- **Mid-mission saves.** Saving mid-mission state is hard with global mutable state. Save only at mission boundaries.
- **Branch placement.** Campaign code must live on `master` (SP), and its progression must use the same versioned save record as MP progression (Pitfall 15).

### Protocol and tests
- **Test runtime mismatch.** The local Node 18 runs tests, but the Pi runs Node 22+. Headless-sim tests must run on the Pi's Node version too (or at least Node 20+). The Playwright workaround (H1) does not cover version-specific `ws` or V8 behaviour.
- **Unchecked heavy bot logic.** No test asserts server-bot behaviour today. Add `tests/mp-server.mjs` cases for bots surviving host leave, which is the core value of the SRVBOT phase.

## Minor Pitfalls

- **Uncapped bot IDs and names.** Unbounded `nextBotId` and bot names colliding with player callsigns in the scoreboard. Namespace bot IDs (`b:`).
- **Debug params in production.** `?seed=` and `?perf=` are unvalidated (CONCERNS.md). The server must never trust a client-proposed seed for a room it owns.
- **Bandwidth extras.** `navigator.vibrate` does not exist on iOS Safari, so feature-detect haptics.
- **Audio.** The iOS silent switch mutes Web Audio, and Web Audio needs a gesture unlock. Testers report "no sound" as a bug.
- **Unpinned `ws`.** `ws` is `^8.22.0`; pin it before relying on server internals for benchmarks so numbers stay comparable.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Global `document`/`window` shim to import browser modules in Node | Server bots running in a day | Hidden DOM coupling, per-bot meshes on server, breakage on any UI change | Never (use the `src/sim` lint boundary) |
| Server-only copy of bot AI | No SP regression risk | Permanent SP/MP behaviour drift, double tuning | Never |
| Keep bosses and co-op enemies host-simulated | Smaller SRVBOT scope | Co-op still breaks on host leave | MVP of SRVBOT, if documented as a known limit and handled in COOP |
| Self-signed `--tls` for "real" players | Zero setup | Silent WSS failure on most browsers and phones | LAN testing only |
| Save progression as several loose localStorage keys | Fast to write | No atomicity, no versioning, no migration | Never (one versioned record) |
| Validate hits only by damage clamp | Simple | Trivial cheating; no protection against glitches | Acceptable for friends-only playtests; add range/history checks before public sharing |
| Single Node thread for all rooms | Simple | CPU ceiling at one core | Until BENCH shows saturation |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Let's Encrypt IP certificates | Treating them like 90-day domain certs | `shortlived` profile only (about 6 days). Automated renewal (Caddy or certbot), port 80/443 reachable, monitor expiry |
| `sslip.io` / `nip.io` | Relying on them for production certs | Shared rate-limit bucket. Use a PSL-listed dynamic-DNS name or a real domain |
| Tailscale Funnel | Using it for sustained game traffic | Unpublished relay bandwidth limit. Good for demos only, measure first |
| Cloudflare quick tunnel | Sharing the `trycloudflare.com` URL as "the server" | New URL every run, which changes the origin and wipes storage. Use named tunnels |
| GitHub Pages → Pi WSS | Forgetting the origin allow-list or using `ws://` | `wss://` only. Add `https://<user>.github.io` to `--origins` |
| Orange (PL) router | Assuming a public IPv4 | Check that the WAN IP is not in `100.64/10`. IPv4-only PPPoE mode avoids CGNAT; the IP stays dynamic |
| ip-api.com geo | Leaving it on for public play | Off by default publicly (privacy, free-tier terms, plain HTTP) |
| `ws` permessage-deflate | Enabling it to save upload | CPU plus zlib fragmentation. Shrink the payload format first |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Bots simulated in empty rooms | Tick time rises with 0 players | Pause the sim at 0 humans, reap empty rooms | A few abandoned rooms |
| O(n²) bot target search | p99 tick spikes as bots grow | Per-room spatial bucketing, or a target re-evaluation interval (the reaction clock) | About 20+ bots per room |
| Per-client snapshot building | Outbound CPU scales with players² | Encode once per room per tick | 5+ rooms full |
| Per-tick `new Vector3` | GC sawtooth, periodic stall across all rooms | Per-bot preallocated scratch | Many bots × 30 Hz |
| JSON bot entries with static fields | Upload saturates | Meta/dynamic split, positional arrays | About 3–5 full rooms on 10–20 Mbit/s upload |
| Pi thermal throttle | Capacity drops after 10–20 min | Active cooler, 27 W PSU, check `get_throttled` in benchmark | Sustained load |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Port-forwarding Node directly | Home IP exposed, DoS on the household line, Node HTTP surface exposed | Caddy on 443 only, or an outbound tunnel. Node on loopback |
| No per-IP connection or message caps | One script fills 32 rooms with fake players, or floods messages | Per-IP socket cap, per-socket msg/s token bucket, room-creation rate limit |
| Pi on the main home LAN | Compromise leads to lateral movement | Guest VLAN or separate network. SSH keys only (already documented); never forward SSH |
| Trusting client-reported progression in MP | Edited localStorage gives god mode | Progression cosmetic in MP; server clamps everything |
| Logging IP plus geolocation | Privacy leak if logs are shared | `--no-geo` by default for public play, journald retention limits |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Silent WSS failure | "Multiplayer doesn't work" with no explanation | Detect connect failure, show a reason (server offline, updating, blocked) and retry |
| Tilt permission asked on load | iOS ignores it, so tilt never works | Explicit "Enable tilt" tap, with the pad as automatic fallback |
| Hard reload on mode rotation | Lose audio and tilt permission every match on iOS | In-page world rebuild |
| Progress lost after a week (Safari) or after a URL change | Players quit | Stable origin, export/import code, `storage.persist()` |
| Carrier invisible in CTF | Defenders cannot find the thief | Carrier always on radar, HUD arrow |
| Bot streak monsters | Humans feel farmed | Level cap per life, attacker limit per human |

## "Looks Done But Isn't" Checklist

- [ ] **Server bots:** Kill the host's tab mid-TDM; bots keep flying, shooting and scoring for remaining players.
- [ ] **Server bots:** `node tests/sim-headless.mjs` imports all sim modules without any DOM shim.
- [ ] **Server bots:** Parity test shows bot fire rate and turn radius within tolerance between 60 Hz and the server step.
- [ ] **Server bots:** Bots never fly into terrain over a 30-minute bot-only soak (no killerless `BOT_DOWN`).
- [ ] **Terrain:** JOIN terrain checksum matches for Chromium, Firefox and WebKit clients.
- [ ] **Benchmark:** Report includes p99 tick, event-loop delay, bytes/s, temperature and throttle state, and a 15+ minute duration per configuration.
- [ ] **Benchmark:** VPS extrapolation states vCPU and single-core assumptions and error bars, not just GB.
- [ ] **Hosting:** Phone on mobile data (not home Wi-Fi) joins via the Pages site over WSS. Cert renewal has run at least once unattended.
- [ ] **Hosting:** Home IP change simulated (router reconnect); service recovers without editing client code.
- [ ] **CTF:** Carrier dies over the sea and the flag is placed on the surface or auto-returns. Two simultaneous pickups resolve to one carrier.
- [ ] **CTF:** Both-flags-taken stalemate ends via the breaker within the time limit.
- [ ] **Co-op:** Team can actually lose. The wave resizes when a player leaves.
- [ ] **Match loop:** Full cycle of 3+ matches with rotation, no page reload on iOS, no lost tilt permission.
- [ ] **Progression:** Corrupt the save JSON by hand, then reload: the backup is restored or the save resets cleanly with a message, never a crash. A v1 save migrates to v2.
- [ ] **Progression:** SP on Pages and MP show the same pilot level.
- [ ] **Mobile:** iPhone Safari: tilt enable flow, rotate overlay, no edge-swipe back, HUD inside safe areas, 15-minute session in Low Power Mode.

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Refactor done on `multiplayer` (P1) | HIGH | Re-do the extraction on `master`, then reset the `multiplayer` copies to merge results |
| DOM shim in server (P2) | MEDIUM | Add the lint boundary, then fix import errors module by module |
| Forked AI (P3) | MEDIUM–HIGH | Diff the copies, pick the server version as canonical, port SP onto it |
| Hits rejected after migration (P8) | LOW | Add the position history buffer and widen tolerance |
| Bandwidth saturation (P9) | LOW–MEDIUM | Meta/dynamic split, lower bot snapshot rate to 8–10 Hz, cap bots |
| Wrong TLS approach (P11) | MEDIUM | Switch to PSL dynamic-DNS plus Caddy. Origin change requires save export/import |
| Saves lost to origin change (P15) | HIGH for players (data gone) | Prevent instead: export/import code shipped before any URL change |
| CTF imbalance (P14) | LOW | All handicaps are constants. Tune from playtest metrics |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| 1 Refactor on wrong branch | CORE (master) | No shared-file edits on `multiplayer`; clean `master → multiplayer` merge |
| 2 DOM side effects in Node | CORE | `sim-headless` test plus ESLint import boundary |
| 3 Forked bot logic | CORE / SRVBOT | One AI module imported by browser and server |
| 4 Partial authority | SRVBOT (scope decision), COOP | Host-leave test per mode |
| 5 No terrain on server / cross-engine drift | CORE, SRVBOT | Bot soak with no terrain deaths; checksum test on WebKit |
| 6 Client-side bot prediction | SRVBOT | Design review: clients only interpolate |
| 7 Tick-rate behaviour change | SRVBOT | 60 Hz vs server-step parity test |
| 8 Hit validation / lag comp | SRVBOT | Reject-rate metric; evasion affects bot hit rate |
| 9 Bandwidth | SRVBOT, BENCH | Bytes/s per room vs humans × bots table |
| 10 Single thread, empty rooms, GC | SRVBOT, BENCH | Idle tick of about 0 ms with 0 humans; p99 and event-loop delay tracked |
| 11 WSS without domain | HOST (early) | Phone on mobile data joins via Pages; renewal observed |
| 12 Home exposure | HOST | Only 443 open (or tunnel); per-IP caps tested |
| 13 Benchmark mistakes | BENCH | Report checklist above |
| 14 Aerial CTF balance | CTF | Capture-time and pickup-death metrics in bot-vs-bot sim and playtest |
| 15 Save loss / corruption | HOST (origin), PROG | Corrupt-save, migration and cross-tab tests; same level on SP and MP |
| 16 Mobile quirks | MOBILE (after HOST) | iPhone plus Android test matrix |
| 17 Bot difficulty | SRVBOT, CTF, COOP | Attacker-per-human cap; bot level distribution per match |

**Ordering implications for the roadmapper:**
1. CORE on `master` comes first; nothing server-bot related is safe before it.
2. HOST (TLS and origin decision) should come early, in parallel with CORE. It unblocks real-phone testing (MOBILE needs HTTPS for tilt) and fixes the storage origin PROG depends on.
3. SRVBOT, then BENCH, then raising bot caps, then CTF and COOP (which add more bots and bandwidth).
4. PROG before CAMP, since the campaign reuses the versioned save record.

## Sources

- Codebase (HIGH): `src/entities/rival.js` (imports, `Math.random` sites, `T.local` bullets vs hit rolls, reaction clock), `src/mp/bots.js` (host model, `INTERP_DELAY`, `BOT_HIT` flow), `src/mp/flag.js` (solid pole, DOM canvas), `src/net/protocol.js` (JSON encode, `tickHz` 20, limits), `server/server.mjs` (`BOT_HIT` clamp, encode-once `SNAP`, `setInterval` tick), `src/core/storage.js`, `src/ui/touch.js`, `docs/multiplayer/server-setup-raspberry-pi.md`, `.planning/codebase/CONCERNS.md`, `INTEGRATIONS.md`.
- [6-day and IP Address Certificates are Generally Available, Let's Encrypt (2026-01-15)](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability) (MEDIUM, official)
- [Certbot and Let's Encrypt Now Support IP Address Certificates, EFF](https://www.eff.org/deeplinks/2026/03/certbot-and-lets-encrypt-now-support-ip-address-certificates) (MEDIUM)
- [sslip.io Let's Encrypt rate limit exhausted, issue #108](https://github.com/cunnie/sslip.io/issues/108) (MEDIUM)
- [Tailscale Funnel docs](https://tailscale.com/docs/features/tailscale-funnel) and [Funnel limits, SSD Nodes](https://www.ssdnodes.com/learn/tailscale-funnel-limits-and-ports) (MEDIUM)
- [New permission prompt for Local Network Access, Chrome for Developers](https://developer.chrome.com/blog/local-network-access) and [blink-dev: LNA restrictions for WebSockets](https://groups.google.com/a/chromium.org/g/blink-dev/c/4gx2y5jPGbU) (MEDIUM)
- [Apple adds a 7-day cap on all script-writable storage](https://support.didomi.io/apple-adds-a-7-day-cap-on-all-script-writable-storage) and [Safari ITP: data loss by design](https://lapcatsoftware.com/articles/2023/8/5.html) (MEDIUM)
- [ScreenOrientation.lock(), MDN](https://developer.mozilla.org/en-US/docs/Web/API/ScreenOrientation/lock) and the iOS fullscreen and orientation-lock discussions linked in research (MEDIUM)
- [DeviceOrientationEvent.requestPermission(), MDN](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static) (MEDIUM; persistence behaviour varies, LOW)
- [When iOS throttles requestAnimationFrame](https://popmotion.io/blog/20180104-when-ios-throttles-requestanimationframe/) and [WebKit bug 215745](https://bugs.webkit.org/show_bug.cgi?id=215745) (MEDIUM)
- [ws README: permessage-deflate caveats](https://github.com/websockets/ws) (MEDIUM)
- [Benchmarking Raspberry Pi 5, raspberrypi.com](https://www.raspberrypi.com/news/benchmarking-raspberry-pi-5/) and Geekbench 6 entries (about 770–900 single-core) (MEDIUM)
- [Orange Światłowód public IP / CGNAT, elektroda.pl](https://www.elektroda.pl/rtvforum/topic3999053.html) and [Nasz Orange forum](https://nasz.orange.pl/t5/Internet-domowy/%C5%9Awiat%C5%82ow%C3%B3d-Orange-IP-publiczne-czy-prywatne/td-p/6917) (LOW–MEDIUM, community)
- [Capper, Tribes wiki](https://tribes.fandom.com/wiki/Capper) and [Flag, Halopedia](https://www.halopedia.org/Flag) for CTF carrier design analogues (LOW–MEDIUM)

---
*Pitfalls research for: browser flight-combat game with server-authoritative bots on a home Raspberry Pi 5*
*Researched: 2026-10-02*
