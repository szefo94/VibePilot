---
phase: 04-capture-the-flag-co-op-waves-and-rotation
plan: 08
subsystem: multiplayer
tags: [coop, wave-run, retry-vote, career-save, best-grade, create-room-dialog, ctf, gamepad-menu, protocol-v13, save-format-1]

# Dependency graph
requires:
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "plan 05 — the wave run, gradeRun's B cap for a retried run, renderRunEnd, the run's MATCH end, cleanRules wv / lw / df; plan 06 — the pool, the lost run (reason 'lost'), READY; plan 07 — the boss wave, room.boss and its resets; plan 01 — MODES.ctf with its own defaults and bounds"
  - phase: 03-pilot-career-and-match-loop
    provides: "the career record (save format 1, sanitize / applyDelta / export code), commitMatchEnd, the Pilot tab's stat rows, the Create-room dialog and its link rules"
  - phase: 06-controls-and-first-run-polish
    provides: "the menu contract: every modal is a .menu-screen dialog the gamepad drives (game/session.js), the pad hint line"
provides:
  - "protocol: MSG.VOTE { v }, VOTE_OPTIONS; WAVE vote { restart, retry, humans } and retried; MATCH end lostWave; MATCH warmup / live retry: n"
  - "server/sim/waves.mjs: createWaveRun({ startWave, retried }), result().lostWave, snapshot().retried"
  - "server: room.votes, room.nextRun, voting(room), tallyVotes(room), tellVotes(room), decideNextRun(room), the VOTE handler; startRun reads room.nextRun"
  - "src/mp/waveHud.js: the #run-vote dialog (pad, click / touch, keys 1 / 2), closeRunVote(), _voteDebug(); COMMAND's 'Retry — Wave n: …'"
  - "src/mp/match.js: the vote goes with the results panel; the warmup banner and start notice of a retry; sudden death's 'next capture wins' in capture the flag"
  - "src/career/save.js: COOP_LENGTHS, GRADES, stats.coop.best, addRunToDelta; src/career/career.js: recordRun; src/ui/careerStats.js: the 'Co-op runs' row"
  - "src/mp/rooms.js: MODE_FIELDS.coop, the wv / lw / df controls, 'Captures', rulesLine per mode, roomUrl wv / lw / df; src/net/net.js: RULE_KEYS wv / lw / df"
affects: [04-09, 04-10, 04-11]

# Actuals (#2632) — estimateTokens scale: chars/4 over the realized diff (git diff 7ac61f9..a9b97f8 outside .planning, changed lines only: 100110 chars)
actuals:
  tokens: 25028
  tasks: 3
  commits: 3
plan_head_before: 7ac61f92d35a4c0b9a885fb115006adf1eca272b
plan_head_after: a9b97f83f8b5aab5075965b4e1ae71ca0eda639c

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A decision of the room taken between two matches: votes kept on the room, counted once when the results end, and handed to the next match as data (room.nextRun) that the run's own start consumes"
    - "A small dialog that joins the menu contract without being a menu: a .menu-screen[role=dialog] with its overlay taken away per id, below every real menu's z-index, removed — not hidden — when its moment is over"
    - "A new section of the career inside the same save format: whitelisted on every read, merged by a rule (the better value wins), absent from older saves — with a check that an older save still loads byte for byte beside it"
    - "The pure part of a browser-only module's function lives in the pure module (save.js addRunToDelta), so Node can check it; the browser suite checks the live call"

key-files:
  created: []
  modified:
    - src/net/protocol.js
    - server/sim/waves.mjs
    - server/server.mjs
    - src/mp/waveHud.js
    - src/mp/match.js
    - src/mp/mp.css
    - src/mp/careerLink.js
    - src/mp/rooms.js
    - src/net/net.js
    - src/career/save.js
    - src/career/career.js
    - src/ui/careerStats.js
    - tests/career.mjs
    - tests/mp-server.mjs
    - tests/mp-browser.mjs

key-decisions:
  - "04-08: under a lost run's results every human may vote (MSG.VOTE restart | retry): one vote a human, its last one, a leaver's goes with it, and the room sees the tally (WAVE vote); when the results end, more than half of the humans then present for retry starts the next run at the lost wave — a fresh pool, the waves before it counted as cleared, the grade capped at B — and anything else starts it at wave 1"
  - "04-08: a vote is held only for a run lost in wave 2 or later: a retry of wave 1 would be the same run with a capped grade, and a run cut off by the room's time limit names no wave (MATCH end lostWave is null there); a room that empties forgets a retry it had decided"
  - "04-08: the room is told what the vote decided — MATCH warmup and live carry retry: n, WAVE carries retried — and the page says it (the warmup banner, the start notice, COMMAND's first line of the run)"
  - "04-08: the vote box is #run-vote, a .menu-screen dialog of its own on <body> (z-index 540, no overlay, bottom centre): the gamepad drives it through the game's menu navigation, a click or a touch votes, the keys 1 and 2 vote (heard in the capture phase), back does nothing; nothing in it is focused when it opens; while it shows the results stand at the top edge; it is removed with the results"
  - "04-08: the career keeps stats.coop.best { '5' … '8': { grade, lone } } inside save format 1: the better grade wins, at the same grade a lone-wolf run marks it and the mark stays; a run is a match played and won or lost (never a draw) and a won run a mission completed; a save or pilot code from before the section loads unchanged with an empty section"
  - "04-08: the Create-room dialog shows a co-op room's run (Waves 5 … 8, Lone wolf, Difficulty) before the wing's size and max humans — never more humans than one team has places — and capture the flag's score as Captures (1 … 10, starting from 3 and 10 minutes); the room list reads '3 captures · 10 min · 5 v 5' and '7 waves · lone wolf · Hard'"

