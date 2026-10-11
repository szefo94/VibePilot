---
phase: 08-bedroom-ctf-map
plan: 04
subsystem: sim
tags: [bedroom, ctf, flags, landing-spots, objective-layer, server-bots, routes, fan-gate, balance, gate]

# Dependency graph
requires:
  - phase: 08-bedroom-ctf-map
    provides: "Plan 01 - the solid-volume engine and the greybox room; Plan 02 - the brain's world.volume and soft contact; Plan 03 - routes, passages, the fan gate, the flag engine's surface read (site.y, heightAt's third argument), ctf-balance --map bedroom, pathOf / nodeOf"
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "the flag engine (server/sim/flags.mjs), the objective layer's chase (server/sim/roles.mjs), playMatch / summarise"
provides:
  - "src/sim/bedroom.js - landings: eleven flat disks { id, x, z, r, y, approach }"
  - "server/sim/flags.mjs - SLIDE_MAX, nearestLanding(arena, x, z, y, heightAt), spotAt(arena, x, z); release() lands, slides or sends home"
  - "server/sim/roles.mjs - the chase in a room with landing spots (approachTo, followApproach); a chaser keeps its rally"
  - "tests/solids.mjs - landingDrops, landingApproachReach"
  - "tests/mp-sim.mjs - bedroomRoom, thirteen checks, the bedroomCaptureRate gate (RATE_MIN_B 1.0, WITH_MIN_B 12, SOLID_MAX_B 0.06)"
affects: [08-05, 08-06, 08-07, 08.1]

# Actuals
actuals:
  tokens: 21500      # chars/4 over the realized diff (git diff plan_head_before..plan_head_after = 86086 chars)
  tasks: 3
  commits: 4
plan_head_before: ccdaff4dd91b2703837dbbdeeb0a73bf79b51888
plan_head_after: 4b8e75884c5921e22af05b707e743ace872d077c

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A rule that depends on authored data is gated on the data's presence (arena.landings): the islands run the instructions they did"
    - "A marked way down to a low target gives the pass its direction: joined at its first node unless the bot is beside it, and every further pass begins at its lowest node"
    - "A behaviour check reads the brain data the layer writes (ai.rally, ai.waypoint, the patrol, the target list) and is mutation-checked against the layer before it is committed"
    - "A gate's thresholds come from one rule applied to one recorded run; a moved number is re-measured and the rule re-applied, never edited"

key-files:
  created: []
  modified:
    - server/sim/flags.mjs
    - src/sim/bedroom.js
    - server/sim/roles.mjs
    - tests/solids.mjs
    - tests/mp-sim.mjs

key-decisions:
  - "Eleven landing spots, not the eight or so the plan sketches: two more on the furniture (the bed's north-east corner, the desk top round the Blue pole) so that both carry routes are covered alike; 4 % of the drops of a 64-match sample have no spot in reach"
  - "In a room with landing spots every leg of the chase is flown by a rally (flyTo), the flag's own point too: the islands' waypoint through the flag leaves a bot circling 40 to 200 u over a flag that lies on furniture"
  - "A flag still above its spot's approach chain is flown at straight; the chain is for a flag under its top, joined at its first node unless the bot is beside it; passes at a landed flag begin at the chain's lowest node"
  - "The gate's thresholds by the plan's rule from seeds 1..16 on this tree: RATE_MIN_B 1.0, WITH_MIN_B 12, SOLID_MAX_B 0.06. No data retune was needed"
  - "A floor spot's distance to the toys is held for its centre (100 u) and its edge (40 u): the plan's 100 u from the edge leaves no spot in the east strip beside the toys"

patterns-established:
  - "landings: [{ id, x, z, r, y, approach: [[x, y, z], ...] }] - disks that do not overlap, chains that descend"
  - "bedroomRoom(seed, { arena, humans, bots, epochAt }) in tests/mp-sim.mjs: add, lay, hang, onRoute beside ctfRoom's place, give, pose, run, thinkAll"

requirements-completed: [CTF-01, CTF-03, CTF-04]

