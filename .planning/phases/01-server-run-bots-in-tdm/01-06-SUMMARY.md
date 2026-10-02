---
phase: 01-server-run-bots-in-tdm
plan: 06
subsystem: multiplayer
tags: [server-bots, room-sim, tdm, snap-bots, bot-hit, room-lifecycle, bot-badge, tier-stars, multiplayer]

requires:
  - phase: 01-04
    provides: "protocol v12 (MODES.tdm.serverBots, BOT_ROSTER, BOT_FLAGS, BOT_STARS), room.world (RoomWorld), POST /world, debugRoom"
  - phase: 01-05
    provides: "server/sim/roomSim.mjs createRoomSim, server/sim/botDirector.mjs createBotDirector, src/net/teamFlag.js, src/net/callsigns.js"
provides:
  - "server/server.mjs: room.sim + room.director for serverBots rooms once the manifest is in; sync on join/leave; director.tick + sim.advance(performance.now()) in the 20 Hz tick; SNAP.bots, WELCOME.bots, BOT_ROSTER on change; BOT_HIT -> sim.playerHit; server-only BOT_DOWN with kill credit, team score, tally, checkMatch; fresh match restarts bots at level 1"
  - "server/server.mjs: startMpServer option emptyRoomTtlMs (default 30000) with room.emptySince: empty rooms pause, a rejoin resumes, the tick deletes them after the TTL"
  - "server/sim/airframe.mjs: airframeHit(a, b) — the ace airframe as five boxes for bot-vs-bot mid-air collisions"
  - "server/sim/roomSim.mjs restartBot(id, {p, q}); server/sim/botDirector.mjs restart()"
  - "src/mp/bots.js: TDM bots drawn from the server roster and SNAP samples on the server clock; BOT_HIT with p; TDM host path deleted; pvp/coop aces unchanged"
  - "src/mp/remotePlanes.js buildLabel(name, slot, { bot, stars }); BOT badge + stars in scoreboard.js and the index.js roster chip"
affects: [01-07, 01-08, Phase 2 Pi benchmark, Phase 3 match lifecycle]

actuals:
  tokens: 27500    # chars/4 over git diff 26b9be2..9ac2c89 (110122 chars)
  tasks: 3
  commits: 3       # MEASURED: git rev-list --count 26b9be2..HEAD before the docs commit
plan_head_before: 26b9be2c26bb745ccd260cbb3c0273140a67095a
plan_head_after: 9ac2c89752571a609543d2a340004f835b880438

tech-stack:
  added: []
  patterns:
    - "One time domain for the sim: advance, director.tick and playerHit all take performance.now(), so pose-history stamps, downAt and respawn times compare like with like; SNAP keeps Date.now() as its time for the clients' clock"
    - "Roster change detection by JSON key: sendRoster() broadcasts BOT_ROSTER only when the roster string changes (checked on sync and every tick)"
    - "Tests park a server bot next to a player through debugRoom (set position, clear history) so hit and ram checks run against real server validation instead of being bypassed"

key-files:
  created:
    - "C:/Programowanie/VibePilot/server/sim/airframe.mjs"
  modified:
    - "C:/Programowanie/VibePilot/server/server.mjs"
    - "C:/Programowanie/VibePilot/server/sim/roomSim.mjs"
    - "C:/Programowanie/VibePilot/server/sim/botDirector.mjs"
    - "C:/Programowanie/VibePilot/src/mp/bots.js"
    - "C:/Programowanie/VibePilot/src/mp/flag.js"
    - "C:/Programowanie/VibePilot/src/mp/callsigns.js"
    - "C:/Programowanie/VibePilot/src/mp/remotePlanes.js"
    - "C:/Programowanie/VibePilot/src/mp/scoreboard.js"
    - "C:/Programowanie/VibePilot/src/mp/index.js"
    - "C:/Programowanie/VibePilot/tests/mp-server.mjs"
    - "C:/Programowanie/VibePilot/tests/mp-browser.mjs"

key-decisions:
  - "emptyRoomTtlMs default 30000 (30 s): long enough for a reload or a quick rejoin, short enough that abandoned rooms don't pile up. While empty the room keeps seed, manifest, score, stats and bots, and does not simulate; the main test server uses 0"
  - "The sim's clock is performance.now() everywhere (advance, director.tick, playerHit), not Date.now(): the plan's playerHit(..., Date.now()) would have compared against pose history stamped in the advance() domain"
  - "BOT_DOWN xp to the shooter = the bot's ace.xpValue (BOT_XP = 100), as the host path paid; a ram or crash is a death with no credit and no score"
  - "A fresh match (checkMatch restart) calls director.restart(): every bot, up or down, starts over at level 1 with base HP and no XP at a clear point near its team's start"
  - "Bot-vs-bot mid-air uses the ace airframe as five boxes (fuselage, wing roots, swept wings, fins, tailplanes; × RIVAL.scale) against this bot's centre (r 4) and wingtips (r 2.5), as single-player does with the model's baked boxes. The Plan 05 16-unit sphere downed 8 of 9 bots within ~40 s"
  - "Bot labels: name in white, then a small grey BOT badge (28 px on a 35 % grey plate) and gold stars (34 px); a long name is condensed to fit. Aces in pvp/coop keep their old look"

