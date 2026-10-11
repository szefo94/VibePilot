---
phase: 08-bedroom-ctf-map
plan: 07
subsystem: test
tags: [sim-bench, cpu-cost, phase-gate, bedroom, ctf, browser-suites, hold]

# Dependency graph
requires:
  - phase: 08-bedroom-ctf-map
    provides: "Plans 01-06 - the solid-volume engine, bots and weapons that play by the solids, routes and the fan gate, landing spots and the bedroomCaptureRate gate, the Map rule and protocol 14, the server that plays the map"
provides:
  - "tests/sim-bench.mjs --map islands|bedroom: a bedroom room (bedroomWorld, ARENAS.bedroom, bot director, flag engine, objective layer) timed with the same instrument as the islands rooms"
  - "the phase gate on one tree: every suite's command, exit status, counts, time and the CPU reading before it (below)"
  - "the 'Numbers for 8.1' block"
affects: [08.1, 08.2]

# Actuals
actuals:
  tokens: 3350      # chars/4 over the realized diff (git diff plan_head_before..plan_head_after = 13405 chars)
  tasks: 2
  commits: 3
plan_head_before: 1e5cfda5bb089f6c6ffdc746ad2727f9e8d0012c
plan_head_after: 514dccf2f71590b5b9d9d4470b0643c82fe9f9fb

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A bench option that changes the workload is gated on one constant (BEDROOM) read in three places; the default path keeps the instructions it had, proved by the unchanged pose checksum"

key-files:
  created: []
  modified:
    - tests/sim-bench.mjs
    - tests/mp-browser.mjs
    - .planning/phases/08-bedroom-ctf-map/deferred-items.md

key-decisions:
  - "The bedroom bench room is what the balance harness assembles (flag engine stepped every 3rd sim step with every plane's pose, the objective layer, a downed bot lets its flag go), so its cost includes the layer that Plan 02's scratch reading (23.4 us, no flags, no objective) did not"
  - "The two scripted humans circle at the start height, radius 60, round their team's start centre, 0.5 u a frame (angle i/120)"
  - "Two Phase 4 rotation checks in tests/mp-browser.mjs got longer waits (orchestrator-authorised deviation, below); coopWaveHud and every assertion untouched"

requirements-completed: [CTF-01, CTF-02, CTF-03, CTF-04, MATCH-05]

coverage:
  - id: D1
    description: "The bedroom room's CPU cost per step is a measured number from the project's own instrument; the islands run is unchanged (same checksum, same JSON keys)"
    requirement: CTF-04
    verification:
      - kind: other
        ref: "node tests/sim-bench.mjs --quick --json (checksum 26c69655, no map key) and node tests/sim-bench.mjs --quick --map bedroom --json (map bedroom, checksum 99d93e78)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The whole Phase 8 gate is green on one tree: lint, check, test:sim, test:mp, the islands md5, the 128-seed bedroom run fair, the golden aceTrace and both browser suites"
    requirement: CTF-01
    verification:
      - kind: other
        ref: "see 'The phase gate' table: every command, exit status, counts, time"
        status: pass
    human_judgment: false
  - id: D3
    description: "Whether the bedroom gate's thresholds, the tunnel under the desk, the commitR 1500 rule and the other earlier decisions are the right ones"
    verification: []
    human_judgment: true
    rationale: "Open owner decisions carried forward from Plans 03 and 04 (listed under Next Phase Readiness); this plan measures, it does not decide them"

# Metrics
duration: about 60 min (of which test:mp-browser 22.6 min and test:browser 8.7 min)
completed: 2026-10-11
status: complete
---

# Phase 8 Plan 07: The CPU cost of the bedroom and the phase gate Summary

**`tests/sim-bench.mjs --map bedroom` times a full bedroom room (solids, fan, flags, objective layer) at 22.47 us per room-step against the islands' 9.75 us (2.30x, on this Apple M4), and every suite of the project is green on the finished Phase 8 tree: 368 PASS in `test:mp`, 112 in `test:sim`, 78 in `test:browser`, 84 in `test:mp-browser` (exit 0, first run), the islands md5 unchanged, the golden trace 181 / 181 / 181, and the 128-seed bedroom split fair (66 : 83).**

