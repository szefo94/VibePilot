# Phase 8: Bedroom CTF Map - Pattern Map

**Mapped:** 2026-10-11
**Files analyzed:** 22 (new and modified)
**Analogs found:** 19 / 22

Scope: `08-CONTEXT.md` (D-01..D-21) and `08-RESEARCH.md` (Patterns 1-8, Code Examples 1-6). Every analog path below was checked with `git ls-files` and is tracked source (no gitignored mirrors). Line numbers marked **[read]** were read directly this session; those marked **[research]** come from RESEARCH.md's own citations and should be re-checked by the executor before editing.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/sim/solids.js` (new) | utility (collision engine) | transform | `src/sim/heightField.js` | role-match (pure DOM-free sim module, same import rules) |
| `src/sim/bedroom.js` (new) | config (authored map data) | batch | `src/net/arena.js` `ARENAS.islands` row | role-match |
| `src/net/arena.js` (modified) | config / utility | transform | itself (`ARENAS`, `zoneOf`, `arenaOutsideSoft`) | exact |
| `src/net/protocol.js` (modified) | config | request-response | its `MODES` rows (`ctf`, rotation) | exact |
| `src/sim/ace.js` (modified: optional `world.volume` hooks) | service (bot brain) | request-response | itself (`applySafety`, step 5 crash) | exact |
| `src/sim/aceMissile.js` (modified) | service | event-driven | itself (`stepAceMissile` `out` test) | exact |
| `server/world.mjs` (modified: `createAuthoredWorld`) | service (world stand-in) | request-response | `createRoomWorld` in same file | exact |
| `server/server.mjs` (modified: `worldOf`, `join`, `startSim`, `setupMode`) | controller (room lifecycle) | event-driven | itself (`join` line 366, `startSim` line 496) | exact |
| `server/sim/roomSim.mjs` (modified: solids step, bot crash) | service | batch | itself | exact |
| `server/sim/combat.mjs` (modified: bullets stop on solids) | service | batch | itself (bullet loop line 273) | exact |
| `server/sim/flags.mjs` (modified: `floorAt`, landing spots) | service | event-driven | itself (`release` line 88, `reset` line 98) | exact |
| `server/sim/roles.mjs` (modified: path nodes, exits) | service (objective layer) | batch | itself (header, rally logic) | exact |
| `server/sim/botDirector.mjs` (modified) | service | batch | itself | role-match |
| `src/player/flight.js` (modified: plane vs solids) | component (player controller) | streaming | itself (crash line) | exact |
| `src/combat/projectiles.js` (modified: bullets/missiles/bombs vs solids) | service (client) | streaming | itself | exact |
| `src/entities/contract.js` (modified: `lockTarget` LOS) | utility | request-response | itself (`lockTarget` line 60) | exact |
| `src/mp/ctf.js` (modified: `bounded()` excludes solid arenas, rebuild on arena change) | component | event-driven | itself (`bounded` line 107) | exact |
| `src/mp/rooms.js` (modified: Create-room Map field) | component (dialog) | request-response | same file's existing CTF/mode fields | role-match |
| `src/mp/rotationBuilder.js` (modified: per-step Map) | component | request-response | same file | role-match |
| `src/world/bedroom/index.js` (new: enter / leave, park / show) | component (world builder) | event-driven | `src/world/world.js` (scene build, `markShared` materials) | role-match |
| `src/world/bedroom/*.js` (new: furniture, props, fan, rgb, toy finish, debris, scorch) | component (meshes) | transform | `src/world/populate.js`, `src/world/sky.js` | role-match |
| `tests/solids.mjs` (new) | test | batch | `tests/ctf-balance.mjs` header and `tests/helpers/world.mjs` | role-match |
| `tests/ctf-balance.mjs` (modified: `--arena` option) | test | batch | itself | exact |

## Pattern Assignments

### `src/sim/solids.js` (utility, transform)

**Analog:** `src/sim/heightField.js`

**Header and import rules** (lines 1-14 [read]): a DOM-free sim module documents its exports in a block comment and imports only `../config.js` (ESLint allow-list: `./*.js`, `../config.js`, `../../three.module.min.js`; bans `document`, `window`, `localStorage`, `navigator`, `THREE`, `performance`).
```js
/**
 * Terrain height field sampling, shared by ...
 *   fields        any array of { x0, z0, nx, nz, h } ...
 *   sampleField   bilinear height above the surface inside one field, or null outside it
 *   heightAt      ground height (world y) over every field ...
 * src/sim is DOM-free (ESLint enforces it): no browser globals, imports only ./*.js, ../config.js and
 * ../../three.module.min.js, so plain Node can import it.
 */
import { groundLevel } from '../config.js';
```

