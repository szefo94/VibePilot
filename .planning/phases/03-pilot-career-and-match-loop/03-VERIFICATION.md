---
phase: 03-pilot-career-and-match-loop
verified: 2026-10-06T10:49:52Z
verified_head: 0b23324
status: passed
score: 78/80 must-haves verified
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
  - .planning/phases/03-pilot-career-and-match-loop/03-11-PLAN.md
  - .planning/phases/03-pilot-career-and-match-loop/03-11-SUMMARY.md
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
covered_digest: "v2:sha256:a16469077fe2b1f070746e1784dd0007ae73114e6cf1602eeb3b93d29ff7bdf6"
behavior_unverified: 1
insufficient_spec: 1
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 68/73
  previous_head: 2dd5b30
  gap_closure_plan: 03-11 (commits cee99d1, e77c2f5, b40613f, 7a50612, c2fa303)
  gaps_closed:
    - "ROADMAP SC3: the results screen lists itemised XP for each player (a loss pays) and the medals each player earned. Every human key of the MATCH end xp/medals now gets a .me-pilots row with its XP total and medal chips, including a pilot outside the top 5 by kills and a pilot with objective XP only (match.js humanRows/pilotRow; mp-browser resultsListEveryPilot PASS)"
    - "03-05 truth 4: every other pilot's total on the results (same fix)"
    - "03-07 truth 3: the results screen shows each pilot's medals (same fix)"
  gaps_remaining: []
  regressions: []
  also_resolved:
    - "Info (previous report): rooms.js FALLBACK_CAPS literal now `FALLBACK_CAPS = ROOM_CAPS` (no number literals)"
    - "Review IN-06: unit kills in TDM/PvP reach the lifetime stats, only while live or in sudden death (careerLink.js playerKill listener; unitKillsInMatch PASS)"
deferred:
  - truth: "ROADMAP SC2 (part): 'Every multiplayer mode runs warmup → live → results → next match' — Co-op and Shared skies have no match lifecycle yet"
    addressed_in: "Phase 4"
    evidence: "D-15 (03-CONTEXT) and REQUIREMENTS MATCH-01: 'Co-op and Shared skies get their match flow with the Phase 4 modes'; Phase 4 SC1 (CTF match ends at 3 captures or 10 minutes) and SC3 (co-op run of 5–8 waves that ends with a grade). The server state machine is generic (MODES[mode].match). Shared skies has no enemies, so it has no match; this follows the requirement text, not a later SC."
advisory:
  - finding: "resultsFitTenPilots checks the panel and the .me-next countdown against the viewport, not .me-next against the panel's own bottom. #match-end now has max-height calc(100vh - 16px) with overflow: hidden, so a future, taller layout could clip rows inside a panel that still passes the viewport bounds"
    category: other
    reason: "Holds today: measured panel 59→541 px, countdown bottom 528 px, so nothing is clipped. Adding `next.bottom <= box.bottom` to the check would close the hole"
    evidence_status: "none provided (no failing run; test-robustness note only)"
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
  - test: "Match XP and results (03-05, 03-11): play a TDM match to the results with two tabs; the second pilot scores no kill but hits a base unit"
    expected: "XP toasts as XP is earned. The results itemise Kills / Objectives / Medals / Win or Draw bonus / Total / Career +N. Both pilots are listed under 'Pilots' with their XP total and medal chips, including the one with no kills; bots appear only in the short 'Best by kills' row. The rank line moves, and after a reload the Pilot tab shows the XP. Level resets to 1 when the next match goes live, and HP never exceeds 110."
    why_human: "Whether the results screen is 'worth reading' is a judgment"
  - test: "Full-room results panel (03-11): show a results screen with many pilots (a full room, or the resultsFitTenPilots payload from the console) on desktop and in a phone-sized landscape window or a real phone"
    expected: "The wider, centred two-column panel fits the screen, names and medal chips stay readable at the compact sizes, and flying underneath still works (the panel takes no input)"
    why_human: "Readability and phone layout are a visual judgment; the automated check only proves it fits 900×600"
  - test: "Hangar Plane tab and cosmetics art (03-06): import a rank-20 code, try every paint, decal, title and trail, plus the Red/Blue band; Done; fly; press N"
    expected: "Each paint is a distinct flat-shaded scheme. Decals sit on the fin (shark mouth on the nose) with no z-fighting. The band reads as Red or Blue. The trail shows its colour and N still toggles it. Locked items show the rank needed. Fits a phone in landscape."
    why_human: "Art quality, readability, phone layout"
  - test: "Medal toasts and chips (03-07): score quick kills in TDM, one with missiles"
    expected: "Medal toasts appear as medals are earned. Chips show on the results screen for every human pilot. The Pilot tab counts the medals after a reload."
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
**Verified:** 2026-10-06T10:49:52Z (HEAD 0b23324, after gap-closure plan 03-11)
**Status:** human_needed
**Re-verification:** Yes. The previous run (2026-10-06T05:58:30Z, HEAD 2dd5b30) found gaps (68/73). 03-11 closed the one gap, and nothing regressed.