## Performance

- **Duration:** about 60 min (two long browser suites: 8.7 min and 22.6 min)
- **Tasks:** 2 (the bench option; the gate)
- **Files modified:** 3 (`tests/sim-bench.mjs`, `tests/mp-browser.mjs` by authorisation, `deferred-items.md`)
- **Model:** sonnet (as dispatched; no escalation rule fired: no failing gate, no unexplained result, one authorised deviation)

## Accomplishments

- The solids' CPU cost is a number from the project's own instrument. The bedroom room costs 2.30 times the islands room per step and per bot-step; per SNAP encode they are equal (10.27 us both).
- Every suite of the phase gate was run alone, in the plan's order, with the machine at about 88 % idle, and each is green. No suite needed a rerun.
- The two rotation checks that failed once each in Plan 05's browser runs now wait the way the suite waits elsewhere; the full `test:mp-browser` passed on its first run with them (84 PASS, 0 FAIL, "all passed").
- The islands are byte-identical and the bedroom's deterministic lines read exactly as Plans 04 to 06 recorded them.

## Task Commits

1. **Task 1: sim-bench `--map bedroom`** - `7a472c2` (feat)
2. **Authorised deviation: two waits in `tests/mp-browser.mjs`** - `a79002d` (test); the entries in `deferred-items.md` marked resolved - `514dccf` (docs)
3. **Task 2: the phase gate** - no code change; its evidence is this file (the SUMMARY commit)

`git rev-list --count 1e5cfda..514dccf` = 3 (measured from the ledger at the time of writing).

## Task 1: the bench

`tests/sim-bench.mjs` gained `--map islands|bedroom` (default islands; anything else exits 1 with a message).

A bedroom room is: `bedroomWorld()` (the real authored solids and fan), `createRoomSim({ world, rng, onEvent, levelCap: MODES.ctf.levelCap, arena: ARENAS.bedroom })`, `createBotDirector(sim, rng, { teamSize, arena })`, `createFlags({ arena, heightAt })`, `createObjective({ arena, flags, sim })` attached with `sim.setObjective`. Every 3rd sim step the flag engine is stepped (50 ms) with every plane's pose, humans by `p<id>`, then the bots, as `tests/ctf-balance.mjs` does it, and the flag events are handed to the objective layer (a capture also calls `setScore`; a `botDown` lets its flag go). That flag work is inside the timed room-step. The two scripted humans circle at `ARENAS.bedroom.starts.y` (450), radius 60, round their team's `arenaSpawn` centre, alive.

The islands path is untouched: same room, same flight, same checksum.

| Check | Result |
|-------|--------|
| `node tests/sim-bench.mjs --quick --json` | one line, no `map` key, keys as before, checksum `26c69655` |
| the same on the original file (`git show HEAD:tests/sim-bench.mjs`, run from a scratch copy) | checksum `26c69655`, the same |
| `node tests/sim-bench.mjs --quick --map bedroom --json` | `"map":"bedroom"`, finite numbers, checksum `99d93e78`, deterministic |
| full `node tests/sim-bench.mjs` | islands checksum `08a706fa`, deterministic, PASS |
| full `node tests/sim-bench.mjs --map bedroom` | bedroom checksum `d49c0145`, deterministic, PASS |

### Measured cost (Apple M4, 10 cores, Node v24.14.1; 4 rooms x 20 s, 3 runs after a 5 s warm-up, median; 5 a side = 8 bots + 2 humans a room)

CPU before each run: islands 2.49 % user, 9.14 % sys, 88.35 % idle; bedroom 3.38 % user, 9.51 % sys, 87.10 % idle.

| | us / room-step | us / bot-step | us / SNAP encode | SNAP bytes | one room at 60 Hz |
|---|---|---|---|---|---|
| islands | **9.75** (runs 13.07, 9.75, 8.96) | 1.22 | 10.27 | 1033 | 0.06 % of a core |
| bedroom | **22.47** (runs 30.43, 22.47, 21.46) | 2.81 | 10.27 | 1036 | 0.13 % of a core |
| ratio bedroom / islands | **2.30** | 2.30 | 1.00 | | |