**Core query pattern** (lines 24-29 [read]): small pure function, no allocation, returns `null` for "outside", uses a flat typed array.
```js
export function sampleField(f, x, z) {
    const gx = (x - f.x0) / TERRAIN_SAMPLING.cell, gz = (z - f.z0) / TERRAIN_SAMPLING.cell;
    if (gx < 0 || gz < 0 || gx > f.nx - 1 || gz > f.nz - 1) return null;
    ...
}
```

**Apply to:** `createSolids(def)` returning `{ hit, segment, floorAt, fanAngle }` (RESEARCH Pattern 1). Time is an argument (`tMs`), never `performance.now()`. Use a scratch `out` object, no per-query allocation. Grid broadphase per Code Example 2 [research].

### `src/sim/bedroom.js` (config, batch)

**Analog:** `src/net/arena.js` `ARENAS` table (lines 27-55 [read]).

**Pattern:** one frozen table row per arena, every number a mode needs, documented in a JSDoc block above it.
```js
export const ARENAS = Object.freeze({
    islands: {
        id: 'islands',
        flags: [{ x: 0, z: -650 }, { x: 0, z: 650 }],
        starts: { back: 120, abreast: 40, y: groundLevel + 95 },
        respawn: { radius: 200, dy: 20, yaw: 0.4 },
        bounds: { x: 800, z: 1000 },
        caution: 150,
        pickup: { r: 45, above: 40 },
        keepOut: 400,
        routes: { attack: { lanes: [400, 500], commitR: 300 }, defend: { radius: 250, leash: 600 }, hunt: { center: { x: 0, z: 0 }, radius: 250 } },
    },
});
```
**Apply to:** the bedroom data module. Keep the same keys (`id`, `flags`, `starts`, `respawn`, `bounds`, `caution`, `pickup`, `routes`) so `roles.mjs` and `flags.mjs` run unchanged, and add `authored: true`, `solid`, `softInset`, `floor`, `ceiling`, `solids`, `routes.paths`, `passages`, `landings`. Per D-06 (data, never mode code), flag sites and routes live here, not in mode code.

### `src/net/arena.js` (config / utility, transform) - modified

**Analog:** itself. Relevant helpers [read]:

**Edge semantics** (lines 92-97): `zoneOf` with `caution: 0` yields only `'safe'` / `'out'`, so the server's wall kill and flag release keep working as a backstop behind the physical room walls (RESEARCH Pattern 3).
```js
export function zoneOf(arena, x, z) {
    const ax = Math.abs(x), az = Math.abs(z), { bounds, caution } = arena;
    if (ax <= bounds.x - caution && az <= bounds.z - caution) return 'safe';
    return ax <= bounds.x && az <= bounds.z ? 'caution' : 'out';
}
```

**Bot turn-back line** (lines 115-118): add `softInset` and route `roles.mjs` line 145 through one exported helper.
```js
export function arenaOutsideSoft(arena, x, z) {
    const half = arena.caution * 0.5;
    return Math.abs(x) > arena.bounds.x - half || Math.abs(z) > arena.bounds.z - half;
}
```
Change to `const half = arena.softInset ?? arena.caution * 0.5;`.

**Spawn and respawn** (lines 79-90 [read]): `arenaSpawn` and `arenaRespawn` take the arena argument and use `arena.starts` and `arena.respawn`. The bedroom needs no new spawn function; it only needs its own `starts` / `respawn` numbers. `arenaRespawn` takes `random` as an argument and makes a fixed number of draws (four), which keeps seeded runs repeatable.

**Keep-out** (lines 64-67): `keepOutSites` returns `arena.keepOut` as `r`. An authored arena has no `keepOut`, so it must return `[]` for `authored` arenas (RESEARCH Pitfall 5), or `populate.js` compares against `NaN`.

**Apply to:** `ARENAS.bedroom` row (`caution: 0`, `solid: true`, `softInset: 40`, `authored: true`), `arenaWire(arena)` (stripped descriptor for `WELCOME.arena`), `arenaHash(arena)` (fnv1a32 over canonical JSON, same helper family as `manifestHash` in `src/net/hash.js`). `arenaFor(modeRow, rules)` must take the room's Map rule for CTF rows.

### `src/net/protocol.js` (config, request-response) - modified