coverage:
  - id: D1
    description: "A parachuting flag in the bedroom settles only on a marked spot it can fall onto: straight down onto the spot under it, a slide to the nearest spot within SLIDE_MAX, else home at once; never under the desk or under the bed"
    requirement: CTF-03
    verification:
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomFlagLandsOnDesk"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomFlagSlidesToSpot"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomFlagHomeFromDeadCorner"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomFlagUnderDeskGoesHome"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomFlagUnderBedGoesHome"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every landing spot is one flat surface open to the ceiling, and a bot-sized flood fill reaches the point over it and every node of its approach chain from both starts"
    requirement: CTF-01
    verification:
      - kind: unit
        ref: "tests/solids.mjs#landingDrops"
        status: pass
      - kind: unit
        ref: "tests/solids.mjs#landingApproachReach"
        status: pass
    human_judgment: false
  - id: D3
    description: "Bots reach a landed flag by its spot's marked chain: the layer's choices read think by think, and a lone bot sends a flag home by touch from every one of the eleven spots"
    requirement: CTF-04
    verification:
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomChaseApproach"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomLandedFlagsReached"
        status: pass
    human_judgment: false
  - id: D4
    description: "The route, passage, fan gate, exit and loop behaviours of plan 03 are each held by a deterministic check"
    requirement: CTF-04
    verification:
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomAttackersFlyRoutes"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomPassageNoFight"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomFanHold"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomExitSplit"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomLoopsCycle"
        status: pass
    human_judgment: false
  - id: D5
    description: "npm run test:mp gates the bedroom: captures a match, matches with a capture, nobody at the wall, furniture deaths a bot-minute on their own; the 128-seed team split is fair by fairSplit"
    requirement: CTF-04
    verification:
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomCaptureRate"
        status: pass
      - kind: other
        ref: "node tests/ctf-balance.mjs --map bedroom --seeds 1..128 --seconds 300 --json (Task 3's verify: exit 0 on total.fair === true)"
        status: pass
    human_judgment: false
  - id: D6
    description: "The islands and single-player are unchanged: the islands report is byte-identical, ctfCaptureRate prints the line it did, golden aceTrace and spNoMp pass"
    verification:
      - kind: other
        ref: "node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json | md5 | grep -x ab2bf8692043c9727a8da49a368eb828"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#islandsFlagsUnchanged"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
    human_judgment: false
  - id: D7
    description: "Whether the gate's thresholds are the right ones to live with: they follow the plan's rule, and two of the eight 16-seed blocks of this same tree score under them"
    verification: []
    human_judgment: true
    rationale: "The rule was applied as written and the committed run passes it, but seeds 1..16 came out about one standard error above the 128-seed mean. A later change that reshuffles the draws can trip the gate with no regression behind it; whether to keep the rule's margins is the owner's or the planner's call, not a test's"

# Metrics
duration: 40min
completed: 2026-10-11
status: complete
---

# Phase 8 Plan 04: The flag plays by the room Summary

**A dropped flag in the bedroom now settles only on eleven marked spots it can fall onto (or goes home), bots reach a landed flag by each spot's marked chain, and `npm run test:mp` gates the bedroom at 1.38 captures a match, 14 of 16 matches with a capture and 0.042 furniture deaths a bot-minute; seeds 1..128 split 66 : 83, fair by the harness's rule, and the islands report is byte-identical.**

## Performance

- **Duration:** 40 min
- **Started:** 2026-10-11T18:01:02Z
- **Completed:** 2026-10-11T18:41:20Z
- **Tasks:** 3 (landing spots with TDD; the chase and the behaviour checks; the gate)
- **Files modified:** 5
- **Model:** opus (`src/sim/`, `server/sim/`)

## Accomplishments

- **D-12 holds.** A flag let go over a spot falls straight onto it, one within 150 u of a spot's edge slides there, one with no spot in reach is home at once. Under the desk and under the bed the furniture's own spots are level with the carrier but over its head, so they do not count: of 1092 sampled release points under the desk 931 go home and 161 slide out to the floor spot by its open side; under the bed 860 of 960 go home and 100 slide out. None rests under either.
- **Bots reach a landed flag.** A lone bot sent a flag home by touch from every one of the eleven spots, in 15.7 to 41.6 s, touching nothing else.
- **Plan 03's behaviours are gates now**: routes in order with both arrival rules, passage silence, the fan's hold and go, the exit split, the loops. Each was mutation-checked against the layer (11 mutations, each fails at least one check).
- **The bedroom has its capture-rate gate**, with thresholds from this tree's own run by the plan's one rule. No data retune was needed: the first measurement met the floor and the fairness line.
- **The islands run the instructions they did**: md5 unchanged after every task, `ctfCaptureRate`'s lines identical to the starting tree's.

## Task Commits

1. **Task 1: landing spots (TDD)** - RED `2ef8502` (test), GREEN `bf6259b` (feat); no refactor commit
2. **Task 2: the chase by a spot's chain; the behaviour checks** - `17aab2e` (feat)
3. **Task 3: the bedroom capture-rate gate and the fairness run** - `4b8e758` (test: the file changed is tests/mp-sim.mjs alone)

## The measurements

All bots only, 300 s a match, `node tests/ctf-balance.mjs --map bedroom`.

### M16 and M128 on this tree (the gated seeds), beside the spike

