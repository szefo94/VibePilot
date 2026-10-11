---
phase: 04-capture-the-flag-co-op-waves-and-rotation
plan: 10
subsystem: multiplayer
tags: [rotation, mode-switch, client, cycle-table, cycle-winner, rotation-builder, gamepad, pointer-events, protocol-v13]

# Dependency graph
requires:
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "plan 09 — the rotation room on the server (MODE, WELCOME cur / step / steps, the cycle table, the MATCH end cycle, rot=); plans 01-08 — the mode rows, ctf.js, waveHud.js, the vote, the Create-room form"
  - phase: 03-pilot-career-and-match-loop
    provides: "the match lifecycle on the page (match.js handleMatch), careerLink.js committed ends, the room picker and its dialog pattern (.menu-screen, session.js menu navigation)"
provides:
  - "net.js: net.cur / step / steps / arena / rules / cycle / cycleN, the MODE handler (validated whole, team and peers' teams stored), cleanCycle, rot= as the one string rule in HELLO.rules; imports nothing from src/mp"
  - "modeState.js: curMode() reads net.cur live, onNet(MSG.MODE) fans the switch out to onModeChange"
  - "index.js: applyStepRules() on WELCOME and on MODE, the MODE handler (colours, 'Next up: …', chip), the superset row starting every module once"
  - "ctf.js / waveHud.js / careerLink.js reset at each switch; no retry vote box in a rotation room"
  - "scoreboard.js Cycle section; match.js cycle winner screen; careerLink.js commitCycle"
  - "server: SCORE and WELCOME carry cycle (rows) and cycleN"
  - "rotationBuilder.js openRotationBuilder({ caps, initial }); rooms.js ruleField / ruleControls, the rotation submit path, 'now: … · 2 of 3' rows"
affects: [04-11]

# Actuals (#2632) — estimateTokens scale: chars/4 over the realized diff (git diff bcb85b0..e66c75b outside .planning, changed lines only: 79332 chars)
actuals:
  tokens: 19833
  tasks: 3
  commits: 3
plan_head_before: bcb85b021a6ed84ff6498f7811602a103bf98812
plan_head_after: e66c75b877c8ae640831fe3dfb6f6ccfaa5fa0b1

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A live mode above a load-time one: every module reads curMode() when it needs the mode, never at load; the module that owns a thing (net.js owns net.cur) stores and emits, and a second module (modeState.js) fans the change out — so the import graph has no cycle"
    - "Start once, gate always: ctf.js and waveHud.js are started for the superset row by name and check curMode() in every handler and frame; a switch puts the old step's drawing away (reset) rather than tearing the module down"
    - "A step's rules applied from the first frame: net.js stores the step before it emits 'online', so the one applyStepRules() that runs on 'online' and on MODE sees the step a joiner meets"
    - "One markup, two dialogs: the Create-room form and the rotation builder both make their rule fields with ruleField()"
    - "Buttons first, pointer drag second: a block moves with ◀ ▶ ✕ by pad, keyboard or touch, and the grip drag is a pointer-capture enhancement that lets go of the pointer on every way out"

key-files:
  created:
    - src/mp/rotationBuilder.js
  modified:
    - src/net/net.js
    - src/mp/modeState.js
    - src/mp/index.js
    - src/mp/scoreboard.js
    - src/mp/match.js
    - src/mp/careerLink.js
    - src/mp/ctf.js
    - src/mp/waveHud.js
    - src/mp/rooms.js
    - src/mp/mp.css
    - server/server.mjs
    - tests/mp-browser.mjs

