---
phase: 01-server-run-bots-in-tdm
verified: 2026-10-03T07:45:00Z
status: human_needed
score: 68/68 must-haves verified (5 roadmap success criteria + 63 plan truths)
covered_files:
  - .planning/phases/01-server-run-bots-in-tdm/01-01-PLAN.md
  - .planning/phases/01-server-run-bots-in-tdm/01-01-SUMMARY.md
  - .planning/phases/01-server-run-bots-in-tdm/01-02-PLAN.md
  - .planning/phases/01-server-run-bots-in-tdm/01-02-SUMMARY.md
  - .planning/phases/01-server-run-bots-in-tdm/01-03-PLAN.md
  - .planning/phases/01-server-run-bots-in-tdm/01-03-SUMMARY.md
  - .planning/phases/01-server-run-bots-in-tdm/01-04-PLAN.md
  - .planning/phases/01-server-run-bots-in-tdm/01-04-SUMMARY.md
  - .planning/phases/01-server-run-bots-in-tdm/01-05-PLAN.md
  - .planning/phases/01-server-run-bots-in-tdm/01-05-SUMMARY.md
  - .planning/phases/01-server-run-bots-in-tdm/01-06-PLAN.md
  - .planning/phases/01-server-run-bots-in-tdm/01-06-SUMMARY.md
  - .planning/phases/01-server-run-bots-in-tdm/01-07-PLAN.md
  - .planning/phases/01-server-run-bots-in-tdm/01-07-SUMMARY.md
  - .planning/phases/01-server-run-bots-in-tdm/01-08-PLAN.md
  - .planning/phases/01-server-run-bots-in-tdm/01-08-SUMMARY.md
  - .planning/phases/01-server-run-bots-in-tdm/01-09-PLAN.md
  - .planning/phases/01-server-run-bots-in-tdm/01-09-SUMMARY.md
  - MULTIPLAYER.md
  - README.md
  - docs/BACKLOG.md
  - docs/multiplayer/game-modes.md
  - docs/multiplayer/server-hosting-quick-start.md
  - docs/multiplayer/server-setup-raspberry-pi.md
  - docs/multiplayer/test-1-two-tabs.md
  - eslint.config.js
  - package.json
  - server/server.mjs
  - server/sim/airframe.mjs
  - server/sim/botDirector.mjs
  - server/sim/combat.mjs
  - server/sim/roomSim.mjs
  - server/world.mjs
  - src/combat/damage.js
  - src/combat/enemyBullets.js
  - src/entities/rival.js
  - src/mp/bots.js
  - src/mp/callsigns.js
  - src/mp/coop.js
  - src/mp/flag.js
  - src/mp/index.js
  - src/mp/remoteFx.js
  - src/mp/remotePlanes.js
  - src/mp/scoreboard.js
  - src/mp/worldManifest.js
  - src/net/callsigns.js
  - src/net/hash.js
  - src/net/protocol.js
  - src/net/teamFlag.js
  - src/sim/ace.js
  - src/sim/aceMissile.js
  - src/sim/combatRules.js
  - src/sim/heightField.js
  - src/sim/rng.js
  - src/world/terrain.js
  - tests/browser-probes.mjs
  - tests/fixtures/ace-trace.json
  - tests/mp-browser.mjs
  - tests/mp-server.mjs
  - tests/mp-sim.mjs
  - tests/sim-headless.mjs
covered_digest: "v2:sha256:8ec51f3266ddee71325ec0e2bab190176cd808019e907d842bd66ecc90d2a925"
behavior_unverified: 0
overrides_applied: 0
coincidental_reliance_items:
  - truth: "BOT-04 / SC4: server bots stepped at 60 Hz fixed sub-steps behave like the browser ace (parity test)"
    reason: fixture-only
    harden: "Both arms of browserLikeBand (tests/mp-sim.mjs) drive the server adapter (roomSim) at dt = 1 and dt = 60/144. Neither arm runs the browser's own adapter (rival.js spWorld). Parity with the real browser holds only because both adapters call the same src/sim/ace.js and SP simulate() caps sub-steps at one frame (aceTrace locks the SP side exactly). Write that down as a declared precondition, or add a test that steps one seed through spWorld-like and roomSim adapters side by side."
