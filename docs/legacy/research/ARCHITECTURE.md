# Architecture Research

**Domain:** Browser 3D flight-combat game (vanilla ES modules, vendored Three.js r164, no build step) plus a Node.js WebSocket server on a Raspberry Pi 5. This milestone moves bots to the server and adds CTF, co-op waves, a match loop, saved progression, a campaign and control presets.
**Researched:** 2026-10-02
**Confidence:** HIGH for how the pieces fit together (based on reading the source). MEDIUM for the server tick and capacity design. LOW for capacity numbers on the Pi until they are measured.

---

## TL;DR (opinionated)

1. **Do not port `flight.js` to the server.** The player flight model is driven by input and is tied to `plane.js`, `input.js`, audio, wing trails and `gameOver`. The server never flies a player. What bots need is the **ace flight and AI inside `rival.js`** (`steer`, `setThrottle`, `acquire`, `checkThreats`, `applySafety`, `avoidTraffic`, `leadPoint`, weapon timing). That code already uses only `config.js` constants and THREE math.
2. **Three.js math runs in Node as-is.** Verified on this machine: `import('./three.module.min.js')` loads r164 in Node 18.14 in about 27 ms. `Object3D.rotateX/Y/Z`, `Vector3`, `Quaternion` and `BoxGeometry.computeBoundingBox` all work without a DOM, and one rotate+integrate step costs about 0.23 µs. So "headless" means **no scene, DOM, audio, settings, `state` or registry singletons**. It does not mean "no THREE". Shared sim modules import THREE classes directly from `../../three.module.min.js`, not from the `THREE` global.
3. **Extract `src/sim/` on `master`** as a neutral seam: `ace.js` (the pure ace brain and flight), `heightField.js` (pure `heightAt` over field data) and `rng.js`. Single-player Ace Hunt keeps using it through a thin `rival.js` adapter, so behaviour is unchanged. The `multiplayer` branch's server imports the same files. This follows the existing rule: shared code on master, merge master → multiplayer only.
4. **The server learns the terrain from a World Manifest that a client uploads. It does not regenerate the world.** The world (islets, terrain, then pads from bases, ground units and civilians) comes from one global `Math.random` sequence consumed in creation order, and `RULES.enemies` / `roamingFighters` change that sequence. Rebuilding it in Node would mean running all of `populate.js`, which depends on `scene.js` (WebGLRenderer), labels (canvas) and audio. Instead, the first client sends the finished heightfields (after pads) plus static points (collectibles, flag spots). Every client sends a hash, and the server compares them. Heights match by construction because client and server run the same `heightField.js` on the same data.
5. **Bots become server entities in the room snapshot.** `SNAP` gets a `bots` array on the same server clock as players. Hits on bots go to the server, not the host. The server issues `BOT_DOWN` and scores it. `bots.js` on the client becomes view and proxy only, and the host code path is deleted. The host stays only for the **Freaky plot/bosses** and **moving enemy air units (`WORLD`)**. Both are explicitly deferred.
6. **Each mode is a server-side controller plugin** (`server/modes/*.mjs`) behind one interface: TDM, CTF, co-op waves, FFA and skies. A room state machine (warmup → live → results → next) drives rotation. Persistent progression, the campaign and control presets are **client-only and on master**, and can be built in parallel with the server work.

---

## Standard Architecture

### System Overview (target)

