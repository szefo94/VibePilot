---
phase: 01-server-run-bots-in-tdm
plan: 05
subsystem: server-sim
tags: [room-sim, bot-director, fixed-step, chaser-cap, bot-hit-validation, headless, multiplayer]

requires:
  - phase: 01-03
    provides: "src/sim/ace.js createAce/stepAce/rewardAce behind the world adapter; src/sim/heightField.js; src/sim/rng.js mulberry32"
  - phase: 01-04
    provides: "protocol v12 BOT_FLAGS and UNIT_WEAPONS; the RoomWorld contract (ready, heightAt, pickups, units) from server/world.mjs"
provides:
  - "server/sim/roomSim.mjs: createRoomSim({ world, rng, onEvent }) with addBot, removeBot, respawnBot, downBot, creditKill, setHumans, updateHuman, step, advance, playerHit, snapshot, roster; STEP_MS, MAX_CATCHUP, MAX_CHASERS, BOT_XP, BOT_HIT_CAPS, BOT_HIT_BUDGET_PER_S, BOT_HIT_TOLERANCE, BOT_HIT_REACH, BOT_HIT_HISTORY_MS, RAM_RANGE"
  - "server/sim/botDirector.mjs: createBotDirector(sim, rng) with slots, sync(humansPerTeam, now, humanNames), tick(now); BOT_SLOTS, SPAWN_CLEARANCE"
  - "src/net/teamFlag.js: FLAG, flagTopY, flagWaypoint(rng, ground, out), flagPatrol(ground) (pure; src/mp/flag.js can switch to it in Plan 06)"
  - "src/net/callsigns.js: CALLSIGN_FIRST, CALLSIGN_SECOND, pickCallsign(rng, taken) (pure; src/mp/callsigns.js can re-import the words)"
  - "tests/mp-sim.mjs: 17 headless checks, run by npm run test:mp after mp-server.mjs"
affects: [01-06, 01-07, 01-08, server.mjs room tick, SNAP bots, BOT_ROSTER, BOT_HIT handling, Phase 2 Pi benchmark]

actuals:
  tokens: 14000    # chars/4 over git diff 93e9a95..2b35a62 (55999 chars)
  tasks: 3
  commits: 3       # MEASURED: git rev-list --count 93e9a95..HEAD before the docs commit
plan_head_before: 93e9a95b8b78217669e3c33ca099174e31a5fb12
plan_head_after: 2b35a62ebf53e74d67964ade72fe0fd3c9a90522

tech-stack:
  added: []
  patterns:
    - "Server world adapter: roomSim builds one adapter per room around src/sim/ace.js; every rng draw is the room's mulberry32, in stable bot-id order, so one seed gives one match"
    - "Exact fixed-step accumulator: time owed is kept in 1/60 ms units (one step = 1000), so integer-ms advance() calls step exactly floor(elapsed × 60 / 1000) times with no float drift"
    - "Seams as documented no-ops: fireGun (already counts shots and sets the SNAP firing bit), launchMissile, incoming, farmUnits, dropBomb, unitHit — Plans 07/08 fill them without changing the adapter shape"
    - "Validation limits derived from the game's own numbers (peak player damage, weapon speed × life, bot hit shape), not guessed"

key-files:
  created:
    - "C:/Programowanie/VibePilot/server/sim/roomSim.mjs"
    - "C:/Programowanie/VibePilot/server/sim/botDirector.mjs"
    - "C:/Programowanie/VibePilot/src/net/teamFlag.js"
    - "C:/Programowanie/VibePilot/src/net/callsigns.js"
    - "C:/Programowanie/VibePilot/tests/mp-sim.mjs"
  modified:
    - "C:/Programowanie/VibePilot/package.json"

