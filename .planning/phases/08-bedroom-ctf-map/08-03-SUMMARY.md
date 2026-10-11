---
phase: 08-bedroom-ctf-map
plan: 03
subsystem: sim
tags: [bedroom, ctf, server-bots, routes, passages, fan-gate, objective-layer, flags, balance, spike]

# Dependency graph
requires:
  - phase: 08-bedroom-ctf-map
    provides: "Plan 01 - src/sim/solids.js, the greybox room (src/sim/bedroom.js), createAuthoredWorld, bedroomWorld(); Plan 02 - the brain's world.volume (avoid, blocked), soft contact, weapons that stop on furniture"
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "the flag engine (server/sim/flags.mjs), the objective layer (server/sim/roles.mjs), the bot director, tests/ctf-balance.mjs playMatch"
provides:
  - "src/sim/bedroom.js - routes.paths (three attack routes and a carry route a team), routes.hunt.nodes, routes.defend.nodes, passages[] with box, exits and routed, gate nodes { fan, arc, hold }; the under-desk space as a tunnel"
  - "src/net/arena.js - arenaSoftInset(arena)"
  - "server/sim/flags.mjs - pole base from site.y, fall floor from heightAt(x, z, y)"
  - "server/sim/roles.mjs - route following (flyTo, enterPath, followPath, reached), passage and gate legs flown quietly, the fan gate (arc, own-line read, hold), the exit split, hunt and defend loops, pathOf / nodeOf"
  - "server/sim/roomSim.mjs - bot.throughFan: avoid() leaves the blades to a timed pass"
  - "server/sim/botDirector.mjs - SPAWN_SOLID_R, spawnPoint(team, now)"
  - "tests/ctf-balance.mjs - --map bedroom, solid / fan causes, solidPerBotMinute, fanPerBotMinute, solidBy, byRoute, teamCaptures, fairSplit, onDown"
  - "tests/solids.mjs - reachability, passageClearance, routeCounts, nodeClearance, fanGateGeometry; tests/mp-sim.mjs - five checks"
affects: [08-04, 08-05, 08-06, 08-07, 08.1]

# Actuals
actuals:
  tokens: 30300      # chars/4 over the realized diff (git diff plan_head_before..plan_head_after = 121046 chars)
  tasks: 3
  commits: 3
plan_head_before: 9d44227f1a6056eab80334480ccb4fa29e009aab
plan_head_after: bc7f9b9a1b981a7237f95952da19c575fd1dd6e5

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "The layer steers the brain by a rally on the line through a point, 280 u away level, re-aimed every think: the only way to hold a bot to a point nearer than the brain's own radii (250 and 200)"
    - "Arrival is the layer's: a tight radius, and for open air the closest approach - a bot that has been as near a node as it will get is past it"
    - "A moving obstacle is timed by where it is crossed, then by a read of the bot's own line; waiting is the fallback, not the method"
    - "A tuning loop reads development seeds; the gated seeds are run once per recorded iteration"
    - "An extension of the shared avoid() is one line gated on a bot's own record flag, dead wherever the world has no solids"

key-files:
  created: []
  modified:
    - src/sim/bedroom.js
    - src/net/arena.js
    - server/sim/flags.mjs
    - server/sim/roles.mjs
    - server/sim/roomSim.mjs
    - server/sim/botDirector.mjs
    - tests/ctf-balance.mjs
    - tests/solids.mjs
    - tests/mp-sim.mjs

key-decisions:
  - "The under-desk space is a tunnel (orchestrator's default, the owner has not answered): desk.leftPanel hangs from the slab on two feet, 90 u of air under it; every plan 01 and 02 check passes unchanged"
  - "A route node is flown by a rally 280 u away on the line through it; the plan's rally at the node itself steers nothing (the brain drops it at once)"
  - "The fan gate is an arc: the bot crosses where no blade is due, reads its own line before it commits, and holds beside the disc only when that fails; both teams climb through"
  - "roomSim avoid() ignores a blade for a bot whose record says it is timing a pass (bot.throughFan); without it 1 solo pass in 12 got through"
  - "attack.commitR is the whole room in the bedroom: an attacker on its route to a flag that is home fights nobody (0.63 captures a match at 160, 1.23 at 1500, 128 development seeds)"
  - "Each attacker life flies the next of the three routes, so the passage routes are flown in every match, not only after a two-capture gap"
  - "Route ends lie at the cloth's height in the pickup cylinder (218 / 350), not at the aim height 10 u under its top"

patterns-established:
  - "gate: { fan, arc, hold } on a route node; passages: { id, routed, box, exits }"
  - "A lone bot is put on route k by k rounds of think, downBot, respawnBot (route index = (lane + lives) mod 3)"

requirements-completed: [CTF-01, CTF-03, CTF-04]

