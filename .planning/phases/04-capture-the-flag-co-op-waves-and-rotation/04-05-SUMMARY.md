---
phase: 04-capture-the-flag-co-op-waves-and-rotation
plan: 05
subsystem: multiplayer
tags: [coop, wave-run, server-bots, match-lifecycle, grade, balance-curve, protocol-v13, hud, results-screen, quest-plot-removal]

# Dependency graph
requires:
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "plan 01 — mode rows with objective / killScore / defaults, cleanRules with per-mode defaults and overrides, the warmup hold for objective rooms without a sim, advanceMatch returning the match clock's delta, modeState.js (curMode, teamName); plan 03 — bot.spec and `rally: false` bots; plan 04 — the generic objective seam in roomSim (unused here: a wave run has no objective layer)"
  - phase: 03-pilot-career-and-match-loop
    provides: "the match lifecycle on the server tick (warmup / live / end), payXp and the XP ledger, matchXp's win bonus, the results screen (match.js pilot rows, careerLines), commitMatchEnd"
  - phase: 01-server-run-bots-in-tdm
    provides: "RoomSim / BotDirector over the shared ace brain, BOT_HIT validation, BOT_ROSTER / SNAP.bots, the sim-bench checksums"
provides:
  - "protocol: MODES.coop as the wave run (teams, humanTeam 0, teamNames, fill [0], match 'waves', objective 'waves', killScore false, levelCap 3); row keys humanTeam / teamNames / fill; cleanRules → waves / loneWolf / difficulty (wv 5..8, lw, df 0..2) and maxHumans ≤ teamSize for a one-team mode; rulesWire wv / lw / df; MSG.WAVE; COOP_XP; MSG.QUEST and MSG.UNIT_SPAWN removed"
  - "src/net/coopRun.js: COOP, waveBudget, composeWave, objectiveWaves, gradeRun, describeWave, SECTORS, spawnSector — pure, no imports"
  - "server/sim/waves.mjs: createWaveRun({ rules, humans, rng, sim, world, centroid? }) → { state, w, step, snapshot, result, isEnemy, enemyNames, onEnemyDown, _debugNow }; ARC, EDGE"
  - "server/sim/roomSim.mjs: createRoomSim({ maxChasers }); server/sim/botDirector.mjs: createBotDirector(…, { fill })"
  - "server: humanTeam join, fillTeams (none in a lone-wolf room), room.run / room.simRng, startRun, stepRun, clearRun, wingCentre, WAVE broadcasts, WELCOME.run, the 'waves' branches of endMatch / matchXp / timeUp / rulesText, enemies of a run without a stats row; the QUEST / UNIT_SPAWN handlers and room.quest / room.spawns removed"
  - "src/mp/waveHud.js: startWaveHud, renderRunEnd, waveStatusText, _waveApply, _waveDebug"
  - "src/mp/match.js: exports humanRows, rowList, careerLines, medalsOf; pilotRow's BOT plate; the kind 'run' hand-off; the run's banner texts; curMode() reads"
  - "src/mp/careerLink.js: a run is a win or a loss; src/mp/index.js: startWaveHud, mission false, setQuestAuthority(false); src/mp/plot.js: the host-run boss and minion relay only; src/mp/bots.js: MAX_SERVER_BOTS 32"
affects: [04-06, 04-07, 04-08, 04-09, 04-10, 04-11]

# Actuals (#2632) — estimateTokens scale: chars/4 over the realized diff (git diff 6faa5ba..75eb0c4 outside .planning, changed lines only: 131657 chars)
actuals:
  tokens: 32914
  tasks: 3
  commits: 3
