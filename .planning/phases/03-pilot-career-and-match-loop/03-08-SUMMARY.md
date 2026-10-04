---
phase: 03-pilot-career-and-match-loop
plan: 08
subsystem: career
tags: [nemesis, career, ace-hunt, single-player, labels, radio]

requires:
  - phase: 03-01
    provides: career.js tallyDowned / nemesis / scheduleFlush, catalog.js ACE_CALLSIGNS and NEMESIS_BONUS_XP
  - phase: 03-04
    provides: the gameOver hook ({ victory, aces }) from game/gameOver.js
  - phase: 03-06
    provides: the shared browser-probes file with career probes (clearCareer pattern)
provides:
  - "src/career/nemesis.js: single-player nemesis tally (gameOver), radio callout (aceSpawned), revenge bonus (rivalDown)"
  - "damagePlayer(amount, source, attacker = null) and lastAceAttacker(windowFrames = 600, consume = false) in combat/collision.js"
  - "radioSay(speaker, text) exported from ui/questHud.js"
  - "createUnitLabel(name, level, hp, maxHp, { marker: 'skull' }) in ui/labels.js"
  - "aceSpawned (ace) hook, run by entities/rival.js spawnRival"
  - "browser probe nemesisSp"
affects: [03-09, 03-10]

actuals:
  tokens: 5500
  tasks: 2
  commits: 2
plan_head_before: a118e6861cc6bc95ebc4e30b36ee545e0c525954
plan_head_after: d9e0d2b8551092325bed9fc7ea7ab79e8a1f0c12

tech-stack:
  added: []
  patterns:
    - "Attribution through the pooled projectile: the ace sets b.userData.shooter after spawnEnemyBullet, which resets it to null"
    - "A gameplay-neutral career feature is a hooks-only module imported for its side effects by the entity module that runs the hook"

key-files:
  created:
    - src/career/nemesis.js
  modified:
    - src/combat/collision.js
    - src/combat/enemyBullets.js
    - src/entities/rival.js
    - src/ui/labels.js
    - src/ui/questHud.js
    - src/game/hooks.js
    - tests/browser-probes.mjs

key-decisions:
  - "The last ace hit is consumed on game over (lastAceAttacker(600, true)), so a respawn-here run cannot tally an old hit"
  - "The nemesis is chosen only for the run's first ace (aceLevel === 1) in single-player (RULES.respawn false); the nemesis() lookup reads the career, never Math.random, so aceTrace stays exact"
  - "The revenge bonus pays through addXP(NEMESIS_BONUS_XP, 'nemesis'), so the run's XP and the career (1:1 in sp) both get it without a second path"

patterns-established:
  - "Label markers: createUnitLabel's options object carries visual-only flags; no marker means the same canvas output as before"

requirements-completed: [PROF-05]

coverage:
  - id: D1
    description: "A single-player shoot-down with an ace's bullet or missile hit in the last 10 s tallies that ace's callsign in the career; crashes tally nothing"
    requirement: PROF-05
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#nemesisSp (downed.n === 1)"
        status: pass
    human_judgment: false
  - id: D2
    description: "With no tally, the first ace is Strzyga with no skull and no radio line; with a nemesis, the first ace takes its callsign, flagged nemesis, same level"
    requirement: PROF-05
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#nemesisSp (empty, back)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace (golden trace exact, every tier)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The radio says \"Your nemesis <callsign> is in the air!\" and the name tag carries a red skull marker"
    requirement: PROF-05
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#nemesisSp (back.comms, back.marker)"
        status: pass
    human_judgment: true
    rationale: "Readability of the skull and the callout timing on desktop and phone needs a human look (plan human-check)"
  - id: D4
    description: "Shooting the nemesis down pays its kill XP plus 250 bonus XP in the run and in the career, with a notification"
    requirement: PROF-05
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#nemesisSp (revenge.earned 650, revenge.career 650)"
        status: pass
    human_judgment: false

duration: 12min
completed: 2026-10-04
status: complete
---

# Phase 3 Plan 08: The single-player nemesis Summary

**The Ace Hunt ace that shot you down most often comes back as the next run's first ace under its own name. It has a red skull on its name tag, the radio calls it out, and shooting it down pays +250 XP. Single-player has no new Math.random draws, so the golden aceTrace still matches exactly.**

## Performance

- **Duration:** 12 min
- **Started:** 2026-10-04T16:43:22Z
- **Completed:** 2026-10-04T16:55:31Z
- **Tasks:** 2
- **Files modified:** 8 (1 created, 7 modified)

