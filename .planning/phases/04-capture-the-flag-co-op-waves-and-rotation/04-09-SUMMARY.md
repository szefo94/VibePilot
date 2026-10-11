---
phase: 04-capture-the-flag-co-op-waves-and-rotation
plan: 09
subsystem: multiplayer
tags: [rotation, mode-switch, room-current-mode, cycle-table, server-authority, protocol-v13, match-lifecycle, untrusted-input]

# Dependency graph
requires:
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "plan 01 — mode rows with objective / killScore / arena / defaults, cleanRules with per-mode defaults and overrides, room.flags, the warmup hold; plans 03 / 04 — the arena option of the sim and the director, room.objective; plans 05–08 — the wave run (humanTeam, fill, maxChasers, room.run, room.simRng), the pool and the bench (c.spectating, c.late), room.boss, the vote (room.votes, room.nextRun)"
  - phase: 03-pilot-career-and-match-loop
    provides: "the match lifecycle on the server tick (enterPhase, endMatch, advanceMatch, phaseLength, matchMsg), payXp, the room's rules from the creating HELLO"
  - phase: 01-server-run-bots-in-tdm
    provides: "RoomSim / BotDirector built from one seeded stream, BOT_ROSTER / BOT_DOWN gone, the World Manifest keyed by the room's mode"
provides:
  - "src/net/rotation.js: STEP_MODES, MAX_STEPS, ROT_MAX_CHARS, DEFAULT_ROTATION, encodeRotation, decodeRotation, cleanRotation, CYCLE_POINTS, CYCLE_BONUS_XP, cycleWinners"
  - "protocol: MODES.rotation (rotation: true, arena 'islands'), setRotationCleaner, cleanRules(…, 'rotation') → the first step's rules + steps, MATCH.cycleMs, MSG.MODE; WELCOME cur / step / steps; MATCH end cycle + cycleMs; the rooms row's cur / step / steps; HELLO.rules.rot"
  - "server: modeOf(room), room.cur, room.rot { steps, idx, home, cycle }, setupMode, resetForMode, applyTeams, switchStep, cycleRow, addCycle, cycleEnd; startSim from the row in force with a per-step seed; no vote in a rotation room"
affects: [04-10, 04-11]

# Actuals (#2632) — estimateTokens scale: chars/4 over the realized diff (git diff 7757d85..20a86fd outside .planning, changed lines only: 76779 chars)
actuals:
  tokens: 19195
  tasks: 2
  commits: 2
plan_head_before: 7757d856fe0752da4af25b9dd445759bd84c796a
plan_head_after: 20a86fde2acfc17491919e3b3ba8badf8512cd87

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A current mode above the mode table: the room keeps its identity (key, list row, manifest) under one mode and plays by another's row; one function (modeOf) is the only read of a mode row, and a grep proves no other read is left"
    - "A switch as teardown → identity → teams → mode state → rebuild → announce → restart: one function tears down and creates nothing, and the engines are rebuilt by the function that builds them in a fresh room"
    - "A late-bound hook between two shared modules that must not import each other both ways: the dependent module registers its cleaner with the base module when it loads"
    - "A wire list read whole or not at all: one bad element refuses the list and the default is used — never a partly applied decision"
    - "A bonus the server announces but never pays: it rides in a message with a key the client commits once"

key-files:
  created:
    - src/net/rotation.js
  modified:
    - src/net/protocol.js
    - server/server.mjs
    - tests/mp-server.mjs
    - tests/mp-sim.mjs

