---
phase: 01-server-run-bots-in-tdm
plan: 03
subsystem: sim
tags: [src-sim, ace-brain, world-adapter, golden-trace, determinism, branch-merge]

requires:
  - phase: 01-01
    provides: "aceTrace golden (tests/fixtures/ace-trace.json), the exact SIM-03 gate"
  - phase: 01-02
    provides: "src/sim lint boundary, heightField, mulberry32, combatRules, tests/sim-headless.mjs"
provides:
  - "src/sim/aceMissile.js: createAceMissile, stepAceMissile ('hit' | 'out' | null), turnToward, missileDamage"
  - "src/sim/ace.js: createAce, stepAce, rewardAce, skillOf, clampAmmo, stepAceBomb, bombBlast; the documented world adapter contract"
  - "src/entities/rival.js: spWorld single-player adapter, all 13 public exports unchanged"
  - "tests/sim-headless.mjs: missileHomes, dogfight, lonelyAce, simNoDom (12 checks in total)"
  - "multiplayer branch: master merged in (013bb8e); src/sim and the adapter identical on both branches"
  - "multiplayer: src/mp no longer draws Math.random at module load, so ?seed= maps match master and aceTrace runs on both branches"
affects: [01-04, 01-05, 01-06, 01-07, 01-08, server RoomSim, server bot director]

actuals:
  tokens: 23196    # chars/4 over the realized diffs: master 30da35e..3bf8612 (87765 chars) + multiplayer fix b94fbcf (5020 chars)
  tasks: 3
  commits: 4       # MEASURED: master git rev-list --count 30da35e..3bf8612 = 2; multiplayer git rev-list --first-parent --count f743173..013bb8e = 2
plan_head_before: 30da35eaa95ebab2eb899694741524d8a4b732b1   # master (multiplayer: f7431738e9e68fc7c0474eda1d7d73a89cce7b3b)
plan_head_after: 3bf861204a86220352476d39d443f0ee4ff6b548    # master (multiplayer: 013bb8e66afb4e2705e2bdf1afefa30cfc35c003)

tech-stack:
  added: []
  patterns:
    - "World adapter: the sim decides and integrates; every side effect is a synchronous world callback at the original call site, so the Math.random draw order is unchanged"
    - "Per-call target: the old module-global T is a parameter passed through stepAce's helpers; src/sim keeps only per-call scratch vectors (no let/var at module level)"
    - "Stable farm entries: spWorld.farmUnits() yields one cached wrapper per unit (WeakMap), so the ace's `ai.farm.unit === best` identity check still holds"
    - "Bomb hit batching: bombBlast calls world.unitHit per unit; the SP adapter wraps the call in one beginHits/finish batch, as before"
    - "No uuid-bearing three.js objects at module load in multiplayer-only code (seeded map parity with master)"

key-files:
  created:
    - "C:/Programowanie/VibePilot-master/src/sim/aceMissile.js"
    - "C:/Programowanie/VibePilot-master/src/sim/ace.js"
  modified:
    - "C:/Programowanie/VibePilot-master/src/entities/rival.js"
    - "C:/Programowanie/VibePilot-master/tests/sim-headless.mjs"
    - "C:/Programowanie/VibePilot/src/mp/bots.js"
    - "C:/Programowanie/VibePilot/src/mp/remoteFx.js"
    - "C:/Programowanie/VibePilot/src/mp/remotePlanes.js"
    - "C:/Programowanie/VibePilot/eslint.config.js (merge resolution)"

key-decisions:
  - "Bomb damage is split from bomb flight: stepAceBomb returns true on landing, then bombBlast applies the area damage through world.unitHit. The caller does removal and the explosion in between, in the original order"
  - "Mid-air collisions: the sim asks world.collide(ace) and calls world.midAir(ace, other). The SP adapter keeps the boss rule (only the ace goes down) and the hit-shape test"
  - "Two optional world members added beyond the planned contract: fallbackTarget(ace) (SP: the local player, as the old T default) and onMoved(ace) (SP: label sprite, at the original line)"
  - "The muzzle point is always computed in the sim before world.fireGun, so the server gets one too. On a non-local shot this also refreshes the ace's world matrix (localToWorld). That only matters in a multiplayer edge case and is invisible to the golden"
  - "TDD RED for Task 2 was run and seen failing (3 FAIL, exit 1) but not committed alone: CLAUDE.md requires green suites before every commit on master (same rule as 01-02)"
  - "The aceTrace failure on multiplayer was fixed in multiplayer-only files (src/mp) in a commit before the merge, not in shared files and not by re-recording the golden"