human_verification:
  - test: "Prohibition 01-06 (BOT-05 transparency, judgment tier): look at the kill feed in a TDM room with server bots. Shoot a bot down, let a bot shoot you down, and watch the bot-vs-bot downs"
    expected: "The plan prohibition says every place that names a bot, kill feed included, shows the BOT badge. The kill feed in the code does NOT show it: src/mp/bots.js downText() gives `Viper Kite shot down Rook Ash` / `✈ Viper Kite crashed` / `★ You shot down Viper Kite +N XP`, and src/mp/index.js DOWN gives `Shot down by Viper Kite — respawning`. Callsigns are two words, like human names. Decide: accept (the roadmap SC and BOT-05 only require name tags and the scoreboard), or add a BOT tag to the kill feed lines"
    why_human: "A judgment-tier prohibition. My verdict is NON-AUTHORITATIVE: partly violated (kill feed only). The roadmap contract is met"
  - test: "Prohibitions 01-01 (no push, leave VibePilot.7z and backup/ alone), 01-05 (no rubber-banding), 01-07 (lag never favours the bot): confirm my judgment verdicts"
    expected: "01-01 holds: master is ahead of origin by 18 and multiplayer by 96, and VibePilot.7z and backup/ are untracked and unchanged in git. 01-05 holds: tiers are fixed per slot (BOT_SLOTS), DIFFICULTY is fixed at normal (roomSim.mjs:124), and nothing changes a tier during a match. 01-07 holds: bullet and missile hits need both window samples (combat.mjs:204, 276), NaN counts as a miss, and windowFavoursTarget passes. Residual from WR-05: a player who reports rarely can't be hit, and can't damage bots either. That residual favours the target, so it is consistent with the prohibition"
    why_human: "Judgment-tier prohibitions with no test-tier enforcement. The verifier's verdict is advisory"
  - test: "Run docs/multiplayer/test-1-two-tabs.md (Part 2, steps 1-11) by hand on Node 24: two Chrome tabs, TDM, then close the first tab (the host)"
    expected: "Both tabs show the same bots with BOT badges and ★ stars on name tags, the roster chip and the Tab scoreboard. After the host tab closes, the bots keep flying, shooting and respawning in the second tab, the score keeps counting, and a Red bot takes the leaver's slot. Empty room: paused for 30 s, resumes on rejoin, closed after the TTL"
    why_human: "Visual check of the labels and the real-time feel. The automated botsSurviveHostLeave and tdmBotBadges checks prove the data and the behaviour, not how the labels look"
  - test: "MVP-mode goal format: ROADMAP marks Phase 1 `Mode: mvp`, but its goal is not a user story (user-story.validate: valid=false). Decide whether to reword the goal as `As a ..., I want to ..., so that ...` or drop `Mode: mvp`"
    expected: "The goal format and the phase mode agree. I verified against the plain goal and the 5 success criteria, because the orchestrator asked for that"
    why_human: "A planning-artifact decision. MVP-mode verification requires a user-story goal"
---

# Phase 1: Server-Run Bots in TDM — Verification Report

**Phase Goal:** In a TDM room, the server flies and fights the bots that fill each team, using the same ace brain as single-player. The match keeps going when the host leaves.
**Verified:** 2026-10-03T07:45:00Z
**Status:** human_needed
**Re-verification:** No. This is the first verification. The code review findings (01-REVIEW.md) were fixed before it; I checked those fixes in the code below.
**Heads verified:** master `3bf8612` (worktree C:/Programowanie/VibePilot-master) and multiplayer `ac8ff9a` (C:/Programowanie/VibePilot). Node v24.19.0.