> **MVP-mode note:** ROADMAP marks Phase 3 `Mode: mvp`, but the goal is not a User Story (no "As a … / I want to … / so that …"). Verification went ahead goal-backward against the 5 roadmap success criteria and all 11 plans' must_haves. If MVP framing matters for later tooling, set a proper goal with `/gsd mvp-phase 3`.

## Re-verification Summary

| Item | Previous | Now | Evidence |
| --- | --- | --- | --- |
| ROADMAP SC3 (results list itemised XP and medals for each player) | ✗ partial | ✓ VERIFIED | `match.js humanRows` builds rows from the union of the end's `xp` and `medals` keys that match `HUMAN_KEY = /^p\d{1,9}$/`, capped at `LIMITS.maxPlayers` and sorted by total. `pilotRow` builds each row (insignia, name, K/D, XP total, medal chips) with `createElement`/`textContent`. The server's `matchXp` sends a line for every human in `room.players`, zeros included (server.mjs:798-811), so the data reaches every row. **resultsListEveryPilot PASS**: Alpha is 7th by kills behind 6 bots, and Bravo has objective XP only and no stats row. Both are listed (Bravo 240, Alpha 200 with chips `First Blood`, `Double Kill ×2`); the best-by-kills list has 5 bot rows; the hostile key draws nothing (no stray img, no "999", `__resultsXss` null) |
| 03-05 truth 4 ("every other pilot's total") | ✗ | ✓ VERIFIED | Same fix and test |
| 03-07 truth 3 ("each pilot's medals") | ✗ | ✓ VERIFIED | Same fix and test |
| Info: `FALLBACK_CAPS` literal | ℹ️ | resolved | `rooms.js`: `const FALLBACK_CAPS = ROOM_CAPS;` (imported); `grep -cE "teamSize: *[0-9]" src/mp/rooms.js` = 0; createRoomDialog PASS |
| Review IN-06 (unit kills uncounted in match modes) | ℹ️ open | resolved | `careerLink.js:137` `onHook('playerKill', …)` counts `kind === 'unit'` only while `scoringNow()`. It is registered once (startCareerLink runs once at module init, `mp/index.js:65`). Server-bot proxies never reach `dead` in hits.js (l.48 returns early), so a bot kill is never also counted as a unit. career.js is unchanged since f9cbba4. **unitKillsInMatch PASS**: warmup = base, live unit +2 / bomb +1 / gun +1 / ace +0, end = live |

## Goal Achievement

### Goal outcome coverage

| Goal outcome | Evidence | Status |
| --- | --- | --- |
| Single-player sorties add to one saved career | `progression.js addXP` → `onXp` → `career.js addCareerXp`; flush points; careerSave, careerStats PASS | ✓ |
| Multiplayer matches add to the same career | `careerLink.js handleCareerXp`, `commitMatchEnd`; resultsCommitsCareer PASS; unit kills now also reach lifetime stats in match modes (unitKillsInMatch) | ✓ |
| TDM matches run back-to-back by themselves | Server tick `advanceMatch`; mp-server cyclesAgain, resultsThenWarmup, lifecyclePausesEmpty PASS | ✓ |
| A results screen worth reading | Own itemised line and rank line; **every human present** with XP total and medal chips; compact best-by-kills top 5; a full room fits 900×600 (resultsFitTenPilots: panel 59→541 px, countdown 528 px). Readability is a human judgment | ✓ (judgment → human) |