**Analog:** its `MODES` rows (lines 87-102 [read]). The CTF row names its arena, and the rotation row repeats it:
```js
objective: 'ctf', killScore: false, arena: 'islands', defaults: { scoreLimit: 3, timeLimitMs: 600000 }, bounds: { scoreMax: 10 } },
...
arena: 'islands' },
```
**Apply to:** add the `map` rule to the CTF row (`map: 'islands' | 'bedroom'`, default `'bedroom'` for the always-open room per D-14). Clamp it in `cleanRules` / `ROOM_CAPS` (CONTEXT code_context: "where a Map rule would be clamped"). Bump the protocol version (14) and document the new `WELCOME.arena` shape in the message table near line 315 (where `arena` is already documented for WELCOME).

### `src/sim/ace.js` (service, request-response) - modified

**Analog:** itself. Two existing hooks show the pattern for adding an optional world member [read]:

**Hard-limit crash** (lines 199-205): step 5 clamps the ceiling and crashes below `heightAt + 1.5`. The volume hook keeps this line byte-identical when no volume is present.
```js
// 5. Same hard limits that end the player's run: ground, ceiling, map edge
if (pos.y > ceilingLevel - 2) pos.y = ceilingLevel - 2; // the same altitude limit as the player
if (pos.y < world.heightAt(pos.x, pos.z) + 1.5 || Math.abs(pos.x) > MAP_BOUNDARY || Math.abs(pos.z) > MAP_BOUNDARY) {
    ace.crashed = true;
    world.crash(ace);
    return;
}
```
**Apply to:** `const vol = world.volume; ceiling = vol?.ceiling ?? ceilingLevel`, and a `vol?.hit(...)` call after the existing check. Hard solid => `world.crash(ace)`. Do not change the existing branch, so `aceTrace` stays exact (RESEARCH Pitfall 4).

**Safety bend** (lines 272-284 [read]): `applySafety` already has the optional-member pattern `if (world.arena && world.arena.outsideSoft(p)) des.lerp(world.arena.inward(p, _tmp2), 0.6);` (line 282). Use the same shape:
```js
if (world.volume) world.volume.avoid(p, _tmp, ahead, des); // bends des away from solids; absent in single-player
```
Floor margin: `world.heightAt(...) + RIVAL.groundMargin` (line 277). Read `vol?.groundMargin ?? RIVAL.groundMargin` (RESEARCH Pattern 4, part 2).

### `src/sim/aceMissile.js` (service, event-driven) - modified

**Analog:** itself (`stepAceMissile`, lines 40-50 [read]).
```js
const out = m.life <= 0 || p.y < groundLevel || p.y > ceilingLevel || Math.abs(p.x) > MAP_BOUNDARY || Math.abs(p.z) > MAP_BOUNDARY;
return out ? 'out' : null;
```
**Apply to:** `p.y > (world.ceiling ?? ceilingLevel)`, and `world.blocked?.(prev, p)` => burst; `world.blocked?.(p, t.position)` => lost lock (`m.decoyed = true`, line 43 pattern). Keep `groundLevel` as the floor, so bullets and missiles still die at the floor with no edit (RESEARCH Pattern 3).

### `server/world.mjs` (service, request-response) - `createAuthoredWorld`

**Analog:** `createRoomWorld` in the same file. The header (lines 11-12 [read]) documents the RoomWorld contract the sim reads:
```js
// The RoomWorld contract RoomSim reads: { ready, heightAt(x, z), units: [...], pickups: { collectibles, markers }, unit(n), canDamage(n, w) }.
```
Imports (lines 17-22 [read]) show the pattern for shared data: `heightAt as heightAtFields` from `../src/sim/heightField.js`, `canDamageUnit` from `../src/sim/combatRules.js`, `manifestHash` from `../src/net/hash.js`.

**Apply to:** `createAuthoredWorld(arena)` returns the same contract with `ready: true` from creation, `heightAt` = room floor only (`groundLevel`), `units: []`, `pickups: { collectibles: [], markers: [] }`, `unit() => null`, `canDamage() => false`, `damageUnit() => null`, `unitHp() => ({})`, `applyDamageLog() => []`, `checkHash() => 'ok'`, no-op upload methods, and `solids` / `volume` / `floorAt` (RESEARCH Pattern 2). The stand-in imports the data directly; it does not get a manifest.

### `server/server.mjs` (controller, event-driven) - room lifecycle

