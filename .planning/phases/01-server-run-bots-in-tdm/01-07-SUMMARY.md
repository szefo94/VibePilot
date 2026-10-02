---
phase: 01-server-run-bots-in-tdm
plan: 07
subsystem: server-sim
tags: [server-bots, bot-fire, lag-fairness, hit-window, missiles, flares, tracers, kill-credit, tdm, multiplayer]

requires:
  - phase: 01-05
    provides: "server/sim/roomSim.mjs createRoomSim with the fireGun / launchMissile / incoming seams, BOT_XP, creditKill, downBot"
  - phase: 01-06
    provides: "server.mjs serverBots rooms (room.sim, SNAP.bots, simEvent, DOWN), src/mp/bots.js view-only TDM bots on the server clock, debugRoom-driven tests"
provides:
  - "server/sim/combat.mjs: createCombat({ rng, onEvent, hitBot, enemyDamage, windowMs, playerHitR }) → bullets, ghosts, spawnBullet, spawnMissile, missiles, playerMissile, incoming, decoy, step, lastHitBy, takeShots, recordHit, poseAt; poseAt(history, t, out), poseEntry(t, p, q, speed); BOT_HIT_WINDOW_MS, PLAYER_HIT_R, BOT_BULLET_HIT_R, LAST_HIT_MS, POSE_EXTRAPOLATE_MS, POSE_RING, GHOSTS_PER_PLAYER"
  - "server/sim/roomSim.mjs: fireGun / launchMissile / incoming / decoy seams filled; humans keep a stamped pose ring with graceUntil / flareUntil (updateHuman { t, spawn, graceUntil, flareUntil }); sim.combat, sim.takeShots(), sim.playerMissile(shooterId, p, d, botId, now)"
  - "server/server.mjs: BOT_FIRE from the sim to the victim only; SNAP.sh (on the SNAP clock) and SNAP.m; DOWN credited from combat.lastHitBy (client hint ignored); bot-vs-bot BOT_DOWN with byBot and team score; flare budget (c.flareUntil); FIRE tb → ghosts"
  - "src/mp/bots.js: SNAP.sh tracers and SNAP.m missiles drawn at serverNow() − 100; no firing-flag tracers for server bots; botStats() tracers / shotsDrawn / firing"
  - "src/mp/index.js: FIRE missile carries tb when the lock is on a server bot"
affects: [01-08, 01-09, Phase 2 Pi benchmark (bullet + missile sim cost), Phase 3 match lifecycle (bots now score kills)]

actuals:
  tokens: 21700    # chars/4 over git diff c0a3a67..7f92493 (86754 chars)
  tasks: 3
  commits: 4       # MEASURED: git rev-list --count c0a3a67..HEAD before the docs commit
plan_head_before: c0a3a6790297e6cf6c05e23f56ab2d8a0e1ec710
plan_head_after: 7f92493e54f725e77c971632a2e0d824ebedd835

tech-stack:
  added: []
  patterns:
    - "Target-favouring two-sample hit test: a bot's bullet (or missile fuse) counts on a player only when this step's swept segment is within the radius of poseAt(now) AND poseAt(now − 100 ms) over the player's server-stamped pose ring"
    - "Pose ring per human: interpolated between accepted STATE reports, carried along the reported velocity for ≤ 150 ms past the newest, null otherwise (a miss)"
    - "Shots on two clocks: the sim stamps shots with performance.now(); server.mjs shifts them to Date.now() when it builds SNAP, so clients launch tracers on the same serverNow() − 100 clock as the bots"
    - "Player missile ghosts: coarse server copies of a player's missiles locked on a bot, fed to the shared brain through world.incoming; they never deal damage"

key-files:
  created:
    - "C:/Programowanie/VibePilot/server/sim/combat.mjs"
  modified:
    - "C:/Programowanie/VibePilot/server/sim/roomSim.mjs"
    - "C:/Programowanie/VibePilot/server/server.mjs"
    - "C:/Programowanie/VibePilot/src/mp/bots.js"
    - "C:/Programowanie/VibePilot/src/mp/index.js"
    - "C:/Programowanie/VibePilot/tests/mp-sim.mjs"
    - "C:/Programowanie/VibePilot/tests/mp-server.mjs"
    - "C:/Programowanie/VibePilot/tests/mp-browser.mjs"

