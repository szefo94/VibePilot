---
phase: 01-server-run-bots-in-tdm
plan: 08
subsystem: server-sim
tags: [unit-hp, server-authority, bot-farming, bombs, napalm, snap-fx, phase-gate, tdm, coop, multiplayer]

requires:
  - phase: 01-04
    provides: "server/world.mjs createRoomWorld with the manifest unit table { n, kind, position, r, hp, maxHp, xp, hostile, bombOnly, protector, air }"
  - phase: 01-05
    provides: "server/sim/roomSim.mjs with no-op farmUnits / unitHit / dropBomb seams, creditKill"
  - phase: 01-07
    provides: "combat.spawnBullet (real bot bullets + SNAP.sh tracers), simEvent routing in server.mjs"
provides:
  - "server/world.mjs: createUnitTable(units) → { unit, canDamage, damageUnit, unitHp, applyDamageLog }; the room world delegates unit(n), canDamage(n, w), damageUnit(n, dmg, w), unitHp(), applyDamageLog(log)"
  - "server/server.mjs: UNIT_HIT for manifest units decided by the table (shared canDamageUnit rule, cap 500, arrival order) and relayed { from, n, dmg, w, hp } to every player incl. the shooter; unlisted ids (quest g5000+) keep the legacy log + relay; the pre-manifest log is applied on upload; WELCOME.unitHp; bot unitHit events relayed from 'b:<name>'; farmKill at hp 0; SNAP.fx"
  - "server/sim/roomSim.mjs: farmUnits / unitHit / dropBomb seams filled; server bombs stepped with stepAceBomb + bombBlast; farmKill(bot, n); takeFx(); MAX_BOMBS, MAX_FX, FX_PER_SNAP; creditKill returns whether it paid"
  - "src/mp/coop.js: setHp(id, weapon, hp) reconciles local unit HP to the server's (relay and WELCOME.unitHp)"
  - "src/mp/bots.js: drawDrops for BOT.fx and SNAP.fx; botStats().dropsDrawn"
affects: [01-09 (multiplayer docs: UNIT_HIT hp, WELCOME.unitHp, SNAP.fx), Phase 2 Pi benchmark (bombs + farm scans per step), Phase 3 CTF / co-op vs bots (shared unit HP)]

actuals:
  tokens: 12970    # chars/4 over git diff 6ef249b..f27f5bf (51895 chars)
  tasks: 2
  commits: 3       # MEASURED: git rev-list --count 6ef249b..HEAD before the docs commit
plan_head_before: 6ef249b321b413fbdc47a48160b6ba428eec6aaf
plan_head_after: f27f5bf0c01940a54388547958b8f6120c9a1199

tech-stack:
  added: []
  patterns:
    - "Server unit table as the HP authority: every client hit and every bot hit goes through damageUnit (the shared canDamageUnit rule with the protector's live hp), and every relay carries the post-hit hp so all copies converge in arrival order"
    - "Client reconciliation by target value: lower → the difference through the remote damage pipeline (labels, fire, death look as usual); higher → only when none of this client's own hits on the unit can still be in flight (OWN_ECHO_MS = 1000)"
    - "The sim emits unitHit events and server.mjs applies them, so bot hits and player hits share one table and one relay path"

key-files:
  created: []
  modified:
    - "C:/Programowanie/VibePilot/server/world.mjs"
    - "C:/Programowanie/VibePilot/server/server.mjs"
    - "C:/Programowanie/VibePilot/server/sim/roomSim.mjs"
    - "C:/Programowanie/VibePilot/src/mp/coop.js"
    - "C:/Programowanie/VibePilot/src/mp/bots.js"
    - "C:/Programowanie/VibePilot/tests/mp-server.mjs"
    - "C:/Programowanie/VibePilot/tests/mp-sim.mjs"
    - "C:/Programowanie/VibePilot/tests/mp-browser.mjs"

