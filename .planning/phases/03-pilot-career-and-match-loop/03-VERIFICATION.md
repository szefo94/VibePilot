---
phase: 03-pilot-career-and-match-loop
verified: 2026-10-06T05:58:30Z
verified_head: 2dd5b30
status: gaps_found
score: 68/73 must-haves verified
covered_files:
  - .planning/phases/03-pilot-career-and-match-loop/03-01-PLAN.md
  - .planning/phases/03-pilot-career-and-match-loop/03-01-SUMMARY.md
  - .planning/phases/03-pilot-career-and-match-loop/03-02-PLAN.md
  - .planning/phases/03-pilot-career-and-match-loop/03-02-SUMMARY.md
  - .planning/phases/03-pilot-career-and-match-loop/03-03-PLAN.md
  - .planning/phases/03-pilot-career-and-match-loop/03-03-SUMMARY.md
  - .planning/phases/03-pilot-career-and-match-loop/03-04-PLAN.md
  - .planning/phases/03-pilot-career-and-match-loop/03-04-SUMMARY.md
  - .planning/phases/03-pilot-career-and-match-loop/03-05-PLAN.md
  - .planning/phases/03-pilot-career-and-match-loop/03-05-SUMMARY.md
  - .planning/phases/03-pilot-career-and-match-loop/03-06-PLAN.md
  - .planning/phases/03-pilot-career-and-match-loop/03-06-SUMMARY.md
  - .planning/phases/03-pilot-career-and-match-loop/03-07-PLAN.md
  - .planning/phases/03-pilot-career-and-match-loop/03-07-SUMMARY.md
  - .planning/phases/03-pilot-career-and-match-loop/03-08-PLAN.md
  - .planning/phases/03-pilot-career-and-match-loop/03-08-SUMMARY.md
  - .planning/phases/03-pilot-career-and-match-loop/03-09-PLAN.md
  - .planning/phases/03-pilot-career-and-match-loop/03-09-SUMMARY.md
  - .planning/phases/03-pilot-career-and-match-loop/03-10-PLAN.md
  - .planning/phases/03-pilot-career-and-match-loop/03-10-SUMMARY.md
  - MULTIPLAYER.md
  - eslint.config.js
  - index.html
  - package.json
  - server/server.mjs
  - server/sim/botDirector.mjs
  - server/sim/roomSim.mjs
  - src/career/career.js
  - src/career/catalog.js
  - src/career/medals.js
  - src/career/nemesis.js
  - src/career/save.js
  - src/combat/collision.js
  - src/combat/enemyBullets.js
  - src/combat/hits.js
  - src/entities/models.js
  - src/entities/rival.js
  - src/game/gameOver.js
  - src/game/hooks.js
  - src/game/progression.js
  - src/game/rules.js
  - src/game/session.js
  - src/main.js
  - src/mp/bots.js
  - src/mp/careerLink.js
  - src/mp/index.js
  - src/mp/match.js
  - src/mp/mp.css
  - src/mp/remotePlanes.js
  - src/mp/rooms.js
  - src/mp/scoreboard.js
  - src/net/callsigns.js
  - src/net/net.js
  - src/net/protocol.js
  - src/player/paint.js
  - src/player/wingTrails.js
  - src/sim/ace.js
  - src/ui/careerStats.js
  - src/ui/hangar.js
  - src/ui/insignia.js
  - src/ui/labels.js
  - src/ui/questHud.js
  - style.css
  - tests/browser-probes.mjs
  - tests/career.mjs
  - tests/mp-browser.mjs
  - tests/mp-server.mjs
  - tests/mp-sim.mjs