RESEARCH's baseline was 10.8 us per room-step for the islands: this machine read 9.75 on this run. The first run of each triple is the slowest (warm-up of the JIT inside the process; the median discards it).

Ten bots a room (`--team-size 6`, 10 bots + 2 humans; no CPU reading was taken before these two runs): islands 12.37 us per room-step (1.24 per bot-step, SNAP 11.89), bedroom **27.10** us (2.71 per bot-step, SNAP 12.16), ratio 2.19. Plan 02's scratch reading was 23.4 us bedroom against 9.2 us islands with ten bots and no flag engine or objective layer; this instrument includes both, which is the likely reason for 27.1.

**The Pi figure is an assumption.** RESEARCH's factor of 3 to 5 between this Mac and the Pi 5 was not measured here. Applying it to the 5-a-side figures: the bedroom room costs 22.47 us x 60 = 1.35 ms of CPU per second of room time on the Mac plus about 0.2 ms for the 20 Hz SNAP encodes, so about 1.55 ms; times 3 to 5 that is about 4.7 to 7.8 ms of CPU per room-second, 0.5 to 0.8 % of a core. The islands room: 0.59 + 0.2 = 0.8 ms on the Mac, about 2.4 to 4.0 ms on the Pi. Real numbers need a run of `node tests/sim-bench.mjs --map bedroom` on the Pi itself (the instrument exists to be run there; the checksum proves identical work).

## The phase gate (Task 2)

