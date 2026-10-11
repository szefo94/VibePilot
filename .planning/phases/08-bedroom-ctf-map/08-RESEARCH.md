# Phase 8: Bedroom CTF Map - Research

**Researched:** 2026-10-11
**Domain:** A hand-authored, fully 3D, server-authoritative CTF arena on a vanilla-JS / Node stack whose world today is a 2D ground height field under one global ceiling
**Confidence:** MEDIUM-HIGH. Code seams, hooks, costs and test commands: HIGH (read or run this session). The bot design (D-10, D-11, D-13), the in-page world swap (D-15) and every number in the room (scale, gaps, fan): MEDIUM/LOW until a spike proves them. All tunables below are `[ASSUMED]` proposals, not facts.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Carried forward (locked earlier)
- Flag sites, starts, bounds and bot routes come from arena data, never mode code (Phase 4 D-06). Today `ARENAS` in `src/net/arena.js` has one row, `islands`.
- The carrier flies at full speed and is highly visible (D-02); a downed carrier's flag parachutes, can be caught mid-air and returns home after 30 s untouched (D-03); a both-flags-carried stalemate is broken by server artillery after 60 s (D-04).
- Bot roles are 1/3 defend, 1/3 attack, 1/3 hunt with the team ace always a hunter; bots read human roles and fill the gap; attackers and hunters escort a human carrier (D-07..D-09, D-13).
- Server authoritative for match state, scoring and bot combat; every client message is cleaned on the server; no build step; `src/sim` stays DOM-free; golden `aceTrace` exact; single-player never loads `src/mp` / `src/net`; commit locally, never push.

#### Room size and flag sites
- **D-01:** **Huge room, tiny plane.** The plane is fly-sized next to the furniture. The flags are about **25–30 s of full-speed flight apart**, as in the islands arena, so Phase 4's CTF pacing, artillery timing and bot tuning carry over. Furniture is landscape-sized.
- **D-02:** **Bed vs desk.** One team's flag stands on the bed (hills of bedding under the window), the other on the desk among the keyboard and mouse. The room's long axis is the run; the chair, the chandelier with its fan and the floor toys sit in between.
- **D-03:** **The two bases are tuned to match**, not mirrored: equal distance to the middle, the same count and width of approach routes, similar cover around each flag. Fairness is checked by bot-vs-bot capture rates, as the islands arena was (`tests/ctf-balance.mjs`). No side swapping.
- **D-04:** **The room itself is the arena's edge.** Walls, floor and ceiling are solid; hitting one is a crash like hitting the ground. The red hologram wall, the caution band and the TURN BACK countdown are **not used in this map**. The door and the window are closed scenery. — **Reversibility:** costly — the arena row today carries `bounds` and `caution` that the server, the bots (`arenaOutsideSoft`) and the client HUD all read; a map with solid limits and no caution band changes what those fields mean for one arena.

#### Passages and what kills you
- **D-05:** **Every real gap is flyable:** under the bed, under the desk past the RGB PC, between the chair's legs and wheels, between the chandelier's arms, behind the monitor. Furniture is true 3D; planes fly under and through it. — **Reversibility:** costly — the game has only a ground height field today (`src/sim/heightField.js`, `heightAt`), with no ceiling or overhang anywhere, on the client or in the server's room simulation. Solid 3D obstacles are a new collision path on both sides; going back to "over and around only" would discard it.
- **D-06:** **Hard things crash, soft things forgive.** Desk, walls, chair, PC, floor and other hard pieces are an instant crash, as terrain is today. Soft things (bedding, curtains, a plush toy) only cost HP and bounce or slow the plane.
- **D-07:** **The ceiling fan turns slowly;** its blades are a moving obstacle a pilot times a pass through. Nothing else in the room physically moves. The fan's angle must be the same on the server and on every client.
- **D-08:** **Furniture is real cover.** Bullets and missiles stop on furniture; missile lock breaks when the target goes behind something. The server's bot bullets and missiles respect it too.
- **D-09:** **Bombs and napalm stay usable as area weapons.** The room has no enemy bases or ground units and nothing shoots back from the ground. Bombs and napalm burst on furniture and the floor (useful against a low carrier or a guarding circle) and leave scorch marks that fade.

#### Bots in the room
- **D-10:** **Bots fly marked routes.** The map data carries hand-laid routes, including routes through the main passages (under the bed, under the desk). Bots follow them and never crash into furniture on their own. The trickiest gaps have no route and stay a human-only shortcut.
- **D-11:** **Bots time the fan's blades like a human.** Bot routes may pass through the fan's disc and bots time their pass. The owner chose this over the recommended "steer clear", knowing a bot will sometimes die to the fan in view.
- **D-12:** **A flag only settles in reachable spots.** The map marks where a parachuting flag may land; a flag drifting into a dead corner slides to the nearest marked spot or returns home (Phase 4 already returns a flag that comes down outside the safe area). Bots can always reach a landed flag by a marked route.
- **D-13:** **Chasers cut a hiding human off at the exits.** The map marks each passage's exits; when a human dives into a gap without a bot route, the chasing bots split and fly round to the far side. Hiding buys seconds, not safety.

#### Where the map appears
- **D-14:** **Map is a Create-room choice for CTF:** Islands or Bedroom. Both stay playable. The always-open default CTF room uses the bedroom.
- **D-15:** **Bedroom plays in CTF rooms and in the CTF step of rotation rooms.** This includes fixing the Phase 4 deferred item "The arena a rotation page draws is the first one it meets", so a page can swap its world and arena between steps. TDM, co-op and single-player stay on the islands.
- **D-16:** **A debug fly-through URL flag** opens the bedroom with no bots and no match, for tuning, screenshots and a look around. Developer-facing, not in any menu.
- **D-17:** **Invented look-alikes for brands and bands:** a green-glowing gaming mouse with a made-up logo, posters for made-up bands in recognisable rock styles. No real trademarks, logos or artwork (the game is public on GitHub Pages). The roadmap's "Razer mouse" is read as this look-alike.

#### Toy-plane look
- **D-18:** **Toy finish on the same models:** the existing plane shapes get a glossy plastic material and a moulded look, only in this map. Career paints, decals, titles and trails still show.
- **D-19:** **Toy-flavoured effects:** a downed plane breaks into plastic parts that tumble and bounce on the floor or bedding; smaller sparks and puffs replace big fireballs. Tracers stay as they are so fights remain readable.

#### Lighting and mood
- **D-20:** **Fixed dusk.** Warm low light through the window on the bed side; the desk side is lit by the monitor and the RGB glow. The same for every match; the room does not follow the day/night cycle.
- **D-21:** **RGB:** the keyboard runs a radial ripple lighting program; the mouse and the PC breathe slowly through colours. The owner asked specifically that the keyboard and the mouse on the desk shine with RGB. It is light only (nothing moves) and pure decoration, not tied to match events.

### Claude's Discretion
- Exact numbers: world-unit size of the room, flag-site coordinates, team starts and respawn points, pickup radius indoors, fan speed and blade count, soft-surface HP cost and bounce, scorch fade time.
- How the 3D obstacles are represented (boxes, heightfield plus ceilings, or another scheme) and how the server gets them, given the room is authored rather than seeded.
- How routes, passage exits and flag landing spots are expressed in the arena data.
- Detail level and phone performance: how much clutter (bedding folds, trinkets, poster corners, floor toys) and whether the quality setting thins it. Not discussed; keep phones smooth.
- Name and form of the debug URL flag; the look of the toy plastic material; which soft objects exist.
- Formation flying and defender behaviour indoors, within Phase 4's role rules.

### Deferred Ideas (OUT OF SCOPE)
- **Bedroom as a single-player map** in the map chooser, with enemy bases and units indoors. The owner asked for it during this discussion; it is a new capability and gets its own phase. The debug fly-through (D-16) is a first step toward it.
- **Toy soldiers and a toy tank as ground units** that fire back, on the floor of the bedroom. New units and balance; its own phase.
- **Bedroom for TDM** (and co-op). TDM has no arena data today.
- **RGB that reacts to the match** (desk glow turns red or blue on a capture). Considered, not chosen.
- **Teams swapping ends** between matches as a fairness measure. Considered, not chosen.
</user_constraints>

<phase_requirements>
## Phase Requirements

No requirement IDs are mapped to this phase (ROADMAP: "Requirements: TBD"). The CONTEXT decisions D-01..D-21 are the scope. The Phase 4 requirements below were built on the islands arena and **must keep holding inside the bedroom** (and on the islands, unchanged) [VERIFIED: .planning/REQUIREMENTS.md:50,57-60].

| ID | Description (verbatim) | Research Support |
|----|------------------------|------------------|
| MATCH-05 | A rotation room cycles TDM → CTF → co-op; players keep their slot, team and stats across the switch | Rules out a page reload to change worlds at a rotation step: `leave()` deletes the pilot's team and cycle row (server/server.mjs:432). See Pattern 6 (in-page swap). |
| CTF-01 | Each team has a server-owned flag; flying through the enemy flag picks it up, and bringing it home while your own flag is home scores | `flags.mjs` is arena-data driven; needs a floor query that knows the bed top (Pattern 3 / Code Example 5). |
| CTF-02 | A CTF match ends at 3 captures or 10 minutes, with a rule that breaks the both-flags-taken stalemate | Unchanged; artillery targets carriers anywhere in the room. |
| CTF-03 | A carrier who is shot down drops the flag; it falls, can be caught mid-air, and returns home after 30 s untouched | D-12 landing spots; the fall must be a clear vertical drop (Code Example 5). |
| CTF-04 | Bots play the flag simply: some go for the enemy flag, some guard home, and all chase an enemy carrier | Bot routes through passages, exits and landing approaches (Pattern 4). |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Extracted from `/Users/kronk/VibePilot/.claude/CLAUDE.md` [VERIFIED: file read this session]. Research recommends nothing that contradicts them.

- Vanilla ES modules, vendored Three.js r164, no build step, no frameworks; landscape phones and desktop; persistence in browser storage only.
- Raspberry Pi 5 server: bot simulation must fit its CPU.
- **Never push; commit locally.** Leave `VibePilot.7z` and `backup/` untouched.
- Quality gate: ESLint plus the relevant browser/MP suites pass before every commit.
- `src/sim` is DOM-free: the ESLint block allows imports only from `./*.js`, `../config.js`, `../../three.module.min.js`, and bans `document`, `window`, `localStorage`, `navigator`, `THREE`, `performance` [VERIFIED: eslint.config.js:26-41].
- Golden `aceTrace` exact; single-player never loads `src/mp` or `src/net`.
- Nothing three.js is built at module load in MP modules (a uuid draw shifts the seeded `?seed=` map) [VERIFIED: src/mp/remotePlanes.js:15, .planning CONTEXT code_context].
- Work goes through a GSD entry point; subagent models per the table in CLAUDE.md (executors on `src/sim/`, `server/sim/`, `src/net/protocol.js`, `tests/fixtures/` or golden-trace plans use `opus`).
- Project skills: none exist (`.claude/skills/` absent).

## Summary

The CTF rules, flags, roles, bots and room plumbing are already **data-driven by an arena row**, so the bedroom is mostly a second row. The hard part is that everything *vertical* is hard-wired to a 2D ground height field and one global ceiling: client crash is `y < heightAt + 1.5` (src/player/flight.js:108), bots crash on the same line (src/sim/ace.js:201), server bullets die at `p.y < groundLevel` (server/sim/combat.mjs:273) and never touch terrain, bombs burst at `heightAt`, missiles are "out" above `ceilingLevel = 150` (src/sim/aceMissile.js:48), the server accepts poses only inside `VALIDATION` (y from −50 to 150 ±20), and the bot brain pulls itself up whenever it is below `heightAt + 45` (src/sim/ace.js:277). A bed, a desk with an under-desk gap, a chair and a fan fit none of that. The phase is therefore **one new shared DOM-free module (a solid-volume engine over authored primitives), one authored data module, a handful of optional, single-player-neutral hooks in shared code, an authored server world, an in-page world swap on the client, and then the looks**.

