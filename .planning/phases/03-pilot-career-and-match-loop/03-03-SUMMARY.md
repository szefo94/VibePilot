---
phase: 03-pilot-career-and-match-loop
plan: 03
subsystem: multiplayer-bots
tags: [level-cap, server-bots, shared-ace-brain, match-scoring, tdm]
status: complete

requires:
  - phase: 03-pilot-career-and-match-loop
    provides: "03-02: server.mjs passes createRoomSim({ levelCap: MODES[mode].levelCap }) and calls room.sim.setScoring?.(scoring(room)) on every phase change"
provides:
  - "src/sim/ace.js — optional world.levelCap: statLevel() holds skill at the cap; rewardAce keeps counting levels and refilling ammo but max HP and its level-up heal stop at the cap"
  - "server/sim/roomSim.mjs — createRoomSim({ levelCap = null }) sets adapter.levelCap only when non-null; sim.setScoring(on) gates creditKill (kills, banked ram kills, farmKill) and hides XP markers from pickups() while off"
affects: [03-05 player-side level cap and server end-to-end XP check, 03-09 room rules]

actuals:
  tokens: 2300
  tasks: 2
  commits: 3
plan_head_before: d7a9057736e2d9ba95cc30ada5f05f4b0110ca31
plan_head_after: 086f0c855f1e45ed9f430c51796791e17be4402c

tech-stack:
  added: []
  patterns:
    - "Optional world members in the shared ace brain (fallbackTarget, onMoved, now levelCap): single-player's spWorld omits them, so SP stays bit-exact"
    - "A sim-wide scoring flag checked at the single XP entry point (creditKill) plus the one direct rewardAce path (markers)"

key-files:
  created: []
  modified:
    - src/sim/ace.js
    - server/sim/roomSim.mjs
    - tests/mp-sim.mjs

key-decisions:
  - "03-03: the bot level cap freezes max HP (and the level-up heal) and skill only; levels keep counting to RIVAL.maxLevel and each level-up still refills the ammo (bot ammo capacity never rose with level)"
  - "03-03: with scoring off the room sim also leaves the XP markers out of pickups() — the shared brain pays markers through rewardAce, not creditKill, so gating creditKill alone would have let bots farm marker XP in warmup"

patterns-established:
  - "Capped vs uncapped checks compare the same bot spec and XP in two sims (botLevelCap)"

requirements-completed: [MATCH-06]

coverage:
  - id: D1
    description: "A capped room's bot keeps leveling past 3, but its max HP and skill stay at their level-3 values; an uncapped room grows as before"
    requirement: MATCH-06
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#botLevelCap"
        status: pass
    human_judgment: false
  - id: D2
    description: "Single-player is untouched: the golden aceTrace matches exactly"
    requirement: MATCH-06
    verification:
      - kind: e2e
        ref: "npm run test:browser -- aceTrace (PASS aceTrace, easy/normal/hard 181 samples)"
        status: pass
    human_judgment: false
  - id: D3
    description: "No bot XP outside a live match: kills, banked ram kills, base units and XP markers pay nothing while scoring is off; scoring on pays as before"
    requirement: MATCH-06
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#scoringOffNoXp, scoringOnAgain, farmOffNoXp, markersOffNoXp"
        status: pass
      - kind: integration
        ref: "npm run test:mp (191 PASS, 0 FAIL, incl. 03-02's lifecycle checks with the sim's setScoring now live)"
        status: pass
    human_judgment: false

duration: 3h 18m wall clock (including an API rate-limit pause; active work was much shorter)
completed: 2026-10-04
---

# Phase 3 Plan 03: Bots in the match Summary

**Server bots in a level-capped room (TDM, cap 3) now stop gaining max HP and skill at level 3 through an optional `world.levelCap` in the shared ace brain that single-player never sets. A room-sim scoring switch stops bots earning any XP in warmup and results, so every match starts with them at level 1.**