covered_digest: "v2:sha256:0dc579dec1a93324d5d23057d05e728f6593205f73b571062e98f12991439e9a"
behavior_unverified: 1
insufficient_spec: 1
overrides_applied: 0
gaps:
  - truth: "ROADMAP SC3: The results screen lists itemised XP for each player (the losing side earns some too) and the medals each player earned (also 03-05 truth 'every other pilot's total' and 03-07 truth 'the results screen shows each pilot's medals')"
    status: partial
    reason: >-
      The pilot's own line is itemised and committed correctly (resultsCommitsCareer, itemisedXp, drawHalfBonus pass), but the
      list of other pilots on the results screen is `best` = the top 5 rows of m.stats sorted by kills, bots included
      (src/mp/match.js:111-112, `.slice(0, 5)`). Other pilots' XP totals and medal chips are only drawn inside that list
      (match.js:124). So in a default 5 v 5 TDM, where server bots fill the teams, a human pilot who is not in the top 5 by
      kills appears with no XP total and no medals. A human with no kill and no death has no stats row and never appears,
      even when they earned objective XP. The plan truth "every other pilot's total" and the 03-05 SUMMARY claim
      "every pilot's total" do not hold. 03-07's "each pilot's medals" fails for the same reason.
    artifacts:
      - path: "src/mp/match.js"
        issue: "showMatchEnd builds the pilot list from m.stats only, sliced to 5 and including bots; m.xp (every present human's line) and m.medals are read only for those 5 rows"
    missing:
      - "List every human key in m.xp (the server sends a line for every human still in the room) with its total XP and its medal chips, even when it is outside the top 5 by kills or has no stats row. The best-pilots ranking can stay as it is."
      - "An mp-browser assertion: a results payload with more than 5 stats rows, plus a human with only objective XP, still shows every human's total and medals"
deferred:
  - truth: "ROADMAP SC2 (part): 'Every multiplayer mode runs warmup → live → results → next match' — Co-op and Shared skies have no match lifecycle yet"
    addressed_in: "Phase 4"
    evidence: "D-15 (03-CONTEXT) and REQUIREMENTS MATCH-01: 'Co-op and Shared skies get their match flow with the Phase 4 modes'; Phase 4 SC1 (CTF match ends at 3 captures or 10 minutes) and SC3 (co-op run of 5–8 waves that ends with a grade). The server state machine is generic (MODES[mode].match). Shared skies has no enemies, so it has no match; this follows the requirement text, not a later SC."
behavior_unverified_items:
  - truth: "03-01: navigator.storage.persist() is requested only from requestPersist(), called by user gestures (Start, Hangar open), once per page and only when the API exists and persisted() is false"
    test: "Firefox, fresh profile: open the game, press Start, then open the Hangar twice"
    expected: "At most one persistent-storage prompt per page load. No prompt when storage is already persistent. No error where navigator.storage is missing."
    why_human: "The guard (persistAsked, API checks) is present and wired from session.js Start and hangar.js openHangar, but no probe runs it. The browser prompt can only be seen in a real browser."
insufficient_spec_items:
  - truth: "03-01 (verification: backstop): XP pace (CAREER_XP_PER_HOUR = 30000, rank 2 ≈ 12 min, top ≈ 30 h) matches real play"
    why: "Tagged backstop. The curve is implemented (catalog.js RANKS, ranksIncreasing and rankBoundaries pass), but whether it matches real play needs a playtest. The career records XP and seconds flown for this."
prohibitions_flagged:
  - statement: "03-07 MATCH-04 (judgment): MUST NOT add non-combat or style medals"
    verdict: "holds (non-authoritative LLM judgment): catalog.js MEDALS has exactly the 9 combat medals of D-12. No Kamikaze, Flare Dodger, Base Breaker, MVP or Survivor. medalsCount passes."
    flag: "unverified-prohibition — human review recommended"
