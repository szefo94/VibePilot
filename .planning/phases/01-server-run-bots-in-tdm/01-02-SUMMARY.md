---
phase: 01-server-run-bots-in-tdm
plan: 02
subsystem: sim
tags: [src-sim, eslint-boundary, height-field, mulberry32, combat-rules, headless-test, determinism]

requires:
  - phase: 01-01
    provides: "aceTrace golden (tests/fixtures/ace-trace.json) as the exact SIM-03 gate; Node 24 suites"
provides:
  - "src/sim/heightField.js: TERRAIN_SAMPLING, sampleField(f, x, z), heightAt(fields, x, z) with terrain.js's exact arithmetic"
  - "src/sim/rng.js: mulberry32(seed), same sequence as src/debug/seed-random.js (seed 0 -> 1)"
  - "src/sim/combatRules.js: canDamageUnit(unit, weapon), aimEnemyBullet(from, targetPos, targetQuat, targetSpeed, rng, out)"
  - "src/world/terrain.js: terrainFields() read-only accessor for the Plan 04 World Manifest builder"
  - "eslint.config.js: src/sim/**/*.js boundary (import allow-list + no browser globals)"
  - "tests/sim-headless.mjs + npm run test:sim (master): plain-Node checks, no DOM shims"
affects: [01-03, 01-04, 01-05, src/sim/ace.js extraction, server RoomSim]

actuals:
  tokens: 6209     # chars/4 over the master diff e13983b..30da35e (24834 chars)
  tasks: 2
  commits: 2       # MEASURED on master: git rev-list --count e13983b..HEAD
plan_head_before: e13983b8acefe10c6f06671f010bdaf407da75d5   # master
plan_head_after: 30da35eaa95ebab2eb899694741524d8a4b732b1    # master

tech-stack:
  added: []
  patterns:
    - "src/sim boundary: ESLint no-restricted-imports allow-list regex (./*.js, ../config.js, ../../three.module.min.js) + no-restricted-globals (document, window, localStorage, navigator, THREE, performance), globals: {}"
    - "Thin client delegation: terrain.js / damage.js / enemyBullets.js keep their public API and call the src/sim function"
    - "Injected randomness: SP passes a () => Math.random() wrapper (not Math.random itself) so probes that swap Math.random still drive the draws"
    - "Allocation-free adapter: canDamageGround fills a module scratch { hp, bombOnly, protector } and clears the protector ref after the call"

key-files:
  created:
    - "C:/Programowanie/VibePilot-master/src/sim/heightField.js"
    - "C:/Programowanie/VibePilot-master/src/sim/rng.js"
    - "C:/Programowanie/VibePilot-master/src/sim/combatRules.js"
    - "C:/Programowanie/VibePilot-master/tests/sim-headless.mjs"
  modified:
    - "C:/Programowanie/VibePilot-master/src/world/terrain.js"
    - "C:/Programowanie/VibePilot-master/src/combat/damage.js"
    - "C:/Programowanie/VibePilot-master/src/combat/enemyBullets.js"
    - "C:/Programowanie/VibePilot-master/eslint.config.js"
    - "C:/Programowanie/VibePilot-master/package.json"

key-decisions:
  - "TERRAIN.cell and TERRAIN.surface now come from src/sim TERRAIN_SAMPLING; TERRAIN keeps every other key and stays frozen"
  - "spawnEnemyBullet still computes dist itself for the range-gated shot sound; aimEnemyBullet computes its own (no extra random draws)"
  - "combatRules.js needs no scratch vectors (writes only into the caller's out), so it imports only ../config.js, not Vector3"
  - "Task 2's TDD RED was run and seen failing but not committed on its own: CLAUDE.md requires lint and suites green before every commit on master (live branch)"

patterns-established:
  - "Every src/sim module: module JSDoc header, imports only from the allow-list, no module-level side effects; test:sim's simLintClean lints the whole folder"
  - "Extraction bit-identity check: the headless test inlines the pre-extraction formula with the same rng stream and requires === on the result"

requirements-completed: [SIM-01, SIM-02, SIM-03]

