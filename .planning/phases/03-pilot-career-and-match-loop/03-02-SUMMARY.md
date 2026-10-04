---
phase: 03-pilot-career-and-match-loop
plan: 02
subsystem: multiplayer-match
tags: [match-lifecycle, server, tdm, pvp, sudden-death, results-screen, flaky-tests]
status: complete

requires: []
provides:
  - "src/net/protocol.js — MATCH { scoreLimit 30, timeLimitMs 480000, warmupMs 15000, resultsMs 20000, suddenDeathMs 120000 }; MODES.tdm { match: 'teams', levelCap: 3 }, MODES.pvp { match: 'ffa' }; MSG.MATCH phases documented; PROTOCOL_VERSION stays 12"
  - "server/server.mjs — tick-driven match state machine: lifecycle, limits (room.rules seam for 03-09), scoring, matchMsg, enterPhase, endMatch, advanceMatch, timeUp, topPilot, checkLimits; WELCOME.match/scoreLimit/timeLimitMs; createRoomSim levelCap + sim.setScoring?.() wiring"
  - "src/mp/match.js — handleMatch(m), matchStatusText(brief), showMatchEnd/hideMatchEnd (win, loss, draw, pvp), #match-hud banner, runHooks('matchPhase', phase, m)"
affects: [03-03 sim levelCap and setScoring, 03-05 itemised XP and in-match level reset on matchPhase, 03-07 medals on the end message, 03-09 room rules through limits(room)]

actuals:
  tokens: 13700
  tasks: 3
  commits: 4
plan_head_before: 0d32be22cb36e014dff1b99b25088eb860707626
plan_head_after: 0231b4842737a098433195242dc24c0680abadf2

tech-stack:
  added: []
  patterns:
    - "Phase clock advanced by the existing 20 Hz tick (dt capped at 1 s), paused while the room has no humans — no setTimeout per match"
    - "Every scoring path asks scoring(room); every limit comes from limits(room)"
    - "Browser checks read a MutationObserver log of feed lines instead of the live DOM"

key-files:
  created: []
  modified:
    - src/net/protocol.js
    - server/server.mjs
    - src/mp/match.js
    - src/mp/index.js
    - src/mp/scoreboard.js
    - src/mp/mp.css
    - tests/mp-server.mjs
    - tests/mp-browser.mjs
    - MULTIPLAYER.md

key-decisions:
  - "limits(room) reads room.rules?.scoreLimit / timeLimitMs before the server defaults, so 03-09 only has to set room.rules (the server lint flags an unused room argument otherwise)"
  - "PvP winner on time is the human pilot still in the room with the most kills; a tie on kills or no kills ends as reason 'draw', winner null; a bot ('b:') never wins or triggers the PvP score limit"
  - "The matchPhase hook runs only when the phase changes (a repeated WELCOME on reconnect does not re-fire it)"
  - "matchStatusText(true) gives the brief chip/scoreboard text and keeps 'first to N' in front in TDM; the full text is for the #match-hud banner"
  - "mp-server tests start every non-lifecycle server with NO_LIFECYCLE (also the TLS, cap, origin, bench and public-server ones, not only the nine the plan listed)"

patterns-established:
  - "Lifecycle checks in tests use small explicit timings on their own server (warmupMs 300, resultsMs 400 / timeLimitMs 500, suddenDeathMs 500)"

requirements-completed: [MATCH-01, MATCH-02]