human_verification:
  - test: "Match HUD and results (03-02): npm run mp-server, two tabs on /?mp=tdm&room=uat; watch warmup → live → results → next; on a short-time-limit server let a match tie"
    expected: "WARMUP countdown, then a live HUD with time left and 'first to 30'. Results show the winner or DRAW and count down to the next match, which starts by itself. Readable on a phone in landscape."
    why_human: "HUD readability and timing feel"
  - test: "Pilot tab and export/import (03-04): fly a sortie, Hangar → Pilot, Export → Copy; import the code in another browser or a phone"
    expected: "Stats match the sortie, and the insignia sits next to the full rank name. The second browser shows the same rank, XP and stats after confirming. A code with one character changed is refused as 'damaged code'. The dialog fits a phone in landscape."
    why_human: "Clipboard, a second device, visual layout"
  - test: "Match XP and results (03-05): play a TDM match to the results"
    expected: "XP toasts as XP is earned. The results itemise Kills / Objectives / Medals / Win or Draw bonus / Total / Career +N. The rank line moves, and after a reload the Pilot tab shows the XP. Level resets to 1 when the next match goes live, and HP never exceeds 110."
    why_human: "Whether the results screen is 'worth reading' is a judgment (see also the gap on other pilots' totals)"
  - test: "Hangar Plane tab and cosmetics art (03-06): import a rank-20 code, try every paint, decal, title and trail, plus the Red/Blue band; Done; fly; press N"
    expected: "Each paint is a distinct flat-shaded scheme. Decals sit on the fin (shark mouth on the nose) with no z-fighting. The band reads as Red or Blue. The trail shows its colour and N still toggles it. Locked items show the rank needed. Fits a phone in landscape."
    why_human: "Art quality, readability, phone layout"
  - test: "Medal toasts and chips (03-07): score quick kills in TDM, one with missiles"
    expected: "Medal toasts appear as medals are earned. Chips show on the results screen. The Pilot tab counts the medals after a reload."
    why_human: "Readability of chips on desktop and phone"
  - test: "Single-player nemesis (03-08): Ace Hunt until an ace shoots you down; Restart; wait for the first ace"
    expected: "The first ace has that callsign and a red skull on its tag. The radio says 'Your nemesis <callsign> is in the air!'. Downing it shows '+250 XP'. The Pilot tab lists the nemesis."
    why_human: "Skull readability and callout timing"
  - test: "Create-room dialog (03-09): /?mp picker → create TDM 3 per team, 4 humans, 10 kills, no time limit; open it from a second tab"
    expected: "The dialog stays within the server maximum and hides unused fields. The list shows '10 kills · no time limit · 3 v 3' and '1 / 4'. Bots fill to 3 v 3. Fits a phone in landscape."
    why_human: "Form usability and phone layout"
  - test: "Pilot identity in MP (03-10): two tabs with different careers (one rank 20); fly close; hold Tab; finish a match; change paint in one Hangar"
    expected: "Each tab sees the other's paint, decal, trail and a clear team band. Tags show insignia and title. The scoreboard, roster chip and results show the insignia (bots have none). After the Hangar change the tab rejoins and the other tab sees the new look."
    why_human: "Team readability with custom paints, trail look"
  - test: "MP nemesis (03-10): get shot down by the same enemy bot several times (or import a career whose nemesis is a bot name); wait for the next match"
    expected: "At warmup the enemy ace carries the nemesis name. One radio callout, a red skull, and the bonus on downing it. The Pilot tab lists it."
    why_human: "Callout timing and skull readability in a live match"
  - test: "persist() prompt (behavior-unverified, 03-01): see behavior_unverified_items"
    expected: "At most one prompt per page; none when storage is already persistent"
    why_human: "Real browser permission UI"
  - test: "XP pace backstop (03-01): play about 15 minutes of single-player, then about 1 hour across modes"
    expected: "Rank 2 after roughly 12 minutes; progress feels steady toward the top rank in about 30 hours"
    why_human: "Backstop truth: needs a playtest"
  - test: "MATCH-04 judgment prohibition: review the medal list in src/career/catalog.js"
    expected: "Only combat medals (D-12)"
    why_human: "Judgment-tier prohibition: the LLM verdict is non-authoritative"
---

# Phase 3: Pilot Career and Match Loop Verification Report

**Phase Goal:** Every flight, from a single-player sortie to a multiplayer match, adds to one saved pilot career. TDM matches run back-to-back by themselves, with a results screen worth reading.
**Verified:** 2026-10-06T05:58:30Z (HEAD 2dd5b30, after the review fix run)
**Status:** gaps_found
**Re-verification:** No (initial verification)

> **MVP-mode note:** ROADMAP marks Phase 3 `Mode: mvp`, but the goal is not a User Story (`user-story.validate` → `valid: false`: it has no "As a … / I want to … / so that …"). Verification went ahead goal-backward against the 5 roadmap success criteria and all 10 plans' must_haves, as the orchestrator asked. If MVP framing matters for later tooling, set a proper goal with `/gsd mvp-phase 3`.

## Goal Achievement

### Goal outcome coverage

| Goal outcome | Evidence | Status |
| --- | --- | --- |
| Single-player sorties add to one saved career | `progression.js addXP` → `onXp` → `career.js addCareerXp` (sp 1:1); flush every 60 s, on game over and on pagehide; probes careerSave (XP 7000 → reload → rank 2) and careerStats | ✓ |
| Multiplayer matches add to the same career | `careerLink.js handleCareerXp` (MSG.XP × 1.5 at once), `commitMatchEnd` (win/draw bonus once per `ep:id`); mp-browser resultsCommitsCareer | ✓ |
| TDM matches run back-to-back by themselves | Server tick `advanceMatch` (warmup → live → sudden → end → warmup), with no timers; mp-server cyclesAgain, resultsThenWarmup, lifecyclePausesEmpty | ✓ |
| A results screen worth reading | Own itemised line, rank line, best pilots and medal chips are present. **Other pilots' totals and medals appear only for the top 5 rows by kills, bots included** | ✗ partial (gap) |

