---
phase: 04-capture-the-flag-co-op-waves-and-rotation
plan: 07
subsystem: multiplayer
tags: [coop, wave-run, boss-wave, host-run-boss, server-held-state, host-handover, defeat-window, hit-budget, escort-wing, protocol-v13]

# Dependency graph
requires:
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "plan 05 — the wave run (createWaveRun, WAVE, COOP_XP.boss declared, the 'waves' match kind, the host-run boss and minion relay left in plot.js, RULES.bosses on the host's page only); plan 06 — the pool, the bench, the breather, the run's ctx, `stepRun` broadcasting every event, the allied formation"
  - phase: 03-pilot-career-and-match-loop
    provides: "payXp and the XP ledger, endMatch / enterPhase, the results screen"
  - phase: 01-server-run-bots-in-tdm
    provides: "RoomSim bots (the escort wing), BOT_HIT_BUDGET_PER_S, the host role (hostId, MSG.HOST)"
provides:
  - "protocol: BOSS_KINDS, BOSS_RULES { hpMax, defeatHpFrac, defeatWindowMs, hpMulPerHuman, escortMax }; WAVE kind 'boss' with boss / hpMul / escort; HOST { hostId, boss?: { kind, hp, maxHp, reborn? } }; WELCOME.boss; the BOSS / BOSS_HIT rules in their docs"
  - "server/sim/waves.mjs: the boss wave (kind 'boss', bossKind, hpMul, the escort wing), onBossDefeated() → { w, removed } | null, getters kind / bossKind / hpMul, _debugSkipTo(n, boss?)"
  - "server: room.boss { kind, hp, maxHp, phase, at, reborn, lowAt }, holdBoss, bossFlying, bossHandover, winRun, c.bossBudget; the BOSS handler's defeat acceptance and the resume order (HOST to the host alone)"
  - "src/entities/bosses.js: spawnBoss(kind, { near, hpMul, hp, maxHp, escape }), b.noEscape, dismissBoss()"
  - "src/mp/plot.js: the run's boss on the host's page (want, freshBoss, heldBoss, noteWave, spawnWanted), no page pays a wave run's boss, the boss leaves when the match is no longer live"
  - "src/mp/waveHud.js: 'FINAL WAVE — <boss>' with the escorts, 'Final wave: <boss> <verb>!', 'boss down' on the results; the WAVE's `boss` in _waveDebug().run"
affects: [04-08, 04-09, 04-10, 04-11]

# Actuals (#2632) — estimateTokens scale: chars/4 over the realized diff (git diff 0d971ab..daf06f2 outside .planning, changed lines only: 82921 chars)
actuals:
  tokens: 20730
  tasks: 2
  commits: 3
plan_head_before: 0d971ab7403c5fc53b48da7a0237f9071f93e350
plan_head_after: daf06f22b7ff5c8d4763380c701067ec0b7001b4

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A client-run entity with a server-held record: every report is checked into the record before it is relayed, the relay carries the record's numbers, and what the report claims is judged by the record as it stood before that report"
    - "An order instead of a stuck state: when the server refuses what the host reports, it tells the host what it holds (HOST with the boss) and the host rebuilds from that"
    - "A page that owes the room an entity keeps it as data (`want`) and tries again on a timer; nothing is spawned from inside a message handler, and nothing is spawned twice"
    - "Options on a single-player function whose defaults are the old behaviour, with the full single-player suite as the gate"

key-files:
  created: []
  modified:
    - src/net/protocol.js
    - server/sim/waves.mjs
    - server/server.mjs
    - src/entities/bosses.js
    - src/mp/plot.js
    - src/mp/waveHud.js
    - tests/mp-server.mjs
    - tests/mp-browser.mjs
    - tests/mp-sim.mjs
    - tests/wave-balance.mjs

