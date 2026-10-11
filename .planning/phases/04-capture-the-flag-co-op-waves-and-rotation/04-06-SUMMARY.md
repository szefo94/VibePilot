---
phase: 04-capture-the-flag-co-op-waves-and-rotation
plan: 06
subsystem: multiplayer
tags: [coop, wave-run, respawn-pool, spectate, ready-skip, medkits, ground-objective, reinforcements, allied-formation, balance-harness, server-bots]

# Dependency graph
requires:
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "plan 05 — the wave run (createWaveRun, its events and WAVE), the shared curve (COOP, composeWave, objectiveWaves), fillTeams / startRun / stepRun / clearRun, waveHud.js; plan 04 — the generic objective seam in roomSim (think every 20 frames, targets also asked about a held target); plan 03 — bot.spec and `rally: false` bots"
  - phase: 01-server-run-bots-in-tdm
    provides: "RoomSim / BotDirector over the shared ace brain, the server's unit table (world.unit, damageUnit), bots farming ground units, the sim-bench checksums"
provides:
  - "server/sim/waves.mjs: the pool (pool, livesUsed, the clean-wave bonus, the lone-wolf allowance), onHumanDown(key) → { respawn }, onHumanJoin(key, count, bench), onHumanLeave(key), onReady(key, livingKeys), the bench brought back by the 'breather' event's `revive`, 'lost', 'revive' (a life spent on a waiting pilot), medkits (kits in the snapshot, 'kit' events), the ground objective (`objective`, 'objective' and 'reinforce' events, kind 'ground'), onEnemyDown(id, p), _debugPool; KIT_RING, KIT_LIFT, KIT_ROOF, KIT_MAX"
  - "server/sim/roles.mjs: createAllyObjective({ sim, run, team?, proxies? }); ALLY_OFFSETS, ALLY_PATROL, ALLY_REJOIN, ALLY_HOME_PATROL, ALLY_SEARCH, ALLY_BOMB_R"
  - "server/sim/roomSim.mjs: setFarmFilter(ids | null)"
  - "server: c.spectating / c.late, respawnAt Infinity, benchIfPoolEmpty, tellPool, joinRun, unbench, livingKeys, the MSG.READY handler, the run's ctx (keys, humansAlive, humansPending, livingKeys, waiting, allies, planes), kit delivery, MATCH end with reason 'lost', the allied layer attached in startSim"
  - "protocol: MSG.READY; WAVE pool / livesUsed / ready / spectating / revive / kits / kit / objective / reinforce; DOWN spectate"
  - "src/net/coopRun.js: describeObjective(side); COOP.objectiveReach, objectiveRadius, objectiveMinUnits, objectiveMaxUnits"
  - "src/mp/waveHud.js: the pool line, the READY button and Enter, spectating (camera follow), medkit models / radar / repair on the server's word, the base's line and radar targets, the ground announcement; _waveDebug's pool, ready, benched, follow, line, objective, kits"
  - "tests/helpers/world.mjs: hillyWorld({ cluster }), CLUSTER; tests/wave-balance.mjs and `npm run balance:waves`"
affects: [04-07, 04-08, 04-09, 04-10, 04-11]

# Actuals (#2632) — estimateTokens scale: chars/4 over the realized diff (git diff e9aead5..8c83541 outside .planning, changed lines only: 151234 chars)
actuals:
  tokens: 37808
  tasks: 3
  commits: 3
plan_head_before: e9aead5fba3bce4f98fae18574430a9470098431
plan_head_after: 8c83541ecb5db02d8c68b6592cbde783b6a9847c

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A shared resource that only the server counts: the run decides at the death (onHumanDown → { respawn }), the server turns a refusal into a state of the connection (respawnAt Infinity, spectating) and one field of the existing message (DOWN spectate)"
    - "Pickups a mode owns itself: a list in the mode's state machine, taken by the server from accepted poses and announced with the taker's key — never a client claim, never the sim's shared pickup list"
    - "An objective made of units the server already owns: the mode reads the unit table's HP and adds nothing to the wire but ids"
    - "A second objective layer on the seam of plan 04: createAllyObjective writes patrol, waypoint and farms only, and narrows farming through one sim-wide filter"
    - "A balance report that reuses the server's own modules headless, with bots standing in for humans and saying so in its first lines"

key-files:
  created:
    - tests/wave-balance.mjs
  modified:
    - server/sim/waves.mjs
    - server/sim/roles.mjs
    - server/sim/roomSim.mjs
    - server/server.mjs
    - src/net/protocol.js
    - src/net/coopRun.js
    - src/mp/waveHud.js
    - src/mp/mp.css
    - tests/helpers/world.mjs
    - tests/mp-sim.mjs
    - tests/mp-server.mjs
    - tests/mp-browser.mjs
    - package.json