key-decisions:
  - "MAX_CHASERS = 2: two bots keep a human busy (one on the six, one cutting the turn) without five piling on. The count is taken when a bot looks (other living bots' ai.targetId), so a later bot in the same step sees an earlier one's pick and the cap holds within a step. A bot already chasing keeps its human"
  - "BOT_HIT_CAPS = { bullet: 14, missile: 1050, bomb: 525, napalm: 197 }: one hit at the peak player damage multiplier (8.75, reached at level 45 by the progression.js formula) × 1.5. These are larger than RESEARCH A9's guess ({10, 400, 240, 60}), because a level-45 missile really does 700"
  - "BOT_HIT_BUDGET_PER_S = 3746: what a peak-level player can land in one second (15 gun rounds, a missile pair, two bombs, two napalm ticks = 2497) × 1.5, in fixed one-second windows per shooter; a hit is clamped to what is left, then refused"
  - "BOT_HIT_TOLERANCE per weapon (bullet 34, missile 59, bomb 84, napalm 89) = the bot hit shape (wingHalfSpan 14 + wingRadius 5) + the weapon's splash radius + 15 slack, against every bot pose in the last 300 ms plus the current one"
  - "BOT_HIT_REACH per weapon (bullet 536, missile 1562, bomb 694, napalm 1126) = (weapon speed + the shooter's dive speed 1.44) × weapon life + 50: the shooter keeps flying while its shot travels, so speed × life alone would refuse legitimate long shots"
  - "Spawn clearance is part of the first fill too: without it two bots spawned 11 units apart and collided on step 1. After 12 random redraws the director tries fixed rings just outside the 250-unit respawn disk (no rng draws), then the roomiest point it saw"
  - "Ram (BOT_HIT ram: true) is accepted from any team, as the host code did (it ran before the friendly-fire check): two aircraft collide whatever their colours. It needs the shooter within RAM_RANGE = 40 of a recent bot pose"
  - "Down bots stay in sim.bots (alive false) so roster() keeps them and the director respawns them with the same record; snapshot() lists living bots only"

patterns-established:
  - "Headless server-sim tests: a synthetic RoomWorld (hilly islets under the team spawns, sea round the flag) in tests/mp-sim.mjs; seeded, deterministic, under 5 s"
  - "Parity proof for fixed stepping: same seed, advance() at 20 Hz or jittered vs a plain step(1) loop, compared with Object.is on every pose component"

requirements-completed: [BOT-02, BOT-04, BOT-05, BOT-06, BOT-07]

coverage:
  - id: D1
    description: "A full TDM match of 10 server bots flies headless with the shared ace brain over a room height field: finite poses, every bot moves, bots engage enemies"
    requirement: BOT-05
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#headlessMatchFlies (1800 steps, moved 932-1414 per bot, 10 bots engaged)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Team slots 1 ace / 2 average / 2 weak from RIVAL_SKILL, stored per bot; the weakest leave first for humans, the ace stays; unique pool callsigns never equal to a human name"
    requirement: BOT-05
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#tiersPerTeam, #weakestLeaves, #namesUnique, #rallyToFlag, #snapshotShape"
        status: pass
    human_judgment: false
  - id: D3
    description: "3 s respawn keeping level, max HP and XP; kill XP levels bots through rewardAce; spawns clear of aircraft and terrain"
    requirement: BOT-05
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#respawnAfter3s, #levelKeptOnRespawn, #killCreditLevels, #spawnClear"
        status: pass
    human_judgment: false
  - id: D4
    description: "No more than MAX_CHASERS = 2 bots chase one human; chasers keep their target"
    requirement: BOT-06
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#chaserCap (1800 steps, max 2, at the cap 1717 steps, filter checked per bot at the cap)"
        status: pass
    human_judgment: false
  - id: D5
    description: "60 Hz fixed-step accumulator bit-identical to a plain dt = 1 loop (steady and jittered), MAX_CATCHUP = 6, 144 Hz partial steps within the band"
    requirement: BOT-04
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#accumulatorParity, #jitterParity, #maxCatchup, #browserLikeBand (speed ratio 1.02, shot ratio 0.885 over six matches)"
        status: pass
    human_judgment: false
  - id: D6
    description: "No stepping without humans (or before the World Manifest), and no catch-up burst when a human arrives"
    requirement: BOT-07
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#pausedWithoutHumans"
        status: pass
    human_judgment: false
  - id: D7
    description: "Player hits on bots validated: shooter, alive, team, weapon, per-message cap, per-second budget, hit point vs 300 ms of bot poses, reach, ram, kill report"
    requirement: BOT-02
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#botHitValidation (15 sub-checks)"
        status: pass
      - kind: integration
        ref: "npm run test:mp: 90 PASS (73 mp-server + 17 mp-sim), exit 0"
        status: pass
    human_judgment: false

duration: 11min
completed: 2026-10-02
status: complete
---

# Phase 1 Plan 05: The headless room simulation (server bots fly a TDM match) Summary

**The server can now fly a whole TDM match of 10 tiered, named bots with the single-player ace brain. Everything runs headless: no sockets, no DOM. `server/sim/roomSim.mjs` is the world adapter and the room's bookkeeping. It steps at exactly 60 Hz with dt = 1, bit-identical to a plain loop, and stops stepping when no humans are in the room. It also checks player hits on bots against caps, a per-second budget and 300 ms of bot pose history. `server/sim/botDirector.mjs` fills each team 1 ace / 2 average / 2 weak, removes the weakest bot first when a human joins, respawns downed bots after 3 s with their level kept, and caps the bots chasing one human at two.**