key-decisions:
  - "04-07: the last wave of a run is the boss wave: kind 'boss', its boss drawn from BOSS_KINDS (kaiju, kraken, serpent, zombot, phoenix — the sea and sky kinds any host can place) by the room's rng, an HP factor of 1 + 0.5 for every human beyond the first present when it starts, and an escort wing of min(4, 1 + humans) medium enemy bots; shooting the whole escort down ends nothing — the wave ends when the server accepts the boss's defeat (the run is won, bossCleared), or as any wave can (the wing lost, the room's time limit). It pays COOP_XP.boss (300) to every human present, not a wave's XP"
  - "04-07: the boss is flown by the room's host on its own page (the documented limit) and held by the server as room.boss { kind, hp, maxHp, phase, at, reborn, lowAt }: a report must name a kind (in a co-op room one of BOSS_KINDS, in the boss wave the run's own) and carry finite numeric hp and maxHp, or the whole message is dropped; maxHp is the first report's, hp is rounded, 0 … maxHp and never above the held value but for a phoenix's one 'reborn'; the relay carries the held numbers and, in a co-op room, no xp. The record is cleared at every new wave, at a run's end, at every warmup, and when a host leaves outside a boss wave"
  - "04-07: a reported defeat counts only in the boss wave, for the run's own boss, when the hp held before that message was at most 40 % of maxHp within the last 5 s (exactly 40 % counts); a refused defeat is not relayed, and a host that reports its boss gone without an accepted defeat is told to bring it back at the held hp (HOST to that host alone, with the boss)"
  - "04-07: a host that leaves during the boss wave hands the boss on: HOST (and WELCOME, for a host joining a standing boss wave) carries boss { kind, hp, maxHp, reborn? } only while the boss wave flies, and the new host spawns it again at exactly that hp; a phoenix that has risen once does not rise again"
  - "04-07: a guest's BOSS_HIT reaches the host at 300 a message at most and, per shooter, BOT_HIT_BUDGET_PER_S a second"
  - "04-07: spawnBoss takes hp / maxHp (absolute numbers that leave the player's level and hpMul out) and escape: false; dismissBoss sends the boss in the air away. The host spawns the run's boss at round(base HP × the server's factor), tries again every half second until a spot is found, pays itself nothing for it in a wave run (the server's MSG.XP does), and sends it away when the match is no longer live"

patterns-established:
  - "Server checks of the boss wave play the host with BOSS messages shaped like plot.js's (`bossMsg`, `say` in mp-server's co-op section) in a lone-wolf room, and jump a run to its boss wave with run._debugSkipTo(waves, kind?)"
  - "A browser check of the boss lowers its HP with beginHits('missile') on the unit (the host) or on 'boss-remote' (a guest), waits for the server's record to follow, and reads room.boss, never the page, for what is held"

requirements-completed: [COOP-04]

coverage:
  - id: D1
    description: "The last wave is the boss wave: WAVE names a kind of the pool, the HP factor 1 + 0.5 for every human beyond the first and the escort wing of min(4, 1 + humans) medium pilots, which are the wave's only enemies in the sim (three for two humans, two for one); a joiner gets it in WELCOME.run; the wave before it is cleared as ever and counted as a normal wave"
    requirement: COOP-04
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#bossWaveIsLast, coopRunWon"
        status: pass
      - kind: unit
        ref: "tests/mp-sim.mjs#waveRunHeadless, waveRunObjective, waveRunKits"
        status: pass
    human_judgment: false
  - id: D2
    description: "The escort is optional for the win and never ends the wave: with all of it down the boss wave still flies; an accepted defeat with the whole escort in the air wins the run, takes the escorts out of the sim (BOT_DOWN gone for each) and is followed by exactly one WAVE (won) before the match's end"
    requirement: COOP-04
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#bossEscortOptional"
        status: pass
      - kind: unit
        ref: "tests/mp-sim.mjs#waveRunHeadless (three simulated seconds with the escort down: nothing cleared, nothing ended)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The server's record of the boss: a kind outside the pool, a report without finite numeric hp and maxHp and a guest's report are dropped whole; the held hp never rises (1500 → 900 → 1200 is 900, held and relayed), is rounded and kept within 0 … the first report's maxHp; a phoenix rises once with its 'reborn' (400 → 675) and a second 'reborn' is clamped; outside the boss wave a boss that is gone clears the record; a PvP host's boss of any kind is relayed as before, its xp with it"
    requirement: COOP-04
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#bossKindWhitelisted, bossHpMonotone, bossRelayed"
        status: pass
    human_judgment: false
  - id: D4
    description: "The defeat: only the run's own boss counts in the boss wave (another pool kind is dropped); at 50 % a defeat is refused — not relayed, no end — and a host whose boss is gone is told to bring it back at the held hp; a defeat that comes with the low hp in the same message is judged by what was held before it; at exactly 40 % but more than 5 s ago it is refused; at exactly 40 % just now it ends the match as a won run with bossCleared, and the server pays its own 300 to every human — the host's xp of 99999 is nothing"
    requirement: COOP-04
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#bossDefeatNeedsLowHp"
        status: pass
    human_judgment: false
  - id: D5
    description: "The hit budget: twenty hits of 9999 in one burst from a guest are thirteen at the host — each 300 at most, the last cut to what was left of the per-second budget — and a second later the budget is whole again"
    requirement: COOP-04
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#bossHitBudget, bossHitToHost"
        status: pass
    human_judgment: false
  - id: D6
    description: "The handover on the server: the host leaves during the boss wave and the next player's HOST carries the boss as held (hp 777); the record stays, the new host's higher hp is still clamped to it, a joiner's WELCOME carries the same (with reborn for a phoenix that has risen), and the new host's defeat wins the run; outside a boss wave HOST and WELCOME carry no boss; the record is gone at the run's end and whatever is reported under the results is gone at the next warmup"
    requirement: COOP-04
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#bossHandoverCarriesHp, bossRecordResets, hostHandover"
        status: pass
    human_judgment: false
  - id: D7
    description: "The boss wave on two pages: a host whose in-match level is 7 spawns the boss with maxHp exactly round(base HP × 1.5) and noEscape; the guest sees the proxy under 'FINAL WAVE — <name> · 3 escorts' and COMMAND's 'Final wave: <name> <verb>!'; its hit lowers the hp the server holds; the host closes its page and the guest becomes the host with a real boss at the held hp; lowered to 30 % and shot down — the phoenix twice, its one rebirth accepted by the server — the run is won, the results say VICTORY and 'boss down', the ledger has the server's 300 and the page paid itself nothing"
    requirement: COOP-04
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#coopBossWave"
        status: pass
    human_judgment: false
  - id: D8
    description: "A run's boss never escapes, so it must not outlive its run: a run lost with its boss in the air — the boss turns to leave and is gone, and the next run starts with no boss on the host's page and none held on the server"
    requirement: COOP-04
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#coopBossLeavesLostRun"
        status: pass
    human_judgment: false
  - id: D9
    description: "Single-player bosses are what they were: spawnBoss's new options default to the old behaviour and no single-player call passes them; the golden aceTrace is exact, single-player loads no multiplayer module; PvP's host-run boss relay and shared reward are unchanged; TDM's sim checksums are unchanged"
    verification:
      - kind: e2e
        ref: "npm run test:browser (78 probes: bosses, bossFacing, bossOrdnance, bossSounds, quests, aceTrace, spNoMp, startup …) — run 2: 78 PASS; run 1: 77 PASS, 1 FAIL (questPanelMapTubes, see Issues Encountered)"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#plotBossOnGuestAndHit, plotMinionsBiteGuest, plotBossRewardShared, mpNoQuestPlot"
        status: pass
      - kind: other
        ref: "node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json → 8064f2ec; --team-size 8 → 48496a95"
        status: pass
    human_judgment: false
  - id: D10
    description: "How it plays (the plan's human check): a five-wave run with two tabs, the host's tab closed mid-fight — the handover's smoothness (the boss appears again near the new host and rises for four seconds; a reset HP would be the defect), the boss's scale against a wing and its escort, the +300 and 'boss down' at the end"
    requirement: COOP-04
    verification: []
    human_judgment: true
    rationale: "Handover smoothness and the boss's weight against a wing are judgments no check makes; planned for the Phase 4 playtest (human_verify_mode end-of-phase). Two screenshots of a live co-op host page were looked at during execution (one desktop viewport): the boss wave's banner and COMMAND line, and the won run's results"