key-decisions:
  - "04-09: a rotation room is a current mode above the MODES table: room.mode stays 'rotation' (its key, its list row, its World Manifest's mode), room.cur names the step in force, and modeOf(room) = MODES[room.cur ?? room.mode] is the server's one read of a mode row; MODES.rotation is a superset row with arena 'islands', so a rotation room's map has the flag sites' keep-out for its whole session"
  - "04-09: a rotation's steps travel as one string in HELLO.rules.rot — steps joined by ',', a step its mode and numbers joined by '.' (tdm / ctf: sl.tl.ts.mh, coop: wv.lw.df.ts.mh; an empty number is the mode's default) — read only by the HELLO that creates a non-default room; a string over 200 characters, with more than six steps, a mode outside tdm / ctf / coop or a step with too many numbers is refused whole and the room runs the default TDM → CTF → co-op; every number goes through cleanRules for its step's mode"
  - "04-09: when a rotation room's results end it switches in this order: the step's index (a new cycle after the last step), resetForMode (teardown only: flags, objective layer, run, vote, boss, every human's per-life state, the whole sim), room.cur / rules / teamSize, applyTeams, setupMode (the step's flags), startSim from the new row (a per-step seed: seed ^ 0x5eed ^ idx × 0x9e37 — a plain room's seed is unchanged), MODE to the room, the warmup; no slot is ever written"
  - "04-09: Red and Blue are remembered per pilot (room.rot.home) from the first team step a pilot gets a team in — at its join, or at the first team step after it joined during co-op (the team with fewer humans, in join order); a co-op step puts everyone on the Wing without touching that memory and every team step restores it, so two team steps in a row change nobody's team"
  - "04-09 (flagged assumption): no vote is held after a lost co-op step in a rotation room — the room moves on to its next step; a VOTE there is dropped and no tally is sent. Reversible: one branch in advanceMatch would keep the room on its co-op step for a retry majority"
  - "04-09: every human in a rotation room has a cycle row { k, d, caps, rets, waves, pts } — kill 1, capture 5, return 2, cleared wave 3 (everyone present), boss 10 (everyone present), a team's match win 5 (its humans), a won run 10 (everyone) — made at zero at its join and gone when it leaves; the last step's MATCH end carries cycle { n, rows, winners, bonus, ms } and lasts MATCH.cycleMs (10 s) longer; everyone tied on the most points wins 500 XP, nobody when nobody scored (bonus 0); the server never pays it — the client commits it once per cycle"
  - "04-09: D-38 by expiry — the default rotation room is deleted after emptyRoomTtl like any room; /rooms keeps listing rotation:lobby (not running, step 1 of 3) and the next pilot starts it afresh with that pilot's seed; there is no in-place reset"
  - "04-09: a rotation room's join limit is the current step's max humans (10 in the default rotation's team steps, 5 in its co-op step); nobody is dropped at a switch"

patterns-established:
  - "Server checks of a rotation: end the step yourself, then nextStep(c, key, n) lets the results run out and returns the MODE that follows; hold results open with room.match.ms = -600000; shorten a default step with room.rules.scoreLimit = 1"
  - "A one-kill TDM step with bots is ended by the bots within seconds: bring the World Manifest in under held results when a check needs the step's end to be its own"

requirements-completed: [MATCH-05]

