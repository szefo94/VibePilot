---
phase: 08-bedroom-ctf-map
plan: 01
subsystem: sim
tags: [collision, solids, bedroom, ctf, arena, server-bots, fan, authored-world]

# Dependency graph
requires:
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: ARENAS table and helpers (src/net/arena.js), roomSim arena wall kill, bot director arena spawns, ctf-balance harness
  - phase: 01-server-run-bots-in-tdm
    provides: RoomWorld contract (server/world.mjs), roomSim over the shared ace brain
provides:
  - src/sim/solids.js - createSolids(def) -> { hit, segment, floorAt, fanAngle, fanHit }; primitiveHit, primitiveSegment, fanAngle, fanHit; HARD, SOFT, GRID_CELL, MIN_HARD_THICKNESS
  - src/sim/bedroom.js - BEDROOM authored data (room, fan, 53 solids, flags with y, starts, respawn, bounds, routes) and the constructors box, ybox, cyl, sph
  - ARENAS.bedroom (authored, solid, caution 0, softInset, floor, ceiling, groundMargin, patrolY)
  - server/world.mjs createAuthoredWorld(arena, { epochAt }) - RoomWorld with no manifest, ready from creation
  - roomSim hard-solid kill after stepAce (botDown.solid), SOLID_BOT_R / SOLID_WING_OUT / SOLID_WING_R
  - tests/solids.mjs (18 checks, in npm run test:sim), bedroomWorld() test helper, mp-sim checks bedroomArenaRow and bedroomRoomRuns
affects: [08-02, 08-03, 08-04, 08-05, 08-06, 08-07, 08.1, 08.2]

# Actuals
actuals:
  tokens: 25300      # chars/4 over the realized diff (git diff plan_head_before..plan_head_after = 101231 chars)
  tasks: 3
  commits: 4
plan_head_before: 1e3ae69d657598630c41b168b6603133bb0c10eb
plan_head_after: b179275e69ad88ed23b3414a643654763ea49bdd

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Authored arena = plain-number data module (src/sim/bedroom.js) + one DOM-free engine (src/sim/solids.js) used unchanged by server, tests and later the client"
    - "Optional world member gates new sim behaviour: roomSim tests world.solids only when the world has it, so islands rooms run the instructions they did (md5 gate)"
    - "Time is an argument: the fan is a pure function of epoch ms; the world maps the sim clock with toEpoch(simMs)"
    - "Authoring invariants as tests: where data and invariant disagree the data moves, never the probe"

key-files:
  created:
    - src/sim/solids.js
    - src/sim/bedroom.js
    - tests/solids.mjs
  modified:
    - src/net/arena.js
    - server/world.mjs
    - server/sim/roomSim.mjs
    - tests/helpers/world.mjs
    - tests/mp-sim.mjs
    - package.json

key-decisions:
  - "hit(): room shell first, then the fan, then the grid cell's primitives; a hard contact wins over a soft one, among equals the primitive listed first"
  - "segment() is exact for every primitive (slab test or quadratic against the grown shape, plus a root search on the convex distance in the grown shape's corners); only the fan's blades are marched (1 u) and bisected"
  - "The keyboard lies at z 700-750 (the plan's first reading was 640-700): the Blue pole stands on the bare desk top and its pickup cylinder is clear"
  - "The chair's back spans y 160-420, 30 u under the bots' patrol height 450"
  - "Yaw convention: a yaw box's own +z points to (sin yaw, 0, cos yaw); the fan's angle is measured the same way (atan2(dx, dz))"

patterns-established:
  - "Result record { kind, id, nx, ny, nz, depth, t, px, py, pz }: one module scratch object by default, a caller-owned one when passed; nothing allocated per query"
  - "A contact is distance r or less; every sampled invariant is inset by more than its probe radius from the faces that bound it"

requirements-completed: [CTF-01, CTF-04]