coverage:
  - id: D1
    description: "Height field in src/sim used by single-player terrain with identical results; terrainFields() exported"
    requirement: SIM-03
    verification:
      - kind: unit
        ref: "tests/sim-headless.mjs#heightFieldSamples (grid points, midpoints, outside, overlap, clamp)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace, #islets, #placement, #startup (exact golden match, all tiers)"
        status: pass
    human_judgment: false
  - id: D2
    description: "ESLint boundary on src/sim rejects browser-only imports and browser globals, allows ./*.js, ../config.js, ../../three.module.min.js"
    requirement: SIM-01
    verification:
      - kind: unit
        ref: "tests/sim-headless.mjs#lintBoundaryRejects, #lintBoundaryAllows, #simLintClean"
        status: pass
      - kind: other
        ref: "npm --prefix C:/Programowanie/VibePilot-master run lint (exit 0)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Plain Node imports src/sim with no DOM shims"
    requirement: SIM-02
    verification:
      - kind: unit
        ref: "tests/sim-headless.mjs#noDomShims"
        status: pass
    human_judgment: false
  - id: D4
    description: "Per-room mulberry32 matching seed-random.js; canDamageUnit and aimEnemyBullet shared by SP with the same draw order"
    requirement: SIM-03
    verification:
      - kind: unit
        ref: "tests/sim-headless.mjs#rngParity, #canDamageUnitRules, #aimDrawsThree"
        status: pass
      - kind: e2e
        ref: "npm run test:browser on master: 38/38 PASS incl. aceTrace (exact), difficulty, damagePipeline, turrets, missileSplash, sweptBullet"
        status: pass
    human_judgment: false

duration: 9min
completed: 2026-10-02
status: complete
---

# Phase 1 Plan 02: Pure sim leaf modules and the src/sim lint boundary Summary

**Terrain height sampling, a per-room mulberry32 and the enemy-bullet aim and unit-damage rules now live in a DOM-free `src/sim/` that ESLint guards with an import allow-list. Single-player terrain, damage and bullets delegate to it, and the aceTrace golden still matches exactly.**

## Performance

- **Duration:** 9 min
- **Started:** 2026-10-02T16:53:02Z
- **Completed:** 2026-10-02T17:01:53Z
- **Tasks:** 2
- **Files modified:** 9 (all on master: 4 created, 5 modified)

## Accomplishments

- `src/sim/heightField.js` holds `sample`/`heightAt` from terrain.js with the same arithmetic. `fields` is now a parameter and works over any typed array. `terrain.js` delegates `heightAt` and `heightGrid` to it, takes `cell`/`surface` from `TERRAIN_SAMPLING`, and exports `terrainFields()` for the Plan 04 manifest builder.
- `src/sim/rng.js` `mulberry32(seed)` gives the same 1000-draw sequence as `src/debug/seed-random.js` (checked in `node:vm`) for seeds 1, 42, 4242, 4294967295 and 0. `seed-random.js` is unchanged.
- `src/sim/combatRules.js`: `canDamageUnit` works on plain `{ hp, bombOnly, protector }`. `aimEnemyBullet` makes exactly 3 draws in x, y, z order, and its result is `===` to the inlined pre-extraction formula.
- New ESLint block for `src/sim/**/*.js` with `globals: {}`, the allow-list regex (re-checked in the real file: `./rng.js` passes; `../core/scene.js`, `./sub/x.js`, `three` and `node:fs` are rejected) and `no-restricted-globals`.
- `tests/sim-headless.mjs` runs with `npm run test:sim` (8 checks, all PASS). Master gate: lint clean, test:sim 8/8, test:browser 38/38 including aceTrace (exact for easy, normal and hard).

## Task Commits

1. **Task 1: Height field end to end (tracer)**: `d5d2378` on master, `refactor(sim): height field in src/sim with an ESLint boundary`. Tracer gate: the full `<verify>` was re-run on the committed content and passed, so expansion went ahead.
2. **Task 2: Per-room RNG and combat rules (TDD)**: `30da35e` on master, `refactor(sim): per-room RNG and shared combat rules in src/sim`. RED was seen first (rngParity, canDamageUnitRules and aimDrawsThree failed because the modules did not exist), then GREEN.

**Plan metadata:** committed on `multiplayer` (docs(01-02))

## Files Created/Modified