> MVP-mode note: ROADMAP gives Phase 1 `Mode: mvp`, but the goal is not a user story (`user-story.validate` → valid: false).
> The orchestrator asked for verification, so I verified the plain goal and the 5 roadmap success criteria, and listed the
> mismatch as a human decision. The User Flow Coverage table below follows SC1.

## User Flow Coverage (from SC1)

| Step | Expected | Evidence | Status |
|------|----------|----------|--------|
| Player opens a TDM room on a local server | Joins a team; the World Manifest is uploaded | `worldManifestUploaded`, `tdmServerFillsTeams` (mp-browser PASS) | ✓ |
| Room is filled with server bots | 5 − humans per team, 1 ace / 2 average / 2 weak | `tdmServerBots`, `tiersPerTeam`, `botLeavesForPlayer` PASS; `BOT_SLOTS` in botDirector.mjs:27 | ✓ |
| Bots labelled as bots | BOT badge + stars on name tags and the scoreboard | `tdmBotNameTag`, `tdmBotBadges`, `tdmScoreboard` PASS; remotePlanes.js:54-93, scoreboard.js:42 | ✓ (kill feed has no badge, see Human Verification) |
| Host closes the tab | Bots and score carry on | `botsSurviveHostLeave` PASS (bots move on B, Blue score and B's kills go up after A's context closes) | ✓ |

## Goal Achievement

### Observable Truths: Roadmap Success Criteria (the contract)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| SC1 | A player joins a local TDM room filled with server bots (1 ace / 2 average / 2 weak per team). Bots are labelled on name tags and the scoreboard. Bots and score carry on when the host closes the tab | ✓ VERIFIED | server.mjs startSim/syncBots (237-265) build RoomSim + BotDirector once the manifest is ready. botDirector.mjs BOT_SLOTS, weakest leaves first. leave() → syncBots + host handover (189-205). Tests: tdmServerBots, tiersPerTeam, tdmBotNameTag, tdmBotBadges, botsSurviveHostLeave all PASS in this run |
| SC2 | The server decides player↔bot hits and enemy-base unit damage. Everyone sees the same unit HP and kill feed. Friendly fire and over-cap damage are rejected. Kill credit follows the last-hit record. Bots farm again | ✓ VERIFIED | BOT_HIT → roomSim.playerHit (server.mjs:480; roomSim.mjs:475-508: team, alive, weapon, cap, required point, reach, missile claim, budget). Bot fire: combat.mjs bullets/missiles. DOWN → combat.lastHitBy + clearHit (server.mjs:318-329). UNIT_HIT → world.damageUnit with canDamageUnit, relayed with hp to all (server.mjs:386-397). Farming: roomSim farmUnits/unitHit → simEvent (284-289). BOT_DOWN and DOWN are broadcast to everyone. Tests: botHitValidation, botHitFriendlyDropped, botHitKills, downAttributedFromLastHit, lastHitOneLifeOnly, unitHpAuthority, unitDiesAtZero, botsFarmUnits, farmXp, botUnitHitRelayed, tdmBotFarmSeen PASS |
| SC3 | SP Ace Hunt plays as before (same-seed regression + all suites). A plain Node test steps a src/sim ace through a dogfight with no DOM shims. ESLint fails on browser-only imports in src/sim | ✓ VERIFIED | `aceTrace` PASS (exact ===, 181 samples × 3 tiers) on **both** master and multiplayer. Fixture committed at d87110f, before any rival.js change (0676d26, 3bf8612), and never re-recorded. test:sim 12/12 (noDomShims, dogfight, lonelyAce, simNoDom, lintBoundaryRejects). The eslint.config.js src/sim block has an import allow-list and no-restricted-globals. All 38 master probes pass apart from a flaky `bosses` (see Anti-Patterns) |
| SC4 | Parity test: server bots at 60 Hz fixed sub-steps behave like the browser ace. Chasers per human are capped. A room with no humans stops simulating | ✓ VERIFIED (coincidental-reliance) | roomSim.advance (440-449): dt = 1, MAX_CATCHUP 6, returns 0 with no humans or no world. accumulatorParity / jitterParity (bit-identical), maxCatchup, browserLikeBand, chaserCap (MAX_CHASERS = 2, max ≤ 2 across 1800 steps), pausedWithoutHumans, emptyRoomPausesBots, rejoinResumes PASS. Advisory: see coincidental_reliance_items |
| SC5 | The server holds the room terrain from the World Manifest and reports hash mismatches. Browser suites run on Node 24 with no playwright-core workaround | ✓ VERIFIED | server/world.mjs: heightAt via src/sim/heightField.js, validateManifest, token-gated POST /world. judgeWorld → WORLD_BAD + log + counter (server.mjs:543-553). The client shows a notification (worldManifest.js:89). worldManifestUploaded (Δ ≤ 0.06), worldBadHash, worldHashMatches PASS. `node --version` = v24.19.0; both browser suites import `playwright-core` from node_modules (1.63.0) and ran to completion |