key-decisions:
  - "04-06: the wing shares a pool of 3 lives a human (4 in a lone-wolf room), +1 after every wave cleared without a human loss; only a death in a live wave takes a life (never one in the breather or the results, never an allied bot's); at an empty pool the pilot is benched — DOWN spectate: true, respawnAt Infinity — until the breather's `revive`; the run is lost (MATCH end, reason 'lost') when nobody flies or is on the way back and the pool is at 0, and with a life left and nobody flying one waiting pilot is sent up for it"
  - "04-06: a pilot who joins during a wave is benched until the breather and takes an allied bot's place only then (c.late); the pool grows by one only for a wing larger than the run has had, so leaving and joining again is worth nothing; with nobody else flying (a room that stood empty) the joiner flies at once"
  - "04-06: READY (MSG.READY, the banner's button or Enter) is counted by the server only, from a living pilot, once a breather; the breather ends when every pilot who is not benched is ready, also when the last pilot who was not leaves"
  - "04-06: medkits are the run's own list: one for every pilot of the wing (humans present and allied bots) on a ring of 40 around where the wave's last enemy fell, at least 60 over the ground, taken within 25 by the first friendly plane — one a pilot a breather — and gone with the next wave; the server says who took which (WAVE kit), repairs a bot itself, and a human's page repairs itself on that word only"
  - "04-06: waves 3 and 6 (never the last) have a ground objective when the map has one: the hostile ground units still standing within 250 of the one nearest the point 1200 from the wing on the wave's side — at least two, the nearest six at most, plus what protects them; the wave is cleared when the wing and the base are both down, and while a unit stands two more enemies join every 25 s (weak up to wave 3, average after; at most 12 waiting). A base used up is a plain wing (R7, accepted)"
  - "04-06: a co-op wing's bots fly createAllyObjective: a loose formation on the nearest living human (their patrol is their place behind it, called back from 300), no rally, a lost target searched 3 s; they bomb nothing but a ground wave's base, while it stands and their human is within 800 of it; with no human in the air they circle the wing's start"
  - "04-06: tests/wave-balance.mjs (npm run balance:waves) flies the curve headless with medium bots standing in for humans — a report for comparing curves, never a gate and never the curve's source (Pitfall 11)"

patterns-established:
  - "Server checks of a run hold a breather open with run._debugNow(-600000) and end it with READY or _debugNow(COOP.breatherMs); a ground wave is ended on the server by setting its units' HP to 0 in the unit table"
  - "A browser check that needs a second human uses a bare WebSocket from the test process (HELLO, then nothing): it never moves and never goes down"
  - "A test world's units stand on the surface (the sea or the terrain): a bot's bomb bursts there, and a unit in mid-air is out of its reach"

requirements-completed: [COOP-01, COOP-02, COOP-03]

