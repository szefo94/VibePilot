---
phase: 08-bedroom-ctf-map
plan: 02
subsystem: sim
tags: [collision, solids, bedroom, ctf, server-bots, ace-brain, line-of-sight, fan, soft-contact, avoidance]

# Dependency graph
requires:
  - phase: 08-bedroom-ctf-map
    provides: "Plan 01 - src/sim/solids.js (hit, segment, result record), createAuthoredWorld (solids, toEpoch, ceiling, groundMargin, patrolY), roomSim hard-solid kill, bedroomWorld() test helper"
  - phase: 01-server-run-bots-in-tdm
    provides: "the shared ace brain behind a world adapter (optional members keep single-player bit-exact), server bot bullets and missiles (combat.mjs)"
provides:
  - "src/sim/ace.js - optional world.volume { ceiling, groundMargin, ceilingMargin, patrolY, avoid(p, fwd, aheadUnits, des), blocked(a, b) }"
  - "src/sim/aceMissile.js - optional world.ceiling and world.blocked(a, b)"
  - "server/sim/roomSim.mjs - adapter.volume over world.solids; soft contact (push out, slow, HP on a cooldown); exports SOFT_HP, SOFT_CD, SOFT_SLOW, AVOID_R, AVOID_GAIN, AVOID_RAYS; bot record fields softAt, softHits"
  - "server/sim/combat.mjs - createCombat({ obstacles }): bullets, missiles and missile ghosts stop on solids; missile line of sight"
  - "tests/mp-sim.mjs - ten bedroom checks (section 'Phase 8, plan 02')"
affects: [08-03, 08-04, 08-06, 08-07, 08.1]

# Actuals
actuals:
  tokens: 14600      # chars/4 over the realized diff (git diff plan_head_before..plan_head_after = 58451 chars)
  tasks: 3
  commits: 4
plan_head_before: 3fb15a28156c16326dbca6af0330f891636bbb43
plan_head_after: 9bd079e536f8db1f09f75110246cbd3baec5d966

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Optional world member in the shared brain: every new read is `vol?.x ?? <the constant it replaced>`, every new call `vol?.fn(...)`; absent in single-player and on the islands, so the golden trace and the islands report are byte-identical"
    - "A check that flies a bot into a solid takes the steering aids out of its own sim (delete sim.adapter.arena; sim.adapter.volume.avoid = () => {}) and puts the rally point more than 260 u beyond the surface"
    - "Each weapon check carries its own control: the same shot through a combat with no obstacles lands, so the furniture is what stopped it"
    - "A steering constant is chosen by a seed sweep, not by one seed: the check's seed was fixed before anything was measured"

key-files:
  created: []
  modified:
    - src/sim/ace.js
    - src/sim/aceMissile.js
    - server/sim/roomSim.mjs
    - server/sim/combat.mjs
    - tests/mp-sim.mjs

key-decisions:
  - "The brain's look-ahead rays have the radius of the bot's whole contact shape (AVOID_R 16 = wing reach 15 + 1), not the planned 5, and push with AVOID_GAIN 3: measured over 32 seeds the furniture downs 0.04 bots per 100 bot-seconds against 1.16 with the planned numbers"
  - "Line of sight is asked for a new target and for a missile lock only; a target already held is kept through cover (the objective layer of Plan 03 decides that)"
  - "Soft contact: pushed 0.5 u clear and speed x 0.6 on every touching frame; SOFT_HP 8 at most once per 30 frames; softHits counts the HP costs, not the touching frames; worn to 0 HP the bot goes down with the soft solid's id"
  - "createCombat({ obstacles }): a bullet (radius 0) is spent on any solid before the player and bot loops; a missile or a ghost (radius 1) whose step crosses one is removed with no hit; a missile whose target is behind cover is decoyed for good"
  - "avoid sees the fan where it stands now; its blades are not led"