key-decisions:
  - "BOT_HIT_WINDOW_MS = 100 and PLAYER_HIT_R = 5.3 (single-player parity) are kept, not tuned. Measured over 72 chases (24 start geometries × target speeds 0.45 / 0.6 / 0.8), a medium bot's gun hit fraction is 0.040 with the window and 0.094 with one sample: ratio 0.43, above the one-third floor"
  - "Bot bullets keep the single-player aim exactly (aimEnemyBullet after the brain's lead), so they over-lead a straight flyer the way single-player aces do: from straight behind and 23 below, every round passes about 6.6 units under the target. A single fixed geometry is therefore all edge hits (16 → 1 with the window); the measurement uses varied start geometries"
  - "Poses past the newest report are carried along the reported velocity for up to POSE_EXTRAPOLATE_MS = 150 ms (the sim steps are stamped up to the tick time, after the last STATE); older than that, the player is unknown and can't be hit"
  - "DOWN in serverBots rooms: the server's last bot hit (≤ 10 s) decides and the client's bot / byTeam hint is ignored, except that a PvP HIT the server relayed to that player later than the bot's hit keeps the kill with that player. The bot is paid PVP_KILL_XP"
  - "Flare budget: FLARE_MAX_AMMO + 1 = 3 flares per FLARE_RELOAD_TIME (15 s) sliding window; each burns FLARE_DURATION (3 s) and also deflects bot bullets, as single-player flares do"
  - "A missile fuse on a player that is not confirmed across the window bursts harmlessly (plan rule). Chasing missiles confirm: all 68 fuses on straight flyers at 0.6 / 0.8 hit (probe, 8 seeds × 2 tiers)"
  - "Ghosts: GHOSTS_PER_PLAYER = 4 live (two pairs), 40 per room; at most 2 per FIRE with origins within 60 of the shooter; gone on life end, reaching the bot (8), passing it (within 60 with the bot behind the ghost) or the bot's flares within RIVAL.mslFlareRange"

patterns-established:
  - "Measurement knobs on the sim (createRoomSim hitWindowMs / playerHitR) so tests can compare the windowed and single-sample hit rate with the same code"
  - "Browser TDM checks wait for the player's own kill (stats p<id>.k), not the team score, because server bots now score against each other"

requirements-completed: [BOT-03]

coverage:
  - id: D1
    description: "Bot gunfire is simulated on the server with the single-player aim; bullets hit players only across the 100 ms window, never through flares, spawn grace or on the bot's team, and hit enemy bots"
    requirement: BOT-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#botBulletsHitSteadyTarget, #windowFavoursTarget, #flaresBlockBullets, #graceBlocksBullets, #teammateNotHit, #botVsBotKill, #hitFraction"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every shot is queued once for SNAP.sh with its server time; browsers draw those tracers (not the firing flag)"
    requirement: BOT-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#shotsRecorded"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#tdmBotTracersFromServer"
        status: pass
    human_judgment: false
  - id: D3
    description: "BOT_FIRE goes to the victim only; DOWN is credited from the server's last-hit record (≤ 10 s), the bot's team scores and the bot gains XP"
    requirement: BOT-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#lastHitByWindow"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#botFireToVictimOnly, #downAttributedFromLastHit"
        status: pass
    human_judgment: false
  - id: D4
    description: "Bot missiles home on the server, are decoyed by the player's budgeted flares there, and ride in SNAP.m"
    requirement: BOT-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#botMissilesHome"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#flareRateLimited, #snapCarriesMissiles"
        status: pass
    human_judgment: false
  - id: D5
    description: "Players' missiles locked on a bot become server ghosts the bot's brain reacts to (flares, break); ghosts expire and never damage"
    requirement: BOT-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#botReactsToMissile, #ghostExpires"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#fireTbMakesGhosts"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#tdmMissileGhostOnServer"
        status: pass
    human_judgment: false
  - id: D6
    description: "Tracers, missile model and smoke trail look right in the live game, and bot fire feels fair (not toothless, not unfair) to a real player"
    requirement: BOT-03
    human_judgment: true
    rationale: "Visual and feel judgement: npm run mp-server, open /?mp=tdm&room=look, fly in front of a bot, watch its tracers and missiles, try flares and a break turn"