coverage:
  - id: D1
    description: "A server bot in the authored bedroom world dies on the desk's end panel and on the room shell with a solid id, deterministically (data -> engine -> authored world -> room sim)"
    requirement: CTF-04
    verification:
      - kind: integration
        ref: "tests/solids.mjs#tracerBotHitsDesk"
        status: pass
      - kind: integration
        ref: "tests/solids.mjs#tracerBotHitsWall"
        status: pass
      - kind: integration
        ref: "tests/solids.mjs#tracerDeterministic"
        status: pass
    human_judgment: false
  - id: D2
    description: "The solid-volume engine answers point, swept-segment and floor queries for box, yaw box, cylinder and sphere, hard and soft, equal to brute force on 4000 seeded queries"
    verification:
      - kind: unit
        ref: "tests/solids.mjs#engineParityPoints"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#engineParitySegments"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#engineThinHardBox"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#engineNearestContact"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#engineFloorAt"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#engineDeskPoint"
        status: pass
    human_judgment: false
  - id: D3
    description: "The fan's angle is a pure function of epoch ms; the blade test is exact in the annulus and the slab; the pass window holds by arithmetic and by the engine"
    verification:
      - kind: unit
        ref: "tests/solids.mjs#fanAngleDeterministic"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#fanBladeTest"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#fanPassWindow"
        status: pass
    human_judgment: false
  - id: D4
    description: "The greybox bedroom data passes every authoring invariant: inside the room, minimum thickness, flag sites, starts clear, fan gap, under-bed and under-desk gaps"
    requirement: CTF-01
    verification:
      - kind: unit
        ref: "tests/solids.mjs#dataInsideRoom"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#dataMinThickness"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#dataFlagSites"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#dataStartsClear"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#dataFanGap"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#dataUnderGaps"
        status: pass
    human_judgment: false
  - id: D5
    description: "ARENAS.bedroom is a second row (authored, solid, caution 0) and a ten-bot bedroom room runs headlessly over the authored world with no manifest"
    requirement: CTF-04
    verification:
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomArenaRow"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomRoomRuns"
        status: pass
    human_judgment: false
  - id: D6
    description: "Islands and single-player are unchanged: the islands ctf-balance report is byte-identical, golden aceTrace and spNoMp pass"
    verification:
      - kind: other
        ref: "node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json | md5 | grep -x ab2bf8692043c9727a8da49a368eb828"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
    human_judgment: false

# Metrics
duration: 30min
completed: 2026-10-11
status: complete
---

# Phase 8 Plan 01: Solid-volume engine, bedroom data and the tracer Summary

**A DOM-free solid-volume engine (box, yaw box, cylinder, sphere, room shell, time-parameterised fan) over 53 authored bedroom primitives, an authored server world that needs no manifest, and a server bot that dies on the desk with `solid: 'desk.leftPanel'` - with the islands report byte-identical.**

## Performance

- **Duration:** 30 min
- **Started:** 2026-10-11T15:35:58Z
- **Completed:** 2026-10-11T16:05:51Z
- **Tasks:** 3 (tracer, engine with TDD, room data)
- **Files modified:** 9 (3 created, 6 modified)
- **Model:** opus (tracer plan; `src/sim/` and `server/sim/` in files_modified)

## Accomplishments

- The tracer holds end to end: authored data -> `createSolids` -> `createAuthoredWorld` -> `roomSim.step` -> `botDown { crash: true, solid }`. The bot started at [-340, 60, 700] goes down at frame 141 at x -235.49 on `desk.leftPanel`; the bot at [409, 60, 0] goes down after one step on `room` while `zoneOf` still says `safe`.
- The engine is complete and exact: every primitive kind, hard and soft, the swept segment, `floorAt`, and the fan as a pure function of epoch milliseconds. 2000 seeded points and 2000 seeded segments over 150 mixed primitives match brute force, and each also matches an independent distance function written in the test.
- The whole greybox room is authored (53 primitives: 50 hard, 3 soft) and passes six authoring invariants.
- `ARENAS.bedroom` is a second row; a ten-bot bedroom room runs 600 steps over the authored world. The islands row, the islands report and single-player are untouched.

## Task Commits

1. **Task 1: tracer - a bot dies on the desk** - `3b2c40d` (feat)
2. **Task 2: expand the engine (TDD)** - RED `d9c0040` (test), GREEN `cc1a7ff` (feat); no refactor commit was needed
3. **Task 3: the whole greybox room, invariants, bedroomWorld, a room that runs** - `b179275` (feat)

**Tracer feedback gate:** no `gate="blocking-human"`, auto mode off, `human_verify_mode: end-of-phase`, automated-only verify -> the tracer's full `<verify>` chain was re-run on the committed tree after `3b2c40d`: exit 0, 111 PASS, 0 FAIL, md5 `ab2bf8692043c9727a8da49a368eb828`. Tracer verified end-to-end - expanding.