## Performance

- **Duration:** about 11 min
- **Started:** 2026-10-02T20:29:01Z
- **Completed:** 2026-10-02T20:40Z
- **Tasks:** 3
- **Files modified:** 6 (5 created, 1 modified)

## Accomplishments

- `src/net/teamFlag.js` and `src/net/callsigns.js` are pure modules that the browser and the server can share. They hold the flag geometry with `flagWaypoint(rng, ground)` (the draw order is the same as `flag.js`) and the 400-name callsign pool with `pickCallsign(rng, taken)`.
- `server/sim/roomSim.mjs`:
  - One world adapter per room, built around `stepAce(ace, 1, adapter)`. It gives each bot its tier, normal difficulty, terrain from the RoomWorld, pickups (wrapped once into items with `.position`), and targets/traffic of the other team. Bot-vs-bot mid-air collisions take down both bots with no credit. `fireGun` records each shot for the SNAP firing bit.
  - The file contains no flight math (the `rotateX/Y/Z|applyQuaternion` count is 0).
  - Also: `snapshot()` in the v12 SNAP shape, `roster()`, `creditKill`, `downBot`, `respawnBot`, `advance(now)` and `playerHit(shooterId, msg, now)`.
- `server/sim/botDirector.mjs`:
  - Team fill and trim by `BOT_SLOTS`, with names from the room rng.
  - A downed bot respawns `LIMITS.respawnMs` (3 s) later with the same id, name, tier, level and XP.
  - Spawn points keep `SPAWN_CLEARANCE = 90` from every aircraft and `RIVAL.groundMargin` above the terrain.
- `tests/mp-sim.mjs` has 17 checks, all PASS. `npm run test:mp` now runs mp-server and then mp-sim: 90 PASS, exit 0. Lint is clean.

## Task Commits

1. **Task 1: Headless TDM match end to end (tracer)**, `094a97c`. Tracer gate: lint and `node tests/mp-sim.mjs` (5/5) passed again on the committed tree before Task 2 started.
2. **Task 2: Bot management (TDD)**, `574dd15`. RED came first: the test file failed on the missing `MAX_CHASERS` export. GREEN: 11/11.
3. **Task 3: Accumulator, pause, pose history, BOT_HIT validation, test:mp (TDD)**, `2b35a62`. RED came first: the missing exports. GREEN: 17/17, and `npm run test:mp` gave 90 PASS.

**Plan metadata:** the docs commit on `multiplayer` (docs(01-05)).

## Files Created/Modified

- `server/sim/roomSim.mjs` (new): room simulation and the server world adapter
- `server/sim/botDirector.mjs` (new): team slots, names, spawns and respawns
- `src/net/teamFlag.js` (new): pure flag geometry and waypoints
- `src/net/callsigns.js` (new): pure callsign pool and picker
- `tests/mp-sim.mjs` (new): 17 headless checks
- `package.json`: `test:mp` is now `node tests/mp-server.mjs && node tests/mp-sim.mjs`

## Decisions Made

See `key-decisions` in the frontmatter. These are the numbers the plan asked to record:

- **MAX_CHASERS = 2.** Two bots keep a human busy, but five can't pile on. A bot already chasing keeps its target. The count is taken at the moment a bot looks, so the cap also holds within a single step. In the 1800-step test, the cap was reached on 1717 steps and never exceeded.
- **BOT_HIT_CAPS** are derived from `progression.js`. The damage multiplier peaks at 8.75 (level 45). One peak-level hit × 1.5 gives bullet 14, missile 1050, bomb 525 and napalm 197.
- **BOT_HIT_BUDGET_PER_S = 3746**: everything a peak-level player can land in one second, × 1.5.
- **BOT_HIT_TOLERANCE**: the bot's hit shape (19) plus the weapon's splash radius plus 15.
- **BOT_HIT_REACH**: (weapon speed + the shooter's dive speed) × weapon life, + 50.
- **RAM_RANGE = 40**, and **BOT_HIT_HISTORY_MS = 300**.
- **BOT-04 band, measured:**
  - Stepping at dt = 60/144 (a 144 Hz browser) instead of dt = 1 keeps mean speed within ±4 %.
  - Guns fire a little less often at 144 Hz: shot ratio 0.84–1.0 over four sets of six matches. The likely cause is that the brain's frame cooldowns (gunInterval 5, burstPause 50) cross zero on the partial step after the exact frame.
  - One three-match set reached 0.66, so a single fight is too chaotic to compare. The check sums six matches.
  - The fixed-step server path itself is exact (`Object.is` on every pose component).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] RoomWorld pickups are bare points; the brain wants items with `.position`**