- `C:/Programowanie/VibePilot-master/src/sim/heightField.js` (new): `TERRAIN_SAMPLING`, `sampleField`, `heightAt(fields, x, z)`
- `C:/Programowanie/VibePilot-master/src/sim/rng.js` (new): `mulberry32(seed)`
- `C:/Programowanie/VibePilot-master/src/sim/combatRules.js` (new): `canDamageUnit`, `aimEnemyBullet`
- `C:/Programowanie/VibePilot-master/tests/sim-headless.mjs` (new): noDomShims, heightFieldSamples, lintBoundaryRejects, lintBoundaryAllows, simLintClean, rngParity, canDamageUnitRules, aimDrawsThree
- `C:/Programowanie/VibePilot-master/src/world/terrain.js`: delegates to heightField; `terrainFields()`; private `sample` removed
- `C:/Programowanie/VibePilot-master/src/combat/damage.js`: `canDamageGround` delegates to `canDamageUnit` through a scratch object
- `C:/Programowanie/VibePilot-master/src/combat/enemyBullets.js`: `spawnEnemyBullet` calls `aimEnemyBullet(b.position, targetPos, plane.quaternion, state.speed, _rand, _sv1)`; `ENEMY_AIM_ACCURACY` import removed
- `C:/Programowanie/VibePilot-master/eslint.config.js`: `ignores: ['src/sim/**']` on the browser block, plus the new src/sim block
- `C:/Programowanie/VibePilot-master/package.json`: `"test:sim": "node tests/sim-headless.mjs"`

## Decisions Made

- `spawnEnemyBullet` keeps its own `dist` for the range-gated shot sound. It costs one extra sqrt and no random draws.
- `combatRules.js` imports only `../config.js`. `aimEnemyBullet` writes only into the caller's `out`, so it needs no scratch vectors and no `Vector3` import. The plan allowed that import; it did not require it.
- `canDamageGround` sets the scratch `protector` back to null after each call, so the scratch never keeps a destroyed unit's userData alive.
- TDD RED was run but not committed separately (see Deviations).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The Bash tool stripped backslashes from the ESLint regex**
- **Found during:** Task 1
- **Issue:** The config written through a shell heredoc had `\./` and `\w` instead of `\\./` and `\\w`. The pattern then rejected the allowed `./rng.js`. RESEARCH predicted this.
- **Fix:** Rewrote the line with the Edit tool, then loaded the real config in Node and tested the regex against allowed and forbidden specifiers.
- **Files modified:** `eslint.config.js`
- **Commit:** `d5d2378`

**2. [CLAUDE.md - Quality gate] TDD RED not committed as its own commit**
- **Found during:** Task 2
- **Issue:** The TDD flow suggests a separate `test(...)` RED commit. CLAUDE.md requires lint and the relevant suites to pass before every commit, and master is the live branch. A RED commit there would leave `test:sim` failing at that commit.
- **Fix:** The failing RED run was observed (3 FAIL, exit 1), then implemented to GREEN. Task 2 is one commit, using the message the plan gave.
- **Commit:** `30da35e`

---

**Total deviations:** 2 (1 blocking fix, 1 CLAUDE.md-driven process adjustment)
**Impact on plan:** None on scope or behaviour. Every artifact, export and check in the plan exists. `aimDrawsThree` also checks bit-identity with the pre-extraction formula and that `from` and `targetPos` are unchanged.

## Issues Encountered

- None blocking. Git still warns that LF becomes CRLF on the next checkout of touched files, as in 01-01.

## Known Stubs

None.

## User Setup Required

None. Both master commits (`d5d2378`, `30da35e`) are local only. Nothing was pushed. Multiplayer receives them through the merge in Plan 03.

## Next Phase Readiness

- Plan 03 can extract the ace brain into `src/sim/ace.js` behind the same lint boundary. `npm run test:sim` lints the whole folder (`simLintClean`), and `aceTrace` stays the exact gate.
- The server (Plan 05) can import `heightAt(fields, …)`, `mulberry32` and `aimEnemyBullet` directly. They need no shims.

---
*Phase: 01-server-run-bots-in-tdm*
*Completed: 2026-10-02*

## Self-Check: PASSED