## Accomplishments
- Hits from an ace now record which ace fired them. Ace gun bullets carry `userData.shooter` (pooled bullets reset it to null), and ace missiles pass `d.owner` to `damagePlayer`. `lastAceAttacker(600)` returns the ace's callsign when its hit came within the last 10 s.
- `src/career/nemesis.js` adds three single-player hooks: on game over (not a victory, `RULES.respawn` false) it tallies the last attacker; on `aceSpawned` it plays the radio line; on `rivalDown` it pays the bonus if the nemesis was shot down rather than crashing.
- `spawnRival` gives the run's first single-player ace the nemesis callsign and sets `au.nemesis` plus the skull label marker. Tier, HP, XP, level, UUID and banner pattern are unchanged.
- `rival.js` now takes its callsigns from `ACE_CALLSIGNS` in the catalog. `questHud.js` exports `radioSay`, and `hooks.js` documents `aceSpawned`.
- New browser probe `nemesisSp` covers:
  - an empty career: Strzyga, no marker, no radio line
  - a shoot-down that tallies the ace's callsign
  - the pooled-bullet shooter reset
  - Licho returning by name with the skull and the radio line
  - the revenge kill paying 650 XP (400 kill + 250 bonus) in the run and in the career, with the notification

## Task Commits

1. **Task 1: attribution → tally → first ace renamed → radio callout** - `d693617` (feat)
2. **Task 2: red skull marker and the NEMESIS_BONUS_XP revenge bonus** - `d9e0d2b` (feat)

## Files Created/Modified
- `src/career/nemesis.js` - single-player nemesis hooks: tally, callout, bonus (no three.js, no src/mp or src/net)
- `src/combat/collision.js` - `damagePlayer(amount, source, attacker)`, `lastAceAttacker(windowFrames, consume)`, enemy bullet hits pass the shooter
- `src/combat/enemyBullets.js` - pooled bullets reset `userData.shooter` to null (and start with it)
- `src/entities/rival.js` - ACE_CALLSIGNS, shooter on ace bullets, missile owner to damagePlayer, nemesis name and skull for the first ace, `runHooks('aceSpawned')`, imports career/nemesis.js
- `src/ui/labels.js` - `{ marker }` option; 'skull' draws a red ☠ (#ff3b3b) before "Lvl N name", centred together
- `src/ui/questHud.js` - `radioSay(speaker, text)` export
- `src/game/hooks.js` - documents `aceSpawned (ace)`
- `tests/browser-probes.mjs` - `nemesisSp` probe

## Decisions Made
- The last ace hit is consumed when it is read on game over. Without that, a respawn-here run could still tally a hit from before the respawn if it happened within the 10 s window.
- Only the first ace of a single-player run (aceLevel 1) takes the nemesis name. Later aces are named from the list exactly as before. If the nemesis is, say, Upiór, the second ace is also called Upiór (the second name on the list).
- The bonus is paid through `addXP` with source `'nemesis'`, so the career's XP listener credits it 1:1 in sp mode.

## Deviations from Plan

None. The plan was executed as written. Two small additions are covered by the plan's intent:
- `lastAceAttacker` takes an extra optional `consume` argument (default false), so the API in the plan still works unchanged.
- The pool's mesh factory also starts each bullet with `shooter: null`.

## Issues Encountered
- An early attempt to patch an edit script left a stray `python.exe` waiting on input (my own process). I stopped it by PID (23000). It had touched no repository files.

## User Setup Required

None - no external service configuration required.

## Verification
- `npm run lint` passes.
- `npm run test:sim` exits 0.
- `npm run test:browser` (full suite, BROWSER_PATH set): 47 PASS, exit 0. That includes nemesisSp, aceTrace (exact in every tier), spNoMp, careerStats, hangar, cosmeticsKeepMap, killFeedback and threats.
- Every acceptance grep passes: `userData.shooter = au` 1, `userData.shooter = null` 1, `export function radioSay` 1, `export function lastAceAttacker` 1, `const CALLSIGNS = [` 0, `marker` in labels.js 5, `NEMESIS_BONUS_XP` in nemesis.js 4.

## Next Phase Readiness
- The single-player half of PROF-05 is done. 03-09 (the server names the enemy ace) and 03-10 (tally from DOWN, callout, skull, bonus) can reuse `radioSay`, the `{ marker: 'skull' }` label option and `NEMESIS_BONUS_XP`.
- Human check pending: how readable the skull is and how the callout timing feels on desktop and phone.

## Self-Check: PASSED
- FOUND: src/career/nemesis.js
- FOUND: d693617, d9e0d2b