| | Spike, plan 03's final tree (seeds 1..16) | **M16, this tree (seeds 1..16)** | **M128, this tree (seeds 1..128)** |
|---|---|---|---|
| captures per match | 1.0 | **1.38** | **1.16** |
| matches with a capture | 10 / 16 | **14 / 16** | **100 / 128** |
| median first capture | 101.8 s | 101.8 s | 137.9 s |
| wall deaths / outside | 0 / 0 | 0 / 0 | 0 / 0 |
| furniture deaths a bot-minute | 0.026 (20 in 765.26) | **0.042** (32 in 767.33) | 0.043 (265 in 6135.38) |
| fan deaths a bot-minute | 0.016 (12) | 0.012 (9) | 0.012 (72) |
| team captures | 10 : 6 | 9 : 13 | **66 : 83** |
| balance / fair | 0.25 / true | 0.182 / true | **0.114 / true** |
| wall-clock | 7.0 s | 6.9 s | **53.6 s** (55 s inside Task 3's verify chain) |

I re-ran the spike's row on the tree I started from before changing anything: the same numbers as plan 03 recorded.

**M16 `total`:** `{"matches":16,"perMatch":1.38,"withCapture":14,"medianFirst":101.8,"pickups":117,"catches":9,"drops":88,"returns":{"touch":77,"timer":1,"outside":3},"attackerDeaths":{"fire":168,"collision":63,"crash":0,"wall":0,"solid":4,"fan":6},"wallDeaths":0,"lives":260,"livesFlown":191,"softShare":0.0008,"outside":0,"deaths":{"fire":290,"collision":318,"crash":0,"wall":0,"solid":32,"fan":9},"solidDeaths":32,"fanDeaths":9,"softHits":4,"botMinutes":767.33,"solidPerBotMinute":0.042,"fanPerBotMinute":0.012,"solidBy":{"chair.back":8,"desk.top":5,"chair.seat":4,"desk.leftPanel":4,"monitor":4,"chair.armrest.e":3,"room":2,"bed.frame":1,"chair.armrest.w":1},"byRoute":{"blue.open":{"lives":46,"flown":39,"pickups":21},"red.open":{"lives":45,"flown":39,"pickups":24},"blue.blade":{"lives":50,"flown":37,"pickups":27},"red.blade":{"lives":47,"flown":35,"pickups":15},"blue.underBed":{"lives":31,"flown":20,"pickups":7},"red.underDesk":{"lives":39,"flown":21,"pickups":13}},"teamCaptures":[9,13],"teamBalance":0.182,"fair":true}`

**M128 `total`:** `{"matches":128,"perMatch":1.16,"withCapture":100,"medianFirst":137.9,"pickups":955,"catches":74,"drops":750,"returns":{"touch":632,"timer":12,"outside":50},"attackerDeaths":{"fire":1470,"collision":489,"crash":4,"wall":0,"solid":63,"fan":34},"wallDeaths":0,"lives":2185,"livesFlown":1653,"softShare":0.0008,"outside":0,"deaths":{"fire":2325,"collision":2612,"crash":4,"wall":0,"solid":265,"fan":72},"solidDeaths":265,"fanDeaths":72,"softHits":11,"botMinutes":6135.38,"solidPerBotMinute":0.043,"fanPerBotMinute":0.012,"solidBy":{"chair.back":42,"room":40,"chair.seat":37,"desk.top":33,"monitor":23,"desk.leftPanel":19,"bed.frame":16,"desk.rightPanel":9,"chair.armrest.e":8,"bed.headboard":5,"chair.armrest.w":5,"chair.armpost.w":4,"keyboard":4,"chandelier.arm.3":3,"chair.armpost.e":2,"chandelier.arm.2":2,"chandelier.arm.5":2,"chandelier.trinket.5":2,"bed.leg.ne":1,"bed.leg.sw":1,"chair.column":1,"chandelier.arm.0":1,"chandelier.stem":1,"desk.foot.sw":1,"pc":1,"toy.ball.b":1,"toy.block.b":1},"byRoute":{"blue.open":{"lives":363,"flown":304,"pickups":174},"red.open":{"lives":375,"flown":332,"pickups":194},"blue.blade":{"lives":411,"flown":320,"pickups":184},"red.blade":{"lives":407,"flown":298,"pickups":153},"blue.underBed":{"lives":300,"flown":209,"pickups":95},"red.underDesk":{"lives":320,"flown":188,"pickups":98}},"teamCaptures":[66,83],"teamBalance":0.114,"fair":true}`

Of the 800 flags let go in M128, 50 went home at once for want of a spot in reach (`returns.outside`), 750 fell.

### Step 2: the two lines

- M16 against plan 03's floor: 1.38 >= 0.5, 14 >= 8, wall deaths 0, outside 0, 0.042 <= 0.5. **Met.**
- M128 fairness: |66 - 83| = 17 <= max(0.25 x 149, 2 x sqrt(149)) = max(37.25, 24.4). **`fair: true`**, decided by the exit status of Task 3's verify (exit 0).

### Step 3: the retune table

| Retune | What changed | M16 | M128 |
|--------|--------------|-----|------|
| (none) | - | - | - |

Zero of the three allowed. The stop rule did not fire.

### Step 4: the thresholds, by the rule, from M16

| Constant | Rule | Arithmetic | Value |
|----------|------|------------|-------|
| `RATE_MIN_B` | the larger of 0.5 and (perMatch - 0.3) rounded down to one decimal | 1.38 - 0.3 = 1.08 -> 1.0 | **1.0** |
| `WITH_MIN_B` | the larger of 8 and withCapture - 2 | 14 - 2 = 12 | **12** |
| `SOLID_MAX_B` | solidPerBotMinute x 1.25 rounded up to two decimals, within 0.05 to 0.5 | 0.042 x 1.25 = 0.0525 -> 0.06 | **0.06** |

Each is at least the floor's number and no tighter than the measurement (1.0 <= 1.38, 12 <= 14, 0.06 >= 0.042).

### How those thresholds sit on this tree's other seeds

The same M128 run cut into its eight 16-seed blocks:

| Seeds | perMatch | withCapture | solidPerBotMinute | teams |
|-------|----------|-------------|-------------------|-------|
| 1..16 (the gate) | 1.38 | 14 | 0.042 | 9 : 13 |
| 17..32 | 1.25 | 12 | 0.044 | 10 : 10 |
| 33..48 | 1.56 | 16 | 0.036 | 11 : 14 |
| 49..64 | 1.38 | 14 | 0.035 | 10 : 12 |
| 65..80 | 1.13 | 14 | 0.053 | 7 : 11 |
| 81..96 | 1.13 | 12 | 0.038 | 7 : 11 |
| 97..112 | 0.81 | 10 | 0.043 | 6 : 7 |
| 113..128 | 0.69 | 8 | 0.053 | 6 : 5 |

The blocks' perMatch has mean 1.17 and standard deviation 0.30. **Two of the eight (97..112 and 113..128) are under `RATE_MIN_B` and `WITH_MIN_B`**; all eight meet the floor (the last one exactly, at 8) and all eight are under `SOLID_MAX_B`. The gate is deterministic, so it passes as long as nothing changes the draws of seeds 1..16. See "Next Phase Readiness".

### Development seeds (17..144), before Task 3

I chose the spots' layout on seeds the gate does not use. Every run, 64 matches each; `none` is this tree with `landings` taken out of the row.

| Layout | Seeds | perMatch | With a capture | Teams | Furniture deaths a bot-minute | Catches | Home at once |
|--------|-------|----------|----------------|-------|-------------------------------|---------|--------------|
| none | 17..80 | 1.27 | 54 | 36 : 45 | 0.051 | 33 | 0 |
| none | 81..144 | 1.19 | 51 | 38 : 38 | 0.054 | 20 | 0 |
| 1: eleven spots, short steep chains over each spot | 17..80 | 1.30 | 52 | 40 : 43 | 0.050 | 47 | 19 |
| 1 | 81..144 | 1.39 | 53 | 46 : 43 | 0.040 | 48 | 24 |
| 2: nine spots (one west floor spot, none in the middle) | 17..80 | 1.23 | 51 | 32 : 47 | 0.049 | 31 | 51 |
| 2 without the two east-strip spots | 17..80 | 1.16 | 52 | 28 : 46 | 0.053 | 36 | 80 |
| **3: eleven spots, long chains with a direction (committed)** | 17..80 | 1.33 | 56 | 38 : 47 | 0.042 | 42 | 25 |
| **3** | 81..144 | 1.05 | 44 | 30 : 37 | 0.046 | 39 | 31 |

Over 17..144: none 1.23 and 74 : 83; layout 1 1.35 and 86 : 86; layout 3 (committed) 1.19 and 68 : 84. One standard error of perMatch on 128 seeds is about 0.07 to 0.1, so these three are not told apart by the capture rate. I committed layout 3, which did not score highest, because its chains give each low pass a direction with open air beyond the flag, and in lone flights nothing was downed on it (layout 1 lost one bot to the wall in the east strip in such flights). The runs of layouts 1 and 2 predate deviation 3's fix, which changed no number of layout 3. The fewer spots a layout has, the more flags go home at once and the wider the team split ran in these samples (28 : 46 with the east strip unmarked).

## Gates run and their measured results

All on the final tree (`4b8e758`) unless noted.

| Gate | Result |
|------|--------|
| `npm run lint` | clean (exit 0), after every task |
| `node tests/solids.mjs` | exit 0, **25 PASS, 0 FAIL** (23 + `landingDrops`, `landingApproachReach`) |
| `npm run test:sim` | exit 0, 112 PASS, 0 FAIL |
| `node tests/mp-sim.mjs` | exit 0, **125 PASS, 0 FAIL** (112 + 13). Wall-clock **11.9 s** (4.7 s on the starting tree, 4.9 s after Task 2); `bedroomCaptureRate` `ms` 7071 |
| `bedroomCaptureRate` info line | `{"perMatch":1.38,"withCapture":"14/16","medianFirst":101.8,"pickups":117,"wallDeaths":0,"outside":0,"solidPerBotMinute":0.042,"fanPerBotMinute":0.012,"softHits":4,"teamCaptures":[9,13],"fair":true,"ms":7071}` |
| `ctfCaptureRate` | PASS, perMatch 1.25, 8 / 12; its two lines are identical to the starting tree's (`ms` aside) |
| Task 3's fairness stage (128 seeds) | exit 0: `fairness {"teams":[66,83],"balance":0.114,"fair":true,"perMatch":1.16,"withCapture":100,"solid":0.043,"fan":0.012}`, 55 s |
| Islands gate: `node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json \| md5 \| grep -x ab2bf8692043c9727a8da49a368eb828` | exit 0, md5 `ab2bf8692043c9727a8da49a368eb828`: after Task 1, after Task 2 and in Task 3's chain |
| Task 3's whole verify chain | exit 0, 74 s |
| `npm run check` (extra) | exit 0: 145 modules, 0 problems; preload list 113 modules, 0 problems |
| `node tests/mp-server.mjs` (extra: server sim changed) | **1 run: exit 0, 227 PASS, 0 FAIL.** CPU before: 2.23 % user, 9.73 % sys, 88.3 % idle. The known flake (`coopObjectiveOnServer`) did not show |
| `BROWSER_PATH=... node tests/browser-probes.mjs aceTrace` | `PASS aceTrace {"samples":{"easy":181,"normal":181,"hard":181},"pass":true}`: one run. CPU before: 1.44 % user, 8.84 % sys, 89.71 % idle |
| `BROWSER_PATH=... node tests/browser-probes.mjs spNoMp` | `PASS spNoMp {"spRequests":114,"mpRequestsWithoutMp":[],"mpIndexWithMp":true,"pass":true}`: one run. CPU before: 1.80 % user, 9.20 % sys, 89.0 % idle |
| `tests/fixtures/ace-trace.json` | untouched: md5 `a594b6801b69b304a99a33bf43ad3d32`, `git diff --quiet` exit 0 |

For the two browser probes I read the PASS lines; my shell line did not capture their exit codes.

### Numbers the checks print

- **`landingDrops`:** 11 spots, 6 on the floor; 81 to 613 grid samples a disk; the narrowest gap between two disks is 4.3 u; a floor spot's centre is 113 to 323 u from the nearest toy.
- **`landingApproachReach`:** three nodes a chain, first node at y 220 to 400, last node 76 to 110 u from the centre and 35 or 38 u over the surface.
- **`bedroomLandedFlagsReached`** (seconds until the flag is home by touch): bed.flag 18, bed.east 27.8, desk.flag 16.4, desk.left 15.7, chair.seat 18.6, floor.west.south 20.4, floor.west.north 26.2, floor.middle 22.1, floor.north 27.2, floor.east.north 28.5, floor.east.south 41.6.
- **`bedroomAttackersFlyRoutes`:** most nodes passed on one route in one life 6 (Red) and 7 (Blue) in the full room, 13 and 14 by the lone bots on the passage routes; 44 open nodes, 7 passage nodes, 2 gates passed; farthest arrival 41 u from an open node, 21 u from a passage node.
- **`bedroomFanHold`:** a blade's centre line is over Red's gate node at clock 44.5 ms (and every 2250 ms); the bot's flight to the gate from 150 u takes 3888 ms; at the blade's moment the room's own gate sends it 0.4 rad round the arc.
- **`bedroomLoopsCycle`:** the hunter moves on 4 times in 40 s, the defender 46 times, each always to the next node.

## The landing spots

| id | centre (x, z) | r | y | chain's first node | pass direction |
|----|---------------|---|---|--------------------|----------------|
| bed.flag | (0, -650) | 140 | 115 | (330, 300, -470) | westbound over the Red pole |
| bed.east | (150, -470) | 90 | 115 | (160, 300, -130) | southbound |
| desk.flag | (0, 648) | 50 | 247 | (-290, 400, 560) | eastbound over the Blue pole |
| desk.left | (-175, 680) | 50 | 247 | (-350, 400, 470) | eastbound |
| chair.seat | (80, 150) | 60 | 190 | (80, 330, 480) | southbound, in at the seat's open north side |
| floor.west.south | (-220, -170) | 80 | floor | (-250, 260, 330) | southbound |
| floor.west.north | (-220, 120) | 80 | floor | (-250, 260, -330) | northbound |
| floor.middle | (-60, -250) | 60 | floor | (-300, 240, 60) | eastbound |
| floor.north | (130, 460) | 80 | floor | (330, 220, 180) | west-north-west |
| floor.east.north | (320, 150) | 50 | floor | (320, 260, 560) | southbound along the wall |
| floor.east.south | (320, -240) | 50 | floor | (330, 260, -640) | northbound along the wall |

Against 379 carrier downs of a 64-match sample (seeds 17..80, the tree without landings): 16 have no spot in reach (6 of 188 with the Red flag, 10 of 191 with the Blue one), 247 slide (66 u on average), 116 fall where they are. The dead zones are the room's corners, the air over both groups of toys, and under the bed and the desk.

## Files Created/Modified

- `server/sim/flags.mjs` - `SLIDE_MAX`, `spotAt`, `nearestLanding`, the landing branch of `release()`, the header
- `src/sim/bedroom.js` - `landings`, the header
- `server/sim/roles.mjs` - `approachTo`, `followApproach`, `reachedNode`, the chase branch, T1's exception, record fields `chain` / `chainLast`, the header
- `tests/solids.mjs` - `landingDrops`, `landingApproachReach`, `startFill` (both starts' flood fills made once and shared with `reachability`)
- `tests/mp-sim.mjs` - sections "the flag plays by the room" and "the room's bot behaviours", `bedroomCaptureRate` beside `ctfCaptureRate`

## Decisions Made

- **The slide.** `nearestLanding` returns the nearest spot the flag can fall onto, whatever its distance; `release()` holds it to `SLIDE_MAX`. A slid flag's drop point is 5 u inside the spot's edge on the line from its centre to the carrier.
- **The chase in a room with landing spots**, in the order the layer decides:
  1. A flag the bot turns to while it is still above the whole chain: straight at it, and past it without a touch straight round at it again, all the way down.
  2. A flag already under the chain's top: by the chain, from its first node, or for a bot within `PATH_PASS_R` of a leg from that leg's end, down to the lowest node that is not below the flag, then through the flag.
  3. A flag under the whole chain (about to land, or landed): every further pass begins at the chain's lowest node.
- **The aim point** is the islands' own, `CHASE_LIFT` 15 over the flag; no new constant.
- **Chain shape.** Three nodes, each lower than the one before, the last 35 to 38 u over the surface and 76 to 110 u short of the centre, laid so that what is beyond the flag is open air.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The plan's last leg cannot touch a landed flag: every leg of the chase is a rally**
- **Found during:** Task 2, lone flights before any check was written
- **Issue:** the plan flies the chain by rally and then "today's through-the-flag waypoint logic". The brain swaps a waypoint within 200 u for a patrol point at y 432 to 492, so a bot that had flown the chain to 13 u over its last node went on to circle over the flag. With that logic lone bots did not touch a landed flag in 45 s on 5 of 5 flights at desk.left and on most flights at five other spots (they came within 42 to 121 u).
- **Fix:** in a room with landing spots the flag's own point is the last node of the flight, flown by `flyTo` like the others. Plan 03 recorded the same fault for route ends and advised this.
- **Files modified:** server/sim/roles.mjs
- **Verification:** `bedroomLandedFlagsReached` (11 of 11 spots); mutation "no approach chains" fails it and `bedroomChaseApproach`
- **Commit:** `17aab2e`

**2. [Rule 1 - Bug] The chain is for a low flag, and it is joined at its first node**
- **Found during:** Task 2, lone flights
- **Issue:** the plan sends every chaser down the chain for a falling flag as for a landed one, entering "at the nearest node". Two faults. With the chain flown for a falling flag too, a flag let go 350 u over a floor spot was mostly touched only after 27 to 33 s, when it was nearly down (I did not trace those flights; the chain leads to the floor while the flag is still up). And a bot that joined at the chain's lowest node arrived there on any heading and turned for the flag inside the 150 u strip by the east wall: I traced two such flights into the wall, in all, 3 of 7 lone flights at a landed flag on one east spot and 1 of 7 on the other ended on the wall or the chair (four more with the flag still falling).
- **Fix:** the three rules under "Decisions Made". With them no lone flight I flew on the committed layout lost a bot: a landed flag and one falling from 150 and from 350 u over each of the eleven spots, from each of eight starts that lies within `CHASE_R` of it. Two of those flights, both at `chair.seat`, did not reach the flag within their 45 s.
- **Files modified:** server/sim/roles.mjs
- **Verification:** `bedroomChaseApproach` (first node from afar, the leg's end from beside the chain, straight at a flag above the chain, round again through the lowest node); two mutations of the join and the round-again rule each fail it
- **Commit:** `17aab2e`

**3. [Rule 1 - Bug] A stale node index after a carry**
- **Issue:** the chase reuses the record's `node`; a bot that chased on a spot, carried, and chased on the same spot again would have kept its carry route's index. Found by reading, not by a failing run: the 128 development matches score the same with and without the fix.
- **Fix:** `enterPath` and `flyLoop` clear the record's `chain`.
- **Commit:** `17aab2e`

### Other departures from the plan's wording

**4. Eleven spots, and two the plan does not list.** `bed.east` and `desk.flag` are added; the bed's main disk has r 140 (plan 01's note) and the desk's disks r 50 (plan: about 40). Six floor spots, the plan's upper bound.

**5. The toys' 100 u is held for a floor spot's centre, 40 u for its edge.** Read from the edge, as the plan may mean it, no spot fits in the strip between the east toys and the wall; `floor.east.south`'s edge is 53 u from the nearest toy, `floor.middle`'s 100 u.

**6. Chain start heights are 220 to 400**, not "about y 300" for every spot: a 30-degree descent to the floor needs a longer run than a spot's own region.

**7. A flag rests at -48.5 on the floor, not at `groundLevel + 1`.** The engine's rule is `max(heightAt, waterLevel) + 1` and the water level is half a unit over the ground; that is plan 03's fall floor, which I did not touch. The checks assert -48.5.

**8. `bedroomFanHold` is written for the gate as built.** The bot starts 150 u from the gate, not 100 (at 100 u on that leg it is 58.8 u under the plane, inside the commit zone, and would be judged by its own line instead). The plain hold-or-go is shown on a copy of the row with `gate.arc: 0`: a blade over the node at the bot's time of arrival holds it, half a blade pitch later it goes (the plan's "a quarter period later" is exactly one blade pitch, 2250 ms, where the next blade stands). On the room's own row the same blade moment sends it round the arc instead, and a level flight 30 u under the plane holds, stays held until the bot is at the hold circle, and then flies the leg to the gate again.

**9. `bedroomAttackersFlyRoutes` holds each kind of node to its own arrival rule** (the plan's one bound, `PATH_NODE_R + 20`, is true of passage nodes only), adds a lone bot on each team's passage route, and reads the two arrival rules directly.

**10. `bedroomPassageNoFight` takes the enemy flag off its pole** (a team-mate carries it), as plan 03 advised: while it is home a bedroom attacker's list is empty everywhere.

**11. `bedroomChaseApproach` asserts the first node from afar**, not the nearest node (deviation 2), and a rally on the line through the node, not at it.

**12. A thirteenth check, `bedroomLandedFlagsReached`.** `pathOf` / `nodeOf` existed already (plan 03).

**13. The RED commit was made after a prototype.** I designed the spots against a scratch copy of the rule first. For RED I restored `flags.mjs`, `bedroom.js` and `roles.mjs` to HEAD, ran both test files and committed the tests alone; then put the implementation back.

**Total deviations:** 3 auto-fixed (all Rule 1), 10 documented departures. **Impact:** the plan's data shape, exports, check names and gate hold as written. The chase differs from the plan's sketch in the ways listed, and plan 8.1's client will see a flag's drop point jump by up to 155 u.

## TDD record (Task 1)

- **RED (`2ef8502`):** `node tests/solids.mjs`: exit 1, 23 PASS, 2 FAIL: `landingDrops {"spots":0,"floors":0,...}`, `landingApproachReach {"report":[],"bad":[]}`. `node tests/mp-sim.mjs`: exit 1, 112 PASS, 5 FAIL: `bedroomFlagLandsOnDesk "spotAt is not a function"`, `bedroomFlagSlidesToSpot`, `bedroomFlagHomeFromDeadCorner`, `bedroomFlagUnderDeskGoesHome`, `bedroomFlagUnderBedGoesHome` (each "Cannot read properties of undefined": no `landings` in the row).
- **Semantic assessment:** all seven target checks ran and failed because the feature was absent; every earlier check of both files passed in the same runs. Two fail on a value (0 spots where 6 are asked); five fail on an exception the missing feature itself raises, inside each check's own guard, not at load. That is weaker evidence than a failed assertion on behaviour, and the same kind plan 01 recorded.
- **Classifier:** `gsd-tools check tdd-red-evidence` was not run: the project's tests print PASS / FAIL lines, none of the formats it reads, and `workflow.tdd_mode` is off. The evidence is the raw output and my reading of it.
- **GREEN (`bf6259b`):** all seven pass; solids 25 PASS, mp-sim 117 PASS.
- **Mutations of the rule, run in the working tree and restored:** with neither the height condition nor the column condition, `bedroomFlagSlidesToSpot`, `bedroomFlagUnderDeskGoesHome` and `bedroomFlagUnderBedGoesHome` fail; with no `SLIDE_MAX` limit those three and `bedroomFlagHomeFromDeadCorner` fail. I did not run either condition removed alone: on this data each implies the other (`landingDrops` holds every disk open to the ceiling), so I expect no check to fail then.

## Notes for later plans

**API as built**

- `server/sim/flags.mjs`: `SLIDE_MAX` 150; `spotAt(arena, x, z)` -> the spot or null; `nearestLanding(arena, x, z, y, heightAt)` -> `{ spot, d, px, pz }` or null. `d` can exceed `SLIDE_MAX`: the caller compares.
- A release's `{ type: 'return', reason: 'outside' }` now also means "no landing spot in reach". Plan 8.1's client must not word it as leaving the arena.
- A falling flag's `p0` is the slid point, up to 155 u from where its carrier went down.
- `ARENAS.bedroom.landings[]`: `{ id, x, z, r, y, approach: [[x, y, z], ...] }`. **Plan 05:** `approach` is the server's; decide whether `arenaWire` keeps the disks for the client. `arenaHash` must cover the nested arrays.
- `server/sim/roles.mjs`: record fields `chain` (the spot) and `chainLast`; while a bot chases, `nodeOf` is null and its record's `node` is its place in the chain.
- `tests/mp-sim.mjs`: `bedroomRoom(seed, { arena, humans, bots, epochAt })` -> `{ sim, director, flags, objective, world, events, flagEvents, run, planes, pose, add, thinkAll, place, give, lay, hang, onRoute }`. It lives in its section's block, like `ctfRoom`.

**Traps**

- **Plan 06: `server.mjs`'s `heightAt` wrapper must pass the third argument.** With two, every spot on furniture fails `heightAt(px, pz, y) === spot.y` and a flag let go over the bed, the desk or the chair slides to a floor spot or goes home.
- A chaser has a rally now, so it takes no target on the way bar one within 150 u. On the development seeds catches rose from 53 to 81 (17..144, layout 3 against none).
- A hand-placed bot with `role: 'defend'` alone on its team is dealt `attack` (the quota of one pilot); add an attacker beside it.
- `snapshot()` rounds to two decimals: compare a slid `p0` with a tolerance of 0.01.
- The flag's parachute falls through the fan's disc: the fan is not in `floorAt`, and the engine does not model the two meeting.
- A bot in level flight keeps well clear of a surface: in the one flight I traced, a bot aiming 16 u over the desk top levelled out 43 u over it (plan 02's look-ahead rays push it up), and a flag's cylinder reaches 41 u over the surface. A landed flag is touched on a descending pass; that is why the chains end 35 u up and 76 to 110 u out.
- From the hunters' loop a lone bot needs 16 to 42 s to a landed flag and the flag goes home after 30 s on the ground. Most flags are touched in the air (M128: 632 by touch, 12 by the timer).
- `chair.seat` is the hardest spot: a pocket with the back to the south. Lone flights at a flag landed there took 15 to 43 s depending on the start, and from one start more than 45 s.

**The gate**

- `RATE_MIN_B` 1.0, `WITH_MIN_B` 12, `SOLID_MAX_B` 0.06, set from M16 (1.38, 14, 0.042).
- If a later plan's change moves seeds 1..16: measure M16 and M128 again and apply the rule again; the floor (0.5, 8, 0.5) is the only fixed line.
- Cost: 16 bedroom seeds 6.9 s, 128 seeds 54 s. `node tests/mp-sim.mjs` now takes 11.9 s.

## Issues Encountered

None that needed more than the deviations above. No stop rule or precondition fired; `git stash` was not used.

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 08-05. No blocker.
- **For the owner or the planner, one judgment this plan cannot make (coverage D7).** The gate's thresholds follow the plan's rule and the committed run passes them. But seeds 1..16 scored 1.38 where the 128-seed mean is 1.16, and two of the tree's eight 16-seed blocks score under `RATE_MIN_B` and `WITH_MIN_B`. A change in plans 05 to 07 or in 8.1 that reshuffles the bots' draws can fail the gate with no regression behind it. The rule's margins (0.3 captures, 2 matches) are about one standard deviation of a 16-seed block on this map (0.30). Options: keep the rule and re-apply it when the gate moves; or widen its margins; or gate on more seeds (128 seeds cost 54 s).
- **Fairness.** 66 : 83 over seeds 1..128 is fair by `fairSplit`, and by the 25 % line alone. Blue has led in every large sample so far: 134 : 150 on plan 03's tree, 68 : 84 on seeds 17..144 here, 66 : 83 on 1..128 (the last two share seeds 17..128). None of these is outside two standard deviations of an even split; I have not looked for a cause.
- **The layout is one of three I played**, chosen for how its chains are flown, not for its score (see the development table). The capture rate does not tell the three apart.

## Self-Check: PASSED

- Modified files exist: `server/sim/flags.mjs`, `src/sim/bedroom.js`, `server/sim/roles.mjs`, `tests/solids.mjs`, `tests/mp-sim.mjs`.
- Commits exist on this branch: `2ef8502`, `bf6259b`, `17aab2e`, `4b8e758`; `git rev-list --count ccdaff4..4b8e758` = 4.
- Every task's acceptance criteria were run after its task; the plan-level verification was run on the final tree (table above).

---
*Phase: 08-bedroom-ctf-map*
*Completed: 2026-10-11*