**Analog:** itself [read at grep level; lines verified]:
- Line 366: `room.world = createRoomWorld({ key, log, expect: { seed, mode: m.mode } }); // the room's terrain and units, once a client uploads them` (inside `join`, line 347).
- Line 496: `function startSim(room) {` (checks `room.world.ready`).
- Line 1304: `startSim(room);` after `switchStep` tears the sim down.
- Line 1720: `startSim(room); // serverBots: the bots can fly now that the server knows the terrain`.

**Apply to:** `room.world = arena.authored ? createAuthoredWorld(arena) : createRoomWorld({...})` at line 366; call `startSim(room)` right after `setupMode(room)` for authored rooms (ready from the first tick, so `offerUpload` never sends `WORLD_NEED`, server.mjs:1740). Add `worldOf(room)` for rotation rooms (use it in `startSim`, `setupMode` and `WELCOME.world`). Guard `reconsiderWorld` with `if (w.authored) return` (RESEARCH Pitfall 6).

### `server/sim/combat.mjs` (service, batch) - bullets

**Analog:** itself, bot bullet loop (line 273 [read]):
```js
let spent = b.life <= 0 || p.y < groundLevel || Math.abs(p.x) > MAP_BOUNDARY || Math.abs(p.z) > MAP_BOUNDARY;
if (!spent) for (const { h, a, z } of targets) {
```
**Apply to:** add `|| (world.solids && world.solids.segment(b.prev, p, ...))` as a spent test before the target loop. Matches D-08 (bullets stop on furniture). Bullets fly 1.8 + 0.8 u per step, so the segment test is required (RESEARCH Pattern 1 tunnelling bound).

### `server/sim/flags.mjs` (service, event-driven) - release and reset

**Analog:** itself [read]. `release(f)` (lines 88-97) drops a carried flag under a parachute, and `reset()` (lines 98-104) places each pole with `heightAt`:
```js
function release(f) {
    calm();
    const by = f.by, [x, y, z] = f.p;
    if (zoneOf(arena, x, z) !== 'safe') { toHome(f); return { type: 'return', team: f.team, by: null, reason: 'outside' }; }
    const floor = r2(Math.max(heightAt(x, z), waterLevel) + 1), top = Math.max(y, floor);
    f.state = 'falling'; f.by = null; f.since = 0;
    f.floor = floor; f.p0 = [x, top, z]; f.t0 = clock; f.vy = -Math.max(FALL_MIN, (top - floor) / FALL_S);
    f.p = [x, top, z];
    return { type: 'drop', team: f.team, by };
}
function reset() {
    for (const f of flags) {
        const site = arena.flags[f.team];
        f.pole = flagPole(arena, f.team, heightAt(site.x, site.z));
        toHome(f);
    }
}
```
**Apply to:** `heightAt(x, z, y)` gets a third argument (ignored by islands). A falling flag lands at `floorAt(x, z, y)`; the nearest marked landing spot (D-12) replaces `floor` when the flag drifts into a dead corner. Keep the `zoneOf !== 'safe'` return-home branch (it becomes the backstop).

### `server/sim/roles.mjs` (service, batch) - objective layer

**Analog:** itself. Header (lines 1-6 [read]): the layer writes only `ace.patrol`, `ai.waypoint`, `ai.rally`, `ai.sinceFix`, and filters `targets()`. It is pure (no clock, no random draw).

**Apply to:** `pathNode` (RESEARCH Pattern 4, part 3) when `arena.routes.paths` exists; `targets()` returns `[]` on a passage leg (part 4); exit split for hunters and attackers chasing a human inside a passage (part 5). Islands output must stay identical, so branch only on the new fields. Line 145 (`edgeX = bounds.x - arena.caution / 2 - 5`) moves to the shared helper.

### `server/sim/roomSim.mjs` and `server/sim/botDirector.mjs` (service, batch)

**Analog:** itself. The wall kill for bots (roomSim.mjs:533-536 [research]) is the pattern for the solid crash test: run it after `stepAce`, same as the wall.

**Apply to:** `roomSim.step` tests each bot after `stepAce` (hard => `downBot`, soft => push out along the normal, reflect heading, scale speed about x0.6, fixed HP cost with cooldown). The `botDirector` uses `arena.flags` and `zoneOf`; no change beyond passing the bedroom arena.

### `src/player/flight.js` (component, streaming) - plane vs solids

**Analog:** itself. The crash test is at line 108 [research, RESEARCH Pattern 1 table]: `plane.position.y < heightAt + 1.5 || |x| > MAP_BOUNDARY || |z| > MAP_BOUNDARY` => `triggerGameOver()`. Ceiling clamp at line 107.