coverage:
  - id: D1
    description: "A TDM room cycles warmup → live → end → warmup → live on the server clock; nothing scores in warmup or results; a late joiner sees the phase"
    requirement: MATCH-01
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#lifecycleWelcomeWarmup, warmupNoScore, lifecycleGoesLive, scoreLimitEnds, noScoreAfterEnd, lateJoinerSeesPhase, resultsThenWarmup, cyclesAgain"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#matchRestartsBots, collisionEndsMatch"
        status: pass
    human_judgment: false
  - id: D2
    description: "Time limit, sudden death, draw (winner null), PvP timed match and score limit, empty-room pause, co-op without lifecycle"
    requirement: MATCH-02
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#timeLimitEnds, suddenDeath, suddenDraw, lifecyclePausesEmpty, pvpTimedMatch, pvpScoreLimitEnds, coopNoLifecycle"
        status: pass
    human_judgment: false
  - id: D3
    description: "Results screen renders a win and a draw without errors; the live banner and chip/scoreboard show 'first to N'"
    requirement: MATCH-01
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#tdmMatchScreen, tdmTabScoreboard, noPageErrors"
        status: pass
    human_judgment: false
  - id: D4
    description: "The two known mp-browser flakes fixed (score-limit race, kill-feed badge timing)"
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#tdmKillFeedBotBadge (41/41 PASS on the re-run)"
        status: pass
    human_judgment: false
  - id: D5
    description: "HUD and results readability and timing feel on desktop and a phone in landscape (real 15 s warmup on npm run mp-server)"
    requirement: MATCH-01
    human_judgment: true
    rationale: "The plan's human-check: readability and timing feel of the banner and results screen can't be asserted by a test"
  - id: D6
    description: "Single-player stays bit-exact and never loads src/mp or src/net"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace, spNoMp (41/41 PASS)"
        status: pass
    human_judgment: false

duration: 36 min
completed: 2026-10-04
---

# Phase 3 Plan 02: The match lifecycle Summary

**TDM matches now run back to back on the server's tick clock: a 15 s warmup where nothing scores, a live match to 30 kills or 8 minutes, sudden death on a tie (up to 2 minutes, then a draw), 20 s of results, then the next warmup. PvP gets timed matches. Every client shows a phase banner and a results screen that handles a draw.**

## Performance

- **Duration:** about 36 min
- **Started:** 2026-10-04T05:46:16Z
- **Completed:** 2026-10-04T06:22:11Z
- **Tasks:** 3 (1 tracer, 1 TDD, 1 auto)
- **Files modified:** 9

## Accomplishments

- The server has a mode-generic state machine (`enterPhase`, `endMatch`, `advanceMatch`, `timeUp`, `checkLimits`) driven by `tickRoom`. The clock stops while a room is empty and carries on at a rejoin. The old `checkMatch` + `setTimeout` + `matchTimers` code is gone.
- `scoring(room)` guards every scoring path: `scoreDeath` and the pvp/coop host `BOT_DOWN`. Warmup resets the score, kills/deaths and every server bot (`director.restart()`), and puts every human back at its team start. Each phase change calls `room.sim?.setScoring?.()`, and `createRoomSim` gets `levelCap: MODES[room.mode].levelCap` (03-03 builds the sim side of both).
- On the client, `src/mp/match.js` was rewritten: a `#match-hud` banner (warmup countdown, "first to N · m:ss left", "SUDDEN DEATH — next kill wins") and a results screen covering win, loss, draw and PvP. It shows the reason line, the best pilots sorted kills desc / deaths asc / name, and a "Next match in N s" countdown. It also has `handleMatch`, `matchStatusText` and the `matchPhase` hook. The roster chip and the Tab scoreboard use the brief status text.
- Tests: 8 lifecycle and 7 time/sudden/draw/pvp/coop checks in mp-server. tdmMatchScreen in mp-browser now checks a win and a draw. The two known flakes are fixed: the main server runs with no warmup and a score limit of 1000, and the feed-badge check reads a MutationObserver log.
- MULTIPLAYER.md has a match lifecycle section, the MATCH/WELCOME.match fields, a development-plan line and a log entry.

## Task Commits

1. **Task 1: TDM match cycles by itself (tracer)** — `6e65979` (feat)
2. **Task 2: time limit, sudden death, draw, PvP timed** — `4791b17` (test, RED), `9fc4562` (feat, GREEN)
3. **Task 3: browser checks, flake fixes, docs** — `0231b48` (test)

## Files Created/Modified