# Metrics
duration: 1h 40m
completed: 2026-10-11
status: complete
---

# Phase 4 Plan 07: The boss wave Summary

**A co-op run now ends with a Freaky boss: the server names it and its HP factor, the room's host flies it at a level-free HP with a small escort wing beside it, the server holds its HP from the host's reports, decides whether a reported defeat counts and pays the boss XP itself — and when the host leaves, the next player carries the boss on at the HP the server holds.**

## Performance

- **Duration:** 1h 40m
- **Started:** 2026-10-11T01:31:51Z
- **Completed:** 2026-10-11T03:12:00Z
- **Tasks:** 2 of 2
- **Files modified:** 10 (8 of the plan's `files_modified`, 2 outside it: `tests/mp-sim.mjs`, `tests/wave-balance.mjs`)

## Accomplishments

- **The boss wave.** The last wave is kind 'boss': a kind of the pool from the room's rng, an HP factor from the humans present, an escort wing of two to four medium enemy bots. The escort down ends nothing; the accepted defeat ends the run as won.
- **The server's record.** Every host report is checked into `room.boss` before it is relayed — kind, finite numbers, a full HP fixed by the first report, an HP that never rises but for a phoenix's one rebirth — and the relay carries the held numbers.
- **The defeat.** Counted only in the boss wave, for the run's own boss, when the held HP was at most 40 % within the last 5 s. The server then pays its own 300 to every human and ends the match. A refused defeat is not relayed, and the host is told to bring the boss back.
- **The handover.** A host that leaves during the boss wave hands the boss on in HOST; the new host spawns it at exactly the held HP. A page that joins a standing boss wave as its host gets the same in WELCOME.
- **The hit budget.** A guest's hits on the boss are capped per message and per shooter per second.
- **The page.** The host spawns the boss at its base HP × the server's factor whatever its own level, and it never escapes; the banner reads FINAL WAVE with the boss's name and its escorts; a won run's results say 'boss down'; no page pays itself the boss's XP in a run; a run that ends without the defeat sends its boss away.
- **`.planning/WINDOWS.md` entry 1 is fixed**: the last wave's kind is 'boss', `bossCleared` is set by the accepted defeat only, and `COOP_XP.boss` has its payer.

## Task Commits

1. **Task 1: the server side — the boss wave, the held record and its rules, the defeat window, the hit budget, the handover** — `03f37ec` (feat)
2. **Task 2: the client side — the host spawns the run's boss (no escape), a new host resumes it at the held HP, the banner; single-player bosses unchanged** — `b138413` (feat)
3. **A check added after Task 2's commit: a lost run's boss leaves** — `daf06f2` (test)

Task 1 carries `tdd="true"`; `workflow.tdd_mode` is false, so it is one commit. Its eight checks were written and seen failing (`coopRunWon`, `bossKindWhitelisted`, then `Cannot read properties of undefined (reading 'hp')`) before `server/server.mjs` was changed; `server/sim/waves.mjs` and the protocol constants had been written before the checks.

## Files Created/Modified

- `src/net/protocol.js` — `BOSS_KINDS`, `BOSS_RULES`; the WAVE, HOST, WELCOME, BOSS, BOSS_HIT and MATCH docs; the co-op mode's description
- `server/sim/waves.mjs` — the boss wave, `onBossDefeated`, `kind` / `bossKind` / `hpMul`, `_debugSkipTo`
- `server/server.mjs` — `room.boss`, `holdBoss`, `bossFlying`, `bossHandover`, `winRun`, the BOSS and BOSS_HIT handlers, the handover in `leave()` and WELCOME, the record's resets
- `src/entities/bosses.js` — `spawnBoss`'s `hp` / `maxHp` / `escape`, `noEscape`, `dismissBoss`
- `src/mp/plot.js` — the run's boss on the host's page; the run-aware reward
- `src/mp/waveHud.js` — the boss wave's banner and announcement; 'boss down'
- `tests/mp-server.mjs`, `tests/mp-browser.mjs` — the checks under Verification
- `tests/mp-sim.mjs`, `tests/wave-balance.mjs` — three checks and the harness follow the boss wave (outside the plan's file list: deviations 1 and 2)

## Verification

| Command | Result |
|---------|--------|
| `npm run lint` | pass (before every commit and on the final HEAD) |
| `npm run check` | pass — 141 modules, preload list 113 modules |
| `npm run test:mp`, Task 1's tree | pass — 310 PASS, 0 FAIL (216 + 94) |
| `npm run test:mp`, final code | pass — 310 PASS, 0 FAIL |
| `npm run test:sim`, final code | pass — 81 PASS, 0 FAIL |
| `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` | `"checksum":"8064f2ec"`; with `--team-size 8` `"checksum":"48496a95"` — on Task 1's tree and on the final code: unchanged, as expected (the run's one new rng draw is in co-op's boss wave only) |
| `npm run test:mp-browser`, Task 1's tree | pass — 70 PASS, 0 FAIL |
| `npm run test:mp-browser`, Task 2's tree | pass — 71 PASS, 0 FAIL |
| `npm run test:mp-browser`, final code (with `coopBossLeavesLostRun`) | pass — 72 PASS, 0 FAIL |
| `npm run test:browser` (full, 78 probes), final code, run 1 | 77 PASS, **1 FAIL** (`questPanelMapTubes` — see Issues Encountered) |
| `npm run test:browser` (full), final code, run 2 | pass — 78 PASS, 0 FAIL; `aceTrace` exact, `tests/fixtures/` untouched |
| `node tests/wave-balance.mjs --humans 1 --difficulty 0 --runs 1 --cap 60 --json \| grep -c '"kind":"wave-balance"'` | 1 |

`pickerCountsPlayersAndBots` (the known PvP race) passed in all three full multiplayer browser runs. Task 2's source and the full single-player runs are the same tree; the one change after those runs is a comment in `tests/mp-server.mjs` (`test:mp` was run again after it) and the added browser check (the third multiplayer browser run).

Acceptance criteria of both tasks were re-run as greps on the final code and hold (protocol.js: `export const BOSS_KINDS` 1, `export const BOSS_RULES` 1, `escortMax` 2; waves.mjs: `onBossDefeated` 7, `escortMax` 3; server.mjs: `BOSS_KINDS.includes` 1, `room.boss = ` 6, `boss: room.boss` 1, `bossBudget` 1; bosses.js: `escape = true` 1, `noEscape` 2, `maxHp = null` 1; plot.js: `escape: false` 2, `maxHp: target` 1, `hpMul:` 0, `MSG.HOST` 1; waveHud.js `FINAL WAVE` 2; mp-browser.mjs `coopBossWave` 3).

New checks — mp-server: `bossWaveIsLast`, `bossEscortOptional`, `bossKindWhitelisted`, `bossHpMonotone`, `bossDefeatNeedsLowHp`, `bossHitBudget`, `bossHandoverCarriesHp`, `bossRecordResets`; mp-browser: `coopBossWave`, `coopBossLeavesLostRun`. Adapted: mp-server `coopRunWon` (the run ends by the boss's defeat; wave XP 50, 100, 150, 200 and the boss's 300) and `bossRelayed` (its report carries a maxHp); mp-browser `coopRunResults` ('boss down' in the stats line); mp-sim `waveRunHeadless`, `waveRunKits`, `waveRunObjective`.

Outside the suite: the browser flow of `coopBossWave` was flown once for each of the other four pool kinds (kaiju, kraken, serpent with the kind named through `_debugSkipTo`, zombot as the rng drew it) — spawn at base × 1.5, proxy, hit, handover at the held HP, defeat, results: all passed; on seed 4242 every pool kind found a spot from the wing's start in 50 of 50 tries. Two screenshots of a live co-op host page were looked at: "FINAL WAVE — GORGAZON · 2 ESCORTS ♥ 3 LIVES" on one line above COMMAND's "Final wave: GORGAZON rises from the sea!", and the results "RUN COMPLETE · VICTORY … 1 / 6 WAVES · BOSS DOWN · 0 LIVES USED" with Objectives +300. Seen there: the boss's own "BOSS DEFEATED" banner (ui/bossHud.js) plays behind the results panel, and the first-flight controls hint covers the boss's HP frame for its first seconds (as it covers the READY button, 04-06).

What the tests do not cover:

- **A real fight.** No check flies against the boss: its HP is lowered by damage calls on the page, and the server checks play the host with messages. What the escort and the allied bots do to each other during the boss wave was not measured.
- **A refused defeat on a page, end to end.** The server's order (HOST to the host, with the boss) is checked on the server; on the page it arrives through the handler the handover uses, which is checked, but no browser check makes the server refuse a real defeat.
- **A host that joins an emptied room in its boss wave.** WELCOME.boss is checked on the server (a joiner gets it); the page reading it is the same code as for HOST, not exercised by a page.
- **A phoenix handed over after its rebirth.** The `reborn` flag is in WELCOME on the server check; the browser check hands the phoenix over before it has risen.
- **Three or more humans.** Factor and escort for two humans (1.5, 3) and one (1, 2) are checked; the cap of four escorts is in the formula only.
- **Phones.** The banner's longest line ("FINAL WAVE — STAHLMOND ZOMBOT · 3 escorts") was read on a 900 px and a 1280 px desktop page only.
- **The time limit during a boss wave.** A lost run sends the boss away (`coopBossLeavesLostRun`); a run out of time takes the same path (`matchPhase` 'end') and is not flown.

## Decisions Made

- **The boss wave pays the boss's XP, not a wave's.** `onBossDefeated` wins the run without a 'cleared' event; the server pays `COOP_XP.boss` (300) to every human present. A five-wave run pays 50, 100, 150, 200, 300.
- **The server ends the won run from the BOSS handler** (`winRun`: the XP while the match still scores, the escorts' BOT_DOWN, the roster, one WAVE with state 'won', then `endMatch`). The run's `step()` no longer has a 'won' event.
- **The escort is the boss wave's `tiers`, `alive` and `queued`**, so the banner's count and the roster need nothing new.
- **A PvP room keeps its bosses**: any kind there (a string of 16 at most), the same number rules, the xp relayed, a boss that is gone clears the record. Only a co-op room has the pool.
- **A record lives one wave at most.** Every new wave clears it, so a boss a host had in the air before the boss wave is never the boss wave's.
- **`bossFlying` asks that the match scores**: under the results nothing is handed over and no defeat counts.
- **'boss down' follows the waves in the results' line** ("6 / 6 waves · boss down · 1 life used · 8:00").
- **The suite's boss is the phoenix**, named through `_debugSkipTo(n, kind)`: its rebirth is the pool's one special path, and a kind drawn by the rng would make the check's rounds differ from run to run. The other four kinds were flown once outside the suite.
- **The harness has no boss**: `tests/wave-balance.mjs` flies the boss wave's escort and counts the wave as won when the escort is down; it says so in its first lines and marks the row "+ boss".

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Three checks of `tests/mp-sim.mjs` stood on a plain last wave**
- **Found during:** Task 1 (`npm run test:mp` runs mp-sim after mp-server)
- **Issue:** `waveRunHeadless`, `waveRunKits` and `waveRunObjective` sweep a run to 'won' and assert a plain wing as its last wave; the file is not in the plan's `files_modified`, and Task 1's verify cannot pass with them.
- **Fix:** the three follow the boss wave: `waveRunHeadless` now also asserts the escort (two medium pilots for one human), that three simulated seconds with it down clear and end nothing, and that `onBossDefeated` wins once and only in the boss wave.
- **Files modified:** tests/mp-sim.mjs
- **Committed in:** 03f37ec

**2. [Rule 1 - Bug] The wave-balance harness could no longer win a run**
- **Found during:** Task 1
- **Issue:** `tests/wave-balance.mjs` (04-06) waits for the run's 'won'; with a boss wave that only the server's word ends, every run that reached the last wave would have been "cut off" for ever.
- **Fix:** the harness counts the boss wave as won when its escort is down, says so, and marks the row.
- **Files modified:** tests/wave-balance.mjs (outside the plan's file list)
- **Verification:** `node tests/wave-balance.mjs --humans 1 --difficulty 0 --runs 2 --cap 400` and the `--json` line
- **Committed in:** 03f37ec

**3. [Rule 1 - Bug] A refused defeat would have left the run with no boss and no end**
- **Found during:** Task 1 (walking the host's real messages)
- **Issue:** the plan drops a host's "boss gone" while the server holds the boss, and refuses a defeat whose held HP was not low. But a host's boss that dies is gone from its next report (`bossSnapshot()` is null the moment it is defeated): the server never sees an HP of 0, only the last report up to 100 ms before the kill. A boss taken from above 40 % to dead between two reports is refused — and then the host has no boss, the server holds one, and nothing brings it back. A room has no time limit by default.
- **Fix:** when the server refuses, or the host reports its boss gone without an accepted defeat, the host alone is sent HOST with the boss as held; its page spawns it again at that HP.
- **Files modified:** server/server.mjs, src/net/protocol.js, src/mp/plot.js
- **Verification:** `bossDefeatNeedsLowHp` (the order, to the host only, with kind, hp and maxHp)
- **Committed in:** 03f37ec (server), b138413 (page)

**4. [Rule 2 - Missing critical] Three ways round the defeat window (threat T-04-24)**
- **Found during:** Task 1
- **Issue:** as written, (a) a report of another pool kind starts a fresh record, so kind A → kind B → kind A at 1 HP makes "A was low"; (b) the record takes every report's maxHp, so a huge maxHp makes any held HP "low"; (c) the record is updated before the defeat in the same message is judged, so "100 %, then 0 with defeat" passes. And `+m.s.hp` reads JSON's `null` — what `NaN` becomes on the wire — as 0.
- **Fix:** in the boss wave only the run's own kind is taken; maxHp is the first report's; a defeat is judged by the record as it stood before its message; hp and maxHp must be finite numbers.
- **Files modified:** server/server.mjs
- **Verification:** `bossDefeatNeedsLowHp` (another pool kind dropped; the low HP and the defeat in one message refused), `bossHpMonotone` (a larger maxHp later changes nothing), `bossKindWhitelisted` (NaN and a string dropped)
- **Committed in:** 03f37ec

**5. [Rule 1 - Bug] The plan's one spawn attempt could miss, and then the run could not be won**
- **Found during:** Task 2
- **Issue:** the plan spawns the boss once, inside the WAVE handler (and once in `setHosting`). `spawnBoss` returns null when the page has not started flying, when another boss is in the air, or when no spot is found this time — and nothing tried again.
- **Fix:** the page keeps the boss it owes the room as data (`want`) — armed once by the boss wave, replaced by what the server holds — and the host tries every half second until it is spawned; a spawned boss is never spawned twice.
- **Files modified:** src/mp/plot.js
- **Verification:** `coopBossWave` (the first host, and the guest after the handover)
- **Committed in:** b138413

**6. [Rule 1 - Bug] A boss that never escapes would have outlived a lost run**
- **Found during:** Task 2
- **Issue:** the plan switches the five-minute escape off for the run's boss. A run lost or out of time with its boss in the air then leaves that boss on the host's page for good: through the results, into the next run's first wave, relayed to the wing.
- **Fix:** `dismissBoss()` in bosses.js (the boss leaves as at the end of its life) and the host calling it when the match of a wave run is no longer live. One export more than the plan lists for bosses.js; single-player never calls it.
- **Files modified:** src/entities/bosses.js, src/mp/plot.js
- **Verification:** `coopBossLeavesLostRun`
- **Committed in:** b138413 (code), daf06f2 (check)

**7. [Rule 1 - Bug] HOST with a boss would have changed PvP**
- **Found during:** Task 1
- **Issue:** the plan adds the held boss to every HOST. A PvP room holds a record too (the number rules apply everywhere), so a new PvP host would have spawned the old host's boss again — a pool kind only, and one that never escapes. And a record left behind by a host that had gone would have clamped a later boss of the same kind to the old one's HP.
- **Fix:** HOST and WELCOME carry a boss only while a run's boss wave flies; outside one, the record goes when its host leaves.
- **Files modified:** server/server.mjs
- **Verification:** `bossHandoverCarriesHp` (a HOST outside a boss wave has no boss), the PvP relay checks of the browser suite
- **Committed in:** 03f37ec, b138413 (the record's reset when a host leaves)

**8. [Rule 2 - Missing critical] A phoenix handed over would have risen twice**
- **Found during:** Task 2
- **Issue:** the rebirth is a flag on the host's own boss; a new host's boss starts without it, rises again at half its HP, and the server — which allows one rebirth — holds its HP where it was: the wing would watch a near-dead bar through a second fight.
- **Fix:** the handover says `reborn: true` for a phoenix that has risen, and the new host's boss starts with the flag.
- **Files modified:** server/server.mjs, src/net/protocol.js, src/mp/plot.js
- **Verification:** `bossHandoverCarriesHp` (WELCOME.boss with `reborn`); the page side is not exercised (see above)
- **Committed in:** b138413

### Other differences from the plan's text

- **`onBossDefeated()` returns `{ w, removed }`** (the escorts it took out of the sim, for the server's BOT_DOWN) or null, and emits no event; the plan has it emit 'won'.
- **`_debugSkipTo(n, boss?)`** takes an optional kind and acts at the run's next step (its one event is the 'wave'), so the room is told like for any wave.
- **WELCOME carries the held boss too** — a page that joins a standing boss wave as its host (an emptied room) has no HOST to learn it from.
- **`dismissBoss`** and the `reborn` flag are beyond the plan's artifact list (deviations 6 and 8).
- **The first full HP is `Math.round(base × factor)`** on the page, with the factor clamped to 1 … 1 + 0.5 × 9.
- **Checks beyond the plan:** `coopBossLeavesLostRun`; in `bossKindWhitelisted` the PvP room; in `bossHitBudget` the budget's refill; in `bossHandoverCarriesHp` the new host's clamped report, the joiner's WELCOME and the defeat after the handover.
- **Task 2's commit holds three small server changes** (the `reborn` flag, the record's reset when a host leaves outside a boss wave, the skip hook's kind): they were written after Task 1's tree had been through the multiplayer browser suite, and Task 1's commit is exactly that tree.

---

**Total deviations:** 8 auto-fixed (5 bugs in the plan's design, 2 missing critical, 1 blocking test file outside the list)
**Impact on plan:** none on scope; every artifact and truth is delivered. Three mechanisms differ from the plan's text and are what makes the boss wave hold together: the server's order to bring the boss back, the page's retried spawn from data, and the boss leaving with a run that ends without its defeat. Two files outside the plan's list were changed, both tests.

## Issues Encountered

- **`questPanelMapTubes` failed in the first full single-player run** (77 PASS, 1 FAIL: `{"quest":false,"tracker":false,…}`); the rerun passed (78 PASS, 0 FAIL), and the probe alone passed 3 of 3 on the same code. Cause looked for, not assumed: the probe loads `?autostart` — a random map and a plane that can be hurt and flies on by itself — and a quest begins only while the game is on. With the probe's own steps on fresh random maps the quest showed in 14 of 14 loads when the probe started at once, in 12 of 12 with the plane left flying 15 s first, and in 10 of 12 with 30 s first; in the two others the plane had been shot down before Freaky mode was switched on (HP −5, game over) — the failing run's exact output. No quest began in those, so no boss code ran; nothing this plan changed is on that path. Logged in `deferred-items.md` with the suggested fix (`&invulnerable`, as the boss probes beside it have); `tests/browser-probes.mjs` was not touched.
- **Two assertions of the new `coopBossWave` were wrong on its first run** (in a throwaway harness, before any suite run): the guest's wave XP depends on when its page finished loading (the check now reads the ledger before the kill and expects 300 more), and `innerText` returns the results' line in capitals (`/boss down/i`). The page and the server were not changed for either.
- **Each full multiplayer browser run took about twelve minutes**, each single-player run about nine; all were run in the background, one at a time, with nothing alongside.

## Known Stubs

None. `.planning/WINDOWS.md` entry 1 is marked fixed (`gsd-tools windows fixed 1`): `kind` is 'boss' for the last wave, `bossCleared` is set only by the accepted defeat, and `COOP_XP.boss` is paid by `winRun`.

## Notes for later plans

- **The run's API now.** Besides 04-06's: `kind` ('wing' | 'ground' | 'boss'), `bossKind`, `hpMul` (null outside the boss wave), `onBossDefeated()` → `{ w, removed: [{ id, name }] }` | null, `_debugSkipTo(n, boss?)`. `step()` never returns 'won' any more: the server's `winRun` ends a won run. `snapshot()` carries `boss, hpMul, escort` in the boss wave.
- **The server's boss.** `room.boss` is `{ kind, hp, maxHp, phase, at, reborn, lowAt }` or null; `bossFlying(room)` is "the run's boss wave flies and the match scores"; `bossHandover(room)` is what HOST and WELCOME carry. It is cleared in `enterPhase('warmup')`, in `endMatch` for a run, at every 'wave' event and in `leave()` when the host goes outside a boss wave.
- **Plan 08 (vote, retry, texts).** A retry "from the last wave" lands in the boss wave: `_debugSkipTo` shows the shape (drop the wave's enemies, `spawnWave(n)`, one 'wave' event), but it is a test hook — a retry needs its own entry, and `room.boss` must be null when it starts (the 'wave' event does that). Texts of this plan: the banner's "FINAL WAVE — <name> · n escorts", COMMAND's "Final wave: <name> <verb>!" (the verb is `BOSS_TYPES[kind].verb`), "boss down" on the results; all in `src/mp/waveHud.js`. `deferred-items.md` has the boss-summon key on a co-op host's page and the bench that does not empty in the boss wave.
- **Plans 09 / 10 (rotation).** `room.boss` belongs in `resetForMode`. On the page, plot.js reads `curMode()?.match === 'waves'` for three things — who pays the boss, whether `want` is spawned, whether the boss leaves when the match is not live — so a rotation room's switch needs nothing more there; `want` and `inBossWave` are cleared at 'offline' and whenever the match phase is not 'live'. A boss still in the air when a rotation leaves co-op leaves at the match's end like after a lost run (about four seconds).
- **Plan 11 (docs).** MULTIPLAYER.md needs: the boss wave (`BOSS_KINDS`, `BOSS_RULES`, the escort wing, the WAVE fields `boss, hpMul, escort`), the BOSS rules (what is dropped, the held numbers, the defeat window, `s.xp` not relayed in co-op), the BOSS_HIT budget, HOST and WELCOME `boss` with `reborn`, the server's order to the host, the +300, and the limits that remain: the host flies the boss, the first maxHp is its word, the allied bots cannot hurt it.
- **Tuning.** `BOSS_RULES` in `src/net/protocol.js`: `hpMulPerHuman` 0.5, `escortMax` 4 (0: no escort), `defeatHpFrac` 0.4, `defeatWindowMs` 5000. The pool is `BOSS_KINDS`; a kind added there must be one a host can always place near its own plane (`where: 'sea' | 'sky'`).
- **Tests.** mp-server's co-op section has `bossMsg(kind, hp, maxHp, ev, more)` (kind null: the boss gone), `say(c, …)` (resolves once the server handled it and the relay reached `c.peers`), `bossRoom(key)` (two humans, lone wolf, five waves → `[host, guest]`), `toBoss(key, c)`, `bosses(c)`, `hosts(c)`, `ends(c)`. A lone-wolf room keeps the escort alive (no allied bots). In the browser, `_debugSkipTo(of, 'phoenix')` pins the kind; a guest's page that loads late may have missed a wave's XP, so read the ledger before and after.
- **Wire facts.** In a co-op room the relayed boss snapshot has no `xp`. A HOST whose `hostId` is the receiver's own id and that has a `boss` is the server's order to spawn it. The boss wave's 'won' WAVE comes before MATCH 'end', and the last BOSS (s null, ev defeat) before both.
- **COOP-04 stays unchecked in REQUIREMENTS.md**: `requirements.ready-ids` reports it blocked (plan 11 declares it too).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 04-08 (the vote, the retry, the dialog and its texts): a run has its whole arc — waves, the pool, the breather, the boss, a win or a loss.
- Open for the Phase 4 playtest: the plan's human check (coverage D10), its flagged assumptions (OQ 12's escort wing, R4 / A15's 0.5 per human, A10's pool, the residual host trust), and the four items this plan logged in `deferred-items.md`.

## Self-Check: PASSED

- Modified files exist: src/net/protocol.js, server/sim/waves.mjs, server/server.mjs, src/entities/bosses.js, src/mp/plot.js, src/mp/waveHud.js, tests/mp-server.mjs, tests/mp-browser.mjs, tests/mp-sim.mjs, tests/wave-balance.mjs
- Commits are ancestors of HEAD: 03f37ec, b138413, daf06f2 (measured: 3 commits since 0d971ab)
- Untouched since 0d971ab: `src/sim/`, `src/game/`, `src/player/`, `src/ui/`, `src/core/`, `tests/fixtures/`, `tests/browser-probes.mjs`, `index.html`, `package.json`, `package-lock.json` (`git diff --quiet` exits 0)

---
*Phase: 04-capture-the-flag-co-op-waves-and-rotation*
*Completed: 2026-10-11*