patterns-established:
  - "Server-bot browser checks read the server's own room through mp.debugRoom (sim bots, stats, score) next to what each page draws"

requirements-completed: [BOT-01, BOT-02, BOT-05, BOT-07]

coverage:
  - id: D1
    description: "TDM rooms get server bots once the World Manifest is in (none before), 5 − humans per team with BOT_SLOTS tiers; every browser only draws them on the server clock"
    requirement: BOT-01
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#tdmBotsWaitForWorld, #tdmServerBots, #tdmBotsMove, #botLeavesForPlayer, #botRespawns"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#tdmServerFillsTeams, #tdmBotsRallyToFlag, #tdmGuestJoinsOtherTeam, #tdmGuestSeesBots, #tdmBotsSurviveSpawning"
        status: pass
    human_judgment: false
  - id: D2
    description: "Player hits on bots go through the server: friendly hits dropped, an enemy's lethal hit downs the bot for the shooter and scores for its team, rams down a bot without credit; clients' BOT / BOT_DOWN ignored in TDM"
    requirement: BOT-02
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#botHitFriendlyDropped, #botHitKills, #tdmBotKillScores, #botMsgIgnoredInTdm, #botRamDowns, #tdmHostBotDownIgnored, #matchRestartsBots"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#tdmBotKillScores, #tdmRamDownsBot"
        status: pass
    human_judgment: false
  - id: D3
    description: "The host leaving does not stop the bots or the score; an empty room pauses, a rejoin within the TTL resumes it with the same seed and score, after the TTL it is deleted"
    requirement: BOT-07
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#emptyRoomPausesBots, #rejoinResumes, #emptyRoomTtlDeletes, #roomsCleanedUp"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#botsSurviveHostLeave"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every bot shows a BOT badge and its tier stars on the name tag, the Tab scoreboard and the roster chip; one mixed list per team sorted kills, deaths, name"
    requirement: BOT-05
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#tdmScoreboard, #tdmBotBadges, #tdmBotNameTag, #tdmTabScoreboard"
        status: pass
    human_judgment: false
  - id: D5
    description: "The badge is clear but not shouting (size, colour) in the live game"
    requirement: BOT-05
    human_judgment: true
    rationale: "A visual judgement (plan human-check): npm run mp-server, open /?mp=tdm&room=look, fly near a bot and hold Tab. A canvas render of three sample labels was checked during execution"

duration: 72min
completed: 2026-10-02
status: complete
---

# Phase 1 Plan 06: TDM rooms switch to server-run bots Summary

**TDM rooms now use the Plan 05 room simulation. Once a room's World Manifest is in, the server fills both teams with its own tiered, named bots and flies them in its 20 Hz tick. It sends them in every SNAP, checks players' hits on them (BOT_HIT → `playerHit`), and alone announces BOT_DOWN and scores the kills. Browsers only draw the bots, on the same server clock as players. The bots and the score carry on when the host leaves. An empty room pauses for 30 s and then closes. Every bot is labelled with a grey BOT badge and its tier stars.**

## Performance

- **Duration:** about 72 min (mostly waiting on eight test:mp-browser runs and one test:browser run)
- **Started:** 2026-10-02T20:42:41Z
- **Completed:** 2026-10-02T21:54Z
- **Tasks:** 3
- **Files modified:** 12 (1 created, 11 modified)

## Accomplishments

- `server/server.mjs` (serverBots rooms only):
  - The sim and director start after the POST /world upload succeeds, with the rng `mulberry32((seed ^ 0x5eed) >>> 0)`.
  - `syncBots` runs on join and leave. It sends a `BOT_DOWN { gone }` for a trimmed bot and deletes its stats.
  - Accepted STATE, DOWN and spawns feed `sim.updateHuman`.
  - The tick runs `director.tick` (only while players are in the room) and then `sim.advance(performance.now())`, adds `bots: sim.snapshot()` to the single encoded SNAP, and sends BOT_ROSTER when the roster changes.
  - WELCOME carries `bots`.
  - `botCount` uses the sim when one exists.
  - Client BOT and BOT_DOWN are ignored. BOT_HIT never reaches a host.