patterns-established:
  - "Extraction gate: aceTrace exact on master before each commit, then exact again on multiplayer after the merge"
  - "Multiplayer-only modules must not construct three.js geometries, materials or Object3Ds at module load"

requirements-completed: [SIM-01, SIM-02, SIM-03]

coverage:
  - id: D1
    description: "Ace missile in src/sim/aceMissile.js; single-player missiles go through stepAceMissile with identical behaviour"
    requirement: SIM-01
    verification:
      - kind: unit
        ref: "tests/sim-headless.mjs#missileHomes"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace, #threats, #missileSplash (master, Task 1 and tracer re-run)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Ace brain in src/sim/ace.js behind the world adapter; no DOM/settings/registry imports, no module-level let/var"
    requirement: SIM-01
    verification:
      - kind: unit
        ref: "tests/sim-headless.mjs#simLintClean (5 src/sim files)"
        status: pass
      - kind: other
        ref: "grep -cE '^(let|var) ' src/sim/ace.js = 0; forbidden-import grep = 0; npx eslint src/sim exit 0"
        status: pass
    human_judgment: false
  - id: D3
    description: "Plain Node dogfight, lonely patrol and no-DOM checks"
    requirement: SIM-02
    verification:
      - kind: unit
        ref: "tests/sim-headless.mjs#dogfight (1800 steps, travelled 1231/1269, 45 gun calls, 0 crashes), #lonelyAce, #simNoDom"
        status: pass
    human_judgment: false
  - id: D4
    description: "rival.js is the single-player adapter; Ace Hunt is bit-identical to the golden for easy, normal and hard"
    requirement: SIM-03
    verification:
      - kind: e2e
        ref: "npm run test:browser on master: 38/38 PASS incl. aceTrace (exact) and difficulty"
        status: pass
    human_judgment: false
  - id: D5
    description: "master merged into multiplayer; multiplayer suites pass through the adapter; shared files identical on both branches"
    requirement: SIM-03
    verification:
      - kind: e2e
        ref: "C:/Programowanie/VibePilot: lint, test:sim 12/12, test:mp 64 PASS, test:mp-browser 21/21 (tdmHostFillsTeams, pvpAceSharedWithGuest), test:browser 38/38 incl. aceTrace"
        status: pass
      - kind: other
        ref: "git merge-base --is-ancestor master HEAD; git diff master HEAD --stat -- src/sim src/entities src/world src/combat tests/sim-headless.mjs tests/browser-probes.mjs is empty"
        status: pass
    human_judgment: false

duration: 119min
completed: 2026-10-02
status: complete
---

# Phase 1 Plan 03: The ace brain in src/sim, then master into multiplayer Summary

**The ace brain and its missile now live in DOM-free `src/sim/ace.js` and `src/sim/aceMissile.js` behind an injected `world` adapter. `rival.js` is a thin single-player adapter (`spWorld`), and single-player Ace Hunt still matches the golden trace exactly. Two aces can now fight 1800 steps in plain Node, and master is merged into multiplayer with every suite green there too.**

## Performance

- **Duration:** 119 min (about 60 of it waiting on test:mp-browser runs)
- **Started:** 2026-10-02T17:06:39Z
- **Completed:** 2026-10-02T19:05:55Z
- **Tasks:** 3
- **Files modified:** 4 on master (2 created, 2 modified); 4 on multiplayer (3 src/mp files, plus eslint.config.js in the merge resolution)

## Accomplishments