Every command was run alone on the finished tree (`514dccf`, with the tree's code unchanged since `a79002d`), in the plan's order. `top -l 1 -n 0 | grep "CPU usage"` was read before each. No server was listening on 8000 or 8787 before or after.

| # | Command | Exit | Result | Time | CPU before (user / sys / idle) |
|---|---------|------|--------|------|-------------------------------|
| 1 | `npm run lint` | 0 | clean | | 2.3 / 9.14 / 88.82 % |
| 1 | `npm run check` | 0 | `145 modules checked, 0 problem(s)`; `preload list: 113 modules, 0 problem(s)` | 4 s with lint | |
| 2 | `npm run test:sim` | 0 | **112 PASS, 0 FAIL**; `PASS simLintClean {"files":7}` | 2 s | 2.5 / 9.46 / 88.47 % |
| 3 | `npm run test:mp` | 0 | mp-server 234 PASS + mp-sim 134 PASS = **368 PASS, 0 FAIL**; mp-server ends `all passed` | 69 s | 1.83 / 8.96 / 89.20 % |
| 3 | `node tests/mp-sim.mjs` alone (for its run time) | 0 | **134 PASS, 0 FAIL** | 12 s (mp-server by subtraction about 57 s) | 1.80 / 9.41 / 88.77 % |
| 4 | `node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json \| md5 \| grep -x ab2bf8692043c9727a8da49a368eb828` | 0 (grep) | printed `ab2bf8692043c9727a8da49a368eb828` | 4 s | 1.60 / 9.30 / 89.35 % |
| 5 | `node tests/ctf-balance.mjs --map bedroom --seeds 1..128 --seconds 300 --json` | 0 | `total` below; the inline fairness check (`total.fair === true`) exit 0 | 55 s | 2.16 / 9.43 / 88.40 % |
| 6 | `BROWSER_PATH=... node tests/browser-probes.mjs aceTrace` | 0 | `PASS aceTrace {"samples":{"easy":181,"normal":181,"hard":181},"pass":true}` | 29 s | 1.77 / 9.48 / 88.73 % |
| 7 | `BROWSER_PATH=... npm run test:browser` | 0 | **78 PASS, 0 FAIL**; includes `PASS spNoMp {"spRequests":114,"mpRequestsWithoutMp":[],"mpIndexWithMp":true,"pass":true}` and `PASS aceTrace` (181 / 181 / 181) again | 519 s | 3.95 / 10.67 / 85.37 % |
| 8 | `BROWSER_PATH=... npm run test:mp-browser` | 0 | **84 PASS, 0 FAIL**, last line `all passed`; `PASS rotationSwitchOnClient`, `PASS rotationCycleScreen`, `PASS coopWaveHud`, `PASS pickerCountsPlayersAndBots`, `PASS ctfCreateRoomLabel`, `PASS noPageErrors []` (twice) | 1353 s (22.6 min) | 1.54 / 8.88 / 89.57 % |

`BROWSER_PATH` was `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`. No suite failed, so no rerun was made. `coopWaveHud`, the Phase 4 flake that failed once in Plan 05's baseline run, passed in this one; that is one run, not a fix. `tests/fixtures/ace-trace.json` is untouched (md5 `a594b6801b69b304a99a33bf43ad3d32`, `git diff` against the start of the phase empty).

The task's own chained `<automated>` command was not run as one line; its parts (steps 1 to 6) were each run alone on the same tree, with the same results, and the fairness check is the exact inline script of the plan fed the step 5 JSON.

### Deterministic gates against what Plans 04 to 06 recorded

| Gate | Recorded | This run |
|------|----------|----------|
| islands md5 | `ab2bf8692043c9727a8da49a368eb828` | the same |
| `ctfCaptureRate` | 1.25, 8 / 12, medianFirst 118.9, pickups 55, wallDeaths 0 | the same line |
| `bedroomCaptureRate` | 1.38, 14 / 16, medianFirst 101.8, pickups 117, 0.042, fan 0.012, softHits 4, teams [9, 13], fair | the same line |
| bedroom 128 seeds | `total` of 08-04-SUMMARY (M128) | **identical string** (checked with `includes` against the summary's text) |

The bedroom 128-seed `total`: `perMatch` 1.16, `withCapture` 100 / 128, `medianFirst` 137.9 s, `pickups` 955, `catches` 74, `drops` 750, `returns` touch 632 / timer 12 / outside 50, deaths fire 2325 / collision 2612 / crash 4 / wall 0 / solid 265 / fan 72, `solidPerBotMinute` 0.043, `fanPerBotMinute` 0.012, `softHits` 11, `botMinutes` 6135.38, `teamCaptures` [66, 83], `teamBalance` 0.114, `fair` true. The thresholds are not re-applied to this run (the plan says so); `bedroomCaptureRate` holds them on 16 seeds.

## Numbers for 8.1

HOLD — DO NOT PUSH master UNTIL PHASE 8.1 SHIPS. Pushing master updates the live game: on protocol 14 the always-open ctf lobby is the bedroom (LOBBY_RULES.ctf.map) and no page can draw the room until 8.1, so the live lobby would show the islands under bedroom flags with invisible furniture killing bots. One-value revert if a push is needed earlier: LOBBY_RULES.ctf.map = 'islands' in src/net/protocol.js (protocol 14 itself is harmless to push: every client reloads once).

**The room, as built (`ARENAS.bedroom`, `src/sim/bedroom.js`)**

- Shell: x -412.5 to 412.5, y -50 (floor) to 775 (ceiling), z -825 to 825. `bounds` x 412, z 825. `patrolY` 450, `starts.y` 450, `starts.back` 70, `abreast` 30, `groundMargin` 18, `softInset` 40, `caution` 0.
- 55 solid primitives (52 hard, 3 soft: `bed.mattress`, `curtain`, `plush`); 11 landing spots; 5 passages (`underBed`, `underDesk` routed; `behindMonitor`, `chandelier`, `chairBase` not); routes: three attack routes and one carry route a team.
- Flags: Red at (0, 115, -650) on the mattress top (cloth 218, aim 261); Blue at (0, 247, 650) on the bare desk top (cloth 350, aim 393). Sites 1300 u apart (27.08 s at 48 u/s). A flag rests on the floor at y -48.5.
- Key furniture: desk top 247, the left panel hangs from y 40 on two feet (a 199 u wide, 90 u high opening under the west panel); under-bed gap 82 u; chair seat top 190, chair back y 160 to 420; the chandelier stem y 560 to 657; the keyboard z 700 to 750.
- Fan: centre (0, 660, 0), hub 14, tip 165, 4 blades, width 14, thick 6, period 9000 ms, phase 0. A blade passes a given angle every 2250 ms. **The fan's angle is a pure function of epoch milliseconds** (`fanAngle(tMs, fan)`: 0 at t = 0, pi/2 at 2250 ms, back to 0 at 9000 ms; measured about +z towards +x, `atan2(dx, dz)`); the server maps its sim clock with `world.toEpoch`, so a client has to use the server's epoch clock, not its own frame count.
- Hash of the whole row: **`6ae6188f`** (any retune of `src/sim/bedroom.js` moves it; no test pins the value).

**The wire (protocol 14)**

- `arenaWire(arena)` is a frozen 347-byte descriptor with exactly 15 keys, in order: `id, floor, ceiling, flags, starts, respawn, bounds, caution, softInset, groundMargin, patrolY, pickup, authored, solid, hash`. **Landings, solids, routes, passages, the room shell and the fan are NOT on the wire**: the client reads them from its own copy of `src/sim/bedroom.js` by arena id and checks `Object.hasOwn(ARENAS, m.arena.id) && arenaHash(ARENAS[m.arena.id]) === m.arena.hash` (`arenaHash` wants the whole row, not the descriptor).
- `rules.map` is a text key (`'islands'` | `'bedroom'`; an index also cleans); `net.js` `RULE_KEYS` are numeric, so 8.1 adds `map` as a text key. The rotation builder must pass `MODES.ctf.maps.indexOf(name)` to `encodeRotation` (a name is written as empty, which is the islands). The map alone in a rot string is five dots: `ctf.....1`.
- Every ctf room's rules hold `map` now, the islands too (`WELCOME.rules`, `MODE.rules`, `GET /rooms`). A rotation room's own `HELLO.rules.map` is never read; only the `rot` string picks a step's map.
- `WELCOME.world` reports the world in force (`'ready'` for a bedroom room at once). A rotation room standing in a bedroom ctf step still shows the manifest world's units (`UNIT_HIT`, `unitHp`): a page must hide them there. A bedroom room's WELCOME carries an empty `bots` roster, followed by a `BOT_ROSTER` that lists 9 (5 a side minus the one human): do not read the bot count from WELCOME.
- `DOWN { solid: true }` is the server's own word for a human pose accepted inside hard furniture (radius 1; the fan and soft solids never down a human). Bots' furniture deaths are the sim's `botDown.solid`, a string id (`'fan'` for a blade).
- A release's `{ type: 'return', reason: 'outside' }` also means "no landing spot in reach" (50 of 800 releases in the 128-seed run): do not word it as leaving the arena. A falling flag's `p0` is the slid point, up to 155 u from where its carrier went down. The flag's parachute falls through the fan's disc (the engine does not model the meeting).

**Cost, from the bench (this Mac; the Pi factor is an assumption)**: bedroom 22.47 us per room-step with 8 bots, 27.10 with 10; islands 9.75 and 12.37; ratio 2.30 and 2.19; about 1.55 ms of CPU per room-second on the Mac, about 4.7 to 7.8 ms on a Pi 5 if the research factor of 3 to 5 holds (not measured).

**Run times**: `node tests/mp-sim.mjs` 12 s (4.4 s in RESEARCH's baseline; the bedroom gate alone is 7 s of it), mp-server about 57 s, `npm run test:mp` 69 s, `test:browser` 519 s, `test:mp-browser` 1353 s, bedroom 128 seeds 55 s, bedroom 16 seeds 7 s.

**The checks Phase 8 added to `tests/mp-sim.mjs`** (39, from 95 to 134): `bedroomArenaRow`, `bedroomRoomRuns`, `bedroomBulletStopsOnDesk`, `bedroomBulletStopsOnBedding`, `bedroomMissileBurstsOnDesk`, `bedroomMissileLosesLock`, `bedroomGhostStopsOnDesk`, `bedroomBotsFlyTheRoom`, `bedroomAcquireNeedsLineOfSight`, `bedroomFanKillsOnTime`, `bedroomSoftBedding`, `bedroomHardIsDeath`, `bedroomPolesOnSurfaces`, `bedroomFlagFallFloor`, `islandsFlagsUnchanged`, `bedroomRoutesFlownSolo`, `bedroomFanGateTimes`, `bedroomFlagLandsOnDesk`, `bedroomFlagSlidesToSpot`, `bedroomFlagHomeFromDeadCorner`, `bedroomFlagUnderDeskGoesHome`, `bedroomFlagUnderBedGoesHome`, `bedroomAttackersFlyRoutes`, `bedroomPassageNoFight`, `bedroomFanHold`, `bedroomExitSplit`, `bedroomChaseApproach`, `bedroomLandedFlagsReached`, `bedroomLoopsCycle`, `bedroomCaptureRate`, `mapRuleWhitelist`, `mapRuleWire`, `rotationMapField`, `lobbyRules`, `protocolVersion14`, `arenaForRules`, `arenaWireShape`, `arenaHashStable`, `keepOutAuthored`. `tests/mp-server.mjs` gained seven (`bedroomRoomReady`, `bedroomMapWhitelist`, `bedroomLobbyDefault`, `bedroomPoseKills`, `bedroomWorldHashIgnored`, `bedroomRotationStep`, `bedroomRotationBack`: 227 to 234) and `protocolV12Rejected` became `protocolV13Rejected`. `tests/solids.mjs` has 25 checks.

## Files Created/Modified

- `tests/sim-bench.mjs` - the `--map` option, `makeBedroom`, `planes`, the flag step inside the timed room-step, `map` in the bedroom's result; header documented
- `tests/mp-browser.mjs` - the two waits (below); no other line
- `.planning/phases/08-bedroom-ctf-map/deferred-items.md` - two entries marked resolved with `a79002d`; the `coopWaveHud` entry left open

## Decisions Made

- The bedroom bench room includes the flag engine and objective layer, because that is what a bedroom ctf room runs on the server; a bench without them would under-report the cost (Plan 02's scratch reading did).
- The humans in the bedroom bench circle at radius 60, not 300: the room is 825 u wide and the Plan 01 invariants keep that circle in open air at the start height.

## Deviations from Plan

### Authorised deviation (orchestrator's default, the owner was told and has not objected - not an owner decision)

**1. `tests/mp-browser.mjs`, which is not in this plan's `files_modified`: two waits**
- **Found during:** Plan 05, recorded in `deferred-items.md`; applied here before the gate run.
- **What:** (a) `rotationCycleScreen` waits for the cycle screen up to 20 s instead of 3 s; (b) `rotationSwitchOnClient` waits for the roster chip to read "Team deathmatch · step 1/3" (20 s limit, the way the same check already waits for the capture-the-flag step) before its first snapshot. Every assertion on both checks is unchanged; no check was skipped, relaxed or deleted; `coopWaveHud` and every other check are untouched.
- **Commit:** `a79002d`; the two entries in `deferred-items.md` marked resolved in `514dccf`.
- **Evidence it was enough:** the suite passed whole on its first run with them (84 PASS). That is one run; the two checks failed once each in Plan 05's two runs, so one pass is consistent with the fix and does not prove it.

### Process slip

**2. `git stash list` was run once** (read-only, printed nothing) while looking at the tree before the first commit. The standing rule excludes every `git stash` subcommand; nothing was stashed or changed. (Plan 03 recorded the same slip.)

### Auto-fixed issues

None. No Rule 1 to 4 deviation arose. **Total deviations:** 1 authorised, 1 process slip.

## Notes for later plans

- `tests/sim-bench.mjs --map bedroom` is the instrument for the Pi: run it there with the same options and compare the median us per room-step; the checksum (`d49c0145` for the default options) proves identical work on any machine.
- A change to `src/sim/bedroom.js` in 8.1 or 8.2 (art-driven retunes) moves the hash `6ae6188f`, the bench checksum and quite likely the capture-rate lines; if `bedroomCaptureRate` moves, re-measure and re-apply Plan 04's rule, never edit the thresholds by hand.
- `mp-sim`'s `bedroomPoseKills` (mp-server) pins coordinates to the desk top, the mattress and the fan's reach; a retune of those needs the test's poses re-read.
- Browser suites need ~9 min and ~23 min on this machine and must run one at a time with nothing else alongside.

## Issues Encountered

None. No gate was red, no stop rule or precondition fired (Chrome present), and `git stash` was not used for anything (see slip above).

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

HOLD — do not push master until Phase 8.1 ships. Pushing master updates the live game: on protocol 14 the always-open ctf lobby is the bedroom (LOBBY_RULES.ctf.map) and no page can draw the room until 8.1, so the live lobby would show the islands under bedroom flags with invisible furniture killing bots. One-value revert if a push is needed earlier: LOBBY_RULES.ctf.map = 'islands' in src/net/protocol.js (protocol 14 itself is harmless to push: every client reloads once).

- Phase 8 is sealed headlessly: every suite above is green on one tree, the islands outputs are byte-identical, and the bedroom plays within its gates. The revert named in the hold fails `lobbyRules`, `arenaForRules` (mp-sim) and `bedroomLobbyDefault` (mp-server) until their expected values move with it.
- **Open decisions earlier plans raised, carried for the owner (not decided here):**
  1. **The under-desk tunnel** (a 199 u by 90 u opening under the desk's west panel) was the orchestrator's default while the owner's answer was open, not an owner decision. Reverting is one line of data (the panel's y back to the floor) plus marking `underDesk` `routed: false` and giving Red another passage.
  2. **Bedroom attackers fight nobody on the way to a flag that is home** (`attack.commitR` 1500): an attacking bot does not turn on a human who engages it until it carries the flag or the flag is gone. It doubled the capture rate (0.63 to 1.23 on 128 development seeds).
  3. **Both teams climb through the fan**; neither dives.
  4. **The bedroom capture gate's margins are tight against this map's spread**: thresholds 1.0 / 12 / 0.06 by Plan 04's rule from a 16-seed block that scored 1.38; the tree's eight 16-seed blocks have mean 1.17, standard deviation 0.30, and two of the eight score under the thresholds. A change that reshuffles the bots' draws can trip the gate with no regression behind it. Options Plan 04 listed: keep the rule and re-apply it when the gate moves, widen its margins, or gate on more seeds (128 seeds cost 55 s).
  5. **Blue (the desk side) has led in every large sample so far**: 134 : 150 (plan 03's development seeds), 68 : 84 (17..144), 66 : 83 (1..128, the run above), within two standard deviations each time; the cause was not investigated.
  6. **Phase 4's own human UAT (12 checks) is still pending** underneath this phase.
- Remaining open flake, not touched: `coopWaveHud` (Phase 4's deferred-items.md; seen failing once in Plan 05's baseline run, passing in this plan's run). `coopObjectiveOnServer` in mp-server failed once in plan 03 and once in plan 05 and passed in every run of plans 04, 06 and 07.
- Ready for Phase 8.1 (the bedroom in the browser, greybox): the client has to draw the room from its own copy of `src/sim/bedroom.js` and the `arenaWire` descriptor, run the same `createSolids` engine for its own crash test, and send `rules.map` as a text key.

## Self-Check: PASSED

- Modified files exist: `tests/sim-bench.mjs`, `tests/mp-browser.mjs`, `.planning/phases/08-bedroom-ctf-map/deferred-items.md`.
- Commits exist on this branch: `7a472c2`, `a79002d`, `514dccf`; `git rev-list --count 1e5cfda..514dccf` = 3.
- Task 1 acceptance criteria re-run on the final tree: `map` option, `bedroomWorld`, `createFlags`, `createObjective` present in `tests/sim-bench.mjs`; the islands quick line has no `map` key and checksum `26c69655`; the bedroom quick line has `"map":"bedroom"` with finite numbers.
- Task 2 acceptance criteria: steps 1 to 8 exit 0 as tabulated; both browser suites ran alone and exited 0; the 128-seed `total` equals 08-04-SUMMARY's; the SUMMARY carries the block and every suite's summary line.

---
*Phase: 08-bedroom-ctf-map*
*Completed: 2026-10-11*