**Apply to:** `S.hit` over a few plane points (human: centre r 3 plus wingtips 5 u out, r 2). Hard => crash. Soft => bounce, `damagePlayer`, speed x0.6. Ceiling clamp reads the room ceiling. Keep the islands branch unchanged.

### `src/combat/projectiles.js` (service, streaming) - client projectiles

**Analog:** itself. `groundHit = y <= surfaceAt + 3` (line 35 [research]); bombs `y <= surfaceAt + r` (line 118 [research]). Bullets have no terrain test (line 50 [research]).

**Apply to:** bullets, missiles, bombs and napalm test `S.hit` / `S.segment` / `S.floorAt`. Bombs burst on furniture or the floor (D-09). Scorch marks are visual only (not primitives).

### `src/entities/contract.js` (utility, request-response) - `lockTarget`

**Analog:** itself. `lockTarget(from, forward, candidates)` ranks by cone and range only (lines 60-71 [research]).

**Apply to:** skip candidates whose segment from the plane is blocked (`S.segment`). D-08: missile lock breaks behind cover.

### `src/mp/ctf.js` (component, event-driven) - modified

**Analog:** itself. `bounded()` (line 107 [read]) decides whether the hologram wall and warning line exist:
```js
const bounded = a => !!a && [a.bounds?.x, a.bounds?.z].every(v => Number.isFinite(v) && v > 0 && v <= ARENA_MAX) && Number.isFinite(a.caution) && a.caution >= 0;
```
Used at line 207: `if (bounded(arena)) buildWall();`.

**Apply to:** `&& !a.solid` in `bounded` (D-04: no hologram wall, no caution band, no TURN BACK in the bedroom). Rebuild flags and the arena's world when `net.arena?.id` changes, as the Phase 4 deferred item suggests (CONTEXT code_context).

### `src/mp/rooms.js` and `src/mp/rotationBuilder.js` (component, request-response) - Create-room and rotation

**Analog:** the same files' existing mode fields and per-step rules. Compose the request only; the server validates (CONTEXT Architectural Map: "Create-room dialog and rotation builder only compose the request"). Follow the gamepad and touch navigation rules in `06-CONTEXT.md` for the new Map control.

**Apply to:** Map choice (Islands | Bedroom) for CTF in Create-room (D-14); per-step Map in the rotation builder (D-15). TDM, co-op and single-player get no Map choice.

### `src/world/bedroom/index.js` and `src/world/bedroom/*.js` (component, event-driven) - client build

**Analog:** `src/world/world.js` (lines 1-30 [read]). Shows the module header that names what the file owns, scene add at module level for the sea, and `markShared(new THREE.MeshStandardMaterial(...))` for shared materials. Note: `world.js` uses `THREE` as a global, but MP modules must not build three.js objects at module load (RESEARCH Pitfall 8, `src/mp/remotePlanes.js:15`), so bedroom builds in `enterRoom()`.

**Apply to:** `enterRoom()` / `leaveRoom()` parks the islands world via camera layers (not visibility toggles, RESEARCH Code Example 6). Meshes come from the same `bedroom.js` primitives (furniture merged by colour). Props, fan, RGB, lights and toy finish go in the `bedroom/` subfolder; cosmetic only, never on the wire.

### `tests/solids.mjs` (test, batch) and `tests/ctf-balance.mjs` (test, batch)

**Analog:** `tests/ctf-balance.mjs` (header lines 1-25 [read]). It is a headless harness that runs the real flag engine and objective layer over a world helper, with no sockets:
```js
// Capture-the-flag bot balance: whole headless CTF matches of the server's bots, measured. A report, not a gate.
//   npm run balance:ctf -- [--seeds 1..16] [--seconds 300] [--humans 0] [--json]
// Each match is the room the server runs, without sockets: createRoomSim and createBotDirector in the arena
// (src/net/arena.js ARENAS.islands), the flag engine (server/sim/flags.mjs) and the objective layer (server/sim/roles.mjs)
// over tests/helpers/world.mjs's hillyWorld.
```
**Apply to:** `tests/solids.mjs` (grid versus brute-force parity, authoring invariants, reachability flood fill), a `bedroomWorld()` helper in `tests/helpers/world.mjs` (RoomWorld stand-in over the real data), and an `--arena bedroom` option on `ctf-balance.mjs` (D-03: bot-vs-bot capture rates for fairness). Gate with `npm run test:sim`, `npm run test:mp`, and `aceTrace` PASS.