```
┌──────────────────────────── Browser client (master + multiplayer) ─────────────────────────────┐
│  UI/Presentation          Client game (unchanged core)          New client layers               │
│  src/ui/*, src/mp/*.css   main.js · simulation.js · flight.js   src/game/profile.js   (master)  │
│  results/scoreboard       collision.js · hits.js · quests.js    src/game/campaign*.js (master)  │
│  touch.js + presets       entities/* · world/* (meshes)         src/ui/controlPresets.js (mstr) │
│                                                                                                  │
│  ┌──────────── src/sim/  (PURE, shared with Node; lint-guarded) ────────────┐                   │
│  │ ace.js  (brain + flight + weapon intents)   heightField.js   rng.js      │◄── rival.js (SP   │
│  │ aceMissile.js (homing step)   combatRules.js (hit rolls, damage)         │    Ace Hunt       │
│  └───────────────────────────────────────────────────────────────────────────┘    adapter)       │
│                                                                                                  │
│  src/mp/  (multiplayer branch)                                                                   │
│  index.js · net.js · remotePlanes.js · bots.js (VIEW + proxy only) · ctf.js · waves.js ·        │
│  results.js (match loop UI) · worldManifest.js (serialize + hash + upload) · plot.js (host)     │
└──────────────────────────────────────────┬───────────────────────────────────────────────────────┘
                                           │ WebSocket JSON (protocol v12)  +  HTTP POST /world
┌──────────────────────────────────────────▼───────────────────────────────────────────────────────┐
│                       Node server (multiplayer branch, Raspberry Pi 5)                            │
│  server.mjs ── HTTP/static, WS accept, routing, rate limits (exists, slimmed)                     │
│     │                                                                                             │
│  room.mjs ── Room: roster, teams, accepted poses (STATE validation), phase machine, snapshots     │
│     ├── world.mjs ──── World Manifest store → heightAt (src/sim/heightField.js), points, hash     │
│     ├── sim/roomSim.mjs ── fixed-step loop (dt = 1 frame @60 Hz): bots, missiles, drops           │
│     │      └── uses src/sim/ace.js, aceMissile.js, combatRules.js                                 │
│     ├── sim/botDirector.mjs ── team fill, Ace Hunt timer, wave spawns, respawns                   │
│     └── modes/{tdm,ctf,waves,ffa,skies,rotation}.mjs ── ModeController plugins                    │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Owns | Talks to | Branch |
|-----------|------|----------|--------|
| `src/sim/ace.js` | One ace's sensors, decisions, steering, throttle, weapon timing. Emits **intents** (gun / missile / bomb / flares / crash). Has no side effects outside the ace object and the `out` array | Called by `rival.js` (SP) and `server/sim/roomSim.mjs`; reads a `world` adapter object | master |
| `src/sim/aceMissile.js` | Homing step, flare decoy, fuse check for a bot missile, as plain data | Same two callers | master |
| `src/sim/heightField.js` | `sample()` and `heightAt()` over `{x0,z0,nx,nz,h}` fields. Pure | `world/terrain.js` (client), `server/world.mjs` | master |
| `src/sim/rng.js` | `mulberry32(seed)` factory (moved from `debug/seed-random.js`) | seed-random shim, server per-room RNG | master |
| `src/entities/rival.js` (slimmed) | SP Ace Hunt: spawn timer, visuals, labels, banners, warnings. Turns intents into real bullets, missiles and bombs in the scene | `src/sim/ace.js`, registries, hits.js | master |
| `src/mp/bots.js` (rewritten, smaller) | Draws server bots from `SNAP.bots`; enemy bots become proxy air units; sends `BOT_HIT`; applies `BOT_FIRE`; missile warning | net.js, remotePlanes `sampleAt` | multiplayer |
| `src/mp/worldManifest.js` | Serializes the finished terrain fields and static points after `worldReady`, hashes them, uploads when asked | net.js, terrain.js export | multiplayer |
| `server/room.mjs` | Roster, teams, STATE validation, phase machine, SNAP assembly, kill/death tally | ws layer, ModeController, RoomSim, World | multiplayer |
| `server/world.mjs` | Per-room manifest: `heightAt`, collectible points, flag/base spots, hash | heightField.js | multiplayer |
| `server/sim/roomSim.mjs` | Fixed-step simulation of bots, missiles and drops. Resolves intents into damage events | ace.js, World, Room (player poses, flares) | multiplayer |
| `server/sim/botDirector.mjs` | How many bots, which team, when they (re)spawn, their goals (rally / patrol / attack flag / wave) | RoomSim, ModeController | multiplayer |
| `server/modes/*.mjs` | Mode rules: scoring, objectives (flags, waves), end conditions, results summary | Room, BotDirector | multiplayer |
| `src/game/profile.js` | Persistent pilot profile in localStorage: career XP/rank, unlocks, stats, campaign progress, schema version | storage.js, debrief/results UIs | master |
| `src/game/campaign.js` + `campaignData.js` | Chapter/mission graph, per-mission seed, RULES and quest script, win/lose, saving progress | quests.js (scripted), mission.js, profile.js, session.js | master |
| `src/ui/controlPresets.js` | Named control presets as data (wheel mapping, tilt, curves, button layout) | settings.js, touch.js, input.js | master |

---

## Recommended Project Structure

```
src/
├── sim/                      # NEW (master) — pure, Node-importable simulation; no DOM/scene/audio/settings/state
│   ├── ace.js                # brain + flight + weapon intents (extracted from entities/rival.js)
│   ├── aceMissile.js         # bot missile homing / decoy / fuse step
│   ├── combatRules.js        # hit-roll odds, damage formulas, rewardAce() levelling
│   ├── heightField.js        # sample()/heightAt() over field arrays (extracted from world/terrain.js)
│   └── rng.js                # mulberry32 factory
├── entities/rival.js         # slimmed: SP Ace Hunt adapter + visuals (uses sim/ace.js)
├── world/terrain.js          # keeps noise/generation/pads/meshes; heightAt delegates to sim/heightField.js
├── game/
│   ├── profile.js            # NEW (master) persistent pilot profile
│   ├── campaign.js           # NEW (master) mission flow
│   └── campaignData.js       # NEW (master) chapters/missions (reuses questData goal types)
├── ui/
│   ├── controlPresets.js     # NEW (master) preset data + apply
│   └── campaignMenu.js       # NEW (master) mission select
└── mp/                       # multiplayer branch
    ├── bots.js               # view/proxy only (host sim path removed)
    ├── worldManifest.js      # NEW
    ├── ctf.js                # NEW: flags (reuses flag.js builder), carrier attach, HUD, blips
    ├── waves.js              # NEW: wave HUD, defended-objective view
    └── results.js            # NEW: generalised match.js (per-mode summary, next mode/map, career XP)

server/
├── server.mjs                # HTTP/static/WS accept + routing (slimmed)
├── room.mjs                  # NEW Room class (state machine, snapshot)
├── world.mjs                 # NEW manifest store
├── sim/
│   ├── roomSim.mjs           # NEW fixed-step loop
│   └── botDirector.mjs       # NEW
└── modes/
    ├── index.mjs             # registry: mode id → controller
    ├── tdm.mjs  ctf.mjs  waves.mjs  ffa.mjs  skies.mjs
    └── rotation.mjs          # playlist wrapper

tests/
├── sim-headless.mjs          # NEW: Node imports every src/sim module; scripted dogfight; no NaN; no terrain crash
├── fixtures/world-<seed>.json# NEW: manifest captured by a browser probe → server tests without a browser
└── mp-server.mjs             # extended: server bots, BOT_HIT/BOT_DOWN, CTF, waves, rotation
```

### Structure Rationale

- **`src/sim/` lives under `src/`, not `server/`.** Single-player Ace Hunt needs it (it is on master), the server serves `src/**` publicly anyway, and the one-way branch rule makes master the only place for shared code.
- **An ESLint override guards `src/sim/**`.** Use `no-restricted-globals` (`document`, `window`, `localStorage`, `navigator`) and `no-restricted-imports` (`**/core/scene.js`, `**/ui/**`, `**/audio.js`, `**/effects/**`, `**/state.js`, `**/core/settings.js`, `**/player/**`, `**/entities/registry.js`). Together with `tests/sim-headless.mjs`, this keeps the boundary from rotting.
- **Server code is split by concern** (room / world / sim / modes). `server.mjs` is already 499 dense lines, and CTF, waves and rotation would double it. A Room object with no `ws` references can later move into a `worker_thread` without a redesign.

---

## Architectural Patterns

### Pattern 1: Pure brain + world adapter + intents (the core of moving bots to the server)

**What:** Split `rival.js` into a pure `stepAce(ace, dt, world, out)` and per-platform adapters. The brain reads the world only through an injected adapter. It writes only to the ace's own fields and pushes intents into `out`. Each adapter turns intents into effects. In the browser that means real bullets and meshes. On the server it means hit rolls, `BOT_FIRE` and snapshot fx.

**When:** Any logic that must run in both the browser and Node.

**Trade-offs:** It is a one-time refactor of a 732-line file. It also removes hidden singletons that would be **fatal on a multi-room server**:
- module-level `rivals`, `rivalMissiles`, `aceBombs` arrays (they would be shared by every room)
- the module-level current target `T`
- `rivalSkill()` / `difficulty()` (backed by localStorage)
- `state.*`, `plane`, `performance.now()` for `firingAt`
- `Math.random` (it must come from a per-room RNG)

```js
// src/sim/ace.js (master) — no scene / DOM / settings / state imports
import { Object3D, Vector3, Quaternion, MathUtils } from '../../three.module.min.js';
import { RIVAL, maxSpeed, acceleration, deceleration, rotAccel, maxPitchRate, maxRollRate, maxYawRate, minSpeed, ceilingLevel, MAP_BOUNDARY } from '../config.js';