The recommended shape: `src/sim/solids.js` (engine) + `src/sim/bedroom.js` (data) used unchanged by the client, the server's room sim, the flag engine and the tests; AABB / yaw-box / cylinder / sphere primitives with a `hard` or `soft` material in a uniform XZ grid, plus the room shell and a time-parameterised fan; measured at about 0.04 µs per point query and 0.3 µs per swept segment on this Mac (about 2 ms of CPU per second for a full 10-plane room with 200 bullets, against 0.65 ms/s for today's whole room step), so cost is not the risk. The server does **not** receive a manifest for the bedroom: it imports the data and builds an *authored world* stand-in that is ready at room creation; the client checks a content hash that rides in a small `WELCOME.arena`. The real risks are (1) bot navigation through 50–80 unit passages with a brain that arrives at waypoints 200–250 units away and flies straight at targets, (2) the client world swap at a rotation step, which cannot be a page reload because a reload costs the pilot its team and cycle row (MATCH-05), and cannot be a rebuild because `Math.random` is seeded (a rebuilt islands world would differ from the manifest), and (3) the volume of surface touched: roughly 25 existing files get small edits.

**Primary recommendation:** Build `src/sim/solids.js` + `src/sim/bedroom.js` first and prove them headlessly (grid-versus-brute-force parity, authoring invariants, a reachability flood fill, bot-vs-bot `ctf-balance` on a bedroom world) before any rendering; park the resident islands world with camera layers for the in-page swap; split the work as in "Phase size and recommended split".

## Phase size and recommended split

This is **too large for one phase** by this project's own yardstick: Phase 4 (CTF, co-op, rotation) was 11 plans. This phase has an estimated 14–17 plans across three different skill areas. Recommended cut lines, each independently verifiable and shippable:

| Part | Content | Gate (no human needed) |
|------|---------|------------------------|
| **8 (first half): collision, data, server** | `solids.js`, `bedroom.js` greybox data, arena row + edge semantics, optional hooks in `ace.js` / `aceMissile.js`, authored server world, `roomSim` / `combat` / `flags` / `roles` / `botDirector` / `acceptState` integration, `rules.map` + `WELCOME.arena` + protocol 14, `ctf-balance` and `mp-sim` / `mp-server` tests | `npm run test:sim`, `npm run test:mp`, islands `ctf-balance` unchanged, bedroom `ctf-balance` targets, `aceTrace` PASS |
| **8 (second half) or 8.1: client play** | In-page swap (park / show), client collision (flight, bullets, missiles, bombs, lock, camera), HUD / minimap / sky hold, Create-room Map field, rotation builder, default lobby, debug URL flag, greybox rendering, `mp-browser` checks | `test:browser` probes, `mp-browser`, a screenshot pass |
| **8.2: looks and effects** | Furniture meshes, posters, bedding, chandelier, RGB shaders, dusk lighting, toy finish, plastic debris, scorch marks, phone budget pass | `bench`, `startup-bench`, screenshots, human UAT |

The first two halves must not be split further apart than "server proves it headlessly, then client": the client swap depends on the same data and the same `WELCOME.arena`. The looks can wait without blocking play, which is the strongest argument for cutting there. If the owner wants one phase, plan it as three waves with these gates and expect the bot spike (Pattern 4) to be the schedule risk.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Room geometry, materials, fan angle function | Shared pure data + engine (`src/sim`) | Client renders from the same primitives | One source of truth for both sides; DOM-free so the Node server imports it |
| Human crash into hard furniture | Browser (own plane, as terrain today) | Server re-checks every accepted pose (as the wall) | Client is authoritative for its own crash today; the server pose check can only catch cheaters, never false-positive if it uses a slightly smaller radius |
| Bot flight, crash, soft bounce, routes | Server (`roomSim`, `roles`) | Brain hooks in `src/sim/ace.js` | Bots are server-run |
| Bullet / missile / bomb stopping | Server for bot weapons; browser for the shooter's own weapons | Browser also stops the *drawn* bot tracers and missiles | Hits are decided where they are today; both draw the same stop |
| Missile lock line of sight | Browser (player lock, in-flight homing) and server (bot missiles, bot `acquire`) | — | Same `segment` query |
| Flag floor, landing spots, parachute | Server (`flags.mjs`) | Browser draws from the snapshot | The server owns the flags |
| Which map a room uses | Server (`room.rules.map`, cleaned) | Create-room dialog and rotation builder only compose the request | Server authoritative; every value whitelisted |
| Arena data reaching the client | Client's own copy of the authored module | `WELCOME.arena` carries a small descriptor + content hash | The authored map ships with the client; the hash catches version skew between Pages and the Pi |
| Fan angle (D-07) | Pure function of server epoch time | Clients use `serverNow()` | No new message needed (Pattern 5) |
| World swap between steps | Browser (park islands, show room) | Server sends `MODE` with the step's arena | MATCH-05 forbids a reload |
| Looks, RGB, lights, debris, scorch | Browser | — | Cosmetic, never on the wire |

## Standard Stack

No external package is added: the project is vendored Three.js, native ES modules, no build step.

### Core (all existing)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Three.js (vendored `three.module.min.js`) | r164 | Rendering and the vector math `src/sim` already imports | Constraint: vendored r164 [VERIFIED: .claude/CLAUDE.md; src/core/scene.js comment "The r128 look on r164"; package.json's description still says r128] |
| ws | ^8.22.0 | WebSocket server/client | Existing [VERIFIED: package.json] |
| Node.js | 24 (engines `>=24`; this machine v24.14.1) | Server, tests | [VERIFIED: package.json engines; `node --version` this session] |
| ESLint | ^10.10.0 (+ `@eslint/js`, `globals`) | Quality gate; enforces the `src/sim` boundary | [VERIFIED: package.json; `npm run lint` clean, 1.9 s] |
| playwright-core | ^1.63.0 | Browser suites | [VERIFIED: package.json; `aceTrace` ran this session] |

### New internal modules (proposed)
| Module | Purpose |
|--------|---------|
| `src/sim/solids.js` | Solid-volume engine: primitives, grid broadphase, point / segment / floor queries, fan |
| `src/sim/bedroom.js` | Authored data: room box, primitives, fan, flags, starts, routes, passages, landing spots |
| `src/world/bedroom/*.js` | Client builder: meshes from the same primitives, props, lights, RGB, effects, enter / leave (park / show) |
| `createAuthoredWorld` in `server/world.mjs` | RoomWorld stand-in for an authored arena |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Boxes / cylinders / spheres in a grid | Voxel or SDF grid | 650k cells at 12 u would blur 24 u human gaps and cannot hold a rotating fan; no benefit over exact primitives |
| Same | Heightfield plus "ceiling" layer | Cannot express a chair seat over open legs, a desk over a PC, or thin shelves; every overhang needs a special case |
| Same | Triangle mesh | Heavy to ship and query; exact primitives are enough for furniture and are what the eye sees |
| Same | Reuse the client's `obstacles` registry | It is a list of Three objects with an O(n) loop per frame and exists only in the browser; the server cannot use it |

**Installation:** none. **Version verification:** nothing is installed, so `npm view` was not needed.

## Package Legitimacy Audit

No external packages are installed or recommended by this phase. `gsd-tools package-legitimacy check` was not run because there is nothing to check.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
 AUTHORED DATA (src/sim/bedroom.js)                    CONTENT HASH (arena.js computes; WELCOME carries)
   room box, primitives(hard|soft), fan, flags,                        |
   starts, routes, passages+exits, landing spots                       v
          |                                                 client compares with its own copy
          v                                                  (mismatch => "reload the page")
 ENGINE (src/sim/solids.js)  createSolids(def) -> { hit, segment, floorAt, fanAngle }
          |
   +------+------------------------------------------------------------+
   |                                                                   |
   v SERVER (Node, Pi)                                                 v CLIENT (browser)
 createAuthoredWorld(arena)  [ready at room creation, no WORLD_NEED]   enterRoom(): park islands (camera layers)
   world.heightAt = floor only; world.solids; world.volume               build room meshes from the same primitives
   |                                                                    |
   +-> roomSim.step: stepAce(bot, world.volume hooks) -> hit?           +-> flight.js: plane vs solids (hard=crash, soft=bounce)
   |      hard => downBot(crash), soft => bounce + HP                   +-> projectiles.js: bullets/missiles/bombs/napalm
   +-> combat.mjs: bot bullets, missiles, ghosts stop on solids         +-> weapons lockTarget + missile homing: segment LOS
   +-> flags.mjs: floorAt(x,z,y), landing spots, pole base              +-> bots.js tracers / SNAP.m missiles stop on solids
   +-> roles.mjs: paths, passage exits, hold-for-fan, landing approach  +-> camera boom shortened by segment test
   +-> acceptState: arena box + hard-solid re-check (radius - 2)        +-> fan mesh angle = fanAngle(serverNow())
   |                                                                    |
   +-- SNAP/FLAG/WELCOME/MODE (existing messages, small arena descriptor) -- both ways