### Observable Truths: Roadmap Success Criteria (the contract)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | Rank, lifetime stats and unlocks survive reloads and a damaged main save (backup restore); export as a code and import elsewhere | ✓ VERIFIED | `save.js` loadRecord/flushDelta/backup/corrupt/newer-format; career.mjs backupRestore, corruptKept, newerSaveKept, importKeepsPrevious, exportRoundTrip, importRejects; probes careerSave, careerExport, careerExportUi (all PASS). Importing on a real second device is a human check |
| SC2 | Every MP mode runs warmup → live → results → next with no input; TDM ends at 30 kills / 8 min, sudden death on a tie; level boosts within the cap | ✓ VERIFIED (TDM + PvP); co-op/skies DEFERRED | `MATCH` {30, 480000, 15000, 20000, 120000}; `advanceMatch`, `checkLimits`, `timeUp`; mp-server lifecycleGoesLive, scoreLimitEnds, timeLimitEnds, suddenDeath, suddenDraw, pvpTimedMatch, cyclesAgain; cap: botLevelCap (mp-sim), hpClampedInTdm, tdmLevelCap, levelCapOffInSp. Co-op/Shared skies: D-15 → Phase 4 |
| SC3 | Results list itemised XP for each player (a loss pays), the medals each player earned; then XP shows in rank and lifetime stats | ✗ FAILED (partial) | Own line itemised and committed; a loss keeps personal XP (itemisedXp, drawHalfBonus, pvpWinBonus, resultsCommitsCareer). **But** `match.js:111-124` lists other pilots' totals and medals only for the top 5 stats rows by kills (bots included), so other humans can be missing. See Gaps |
| SC4 | Ranking up unlocks paints, decals and titles; in MP others see each pilot's cosmetic | ✓ VERIFIED | `catalog.js` COSMETICS: 7 paints, 6 decals, 5 titles (18 unlockable) plus 4 trail colours, with every rank 2..20 unlocking something (cosmeticsUnlockEveryRank); hangar probe (locks, Done, reload); server `cleanPilot(m.pilot)`, pilotRelayed, pilotCleaned; mp-browser tdmPeerCosmetics, peerInsigniaEverywhere, hangarChangeRejoins |
| SC5 | The ace that downed the player most returns by name as a nemesis and is called out | ✓ VERIFIED | SP: `collision.js lastAceAttacker` ← `rival.js userData.shooter / d.owner`; `nemesis.js` tally, callout, bonus; `rival.js` first ace takes `nemesis()`; probe nemesisSp (Licho returns, skull, radio line, aceTrace exact). MP: HELLO.nem → `cleanNemesis` → director names the enemy ace at warmup; nemesisName, nemesisRejectsFreeText, nemesisAtWarmup, directorWantedNames, mpNemesis |

### Observable Truths: Plan must_haves (68)