key-decisions:
  - "Table authority applies in every room with enemies (tdm, pvp, coop) once its World Manifest is in, and covers air units too (a0…); bots farm ground units only (A5)"
  - "A bot's gun round at a unit is a real server bullet (so every browser sees the tracer) and its hit on the unit is single-player's roll (0.3 + 0.5 × skill), not the bullet's flight, as rival.js does"
  - "applyDamageLog runs passes until nothing more applies, so a protected unit's logged damage counts once its protector's logged damage has destroyed the protector, whatever the log order; never-applicable entries are dropped; the table's ids then leave room.units"
  - "WELCOME keeps `units` for ids the manifest doesn't list (quest spawns) next to `unitHp`, so a late joiner still replays quest-unit damage"
  - "A client takes a server hp above its own only when it has no hit of its own on that unit from the last 1000 ms, which avoids flicker while its own hits are still on their way to the server"
  - "SNAP.fx carries at most FX_PER_SNAP = 8 drops per tick (as BOT.fx did); the rest wait for the next tick instead of being dropped; at most MAX_BOMBS = 40 falling per room"

patterns-established:
  - "Headless tests put createUnitTable on a stand-in world and play server.mjs in onEvent (damageUnit, then farmKill at 0)"

requirements-completed: [BOT-08]

coverage:
  - id: D1
    description: "The server's table owns manifest unit HP: the shared rule (protector, bombOnly, dead) and the 500 cap, arrival order, hp relayed to everyone incl. the shooter; exactly 0 destroys and later hits are dropped"
    requirement: BOT-08
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#unitHpAuthority, #unitDiesAtZero"
        status: pass
    human_judgment: false
  - id: D2
    description: "Pre-manifest damage is logged and applied when the manifest arrives; unlisted ids (quest g5000+) keep the legacy relay; late joiners get WELCOME.unitHp"
    requirement: BOT-08
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#logAppliedOnReady, #questUnitLegacy, #lateJoinerUnitHp, #unitHitRelayed, #lateJoinerGetsDamageLog"
        status: pass
    human_judgment: false
  - id: D3
    description: "Server bots farm the hostile ground units with guns, bombs and napalm through the shared brain; guns never hurt bombOnly units, protected units are immune while the protector lives, friendly and air units are left alone; drops are queued for SNAP.fx"
    requirement: BOT-08
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#botsFarmUnits"
        status: pass
    human_judgment: false
  - id: D4
    description: "A bot's unit hit is applied by the server and relayed as UNIT_HIT from 'b:<name>' with hp to every player; the bot whose hit destroys a unit gets its XP × RIVAL.farmXp"
    requirement: BOT-08
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#farmXp"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#botUnitHitRelayed"
        status: pass
    human_judgment: false
  - id: D5
    description: "A browser takes the server's hp for a unit a server bot hit, and draws the bot's bomb from SNAP.fx"
    requirement: BOT-08
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#tdmBotFarmSeen"
        status: pass
    human_judgment: false
  - id: D6
    description: "Phase gate: multiplayer lint, test:sim, test:mp, test:mp-browser, test:browser; master lint, test:sim, test:browser (aceTrace exact); branch-rule audit empty"
    requirement: BOT-08
    verification:
      - kind: command
        ref: "npm run lint && npm run test:sim && npm run test:mp && npm run test:mp-browser && npm run test:browser (multiplayer)"
        status: pass
      - kind: command
        ref: "npm --prefix C:/Programowanie/VibePilot-master run lint && run test:sim && run test:browser"
        status: pass
      - kind: command
        ref: "git log --no-merges --format= --name-only da3b795..HEAD ^master -- src/sim src/entities src/world src/combat tests/browser-probes.mjs tests/sim-headless.mjs (empty)"
        status: pass
    human_judgment: false
  - id: D7
    description: "In the live game, bots bombing and strafing the enemy base looks right (falling bombs, napalm, tracers) and unit damage looks the same on every screen"
    requirement: BOT-08
    human_judgment: true
    rationale: "Visual judgement: npm run mp-server, open /?mp=tdm&room=look in two browsers, stay away from the bots and watch them work over a base; compare a unit's HP label on both screens"