duration: 36min
completed: 2026-10-03
status: complete
---

# Phase 1 Plan 07: Bots fire for real on the server (multiplayer) Summary

**TDM bots now shoot with real server-side weapons. Their bullets use the single-player aim and are flown and checked by the server. A bullet hits a player only if it is within 5.3 units of where that player reported being now and also 100 ms earlier. Missiles home on the server, and a player's flares decoy them there, within a flare budget. Every browser draws the actual server bullets and missiles on the server clock. A player's death is credited to the bot from the server's own record. Bots also see missiles that players fire at them, and pop flares or break turn as single-player aces do.**

## Performance

- **Duration:** about 36 min (start 2026-10-02T22:06:38Z, code done 22:42Z), plus three test:mp-browser runs and one test:browser run
- **Tasks:** 3 (Task 3 as TDD: RED, then GREEN)
- **Files modified:** 8 (1 created, 7 modified)

## Accomplishments

- **`server/sim/combat.mjs` (new):**
  - Bot bullets: `aimEnemyBullet` at the brain's aim point, speed `RIVAL.bulletSpeed` + the bot's own speed, life `enemyBulletLife`.
  - Swept segment tests against each player's pose ring at now and now − 100 ms (D-06). Spawn grace lets bullets fly through, burning flares spend them, and teammates are never hit.
  - Bot-vs-bot hits use a sphere of `RIVAL.collisionRadius + 2.8` (D-08).
  - Kill credit: `lastHitBy` keeps each player's last bot hit for 10 s.
  - The `takeShots()` queue feeds SNAP.sh (D-15).
  - Bot missiles fly with `stepAceMissile` and the shared decoy rule (D-07). A fuse on a player must also hold across the window.
  - Player missile ghosts (D-14).
- **`roomSim`:** all four seams are filled (`fireGun`, `launchMissile`, `incoming`, `decoy`). A bot downed by another bot is credited to the shooter, which gets BOT_XP × the victim's level (D-11). Each human keeps a stamped pose ring plus `graceUntil` and `flareUntil`.
- **`server.mjs`:**
  - BOT_FIRE goes only to the player who was hit.
  - SNAP.sh is converted to the SNAP clock, and SNAP carries `m`.
  - DOWN is credited from `lastHitBy`, and the client's hint is ignored.
  - Bot-vs-bot BOT_DOWN carries `byBot` and the team score.
  - The flare budget is enforced, and FIRE `tb` creates ghosts.
- **Client:**
  - SNAP.sh tracers and SNAP.m missiles (ace missile model, smoke trail, inbound warning) are drawn at `serverNow() − 100`.
  - Tracers no longer come from the firing flag.
  - FIRE missile carries `tb`.
- **Test results (final tree):**
  - Lint is clean.
  - `npm run test:mp`: 121 PASS (92 mp-server + 29 mp-sim), exit 0.
  - `npm run test:mp-browser`: exit 0, including the new tdmBotTracersFromServer and tdmMissileGhostOnServer.
  - `npm run test:browser` (single-player): 38 PASS, exit 0, with the golden aceTrace passing.

## Measured hit fractions (RESEARCH Pitfall 6, BACKLOG rule 4)

The measurements are gun hits per round fired by one medium bot chasing a straight-flying player for 30 s. They come from the `hitFraction` check in tests/mp-sim.mjs, over 24 start geometries × 3 target speeds:

| | hits / rounds | fraction |
|---|---|---|
| 100 ms window (BOT_HIT_WINDOW_MS) | 248 / 6161 | **0.040** |
| single sample (window 0) | 581 / 6161 | **0.094** |
| ratio | | **0.43** (floor: 0.33) |

Per target speed, the window keeps 0.38 of the hits at 0.6, 0.59 at 0.8 and 0.41 at 0.45. **No tuning was needed**, so the constants stay at 100 ms and 5.3.