**Score (roadmap):** 5/5

### Observable Truths: Plan must_haves (63, merged)

| Plan | Truths | Status | Key evidence |
|------|--------|--------|--------------|
| 01-01 | 7 | ✓ 7/7 | Node v24.19.0. The aceTrace harness double-loads each tier (determinism), compares with ===, fails on a missing file, missing tier, fewer than 60 samples or other trace settings (browser-probes.mjs:914-942), and counts Math.random draws per window. Golden committed before the extraction. Suites green on both branches |
| 01-02 | 6 | ✓ 6/6 | heightField/rng/combatRules import only config + three. lintBoundaryRejects/Allows, simLintClean, rngParity (5 seeds × 1000), aimDrawsThree (3 draws, bit-identical to the legacy formula), canDamageUnitRules. terrain.js, damage.js, enemyBullets.js delegate (key links grep-confirmed) |
| 01-03 | 6 | ✓ 6/6 | src/sim/ace.js (500 lines) and aceMissile.js. The only module-level objects are per-call scratch vectors (documented), with no cross-call state. rival.js calls stepAce(au, dt, spWorld) and stepAceMissile. dogfight/lonelyAce PASS. Merge 013bb8e; `git log HEAD..master` is empty and master is an ancestor of multiplayer, so no multiplayer change went to master. The pvp/coop host aces still pass (pvpAceSharedWithGuest) |
| 01-04 | 7 | ✓ 7/7 | PROTOCOL_VERSION = 12; protocolV11Rejected, worldNeed, worldMalformed, worldTooBig, worldTokenRejected, worldBadHash, worldZeroUnitsOk, worldNoProtoPollution, worldUploadOk PASS. hash.js is shared by client and server |
| 01-05 | 9 | ✓ 9/9 | headlessMatchFlies, tiersPerTeam, weakestLeaves, namesUnique, respawnAfter3s, levelKeptOnRespawn, killCreditLevels, chaserCap, accumulatorParity, jitterParity, maxCatchup, pausedWithoutHumans, botHitValidation PASS |
| 01-06 | 9 | ✓ 9/9 | tdmBotsWaitForWorld, tdmServerBots, botsSurviveHostLeave, botHitKills, emptyRoomPausesBots/rejoinResumes/emptyRoomTtlDeletes, tdmBotBadges, tdmTabScoreboard (sort scoreboard.js:36), pvpAceSharedWithGuest. bots.js draws at serverNow() − SERVER_DELAY |
| 01-07 | 8 | ✓ 8/8 | combat.mjs spawnBullet uses aimEnemyBullet. Two-sample window (100 ms). Grace, flares and team checks. Missiles home on the server and flares decoy them. SNAP.sh/m feed tracers. BOT_FIRE goes to the victim only. botVsBotKill, botReactsToMissile, fireTbMakesGhosts, flareRateLimited, windowFavoursTarget, graceBlocksBullets, teammateNotHit PASS |
| 01-08 | 7 | ✓ 7/7 | unitHpAuthority, unitDiesAtZero, questUnitLegacy, logAppliedOnReady, lateJoinerUnitHp, botsFarmUnits, farmXp. Branch rule: the only file the phase changed that also exists on master and differs is package.json (multiplayer scripts/deps). Every src/sim, rival.js, terrain/damage/enemyBullets and test-fixture file is byte-identical between the branches |
| 01-09 | 4 | ✓ 4/4 | test-1-two-tabs.md Part 2 has the host-leave step (8) and Node.js 24. No "Node 18" in MULTIPLAYER.md, docs/multiplayer or STACK.md. MULTIPLAYER.md documents RoomSim/BotDirector/combat, 60 Hz in 20 Hz, POST /world, v12 messages, emptyRoomTtlMs, MAX_CHASERS, BOT_HIT_WINDOW_MS. game-modes.md covers server-run bots (★, 3 s, at most 2, host-run pvp/coop) |