- `src/mp/bots.js`:
  - TDM is view-only. The roster comes from WELCOME/BOT_ROSTER, and SNAP.bots samples are stamped with SNAP time and drawn at `serverNow() − 100`.
  - Enemy bots stay proxy air units. BOT_HIT carries `p`.
  - The TDM host path is gone (teamBots, reconcileTeams, clearSpawn, hostKiller, BOT_NAMES, BOT_RESPAWN_MS), and `botKiller()` returns null in TDM.
  - The pvp/coop Ace Hunt host path still works (`setRivalTargets` kept, pvpAceSharedWithGuest and the plot checks pass).
- `src/mp/flag.js` takes `FLAG` and `flagTopY` from `src/net/teamFlag.js`. `src/mp/callsigns.js` takes the shared word lists.
- Room lifecycle: `emptyRoomTtlMs` (default 30000) and `room.emptySince`. An empty room is still listed (0 players), does not step, and resumes on a rejoin.
- Labels:
  - `buildLabel(name, slot, { bot, stars })` draws the badge and stars.
  - The Tab scoreboard shows `BOT ★★` on bot rows, in one mixed list per team (kills, deaths, name).
  - The roster chip shows `Name BOT ★★`.
- Test results: test:mp 104 PASS (87 mp-server + 17 mp-sim), test:mp-browser all passed (26 checks), lint clean.

## Task Commits

1. **Task 1: Server bots end to end (tracer)**, `022f69a`. Tracer gate: lint and test:mp passed again on the committed tree. test:mp-browser passed on the identical tree just before the commit.
2. **Task 2: Room lifecycle and one callsign source**, `c386c2c`.
3. **Task 3: BOT badge and tier stars**, `9ac2c89`.

**Plan metadata:** the docs commit on `multiplayer` (docs(01-06)).

## Files Created/Modified

- `server/sim/airframe.mjs` (new): the ace airframe boxes and `airframeHit` for mid-air collisions
- `server/server.mjs`: room sim/director wiring, SNAP/WELCOME/BOT_ROSTER, server BOT_HIT/BOT_DOWN and scoring, empty-room TTL
- `server/sim/roomSim.mjs`: `restartBot`; collide uses `airframeHit`
- `server/sim/botDirector.mjs`: `restart()`
- `src/mp/bots.js`: TDM view-only bots; host path for pvp/coop aces only
- `src/mp/flag.js`, `src/mp/callsigns.js`: use the shared `src/net` modules
- `src/mp/remotePlanes.js`, `src/mp/scoreboard.js`, `src/mp/index.js`: BOT badge and stars
- `tests/mp-server.mjs`: manifest helpers moved to module scope. New bot server section: tdmBotsWaitForWorld, tdmServerBots, tdmBotsMove, botLeavesForPlayer, botHitFriendlyDropped, botHitKills, tdmBotKillScores, botMsgIgnoredInTdm, botRamDowns, botRespawns, matchRestartsBots, emptyRoomPausesBots, rejoinResumes, emptyRoomTtlDeletes. The old tdmBotKillScores in the main room became tdmHostBotDownIgnored, and tdmKillsDeaths was updated.
- `tests/mp-browser.mjs`: the TDM section was rewritten for the server model on a fixed map (`seed=4242`): tdmServerFillsTeams, tdmBotsRallyToFlag, tdmBotsSurviveSpawning, tdmGuestJoinsOtherTeam, tdmGuestSeesBots, tdmBotKillScores, tdmRamDownsBot, botsSurviveHostLeave, tdmScoreboard, tdmBotNameTag, tdmBotBadges.

## Decisions Made

See `key-decisions` in the frontmatter. The plan asked for the empty-room TTL to be recorded: **30 s** (`emptyRoomTtlMs = 30000`).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] One clock for the sim (playerHit with performance.now())**
- **Found during:** Task 1 design
- **Issue:** The plan said `room.sim.advance(performance.now())` but `room.sim.playerHit(c.id, m, Date.now())`. playerHit compares the hit time with pose history stamped in advance()'s time domain, and downBot's `downAt` feeds the director's respawn timer. Mixing the two clocks would make every history check fall back to the current pose only, and break respawn timing.
- **Fix:** advance, director.tick and playerHit all use `performance.now()`.
- **Files modified:** server/server.mjs
- **Commit:** 022f69a