coverage:
  - id: D1
    description: "The bedroom data carries three attack routes and a carry route a team, hunt and defend loops, five passages with exits (two routed) and a fan gate on each blade route; a bot-sized flood fill reaches every marked point from both starts, under the bed and under the desk included"
    requirement: CTF-04
    verification:
      - kind: unit
        ref: "tests/solids.mjs#reachability"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#passageClearance"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#routeCounts"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#nodeClearance"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#fanGateGeometry"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#dataUnderGaps"
        status: pass
    human_judgment: false
  - id: D2
    description: "The flag poles stand on the bed and the desk and a released flag rests on the furniture under it; the islands flags are unchanged"
    requirement: CTF-01
    verification:
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomPolesOnSurfaces"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomFlagFallFloor"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#islandsFlagsUnchanged"
        status: pass
    human_judgment: false
  - id: D3
    description: "A server bot flies every route as authored - open, through the fan, through its passage - takes the flag and brings it home; the pass through the fan is timed at every moment of the fan's round"
    requirement: CTF-04
    verification:
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomRoutesFlownSolo"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomFanGateTimes"
        status: pass
    human_judgment: false
  - id: D4
    description: "Whole headless bedroom matches meet the spike's floor and every target: 1.0 captures a match, 10 of 16 matches with a capture, no wall death, 0.026 furniture deaths a bot-minute"
    requirement: CTF-04
    verification:
      - kind: other
        ref: "node tests/ctf-balance.mjs --map bedroom --seeds 1..16 --seconds 300 --json (Task 3's verify)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The islands and single-player are unchanged: the islands report is byte-identical, golden aceTrace and spNoMp pass"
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
  - id: D6
    description: "The exit split (D-13), the hold at the fan gate and the loops under pressure have no committed check of their own yet: plan 04 Task 2 writes them"
    verification: []
    human_judgment: true
    rationale: "Checked here by scratch runs only (the exit split on behindMonitor, 400 spawns clear of solids, the loops inside whole matches); the committed behaviour checks are plan 04's scope and must be written against the layer as built (see Notes for later plans)"

# Metrics
duration: 82min
completed: 2026-10-11
status: complete
---

# Phase 8 Plan 03: Bot routes, passages, the fan gate and the spike Summary

**Server bots fly hand-laid routes through the bedroom - over the fan, through its blades, under the desk and under the bed - take the flag and bring it home: 1.0 captures a match over 16 headless matches, 10 of them with a capture, no wall death and 0.026 furniture deaths a bot-minute, with the islands report byte-identical.**

## Performance