/** world: { tier, enemyDamage, rng, time, heightAt(x,z), targets(ace), traffic(ace), incoming(ace), farmTarget?(ace), pickups(ace) } */
export function createAce({ id, callsign, team = null, level = 1, tier, position, heading = 0, body = new Object3D(), waypoint, rally, patrol, farms = false }) { /* … returns plain data + body … */ }

/** One fixed step (dt in 60-fps frames). Pushes intents: {k:'gun',target,dmg,hit} {k:'missile',target} {k:'drop',w,p,v} {k:'flares'} {k:'crash'} */
export function stepAce(ace, dt, world, out) { /* sensors → decide → steer/throttle → integrate → safety → weapons */ }
```

The client adapter (`rival.js`) passes `body` = the visible `THREE.Group`, so the brain moves the mesh directly. The server passes a bare `Object3D`.

### Pattern 2: Fixed-step server simulation decoupled from the snapshot rate

**What:** Each server process runs one loop timer (about every 25 ms). It advances every room's `RoomSim` in **fixed steps of dt = 1 frame (1/60 s)**, catches up at most 6 steps, and sends `SNAP` every 50 ms (20 Hz, as today).

**Why dt = 1:** Every `RIVAL` timer and rate is in 60-fps frames. `rateFor()` / `approach()` is bang-bang attitude control and depends on step size. Same-sized steps give the server bots the same handling as SP aces and as the client's bounded sub-steps. If the Pi is overloaded, a degraded mode with dt = 2 (30 Hz) is possible, but only after it has been tested to fly acceptably.

**Trade-offs:** 60 Hz × bots costs more CPU than 20 Hz, so measure it (see Scaling). Decisions already run on `tier.reactInterval` (22–40 frames), so most per-step work is integration plus `applySafety` (3 × `heightAt`).

```js
// server/sim/loop.mjs
const STEP_MS = 1000 / 60;
let acc = 0, last = performance.now();
setInterval(() => {
  const now = performance.now(); acc = Math.min(acc + (now - last), STEP_MS * 6); last = now;
  while (acc >= STEP_MS) { for (const room of rooms.values()) room.sim?.step(1); acc -= STEP_MS; }
  for (const room of rooms.values()) room.maybeSnapshot(now); // 20 Hz per room
}, 25);
```

Server time (`Date.now()`) stays the snapshot clock, so clients interpolate bots and players on one timeline.

### Pattern 3: World Manifest (client-computed terrain, server-verified by hash)

**What:** After `worldReady`, each client computes `worldHash = fnv1a(seed, mode-rules, quantised fields, points)` and sends it as `WORLD_HASH`. If the room has no manifest, the server answers `WORLD_NEED { token }`. That client then POSTs the manifest to `/world?room=…&token=…`:
- the per-islet fields `{x0, z0, nx, nz, h:Int16 dm}`, **after pads are applied**
- collectible positions
- flag/base spots
- in a later phase, the unit list

Payload size: islets have radius 200–500 on a 12-unit cell, so 10 islets ≈ 35–80k samples ≈ 70–160 KB raw Int16, which gzips well. That is too big for the 8 KB WS message cap, hence HTTP. Hashes from later clients that differ are logged and flagged on the dashboard. The server's copy wins.

**When:** Now. It needs **zero changes to world generation**, keeps every existing seed → map mapping, and works for every mode (skies vs. enemies modes generate different worlds from the same seed).

**Trade-offs:** The uploader is trusted. That matches the existing trust model, where the shooter decides hits among friends. Bots start a few hundred ms after the room's first join, not instantly. A later "true headless worldgen" (layout separated from meshes, with its own RNG streams) can replace the upload without changing the server's `World` interface. It is not needed now, and it would change the map for every seed.

### Pattern 4: ModeController plugin + room phase machine

**What:** Mode logic leaves the `switch` in `server.mjs` and becomes objects with a fixed interface. The room owns the phase machine and asks the mode about scoring and endings.

```js
// server/modes/index.mjs — every mode implements this
export const ModeController = {
  id: 'ctf', teams: true, pvp: true, enemies: true, serverBots: true, plotHost: false,
  init(room) {},                 // flags at their stands, wave 0, …
  onJoin(room, c) {}, onLeave(room, c) {},
  onDown(room, victim, killer) {}, // victim/killer: 'p<id>' | 'b:<name>'
  tick(room, dtFrames) {},       // objectives: flag pickup/capture/return, wave timers
  botGoals(room, bot) {},        // e.g. { waypoint, patrol, rally, prefer: 'carrier' }
  isOver(room) {},               // → { winner, reason } | null
  summary(room) {},              // results payload (per-mode stats)
  snapshot(room) {},             // mode state for SNAP/WELCOME (flags, wave, timer)
};
// room phases: 'warmup' → 'live' → 'results' (restartMs) → next (same mode, or rotation.next())
```

**Trade-offs:** It is a moderate refactor of server code that works today. Do it in the same phase as server bots, because `BOT_DOWN` and `DOWN` scoring both move into `onDown`.

---

## Data Flow

### Key data flows after the change

**1. Bot hits a player (server → victim)**
```
RoomSim.step → stepAce emits {k:'gun', target:'p7', dmg, hit:rng()<p}   (hit roll by tier skill, as rival.js does for remote targets today)
            → aceMissile fuse within RIVAL.mslFuse of p7's accepted pose and no flares (flares known from FIRE 'flare' relays)
  → Room.hitPlayer(p7, dmg, w, bot) → lastHitBy[p7] = {bot, team, at}
  → send BOT_FIRE {dmg, w, bot, team} to p7 only                           (unchanged message)
  → p7 client: damagePlayer(); at 0 HP → DOWN {byTeam, bot}
  → Room: attribution from SERVER lastHitBy (≤10 s), not the client's guess → Mode.onDown → SCORE broadcast
