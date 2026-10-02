# Phase 1: Server-Run Bots in TDM - Research

**Researched:** 2026-10-02
**Domain:** Pulling a DOM-free sim core out of a vanilla-JS Three.js game and running authoritative bot AI on a Node `ws` server
**Confidence:** HIGH for code-level findings (every claim comes from source read this session). MEDIUM for the server-sim design (the pattern is standard, but tuning is unmeasured). LOW for hit-fairness tuning numbers until they are measured.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### How bots look
- **D-01:** Bots carry a small grey **BOT** badge after the name, on the name tag and the Tab scoreboard row (e.g. "Viper BOT").
- **D-02:** Every bot shows its skill tier as stars: ace ★★★, average ★★, weak ★ (on name tag and scoreboard).
- **D-03:** Bot callsigns are drawn at random from a larger pool each match (extend/reuse `src/mp/callsigns.js`), not the fixed Viper/Hawk… vs Ghost/Talon… lists in `src/mp/bots.js`.
- **D-04:** On the Tab scoreboard, bots and humans are mixed in one list per team, sorted by score; the badge tells them apart.

#### Bot gunfire and hit authority
- **D-05:** Bot gunfire at players is **simulated by the server**: the server flies each bot bullet against the player's reported positions. This replaces the current skill dice roll for remote players (`rival.js` ~line 496). — **Reversibility:** costly — protocol v12 messages, server bullet sim and client tracer rendering all depend on it.
- **D-06:** Lag fairness **favours the target**: the server keeps a short history (~100 ms) of each player's reported positions and counts a bot bullet/missile hit only if it hits consistently across that window, so a near-miss on the player's screen doesn't become a hit.
- **D-07:** Bot missiles at players are also **server-simulated** (homing on the server); the player's flares are reported to the server and decoy missiles there. Players still see the missile on screen.
- **D-08:** Bot-vs-bot fights use **full bullet simulation on the server** (not a skill roll). Pi CPU cost is accepted; Phase 2's benchmark measures it and sets caps accordingly.
- Players' own hits on bots stay shooter-reported but server-checked (BOT-02: damage caps, no friendly fire, position history).

#### Bot strength and growth
- **D-09:** Skill tiers map to the existing tables: ace = `RIVAL_SKILL.hard`, average = `RIVAL_SKILL.medium`, weak = `RIVAL_SKILL.easy` (`src/config.js`, mapping in `src/core/settings.js` `ACE_TIER`). On the server the tier is per bot, not read from browser settings.
- **D-10:** Bot difficulty is fixed for every room (the 1 ace / 2 average / 2 weak spread per team); no room difficulty option.
- **D-11:** Bots keep levelling up from kills during a match (existing `rewardAce` growth: HP, skill, ammo); the in-match level cap arrives in Phase 3 (MATCH-06) and applies to bots the same way as players.
- **D-12:** Bot respawn delay equals the players' (3 s, `LIMITS.respawnMs`) instead of today's 8 s `BOT_RESPAWN_MS`.