plan_head_before: 6faa5bacdd3556cb4267a9415860169aa6bb5269
plan_head_after: 75eb0c4a808c0e4eaf691abee6603f87beda4447

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A third lifecycle kind beside 'teams' and 'ffa': match 'waves' — a server sub-state machine inside the live phase decides the end, and every place that compares the kind by string has its own branch (endMatch, matchXp, timeUp; on the page the end's kind 'run')"
    - "A balance curve as one pure, dependency-free module both sides import (src/net/coopRun.js), with its computed table pinned in a test so a retune is deliberate"
    - "A run that adds bots to the room's sim never removes one inside a sim step: a downed enemy is only marked (onEnemyDown) and its record leaves at the run's next step, from the tick"
    - "Enemies that must come to the players are radar bots with no rally (quiet false, rally false): a rallying bot sees 150 units only"
    - "One-team modes: humanTeam on the mode row puts every human on one team, fill names the teams the director keeps full, and maxHumans is bounded by one team's size"

key-files:
  created:
    - src/net/coopRun.js
    - server/sim/waves.mjs
    - src/mp/waveHud.js
  modified:
    - src/net/protocol.js
    - server/sim/roomSim.mjs
    - server/sim/botDirector.mjs
    - server/server.mjs
    - src/mp/index.js
    - src/mp/match.js
    - src/mp/careerLink.js
    - src/mp/plot.js
    - src/mp/bots.js
    - src/mp/mp.css
    - tests/mp-sim.mjs
    - tests/mp-server.mjs
    - tests/mp-browser.mjs

key-decisions:
  - "04-05: MODES.coop is the wave run (D-18): a teams mode with humanTeam 0 (every human on the Wing), teamNames Wing / Enemy, fill [0] (the director fills the humans' team only, and nobody in a lone-wolf room), match 'waves', objective 'waves', killScore false, levelCap 3 and no time limit by default; room rules wv 5..8 (default 6), lw, df 0..2; a co-op room's maxHumans is never above its pilots per team"
  - "04-05: the wave curve and the grade are src/net/coopRun.js (COOP, waveBudget, composeWave, gradeRun, describeWave), dependency-free and pinned by waveCurveTable: budget (2h + 1) × (1 + g(w − 1))^1.15 with g 0.30 / 0.38 / 0.46 by difficulty, × 0.8 on the wave before the last, tier costs 1 : 1.6 : 2.4, 12 enemies in the air with the rest queued; a wave is sized from the humans present when it starts"
  - "04-05: server/sim/waves.mjs runs on the match clock's deltas (wave → breather of 20000 ms → … → won); its enemies are roomSim bots of team 1 with radar and no rally (quiet false, rally false, farms false), appearing 1500 from the wing's centroid on one of four sides (north is +z); a downed enemy is reported with onEnemyDown and its record leaves the sim at the run's next step, never inside a sim step"
  - "04-05: the server starts the run when the match is live and the sim exists (startRun, from enterPhase('live') and from startSim), sends WAVE on every change (a new wave, queued enemies coming in, the breather, the won run), pays COOP_XP.wave × the wave's number to every human present, and ends the match with reason 'won' and winner null; the MATCH end carries kind 'run', won, grade, points, waves, cleared (normal waves only), bossCleared, livesUsed, ms; a won run pays WIN_BONUS, a room's time limit ends the run as lost; a run's enemies never get a row in the kills / deaths table"
  - "04-05: on the page a run is src/mp/waveHud.js: #wave-hud right after #match-hud (the match banner hides itself when it has nothing to say), COMMAND's announcements once per wave and state, and renderRunEnd for a MATCH end of kind 'run' (match.js hands it over; careerLink records a win or a loss, never a draw); the page draws up to 32 of the server's bots, not 12"
  - "04-05: the quest plot left multiplayer: MSG.QUEST / MSG.UNIT_SPAWN, their handlers and room.quest / room.spawns are gone, and every multiplayer page calls setQuestAuthority(false) — the switch that actually stops it; RULES.mission false, which the plan asked for, only hides the base-conquest mission panel (in every MP mode); plot.js keeps the host-run boss and minion relay, whose browser checks run in a PvP room until plan 07"

patterns-established:
  - "Tests jump a run's clock with room.run._debugNow(ms) and clear a wave with sim.downBot on every team-1 bot; no check waits 20 s"
  - "Server tests that need a room with enemy units and no server bots use PvP: a co-op room's World Manifest now starts a sim"

requirements-completed: [COOP-01, COOP-03]

coverage:
  - id: D1
    description: "The wave curve as shared pure data: budget 2 per human + 1 easy-units, growth (1 + g(w − 1))^1.15 with g by difficulty from one base, the lighter wave before the last, whole tier counts at costs 1 : 1.6 : 2.4, never an empty wave; the research's computed wings pinned (h 1: 3, 3, 5, 4, 3; h 3: 6, 8, 9, 9, 9; h 5: 10, 12, 15, 15, 13); nobody present is the one-pilot budget"
    requirement: COOP-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#waveCurveTable, composeWaveWhole"
        status: pass
    human_judgment: false
  - id: D2
    description: "The grade: S only without a lost life, a share exactly on a line takes the higher grade, a retry caps S and A at B, cleared counts the normal waves only and the share never passes 1, nothing cleared is D with points that may be negative, an empty input is D with 0 points"
    requirement: COOP-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#gradeRunTable"
        status: pass
    human_judgment: false
  - id: D3
    description: "The run as a state machine on the match clock: wave 1 is three enemies for one human, a wave is cleared when its last enemy is down, the breather ends exactly at 20000 ms (19999 is not enough, steps of no time move nothing), the fifth wave cleared is the won run with four normal waves counted and the last as bossCleared; at most 12 enemies fly while the rest wait and come in one for one; enemies appear on the wave's arc, 90 apart, inside the map and clear of the terrain"
    requirement: COOP-01
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#waveRunHeadless, waveRunQueue"
        status: pass
    human_judgment: false
  - id: D4
    description: "A co-op room on the server: every human on team 0, allied bots fill the wing (none in a lone-wolf room), the first wave is the curve's wing for the humans present, WAVE reaches everyone and a joiner (WELCOME.run), a cleared wave pays every human and starts the breather, the next wave is sized for the humans then present, a five-wave room driven to its end is a won match with the run and its grade in the end and the win bonus paid, then a fresh run; a time limit ends the run as lost with no bonus; the warmup waits for the sim"
    requirement: COOP-01
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#coopWelcome, coopEnemiesSpawn, coopWaveClears, coopRunWon, coopNextRun, coopTimeUpLoses, coopLoneWolf, coopWarmupWaitsForSim"
        status: pass
    human_judgment: false
  - id: D5
    description: "Untrusted room rules and the stats table: wv / lw / df are rounded, clamped and defaulted on the creating HELLO only (4 → 5, 9 → 8, junk → 6, df 7 → 2), a room of two a wing takes two humans; an enemy of a run never gets a stats row — shot down by a human (whose kill and XP count), as the killer of an ally or of a human — while allied bots keep theirs; a host's BOT / BOT_DOWN are ignored in a co-op room"
    requirement: COOP-03
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#coopRulesClamp, coopEnemyNotTallied, coopHostBotIgnored"
        status: pass
    human_judgment: false
  - id: D6
    description: "TDM, capture the flag and single-player untouched: the maxChasers and fill options default to what was there (sim-bench checksums unchanged), the level cap holds in co-op as in TDM, the golden aceTrace is exact and single-player loads no multiplayer module"
    verification:
      - kind: other
        ref: "node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json → 8064f2ec; --team-size 8 → 48496a95"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#hpClampedInTdm; npm run test:mp (285 PASS)"
        status: pass
      - kind: e2e
        ref: "npm run test:browser -- aceTrace spNoMp startup"
        status: pass
    human_judgment: false
  - id: D7
    description: "The wing's screen: the wave banner counts the wave and its enemies and sits where the match banner makes room, the roster's two sides are the Wing and the Enemy with the wave instead of a score, COMMAND announces the wave; the page draws every bot of a wing and a full wave (17 drawn where 12 was the cap); a run's end shows the grade in large letters, waves, lives and time, the pilot's own XP, the wing with BOT plates on its allied bots and no enemy; it is a win in the career once (a lost run a loss, never a draw); a hostile name and a junk grade stay text"
    requirement: COOP-03
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#coopWaveHud, coopDrawsWholeWave, coopRunResults"
        status: pass
    human_judgment: false
  - id: D8
    description: "The quest plot has left multiplayer: the QUEST and UNIT_SPAWN types are gone from the protocol and dropped unread, the server keeps no quest and no spawns, a host with Freaky mode on gets no quest on its page or its guest's and no multiplayer page shows the mission panel; the host-run boss, its hits, its minions and its shared reward still reach the guest"
    requirement: COOP-01
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#plotMessagesGone, bossRelayed, bossHitsToTarget, bossHitToHost, minionActToHost, hostHandover"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#mpNoQuestPlot, plotBossOnGuestAndHit, plotMinionsBiteGuest, plotBossRewardShared"
        status: pass
    human_judgment: false
  - id: D9
    description: "How it plays (the plan's human check): the pacing of the first waves against one human with allied bots, whether each wave reads as bigger with more two- and three-star enemies, and that single-player's Freaky plot and bosses run as before"
    requirement: COOP-03
    verification: []
    human_judgment: true
    rationale: "Pacing against a real human cannot be read from bots (RESEARCH Pattern 6.4, Pitfall 11); planned for the Phase 4 playtest (human_verify_mode end-of-phase). No single-player Freaky sortie was flown during execution: single-player is covered only by 'no single-player module changed' and the three single-player probes"
  - id: D10
    description: "How it looks: the wave banner, the breather countdown, the radio line and the results panel with its 96 px grade letter"
    verification: []
    human_judgment: true
    rationale: "A look judgment; three screenshots of a live co-op page were looked at during execution (one viewport, desktop). The banner overlaps the roster chip's top-left corner at 1000 px with the debug panels open, as the match banner does"

# Metrics
duration: 1h 17m
completed: 2026-10-11
status: complete
---

# Phase 4 Plan 05: Co-op becomes the wave run Summary

**A co-op room is now a server-run wave run: every human flies on one team with allied server bots, against 5 to 8 waves of enemy server bots sized by a shared pure curve (2 per human + 1, growing by wave, 12 in the air at most), with 20 s of match clock between waves and a grade S … D at the end — and the Freaky quest plot no longer runs on any multiplayer page.**

## Performance

- **Duration:** 1h 17m
- **Started:** 2026-10-10T22:37:09Z
- **Completed:** 2026-10-10T23:54:11Z
- **Tasks:** 3 of 3
- **Files modified:** 16 (3 created, 13 modified)

## Accomplishments

- `MODES.coop` is a third kind of match, `'waves'`: the server's wave run decides the end. Every human joins team 0 (the Wing), the director fills that team only, and the other team is the run's own enemies.
- `src/net/coopRun.js` holds every number of the run and the pure functions around them — budget, composition, grade, the wing in words — with no imports, shared by server and page.
- `server/sim/waves.mjs` is the run: wave → breather → … → won on the match clock's own deltas, at most 12 enemies in the air with the rest queued, its random draws from the room's stream.
- The server starts the run once the match is live and the sim exists, tells the room every change (WAVE), pays each cleared wave, and ends the match as a won run whose end message carries the grade.
- The page shows the wave, the enemies left, the breather's countdown, COMMAND's announcements and a results panel with the grade in large letters and the wing below it.
- The quest plot is out of multiplayer in every mode; the host-run boss and minion relay stays for plan 07.

## Task Commits

1. **Task 1 (tracer): MODES.coop, the shared curve, the wave run on the server, WAVE, the won run as a match end** — `388c6d1` (feat)
2. **Task 2: the wing's screen — wave banner, breather countdown, announcements, the run's results** — `52da61c` (feat)
3. **Task 3: the quest plot leaves multiplayer — plot.js keeps the boss and minion relay** — `75eb0c4` (feat)

Tracer gate: Task 1's `<verify>` carries only `<automated>` and `human_verify_mode` is `end-of-phase`; it was re-run after the commit and passed (287 PASS, checksum 8064f2ec) before Task 2 started.

## Files Created/Modified

- `src/net/coopRun.js` (new) — `COOP`, `waveBudget`, `composeWave`, `objectiveWaves`, `gradeRun`, `describeWave`, `SECTORS`, `spawnSector`
- `server/sim/waves.mjs` (new) — `createWaveRun`, `ARC`, `EDGE`
- `src/mp/waveHud.js` (new) — `startWaveHud`, `renderRunEnd`, `waveStatusText`, `_waveApply`, `_waveDebug`
- `src/net/protocol.js` — the `coop` row and the row keys `humanTeam`, `teamNames`, `fill`; `cleanRules` and `rulesWire` for wv / lw / df; `COOP_XP`; `MSG.WAVE`; the MATCH end's run fields; `MSG.QUEST` and `MSG.UNIT_SPAWN` removed
- `server/sim/roomSim.mjs` — `maxChasers` option; `server/sim/botDirector.mjs` — `fill` option
- `server/server.mjs` — `fillTeams`, the `humanTeam` join, `room.run` / `room.simRng`, `startRun`, `stepRun`, `clearRun`, `wingCentre`, WELCOME.run, the `'waves'` branches, the enemy rows left out of `tally`; the plot handlers and `room.quest` / `room.spawns` removed
- `src/mp/match.js` — the run hand-off, the run's banner and roster texts, the BOT plate, four more exports, `curMode()`
- `src/mp/careerLink.js` — win / loss for a run; `src/mp/index.js` — `startWaveHud`, `mission: false`, `setQuestAuthority(false)`, the roster's "WING VS ENEMY" line
- `src/mp/plot.js` — the quest path removed; `src/mp/bots.js` — `MAX_SERVER_BOTS`; `src/mp/mp.css` — `#wave-hud`, `.run-grade`, `.run-stats`, `.me-bot`
- `tests/mp-sim.mjs`, `tests/mp-server.mjs`, `tests/mp-browser.mjs` — the checks under Verification

## Verification

| Command | Result |
|---------|--------|
| `npm run lint` | pass (before every commit and on the final HEAD) |
| `npm run check` | pass — 141 modules, preload list 113 modules |
| `npm run test:mp`, Task 1 (and again as the tracer gate) | pass — 287 PASS, 0 FAIL |
| `npm run test:mp`, final HEAD | pass — 285 PASS, 0 FAIL (three quest checks out, `plotMessagesGone` in) |
| `npm run test:sim`, Task 1's tree and final HEAD | pass |
| `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` | `"checksum":"8064f2ec"`; with `--team-size 8` `"checksum":"48496a95"` — on Task 1's tree and on the final HEAD: unchanged, as expected |
| `npm run test:mp-browser`, Task 1's tree | pass — 64 PASS, 0 FAIL |
| `npm run test:mp-browser`, Task 2, run 1 | 66 PASS, **1 FAIL** (`coopDrawsWholeWave`, the new check itself — see Issues Encountered) |
| `npm run test:mp-browser`, Task 2, run 2 (the check's setup fixed) | pass — 67 PASS, 0 FAIL |
| `npm run test:mp-browser`, Task 3's tree (the final code) | pass — 68 PASS, 0 FAIL |
| `npm run test:browser -- aceTrace spNoMp startup`, final code | pass — 3 PASS; `tests/fixtures/` untouched |

`pickerCountsPlayersAndBots` (the known PvP race) passed in all four full browser runs. The full single-player suite (`npm run test:browser`, 78 probes) was not run: no single-player module changed (`git diff 6faa5ba HEAD -- src` touches `src/net` and `src/mp` only); the three probes above cover the golden trace, the no-multiplayer check and start-up.

Acceptance criteria of all three tasks were re-run as greps on the final HEAD and hold (protocol.js: `match: 'waves'` 1, `humanTeam: 0` 1, `WAVE: 'wave'` 1, `'uspawn'|'quest'` 0; coopRun.js: the five exports 5, `^import` 0, `Math.min(1, ` 2; waves.mjs: `bossCleared = true` 1, `export function createWaveRun` 1, `Date.now|setTimeout|setInterval` 0; server.mjs: `kind: 'run'` 1, `room.run.step(` 1, `UNIT_SPAWN|MSG.QUEST` 0; waveHud.js: the two exports 2; match.js: `renderRunEnd(` 1, `export function (humanRows|rowList)` 2; careerLink.js `m.kind === 'run'` 1; index.js: `startWaveHud()` 1, `mission: false` 1; mp.css `run-grade` 4; plot.js `game/quests.js` 0; mp-server.mjs `coopHostBotIgnored` 1; mp-browser.mjs `plotQuestOnGuest` 0; `git diff --quiet HEAD -- src/game/quests.js` exits 0).

New checks: mp-sim `waveCurveTable`, `composeWaveWhole`, `gradeRunTable`, `waveRunHeadless`, `waveRunQueue`; mp-server `coopHostBotIgnored`, `coopRulesClamp`, `coopWelcome`, `coopEnemiesSpawn`, `coopWaveClears`, `coopEnemyNotTallied`, `coopRunWon`, `coopNextRun`, `coopTimeUpLoses`, `coopLoneWolf`, `coopWarmupWaitsForSim`, `skiesNoLifecycle` (was `coopNoLifecycle`), `plotMessagesGone`; mp-browser `coopWaveHud`, `coopDrawsWholeWave`, `coopRunResults`, `mpNoQuestPlot`. Removed with the quest plot: mp-server `questFromHostOnly`, `unitSpawnRelayed`, `plotForLateJoiner`; mp-browser `plotQuestOnGuest`, `plotSpawnsOnGuest`.

A look at the result: three screenshots of a live co-op page (a throwaway script outside the repo) — the wave banner with COMMAND's line, the breather, the results panel with a green A.

### Measurements (throwaway script, hillyWorld, one scripted human circling its start that never shoots, four allies, a five-wave run, 240 s, seeds 1–4)

| Seed | Wave from | First enemy within 400 of the human | Hits on the human | Wave 1 cleared at | Waves cleared in 240 s |
|------|-----------|--------------------------------------|-------------------|-------------------|------------------------|
| 1 | west | 21 s | 3 | 137 s | 1 |
| 2 | south | 11 s | 2 | 163 s | 1 |
| 3 | east | 35 s | 3 | 60 s | 2 |
| 4 | east | 35 s | 6 | 49 s | 3 |

Read it as: the enemies do come to the wing (radar, no rally), and with a human who does not shoot the allied bots clear the waves on their own. It says nothing about a human who fights.

What the tests do not cover:

- **A real run.** No check plays waves with a pilot who flies and shoots; every server check clears a wave with `sim.downBot` and skips the breather with the run's test clock. Pacing is the plan's human check (coverage D9).
- **Single-player's Freaky plot in play.** It is covered by "no single-player module changed" and the three probes, not by a flown sortie.
- **Several humans on the page.** The browser checks use one co-op page; two humans in one run are covered on the server only.
- **A whole run in the browser.** `coopRunResults` hands the page end messages through `handleMatch`; the server's side of the same message is `coopRunWon`.
- **Phones.** The wave banner and the results were looked at on one desktop viewport; the phone rules in `mp.css` (banner at 28 px, grade at 64 px, 44 px on a short screen) were written, not looked at.
- **A lost run by the pool.** There is no pool yet (plan 06): until then a run can only be won, or lost on a room's time limit.

## Decisions Made

- **A wave is sized from the humans present when it starts.** `createWaveRun` takes the count at creation as the plan has it, and `step()`'s `ctx.humans` renews it; the server passes `room.players.size` every tick. A pilot who joins during wave 1 makes wave 2 bigger. Plans 06 and 07 read `ctx.humans` too.
- **Lone wolf means no allied bots** (D-20: "humans only"). `fillTeams(room)` is empty in a lone-wolf room. The plan parses the rule but does not say who flies; without this the rule would change nothing until plan 06's pool.
- **WAVE is also sent when queued enemies come in** (`'release'` events) and once with state `'won'`. The page's "enemies left" is the planes it draws plus the server's `queued`; without a fresh `queued` it would stand still while a big wave is fought down.
- **Enemy callsigns are never reused inside a run, and the director is told them** (`run.enemyNames()` among the names a new bot may not take), so an allied bot that fills a leaver's place cannot inherit a past enemy's name — and with it the "no stats row" rule.
- **The results count the last wave as a wave.** The server sends `cleared` (normal waves, 0 … waves − 1) and `bossCleared`; the panel shows their sum ("6 / 6 waves").
- **"1 life used", "7 lives used".** The plan's check expects "1 lives used".
- **The results keep the pilot's own XP block** (kills, objectives, medals, win bonus, total, the rank bar) between the run's numbers and the wing, as after any match; `careerLines` and `medalsOf` are exported from match.js for it.
- **The match banner hides itself when it has nothing to say** (`data-empty`): a live run without a time limit has no clock to show, and the wave banner takes its place at the top. With a time limit it reads "WAVE 2 / 6 · 4:12".
- **The roster's score line is "WING VS ENEMY · WAVE 1 / 6"** in a wave-run room: there is no team score to show.
- **The wave banner follows the match phase through the `matchPhase` hook**, not through its own MATCH handler, so it also gives way to results a test hands the page.
- **No frame hook in waveHud.js.** The plan lists one beside the 250 ms interval; the interval alone redraws the banner (it only writes when the text changed).
- **`coopTimeUpLoses` uses a one-minute room and `expire()`**, not a 500 ms limit: no check races the clock.
- **The server's join line says "team Wing"** for a co-op room (`teamNames`), not "team Red".

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Task 1 as written cannot pass its own verify: the message types go in Task 1, their tests in Task 3**
- **Found during:** Task 1
- **Issue:** the plan removes `MSG.QUEST` and `MSG.UNIT_SPAWN` in Task 1 and their handlers and checks (`questFromHostOnly`, `unitSpawnRelayed`, `plotForLateJoiner`) in Task 3; with the types gone those three checks fail in Task 1's `npm run test:mp`.
- **Fix:** the two message types were removed in Task 3, together with their handlers, `room.quest` / `room.spawns` and their checks — one atomic removal. Task 1's acceptance greps do not ask for it; Task 3's do, and hold.
- **Files modified:** src/net/protocol.js, server/server.mjs, tests/mp-server.mjs
- **Committed in:** 75eb0c4

**2. [Rule 2 - CLAUDE.md quality gate] Task 3's test moves went into Task 1's commit**
- **Found during:** Task 1
- **Issue:** from the moment `MODES.coop` has `serverBots`, a co-op room ignores a host's BOT / BOT_DOWN and a co-op page is in a wave run: the host-ace checks of mp-server and the browser's plot section on `?mp=coop&room=plot` would be red at Task 1's commit.
- **Fix:** in Task 1's commit — `botFromHostOnly`, `botHitToHost`, `botFireToTarget`, `botDownBroadcast` moved to a PvP room and `coopHostBotIgnored` added; the browser's section rewritten as the host-run boss relay on `?mp=pvp&room=boss` (the two quest checks dropped there). The full browser suite was run on Task 1's tree (64 PASS).
- **Files modified:** tests/mp-server.mjs, tests/mp-browser.mjs (the second is not in Task 1's file list)
- **Committed in:** 388c6d1

**3. [Rule 1 - Bug] The planned enemy spec makes a bot that cannot see the wing**
- **Found during:** Task 1 (reading the brain before writing `release()`)
- **Issue:** the plan adds enemies as `{ team: 1, quiet: false, farms: false }`. Without `rally: false` roomSim gives a bot a first leg to the TDM centre pole and a rally there, and a rallying bot sees 150 units only: a wave would fly to the middle of the map past the humans.
- **Fix:** enemies are `rally: false` as well (the arena kind of bot: no pole waypoint, no rally, three rng draws fewer each) with `quiet: false`, so they see at full range from their first step and fly to the radar ping of the nearest pilot of the wing.
- **Files modified:** server/sim/waves.mjs
- **Verification:** `waveRunHeadless` (spec, `ai.rally === null`, `ai.waypoint === null`); the measurement above (first enemy within 400 of the human after 11–35 s)
- **Committed in:** 388c6d1

**4. [Rule 1 - Bug] Removing a downed enemy inside `onEnemyDown` cuts into the sim's own loops**
- **Found during:** Task 1
- **Issue:** the plan has `onEnemyDown(id)` call `sim.removeBot(id)` and bring in a queued enemy. The server calls it from the sim's `botDown` event, which fires inside `sim.step` — from a bullet hit in combat's loop over its bullets (`removeBot` → `dropOwner` splices that array mid-loop), from a mid-air collision, from the brain's own crash. It would also take the record away before the server's ram path reads it.
- **Fix:** `onEnemyDown` only marks the enemy as no longer counting; the run's next `step()` — from the tick, outside any sim step — removes the records and lets queued enemies in. An enemy's record therefore stays in `sim.bots` (dead) for up to one tick.
- **Files modified:** server/sim/waves.mjs
- **Verification:** `waveRunQueue` (twelve records before and after a kill and the run's step; seven releases of one), `coopEnemyNotTallied` (the record is gone within a tick)
- **Committed in:** 388c6d1

**5. [Rule 1 - Bug] `mission: false` does not stop the quest plot**
- **Found during:** Task 2 (reading `game/quests.js` before the one-line change)
- **Issue:** the plan's switch for "the quest plot no longer runs in multiplayer" is `RULES.mission false`. That key is the base-conquest mission (the objective panel, "mission complete"). A quest begins on a page that is the quest authority while `settings.freakyMode && RULES.bosses` — and with plot.js's three quest calls removed, as Task 3 has it, every page is the authority by default: a host with Freaky mode on would run quests alone, with quest units and quest bosses the room does not share.
- **Fix:** `setQuestAuthority(false)` on every multiplayer page (src/mp/index.js; one call into `game/quests.js`, which is unchanged). `mission: false` was applied too, as the plan and its grep gate ask. Its side effect is logged in `deferred-items.md`: the base-conquest panel no longer shows in TDM, capture the flag or PvP either.
- **Files modified:** src/mp/index.js
- **Verification:** `mpNoQuestPlot` — a PvP host with Freaky mode on and `RULES.bosses` true flies nine seconds: no quest and no quest units on its page or its guest's
- **Committed in:** 52da61c (the call), 75eb0c4 (plot.js no longer overrides it; the check)

**6. [Rule 1 - Bug] The page drew only the first twelve of the server's bots**
- **Found during:** Task 2
- **Issue:** `src/mp/bots.js` cuts the server's roster and each SNAP's bots at `MAX_BOTS` (12, a host's ace list). A co-op room has up to four allies and twelve enemies in the air: the enemies past the twelfth bot would shoot unseen and could not be hit.
- **Fix:** `MAX_SERVER_BOTS = 32` for the two server-bot paths (roster, SNAP); a host's list keeps 12.
- **Files modified:** src/mp/bots.js (not in the plan's file list)
- **Verification:** `coopDrawsWholeWave` (17 bots in the room, 17 drawn)
- **Committed in:** 52da61c

**7. [Rule 1 - Bug] Two existing server checks stood on the old co-op**
- **Found during:** Task 1
- **Issue:** `hpClampedInTdm` used a co-op room as its uncapped side (co-op has the level cap now), and the unit-table section ran in a co-op room, whose World Manifest now starts a sim with allied bots that farm the very units the section counts hits on.
- **Fix:** `hpClampedInTdm` asserts co-op capped at 110 and PvP uncapped; the unit-table section runs in a PvP room (enemy units, no server bots).
- **Files modified:** tests/mp-server.mjs
- **Committed in:** 388c6d1

**8. [Rule 1 - Bug] "h = 10 → 12 alive with 9 queued" does not follow from the formulas**
- **Found during:** Task 1 (`waveCurveTable`)
- **Issue:** the plan's edge row reads 21 easy-units as 21 pilots. `composeWave(21, 1, 6)` spends 20 % of the budget on medium pilots: 3 medium and 16 easy, 19 pilots — 12 in the air and 7 waiting.
- **Fix:** nothing in the formulas (the research's pinned table holds exactly); the checks assert 21 units, 19 pilots, 12 + 7.
- **Files modified:** tests/mp-sim.mjs
- **Committed in:** 388c6d1

### Other differences from the plan's text

- **`.planning/WINDOWS.md` is new.** The executor's stub ledger (`gsd-tools windows append`) did not exist; the first entry created it (see Known Stubs). It is committed with this summary.
- **`createWaveRun` takes an optional `centroid`** and, without one, aims at the middle of the living humans the sim knows (else team 0's start); the plan passes it only through `step()`'s ctx.
- **API beyond the plan:** `enemyNames()` on the run; `SECTORS` in coopRun.js; `ARC`, `EDGE` exported from waves.mjs; `COOP.spawnDist`; `_waveApply`, `_waveDebug` on the page; `careerLines`, `medalsOf` exported from match.js.
- **`gradeRun` clamps `cleared` to 0 … waves − 1 itself**, besides clamping the share at 1, so a caller's wrong count cannot raise the points above the maximum.
- **`composeWave` never returns an empty wing** (a zero budget is one weak pilot).
- **Checks beyond the plan:** `waveRunQueue`, `coopNextRun`, `coopLoneWolf`, `coopDrawsWholeWave`, `mpNoQuestPlot`, `plotMessagesGone`.
- **`coopRunResults` sends what the server sends** (`cleared: 5, bossCleared: true`) rather than the plan's `cleared: 6`.

---

**Total deviations:** 8 auto-fixed (5 bugs in the plan's design or text, 1 blocking order, 1 missing-critical quality-gate reorder, 1 client cap in a file outside the plan's list)
**Impact on plan:** none on scope; every artifact and truth is delivered. Three mechanisms differ from the plan's text and are what makes it work: enemies without a rally, the deferred removal of a downed enemy, and the quest authority as the plot's real switch.

## Issues Encountered

- **`coopDrawsWholeWave` failed in its first full browser run** (66 PASS, 1 FAIL): the ten extra enemies the check puts into the room were placed in two layers 40 apart at y 260 — above the ceiling (150) and inside each other's airframes — and all ten collided in their first sim step, so the page had six bots to draw, not seventeen. Reproduced headless in a second (ten collisions at frame 1), the placement changed to one row 150 apart at flying height, confirmed on a live page (17 of 17 drawn), and the rerun passed (67 PASS). The page's code was not changed between the runs.
- **Two full browser runs took longer than ten minutes** here; they were run in the background and read from their logs.

## Known Stubs

- `server/sim/waves.mjs` line 70 — `livesUsed` is a constant 0 and `kind` always `'wing'`: the pool (plan 06) and the ground and boss waves (plans 06, 07) fill them. Until then the results always read "0 lives used", an S is always open to a fast run, and the run's `'lost'` state is never reached. Recorded as entry 1 of `.planning/WINDOWS.md`; mark it fixed when plan 06 lands (`gsd-tools windows fixed 1`).
- `COOP_XP.boss`, `COOP.poolPerHuman`, `loneWolfPoolBonus`, `reinforceMs`, `reinforceCount`, `kitRadius` and `objectiveWaves()` are declared for plans 06 and 07 and have no reader yet.

## Notes for later plans

- **The run's API.** `createWaveRun({ rules, humans, rng, sim, world, centroid? })` → `state`, `w`, `step(dtMs, ctx)`, `snapshot()`, `result()`, `isEnemy(name)`, `enemyNames()`, `onEnemyDown(id)`, `_debugNow(ms)`. Events of `step()`: `'release' { alive, queued }`, `'cleared' { w }`, `'breather' { w, left }`, `'won' { w }`, `'wave' { …snapshot }`. The server (`stepRun`) broadcasts `WAVE = run.snapshot()` for every event but `'cleared'`, which pays the wave's XP. `ctx` is `{ centroid, humans }` today.
- **Never remove a bot inside a sim step.** `simEvent`'s `botDown` runs inside `sim.step` (combat's bullet loop among others). `onEnemyDown` only marks; `step()` removes. Plan 06's `onEnemyDown(id, p)`: the bot's record is still in `room.sim.bots` when `simEvent` runs and until the run's next step, so its last position is readable there.
- **Plan 06 (pool, kits, formation).** Turn `livesUsed` and `kind` (waves.mjs line 70) into state. `fillTeams(room)` is the list of teams the director fills — empty in a lone-wolf room; `syncBots` passes the director the run's enemy names. Allied bots are plain TDM bots today (rally to the centre pole, farm): see `deferred-items.md`. A lost run needs `'lost'` in `step()`'s early return (already there) and an `endMatch(room, 'lost', null)` beside `'won'` in `stepRun`.
- **Plan 07 (boss).** `bossCleared` is set when the last wave is cleared, whatever it was. `COOP_XP.boss` has no payer yet. `RULES.bosses` is true on the host's page only (plot.js), and no page is the quest authority, so the boss must be spawned by the wave code. The boss relay's browser checks are the `?mp=pvp&room=boss` section (`mpNoQuestPlot`, `plotBossOnGuestAndHit`, `plotMinionsBiteGuest`, `plotBossRewardShared`).
- **Plan 08 (vote, career, dialog).** `clearRun(room)` runs at every warmup and live: a retry must be set up after it. `renderRunEnd(el, m, career)` rebuilds `#match-end`; `.me-next b` is the countdown `match.js` fills. The MATCH end of a run has `winner: null`, `reason: 'won' | 'time'`. `rooms.js` still prints a co-op row as "30 kills · …" and offers Max humans up to 10 (`deferred-items.md`); `/rooms` already carries `wv`, `lw`, `df`.
- **Plans 09 / 10 (rotation).** Fixed at `startSim` and to be rebuilt at a mode switch: the sim's `maxChasers`, the director's `fill`, `room.simRng`. Per-mode state to clear: `room.run` (`clearRun`). `join` reads `MODES[room.mode].humanTeam`. On the page `startWaveHud` runs only when the page's own mode is a wave run at load, and `setQuestAuthority(false)` / `mission: false` are set once for every mode. `scoreboard.js` still says Red / Blue in a co-op room.
- **Plan 11 (docs).** MULTIPLAYER.md needs: co-op as the wave run, `MSG.WAVE`, the rules wv / lw / df, the run fields of MATCH end, `COOP_XP`, the removal of QUEST / UNIT_SPAWN, and `humanTeam` / `teamNames` / `fill`. The protocol version stays 13 (plan 01 raised it for the phase).
- **Tuning.** Every number is in `COOP` (src/net/coopRun.js); `waveCurveTable` pins the table and must be edited with it. The enemies' chaser cap is `3 + difficulty` in `startSim`.
- **Tests.** mp-server's co-op section has `upload(c, key)`, `sweep(key)`, `wing(w, h, n)`, `team(key, t)`. A co-op room with a manifest has allies that fight, so enemy counts fall on their own: read counts right after the event, or sweep. `room.run._debugNow(COOP.breatherMs)` ends a breather at the next tick. A bot added by hand must be below the ceiling (y 150) and about 150 from the next one. On the page: `_waveApply(m)` goes through the WAVE handler; `M.handleMatch({ phase: 'end', kind: 'run', … })` shows results.
- **Sides of the map.** North is +z (where Blue starts in the team modes), east is +x — as `ui/bossHud.js` names bearings.
- **COOP-01 and COOP-03 stay unchecked in REQUIREMENTS.md**: `requirements.ready-ids` reports both blocked (later plans declare them too).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 04-06 (the pool, medkits, the ground objective, the allied formation): the run, its events and its wire message are in place.
- Open for the Phase 4 playtest: the pacing of the first waves against a human (coverage D9), the look of the banner and the results (D10), the plan's flagged assumptions (OQ 11, A2, A5, A6, A19), and the five items this plan logged in `deferred-items.md` — above all that no multiplayer page shows the base-conquest mission any more.

## Self-Check: PASSED

- Created files exist: src/net/coopRun.js, server/sim/waves.mjs, src/mp/waveHud.js; modified files exist: src/net/protocol.js, server/sim/roomSim.mjs, server/sim/botDirector.mjs, server/server.mjs, src/mp/index.js, src/mp/match.js, src/mp/careerLink.js, src/mp/plot.js, src/mp/bots.js, src/mp/mp.css, tests/mp-sim.mjs, tests/mp-server.mjs, tests/mp-browser.mjs
- Commits are ancestors of HEAD: 388c6d1, 52da61c, 75eb0c4 (measured: 3 commits since 6faa5ba)
- Untouched since 6faa5ba: `src/game/quests.js`, `src/sim/`, `tests/fixtures/`, `index.html`, `package.json`, `package-lock.json` (`git diff --quiet` exits 0)

---
*Phase: 04-capture-the-flag-co-op-waves-and-rotation*
*Completed: 2026-10-11*