**Score:** 68/68 verified. 0 present-but-behavior-unverified: every behaviour-dependent truth (host leave, pause/resume, chaser cap, fixed-step parity, one-life kill credit, lag window, respawn) has a named test that passed in this run.

### Prohibitions (must-NOT, judgment tier; verdicts are non-authoritative)

| Plan | Statement (short) | Verifier verdict | Flag |
|------|-------------------|------------------|------|
| 01-01 | Don't push master/multiplayer; don't touch VibePilot.7z or backup/ | Holds: master ahead 18, multiplayer ahead 96 of origin; 7z/backup untracked | unverified-prohibition — human review recommended |
| 01-05 | No silent rubber-banding of bot tier/skill | Holds: fixed BOT_SLOTS, fixed normal difficulty, tier only set in makeAce | unverified-prohibition — human review recommended |
| 01-06 | Never present a bot as human: BOT badge everywhere incl. **kill feed**; no bot takes a human's name | **Partly violated:** name tag, scoreboard and roster chip have the badge, but the kill feed lines (bots.js:436-444, index.js:113-116) don't. Bots never take a human's name (botDirector takenNames). A human who joins later may use an existing bot's callsign (no check in join), which is outside the wording | unverified-prohibition — human decision needed |
| 01-07 | Lag never resolves in the bot's favour | Holds: both window samples are required; NaN counts as a miss; a stale pose counts as a miss | unverified-prohibition — human review recommended |

### Required Artifacts

`verify.artifacts` ran over all 9 plans: 30/30 passed (exist, substantive, expected exports/contents).

| Artifact | Status | Details |
|----------|--------|---------|
| `src/sim/{ace,aceMissile,combatRules,heightField,rng}.js` | ✓ VERIFIED | 652 lines in total. Imported by rival.js (SP), roomSim.mjs, combat.mjs and world.mjs (server). Lint boundary clean |
| `src/entities/rival.js` | ✓ VERIFIED | Thin spWorld adapter; same exports |
| `tests/fixtures/ace-trace.json` + aceTrace probe | ✓ VERIFIED | Golden, exact, on both branches |
| `tests/sim-headless.mjs` | ✓ VERIFIED | 12 checks, plain Node |
| `server/sim/roomSim.mjs`, `botDirector.mjs`, `combat.mjs` | ✓ VERIFIED | Wired into server.mjs tick/handle |
| `server/world.mjs`, `src/net/hash.js`, `src/mp/worldManifest.js` | ✓ VERIFIED | Manifest upload, hash, unit table |
| `src/net/protocol.js` (v12) | ✓ VERIFIED | serverBots on MODES.tdm. The header comment (line 12) still says tdm bots are "flown by the host" (deferred-items.md) |
| `src/mp/bots.js`, `remotePlanes.js`, `scoreboard.js` | ✓ VERIFIED | View-only TDM bots, BOT badge + stars |
| `MULTIPLAYER.md`, `docs/multiplayer/*.md` | ✓ VERIFIED | Content matches the code constants |