## Performance

- **Duration:** 3h 18m wall clock, including an API rate-limit pause
- **Started:** 2026-10-04T06:24:00Z
- **Completed:** 2026-10-04T09:43:00Z
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 3

## Accomplishments

- `src/sim/ace.js`: `statLevel(ace, world) = min(level, world.levelCap ?? Infinity)` feeds `skillOf`. In `rewardAce`, the max-HP gain and its heal apply only while `ace.level <= world.levelCap`. Levels keep counting, `onLevelUp` still fires and the ammo is still refilled. The contract header documents `levelCap?`. SP's `spWorld` has no cap, so `statLevel` returns `ace.level ?? 1` exactly, with no new rng draws. aceTrace still matches exactly.
- `server/sim/roomSim.mjs`: `createRoomSim({ levelCap = null })` puts `levelCap` on the adapter only when it is non-null, so every existing mp-sim number stays the same. `setScoring(on)` is exposed and documented. While scoring is off, `creditKill` returns false at once, which covers bot-vs-bot kills, banked ram kills and `farmKill`. `pickups()` also returns no XP markers then.
- Server wiring from 03-02 (`levelCap: MODES[mode].levelCap`, `room.sim.setScoring?.(scoring(room))`) is now live. All 03-02 lifecycle checks still pass.

## Task Commits

1. **Task 1: capped room's bot stops growing at level 3 (tracer)**: `6c83e52` (feat; test botLevelCap written first and seen failing)
2. **Task 2: scoring switch**: `07c6858` (test, RED: `sim.setScoring is not a function`), `086f0c8` (feat, GREEN)

## Files Created/Modified

- `src/sim/ace.js`: optional `world.levelCap` in `skillOf` and `rewardAce`, plus contract docs
- `server/sim/roomSim.mjs`: `levelCap` option, `setScoring`, `creditKill` gate, markers hidden while not scoring, header docs
- `tests/mp-sim.mjs`: botLevelCap, scoringOffNoXp, scoringOnAgain, farmOffNoXp, markersOffNoXp

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] XP markers bypass creditKill**
- **Found during:** Task 2
- **Issue:** The shared brain pays XP markers with `rewardAce(ace, 15, world)` directly in `takePickups`, not through `creditKill`. Gating `creditKill` alone would still let bots collect marker XP during warmup and carry it into the live match, which would break "bots start every match at level 1".
- **Fix:** While scoring is off, `pickups()` in roomSim returns the same collectibles objects (so cooldowns are kept) and an empty markers list. Markers are used only for XP in `src/sim/ace.js`, and that loop draws no rng, so nothing else changes. `src/sim/ace.js` was not touched for this.
- **Files modified:** server/sim/roomSim.mjs, tests/mp-sim.mjs (markersOffNoXp)
- **Commits:** 07c6858, 086f0c8

**Total deviations:** 1 auto-fixed (missing critical). **Impact:** closes an XP leak the plan's creditKill gate missed. No change to SP and no scope creep.

## Issues Encountered

- An API rate limit interrupted the run after the RED commit. The GREEN edit was still on disk, and it was verified and committed on resume.

## Known Stubs

None. The player side of the level cap (`RULES.levelCap`, `resetProgression`) is 03-05 by design.

## Verification

- `npm run lint`: clean
- `npm run test:mp`: 191 PASS, 0 FAIL (mp-server and mp-sim, including botLevelCap, scoringOffNoXp, scoringOnAgain, farmOffNoXp and markersOffNoXp)
- `npm run test:sim`: pass
- `npm run test:browser -- aceTrace`: PASS aceTrace (exact)
- Acceptance greps: `world.levelCap` in ace.js 6 times, `levelCap` in roomSim.mjs 5 times, `function setScoring` once

## Next Phase Readiness

Ready for 03-05 (player-side cap and in-match level reset, plus the end-to-end server XP check).

## Self-Check: PASSED