coverage:
  - id: D1
    description: "The shared pool: 3 lives a human (4 in a lone-wolf room), a human down in a wave takes one and respawns, at an empty pool the next one stays down, +1 after a wave without a human loss and none after one with a loss; a death in the breather takes nothing; a key that is no present human changes nothing; an allied bot's death takes nothing"
    requirement: COOP-02
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#waveRunPool, waveRunLoneWolfPool"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#coopPoolDown, coopSpectateJoin (an ally's death), coopReadySkip (a death in the breather)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The lost run: lost only when the last pilot goes down with the pool at exactly 0 and nobody has a respawn pending — one pilot alive or on its way back is not a loss; the match ends as a run that was not won (reason 'lost', no win bonus), nobody stays benched through the results, and the next run starts with a full pool"
    requirement: COOP-02
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#waveRunLost"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#coopLost, coopPoolDown (one pending, one benched: no loss)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The breather: everyone benched comes back when it starts (the event names them; a wave cleared in the step its last pilot fell is cleared, not lost), and it is skipped when every living pilot is ready — one short is not enough, a second READY of one pilot is nothing, READY in a wave or from a pilot who is down is nothing"
    requirement: COOP-01
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#waveRunReadySkips, waveRunCasualtiesReturn"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#coopReadySkip, coopPoolDown (the benched pilot returns), coopWaveClears"
        status: pass
    human_judgment: false
  - id: D4
    description: "Joining during a wave: WELCOME with the run, then the pilot's own DOWN with spectate and no SPAWN; the pool grows by one, not three, and not again for the same pilot joining again; the wing keeps its allied bots until the breather, when the newcomer flies and the weakest bot leaves"
    requirement: COOP-02
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#waveRunJoin"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#coopSpectateJoin, coopWelcome, coopEnemiesSpawn"
        status: pass
    human_judgment: false
  - id: D5
    description: "Medkits on the server: one for every pilot of the wing on a ring of 40 around the last enemy's point, 60 over the ground, inside the map; taken within 25 (exactly at the radius counts) by the first friendly plane, one a pilot a breather, never by an enemy and never by a client's message; a bot taker is repaired to its max HP; gone when the next wave starts; none after the last wave"
    requirement: COOP-01
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#waveRunKits"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#coopKitHeals"
        status: pass
    human_judgment: false
  - id: D6
    description: "The ground objective: wave 3 of six (and wave 6 of eight, never the last) names the map's enemy base nearest the wave's side; the wave stays open while a unit stands, two more enemies come every 25 s of the run's clock within the caps, each unit down is told, and the wave is cleared when the wing and the base are both down; a base with fewer than two units standing — used up earlier — is a plain wing (R7)"
    requirement: COOP-01
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#waveRunObjective, waveRunObjectiveDepleted"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#coopObjectiveOnServer"
        status: pass
    human_judgment: false
  - id: D7
    description: "The wing's bots: each one's patrol is its place behind the nearest living human, never TDM's pole; ten seconds in all four are within 500 of it, and over the next 110 s within 700 of it at least 80 % of the frames (measured: all of them); they hold over the wing's start with the human down; they bomb only a ground wave's base, only while it stands and their human is at it — never the map's other units — and nothing in a plain wave; the run's enemies are untouched"
    requirement: COOP-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#coopAlliesStickToHumans, coopAlliesBombObjective"
        status: pass
    human_judgment: false
  - id: D8
    description: "The page: the wing's lives beside the wave banner as the server has them (red at one a pilot or fewer); in the breather the READY button — 44 px, a real click, then a real Enter — reaches the server, which starts the next wave for a wing that is all ready and holds it for one that is not; a benched pilot's camera orbits a living pilot of the wing under 'SPECTATING <name> · WAVE n / N' and it flies again at the breather"
    requirement: COOP-02
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#coopPoolHud, coopWaveHud"
        status: pass
    human_judgment: false
  - id: D9
    description: "The page: the server's medkits are drawn where it has them (box, halo, beam; turning, still with reduced motion) and ringed on the radar; flying through one repairs this pilot in full on the server's word and that kit is gone; a kit someone else took repairs nobody here and a kit that is no kit is not drawn (no markup runs); a ground wave shows its base under the wave, rings its standing units as TARGET and is announced by its base"
    requirement: COOP-01
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#coopMedkitDrawn"
        status: pass
    human_judgment: false
  - id: D10
    description: "The tuning harness: npm run balance:waves prints clear rate, proxy downs and seconds per wave for humans 1, 3, 5 and difficulty 0..2, and one JSON line with --json; its first lines say that proxies lose where humans win"
    requirement: COOP-03
    verification:
      - kind: other
        ref: "node tests/wave-balance.mjs --humans 1 --difficulty 0 --runs 1 --cap 60 --json | grep -c '\"kind\":\"wave-balance\"' → 1; npm run balance:waves (54 rows, 3.5 s)"
        status: pass
    human_judgment: false
  - id: D11
    description: "TDM, capture the flag and single-player untouched: the farm filter defaults to none and the allied layer is attached in wave-run rooms only (sim-bench checksums unchanged), the golden aceTrace is exact and single-player loads no multiplayer module"
    verification:
      - kind: other
        ref: "node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json → 8064f2ec; --team-size 8 → 48496a95"
        status: pass
      - kind: integration
        ref: "npm run test:mp (302 PASS)"
        status: pass
      - kind: e2e
        ref: "npm run test:browser -- aceTrace spNoMp startup"
        status: pass
    human_judgment: false
  - id: D12
    description: "How it plays (the plan's human check): the pool's pressure from 3 lives down, watching the allies from the following camera at 0, wave 3's base with two reinforcements every 25 s and the allies bombing it with you, whether the medkits are big, glowing and easy to find, READY alone skipping the breather"
    requirement: COOP-02
    verification: []
    human_judgment: true
    rationale: "Pool pressure, medkit theatre and formation feel are design judgments the headless harness cannot make (Pitfall 11); planned for the Phase 4 playtest (human_verify_mode end-of-phase). Three screenshots of a live co-op page were looked at during execution (one desktop viewport); a wing's bots still clear a wave around a human who does not fight (deferred-items.md)"

# Metrics
duration: 1h 25m
completed: 2026-10-11
status: complete
---

# Phase 4 Plan 06: The run's pressure Summary

**A co-op wave run can now be lost: the wing shares a pool of lives the server counts, a pilot with none left watches from the bench until the breather, the breather leaves medkits where the wave ended and can be skipped by READY, waves 3 and 6 carry an enemy base that calls reinforcements, and the allied bots fly a formation on their humans instead of TDM's patterns.**

## Performance

- **Duration:** 1h 25m
- **Started:** 2026-10-10T23:59:59Z
- **Completed:** 2026-10-11T01:24:44Z
- **Tasks:** 3 of 3
- **Files modified:** 14 (1 created, 13 modified) — exactly the plan's `files_modified`

## Accomplishments

- **The pool.** 3 lives a human (4 in a lone-wolf room), one more after every wave without a human loss. A death in a wave takes one; at an empty pool the pilot is benched until the breather; the run is lost when nobody flies and no life is left.
- **The breather.** Everyone benched comes back when it starts; READY from every living pilot ends it at once.
- **Joining mid-wave.** The newcomer watches the wave and takes an allied bot's place at the breather; the pool grows by one.
- **Medkits.** One for every pilot of the wing where the wave's last enemy fell; the server says who took which.
- **The ground objective.** Waves 3 and 6 name an enemy base of the map's own units; while it stands it calls two more enemies every 25 s.
- **The wing's bots.** A loose formation on the nearest living human; they bomb a ground wave's base with their human and nothing else.
- **The page.** The pool beside the wave banner, the READY button and Enter, a following camera for a benched pilot, the medkit model and its radar rings, the base's line and targets, the ground announcement.
- **The harness.** `npm run balance:waves` reports the curve headless in a few seconds.

## Task Commits

