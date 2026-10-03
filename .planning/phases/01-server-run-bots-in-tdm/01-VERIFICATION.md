---
phase: 01-server-run-bots-in-tdm
verified: 2026-10-03T10:32:52Z
status: passed
score: 75/75 must-haves verified (5 roadmap success criteria + 63 plan truths from 01-01..01-09 + 6 plan truths from 01-10 + 1 requirement truth for BOT-10)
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
  - .planning/phases/01-server-run-bots-in-tdm/01-10-PLAN.md
  - .planning/phases/01-server-run-bots-in-tdm/01-10-SUMMARY.md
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
  - src/mp/mp.css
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
covered_digest: "v2:sha256:00359a1d84b514c4c75d5dcc696fb25210b3a7863b7107ea018462cb8c96ca59"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 68/68
  gaps_closed:
    - "Kill-feed lines that name a bot show the grey BOT badge and its tier stars, like name tags and the scoreboard (01-UAT gap 1, closed by plan 01-10)"
    - "Prohibition 01-06 (BOT-05 transparency), kill-feed part: previously partly violated, now holds"
    - "Previous human items 2-4 (prohibitions 01-01/01-05/01-07, two-tab test, goal wording vs MVP mode): resolved by the owner in 01-UAT tests 2-4 (pass)"
  gaps_remaining: []
  regressions: []
coincidental_reliance_items:
  - truth: "BOT-04 / SC4: server bots stepped at 60 Hz fixed sub-steps behave like the browser ace (parity test)"
    reason: fixture-only
    harden: "Carried forward, unchanged. Both arms of browserLikeBand (tests/mp-sim.mjs) drive the server adapter (roomSim) at dt = 1 and dt = 60/144. Neither arm runs the browser's own adapter (rival.js spWorld). Parity with the real browser holds only because both adapters call the same src/sim/ace.js and SP simulate() caps sub-steps at one frame (aceTrace locks the SP side exactly). Write that down as a declared precondition, or add a test that steps one seed through spWorld-like and roomSim adapters side by side."
human_verification:
  - test: "Plan 01-10 human-check (deferred to end of phase): run `npm run mp-server`, open http://127.0.0.1:8787/?mp=tdm&room=look in Chrome, shoot down a bot, ram another, and watch the feed while bots fight each other and shoot at you"
    expected: "Every feed line that names a bot shows its callsign, then a small grey BOT plate and gold stars (e.g. `Golden Tomcat BOT ★★★ shot down Steel Tomcat BOT ★★`, `💥 Collided with Steel Tomcat BOT ★★ — respawning`). Your name and other players' names have no badge. The badge stays readable and grey on the orange lines and on the red highlighted lines. This also confirms the verifier's NON-AUTHORITATIVE verdict on the 01-10 judgment-tier prohibition (no bot shown as a human in the feed; no badge on a human): holds"
    why_human: "Whether the badge is 'clear but not shouting' on the moving feed is a visual judgement (01-10-SUMMARY coverage D4, human_judgment: true). The DOM structure, text and classes are proven by tdmKillFeedBotBadge and the verifier's 11-shape spot-check; the look is not"
---

# Phase 1: Server-Run Bots in TDM — Verification Report

**Phase Goal:** In a TDM room, the server flies and fights the bots that fill each team, using the same ace brain as single-player. The match keeps going when the host leaves.
**Verified:** 2026-10-03T10:32:52Z
**Status:** human_needed (one cosmetic visual check left from plan 01-10; every automated must-have is verified)
**Re-verification:** Yes. This follows owner UAT (01-UAT.md: 4 pass, 1 cosmetic gap), gap-closure plan 01-10 (ba9f33e, 41c3a1a) and quick task 261003-adz, which added BOT-10 (7f51e3f, ca7b1f2, cea2d43).
**Heads verified:** multiplayer `2a4bbcf` (C:/Programowanie/VibePilot) and master `3bf8612` (C:/Programowanie/VibePilot-master, unchanged since the first verification). Node v24.19.0.

> MVP-mode note: ROADMAP still gives Phase 1 `Mode: mvp` with a non-user-story goal. The owner accepted the plain goal in
> 01-UAT test 4 (pass), so I verified against the plain goal and the 5 success criteria. It is no longer a human item.