patterns-established:
  - "Server checks of the vote: driveTo(key, n) sweeps and skips to wave n, lose(key, …clients) empties the pool, downs everyone and holds the results open (room.match.ms = -600000), nextRunOf(key, c) lets them run out"
  - "A browser check that needs an init script passes it to player(query, tag, joinsExisting, prep)"
  - "A browser check of a panel's layout fixes what the panel lists (the room's stats rows) before it measures: content the bots produce by chance is not a layout input"

requirements-completed: [COOP-03, COOP-01]

coverage:
  - id: D1
    description: "The vote on the server: a run lost at wave 3 of 5 by two humans who both vote retry — the tally reaches everyone in WAVE (state 'lost'), the room is told retry: 3 in the next warmup and live, the next run starts at wave 3 with a full pool, retried, two waves counted as cleared, and won without a lost life it is a B where the same run uncapped is an S; a won run's results take no vote"
    requirement: COOP-03
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#runVoteRetry"
        status: pass
    human_judgment: false
  - id: D2
    description: "No majority, no retry: a lost run nobody votes on and one with one vote each way both go on to a fresh run from wave 1, not retried, with nothing said about a retry"
    requirement: COOP-01
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#runVoteRestartDefault"
        status: pass
    human_judgment: false
  - id: D3
    description: "What a VOTE may do (T-04-28): nothing during a live run, after a run lost at wave 1 or on the time limit, or with a word that is not one of the two (a number, null, an array, an object, '__proto__', capitals, no v); a second vote replaces the first and the same word again sends nothing; a leaver's vote goes with it and the tally is over the humans present; a newcomer under the results is told the tally; one retry vote of two is no majority and of one is; a room that empties forgets a decided retry"
    requirement: COOP-01
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#voteOnlyInLostResults"
        status: pass
    human_judgment: false
  - id: D4
    description: "The vote box on a page (D-26, T-04-30): a run lost for real opens #run-vote on <body> — a .menu-screen dialog, 'Restart from wave 1' and 'Retry wave n', 44 px buttons, nothing focused, no overlay, z-index 540 — with the results in full view above it (a wing of four rows, a 600 px window, 74 px between them); a real click on Retry reaches the server and the tally comes back ('✓ Retry 1 / 1'); the key 1 votes restart; junk in a tally stays numbers and builds no element; when the results run out the box is gone and the retried run is announced (the start notice, COMMAND's 'Retry — Wave n: …', WAVE retried)"
    requirement: COOP-01
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#coopVoteBox"
        status: pass
    human_judgment: false
  - id: D5
    description: "The vote by gamepad alone (Phase 6 D-10, T-04-41): with the box up the game's menu mode is on and the box is the dialog on top; D-pad down, down focuses Retry, confirm clicks it (the server has the vote, the box shows it), back does nothing — the box stays and the flight is not paused —, the pad hint line is in the box; after the next warmup the box is gone and no menu is open"
    requirement: COOP-01
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#coopVoteBoxByPad, padRoomPicker"
        status: pass
    human_judgment: false
  - id: D6
    description: "The career's co-op section in save format 1 (D-29, T-04-29): the better grade wins per run length, an equal grade flown lone wolf marks it and the mark stays; sanitize keeps run lengths 5 … 8, grades S … D and a real boolean in one key order and reads nothing through a prototype; the export code carries it and a prototype key refuses the whole code; junk deltas (other lengths, other grades, objects with a throwing toString, the record's own shape, a list read past its bound) change nothing; a save and a pilot code from before the section load as they did, byte for byte beside an empty section, and loading writes nothing"
    requirement: COOP-03
    verification:
      - kind: unit
        ref: "tests/career.mjs#coopBestKept, coopSanitize, coopExportImport, coopDeltaIgnoresJunk, coopOldSaveLoads, exportOnlyRecord, controlsFormatOne"
        status: pass
    human_judgment: false
  - id: D7
    description: "A finished run in the career: a match played and won or lost, a mission for a won run, the grade kept for its length — as the pure delta (two runs before one save are both counted) and through the live call on a page: a won A at six waves, then a lost D (a loss, the A stays), an end with no line for the pilot (nothing), a won run with a grade that is no grade (the match and the mission count, nothing kept), a lone-wolf B at seven waves; the stored record is format 1 and the Pilot tab's row reads '6 waves: A · 7 waves: B (lone wolf)'"
    requirement: COOP-03
    verification:
      - kind: unit
        ref: "tests/career.mjs#recordRun"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#coopRunResults, resultsCommitsCareer"
        status: pass
      - kind: e2e
        ref: "npm run test:browser (78 probes: careerSave, careerRank, hangar, spNoMp, aceTrace …)"
        status: pass
    human_judgment: false
  - id: D8
    description: "The Create-room dialog for co-op (D-20, D-22, D-23, T-04-31): the form shows wv, lw, df, ts, mh in that order — Waves 5 | 6 | 7 | 8 with 6 chosen, 'Bots fill the wing' | 'Humans only (+1 life each)', Normal | Hard | Expert — and max humans is one team's places (9 typed for a wing of 4 is 4); the link carries wv=7 lw=1 df=1 and no sl / tl; the server's rules are waves 7, loneWolf true, difficulty 1, teamSize 4, maxHumans 4; the list reads '7 waves · lone wolf · Hard' and the lobby '6 waves · Normal'; the gamepad steps the mode select onto co-op's fields"
    requirement: COOP-01
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#coopCreateRoomDialog, padCreateRoomAdjust, pickerListsEveryMode"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#coopRulesClamp (the server's clamp of wv / lw / df, plan 05)"
        status: pass
    human_judgment: false
  - id: D9
    description: "The Create-room dialog for capture the flag (MATCH-07's dialog): the score field says Captures, 1 … 10 (50 is 10), and starts from 3 captures and 10 minutes — 30 kills and 8 minutes again for TDM; max humans, left at its maximum, is two teams' again after the form passed through co-op; a room made with 5 captures has scoreLimit 5 and 600000 ms and reads '5 captures · 10 min · 5 v 5'"
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#ctfCreateRoomLabel, createRoomDialog"
        status: pass
    human_judgment: false
  - id: D10
    description: "TDM, capture the flag and single-player untouched: the sim-bench checksums are unchanged, single-player loads no multiplayer module, the golden aceTrace is exact and tests/fixtures is untouched"
    verification:
      - kind: other
        ref: "node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json → 8064f2ec; --team-size 8 → 48496a95"
        status: pass
      - kind: e2e
        ref: "npm run test:browser (78 probes), final tree: 78 PASS"
        status: pass
    human_judgment: false
  - id: D11
    description: "How it reads (the plan's human check): the co-op and capture-the-flag forms on a phone, the vote box under the results on a small landscape screen — by D-pad, finger, mouse and the keys 1 / 2 — and the Pilot tab's row after a run"
    requirement: COOP-01
    verification: []
    human_judgment: true
    rationale: "Form legibility on a phone and whether the vote reads well under the results are judgments; planned for the Phase 4 playtest (human_verify_mode end-of-phase). Looked at during execution: the vote box at 900 × 600 and at 740 × 360 with touch, the two forms at 1100 × 700 and 740 × 360. Seen there and logged in deferred-items.md: the kill feed's toasts cross the vote's buttons in its first seconds, and on the phone-sized page the box covers the lower left of the GUN button"

