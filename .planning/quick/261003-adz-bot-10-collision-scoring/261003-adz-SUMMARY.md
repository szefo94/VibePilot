---
phase: quick-261003-adz-bot-10-collision-scoring
plan: 01
subsystem: multiplayer
tags: [tdm, scoring, collisions, server-bots, websocket, BOT-10]

requires:
  - phase: 01-server-run-bots-in-tdm
    provides: server-run TDM bots (roomSim), server kill credit, WR-02 / WR-04 / WR-09 rules
provides:
  - scoreDeath (BOT-10 team-score rule) in server/server.mjs
  - collision-aware botDown events (col) and banked bot kill XP (owedXp) in server/sim/roomSim.mjs
  - server-checked player-vs-player ram (HIT ram -> ramPlayer)
  - browser ram claims, server-originated DOWN of a flying page, COLLISION_MARK feed lines
affects: [tdm scoring, match end, kill feed, MULTIPLAYER.md, future CTF / co-op-vs-bots scoring]

actuals:
  tokens: 21352    # chars/4 over the realized diff (85408 chars)
  tasks: 3
  commits: 3
plan_head_before: 5fa1124b12428db9b09555b546bb034569999bf1
plan_head_after: cea2d437e40f64ec785adf3d5742b4e41be5048b

tech-stack:
  added: []
  patterns:
    - "Server-internal collision argument: downPlayer(c, m, collision) — credit only from server-checked paths, never from a client message"
    - "Banked XP for downed bots (creditKill { bank: true } -> owedXp, paid by respawnBot, cleared by restartBot)"
    - "Score assertions as deltas from a snapshot taken right before the scored action (free-flying bots now score crashes)"

key-files:
  created: []
  modified:
    - server/server.mjs
    - server/sim/roomSim.mjs
    - src/mp/bots.js
    - src/mp/index.js
    - src/mp/remotePlanes.js
    - src/net/protocol.js
    - tests/mp-server.mjs
    - tests/mp-sim.mjs
    - tests/mp-browser.mjs
    - MULTIPLAYER.md

key-decisions:
  - "Collision facts come from the sim/server (botDown col, ramPlayer); credit is decided only in server.mjs, and a client's own DOWN can never carry col"
  - "Pair order: the rammed plane is scored first, so a ram can end a match and the rammer's death then does not score"
  - "Downed bots bank their collision kill XP (owedXp) and are paid at respawn; a fresh match clears it"
  - "PROTOCOL_VERSION stays 12: DOWN/BOT_DOWN col and HIT ram are optional additive fields"
  - "A server DOWN naming a still-flying page calls playerDown() (not triggerGameOver), so an ?invulnerable page cannot stay airborne while the server holds it dead"

patterns-established:
  - "scoreDeath(room, victimKey, victimTeam, killerKey, byTeam) is the single TDM scoring entry for players and server bots"

requirements-completed: [BOT-10]

coverage:
  - id: D1
    description: "Player rams an enemy server bot: both down, each a kill and a death, each team +1, the bot's kill XP banked and paid at respawn, the rammer's feed shows the collision"
    requirement: BOT-10
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#botRamDowns"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#tdmRamDownsBot"
        status: pass
    human_judgment: false
  - id: D2
    description: "A death with no enemy credit (no server record, crash, teammate mid-air) gives the other team +1; WR-04 hints still ignored"
    requirement: BOT-10
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#tdmScore"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#lastHitOneLifeOnly"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#botCrashScoresForOtherTeam"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#botTeammateMidAirScoresForOtherTeam"
        status: pass
      - kind: unit
        ref: "tests/mp-sim.mjs#crashNoCredit"
        status: pass
    human_judgment: false
  - id: D3
    description: "Enemy bot mid-airs: both down (the hit bot first), each credited with the other, XP banked; bot-vs-bot shot kills still score"
    requirement: BOT-10
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#midAirCollision"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#botMidAirScores"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#botVsBotScores"
        status: pass
      - kind: unit
        ref: "tests/mp-sim.mjs#botVsBotKill"
        status: pass
    human_judgment: false
  - id: D4
    description: "Server-checked player-vs-player rams (teams mode, enemy, both alive, no spawn grace, RAM_RANGE); a client cannot claim a collision through DOWN"
    requirement: BOT-10
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#ramTeammateRefused, ramFarRefused, ramGraceRefused, pvpRamScores, ramWhileDeadRefused, clientCannotClaimCollision"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#tdmPvpRamClaimSent"
        status: pass
    human_judgment: false
  - id: D5
    description: "Collision points can end a match (rammed plane scored first, nothing after the end)"
    requirement: BOT-10
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#collisionEndsMatch"
        status: pass
    human_judgment: false
  - id: D6
    description: "How a real player-vs-player ram feels in play (two humans, lag): both pages go down, the feed lines read well, and RAM_RANGE is generous enough under real latency"
    requirement: BOT-10
    verification: []
    human_judgment: true
    rationale: "Automated tests prove the claim path and acceptance with set positions; whether lag often pushes accepted positions beyond RAM_RANGE (which turns rams into two crashes) needs two real players"