```

### Recommended Project Structure
```
src/sim/solids.js            # engine (DOM-free; allow-list imports only)
src/sim/bedroom.js           # authored data + tiny constructors (box(), yawBox(), cyl(), sphere())
src/net/arena.js             # ARENAS.bedroom row built from sim/bedroom.js; arenaFor(row, rules); arenaWire(); arenaHash()
server/world.mjs             # createAuthoredWorld(arena) next to createRoomWorld
src/world/bedroom/index.js   # enterRoom() / leaveRoom(): park, build lazily, lights, sky hold
src/world/bedroom/*.js       # furniture (merged by colour), props, fan, rgb, lights, toy finish, debris, scorch
tests/solids.mjs             # engine + authoring invariants + reachability (or inside tests/sim-headless.mjs)
tests/helpers/world.mjs      # + bedroomWorld() (RoomWorld stand-in over the real data)
```
`src/net/arena.js` may import `../sim/*` (it is not under the sim lint block); a `src/sim` module cannot import `src/net/hash.js`, so the content hash is computed in `src/net` (or `fnv1a32` is duplicated, 6 lines).

### Pattern 1: A shared solid-volume engine (answers Q1: D-05, D-06, D-08)

**What:** Furniture is a flat list of primitives, each tagged `hard` or `soft`: AABB, yaw-rotated box, vertical cylinder, sphere. The room is an inside-out box (walls, floor, ceiling) tested as "outside the box". The fan is a separate time-parameterised solid (Pattern 5). A uniform XZ grid (cell about 64 u) holds primitive indices; a query touches one cell for a point and the cells under the segment's bounding box for a sweep. One engine, one data module, used by every consumer below.

**Query API (proposed):**
```js
// src/sim/solids.js  - pure, no performance/window; time is an argument
const S = createSolids(def);           // def = BEDROOM.solids + room box + fan
S.hit(x, y, z, r, tMs, out)            // 0 free | 1 soft | 2 hard ; out = { kind, id, nx, ny, nz, depth } (scratch, no allocation)
S.segment(ax, ay, az, bx, by, bz, r, tMs, out) // first blocking contact along the segment (cover, LOS, sweeps)
S.floorAt(x, z, yFrom)                 // highest surface top at or below yFrom (flag pole base, parachute floor, bombs, debris bounce)
S.fanAngle(tMs)                        // radians, a pure function of epoch ms
```

**Who calls it (every row is a place the current code only knows terrain):**

| Consumer | Today | With the engine |
|----------|-------|-----------------|
| Client plane crash | `plane.position.y < heightAt + 1.5 \|\| \|x\| > MAP_BOUNDARY \|\| \|z\| > MAP_BOUNDARY` [VERIFIED: src/player/flight.js:108] | `S.hit` over a few plane points: hard => `triggerGameOver()`, soft => bounce + `damagePlayer`; ceiling clamp at line 107 uses the room ceiling |
| Client bullets | removed only on life or `MAP_BOUNDARY` [VERIFIED: src/combat/projectiles.js:50] (no terrain test at all) | point test per step (see tunnelling bound below) |
| Client missiles / bombs / napalm | `groundHit = y <= surfaceAt + 3`; bombs `y <= surfaceAt + r` [VERIFIED: src/combat/projectiles.js:35,118] | `S.hit` / `S.floorAt` => burst on furniture or floor; missile loses lock when `S.segment(missile, target)` is blocked |
| Player lock | `lockTarget(from, forward, candidates)` ranks by cone and range only [VERIFIED: src/entities/contract.js:60-71] | skip candidates whose segment from the plane is blocked |
| Server bot weapons | `spent = b.life <= 0 \|\| p.y < groundLevel \|\| \|x\| > MAP_BOUNDARY \|\| \|z\| > MAP_BOUNDARY` [VERIFIED: server/sim/combat.mjs:273]; missile `out` at `p.y < groundLevel \|\| p.y > ceilingLevel` [VERIFIED: src/sim/aceMissile.js:48] | `combat.mjs` and `stepAceMissile` test the sim's solids (optional world member) |
| Server bot crash | `stepAce` step 5 `pos.y < world.heightAt(...) + 1.5` => `world.crash` [VERIFIED: src/sim/ace.js:201-205] | `roomSim.step` tests the bot after `stepAce` (like the wall kill at roomSim.mjs:533) |
| Server human pose | `acceptState` zone wall only [VERIFIED: server/server.mjs:476-477] | + `S.hit(..., r - 2)` for hard solids => `downPlayer({ solid: true })`; never the fan |
| Flags | `heightAt(x, z)` for pole base and fall floor [VERIFIED: server/sim/flags.mjs:92,101] | `heightAt(x, z, y)` third argument (ignored by the islands world) |

**Hard versus soft:** hard = instant crash, same as terrain. Soft = no death: push the body out along the contact normal, reflect the heading component, scale speed (about x0.6), apply a fixed small HP cost with a cooldown. Players do this client-side (HP is already client-reported and capped by `acceptState`); bots do it in `roomSim.step` (server code, not the shared brain, so `aceTrace` is untouched).

**Plane contact shape (so wings count):** human: centre r 3 plus wingtips 5 u out r 2; bot: centre r 5 plus wingtips 12 u out r 3 `[ASSUMED]`. Reason: a human airframe is 12 wide x 6.4 long x 2.75 tall; a server bot is drawn at x3 and is 31 wide x 24 long (derivations below). `airframe.mjs` already tests bot-vs-bot with centre + wingtip points, so this is the same idea.

**Tunnelling bound:** simulation never integrates more than one 60 fps frame per step (`MAX_SIM_STEP = 1`) [VERIFIED: src/game/simulation.js:18]. Fastest steps: dive plane 1.44 u (0.8 x 1.8), gun bullet 1.8 + 0.8 = 2.6 u, missile `MISSILE_FINAL_SPEED` 3.6 u [VERIFIED: src/config.js:50], bombs falling a few u. Rule for authored data: **no hard primitive thinner than 8 u** (more than 2x the fastest step) and use `S.segment` for missiles. Posters and decals are visuals, not primitives.

**Cost:** micro-benchmark this session, 200 boxes in an 825 x 1650 x 825 room, uniform grid: **0.040 µs per point query, 0.32 µs per swept segment** (a sampling implementation; an analytic slab test is faster) [VERIFIED: scratchpad bench, this session]. A full room (10 bots x 60 Hz x (3 points + 6 avoid probes) + 200 bullets x 60 Hz) is about **1.7 ms of CPU per second** on this Apple M4, against **10.8 µs per room-step = 0.65 ms/s** for the whole existing room sim [VERIFIED: `node tests/sim-bench.mjs`]. The solids roughly triple the per-room sim cost; on a Pi 5 assume 3-5x slower `[ASSUMED]`, still under 1 % of a core per room. Add a `bedroomWorld` variant to `tests/sim-bench.mjs` so the number is measured, not guessed.

**Data size:** about 150-250 primitives, 10-15 KB of source; it never goes on the wire.

**Anti-patterns:** per-frame `Box3.intersectsBox` against Three meshes (the client's current style); allocating result objects per query; letting a visual-only decoration enter the primitive list; making the engine read `performance.now()` (lint-banned in `src/sim`).

### Pattern 2: How the server learns an authored room (answers Q2)

**Recommendation: the server imports the shared data directly and skips the World Manifest for an authored arena.**

- `ARENAS.bedroom` carries `authored: true`. `join()` makes `room.world = createAuthoredWorld(arena)` instead of `createRoomWorld(...)` (server.mjs:366 today). The stand-in satisfies the RoomWorld contract the sim reads [VERIFIED: server/world.mjs:15-17 "RoomWorld contract RoomSim reads"]: `ready: true` from creation, `heightAt(x, z)` = **the room floor only** (see Pitfall 2), `units: []`, `pickups: { collectibles: [], markers: [] }`, `unit() => null`, `canDamage() => false`, `damageUnit() => null`, `unitHp() => ({})`, `applyDamageLog() => []`, `checkHash() => 'ok'`, no-op `requestUpload` / `acceptUpload` (`409 already ready`), plus `solids`, `volume`, `floorAt`. Because `ready` is true from the first tick, `offerUpload` never sends `WORLD_NEED` [VERIFIED: server/server.mjs:1740 `if (!room.world.ready) offerUpload`] and the bots can start at once; call `startSim(room)` after `setupMode(room)` at room creation (today it is called only after an upload or in `switchStep`, server.mjs:1304 and :1720).
- **Manifest hash:** replaced for authored arenas by a **content hash of the authored data** (`arenaHash`, fnv1a32 over a canonical string of the data, same helper family as `manifestHash`). The server puts it in `WELCOME.arena.hash`; the client compares with its own module's hash and shows "your game is out of date - reload" on a mismatch (the stale-cache Pages-versus-Pi case). Clients on an authored room do not send `WORLD_HASH` (`worldManifest.js` `report()` guard) and the server ignores one (`reconsiderWorld` would otherwise `reset()` the world when a majority hash differs, server.mjs:~1650: guard `if (w.authored) return`).
- **Units and pickups:** none. D-09 says no ground units and nothing shoots back, so `UNIT_HIT` and the unit table are unreachable. No medkits in v1 `[ASSUMED, Open Question 4]`; with no collectibles a hurt bot simply does not detour (ace.js:475-479 only detours if `world.pickups().collectibles` has one).
- **Rotation rooms:** a rotation room keeps its islands manifest world for the whole session (it serves the TDM and co-op steps). Add `worldOf(room)` = the authored world when the step's arena is authored, else `room.world`. Use `worldOf` in `startSim` (server.mjs:496-498, which also tests `room.world.ready`), `setupMode` (flags, server.mjs:1204), and `WELCOME.world`. `switchStep` already tears the sim down and calls `startSim` (resetForMode, then startSim at :1304), so a step change just builds the sim over the other world.
- **WELCOME size:** the island arena row is 364 bytes [VERIFIED: measured this session]; the bedroom row with routes would be many KB and `WELCOME` is already large. Send a stripped descriptor (`id`, `authored`, `solid`, `hash`, `flags`, `bounds`, `caution`, `starts`, `respawn`, `pickup`, `ceiling`) via `arenaWire(arena)`; the client resolves heavy data (solids, routes) from its own copy by `id`. This follows the Phase 4 rule "the client draws from the copy the server sends" for every field `ctf.js` reads [VERIFIED: src/mp/ctf.js module header].
- **Seed mismatch reload:** WELCOME reloads the page when `m.seed !== window.__vpSeed` [VERIFIED: src/net/net.js:142-149]. For a pure authored-only room (not rotation) skip that reload: the islands world the page built is never shown, so the reload is wasted time and a disconnect.

### Pattern 3: Arena edge semantics (answers Q3: D-04)

**Recommendation: keep `bounds` and `caution`, set `caution: 0`, and add `solid: true` plus `softInset`.** Nothing about the islands row changes.

- `zoneOf` with `caution: 0`: `ax <= bounds.x - 0 && az <= bounds.z - 0` => `'safe'`, else the `'caution'` branch can never be true (`ax <= bounds.x` already failed), so the result is `'safe'` inside and `'out'` outside [VERIFIED: src/net/arena.js:92-97, code path read]. The server's wall kill (server.mjs:477), the bot wall kill (roomSim.mjs:533-536), the flag release (`!== 'safe'` => home at once) and `botDirector.inside` keep working unchanged as a backstop outside the physical walls.
- `arenaOutsideSoft` uses `caution * 0.5` as its inset [VERIFIED: src/net/arena.js:116-117]; with `caution: 0` bots would turn back only when already at the wall. Add `softInset` (e.g. 40): `const half = arena.softInset ?? arena.caution * 0.5`. `roles.mjs` line 145 does the same arithmetic (`edgeX = bounds.x - arena.caution / 2 - 5`); route both through one exported helper in `arena.js`.
- `src/mp/ctf.js`: `bounded(a)` decides whether the hologram wall and the warning line exist [VERIFIED: src/mp/ctf.js:107 `const bounded = a => !!a && [a.bounds?.x, a.bounds?.z].every(...) && Number.isFinite(a.caution) && a.caution >= 0;` and :207 `if (bounded(arena)) buildWall();`]; add `&& !a.solid`. With no wall, `updateArena` never runs (`if (wall) updateArena()`), so no TURN BACK and no OUT OF BOUNDS from this module. The room shell in the engine is the physical wall.
- **Vertical limits** are the part the "bounds + caution" model never had. Add `arena.floor` (= `groundLevel`, so every `y < groundLevel` rule keeps meaning "floor") and `arena.ceiling`. Consumers: `VALIDATION.maxY` in `acceptState` (use the arena's in an arena room), `ace.js` ceiling clamp and `roof` (Pattern 4 hooks), `aceMissile.js` `out`, `roles.mjs` `roof` (line 147), `flight.js` ceiling line 107. Keep floor = `groundLevel` = -50 on purpose: bullets (`combat.mjs:273`), missiles (`aceMissile.js:48`) and bombs (`groundLevel - 30`) then already die at the floor with no edit.
- `keepOutSites(arena)` computes `r: arena.keepOut` per flag [VERIFIED: src/net/arena.js:65-66]; an authored arena has no `keepOut`, so `r` would be `undefined` and `populate.js` `place()` would compare against `NaN` and reject every candidate base. Return `[]` for `authored` arenas.

### Pattern 4: Bot navigation through 3D routes (answers Q4: D-10, D-11, D-13) - the schedule risk

**What the brain does and does not do** (all [VERIFIED: src/sim/ace.js, read in full this session]):
- It steers by a desired heading toward `ai.waypoint` / `ai.rally` / patrol points or, when engaged, toward a lead point on its target; it has **no pathfinding and no line of sight** (`acquire`, lines 111-126, tests range and cone only).
- It **drops a rally within `RIVAL.rallyRadius = 250`** of it (line 145; value at src/config.js:118) and picks a new patrol waypoint within **200** (line 480). Both are far larger than a passage.
- `applySafety` (lines 272-284) pulls the heading up whenever the bot is below `max(heightAt at three look-ahead points) + RIVAL.groundMargin (45)`, and down above `ceilingLevel - ceilingMargin (20)`; it also clamps to `ceilingLevel - 2 = 148` in step 5 (line 200). **In the bedroom this alone forbids every passage:** a bot under an 82 u bed is below its own 45 u floor margin; a bot in the upper 80 % of an 825 u room is clamped to 148.
- Phase 4's objective layer steers it only by writing `ace.patrol`, `ai.waypoint`, `ai.rally`, `ai.sinceFix` and by filtering `targets()` [VERIFIED: server/sim/roles.mjs:1-6]; `rallyThrough` re-aims the rally every think (every 20 frames, `THINK_EVERY`) so the brain never "arrives" until the layer says so (roles.mjs:163-173).

**Recommended mechanism (six parts):**

1. **One optional `world.volume` object in `ace.js` and `aceMissile.js`** (absent in single-player, so the golden `aceTrace` runs the same instructions and draws no extra rng value). Members: `ceiling`, `groundMargin`, `ceilingMargin`, `avoid(pos, fwd, aheadUnits, des)` (bend `des` away from solids using a centre ray plus a few cone rays, no allocation), `blocked(a, b)` (line of sight / lock). Edits: ceiling clamp and `roof` read `vol?.ceiling ?? ceilingLevel`; margins read `vol?.groundMargin ?? RIVAL.groundMargin`; `applySafety` calls `vol?.avoid(...)`; `acquire` skips a candidate when `vol?.blocked(pos, t.position)`; `stepAceMissile` reads `world.ceiling ?? ceilingLevel` and treats `world.blocked?.(prev, next)` as a burst and `world.blocked?.(p, t.position)` as a lost lock (`m.decoyed = true`). This is the same pattern as the existing `world.arena` / `world.levelCap` optional members [VERIFIED: src/sim/ace.js:41-46, 282].
2. **Floor and margins:** the authored world's `heightAt` returns the room **floor only** and the room sets `groundMargin` about 18 (so an 82 u under-bed gap is flyable: 41 u to each face); the furniture is handled by `volume.avoid` and the crash test, not by `heightAt`.
3. **Routes as data, followed by the objective layer with a tight arrival radius.** Keep the islands keys (`routes.attack.lanes`, `commitR`, `defend`, `hunt`) in the bedroom row so `roles.mjs` runs unchanged, and add `routes.paths`: per team and role, ordered node lists `[x, y, z]` (open-air legs and passage legs marked `passage: id`). In `think()`, when `routes.paths` exists, replace `laneNode` with `pathNode`: advance to the next node within about 20 u (a think covers 16 u of flight), set `ai.rally` to the node each think as `rallyThrough` does. Islands behaviour is byte-identical because `think()` only branches on `routes.paths`.
4. **No fighting inside a passage leg:** while a bot is on a passage leg, `targets()` returns the empty list (as a committed attacker's does, roles.mjs:378) so it does not leave the route to dogfight; passage legs are one-directional per team (keep-right idea of Phase 4 T2) so two bots never meet head-on inside one. Beware the Phase 4 trap that an empty list also switches off ram avoidance (04-RESEARCH T3).
5. **Exits (D-13):** each passage has `volume` (a box) and `exits: [A, B]` points. In `think()`, a hunter or attacker whose held target is a human inside a passage's volume is split: the nearest chaser takes the far exit, the next the near exit, as `rally` points. A pure function of positions, no rng.
6. **The fan (D-11):** a route node with `gate: { fan: true, hold: { c, r } }`. The layer computes the bot's ETA to the gate from distance and speed, evaluates `S.fanAngle(now + eta)` against the crossing point, and if a blade is predicted within a margin, sets the bot's patrol to the hold circle for one more think instead of the gate. Accept some deaths (the owner did, D-11). Ship a tolerant fan first (Pattern 5 numbers) and tighten only if bots die too often.

**Landing approaches (D-12):** each landing spot lists an `approach` node chain from open air; the layer's `chase` branch (roles.mjs:332-337, "through the flag, straight at it from afar") uses it when the flag is on a spot flagged `approach`. An authoring test proves every spot is reachable (Test Strategy, flood fill).

**Spawns:** `botDirector.clearOf` gains a `solids.hit` check; the arena `starts` / `respawn` disks must lie in open air by data.

**Spike first, then commit.** Phase 4 built a throw-away prototype on the real `roomSim` and brain before fixing the design and measured 0.88 captures per match with the right disciplines versus about 0 without [VERIFIED: 04-RESEARCH.md summary]. Do the same here on greybox data via `tests/ctf-balance.mjs` (add a `--map` option and a `world` parameter to `playMatch`): bots-only, 16 seeds, 300 s. Suggested exit criteria `[ASSUMED]`: at least 0.8 captures per match and at least 10 of 16 matches with a capture; hard-solid crashes at most 0.5 per bot-life-minute... pick a number from the first run, not before; both teams within 25 % of each other's captures over 32 seeds (D-03); zero wall deaths; every landing spot reachable. If the spike fails, the fallback is the owner's own: fewer routed passages (D-10 says "the main passages") and more open lanes; the human-only gaps stay.

**Bot size:** a server bot is drawn at x3 (`g.scale.setScalar(RIVAL.scale)`, scale 3 [VERIFIED: src/entities/rival.js:386, src/config.js:107]); measured model boxes: human **x ±6.02, y -1 to 1.75, z -2.7 to 3.7** (12 wide, 6.4 long, 2.75 tall) and ace **±5.28 / -0.47 to 2.03 / -3.57 to 4.5 in model units, x3** (31.7 wide, 24.2 long, 7.5 tall) [VERIFIED: scratchpad/dims.mjs, this session]. Every route passage must clear the **bot**, not the human.

### Pattern 5: The fan, deterministic on server and clients (answers Q5: D-07)

**No new message is needed.** `SNAP.time` is `Date.now()` on the server [VERIFIED: server/server.mjs:1751 `const snap = { tick: room.tick, time: now, players }` with `now = Date.now()` at :1729], and the client's `serverNow()` is "server time now, estimated from snapshot arrival (lowest observed delay)" in the same domain [VERIFIED: src/net/net.js:75,86 - `export const serverNow = () => performance.now() - net.clockOffset;`, with `clockOffset` = "min(local receive time − server time)"]. Define the angle as a pure function of epoch milliseconds:

```js
// src/sim/solids.js
export const fanAngle = (tMs, fan) => ((tMs % fan.periodMs) / fan.periodMs) * Math.PI * 2 + fan.phase;
```
- Server: the sim steps on `performance.now()` stamps; give the adapter `epochAt = Date.now() - performance.now()` once at sim creation and use `epochAt + sim.clock`, so a headless test that drives the clock is deterministic.
- Client: `fanAngle(serverNow())` for the mesh and for the player's crash test; single-player debug flag: `performance.now()`.
- Error budget: the min-filter offset is within about RTT/2; at 0.7 rad/s a 50 ms error is 0.035 rad = 3.5 u at 100 u radius. The server does not adjudicate a human's fan hit (client-authoritative like all crashes); only bots die to the fan on server time, and clients draw the fan within a few degrees of it.
- Blade test (cheap, no mesh): inside the hub-to-tip annulus and the blade-plane slab, compute the point's angle about the hub, subtract `fanAngle`, wrap to a blade pitch `2π/N`, compare with the blade half-width in angle at that radius (`halfWidth / ρ`). Treat the fan as static during one 1/60 s step.
- **Tune with arithmetic, not by eye:** a pass is possible when `(2π/N - bladeAngle(ρ)) > ω · T_pass + margin`, with `T_pass = (disc thickness + plane length) / v`. Starting values `[ASSUMED]`: 4 blades, blade width 14 u, one turn per 9 s (ω 0.70 rad/s), disc thickness 6 u. For a 24 u bot flying 48 u/s through the disc vertically (a horizontal ceiling fan can only be crossed by climbing or diving through it) `T_pass` is about 0.63 s at full speed, a 0.44 rad sweep; the free sector at ρ = 100 u is 1.57 - 0.14 = 1.43 rad. Leave the fan's blade plane at least 100 u below the ceiling so there is also a flyable gap above it.

### Pattern 6: Room selection and the world swap (answers Q6: D-14, D-15)

**Selection (server-authoritative, one new rule):**
- `MODES.ctf` gets `maps: ['islands', 'bedroom']` (the `arena: 'islands'` field stays as the default). `arenaFor(modeRow, rules)` returns `ARENAS[rules?.map ?? modeRow.arena]` when the row lists the map; every caller passes the room's rules. The server has six call sites of `arenaFor(modeOf(...))` (server.mjs:334, 414, 476, 502, 1204, 1306) - route them through one `arenaOf(room)` helper. `MODES.rotation.arena: 'islands'` stays the page's build default (keep-out at load, index.js:84).
- `cleanRules` adds `map` for rows with `maps`: **whitelist with `Object.hasOwn`** (the project's idiom), default `'islands'`. `rulesWire` adds it so `GET /rooms` rows carry it. Wire form: a short text id for a plain room; for the rotation `rot` string add a sixth numeric field to the `ctf` step (`STEP_FIELDS.ctf = ['sl','tl','ts','mh', 'map']`, map as 0 / 1 index) [VERIFIED current: src/net/rotation.js:40]; old strings stay valid (fewer numbers), a longer one is refused whole by older servers, which is fine because protocol bumps to 14.
- **Default lobby (D-14):** "the always-open default CTF room uses the bedroom". Apply the bedroom default only to the `lobby` room (`name === DEFAULT_ROOM`), not to every room without rules: about 200 CTF lines in `mp-server`, `mp-sim` and `mp-browser` use rooms such as `flags` and `probe` and assert `arena === 'islands'` (e.g. tests/mp-browser.mjs:1529,1543). The rotation default stays islands (Open Question 3).
- **Create-room (D-14):** `MODE_FIELDS.ctf` gets a `map` select built by the same `ruleField` markup; the gamepad / touch navigation of Phase 6 D-10 is generic over fields, and `tl` is already a `<select>` [VERIFIED: src/mp/rooms.js:40,69-82]. `net.js` `RULE_KEYS` are numeric and only `rot` is text; add `map` as the second text key. Note the URL params `mp`, `mode`, `room`, `seed` are taken.
- **Protocol 14:** new `rules.map`, new `WELCOME.arena` shape, new `rot` field. Bump `PROTOCOL_VERSION` (13 today, protocol.js:70) so a cached client reloads.

**The swap - what is possible, with evidence:**

| Option | Verdict | Evidence |
|--------|---------|----------|
| Reload the page onto the other world at a MODE | **Rejected** | `leave()` deletes the pilot's `rot.home` entry and cycle row; "a pilot who comes back is a newcomer" [VERIFIED: server/server.mjs:432]; MATCH-05 requires keeping slot, team and stats. The existing WELCOME reload is at join time, not mid-session. |
| Dispose the islands world and rebuild it later | **Rejected** | `Math.random` is replaced by a seeded stream at load (`src/debug/seed-random.js`, `window.__vpSeed`), so a late rebuild produces a different world than the manifest hashed; and no teardown code exists (registry arrays `bullets, bombs, ... groundUnits, airUnits, obstacles, markers, collectibles, baseMarkers, basesById, _fenceRegistry, _flagMeshes`, plus `islets`, terrain fields, fences, searchlights, civilians) [VERIFIED: src/entities/registry.js:3-8; grep for dispose/teardown in src/world and src/entities found none]. |
| **Keep the islands resident, park them, show the room** | **Recommended** | Preserves hash, unit ids and the manifest; reversible; layers are unused by the game today (grep of `src` found no `.layers` use). |

**Parking recipe (proposed, needs a spike to prove no leaks):**
1. After the last `worldReady` hook has run (hooks run in registration order - register this one last in `src/mp/index.js`, the same trick `startCoop` relies on [VERIFIED: src/mp/index.js:89-91]), take a **snapshot of the islands world**: the set of objects in the registries (`groundUnits, airUnits, enemies, collectibles, markers, obstacles, baseMarkers`), `_fenceRegistry` and `_flagMeshes` entries, `_searchlights`, and `scene.children` (the delta between "before `createAllUnits()`" and "after the hooks", plus the water plane and the TDM centre flag that `flag.js` builds at worldReady, flag.js:70).
2. `parkIslands()`: set every snapshot object (traverse) to **camera layer 1** and hide layer 1 from the camera; filter the snapshot items out of the registry arrays in place (so HUD, minimap, lock-on, collisions, `main.js` loops see none); hold the sky dome and fog (Pattern 8). Layers, not `.visible`, because game code flips `.visible` itself every frame (light-budget glow bulbs `v.glow.visible = lit`, label sprites, blink effects), which would leak island objects into the room.
3. `enterRoom()` lazily builds the room meshes on layer 0 (after `worldReady`, so no uuid draw can shift the seeded map), sets `setSolidWorld(solids)` for flight, projectiles and lock, applies the dusk lighting, and shows the room. `leaveRoom()` reverses it. `ctf.js` `reset()` (called on every mode change) compares `net.arena?.id` with the built arena and disposes / rebuilds poles and wall on a difference - this closes the deferred item exactly as its "Suggested fix" says [VERIFIED: deferred-items.md "The arena a rotation page draws is the first one it meets"].
4. Known leak list to cover with a test: TDM centre flag mesh, obstacle and radar blip (`flag.js:52,72`); `ctf.js` `heightAt(site.x, site.z)` for the pole base (`ctf.js:218`; use the arena flag `y`); minimap terrain bake and landmarks (`terrainMap.js`) and `radarBlips` for island bases; `threats.js` "PULL UP" test (`heightAt + 15`); `coop.js` unit sync; `updateBasePerimeters` / `updateCivilianCollisions` in `main.js`; the 4 pooled lights competing with the room's virtual lights (nearest four win, so the room wins by position).
5. A page opened on a pure bedroom room still builds the islands world first (the build runs at load, before any room is known). A later optimisation can skip it when `?map=` is in the link; not needed for v1.

**Fallback if the spike shows too many leaks:** ship the bedroom for pure CTF rooms first (no swap needed because the page can be built with the room), and make the rotation CTF step bedroom-capable in a follow-up plan. This keeps D-14 and part of D-15 and isolates the riskiest item.

### Pattern 7: Scale (answers Q7: D-01)

**Facts** (all derived from `src/config.js`, [VERIFIED: src/config.js:25 `export const maxSpeed = .8, minSpeed = .02;`, :27 `export const maxPitchRate = .025, maxRollRate = .035, maxYawRate = .030;`, :50 `MISSILE_FINAL_SPEED   = bulletSpeed * 2;     // 3.6`, :108 `collisionRadius: 10, wingHalfSpan: 14, wingRadius: 5,`] plus the model boxes above):
- Max speed `0.8` u/frame = **48 u/s**; islands flags 1300 apart = **27.1 s** straight.
- Human airframe 12 x 6.4 x 2.75 u (wingspan x length x height). Server bot (drawn x3): about 31.7 x 24.2 x 7.5 u; hit shape `RIVAL.collisionRadius 10`, wing reach `wingHalfSpan 14 + wingRadius 5 = 19` [VERIFIED: src/config.js:108, server/sim/roomSim.mjs:134].
- Turn radius = speed / rate: human pitch .025 -> **32 u**, yaw .030 -> **27 u**, mouse steering .022 -> **36 u**; bots (rateScale 0.5 / 0.62 / 0.75, speedScale .85 / .95 / 1) -> about **54 / 49 / 43 u**, and missiles (speed 2.6, turn .035) about **74 u**. So U-turns need 55-110 u of free width, and a missile cannot follow a tight route: ducking under a desk to shake one works.

**Proposal `[ASSUMED]`: 1 m of real room = 330 u.** The room is then **825 (x) x 1650 (z) x 825 (y) u** (2.5 x 5 x 2.5 m), floor at `y = -50` (= `groundLevel`), ceiling at `y = 775`. Bed against the south short wall, about 660 x 462 x 165 u, flag on the bedding at about (0, -594); desk against the north short wall, about 462 x 231 x 247 u top height, flag among keyboard and mouse at about (0, 700). **Flag distance about 1294 u = 27 s straight**, the same as islands, so Phase 4's pacing, artillery timing and bot numbers carry over (D-01). Routes through furniture lengthen the real flight by an estimated 10-25 %; tune the furniture so the median route time is about 28-32 s, measured with the bots, not by eye.

**Minimum gaps `[ASSUMED]`:** human 24 wide x 14 high; bot 44 x 26; routed passages 60 x 40 or more. Real gaps at this scale: under the bed (0.25 m) about 82 u; between chair star-base arms 60+; between chandelier arms 50+. Nothing thinner than 8 u as a hard primitive (Pattern 1).

**Consequences:**
- `ceilingLevel = 150` cannot hold a 825 u room; the vertical limit must be arena data (Pattern 3, 4). Any ceiling above about 200 needs it, so keeping real proportions costs nothing extra over a squat room.
- Camera `near 0.5 / far 4000` is fine (diagonal about 1850; ratio 8000 is safe for 24-bit depth) [VERIFIED: src/core/scene.js camera line]. **Fog:** `FogExp2` density 0.00085 gives `1 - exp(-(0.00085 * 1650)^2)` = 86 % haze at the far wall; indoors set density about 0.0002-0.0003 (about 22 % at 1650 u) or none.
- Flag geometry (pole 110, cloth 44 x 26, plinth radius 11, canopy radius 14, beacon 80) [VERIFIED: src/net/teamFlag.js:17, src/mp/ctf.js constants] fits a 825 u room; pickup cylinder radius 45 (islands) may be reduced indoors (discretion), e.g. 40.
- Plane readability: 12 u in a 1650 u room is 1/137 of its length. The chase camera sits 22 u behind and 8 above in "normal" [VERIFIED: src/player/camera.js:16], so the plane stays large on screen; the minimap range of 750 shows half the room, so the room needs its own floor-plan layer (Pitfall 15).
- **Camera boom:** shorten the chase camera with one `S.segment(plane -> desired camera)` per frame so it never sits inside a wall or desk.

### Pattern 8: Rendering budget, lights, mood (answers Q8: D-18, D-20, D-21)

**Facts:**
- One `WebGLRenderer({ antialias: true, powerPreference: 'low-power' })`, no `setPixelRatio` (default 1), no shadow maps anywhere (`grep castShadow|shadowMap` in `src` found nothing), no graphics-quality setting exists (settings list has none) [VERIFIED: src/core/scene.js, src/core/settings.js:17-33]. "Whether the quality setting thins it" has no setting to hang on: either add a tiny one or budget for the weakest phone and skip it.
- Lighting is fixed in count: ambient + hemisphere + one directional + a pool of `LIGHT_BUDGET = 4` real `PointLight`s lent to the nearest *virtual* lights; "never add or remove lights at runtime" [VERIFIED: src/effects/lightBudget.js:10-20, src/core/scene.js lighting comment]. Measured by the previous author: ~45 real point lights cost 26.8 vs 254 fps [VERIFIED: lightBudget.js header].
- `sky.js` owns ambient / hemi / sun / fog / background through `applyTimeOfDay`, re-applied on the `timeOfDay` setting [VERIFIED: src/world/sky.js:82-102 `applyTimeOfDay`, :104 `onSettingChange((key, value) => { if (key === 'timeOfDay') applyTimeOfDay(value); })`].

**Recommendations:**
- **Dusk (D-20):** add a `holdSky(preset)` in `sky.js` that ignores `applyTimeOfDay` and hides the dome while the room is shown (the closed room occludes it anyway); set ambient warm-dim, hemisphere warm sky / dark floor, the directional light as the window light from the bed side, fog density about 0.00025, background dark warm. **No real shadows**: fake with a few baked contact-shadow quads under furniture and an additive window-light patch on the bedding.
- **Window, monitor, RGB (D-20/21):** register 6-8 *virtual* lights (`createVirtualLight`) - window (warm), monitor (cool), keyboard / mouse / PC (animated hue), chandelier. The existing pool lends real lights to the nearest four, with a fade band. Scale the glow bulb: the default sphere radius is 0.9 u (`glowGeo`), invisible at room scale.
- **RGB without real lights:** keyboard as one small `ShaderMaterial` / patched material with a radial hue ripple from a centre and a time uniform (zero CPU per key); mouse and PC breathe via a single uniform colour. RGB is decoration, not synced.
- **Geometry:** build furniture from the same primitive list, merged by colour into a few vertex-coloured meshes with `bake()` (the project's own kit already makes "ONE geometry with per-part vertex colours" [VERIFIED: src/core/meshkit.js header]); `MeshLambertMaterial` for static furniture (cheaper than the kit's `MeshStandardMaterial`), posters as small canvas-texture planes (about 6 draws), bedding as one displaced grid, chandelier + trinkets merged, fan blades one rotating mesh. Target `[ASSUMED]`: under 60 draw calls and under 40 k triangles for the whole room; no phone was measured, so verify with `npm run bench` and a real phone before the look wave closes.
- **Toy finish (D-18):** the planes share a handful of kit materials (`planeMaterial` in plane.js, `paintMaterial` / `bandMats` in paint.js, `aceMats` in rival.js), all `MeshStandardMaterial` [VERIFIED: src/player/plane.js:10, src/player/paint.js:127,136, src/entities/rival.js:383]. On `enterRoom()` lower roughness (about 0.3), set metalness 0 and assign one shared small environment map made once from a dusk gradient; on `leaveRoom()` restore. Career paints, decals and titles are untouched because only material parameters change.
- **Toy effects (D-19):** `spawnPlaneDebris` exists for the player only (six boxes, removed at `groundLevel + 1`) [VERIFIED: src/effects/effects.js:211-238]; add a toy variant with a bounce against `S.floorAt` and a smaller, shorter `createExplosion` size. **Scorch (D-09):** a pool of about 24 dark quads placed on `S.floorAt` surfaces with a 20-30 s fade, oriented flat (bombs and napalm land on tops; a side face needs the contact normal).

### Anti-Patterns to Avoid
- **Putting furniture into `heightAt`.** The brain, `botDirector` and the flag code read `heightAt` as "the ground"; furniture tops would lift every bot over the desk and forbid the under-desk passage (Pitfall 2).
- **A page reload to change worlds in a rotation room.** It costs the pilot its team and cycle row.
- **Editing `ace.js` unconditionally.** Every new branch must be dead when `world.volume` is absent; re-run `aceTrace` after each edit.
- **Rebuilding the islands world.** The seeded stream makes the rebuild differ from the hashed manifest.
- **Reading `performance` or importing `src/net` from `src/sim`.** Lint-banned and breaks the server.
- **One mirrored layout.** D-03 says tuned to match, not mirrored; test by capture rate.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Merging many parts into a few draw calls with colours | A new mesh merger | `bake()` / `part()` in `src/core/meshkit.js` | Already used for every model; per-part boxes kept |
| Lights that follow the player | New real lights | `createVirtualLight` + the 4-light pool in `src/effects/lightBudget.js` | Shader light count must never change |
| Hash for version skew | A new hash | `fnv1a32` from `src/net/hash.js` (or its 6 lines) | Same helper family as the manifest |
| Server pose validation | A new check path | Extend `acceptState` where the wall kill already is (server.mjs:476) | Keeps the "only an accepted pose is zoned" property (T-04-08) |
| Role / lane logic for routes | A second bot AI | The objective layer in `roles.mjs` writing `ai.rally` / `ai.waypoint` | Phase 4 proved this seam; the brain stays shared |
| Room-state machine / flags | New flag rules | `createFlags` with a `heightAt(x, z, y)` argument and a landing hook | Phase 4's engine and its tests carry over |
| Deterministic randomness for clutter placement | `Math.random` | A local `mulberry32` from `src/sim/rng.js` | Seeded `?seed=` streams must not shift |
| Map rule validation | Ad-hoc string checks | `Object.hasOwn(MAPS, v)` in `cleanRules` | The project idiom for every untrusted id |

**Key insight:** every consumer already has a place where it asks "where is the ground?" or "is this inside the arena?". The work is giving those places one richer answer, not writing a second game.

## Common Pitfalls

### Pitfall 1: The brain's arrival radii swallow the passages
**What goes wrong:** a bot routed through a 60 u gap never aims at it: `ai.rally` is dropped at 250, the patrol waypoint at 200.
**Why:** `RIVAL.rallyRadius 250` (config.js:118), literal 200 (ace.js:480).
**How to avoid:** the layer owns arrival (about 20 u) and re-sets the rally each think; never rely on the brain's radii for nodes closer than 250.
**Warning signs:** bots circling one node; `lanes flown` ratio collapsing in the bedroom `ctf-balance`.

### Pitfall 2: Furniture in `heightAt` forbids under-furniture flight
**What goes wrong:** `applySafety` pulls a bot up when `y < heightAt + 45`; under the desk it flies into the underside.
**How to avoid:** authored `heightAt` is the floor; furniture only through `volume.avoid` and crash tests; `volume.groundMargin` about 18.

### Pitfall 3: `ceilingLevel` clamps bots at y = 148
**What goes wrong:** the upper 80 % of the room is unreachable for bots and `aceMissile` calls anything above 150 "out".
**How to avoid:** `volume.ceiling` / `world.ceiling`; arena `ceiling` for `VALIDATION.maxY`, `roles.mjs roof`, `flight.js`.

### Pitfall 4: A byte-for-byte `aceTrace` is easy to break
**What goes wrong:** one unconditional change, one extra rng draw, one reordered statement changes the golden trace.
**How to avoid:** hooks gated on the optional member; run `BROWSER_PATH=... node tests/browser-probes.mjs aceTrace` (29 s here, PASS) after every edit to `src/sim/ace.js` / `aceMissile.js`; executors for those plans use `opus` per CLAUDE.md.

### Pitfall 5: `keepOutSites` returns NaN radii for an authored arena
**What goes wrong:** no base can be placed on the (hidden) islands world; `populate.js` rejects every candidate and logs "no valid position".
**How to avoid:** `authored` arenas return `[]` (Pattern 3).

### Pitfall 6: A hash reset throws away the authored world
**What goes wrong:** `reconsiderWorld` calls `w.reset(top)` when most clients report another hash; for an authored world that empties solids and bots.
**How to avoid:** authored worlds are never reset; clients on authored rooms do not report `WORLD_HASH`; add a server-side `if (w.authored) return`.

### Pitfall 7: The join-time seed reload on an authored-only room
**What goes wrong:** every joiner of a bedroom room reloads onto the room creator's islands seed for a world it will never see.
**How to avoid:** skip the `m.seed !== window.__vpSeed` reload when the arena is authored and the mode is not rotation.

### Pitfall 8: Building three.js objects too early
**What goes wrong:** any `new THREE.Mesh` before the islands world draws `Math.random` for its uuid and shifts the seeded map and its hash.
**How to avoid:** all room objects are created lazily in `enterRoom()` after `worldReady`; the data module and engine are plain numbers; clutter placement uses `mulberry32`.

### Pitfall 9: Test churn from a global default
**What goes wrong:** making Bedroom the default map for every CTF room flips about 200 CTF assertions that expect `islands`.
**How to avoid:** default only the `lobby` room; tests keep creating `flags` / `probe` rooms on islands; add bedroom tests with an explicit rule.

### Pitfall 10: `playMatch` is islands-shaped
**What goes wrong:** `tests/ctf-balance.mjs` hardcodes `hillyWorld()`, `arena.routes.attack.lanes` lane-node tracking and `ARENAS.islands`.
**How to avoid:** add `world` and `map` options; track path nodes when `routes.paths` exists; keep the islands output byte-identical (Test Strategy).

### Pitfall 11: Desync between client and server data
**What goes wrong:** Pages serves old JS while the Pi serves new collisions (or the reverse); bots hit furniture the client does not draw.
**How to avoid:** `arena.hash` in `WELCOME` compared with the client's module hash; message and stop on mismatch.

### Pitfall 12: Passages sized for the human, not the bot
**What goes wrong:** a 30 u gap that a 12 u plane clears but a 31 u bot cannot; bots die in it every time.
**How to avoid:** authoring test: every routed passage clears the bot contact shape with margin (Pattern 4, 7).

### Pitfall 13: Phone readability and weight
**What goes wrong:** planes tiny, overdraw from fog and glows, too many draws.
**How to avoid:** the budget in Pattern 8; check with a real phone; keep the Phase 999.3 backlog item (phone ergonomics in the tight CTF arena) in mind when judging the human UAT.

### Pitfall 14: Building on unplaytested CTF
**What goes wrong:** Phase 4's 12 human UAT checks are still pending (CONTEXT domain note); a flag-engine change here may mask or cause a Phase 4 defect.
**How to avoid:** keep `flags.mjs` changes additive (third `heightAt` argument, landing hook gated on `arena.landing`); the islands `ctf-balance` numbers must not move.

### Pitfall 15: Minimap and HUD still show islands
**What goes wrong:** the minimap bakes and draws the islands terrain; `PULL UP` triggers off `heightAt`; the radar lists the TDM flag.
**How to avoid:** include a "floor plan" minimap layer and a solids-based proximity warning in the client plan; they are in the leak list.

## Code Examples

### 1. Authored data constructors and one room (proposed shape, numbers are `[ASSUMED]`)
```js
// src/sim/bedroom.js - plain numbers only
const hard = 2, soft = 1;
const box = (id, min, max, m = hard) => ({ k: 'box', id, min, max, m });
const cyl = (id, c, r, y0, y1, m = hard) => ({ k: 'cyl', id, c, r, y0, y1, m });
export const BEDROOM = {
    id: 'bedroom',
    room: { min: [-412.5, -50, -825], max: [412.5, 775, 825] },       // inner faces; floor = groundLevel
    fan: { c: [0, 700, 0], hub: 14, tip: 165, blades: 4, width: 14, thick: 6, periodMs: 9000, phase: 0 },
    solids: [
        box('bed.base', [-412, -50, -825], [248, 32, -363]),            // 82 u clear under the frame needs legs; legs are separate boxes
        box('bed.mattress', [-412, 32, -825], [248, 115, -363], soft),
        cyl('chair.col', [60, 380], 12, -20, 115),
        // ...
    ],
};
```

### 2. Engine skeleton: grid broadphase, no allocation, time as an argument
```js
// src/sim/solids.js
export function createSolids(def) {
    const grid = buildGrid(def.solids, 64);                    // cell -> [primitive index]
    const out0 = { kind: 0, id: '', nx: 0, ny: 0, nz: 0, depth: 0 };
    function hit(x, y, z, r, tMs, out = out0) {
        const R = def.room;                                    // inside-out box = the walls, floor, ceiling
        if (x < R.min[0] + r || x > R.max[0] - r || y < R.min[1] + r || y > R.max[1] - r || z < R.min[2] + r || z > R.max[2] - r) return mark(out, 2, 'room');
        for (const i of cell(grid, x, z)) { const k = primitiveHit(def.solids[i], x, y, z, r, out); if (k) return k; }
        return def.fan && fanHit(def.fan, x, y, z, r, tMs) ? mark(out, 2, 'fan') : 0;
    }
    return { hit, segment, floorAt, fanAngle: tMs => fanAngle(tMs, def.fan) };
}
```

### 3. The optional hook in the shared brain (single-player never sets `volume`)
```js
// src/sim/ace.js applySafety - the only shape of change allowed
const vol = world.volume;                                                         // undefined in single-player and TDM
const gm = vol?.groundMargin ?? RIVAL.groundMargin, cm = vol?.ceilingMargin ?? RIVAL.ceilingMargin;
const roof = (vol?.ceiling ?? ceilingLevel) - cm;
// ... existing floor/roof logic unchanged ...
vol?.avoid(p, _tmp, ahead, des);                                                   // bend away from solids; after the floor logic, before des.normalize()
```
Same pattern as the existing `if (world.arena && world.arena.outsideSoft(p))` line [VERIFIED: src/sim/ace.js:282].

### 4. Arena row and edge semantics (proposed)
```js
// src/net/arena.js
bedroom: {
    id: 'bedroom', authored: true, solid: true,
    flags: [{ x: 0, z: -594, y: 115 }, { x: 0, z: 700, y: 197 }],         // bed (Red), desk (Blue); y = surface the pole stands on
    bounds: { x: 412, z: 825 }, caution: 0, softInset: 40,                // zoneOf: 'safe' inside, 'out' outside; bots turn back 40 u from the wall
    floor: groundLevel, ceiling: 775,
    starts: { back: 90, abreast: 30, y: -10 }, respawn: { radius: 70, dy: 30, yaw: 0.4 },
    pickup: { r: 40, above: 40 },
    routes: { attack: { lanes: [120, 160], commitR: 160 }, defend: { radius: 130, leash: 300 }, hunt: { center: { x: 0, z: 0 }, radius: 140 },
              paths: [/* node chains, passage legs, gates */] },            // islands keys kept so roles.mjs runs unchanged
    passages: [/* { id, volume, exits: [[x,y,z],[x,y,z]], routed } */],
    landings: [/* { x, z, r, y, approach: [[x,y,z], ...] } */],
}
```

### 5. Flag fall and landing (additive to `release()`, flags.mjs:84-97)
```js
// today: floor = r2(Math.max(heightAt(x, z), waterLevel) + 1)
const spot = arena.landings ? nearestLanding(arena, x, z, y, SLIDE_MAX) : null;
if (arena.landings && !spot) { toHome(f); return { type: 'return', team: f.team, by: null, reason: 'outside' }; } // no marked spot in reach: home (D-12)
const [px, pz] = spot ? [spot.x, spot.z] : [x, z];                                  // slid to the nearest marked spot: p0 moves, the fall stays straight down
const floor = r2(heightAt(px, pz, y) + 1);                                          // islands: third argument ignored; bedroom: highest surface <= y
```
The straight-down fall from every landing spot must be clear of solids; an authoring test drops a flag from sample heights above every spot and checks it lands on `spot.y`.

### 6. Enter and leave the room on the client (layers, not visibility)
```js
// src/world/bedroom/index.js (browser)
export function enterRoom() {
    build();                                  // lazily, after worldReady: meshes from BEDROOM.solids, fan, props, virtual lights
    for (const o of islandsSnapshot.objects) o.traverse(n => n.layers.set(1));     // parked layer
    camera.layers.disable(1); camera.layers.enable(0);
    parkRegistries();                         // filter the snapshot items out of groundUnits, airUnits, obstacles, ... in place
    holdSky(DUSK); setSolidWorld(solids);
}
export function leaveRoom() { /* reverse: unpark registries, camera.layers.enable(1), setSolidWorld(null), releaseSky() */ }
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| World = ground height field + one ceiling | Height field for islands, authored solids for the room | This phase | A second kind of arena, chosen by `rules.map` |
| Server world = a manifest uploaded by a client | Authored arena: server imports the shared data; manifest only for seeded worlds | This phase | No upload, no `WORLD_NEED`; content hash for skew |
| Arena edge = bounds + caution band + hologram | `solid` arena: the room shell is the edge | This phase | `caution: 0`, `solid`, `softInset` |
| A rotation page keeps one world for its life | Page parks / shows worlds per step | This phase | Closes the Phase 4 deferred item |

