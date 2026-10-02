---
phase: 01-server-run-bots-in-tdm
plan: 01
subsystem: testing
tags: [node24, playwright-core, golden-trace, determinism, mulberry32, ace-hunt]

requires: []
provides:
  - "Node 24 LTS on the dev PC; every browser suite runs with no scratch playwright-core copy (HOST-05)"
  - "aceTrace probe on master: an exact same-seed regression gate for the single-player ace (SIM-03 baseline)"
  - "tests/fixtures/ace-trace.json: golden easy/normal/hard trace, recorded with src/entities/rival.js untouched"
  - "package.json engines.node >=24 on master; README and BACKLOG updated to Node 24"
affects: [01-02, 01-03, 01-08, src/sim extraction, rival.js]

actuals:
  tokens: 51188    # chars/4 over the master diff 074dff9..e13983b (the 190 KB fixture is ~93% of it)
  tasks: 3         # Task 1 was the owner's Node install (checkpoint); Tasks 2-3 by this executor
  commits: 2       # MEASURED on master: git rev-list --count 074dff9..HEAD
plan_head_before: 074dff93677604a8139e6cc19bc0b47031bcce4c   # master
plan_head_after: e13983b8acefe10c6f06671f010bdaf407da75d5    # master

tech-stack:
  added: []
  patterns:
    - "Golden-trace probe: fresh load without autostart, one synchronous page.evaluate, simulate(1) loop, Math.random swapped for a counted mulberry32 stream"
    - "Determinism self-check: each tier flown twice on fresh loads (localStorage cleared) and required identical before the fixture is used"
    - "Record/compare switch via ACE_TRACE_RECORD=1; fixture written one sample per line for readable diffs"

key-files:
  created:
    - "C:/Programowanie/VibePilot-master/tests/fixtures/ace-trace.json"
  modified:
    - "C:/Programowanie/VibePilot-master/tests/browser-probes.mjs"
    - "C:/Programowanie/VibePilot-master/package.json"
    - "C:/Programowanie/VibePilot-master/README.md"
    - "C:/Programowanie/VibePilot-master/docs/BACKLOG.md"

key-decisions:
  - "aceTrace flies 5400 steps (90 s) per tier, not the planned 1800: at 1800 the ace never fired its gun in any tier, so the gun-spread and spawnEnemyBullet draws (the riskiest part of the RESEARCH draw-order map) went untested"
  - "localStorage is cleared before every traced load, so the persisted difficulty from the previous run cannot change the world that a load builds"
  - "No performance.now stub needed: two fresh loads already give identical traces (assumption A11 holds for the ace trace)"
  - "Samples also record ai.mode, missile ammo, alive flag, ace count and aces downed, besides the fields the plan listed"

patterns-established:
  - "Exact gate: compare with === after a JSON round trip; report { tier, sample, field, expected, got } for the first difference"
  - "Non-vacuous gate: missing fixture, missing tier, fewer than TRACE_MIN_SAMPLES samples, or a fixture recorded with other trace settings all fail"

requirements-completed: [HOST-05, SIM-03]

coverage:
  - id: D1
    description: "Node 24 on the dev PC; master and multiplayer browser suites start Playwright with no scratch playwright-core copy"
    requirement: HOST-05
    verification:
      - kind: other
        ref: "node -e \"process.exit(+process.versions.node.split('.')[0] >= 24 ? 0 : 1)\"  (v24.19.0)"
        status: pass
      - kind: e2e
        ref: "npm --prefix C:/Programowanie/VibePilot-master run test:browser (38/38 PASS, no 'Playwright requires Node.js')"
        status: pass
      - kind: e2e
        ref: "C:/Programowanie/VibePilot: npm run test:mp-browser (21 PASS, exit 0)"
        status: pass
    human_judgment: false
  - id: D2
    description: "aceTrace probe with a committed golden fixture for easy/normal/hard, recorded with rival.js untouched; exact compare that fails on a 1-ulp change, a changed draw count, a missing tier, a short tier or a missing file"
    requirement: SIM-03
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace (PASS, 181 samples per tier)"
        status: pass
      - kind: other
        ref: "git -C C:/Programowanie/VibePilot-master diff d87110f~1 d87110f --quiet -- src (exit 0)"
        status: pass
      - kind: other
        ref: "tamper runs of aceTrace: 1-ulp x, draws+1, tier deleted, 59 samples, file missing -> all FAIL with the expected reason"
        status: pass
    human_judgment: false
  - id: D3
    description: "Master declares and documents Node 24 (engines field, README, BACKLOG rule 3 and H1); all suites green on Node 24 on both branches"
    requirement: HOST-05
    verification:
      - kind: other
        ref: "npm --prefix C:/Programowanie/VibePilot-master run lint (exit 0)"
        status: pass
      - kind: integration
        ref: "C:/Programowanie/VibePilot: npm run lint && npm run test:mp (64 PASS, exit 0)"
        status: pass
    human_judgment: false

duration: 18min
completed: 2026-10-02
status: complete
---

# Phase 1 Plan 01: Node 24 and the golden single-player ace trace Summary

**An exact same-seed `aceTrace` gate on master (90 s Ace Hunt flight per tier, Math.random replaced by a counted mulberry32 stream, `===` compare against `tests/fixtures/ace-trace.json`), recorded with `rival.js` untouched. Node 24 LTS now runs every suite on both branches without the playwright-core workaround.**

## Performance