coverage:
  - id: D1
    description: "The rot step list as untrusted input: read whole or not at all (≤ 200 characters, ≤ 6 steps, tdm / ctf / coop only, no more numbers than the mode has), every number rounded, clamped and defaulted by cleanRules for its step's mode within the server's caps, the server's match option still winning over a mode row; anything invalid or empty is the default rotation, never zero steps; a one-step string is a one-step rotation; encode and decode round-trip"
    requirement: MATCH-05
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#cleanRotationClamps"
        status: pass
    human_judgment: false
  - id: D2
    description: "A rotation room is made from its creator's step list and from nobody else's: WELCOME names the step in force (cur, step, steps) under mode 'rotation' with that step's rules and teams; a joiner's own list changes nothing; the default room runs the default steps whatever its first HELLO carries; the room list's row says where the cycle is"
    requirement: MATCH-05
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#rotationWelcome, rotationDefaultRoomExpires, roomsListDefaults"
        status: pass
    human_judgment: false
  - id: D3
    description: "The room cycles TDM → capture the flag → co-op → TDM when each match's results end: MODE with the new mode, rules, teams and arena, then the warmup; slots never change; each step's sim is built from that step's row after its rules, teams and flags are set — the TDM sim has no arena and no objective layer and fills both teams, the capture-the-flag sim has the arena and the flag roles bound to the step's flags with arena bots, the co-op sim fills the Wing only (three allies for two humans) and its only team-1 bots are the run's enemies; every bot of the old step leaves the room, the new roster comes before MODE"
    requirement: MATCH-05
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#rotationCycles"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every mode read on the server goes through the step in force: a death in a co-op step takes a life of the pool and scores nothing (the 'rotation' row itself is a teams match); no read keyed by the room's declared mode is left in server.mjs"
    requirement: MATCH-05
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#rotationKillsDontScoreInCoopStep"
        status: pass
      - kind: other
        ref: "grep -cE \"MODES\\[(c\\.)?room\\.mode\\]\" server/server.mjs → 0; npm run test:mp (322 PASS: every earlier server check runs through modeOf)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Teams persist through the cycle: Red and Blue carry over between team steps, a co-op step merges everyone into the Wing and the next team step gives each pilot the same team back; a pilot who joins during co-op is on the Wing and gets a team at the next team step (the smaller one, in join order); a pilot who joins during a team step goes to the team with fewer humans; no vote is held on a lost run in a rotation room and no retry is announced"
    requirement: MATCH-05
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#rotationJoinerTeam, rotationCycles"
        status: pass
    human_judgment: false
  - id: D6
    description: "D-38 by expiry: emptied in its second step, the default rotation room is kept its emptyRoomTtl and then deleted exactly like a plain room, while GET /rooms still lists rotation:lobby — not running, cur 'tdm', step 1 of 3; the next pilot gets a new room at step 1 with an empty cycle table and that pilot's map seed"
    requirement: MATCH-05
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#rotationDefaultRoomExpires"
        status: pass
    human_judgment: false
  - id: D7
    description: "The cycle table adds up across the steps: a kill 1, a capture 5, a return of the own flag 2, a cleared wave 3 to everyone present, the boss 10, a team's win 5 to its humans, a won run 10 to everyone; a death is counted and never paid; a pilot who joins mid-cycle starts at zero"
    requirement: MATCH-05
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#rotationCycleTable"
        status: pass
    human_judgment: false
  - id: D8
    description: "The cycle end: the last step's MATCH end carries the cycle's number, table, winners and the 500 XP bonus, and its results last resultsMs + cycleMs (left 10300 of 300 + 10000); the room does not move on when plain results would be over and the table stands while they show; after them MODE to step 1 and a new cycle with an empty table; the ends of the other steps carry no cycle"
    requirement: MATCH-05
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#rotationCycleEnd"
        status: pass
    human_judgment: false
  - id: D9
    description: "The cycle's edges: a pilot who leaves keeps no row even when it led, and is not among the winners; a table in which nobody present scored has no winner and no bonus; a one-step rotation ends a cycle with every match and starts the next on the same step"
    requirement: MATCH-05
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#rotationCycleLeaverRow"
        status: pass
      - kind: unit
        ref: "tests/mp-sim.mjs#cleanRotationClamps (cycleWinners: a tie in row order, an empty table, all zero, junk)"
        status: pass
    human_judgment: false
  - id: D10
    description: "Plain rooms and single-player untouched: a plain room has no cur and reads its own row, its sim seed is what it was (sim-bench checksums unchanged), every earlier server and browser check passes, the golden aceTrace is exact and single-player loads no multiplayer module"
    verification:
      - kind: other
        ref: "node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json → 8064f2ec; --team-size 8 → 48496a95"
        status: pass
      - kind: integration
        ref: "npm run test:mp (322 PASS, 0 FAIL)"
        status: pass
      - kind: e2e
        ref: "npm run test:mp-browser (76 PASS, 0 FAIL, on Task 1's tree and on the final code); npm run test:browser -- aceTrace spNoMp startup (3 PASS)"
        status: pass
    human_judgment: false
  - id: D11
    description: "Prohibition: a switch never changes a human's slot, changes a team only by the co-op merge and its restore, and never empties the cycle table before the cycle winner has been shown"
    requirement: MATCH-05
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#rotationCycles (slots and teams at every switch), rotationJoinerTeam (slots 0,1,2,3 and teams 0,1,0,1 after a merge), rotationCycleEnd (the table intact 450 ms into the extended results)"
        status: pass
    human_judgment: true
    rationale: "The plan classes this prohibition as judgment-verified. The tested half is above; that no other path writes c.slot or c.team is a reading of server.mjs: c.slot is assigned in join() only, c.team in join() and applyTeams() only, and room.rot.cycle is replaced in switchStep() only — after the extended results"
  - id: D12
    description: "A rotation room played in a browser: a page following the switches, the cycle tab, the winner screen (the phase's human check for MATCH-05)"
    requirement: MATCH-05
    verification: []
    human_judgment: true
    rationale: "Not built by this plan: the page side is plan 10. A throwaway probe showed a real page joining a rotation room (its World Manifest accepted under mode 'rotation', the keep-out map generated) and staying online through both switches with no page error — and playing every step as team deathmatch, as expected before plan 10"

# Metrics
duration: 1h 4m
completed: 2026-10-11
status: complete
---

# Phase 4 Plan 09: The rotation room on the server Summary

**A room of mode `rotation` now plays a list of steps — TDM → capture the flag → co-op by default, or up to six arranged by its creator in one checked wire string — switching when each match's results end: one teardown, the next step's rules and teams, flags, a sim rebuilt from that step's own mode row, MODE, warmup; slots and Red / Blue persist, a cycle table adds up every human's points, and the last step's results carry the cycle's winners and their bonus for ten more seconds.**

## Performance