key-decisions:
  - "04-10: a rotation page follows MODE through three layers — net.js stores (cur, step, steps, arena, teams of everyone, rules) and emits; modeState.js's own listener, registered first, calls onModeChange (ctf.js, waveHud.js, careerLink.js reset); index.js's own MODE handler then rebuilds the colours, applies the step's rules and says 'Next up: <mode>'; a MODE that is not a step of a known mode, or has no team list, is dropped whole and nothing is emitted"
  - "04-10: ctf.js is started once for the rotation row and draws only while the step is capture the flag — leaving it hides the flags, wall, warning line and ribbons and takes the two masts out of the solid obstacles, entering it builds on the first time and shows again after; a FLAG or RADIO of any other step is ignored (the FLAG reset that precedes MODE belongs to the old step, the one after it is taken)"
  - "04-10: no retry vote in a rotation room on the page either: retryWave returns 0 while net.steps is set, closing broken-windows entry 3"
  - "04-10: SCORE (every send) and WELCOME of a rotation room carry cycle (the table's rows) and cycleN (the cycle's number); the points of a cleared wave, the boss and a team's win, which had no SCORE of their own, send one — a page's Cycle section is never older than its scoreboard"
  - "04-10: the cycle winner screen is the results panel for the last cycle.ms of the end — no new phase — and the winner's bonus is committed once per ep and cycle by the live end (never the WELCOME copy), as bonus × MP_BONUS capped at CYCLE_BONUS_XP"
  - "04-10: the builder's rule fields are the form's: ruleControls(mode, caps) returns { fields, read() } built by the same ruleField() the Create-room form uses; read() clamps as the server will and returns the wire rules encodeRotation takes"

patterns-established:
  - "Browser checks of a rotation: a second server with short match timings and no time-limit override, one pilot a side (no bots in the team steps), a Node ws client that answers a HIT with its own DOWN, and the step cut short with room.match.ms = 1e9 (a draw: suddenDeathMs 0)"
  - "A scoreboard check reads the DOM in the same synchronous turn that sets the data: a live SCORE would replace net.cycle between two evaluates"

requirements-completed: [MATCH-05]

coverage:
  - id: D1
    description: "A rotation page follows the room without a reload: on MODE it takes the step's mode (curMode()), its team and its peers' teams, rules, level cap and arena, shows the capture-the-flag step's flags, wall and solid masts and puts them away at the co-op step, shows the wave run there, and says 'Next up: …'; the chip names the mode and the step"
    requirement: MATCH-05
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#rotationSwitchOnClient, rotationSwitchCoopOnClient"
        status: pass
    human_judgment: false
  - id: D2
    description: "A page that joins a rotation room in its capture-the-flag step has that step's rules from its WELCOME alone: net.cur, step, arena, RULES.hostileFire false and level cap 3 on the first read after 'online', the room not having switched since (rot.idx 1)"
    requirement: MATCH-05
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#rotationJoinDuringCtf"
        status: pass
    human_judgment: false
  - id: D3
    description: "The cycle on screen: the server's SCORE carries the cycle table to the page (the pilot's own row after its kill), the last step's end with a cycle turns the results into 'CYCLE 1 COMPLETE' with the winner, '+500 XP' and the top rows, the winner's career gets round(500 × MP_BONUS) exactly once (the same end again adds 0), and the Tab scoreboard has a 'Cycle 1' section with the best row first and a zero row for a pilot with none"
    requirement: MATCH-05
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#rotationCycleScreen"
        status: pass
    human_judgment: false
  - id: D4
    description: "No retry vote box opens under a rotation room's lost co-op step (broken-windows entry 3); a plain co-op room's box is unchanged"
    requirement: MATCH-05
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#rotationNoVoteBox (and coopRunVote, the plain room's, unchanged); mutation: with the guard removed rotationNoVoteBox fails"
        status: pass
    human_judgment: false
  - id: D5
    description: "The builder by gamepad alone: the mode select to 'rotation' (rule fields gone, button 'Arrange & join'), a fourth block from the palette, block 1 down, the fourth removed, Next, the captures number stepped by D-pad right, Create — the link's rot= decodes to [ctf (sl 4), tdm, coop] and the server's room has those steps; by pointer: a block dragged by its grip above the first reorders to [coop, tdm, ctf], Esc leaves with the picker back and its form kept; the room list reads 'Rotation · lobby … now: Team deathmatch · 1 of 3'"
    requirement: MATCH-05
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#rotationBuilderByPad, rotationBuilderByPointer, pickerShowsRotation"
        status: pass
    human_judgment: false
  - id: D6
    description: "No load-time mode read is left in the switchable modules: src/net/net.js imports nothing from src/mp, modeState.js has no module-level mode variable, and the only MODES[net.mode] reads left are index.js's one-time starts"
    verification:
      - kind: other
        ref: "grep -c \"'\\.\\./mp/\" src/net/net.js → 0; grep -cE \"^(let|const|var) cur\\b\" src/mp/modeState.js → 0; grep -cE \"MODES\\[net\\.mode\\]\" over scoreboard, match, careerLink, ctf, waveHud → 0; npm run check (143 modules, no cycle)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Single-player and the server unchanged where they must be: the golden aceTrace exact, spNoMp, startup; sim-bench checksums 8064f2ec and 48496a95; test:mp, test:sim, test:mp-browser pass"
    verification:
      - kind: e2e
        ref: "npm run test:browser -- aceTrace spNoMp startup (3 PASS); npm run test:mp (322 PASS); npm run test:sim (87 PASS); node tests/sim-bench.mjs … → 8064f2ec, --team-size 8 → 48496a95; npm run test:mp-browser (84 PASS on the rerun)"
        status: pass
    human_judgment: false
  - id: D8
    description: "The builder's feel by pad and touch ('arranging blocks, not filling a form'), a finger dragging a block, the rules step on a phone, and the switch's smoothness played through in a real session (the plan's human check)"
    requirement: MATCH-05
    verification: []
    human_judgment: true
    rationale: "A design judgement the plan itself assigns to a human; the checks prove the controls (D-pad order, buttons, number step, mouse drag, Esc), two screenshots (desktop and a 740 × 360 touch page) were looked at, no touch drag was made on a phone"