**Deprecated/outdated:** `.planning/codebase/*.md` is stale for anything Phase 4 touched (58 files changed since it was mapped, per the orchestrator); nothing here relies on it. `package.json` still says "r128" in its description; the code and CLAUDE.md say r164.

## Verbatim Values Relied On

Every discrete in-repo value this research leans on, quoted from the file as read this session (so the tags above are checkable).

| Where | Verbatim |
|-------|----------|
| src/net/arena.js:44-54 | `islands: { id: 'islands', flags: [{ x: 0, z: -650 }, { x: 0, z: 650 }], starts: { back: 120, abreast: 40, y: groundLevel + 95 }, respawn: { radius: 200, dy: 20, yaw: 0.4 }, bounds: { x: 800, z: 1000 }, caution: 150, pickup: { r: 45, above: 40 }, keepOut: 400, routes: { attack: { lanes: [400, 500], commitR: 300 }, defend: { radius: 250, leash: 600 }, hunt: { center: { x: 0, z: 0 }, radius: 250 } },` |
| src/net/arena.js:94-96 | `const ax = Math.abs(x), az = Math.abs(z), { bounds, caution } = arena;` / `if (ax <= bounds.x - caution && az <= bounds.z - caution) return 'safe';` / `return ax <= bounds.x && az <= bounds.z ? 'caution' : 'out';` |
| src/net/arena.js:65-66 | `export function keepOutSites(arena) { return arena ? arena.flags.map(f => ({ x: f.x, z: f.z, r: arena.keepOut })) : [];` |
| src/net/arena.js:116-117 | `const half = arena.caution * 0.5; return Math.abs(x) > arena.bounds.x - half \|\| Math.abs(z) > arena.bounds.z - half;` |
| src/config.js:5-6 | `export const groundLevel          = -50;` / `export const ceilingLevel         = 150;` |
| src/config.js:118 | `rallyRadius: 250,` |
| src/config.js:140 | `groundMargin: 45, ceilingMargin: 20, boundaryFrac: 0.85,` |
| src/sim/ace.js:145 | `if (ai.rally && Math.hypot(pos.x - ai.rally.x, pos.z - ai.rally.z) < RIVAL.rallyRadius) ai.rally = null;` |
| src/sim/ace.js:200 | `if (pos.y > ceilingLevel - 2) pos.y = ceilingLevel - 2; // the same altitude limit as the player` |
| src/sim/ace.js:201 | `if (pos.y < world.heightAt(pos.x, pos.z) + 1.5 \|\| Math.abs(pos.x) > MAP_BOUNDARY \|\| Math.abs(pos.z) > MAP_BOUNDARY) {` |
| src/sim/ace.js:280-282 | `const lim = MAP_BOUNDARY * RIVAL.boundaryFrac;` ... `if (world.arena && world.arena.outsideSoft(p)) des.lerp(world.arena.inward(p, _tmp2), 0.6);` |
| src/sim/ace.js:480 | `if (!ai.waypoint \|\| ai.waypoint.distanceToSquared(pos) < 200 ** 2) {` |
| src/sim/aceMissile.js:48 | `const out = m.life <= 0 \|\| p.y < groundLevel \|\| p.y > ceilingLevel \|\| Math.abs(p.x) > MAP_BOUNDARY \|\| Math.abs(p.z) > MAP_BOUNDARY;` |
| server/sim/combat.mjs:273 | `let spent = b.life <= 0 \|\| p.y < groundLevel \|\| Math.abs(p.x) > MAP_BOUNDARY \|\| Math.abs(p.z) > MAP_BOUNDARY;` |
| src/player/flight.js:107-108 | `if (plane.position.y > ceilingLevel - 2) { plane.position.y = ceilingLevel - 2; state.pitchRate = Math.max(state.pitchRate, 0.006); }` / `if (plane.position.y < heightAt(plane.position.x, plane.position.z) + 1.5 \|\| Math.abs(plane.position.x) > MAP_BOUNDARY \|\| Math.abs(plane.position.z) > MAP_BOUNDARY) triggerGameOver();` |
| src/net/protocol.js:70 | `export const PROTOCOL_VERSION = 13;` |
| src/net/protocol.js:95-96 | `ctf:   { label: 'Capture the flag', pvp: true, enemies: true, hostAuthority: true, teams: true, serverBots: true, match: 'teams', levelCap: 3, objective: 'ctf', killScore: false, arena: 'islands', defaults: { scoreLimit: 3, timeLimitMs: 600000 }, bounds: { scoreMax: 10 } },` |
| src/net/protocol.js:101-102 | `rotation: { label: 'Rotation', pvp: true, enemies: true, hostAuthority: true, teams: true, serverBots: true, match: 'teams', levelCap: 3, rotation: true, arena: 'islands' },` |
| src/net/protocol.js:119-126 | `export const VALIDATION = Object.freeze({ maxUnitsPerSec: maxSpeed * 1.8 * 60, slack: 1.25, jitterUnits: 15, boundsMargin: 20, strikes: 3, minX: -MAP_BOUNDARY, maxX: MAP_BOUNDARY, minY: groundLevel, maxY: ceilingLevel,` |
| src/net/rotation.js:40 | `const STEP_FIELDS = Object.freeze({ tdm: ['sl', 'tl', 'ts', 'mh'], ctf: ['sl', 'tl', 'ts', 'mh'], coop: ['wv', 'lw', 'df', 'ts', 'mh'] });` |
| src/game/simulation.js:18 | `export const MAX_SIM_STEP = 1; // one 60 fps frame` |
| server/server.mjs:432 | `if (room.rot) { room.rot.home.delete(c.id); delete room.rot.cycle.rows[\`p${c.id}\`]; } // a rotation room: its Red / Blue and its cycle row go with it (a pilot who comes back is a newcomer)` |
| server/server.mjs:477 | `if (arena && zoneOf(arena, c.p[0], c.p[2]) === 'out') downPlayer(c, {}, null, { wall: true }); // D-05: the wall is instant death` |
| server/server.mjs:1751 | `const snap = { tick: room.tick, time: now, players };` (with `const now = Date.now();` at :1729) |
| server/sim/flags.mjs:91-92 | `if (zoneOf(arena, x, z) !== 'safe') { toHome(f); return { type: 'return', team: f.team, by: null, reason: 'outside' }; }` / `const floor = r2(Math.max(heightAt(x, z), waterLevel) + 1), top = Math.max(y, floor);` |
| server/sim/roomSim.mjs:533 | `if (arena && bot.alive && zoneOf(arena, pos.x, pos.z) === 'out') {` |
| src/effects/lightBudget.js:14 | `export const LIGHT_BUDGET = 4;` |
| eslint.config.js:40 | `'no-restricted-globals': ['error', 'document', 'window', 'localStorage', 'navigator', 'THREE', 'performance'],` |