- **Found during:** Task 1, first run (`usePickups` threw on `item.position`)
- **Fix:** The adapter wraps `world.pickups` once per pickups object (WeakMap) into `{ position }` items. Each item stays stable, so the brain's per-item cooldown map still works.
- **Files modified:** server/sim/roomSim.mjs
- **Commit:** 094a97c

**2. [Rule 1 - Bug] Bots spawned on top of each other and collided on step 1**
- **Found during:** Task 1 (headlessMatchFlies: two bots moved 0–1 units). `b4` and `b5` spawned 11 units apart.
- **Fix:** The aircraft spawn clearance (`SPAWN_CLEARANCE = 90`), planned for Task 2, went into the director's `spawnPoint` in Task 1, because the first fill needs it too. Task 2's spawnClear check covers it.
- **Files modified:** server/sim/botDirector.mjs
- **Commit:** 094a97c

**3. [Rule 1 - Bug] 12 random redraws could all land in a crowded spawn area**
- **Found during:** Task 2 (spawnClear failed on 2 of 3 extra seeds: nearest aircraft 39 and 66 units away)
- **Fix:** After the redraws, the director tries fixed rings at 300/380/460 around the team's start (16 headings each, no rng draws). If none of those is clear either, it uses the roomiest point it saw. spawnClear now passes on 7 seeds.
- **Files modified:** server/sim/botDirector.mjs
- **Commit:** 574dd15

**4. [Rule 1 - Bug] A respawned bot with 0 XP lost its `xp` field**
- **Found during:** Task 2 (levelKeptOnRespawn: `0` before, `undefined` after)
- **Fix:** `makeAce` always stores `ace.xp`.
- **Commit:** 574dd15

**5. [Plan refinement] Weapon reach includes the shooter's own travel**
- The plan's "speed × life + 50" measures from the shooter's *latest* pose. A shooter keeps flying while its shot travels, so the shooter's dive speed is added to the weapon speed. Bombs use the fall time from the ceiling; napalm adds its burn time. All numbers are listed above.

**6. [Plan refinement] Extra exports and API members**
- `respawnBot`, `BOT_HIT_REACH`, `BOT_HIT_HISTORY_MS`, `RAM_RANGE`, `SPAWN_CLEARANCE`, `sim.adapter` (for tests) and `sim.clock`.
- `downBot(id, by, { crash, now })` takes an optional options object.
- The botDown event also carries `lvl`, which the killer's XP needs (BOT_XP × victim level).

---

**Total deviations:** 6 (4 bugs in my own new code fixed before commit, 2 plan refinements)
**Impact on plan:** None on scope. Every planned artifact, export, check and acceptance criterion holds, and no file outside `files_modified` changed.

## Issues Encountered

- Git warns that LF becomes CRLF on the new files, as in earlier plans.
- The BOT-04 band is a statistical check. It is deterministic (seeded), but a different seed set could land outside ±30 % on shots. See Decisions for the measured spread.

## Known Stubs

None that stop the plan's goal. The adapter seams `fireGun` (counts shots only), `launchMissile`, `incoming`, `farmUnits`, `dropBomb` and `unitHit` are documented no-ops by design. Plans 07 and 08 fill them, as the plan's interfaces section specifies.

## Threat Flags

None beyond the plan's threat model. `playerHit` is the T-01-14/T-01-15 mitigation, `MAX_CATCHUP` and the pause are T-01-16, and the fixed callsign pool is T-01-17. No packages were added (T-01-SC).

## User Setup Required

None. Commits are local only, and nothing was pushed.

## Next Phase Readiness

- Plan 06 can create one RoomSim per TDM room once `room.world.ready`. It should:
  - call `sim.setHumans` and `sim.updateHuman` from accepted STATE reports, and `director.sync([red, blue], now, names)` on join/leave;
  - call `director.tick(now)` and `sim.advance(now)` in the 20 Hz tick, then put `sim.snapshot()` into SNAP and `sim.roster()` into BOT_ROSTER;
  - route BOT_HIT to `sim.playerHit(c.id, m, now)`, and score `botDown` events (`by` = killer id, null for crashes and rams).
- Bot-vs-bot kill XP: call `sim.creditKill(killerBotId, BOT_XP × event.lvl)` once Plan 07 attributes bullet kills. Use `PVP_KILL_XP` for player kills.

---
*Phase: 01-server-run-bots-in-tdm*
*Completed: 2026-10-02*

## Self-Check: PASSED