1. **Task 1: the pool and the breather — lives, clean-wave bonus, lone wolf, READY skip, the fallen return, the lost run, mid-run spectating** — `f0bb8ac` (feat)
2. **Task 2: medkits in the breather and the ground objective with reinforcements** — `16c0b54` (feat)
3. **Task 3: allies fly with the humans; tests/wave-balance.mjs** — `8c83541` (feat)

The tasks carry `tdd="true"`; `workflow.tdd_mode` is false, so each task is one commit. The checks of each task were written first and seen failing before its code (Task 1: `a.run.onHumanDown is not a function`).

## Files Created/Modified

- `server/sim/waves.mjs` — the pool, the bench, READY, 'lost' and 'revive', medkits, the ground objective and its reinforcements
- `server/sim/roles.mjs` — `createAllyObjective` and its constants
- `server/sim/roomSim.mjs` — `setFarmFilter`
- `server/server.mjs` — the pool at a death, the bench, a mid-wave join, READY, the run's context, kit delivery, the lost run, the allied layer
- `src/net/protocol.js` — `MSG.READY`; the WAVE and DOWN fields; the co-op mode's description
- `src/net/coopRun.js` — `describeObjective`; four `COOP.objective…` numbers
- `src/mp/waveHud.js`, `src/mp/mp.css` — the pool, READY, spectating, medkits, the base
- `tests/helpers/world.mjs` — `hillyWorld({ cluster })`, `CLUSTER`
- `tests/mp-sim.mjs`, `tests/mp-server.mjs`, `tests/mp-browser.mjs` — the checks under Verification
- `tests/wave-balance.mjs` (new), `package.json` — the harness and its script

## Verification

| Command | Result |
|---------|--------|
| `npm run lint` | pass (before every commit and on the final HEAD) |
| `npm run check` | pass — 141 modules, preload list 113 modules |
| `npm run test:mp`, Task 1's tree | pass — 295 PASS, 0 FAIL |
| `npm run test:mp`, Task 2's tree | pass — 300 PASS, 0 FAIL |
| `npm run test:mp`, Task 3's tree (the final code) | pass — 302 PASS, 0 FAIL |
| `npm run test:sim`, final HEAD | pass |
| `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` | `"checksum":"8064f2ec"`; with `--team-size 8` `"checksum":"48496a95"` — on all three trees: unchanged, as expected |
| `npm run test:mp-browser`, Task 1's tree | pass — 69 PASS, 0 FAIL |
| `npm run test:mp-browser`, Task 2's tree, run 1 | 69 PASS, **1 FAIL** (`coopPoolHud` — see Issues Encountered) |
| `npm run test:mp-browser`, Task 2's tree, run 2 (after the fix) | pass — 70 PASS, 0 FAIL |
| `npm run test:mp-browser`, Task 3's tree (the final code) | pass — 70 PASS, 0 FAIL |
| `npm run test:browser -- aceTrace spNoMp startup`, final HEAD | pass — 3 PASS; `tests/fixtures/` untouched |
| `node tests/wave-balance.mjs --humans 1 --difficulty 0 --runs 1 --cap 60 --json \| grep -c '"kind":"wave-balance"'` | 1 |

`pickerCountsPlayersAndBots` (the known PvP race) passed in all four full browser runs. The full single-player suite (`npm run test:browser`, 78 probes) was not run: `git diff e9aead5 HEAD` touches `src/net` and `src/mp` only in `src/`; the three probes above cover the golden trace, the no-multiplayer check and start-up.

Acceptance criteria of all three tasks were re-run as greps on the final HEAD and hold (waves.mjs: `onHumanDown` 4, `onReady` 4, `type: 'kit'` 2, `objectiveWaves(` 2; server.mjs: `spectating = true` 2, `onHumanDown(` 1, `onReady(` 1, `createAllyObjective(` 1; protocol.js `READY: 'ready'` 1; waveHud.js: `wave-ready` 1, `_gameOverPos` 4, `_healPlayer(` 1, `MEDKIT` 2; roomSim.mjs `setFarmFilter` 5; world.mjs `cluster` 4; roles.mjs `export function createAllyObjective` 1; package.json `balance:waves` 1; wave-balance.mjs `Pitfall 11|proxies lose` 2).

New checks — mp-sim: `waveRunPool`, `waveRunLoneWolfPool`, `waveRunReadySkips`, `waveRunCasualtiesReturn`, `waveRunLost`, `waveRunJoin`, `waveRunKits`, `waveRunObjective`, `waveRunObjectiveDepleted`, `coopAlliesStickToHumans`, `coopAlliesBombObjective`; mp-server: `coopPoolDown`, `coopSpectateJoin`, `coopReadySkip`, `coopLost`, `coopKitHeals`, `coopObjectiveOnServer`; mp-browser: `coopPoolHud`, `coopMedkitDrawn`. Three checks of plan 05 were adapted: `coopWelcome` (the run in WELCOME carries the pool), `coopEnemiesSpawn` (a late joiner keeps the wing's three bots until the breather; the room's sim has the allied layer) and `coopWaveClears` (the breather brings the late joiner in).