patterns-established:
  - "adapter.volume exists only over a world with solids; roomSim owns four result records (contact, first soft contact, sight, ray), so no query shares the engine's module scratch"

requirements-completed: [CTF-04]

coverage:
  - id: D1
    description: "The shared brain and missile read ceiling, margins, patrol height, avoidance and line of sight from an optional volume; without it single-player runs the same instructions (golden aceTrace byte-exact)"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
      - kind: unit
        ref: "tests/sim-headless.mjs#dogfight"
        status: pass
    human_judgment: false
  - id: D2
    description: "Ten server bots fly the bedroom's whole height for 30 s and the furniture downs none of them on the check's seed (at most 4 allowed); no new target is taken through the desk"
    requirement: CTF-04
    verification:
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomBotsFlyTheRoom"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomAcquireNeedsLineOfSight"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomRoomRuns"
        status: pass
      - kind: integration
        ref: "tests/solids.mjs#tracerBotHitsDesk"
        status: pass
    human_judgment: false
  - id: D3
    description: "Furniture is cover for the server's weapons: bot bullets are spent on hard and soft furniture, bot missiles burst on it and lose their lock behind it, player-missile ghosts end on it"
    verification:
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomBulletStopsOnDesk"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomBulletStopsOnBedding"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomMissileBurstsOnDesk"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomMissileLosesLock"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomGhostStopsOnDesk"
        status: pass
    human_judgment: false
  - id: D4
    description: "What a solid does to a bot: the fan kills on server epoch time, bedding slows and costs HP on a cooldown, a hard thing is a crash"
    verification:
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomFanKillsOnTime"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomSoftBedding"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomHardIsDeath"
        status: pass
    human_judgment: false
  - id: D5
    description: "The islands are unchanged: the islands ctf-balance report is byte-identical and every earlier mp-sim and mp-server check passes"
    verification:
      - kind: other
        ref: "node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json | md5 | grep -x ab2bf8692043c9727a8da49a368eb828"
        status: pass
      - kind: integration
        ref: "node tests/mp-server.mjs"
        status: pass
    human_judgment: false

# Metrics
duration: 20min
completed: 2026-10-11
status: complete
---

# Phase 8 Plan 02: Bots and bot weapons play by the solids Summary

**The shared bot brain reads the bedroom through an optional `world.volume` (ceiling 775, floor margin 18, five look-ahead rays, line of sight), the room sim adds the soft bounce, and the server's bullets, missiles and missile ghosts stop on furniture - with the golden single-player trace and the islands report byte-identical.**

## Performance

- **Duration:** 20 min
- **Started:** 2026-10-11T16:10:11Z
- **Completed:** 2026-10-11T16:30:08Z
- **Tasks:** 3 (brain hooks; room sim and weapons with TDD; fan, soft and hard contact checks plus the header)
- **Files modified:** 5
- **Model:** opus (`src/sim/ace.js`, `src/sim/aceMissile.js`, `server/sim/` in files_modified)

## Accomplishments

- The brain can live in the room. Before this plan it clamped every bot to y 148 in an 825 u room; on the check's run the highest bot now reaches y 602 and no living bot ever leaves the room's altitude band.
- Bots bend away from furniture. On the check's seed the furniture downs 0 of ten bots in 30 s (the plan allows 4). Over seeds 1 to 32 it downs 3 bots in 7366 bot-seconds.
- Furniture is cover for every server weapon, soft furniture included, and each of those checks carries a control that shows the same shot lands when nothing is in the way.
- Bedding forgives, hard things and the fan kill, and the fan's kill follows epoch time through `world.toEpoch`, not the sim's frame count.
- Single-player and the islands run the instructions they did: `aceTrace` byte-exact twice, islands md5 unchanged after every task.

## Task Commits