- `src/net/protocol.js` — MATCH defaults, MODES.match/levelCap, MSG.MATCH docs
- `server/server.mjs` — match state machine, scoring gate, WELCOME fields, sim wiring
- `src/mp/match.js` — phase banner, results screen, handleMatch, matchStatusText
- `src/mp/index.js` — startMatches for every match mode; chip uses matchStatusText
- `src/mp/scoreboard.js` — header uses matchStatusText
- `src/mp/mp.css` — #match-hud styles, results reason line
- `tests/mp-server.mjs` — NO_LIFECYCLE servers, lifecycle and time/sudden/pvp/coop checks
- `tests/mp-browser.mjs` — no-lifecycle main server, tdmMatchScreen win/draw/live, __feedLog
- `MULTIPLAYER.md` — match lifecycle docs and log

## Decisions Made

See `key-decisions` in the frontmatter. The most important one: `limits(room)` reads `room.rules` first, which leaves a clean seam for 03-09's room rules.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Server lint flags unused function arguments**
- **Found during:** Task 1
- **Issue:** The server lint block uses ESLint's default `args: after-used`, so `limits = room => …` (room unused) and `checkLimits(room, killerKey)` (killerKey unused until Task 2) failed lint.
- **Fix:** `limits` reads `room.rules?.scoreLimit ?? match.scoreLimit`, the seam 03-09 will fill. `checkLimits` took only `room` until Task 2 added the PvP branch that uses `killerKey`.
- **Files modified:** server/server.mjs
- **Commit:** 6e65979

**2. [Rule 2 - Missing coverage] NO_LIFECYCLE on every non-lifecycle test server, plus a PvP score-limit check**
- **Found during:** Task 1 / Task 2
- **Issue:** The plan named nine mp-server servers. The TLS, cap, origin, public-server, bench and sweep servers would also get the new 15 s default warmup in any tdm/pvp room.
- **Fix:** Every non-lifecycle server passes `NO_LIFECYCLE`. A `pvpScoreLimitEnds` check also covers the PvP score-limit path that the plan's action specified but no listed check exercised.
- **Files modified:** tests/mp-server.mjs
- **Commits:** 6e65979, 4791b17

**3. [Rule 1 - Robustness] The feedShown part of tdmRamDownsBot reads the same feed log**
- **Found during:** Task 3
- **Issue:** `feedShown` read live `.kill-notif` DOM lines with a 3 s window, the same race as the badge check.
- **Fix:** It now reads `window.__feedLog` with an 8 s window. The check means the same thing.
- **Files modified:** tests/mp-browser.mjs
- **Commit:** 0231b48

**Total deviations:** 3 auto-fixed (1 blocking, 1 coverage, 1 robustness). **Impact:** none on behaviour; slightly more test coverage than planned.

## Issues Encountered

- First `test:mp-browser` run: `plotMinionsBiteGuest` failed (co-op plot, known flaky, not touched by this plan). The re-run passed all 41 checks, including tdmMatchScreen, tdmTabScoreboard, tdmKillFeedBotBadge and noPageErrors.

## Known Stubs

- `server/server.mjs` `limits(room)` reads `room.rules`, which nothing sets yet. This is intentional: 03-09 sets it for rooms with creator rules. Until then the server defaults apply.
- `createRoomSim({ levelCap })` and `room.sim.setScoring?.()` are passed and called, but the sim ignores them until 03-03 (same wave) implements them. MULTIPLAYER.md already describes the level-3 cap and the warmup XP gate, which arrive with 03-03 and 03-05.

## Verification

- `npm run lint`: clean
- `npm run test:mp`: 0 FAIL (all lifecycle, time, sudden, draw, pause, pvp and coop checks PASS)
- `npm run test:sim`: pass
- `npm run test:mp-browser`: 41/41 PASS on the re-run (first run: known-flaky plotMinionsBiteGuest)
- `npm run test:browser`: 41/41 PASS (aceTrace, spNoMp)
- No `setTimeout` in the match code path of server/server.mjs (the only one left is the World Manifest upload timeout)

## Next Phase Readiness

Ready for 03-03 (the sim's levelCap and setScoring) and 03-05 (itemised XP on the `end` message, and the in-match level reset on `matchPhase` 'live').

## Self-Check: PASSED