# Metrics
duration: 3h 0m
completed: 2026-10-11
status: complete
---

# Phase 4 Plan 08: After the run Summary

**A lost co-op run now ends in a vote — restart, or, with more than half of the wing for it, retry the lost wave with fresh lives and a grade of B at most; a finished run leaves its best grade per run length in the pilot's career; and the Create-room dialog sets a co-op room's waves, lone wolf and difficulty and counts captures for capture the flag.**

## Performance

- **Duration:** 3h 0m (about two thirds of it full browser-suite runs: seven of the multiplayer suite — two of them instrumented copies made to find out why the first two failed — and one of the single-player suite)
- **Started:** 2026-10-11T03:15:55Z
- **Completed:** 2026-10-11T06:16:00Z
- **Tasks:** 3 of 3
- **Files modified:** 15 — exactly the plan's `files_modified`

## Accomplishments

- **The vote.** Under the results of a run lost in wave 2 or later every human has one vote, restart or retry. The server counts it when the results end: more than half of the humans then present for retry starts the next run at the lost wave, with a fresh pool, the waves before it kept and its grade capped at B. Anything else is a fresh run from wave 1.
- **The vote box.** `#run-vote` is a small dialog of its own under the results. The gamepad drives it through the game's own menu navigation; a click, a touch and the keys 1 and 2 vote too; the server's tally stands under each button.
- **The room hears the outcome.** The next warmup and live say `retry: n`; the banner reads "WARMUP — retry from wave 3 in 15 s", the notice "Retry — wave 3 incoming · grade B at most", COMMAND "Retry — Wave 3: …".
- **The career.** `stats.coop.best` keeps the best grade for each run length with the lone-wolf mark, inside save format 1. A run is a match played and won or lost; a won run is a mission completed. The Hangar's Pilot tab shows "Co-op runs: 6 waves: A · 7 waves: B (lone wolf)".
- **The dialog.** A co-op room's form is Waves / Lone wolf / Difficulty / Pilots per team / Max humans; capture the flag's score field says Captures and starts from 3 and 10 minutes; the list's rules lines read right for both.