- **Duration:** 1h 4m (about 35 minutes of it two full runs of the multiplayer browser suite)
- **Started:** 2026-10-11T06:27:09Z
- **Completed:** 2026-10-11T07:31:00Z
- **Tasks:** 2 of 2
- **Files modified:** 5 (1 created, 4 modified) — exactly the plan's `files_modified`

## Accomplishments

- **A current mode above the mode table.** `modeOf(room) = MODES[room.cur ?? room.mode]` is the server's one read of a mode row; all 29 reads keyed by the room's declared mode are gone (26 `MODES[room.mode]` and 3 `MODES[c.room.mode]`; the plan counted 17 — the file had grown since). A plain room has no `cur` and behaves as before.
- **The step list.** `src/net/rotation.js` reads `rot` whole or not at all and cleans every number through `cleanRules` for its step's mode; the default is TDM → CTF → co-op.
- **The switch.** `switchStep` runs teardown → step → teams → flags → `startSim` → MODE → warmup. `resetForMode` only tears down; the sim, the director, the flag roles and the allied layer are rebuilt by the same `startSim` a fresh room uses, from the new step's row.
- **Teams and slots.** Slots are never written. Red and Blue are remembered per pilot and restored after every co-op step.
- **The cycle.** A row per human, points on every scoring path, the winners and the bonus in the last step's results, which last `MATCH.cycleMs` longer.
- **D-38.** The default rotation room expires like any other; its list row stays.

## Task Commits

1. **Task 1 (tracer): rotation.js, MODES.rotation, modeOf and the sweep, switchStep / resetForMode, team persistence, the default room by expiry** — `49c26a4` (feat)
2. **Task 2: the cycle table and the cycle winner** — `20a86fd` (feat)

Tracer gate: Task 1's `<verify>` carries only `<automated>` and `human_verify_mode` is `end-of-phase`; it was re-run on the committed tree and passed (319 PASS, 0 FAIL, checksum 8064f2ec) before Task 2 started.

Task 2 carries `tdd="true"`; `workflow.tdd_mode` is false, so it is one commit. Its three checks were written first and seen failing — `rotationCycleTable`, `rotationCycleEnd`, `rotationCycleLeaverRow`: 3 failures, with every Task 1 check still passing — before `server.mjs` was changed.

## Files Created/Modified

- `src/net/rotation.js` (new) — the step list's wire form and cleaner, the cycle's points, bonus and winners
- `src/net/protocol.js` — `MODES.rotation`, `setRotationCleaner`, `cleanRules` for mode 'rotation', `MATCH.cycleMs`, `MSG.MODE`; the HELLO, WELCOME, MATCH docs and the mode's description
- `server/server.mjs` — `modeOf` and the sweep; `room.cur` / `room.rot`; `setupMode`, `resetForMode`, `applyTeams`, `switchStep`; `startSim` from the row in force; `voting` never in a rotation room; the rooms row and WELCOME fields; `cycleRow`, `addCycle`, `cycleEnd`, the hooks, `phaseLength`
- `tests/mp-sim.mjs` — `cleanRotationClamps`
- `tests/mp-server.mjs` — the rotation section (eight checks); `roomsListDefaults` also wants the rotation lobby

## Verification

| Command | Tree | Result |
|---------|------|--------|
| `npm run lint` | before both commits, final HEAD | pass |
| `npm run check` | Task 1, Task 2, final HEAD | pass — 142 modules, preload list 113 modules |
| `npm run test:mp` | Task 1 (twice before the commit, once after it as the tracer gate) | pass — 319 PASS, 0 FAIL each |
| `npm run test:mp` | Task 2's tree, final HEAD | pass — 322 PASS, 0 FAIL each |
| `npm run test:sim` | Task 1, Task 2, final HEAD | pass — 87 PASS, 0 FAIL |
| `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` | Task 1 (twice), Task 2, final HEAD | `"checksum":"8064f2ec"`; with `--team-size 8` `"checksum":"48496a95"` — unchanged, as expected |
| `npm run test:mp-browser` | Task 1's tree, before its commit | pass — 76 PASS, 0 FAIL |
| `npm run test:mp-browser` | Task 2's tree = the final code, before its commit | pass — 76 PASS, 0 FAIL |
| `npm run test:browser -- aceTrace spNoMp startup` | final HEAD | pass — 3 PASS; `tests/fixtures/` untouched |

No run failed, so nothing was rerun. The known flaky checks (`pickerCountsPlayersAndBots`, `coopWaveHud`, `mpNemesis`, `coopBossWave`, `coopObjectiveOnServer`) passed in every run of this plan. The full single-player suite (`npm run test:browser`, 78 probes) was not run: the only `src/` changes are `src/net/protocol.js` and the new `src/net/rotation.js`, which no page module imports yet; the three probes above cover the golden trace, the no-multiplayer check and start-up. The two browser runs took 17 and 18 minutes, each detached and alone.