### Observable Truths: Roadmap Success Criteria (the contract)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | Rank, lifetime stats and unlocks survive reloads and a damaged main save (backup restore); export as a code and import elsewhere | ✓ VERIFIED | Regression: careerSave, careerExport, careerExportUi PASS; career.mjs "all career checks passed". Real second-device import is a human check |
| SC2 | Every MP mode runs warmup → live → results → next with no input; TDM ends at 30 kills / 8 min, sudden death on a tie; level boosts within the cap | ✓ VERIFIED (TDM + PvP); co-op/skies DEFERRED | Regression: test:mp 219 PASS (lifecycle, sudden death, limits); tdmLevelCap, levelCapOffInSp PASS |
| SC3 | Results list itemised XP for each player (a loss pays), the medals each player earned; then XP shows in rank and lifetime stats | ✓ VERIFIED (gap closed) | See Re-verification Summary; resultsCommitsCareer PASS (its text now also shows "PILOTS Alpha (you) 0K / 0D · 300 XP") |
| SC4 | Ranking up unlocks paints, decals and titles; in MP others see each pilot's cosmetic | ✓ VERIFIED | Regression: hangar, cosmeticsKeepMap, tdmPeerCosmetics, peerInsigniaEverywhere, hangarChangeRejoins PASS |
| SC5 | The ace that downed the player most returns by name as a nemesis and is called out | ✓ VERIFIED | Regression: nemesisSp, mpNemesis PASS; aceTrace exact |

### Observable Truths: Plan must_haves (75)

| Plan | Truths | Status | Evidence / notes |
| --- | --- | --- | --- |
| 03-01 Career record | 11 | 9 ✓ · 1 ⚠️ PBU · 1 insufficient_spec | Unchanged since the previous run (no 03-01 file touched by 03-11). **⚠️ persist() once-per-page guard: present and wired, not exercised.** **XP pace: backstop → human** |
| 03-02 Match lifecycle | 8 | 8 ✓ | Regression: test:mp lifecycle checks; tdmMatchScreen PASS (its log slice went from 160 to 600 characters, assertions unchanged; plan-sanctioned) |
| 03-03 Bots in the match | 4 | 4 ✓ | test:sim/test:mp; aceTrace exact |
| 03-04 Pilot screen | 6 | 6 ✓ | careerRank, careerStats, careerExportUi PASS |
| 03-05 Match XP | 8 | 8 ✓ | **Truth 4 now ✓** (resultsListEveryPilot); xpAsEarned, itemisedXp, resultsCommitsCareer, tdmLevelCap, hpClampedInTdm PASS |
| 03-06 Hangar cosmetics | 8 | 8 ✓ | hangar, cosmeticsKeepMap PASS |
| 03-07 Combat medals | 4 | 4 ✓ | **Truth 3 now ✓** (chips on every human row); medal server checks PASS |
| 03-08 SP nemesis | 5 | 5 ✓ | nemesisSp PASS; aceTrace exact |
| 03-09 Room rules and caps | 7 | 7 ✓ | createRoomDialog PASS; fallback caps are now ROOM_CAPS itself |
| 03-10 Pilot identity in MP | 7 | 7 ✓ | tdmPeerCosmetics, peerInsigniaEverywhere, hangarChangeRejoins, mpNemesis PASS |
| 03-11 Gap closure | 7 | 7 ✓ | (1) every human key gets a row: resultsListEveryPilot. (2) compact best-by-kills top 5: same check (5 rows, no Alpha), peerInsigniaEverywhere (insignia in `.me-best`). (3) textContent only, HUMAN_KEY filter, catalog medal names: hostile-key assertions; the only remaining `innerHTML` (match.js:184) carries fixed text, `esc`'d reason, numbers and catalog names. (4) 10 pilots fit 900×600: resultsFitTenPilots. (5) unit kills only while live/sudden, no double count: unitKillsInMatch, plus code read of hits.js. (6) FALLBACK_CAPS = ROOM_CAPS: grep and createRoomDialog. (7) SP unchanged: aceTrace exact, spNoMp PASS |

**Score:** 78/80 truths verified (5 roadmap SCs + 75 plan truths). 1 present but behavior-unverified (persist), 1 insufficient_spec (XP-pace backstop), 0 failed.

### Deferred Items

| # | Item | Addressed In | Evidence |
| --- | --- | --- | --- |
| 1 | Match lifecycle for Co-op (and Shared skies) | Phase 4 | D-15; MATCH-01 text "Co-op and Shared skies get their match flow with the Phase 4 modes"; Phase 4 SC1 and SC3 |

### Advisory (New Scope, Unevidenced)