duration: 31min
completed: 2026-10-03
status: complete
---

# Phase 1 Plan 08: The server owns base-unit HP, bots farm again, phase gate (multiplayer) Summary

**Once a room's World Manifest is in, the server's unit table decides every hit on an enemy-base unit. It applies the shared protector / bombOnly / dead rule and the 500 cap, then relays the unit's new hp to every player, the shooter included, and every client sets its copy to that value. The server's TDM bots farm those bases again: they strafe with real tracers, bomb and napalm on the server, and every browser sees the drops through SNAP.fx. A bot that destroys a unit is paid its XP. Both branches pass the phase gate, and the branch rule held for the whole phase.**

## Performance

- **Duration:** about 31 min (start 2026-10-02T22:48:09Z, code done 23:19Z), including two mp-browser runs, two test:browser runs (one per branch) and the gate
- **Tasks:** 2. Task 1 was a tracer. Task 2 used TDD: RED, then GREEN, then the phase gate.
- **Files modified:** 8 (0 created)

## Accomplishments

- **`server/world.mjs`:**
  - `createUnitTable(units)` is exported. `damageUnit` uses `canDamageUnit` from `src/sim/combatRules.js` with the protector's live hp, so the client and the server judge hits by the same rule.
  - `unitHp()` lists only the damaged units.
  - `applyDamageLog(log)` runs in passes, so the order of the log does not change the result.
  - The room world delegates all of these to its table.
- **`server/server.mjs`:**
  - **Manifest units:** a UNIT_HIT goes through `damageUnit`. A dropped hit is not relayed. Otherwise every player gets `{ from, n, dmg, w, hp }`.
  - **Other ids (quest spawns):** these keep the old log and relay.
  - **Pre-manifest damage:** the log is applied on upload, and the table's ids then leave `room.units`.
  - **WELCOME:** carries `unitHp`.
  - **Bot hits:** `unitHit` events are applied and relayed from `'b:<name>'`, and `farmKill` runs at hp 0.
  - **SNAP:** carries `fx` (from `takeFx()`).
- **`server/sim/roomSim.mjs`:**
  - The `farmUnits`, `unitHit` and `dropBomb` seams are filled.
  - Server bombs and napalm fall with `stepAceBomb` and burst with `bombBlast` (shared `src/sim/ace.js`).
  - `farmKill` pays the unit's XP × RIVAL.farmXp.
  - `takeFx()` hands out up to 8 drops per SNAP.
- **`src/mp/coop.js`:** `setHp` sets each unit to the server's hp from relays and WELCOME.unitHp. Lower values go through the remote damage pipeline, so labels, fire and kills look normal. Higher values are taken only when none of this client's own hits can still be in flight.
- **`src/mp/bots.js`:** SNAP.fx drops are drawn the same way as BOT.fx drops (`drawDrops`), and `botStats().dropsDrawn` counts them.
- **Test results (final tree):**
  - Lint is clean.
  - `npm run test:mp`: exit 0, including unitHpAuthority, unitDiesAtZero, lateJoinerUnitHp, logAppliedOnReady, questUnitLegacy, botUnitHitRelayed, botsFarmUnits and farmXp. The older unitHitRelayed and lateJoinerGetsDamageLog still pass.
  - `npm run test:mp-browser`: exit 0, with the new tdmBotFarmSeen.
  - `npm run test:sim` and `npm run test:browser`: exit 0.

## Measured farming (botsFarmUnits, seed 21: 3 bots, 60 s, a base by the flag, one far human)

| | value |
|---|---|
| hits applied | 12 (bullet, bomb, napalm) |
| units destroyed | g0 (tank 120 HP), g4 (truck 80 HP) |
| hangar (bombOnly) | 400 → 336, bombs only, 0 gun hits emitted |
| turret under its 100 000 HP bunker | untouched |
| friendly house, helicopter | never hit |
| drops queued for SNAP.fx | 12, taken in batches of 8 + 4 |

## Phase gate (last code commit of the phase)