```

**2. Player hits a bot (shooter decides → server applies)**
```
client: bot is a proxy air unit (hits.js proxy.damage) → BOT_HIT {bot, dmg, w}        (now to SERVER, not host)
  → Room: bot exists, alive, not shooter's teammate; dmg capped per weapon (reuse PVP_DAMAGE-style caps)
  → ace.hp -= dmg; ace.lastHitBy = p<id>
  → at hp ≤ 0: BOT_DOWN {bot, name, team, by, xp} broadcast → Mode.onDown → SCORE
  → shooter client: awardKill(xp) (existing handler)
ram: BOT_HIT {ram:true} → server kills the bot (the client already crashed itself)
```

**3. Bot hits a bot:** entirely inside RoomSim. The intent resolves against the other ace's `hp`, `rewardAce` levels up the killer, and `Mode.onDown` scores it.

**4. Bot positions to clients**
```
RoomSim state → Room.snapshot() every 50 ms:
SNAP { tick, time, players:[…], bots:[[id, p, q, s, hp, mh, f, tg]], m:[[id,x,y,z,tg]], fx:[drops], mode:{…} }
→ client bots.js: samples on SERVER time → sampleAt(serverNow() − 100 ms) (same as players; today bots use local receive time + 150 ms)
Static bot info (name, team, level) → BOT_ROSTER on change only (keeps SNAP small)
```

**5. World knowledge**
```
page load: seed-random → createAllUnits → worldReady → worldManifest.hash()
WELCOME (seed matches) → WORLD_HASH {h} → server: none yet? → WORLD_NEED {token} → POST /world (gzip JSON)
server: World.load(fields) → heightAt ready → BotDirector may spawn
```

**6. Shared enemy units (unchanged now, later server HP authority)**
```
now:   UNIT_HIT peer → server (keeps totals for late joiners) → peers   — bots do NOT farm in phase 1
later: manifest v2 carries units {n, kind, pos, r, maxHp, dmgRules}; server validates UNIT_HIT, owns HP/death,
       bots farm via world.farmTarget(); server broadcasts UNIT_HIT {from:'b:<name>'}
```

**7. Match loop and progression**
```
Mode.isOver → Room phase 'results' → MATCH {phase:'end', mode, winner, summary, next:{mode, seed, in}}
client results.js → profile.addCareer(summary for this pilot) → localStorage
after restartMs: same mode/seed → MATCH {phase:'start'} (no reload)
              different mode/seed → client reloads ?mp=<mode>&room=<r>&seed=<s>&autostart&rt=<rejoin token>
              → HELLO {rt} → server restores slot, team, stats within a 30 s grace window