1. **Task 1: optional world.volume hooks in the brain and missile** - `d0a42b5` (feat)
2. **Task 2: the room sim implements the volume; weapons stop on furniture (TDD)** - RED `e850f1d` (test), GREEN `c3c9b57` (feat); no refactor commit
3. **Task 3: the fan on server time, soft contact numbers, the header** - `9bd079e` (test; the roomSim part is header comments only)

## Gates run and their measured results

All on the final tree (`9bd079e`) unless noted.

| Gate | Result |
|------|--------|
| `npm run lint` | clean (exit 0), after every task |
| `node tests/sim-headless.mjs` (Task 1) | exit 0, 12 PASS, 0 FAIL: `dogfight`, `lonelyAce`, `missileHomes`, `simLintClean {"files":7}` among them |
| `npm run test:sim` | exit 0, 105 PASS, 0 FAIL (tests/solids.mjs 18 PASS: `tracerBotHitsDesk` still at frame 141, x -235.49, on `desk.leftPanel`; `tracerBotHitsWall`; `tracerDeterministic`) |
| `node tests/mp-sim.mjs` | exit 0, **107 PASS, 0 FAIL** (97 before this plan + 10 new); `ctfCaptureRate` unchanged: perMatch 1.25, 8/12 with a capture, wallDeaths 0 |
| Islands gate: `node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json \| md5 \| grep -x ab2bf8692043c9727a8da49a368eb828` | exit 0, md5 `ab2bf8692043c9727a8da49a368eb828` - run four times: before the GREEN commit, after the tidy-up of the ray loop, before the Task 3 commit, on the final tree |
| `BROWSER_PATH=... node tests/browser-probes.mjs aceTrace` | **2 runs, both PASS on the first try, no rerun.** After Task 1: `PASS aceTrace {"samples":{"easy":181,"normal":181,"hard":181},"pass":true}`, CPU before 8.94% user, 10.93% sys, 80.11% idle. At plan end: the same line, CPU before 1.77% user, 9.9% sys, 89.13% idle |
| `BROWSER_PATH=... node tests/browser-probes.mjs spNoMp` | `PASS spNoMp {"spRequests":114,"mpRequestsWithoutMp":[],"mpIndexWithMp":true,"pass":true}` - one run, CPU before 1.75% user, 9.17% sys, 89.6% idle |
| `tests/fixtures/ace-trace.json` | untouched: `git diff --quiet` exit 0, md5 `a594b6801b69b304a99a33bf43ad3d32` (as before the plan) |
| `node tests/mp-server.mjs` (extra: server sim changed) | exit 0, 227 PASS, 0 FAIL |
| `npm run check` (extra) | 145 modules, 0 problems; preload list 113 modules, 0 problems |

### The numbers the plan asked for