- `src/sim/aceMissile.js`: per-missile flight with the decoy rule, the capped turn, the fuse and the out-of-bounds check. Single-player keeps the mesh, the engine flicker (called with the same post-step life value), the explosion and the removal. Damage is applied in the original order.
- `src/sim/ace.js`: every deciding and integrating function from rival.js. That covers acquire, sensors and radar ping, decisions, steering, throttle, traffic, safety, lead, threats, breaks, flares, weapons timing, gun bursts, missile lock, farming, bomb runs, bomb flight and blast, patrol, pickups, `rewardAce` and `skillOf`. The `world` contract is documented in the module JSDoc. Every `rivalSkill()` read is now `world.tier(ace)`, and every `Math.random` is now `world.rng()` at the same point.
- `src/entities/rival.js` is now `spWorld` plus the session state, spawns, HUD and visuals. All 13 public exports keep their names and signatures. The difficulty listener still clamps ammo, and `generateUUID()` is still drawn at the old point in `spawnRival`/`spawnAce`.
- aceTrace matched exactly on the first run after the extraction (181 samples per tier). Master browser suite: 38/38.
- `tests/sim-headless.mjs` gained 4 checks: `missileHomes`, `dogfight`, `lonelyAce`, `simNoDom`. It now has 12 checks, all PASS, with no DOM shims.
- Multiplayer: master is merged (`013bb8e`). The shared files are byte-identical to master. lint, test:sim, test:mp (64), test:mp-browser (21/21) and test:browser (38/38, aceTrace exact) all pass.

## Task Commits

1. **Task 1: Ace missile end to end (tracer)**: `0676d26` on master, `refactor(sim): ace missile in src/sim`. Tracer gate: the full verify was re-run on the committed tree (lint, test:sim 9/9, aceTrace/threats/missileSplash PASS) before expanding.
2. **Task 2: Ace brain + SP adapter + headless dogfight (TDD)**: `3bf8612` on master, `refactor(sim): ace brain in src/sim; rival.js is the single-player adapter`. RED was seen first (dogfight, lonelyAce and simNoDom failed: no module), then GREEN.
3. **Task 3: Merge master into multiplayer**: `b94fbcf` on multiplayer, `fix(mp): no three.js uuid draws at module load, so ?seed= maps match master` (see Deviations). Then the merge, `013bb8e` on multiplayer, `Merge branch 'master' into multiplayer (Phase 1: src/sim)`.

**Plan metadata:** committed on `multiplayer` (docs(01-03))

## Files Created/Modified

- `C:/Programowanie/VibePilot-master/src/sim/aceMissile.js` (new): `createAceMissile`, `stepAceMissile`, `turnToward`, `missileDamage`
- `C:/Programowanie/VibePilot-master/src/sim/ace.js` (new): `createAce`, `stepAce`, `rewardAce`, `skillOf`, `clampAmmo`, `stepAceBomb`, `bombBlast`, and the world contract
- `C:/Programowanie/VibePilot-master/src/entities/rival.js`: now the single-player adapter (`spWorld`, stable farm entries, bomb hit batch); unused imports removed
- `C:/Programowanie/VibePilot-master/tests/sim-headless.mjs`: missileHomes, dogfight, lonelyAce, simNoDom
- `C:/Programowanie/VibePilot/src/mp/bots.js`, `src/mp/remoteFx.js`, `src/mp/remotePlanes.js`: missile, tracer and laser geometries/materials are made on first use, not at module load
- `C:/Programowanie/VibePilot/eslint.config.js`: merge resolution keeps master's src/sim block and multiplayer's `server/**/*.mjs` glob

## Decisions Made