## Gates run and their measured results

All on the final tree (`b179275`) unless noted.

| Gate | Result |
|------|--------|
| `npm run lint` | clean (exit 0) |
| `npm run test:sim` (sim-headless, solids, career, controls) | exit 0, 0 FAIL; `PASS simLintClean {"files":7}` |
| `node tests/solids.mjs` | 18 PASS, 0 FAIL |
| `node tests/mp-sim.mjs` | exit 0, 97 PASS, 0 FAIL (95 before this plan + `bedroomArenaRow`, `bedroomRoomRuns`); `ctfCaptureRate` perMatch 1.25, 8/12 with a capture, wallDeaths 0 |
| Islands gate: `node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json \| md5 \| grep -x ab2bf8692043c9727a8da49a368eb828` | exit 0 - run three times: after Task 1 before the commit, as the tracer feedback gate on `3b2c40d`, and on the final tree. md5 `ab2bf8692043c9727a8da49a368eb828` each time |
| `BROWSER_PATH=... node tests/browser-probes.mjs aceTrace spNoMp` | `PASS aceTrace {"samples":{"easy":181,"normal":181,"hard":181}}`, `PASS spNoMp {"spRequests":114,"mpRequestsWithoutMp":[]}` - first run, no rerun. CPU before the run: 1.41% user, 9.9% sys, 89.49% idle |
| `npm run check` (extra) | 145 modules checked, 0 problems; preload list 113 modules, 0 problems (the new sim modules are reached only through `src/net/arena.js`, so single-player does not preload them) |
| `node tests/mp-server.mjs` (extra, `server/world.mjs` changed) | exit 0, 227 PASS, 0 FAIL |

`tests/fixtures/ace-trace.json` was not touched (md5 `a594b6801b69b304a99a33bf43ad3d32`); no `src/sim` brain file changed.

### Measured numbers the plan asked for