- **`bedroomBotsFlyTheRoom`** (seed 7, ten bots, 1800 steps, no respawns): **0 downs name a solid**; 9 downs in all (8 mid-air collisions, 1 shot); **1 of the ten alive at the end**; highest y 602.3; no pose above y 773 or under y -48.5; all poses finite.
- **aceTrace runs needed:** 2 (one after the brain edit, one at plan end); none failed.
- **`bedroomRoomRuns`** (Plan 01's check, 600 steps with respawns) now: 0 downs, 10 living, `inside` 0. On the Plan 01 tree it had 1 death (`pc`): the Blue bots were clamped into the under-desk pocket. Its invariant is unchanged; only its comment was brought up to date.
- **`bedroomFanKillsOnTime`:** `epochAt 0` -> down at frame 119 at (0, 660, -117.1), 117 u from the hub; `epochAt 1125` -> frame 57 at (0, 660, -164.1). In both the engine says free on every earlier step and `fan` on that one.
- **`bedroomSoftBedding`:** first touch at frame 80 (speed 0.757 -> 0.4542, HP -8, centre left at z -357.5); HP costs at frames 80, 115, 151, 187, 224 (gaps 35 to 37, never under 30) with 20 touching frames in that window; left pressing in, the bot goes down on `bed.mattress` at frame 516 after 13 costs.
- **`bedroomHardIsDeath`:** down on `bed.headboard` at frame 327 at (-100, 200, -795.3).

### Steering measurements (scratch harness, not committed, not a gate)

Ten bots, the director's spawns, seeds as stated. "Solid" counts `botDown` events with a string `solid`.

| Rays | 30 s, no respawns | 60 s, respawns |
|------|-------------------|----------------|
| radius 5, gain 1 (the plan's numbers), seeds 1-16 | 38 solid, 1.16 per 100 bot-s, worst seed 5 (seeds 3 and 12 over the bar of 4); 26 on `chair.back` | 78 solid, 0.89 per 100 bot-s, worst seed 9 |
| radius 10, gain 1, seeds 1-16 | 26, 0.76 | 43, 0.49 |
| radius 16, gain 1, seeds 1-16 | 16, 0.45 | 29, 0.33 |
| radius 16, gain 2, seeds 1-32 | 10, 0.14 | 32, 0.18 |
| **radius 16, gain 3 (as built), seeds 1-32** | **3, 0.04, worst seed 1** (`chair.armrest.e`, `chair.back`, `chandelier.arm.5`) | **14, 0.08, worst seed 4** (fan 6, chair.back 3, room 2, chair.seat 1, chair.armrest.e 1, toy.ball.a 1) |
| radius 16, gain 4 / 6, seeds 1-32 | 4 / 4 | 17 / 20 |

- Mid-air collisions are what empties the room: 156 in the 32 no-respawn runs (4.9 of ten bots per 30 s), 400 with respawns (12.5 a minute; the islands' figure is about 11.6 a minute). All ten bots patrol the same hunt circle until Plan 03 gives them roles.
- No bot touched anything soft in any of these runs (`softHits` 0 everywhere): the rays see bedding as they see the desk.
- Cost, ten bots with respawns, 3600 steps, median of 8 seeds on this Apple M4: islands 9.2 µs per room step; bedroom with the contact test and weapon obstacles but no brain volume 11.6 µs; **bedroom as built 23.4 µs** (1.4 ms of CPU per second of room time). Plan 07's sim-bench is the gate; this is a first reading.

## Files Created/Modified

- `src/sim/ace.js` - `world.volume` in the contract; step 5 ceiling, `applySafety` margins and roof and the `vol?.avoid` call, `acquire` and `updateMissileLock` line of sight, `patrolPoint` height
- `src/sim/aceMissile.js` - `world.ceiling`, `world.blocked` (lock lost behind cover)
- `server/sim/roomSim.mjs` - `adapter.volume`, `contact()`, `avoid()`, `blocked()`, the soft branch of the contact test, obstacles for combat, six exported constants, `softAt` / `softHits`, the header's "Solids" section
- `server/sim/combat.mjs` - `obstacles` option; `missileWorld.ceiling` / `.blocked`; bullet, missile and ghost path tests
- `tests/mp-sim.mjs` - section "Phase 8, plan 02" with ten checks; `Object3D` and six roomSim constants imported

## Decisions Made

- **Ray frame.** The five rays are built in the nose's level frame: `right = up x fwd` (level), `up' = fwd x right`, ray = `fwd cos(yaw) cos(pitch) + right sin(yaw) cos(pitch) + up' sin(pitch)`. For the four offset rays the lateral direction is exactly `±right` or `±up'`, whatever the bank, and nothing is allocated. For a level nose this is the plan's "yaw about world up, pitch about the ray's right".
- **A held target keeps its lock on the brain's side.** As the plan says: `acquire`'s early return for the current target is untouched.
- **`softHits` counts HP costs.** The plan lists it next to the HP cost; Task 3's "softHits is 1 at the first contact" only holds if touching frames inside the cooldown do not count.
- **The test's furniture toll runs without respawns**, as the plan words it ("of ten bots", "how many of the ten bots were alive at the end"). The respawning figure is in the table above.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The planned ray radius let wingtips hit: `AVOID_R` 16 and a new `AVOID_GAIN` 3**
- **Found during:** Task 2, after the six checks first went green with the plan's numbers (`AVOID_R = 5`, weight `1 - t`)
- **Issue:** the check's seed passed (3 solid deaths), but a sweep of seeds 1 to 16 gave 38 furniture deaths and two seeds (3 and 12) over the plan's own bar of 4. 26 of the 38 were on `chair.back`, about half of them with the bot's centre 5 to 14 u above its top edge: a ray of radius 5 clears what a banked wing (reach 12 + 3) does not.
- **Fix:** `AVOID_R = SOLID_WING_OUT + SOLID_WING_R + 1` (16; under the grid's 20 u margin, so the queries stay in the broadphase) and `AVOID_GAIN = 3` on every push. The shape of the algorithm is the plan's. Chosen by the sweep in the table above; the check's seed (7) was fixed before any measurement and was not changed.
- **Files modified:** server/sim/roomSim.mjs
- **Verification:** seeds 1-32: 3 furniture deaths without respawns (worst seed 1), 14 with respawns over 60 s
- **Commit:** `c3c9b57`

**2. [Rule 2 - Missing critical] A bot the soft push leaves against something hard is down on the same step**
- **Found during:** Task 2
- **Issue:** the push out of a soft solid moves the bot up to its contact depth + 0.5 u; without a second look a living bot could end a step inside a hard solid (Plan 01's `bedroomRoomRuns` holds "no living bot inside a hard solid on any step").
- **Fix:** the contact shape is tested once more after the push; hard is a crash with that solid's id. The push also refreshes the body's world matrix and scales `ace.velocity` with the speed.
- **Files modified:** server/sim/roomSim.mjs
- **Commit:** `c3c9b57`

**3. [Rule 2 - Missing critical] `softAt` is cleared on respawn and on a fresh match**
- **Issue:** the cooldown stamp lives on the bot's record, which outlives its body; a restart within 30 frames of a soft hit would have made the next one free.
- **Fix:** `respawnBot` and `restartBot` set `softAt = undefined`. `softHits` is a statistic and is kept.
- **Commit:** `c3c9b57`

### Other departures from the plan's wording

**4. A tenth check, `bedroomGhostStopsOnDesk`.** The plan's truths say player-missile ghosts stop on furniture but name no check for it. Added with its own no-obstacles control. It joined the GREEN commit, so it has no RED commit; its control is the behaviour without the feature.

**5. `bedroomSoftBedding` goes further than asked.** After the plan's window it leaves the bot pressing into the bedding and asserts it goes down on `bed.mattress` after `ceil(maxHp / SOFT_HP)` costs - the `hp <= 0` branch the plan specifies but did not test.

**6. Weapon checks use a hand-built still human, not `updateHuman`.** `updateHuman` adds a ring entry only when the position changes, so a human standing still becomes "unknown" to the hit window after 150 ms. The checks pass `combat.step` a humans map with a two-entry ring spanning 10 s, as `bulletAt` of Phase 1 does.

**7. Task 3's commit is typed `test`.** Its roomSim change is header comments only; the behaviour it checks was built in Task 2.

**8. Plan 01's `bedroomRoomRuns` comment** ("on this tree the brain knows no furniture") was rewritten to stay true. No assertion changed.

**Total deviations:** 3 auto-fixed (1 bug, 2 missing critical), 5 documented departures. **Impact:** the plan's contracts hold; `AVOID_R` is 16 where the plan's artifact list implies 5, and `AVOID_GAIN` is a constant the plan does not list.

## TDD record (Task 2)

- **RED (`e850f1d`):** six checks added. Raw run of `node tests/mp-sim.mjs`: exit 1, 97 PASS (every earlier check), 6 FAIL:
  - `bedroomBulletStopsOnDesk` - `desk.hits: 1`, bullet ended at x -105 (expected 0 hits, spent at the panel)
  - `bedroomBulletStopsOnBedding` - `bed.hits: 1`, ended at y -5.4
  - `bedroomMissileBurstsOnDesk` - `hits: ["missile"]`, ended at x -107.1
  - `bedroomMissileLosesLock` - `lostAt: -1` (the engine's own `cover` was already `desk.leftPanel`)
  - `bedroomBotsFlyTheRoom` - `top: 148` (the ceiling clamp), no `adapter.volume`
  - `bedroomAcquireNeedsLineOfSight` - `behind.heldAt: 1` (taken through the panel on the first step)
- **Semantic assessment:** each target check ran to its end and failed on the assertion for the planned behaviour; none failed on a load error, a missing export or a fixture fault, and every pre-existing check passed in the same run.
- **Classifier:** `gsd-tools check tdd-red-evidence` was not run. The project's tests print `PASS` / `FAIL` lines, none of the formats the classifier reads, and `workflow.tdd_mode` is off, so no gate asked for it. The evidence above is the raw output and my reading of it, not a machine verdict.
- **GREEN (`c3c9b57`):** all six pass, plus `bedroomGhostStopsOnDesk`. The first green run used the plan's ray numbers; the sweep then moved `AVOID_R` and added `AVOID_GAIN` before the commit (deviation 1).
- **REFACTOR:** none as a commit; the ray loop's array destructuring became indexed reads before the GREEN commit (no result changed: the 32-seed sweep was identical before and after).
- **Task 3's checks** were written after their implementation. Each was mutation-checked in the working tree and the file restored: the contact test reading `clock` instead of `world.toEpoch(clock)` fails `bedroomFanKillsOnTime`; a cooldown of 1 frame fails `bedroomSoftBedding`; soft treated as hard fails `bedroomSoftBedding`.

## Notes for later plans

**API as built**

- `world.volume` (ace.js): `{ ceiling, groundMargin, ceilingMargin, patrolY, avoid(p, fwd, aheadUnits, des), blocked(a, b) }`. `avoid` is called at the end of `applySafety`, after the floor, roof, map-edge and arena lines and before `des.normalize()`; it must not normalise. `blocked` takes two Vector3-likes.
- `sim.adapter.volume` exists only when `world.solids` does. The brain reads it afresh on every call, so `sim.adapter.volume.avoid = () => {}` switches steering off for one sim (the tracer and Task 3's checks rely on it).
- roomSim exports: `SOFT_HP 8`, `SOFT_CD 30` (frames), `SOFT_SLOW 0.6`, **`AVOID_R 16`**, **`AVOID_GAIN 3`**, `AVOID_RAYS` (frozen `[[0, 0], [0.35, 0], [-0.35, 0], [0, 0.26], [0, -0.26]]`: nose, right, left, up, down). Bot record: `softAt` (frame of the last HP cost, cleared on respawn and restart), `softHits` (HP costs, never reset).
- `createCombat({ ..., obstacles })`: `{ blocks(ax, ay, az, bx, by, bz, r, nowMs), ceiling }` or null. `nowMs` is the sim clock; roomSim maps it with `world.toEpoch`. Radii: bullets 0, missiles 1, ghosts 1, lines of sight 1.
- `botDown.solid` can now be a soft solid's id (a bot worn down on bedding), always with `crash: true`, `by: null`.
- Fan ids, confirmed against the engine: a blade is `fan`, the hub `fan.hub`, the rod `fan.rod`; the shell is `room`.

**Behaviour to know**

- **A held target is kept through cover.** Only new targets and missile locks ask `blocked`. A bot that already chases a human who ducks under the desk keeps flying at them (and `avoid` then steers it round the desk). Plan 03's objective layer is where a held target is dropped or the exits are cut off.
- **A missile's lost lock is permanent** (`decoyed = true`, as with flares): it flies straight on and bursts on the next solid. `SNAP.m` then carries `targetId null`, as for a flare spoof.
- **`avoid` sees the fan where it stands now.** Blades are not led, so a bot dogfighting through the disc can be swept: with respawns the fan is the largest remaining furniture killer (6 of 14 over 32 seeds x 60 s). Plan 03's fan gate has to time the pass itself, and a bot on the blade route will have `avoid` pushing against the blades it is waiting for: `adapter.volume.avoid` is one function for every bot, with no per-bot off switch yet.
- **Ray radius 16 in passages.** Under the bed (82 u of air) the centre has a 50 u band in which no up or down ray is blocked; mid-gap is y -9, and the brain's own floor rule pulls up below y -32 (floor + `groundMargin` 18). A route node much off mid-gap will be fought by the rays. Under the desk there is room to spare.
- **Bots never touched bedding in free flight** (`softHits` 0 in every sweep), so `ctf-balance`'s soft count will read 0 unless a route skims the bed.
- **Soft contact collapses speed.** Pressing into bedding a bot settles near 0.04 u a frame, touching about every 9 frames, and dies after 13 costs (about 7.3 s for 100 HP). Its turn rates are per frame, so at that speed it turns almost on the spot: with `avoid` on it leaves by itself.
- **Mid-air collisions dominate the room** until roles spread the bots: 8 of ten in the check's 30 s. Do not read a low survivor count as a furniture problem; count `solid`.
- **The altitude clamp (ceiling - 2 = 773) is above the shell's kill line for a bot's centre (770).** What keeps bots off the ceiling is the roof rule at 755 and the up ray, not the clamp.

**Numbers that moved**

- `bedroomRoomRuns`: 0 downs, 10 living (was 1 death on `pc`).
- `tests/mp-sim.mjs`: 107 checks (was 97).
- The tracer's frame did not move: 141, x -235.49.

**Traps**

- `updateHuman` records a pose only when the position changes; a still human is unknown to the hit window after `POSE_EXTRAPOLATE_MS` (150 ms). Tests that need a still target hand `combat.step` their own humans map.
- A rallying bot acquires only within `RIVAL.nearAwareness` (150); at exactly 150 u that is a boundary. The line-of-sight check uses `rally: false` and sets `ai.waypoint` by hand.
- Flying a bot level along x = 0 at the blade height ends on the hub unless a blade comes first; at 0.76 u a frame it spends 3.7 s in the annulus against a blade every 2.25 s, so a blade always does.
- The scratch harness and its sweeps are not in the repository. Plan 07 measures cost and toll properly; the figures here are first readings.

## Issues Encountered

None beyond the deviations above. No stop rule or precondition fired (Chrome was present for Task 1).

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 08-03 (routes, passages, exits, the fan gate): bots fly the room, see nothing new through furniture, and their weapons respect it.
- No blockers. Three things for 08-03's planner, all under "Behaviour to know": a held target is kept through cover; `avoid` has no per-bot off switch and does not lead the fan's blades; ray radius 16 leaves a 50 u band under the bed.
- CTF-04 is not marked complete in REQUIREMENTS.md: later plans of this phase declare it too (`requirements.ready-ids`: 0 of 1 ready).

## Self-Check: PASSED

- Modified files exist: `src/sim/ace.js`, `src/sim/aceMissile.js`, `server/sim/roomSim.mjs`, `server/sim/combat.mjs`, `tests/mp-sim.mjs`.
- Commits exist on this branch: `d0a42b5`, `e850f1d`, `c3c9b57`, `9bd079e`; `git rev-list --count 3fb15a2..9bd079e` = 4; `check evaluation-scope --plan 08-02` resolves them.
- Every task's acceptance criteria were re-run after its task; the plan-level verification was re-run on the final tree (table above).

---
*Phase: 08-bedroom-ctf-map*
*Completed: 2026-10-11*