| # | Finding | Category | Why Advisory |
| --- | --- | --- | --- |
| 1 | resultsFitTenPilots does not assert `.me-next` bottom ≤ panel bottom. The panel now clips (`overflow: hidden`, `max-height: calc(100vh - 16px)`), so a taller future layout could hide rows while still passing. Today: countdown 528 px < panel bottom 541 px | other | new scope, no failing evidence; test-robustness note |

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `src/mp/match.js` | `.me-pilots` per human, compact `.me-best`, headline via textContent, `me-many` | ✓ VERIFIED | HUMAN_KEY (2 uses), humanRows, pilotRow, rowList; `esc(r.name)` 0, `esc(headline)` 0. Previously ⚠️ PARTIAL |
| `src/mp/mp.css` | `.me-pilots`, `.me-cap`, `.me-you`, `.me-many` grid, `.me-wide`, `@media (max-height: 500px)`, `body.touch` | ✓ VERIFIED | All present (diff 2dd5b30..HEAD) |
| `src/mp/careerLink.js` | match-mode `onHook('playerKill')` → `countKill('unit', …)` gated by `scoringNow()` | ✓ VERIFIED | l.137; one registration |
| `src/mp/rooms.js` | `FALLBACK_CAPS = ROOM_CAPS` | ✓ VERIFIED | l.24, imported from protocol.js; read at both former readers |
| `tests/mp-browser.mjs` | resultsListEveryPilot, resultsFitTenPilots, unitKillsInMatch | ✓ VERIFIED | All three run and PASS |
| `MULTIPLAYER.md` | results paragraph, fallback sentence, change-log line | ✓ VERIFIED | "every human pilot present …", "falls back to `ROOM_CAPS` itself", 2026-10-06 log line |
| All previous-run artifacts (catalog, save, career, medals, nemesis, Hangar, paint, server, sim, protocol) | — | ✓ VERIFIED (regression) | Untouched by 03-11 except the files above; all suites pass |

### Key Link Verification

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| `match.js showMatchEnd` | `server.mjs matchXp / matchMedals` | every human key of `m.xp ∪ m.medals` → `.me-pilots` row | ✓ WIRED | humanRows reads both; server sends a line per `room.players` entry |
| `careerLink.js startCareerLink` (match modes) | `career.js countKill` | `onHook('playerKill')`, kind 'unit', `scoringNow()` | ✓ WIRED | `hits.js:72` fires the hook for rewarded local kills only |
| `rooms.js FALLBACK_CAPS` | `protocol.js ROOM_CAPS` | import | ✓ WIRED | no literals |
| Previous 25 links | — | — | ✓ WIRED (regression) | Covered by the passing suites |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| --- | --- | --- | --- | --- |
| Results (match.js) own line | m.xp[p<id>] | server matchXp | yes (resultsCommitsCareer) | ✓ FLOWING |
| Results (match.js) every human | m.xp / m.medals keys, m.stats K/D, peer names and ranks | server end message + net.peers | yes, all humans (resultsListEveryPilot) | ✓ FLOWING (previously ⚠️ PARTIAL) |
| Lifetime unit kills in match modes | playerKill hook | hits.js local kill | yes (unitKillsInMatch) | ✓ FLOWING |
| Pilot tab, remote planes, room list | — | — | regression PASS | ✓ FLOWING |