### Claude's Discretion
- Empty-room handling beyond BOT-07 (pause when no humans; whether/when to reset the match later).
- The maximum number of bots chasing one human (BOT-06) — pick a sensible value (e.g. 2) and make it a constant.
- Which bot gives up its slot when a human joins a team (suggested: weakest first, keep the team's ace).
- Protocol v12 message shapes, server tick structure (60 Hz fixed sub-steps inside the 20 Hz broadcast), World Manifest transport.
- How the server simulation stays DOM-free while single-player keeps identical behaviour.

### Follow-up decisions (added to CONTEXT.md after this research; they answer the Open Questions below)
- **D-13:** Only TDM bots move to the server in Phase 1; PvP and Co-op Ace Hunt aces stay host-run until Phase 4 (Open Q1).
- **D-14:** Server bots keep single-player missile awareness via server copies of player missiles (Open Q2).
- **D-15:** Players see the real server bullets; the server sends each bot burst (Open Q3 — overrides the cosmetic-tracer recommendation).
- **D-16:** A shot-down bot keeps its level when it respawns (Open Q4 — overrides the reset recommendation).

### Deferred Ideas (OUT OF SCOPE)
- Room-level bot difficulty option (Easy/Normal/Hard shifting all bots) — declined for now; revisit after playtests.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| HOST-05 | Dev PC runs Node 24; browser suites run without the playwright-core workaround | § Environment Availability (Node 18.14.0 today; `playwright-core` 1.63.0 declares `"node": ">=20"`); § Pattern 0 |
| SIM-01 | Ace brain, ace missile, combat rules, terrain height field and per-room RNG in `src/sim/`, no DOM/WebGL/audio/settings/registry imports; ESLint rule fails on a browser-only import | § rival.js extraction inventory; § Pattern 1–3; § ESLint boundary (allow-list regex verified against ESLint 10.10) |
| SIM-02 | A Node test imports `src/sim/` without DOM shims and steps an ace through a dogfight | § Pattern 1 (Object3D body works in Node: verified); § Validation Architecture `tests/sim-headless.mjs` |
| SIM-03 | Single-player Ace Hunt plays the same (same-seed regression; all suites pass) | § Same-seed regression method (global seeded `Math.random`, `simulate(1)` stepping, golden trace recorded BEFORE extraction; synchronous adapter callbacks keep the RNG draw order) |
| BOT-01 | TDM bots simulated by the server; room keeps bots when the host or anyone leaves | § Pattern 5 (RoomSim in server tick), § Pattern 10 (BotDirector), § empty-room TTL |
| BOT-02 | Player hits on bots checked by the server (caps, no friendly fire, bot position history); server announces death and credits kill | § Pattern 8 |
| BOT-03 | Bot hits on players resolved by the server; kill credit from server's last-hit record | § Pattern 6–7 (server bullets/missiles, `lastHitBy`, DOWN attribution) |
| BOT-04 | Same behaviour on server as browser (60 Hz fixed sub-steps; parity test) | § Pattern 5 (accumulator, dt = 1), § Validation: `sim-parity` |
| BOT-05 | Skill spread 1 ace / 2 average / 2 weak per team; labelled as bots on name tags and scoreboard | § Pattern 10, § Pattern 11 |
| BOT-06 | Max N bots chase the same human | § Pattern 10 (`targets(ace)` filter, `MAX_CHASERS = 2`) |
| BOT-07 | Rooms with no humans pause their simulation | § Pattern 10 (pause + TTL; existing test `roomsCleanedUp` must change) |
| BOT-08 | Server owns enemy-base unit HP; everyone sees the same damage; bots farm units again | § Pattern 9 (manifest unit table, `canDamageUnit` shared rule, hp in relays) |
| BOT-09 | Server knows the terrain (World Manifest from first client, hash from every client); mismatch detected and reported | § Pattern 4 |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Directives from `./.claude/CLAUDE.md`, `.planning/PROJECT.md`, `docs/BACKLOG.md` § Rules and the user's memory notes. They carry the same weight as locked decisions:

- **Tech stack:** vanilla ES modules, vendored Three.js r164, **no build step**, no frameworks.
- **Git:** commit locally, **never push**. Pushing `master` updates the live game. Leave `VibePilot.7z` and `backup/` untouched.
- **Branch rule:** shared/single-player code is committed on `master` (worktree `C:\Programowanie\VibePilot-master`), then `master` is merged into `multiplayer` (`C:\Programowanie\VibePilot`). Never merge `multiplayer` → `master` in this phase. Multiplayer-only code (`src/mp`, `src/net`, `server/`) is committed on `multiplayer`.
- **Quality gate:** ESLint plus the relevant suites pass before every commit. `npx eslint src server tests` (no `server` on master); single-player: `tests/browser-probes.mjs`; multiplayer: `npm run test:mp` and `tests/mp-browser.mjs`.
- **Conventions:** 4-space indent; named exports; constants UPPER_SNAKE in `config.js` or beside their module; module-private scratch vectors with `_` prefix; JSDoc on non-obvious contracts; `// --- Section ---` markers; tests print `PASS name {json}` / `FAIL …` lines via a `check()` helper and exit non-zero on failure.
- **Error handling:** never throw user-facing errors; validate and ignore bad input (the server silently drops invalid messages); `console.warn` for non-fatal issues.
- **No module-level side effects** beyond imports and constants (rival.js breaks this with `document.getElementById` at line 105; the extracted sim must not).
- **Server trust model:** the server validates every client report (see `VALIDATION`, `PVP_DAMAGE`, `MAX_REPORTED_HP` in `src/net/protocol.js`).
- **Measure, don't guess** for anything tuned (BACKLOG rule 4): record before/after numbers.
- GSD workflow: changes go through GSD commands (planner/executor).

## Summary

The phase has three separable halves, and the branch rule fixes their order. (1) On `master`: install Node 24 (HOST-05). Record a golden single-player ace trace **before** touching `rival.js`. Then extract `src/sim/` (ace brain, ace missile, combat rules, height field, RNG) and turn `rival.js` into a thin single-player adapter that must reproduce the golden trace exactly. (2) Merge `master` → `multiplayer`. (3) On `multiplayer`: add protocol v12, the World Manifest, and a server-side `RoomSim`/`BotDirector` that flies TDM bots with the shared brain at 60 Hz fixed steps inside the existing 20 Hz tick. Rewrite `src/mp/bots.js` as view/proxy only for TDM, and move unit HP authority to the server.

The most important code-level finding: single-player randomness is the **global `Math.random`, seeded by `src/debug/seed-random.js` (mulberry32)**. `simulate(dt)` in `src/game/simulation.js` can be driven synchronously from a probe with `state.isPaused = true` (the existing `fixedStep` probe does exactly this). A same-seed regression is therefore feasible and can be **bit-exact**, provided the extraction keeps the **order of `Math.random` draws** unchanged. The brain must therefore call the platform's side effects through **synchronous adapter callbacks at the original call sites** (not a deferred intent queue). `THREE.MathUtils.generateUUID()` consumes 4 `Math.random` draws (verified), so ace id creation must stay at the same point.

The `rival.js` brain is already close to pure. Every flight and AI function (`steer`, `setThrottle`, `avoidTraffic`, `applySafety`, `leadPoint`, `checkThreats`, `startBreak`, `tickWeapons`, `updateMissileLock`, `turnToward`, `patrolPoint`, `rewardAce`) reads only `config.js` constants, THREE math, `rivalSkill()`/`difficulty()`, a handful of `state` fields and the registries. Each of these becomes a field of an injected `world` object. The vendored Three.js r164 `Object3D` runs in Node unchanged (verified: 22 ms import, rotate/integrate OK), so the server bot "body" can be a bare `Object3D` with identical math to the browser's `Group`.

**Primary recommendation:** Do the work in this order. Wave 0: Node 24 + golden trace on master. Wave 1: `src/sim/` with sync-callback world adapter + ESLint allow-list on master, gated by an exact golden-trace match, then merge. Waves 2–4 on multiplayer: World Manifest (HTTP POST, Int16 heights, FNV-1a hash) → RoomSim/BotDirector in the 20 Hz tick with a 60 Hz accumulator → view-only client bots with BOT badge and stars.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Ace brain + flight (steer, throttle, safety, threats, weapon timing) | Shared pure module `src/sim/ace.js` | — | Must run identically in browser (SP Ace Hunt, pvp/coop host aces) and Node (server bots) |
| SP Ace Hunt spawning, banners, warnings, meshes, labels, real bullets | Browser (`src/entities/rival.js` adapter) | — | DOM, scene, audio, settings; master-only concern |
| TDM bot lifecycle (team fill, tiers, names, respawn, chaser cap, pause) | API/Backend (`server/sim/botDirector.mjs`) | — | Must survive host leaving (BOT-01) |
| Bot bullets/missiles vs players and bots; flares; last-hit record | API/Backend (`server/sim/roomSim.mjs`) | Browser draws tracers/missiles | D-05..D-08: server-simulated |
| Player hits on bots (claim) | Browser (shooter detects on proxy) | Backend validates + applies (BOT-02) | Favour the shooter, server checks caps, team and history |
| Player HP and own death | Browser (client applies `BOT_FIRE`, reports `DOWN`) | Backend attributes kill via `lastHitBy` | Existing trust model: client owns own HP (`MAX_REPORTED_HP` clamp) |
| Terrain heights | Browser generates (seeded worldgen) | Backend holds a World Manifest copy, `heightAt` via `src/sim/heightField.js` | Worldgen needs scene/labels/audio, so upload instead of regenerate |
| Enemy-base unit HP | Backend (manifest unit table) | Browser renders, reconciles to server HP | BOT-08 |
| Moving enemy air units (positions), Freaky plot/bosses | Browser host (unchanged, `WORLD`/`BOSS`) | — | Out of scope (REQUIREMENTS "Out of Scope": server-run Freaky plot) |
| BOT badge, stars, scoreboard mixing | Browser (`src/mp/remotePlanes.js` labels, `scoreboard.js`, `index.js` chip) | Backend supplies tier in roster | Presentation |
| Node 24 + Playwright test runtime | Dev PC (owner installs) | — | HOST-05 |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Node.js | 24.x LTS ("Krypton"; 24.21.0 on nodejs.org dist, winget `OpenJS.NodeJS.LTS` currently offers 24.19.0) | Dev PC runtime for server, tests, Playwright | `playwright-core` 1.63.0 declares `"engines": { "node": ">=20" }` [VERIFIED: node_modules/playwright-core/package.json:10-12]; ESLint 10.10.0 declares `"^20.19.0 \|\| ^22.13.0 \|\| >=24"` [VERIFIED: node_modules/eslint/package.json engines]; Node 24 is the Pi target in Phase 2 [CITED: nodejs.org/dist/index.json] |
| Three.js (vendored) | r164 (`three.module.min.js`) | Vector/Quaternion/Object3D math in both browser and Node | Already in repo; verified this session in Node 18: `REVISION 164`, import 22 ms, `Object3D.rotateX/Y/Z` + `updateMatrixWorld` work with no DOM [VERIFIED: local probe] |
| ws | 8.22.0 | WebSocket server | Existing; `engines.node >=10.0.0` [VERIFIED: node_modules/ws/package.json] |
| ESLint | 10.10.0 (+ `@eslint/js` 10.0.1, `globals` 17.12.0) | Sim boundary enforcement | Existing; `no-restricted-imports` `patterns[].regex` allow-list verified working this session [VERIFIED: local ESLint API probe] |
| playwright-core | 1.63.0 | Browser suites | Existing; needs Node ≥ 20 |

### Supporting (built-ins, no install)
| Facility | Purpose | When to Use |
|---------|---------|-------------|
| `node:zlib` (optional) | gunzip a compressed manifest POST body | Only if the client gzips with `CompressionStream` |
| `performance.now()` (Node global) | Server fixed-step accumulator clock | RoomSim loop |
| ESLint Node API (`new ESLint().lintText`) | Test that a forbidden import inside `src/sim/` fails lint (SIM-01) | `tests/sim-headless.mjs` |
| `node:vm` | Evaluate the classic script `src/debug/seed-random.js` in a sandbox to prove `src/sim/rng.js` yields the identical sequence | `tests/sim-headless.mjs` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Manifest of finished heightfields (upload) | Manifest of generation params (islet polygons, perm table, per-islet rugged/ox/oz/curve, pads) with server regeneration | ~10–20 KB instead of ~100–200 KB and less trust in uploaded heights. But it means extracting `coastField`/`noise`/`initTerrain`/pads from `terrain.js` into `src/sim` too (bigger SP-touching refactor), and cross-engine `Math.pow` drift could make server and Safari/Firefox hashes disagree. **Not recommended for Phase 1.** |
| HTTP POST `/world` | Chunked WS messages under the 8 KB cap | WS needs reassembly, eats the 60 msg/s budget, and can't stream; raising `maxPayload` widens DoS for every message type |
| Sync adapter callbacks | Deferred intent queue (`out.push({k:'gun'…})`) as in ARCHITECTURE.md Pattern 1 | Intents reorder side effects relative to later brain `Math.random` draws (e.g. `popFlares` → `createExplosion` happens mid-brain), so SP traces stop being bit-exact and SIM-03 can only be checked statistically |
| `Object3D` body on server | Plain `{pos, quat}` state object (PITFALLS #2) | A plain object re-implements `rotateX/Y/Z` and `localToWorld`, which risks float differences and breaks BOT-04 parity. Object3D is cheap at ≤10 bots/room |
| FNV-1a hash (planned as `src/net/hash.js`, multiplayer-only) | `crypto.subtle.digest('SHA-256')` | `crypto.subtle` exists only in secure contexts; LAN testing over `http://192.168.x.x:8787` is not one. The hash checks consistency, not adversarial integrity |

**Installation:** none (no new npm packages). Node 24 is installed by the owner (see Environment Availability).

## Package Legitimacy Audit

No external packages are added in this phase. Node 24 is a runtime installed from nodejs.org / winget, not an npm dependency.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| *(none)* | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
                        ┌──────────────── master (shared, lint-guarded) ────────────────┐
                        │ src/sim/rng.js  heightField.js  combatRules.js  hash.js        │
                        │ src/sim/ace.js (stepAce, createAce, rewardAce, skillOf)        │
                        │ src/sim/aceMissile.js (createAceMissile, stepAceMissile)       │
                        └──────▲───────────────────────────────▲─────────────────────────┘
       world adapter (SP):     │                               │   world adapter (server):
 rival.js ── targets=[player], │                               │   RoomSim ── targets = enemy players (poseAt) + enemy bots,
 heightAt=terrain.js, tier=    │                               │   heightAt = manifest field, tier = bot.tier,
 rivalSkill(), fireGun→        │                               │   fireGun → server bullet, launchMissile → server missile,
 spawnEnemyBullet, crash→      │                               │   crash/midAir → bot down, rng = room mulberry32
 destroyAirUnit …              │                               │
                               │                               │
 Browser client (multiplayer)  │                     Node server (multiplayer)
 ───────────────────────────── │                     ──────────────────────────────────────────────────────────────
 page load → seeded worldgen → worldReady                   WS: HELLO/WELCOME (v12)
   └─ mp/worldManifest.js: quantise fields + units + pts      │
      → hash h → WORLD_HASH{h} ───────────────────────────────▶ world.mjs: no manifest? → WORLD_NEED{token} ─┐
      ◀────────────────────────────────────────────────────────  (else compare h → WORLD_BAD{h, room} on diff) │
      POST /world?room&token (text/plain JSON) ─────────────────▶ validate + store → heightAt ready ◀───────────┘
                                                                 │
 player flies → STATE 20 Hz ───────────────────────────────────▶ acceptState → pose history ring (per player)
 FIRE flare ───────────────────────────────────────────────────▶ flareUntil (rate-limited)
                                                                 │
                                                       20 Hz tick (setInterval 50 ms)
                                                         ├─ for each room with humans>0 and manifest ready:
                                                         │    accumulator(performance.now) → k × step(dt=1) (k≤6)
                                                         │      BotDirector: fill teams, respawn (3 s), chaser cap
                                                         │      stepAce(bot) per bot → callbacks
                                                         │      server bullets/missiles step → hit tests:
                                                         │         vs players: poseAt(t), poseAt(t−100ms) both inside → hit
                                                         │         vs bots: sphere at current pose
                                                         │      bombs/guns on manifest units → unit HP
                                                         ├─ hits → BOT_FIRE (victim only), lastHitBy[victim]
                                                         ├─ bot deaths → BOT_DOWN + SCORE (tally, checkMatch)
                                                         └─ SNAP {players, bots[], m[], fx[]} encoded once per room
 ◀── SNAP: bots interpolated at serverNow()−100 ms (same clock as players)
 shooter hits proxy bot → BOT_HIT{bot,dmg,w,p} ─────────────▶ validate (alive, team, cap, rate, history) → hp −= dmg
 UNIT_HIT{n,dmg,w} ─────────────────────────────────────────▶ canDamageUnit + cap → hp → relay {from,n,dmg,w,hp}
 BOT_FIRE → damagePlayer → at 0 HP → DOWN{hint} ────────────▶ attribution from lastHitBy (≤10 s), not the hint
```

### Recommended Project Structure
```
src/sim/                     # NEW on master — pure; may import only ./*.js, ../config.js, ../../three.module.min.js
├── rng.js                   # mulberry32(seed) factory (same algorithm as debug/seed-random.js)
├── heightField.js           # TERRAIN constants used by sampling, sample(), heightAt(fields, x, z)
├── combatRules.js           # canDamageUnit(), aimEnemyBullet() (pure part of spawnEnemyBullet), hit radii
├── (hash.js)                # PLANNED AS src/net/hash.js instead (multiplayer-only, pure) — only the manifest uses it; see Plan 01-04
├── ace.js                   # createAce, stepAce, rewardAce, clampAmmo, skillOf (+ farm/bomb logic)
└── aceMissile.js            # createAceMissile, stepAceMissile
src/entities/rival.js        # master: SP adapter — same public exports as today
src/world/terrain.js         # master: heightAt delegates to sim/heightField.js; + terrainFields() accessor
src/combat/enemyBullets.js   # master: uses aimEnemyBullet() (same draw order)
src/combat/damage.js         # master: canDamageGround delegates to canDamageUnit
src/mp/worldManifest.js      # multiplayer: build, quantise, hash, upload
src/mp/bots.js               # multiplayer: TDM view/proxy only (pvp/coop host aces stay — D-13)
server/world.mjs             # multiplayer: manifest validation/store, heightAt, unit table, hash
server/sim/roomSim.mjs       # multiplayer: fixed-step bots, bullets, missiles, unit HP
server/sim/botDirector.mjs   # multiplayer: team fill, tiers, names, respawn, chaser cap
tests/sim-headless.mjs       # master: SIM-01/02 + rng parity + lint boundary
tests/fixtures/ace-trace-*.json  # master: golden SP traces (recorded BEFORE the extraction)
tests/mp-sim.mjs             # multiplayer: RoomSim unit tests (no sockets) + BOT-04 tick parity
```

### Pattern 0: Order of work (branch rule + golden trace)
1. **HOST-05 first** (owner installs Node 24). Every browser suite, including the golden-trace recording, needs Playwright on Node ≥ 20.
2. **Golden trace before extraction** (master): add the `aceTrace` probe and commit its fixture while `rival.js` is still the monolith.
3. Extract on master; the probe must reproduce the fixture; all probes pass; commit; `git merge master` in the multiplayer folder.
4. Server work on multiplayer only. A commit on `multiplayer` that touches `src/sim/`, `src/entities/rival.js`, `src/world/terrain.js`, `src/combat/*` violates the branch rule (PITFALLS #1).

### Pattern 1: rival.js → `src/sim/ace.js` extraction inventory

**What:** Move every function that decides or integrates into `src/sim/ace.js`, behind an injected `world` adapter. Every side effect stays in the adapter and is called **synchronously at its original line**.

Imports of `rival.js` and where each goes [VERIFIED: src/entities/rival.js:23-47 read this session]:

| rival.js dependency | Used for (line) | Destination |
|---|---|---|
| `config.js` constants | everywhere | sim (allowed import) |
| `THREE` global | Vector3/Quaternion/MathUtils | sim imports classes from `../../three.module.min.js` (same module URL as `src/core/three.js:11`, so same classes in the browser) |
| `state` (`isGameOver`, `_playerDown`, `speed`, `flareTimer`, `awaitingStart`, `_gameElapsed`, `playerDamageMultiplier`) | localTarget (53-55), alive (231), throttle (339), traffic (361), pickups clock (654), Ace Hunt HP (129) | SP adapter → `world.gameOver`, `world.now()`, target objects |
| `scene`, `plane`, `missileModel`, `_bombBodyGeo…`, `createRivalVisual`, `aceGeo`, `kitMaterial`, `markShared` | meshes | SP adapter only |
| `_up3` (core/scratch.js) | missile orientation | sim-private constant |
| registries `airUnits, collectibles, enemyBullets, groundUnits, markers, missiles` | traffic 360, mid-air 293, farm 566-575, pickups 642/656/663, threats 396 | `world.traffic(ace)`, `world.collide(ace)`, `world.farmUnits()`, `world.pickups()`, `world.incoming(ace)` |
| `pointsHit` (hitShapes) | mid-air 296 | SP `world.collide` (server: sphere test with `RIVAL.collisionRadius`, `collisionScale: 0.8`, which is defined but unused today [VERIFIED: grep shows only src/config.js:121]) |
| `beginHits`, `canDamageGround`, `groundUnitWorldPos` | farm hits 491-494, 624-631 | farm path → `world.unitHit(...)`; the eligibility rule → `src/sim/combatRules.js canDamageUnit` |
| `spawnEnemyBullet`, `damagePlayer` | 483, 548 | SP `world.fireGun`, `world.missileHit` |
| `createExplosion`, labels, notifications, `threatTone`, `runHooks`, `document` (105, 698-707) | fx/HUD | SP adapter (sync callbacks `onFlares`, `onContact`, `onChanged`, `onLevelUp`) |
| `difficulty()`, `rivalSkill()`, `onSettingChange`, `settings`, `setSetting` | tier/multipliers | `world.tier(ace)`, `world.enemyDamage()`, `world.enemyFireInterval()`; settings listeners stay in the adapter |
| `heightAt` (terrain.js) | safety 372, crash 284, bombs 620 | `world.heightAt(x, z)` |
| `destroyAirUnit` | crash 286, mid-air 685/689 | `world.crash(ace)`, `world.midAir(ace, other)` |
| `performance.now()` | `au.firingAt` 479 | adapter, inside `fireGun` callback |

Functions [VERIFIED: src/entities/rival.js read in full]:

| Function (line) | To | Notes |
|---|---|---|
| `acquire` 63, `nearestTarget` 80, `targetById` 88 | sim | iterate `world.targets(ace)` (SP: `targetsFn(au)`) |
| `makeAce` 138 | sim `createAce` | id param: the adapter calls `THREE.MathUtils.generateUUID()` at the same point (4 `Math.random` draws, verified); `lastKnown` initial position as a param (SP: `plane.position.clone()`) |
| `spawnRival` 117, `spawnAce` 168, `toggleRivalMode`, `rivalStatus`, `acesShotDown`, `rivalMissilesInFlight`, `updateRivalSystem` 207, `updateWarnings`, `banner`, `createRivalVisual` | SP adapter | public exports unchanged (importers: `ai.js`, `gameOver.js`, `input.js`, `ui/minimap.js`, `ui/rivalHud.js`, `mp/bots.js`) |
| `skillOf` 201 | sim | `au?.level ?? aceLevel` → `ace.level ?? 1` (`aceLevel` is SP module state; `ace.level` is always set by spawn paths) |
| `updateRival` 224 | sim `stepAce` | label sprite move (280) stays in adapter; crash (284-288) → `world.crash`; mid-air → `world.collide` + `world.midAir` |
| `steer`, `setThrottle`, `avoidTraffic`, `applySafety`, `leadPoint`, `checkThreats`, `startBreak` | sim | `checkThreats` decoy side effect `m.target = null` (401) → `world.decoy(m)`; banner at 249 → `world.onContact` |
| `popFlares` 440 | sim + `world.onFlares(ace)` | explosions stay in adapter, called synchronously |
| `tickWeapons`, `clampAmmo` | sim | `clampAmmo` still called by the SP difficulty listener |
| `fireGuns` 467 | sim + `world.fireGun(ace, target, muzzle, aim, damage)` | callback at the line-480 branch point, **after** the 3 spread draws (477) and before `burstLeft--` (497). SP: local → `spawnEnemyBullet` (+3 draws) + `setLength(RIVAL.bulletSpeed + speed)` + damage; unit/remote hit rolls stay SP-adapter code |
| `updateMissileLock` 503, `launchMissile` 513 | sim + `world.launchMissile(ace, side, target)` | pure `createAceMissile(ace, side, targetId, position)`; SP passes the mesh's `position` |
| `turnToward`, `updateRivalMissiles` 531 | `aceMissile.js stepAceMissile(m, dt, world)` → `'hit' \| 'out' \| null` | SP adapter keeps mesh quaternion, `animate`, explosion, scene removal |
| `farmTarget`, `hasBombs`, `bombRun`, `tryBombRelease`, `updateAceBombs` | sim (server is the only farmer after the TDM host path goes) | `world.farmUnits()` yields `{id, position, collisionRadius, hostile, alive(weapon), air?}` |
| `patrolPoint` 637, `usePickups` 653 | sim | `world.pickups()` → `{collectibles, markers}` with `.position`; `world.now()` replaces `state._gameElapsed` |
| `rewardAce` 667 | sim `rewardAce(ace, xp, world)` | `world.onLevelUp(ace)` for label + `aceLevelUp` hook; keep SP export `rewardAce(au, xp)` as a wrapper |
| `midAir` 682 | SP adapter | server: both bots down, no credit |

**SP draw-order hazard map** (every `Math.random` site in rival.js, in call order within a step): radar ping 245 (2), `checkThreats` react roll 407 (1), break time 423 (1), `startBreak` 433/435 (2), `tryBombRelease` 601 (≤1), `fireGuns` spread 477 (3), unit/remote hit rolls 490/496 (1), `patrolPoint` 647 (3). Plus outside the brain: `spawnRival` angle 123 (1), `generateUUID` in `makeAce` (4), `spawnEnemyBullet` spread (3) [VERIFIED: src/combat/enemyBullets.js:33-35]. The extraction must keep each draw at the same point. Use `world.rng()`; the SP adapter passes `() => Math.random()` (a wrapper, so a probe can re-seed `Math.random` at runtime).

### Pattern 2: Per-bot tier, server-side difficulty
`rivalSkill()` is read live everywhere in rival.js. `makeAce` receives `tier` but does not store it [VERIFIED: src/entities/rival.js:138-160, 225, 329, 337, 405, 451, 462, 478, 507, 660, 673]. In the sim, every tier read becomes `world.tier(ace)`:
- SP adapter: `() => rivalSkill()` (keeps the live difficulty switch, `settings.js:44` `export const rivalSkill = () => RIVAL_SKILL[ACE_TIER[settings.difficulty]];`).
- Server: `ace => ace.tier`, set at spawn from the slot: `RIVAL_SKILL.hard` / `.medium` / `.easy` [VERIFIED: src/config.js:161-165; src/core/settings.js:20 `const ACE_TIER = Object.freeze({ easy: 'easy', normal: 'medium', hard: 'hard' });`].
- `difficulty().enemyDamage` (478, 547) and `.enemyFireInterval` (499) → `world.enemyDamage()` / `world.enemyFireInterval()`. Server: the `normal` preset `{ enemyDamage: 1, enemyFireInterval: 1, interceptorDelay: 1 }` [VERIFIED: src/config.js:94] — **[ASSUMED]** that the room uses `normal` multipliers (D-10 fixes difficulty; the tier already scales `gunDamage`).

Bot HP at spawn (unchanged formula, `spawnAce` 172): `Math.round(RIVAL.baseHp * tier.hp * (1 + RIVAL.hpPerAce * (level - 1)))` → level 1: ace 125, average 100, weak 80 (`baseHp: 100`, `hp: 1.25 / 1 / 0.8`) [VERIFIED: src/config.js:109, 162-164].

### Pattern 3: Height field
`sample(f, x, z)` and `heightAt(x, z)` are already pure functions of `fields` [VERIFIED: src/world/terrain.js:129-144]. Move them (plus `TERRAIN.cell`, `TERRAIN.surface`) to `src/sim/heightField.js` as `heightAt(fields, x, z)` with **identical arithmetic** (same `lerp` order). `terrain.js` keeps generation and meshes and delegates. Add a read-only `terrainFields()` export for the manifest builder. Pads are applied **in place** in `finalizeTerrain()` (194), which runs inside `createAllUnits()` (populate.js:106) before the `worldReady` hook [VERIFIED: src/main.js:51-57]. So capture the manifest on `worldReady`, never earlier.

### Pattern 4: World Manifest + hash (BOT-09)
- **Content (v1):** `{ v: 1, seed, mode, fields: [{ x0, z0, nx, nz, h: base64(Int16 decimetres of field.h) }], units: [{ n, kind, p: [x,y,z], r, hp, xp, hostile, bombOnly, protector }], pickups: { collectibles: [[x,y,z]…], markers: [[x,y,z]…] } }`. Unit ids follow coop.js: `` `g${i}` `` over `groundUnits` and `` `a${i}` `` over `airUnits.filter(a => !a.proxy)` [VERIFIED: src/mp/coop.js:42-43]. The builder must run after (or reuse) that numbering.
- **Size:** 10 islets of radius 200–500 [VERIFIED: src/world/populate.js:69 `createIslets(10)`; world.js `randomRange(200, 500)`], cell 12 plus margin 36 → roughly 40–80 k samples → 80–160 KB as Int16, about 110–215 KB base64. Too big for the 8 KB WS cap (`maxMsgBytes: 8192` [VERIFIED: src/net/protocol.js:38]), hence HTTP.
- **Transport:** `WORLD_HASH {h}` (C→S, after `worldReady` and `online`). If the room has no manifest, the server replies `WORLD_NEED {token}` to one client and the client sends `POST /world?room=<key>&token=<t>` with `Content-Type: text/plain` (a CORS "simple request", so no preflight in Phase 2 when Pages is a different origin). Token: single use, bound to room and client, about 30 s TTL. If the uploader leaves or the token expires, ask the next client. Body limit about 1 MB, enforced while streaming. Then `WORLD_OK`; for clients whose `h` differs, log + `WORLD_BAD {h, room: serverHash}` to that client (shown as a notification) + a dashboard counter.
- **Hash:** FNV-1a 32 over a canonical string (fields as base64 Int16, units and points rounded to 2 dp). The server re-hashes the stored copy, so the uploader's own hash must equal it.
- **Bots wait for the manifest:** BotDirector spawns nothing until `room.world.ready`.
- **Quantisation:** server heights differ from the client's Float32 by ≤ 0.05 units. That is negligible against `groundMargin: 45` and the crash test `heightAt + 1.5` [VERIFIED: src/config.js:140; rival.js:284].

### Pattern 5: Server tick with 60 Hz fixed sub-steps (BOT-04)
Keep the single `setInterval(timedTick, 1000 / LIMITS.tickHz)` [VERIFIED: server/server.mjs:385; protocol.js:37 `tickHz: 20,`]. Inside `tick()`, per room: `acc = min(acc + (now − last), 6 × STEP_MS)`; `while (acc ≥ STEP_MS) { roomSim.step(1); acc −= STEP_MS }`. Then build SNAP. dt is always exactly 1 frame, matching `MAX_SIM_STEP = 1` in `simulation.js` [VERIFIED: src/game/simulation.js:18]. All RIVAL timers are in 60 fps frames [VERIFIED: src/config.js:102]. Rooms with zero humans skip the sim and keep `last = now`, so the sim pauses and does not catch up on resume.

### Pattern 6: Server bot bullets with target-favouring history (D-05, D-06, D-08)
- **Spawn:** mirror the SP local path exactly. Muzzle = `body.localToWorld((0,0,3.2))`. Aim point from the brain (`leadPoint` + spread). Then the `spawnEnemyBullet` math: lead by `target forward × target speed × dist / enemyBulletSpeed × ENEMY_AIM_ACCURACY`, cone spread `dist × (1 − 0.95) × 0.4` with 3 rng draws, direction normalised, velocity length `RIVAL.bulletSpeed + ace.fl.speed`, `life = enemyBulletLife` [VERIFIED: src/combat/enemyBullets.js:26-40 and src/config.js:63 `enemyBulletSpeed = 1.2, enemyBulletLife = 200, enemyBulletDamage = 15`, :66 `ENEMY_AIM_ACCURACY = 0.95`; rival.js:481-488]. Extract that math as `aimEnemyBullet(from, aimPoint, targetFwd, targetSpeed, rng, outDir)` into `combatRules.js` and have `spawnEnemyBullet` call it (same draw order), so SP and server share it.
- **Hit vs player:** SP tests `distanceSq < (planeSphereRadius + 2.8)²` = 5.3 units [VERIFIED: src/combat/collision.js:326; src/player/plane.js:17 `planeSphereRadius = 2.5`; enemyBullets.js:16 `collisionRadius: 2.8`]. Server: keep a ring of the last ~8 accepted STATE poses `{t, p, q, s}` per player. A bullet hits only if it is within 5.3 of **both** `poseAt(t)` and `poseAt(t − BOT_HIT_WINDOW_MS)` (100 ms) — the "consistent across the window" rule. **[ASSUMED]** that two endpoints (optionally plus the midpoint) are enough. At 48 u/s cruise a player moves about 4.8 units in 100 ms, so the effective radius shrinks noticeably; measure bot hit rate against SP and tune `BOT_HIT_WINDOW_MS` / radius (BACKLOG rule 4).
- **No damage:** while the player's flares burn (SP: flares deflect all enemy bullets, collision.js:329), during spawn grace (`GRACE_PERIOD = 5.0` s after SPAWN [VERIFIED: src/config.js:18]), or to teammates.
- **Hit vs bot (D-08):** sphere test at the current server pose. **[ASSUMED]** radius `RIVAL.collisionRadius (10) + 2.8`; tune with a bot-vs-bot time-to-kill measurement.
- **Effects:** `BOT_FIRE {dmg, w:'gun', bot, team}` to the victim only (unchanged shape); `room.lastHitBy[victimId] = {bot, team, at}`.

### Pattern 7: Server missiles and flares (D-07)
`stepAceMissile` runs on the server against `poseAt(t)` for homing. The fuse `RIVAL.mslFuse: 8` uses the same two-sample window rule [VERIFIED: src/config.js:151]. Decoy rule as in SP (rival.js:540): target has flares **and** is within `mslFlareRange: 150`. Flares: on `FIRE {w:'flare'}` set `c.flareUntil = now + FLARE_DURATION/60×1000` (`FLARE_DURATION = 180` frames = 3 s [VERIFIED: src/config.js:46]). Rate-limit to `FLARE_MAX_AMMO = 2` per `FLARE_RELOAD_TIME = 900` frames (15 s) plus slack, so flare spam can't make a player immune. Missiles go to clients in `SNAP.m` as `[id, x, y, z, targetId]` (today's BOT shape, bots.js:156-157).

### Pattern 8: Player → bot hits (BOT-02)
`BOT_HIT {bot, dmg, w, ram?, p?}` goes to the **server** (today it is forwarded to the host, server.mjs:296-299). Checks:
1. Shooter is alive and in the room.
2. The bot exists and is alive.
3. Shooter team ≠ bot team (TDM).
4. `w` is in `UNIT_WEAPONS`.
5. `dmg` is clamped to a per-weapon cap and a per-shooter-per-second budget.
6. History check: the claimed hit point `p` (new in v12) lies within tolerance of some bot pose in a ~300 ms ring, **and** the shooter's accepted pose is within weapon reach of it. Ram: the shooter is within ~40 units of the bot's history.

At hp ≤ 0: `BOT_DOWN {bot, name, team, by, byTeam, xp}` broadcast, `tally`, `score`, `checkMatch`, then respawn after `LIMITS.respawnMs` [VERIFIED: src/net/protocol.js:43 `respawnMs: 3000,`]. Player damage grows with level (`playerDamageMultiplier += .25…`, progression.js:25) with no cap until Phase 3. **[ASSUMED]** caps of about `{bullet: 10, missile: 400, bomb: 240, napalm: 60}` per message — measure against a high-level player.

### Pattern 9: Unit HP authority + bot farming (BOT-08)
The server builds the unit table from the manifest. Pure rule `canDamageUnit(unit, weapon)` = today's `canDamageGround`: dead → no; living protector → no; `bombOnly` → bombs/napalm only [VERIFIED: src/combat/damage.js `canDamageGround`]. `damage.js` delegates to it, so client and server agree. `UNIT_HIT` from a client: validate (id in table or legacy relay for quest-spawned `g5000+` ids, weapon, eligibility, cap) → `hp −= dmg` → relay `{from, n, dmg, w, hp}` to **everyone**. Clients reconcile local HP to `hp` (normally a no-op for the shooter). Bot farming on the server: `farmTarget` over hostile ground units only, gun hit roll `0.3 + 0.5 × skill` (as rival.js:490), bombs/napalm AoE from `updateAceBombs` math, then `rewardAce(bot, xp × RIVAL.farmXp)` and relay `UNIT_HIT {from: 'b:<name>', …}`. WELCOME carries `unitHp: {n: hp}` for damaged units in place of the per-weapon damage log. **[ASSUMED]** bots farm ground units only: moving air units are host-driven (`WORLD` 2 Hz, orbit units send only an angle), so the server can't target them.

### Pattern 10: BotDirector (BOT-01, 05, 06, 07; D-03, D-10, D-12)
- **Slots per team:** `['hard','medium','medium','easy','easy']`, `TEAM_SIZE = 5` [VERIFIED: protocol.js:75]. Bots = `TEAM_SIZE − humans(team)`; keep the first n, so the weakest leave first and the team's ace stays (discretion recommendation). A leaving bot sends `BOT_DOWN {gone:true}`; its stats key is deleted, as server.mjs:281-283 does today.
- **Names (D-03):** move `FIRST`/`SECOND` [VERIFIED: src/mp/callsigns.js:7-8, 20 × 20 = 400 combos] into a pure module (callsigns.js imports `storage.js`, so it can't be shared as is). Draw with the room RNG, unique in the room, never equal to a human's name. Keep the name across respawns, because stats keys are `` `b:${name}` `` (server.mjs:290).
- **Respawn** 3 s (D-12) instead of `BOT_RESPAWN_MS = 8000` [VERIFIED: src/mp/bots.js:47]. Spawn: `teamRespawn(team, room.rng)` (already takes a `random` param, protocol.js:88), then rally to a `flagWaypoint` via room rng. The flag top needs `heightAt(0,0)` from the manifest: move `FLAG` geometry and a `flagWaypoint(rng, groundY)` into a pure shared module (`flag.js` uses a DOM canvas) — planned as `src/net/teamFlag.js` (Plan 01-05), with the pure callsign words in `src/net/callsigns.js`, so Plan 01-05 does not touch `protocol.js` while Plan 01-04 edits it in parallel.
- **Level:** today a respawned host bot starts at level 1 (`spawnAce` default `level = 1`, bots.js:127 passes none) [VERIFIED: src/entities/rival.js:168; src/mp/bots.js:127]. **D-16 changes this:** a server bot keeps its level, max HP growth and XP across respawns for the whole match (reset only when a fresh match starts); D-11 growth therefore accumulates over the match. Kill XP as today: `BOT_XP = 100` × victim level for bot kills, `PVP_KILL_XP = 150` for player kills (bots.js:318, 322).
- **Chaser cap (BOT-06):** `MAX_CHASERS = 2` **[ASSUMED value; discretion]**. The server `world.targets(ace)` drops a human whose current chaser count (other bots with `ai.targetId === human.id`) is ≥ cap, unless this bot already targets them. `acquire` keeps its current target first, so this only limits new acquisitions.
- **Pause / empty rooms (BOT-07):** sim steps only while humans > 0. Today the room is deleted the moment it empties (`if (!room.players.size) rooms.delete(room.key);` [VERIFIED: server/server.mjs:154]). Recommend `emptyRoomTtlMs` (default about 30 s; a `startMpServer` option so tests can use 0). The paused room keeps its manifest and score for a rejoin. **Note:** the existing `roomsCleanedUp` check (tests/mp-server.mjs:238) expects deletion 150 ms after the last close; pass a 0 TTL there.

### Pattern 11: Client view-only bots and labels (BOT-05, D-01, D-02, D-04)
- `bots.js` for TDM: a roster from `WELCOME`/`BOT_ROSTER {bots:[{id,name,team,tier,lvl,mh}]}`; per-SNAP `bots: [[id, x,y,z, qx,qy,qz,qw, s, hp, f]]` (`f` bits: firing, flares). Samples are stamped with **SNAP server time** and drawn via `sampleAt(samples, serverNow() − 100, group)` like players [VERIFIED: src/mp/remotePlanes.js:113; net.js:41 `serverNow`]. Today bots use local receive time with `INTERP_DELAY = 150` (bots.js:46). Proxy units, `BOT_HIT`, `BOT_FIRE`, missile warnings and drops stay. Delete the TDM host path (`reconcileTeams`, `teamBots`, `shareBots` for teams, `hostKiller`).
- Labels: extend `buildLabel(name, slot, { bot, stars })` (remotePlanes.js) to draw a small grey "BOT" badge plus ★/★★/★★★. Scoreboard: `scoreboard.js` already appends `<span class="sb-bot">bot</span>`; change it to the BOT badge plus stars and keep the single mixed list per team sorted by score (D-04: today's sort is `b.k - a.k || a.d - b.d || name`, which is kills first). The roster chip in `index.js` changes the same way.
- `DOWN` from the client still sends the `botKiller()` hint, but the server ignores it when `lastHitBy` exists.

### Protocol v12 (recommended shapes; discretion)
| Message | Dir | Shape / change |
|---|---|---|
| `PROTOCOL_VERSION` | — | 11 → 12 [VERIFIED: protocol.js:21 `export const PROTOCOL_VERSION = 11;`] |
| `MODES.tdm` | — | add `serverBots: true` (today `{ label: 'Team deathmatch', pvp: true, enemies: true, hostAuthority: true, teams: true }` [VERIFIED: protocol.js:27]) |
| `WELCOME` | S→C | + `bots` roster, + `unitHp`, + `world: 'ready' \| 'pending'` |
| `SNAP` | S→C | + `bots`, + `m` (bot missiles), + `fx` (drops). Encoded once per room (as server.mjs:359) |
| `BOT_ROSTER` | S→C | new; on change |
| `BOT` | host→S | not used for TDM; kept for pvp/coop host aces (Open Question 1 RESOLVED → D-13) |
| `SNAP.sh` | S→C | **added per D-15:** `[[bot, t, x, y, z, vx, vy, vz]]` — every bot bullet (server time, origin, velocity) so clients draw the real server bullets |
| `BOT_HIT` | C→S | handled by the server; + `p` hit point |
| `BOT_DOWN` | S→C | originated by the server only |
| `BOT_FIRE` | S→C | unchanged shape; source is RoomSim |
| `DOWN` | C→S | `bot`/`byTeam` become hints; server `lastHitBy` wins |
| `UNIT_HIT` | both | relay gains `hp`; `from` may be `'b:<name>'` |
| `WORLD_HASH` / `WORLD_NEED` / `WORLD_OK` / `WORLD_BAD` | C→S / S→C | new (Pattern 4) |
| `POST /world` | HTTP | new (Pattern 4) |

### Anti-Patterns to Avoid
- **Deferred intent queue for SP side effects.** It reorders RNG draws and breaks the bit-exact SIM-03 check. Use synchronous callbacks.
- **Importing `rival.js` on the server** or shimming `document`/`window`. rival.js has module-level singletons (`rivals`, `rivalMissiles`, `aceBombs`, `T`, `activeRival`, `aceLevel`) and a top-level `document.getElementById` (line 105).
- **Keeping the TDM host bot path "just in case".** Two authorities would double `BOT_DOWN` scoring.
- **Separate bot interpolation clock** (local receive time). Use SNAP server time.
- **Moving `seed-random.js` logic into `src/sim/rng.js` and deleting it.** `seed-random.js` is a classic script loaded before modules (`index.html:212`) and cannot `import`. Keep it, duplicate mulberry32 in `rng.js`, and add a test that proves both give identical sequences.
- **Server-only copy of bot AI** (more than ~100 lines of flight math in `server/`). Everything flight-related lives in `src/sim/`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Server bot flight/AI | A simplified `serverBot.mjs` | `src/sim/ace.js` shared with SP | Drift and double tuning (PITFALLS #3) |
| 3D rotation/integration on the server | Own quaternion math on plain objects | Three.js r164 `Object3D` (verified working in Node) | Bit-identical to the browser `Group` |
| Terrain on the server | Re-running `populate.js` in Node | World Manifest upload + `sim/heightField.js` | Worldgen needs scene/labels/audio and the global RNG order |
| Seeded RNG | A new generator | mulberry32 exactly as `src/debug/seed-random.js:11-16` | Same algorithm keeps per-room streams familiar and testable |
| Import boundary | Code review | ESLint `no-restricted-imports` regex allow-list + `no-restricted-globals` | Machine-checked |
| Unit damage eligibility | A server-side copy of the rules | `combatRules.canDamageUnit` used by `damage.js` and the server | One rule set |
| Bullet aim lead | A new aim formula on the server | `aimEnemyBullet` extracted from `spawnEnemyBullet` | Same behaviour |

**Key insight:** this game already has every algorithm the server needs. The risk is copying them. Every rule the server applies must be imported from `src/sim/` or `src/net/protocol.js`, never re-typed.

## Runtime State Inventory

(Refactor + protocol bump phase.)

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | Browser `localStorage`: `vibepilot_settings` (difficulty → SP ace tier), `vibepilot_mp_name` (callsign). Neither changes shape. Server rooms are in-memory only. | None |
| Live service config | None. No deployed server yet (Phase 2); GitHub Pages serves master, where only SP code changes, with identical behaviour required | None, but **do not push** master (owner reviews) |
| OS-registered state | None on the dev PC. The Pi systemd unit in `server/deploy/` is Phase 2 | None |
| Secrets/env vars | None introduced. The manifest upload token is ephemeral, in-memory | None |
| Build artifacts / installed packages | `node_modules` in both worktrees (`VibePilot` and `VibePilot-master`) were installed under Node 18/npm 9.3.1. All deps are pure JS (no native addons found), so they keep working, but run `npm ci` in **both** worktrees after installing Node 24 to refresh the lockfile environment. Playwright's own Chromium is not installed (`%LOCALAPPDATA%\ms-playwright` absent) | `npm ci` ×2; either `npx playwright-core install chromium` or keep `BROWSER_PATH` |
| Protocol version | Old open tabs speak v11; the server's HELLO check rejects with "reload the page" (server.mjs:112) | None (built-in) |

## Common Pitfalls

### Pitfall 1: Golden trace recorded after the refactor started
**What goes wrong:** No baseline proves SP is unchanged. **How to avoid:** the first master commit of the phase adds the `aceTrace` probe + fixture, with rival.js untouched. **Warning sign:** the fixture's commit is not an ancestor-only change of `tests/`.

### Pitfall 2: The probe's world isn't deterministic
**What goes wrong:** With `?autostart` the RAF loop runs (~1.2 s wait in the runner, browser-probes.mjs) and enemies move by frame timing before the probe starts. **How to avoid:** load `?seed=<N>&invulnerable` **without** `autostart`, so the sim waits for Start. Wait for `worldReady`, then in **one** `page.evaluate`: `state.isPaused = true; state.awaitingStart = false;` re-seed `Math.random` with mulberry32, spawn the ace(s), and loop `simulate(1)` synchronously while holding the player on a scripted path. No RAF callback can interleave inside a synchronous evaluate. Record position/quaternion every 30 steps plus counts of bullets, missiles, flares, mode changes and the `Math.random` draw count. **[ASSUMED]** that nothing else in `simulate()` reads wall-clock time in a way that changes outcomes; the fixedStep probe's exact equality suggests the flight path doesn't.

### Pitfall 3: RNG draw order silently changes
**What goes wrong:** The trace diverges after a few hundred frames and the cause is invisible. **How to avoid:** sync callbacks; keep `generateUUID()` in the adapter at the old point; wrap `Math.random` with a counter in the probe and compare counts per 30-step window. **Warning sign:** the first mismatch window has a different draw count.

### Pitfall 4: Tier read once instead of live (SP) / live instead of per bot (server)
**How to avoid:** `world.tier(ace)` everywhere; SP returns `rivalSkill()` each call, the server returns `ace.tier`. The SP `onSettingChange` → `clampAmmo` path must keep working (difficulty probe).

### Pitfall 5: Tick-rate behaviour drift
**What goes wrong:** One bullet per call, bang-bang steering and per-frame timers all depend on dt. **How to avoid:** always step dt = 1 on the server. The parity test checks that the RoomSim accumulator path equals a plain dt = 1 loop exactly, and that browser-like step sequences (60 Hz jittered, 144 Hz partial steps) stay within a stats band.

### Pitfall 6: The target-favouring window makes bots harmless (or deadly)
**What goes wrong:** Requiring a hit against both window endpoints effectively shrinks the hit radius by about half the player's 100 ms travel. **How to avoid:** measure the hit fraction of a medium-tier bot against a scripted straight/turning target in SP vs server sim; tune the window/radius constants; record numbers.

### Pitfall 7: Bots spawn before terrain is known
**How to avoid:** BotDirector checks `room.world.ready`. A test proves no bot appears before the manifest.

### Pitfall 8: Bots ignore player missiles
**What goes wrong:** `checkThreats` reacts to the `missiles` registry (rival.js:396). The server has no player missiles, so bots never pop flares or break against them, and on guests flares never decoyed missiles anyway (proxy bots have no `wpn`). **How to avoid:** Open Question 2 RESOLVED → D-14 (player-missile ghosts on the server feed `world.incoming(ace)`; Plan 01-07 Task 3).

### Pitfall 9: Unit HP drift between shooter and server
**What goes wrong:** A rejected or clamped `UNIT_HIT` leaves the shooter's local HP lower than the server's. **How to avoid:** the relay carries `hp` and goes to everyone including the shooter; `coop.js` sets local HP to the server value.

### Pitfall 10: Empty-room semantics break existing tests
**How to avoid:** make the TTL an option; the `roomsCleanedUp`, `roomsListCounts` (expects `bots === 7` for 3 humans, tests/mp-server.mjs:232) and `health` checks need review. `botCount()` should return real server bot counts.

### Pitfall 11: Spawning bots inside a mountain
**What goes wrong:** `TEAM_Y = groundLevel + 95` (= 45) is commented "clears the island peaks" [VERIFIED: protocol.js:82]. Terrain can reach about `surface (−49) + hillAmp 22 + mountainAmp 78` ≈ 51 [VERIFIED: terrain.js:21-25]. **How to avoid:** with the manifest the server can reject spawn points where `heightAt + RIVAL.groundMargin > y` and redraw (bounded retries).

## Code Examples

All new constants below are **[ASSUMED]** names/values unless quoted in the sections above.

### The sim world adapter contract (src/sim/ace.js)
```js
// src/sim/ace.js — pure. Imports: '../config.js', '../../three.module.min.js', './*.js' only.
import { MathUtils, Quaternion, Vector3 } from '../../three.module.min.js';
import { RIVAL, maxSpeed, minSpeed, acceleration, deceleration, rotAccel, maxPitchRate, maxRollRate, maxYawRate, ceilingLevel, groundLevel, MAP_BOUNDARY } from '../config.js';

/**
 * world (per caller; SP: rival.js, server: RoomSim):
 *   rng() · tier(ace) · enemyDamage() · enemyFireInterval() · heightAt(x,z) · now() · gameOver
 *   targets(ace) → [{ id, local?, unit?, position, quaternion, speed, alive, flares }]
 *   fallbackTarget(ace) · traffic(ace) → Iterable<Vector3> · incoming(ace) → [{ position, velocity, dropPhase }]
 *   pickups() → { collectibles, markers } · farmUnits() → Iterable
 *   callbacks (synchronous, at the original rival.js call sites):
 *   decoy(m) · onContact(ace, t) · onFlares(ace) · fireGun(ace, t, muzzle, aim, damage)
 *   launchMissile(ace, side, t) · dropBomb(ace, weapon, pos, vel) · crash(ace) · collide(ace) → other|null
 *   midAir(ace, other) · onChanged(ace) · onLevelUp(ace)
 * Vectors passed to callbacks are scratch: copy them, never keep them.
 */
export function stepAce(ace, dt, world) { /* body of rival.js updateRival, side effects via world.* */ }
```

### SP adapter keeps the public API (src/entities/rival.js)
```js
const spWorld = {
    rng: () => Math.random(),            // wrapper: a probe may replace Math.random at runtime
    tier: () => rivalSkill(),            // live, as today
    enemyDamage: () => difficulty().enemyDamage,
    enemyFireInterval: () => difficulty().enemyFireInterval,
    heightAt, now: () => state._gameElapsed ?? 0,
    get gameOver() { return state.isGameOver; },
    targets: au => targetsFn(au),        // setRivalTargets() still swaps this for pvp/coop hosts
    fireGun(ace, t, muzzle, aim, damage) { /* T.local → spawnEnemyBullet …; T.unit → roll; else remoteHit roll */ },
    // …
};
export function updateRival(au, dt) { stepAce(au, dt, spWorld); if (!au.crashed) au.label.sprite.position.copy(au.group.position).add(_tmp.set(0, RIVAL.collisionRadius + 8, 0)); }
```

### ESLint boundary (eslint.config.js on master) — verified pattern
```js
{   files: ['src/**/*.js'], ignores: ['src/sim/**'], /* existing browser block */ },
{   files: ['src/sim/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals['shared-node-browser'] } }, // no THREE, no document
    rules: {
        'no-restricted-imports': ['error', { patterns: [{
            regex: '^(?!\\./[\\w-]+\\.js$|\\.\\./config\\.js$|\\.\\./\\.\\./three\\.module\\.min\\.js$)',
            message: 'src/sim may import only ./*.js, ../config.js and ../../three.module.min.js' }] }],
        'no-restricted-globals': ['error', 'document', 'window', 'localStorage', 'navigator', 'THREE'],
    } },
```
Verified this session with the ESLint 10.10 API. `import … from '../core/scene.js'` is reported by `no-restricted-imports`; `document` and `THREE` by `no-restricted-globals` and `no-undef`; `../config.js` and `../../three.module.min.js` pass [VERIFIED: local ESLint probe]. The Bash tool stripped backslashes in the probe, so the final regex must be re-checked once in the real config file.

### mulberry32 per room (src/sim/rng.js) — same algorithm as seed-random.js
```js
// Source: src/debug/seed-random.js:11-16 (verbatim algorithm)
export function mulberry32(seed) {
    let s = (seed >>> 0) || 1;
    return function () {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
```

### Target-favouring hit test (server/sim/roomSim.mjs)
```js
const BOT_HIT_WINDOW_MS = 100;                    // [ASSUMED] D-06 "~100 ms"; tune by measurement
const PLAYER_HIT_R = 2.5 + 2.8;                   // planeSphereRadius + enemy bullet collisionRadius (SP parity)
function bulletHitsPlayer(b, c, t) {
    if (t < c.flareUntil || t < c.graceUntil) return false;
    const a = poseAt(c.history, t, _pa), z = poseAt(c.history, t - BOT_HIT_WINDOW_MS, _pb);
    return a && z && b.p.distanceToSquared(a) < PLAYER_HIT_R ** 2 && b.p.distanceToSquared(z) < PLAYER_HIT_R ** 2;
}
```

### Fixed sub-steps inside the 20 Hz tick
```js
const STEP_MS = 1000 / 60, MAX_CATCHUP = 6;       // dt = 1 frame, like simulation.js MAX_SIM_STEP
function stepRoom(room, now) {
    if (!humans(room) || !room.world.ready) { room.simLast = now; return; }     // BOT-07 pause, no catch-up
    room.simAcc = Math.min(room.simAcc + (now - (room.simLast ?? now)), STEP_MS * MAX_CATCHUP);
    room.simLast = now;
    while (room.simAcc >= STEP_MS) { room.sim.step(1); room.simAcc -= STEP_MS; }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Host browser flies TDM bots; bots vanish on host leave (bots.js header lines 23) | Server RoomSim flies bots | This phase | BOT-01 |
| Bot→remote-player hits by skill dice roll (rival.js:496) | Server-simulated bullets with target-favouring window | This phase (D-05/06) | Evasion matters |
| Bot-vs-bot by dice roll via `onAceHit` (bots.js:82-90) | Server bullet sim (D-08) | This phase | CPU cost measured in Phase 2 |
| Kill attribution guessed by the victim (`botKiller()`) | Server `lastHitBy` | This phase | BOT-03 |
| Node 18 + scratch Playwright copy | Node 24 LTS | This phase | HOST-05 |

**Deprecated/outdated:** Node 18 (EOL April 2025 per STACK.md research); the `BOT` host message for TDM; `BOT_RESPAWN_MS = 8000`; fixed `BOT_NAMES`. STACK.md calls `src/net/protocol.js` "binary", but it is JSON (`encode = (t, data = {}) => JSON.stringify({ ...data, t })` [VERIFIED: src/net/protocol.js:160]).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Two-endpoint (100 ms) window rule gives fair, not toothless, bot hit rates | Pattern 6 | Bots harmless or still "unfair"; tuning constants needed |
| A2 | Bot-vs-bot bullet hit radius = `RIVAL.collisionRadius + 2.8` | Pattern 6 | Bot fights too long/short; tune |
| A3 | Server uses `normal` difficulty multipliers (`enemyDamage 1`, `enemyFireInterval 1`) | Pattern 2 | Bots hit harder/softer than intended |
| A4 | pvp/coop Ace Hunt stays host-run this phase (TDM only goes to the server) | Open Q1 | If the user wants all bots server-side, scope grows |
| A5 | Bots farm ground units only (no moving air units) | Pattern 9 | Slightly different farming from today's host bots |
| A6 | Int16 decimetre quantisation is accurate enough | Pattern 4 | Negligible (≤ 0.05 units) |
| A7 | Empty-room TTL ≈ 30 s, sim paused meanwhile | Pattern 10 | Rejoin UX; tests adjusted |
| A8 | `MAX_CHASERS = 2` | Pattern 10 | Too many or too few attackers on humans |
| A9 | Per-message `BOT_HIT` caps of about `{bullet 10, missile 400, bomb 240, napalm 60}` | Pattern 8 | High-level players' legit damage clamped, or cheats allowed |
| A10 | Node 24 runs the existing code unchanged (pure-JS deps; engines fields allow it) | Environment | An unexpected break in a suite; low risk |
| A11 | No other code in `simulate()` uses wall-clock time in a way that affects the ace trace | Pitfall 2 | Golden trace flaky; fall back to a tolerance + statistics comparison |
| A12 | ~~Tracers stay cosmetic~~ — **superseded by D-15:** clients draw the real server bullets from `SNAP.sh` | Open Q3 (RESOLVED) | n/a (decided) |
| A13 | ~~Bot level resets to 1 on respawn~~ — **superseded by D-16:** a bot keeps its level across respawns for the whole match | Pattern 10, Open Q4 (RESOLVED) | n/a (decided) |
| A14 | Manifest content (fields + units + pickups) is enough for bots (heal/XP on static pickups; tube hearts move) | Pattern 4 | Minor heal-path differences |

## Open Questions (RESOLVED)

All five questions were answered by the user after this research (CONTEXT.md D-13..D-16, 2026-10-02). Where a resolution overrides the original recommendation, the decision wins; the original recommendation is kept struck through for the record only — do not implement it.

1. **pvp/coop Ace Hunt: keep host-run in Phase 1?** — **RESOLVED → D-13.**
   - What we know: BOT-01 says "In TDM". pvp/coop Ace Hunt aces use the same rival.js through `setRivalTargets` on the host, and mp-browser covers it (`pvpAceSharedWithGuest`). Phase 4 replaces co-op with server waves.
   - Resolution (matches the recommendation): only TDM bots move to the server in Phase 1; pvp and co-op Ace Hunt aces stay host-run until Phase 4 (rival.js adapter keeps `setRivalTargets` / `remoteHit`); only the TDM host bot path is deleted. Implemented in Plans 01-03 (adapter) and 01-06.
2. **Player missiles vs server bots (evasion, flares).** — **RESOLVED → D-14.**
   - What we know: server bots can't see player missiles; SP aces flare and break against them (rival.js:396-411).
   - Resolution (matches the recommendation): players report missiles they fire at a bot (v12 `FIRE {w:'missile', tb: <botId>}`); the server keeps a coarse "ghost" copy for `world.incoming(ace)` so bots pop flares / break as in single-player; the bot's flares bit in SNAP lets the shooter's client decoy its own missile. Implemented in Plan 01-07 (Tasks 2-3).
3. **Tracer fidelity for server bullets.** — **RESOLVED → D-15 (overrides the recommendation).**
   - What we know: remoteFx draws tracers from the nose of any view with `firing` set (remoteFx.js:42).
   - ~~Recommendation: keep cosmetic tracers in Phase 1.~~ Overridden.
   - Resolution: players see the real server bullets. The server sends every bot burst (each bullet's origin, velocity and server time) in `SNAP.sh`, and clients launch those tracers on the same `serverNow() − 100 ms` clock they draw the bot with, so the tracers on screen are the bullets the server checks. No cosmetic firing-flag tracers for server bots. Implemented in Plans 01-04 (contract) and 01-07 (Task 1).
4. **Bot level across respawns** (A13). — **RESOLVED → D-16 (overrides the recommendation).**
   - ~~Recommend as today (reset), consistent with PITFALLS #17's per-life cap.~~ Overridden.
   - Resolution: a bot that is shot down keeps its level, max HP growth and XP when it respawns, so it grows over the whole match; Phase 3's in-match level cap (MATCH-06) limits it. Levels reset only when a fresh match starts. Implemented in Plan 01-05 (Task 2) and 01-06 (match restart).
5. **WebKit/Firefox terrain-hash drift.** — **RESOLVED → deferred, covered by BOT-09 mismatch reporting.** Not testable here (no Playwright WebKit). Any drift shows up as WORLD_BAD + a server mismatch counter (Plan 01-04); cross-engine testing is out of scope for Phase 1.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | All tests, server, HOST-05 | ✓ (wrong version) | v18.14.0 (`C:\Program Files\nodejs`, MSI install; no nvm) | **Upgrade needed:** `winget install OpenJS.NodeJS.LTS` (offers 24.19.0) or the nodejs.org 24.x MSI (24.21.0 latest) — owner action, admin |
| npm | install | ✓ | 9.3.1 (Node 24 bundles npm 11) | — |
| playwright-core | browser suites | ✓ installed, **refuses Node 18** | 1.63.0, `engines.node >=20` | Scratch-copy workaround until HOST-05 |
| Chromium for Playwright | browser suites | ✗ (`ms-playwright` absent) | — | `BROWSER_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"` (present ✓) or `npx playwright-core install chromium` |
| Google Chrome | BROWSER_PATH | ✓ | installed | — |
| winget | Node install | ✓ | — | MSI from nodejs.org |
| Master worktree | branch rule | ✓ | `C:/Programowanie/VibePilot-master` at `074dff9`; `multiplayer` is 97 commits ahead, 0 behind | — |
| ESLint | quality gate | ✓ | 10.10.0 (engines want ≥ 20.19; runs on 18 today) | — |

**Missing dependencies with no fallback:** Node 24 for HOST-05 (owner must install; `checkpoint:human-action`).
**Missing dependencies with fallback:** Playwright Chromium (use `BROWSER_PATH` to system Chrome).

Docs to update with HOST-05: `README.md:44` ("Node 18+"), `docs/multiplayer/server-hosting-quick-start.md:13`, `docs/multiplayer/test-1-two-tabs.md:5`, `docs/BACKLOG.md:16` and H1, the memory note `running-tests-node18.md`, `.planning/codebase/STACK.md` ("Node.js 18+", which feeds the generated CLAUDE.md). Optionally add `"engines": { "node": ">=24" }` to `package.json` on master.

## Validation Architecture

> `workflow.nyquist_validation` is `false` in `.planning/config.json`, but the orchestrator asked for this section.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Custom Node scripts with a `check(name, ok, info)` helper printing `PASS`/`FAIL` lines (tests/mp-server.mjs:11); Playwright-core probes returning `{ pass }` (tests/browser-probes.mjs) |
| Config file | none (plain scripts); `package.json` scripts |
| Quick run command | `node tests/sim-headless.mjs` (ms, no browser) · `node tests/mp-sim.mjs` (multiplayer) |
| Full suite command | master: `npx eslint src scripts tests && node tests/sim-headless.mjs && npm run test:browser` · multiplayer: `npx eslint src scripts tests server && node tests/sim-headless.mjs && node tests/mp-sim.mjs && npm run test:mp && npm run test:mp-browser && npm run test:browser` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| HOST-05 | Node 24; browser suites start without the workaround | smoke + manual | `node -e "process.exit(+process.versions.node.split('.')[0] >= 24 ? 0 : 1)" && npm run test:browser -- startup` | ✅ suites exist; install is manual |
| SIM-01 | No browser imports/globals in `src/sim/` | unit (ESLint API) | `node tests/sim-headless.mjs` (lintText of a forbidden import must error) + `npx eslint src` | ❌ Wave 0/1 |
| SIM-02 | Node imports `src/sim/*` with no shims, steps an ace dogfight (no NaN, moves, fires, no crash over flat terrain) | unit | `node tests/sim-headless.mjs` | ❌ |
| SIM-03 | SP ace trace identical to the pre-extraction golden (3 difficulties) + all probes | browser regression | `npm run test:browser -- aceTrace` then the full `npm run test:browser` | ❌ probe + fixture (Wave 0, before extraction) |
| SIM-03 | `rng.js` mulberry32 == `seed-random.js` sequence | unit (`node:vm`) | `node tests/sim-headless.mjs` | ❌ |
| BOT-01 | Bots in SNAP; host closes; bots keep moving and scoring | integration (WS) | `npm run test:mp` (`tdmServerBots`, `botsSurviveHostLeave`) + mp-browser | ❌ new checks |
| BOT-02 | BOT_HIT: friendly fire dropped, over-cap clamped, far claim rejected, dead bot ignored, kill → BOT_DOWN + SCORE | integration | `npm run test:mp` | ❌ |
| BOT-03 | Server bullet hits a scripted player → BOT_FIRE to victim only; DOWN credited from `lastHitBy` despite a wrong hint | unit (RoomSim) + integration | `node tests/mp-sim.mjs`, `npm run test:mp` | ❌ |
| BOT-04 | Accumulator path ≡ plain dt = 1 loop (exact); jittered 60 Hz / 144 Hz step sequences within stats band (rounds fired, mean speed, turn rate) | unit | `node tests/mp-sim.mjs` (server path); intra-sim dt stats in `tests/sim-headless.mjs` | ❌ |
| BOT-05 | Roster tiers per team `[hard, medium, medium, easy, easy]`; human joins → weakest bot leaves; BOT badge + stars on tag and scoreboard | integration + browser | `npm run test:mp`; `npm run test:mp-browser` (DOM text checks) | ❌ |
| BOT-06 | Over N steps with 1 human vs 5 enemy bots, chasers of that human ≤ `MAX_CHASERS` | unit | `node tests/mp-sim.mjs` | ❌ |
| BOT-07 | 0 humans → bot poses unchanged across ticks; rejoin resumes; TTL deletes | integration | `npm run test:mp` (server option `emptyRoomTtlMs`) | ❌ |
| BOT-08 | UNIT_HIT validation (cap, bombOnly, protector, dead), `hp` relayed to all; bot near a hostile unit reduces its HP (farming) | unit + integration | `node tests/mp-sim.mjs`, `npm run test:mp` | ❌ |
| BOT-09 | WORLD_HASH → WORLD_NEED → POST → ready; mismatching client gets WORLD_BAD; oversized/malformed manifest rejected; server `heightAt` equals client `heightAt` on a sample grid (real browser) | integration + browser | `npm run test:mp`; `npm run test:mp-browser` | ❌ |

### Sampling Rate
- **Per task commit:** `npx eslint …` + the quick sim test for the touched area (≤ 30 s).
- **Per wave merge:** the full suite for the branch.
- **Phase gate:** both branches' full suites green; golden trace exact; `git log master..multiplayer` shows no shared-file edits made on multiplayer.

### Wave 0 Gaps
- [ ] Node 24 installed and `npm ci` in both worktrees (human checkpoint).
- [ ] `tests/browser-probes.mjs` probe `aceTrace` + `tests/fixtures/ace-trace-<seed>-<tier>.json`, recorded **before** the extraction.
- [ ] `tests/sim-headless.mjs` skeleton + `"test:sim"` script on master.
- [ ] `tests/mp-sim.mjs` + a synthetic flat manifest fixture builder (multiplayer).
- [ ] `startMpServer` options for tests: `emptyRoomTtlMs`, and a way to read a room's RoomSim/world (e.g. `srv.debugRoom(key)`).

## Security Domain

`security_enforcement: true`, ASVS level 1.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No accounts (out of scope) |
| V3 Session Management | partly | Manifest upload token: single use, room/client bound, short TTL |
| V4 Access Control | yes | Only the token holder may POST a room's manifest; only the server originates BOT_DOWN/BOT_FIRE/BOT_ROSTER; teammates can't damage bots |
| V5 Input Validation | yes | The existing validate-and-drop style (`isVec`, clamps, `UNIT_ID`, `UNIT_WEAPONS`); manifest schema check (counts, dims ≤ ~200×200, finite numbers, bounds, no `__proto__` keys), body size limit streamed |
| V6 Cryptography | no | FNV-1a is a consistency check only (documented); no secrets |
| V7 Error/Logging | yes | Log hash mismatches without extra PII; respect existing `--no-geo` |
| V11 Business Logic | yes | Damage caps, per-second budgets, flare rate limit, ram distance check, kill credit from the server only |
| V12 Files/Resources | yes | `/world` POST: max body, timeout, one in flight per room |

### Known Threat Patterns for Node ws game server
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Forged/garbage World Manifest (terrain poisoning makes bots crash or hide) | Tampering | Token-gated first uploader; schema/bounds validation; hash comparison from every later client (mismatches reported) |
| Oversized POST / slow-loris on `/world` | DoS | Stream with a byte cap (~1 MB), request timeout, reject without a valid pending token |
| BOT_HIT spam / inflated damage to farm kills | Tampering/EoP | Per-weapon caps, per-shooter-per-second budget, history-distance check, alive/team checks |
| Flare spam for immunity to bot fire | Tampering | Server flare rate limit (2 per 15 s + slack) |
| Fake DOWN attribution to deny the enemy team points | Repudiation/Tampering | Server `lastHitBy` overrides client hints |
| UNIT_HIT inflation / hits on immune units | Tampering | `canDamageUnit` + caps on the server; `hp` authority |
| Name injection via bot names | Tampering | Bot names come from the server pool; existing `cleanName`; scoreboard `esc()` stays |
| Prototype pollution via manifest JSON | Tampering | Build server objects from validated fields only; never `Object.assign` raw parsed JSON |

## Sources

### Primary (HIGH confidence)
- Codebase, read this session: `src/entities/rival.js` (full), `src/world/terrain.js` (full), `server/server.mjs` (full), `src/net/protocol.js` (full), `src/mp/bots.js` (full), `tests/mp-server.mjs` (full), `tests/mp-browser.mjs` (full), `src/config.js:1-166`, `src/core/settings.js`, `src/combat/enemyBullets.js`, `src/combat/collision.js:321-332`, `src/debug/seed-random.js`, `src/mp/coop.js`, `src/mp/flag.js`, `src/mp/callsigns.js`, `src/entities/groundUnits.js:60-76`, `src/game/simulation.js`, `src/main.js`, `src/core/three.js`, `src/combat/hits.js`, `src/combat/damage.js`, `src/mp/index.js`, `src/mp/scoreboard.js`, `src/mp/remotePlanes.js`, `tests/browser-probes.mjs` (runner + selected probes), `eslint.config.js`, `package.json` (both worktrees)
- Local probes: Three.js r164 `Object3D` in Node 18 (works; `generateUUID` = 4 `Math.random` draws); ESLint 10.10 `no-restricted-imports` regex allow-list + `no-restricted-globals` (works)
- `node_modules/*/package.json` engines: playwright-core `>=20`, eslint `^20.19.0 || ^22.13.0 || >=24`, ws `>=10.0.0`
- Project research: `.planning/research/ARCHITECTURE.md`, `PITFALLS.md`, `STACK.md`

### Secondary (MEDIUM confidence)
- nodejs.org `dist/index.json` (via WebFetch): latest v24.x = 24.21.0 (2026-09-07), LTS "Krypton"; v26.10.0 current
- `winget show OpenJS.NodeJS.LTS`: 24.19.0
- eslint.org `no-restricted-imports` docs: `patterns[].regex` and `group`

### Tertiary (LOW confidence)
- Hit-fairness and cap numbers (A1, A2, A8, A9): engineering estimates, to be measured

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. No new deps; engines and versions verified locally.
- Architecture (extraction inventory, RNG order, manifest, tick): HIGH for the facts, MEDIUM for the design choices.
- Pitfalls: HIGH where code-derived; LOW for tuning magnitudes.

**Research date:** 2026-10-02
**Valid until:** 2026-11-01 (code-derived; re-check if `rival.js` or `server.mjs` change before planning)