| Plan | Truths | Status | Evidence / notes |
| --- | --- | --- | --- |
| 03-01 Career record | 11 | 9 ✓ · 1 ⚠️ PBU · 1 insufficient_spec | SP XP 1:1 + reload (careerSave); versioned record + backup + corrupt kept (backupRestore, corruptKept, newerSaveKept); legacy migration (migrateFromBestScore); rank derived, never stored (ranksIncreasing, rankBoundaries); code format and refusals (exportRoundTrip, importRejects, noProtoPollution); idempotency (emptyFlushNoWrite, exportStable); concurrency (twoWritersMerge); no gameplay effect (aceTrace, cosmeticsKeepMap sameStats); no src/mp or net import (spNoMp). **⚠️ persist() once-per-page guard: present and wired, not exercised.** **XP pace: backstop → human** |
| 03-02 Match lifecycle | 8 | 8 ✓ | All lifecycle mp-server checks PASS, incl. lifecyclePausesEmpty, lateJoinerSeesPhase, warmupNoScore, noScoreAfterEnd, coopNoLifecycle; tdmMatchScreen; tdmKillFeedBotBadge (MutationObserver) PASS |
| 03-03 Bots in the match | 4 | 4 ✓ | `ace.js statLevel` / `world.levelCap`; roomSim `setScoring` gates `creditKill`; botLevelCap, scoringOffNoXp, farmOffNoXp, markersOffNoXp PASS; aceTrace exact |
| 03-04 Pilot screen | 6 | 6 ✓ | Hangar button (index.html:148, enabled at worldReady); Pilot tab rank, XP bar and stats rows (`careerStats.js statRows`); playerKill hook (hits.js:72); gameOver hook (gameOver.js:37); export/import with confirmation (careerExportUi); textContent only; probes careerRank, careerStats, careerExportUi |
| 03-05 Match XP | 8 | 7 ✓ · 1 ✗ | Ledger and MSG.XP (xpAsEarned); ×1.5 at once (resultsCommitsCareer); win/draw/PvP bonuses (itemisedXp, drawHalfBonus, pvpWinBonus); level cap 3 and reset at live (tdmLevelCap); HP clamp (hpClampedInTdm); nothing pays outside live (noXpOutsideLive, leaverNoLine). **✗ "every other pilot's total" on the results: top-5 by kills only** |
| 03-06 Hangar cosmetics | 8 | 8 ✓ | Plane tab, pickers, locks, band preview, Done → setCosmetics + flush + applyOwnCosmetics + cosmeticsChanged; renderer dispose and context loss (hangar probe contextLost true); cosmeticsKeepMap (same map, same stats, same collision boxes); aceTrace |
| 03-07 Combat medals | 4 | 3 ✓ · 1 ✗ | 9 medals (medalsCount); server-computed from its kill stream (medals.onKill in scoreDeath; medalMissileAceServer, medalsInEnd); caps, first blood, streak reset, no bot medals (medalCaps, medalFirstBlood, medalStreakResets, medalBotsGetNone); career counts (`careerLink countMedal`). **✗ "results screen shows each pilot's medals": only the top-5 rows get chips** |
| 03-08 SP nemesis | 5 | 5 ✓ | nemesisSp probe covers empty → no nemesis and unchanged names; tally from an ace hit; return by name; skull; radio; +250; crash not tallied. Attribution only for non-friendly aces and only when `!RULES.respawn`; aceTrace exact |
| 03-09 Room rules and caps | 7 | 7 ✓ | roomRules, rulesClampScoreTime, rulesIgnoredOnLobby, rulesIgnoredForJoiner, roomCapsClamp, joinRefusedAtRoomMax, teamSizeFill, bothTeamsFull, nemesisName, nemesisRejectsFreeText, nemesisAtWarmup; createRoomDialog (mp-browser). **MATCH-08 cap:** a single constant `ROOM_CAPS = { teamSize: 5, humans: 10 }` (protocol.js:99), documented as the interim value that 02-08 replaces (protocol.js:94-98, MULTIPLAYER.md:229/455), overridable via `startMpServer({ roomCaps })`, published on `/rooms` as `caps`. Not measured, by design |
| 03-10 Pilot identity in MP | 7 | 7 ✓ | HELLO.pilot from careerPilot() → server cleanPilot → JOIN/WELCOME (pilotRelayed, pilotCleaned); remote paint/decal/band/trail/insignia/title (tdmPeerCosmetics, peerInsigniaEverywhere); rejoin on a cosmetic change (hangarChangeRejoins); MP nemesis tally, callout, skull and bonus, never a human (mpNemesis); built after worldReady (worldHashMatches, worldMismatches 0) |

**Score:** 68/73 truths verified (1 present, behavior-unverified; 1 insufficient_spec / backstop; 3 failed, all from one root cause: the results list)

### Deferred Items