## Task Commits

1. **Task 1: the vote after a lost run — VOTE, the server's tally, the retry, the vote box** — `e09ca14` (feat)
2. **Task 2: the career remembers the runs — best grade per run length, counters, the Pilot tab row** — `8b21812` (feat)
3. **Task 3: the Create-room dialog for CTF and co-op** — `a9b97f8` (feat)

Tasks 1 and 2 carry `tdd="true"`; `workflow.tdd_mode` is false, so each is one commit. Their checks were written first and seen failing: Task 1's three server checks could not load, then stopped at `Cannot read properties of undefined (reading 'vote')` before `server.mjs` was changed; Task 2's six checks failed (`Cannot read properties of undefined (reading 'best')`, `S.addRunToDelta is not a function`) before `save.js` was.

## Files Created/Modified

- `src/net/protocol.js` — `MSG.VOTE`, `VOTE_OPTIONS`; the WAVE, MATCH and co-op mode docs
- `server/sim/waves.mjs` — `startWave`, `retried`, `result().lostWave`, `snapshot().retried`
- `server/server.mjs` — `room.votes`, `room.nextRun`, `voting`, `tallyVotes`, `tellVotes`, `decideNextRun`, the VOTE handler, `startRun` reading the vote, MATCH `retry`
- `src/mp/waveHud.js` — the vote box, `closeRunVote`, `_voteDebug`, the retry's announcement
- `src/mp/match.js` — the vote leaves with the results; the retry's banner and notice; "next capture wins"
- `src/mp/mp.css` — `#run-vote` and its parts; the results at the top edge while it shows
- `src/career/save.js` — `COOP_LENGTHS`, `GRADES`, `stats.coop.best` in `emptyRecord` / `sanitize` / `applyDelta`, `addRunToDelta`
- `src/career/career.js` — `recordRun`; `src/mp/careerLink.js` — a run's end goes through it; `src/ui/careerStats.js` — the row
- `src/mp/rooms.js` — the co-op fields, Captures, `rulesLine` per mode, `roomUrl`; `src/net/net.js` — `RULE_KEYS`
- `tests/career.mjs`, `tests/mp-server.mjs`, `tests/mp-browser.mjs` — the checks under Verification

## Verification

| Command | Tree | Result |
|---------|------|--------|
| `npm run lint` | before every commit, final tree | pass |
| `npm run check` | final tree | pass — 141 modules, preload list 113 modules |
| `npm run test:mp` | Task 1 (four runs), Task 2 | pass — 313 PASS, 0 FAIL each |
| `npm run test:mp` | final tree, run 1 | 218 PASS, **1 FAIL** (`coopObjectiveOnServer`, a check of 04-06 — see Issues Encountered) |
| `npm run test:mp` | final tree, run 2 | pass — 313 PASS, 0 FAIL |
| `npm run test:sim` | Task 2, final tree | pass — 87 PASS, 0 FAIL |
| `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` | Task 1, final tree | `"checksum":"8064f2ec"`; with `--team-size 8` `"checksum":"48496a95"` — unchanged, as expected |
| `npm run test:mp-browser` | Task 1, run 1 | 72 PASS, **2 FAIL** (`coopWaveHud`, `coopBossWave`) |
| `npm run test:mp-browser` | Task 1, run 2 (same tree) | 72 PASS, **2 FAIL** (`mpNemesis`, `coopBossWave`) |
| the suite's instrumented copy | Task 1's tree | 74 PASS, 0 FAIL |
| the suite's instrumented copy | 7ac61f9, exported | 72 PASS, 0 FAIL (the baseline has no vote checks) |
| `npm run test:mp-browser` | Task 1 with `coopBossWave`'s setup changed (the committed tree) | pass — 74 PASS, 0 FAIL |
| `npm run test:browser -- careerSave careerRank hangar spNoMp aceTrace` | Task 2 | pass — 5 PASS |
| `npm run test:mp-browser` | Tasks 1–3 before the results were moved up | 75 PASS, **1 FAIL** (`coopVoteBox`: a real defect — deviation 5) |
| `npm run test:mp-browser` | final tree | pass — 76 PASS, 0 FAIL |
| `npm run test:browser` (full, 78 probes) | final tree | pass — 78 PASS, 0 FAIL; `aceTrace` exact, `tests/fixtures/` untouched |

One more start of the multiplayer browser suite was stopped by me seconds after it began (by its PID) and started again detached, because a ten-minute tool limit would have cut it off; its log is not a run.