## Assumptions Log

> Claims tagged `[ASSUMED]` in this research. The planner and discuss-phase should confirm those that become locked decisions.

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | 1 m = 330 u; room 825 x 1650 x 825; flags about 1294 apart | Pattern 7 | If the owner wants a smaller room, flags come closer than 25-30 s and Phase 4 pacing no longer carries over; a taller room than 200 u needs the ceiling plumbing regardless |
| A2 | Plane contact point sets (human centre r3 + tips r2; bot centre r5 + tips r3) and minimum gaps (24x14, 44x26, routed 60x40) | Pattern 1, 7 | Too tight: unfair crashes; too loose: the tight gaps stop being tight |
| A3 | A Pi 5 is 3-5x slower than this M4 on the solid queries (under 1 % of a core per room) | Pattern 1 | Capacity table needs a measured Pi number; run `sim-bench` with a bedroom variant on the Pi |
| A4 | Parking the resident islands world with camera layers and filtered registries has no unfixable leaks | Pattern 6 | If it does, fall back to bedroom for pure CTF rooms first and rotation later; a reload is not an option (MATCH-05) |
| A5 | Routes + brain `avoid` + `blocked` give "bots never crash on their own" at an acceptable rate and at least 0.8 captures / match | Pattern 4 | Bot spike fails: reduce routed passages, keep human-only gaps, widen open lanes |
| A6 | Fan: 4 blades, 14 u wide, one turn per 9 s, 6 u thick, blade plane 100+ u under the ceiling | Pattern 5 | Bots die to the fan too often, or it is trivial for humans; tune with the pass-window formula |
| A7 | Env-mapped standard material for the toy finish and under 60 draws / 40 k triangles is fine on phones | Pattern 8 | A weak phone drops frames; add a quality switch or thin the clutter |
| A8 | `rules.map` as a whitelisted id; bedroom default only for the `lobby` room; rotation default stays islands | Pattern 6 | Owner may want the rotation CTF step on the bedroom by default; one data change plus test updates |
| A9 | No collectibles / medkits in the bedroom | Pattern 2 | A hurt player has no heal; if wanted, add authored pickups to the authored world |
| A10 | Protocol bump to 14 | Pattern 6 | None if bumped; a stale cached client otherwise misreads `WELCOME.arena` |
| A11 | Hard-solid re-check on the server with radius minus 2 never false-positives against honest clients | Pattern 1 | A rare unfair server kill; the fallback is to drop the server re-check (client stays authoritative) |
| A12 | Exit criteria numbers for the bot spike (0.8 captures, 10 / 16, team balance within 25 %) | Pattern 4 | Re-baseline after the first spike run |