| Branch | Suite | Result |
|---|---|---|
| multiplayer | lint, test:sim, test:mp, test:mp-browser, test:browser | all exit 0 |
| master (`C:/Programowanie/VibePilot-master`, read-only) | lint, test:sim, test:browser | all exit 0. aceTrace PASS (181 samples per tier, exact). The worktree stays clean. |
| multiplayer | `git log --no-merges --format= --name-only da3b795..HEAD ^master -- src/sim src/entities src/world src/combat tests/browser-probes.mjs tests/sim-headless.mjs` | empty (checked before and after the last commit) |

## Task Commits

1. **Task 1: Unit HP authority end to end (tracer)**, `246687a`.
   - Tracer gate: lint, test:mp and test:mp-browser passed on the committed code before expanding.
2. **Task 2: Bots farm the enemy bases (TDD) + phase gate**:
   - RED `4f7a6bd`: the mp-sim tests failed to load on the missing `createUnitTable` export, and botUnitHitRelayed failed.
   - GREEN `f27f5bf`: `feat(mp): server-owned base-unit HP and bot farming (BOT-08)`. This is the commit message the plan asked for.

**Plan metadata:** the docs commit on `multiplayer` (docs(01-08)).

## Files Created/Modified

- `server/world.mjs`: `createUnitTable`, plus the delegating unit(n), canDamage, damageUnit, unitHp and applyDamageLog
- `server/server.mjs`: UNIT_HIT table authority, WELCOME.unitHp, the log applied on upload, bot unitHit relay, farmKill, SNAP.fx
- `server/sim/roomSim.mjs`: farming seams, server bombs, farmKill, takeFx, `creditKill` now returns a boolean
- `src/mp/coop.js`: hp reconciliation (setHp, OWN_ECHO_MS)
- `src/mp/bots.js`: drawDrops for BOT.fx and SNAP.fx, dropsDrawn
- `tests/mp-server.mjs`: unitHpAuthority, unitDiesAtZero, lateJoinerUnitHp, logAppliedOnReady, questUnitLegacy, botUnitHitRelayed
- `tests/mp-sim.mjs`: farmRoom fixture, botsFarmUnits, farmXp
- `tests/mp-browser.mjs`: tdmBotFarmSeen

## Decisions Made