**2. [Rule 1 - Bug] Bot-vs-bot mid-air test was a 16-unit sphere**
- **Found during:** Task 1 (the browser check tdmBotsSurviveSpawning failed: 8 of 9 bots had a death). A probe showed every death was a `midAir` between opposing bots once they met at the flag (~22 s in).
- **Issue:** Plan 05's collide used `(collisionRadius × 2 × collisionScale)²`, a 16-unit sphere. Single-player tests the centre and wingtips against the model's real boxes.
- **Fix:** New `server/sim/airframe.mjs` writes the ace model (aceGeo × RIVAL.scale) as five boxes and runs the same point test. It lives in its own module, so roomSim.mjs still contains no quaternion math (Plan 05's criterion).
- **Remaining:** Head-on merges still happen at the flag. Bots don't shoot until Plan 07, so opposing pairs close all the way.
- **Files modified:** server/sim/airframe.mjs (new), server/sim/roomSim.mjs
- **Commit:** 022f69a

**3. [Rule 2 - Missing functionality] Restarting bots for a fresh match**
- **Issue:** The plan asks that a fresh match respawn every bot at its team start at level 1. The sim's `respawnBot` only handles downed bots and keeps the level (D-16).
- **Fix:** Added `roomSim.restartBot(id, {p, q})` (fresh ace, up or down) and `botDirector.restart()` (each slot bot gets a clear spawn point). checkMatch's restart timer calls `room.director?.restart()`. Neither file is in the plan's `files_modified`, and both are small additions.
- **Commit:** 022f69a

**4. [Test robustness] tdmBotsSurviveSpawning measures spawns, at a fixed time**
- **Issue:** The old check read kills and deaths whenever Bravo had joined, which could be 20–40 s in. The plan note said the old check used a random map and failed once.
- **Fix:** The TDM room now uses `seed=4242`. The check reads the server's stats exactly 10 s after the bots appear, before any opposing bots can meet. That measures spawn safety.
- **Commit:** 022f69a

**5. [Test design] Bots are parked next to the shooter for hit, ram and host-leave checks**
- **Why:** Hits are now really validated: the claimed point must be near the bot's server poses, and the shooter must be within weapon reach. A bot across the map can't be hit legitimately, and a browser plane can't teleport (STATE validation).
- **How:** The tests move a server bot near the player through `mp.debugRoom` / `bsrv.debugRoom` and clear its history. The client then shoots or rams what it actually draws.

**6. [Plan additions] Extra checks and fields**
- **Checks:** botLeavesForPlayer, botRamDowns, botRespawns, matchRestartsBots and tdmHostBotDownIgnored (server).
- **Fields:** BOT_DOWN from the server also carries `byBot: null` and `crash`. `botStats()` exposes `serverBots`, `roster`, per-bot `p` and `label` for the tests.

---

**Total deviations:** 6 (2 bugs fixed, 1 missing piece added, 3 test design or robustness changes)
**Impact on plan:** None on scope. Every planned artifact, check and acceptance criterion holds. `src/sim`, `src/entities`, `src/world` and `src/combat` are untouched (the boundary diff is empty).

## Issues Encountered

- **plotMinionsBiteGuest** (co-op plot, unchanged code) failed once out of six test:mp-browser runs and passed on the others. It looks timing-flaky under load and is not caused by this plan.
- **splash** (single-player test:browser) failed once under full-suite load: elapsed did not advance after the resume. It passed alone twice. test:browser otherwise gave 37 PASS, including the golden aceTrace. src/mp only loads modules in single-player and has no behaviour there.
- Git warns that LF becomes CRLF on touched files, as in earlier plans.

## Known Stubs

None that stop this plan's goal. Bots fly, chase, die, respawn and score, but **don't shoot yet**. Plan 07 fills the documented `fireGun` / `launchMissile` / `incoming` seams (D-05..D-08, D-14, D-15). Until then, opposing bots that meet head-on at the flag can collide.

## Threat Flags

None beyond the plan's threat model:
- T-01-18: serverBots rooms ignore client BOT and BOT_DOWN (botMsgIgnoredInTdm).
- T-01-19: every BOT_HIT goes through `playerHit`.
- T-01-20: bot names come from the server pool, the scoreboard keeps `esc()`, and labels are canvas text.
- T-01-21: empty rooms don't step and expire after `emptyRoomTtlMs`; `LIMITS.maxRooms` still caps the total.
- T-01-SC: no packages were added.

## User Setup Required

None. Commits are local only, and nothing was pushed.

## Next Phase Readiness

- Plan 07 (bot fire) can fill `adapter.fireGun` / `launchMissile` / `incoming` in roomSim. The client already reads `BOT_FLAGS.firing` from SNAP.bots for tracers (`remoteFx` uses `botViews()`). SNAP.sh / SNAP.m are not drawn yet.
- When a bot shoots a human, the server should set `lastHitBy` so DOWN credits it. `botKiller()` is already null in TDM.
- A visual check is still open: the BOT badge's size and colour in the live game (plan human-check).

---
*Phase: 01-server-run-bots-in-tdm*
*Completed: 2026-10-02*

## Self-Check: PASSED