```

### Where state lives (after)

| State | Owner | Notes |
|-------|-------|-------|
| Player pose / HP / alive | Client flies it; server validates and keeps the accepted pose | unchanged |
| Bots (pose, HP, level, XP, ammo) | **Server RoomSim** | was the host's browser |
| Bot missiles, bomb/napalm drops | **Server** | drops are visual on clients; they only matter for farming (later) |
| Terrain heights | Each client from its seed; **server from the manifest** | hash cross-checked |
| Shared enemy unit damage | Server totals + peer relay | HP authority later |
| Moving enemy air units (`WORLD`) | Host | deferred |
| Freaky plot / bosses / minions | Host | deferred: `bosses.js` is 623 lines and visual-heavy |
| Score, K/D, phase, flags, waves | **Server ModeController** | |
| Career progression, campaign progress, settings, presets | Browser localStorage (`profile.js`, `settings.js`) | never on the server |

---

## Integration Points

### Module-by-module: what can be shared, and what it takes

| Module | Share with Node? | What blocks it today | Action |
|--------|------------------|----------------------|--------|
| `config.js` | **Yes, already** (protocol.js imports it in Node) | — | none |
| `net/protocol.js` | **Yes, already** | — | v12 additions |
| `three.module.min.js` | **Yes** (verified r164 in Node 18) | — | sim modules import classes directly |
| `core/three.js` | Works in Node, but avoid it | sets `globalThis.THREE` (an ordering hazard) | sim modules don't depend on the global |
| `entities/rival.js` | **Partly**: flight/AI/weapons sections | scene, plane, state, settings (`rivalSkill`), registries, hits.js, enemyBullets, effects, labels, notifications, threatTone, banner DOM, module-level arrays and `T` | extract `src/sim/ace.js` + `aceMissile.js`; keep visuals/SP glue in rival.js |
| `player/flight.js` | **No (not needed)** | input, audio, plane parts, wing trails, weapons, gameOver | stays client-only; ace flight uses the same constants |
| `world/terrain.js` | **Partly**: `sample`/`heightAt` | `scene`, mesh build, global `Math.random` generation | extract `src/sim/heightField.js`; feed it manifest fields on the server |
| `world/world.js`, `populate.js`, `bases.js`… | **No** (for now) | mesh building mixed with seeded placement; global RNG order | manifest instead |
| `combat/collision.js`, `hitShapes.js` | **No** | player-centric; needs mesh geometry boxes and the live player | server uses spheres (`RIVAL.collisionRadius`) for bot–bot; players still detect their own rams on bots |
| `combat/hits.js`, `damage.js` | **No** | audio, labels, notifications, registries, progression | server applies damage to its own bot table; `combatRules.js` holds the shared numbers |
| `state.js`, `core/settings.js` | **Don't** | localStorage (wrapped, would fall back to memory), but they are player singletons | inject `tier` / `enemyDamage` per room |
| `game/quests.js`, `entities/bosses.js` | **No** (this milestone) | scene, plane, registries, audio | the plot stays with the host |
| `mp/flag.js` | Data only | DOM canvas texture, scene | flag position/radius constants move to `protocol.js` so the server knows them |

### Host-authority changes

| Concern | Today | After this milestone |
|---------|-------|----------------------|
| TDM team bots | host browser | **server** |
| Ace Hunt aces (pvp/coop) | host browser (`RULES.ace` on the host) | **server** (`RULES.ace = false` on every MP client) |
| Bot missiles / drops | host | **server** |
| Player → bot hits | guest → host (`BOT_HIT`) | **client → server** |
| Bot deaths, bot K/D, team score | host reports `BOT_DOWN`; server tallies | **server decides and tallies** |
| Kill attribution on player death | client guesses (`botKiller()`) | **server `lastHitBy`** (client value ignored) |
| Moving enemy air units (`WORLD`) | host 2 Hz | host (unchanged) |
| Freaky plot / bosses / minions / quest spawns | host | host (unchanged; `MODES[x].plotHost`) |
| CTF flags, co-op waves, match phases, rotation | — / server | **server** |

`MODES` gains explicit capability flags instead of the overloaded `hostAuthority`: `serverBots`, `plotHost`, `worldHost` (for WORLD), `objectives: 'flag' | 'ctf' | 'waves' | null`. `HOST` messages stay for `plotHost`/`worldHost` only.

### Protocol v12 (changes only)

| Message | Dir | Change |
|---------|-----|--------|
| `HELLO` | C→S | + `diff` (difficulty of the room creator; sets the room's bot tier), + `rt` (rejoin token) |
| `WELCOME` | S→C | + `rt`, + `phase`, + `modeState` (flags/wave/timer), + `bots` roster; `hostId` only matters for plot/world |
| `WORLD_HASH` | C→S | new: `{ h }` after worldReady |
| `WORLD_NEED` | S→C | new: `{ token }`; the client then POSTs `/world` |
| `SNAP` | S→C | + `bots` (compact arrays), + `m` (bot missiles), + `fx` (drops), + `ms` (mode state, when changed) |
| `BOT_ROSTER` | S→C | new: `{ bots:[{id,name,team,lvl}] }` on change |
| `BOT` | — | **removed** (no host bots) |
| `BOT_HIT` | C→S | now handled by the **server**; per-weapon caps, rate limit, friendly-fire check |
| `BOT_DOWN` | S→C | now **originated by the server** |
| `BOT_FIRE` | S→C | unchanged shape; the source is the server sim |
| `DOWN` | C→S | `bot`/`byTeam` become hints; the server's `lastHitBy` wins |
| `MATCH` | S→C | generalised: `{ phase: 'warmup'\|'live'\|'end'\|'start', mode, limit, timeLeft, winner, summary, next:{mode, seed, in} }` |
| `OBJ` | S→C | new: objective events `{ kind: 'flagTaken'\|'flagDropped'\|'flagReturned'\|'captured'\|'waveStart'\|'waveClear'\|'objectiveHit', … }` (the kill feed / HUD); live state rides in `SNAP.ms` |

Bump `PROTOCOL_VERSION` to 12. The existing version check already forces old pages to reload.

### Where each target feature plugs in

| Feature | Server | Client | Depends on |
|---------|--------|--------|------------|
| **Server bots (TDM + Ace Hunt)** | `room.mjs`, `world.mjs`, `sim/roomSim.mjs`, `sim/botDirector.mjs`, `modes/tdm.mjs`, `modes/ffa.mjs` | `mp/bots.js` view-only, `mp/worldManifest.js`, `mp/index.js` (RULES.ace off) | `src/sim/*` on master, manifest |
| **CTF** | `modes/ctf.mjs`: two flags at team stands (z = ±0.55·MAP_BOUNDARY, height from the manifest; stands float on a plinth over water like the TDM flag). Pickup/capture/return by proximity of the **accepted STATE pose** (20 Hz × ≤ ~86 u/s ≈ 4 units between reports, so a 30-unit radius is reliable). A dropped flag hovers at the drop point and returns after N s or when a teammate touches it. Bot goals: attackers → enemy flag, carrier → home, defenders → patrol own stand, interceptors prefer the enemy carrier as a target | `mp/ctf.js`: reuse `flag.js` builder (parametrise colour/position), attach the flag mesh to the carrier's interpolated plane, HUD flag status, minimap blips, `OBJ` feed | server bots + `botGoals` hook in ace.js (`waypoint`/`rally`/`patrol` exist; add `prefer` target) |
| **Co-op vs bots (waves)** | `modes/waves.mjs`: players all on team 0; BotDirector spawns hostile aces (team 1) in waves of rising level/count, with a breather between waves. Win = survive N waves; lose = a defended objective with **server-owned HP** reaches 0 (or a shared respawn pool runs out). Strike bots target the objective via `botGoals` | `mp/waves.js`: wave HUD, objective marker + HP bar | server bots; manifest points for the objective spot |
| **Match loop / rotation** | Room phase machine; `modes/rotation.mjs` is a playlist wrapper keyed `rotation:<room>`, so fixed-mode rooms are unchanged. Rejoin tokens + 30 s slot grace | `mp/results.js` replaces `match.js` (per-mode summary, next mode/map countdown, reload with `rt`) | ModeController; profile.js for career XP |
| **Persistent progression** | none (out of scope: accounts) | `src/game/profile.js` (master): `vibepilot_profile` JSON `{v, career:{xp, rank}, stats, unlocks, campaign:{}}` with migration. Written at debrief/results and on `pagehide`. In-match power (level-ups adding HP and damage) **resets per match**; the career layer is rank, unlocks and cosmetics, so MP stays fair and the server's `MAX_REPORTED_HP` cap still holds | storage.js |
| **SP campaign** | none | `src/game/campaign.js` + `campaignData.js` (master). A mission = `{id, chapter, seed, rules (setRules patch), script (an ARCS-shaped arc using questData goal types), briefing (SPEAKERS), win/lose, reward}`. `quests.js` gets a `setQuestScript(arcs, {onScriptComplete})` seam instead of the hard-wired `ARCS`. Starting a mission = navigate to `?mission=<id>&seed=<seed>&autostart`, because the map seed is fixed at page load by `seed-random.js`. The existing "Replay this map" reload pattern does the same. The debrief records completion in `profile.campaign` | profile.js; quests.js seam |
| **Mobile/PC control presets** | none | `src/ui/controlPresets.js` (master): presets as data `{id, wheels:'pitch,yaw,throttle,roll', tilt:on/off, tiltRange, deadzone, expo, buttons:layout}`; a `settings.controlPreset` key plus per-preset overrides; `touch.js` reads the active preset; `input.js` unchanged (touchAxes already merge into `_gpAxes`). Gamepad/keyboard presets use the same shape | real-phone testing decides the default |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| `src/sim/*` ↔ callers | Plain function calls with an injected `world` adapter; intents as plain objects | No imports of singletons. Lint- and test-enforced |
| Room ↔ ModeController | Direct method calls (`onDown`, `tick`, `isOver`, `summary`, `botGoals`) | Modes never touch `ws` |
| Room ↔ RoomSim | RoomSim reads `room.players` accepted poses and the flare timestamps; it emits damage/death events back to Room | RoomSim keeps no `ws` references, so it can move to a worker |
| Server ↔ client | WS JSON v12 + HTTP POST `/world` | 8 KB WS cap kept; large manifest over HTTP |
| master ↔ multiplayer | Shared code (sim, profile, campaign, presets) is committed on master and merged forward | Never merge multiplayer → master |

---

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 1–5 rooms, ≤10 bots each (friends on a Pi) | Single Node process, one loop, 60 Hz fixed steps, 20 Hz SNAP. Nothing else needed |
| ~10–25 busy rooms on the Pi | Measure first. Likely knobs: bots in SNAP at 10 Hz (every other tick); trim snapshot precision; the dt = 2 degraded mode |
| Beyond one core | Shard rooms across `worker_threads` (Pi 5 has 4 cores). Room/RoomSim already keep no `ws` references; the main thread keeps sockets and forwards messages |

### Scaling Priorities

1. **First bottleneck: home upload bandwidth, not the CPU.** MULTIPLAYER.md already measured an 8-player room at about 1–2 Mbit/s up. SNAP size grows with *aircraft*, and TDM caps aircraft at 10 (bots only fill empty places), so bots do not raise TDM traffic much. Co-op waves (e.g. 4 players + 12 bots) do. Fixes, in order:
   - send static bot info once (`BOT_ROSTER`)
   - quantise
   - bots at 10 Hz
   - permessage-deflate, **only after benchmarking on the Pi**. The ws README says it is off by default on the server, has "significant overhead in terms of performance and memory consumption", and warns of memory fragmentation under concurrency on Linux. If enabled, use `threshold: 1024` and `concurrencyLimit`.
   - binary encoding (already on the MULTIPLAYER.md "Later" list)
2. **Second bottleneck: CPU from bot steps at 60 Hz.** Rough estimate, LOW confidence, to be measured in the capacity phase: about 3–10 µs per ace step on desktop, 2–3× that on a Pi 5 core. That gives roughly 0.1–0.2 % of a core per bot, so 10 bots/room ≈ 1–2 %, and a single thread runs out somewhere around 20–40 bot-filled rooms. That is beyond the 32-room cap only with headroom to spare. Build `tests/` load tooling (fake STATE clients + bot rooms) and extend the dashboard's tick-load line with sim time per room, so the bot cap comes from data.

---

## Anti-Patterns

### Anti-Pattern 1: Running the client world generation on the server
**What people do:** Import `populate.js` into Node behind DOM/scene stubs, or reseed global `Math.random` per room and hope the draw sequence matches.
**Why it's wrong:** Terrain pads depend on bases, ground units and civilians placed through modules that build meshes, labels (canvas) and audio. The sequence also changes with `RULES` per mode and with any draw a module makes at import time. One extra `Math.random()` anywhere on master silently desyncs server terrain from every client, and bots then "crash" into hills that clients don't see.
**Do this instead:** Use the World Manifest + hash (Pattern 3). Reconsider true headless worldgen only if accounts or dedicated maps ever need it.

### Anti-Pattern 2: Lifting `rival.js` into Node with its module singletons
**What people do:** Import `rival.js` on the server and call `spawnAce`/`updateRival` per room.
**Why it's wrong:** `rivals`, `rivalMissiles`, `aceBombs`, the current target `T`, `activeRival`/`aceLevel`, `rivalSkill()` (localStorage settings), `state`, `plane` and `document.getElementById('rival-warning')` are all module-level. Every room would share one list of aces and one difficulty, and the import fails on `scene`/`document` before that even matters.
**Do this instead:** Use the pure `stepAce(ace, dt, world, out)` with per-room collections passed in (Pattern 1).

### Anti-Pattern 3: Keeping a "host" for bots as a fallback
**What people do:** Leave the host bot path in `bots.js` "just in case".
**Why it's wrong:** You get two authorities for the same entities, double `BOT_DOWN` scoring, and ghosts when authority flips. That is the bug class this milestone exists to remove.
**Do this instead:** Delete the host bot path in the same phase that server bots land. `HOST` stays only for plot/world.

### Anti-Pattern 4: Separate interpolation clocks for bots and players
**What people do:** Keep a separate `BOT` message timed by local receive time (today: `INTERP_DELAY 150` on `performance.now()`).
**Why it's wrong:** Bots and players drift relative to each other, so dogfights near a bot look off, and hit judgement (the shooter decides) uses inconsistent positions.
**Do this instead:** Put bots in `SNAP` with the server `time` and interpolate them with the same `sampleAt(serverNow() − 100)` as players.

### Anti-Pattern 5: Full lag compensation / server rewind
**What people do:** Build a rewinding hit validator for player shots on bots.
**Why it's wrong:** The game deliberately trusts the shooter among friends, and the server already caps damage and rate-limits. Rewind needs player hit shapes on the server (`hitShapes.js` uses mesh geometry), which is a large cost for no requirement.
**Do this instead:** Favour the shooter, add per-weapon damage caps and the friendly-fire check on `BOT_HIT`. For server-controlled bots, resolve hits at the current simulated tick with skill-based hit rolls, exactly as `rival.js` does today for remote targets.

### Anti-Pattern 6: Changing the room key to drop the mode for rotation
**What people do:** Rekey every room by name so modes can rotate.
**Why it's wrong:** It breaks the room picker's "one default room per mode", `/rooms`, existing links and tests.
**Do this instead:** Add a `rotation` pseudo-mode (`rotation:<name>`) whose room holds `currentMode`. Fixed-mode rooms stay as they are.

---

## Suggested Build Order

Dependencies first. **(M)** = on master, then merged into multiplayer. **(MP)** = multiplayer branch only. Tracks A and B can run in parallel.

**Track A — server-authoritative bots and modes**

1. **(M) Sim core extraction: no behaviour change.**
   - Extract `src/sim/rng.js`, `src/sim/heightField.js` (`terrain.js` delegates to it), `src/sim/ace.js`, `aceMissile.js` and `combatRules.js` from `rival.js`. `rival.js` becomes the SP adapter.
   - Add the ESLint guard and `tests/sim-headless.mjs`.
   - Gate: browser probes plus a scripted SP Ace Hunt comparison (same seed, same RNG → same ace trajectory before and after, within tolerance).
   - *Avoids:* rival singletons, scratch aliasing (brain-private scratch, no shared `_sv*`), hidden `Math.random`.
   - *Research flag:* needs care. `rival.js` is the largest file and the hottest SP feature.
2. **(MP) Server foundation.**
   - Split `server.mjs` into `room.mjs` / `world.mjs` / `modes/*` with today's behaviour (TDM `checkMatch` → `modes/tdm.mjs`).
   - Add the World Manifest (`WORLD_HASH` / `WORLD_NEED` / POST `/world`) and the fixed-step loop skeleton.
   - Add a browser probe that writes `tests/fixtures/world-<seed>.json`.
   - Gate: `test:mp` passes unchanged; server `heightAt` equals client `heightAt` on a sample grid for several seeds and for both `enemies` on/off.
3. **(MP) Server bots, protocol v12.**
   - Add RoomSim and BotDirector (TDM team fill, rally to the flag, patrol, Ace Hunt for pvp/coop).
   - `SNAP.bots`, `BOT_ROSTER`, server `BOT_HIT`/`BOT_DOWN`, server `lastHitBy`.
   - Strip `bots.js` to view/proxy; `RULES.ace = false` on MP clients.
   - **No farming yet.**
   - Gate: `test:mp-browser` (two headless players + server bots); bots survive the host leaving.
4. **(MP) Capacity measurement on the Pi.**
   - Load generator (fake STATE clients), bot-filled rooms, sim time on the dashboard.
   - Extrapolate to 2/4/8/16 GB VPS tiers; set the bot caps and snapshot-rate knobs from the numbers.
   - Do this **before** CTF and waves add load. The tooling is reused for every later mode.
5. **(MP) Match loop generalisation.**
   - Phase machine, generalised `MATCH`, `results.js`, rejoin tokens, the `rotation:<room>` playlist with reload-based mode/map switches.
   - Needs **profile.js (B1)** for career XP on the results screen. A stub is acceptable if B1 lags.
6. **(MP) CTF.**
   - `modes/ctf.mjs`, `mp/ctf.js`, the `botGoals` objectives (`prefer` target).
   - *Research flag:* bot objective play (carrier escort/intercept) needs tuning playtests.
7. **(MP) Co-op waves.**
   - `modes/waves.mjs`, a server-owned objective HP, `mp/waves.js`.
   - Reuses CTF's `botGoals` plumbing, so it comes after CTF.
8. **(MP, optional within the milestone) Server HP authority for shared units + server-side bot farming.**
   - Manifest v2 unit list, server-validated `UNIT_HIT`.
   - Restores the "bots farm bases for XP" behaviour that phase 3 drops. Defer if the schedule is tight.

**Track B — client-only, master (parallel with A)**

1. **(M) `profile.js`:** a persistent pilot profile with schema version and migration. Hook SP debrief.
2. **(M) Campaign:**
   - Add the `setQuestScript` seam in `quests.js`.
   - Write `campaign.js` / `campaignData.js` and a mission select menu.
   - Save to the profile; missions run on fixed seeds via the reload URL.
3. **(M) Control presets:**
   - `controlPresets.js`, the settings key, and `touch.js` reading the preset.
   - Gamepad/keyboard presets in the same shape.
   - **Real-phone testing picks the default.**

Folding `docs/BACKLOG.md` items in fits naturally:
- Code health (P3.1 large files) is satisfied by A1.
- Test gaps join A2 and A3.
- Docs sync (P3.2) belongs to the end of A3 and A5, when `MULTIPLAYER.md` / `game-modes.md` change substantially.

**Ordering rationale:**
- A1 comes before everything server-side, because the server cannot run bots without pure sim modules.
- A2's manifest comes before A3, because bots crash without terrain.
- A3 comes before A4, because there is nothing to measure without server bots.
- A4 comes before A6/A7, so the bot caps are known before the modes that need more bots.
- A5 comes before A6/A7, so new modes plug into the phase machine instead of copying TDM's ad-hoc restart timer.
- B1 comes before B2 and A5, because both persist through the profile.

---

## Sources

- Codebase (HIGH; read directly):
  - `server/server.mjs`, `src/net/protocol.js`, `src/net/net.js`
  - `src/mp/bots.js`, `coop.js`, `plot.js`, `flag.js`, `match.js`
  - `src/entities/rival.js`, `src/player/flight.js`, `src/world/terrain.js`, `world.js`, `populate.js`
  - `src/game/quests.js`, `questData.js`, `progression.js`, `rules.js`
  - `src/core/settings.js`, `storage.js`, `three.js`, `src/debug/seed-random.js`
  - `src/ui/touch.js`, `src/input.js`
  - `MULTIPLAYER.md`, `docs/multiplayer/game-modes.md`, `.planning/codebase/*`
- Local verification (HIGH): the vendored `three.module.min.js` (REVISION 164) imports and runs Object3D/Vector3/Quaternion/BoxGeometry math in Node v18.14.0 with no DOM (about 27 ms import, about 0.23 µs per rotate+integrate step on the dev PC).
- [ws README: permessage-deflate](https://github.com/websockets/ws/blob/master/README.md): disabled by default on the server; significant CPU and memory overhead; fragmentation warning; `threshold` / `concurrencyLimit` options (MEDIUM; official docs via WebFetch).
- [AccelByte: server- vs client-authoritative architecture](https://accelbyte.io/blog/server-authoritative-vs-client-authoritative-architecture), [PurrNet lag compensation docs](https://purrnet.dev/docs/client-side-prediction/lag-compensation): "favour the shooter" and the rewind trade-offs; server-controlled bots resolve at the simulated tick (LOW–MEDIUM; general pattern, used only to confirm the no-rewind choice).
- [dsim PR #103: rooms on worker threads](https://github.com/genius0412/dsim/pull/103): one example of sharding rooms over `worker_threads` raising rooms per machine (LOW; anecdotal, not Pi-specific, so the Pi must be measured).

---
*Architecture research for: VibePilot milestone (server-authoritative bots, CTF, co-op waves, match loop, progression, campaign, control presets)*
*Researched: 2026-10-02*