A look at the result: three screenshots of a live co-op page (a throwaway script outside the repo) — the breather with the pool and the READY button, the medkits from 90 and from about 580 units (boxes with red crosses, pink halos and beams; the radar's "+ MEDKIT"), and wave 3 on seed 4242 with "DESTROY THE BASE · 5 / 5 LEFT" and COMMAND's "Wave 3: base to the north — destroy it". Seen there: at 1000 px with the debug panels open the banner overlaps the roster chip (as in plan 05), and on a pilot's very first flight the controls hint covers part of the READY button for its twelve seconds — the shot was taken four seconds into the flight, earlier than a wave can end in play.

### Measurements

**The wing's bots with a human who never shoots** (a throwaway script: hillyWorld, one scripted human circling its start, four allies, a five-wave run with every breather skipped, 240 s, seeds 1–4):

| | Allies within 700 of the human | Mean distance | Nearest an ally came to TDM's pole | Wave 1 cleared at | Waves cleared in 240 s |
|---|---|---|---|---|---|
| Without the layer (the director's TDM bots, as plan 05 left them) | 28–45 % of the time | 784–967 | 1–30 | 44–78 s | 3–4 |
| With the allied layer | 86–98 % | 307–443 | 146–592 | 20–59 s | 4–5 |

They stay with the human and no longer fly to the middle. They still clear the waves without the human firing — logged in `deferred-items.md`.

**The allies bombing a base** (four allies, the human circling the test base of four 60-HP tanks, seeds 73–75): destroyed in 47–61 s with bombs, napalm and guns.

**The harness's baseline** (`node tests/wave-balance.mjs --humans 1 --difficulty 0 --runs 1 --cap 120`):

```
 h  df  wave  wing (ace/avg/weak)  reached  clear %  proxy downs  seconds
 1   0     1  3 (0/0/3)                1/1      100            0     35.2
 1   0     2  3 (0/1/2)                1/1      100            1       32
 1   0     3  5 (0/1/4) + base         1/1        0            0        –
 1   0     4  4 (1/2/1)                0/1        0            –        –
 1   0     5  3 (1/2/0)                0/1        0            –        –
 1   0     6  5 (1/3/1)                0/1        0            –        –

 h  df  won  lost  cut off  mean lives used  mean seconds
 1   0    0     0        1                1           120
```

The full default run (`npm run balance:waves`: 9 combinations × 3 seeds, 600 s cap, 3.5 s of wall time): waves 1 and 2 are cleared in every run for one and three humans; no proxy wing of three clears wave 4 and none of five clears wave 3, and one run of 27 is won (one human, difficulty 1). Read it as the harness's first lines say: proxies lose where humans win.

What the tests do not cover:

- **A real run.** No check flies a wave with a pilot who shoots; server checks down enemies through the sim and end breathers with READY or the run's test clock. How the pool feels is the plan's human check (coverage D12).
- **Two browsers in one run.** The page checks use one page; the second pilot of `coopPoolHud` is a bare connection. A late joiner's own page (the DOWN that follows its WELCOME) is covered on the server only.
- **A real ground wave on the page end to end.** The page's base line, radar targets and announcement are checked with a WAVE handed to the page; the server's side is `coopObjectiveOnServer`. A human destroying the base in the browser is not flown.
- **Phones.** The READY button is 44 px by its stylesheet and measured so on a desktop viewport; no phone viewport was looked at.
- **Reinforcement placement.** That they appear on the wave's arc and clear of other aircraft is plan 05's `place()`, not re-measured for reinforcements.

## Decisions Made

- **The pool is sized once and grows only for a larger wing.** `onHumanJoin(key, count)` adds a life when the room holds more humans than the run has had; a pilot who leaves and joins again gets none (the plan's "pool + 1 on a join" could be farmed).
- **A lone joiner flies at once.** With nobody else in the air or on the way back — a room that stood empty — the newcomer is not benched: there is nobody to watch, and in a lone-wolf room nobody to end the wave.
- **A life is spent on a waiting pilot rather than left unused.** Nobody flying, a life in the pool and a pilot on the bench (the last flier left the room): the run sends one up ('revive'). Without it such a room could stand still until the wave's enemies gave up.
- **A cleared wave beats a lost one in the same step.** When the wing's last pilot and the wave's last enemy fall together, the wave is cleared and the breather brings the pilot back.
- **Nobody is benched through the results.** At a run's end — won, lost or out of time — every benched pilot is released; the next warmup places everyone anyway.
- **An empty room's run does not step.** Nothing moves and nobody is there to lose it.
- **One medkit a pilot a breather.** There is one kit for each pilot, so a plane that flies through two takes one; a pilot at full HP who flies through a kit still uses it up.
- **The kits' ring is moved in from the map's edge whole**, never squeezed against it, and a kit is never above the ceiling less 10.
- **Kit ids are unique in a run** (`k0`, `k1`, … counting on), not `k0 …` again every breather: a page can never mistake a new kit for one it has already seen go.
- **A base is six units at most** (`COOP.objectiveMaxUnits`), the nearest to its middle, plus any unit that protects one of them. Seed 4242 has clusters of up to twelve hostile ground units of 120–200 HP: an uncapped base at wave 3 would be most of a run for one pilot. To confirm at the playtest.
- **The announcement names where the base lies** (`objective.side`: the bearing from the wing to the base), not the side the wave's wing comes from — in `waveRunObjective` the wing comes from the south and the base lies north.
- **The allies bomb only with their human at the base** (`ALLY_BOMB_R` 800). The plan turns their farming on for the whole of a ground wave; the brain looks for units within 1800, so they would have left the formation and taken the base down alone.
- **The allies search a lost target for 3 s**, not the brain's 10 (`ALLY_SEARCH`), then return to their place.
- **Reinforcements are one call a step.** A clock that jumps several periods (a test, a stall) brings two enemies, not two for every period missed.
- **COMMAND also says** when the pool reaches 0, when a breather has medkits, when the base calls for help and when it is destroyed.
- **The banner is three parts** (`.wave-main`, `.wave-pool`, `.wave-objective`) and the button; `_waveDebug().text` is still the wave's line alone.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] A join's extra life could be farmed (threat T-04-22)**
- **Found during:** Task 1 (writing `onHumanJoin`)
- **Issue:** the plan adds a life for every mid-run join. A pilot down at an empty pool — or anyone — could leave and join again for a fresh life each time.
- **Fix:** the pool grows by one only when the room holds more humans than the run has had so far (`sized`).
- **Files modified:** server/sim/waves.mjs, server/server.mjs
- **Verification:** `waveRunJoin` (the same count again: no life), `coopSpectateJoin` (the same pilot leaves and joins: the pool stays 7)
- **Committed in:** f0bb8ac

**2. [Rule 1 - Bug] A benched pilot with nobody flying could never come back**
- **Found during:** Task 1 (walking the pool's states)
- **Issue:** the plan loses the run only at pool 0. A pilot who joined during a wave is benched with a life in the pool; if the only flier then leaves, nobody flies, nothing is lost and — in a lone-wolf room — nobody ends the wave. The same for a newcomer to a room that stood empty mid-wave.
- **Fix:** with nobody flying or pending and a life left, the run spends it on a waiting pilot (`'revive'`); a joiner with nobody else flying is not benched; and the run does not step while the room is empty.
- **Files modified:** server/sim/waves.mjs, server/server.mjs
- **Verification:** `waveRunLost` (the life is spent, the pilot named; nobody waiting: nothing)
- **Committed in:** f0bb8ac

**3. [Rule 1 - Bug] A pilot who left stayed on the bench and in the READY count**
- **Found during:** Task 1 (`coopSpectateJoin` failed on its first run: the breather's `revive` named a pilot who had left)
- **Issue:** the run keeps keys; nothing told it about a leave.
- **Fix:** `onHumanLeave(key)` from `leave()`, and every step drops benched and ready keys that are no longer among `ctx.keys`. A breather also ends when the last pilot who was not ready leaves.
- **Files modified:** server/sim/waves.mjs, server/server.mjs
- **Verification:** `waveRunJoin`, `waveRunReadySkips`, `coopSpectateJoin`
- **Committed in:** f0bb8ac

**4. [Rule 1 - Bug] The fill would have replaced a fallen pilot with a bot**
- **Found during:** Task 1
- **Issue:** the plan counts `!c.spectating` humans for the allied fill. A pilot benched at an empty pool is spectating too, so the next join or leave would have added an allied bot in its place, and the breather taken it away again (with its name and its stats row).
- **Fix:** only a pilot who joined during the wave is left out (`c.late`); a fallen pilot keeps its place.
- **Files modified:** server/server.mjs
- **Verification:** `coopSpectateJoin` (three allies during, two after), `coopPoolDown`
- **Committed in:** f0bb8ac

**5. [Rule 1 - Bug] A death in the results would have taken a life and benched the pilot for good**
- **Found during:** Task 1
- **Issue:** after a time-limit loss the run still reads 'wave'; the plan's `onHumanDown` gate is the run's state alone, and nothing steps the run during the results to bring a benched pilot back.
- **Fix:** the server asks the run only while the match scores (`scoring(room)`), and releases the bench when the match ends.
- **Files modified:** server/server.mjs
- **Verification:** `coopLost` (both fly again under the results)
- **Committed in:** f0bb8ac

**6. [Rule 2 - CLAUDE.md quality gate] A browser check for Task 1's page code, in Task 1's commit**
- **Found during:** Task 1
- **Issue:** the plan has no browser check for the pool line, the READY button and Enter, or spectating (its one browser check is Task 2's), but threat T-04-20 has a page side and the project's gate wants the relevant suite at every commit.
- **Fix:** `coopPoolHud` (a real click, a real Enter, a second pilot as a bare connection, the camera on that pilot's plane).
- **Files modified:** tests/mp-browser.mjs (not in Task 1's file list; in the plan's)
- **Committed in:** f0bb8ac

**7. [Rule 1 - Bug] A READY's hold reached into the next breather**
- **Found during:** Task 2 (the first full browser run on its tree: `coopPoolHud` failed)
- **Issue:** Task 1 keeps the READY button off for one second after a press, so a second press sends nothing. The hold was not tied to the breather: a pilot whose READY started the next wave could not ready in a breather that began within that second. Reproduced outside the suite — Enter 56 ms after the click, in the next breather: button disabled, nothing sent; 1.7 s after: sent.
- **Fix:** the hold ends when the wave or its state changes; the check also waits for the button to be on offer.
- **Files modified:** src/mp/waveHud.js, tests/mp-browser.mjs
- **Verification:** the reproduction after the fix (Enter 115 ms after the click: sent); the two full browser runs that followed
- **Committed in:** 16c0b54

**8. [Rule 1 - Bug] The allies would have left their human for any base within 1800**
- **Found during:** Task 3
- **Issue:** the plan sets `ace.farms` for the whole of a ground wave. The brain then attacks the nearest unit of the filter within `RIVAL.farmRange` (1800) whenever no enemy pilot is close — the allies would have flown off and destroyed the base alone, which D-31 rules out by name.
- **Fix:** they farm only while their human is within 800 of a standing unit of the base (`ALLY_BOMB_R`); the farm filter is set for the whole wave as planned.
- **Files modified:** server/sim/roles.mjs
- **Verification:** `coopAlliesBombObjective` (the human 1000 away: no farming and no hit; at the base: all four farm, hits on the base's units only)
- **Committed in:** 8c83541

**9. [Rule 1 - Bug] The planned test base hung 70 units over the sea**
- **Found during:** Task 3 (`coopAlliesBombObjective` did not finish: one tank stood after 200 s)
- **Issue:** the plan puts `hillyWorld`'s cluster "near (300, 20, -300)"; the sea there is at −50. A bot's bomb bursts on the surface, out of reach of a unit in mid-air, so the allies had only their guns (measured: 189–330 s for four 60-HP tanks, bullets only).
- **Fix:** the test base stands on the surface, as `farmRoom`'s units do (47–61 s with bombs, napalm and guns).
- **Files modified:** tests/helpers/world.mjs
- **Committed in:** 8c83541

### Other differences from the plan's text

- **`onHumanJoin` takes the room's human count and whether to bench**, and returns `{ spectate }`; `onReady` returns whether it was news (the server sends WAVE only then). One set (`benched`) stands for the plan's `casualties` and `spectating`; the snapshot's `spectating` is that set.
- **`ctx` has more than the plan lists:** `keys` (who is present: the unknown-key rule) and `waiting` (the benched pilots in the room).
- **Events beyond the plan:** `'revive'`, `'reinforce'`; the WAVE carries `reinforce` and the objective's `side`.
- **`createAllyObjective` takes `team` and `proxies`** (the harness's stand-ins lead a formation and are never led); it has no `leaders` option on the server.
- **`ai.waypoint` is cleared at a new life** (the director's allied bots are TDM specs: their first leg was the centre pole) and **`ALLY_SEARCH`** shortens the search — the plan writes patrol, waypoint and farms only.
- **The radar names medkits and targets with a square** at the group's middle beside the rings: `ui/minimap.js` draws no label on a ring (`deferred-items.md`).
- **The medkit is twice its modelled size** but for the beam (box 12, halo 20–24): the halo then spans the pickup radius of 25.
- **The harness repairs the wing in the breather and skips it**, standing in for kits taken and READY; its proxies fly the brain's own patrol with radar, not a script.
- **Checks beyond the plan:** `coopPoolHud`; in `coopMedkitDrawn` the kits are the server's own and one is taken by flying through it, besides the plan's injected cases; `waveRunObjectiveDepleted` also has two bases to choose from.
- **`coopLost` clears one wave first**, so the end's XP line has something in it (objectives 50, win 0).

---

**Total deviations:** 9 auto-fixed (6 bugs in the plan's design or text, 1 bug of this plan's own Task 1 found by its Task 2 run, 2 missing critical: one threat mitigation, one quality-gate check)
**Impact on plan:** none on scope; every artifact and truth is delivered. Four rules differ from the plan's text and are what closes its gaps: the pool grows only for a larger wing, a life is spent on a waiting pilot when nobody flies, only a late joiner is left out of the fill, and the allies bomb only with their human at the base.

## Issues Encountered

- **`coopPoolHud` failed in the first full browser run on Task 2's tree** (69 PASS, 1 FAIL): the Enter key did not reach the server. Cause found by a reproduction outside the suite, not assumed: Task 1's one-second hold on the READY button outlived its breather, and that run pressed Enter in the next breather within the second (deviation 7). Task 1's own run had passed because its steps happened to take longer. Fixed in the page, the rerun passed (70 PASS), and so did the run on the final code.
- **`coopSpectateJoin` failed on its first run** (a pilot who had left was still benched; deviation 3) and **`coopAlliesBombObjective` did not finish on its first run** (the test base in mid-air; deviation 9). Both were this plan's new checks finding this plan's own gaps before a commit.
- **Each full browser run took about ten minutes or more**; they were run in the background, one at a time, with nothing alongside.

## Known Stubs

- `.planning/WINDOWS.md` entry 1 stays **open**. Its first half is gone: `livesUsed` is the pool's own count. What remains is the boss: `kind` (server/sim/waves.mjs line 126) is `'wing'` or `'ground'` and never `'boss'`, and the last wave is a plain wing whose clearing sets `bossCleared` (line 293) — plan 07.
- `COOP_XP.boss` is declared and has no payer yet (plan 07).

No stub of this plan's own: nothing it draws or sends is a placeholder.

## Notes for later plans

- **The run's API now.** `createWaveRun({ rules, humans, keys?, rng, sim, world, centroid? })` → `state`, `w`, `objective`, `step(dtMs, ctx)`, `snapshot()`, `result()`, `isEnemy`, `enemyNames`, `onEnemyDown(id, p)`, `onHumanDown(key)`, `onHumanJoin(key, count, bench)`, `onHumanLeave(key)`, `onReady(key, livingKeys)`, `_debugNow(ms)`, `_debugPool(n)`. Events: 'objective', 'reinforce', 'release', 'cleared', 'won', 'breather' (`revive`), 'lost', 'revive', 'kit', 'wave'. `stepRun` broadcasts a WAVE for every event but 'cleared'. `ctx`: `centroid, humans, keys, humansAlive, humansPending, livingKeys, waiting, allies, planes`.
- **Plan 07 (boss).** Make `kind` 'boss' in `spawnWave` (line 126) and decide what clears that wave: today "nobody in the air or waiting, and no objective left". `pickObjective` never gives the last wave an objective. The kits are not dropped after the last wave. `bossCleared` and `COOP_XP.boss` are as plan 05 left them. The allied bots cannot hurt a host-run boss; they will hold formation — `createAllyObjective` needs nothing for that.
- **Plan 08 (vote, retry, texts).** A retry "from the last wave with a fresh pool" needs a way to start a run at a wave: the pool is set at creation only (`_debugPool` is for tests). `c.spectating`, `c.late` and `respawnAt` are cleared at every warmup and at `endMatch`. Texts of this plan: the banner's lines, COMMAND's five new lines and the toast are in `src/mp/waveHud.js`; the kill feed's wording for a benched pilot and READY on a gamepad are in `deferred-items.md`.
- **Plans 09 / 10 (rotation).** The allied layer is attached in `startSim` for a wave-run room and must go (`sim.setObjective(null)`, `sim.setFarmFilter(null)`) when the mode leaves co-op; `c.spectating` / `c.late` belong in `resetForMode`. On the page `startWaveHud` adds a `frame` hook, a `radarBlips` hook and a `keydown` listener once; the medkits are cleared at 'warmup', 'end' and offline, but not at a mode change by itself. R7 applies with force there: a rotation room's TDM bots farm the bases the next co-op step would use.
- **Plan 11 (docs).** MULTIPLAYER.md needs: the pool and the bench (DOWN `spectate`), `MSG.READY`, the WAVE fields `pool, livesUsed, ready, spectating, revive, kits, kit, objective, reinforce`, MATCH end reason `'lost'`, the medkit rule, the ground objective and R7 (a room runs out of bases; a plain wave then), the allied formation, and `npm run balance:waves` with its caveat.
- **Tuning.** `COOP` holds the pool, the kit radius, the reinforcements and the four objective numbers; the kits' ring and lift are `KIT_RING` / `KIT_LIFT` in waves.mjs; the formation is the `ALLY_…` constants in roles.mjs. `waveCurveTable` still pins the curve only.
- **Tests.** mp-sim: `poolRun({ keys, rules, seed, world })` → `run, sim, sweep, ctx(o), clear(o), skip(o)`; `objectiveRun` (adds `foes`, `sweepOut`, `next`); `wingRoom` (a human on a circle with the director's allies and the layer; `step(n, each)`, `moveTo`, `setUp`). A step's `ctx.keys` prunes the bench: pass every key that should still be there. mp-server's co-op section has `pl(key, c)`, `pk(c)`, `lastWave(c)` and `flyTo(key, c, p)`. A co-op room with a manifest now has allies in formation on the humans, and a room with hostile ground units gets a ground wave at wave 3 — end it by setting the units' HP to 0. Hold a breather open with `run._debugNow(-600000)`.
- **Wire facts.** A benched pilot's `spectating` key is `'p<id>'`; a kit's taker is `'p<id>'` or a bot id; kit ids count on through a run; `objective.ids` are unit net ids (`g<n>`), `objective.side` is where the base lies from the wing.
- **COOP-01, COOP-02 and COOP-03 stay unchecked in REQUIREMENTS.md**: `requirements.ready-ids` reports all three blocked (later plans declare them too).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 04-07 (the boss wave): the run can be lost, has its breather and its pool, and its last wave is still a plain wing.
- Open for the Phase 4 playtest: the plan's human check (coverage D12), its three flagged assumptions (R7, A5 / the D-27 reading, the lone-wolf sizing), the base's cap of six units, and the four items this plan logged in `deferred-items.md` — above all that a wing's bots still clear a wave around a human who does not fight.

## Self-Check: PASSED

- Created file exists: tests/wave-balance.mjs; modified files exist: server/sim/waves.mjs, server/sim/roles.mjs, server/sim/roomSim.mjs, server/server.mjs, src/net/protocol.js, src/net/coopRun.js, src/mp/waveHud.js, src/mp/mp.css, tests/helpers/world.mjs, tests/mp-sim.mjs, tests/mp-server.mjs, tests/mp-browser.mjs, package.json
- Commits are ancestors of HEAD: f0bb8ac, 16c0b54, 8c83541 (measured: 3 commits since e9aead5)
- Untouched since e9aead5: `src/sim/`, `src/game/`, `src/player/`, `src/ui/`, `src/core/`, `tests/fixtures/`, `index.html`, `package-lock.json` (`git diff --quiet` exits 0)

---
*Phase: 04-capture-the-flag-co-op-waves-and-rotation*
*Completed: 2026-10-11*