### Behavioral Spot-Checks (full suites, each run once at HEAD 0b23324, Node 24.19)

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Lint | `npm run lint` | exit 0 | ✓ PASS |
| Sim + career unit checks | `npm run test:sim` | 41 PASS, "all career checks passed", exit 0 | ✓ PASS |
| Server + room sim | `npm run test:mp` | 219 PASS, 0 FAIL, exit 0 | ✓ PASS |
| MP browser | `BROWSER_PATH=… npm run test:mp-browser` | 52 PASS, 0 FAIL, exit 0. New: resultsListEveryPilot, resultsFitTenPilots, unitKillsInMatch. Regression: tdmMatchScreen, resultsCommitsCareer, peerInsigniaEverywhere, tdmPeerCosmetics, hangarChangeRejoins, mpNemesis, tdmLevelCap, levelCapOffInSp, createRoomDialog, noPageErrors. Known-flaky tdmGuestSeesBots, plotMinionsBiteGuest and createRoomDialog passed first time | ✓ PASS |
| Single-player browser probes | `BROWSER_PATH=… npm run test:browser` | 47 PASS, 0 FAIL, exit 0. All 47 probes defined in tests/browser-probes.mjs ran (the file is unchanged since before 2dd5b30; the previous report's "49" was a miscount). aceTrace `pass: true` (exact golden trace, 181 samples per tier), spNoMp (no `src/mp` or `src/net` request without ?mp), careerSave, careerStats, nemesisSp, hangar, cosmeticsKeepMap; known-flaky splash and bosses passed | ✓ PASS |

No failures, so no re-runs were needed. No process was left running; both background suites exited on their own.

### Probe Execution

Step 7c: no `scripts/*/tests/probe-*.sh` declared or present for this phase. The "probes" here are the browser-probe suite above, which was run in this process.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| --- | --- | --- | --- | --- |
| PROF-01 | 03-01 | Versioned save, migrations, backup, persist(), survives reloads | ✓ SATISFIED | careerSave, backupRestore, corruptKept, newerSaveKept; persist() behavior is a human check |
| PROF-02 | 03-01, 03-04 | Export/import code across browsers | ✓ SATISFIED | careerExport, careerExportUi; cross-device is a human check |
| PROF-03 | 03-01, 03-04, 03-11 | Rank from lifetime SP + MP XP; stats screen | ✓ SATISFIED | careerRank, careerStats, resultsCommitsCareer; match-mode unit kills now counted (unitKillsInMatch) |
| PROF-04 | 03-06, 03-10 | ~15–20 cosmetics unlocked by rank; visible to others | ✓ SATISFIED | hangar, tdmPeerCosmetics |
| PROF-05 | 03-08, 03-09, 03-10 | Nemesis returns by name and is called out | ✓ SATISFIED | nemesisSp, mpNemesis, nemesisName, nemesisAtWarmup |
| MATCH-01 | 03-02 | TDM auto loop; PvP timed; co-op/skies in Phase 4 | ✓ SATISFIED | lifecycle tests; coopNoLifecycle (as specified) |
| MATCH-02 | 03-02 | 30 kills / 8 min; tie → sudden death | ✓ SATISFIED | scoreLimitEnds, timeLimitEnds, suddenDeath, suddenDraw |
| MATCH-03 | 03-05, 03-11 | Itemised XP on results (a loss pays); XP saved to profile | ✓ SATISFIED (was ⚠️ PARTIAL) | Own itemised line + every human's total (resultsListEveryPilot, resultsFitTenPilots, resultsCommitsCareer) |
| MATCH-04 | 03-07, 03-11 | 8–12 medal types, shown on the results screen | ✓ SATISFIED (was ⚠️ PARTIAL) | 9 server-computed medals; chips on every human row |
| MATCH-06 | 03-03, 03-05 | In-match level boost capped in TDM | ✓ SATISFIED | botLevelCap, tdmLevelCap, hpClampedInTdm, levelCapOffInSp |
| MATCH-07 | 03-09 | Creator sets score and time limits; defaults 30 / 8 | ✓ SATISFIED | roomRules, rulesClampScoreTime, rulesIgnoredForJoiner, createRoomDialog |
| MATCH-08 | 03-09, 03-11 | Pilots per team and max humans, capped by the server maximum | ✓ SATISFIED (interim cap) | `ROOM_CAPS` single constant, now also the client fallback; roomCapsClamp, joinRefusedAtRoomMax, bothTeamsFull |

All 12 phase requirement IDs are claimed by at least one plan. REQUIREMENTS.md maps no other ID to Phase 3; MATCH-05 is Phase 4. **No orphaned requirements.** REQUIREMENTS.md's `[x] Complete` for MATCH-03 and MATCH-04 is now backed by evidence.

### Prohibitions (must_haves.prohibitions)

| Plan | Prohibition | Tier | Enforcement evidence | Disposition |
| --- | --- | --- | --- | --- |
| 03-01 | No silent loss of progress; import only via confirmed applyImport | test | corruptKept, newerSaveKept, importKeepsPrevious, careerExportUi | ✓ verified |
| 03-01 | Rank/career change no gameplay number | test | aceTrace, cosmeticsKeepMap sameStats | ✓ verified |
| 03-01 | Export code carries only the record | test | exportOnlyRecord | ✓ verified |
| 03-02 | Nothing scores outside live | test | warmupNoScore, noScoreAfterEnd, noXpOutsideLive | ✓ verified |
| 03-03 | No SP change from the brain cap | test | aceTrace exact | ✓ verified |
| 03-04 | No import without a confirmation showing both ranks | test | careerExportUi | ✓ verified |
| 03-05 | A loss still pays; leavers keep XP | test | xpAsEarned, itemisedXp, resultsCommitsCareer | ✓ verified |
| 03-05 | No cap or reset in SP | test | levelCapOffInSp, aceTrace | ✓ verified |
| 03-06 | No cosmetic gameplay effect | test | cosmeticsKeepMap | ✓ verified |
| 03-07 | No non-combat medals | judgment | LLM verdict: holds (9 combat medals) | ⚠️ flagged: human review recommended |
| 03-08 | Nemesis changes nothing but name, skull, radio and bonus | test | nemesisSp, aceTrace | ✓ verified |
| 03-09 | Joiners and lobby rooms can't change rules | test | rulesIgnoredOnLobby, rulesIgnoredForJoiner | ✓ verified |
| 03-09 | No room over the server maximum | test | roomCapsClamp, joinRefusedAtRoomMax, bothTeamsFull | ✓ verified |
| 03-09 | No bot named from free text or after a human | test | nemesisRejectsFreeText, directorNoWantedSameNames | ✓ verified |
| 03-10 | No client free text via cosmetics | test | pilotCleaned, tdmPeerCosmetics | ✓ verified |
| 03-10 | A human is never a nemesis | test | mpNemesis | ✓ verified |
| 03-11 | No present human left off the results | test | resultsListEveryPilot, resultsFitTenPilots | ✓ verified |
| 03-11 | No player text on the results as HTML | test | resultsListEveryPilot (hostile key: stray img 0, no "999", onerror never fired) | ✓ verified |
| 03-11 | No match-mode unit kill outside live/sudden; no client count of pilot/bot/ace kills | test | unitKillsInMatch (warmup and end flat, ace +0) | ✓ verified |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| --- | --- | --- | --- | --- |
| (all files changed 2dd5b30..HEAD) | — | TBD / FIXME / XXX / TODO / HACK / placeholder in added lines | none found | — |
| `src/mp/match.js` | 184 | `innerHTML` for the panel skeleton | ℹ️ Info | Carries only fixed text, the `esc`'d reason, numbers, team CSS constants and catalog names (careerLines). Player names and the PvP winner go through textContent |
| `src/career/career.js` | 31-41, 176-208 | Module-level side effects (review IN-07, open) | ℹ️ Info | Against the CLAUDE.md convention; works; unchanged |
| review IN-01..IN-05, IN-07..IN-09 | — | Open info items (03-REVIEW-DISPOSITION) | ℹ️ Info | IN-06 is now resolved by 03-11 |

The previous blocker (`match.js` `.slice(0, 5)` as the only place other pilots' XP and medals appeared) is gone: the slice now feeds only the best-by-kills list, and XP and medals come from `humanRows`.

### Human Verification Required

See the `human_verification` frontmatter (13 items): the HUD and results feel; the Pilot tab and cross-device import; match XP results with a no-kill second pilot (03-05 and the 03-11 harvested check); the full-room results panel on desktop and phone landscape (03-11); Hangar Plane tab art and phone fit; medal toasts and chips; the SP nemesis skull and callout; the create-room dialog; MP pilot identity visuals; MP nemesis; the persist() prompt (behavior-unverified); the XP pace backstop; and the MATCH-04 judgment prohibition.

### Gaps Summary

None remain. The single root-cause gap from the previous run (the results screen showed other pilots' XP and medals only on the top 5 rows by kills, bots included) is closed. `showMatchEnd` now draws a DOM-built row for every human key in the match end's `xp`/`medals`, with K/D, XP total and catalog medal chips, and the best-by-kills top 5 sits beside it as a compact list. The new mp-browser checks prove that a pilot 7th by kills, an objective-only pilot with no stats row, and a hostile key are each handled. A 10-pilot room fits 900×600. Two owner-approved extras also hold: match-mode unit kills reach the lifetime stats only while live or in sudden death, and the dialog's fallback caps are `ROOM_CAPS`. All five gates pass at HEAD 0b23324, aceTrace is exact and spNoMp passes, so nothing regressed.

Automated checks are complete. The status is `human_needed` because of the visual, feel and backstop items above.

---

_Verified: 2026-10-06T10:49:52Z_
_Verifier: Claude (gsd-verifier)_


## Owner confirmation (2026-10-06)

All 10 human items in 03-UAT.md passed (owner: "pass all tests"). Status set to passed.