The diagnostic numbers below explain why the measurement uses varied start geometries:
- **One fixed geometry gives misleading results.** With a single start (the bot 150 straight behind), the bot settles 23 below and 130 behind. There, the single-player double lead makes every round miss by about 6.6 units, so every hit is at the very edge of the radius: 16 hits with one sample, 1 with the window.
- **Raising the radius is not the fix.** To pass in that geometry, the radius would have to grow to about 6.2, which gives roughly 5× single-player's hit rate.

## Task Commits

1. **Task 1: Bot gunfire end to end (tracer)**, `4797e79`. Tracer gate: lint and test:mp (113 PASS) passed again on the committed tree. test:mp-browser passed on the same code just before the commit (only header comments changed after that run).
2. **Task 2: Bot missiles, player flares, SNAP.m, kill credit over the wire**, `8f51b1c`.
3. **Task 3: Player missile ghosts (TDD)**:
   - RED `9ab3d66`: the test file failed to load on the missing `GHOSTS_PER_PLAYER` export.
   - GREEN `7f92493`: botReactsToMissile and ghostExpires pass.

**Plan metadata:** the docs commit on `multiplayer` (docs(01-07)).

## Files Created/Modified

- `server/sim/combat.mjs` (new): bot bullets, missiles, pose window, last-hit record, shot queue, player missile ghosts
- `server/sim/roomSim.mjs`: seams filled, human pose ring, bot-vs-bot credit, `playerMissile`, measurement knobs
- `server/server.mjs`: BOT_FIRE, SNAP.sh/m, DOWN credit, bot-vs-bot BOT_DOWN, flare budget, FIRE tb, PvP HIT record
- `src/mp/bots.js`: server tracers and missiles on the server clock; no firing-flag tracers; botStats fields
- `src/mp/index.js`: FIRE `tb`
- `tests/mp-sim.mjs`: botBulletsHitSteadyTarget, windowFavoursTarget, flaresBlockBullets, graceBlocksBullets, teammateNotHit, botVsBotKill, shotsRecorded, lastHitByWindow, hitFraction, botMissilesHome, botReactsToMissile, ghostExpires
- `tests/mp-server.mjs`: botFireToVictimOnly, downAttributedFromLastHit, snapCarriesMissiles, fireTbMakesGhosts, flareRateLimited
- `tests/mp-browser.mjs`: tdmBotTracersFromServer, tdmMissileGhostOnServer; three TDM checks made robust to bot-vs-bot scoring

## Decisions Made

See `key-decisions` in the frontmatter. In short:
- The window and radius are untuned (measured above).
- The pose extrapolation limit is 150 ms.
- PvP kills keep priority when the relayed hit is later.
- The flare budget is 3 per 15 s.
- The ghost caps are 4 per player and 40 per room.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A human's pose "now" would almost always be past its last report**
- **Found during:** Task 1 design
- **Issue:** Sim steps are stamped evenly up to the tick time, after the last accepted STATE. With "outside the ring → miss", poseAt(now) would be null on nearly every step, and bots could never hit.
- **Fix:** poseAt carries the newest report along its reported velocity (nose × speed, stored with each ring entry by `poseEntry`) for up to 150 ms. After that the player is unknown and can't be hit.
- **Commit:** 4797e79

**2. [Rule 1 - Bug] Shot times were on the wrong clock for the browser**
- **Issue:** The sim clock is `performance.now()`, but clients use the SNAP's `Date.now()` time for `serverNow()`.
- **Fix:** server.mjs shifts every SNAP.sh time by `now − performance.now()` when it builds the SNAP.
- **Commit:** 4797e79

**3. [Rule 2 - Correctness] A server-recorded bot hit must not steal a player's PvP kill**
- **Issue:** The plan says to credit the bot from `lastHitBy` and ignore the client's hint. Taken literally, a player shot down by an enemy player within 10 s of a bot hit would hand that kill to the bot.
- **Fix:** The server now records each PvP HIT it relays (`target.lastPvpHit`). When the claimed killer's relayed hit is later than the bot's hit, the kill stays with that player. In every other case the bot record wins, and the client's bot / byTeam hint is ignored.
- **Commit:** 4797e79