`pickerCountsPlayersAndBots` passed in all seven full multiplayer browser runs and `questPanelMapTubes` in the one full single-player run. Task 2's tree was not run through the multiplayer browser suite by itself: its page-side change (`careerLink.js`) is covered by `coopRunResults` and `resultsCommitsCareer` in the two runs on the trees that hold Tasks 1–3.

Acceptance criteria of all three tasks were re-run as greps on the final tree and hold (protocol.js `VOTE: 'vote'` 1; waves.mjs `startWave` 4; server.mjs `nextRun` 11; waveHud.js `run-vote` 2, `menu-screen` 2, `'dialog'` 1, `onHook('matchPhase'` 2; mp.css `#run-vote` 19; `git diff --quiet 7ac61f9 -- src/game/session.js` exits 0; save.js `export const COOP_LENGTHS` 1, `coop: { best` 2, `const FORMAT = 1` on one line; career.js `export function recordRun` 1; careerLink.js `recordRun(` 1; careerStats.js `Co-op runs` 2; rooms.js `mp-new-wv` 2, `mp-new-df` 2, `Captures` 2; net.js `'wv', 'lw', 'df'` 1; mp-browser.mjs `coopCreateRoomDialog` 2).

New checks — mp-server: `runVoteRetry`, `runVoteRestartDefault`, `voteOnlyInLostResults`; career: `coopBestKept`, `coopSanitize`, `coopExportImport`, `coopDeltaIgnoresJunk`, `recordRun`, `coopOldSaveLoads`; mp-browser: `coopVoteBox`, `coopVoteBoxByPad`, `coopCreateRoomDialog`, `ctfCreateRoomLabel`. Adapted: mp-browser `coopRunResults` (the career's grade, mission counter and Pilot-tab row), `padCreateRoomAdjust` (co-op's fields), `coopBossWave` (its setup — deviation 7).