| # | Item | Addressed In | Evidence |
| --- | --- | --- | --- |
| 1 | Match lifecycle for Co-op (and Shared skies) | Phase 4 | D-15; MATCH-01 text "Co-op and Shared skies get their match flow with the Phase 4 modes"; Phase 4 SC1 and SC3 (CTF match limits, co-op wave runs with a grade) |

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `src/career/catalog.js` | Ranks, cosmetics, medals, bonuses, cleanPilot | ✓ VERIFIED | 137 lines, pure; used by save, career, server, Hangar and MP |
| `src/career/save.js` | Versioned record, backup, corrupt, newer-format, export/import code | ✓ VERIFIED | 338 lines; CR-01 and WR-01 fixes present (isNewerFormat, PREIMPORT_KEY) |
| `src/career/career.js` | Live career API, flush points, modes | ✓ VERIFIED | Imported by main.js:42; all 20 planned exports present |
| `src/career/medals.js` | Pure medal tracker | ✓ VERIFIED | Imported by server.mjs:62 |
| `src/career/nemesis.js` | SP nemesis hooks | ✓ VERIFIED | Imported by rival.js:51 |
| `src/ui/hangar.js`, `careerStats.js`, `insignia.js` | Hangar, Pilot tab, insignia | ✓ VERIFIED | session.js:18/158 opens the Hangar; insignia used by careerStats, match, scoreboard, remotePlanes |
| `src/player/paint.js`, `wingTrails.js setTrailColor`, `models.js playerPlaneGeos` | Paint variants, decals, band, own look | ✓ VERIFIED | worldReady → rAF → applyOwnCosmetics; buildPaintedPlane used by Hangar and remotePlanes |
| `server/server.mjs` | Lifecycle, ledger, medals, rules, caps, pilot | ✓ VERIFIED | advanceMatch, enterPhase, endMatch, matchXp, payXp, awardMedals, cleanRules, cleanPilot |
| `server/sim/roomSim.mjs`, `botDirector.mjs`, `src/sim/ace.js` | levelCap, setScoring, renameBot, wanted names | ✓ VERIFIED | mp-sim botLevelCap, scoringOffNoXp, directorWantedNames |
| `src/mp/match.js` | Phase HUD and results | ⚠️ PARTIAL | HUD and own itemised results correct; other pilots' list truncated (gap) |
| `src/mp/careerLink.js` | MP ↔ career | ✓ VERIFIED | XP ×1.5, commit once per `ep:id`, nemesis tally, callout and bonus |
| `src/net/protocol.js` | MATCH, MODES levelCap/match, ROOM_CAPS, cleanRules | ✓ VERIFIED | PROTOCOL_VERSION stays 12 |

`gsd verify.artifacts`: 39/39 artifacts pass across the 10 plans.

### Key Link Verification