Acceptance criteria of both tasks were re-run as greps on the final HEAD and hold (rotation.js: the four `export function`s 4; protocol.js: `rotation: true` 1, `MODE: 'mode'` 1, `arena: 'islands'` 2, `cycleMs: 10000` 1; server.mjs: `const modeOf = ` 1, `MODES[(c.)room.mode]` 0, `function switchStep` 1, `function resetForMode` 1, `startSim(room)` inside `switchStep` 1, `resetRotation` 0, `cycle.rows` 4, `cycleWinners(` 1, `cycleMs` 6).

New checks — mp-sim: `cleanRotationClamps`; mp-server: `rotationWelcome`, `rotationCycles`, `rotationKillsDontScoreInCoopStep`, `rotationJoinerTeam`, `rotationDefaultRoomExpires`, `rotationCycleTable`, `rotationCycleEnd`, `rotationCycleLeaverRow`. Adapted: mp-server `roomsListDefaults`.

Outside the suite:

- **A mutation.** With `modeOf` reading `MODES[room.mode]` (the stale read the plan's invariant names) the rotation section goes red at once: `rotationWelcome` fails (WELCOME carries the rotation row's arena in a TDM step) and the section stops at the capture-the-flag step, which has no flags. Restored from a copy before anything else ran.
- **A real page** (a throwaway script, Chrome with the software renderer, the default rotation with one-point steps, a second pilot from Node): the page joined `rotation:probe`, its World Manifest was accepted under mode 'rotation' with 0 terrain mismatches, `RULES.keepOut` held both flag sites, and it stayed online through the switch to capture the flag and to co-op with no page error. It plays every step as TDM (see Known Stubs).

What the tests do not cover:

- **A page.** No browser check loads a rotation room: the client half is plan 10. The probe above is the only page evidence.
- **A switch with no World Manifest.** A room whose manifest never came, or was dropped (`reconsiderWorld`), switches without a sim and gets one for whatever step is in force when the upload arrives. That path is `startSim`'s early return — the one a fresh room uses — and is not driven through a switch by a check.
- **A whole match per step.** Every step is ended by one kill, one capture or a boss report; the bots of a rotation room are only counted and inspected, never left to play a step out.
- **Sudden death, a draw and a time limit inside a rotation.** A draw gives no cycle points by the code's one condition (a winner of 0 or 1); none is driven.
- **A rotation longer than three steps, or one with two team steps apart from the default order.** `tdm → ctf` (two team steps in a row) is covered by `rotationCycles`; six steps only by the pure check.
- **More than four humans, and a step smaller than the humans it inherits** (see the deferred item on the room's human limit).
- **The per-step seed's effect.** That a later step's bots differ from the first step's is read from the seed expression, not asserted.

## Decisions Made

- **The rotation always advances; no vote.** See deviation 3 and the flagged assumptions.
- **`home` is written in team steps, never at a merge.** See deviation 1.
- **A string of seven steps is refused whole; a list of seven entries keeps its first six.** The plan's check line says "7 steps → 6" and its `decodeRotation` rule says a string with more than six parts is refused; both hold this way, and the must-have ("anything invalid falls back to the default rotation") is the string's rule.
- **A step with more numbers than its mode has refuses the string** (`tdm.1.2.3.4.5`): an extra number is a list the writer and the reader disagree about.
- **Trailing empty numbers are left off when encoding** (`ctf...5`, `tdm`), so a canonical string round-trips exactly.
- **The cycle's bonus is 0 when there is no winner**, and the cycle carries its own `ms` beside the end's `cycleMs`: plan 10's winner screen reads `m.cycle.ms`.
- **Cycle rows exist for humans in the room only.** A row is made at a join and at a first score; a wrap empties the table and makes no rows, so a pilot who has not scored in the new cycle has none.
- **The join limit is the current step's.** The plan gives each step its own rules; one cap for the whole room is a product decision (deferred-items.md).
- **`resetForMode` clears three more things than the plan lists**: `c.late`, `room.bossPos` (the dashboard's boss marker) and `room.simRng`.
- **A rotation room's log line** names its steps and its step, then the step's own rules; every switch is logged (`↻ step 2 / 3: Capture the flag · …`).
- **The rotation row sits last in `MODES`**, so the room list and the Create-room select show Rotation after Shared skies and no existing position changes.

## Flagged assumptions

Reversible at the Phase 4 playtest; the first three are the plan's own.

| # | Assumption | How to reverse |
|---|------------|----------------|
| 1 | D-38 is delivered by normal expiry: the room object dies after 30 s empty, the lobby row stays listed, the next pilot gets a fresh room with a fresh seed (OQ 13 / A16) | An in-place reset that also renews `room.seed` and `room.world` |
| 2 | A pilot who leaves and rejoins during a cycle has a new id, a new cycle row and no remembered team (rows and `home` are keyed by connection id) | Key both by a client-held token |
| 3 | A rotation room's TDM bots and earlier co-op runs use up the map's base clusters, so later co-op steps may have no ground objective (R7) | A server-spawned objective entity — out of scope |
| 4 | **No vote in a rotation room** (this plan's choice; the plan did not say): a lost co-op step ends like a won one — the room moves on | In `advanceMatch`, for a rotation room in a co-op step, call `decideNextRun` and stay on the step when it decides a retry |
| 5 | **A rotation room's human limit is the current step's** (this plan's reading) | One `maxHumans` for the room at join — see deferred-items.md |
| 6 | The same `?seed=` gives a rotation room another map than a plain TDM room (the keep-out), and its TDM and co-op steps fly on that map with armed bases (R1's consequence) | Drop `arena` from the rotation row |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The planned team rule would have moved pilots between two team steps**
- **Found during:** Task 1 (writing `applyTeams`)
- **Issue:** the plan writes `rot.home` only at a co-op merge and, at a team step, gives every pilot without one "the smaller team". The default rotation's first switch is TDM → CTF with no co-op before it: nobody has a `home`, so both pilots would be dealt again — with one human a side the second lands on Red. That breaks the plan's own check ("teams: both unchanged") and its prohibition.
- **Fix:** `home` is written when a pilot first gets a team in a team step — at its join, or in `applyTeams` for a pilot who joined during co-op — and a merge never writes it; `leave()` deletes it. A team step restores `home` for everyone who has one and spreads the rest over the smaller team in join order.
- **Files modified:** server/server.mjs
- **Verification:** `rotationCycles` (TDM → CTF: the same teams), `rotationJoinerTeam` (co-op first, then Red / Blue in join order; the same teams back after a merge of four)
- **Committed in:** 49c26a4

**2. [Rule 1 - Bug] `cleanRotation` needed cleanRules' third level**
- **Found during:** Task 1
- **Issue:** the plan's `cleanRotation(raw, { caps, defaults })` drops `overrides` (04-01: the server's `match` option, which must win over a mode row). Without it the capture-the-flag step of a default rotation on a test server with `timeLimitMs: 0` would have the row's ten minutes, while a plain capture-the-flag room on the same server has none.
- **Fix:** `cleanRotation(raw, { caps, defaults, overrides })`; `cleanRules(…, 'rotation')` passes all three.
- **Files modified:** src/net/rotation.js, src/net/protocol.js
- **Verification:** `cleanRotationClamps` (`override`: 7 / 0 for both steps), `rotationDefaultRoomExpires` (the lobby's steps on the test server)
- **Committed in:** 49c26a4

**3. [Rule 2 - Missing critical] A vote would have been held, tallied, shown and thrown away**
- **Found during:** Task 1 (the dispatch's checklist: how a lost co-op step's vote meets the rotation)
- **Issue:** the plan sends a rotation room to `switchStep` when its results end and clears `room.votes` in `resetForMode`, but leaves `voting(room)` true under a lost co-op step: the server would accept votes, broadcast tallies, and then switch whatever the wing voted.
- **Fix:** `voting(room)` is false in a rotation room — a VOTE is dropped, no tally is sent, `decideNextRun` is not called. Recorded as flagged assumption 4. The page's side (its own rule opens the box) is in deferred-items.md and `.planning/WINDOWS.md`.
- **Files modified:** server/server.mjs, src/net/protocol.js (the mode's description)
- **Verification:** `rotationJoinerTeam` (`noVote`: a run lost in wave 2, two retry votes, no vote kept, no tally, no `retry` in any MATCH, the room on its TDM step)
- **Committed in:** 49c26a4

**4. [Rule 2 - Missing critical] A step with too many numbers was not refused (threat T-04-32)**
- **Found during:** Task 1
- **Issue:** the plan's `decodeRotation` refuses length, step count and modes; `tdm.1.2.3.4.5.6.7` would have been read with its extra numbers silently ignored.
- **Fix:** a step with more numbers than its mode has refuses the whole string.
- **Files modified:** src/net/rotation.js
- **Verification:** `cleanRotationClamps` (`refused`: `tdm.1.2.3.4.5`, `coop.5.0.0.5.5.5`)
- **Committed in:** 49c26a4

### Other differences from the plan's text

- **The World Manifest comes in under the TDM step's held results, not at the start.** A one-kill TDM step with eight bots is ended by the bots; the check ends it with its own kill, holds the results, uploads, inspects the TDM sim, and lets the results run out.
- **Four rooms instead of one.** `r1` is the plan's cycle; `r2` (co-op first) carries the newcomer, joiner, restore and no-vote cases; `r3` (one two-kill TDM step) the one-step rotation, the leader who leaves and the cycle with no winner; `r4` (one capture-the-flag step, two pilots, no bots) the return.
- **`rotationDefaultRoomExpires` shortens the lobby's first step** by setting `room.rules.scoreLimit = 1` in the debug room: the default step is 30 kills.
- **The cycle end:** `bonus` is 0 without a winner; `cycle.ms` is added.
- **WELCOME's `arena` is absent in a step without one; MODE's is `null`** (the plan's `?? null` for MODE; WELCOME kept as plan 01 has it).
- **Checks beyond the plan:** the no-vote case, the return's cycle points, the leader-leaver and no-winner cycle, the one-step rotation on the server.
- **`.planning/WINDOWS.md`** has two new open entries (the dispatch asked for the page-side stub to be recorded).
- **No change to `src/net/rotation.js` or `src/net/protocol.js` in Task 2**: the cycle's constants and docs went in with Task 1, as the plan's Task 1 text has them.
- **The multiplayer browser suite was run twice**, once on each task's tree before its commit (the project's gate), the second being the run on the final code the dispatch asked for.

---

**Total deviations:** 4 auto-fixed (2 bugs in the plan's design, 2 missing critical: the vote and a threat mitigation)
**Impact on plan:** none on scope; every artifact and truth is delivered, in exactly the plan's five files. Two rules differ from the plan's text: when `home` is written, and that a rotation room holds no vote.

## Issues Encountered

- **Two of my own wait loops never ended.** They polled `pgrep -f tests/mp-browser.mjs`, and their own command lines contain that name, so each matched itself after the suite had finished. Seen from the suite's log (76 PASS, "all passed", file no longer growing) and the process list; the two shells were stopped by PID. No test process was touched; the second run was waited for by the suite's own PID.
- **The `rot` format looks like dotted quads.** `tdm.1.0.5.10` and the examples in `rotation.js` / `protocol.js` are rules (score limit, minutes, pilots per team, max humans), not addresses; a scanner for IP addresses will flag them. Every full TDM or capture-the-flag step is four numbers below 256 by construction.

## Known Stubs

Both are the page side, recorded as open entries in `.planning/WINDOWS.md` and in `deferred-items.md`:

- **Entry 2 — `src/mp/index.js`:** a page in a rotation room ignores MODE and plays every step as TDM (its teams, flags, wall, `hostileFire` and wave banner stay as at load). The picker already lists "Rotation · lobby" and the Create-room form offers the mode. Plan 10 resolves it.
- **Entry 3 — `src/mp/waveHud.js` line 369:** `retryWave()` would open the retry vote box under a rotation room's lost co-op step, where the server holds no vote. Plan 10 must not open it in a rotation room — its plan text does not mention this.

Nothing on the server is a placeholder.

## Notes for later plans

- **Plan 10 — the wire as built.**
  - WELCOME: `mode: 'rotation'`, `cur`, `step` (1-based), `steps` (a count); `rules`, `team`, `arena`, `ctf`, `run`, `scoreLimit`, `timeLimitMs` are the current step's. `arena` is absent (not null) in a step without one.
  - MODE: `{ cur, rules (cleaned shape), wire (rulesWire), teams: [[id, team]], step, steps, arena: object | null, teamNames?: [a, b] }`.
  - What a page receives at a switch, in order: BOT_DOWN `gone` for every old bot; for a capture-the-flag step a FLAG reset (from `startSim`, **before** MODE); BOT_ROSTER with the new bots; **MODE**; SCORE (reset); SPAWN; FLAG reset (capture the flag); MATCH warmup; then, when the warmup ends, SCORE, MATCH live and — co-op — WAVE and BOT_ROSTER. A handler that clears bots on MODE must not lose the roster that arrived just before it.
  - MATCH end of the last step: `cycle: { n, rows, winners, bonus, ms }` and top-level `cycleMs`; `left` covers `resultsMs + cycleMs`. `bonus` is 0 and `winners` is `[]` when nobody scored. A joiner's WELCOME.match carries the same end. A one-step rotation sends it after every match.
  - `rows` holds only humans in the room who have a row: a pilot who has not scored since the cycle began has none (a joiner gets a zero row; a wrap makes none). The Cycle tab should draw zeros for a peer without a row.
  - HELLO: the step list is `rules: { rot: '<string>' }` and nothing else in `rules` is read for a rotation room. `encodeRotation(steps)` takes `[{ mode, rules }]` with the rules in the **wire** form (`sl, tl, ts, mh` / `wv, lw, df, ts, mh`, numbers; anything else is left empty).
  - `/rooms`: a rotation row adds `cur`, `step`, `steps`; its `rules`, `max` and `bots` are the current step's. It carries no list of the steps' modes: "what is left" is a count unless `roomList` gains one.
- **Plan 10 — the server edits its plan names.** `room.rot.cycle.rows` is the live table (plain numbers, at most one row a human in the room): add it to the SCORE broadcasts (`tally`, `resetScore`, `syncBots`, `scoreCapture`, the host BOT_DOWN path) and to WELCOME. Points for a cleared wave, the boss and a match's end change rows with no SCORE of their own.
- **Plan 10 — no vote.** `voting(room)` is false in a rotation room; make `retryWave` (waveHud.js) return 0 there, or the box shows buttons that do nothing (`.planning/WINDOWS.md` entry 3 — mark it fixed).
- **Plan 10 — what changes at MODE on the page:** `net.team` and every peer's team (the co-op merge and its restore), the arena (`null` outside capture the flag), `teamNames`, the rules and limits, `RULES.hostileFire` and the level cap. `MODES.rotation` has `arena: 'islands'` and no `objective`: `startCtf` / `startWaveHud` must be started for the rotation row by name, as its plan says.
- **Plan 10 — tests.** `MATCH.cycleMs` is overridable by the server's `match` option (`match: { cycleMs: 400 }` shortens the winner's screen). A rotation room made from a link needs `rot=` to reach `HELLO.rules.rot`. A one-kill TDM step with bots ends by itself within seconds of its sim starting. mp-server's rotation section has `nextStep(c, key, n)`, `after(c, n)`, `flyInto(c, team, key)`, `flyTo(c, p, key)`, `loseRun(key, …cs)`, `rowsOf(key)`, `upload(c, key)`, `teamBots(t, key)`.
- **The server's state now.** `room.cur` (undefined in a plain room), `room.rot = { steps: [{ mode, rules }], idx, home: Map<id, team>, cycle: { n, rows } }` (null in a plain room), `room.objective` (now always defined: null outside capture the flag). `room.rules` is the same object as `room.rot.steps[idx].rules`. `modeOf(room)` is the row to read; `room.mode` only for the key, the label and the manifest.
- **Adding per-mode state later.** Whatever a mode keeps on the room or on a client must be cleared in `resetForMode` and built in `setupMode`, `startSim` or `startRun` — `resetForMode` must stay free of anything that reads the mode row (`room.cur` is still the old step's there).
- **Plan 11 (docs).** MULTIPLAYER.md needs: the rotation mode and `room.cur`; the `rot` string (format, limits, refused whole, the default); MSG.MODE and the order of messages at a switch; WELCOME `cur / step / steps`; the rooms row's fields; the cycle table (`CYCLE_POINTS`, `CYCLE_BONUS_XP`, the MATCH end's `cycle`, `MATCH.cycleMs`); teams across steps; D-38 by expiry; no vote in a rotation room; that a rotation room's map differs from a plain room's of the same seed; that its human limit follows the step. README's mode list too.
- **Open for the playtest:** the six flagged assumptions above and the three items this plan logged in `deferred-items.md`.
- **MATCH-05 stays unchecked in REQUIREMENTS.md**: `requirements.ready-ids` reports 0 of 1 ready (plan 10 declares it too).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 04-10 (the rotation on the client): the server switches, announces and scores; the wire is documented in `protocol.js` and above.
- Until plan 10 lands, a rotation room is listed and joinable but its page does not follow the switch (two open entries in `.planning/WINDOWS.md`).

## Self-Check: PASSED

- Created file exists: src/net/rotation.js; modified files exist: src/net/protocol.js, server/server.mjs, tests/mp-server.mjs, tests/mp-sim.mjs
- Commits are ancestors of HEAD: 49c26a4, 20a86fd (measured: 2 commits since 7757d85)
- Untouched since 7757d85: `tests/fixtures/`, `src/sim/`, `server/sim/`, `src/mp/`, `src/game/`, `index.html`, `package.json`, `package-lock.json` (`git diff --quiet` exits 0)

---
*Phase: 04-capture-the-flag-co-op-waves-and-rotation*
*Completed: 2026-10-11*