**4. [Rule 1 - Test robustness] Browser TDM checks assumed only players score**
- **Found during:** Task 2's test:mp-browser run. tdmBotKillScores failed with shotId null, because bots had already scored [0, 2] and the loop never ran. Task 1's run had passed only because no bot kill had happened yet.
- **Fix:** tdmBotKillScores, tdmRamDownsBot and botsSurviveHostLeave now wait for and check the player's own kill count, not the team score.
- **Commit:** 8f51b1c

**5. [Test design] Hit fraction measured over varied start geometries**
- **Issue:** A single scripted chase is dominated by the single-player over-lead (all edge hits, see above), so its window ratio (1/16) says nothing about the window itself.
- **Fix:** `chase()` draws the bot's start (150-300 behind, ±60 vertical, ±100 lateral) from the seed. hitFraction sums 72 chases. The numbers from the single fixed geometry are kept above.

**6. [Plan additions]**
- **Checks:** botMissilesHome (mp-sim), fireTbMakesGhosts (mp-server), tdmBotTracersFromServer and tdmMissileGhostOnServer (mp-browser).
- **Measurement options:** `createRoomSim({ hitWindowMs, playerHitR })`.
- **`botStats()` fields:** `tracers`, `shotsDrawn` and `firing`.
- **Combat options and exports:** `createCombat({ enemyDamage })`, `poseEntry` and `POSE_EXTRAPOLATE_MS`.
- **`onFlares` is not used for the bot's flare time:** the shared `popFlares` already sets `ace.wpn.flareTimer`, which the SNAP flares bit, the decoy rule and ghost removal all read.

---

**Total deviations:** 6 (2 bugs and 1 correctness gap fixed, 1 test robustness fix, 1 measurement design, 1 set of additions)
**Impact on plan:** None on scope. Every planned artifact, export, check and acceptance criterion holds. `src/sim`, `src/entities`, `src/world` and `src/combat` are untouched (the boundary diff is empty).

## Issues Encountered

- **Bot dogfights often end in mid-air collisions.** In 1v1 duels (botVsBotKill), 4 of 6 seeds ended that way before either bot was shot down, so the check starts a hard bot behind an easy one with 15 HP each. This is the same head-on/chase tangling that 01-06 noted. It belongs to the airframe collision and the brain, not to this plan.
- **Bot kills now move the team score.** In the browser TDM room, the score reached [0, 3] within the test. A long-running room can now reach the 25-kill limit on bot kills alone. That is the intended TDM behaviour, but Phase 3's match tuning should know about it.
- **browserLikeBand is drifting.** Its shot ratio moved from 0.91 to 1.25 once bots started killing each other (matches are more chaotic). It is still within its ±30 % band, but it is now closer to the edge.
- **Pin guard false alarm.** One pin-guard call failed (FATAL "not a git repository") because I ran it from the scratchpad folder instead of the repo. No write had happened. It passed when run from the repo root, and every edit and commit ran from there.
- Git warns that LF becomes CRLF on touched files, as in earlier plans.

## Known Stubs

None. The `farmUnits`, `unitHit` and `dropBomb` seams stay no-ops for Plan 08, as planned.

## Threat Flags

None beyond the plan's threat model:
- **T-01-22:** the flare budget (flareRateLimited).
- **T-01-23:** DOWN is credited from `lastHitBy` (downAttributedFromLastHit).
- **T-01-24 (accepted):** the window favours the target.
- **T-01-25:** at most 2 ghosts per FIRE, 4 live per player and 40 per room (ghostExpires `capped`).
- **T-01-26 (accepted):** SNAP.sh is visible to every client.
- **T-01-SC:** no packages were added.

## User Setup Required

None. Commits are local only, and nothing was pushed.

## Next Phase Readiness

- **Plan 08** (enemy units) can fill `farmUnits` / `unitHit` / `dropBomb`. Bots already shoot through `fireGun`; a unit target has `T.unit` set, and combat.spawnBullet does not handle units yet.
- **Phase 2 benchmark:** bullet and missile simulation now runs every step. The cost per step is about (bullets × (humans + bots)) segment tests plus missiles and ghosts.
- **Human check still open:** the tracer and missile look, and whether bot fire feels fair, in the live game (coverage D6).

---
*Phase: 01-server-run-bots-in-tdm*
*Completed: 2026-10-03*

## Self-Check: PASSED