The `verify.key-links` tool could not resolve the plans' `from:` fields because they contain descriptors such as "addXP" and "tickRoom". All 25 link patterns were grepped by hand in their source files. **25/25 WIRED**:
onXp( · flushDelta( · advanceMatch(room · if (!scoring(room)) · runHooks('matchPhase' · levelCap: MODES · roomSim levelCap · if (!scoring) · action === 'hangar' · runHooks('playerKill' · commitMatchEnd( · resetProgression( · setCosmetics( · corePlaneComponents · medals.onKill( · userData.shooter · rival nemesis() · searchParams.set('sl' · room.rules · net.js nemesis() · cleanPilot(m.pilot) · buildPaintedPlane( · bots.js nemesis · onHook('cosmeticsChanged' · world.levelCap

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| --- | --- | --- | --- | --- |
| Pilot tab (careerStats.js) | rank, stats | careerView() = stored record + pending deltas | yes (careerStats probe: kills, deaths, best score after a real sortie) | ✓ FLOWING |
| Results (match.js) own line | m.xp[p<id>] | server matchXp(room) from room.ledger | yes (resultsCommitsCareer) | ✓ FLOWING |
| Results (match.js) other pilots | m.stats top 5 + m.xp/m.medals | server end message | data present for all humans but **filtered to 5 stats rows** | ⚠️ PARTIAL |
| Remote planes | peer.pilot | HELLO.pilot → cleanPilot → JOIN/WELCOME | yes (tdmPeerCosmetics) | ✓ FLOWING |
| Room list rules | /rooms rules + caps | room.rules / defaultRules(roomCaps) | yes (roomsListDefaults, createRoomDialog) | ✓ FLOWING |

### Behavioral Spot-Checks (full suites, each run once at HEAD 2dd5b30)

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Lint | `npm run lint` | exit 0 | ✓ PASS |
| Sim + career unit checks | `npm run test:sim` | 41 PASS, "all career checks passed", exit 0 | ✓ PASS |
| Server + room sim | `npm run test:mp` | 219 PASS, exit 0 (incl. matchEpochUnique, hostBotDownBounded, downBotHintNeedsHost, lifecyclePausesEmpty) | ✓ PASS |
| Single-player browser probes | `BROWSER_PATH=… npm run test:browser` | 49 PASS, exit 0 (careerSave, careerExport, careerRank, careerStats, nemesisSp, careerExportUi, hangar, cosmeticsKeepMap, aceTrace, spNoMp; known-flaky splash and bosses passed) | ✓ PASS |
| MP browser | `BROWSER_PATH=… npm run test:mp-browser` | 49 PASS, exit 0 (tdmMatchScreen, resultsCommitsCareer, tdmLevelCap, tdmPeerCosmetics, peerInsigniaEverywhere, hangarChangeRejoins, mpNemesis, levelCapOffInSp, createRoomDialog; known-flaky tdmGuestSeesBots and plotMinionsBiteGuest passed) | ✓ PASS |

No failures, so no re-runs were needed.

### Probe Execution

Step 7c: no `scripts/*/tests/probe-*.sh` declared or present for this phase. The "probes" here are the browser-probe suite above, which was run in this process.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| --- | --- | --- | --- | --- |
| PROF-01 | 03-01 | Versioned save, migrations, backup, persist(), survives reloads | ✓ SATISFIED | save.js and career.js; careerSave, backupRestore, corruptKept, newerSaveKept; persist() present (behavior human-checked) |
| PROF-02 | 03-01, 03-04 | Export/import code across browsers | ✓ SATISFIED | exportCode/decodeCode; careerExport, careerExportUi; cross-device is a human check |
| PROF-03 | 03-01, 03-04 | Rank from lifetime SP + MP XP; stats screen | ✓ SATISFIED | rankForXp; Pilot tab; careerRank, careerStats, resultsCommitsCareer |
| PROF-04 | 03-06, 03-10 | ~15–20 cosmetics unlocked by rank; visible to others | ✓ SATISFIED | 18 paints/decals/titles (+4 trail colours); hangar, tdmPeerCosmetics |
| PROF-05 | 03-08, 03-09, 03-10 | Nemesis returns by name and is called out | ✓ SATISFIED | nemesisSp, mpNemesis, nemesisName, nemesisAtWarmup |
| MATCH-01 | 03-02 | TDM auto loop; PvP timed; co-op/skies in Phase 4 | ✓ SATISFIED | lifecycle tests; coopNoLifecycle (as specified) |
| MATCH-02 | 03-02 | 30 kills / 8 min; tie → sudden death | ✓ SATISFIED | scoreLimitEnds, timeLimitEnds, suddenDeath, suddenDraw |
| MATCH-03 | 03-05 | Itemised XP on results (a loss pays); XP saved to profile | ⚠️ PARTIAL | Own itemised line and the save are verified; the list of other players is truncated (gap) |
| MATCH-04 | 03-07 | 8–12 medal types, shown on the results screen | ⚠️ PARTIAL | 9 server-computed medals verified; results show chips only for the top-5 rows (same gap) |
| MATCH-06 | 03-03, 03-05 | In-match level boost capped in TDM | ✓ SATISFIED | botLevelCap, tdmLevelCap, hpClampedInTdm, levelCapOffInSp |
| MATCH-07 | 03-09 | Creator sets score and time limits; defaults 30 / 8 | ✓ SATISFIED | roomRules, rulesClampScoreTime, rulesIgnoredForJoiner, createRoomDialog |
| MATCH-08 | 03-09 | Pilots per team and max humans, capped by the server maximum | ✓ SATISFIED (interim cap) | `ROOM_CAPS` single constant (5 v 5 / 10), documented as the placeholder that 02-08 replaces; roomCapsClamp, joinRefusedAtRoomMax, bothTeamsFull |

All 12 phase requirement IDs are claimed by at least one plan. REQUIREMENTS.md maps no other ID to Phase 3; MATCH-05 is Phase 4. **No orphaned requirements.** REQUIREMENTS.md marks MATCH-03 and MATCH-04 `[x] Complete`; given the gap, that is optimistic.

### Prohibitions (must_haves.prohibitions)

| Plan | Prohibition | Tier | Enforcement evidence | Disposition |
| --- | --- | --- | --- | --- |
| 03-01 | No silent loss of progress; import only via confirmed applyImport | test | corruptKept, newerSaveKept, importKeepsPrevious, careerExportUi | ✓ verified |
| 03-01 | Rank/career change no gameplay number | test | aceTrace, cosmeticsKeepMap sameStats | ✓ verified |
| 03-01 | Export code carries only the record | test | exportOnlyRecord | ✓ verified |
| 03-02 | Nothing scores outside live | test | warmupNoScore, noScoreAfterEnd, noXpOutsideLive | ✓ verified |
| 03-03 | No SP change from the brain cap | test | aceTrace exact | ✓ verified |
| 03-04 | No import without a confirmation showing both ranks | test | careerExportUi (from/to names) | ✓ verified |
| 03-05 | A loss still pays; leavers keep XP | test | xpAsEarned, itemisedXp, resultsCommitsCareer | ✓ verified |
| 03-05 | No cap or reset in SP | test | levelCapOffInSp, aceTrace | ✓ verified |
| 03-06 | No cosmetic gameplay effect | test | cosmeticsKeepMap (stats and boxes equal) | ✓ verified |
| 03-07 | No non-combat medals | judgment | LLM verdict: holds (9 combat medals) | ⚠️ flagged: human review recommended |
| 03-08 | Nemesis changes nothing but name, skull, radio and bonus | test | nemesisSp (tier/HP/level same), aceTrace | ✓ verified |
| 03-09 | Joiners and lobby rooms can't change rules | test | rulesIgnoredOnLobby, rulesIgnoredForJoiner | ✓ verified |
| 03-09 | No room over the server maximum | test | roomCapsClamp, joinRefusedAtRoomMax, bothTeamsFull | ✓ verified |
| 03-09 | No bot named from free text or after a human | test | nemesisRejectsFreeText, directorNoWantedSameNames | ✓ verified |
| 03-10 | No client free text via cosmetics | test | pilotCleaned, tdmPeerCosmetics (catalog title text) | ✓ verified |
| 03-10 | A human is never a nemesis | test | mpNemesis (a player kill is not tallied) | ✓ verified |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| --- | --- | --- | --- | --- |
| (all 48 changed impl/test files) | — | TBD / FIXME / XXX / TODO / HACK / placeholder in added lines | none found | — |
| `src/mp/match.js` | 111-112, 124 | Results list `.slice(0, 5)` over stats rows; other pilots' XP and medals read only there | 🛑 Blocker (goal truth SC3) | Other humans can be missing from the results |
| `src/mp/rooms.js` | 21 | `FALLBACK_CAPS = { teamSize: 5, humans: 10 }` repeats ROOM_CAPS as a literal (client fallback until the first /rooms answer) | ℹ️ Info | When 02-08 changes ROOM_CAPS, the client fallback won't follow; the server stays authoritative (clamps in cleanRules) |
| `src/career/career.js` | 31-41, 176-208 | Module-level side effects (review IN-07, open) | ℹ️ Info | Against the CLAUDE.md convention; works |
| review IN-01..IN-09 | — | Open info items (03-REVIEW-DISPOSITION) | ℹ️ Info | Out of scope of the fix run. IN-06 (unit kills not counted in match modes) skews lifetime K/D and favourite weapon in MP |

### Human Verification Required

See the `human_verification` frontmatter (12 items): the HUD and results feel, the Pilot tab and cross-device import, match XP results, Hangar Plane tab art and phone fit, medal toasts and chips, SP nemesis skull and callout, the create-room dialog, MP pilot identity visuals, MP nemesis, the persist() prompt (behavior-unverified), the XP pace backstop, and the MATCH-04 judgment prohibition.

### Gaps Summary

One root cause, three must-haves (roadmap SC3, 03-05 truth 4, 03-07 truth 3): **the results screen does not list every pilot.** `showMatchEnd` in `src/mp/match.js` ranks `m.stats` rows (humans and bots) by kills and keeps 5. Other pilots' XP totals and medal chips are drawn only on those rows. In the default TDM, bots fill 5 v 5, so a second or third human who is not top-5 by kills is not shown with their XP or medals. A human with no kill or death (objective XP only) never appears. The server already sends every present human's line (`m.xp`) and medals (`m.medals`). The fix is client-only: render every `p<id>` in `m.xp`, with a regression assertion in mp-browser. The 03-05 SUMMARY's "every pilot's total" is therefore inaccurate.

Everything else in the goal holds at HEAD: one versioned career fed by SP and MP, backup/corrupt/newer-format safety, export/import, the server-run TDM loop with sudden death, the level cap, server medals, cosmetics seen by others, the nemesis in SP and MP, and room rules within a single documented `ROOM_CAPS` placeholder. All five suites pass.

**If the owner considers a top-5 results list enough** (the pilot's own block already has the full itemisation and own medals), accept the deviation instead with:

```yaml
overrides:
  - must_have: "The results screen lists itemised XP for each player and the medals each player earned"
    reason: "Own line fully itemised with own medals; others shown as the top-5 best pilots (kills) with totals and medal chips — enough for a 5 v 5 room"
    accepted_by: "Marcin"
    accepted_at: "<ISO timestamp>"
```

---

_Verified: 2026-10-06T05:58:30Z_
_Verifier: Claude (gsd-verifier)_