## What changed since the previous verification

| Change | Commits | Files |
|--------|---------|-------|
| BOT-10 collision scoring (quick 261003-adz) | 7f51e3f, ca7b1f2, cea2d43 | server/server.mjs, server/sim/roomSim.mjs, src/mp/bots.js, src/mp/index.js, src/mp/remotePlanes.js, src/net/protocol.js, tests/mp-server.mjs, tests/mp-sim.mjs, tests/mp-browser.mjs, MULTIPLAYER.md, docs/multiplayer/* |
| 01-10 BOT badge in the kill feed | ba9f33e, 41c3a1a | src/mp/bots.js, src/mp/index.js, src/mp/mp.css, tests/mp-browser.mjs |

No file shared with master changed. `git diff --name-only master..HEAD` over src/sim, rival.js, terrain.js, damage.js, enemyBullets.js, tests/fixtures, browser-probes.mjs and sim-headless.mjs is empty, and master is still an ancestor of multiplayer.

## User Flow Coverage (from SC1)

| Step | Expected | Evidence | Status |
|------|----------|----------|--------|
| Player opens a TDM room on a local server | Joins a team; the World Manifest is uploaded | `worldManifestUploaded`, `tdmServerFillsTeams` PASS (3 runs) | ✓ |
| Room is filled with server bots | 5 − humans per team, 1 ace / 2 average / 2 weak | `tdmServerFillsTeams`, `tiersPerTeam`, `tdmBotBadges` (blue "11223", red "1223" after Bravo joined) PASS | ✓ |
| Bots labelled as bots | BOT badge + stars on name tags, scoreboard **and kill feed** | `tdmBotNameTag`, `tdmBotBadges`, `tdmScoreboard`, `tdmKillFeedBotBadge` PASS; verifier spot-check 11/11 (below) | ✓ |
| Host closes the tab | Bots and score carry on | `botsSurviveHostLeave` PASS (3 runs; 9 bots moving on B, score rising) | ✓ |

## Goal Achievement

### Observable Truths: Roadmap Success Criteria (the contract), regression check

| # | Truth | Status | Evidence (this run) |
|---|-------|--------|---------------------|
| SC1 | Local TDM room filled with server bots (1/2/2 per team), labelled on name tags and the scoreboard; bots and score carry on when the host leaves | ✓ VERIFIED | tdmServerFillsTeams, tdmBotNameTag, tdmBotBadges, tdmTabScoreboard, botsSurviveHostLeave PASS in all 3 test:mp-browser runs. Owner UAT test 3 (two tabs, host leaves): pass |
| SC2 | Server decides player↔bot hits and unit damage; same unit HP and kill feed for everyone; friendly fire and over-cap rejected; kill credit from the last-hit record; bots farm again | ✓ VERIFIED | test:mp all passed (155 PASS, 0 FAIL): botHitValidation, botHitFriendlyDropped, botHitKills, downAttributedFromLastHit, lastHitOneLifeOnly, unitHpAuthority, unitDiesAtZero, botsFarmUnits, farmXp. tdmBotFarmSeen PASS. The BOT-10 change kept `lastHitBy` + `clearHit` in downPlayer (server.mjs:326-327) and added only the server-internal collision path |
| SC3 | SP Ace Hunt plays as before; plain Node test steps an ace through a dogfight; ESLint boundary on src/sim | ✓ VERIFIED | test:browser 38/38 with `aceTrace` exact (181 × 3) on **both** multiplayer and master. test:sim 12/12 on both. Lint exit 0 on both |
| SC4 | Parity test at 60 Hz fixed sub-steps; chaser cap; empty room pauses | ✓ VERIFIED (coincidental-reliance) | accumulatorParity, jitterParity, maxCatchup, browserLikeBand, chaserCap (max 2), pausedWithoutHumans PASS in test:mp; emptyRoomPausesBots, rejoinResumes PASS. Advisory carried forward (see frontmatter) |
| SC5 | Server holds the room terrain from the World Manifest and reports hash mismatches; browser suites on Node 24 without the workaround | ✓ VERIFIED | worldManifestUploaded (Δ 0.044), worldHashMatches, worldBadHash PASS. `node --version` = v24.19.0; both browser suites ran from node_modules playwright-core |

**Score (roadmap):** 5/5

### Observable Truths: Plan 01-10 must_haves (gap closure, full 3-level check)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | A kill-feed line naming a TDM server bot shows the callsign, then a small grey BOT badge and its tier stars | ✓ VERIFIED | bots.js:157-177 `feedLine` posts the plain text with showNotification, then rebuilds `document.body.lastElementChild` with text nodes, `span.feed-bot` ("BOT") and `span.feed-stars`. mp.css:108-110 styles them (grey plate rgba(150,150,150,0.35), #bdbdbd; stars #e6c25a), and index.js:68 loads mp.css. `tdmKillFeedBotBadge` PASS: `"💥 You rammed Steel Tomcat BOT ★★  +100 XP"` and `"💥 Collided with Steel Tomcat BOT ★★ — respawning"`, each with exactly one BOT span and one ★★ span |
| 2 | Every kill-feed line naming a bot carries the badge (BOT_DOWN: own kill/ram, another pilot's kill, bot-vs-bot, crash, collision; DOWN: bot shot a player, collision with a bot) | ✓ VERIFIED | bots.js:486-487 (own kill/ram and every other BOT_DOWN line through feedLine), bots.js:495-500 (`downText` returns parts with `botRef` for the victim and the bot pilot), bots.js:468 (host rivalDown). index.js:120-129 (DOWN collision partner and the bot-shot-player lines through feedLine + botRef(bot)). The suite tests only the ram path, so I wrote a spot-check that injects each line shape into the page's real WebSocket handler (results under Behavioral Spot-Checks): all 11 PASS |
| 3 | Human pilots' names never get the badge; pvp/coop aces keep plain text | ✓ VERIFIED | `botRef` is applied only to BOT_DOWN `name`/`byBot` and DOWN `bot`; `grep "botRef(nameOf"` is 0 in both files. `botRef.bot = serverBots`, so pvp/coop tokens render as plain names (identical text to before). Spot-check: a fake human named "Golden Tomcat" (a live bot's callsign) produced `Steel Tomcat BOT ★★ shot down Golden Tomcat`, `💥 Golden Tomcat collided with Steel Tomcat BOT ★★` and `Golden Tomcat shot down Steel Tomcat BOT ★★`, each with exactly one badge, on the bot. In TDM, the server ignores a client's BOT_DOWN (server.mjs:503) and builds DOWN.bot from its own records (server.mjs:326-338, 359) |
| 4 | A callsign reaches the feed only as text, never parsed as HTML | ✓ VERIFIED | `grep -cE "innerHTML\|insertAdjacentHTML\|outerHTML" src/mp/bots.js` = 0; the DOWN handler in index.js has none either (the only innerHTML in index.js is the pre-existing team score at line 199, built from constants and numbers). Spot-check `markupNotParsed`: name `<img src=x onerror="window.__xss=1">` rendered as text, 0 `<img>` elements, `window.__xss` undefined |
| 5 | Roster chip and kill feed share one helper, botTag in bots.js; chip still reads "Name BOT ★★" | ✓ VERIFIED | `export function botTag` in bots.js:140; index.js imports it (line 45). Local botStars/botTag removed (`grep "const botStars\|const botTag" src/mp/index.js` = 0). `starsByName` is filled in setRoster (bots.js:241). tdmScoreboard PASS: "Steel Tomcat BOT ★★ · LV 1 · 100 HP" |
| 6 | Browser check tdmKillFeedBotBadge proves both the BOT_DOWN "You rammed" line and the DOWN "Collided with" line carry exactly one BOT badge with the rammed bot's stars | ✓ VERIFIED (flaky once, see Anti-Patterns) | Check present (mp-browser.mjs:208-226). PASS in 2 of 3 full runs. The failed run reported `lines: []`: by the time the check's diagnostic ran, the feed lines had already expired (8.5 s), although tdmRamDownsBot's `feedShown` had seen both lines moments earlier. Decoration is synchronous and nothing in src/ removes `.kill-notif` early, so a line that exists is already decorated. This is check timing under load, not product behaviour |

**Score (01-10):** 6/6

### Observable Truths: Plans 01-01..01-09 (63), regression check

| Plan | Truths | Status | Regression evidence (this run) |
|------|--------|--------|--------------------------------|
| 01-01 | 7 | ✓ 7/7 | Node v24.19.0; aceTrace exact on both branches; suites green |
| 01-02 | 6 | ✓ 6/6 | test:sim 12/12 (lintBoundaryRejects/Allows, simLintClean, rngParity, aimDrawsThree, canDamageUnitRules); src/sim unchanged |
| 01-03 | 6 | ✓ 6/6 | dogfight/lonelyAce PASS; rival.js and src/sim byte-identical to master; pvpAceSharedWithGuest PASS |
| 01-04 | 7 | ✓ 7/7 | world* checks PASS in test:mp; PROTOCOL_VERSION still 12 (BOT-10 fields are additive) |
| 01-05 | 9 | ✓ 9/9 | test:mp PASS (headlessMatchFlies, tiersPerTeam, weakestLeaves, respawnAfter3s, chaserCap, accumulatorParity, jitterParity, maxCatchup, pausedWithoutHumans, botHitValidation) |
| 01-06 | 9 | ✓ 9/9 | tdmServerBots, botsSurviveHostLeave, tdmBotBadges, tdmTabScoreboard, pvpAceSharedWithGuest PASS. The 01-06 prohibition's kill-feed part now holds (01-10) |
| 01-07 | 8 | ✓ 8/8 | botVsBotKill, windowFavoursTarget, graceBlocksBullets, teammateNotHit, flareRateLimited PASS; tdmBotTracersFromServer, tdmMissileGhostOnServer PASS |
| 01-08 | 7 | ✓ 7/7 | unitHpAuthority, unitDiesAtZero, botsFarmUnits, farmXp, lateJoinerUnitHp PASS; tdmBotFarmSeen PASS |
| 01-09 | 4 | ✓ 4/4 | Docs unchanged in substance; MULTIPLAYER.md gained the BOT-10 scoring section. protocol.js header (line 12) no longer says tdm bots are "flown by the host" (the old Info item is fixed) |

### Observable Truth: BOT-10 (new phase requirement, from quick task 261003-adz)

| Truth | Status | Evidence |
|-------|--------|----------|
| In TDM, a collision between enemy planes gives each team +1 and each pilot one kill and one death; a death with no enemy credit gives the other team +1; bot-vs-bot kills keep scoring | ✓ VERIFIED | `scoreDeath` (server.mjs:569-574) is the single scoring path: the killer's team scores, otherwise `1 - victimTeam`. `downInCollision` (348-363) credits only an enemy partner still in the room. `ramPlayer` (371-378) checks teams mode, enemy, alive, grace and RAM_RANGE, then downs the rammed plane first. A client's DOWN can't carry a collision: `handle(MSG.DOWN)` calls `downPlayer(c, m)` with no collision argument (line 393). The sim's `botDown` carries `col`, and simEvent credits an enemy partner (292-306). Tests PASS in this run: tdmScore, botVsBotScores, botRamDowns, lastHitOneLifeOnly, ramTeammateRefused, ramFarRefused, ramGraceRefused, pvpRamScores, ramWhileDeadRefused, clientCannotClaimCollision, collisionEndsMatch, botMidAirScores (+1 each team, k/d each), botTeammateMidAirScoresForOtherTeam (other team +2, no kills), botCrashScoresForOtherTeam, midAirCollision, crashNoCredit, botVsBotKill; browser: tdmRamDownsBot, tdmPvpRamClaimSent, tdmBotKillScores. Owner UAT test 5 (real players, ram each other and bots): pass |

**Score:** 75/75 verified (5 + 63 + 6 + 1). 0 present-but-behavior-unverified.

### Prohibitions (must-NOT, judgment tier; verdicts are non-authoritative)

| Plan | Statement (short) | Verdict | Flag |
|------|-------------------|---------|------|
| 01-01 | Don't push; leave VibePilot.7z and backup/ alone | Holds. The owner confirmed it in UAT test 2. Re-checked: master 18 ahead of origin, multiplayer 111 ahead; 7z/backup untracked | resolved by owner |
| 01-05 | No silent rubber-banding of bot tier/skill | Holds (UAT test 2) | resolved by owner |
| 01-06 | Never present a bot as human: badge everywhere incl. kill feed | **Now holds.** It was partly violated in the kill feed; plan 01-10 fixed that (truths 1-3 above) | resolved by 01-10 + owner UAT test 1 decision |
| 01-07 | Lag never resolves in the bot's favour | Holds (UAT test 2); BOT-10 left the hit windows unchanged | resolved by owner |
| 01-10 | No bot shown as a human in the kill feed; no BOT badge on a human | Holds: spot-check 11/11, including a human using a bot's callsign | unverified-prohibition — included in the single human item below |

### Required Artifacts

`verify.artifacts` on 01-10-PLAN.md: 4/4 passed. Earlier plans: unchanged since the previous run (30/30), and their files still exist.

| Artifact | Status | Details |
|----------|--------|---------|
| `src/mp/bots.js` (botTag, botRef, feedLine, starsByName, downText → parts) | ✓ VERIFIED | Exists, substantive (no stub), wired: BOT_DOWN handler and rivalDown hook call feedLine; index.js imports botRef/botTag/feedLine |
| `src/mp/index.js` (DOWN lines via feedLine/botRef; chip via botTag) | ✓ VERIFIED | Lines 45, 120-129, 189 |
| `src/mp/mp.css` (.kill-notif .feed-bot / .feed-stars) | ✓ VERIFIED | Lines 107-110; loaded by index.js:68 |
| `tests/mp-browser.mjs` (tdmKillFeedBotBadge) | ✓ VERIFIED | Runs in the suite, PASS 2/3 (see Anti-Patterns) |
| BOT-10: `server/server.mjs` scoreDeath/downInCollision/ramPlayer, `server/sim/roomSim.mjs` col/midAir/owedXp | ✓ VERIFIED | Wired into simEvent, downPlayer and the HIT/BOT_HIT routes |

### Key Link Verification

`verify.key-links` on 01-10-PLAN.md: 4/4 verified. I also checked them by hand:

| From | To | Via | Status |
|------|----|-----|--------|
| bots.js onNet(BOT_DOWN) | feedLine | own kill/ram line and `feedLine(downText(...))` (2 call sites) | ✓ WIRED |
| index.js onNet(DOWN) | bots.js | `import { …botRef, botTag, feedLine… } from './bots.js'`; 4 feedLine calls, 3 botRef(bot) | ✓ WIRED |
| bots.js setRoster | starsByName | `if (BOT_STARS[r.tier]) starsByName.set(r.name, …)` ← BOT_ROSTER / WELCOME.bots | ✓ WIRED |
| mp.css | feedLine spans | `.kill-notif .feed-bot`, `.feed-stars` | ✓ WIRED |
| server.mjs HIT ram | ramPlayer → downPlayer(collision) → scoreDeath | lines 412, 371-378, 348-363, 569 | ✓ WIRED |
| roomSim botDown col | server simEvent → BOT_DOWN col + scoreDeath | lines 292-306 | ✓ WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| Kill-feed badge stars | stars per callsign | BOT_ROSTER / WELCOME.bots ← server roomSim.roster() (tierName) → setRoster → starsByName | Yes: tdmKillFeedBotBadge expected stars come from the server's `tierName` (`BOT_STARS[...]` = 2) and matched the page's ★★ | ✓ FLOWING |
| Kill-feed bot names | BOT_DOWN name/byBot, DOWN bot | server simEvent / downPlayer / downInCollision | Yes (tdmRamDownsBot, tdmKillFeedBotBadge) | ✓ FLOWING |
| Team score | room.score | scoreDeath → SCORE broadcast | Yes (botMidAirScores etc., tdmBotKillScores) | ✓ FLOWING |

### Behavioral Spot-Checks (run by the verifier in this session)

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Lint, multiplayer | `npm run lint` | exit 0 | ✓ PASS |
| src/sim headless, multiplayer | `npm run test:sim` | 12/12, exit 0 | ✓ PASS |
| Server + RoomSim + BOT-10 | `npm run test:mp` | 155 PASS, 0 FAIL, "all passed", exit 0 | ✓ PASS |
| MP browser, run 1 | `npm run test:mp-browser` | 30/31: `tdmKillFeedBotBadge` FAIL (`lines: []`); every other check PASS, including tdmRamDownsBot (`feedShown: true`) | see re-runs |
| MP browser, run 2 | same | 31/31, "all passed", exit 0 | ✓ PASS |
| MP browser, run 3 | same | 31/31, "all passed", exit 0 | ✓ PASS |
| SP browser, multiplayer | `npm run test:browser` | 38/38, aceTrace exact, exit 0 | ✓ PASS |
| Master lint / sim / browser | in VibePilot-master @ 3bf8612 | lint exit 0; test:sim 12/12; test:browser 38/38, aceTrace exact, exit 0 (no flaky re-run needed) | ✓ PASS |
| Kill-feed line shapes (verifier script, scratchpad/feedcheck.mjs: real server, TDM room, messages injected into the page's WebSocket onmessage) | `node feedcheck.mjs` | 11/11 PASS: botDownByPlayer, botVsBot (2 badges ★★★ + ★★), botCrash, botMidAir (2 badges), botMateCollision ("a teammate" unbadged), botShotHumanNamedLikeBot, humanNamedLikeBotCollidedWithBot, humanNamedLikeBotShotBot (1 badge each, never on the human), markupNotParsed, meShotDownByBot, noPageErrors. `realLinesBadged` saw 0 live bot lines in its 12 s window, so it proves nothing either way | ✓ PASS |

The known score-limit race (bot crash points reaching 25 mid-suite, per 01-10-SUMMARY) did not happen in my three runs: scores stayed at or below [9,11] after the forced match end.

### Probe Execution

The phase declares no `scripts/*/tests/probe-*.sh`. Its probes are the browser-probes.mjs / mp-*.mjs checks, which I ran myself (above).

### Requirements Coverage

| Requirement | Source | Status | Evidence |
|-------------|--------|--------|----------|
| HOST-05 | 01-01, 01-09 | ✓ SATISFIED | Node v24.19.0; suites run on node_modules playwright-core |
| SIM-01 | 01-02, 01-03 | ✓ SATISFIED | lintBoundaryRejects, simLintClean; lint exit 0 |
| SIM-02 | 01-02, 01-03 | ✓ SATISFIED | test:sim dogfight, noDomShims, simNoDom |
| SIM-03 | 01-01..01-03 | ✓ SATISFIED | aceTrace exact on both branches; all suites green |
| BOT-01 | 01-06 | ✓ SATISFIED | tdmServerBots, botsSurviveHostLeave; owner UAT test 3 |
| BOT-02 | 01-05, 01-06 | ✓ SATISFIED | botHitValidation, botHitFriendlyDropped, botHitKills |
| BOT-03 | 01-07 | ✓ SATISFIED | downAttributedFromLastHit, lastHitOneLifeOnly |
| BOT-04 | 01-05 | ✓ SATISFIED | accumulatorParity, jitterParity, browserLikeBand (advisory reliance note) |
| BOT-05 | 01-05, 01-06, 01-10 | ✓ SATISFIED | tiersPerTeam, tdmBotNameTag, tdmBotBadges, tdmKillFeedBotBadge, verifier spot-check 11/11 |
| BOT-06 | 01-05 | ✓ SATISFIED | chaserCap (max 2) |
| BOT-07 | 01-05, 01-06 | ✓ SATISFIED | pausedWithoutHumans, emptyRoomPausesBots, rejoinResumes |
| BOT-08 | 01-08 | ✓ SATISFIED | unitHpAuthority, botsFarmUnits, tdmBotFarmSeen |
| BOT-09 | 01-04 | ✓ SATISFIED | worldManifestUploaded, worldBadHash, worldHashMatches |
| BOT-10 | quick 261003-adz (no phase plan) | ✓ SATISFIED | See the BOT-10 truth above: 17 server/sim checks and 3 browser checks PASS; owner UAT test 5 pass |

All 14 phase IDs are covered. BOT-10 is mapped to Phase 1 in REQUIREMENTS.md and ROADMAP.md, but no phase PLAN's `requirements:` lists it. It was delivered by quick task 261003-adz instead (requirements-completed: [BOT-10]). It is covered, not orphaned. REQUIREMENTS.md maps no other IDs to Phase 1.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| 13 files changed since the last verification | — | TBD / FIXME / XXX / TODO / HACK / PLACEHOLDER | — | None found |
| tests/mp-browser.mjs `tdmKillFeedBotBadge` | 208-226 | Timing-sensitive: it waits for the badge only after `pageDown` (≤ 2.5 s) and `feedShown` (≤ 3 s), while feed lines live 8.5 s. Under load the lines can expire before the check reads them. It failed once in 3 runs here, with `lines: []` | WARNING (test robustness, non-blocking) | Not a product defect. Hardening idea: assert the badge inside the `feedShown` predicate, or capture the lines' DOM when `feedShown` first passes |
| tests/mp-browser.mjs (TDM sequence) | — | Known score-limit race: since BOT-10, bot crashes score, so the 25-point limit can be reached mid-suite and reset stats (01-10-SUMMARY: tdmRamDownsBot `kills: 0`, botsSurviveHostLeave and others failed once) | Info (non-blocking, not reproduced here) | Track it. One option is a higher score limit for the probe room in tests |
| src/mp/bots.js | 241 | `BOT_STARS[r.tier]` does a plain object lookup, so a roster tier of `__proto__`/`constructor` would store a non-number. tagFor/feedLine compare `> 0`, so the result is just "BOT" with no stars. In TDM only the server sends the roster | Info | Harmless |
| src/mp/match.js | 25-29 | Match-end screen builds HTML with innerHTML; bot names go through `esc` and show as "Name · bot" with no stars | Info | Out of scope here; Phase 3 MATCH-03 rebuilds the results screen |
| .claude/CLAUDE.md | Tech stack | Still says "Node.js 18+" (IN-01) | Info | Project instructions disagree with engines >=24 |

### Human Verification Required

#### 1. Kill-feed badge look (plan 01-10 human-check; confirms the 01-10 prohibition verdict)

**Test:** Run `npm run mp-server` and open http://127.0.0.1:8787/?mp=tdm&room=look in Chrome. Shoot down a bot, ram another, then watch the feed while bots fight each other and shoot at you.
**Expected:** Every feed line that names a bot shows its callsign, then a small grey BOT plate and gold stars. Your name and other players' names have no badge. The badge stays readable and grey on the orange lines and on the red highlighted lines.
**Why human:** "Clear but not shouting" on a moving feed is a visual judgement. The automated checks prove the DOM, the text and the classes, not how they look.

### Gaps Summary

There are no gaps. 01-UAT gap 1 is closed in code:
- every kill-feed line that names a TDM server bot shows the BOT badge and its tier stars;
- human names are never badged, even when a human uses a bot's callsign;
- callsigns are rendered as text only.

My own 11-shape spot-check covers the line shapes the suite doesn't. BOT-10 is implemented server-side through a single scoring path. 17 server/sim checks and 3 browser checks cover it, and the owner passed it in UAT test 5. Nothing regressed:
- lint, test:sim, test:mp and test:browser (aceTrace exact) pass on multiplayer;
- master is unchanged at 3bf8612 and passes lint, test:sim and test:browser;
- test:mp-browser passed 2 of 3 runs. The one failure was the new tdmKillFeedBotBadge check's timing, recorded above as a non-blocking warning.

The status is `human_needed` rather than `passed` for one reason. Plan 01-10 deferred a visual check of the new kill-feed badge to the end of the phase (`<human-check>` in Task 2), and the owner hasn't seen the badge yet: UAT test 1 asked for it, but before it existed. The same look also confirms the 01-10 judgment-tier prohibition. Once the owner confirms it, the phase can be marked passed. Every other previous human item was resolved in 01-UAT.md tests 2-5.

---

_Verified: 2026-10-03T10:32:52Z_
_Verifier: Claude (gsd-verifier)_


## Owner confirmation (2026-10-03)

The one remaining human item (kill-feed BOT badge look) passed in 01-UAT test 6. Status set to passed.