## Open Questions (RESOLVED)

Every item below was settled in `08-CONTEXT.md` (2026-10-11) or assigned to Phase 8.1 by the three-part split (D-22); the resolution follows each item.

1. **Reload versus swap at rotation steps.**
   - What we know: a reload loses the pilot's team and cycle row (server.mjs:432), violating MATCH-05; a rebuild is impossible (seeded Math.random); park / show is feasible but unproven.
   - What's unclear: the leak surface of parking (Pattern 6, list).
   - Recommendation: do the park spike as the first plan of the client half; keep "pure CTF first, rotation later" as the fallback. Confirm with the owner that an in-page swap is required for rotation (D-15 says so).
   - RESOLVED: D-15 requires the in-page swap; it is Phase 8.1's work (CONTEXT.md "Phase 8.1 (next)"). Phase 8 ships the server half (worldOf per rotation step, Plan 06) that the swap consumes.
2. **Room scale.** Recommendation A1 (330 u/m). Alternative: a smaller room with a longer weaving route. Needs the owner's nod because it fixes furniture size and the ceiling plumbing.
   - RESOLVED: CONTEXT.md "Claude's Discretion" accepts 330 u/m as the starting point, tuned by the bot-vs-bot balance run (Plans 01, 03).
3. **Rotation default.** Should the default rotation's CTF step (and the `rotation:lobby` room) use the bedroom? Recommended no for v1 (keeps about 200 islands assertions); one data change later.
   - RESOLVED: D-24 — the always-open rotation room keeps its CTF step on the islands; a creator-built rotation may pick the bedroom per CTF step (Plan 05's rot field).
4. **Medkits indoors?** Recommended none in v1; confirm.
   - RESOLVED: CONTEXT.md "Claude's Discretion" — no medkits or other pickups indoors in this version.
5. **Fan crossing.** A ceiling fan's disc is horizontal, so "flying through the fan" means climbing or diving through it. Is a bot route through the disc wanted at all (D-11 says yes), and is a vertical crossing acceptable for bots (turn radius 43-54 u makes it a tight loop)? Recommended: author it as a route with a hold gate, expect some losses, and keep the 100+ u gap above the blades as the safe alternative.
   - RESOLVED: D-23 — one bot route through the blades with a wait-for-the-gap gate, the open space above the fan as the normal route, a few losses accepted (Plan 03).
6. **Phase split** (see "Phase size and recommended split").
   - RESOLVED: D-22 — three phases 8 / 8.1 / 8.2, agreed with the owner on 2026-10-11; ROADMAP carries 08.1 and 08.2.
7. **A page opened on a bedroom room still builds the islands world first.** Acceptable for v1 (load time and memory)? A later `?map=` shortcut can skip it.
   - RESOLVED for this phase: a client concern of Phase 8.1 (the in-page world swap); Phase 8 renders nothing. Carry into 08.1's context.
8. **Soft numbers** (HP cost, bounce, which objects are soft: bedding, curtain, plush, beanbag) and scorch fade: pick starting values in the plan, tune at UAT.
   - RESOLVED: CONTEXT.md "Claude's Discretion" (soft-surface HP cost and bounce, which soft objects exist) — Plan 02 sets SOFT_HP 8, SOFT_CD 30 frames, SOFT_SLOW 0.6; Plan 01's data makes the mattress, the curtain and a plush toy soft; scorch fade is Phase 8.2's (D-09, informational).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Server, all non-browser tests | yes | v24.14.1 | none needed |
| Google Chrome | Browser suites | yes | `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` (set `BROWSER_PATH`) | Playwright Chromium via `npx playwright-core install chromium` |
| ESLint | Quality gate | yes | clean run 1.9 s | none |
| playwright-core | `test:browser`, `test:mp-browser`, `balance` | yes | `aceTrace` probe ran PASS in 29 s | none |
| A real phone / Raspberry Pi 5 | Performance proof (A3, A7) | not checked | - | Run `sim-bench` and `bench` on a Pi and a phone before closing the phase; headless numbers here are from an Apple M4 |

**Missing dependencies with no fallback:** none for planning. The phone and Pi measurements are human steps.

## Test Strategy and Commands

`workflow.nyquist_validation` is `false` in `.planning/config.json`, so the formal Validation Architecture section is omitted; this is the test map the orchestrator asked for (Q9). Browser suites are CPU-sensitive: **run one at a time**, with `BROWSER_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"` (this machine; Windows paths in older plans do not apply).

### Existing baselines (run this session on the unmodified tree)
| Suite | Command | Result / time |
|-------|---------|---------------|
| Lint | `npm run lint` | clean, about 2 s |
| Shared sim headless (incl. `src/sim` lint boundary) | `node tests/sim-headless.mjs` | all PASS, 0.3 s |
| Golden ace trace | `BROWSER_PATH=... node tests/browser-probes.mjs aceTrace` | PASS `{"samples":{"easy":181,"normal":181,"hard":181}}`, 29 s |
| MP sim (roles, flags, waves, rotation cleaners) | `node tests/mp-sim.mjs` | all PASS, 4.4 s |
| MP server (sockets, no browser) | `node tests/mp-server.mjs` | "all passed", 57 s |
| Sim CPU | `node tests/sim-bench.mjs` | 10.8 µs / room-step, 1.35 µs / bot-step on an M4 |
| **Islands CTF balance (regression gate)** | `node tests/ctf-balance.mjs --seeds 1..16 --seconds 300` | **1.19 captures / match, 11 / 16 matches with a capture, median first capture 115.2 s**; `--json` md5 `ab2bf8692043c9727a8da49a368eb828` (deterministic on two runs). After this phase the islands run must be unchanged. |
| MP browser, SP browser | `node tests/mp-browser.mjs`, `node tests/browser-probes.mjs` | not run (long, CPU-bound); run one at a time |

### Phase behaviors to tests
| Behavior | Test type | Command | File exists? |
|----------|-----------|---------|--------------|
| Engine: grid queries equal brute force on random points and segments; thin-primitive minimum; fan blade test | unit | `node tests/solids.mjs` (or in `sim-headless`) | no - Wave 0 |
| Authoring invariants: no hard primitive thinner than 8 u; flags stand on surfaces; every landing spot drops straight to `spot.y` from sample heights; starts / respawn disks in open air | unit | same | no - Wave 0 |
| Reachability: a 12 u flood fill from team starts reaches every routed node with bot clearance, every landing approach, every passage exit | unit | same | no - Wave 0 |
| Fan: `fanAngle` equal on server and client given the same epoch; pass-window formula holds for the shipped numbers | unit | same | no - Wave 0 |
| `src/sim` stays DOM-free with the new modules | lint boundary | `node tests/sim-headless.mjs` (`simLintClean`) | yes (covers new files automatically) |
| Golden `aceTrace` unchanged after each `ace.js` / `aceMissile.js` edit | probe | `BROWSER_PATH=... node tests/browser-probes.mjs aceTrace` | yes |
| Bot-vs-bot in the bedroom: captures, team balance (D-03), crash causes, bots never in a hard solid for more than N frames | headless match | `node tests/ctf-balance.mjs --map bedroom --seeds 1..16 --seconds 300` | needs `--map` and a `world` option on `playMatch` |
| Bots follow routes, hold for the fan, split at exits (D-10, D-11, D-13) | headless | `tests/mp-sim.mjs` new checks over `bedroomWorld()` | no - Wave 0 |
| Server: `rules.map` cleaned and whitelisted; `WELCOME.arena` is the small descriptor with a hash; an authored room is `ready` with no `WORLD_NEED`; a pose inside the desk downs the human; a rotation room builds its sim over the authored world in the CTF step and over the manifest in others | socket | `node tests/mp-server.mjs` | extend |
| Client: Create-room Map field, rotation builder, default lobby on bedroom, swap in a rotation room keeps team and cycle row (MATCH-05), park leaves no island object in the registries or on layer 0 | browser | `BROWSER_PATH=... node tests/mp-browser.mjs` | extend |
| Debug flag loads the bedroom with no `src/mp` / `src/net` fetch (extend the `spNoMp` probe), no bots, no match | browser probe | `node tests/browser-probes.mjs spNoMp` | extend |
| Sim cost with solids; room-scene draw calls and triangles | bench | `node tests/sim-bench.mjs` (+ `bedroomWorld` variant), `npm run bench` | extend |

### Sampling rate
- **Per task commit:** `npm run lint` and `node tests/sim-headless.mjs` (2.5 s); the `aceTrace` probe after any `src/sim/ace.js` / `aceMissile.js` edit.
- **Per wave merge:** `npm run test:sim && npm run test:mp` (about 65 s), the islands `ctf-balance` unchanged, the bedroom `ctf-balance` report.
- **Phase gate:** the above plus `test:browser` and `test:mp-browser` (one at a time), `aceTrace`, then the human UAT (`human_verify_mode: end-of-phase`).

### Wave 0 gaps
- [ ] `tests/solids.mjs` - engine, invariants, reachability, fan
- [ ] `tests/helpers/world.mjs` - `bedroomWorld()` RoomWorld stand-in over the real data
- [ ] `tests/ctf-balance.mjs` - `--map` and `world` options; path-node tracking when `routes.paths` exists
- [ ] Framework install: none

## Security Domain

`security_enforcement` is enabled (absent / true), ASVS level 1.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V2 Authentication | no | no accounts (project constraint) |
| V3 Session Management | no | rooms have no sessions beyond the socket |
| V4 Access Control | yes | Server stays authoritative: map chosen only by the room creator's HELLO and cleaned; wall / solid pose re-check in `acceptState`; bot hits decided on the server |
| V5 Input Validation | yes | `rules.map` through `Object.hasOwn(MAPS, v)`; the `rot` map field through the existing numeric clamp; `WELCOME.arena` and `MODE.arena` are server-composed; the client treats any arena object as untrusted (`cleanArena`, hash check, unknown id => stop) |
| V6 Cryptography | no | the content hash is a consistency check between honest builds, not a security measure (as the manifest hash) |

### Known Threat Patterns for this stack
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Client sends a crafted `map` or `rot` map index | Tampering | Whitelist + clamp in `cleanRules` / `cleanRotation`; unknown value => the mode's default |
| Client reports poses inside furniture or through walls | Tampering | `acceptState` speed and bounds checks, then wall and hard-solid re-check at radius minus 2 (T-04-08 pattern) |
| Client claims a `BOT_HIT` through furniture | Tampering | Optional LOS check in `playerHit` (`S.segment(shooter, p)` shrunk at both ends); damage caps and budgets stay |
| Version skew makes client and server disagree on collisions | Repudiation / integrity | `arena.hash` in `WELCOME`, protocol 14 |
| Pathological query cost (a flood of bullets / long segments) | Denial of service | Existing caps (bots' bullets in flight, `MAX_MISSILES 40`, `MAX_GHOSTS 40`, `maxMsgPerSec 60`); segment queries bounded by the room size; no client-supplied geometry ever reaches the engine |
| Poster / label text injected into the DOM | XSS | Posters are canvas drawings of fixed made-up names; no user string; keep `textContent` for any HUD text |
| Prototype keys in rule objects | Tampering | `Object.hasOwn`, as the rest of `protocol.js` |

## Sources

### Primary (HIGH confidence) - read or run in this session
- `/Users/kronk/VibePilot/.planning/phases/08-bedroom-ctf-map/08-CONTEXT.md`, `.planning/REQUIREMENTS.md`, `.planning/STATE.md`, `.planning/config.json`, `.claude/CLAUDE.md`
- Phase 4: `04-RESEARCH.md` (arena numbers, bot prototype, trap list), `deferred-items.md` ("The arena a rotation page draws is the first one it meets")
- Shared sim: `src/sim/ace.js`, `aceMissile.js`, `combatRules.js`, `heightField.js`; `src/config.js`
- Arena and protocol: `src/net/arena.js`, `protocol.js`, `rotation.js`, `net.js`, `hash.js`, `teamFlag.js`
- Server: `server/server.mjs`, `server/world.mjs`, `server/sim/roomSim.mjs`, `combat.mjs`, `flags.mjs`, `roles.mjs`, `botDirector.mjs`, `airframe.mjs`
- Client: `src/main.js`, `src/core/scene.js`, `src/core/meshkit.js`, `src/core/settings.js`, `src/player/flight.js`, `plane.js`, `paint.js`, `src/combat/projectiles.js`, `collision.js`, `weapons.js`, `src/entities/contract.js`, `registry.js`, `src/world/world.js`, `populate.js`, `sky.js`, `src/effects/lightBudget.js`, `effects.js`, `src/mp/index.js`, `ctf.js`, `flag.js`, `bots.js`, `rooms.js`, `worldManifest.js`, `modeState.js`, `src/ui/terrainMap.js`, `src/game/simulation.js`
- Tests: `tests/ctf-balance.mjs`, `tests/helpers/world.mjs`, `tests/sim-headless.mjs`, `tests/mp-browser.mjs` (header and CTF lines); `eslint.config.js`, `package.json`
- Commands run: `node tests/ctf-balance.mjs` (4 and 16 seeds), `node tests/sim-headless.mjs`, `node tests/sim-bench.mjs`, `node tests/mp-sim.mjs`, `node tests/mp-server.mjs`, `npm run lint`, `BROWSER_PATH=... node tests/browser-probes.mjs aceTrace`; scratchpad scripts `dims.mjs` (model boxes) and `bench.mjs` (solid query cost)

### Secondary (MEDIUM confidence)
- None used (no web research was needed: every question is about this codebase).

### Tertiary (LOW confidence)
- All `[ASSUMED]` numbers (Assumptions Log) are design proposals, not sourced facts.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - no new packages; everything is in the repo
- Architecture (solids engine, authored world, arena edge, fan time base, selection): HIGH on the seams and costs, MEDIUM on exact data
- World swap (park / show): MEDIUM - sound reasoning from evidence, unproven leak surface; needs a spike
- Bot navigation: MEDIUM-LOW - the mechanism fits the Phase 4 seam, but the outcome is an empirical question
- Pitfalls: HIGH - each traced to a file and line
- Numbers (scale, gaps, fan, budgets): LOW-MEDIUM - starting values to tune

**Research date:** 2026-10-11
**Valid until:** about 14 days, or until Phase 4's human UAT changes `flags.mjs` / `roles.mjs`; re-check `.planning/codebase/*.md` staleness (the map is stale; read source)