Outside the suite: the two vote checks, the three dialog checks and `coopBossWave` were each run in throwaway harnesses first (`coopBossWave` four times with the server's join and leave lines: 4 of 4 passed); eight screenshots were looked at — the vote box at 900 × 600 (twice, the second with a wing of four rows) and at 740 × 360 with touch, the co-op and capture-the-flag forms at 1100 × 700 and at 740 × 360.

What the tests do not cover:

- **Two pages voting in one room.** The server checks vote with two and three clients; the browser checks use one page, so a tally of "1 / 2" was never drawn.
- **A retried run played.** The server check drives one to its end by sweeping; nobody flew one. Whether a wing can win from wave 5 with fresh lives is the playtest's.
- **A late joiner's box.** The server tells a newcomer the tally (`voteOnlyInLostResults`); its page opening the box from the WELCOME copy of the end is the same code path and was not exercised by a page.
- **A retry that lands in the boss wave.** `startRun` clears `room.boss` and the run begins in the boss wave like `_debugSkipTo` reaches it; no check loses a boss wave, votes and flies the retry.
- **The Pilot tab in the Hangar's DOM.** `statRows()` is read on a page; the Hangar probe passes, but no check opens the tab after a run.
- **Phones.** One phone-sized viewport with touch was looked at for the vote box and the forms; no real device.

## Decisions Made

- **A retried run keeps the waves before it.** `createWaveRun({ startWave })` starts `cleared` at `startWave − 1`: the wing did clear them in the run it lost. Without it a retry of the last wave of six could reach 300 of 800 points — the cap at B would cap nothing.
- **The pool of a retried run is a fresh run's**: sized from the humans present when it starts, as at wave 1.
- **The vote is the server's alone.** The page marks its own choice at once and shows the tally only as the server sends it.
- **The same word again sends nothing.** A second vote that changes nothing is not broadcast.
- **The keys 1 and 2 are heard in the capture phase**: `input.js` stops a key the pilot has bound from reaching anyone after it.
- **A click blurs, the pad's confirm does not.** A pointer click leaves the button unfocused, so Space or Enter cannot repeat it; the pad keeps its place between the two buttons.
- **`recordRun`'s pure part is `save.js` `addRunToDelta`**, and a pending delta keeps one run per length: `career.js` cannot load in Node, and a page that cannot save (a newer save in storage) would have lost every run but its last with the plan's single slot.
- **A run with no grade still counts as a match** (a room whose run never began ends as a lost run without one).
- **'Co-op runs' stands between 'MP matches' and 'Medals'** and reads "none yet" before the first run.
- **The score and time fields start from the mode's own limits only when those differ** from the ones on show: TDM ↔ capture the flag swaps 30 / 8 min and 3 / 10 min; TDM ↔ PvP keeps what the creator typed.
- **A co-op row also names its time limit** where a room has one (a link can carry `tl`); the form does not offer it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The planned handler would have held a vote where there is nothing to retry**
- **Found during:** Task 1 (writing `voting`)
- **Issue:** the plan accepts a VOTE under any results with `won === false` and starts the next run at `end.lostWave`. A run cut off by the time limit has no lost wave: a retry majority there gives `startWave: null`, which `?? 1` turns into a run from wave 1 marked retried — the same run with a capped grade. A run lost at wave 1 gives the same.
- **Fix:** a vote is held only when the end names a lost wave of 2 or more; the page opens its box under the same rule.
- **Files modified:** server/server.mjs, src/mp/waveHud.js
- **Verification:** `voteOnlyInLostResults` (lost at wave 1, lost on time: no vote taken)
- **Committed in:** e09ca14

**2. [Rule 1 - Bug] A retried run would have been graded as if it had cleared nothing before**
- **Found during:** Task 1 (the plan's check "grade B at most even with livesUsed 0")
- **Issue:** with `cleared` starting at 0, the run of the plan's own check — lost at wave 3 of 5, retried and won — scores 500 of 700: a B without any cap. The cap was never reached, and a retry of a late wave could not get above D.
- **Fix:** `cleared` starts at `startWave − 1`. The check now shows the cap itself: the retried run is a B, the same numbers uncapped an S.
- **Files modified:** server/sim/waves.mjs
- **Verification:** `runVoteRetry` (`retryEnd.grade === 'B'`, `uncapped === 'S'`, `cleared` 2 at the start and 4 at the end)
- **Committed in:** e09ca14

**3. [Rule 2 - Missing critical] The tally stood still when the humans changed, and a decided retry outlived its wing (threat T-04-28)**
- **Found during:** Task 1
- **Issue:** the plan sends the tally only when someone votes. A pilot who leaves changes both numbers, a pilot who joins changes the denominator, and neither was told to anyone; a newcomer saw no tally at all. And `room.nextRun`, once decided, would have started a retry capped at B for whoever next came into a room everyone had left.
- **Fix:** `tellVotes` after a join and a leave under the results; `room.nextRun` is dropped when the room empties.
- **Files modified:** server/server.mjs
- **Verification:** `voteOnlyInLostResults` (the tally after a leave, for a newcomer; `emptied === null`)
- **Committed in:** e09ca14

**4. [Rule 2 - Missing critical] Nobody was told what the vote had decided**
- **Found during:** Task 1 (`match.js` says "Run started — wave 1 incoming" at every live)
- **Issue:** the plan changes where the next run starts and tells the page nothing: after a retry vote the banner promised a run and the notice wave 1, and the first sign of the retry was a wave banner reading "WAVE 3 / 6".
- **Fix:** MATCH warmup and live carry `retry: n` while a retry is decided; WAVE carries `retried`; the banner, the notice and COMMAND's first line of the run say it.
- **Files modified:** server/server.mjs, server/sim/waves.mjs, src/net/protocol.js, src/mp/match.js, src/mp/waveHud.js
- **Verification:** `runVoteRetry` (`retryPhases === 'warmup3,live3'`), `coopVoteBox` (`noticed`, `told`)
- **Committed in:** e09ca14

**5. [Rule 1 - Bug] The results reached into the vote box on a small window**
- **Found during:** the first full browser run on the tree with all three tasks (`coopVoteBox` failed: `clear` false)
- **Issue:** the plan puts the box at the bottom centre "beside #match-end which stays fully visible". On a 600 px window the results of a wing with four rows end below where the box begins: its last rows and "Next run in n s" lay under the vote's buttons. The check had passed three times because the bots of those runs had fewer rows in the table.
- **Fix:** while `#run-vote` is in the page the results stand at the top edge (`body:has(#run-vote) #match-end`); the check now gives the room exactly the tallest list (four rows) and asserts the gap (74 px).
- **Files modified:** src/mp/mp.css, tests/mp-browser.mjs
- **Verification:** `coopVoteBox` in a harness and in the final full run; a screenshot
- **Committed in:** a9b97f8

**6. [Rule 1 - Bug] Max humans kept co-op's five after the form left co-op, and co-op offered ten**
- **Found during:** Task 3 (a screenshot of the capture-the-flag form after the co-op form)
- **Issue:** the form's maximum was two teams' places for every teams mode, so a co-op room was offered ten humans (`deferred-items.md`, 04-05); and once the field had been clamped it stayed at five for every mode chosen afterwards.
- **Fix:** one team's places where every human flies on one team; a field left at its maximum follows the new mode's maximum.
- **Files modified:** src/mp/rooms.js
- **Verification:** `coopCreateRoomDialog` (9 typed for a wing of 4 → 4), `ctfCreateRoomLabel` (`viaCoop` 5, then 10)
- **Committed in:** a9b97f8

**7. [Rule 3 - Blocking] `coopBossWave`, a check of 04-07, failed in both full runs on Task 1's tree**
- **Found during:** Task 1's verify
- **Issue:** the check assumes the run is in wave 1 when the guest's page has loaded. The wing's bots clear the first two waves alone; wave 3 is a ground wave, which the check's sweep cannot end. With the server's lines written to a file the guest was in 97 s after the host on 7ac61f9 and 81 s after it on this plan's tree, and wave 3 began 15 s later in both: the check passes by fifteen seconds, and the page loads of the failing runs took longer. Run 2's failure is exactly that (`swept` false, the guest on the bench); run 1's differs in one point that is not explained (see Issues Encountered).
- **Fix:** the check's setup sweeps a ground wave's base too, holds the breather the moment it is seen and waits for both pilots to be in the room. Its assertions are unchanged.
- **Files modified:** tests/mp-browser.mjs
- **Verification:** three full runs since, all passing this check
- **Committed in:** e09ca14

### Other differences from the plan's text

- **`tests/mp-browser.mjs` in Task 2's story, Task 3's commit.** The live `recordRun` is asserted in `coopRunResults`; that edit is in a9b97f8, where the suite was run.
- **`coopCreateRoomDialog` expects `scoreLimit: 1000`**, not the plan's 30: the browser suite's server has `match: { scoreLimit: 1000 }`, and a room that sends no `sl` takes the server's default.
- **`src/mp/match.js` changed beyond "passing m through"**: `closeRunVote()` when the results are put away or are not a run's, the retry's two texts, and "SUDDEN DEATH — next capture wins" in capture the flag (04-01's note to this plan).
- **The box's parts.** A `.rv-panel` holds the question, the two buttons — each with its count under its label — and one line saying what a retry costs and needs; the plan lists a question and two buttons with counts.
- **Removal has a third path.** Besides the `matchPhase` hook and `offline`, `hideMatchEnd()` removes the box: the box cannot outlive the panel it belongs to.
- **`startRun` clears `room.boss`** (04-07's note: a retry that lands in the boss wave must start with no boss held), and the lost run's log line names the lost wave.
- **`applyDelta` takes one run or a short list** (one a run length); `GRADES` is checked with `includes` on the value itself, so no object's `toString` is ever called.
- **`src/mp/mp.css` was not changed for Task 3's form** (the plan allows that: the three selects take the existing rule and the row wraps on the phone-sized page); Task 3's commit holds the vote box's fix instead.
- **Checks beyond the plan:** `coopOldSaveLoads`, `ctfCreateRoomLabel`'s clamp and its pass through co-op, the junk tally in `coopVoteBox`, the majority-of-those-present and emptied-room cases in `voteOnlyInLostResults`.

---

**Total deviations:** 7 auto-fixed (4 bugs — two in the plan's vote rules, two found on screen; 2 missing critical; 1 blocking check of an earlier plan)
**Impact on plan:** none on scope; every artifact and truth is delivered, in exactly the plan's fifteen files. Three rules differ from the plan's text: a vote needs a lost wave of 2 or more, a retried run keeps the waves before it, and the room is told the vote's outcome.

## Issues Encountered

- **The first two full multiplayer browser runs failed, on the same tree, in three different checks.** `coopBossWave` failed in both; `coopWaveHud` once ("0 enemies left" with three alive on the server, a ping of 1322 ms on the page); `mpNemesis` once (six of nine bots in the page's list). None of the three is a check of this plan, and `mpNemesis` runs in a TDM room. What was done to find the cause, in order:
  - **A stalled page does not lose its connection.** A page whose main thread was blocked for 6, 12 and 25 s kept its socket and its id — so the server's heartbeat was not what removed the guest in run 1.
  - **`coopBossWave` alone passed 4 of 4** in a harness with the server's join and leave lines.
  - **The whole suite with those lines written out passed on this tree (74 PASS) and on 7ac61f9 (72 PASS).** Both timelines show the same margin of fifteen seconds between the guest coming in and the ground wave the check cannot sweep (deviation 7), and both show sockets that close before their HELLO is handled and are retried two seconds later (3 of 26 here, 2 of 24 on 7ac61f9).
  - **Not explained:** in run 1 the guest was not in the room when the check jumped to the boss wave, and came back under another id. No log of that run exists. The two bot-list failures fit a page that did not get to its messages for three seconds (`bots.js` `STALE_MS`), which is not proven either.
  - All of it is in `deferred-items.md`: the socket that closes before HELLO, the two checks that read the bot list once, and `coopBossWave`'s fixed race with its open point.
- **`coopObjectiveOnServer` failed once** in `npm run test:mp` on the final tree and passed in the rerun; nothing that check loads had changed since five passing runs. The likely race (the client's inbox read in the turn the server's sim changes) is in `deferred-items.md` with its one-line fix; it was not fixed here.
- **`coopVoteBox` found a real defect on its fourth full run** (deviation 5): a check whose input — how many of the wing's bots have a row — came from the bots' fighting.
- **Each full multiplayer browser run took 15 to 18 minutes** here; all ran detached, one at a time, with nothing alongside but a waiting shell.

## Known Stubs

None. `.planning/WINDOWS.md` is unchanged: 0 open entries.

## Notes for later plans

- **Plans 09 / 10 (rotation).** `room.votes` and `room.nextRun` belong in `resetForMode` (a room that leaves co-op must not carry a retry into its next co-op step, unless that is wanted — the vote is between two runs of the same room today). `voting(room)` reads `lifecycle(room) === 'waves'`, `room.match.end.lostWave` and `room.run`: it is false once the mode has changed. On the page, `closeRunVote()` (waveHud.js) is the mode-change reset the plan names; the box's three listeners — a document `keydown` in the capture phase, a `matchPhase` hook, `offline` — are added once, with the first box, and do nothing while no box is open. `matchMsg` adds `retry` to every non-end MATCH while `room.nextRun` is set. mp.css moves `#match-end` to the top edge while `#run-vote` exists.
- **Plan 11 (docs).** MULTIPLAYER.md needs: `MSG.VOTE` and `VOTE_OPTIONS`; the rule (a lost wave of 2 or more, one vote a human, more than half of those present when the results end); WAVE `vote` and `retried`; MATCH end `lostWave`; MATCH `retry`; a retried run's grade (the waves before it kept, B at most) and pool; the link's `wv` / `lw` / `df`; the career's `stats.coop.best`. The README's room-creation text and the Pilot tab's stats list changed too.
- **The run's API now.** `createWaveRun({ …, startWave = 1, retried = false })`; `result()` adds `lostWave` (the wave, or null) and `retried`; `snapshot()` adds `retried: true` in a retried run.
- **Tests.** mp-server's co-op section: `votes(c)`, `lastVote(c)`, `vote(c, v)`, `tallyIs(t, restart, retry, humans)`, `driveTo(key, n)`, `lose(key, …clients)` (holds the results open), `nextRunOf(key, c)`. A run's results are held open with `room.match.ms = -600000` and ended with `expire(room)`. In the browser, `player(query, tag, joinsExisting, prep)` takes an init script; `_voteDebug()` is `{ open, counts, chosen, wave, text }`. `coopRunResults` now leaves a best grade for six and seven waves in that page's career.
- **Wire facts.** A WAVE with `vote` has state 'lost' and comes after the MATCH end. `retry` in MATCH is a number 2 … 8 and absent otherwise. `lostWave` is null for a won run and for one cut off by the time limit.
- **Flaky checks seen in this plan** (all in `deferred-items.md`): `coopObjectiveOnServer` (mp-server, once), `coopWaveHud` and `mpNemesis` (once each, a page's bot list read once). `pickerCountsPlayersAndBots` and `questPanelMapTubes` did not fail here.
- **A full multiplayer browser run is fifteen minutes or more now** (76 checks). Start it detached (`nohup`), not as a background task with a ten-minute limit.
- **Texts of this plan.** "Run lost — what next?", "Restart from wave 1", "Retry wave n", "Restart 0 / 2", "Retry: fresh lives, grade B at most · needs more than half of the wing · keys 1 / 2" (waveHud.js); "WARMUP — retry from wave n in s s", "Retry — wave n incoming · grade B at most" (match.js); "Co-op runs", "n waves: G (lone wolf)" (careerStats.js); "Captures", "Waves", "Lone wolf", "Bots fill the wing", "Humans only (+1 life each)", "Difficulty", "Normal / Hard / Expert", "Waves of server bots · a shared pool · a boss at the end" (rooms.js). The kill feed's wording for a benched pilot, a wall death and an artillery death is still open in `deferred-items.md` (`src/mp/index.js`, outside this plan's files).
- **COOP-01 and COOP-03 stay unchecked in REQUIREMENTS.md**: `requirements.ready-ids` reports 0 of 2 ready (plan 11 declares both).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 04-09 (the rotation): co-op's loop is closed — a run, its end, the vote, the next run — and the room's creator sets every rule of both new modes.
- Open for the Phase 4 playtest: the plan's human check (coverage D11), the vote box's four look points and the pre-HELLO socket close logged in `deferred-items.md`, and whether "more than half of those present" and the B cap feel right after a real lost run.

## Self-Check: PASSED

- Modified files exist: src/net/protocol.js, server/sim/waves.mjs, server/server.mjs, src/mp/waveHud.js, src/mp/match.js, src/mp/mp.css, src/mp/careerLink.js, src/mp/rooms.js, src/net/net.js, src/career/save.js, src/career/career.js, src/ui/careerStats.js, tests/career.mjs, tests/mp-server.mjs, tests/mp-browser.mjs
- Commits are ancestors of HEAD: e09ca14, 8b21812, a9b97f8 (measured: 3 commits since 7ac61f9)
- Untouched since 7ac61f9: `src/game/`, `src/sim/`, `src/player/`, `src/core/`, `src/entities/`, `tests/fixtures/`, `tests/browser-probes.mjs`, `index.html`, `style.css`, `package.json`, `package-lock.json` (`git diff --quiet` exits 0)

---
*Phase: 04-capture-the-flag-co-op-waves-and-rotation*
*Completed: 2026-10-11*