- **Duration:** 18 min (this continuation; Task 1 was the owner's install)
- **Started:** 2026-10-02T16:32:29Z
- **Completed:** 2026-10-02T16:50:36Z
- **Tasks:** 3 (Task 1 owner checkpoint, Tasks 2-3 here)
- **Files modified:** 5 (all on master)

## Accomplishments

- Node 24.19.0 / npm 11.17.0 on the dev PC. After `npm ci` in both checkouts (lockfiles unchanged), the browser suites run directly with `BROWSER_PATH` set.
- New `aceTrace` probe on master. It loads `?seed=4242&invulnerable` without autostart, clears localStorage, reloads, and drives `simulate(1)` 5400 times inside one synchronous `page.evaluate`. Every 30 steps it records the ace's pose, HP, speed, ammo, flares, mode, alive flag, the bullet and missile counts, and the Math.random draws in that window.
- The probe is deterministic: each tier is flown twice on fresh loads and the two traces must match before the fixture compare runs. No wall-clock stub was needed.
- The golden fixture has 181 samples per tier. Every tier reaches hunt, patrol and engage, fires gun bursts and launches missile pairs.
- The gate catches every tampered case tried: a 1-ulp position change (`hard` sample 100, `x`), one extra draw (`normal` sample 3, `draws`), a deleted tier, a 59-sample tier and a missing file.
- Master changes: `engines.node >=24`; the README says Node 24 LTS plus BROWSER_PATH; BACKLOG rule 3 drops the Node-18 workaround; H1 is ticked with a result line.
- Full gate is green on Node 24. Master: lint and 38/38 browser probes. Multiplayer: lint, test:mp (64 PASS) and test:mp-browser (21 PASS).

## Task Commits

1. **Task 1: Owner installs Node 24 LTS**: no commit (owner action; checked at v24.19.0)
2. **Task 2: Golden ace trace (tracer)**: `d87110f` on master (test). Tracer gate: the automated verify was re-run on the committed content and passed.
3. **Task 3: Node 24 docs, engines, all suites green**: `e13983b` on master (docs)

**Plan metadata:** committed on `multiplayer` (docs(01-01))

## Files Created/Modified

- `C:/Programowanie/VibePilot-master/tests/browser-probes.mjs`: `aceTrace` probe, `TRACE_*` constants, `recordAceTrace`, `traceDiff`, `formatTrace`; `node:fs/promises` import
- `C:/Programowanie/VibePilot-master/tests/fixtures/ace-trace.json`: golden trace `{ seed: 4242, traceSeed: 777, steps: 5400, every: 30, tiers: { easy, normal, hard } }`
- `C:/Programowanie/VibePilot-master/package.json`: `"engines": { "node": ">=24" }`
- `C:/Programowanie/VibePilot-master/README.md`: development checks need Node 24 LTS and BROWSER_PATH (or a one-time chromium install)
- `C:/Programowanie/VibePilot-master/docs/BACKLOG.md`: rule 3 rewritten; H1 ticked with its result

## Decisions Made

- **5400 trace steps instead of 1800.** See the deviation below.
- **localStorage is cleared before each traced load.** `setSetting('difficulty', …)` persists, so without the clear the next load would start from a different stored difficulty. Each trace now starts from the same defaults as the first load in a fresh context.
- **performance.now is not stubbed.** The determinism self-check passed without it. `au.firingAt` is written but never read in single-player, so it does not affect the trace.
- **Extra sample fields** (`mode`, `mslAmmo`, `alive`, `aces`, `downed`) make the first mismatch easier to explain. They are compared with `===` like the rest.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Trace lengthened from 1800 to 5400 steps**
- **Found during:** Task 2, while checking the first recording
- **Issue:** At 1800 steps (30 s) the ace never fired its gun in any tier (`gunAmmo` stayed at 60). The easy tier never left hunt/patrol, and only normal launched missiles. The gun path is untested at that length: `fireGuns` makes 3 spread draws and `spawnEnemyBullet` 3 more, which is the riskiest part of the RESEARCH draw-order map. Plans 02-03 could then reorder those draws without the gate noticing.
- **Fix:** `TRACE_STEPS = 5400` (90 s). Every tier now reaches engage with gun bursts, and normal and hard launch missile pairs. Samples per tier went from 61 to 181, still exact, and the minimum stays 60. A full probe run takes about 40 s.
- **Files modified:** `tests/browser-probes.mjs`, `tests/fixtures/ace-trace.json`
- **Verification:** record with double-load determinism (PASS), then compare mode (PASS), then the tamper runs (all FAIL as expected)
- **Committed in:** `d87110f`

---

**Total deviations:** 1 auto-fixed (1 missing critical: gate coverage)
**Impact on plan:** Stronger SIM-03 gate at no extra scope. No later plan depends on the 1800-step count (Plans 02, 03 and 08 only require "aceTrace exact").

## Issues Encountered

- None blocking. Git warns that LF becomes CRLF on the next checkout of the touched files. The fixture is parsed as JSON, so line endings don't affect it.

## User Setup Required

None. Notes for the owner (these files still say Node 18, and were left alone here by design):
- Auto-memory note `running-tests-node18.md` (the playwright-core workaround is no longer needed)
- `docs/multiplayer/server-hosting-quick-start.md`, `docs/multiplayer/test-1-two-tabs.md`, `.planning/codebase/STACK.md` (multiplayer-only docs; updated in Plan 08)
- The two master commits (`d87110f`, `e13983b`) are local only. Nothing was pushed. Multiplayer receives them through the merge in Plan 03.

## Next Phase Readiness

- Plan 02 can start the `src/sim` extraction on master. `npm run test:browser -- aceTrace` is the exact SIM-03 gate. If a window mismatches, compare its `draws` first (RESEARCH Pitfall 3).
- Re-record (`ACE_TRACE_RECORD=1`) only for an intended behaviour change, never to make a refactor pass.
- STATE blocker "[Phase 1]: dev PC on Node 18" is resolved.

---
*Phase: 01-server-run-bots-in-tdm*
*Completed: 2026-10-02*

## Self-Check: PASSED