## Shared Patterns

### Arena data, never mode code (D-06)
**Source:** `src/net/arena.js` (lines 6-17, header; `ARENAS` lines 43-55)
**Apply to:** every flag, route, start, landing spot and passage. `roles.mjs`, `flags.mjs`, `botDirector.mjs` and `ctf.js` read arena fields only.

### Optional world members in shared brain (single-player neutral)
**Source:** `src/sim/ace.js` lines 282 (`if (world.arena && world.arena.outsideSoft(p))`)
**Apply to:** `world.volume` in `ace.js` and `aceMissile.js`. Absent in single-player, so `aceTrace` runs the same instructions and draws no extra rng value. Same for `world.solids`, `world.blocked`, `world.ceiling`.

### DOM-free sim imports
**Source:** `src/sim/heightField.js` lines 10-14; ESLint block in `eslint.config.js:26-41` [research]
**Apply to:** `src/sim/solids.js`, `src/sim/bedroom.js`. Import only `./*.js`, `../config.js`, `../../three.module.min.js`. No `performance.now()`; time is a parameter.

### Server authoritative validation
**Source:** `server/world.mjs` lines 24-33 (`okPoint`, `okAmount`, `inXZ` helpers) and `server/server.mjs` `acceptState` (lines 476-477 [research])
**Apply to:** the bedroom's `WELCOME.arena` descriptor and any new client message field (bounds-checked, whitelisted). The server re-checks accepted poses against hard solids with radius `r - 2` (RESEARCH Pattern 1 table).

### Fan angle (D-07): pure function of server time
**Source:** `src/sim/heightField.js`-style pure helper plus `serverNow()` on clients (RESEARCH Pattern 5 [research])
**Apply to:** `S.fanAngle(tMs)` in `solids.js`; the server uses epoch ms, clients use `serverNow()`. No new message.

### Flag physics use the existing parachute path
**Source:** `server/sim/flags.mjs` `release()` lines 88-97 (see above)
**Apply to:** landing spots and `floorAt`. Keep the `'outside'` return-home rule as the backstop behind the physical walls.

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `src/sim/solids.js` (solid-volume engine: AABB, yaw-box, cylinder, sphere, grid broadphase) | utility | transform | No 3D collision exists; `heightField.js` only samples a 2D height grid. Use RESEARCH Pattern 1 and Code Example 2 as the reference. |
| Bot route following through passages (`routes.paths`, `pathNode`, passage exits) | service | batch | Brain has no pathfinding; `roles.mjs` steers only by rally and patrol points. Use RESEARCH Pattern 4 (the schedule risk). |
| Fan (time-parameterised moving solid) | utility | transform | No moving obstacle exists. Use RESEARCH Pattern 5. |
| Toy-plastic material, plastic debris, scorch marks | component | transform | No toy look or debris system exists. Use RESEARCH Pattern 8 and CONTEXT D-18/D-19. |
| RGB lighting programs (keyboard ripple, breathing mouse / PC) | component | transform | No RGB shader exists. Light-only, not tied to match events (D-21). |

## Metadata

**Analog search scope:** `src/sim/`, `src/net/`, `src/world/`, `src/mp/`, `src/player/`, `src/combat/`, `src/entities/`, `server/`, `server/sim/`, `tests/`
**Files read directly:** `08-CONTEXT.md`, `08-RESEARCH.md` (lines 1-284 of 731, plus section headers), `src/net/arena.js`, `server/sim/flags.mjs` (80-105), `src/sim/ace.js` (195-210, 270-290), `server/sim/combat.mjs` (265-280), `src/sim/aceMissile.js` (40-50), `src/sim/heightField.js`, `server/world.mjs` (1-60), `src/net/protocol.js` (grep), `src/mp/ctf.js` (grep), `tests/ctf-balance.mjs` (1-25), `server/sim/roles.mjs` (1-12), `server/server.mjs` (grep), `src/world/world.js` (1-30)
**Tracked-source check:** all named analogs confirmed by `git ls-files` (`server/sim/flags.mjs`, `server/world.mjs`, `src/mp/ctf.js`, `src/net/arena.js`, `src/sim/ace.js`, `src/sim/aceMissile.js`, `src/player/flight.js`, `src/sim/rng.js`, `src/world/populate.js`, `src/world/sky.js`, `tests/ctf-balance.mjs`, `tests/helpers/world.mjs`)
**Pattern extraction date:** 2026-10-11