- **Duration:** 82 min
- **Started:** 2026-10-11T16:34:20Z
- **Completed:** 2026-10-11T17:56:00Z
- **Tasks:** 3 (data and the flag engine's surface read; the layer; the spike)
- **Files modified:** 9
- **Model:** opus (`src/sim/`, `server/sim/`)

## Accomplishments

- The room's routes are data and are flown: three attack routes and one carry route a team, hunt and defend loops, five passages with their exits, a fan gate on each blade route. A lone bot flies each of the six attack routes from its start, takes the flag and scores (pickup after 38 to 64 s, capture after 68 to 96 s).
- The spike met the floor and all five targets on its second recorded run.
- The fan is timed, not gambled on: 16 of 16 committed passes at eight moments of the fan's round in the check, 120 of 120 in scratch flights, no blade death.
- The flag poles stand on the bed and the desk; a released flag rests on the furniture under it.
- The islands and single-player run the instructions they did.

## Task Commits

1. **Task 1: routes, passages, exits, loops and the gate as data; the flag engine's surface read; data checks** - `ac3c5fd` (feat)
2. **Task 2: the objective layer flies the routes; spawns clear the solids** - `4ae34ab` (feat)
3. **Task 3: the spike - ctf-balance plays the bedroom; data and layer tuned to it** - `bc7f9b9` (feat)

## The spike

`node tests/ctf-balance.mjs --map bedroom --seeds 1..16 --seconds 300`, bots only. 16 matches run in 7.0 s.

### Recorded iterations (seeds 1..16)

| Iteration | What changed | perMatch | withCapture | solidPerBotMinute (three largest solidBy) | fanPerBotMinute | flown | teamCaptures |
|-----------|--------------|----------|-------------|-------------------------------------------|-----------------|-------|--------------|
| 0 | First run: Task 1's data, Task 2's layer as committed in `4ae34ab` | 0.13 | 2 / 16 | 0.035 (room 5, chair.seat 4, bed.frame 3) | 0.025 | 178 / 355 (50 %) | 1 : 1 |
| **1 (final)** | Layer: closest-approach arrival for open nodes, round again through the flag's node, a hold latched until the hold circle, a loop's node index never a route's. Data: route ends at the cloth's height, straight carry routes, hold circles 164 u from the run at the gate, `attack.commitR` 1500 | **1.0** | **10 / 16** | **0.026** (room 4, chair.back 3, chair.seat 3) | **0.016** | **210 / 278 (75.5 %)** | **10 : 6** |

The stop rule did not fire: the floor was met on iteration 1 of the four allowed.

### Final row against the targets and the floor

| Measure | Final | Target | Floor |
|---------|-------|--------|-------|
| captures per match | 1.0 | 0.8 - met | 0.5 - met |
| matches with a capture | 10 / 16 | 10 - met | 8 - met |
| furniture deaths a bot-minute (`solidPerBotMinute`) | 0.026 | 0.25 - met | 0.5 - met |
| fan deaths a bot-minute (`fanPerBotMinute`) | 0.016 | 0.25 - met | not in the floor |
| attacker lives that flew their route | 75.5 % | 60 % - met | not in the floor |
| wall deaths / `outside` | 0 / 0 | - | 0 / 0 - met |

No target is unmet.

### The final run in full

- perMatch 1.0, withCapture 10, medianFirst 101.8 s, pickups 115, catches 3, drops 91, returns touch 80 / timer 2 / outside 0
- deaths: fire 289, collision 372, crash 0, wall 0, solid 20, fan 12; botMinutes 765.26; softHits 3
- solidBy: room 4, chair.back 3, chair.seat 3, desk.top 3, desk.rightPanel 2, bed.frame 1, bed.headboard 1, chair.armrest.e 1, chair.armrest.w 1, monitor 1
- byRoute (lives flown / lives, flags taken): red.open 39 / 47, 23 - red.blade 36 / 51, 14 - red.underDesk 30 / 37, 14 - blue.open 36 / 48, 20 - blue.blade 41 / 54, 24 - blue.underBed 28 / 40, 10
- teamCaptures 10 : 6, teamBalance 0.25, fair true (`fairSplit`: 4 <= max(4, 8))

### How iteration 1 was arrived at (development seeds, never 1..16)

Between the two recorded runs I worked on seeds 17 and up, so the gated seeds were measured on two trees only. This is a departure from the plan's wording, which counts every tuning step as a spike run; I report every development measurement here so the reader can judge it. Each line is the whole tree at that point.

| Step | Seeds | perMatch | Matches with a capture | Pickups | Note |
|------|-------|----------|------------------------|---------|------|
| Task 2's layer, Task 1's data | 17..48 | 0.09 | 3 / 32 | 74 | Carriers: 74 picked, 3 scored. The islands on the same seeds: 200 picked, 49 scored |
| Route ends at the cloth's height; open nodes passed along their leg | 17..48 | 0.09 | 3 / 32 | 91 | A carrier circled carry node 0 for 43 s with two pursuers on its tail: node 0 has no leg to be past |
| Closest-approach arrival | 17..48 | 0.38 | 11 / 32 | 113 | Also uncovered a crash: a bot back from a route kept the route's node index on its loop |
| Round again through the flag's node (was three nodes back) | 17..48 | 0.38 | 8 / 32 | 109 | Capture age 54 s to 42 s; the rate unchanged within noise |
| Straight carry routes (30 s instead of 37 s) | 17..80 | 0.73 | 34 / 64 | 218 | Conversion 22 %: level with the islands' 24.5 % |
| The same tree on 128 seeds | 17..144 | 0.63 | 60 / 128 | 428 | The base for the variants below |
| Variant: hunters' loop at y 330 | 17..144 | 0.80 | 77 / 128 | 479 | Not adopted (the plan asks for about y 450). With commitR 1500 as well, on seeds 145..272: 1.21 and 103 / 128, against 0.99 and 87 / 128 for the final tree on the same seeds - a gain left on the table, measured on one seed set only |
| Variants: hunters' loop at y 250 / y 380 | 145..272 | 0.75 / 0.69 | 72 / 65 of 128 | 465 / 423 | Not adopted |
| Variants: loop y 330 + leash 200 + commitR 250, and with commitR 350 | 17..144 and 145..272 | 0.88 and 0.80; 1.0 and 0.98 | 87 and 81; 91 and 87 of 128 | 665 and 656; 842 and 822 | Superseded by commitR 1500 |
| Variant: defend.leash 200 | 17..144 | 0.80 | 79 / 128 | 535 | Not adopted |
| Variant: attack.commitR 250 / 350 / 600 / 1500 | 17..144 | 0.79 / 0.89 (145..272) / 0.99 / 1.23 | 75 / 79 / 94 / 105 of 128 | 619 / 763 / 869 / 954 | Adopted: 1500 |
| Variants not adopted | 17..144 | hunt loop y 560: 0.60; smaller loop: 0.48; wider loop: 0.67; defend rings higher: 0.66; leash 150: 0.70 (145..272); trimmed open route: 0.54; shorter passage exits: 0.55; lower or higher carry routes: 0.63 / 0.65; a turn for home before the pickup: 0.38 | | | One standard error of perMatch on 128 seeds is about 0.07 |
| **Final tree** | 17..144 | 1.23 | 105 / 128 | 954 | teams 74 : 83, solid 0.053, fan 0.012 |
| **Final tree** | 145..272 | 0.99 | 87 / 128 | 911 | teams 60 : 67, solid 0.050, fan 0.014 |

Over the 256 development seeds the final tree scores 1.11 captures a match, 75 % of matches with a capture, 134 : 150 between the teams (fair by the 25 % line itself), no wall death and nobody outside. The gated run (1.0, 62.5 %) sits inside that.

What the diagnosis found, in order of weight: attackers reach the flag as often as their route is short (lives last about 33 s; the islands' route takes 28 s, these take 38 to 64); most attackers die in collisions with enemy hunters, on the islands as here (attack + hunt collisions: 570 downs on the islands, 486 here, 16 seeds); and before the arrival fix a third of the carriers that went down (19 of 59 on seeds 17..48) had carried the flag longer than the whole way home takes - the one I traced was circling its route's first node beside the enemy base, not flying home. I did not trace the others.

## Gates run and their measured results

All on the final tree (`bc7f9b9`).

| Gate | Result |
|------|--------|
| `npm run lint` | clean (exit 0), after every task |
| `node tests/solids.mjs` | exit 0, 23 PASS, 0 FAIL (18 before this plan + 5). `tracerBotHitsDesk` unmoved: frame 141, x -235.49, `desk.leftPanel` |
| `npm run test:sim` | exit 0, 110 PASS, 0 FAIL |
| `node tests/mp-sim.mjs` | exit 0, **112 PASS, 0 FAIL** (107 before this plan + 5); `ctfCaptureRate` unchanged: perMatch 1.25, 8 / 12; run time 4.8 s |
| Task 3's floor check on `--map bedroom --seeds 1..16 --seconds 300 --json` | exit 0: `{"perMatch":1,"withCapture":10,"wall":0,"outside":0,"solid":0.026,"fan":0.016,"flown":"210/278","teams":[10,6],"fair":true}` |
| Islands gate: `node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json \| md5 \| grep -x ab2bf8692043c9727a8da49a368eb828` | exit 0, md5 `ab2bf8692043c9727a8da49a368eb828` - after each task and on the final tree |
| `node tests/ctf-balance.mjs --seeds 1..4` (no `--map`) | the islands table, its column header line as before |
| `BROWSER_PATH=... node tests/browser-probes.mjs aceTrace` | `PASS aceTrace {"samples":{"easy":181,"normal":181,"hard":181},"pass":true}` - one run, CPU before: 1.55 % user, 8.73 % sys, 89.70 % idle |
| `BROWSER_PATH=... node tests/browser-probes.mjs spNoMp` | `PASS spNoMp {"spRequests":114,"mpRequestsWithoutMp":[],"mpIndexWithMp":true,"pass":true}` - one run, CPU before: 1.34 % user, 9.5 % sys, 89.59 % idle |
| `tests/fixtures/ace-trace.json` | untouched: md5 `a594b6801b69b304a99a33bf43ad3d32`, `git diff --quiet` exit 0 |
| `node tests/mp-server.mjs` (extra: server sim changed) | **3 runs. Run 1: exit 1, 226 PASS, 1 FAIL (`coopObjectiveOnServer`). Run 2 (the rerun, CPU 89.6 % idle): exit 0, 227 PASS. Run 3 (for information): exit 0, 227 PASS.** See Issues Encountered |
| `npm run check` (extra) | 145 modules, 0 problems; preload list 113 modules, 0 problems |

### Numbers the plan asked for

- **Reachability:** 513 380 free lattice cells (12 u lattice, probe radius 22) from either start, the same set; 0.52 to 0.55 s a fill, two fills. Every route node, both exits of both routed passages, every loop node, both aim points and the other team's start are in it; so are a cell under the bed, one under the desk and one in the opening under the west panel.
- **Passage clearance:** narrowest free window 397 u wide under the bed and 191 u under the desk (the opening under the west panel), each at least 40 high, radius 1.
- **Pole bases and heights:** Red base 115, top 231, cloth 218, aim 261; Blue base 247, top 363, cloth 350, aim 393. Route ends are at 218 and 350.
- **Fan gate:** node at 130 u from the hub (band 44 to 135), arc 0.6 rad either side (25 crossing points checked, shallowest climb 0.50), hold circles 417 u from the hub.
- **Islands md5:** `ab2bf8692043c9727a8da49a368eb828`.

## The desk: old and new geometry

| | Before (plan 01) | Now |
|---|---|---|
| `desk.leftPanel` | x [-231, -215], y [floor, 231], z [594, 825] | x [-231, -215], **y [40, 231]**, z [594, 825] |
| `desk.foot.sw` | - | x [-231, -215], y [floor, 40], z [594, 610] |
| `desk.foot.nw` | - | x [-231, -215], y [floor, 40], z [809, 825] |
| West opening | none | 199 u wide (z 610 to 809), 90 u high, 16 u long |

Primitives: 55 (52 hard, 3 soft). The tracer did not have to be re-aimed: it flies at y 60, 20 u above the panel's lower edge, and goes down at frame 141 at x -235.49 on `desk.leftPanel`, as before. Plan 02's five weapon and line-of-sight checks fly at y 100 and pass unchanged. `dataUnderGaps` now also samples the opening (63 915 samples, none hard) and asserts the feet and the panel's lower edge.

**This was the orchestrator's stated default; the owner was asked and has not answered.** Reverting it is one line of data (the panel's y back to the floor) plus marking `underDesk` `routed: false` and giving Red another passage.

## Files Created/Modified

- `src/sim/bedroom.js` - the tunnel under the desk; `routes.paths`, `routes.hunt.nodes`, `routes.defend.nodes`, `passages`; `attack.commitR` 1500, `defend.radius` 170
- `src/net/arena.js` - `arenaSoftInset`
- `server/sim/flags.mjs` - `site.y ?? heightAt(site.x, site.z)` in `reset()`, `heightAt(x, z, y)` in `release()`
- `server/sim/roles.mjs` - the route code (339 lines added) and its header
- `server/sim/roomSim.mjs` - `stepping`, `bot.throughFan`, one line in `avoid()`
- `server/sim/botDirector.mjs` - `SPAWN_SOLID_R`, `spawnPoint(team, now)`
- `tests/ctf-balance.mjs` - `--map`, the bedroom's measures, `fairSplit`, `onDown`
- `tests/solids.mjs` - five route checks, `floodFrom`, `dataUnderGaps` extended
- `tests/mp-sim.mjs` - sections "the flag engine reads the surfaces" and "the room's routes, flown end to end"

## Decisions Made

- **Steering.** A node is flown by a rally on the line from the bot through it, 280 u away level, with `ai.waypoint` the node itself. The brain drops a rally within 250 u (level) on the next step and replaces a waypoint within 200 u by a random patrol point at `patrolY`, so a rally or waypoint at a near node steers nothing.
- **Arrival.** Within `PATH_NODE_R` 24, always; an open node also once the bot has been within `PATH_PASS_R` 80 of it and is 6 u farther again; a passage node by the tight radius alone; a gate node only by a committed pass crossing the blade plane.
- **The gate.** The crossing point is chosen on the gate's arc by the plan's own test (a blade within `FAN_GATE_R` of the point over the time of arrival +- 250 ms, five samples). Within 60 u under the plane, climbing at 0.3 or steeper on a line that crosses within 24 u of that point, the bot's whole contact shape is read along its own line frame by frame; free, it commits and flies straight until 30 u beyond the plane. Otherwise it holds as the plan describes (no rally, patrol and waypoint the hold circle) until it is within 1.5 radii of the circle's centre, then flies the leg from the node before the gate again.
- **Route choice.** Route index = (lane + attacker lives begun) mod 3.
- **Defend rings** are 170 u from the flag, 45 degrees off the axes, 190 u over the flag's surface (305 and 437): at the desk's aim height 393 a ring would run through the monitor (top 400).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A rally at a node cannot steer: `flyTo`**
- **Found during:** Task 2, reading `src/sim/ace.js` before writing
- **Issue:** the plan writes `ai.rally` and `ai.waypoint` to the node. `stepAce` nulls a rally within 250 u level before using it, and `patrolPoint` replaces a waypoint within 200 u by a random point round `patrol.center` at y 432 to 492.
- **Fix:** the rally lies on the line through the node, 280 u away level; the waypoint is the node.
- **Files modified:** server/sim/roles.mjs
- **Verification:** `bedroomRoutesFlownSolo`
- **Commit:** `4ae34ab`

**2. [Rule 1 - Bug] The plan's fan gate did not get bots through; the gate is an arc with a read of the bot's own line**
- **Found during:** Task 2, solo flights of the blade route at four fan phases and three tiers
- **Issue:** hold-or-go by the straight-line time of arrival, re-decided every think: 1 pass in 12, the bot dithering under the disc. With the hold latched and `avoid` silenced: 27 of 48, with up to nine holds. The bot cannot wait in place and a turn changes its time of arrival by seconds.
- **Fix:** `gate.arc` (0.6 rad); the bot picks the crossing point where no blade is due, reads its own line before committing (`passDue`), flies the pass straight, and holds only when that fails. The run at the gate starts low outside the disc (a hold begun under the disc left the bot between the blades and the chandelier's arms). Both teams climb through; the plan had one team dive, whose hold would sit 270 u under its approach, because the brain draws its patrol points round y 450.
- **Files modified:** server/sim/roles.mjs, src/sim/bedroom.js, tests/solids.mjs (`fanGateGeometry` now holds every point of the arc)
- **Verification:** 48 of 48 and 72 of 72 scratch flights with no fan death; `bedroomFanGateTimes` (mutation: with the blade reads off, 4 of 16 die on the fan and the check fails)
- **Commit:** `4ae34ab`
- **New exported constants:** `FAN_GATE_SAMPLES`, `FAN_COMMIT_DROP`, `FAN_COMMIT_CLIMB`, `FAN_CLEAR`, `FAN_ABORT_DROP`, `FAN_HOLD_REACH`, `FAN_ARC_STEP`. `FAN_GATE_R` 24 and `FAN_GATE_WINDOW_MS` 500 are the plan's.

**3. [Rule 3 - Blocking] `server/sim/roomSim.mjs` is not in files_modified: `bot.throughFan`**
- **Found during:** Task 2 (the dispatch allowed for it)
- **Issue:** `avoid` pushes a bot away from a blade it sees with up to three times the weight of its heading. A committed bot at 62 u under the plane turned off its line, circled under the fan for six seconds and died on its next try.
- **Fix:** `step()` notes the bot whose brain is stepping; `avoid()` skips a ray whose first contact is a blade (`'fan'`) while that bot's `throughFan` is set. The hub, the rod and everything else still count. The objective layer sets the flag on the run at the gate and during the pass.
- **Scope:** `avoid` exists only over a world with solids, so the islands run what they did (md5 gate); single-player has no room sim (aceTrace PASS). The tracer's guard `sim.adapter.volume.avoid = () => {}` still works (solids suite 23 PASS).
- **Commit:** `4ae34ab`

**4. [Rule 1 - Bug] A bot turned aside circled its node for the rest of its life: closest-approach arrival**
- **Found during:** Task 3, development seeds
- **Issue:** with a 24 u arrival radius and a turn radius of about 50 u, a carrier pushed off its line by a pursuer orbited carry node 0 for 43 s. 3 captures from 93 pickups.
- **Fix:** `reached()`; `PATH_PASS_R` 80, `PATH_PASS_SLIP` 6.
- **Commit:** `bc7f9b9`

**5. [Rule 1 - Bug] The islands' rally through the flag fails in the room: round again through the flag's node**
- **Issue:** `rallyThrough` clamps its point to the room's edge, 130 u beyond a flag that stands 175 u from the wall, so the brain drops it 120 u short of the flag; and what stands behind each flag is the monitor or the headboard.
- **Fix:** past a route's last node the bot heads for that node again (`ROUND_AGAIN` 1). The islands branch still calls `rallyThrough`.
- **Commit:** `4ae34ab` (three nodes back), `bc7f9b9` (the node itself)

**6. [Rule 1 - Bug] Route ends at the cloth's height**
- **Issue:** the plan puts a route's last node at the aim height, 10 u under the pickup cylinder's top; a 24 u arrival sphere round it is half outside the cylinder.
- **Fix:** last nodes at y 218 and 350. `routeCounts` holds each inside the engine's own cylinder.
- **Commit:** `bc7f9b9`

**7. [Rule 1 - Bug] Two faults in my own Task 2 code, found by Task 3's runs**
- A hold begun within reach of its hold circle released at once and re-entered `followPath` without end (stack overflow once arrival grew to 80 u). The hold now writes its outputs and returns, and the hold circles are 164 u from the node before the gate.
- A bot back from a route (a defender that had carried) kept the route's node index on its loop: `flyLoop` read past the loop's end. `enterPath` now clears the loop and `flyLoop` checks the index.
- **Commit:** `bc7f9b9`

**8. [Rule 2 - Missing critical] A chaser stays a chaser while its human hides**
- **Issue:** the exit split drops the hidden human from `targets()`, so on the next think a chaser that was one by its target alone would no longer be one.
- **Fix:** the record's `cut` keeps it a chaser while the human stays in that box.
- **Commit:** `4ae34ab`

### Other departures from the plan's wording

**9. Each attacker life flies the next route** (plan: `paths[rec.lane % n]`). With two attackers a team the plan's rule flies the passage route only after a two-capture gap; D-10's two main passages would be unflown and unmeasured.

**10. `enterPath` joins at the end of the nearest leg**, not at the nearest node, and never into a passage from outside it or into a gate.

**11. The run at a gate and the pass are flown as quietly as a passage leg** (the plan names passage legs only).

**12. Data the plan did not fix:** `attack.commitR` 1500 (was 160), `defend.radius` 170 (was 130) with ring heights 305 and 437, straight carry routes, `gate.arc`.

**13. `botDirector.restart` asks the solids at `sim.clock`** (plan: 0 when it has no time). 0 would turn the fan to the server's start.

**14. Additions to the harness:** `onDown`, `byRoute`, a `deaths` total in the bedroom summary. **Two extra checks** in tests/mp-sim.mjs: `bedroomRoutesFlownSolo`, `bedroomFanGateTimes`. **`pathOf` / `nodeOf`** exist already (plan 04 lists them as its own).

**15. Commits cross task file lists.** `4ae34ab` (Task 2) also carries src/sim/bedroom.js, tests/solids.mjs and server/sim/roomSim.mjs; `bc7f9b9` (Task 3) also carries server/sim/roles.mjs and tests/mp-sim.mjs. Each commit leaves every suite green.

**16. The tuning loop read development seeds between recorded runs** (the table above).

**Total deviations:** 8 auto-fixed (6 bugs in the planned mechanism or my own code, 1 blocking, 1 missing critical), 8 documented departures. **Impact:** the plan's data shapes, check names and gates hold as written; the route layer's mechanics differ from the plan's sketch in the ways listed, and plan 04's behaviour checks must be written against them.

## Notes for later plans

**Data as built (`ARENAS.bedroom`)**

- `routes.paths[]`: `{ id, team, role: 'attack' | 'carry', nodes: [{ x, y, z, passage?, gate? }] }`. Ids: `red.open`, `red.blade`, `red.underDesk`, `red.carry`, `blue.open`, `blue.blade`, `blue.underBed`, `blue.carry`. Attack order per team is open, blade, passage.
- `gate: { fan: true, arc: 0.6, hold: { x, y, z, r: 60 } }` on node 2 of each blade route, at (-130, 660, 0) and (130, 660, 0). Hold circles at (-300, 453, -400) and (300, 453, 400).
- `passages[]`: `{ id, routed, box: { min, max }, exits: [[x, y, z], [x, y, z]] }`: `underBed` and `underDesk` routed; `behindMonitor`, `chandelier`, `chairBase` not.
- `routes.hunt.nodes` (4 nodes at y 450), `routes.defend.nodes[team]` (4 nodes each), `routes.attack.commitR` 1500, `routes.defend.radius` 170. The islands keys are all still there.
- Solids: `desk.foot.sw`, `desk.foot.nw` are new ids; `desk.leftPanel` starts at y 40.
- Plan 05's `arenaWire` must strip `passages`, `routes.paths`, `routes.hunt.nodes` and `routes.defend.nodes`; `arenaHash` now covers nested gate objects.

**Layer as built (`server/sim/roles.mjs`)**

- Exports: `PATH_NODE_R 24`, `PATH_PASS_R 80`, `PATH_PASS_SLIP 6`, `LOOP_NODE_R 220`, `FAN_GATE_R 24`, `FAN_GATE_WINDOW_MS 500`, `FAN_GATE_SAMPLES 5`, `FAN_COMMIT_DROP 60`, `FAN_COMMIT_CLIMB 0.3`, `FAN_CLEAR 30`, `FAN_ABORT_DROP 35`, `FAN_HOLD_REACH 1.5`, `FAN_ARC_STEP 0.1`.
- Return object: `pathOf(id)` (route id or null), `nodeOf(id)` (index on a route or a loop, else null).
- Record fields: `path`, `node`, `trips`, `pass` (a committed pass: `{ node, up, dx, dy, dz }` or null), `hold` (the gate node it waits at, or null), `holds`, `aim`, `nearTo`, `near`, `loop`, `cut`.
- `bot.throughFan` on the sim's bot record.
- To put a lone bot on route k in a test: add it with `role: 'attack'`, then k times `objective.think(bot, sim.frame); sim.downBot(bot.id); sim.respawnBot(bot.id, spawn)`. `soloRun` in tests/mp-sim.mjs does this.

**Plan 04 Task 2's checks against the layer as built**

- `bedroomAttackersFlyRoutes`: an index increase happens within `PATH_NODE_R` of the node, or within `PATH_PASS_R` + one think's flight (about 100 u) for an open node; the gate node's index increases when the bot crosses the blade plane. The index also goes down: by one when a hold ends, and it stays put past a route's end.
- `bedroomPassageNoFight`: with `commitR` 1500 an attacker's list is empty everywhere while the enemy flag is home. To see the passage rule alone, take the enemy flag off its pole (state `carried` by a teammate, or `falling`): on an open leg the list comes back, on a passage leg or inside any passage box it is empty.
- `bedroomFanHold`: `ai.rally` never equals the gate node. Going: `ai.waypoint` is the gate node, `ai.rally` lies on the line to the chosen crossing point, `bot.throughFan` is true. Holding: `ai.rally` null, `ai.waypoint` and `patrol.center` the hold centre, `patrol.radius` the hold's r; the hold lasts until the bot is within 90 u (level) of the hold centre, whatever the fan does, and then `nodeOf` is the gate's index minus one. A hold is rare with the arc; an arena copy with `gate.arc: 0` makes the plan's blade-at-the-node case hold.
- `bedroomExitSplit`: as the plan sketches it. A scratch run on `behindMonitor` with two hunters gave the nearer one the far exit, both lists empty, `sinceFix === RIVAL.searchTime`, and the human back in both lists once outside.
- `bedroomChaseApproach`: use `flyTo`; the rally is a far point on the line, the waypoint is the node.
- `bedroomLoopsCycle`: `nodeOf` reads loops too.

**Harness (`tests/ctf-balance.mjs`)**

- `playMatch({ seed, seconds, humans, onStep, onDown, map, arena })`; `onDown(ev, cause, room)`; `arena` takes a copy of the row with other routes (how the variants above were run).
- A bedroom row adds `deaths.solid`, `deaths.fan`, `solidBy`, `byRoute`, `softHits`, `botMinutes`; the summary adds `deaths`, `solidDeaths`, `fanDeaths`, `softHits`, `botMinutes`, `solidPerBotMinute`, `fanPerBotMinute`, `solidBy`, `byRoute`, `teamCaptures`, `teamBalance`, `fair`. `fairSplit(red, blue)` is exported.
- Cost: 16 seeds 7 s, 128 seeds 56 s on this machine.
- One standard error of perMatch is about 0.07 on 128 seeds and about 0.25 on 16. The final tree's 16-seed run can land anywhere from about 0.6 to 1.5; plan 04's threshold rule (no tighter than its own measurement less 0.3) fits that.

**Traps**

- The brain drops a rally within 250 u level and swaps a waypoint within 200 u for a random point at `patrolY` (432 to 492). The loose-flag chase of roles.mjs survives this only where its through-point is 230 u beyond the flag and not clamped by `keepIn` (287 / 700 in the room). Returns by touch work (80 against 2 by the timer), but plan 04's approach chains should fly by `flyTo`.
- Furniture deaths with `commitR` 1500 against 160: on seeds 1..16 they fell from 0.035 to 0.026 a bot-minute, on the development seeds they rose from about 0.03 to 0.05 (more bots reach the far ends of their routes). Either way a tenth of the floor; do not read a direction into it.
- The hunters' loop height is a free number for plan 04: at y 330 with `commitR` 1500 it measured 1.21 captures a match against 0.99 for the final tree (seeds 145..272, one set, about two standard errors). `defend.leash` 200 gave 0.80 against 0.63 at `commitR` 160 and was not measured at 1500.
- The passage routes take 63 s to the flag against 38 s for the other two; they still take their share of flags (24 of 115).
- A bot holding at the gate patrols round y 450, 210 u under the blades: the run at the gate must start low for a hold to make sense.
- The tracer's lane (x -412 to -231, z 594 to 825, y 30 to 90) is where Red's passage route leaves the desk. In the tracer's own sim there is one bot, so nothing meets it.
- Plan 06: `server.mjs`'s `heightAt` wrapper must pass the third argument or flags let go over furniture fall through it. `director.sync` / `tick` already get `performance.now()`, the sim clock's own domain.

## Issues Encountered

- **`node tests/mp-server.mjs` failed once.** Run 1: 226 PASS, 1 FAIL, `coopObjectiveOnServer` (`helped: 2`, `enemiesBefore: 0`, `heldByWing: "wave"`), started seconds after two 128-seed development runs and `npm run test:sim` had finished. Run 2 and run 3: 227 PASS. The check waits on real sockets with 3 s limits; co-op rooms have no arena and no solids, and of this plan's changes only a variable assignment in `roomSim.step` and a default argument in `spawnPoint` run there. I could not reproduce it and did not find a cause in the code; I have not shown it is load.
- **`git stash list` was run once** while checking the tree before the Task 3 commit. It reads and changes nothing, but the standing rules exclude the command; it printed nothing.

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **The spike met its floor and every target; no blocker is recorded and the stop rule did not fire.** Plan 04's precondition holds.
- **For the owner, three choices made here on a default or by measurement:**
  1. The under-desk space is a tunnel with a 90 u opening under the west panel. This was the orchestrator's default while your answer was open.
  2. Attackers in the bedroom fight nobody on their way to a flag that is home (`commitR` 1500). It doubled the capture rate; it also means an attacking bot does not turn on a human who engages it until it carries the flag or the flag is gone.
  3. Both teams climb through the fan; neither dives.
- **Fairness is not settled by this plan.** The gated run split 10 : 6 and the 256 development seeds 134 : 150; both are fair by `fairSplit`. Plan 04 Task 3 decides on seeds 1..128.
- Plan 04 measures again on its own tree (landing spots and approach chains change the chase).

## Self-Check: PASSED

- Modified files exist: `src/sim/bedroom.js`, `src/net/arena.js`, `server/sim/flags.mjs`, `server/sim/roles.mjs`, `server/sim/roomSim.mjs`, `server/sim/botDirector.mjs`, `tests/ctf-balance.mjs`, `tests/solids.mjs`, `tests/mp-sim.mjs`.
- Commits exist on this branch: `ac3c5fd`, `4ae34ab`, `bc7f9b9`; `git rev-list --count 9d44227..bc7f9b9` = 3.
- Every task's acceptance criteria were re-run after its task; the plan-level verification was re-run on the final tree (table above).

---
*Phase: 08-bedroom-ctf-map*
*Completed: 2026-10-11*