- **Cost** (`INFO solidsCost`, 150 mixed primitives, Apple M4, a report not a gate; half of the points are drawn next to a primitive, so the set is denser than a real room):
  - point query, radius up to 20 (one grid cell): **0.16-0.17 µs**
  - point query, radius 35 (wider than a cell's margin: every primitive): 2.5 µs
  - swept segment up to 70 u (a bullet's step, a bot's probe): **0.28-0.30 µs**
  - swept segment across the room (mean 717 u, a line of sight): 1.5-1.7 µs
- **Flag y:** Red 115 (the mattress top at (0, -650)), Blue 247 (the bare desk top at (0, 650)). Sites 1300 u apart = 27.08 s at 48 u/s.
- **Hard ids (50):** desk.top desk.leftPanel desk.rightPanel pc monitor keyboard mouse bed.frame bed.leg.sw bed.leg.se bed.leg.nw bed.leg.ne bed.headboard chair.column chair.arm.0-4 chair.wheel.0-4 chair.seat chair.back chair.armrest.w chair.armrest.e chair.armpost.w chair.armpost.e chandelier.stem chandelier.arm.0-5 chandelier.trinket.0-5 toy.car toy.block.a toy.block.b toy.ball.a toy.block.c toy.block.d toy.ball.b
- **Soft ids (3):** bed.mattress curtain plush
- **Fan ids (not primitives):** `fan` (a blade), `fan.hub`, `fan.rod`; the shell is `room`.
- **Islands md5:** `ab2bf8692043c9727a8da49a368eb828`
- **Authoring invariants:** thinnest extent 10 u (the keyboard); `dataStartsClear` on 237 points per team (5 starts, 200 draws, 32 rim points) with range z [-780, -660] and [660, 780], x [-60, 60], y [450, 480], all free at radius 19; `dataUnderGaps` 46665 samples, none hard; under-bed gap 82 u, under-desk 281 u; fan blade plane 115 u under the ceiling, tip + 44 = 209 inside the room; fan pass window: sector 1.4742 rad against the needed 0.6363 rad, and the engine's measured clear share of dive starts 0.667 against the promised 0.661.
- **`bedroomRoomRuns`** on this tree: 10 bots added, every pose finite, no living bot inside a hard solid on any of 600 steps, 1 death (`pc`), 1 respawn, 10 living at the end.

## The three edits the last checker pass asked for - confirmed by the real checks

1. **`starts.back` is 70.** `dataStartsClear` passes for both teams with the 19 u probe and soft contact refused; the planner's arithmetic was confirmed by the check itself, and I added the respawn disks' rims (16 points, low and high) so the farthest a draw can land is tested, not only sampled. Red's reach ends at z -799 against the curtain's face at -812.
2. **Sampled invariants are inset by more than the probe radius.** `dataFlagSites` starts 6 u over the surface, `dataUnderGaps` stops 2 u short of every bounding face; both pass at radius 1.
3. **The tracer flies at y 60 into `desk.leftPanel`.** It arrives at frame 141, as the planner measured.

No authored number and its invariant disagreed, so nothing had to yield beyond the keyboard (below). The 19 u probe and the soft-contact rule were not touched.

## Files Created/Modified

- `src/sim/solids.js` (new, 521 lines) - the engine; imports nothing
- `src/sim/bedroom.js` (new, 162 lines) - constructors and `BEDROOM`
- `tests/solids.mjs` (new, 438 lines) - tracer, engine, fan and data checks
- `src/net/arena.js` - `bedroom: Object.freeze({ ...BEDROOM, authored: true, solid: true })`; header documents the new fields; the islands row and every helper untouched
- `server/world.mjs` - `createAuthoredWorld(arena, { epochAt })`
- `server/sim/roomSim.mjs` - the hard-solid kill in `step()` before the arena wall; `downBot` passes `solid`; three exported constants
- `tests/helpers/world.mjs` - `bedroomWorld({ epochAt = 0 })`
- `tests/mp-sim.mjs` - section "Phase 8, plan 01"
- `package.json` - `test:sim` runs `tests/solids.mjs`

## Decisions Made

- **Contact rules.** `hit()` tests the shell, then the fan, then the grid cell's primitives; hard wins over soft; among equals the first listed. `segment()` returns the smallest fraction whatever the material, and at equal fractions hard before soft, then shell, fan, primitives in order - so a segment that starts in contact answers what `hit()` answers there (asserted on 240 such segments).
- **Exact sweeps.** Boxes use a slab test against the box grown by r, cylinders and spheres a quadratic; where the grown shape's corner is entered but the rounded shape is not, the first contact is found by a root search on the distance to the shape, which is convex along a line. A yaw box is swept in its own frame, so no primitive is sampled. Only the fan's blades are marched (1 u steps) and bisected.
- **`floorAt` over a sphere** returns `c[1] + r` over its whole footprint, as the plan words it ("the highest primitive top").
- **The grid's margin is 20 u.** A query with a radius above 20 falls back to every primitive (still correct, 2.5 µs on 150).

## Deviations from Plan

No Rule 1-3 auto-fix and no Rule 4 stop was needed. These are the places where what was built differs from the plan's wording:

**1. The keyboard moved north (data yields to the invariant)**
- **Found during:** Task 3
- **Issue:** at the plan's z [640, 700] the keyboard lies under the Blue flag site (0, 650): `floorAt` there would be 257, not the flag's y 247, and the keyboard would stand inside the pickup cylinder.
- **Fix:** the plan's own option - the keyboard moved to z [700, 750] (x [-120, 120], y [247, 257]); the flag stays at (0, 247, 650) on the bare desk top.
- **Verification:** `dataFlagSites` PASS; `engineDeskPoint` unchanged.
- **Commit:** `b179275`

**2. Primitives the plan did not list**
- `chandelier.stem` (cylinder r 10, y 560-657, under the fan's hub) so the arms hang from something; `chair.armpost.w/e` under the armrests. All pass the invariants. **Commit:** `b179275`

**3. The chair's back spans y 160-420**
- The plan gives its size (200 x 30 x 260) but not its base. Starting at the seat's underside puts its top at 420, 30 u under `patrolY` / `starts.y` 450 (a bot's wing reach is 19); starting at the seat's top would put it at 450, exactly at the bots' cruising height. **Commit:** `b179275`

**4. `bedroomRoomRuns` also ticks the director**
- The plan says sync, then 600 steps. The check calls `director.tick(sim.clock)` after each step so respawned bots are held to the same invariant. It asserts no survival or cause count, as the plan requires. **Commit:** `b179275`

**5. Test edits after the RED commit (Task 2)**
- The non-vacuity guard on soft point contacts was a guess written before the engine existed (`> 50`); the measured set has 44 of 2000, so the guard became `> 20`. No behaviour assertion changed. The sweep test additionally runs at radius 20 and 35, and the cost line reports grid and wide queries apart. **Commit:** `cc1a7ff`

**Total deviations:** 5 documented departures, none an auto-fix. **Impact:** none on the plan's contracts; every acceptance criterion holds as written.

## TDD record (Task 2)

- **RED (`d9c0040`):** eight checks added to `tests/solids.mjs`. Raw run: exit 1; `PASS` for the four tracer checks; `FAIL engineParityPoints`, `FAIL engineParitySegments`, `FAIL engineFloorAt` ("Cannot read properties of undefined" - the engine could not build a yaw box, cylinder or sphere), `FAIL engineThinHardBox` (`cut: 0`, `swept: 16` of 73 - the segment was only its end point), `FAIL engineNearestContact` (kind 0 for both orders), `FAIL fanAngleDeterministic`, `FAIL fanBladeTest`, `FAIL fanPassWindow` ("fanAngle / fanHit is not a function").
- **Semantic assessment:** every target check executed and failed because the planned behaviour was absent, not because the file failed to load: the module is read through its namespace and each body is wrapped by `guard`, so a missing export is that check's FAIL line. Two fail on a value assertion; six fail on an exception raised by the missing feature itself. `npm run test:sim` stayed green at the RED commit because `package.json` joined the GREEN commit.
- **Classifier:** `gsd-tools check tdd-red-evidence` was not run. The project's tests print `PASS` / `FAIL` lines, none of the formats the classifier reads, and `workflow.tdd_mode` is off, so no gate asked for it. The evidence above is the raw output and my reading of it, not a machine verdict.
- **GREEN (`cc1a7ff`):** the engine; all eight pass. Beyond the committed tests, two scratch runs (not committed): 36000 segments over twelve other seeded rooms against a 4000-sample marching reference, 0 discrepancies; 20000 segments round the fan against a 0.02 u march, 0 misses and 0 offsets, one case where the engine reported a 0.0002 u graze the march stepped over.
- **REFACTOR:** none needed.

## Notes for later plans

**API as built**

- `createSolids(def)` -> `{ hit, segment, floorAt, fanAngle, fanHit }`; `def = { room: { min, max }, solids, fan? }` (an ARENAS row works as `def`).
- `hit(x, y, z, r, tMs, out?)` -> 0 | 1 | 2. `segment(ax, ay, az, bx, by, bz, r, tMs, out?)` -> 0 | 1 | 2 at the first contact. `floorAt(x, z, yFrom)`. Bound `fanAngle(tMs)` and `fanHit(x, y, z, r, tMs, out?)` (0 without a fan).
- Raw exports for references: `primitiveHit(prim, x, y, z, r, out)`, `primitiveSegment(prim, ax, ay, az, bx, by, bz, r, out)`, `fanAngle(tMs, fan)`, `fanHit(fan, x, y, z, r, tMs, out)`. The raw three leave `out` untouched when they return 0; the engine's own queries reset it.
- Result record `{ kind, id, nx, ny, nz, depth, t, px, py, pz }`. When free: `kind 0`, **`id null`**, and for a free segment **`t 1`**. Read `out.id` only after a non-zero return (Plan 06's `solidOut.id.startsWith('fan')` is behind `k === 2`, which is fine). `depth` is 0 at a segment's first touch and real only when it starts inside. The normal points out of the solid (into the room for the shell); `px, py, pz` is the touched point on the surface.
- Without `out`, one module-level scratch record is filled and shared by every engine: copy what you need before the next query, or pass your own record (roomSim owns `solidOut`).
- `createAuthoredWorld(arena, { epochAt })`: `heightAt(x, z)` is the floor; `heightAt(x, z, yFrom)` is `floorAt`. `sim.adapter.heightAt` still takes two arguments. `toEpoch(simMs) = epochAt + simMs`; `bedroomWorld()` uses `epochAt: 0`, so the fan's angle in a test is a function of `sim.clock`.
- `roomSim`: `SOLID_BOT_R 5`, `SOLID_WING_OUT 12`, `SOLID_WING_R 3`; `downBot(id, by, { crash, now, col, w, solid })`; `botDown.solid` is set only for a string id. A soft contact does nothing yet (Plan 02).
- `ARENAS.bedroom` and `BEDROOM` are frozen at the top level only; `{ ...ARENAS.bedroom, landings: undefined }` copies work.

**Conventions**

- Yaw: a `ybox`'s own +z points to (sin yaw, 0, cos yaw), its own +x to (cos yaw, 0, -sin yaw). `half` is in the box's own axes.
- Fan: a point's angle about the hub is `atan2(dx, dz)` (0 along +z, towards +x); blade k's centre line is at `fanAngle(tMs) + k * 2π / blades`. A blade covers `|angle offset| * ρ <= width / 2 + r` for hub < ρ <= tip + r in the slab `c[1] ± (thick / 2 + r)`. The rod is radius 6 from `c[1]` to the ceiling (`fan.top` is set inside `createSolids`; the raw `fanHit` on a bare fan def treats the rod as endless upward).
- A contact is distance r or less. Sample ranges must be inset by more than the probe radius from every bounding face.

**Traps**

- **The under-desk space is a pocket, not a tunnel.** Both end panels reach the floor and the north side is the wall: it is open only at the desk's south face (z 594), x -215 to 100. Plan 03's `underDesk` passage cannot have an exit "at the west end".
- **The under-bed gap** is open at the bed's north face (z -363) and its east end (x 248); the west is the wall and the south is the headboard, which reaches the floor. The four legs are 30 x 30 at the corners.
- **The tracer's lane must stay empty:** x [-412, -231], z [594, 825], y 30-90. `tracerBotHitsDesk` removes the steering aids with `delete sim.adapter.arena` and `if (sim.adapter.volume) sim.adapter.volume.avoid = () => {}` - Plan 02's hook must be `sim.adapter.volume` with an `avoid` method for that guard to keep working. If Plan 02's ceiling or margin hooks change where a rallying bot flies at y 60, the frame (141) may move; the check asserts the event, not the frame.
- **Radii above 20 u leave the grid.** Plan 03's flood fill at radius 22 will loop over all 53 primitives per query (correct, about 1 µs each). If that matters, raise `GRID_PAD` in solids.js rather than shrinking the probe.
- **Blue bots on this tree** spawn at y 450 over the desk and the hook-less brain clamps them to y 148 on their first step - which is inside the under-desk pocket, in free air. Plan 02's ceiling hook removes that accident; expect `bedroomRoomRuns`'s death counts to change.
- **Bed landing spot (Plan 04):** the headboard's footprint starts at z -800 and `floorAt` is inclusive, so a disk of r 150 centred on the Red flag (z -650) touches it. Use r 140 or less, or centre it further north. The plush is at (-300, 155, -500), r 40.
- **Chair seat landing spot (Plan 04):** seat top 190, x [-20, 180], z [50, 250]; the armrests and posts occupy |x - 80| >= 80 from y 190 to 250, so a disk of r 60 at (80, 150) is clear, and the chandelier's arm 0 points along +z so no arm or trinket hangs over that disk (nearest trinket 85 u from its centre).
- **Free floor for landings:** toys stand at x 100-240, z -250 to -100 and at x -230 to -85, z 375-530. The strips along both long walls and the floor west of the chair are bare.
- **Plan 02's `bedroomHardIsDeath`** names `bed.headboard`: that id exists (x [-412, 248], z [-825, -800], y [-50, 300]).
- **Plan 05's `arenaHash`:** the solids hold unrounded yaws and two-decimal centres; the `toFixed(2)` replacer the plan describes covers both.

## Issues Encountered

None that needed problem-solving beyond the deviations above.

## Known Stubs

None. Task 1's end-point-only `segment` and zero-returning fan were replaced in Task 2.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 08-02 (bots and bot weapons play by the solids): `world.solids`, `world.toEpoch`, `bedroomWorld()` and the result record are in place.
- No blockers. Two things for the planner's eye in 08-03, both listed under traps: the under-desk pocket has one opening, and probe radii above 20 u bypass the grid.

## Self-Check: PASSED

- Created files exist: `src/sim/solids.js`, `src/sim/bedroom.js`, `tests/solids.mjs` (and the six modified files).
- Commits exist on this branch: `3b2c40d`, `d9c0040`, `cc1a7ff`, `b179275`; `git rev-list --count 1e3ae69..b179275` = 4; `check evaluation-scope --plan 08-01` resolves all four.
- Every task's acceptance criteria were re-run after its task; the plan-level verification was re-run on the final tree (table above).

---
*Phase: 08-bedroom-ctf-map*
*Completed: 2026-10-11*