duration: 187min
completed: 2026-10-03
status: complete
---

# Quick 261003-adz: BOT-10 collision scoring Summary

**Every TDM death now scores for someone. A collision between enemy planes (player rams bot, bot-bot mid-air, server-checked player-player ram) downs both, each team gets +1 and each pilot one kill and one death. A death with no enemy credit gives the other team the point. The feed marks collisions with 💥.**

## Performance

- **Duration:** about 3 h 7 min wall clock, including a pause for an API rate limit (2026-10-03T05:44:49Z to 2026-10-03T08:51:26Z)
- **Tasks:** 3 of 3
- **Files modified:** 10 (436 insertions, 89 deletions)

## Accomplishments

- `scoreDeath` in server/server.mjs is the one TDM scoring path for players and server bots. The killer's team gets the point; with no enemy credit, the victim's other team does. It then tallies kills and deaths and checks the score limit. Nothing scores between matches.
- The sim's `botDown` events carry `col` (the collision partner) for player rams and bot mid-airs. The server credits an enemy partner. The hit bot goes down first, so the rammed plane is scored first.
- A downed bot cannot be rewarded, so its collision kill XP is banked (`owedXp`). `respawnBot` pays it and `restartBot` clears it.
- Player-vs-player rams: the browser sends `HIT { target, ram: true }` in teams modes. The server's `ramPlayer` checks the claim and downs both players through `downPlayer`'s server-only collision argument.
- When the server sends a `DOWN` naming a page that is still flying, that page now goes down (`playerDown()`). `DOWN` and `BOT_DOWN` with `col` show 💥 lines; a collision kill pays `PVP_KILL_XP`.
- MULTIPLAYER.md now documents the scoring rules (including the lag limitation), and the message rows, constants and log entry are updated. Protocol stays 12.

## Task Commits

1. **Task 1 (tracer): player rams an enemy server bot, end to end:** `7f51e3f` (feat)
2. **Task 2: bot mid-airs and crashes score; the server accepts checked player-vs-player rams:** `ca7b1f2` (feat)
3. **Task 3: browser ram claims, a rammed page goes down, feed and docs:** `cea2d43` (feat)

## Files Created/Modified

- `server/server.mjs`: adds `scoreDeath`, `downInCollision` (the collision case of `downPlayer`) and `ramPlayer`. The `HIT ram` route and the `BOT_HIT` ram path pass the bot as collision partner. `simEvent` credits `col` partners.
- `server/sim/roomSim.mjs`: `downBot` takes a `col` option; the ram sets `col` to the rammer. Adds `midAir(a, b)` (the hit bot first, enemies bank XP), `creditKill { bank }`, and `owedXp` on add, respawn and restart.
- `src/mp/bots.js`: exports `COLLISION_MARK`; the `BOT_DOWN` feed has collision lines.
- `src/mp/index.js`: sends the ram claim in teams modes; a server `DOWN` puts a flying page down; `DOWN` has collision lines and kill XP.
- `src/mp/remotePlanes.js`: `enablePvpTargets(hit, ram)`; enemy peer proxies get `ram`.
- `src/net/protocol.js`: comments only (tdm score rule, `DOWN`/`BOT_DOWN` `col`, `HIT` `ram`, `BOT_HIT` ram).
- `tests/mp-server.mjs`, `tests/mp-sim.mjs`, `tests/mp-browser.mjs`: updated BOT-10 expectations and new checks (listed under Coverage).
- `MULTIPLAYER.md`: "Scoring (team deathmatch, BOT-10)" section, table rows, constants, log entry.

## Decisions Made

All are from the plan's design section. During execution:
- `downInCollision` credits a partner only if it is still the same object in the room. For a bot, that means `room.sim.bots.get(id) === bot`; for a player, `room.players.get(id) === player`. A player partner that went down in the same call pair is still credited.
- A collision `DOWN` whose partner is unknown reads "another plane". A `BOT_DOWN` collision with no enemy credit reads "a teammate", as the plan specified.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Test robustness] The plan's absolute score checks would flake now that crashes score**
- **Found during:** Task 1
- **Issue:** Bots fly freely in the server-bots and fire blocks. Under BOT-10 their crashes change the score, so checks like `[1,0]` could fail at random.
- **Fix:** The score checks there (tdmBotKillScores, botMsgIgnoredInTdm, botRamDowns, downAttributedFromLastHit, lastHitOneLifeOnly) now compare against a `room().score` snapshot taken right before the scored action. Before the deciding kill in matchRestartsBots, the test sets the score to `LIMIT - 1`, and that check now also asserts `winner === 0`. rejoinResumes compares against the score taken while the room was paused.
- **Files modified:** tests/mp-server.mjs
- **Commit:** 7f51e3f