# Metrics
duration: 1h 40m
completed: 2026-10-11
status: complete
---

# Phase 4 Plan 10: The rotation room on the client Summary

**A page in a rotation room now follows TDM → capture the flag → co-op on the same page — mode, teams, colours, rules, arena, flags, wall and wave run re-wired from the server's MODE, 'Next up: …' on the screen — reads the cycle in a Cycle section and a cycle winner screen whose bonus its career takes once, and a creator arranges the rotation as blocks by pad, touch or drag.**

## Performance

- **Duration:** about 1 h 40 min (start estimated at 07:33Z from the dispatch's HEAD time; four full runs of the multiplayer browser suite of 17–18 minutes each, three on snapshots of the tree so work went on beside them)
- **Completed:** 2026-10-11T09:12Z
- **Tasks:** 3 of 3
- **Files:** 13 (1 created, 12 modified) — the plan's `files_modified` less `src/mp/bots.js` (nothing to change, see deviations)

## Accomplishments

- **The switch.** `net.js` stores the step (cur, step, steps), the arena, every human's team and the rules from WELCOME and MODE before it emits; `modeState.js` reads `net.cur` live and fans MODE out. `ctf.js` and `waveHud.js` start once for the rotation row and gate on `curMode()`; each switch puts the old step's drawing away and, for capture the flag, takes the masts out of the solid obstacles. `index.js` re-applies the step's rules (`applyStepRules()`), rebuilds the colours and says 'Next up: Capture the flag'.
- **Rules from the first frame.** `net.cur` is stored before 'online' is emitted, so `RULES.hostileFire` and the level cap are right for a page that joins during a capture-the-flag step (`rotationJoinDuringCtf`: no MODE reached it, the server's `rot.idx` still 1).
- **The cycle.** Every SCORE of a rotation room carries the table; the Tab scoreboard has a Cycle section (a zero row for a pilot without one, your row marked); the last step's results turn into the cycle winner screen for `cycle.ms`; `commitCycle` pays the winner once per cycle.
- **The builder.** `rotationBuilder.js`: blocks with ◀ ▶ ✕ and a palette, then each mode's rules from `ruleControls`; real buttons and fields so a pad, a keyboard and a finger work, a pointer-capture drag on the grip as the enhancement. The Create-room form's button reads 'Arrange & join' for a rotation; the list says 'now: Capture the flag · 2 of 3'.
- **Broken-windows entries 2 and 3** (the page ignored MODE; the retry box in a rotation room) are both fixed and marked so; the ledger has no open entry.

## Task Commits

1. **Task 1: live mode switching** — `b95b0c2` (feat)
2. **Task 2: the cycle on screen** — `a9f7d35` (feat)
3. **Task 3: the rotation builder** — `e66c75b` (feat)

Each task's `<verify>` is a full `npm run test:mp-browser`; each ran on a snapshot copy of the working tree (the suite serves the files from disk, so the tree could not be edited beside it). Task 1's first full run had two failures, both in this plan's own new checks (see deviation 6); the fix and a rerun of the rotation checks came before the commit, and the tree's later full runs covered it.

## Files Created/Modified

- `src/net/net.js` — the step, arena, cycle, rules and teams; the MODE handler; `cleanCycle`; `rot=`
- `src/mp/modeState.js` — `curMode()` over `net.cur`; the MODE listener
- `src/mp/index.js` — `applyStepRules`, the MODE handler, the chip's step, `startCtf` / `startWaveHud` for the rotation row, the one-time starts
- `src/mp/ctf.js`, `src/mp/waveHud.js` — gating and reset at a switch; `retryWave` off in a rotation
- `src/mp/careerLink.js` — the mode re-read at a switch; `commitCycle`
- `src/mp/scoreboard.js` — `curMode()`, team names, the Cycle section; `src/mp/match.js` — the cycle winner screen; `src/mp/mp.css` — both, and the builder
- `server/server.mjs` — `scoreMsg` / `sendScore`: `cycle` and `cycleN` in every SCORE and in WELCOME
- `src/mp/rotationBuilder.js` (new), `src/mp/rooms.js` — the builder, `ruleField` / `ruleControls`, the rotation submit, the list text
- `tests/mp-browser.mjs` — nine checks (below)

## Verification

| Command | Tree | Result |
|---------|------|--------|
| `npm run lint` | each commit, final HEAD | pass |
| `npm run check` | each task, final HEAD | pass — 143 modules, preload list 113 modules |
| `npm run test:mp` | Task 1, Task 2, final HEAD | pass — 322 PASS, 0 FAIL |
| `npm run test:sim` | Task 2, final HEAD | pass — 87 PASS, 0 FAIL |
| `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` | final HEAD | `"checksum":"8064f2ec"`; `--team-size 8` → `"checksum":"48496a95"` (unchanged) |
| `npm run test:mp-browser` | Task 1's tree | 2 FAIL (my own new checks, a chip read before its next redraw), 77 PASS; fixed, rotation checks rerun alone: all passed |
| `npm run test:mp-browser` | Task 2's tree | pass — 81 PASS, 0 FAIL |
| `npm run test:mp-browser` | final tree, run 1 | 83 PASS, **1 FAIL: `mpNemesis`** (known flaky, `deferred-items.md`: the nemesis not among the six bots in the page's list) |
| `npm run test:mp-browser` | final tree, rerun | pass — 84 PASS, 0 FAIL |
| `npm run test:browser -- aceTrace spNoMp startup` | final HEAD | pass — 3 PASS; `tests/fixtures/` untouched |

The full single-player suite (`npm run test:browser`, 78 probes) was not run: single-player never loads `src/net/` or `src/mp/` (`src/main.js` imports them only with `?mp`; `spNoMp` asserts it), and no file outside those two folders and `server/` changed — the preload list is unchanged at 113 modules.

Acceptance criteria of the three tasks were re-run as greps on the final tree and hold: net.js `case MSG.MODE` 1, `net.cur` 3, `net.arena` 2, imports from `../mp/` 0, `rot: params.get('rot')` 1; modeState `onNet(MSG.MODE` 1, module-level `cur` 0; the `MODES[net.mode]` sweep (index.js only); `onModeChange(` in ctf.js 1 and waveHud.js 1; `Next up:` 2, `hostileFire` 2 and `applyStepRules(` 4 in index.js; `cycle: room.rot` 2, `net.cycle` 2, `Cycle` 3, `CYCLE` 4, `export function commitCycle` 1; `export function openRotationBuilder` 1, `setPointerCapture` 1, HTML5 drag-and-drop 0, `openRotationBuilder(` in rooms.js 1, `export function ruleControls` 1.

New checks in `tests/mp-browser.mjs`: `rotationSwitchOnClient`, `rotationJoinDuringCtf`, `rotationSwitchCoopOnClient`, `rotationNoVoteBox`, `rotationCycleScreen`, `rotationBuilderByPad`, `rotationBuilderByPointer`, `pickerShowsRotation`.

Outside the suite:

- **A mutation.** With `retryWave`'s rotation guard removed, `rotationNoVoteBox` fails (`open: true, box: true`); restored from a copy.
- **Screenshots** of the builder at 1100 × 700 and at 740 × 360 with touch, both steps, looked at once: the blocks, the stripes and the buttons read as intended; the phone's rules step is one column.

What the tests do not cover:

- **Touch.** No finger drag on a phone, no touch test of the builder; the pad is driven by button presses through the game's own frame loop, as the other pad checks are.
- **A whole cycle on one page.** The page sees TDM → capture the flag → co-op, and the cycle screen is injected with `handleMatch` rather than reached by playing three steps (the server's `rotationCycleEnd` covers the real end).
- **A second arena, a rotation of more than three steps, a page that reconnects mid-cycle.**
- **More than two humans in a step.** One pilot a side keeps the team steps free of bots, which keeps the checks deterministic and leaves the bot-filled steps to the server's own checks.

## Decisions Made

See `key-decisions`. In short: the switch is three layers (store, fan out, rebuild); `ctf.js` is started once and draws only in its step; no vote box on the page in a rotation; SCORE carries the table; the cycle screen is the results panel in its last seconds; the builder shares the form's field markup.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `renderChip()` was not called at a switch, so the chip named the old step for up to a quarter of a second**
- **Found during:** Task 1 (the first full suite: both new checks read the chip right after the switch)
- **Issue:** the chip is redrawn from the frame hook every 0.25 s; under the suite's software renderer a frame can take longer, and a page that has just switched shows the old mode and step.
- **Fix:** the MODE handler calls `renderChip()`; the checks also wait for the chip text.
- **Files modified:** src/mp/index.js, tests/mp-browser.mjs
- **Verification:** the rotation checks rerun alone and in the later full runs
- **Committed in:** b95b0c2

**2. [Rule 2 - Missing critical] The points of a cleared wave, the boss and a team's win changed the cycle table with no SCORE of their own**
- **Found during:** Task 2 (04-09's own note names it)
- **Issue:** with the table riding on SCORE only, a page's Cycle section would not see those points until the next kill.
- **Fix:** `sendScore(room)` after each of the three in a rotation room (`server.mjs`).
- **Files modified:** server/server.mjs
- **Verification:** `rotationCycleScreen` (the page's own row from a live SCORE), `npm run test:mp` 322 PASS
- **Committed in:** a9f7d35

**3. [Rule 2 - Missing critical] The cycle's number had no way to reach the page**
- **Found during:** Task 2
- **Issue:** the plan's SCORE carries `cycle` (the rows) only, and the Cycle section's heading is 'Cycle n'.
- **Fix:** `cycleN` rides beside `cycle` in SCORE and WELCOME (`net.cycleN`, 1 when unknown).
- **Files modified:** server/server.mjs, src/net/net.js, src/mp/scoreboard.js
- **Committed in:** b95b0c2 (net.js), a9f7d35 (server, scoreboard)

**4. [Rule 3 - Blocking] The page could not tell a live MODE from a stale FLAG**
- **Found during:** Task 1 (04-09's order of messages: a FLAG reset comes before MODE)
- **Issue:** that FLAG belongs to the old step; applied, it would set flags the new switch then forgets, and in a TDM → CTF direction would be the CTF state of a step not yet on.
- **Fix:** `onFlag` ignores a FLAG outside a capture-the-flag step; the FLAG after MODE is taken.
- **Files modified:** src/mp/ctf.js
- **Committed in:** b95b0c2

### Other differences from the plan's text

- **`src/mp/bots.js` is untouched.** The plan lists it for the sweep; its only mode read is `startBots(mode)`'s one-time `enemies` / `serverBots` (true for every Phase 4 mode and the rotation row), and no nemesis or feed helper reads a mode. `src/mp/match.js` had every read through `curMode()` since plan 05; Task 2 changed it for the cycle screen only.
- **`rot=` in `net.js` landed with Task 1's commit**, not Task 3's: it was one edit in the file Task 1 was already changing. A `rot` string over 200 characters is not sent (the server would refuse it whole to the same effect: the default rotation).
- **The check rotations differ from the plan's literal strings.** `rotationSwitchOnClient` uses `tdm.1.0.1.2,ctf.1.5.1.2,coop.5.0.0.2.2` — one pilot a side, so no bot can end the TDM step or capture a flag before the check reads — and ends the capture-the-flag step by `room.match.ms = 1e9` (a draw, `suddenDeathMs: 0`) instead of waiting for a capture; it adds the co-op switch (`rotationSwitchCoopOnClient`) and the vote-box check (`rotationNoVoteBox`). The server's `match` option carries no time limit so a step's own `tl` is read.
- **`ruleControls(mode, caps)` returns `{ fields, read }`** (the elements and the reader), built from one `ruleField(key)` the form also uses; the form keeps its own clamping code and its field order.
- **The Cycle section also lists a human with no row** (zeros) and one whose key has no live peer ('pilot'); it is a `div`, not a `section`, so the team boards' own markup is unchanged.
- **`src/net/protocol.js` is not updated for `cycle` / `cycleN`** (not in the plan's files): `deferred-items.md`, for plan 11.
- **`tests/mp-browser.mjs` `player()` takes a port** (the rotation checks' own server).

---

**Total deviations:** 4 auto-fixed (1 bug, 2 missing critical, 1 blocking)
**Impact on plan:** none on scope; every artifact and truth is delivered. Two of the plan's file entries needed no change (`bots.js`) or only the cycle edit (`match.js`).

## Issues Encountered

- **Two failures in my own new checks on the first full run of Task 1** — deviation 1. Not a product failure beyond the quarter-second chip.
- **`mpNemesis` failed once in the final tree's first full run** and passed on the rerun — the known flaky check; `deferred-items.md` has a "Seen again" line with the page's six-bot list.
- **A pad confirm that navigates away** threw "Execution context was destroyed" in the check's helper (it waits for frames after the press); the final Create press of `rotationBuilderByPad` is sent without waiting, as `padRoomPicker`'s join is.

## Known Stubs

None. Both broken-windows entries this plan was to close (2: the page ignored MODE; 3: the retry vote box) are marked fixed in `.planning/WINDOWS.md` (`open_count: 0`).

## Threat Flags

None beyond the plan's register: T-04-37 (mode ids by `Object.hasOwn`, a step's mode never `rotation`; cycle rows by the human-key shape with numbers coerced, in `cleanCycle`; names through `textContent` and `esc`), T-04-38 (the builder's clamps are for comfort, the server decides), T-04-39 (the drag's pointer capture is released on pointerup, pointercancel and when the dialog closes). No new network endpoint or file access.

## Notes for later plans

- **Plan 11 (docs).** MULTIPLAYER.md needs: the page side of a rotation — `net.cur / step / steps / arena / rules / cycle / cycleN`, MODE handled as store → `onModeChange` → the page's handler, the first-frame rule (`applyStepRules` on WELCOME), what a page resets at a switch (flags, wall and masts, the wave run and medkits, the vote box, remote planes and effects, the nemesis callout), 'Next up'; the `rot=` link parameter (≤ 200 characters or not sent) and the builder; SCORE and WELCOME `cycle` (rows of `{ k, d, caps, rets, waves, pts }`, humans only) and `cycleN`; the cycle winner screen (the last `cycle.ms`, the bonus committed once per ep and cycle by the live end, capped at `CYCLE_BONUS_XP`); the room list's 'now: <mode> · n of m'. The comment of `MSG.SCORE` in `protocol.js` too.
- **MATCH-05 stays unchecked in REQUIREMENTS.md**: `requirements.ready-ids` reports 0 of 1 ready — plan 11 declares it too.
- **Wire facts for tests.** A MODE the page drops (unknown mode, `rotation` as a step, no team list) emits nothing. `net.cycle` holds cleaned rows; a page may read `net.cycleN` null (shown as 1). A rotation room made from a link needs `rot=` to reach `HELLO.rules.rot`; the server's `match` option's time limit overrides every step's. Ending a live step in a test: `room.match.ms = 1e9` (a draw with `suddenDeathMs: 0`), holding results: `room.match.ms = -600000`.
- **Test helpers.** The rotation block of `tests/mp-browser.mjs` has `view(page)` (the page's mode, rules, flags, wall, masts, wave banner, peers' teams and notifications), a Node client that downs itself when shot at, and the cycle injection through `handleMatch`. A check that reads the DOM after a switch waits for the chip (it redraws every quarter second of game time). `rotationBuilderByPad` has `tap` (one pad press through two frames) and `walk(dir, found)` (D-pad until the focus is wanted).
- **Builder facts.** `openRotationBuilder({ caps, initial })` → `[{ mode, rules }]` (wire rules) or null; Esc goes from the rules step back to the blocks and from the blocks out; `#mp-rot` is a `.menu-screen` over `#mp-rooms` (which is made `inert` and hidden while it is open). A disabled ◀ or ▶ (the first block's, the last's) is skipped by the pad; the focus follows the moved block.
- **The page's rotation limits (open, `deferred-items.md`).** The arena a page draws is the first one it meets; the builder's feel and the phone layout of its rules step are the plan's human check; a rotation room's human limit follows the step (04-09).
- **Playtest checklist (the plan's human check).** Arrange CTF → Co-op → TDM by gamepad only, then on a phone with touch, then by dragging with the mouse; join and play through a switch: the list reads 'Rotation · myroom · now: Capture the flag · 1 of 3'; at the switch 'Next up: Co-op', your team and slot stay, the Tab scoreboard has the Cycle section, after the loop the winner screen shows '+500 XP'.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 04-11 (the documentation): the rotation room works end to end — the server switches and scores, the page follows, the cycle shows, the builder arranges.
- The phase's human check (the rotation by pad, touch and mouse, played through a switch) is still to be made by a person.

## Self-Check: PASSED

- Created file exists: src/mp/rotationBuilder.js; modified files exist: src/net/net.js, src/mp/modeState.js, src/mp/index.js, src/mp/scoreboard.js, src/mp/match.js, src/mp/careerLink.js, src/mp/ctf.js, src/mp/waveHud.js, src/mp/rooms.js, src/mp/mp.css, server/server.mjs, tests/mp-browser.mjs
- Commits are ancestors of HEAD: b95b0c2, a9f7d35, e66c75b (measured: 3 commits since bcb85b0)
- Untouched since bcb85b0: `tests/fixtures/`, `src/sim/`, `server/sim/`, `src/game/`, `src/net/protocol.js`, `src/net/rotation.js`, `index.html`, `package.json`, `package-lock.json`, `src/mp/bots.js`

---
*Phase: 04-capture-the-flag-co-op-waves-and-rotation*
*Completed: 2026-10-11*