See `key-decisions` in the frontmatter. In short:
- The table covers every room with enemies, air units included. Bots farm only ground units.
- A gun round at a unit is a real tracer, but whether it hits uses the single-player roll.
- The pre-manifest log is applied in passes, in any order.
- WELCOME keeps `units` for quest ids.
- A client takes a higher server hp only after a 1 s quiet window following its own hits.
- SNAP.fx sends at most 8 drops per tick, and the rest wait for the next tick.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Test fixture placed the enemy base 54 units above the ground**
- **Found during:** Task 2 GREEN. The first farmXp run found no kill in 60 s, and bombs never hit.
- **Issue:** `groundLevel` is -50, so units at y = 4 floated over the sea surface (-49.5). The bombs burst at the surface, out of reach, and the release aim (which predicts the fall to the target's y) landed them about 55 units off.
- **Fix:** farmRoom puts each unit on `max(heightAt, waterLevel)`, as real manifests do (`groundUnitWorldPos`). This was found with a scratch probe of the burst points.
- **Files modified:** tests/mp-sim.mjs
- **Commit:** f27f5bf

**2. [Rule 2 - Correctness] Quest-unit damage would have been lost for late joiners**
- **Issue:** The plan says WELCOME carries `unitHp` "else today's units log". Taken literally, a ready room would stop sending the legacy log, even though quest spawns (g5000+) are still logged there.
- **Fix:** WELCOME always sends `units`. After upload that log holds only ids the manifest doesn't list, because the table's ids are deleted from it, and `unitHp` is sent alongside. questUnitLegacy checks it.
- **Commit:** 246687a

**3. [Rule 2 - Correctness] Shooter flicker on its own echoes**
- **Issue:** Setting the local hp to every relayed value would briefly raise a unit's HP mid-burst. Each echo carries the hp after that hit only, not after the hits the shooter has sent since.
- **Fix:** A higher server hp is taken only when this client sent no hit on that unit in the last OWN_ECHO_MS (1000 ms). Lower values are always taken. Values within 0.01 are no-ops, which covers the normal echo.
- **Commit:** 246687a

**4. [Acceptance alignment] `takeFx()` owns the per-SNAP cap**
- **Issue:** The acceptance grep looks for a literal `takeFx()` in server.mjs. My first version passed `takeFx(8)`.
- **Fix:** `takeFx()` now takes up to `FX_PER_SNAP = 8` by default, and the rest wait for the next tick. The RED-commit test was changed to drain in batches and to check every batch is ≤ 8.
- **Commit:** f27f5bf

**5. [Plan additions]**
- **`createUnitTable` export:** gives headless tests the real rule. The room world delegates to it.
- **`world.unit(n)` and `world.canDamage(n, w)`:** the RoomWorld contract now includes them.
- **`creditKill` return value:** it returns whether it paid, so `farmKill` reports the XP actually paid.
- **New browser check and counter:** the mp-browser check tdmBotFarmSeen, and `botStats().dropsDrawn`.
- **Real tracers for farm gun rounds:** a bot's gun round at a unit also spawns a real server bullet, for SNAP.sh tracers.
- **`name` on the unitHit event:** a bomb from a bot that has since left still relays under its name.

---

**Total deviations:** 5 (1 test-fixture bug, 2 correctness gaps fixed, 1 acceptance alignment, 1 set of additions)
**Impact on plan:** None on scope. Every planned artifact, check and acceptance criterion holds. `src/sim`, `src/entities`, `src/world` and `src/combat` are untouched on multiplayer (the audit is empty).

## Issues Encountered

- **Farming is slow, as in single-player.** Three bots landed 12 hits in 60 s. Bombs miss by 5-15 units horizontally, which is within RIVAL.bombAim plus the blast radius. In the browser TDM room, no bot drops had been drawn by the time tdmBotFarmSeen ran (drops0 = 0), because the bots were busy fighting. The check therefore drives the seams directly.
- **Air units stay host-driven.** In pvp and coop rooms, `a<i>` HP is now table-owned, but their positions are still host-driven. The phoenix's `cheatDeath` is not a manifest unit (bosses spawn later), so it is unaffected.
- **Possible divergence after a dropped hit.** A shooter whose local rules let a unit die when the server dropped the hit (a living protector on the server, say) keeps it dead locally, because a dead copy can't be revived. Every other client keeps it alive. This needs a cheat or a desync and is rare. It is noted for Phase 3 co-op tuning.
- Git warns that LF becomes CRLF on touched files, as in earlier plans.

## Known Stubs

None. The Plan 05 seams (`farmUnits`, `unitHit`, `dropBomb`) are now filled.

## Threat Flags

None beyond the plan's threat model:
- **T-01-27:** the shared rule and the cap on the server (unitHpAuthority, unitDiesAtZero).
- **T-01-28:** UNIT_ID regex as before; unlisted ids use the bounded legacy log (questUnitLegacy).
- **T-01-29 (accepted):** farming uses the brain's own paths, bombs are capped at 40 per room and SNAP.fx at 8 per tick.
- **T-01-SC:** no packages were added.

## User Setup Required

None. Commits are local only, and nothing was pushed.

## Next Phase Readiness

- **Plan 01-09 (docs):** should document UNIT_HIT `hp` (relayed to everyone, the shooter too), WELCOME `unitHp` (with `units` now holding only non-manifest ids), SNAP `fx`, and bot relays `from: 'b:<name>'`.
- **Phase 2 benchmark:** the sim now also scans farm entries every 60 frames per bot and steps up to 40 falling bombs.
- **Human check still open:** coverage D7, the look of farming and matching unit HP across screens.

---
*Phase: 01-server-run-bots-in-tdm*
*Completed: 2026-10-03*

## Self-Check: PASSED