**2. [Rule 1 - Test robustness] botRamDowns parked two enemy bots at the same point**
- **Found during:** Task 1
- **Issue:** The test parked `redBot` exactly on `blueBot2`. With BOT-10, a mid-air between them in the next sim step would score and break the check.
- **Fix:** `redBot` is now parked 25 units on Blue's other side, still within `RAM_RANGE` of Blue.
- **Files modified:** tests/mp-server.mjs
- **Commit:** 7f51e3f

**3. [Rule 1 - Test robustness] Downs recorded before the sim's first step respawned at once**
- **Found during:** Task 2 (RED run)
- **Issue:** Before the sim's first step its clock is 0. A bot downed then gets `downAt = 0`, so the director respawned it on the next tick, and later checks picked a respawned bot.
- **Fix:** The new server-bots BOT-10 block waits for `room().sim.frame > 0`. This only happens in tests; in a real room bots only go down after the sim has stepped.
- **Files modified:** tests/mp-server.mjs
- **Commit:** ca7b1f2

**4. [CLAUDE.md precedence] TDD commit shape**
- **Found during:** Tasks 2 and 3 (tdd="true")
- **Issue:** The TDD reference wants a separate failing `test(...)` commit. CLAUDE.md requires lint and the MP suites to pass before every commit.
- **Fix:** Each RED run happened and was checked locally (see below), then tests and implementation were committed together in one green task commit.
- **RED evidence:** The gsd-tools `tdd-red-evidence` checker parses only TAP and Surefire output, and this project prints its own PASS/FAIL lines, so the evidence is recorded here instead:
  - Task 2 RED (`node tests/mp-sim.mjs`, `node tests/mp-server.mjs`): these failed on the missing behavior:
    - midAirCollision (no `col`, the rammer went down first, nothing banked)
    - pvpRamScores (no DOWN, score [0,0])
    - ramWhileDeadRefused
    - clientCannotClaimCollision
    - collisionEndsMatch (no match end)
    - botMidAirScores (`byBot` null, no `col`)
    - botTeammateMidAirScoresForOtherTeam
  - Task 3 RED (`node tests/mp-browser.mjs`): tdmRamDownsBot failed with `pageDown: false` and `feedShown: false`; tdmPvpRamClaimSent failed with `claims: []`.

**5. [Plan detail] HIT row added rather than updated**
- MULTIPLAYER.md's v12 message table had no `HIT` row, so one was added for `HIT ram`.

---

**Total deviations:** 5 (3 test-robustness fixes, 1 CLAUDE.md-driven commit shape, 1 doc detail). **Impact:** no production behavior beyond the plan; the score rule was never weakened to make a test pass.

## Issues Encountered

- An API rate limit interrupted Task 3 after its implementation and green test run. Work resumed from disk, and Task 3 was committed after its suites passed.

## Verification

- `npm run lint`: clean.
- `npm run test:mp`: all passed, 3 runs in a row after the final commit (as the plan requires).
- `npm run test:mp-browser` (Chrome via BROWSER_PATH): all passed after each task, including tdmRamDownsBot, tdmPvpRamClaimSent and noPageErrors. No flaky retries were needed.
- `grep -c "scoreDeath" server/server.mjs` gives at least 3; `grep -c "BOT-10" MULTIPLAYER.md` gives 5.
- Three local commits on `multiplayer`; nothing pushed; `VibePilot.7z` and `backup/` untouched.

## Threat Model Coverage

- T-adz-01: `handle(MSG.DOWN)` still calls `downPlayer(c, m)` with no collision argument (clientCannotClaimCollision).
- T-adz-02: `ramPlayer` checks a teams mode, enemy, alive, grace and `RAM_RANGE`, and downs both players (ram checks above).
- T-adz-03: WR-02 is unchanged (teammate ram refused, one ram per life).
- T-adz-04: WR-04 hints are still ignored; a death with no record scores only for the other team (tdmScore, lastHitOneLifeOnly).
- T-adz-06: `owedXp` is banked only from server-confirmed collisions, paid once at respawn and cleared by `restartBot` (midAirCollision).
- T-adz-07: `ram` is compared with `=== true` and the target is looked up in the players Map.

## User Setup Required

None.

## Next Phase Readiness

- BOT-10 can be marked Complete in `.planning/REQUIREMENTS.md` after verification (orchestrator).
- UAT idea (D6): two humans ram each other in a TDM room. Check that both pages go down, the 💥 feed lines read well, and lag does not often turn rams into two crashes.

## Self-Check: PASSED

- FOUND: commits 7f51e3f, ca7b1f2, cea2d43 (`git log`)
- FOUND: all 10 modified files listed in key-files