### Key Link Verification

The `verify.key-links` tool could not parse most `from:` fields, because they are descriptive rather than file paths. I checked every link by hand with the plan's pattern:

| From | To | Via | Status |
|------|----|-----|--------|
| browser-probes aceTrace | ace-trace.json / simulate(1) | readFile + exact compare | ✓ WIRED |
| terrain.js / enemyBullets.js / damage.js | src/sim/* | heightAt / aimEnemyBullet / canDamageUnit | ✓ WIRED |
| rival.js | src/sim/ace.js, aceMissile.js | stepAce(au, dt, spWorld), stepAceMissile | ✓ WIRED |
| multiplayer | master | Merge 013bb8e; master is an ancestor of HEAD | ✓ WIRED |
| worldManifest.js | POST /world | fetch `/world?room=…&token=…` | ✓ WIRED |
| world.mjs | src/sim/heightField.js, hash.js | import heightAt, manifestHash | ✓ WIRED |
| roomSim.mjs | src/sim/ace.js | stepAce(bot.ace, dt, adapter) | ✓ WIRED |
| botDirector.mjs | RIVAL_SKILL | BOT_SLOTS → roomSim makeAce RIVAL_SKILL[tierName] | ✓ WIRED |
| package.json test:mp | tests/mp-sim.mjs | `node tests/mp-server.mjs && node tests/mp-sim.mjs` | ✓ WIRED |
| server.mjs tick | roomSim.advance | `room.sim.advance(performance.now())` (646) | ✓ WIRED |
| server.mjs BOT_HIT | roomSim.playerHit | 480-483 | ✓ WIRED |
| roomSim fireGun | combat.spawnBullet | 255 | ✓ WIRED |
| server.mjs DOWN | combat.lastHitBy | 318 | ✓ WIRED |
| server.mjs SNAP | bots.js tracers | snap.sh → queueShots, drawn at serverNow() − delay | ✓ WIRED |
| server.mjs UNIT_HIT | world.damageUnit | 393, and 285 for bots | ✓ WIRED |
| roomSim farmUnits | world.units | 163-165 | ✓ WIRED |
| coop.js | UNIT_HIT.hp / WELCOME.unitHp | local hp set to the server value | ✓ WIRED |
| MULTIPLAYER.md | protocol.js | WORLD_HASH etc. documented | ✓ WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| bots.js (TDM view) | bot poses | SNAP.bots ← roomSim.snapshot() ← stepAce | Yes (tdmBotsMove, tdmGuestSeesBots) | ✓ FLOWING |
| bots.js tracers | bullets | SNAP.sh ← combat.takeShots() ← spawnBullet | Yes (tdmBotTracersFromServer) | ✓ FLOWING |
| scoreboard / roster chip | bot rows, stars | BOT_ROSTER / WELCOME.bots ← roomSim.roster(); SCORE stats | Yes (tdmBotBadges, tdmScoreboard) | ✓ FLOWING |
| coop.js unit HP | hp | UNIT_HIT.hp ← world.damageUnit | Yes (unitHpAuthority, tdmBotFarmSeen) | ✓ FLOWING |
| server heightAt | terrain | POST /world manifest ← client terrainFields() | Yes (Δ ≤ 0.06) | ✓ FLOWING |

### Behavioral Spot-Checks (run by the verifier in this session)

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Lint, multiplayer | `npm run lint` | exit 0 | ✓ PASS |
| Lint, master | `npm run lint` (VibePilot-master) | exit 0 | ✓ PASS |
| src/sim headless, both branches | `npm run test:sim` | 12/12 PASS on each | ✓ PASS |
| Server + RoomSim | `npm run test:mp` (multiplayer) | 142 PASS, "all passed", exit 0 | ✓ PASS |
| MP browser | `npm run test:mp-browser` (Chrome) | 29/29 PASS incl. botsSurviveHostLeave, plotMinionsBiteGuest; exit 0 | ✓ PASS |
| SP browser, multiplayer | `npm run test:browser` | 38/38 PASS incl. aceTrace exact; exit 0 | ✓ PASS |
| SP browser, master | `npm run test:browser` (VibePilot-master) | 37/38: aceTrace exact PASS; `bosses` FAIL once (hydra still `emerge`) | ⚠️ see below |
| master `bosses` re-run | `node tests/browser-probes.mjs bosses` ×3 | 3/3 PASS | ✓ PASS (flaky) |

### Probe Execution

The phase declares no `scripts/*/tests/probe-*.sh`. Its "probes" are the browser-probes.mjs checks, and I ran them myself (above).

### Requirements Coverage

| Requirement | Source Plan(s) | Status | Evidence |
|-------------|---------------|--------|----------|
| HOST-05 | 01-01, 01-09 | ✓ SATISFIED | Node v24.19.0; suites run on node_modules playwright-core; docs say Node 24 |
| SIM-01 | 01-02, 01-03 | ✓ SATISFIED | src/sim modules + ESLint boundary (lintBoundaryRejects) |
| SIM-02 | 01-02, 01-03 | ✓ SATISFIED | sim-headless dogfight, noDomShims |
| SIM-03 | 01-01, 01-02, 01-03 | ✓ SATISFIED | aceTrace exact on both branches; suites green (bosses flake unrelated) |
| BOT-01 | 01-06 | ✓ SATISFIED | tdmServerBots, botsSurviveHostLeave |
| BOT-02 | 01-05, 01-06 | ✓ SATISFIED | playerHit validation, botHitValidation, botHitFriendlyDropped, botHitKills |
| BOT-03 | 01-07 | ✓ SATISFIED | combat.mjs, downAttributedFromLastHit, lastHitOneLifeOnly |
| BOT-04 | 01-05 | ✓ SATISFIED | accumulatorParity, jitterParity, browserLikeBand (advisory reliance note) |
| BOT-05 | 01-05, 01-06 | ✓ SATISFIED | tiersPerTeam, tdmBotNameTag, tdmBotBadges (kill-feed prohibition flagged) |
| BOT-06 | 01-05 | ✓ SATISFIED | chaserCap |
| BOT-07 | 01-05, 01-06 | ✓ SATISFIED | pausedWithoutHumans, emptyRoomPausesBots |
| BOT-08 | 01-08 | ✓ SATISFIED | unitHpAuthority, botsFarmUnits, tdmBotFarmSeen |
| BOT-09 | 01-04 | ✓ SATISFIED | worldManifestUploaded, worldBadHash, worldHashMatches |

All 13 phase IDs are claimed by at least one plan. REQUIREMENTS.md maps no other IDs to Phase 1, so none are orphaned.

### Code Review Fixes (01-REVIEW-DISPOSITION.md): checked in code

| ID | Present in code | Test PASS in this run |
|----|-----------------|-----------------------|
| CR-01 | acceptState q-length/speed clamp (server.mjs:212-223); updateHuman clamp; NaN → miss (combat.mjs:204, 276); non-finite bot downed (roomSim.mjs:420) | nanProof, nonUnitRotationRejected, speedClampedRotationNormalised |
| CR-02 | try/catch around handle (server.mjs:682) and the /world end handler (621-630) | decodeDropsPrimitiveOverrides, craftedValuesNoCrash |
| CR-03 | clearHit in placeAtSpawn (142) and DOWN (319) | lastHitOneLifeOnly |
| WR-01..WR-09 | grace kept for syncBots; ram team check + rammer down; p required + missile claim; hints ignored in serverBots; stale shooter refused; reconsiderWorld; setHumans prunes; UNIT_HIT reach/alive/budget; dropOwner | joinSpawnGrace, botRamDowns, botHitValidation, staleShooterRefused, worldMajorityReplaces, worldOrphanReplaced, lastHitsPruned, unitHitLimits, removedBotLeavesNothing |

WR-05 and WR-06 are partial, and the disposition documents the residuals: a cheater can send a STATE just before each hit; a lone cheater in a 1:1 room keeps a forged map. IN-01..IN-03 are still open. None of these blocks the phase goal. They are trust-boundary hardening items for Phase 2 (public Pi).

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| 41 phase-modified files | — | TBD / FIXME / XXX / TODO / HACK / placeholder | — | None found |
| src/net/protocol.js | 12 | Stale comment: "bots (flown by the host)" for tdm | ℹ️ Info | Docs drift, already logged in deferred-items.md |
| src/mp/bots.js / src/mp/index.js | 436-444 / 113-116 | Kill-feed lines name bots without a BOT tag | ⚠️ Warning | Plan-06 prohibition (see Human Verification) |
| .claude/CLAUDE.md | Tech stack | Still says "Node.js 18+" (IN-01) | ℹ️ Info | Project instructions disagree with engines >=24 |
| tests/browser-probes.mjs `bosses` | 700-723 | Random-map probe, flaky (hydra stuck in `emerge` once) | ℹ️ Info | Not in the known flaky list (plotMinionsBiteGuest, splash). The boss code is identical on both branches and untouched by the phase. It passed 3/3 alone and in the multiplayer full run |

### Human Verification Required

#### 1. Kill-feed BOT labelling (prohibition 01-06)

**Test:** In a TDM room, watch the kill feed for bot kills, bot deaths and bot crashes.
**Expected:** The prohibition requires a BOT badge in the kill feed. The code shows bare callsigns (`Viper Kite shot down …`, `Shot down by Viper Kite — respawning`). Decide whether to accept this or fix it.
**Why human:** A judgment-tier prohibition. The roadmap and BOT-05 only require name tags and the scoreboard, and those are met.

#### 2. Confirm the other three prohibition verdicts (01-01, 01-05, 01-07)

**Test:** Review the verdicts in the Prohibitions table.
**Expected:** All three hold.
**Why human:** Judgment tier; the verifier's verdict is advisory.

#### 3. Manual two-tab TDM test, host leaves

**Test:** Follow docs/multiplayer/test-1-two-tabs.md Part 2 on Node 24.
**Expected:** The labels look right; the bots and score carry on after the first tab closes; the empty room pauses and resumes.
**Why human:** Visual look and real-time feel. The automated checks prove the data and the behaviour.

#### 4. MVP-mode goal format

**Test:** Reword the Phase 1 goal as a user story, or drop `Mode: mvp`.
**Expected:** The goal format and the phase mode agree.
**Why human:** A planning decision.

### Gaps Summary

I found no blocking gaps. Each roadmap success criterion and requirement ID has code that exists, is substantive and is wired, and has a named test that passed when I ran it. I ran the full suites on both branch heads: lint, test:sim, test:mp, test:mp-browser, and test:browser with exact aceTrace. The shared code is byte-identical on master and multiplayer, and the merge went only from master to multiplayer. All 3 critical and 9 warning review findings are fixed in code, each with a regression test.

The status is `human_needed`, not `passed`, for three reasons:
- the phase's judgment-tier prohibitions need a human decision, and one of them (01-06, kill-feed BOT badge) is partly violated in the code;
- the manual two-tab test is a visual and real-time check;
- the MVP-mode goal is not in user-story format.

---

_Verified: 2026-10-03T07:45:00Z_
_Verifier: Claude (gsd-verifier)_