- **Bomb damage split from bomb flight.** `stepAceBomb` returns true on landing, and `bombBlast` then calls `world.unitHit` for each unit in the blast. This keeps the SP order intact (mesh removal, explosion, one `beginHits` batch, finish, reward, `aceImpact` hook), and the server can call both functions in sequence.
- **`world.collide` + `world.midAir`.** The sim sets `crashed` and hands the pair to the world. The SP adapter keeps the `pointsHit` shape test and the boss rule.
- **Two optional contract members beyond the plan.** `fallbackTarget(ace)` (SP: the local player, which was the old `T` default; the sim otherwise uses a frozen never-alive stand-in) and `onMoved(ace)` (SP: the label sprite update, at its original line before the ceiling clamp).
- **Farm units as stable wrappers.** Each wrapper holds `ref`, `air`, `hostile`, `position`, `alive(weapon)` and similar fields. They are cached per unit in a WeakMap, so `ai.farm.unit === best` still keeps the bot's pick between scans. `T.unit.group` checks became `T.unit.air`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] aceTrace could not match on multiplayer: multiplayer-only modules shifted the seeded map**
- **Found during:** Task 3, running the full test:browser on the merged tree
- **Issue:** `FAIL aceTrace {"tier":"easy","sample":1,"field":"enemyBullets","expected":2,"got":1}`. This was not caused by the adapter. The same failure occurred with the untouched pre-extraction rival.js (master `30da35e`) on multiplayer. With multiplayer's `import './mp/index.js'` line taken out of main.js, it passed exactly. Cause: `src/mp/bots.js`, `remoteFx.js` and `remotePlanes.js` built geometries/materials at module load. Each constructor draws `Math.random` for its uuid, so `?seed=4242` built a different world on multiplayer than on master.
- **Fix:** Made those six resources lazy (first use / first remote plane). This only touched multiplayer-only files, which the branch rule allows. No shared file changed on multiplayer, and the golden was not re-recorded. The uncommitted merge was aborted, the fix committed and gated on its own (`b94fbcf`), and then the merge redone. That keeps the merge commit a pure merge.
- **Verification:** trial merge + aceTrace PASS; pre-merge gate: lint, test:mp 64, test:browser 37/37, test:mp-browser 21/21; post-merge gate: all suites green (see Accomplishments)
- **Commit:** `b94fbcf`

**2. [CLAUDE.md - Quality gate] TDD RED not committed separately (Task 2)**
- Same reason as 01-02: master is the live branch, and every commit there must pass lint and the suites. RED was observed (3 FAIL, exit 1), then GREEN, and the result went into one commit with the plan's message.

**3. [Rule 2 - Contract] Optional `fallbackTarget` and `onMoved` world members, plus a separate `bombBlast` export**
- These are needed to keep single-player bit-exact (old `T` default, label line before the ceiling clamp, bomb hit batching). The server may leave them out: the sim handles a missing `fallbackTarget`/`onMoved`.

---

**Total deviations:** 3 (1 blocking fix on multiplayer, 1 CLAUDE.md process adjustment, 1 contract addition)
**Impact on plan:** None on scope. Every artifact, export and acceptance check in the plan holds. One side effect: single-player maps on the multiplayer branch now match master for the same `?seed=`, which they did not before.

## Issues Encountered

- `tdmBotsSurviveSpawning` failed once (`["b:Wolf"]`) in the pre-merge gate and passed on the re-run and after the merge. The host page has no `?seed`, so each run gets a random map, and a bot can die early on some maps. The test looks flaky and is not tied to this change (it passed before and after). If it keeps happening, it should be stabilized in Plan 08 (server bots) or by giving the probe a fixed seed.
- Node prints a `TimeoutNegativeWarning` during test:mp-browser. It is harmless and was already there before this plan.
- Git warns that LF becomes CRLF on touched files, as in 01-01/01-02.

## Known Stubs

None.

## User Setup Required

None. Commits are local only, and nothing was pushed: master `0676d26` and `3bf8612`; multiplayer `b94fbcf`, `013bb8e` and the docs commit.

## Next Phase Readiness

- Plan 04+ (server) can import `src/sim/ace.js`, `aceMissile.js`, `heightField.js`, `rng.js` and `combatRules.js` directly. A server world needs `rng: mulberry32(roomSeed)`, `tier: ace => ace.tier`, normal-difficulty multipliers, `heightAt` over the manifest fields, and the callbacks listed in the ace.js JSDoc. `fallbackTarget`, `onMoved`, `onContact`, `onFlares`, `onChanged` and `onLevelUp` are optional.
- aceTrace now runs exactly on both branches. Any later shared-file change on master must still pass it before merging.

---
*Phase: 01-server-run-bots-in-tdm*
*Completed: 2026-10-02*

## Self-Check: PASSED
