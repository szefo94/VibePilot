---
phase: 03-pilot-career-and-match-loop
plan: 05
subsystem: multiplayer-match
tags: [match-xp, career, ledger, results-screen, level-cap, tdm, pvp]
status: complete

requires:
  - phase: 03-01
    provides: "src/career/career.js addCareerXp / countKill / countDeath / recordMatch / careerRank / setCareerMode / flush / scheduleFlush; catalog MP_BONUS, WIN_BONUS, DRAW_BONUS, RANKS"
  - phase: 03-02
    provides: "server match state machine (lifecycle, scoring, matchMsg, enterPhase, endMatch, checkLimits), src/mp/match.js handleMatch and results screen, MODES.tdm.levelCap 3"
  - phase: 03-03
    provides: "server/sim/roomSim.mjs setScoring gate (bots earn nothing outside live/sudden)"
provides:
  - "server/server.mjs — room.ledger + room.matchNo, payXp(room, key, xp, src, medal) → MSG.XP, scoreDeath info { xp, weapon, victimTier, victimHuman }, matchXp (win / draw / PvP-leader bonus), MATCH id + itemised xp, objective XP on UNIT_HIT, TDM HP clamp"
  - "src/net/protocol.js — MSG.XP, MATCH end id/xp doc, maxHpAtLevel(level)"
  - "src/mp/careerLink.js — startCareerLink(mode), handleCareerXp(m), commitMatchEnd(m)"
  - "src/mp/match.js — itemised results line, every pilot's total XP, rank line; resetProgression on 'live'"
  - "src/game/rules.js RULES.levelCap; src/game/progression.js level-cap guard + resetProgression()"
affects: [03-07 medals (payXp 'medal', scoreDeath info), 03-08 nemesis, 03-09 room rules, 03-10 insignia on the results]

actuals:
  tokens: 15200
  tasks: 3
  commits: 3
plan_head_before: df9cc693dfaab41f9257661509acfb248393ab5b
plan_head_after: 7e8e0ae51360cb584b7c636c999251fd4fe051c1

tech-stack:
  added: []
  patterns:
    - "XP is paid inside scoreDeath before checkLimits, so the kill that decides a match is already on the ledger when endMatch itemises it"
    - "The client commits a match end once per server match id; the WELCOME copy of an end never commits"
    - "Personal XP goes into the career as earned (MSG.XP × MP_BONUS); only the win/draw bonus waits for the end"

key-files:
  created:
    - src/mp/careerLink.js
  modified:
    - src/net/protocol.js
    - server/server.mjs
    - src/mp/match.js
    - src/mp/index.js
    - src/mp/mp.css
    - src/game/progression.js
    - src/game/rules.js
    - tests/mp-server.mjs
    - tests/mp-browser.mjs

key-decisions:
  - "payXp pays only in a match room (lifecycle) while live or in sudden death. Co-op and shared skies keep paying through the client's in-game XP × MP_BONUS ('mp-free'), so nothing is counted twice"
  - "tally() now returns whether the killer was credited, and payXp uses the same rule as the kill count (no teamkill or crash XP)"
  - "PvP draw bonus goes to the human pilots tied on the most kills (kills > 0); in TDM a draw gives every present pilot DRAW_BONUS"
  - "The host's pvp BOT_DOWN keeps its own scoring code; only payXp (host xp clamped to 0..2000) was added before checkLimits"
  - "Deaths count in the career in every MP mode (DOWN for this pilot); kills come from DOWN/BOT_DOWN only in match modes (free modes use the playerKill hook)"
  - "resetProgression leaves a downed pilot's HP at or below the base (a wreck stays a wreck until its respawn)"

patterns-established:
  - "Server XP tests force a respawn with debugRoom(...).players.get(id).respawnAt = 0 instead of waiting LIMITS.respawnMs"

requirements-completed: [MATCH-03, MATCH-06]

coverage:
  - id: D1
    description: "A live-match kill pays the killer at once (MSG.XP, to it only); the career adds it × 1.5 and saves within a second"
    requirement: MATCH-03
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#xpAsEarned"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#resultsCommitsCareer"
        status: pass
    human_judgment: false
  - id: D2
    description: "Match end itemises every present pilot { kills, objectives, medals, win, total }; win +100 %, draw half, PvP top pilot / tied leaders; a loss keeps its XP; a leaver or late joiner has no line"
    requirement: MATCH-03
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#itemisedXp, leaverNoLine, drawHalfBonus, pvpWinBonus"
        status: pass
    human_judgment: false
  - id: D3
    description: "Objective XP from the server's unit table, once; nothing pays outside live/sudden (pilots and server bots)"
    requirement: MATCH-03
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#objectivesXp, noXpOutsideLive"
        status: pass
    human_judgment: false
  - id: D4
    description: "Results screen shows the pilot's itemised line, Career +N with the MP bonus, every pilot's total, the rank after the commit; the same end never commits twice"
    requirement: MATCH-03
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#resultsCommitsCareer, tdmMatchScreen, noPageErrors"
        status: pass
    human_judgment: false
  - id: D5
    description: "TDM level boost capped at 3 (1.5× damage, 110 HP, +10 gun ammo), reset to level 1 when a match goes live; server clamps TDM HP to 110; single-player uncapped and bit-exact"
    requirement: MATCH-06
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#tdmLevelCap, levelCapOffInSp"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#hpClampedInTdm"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace, spNoMp (44/44 PASS)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Whether the results screen is worth reading in a real two-tab match (XP toasts, itemised line, rank line, Hangar after a reload)"
    requirement: MATCH-03
    human_judgment: true
    rationale: "The plan's human-check: readability of the results screen is a judgment call"

duration: 33 min
completed: 2026-10-04
---

# Phase 3 Plan 05: Match XP into the career, the itemised results screen, and the player level cap Summary

**The server keeps a per-pilot XP ledger and sends each kill or objective to its pilot as it is earned. The client adds that to the career × 1.5 straight away. At the match end every present pilot gets an itemised line with the win, draw or PvP bonus, and the client commits that bonus once per match. In TDM the player's in-match level boost stops at level 3 and resets when a match goes live; single-player is unchanged.**

## Performance

- **Duration:** about 33 min
- **Started:** 2026-10-04T10:16:28Z
- **Completed:** 2026-10-04T10:49:58Z
- **Tasks:** 3 (1 tracer, 2 auto)
- **Files modified:** 10 (1 created, 9 modified)

## Accomplishments

- **Server ledger (`server/server.mjs`):** `room.ledger` and `room.matchNo`. `matchNo` goes up when a match goes live, and the ledger resets at warmup and live. `payXp` adds to the kills, objectives or medals bucket and sends `MSG.XP { xp, src, medal? }` to that pilot only. It pays only in a match room during live or sudden death, and only to a human still in the room. `scoreDeath` gets `info = { xp, weapon, victimTier, victimHuman }` from every caller: a bot shot down (the bot's `xpValue`), a pilot shot down (`PVP_KILL_XP`, plus the weapon from `lastPvpHit.w`) and a collision (`PVP_KILL_XP`, weapon `ram`). It pays before `checkLimits`, so the deciding kill is on the ledger when the match ends. `endMatch` attaches `xp` (`matchXp`): win = `Math.round(WIN_BONUS × personal)` for the winning team or the top PvP pilot, `Math.round(DRAW_BONUS × personal)` on a draw, 0 for the losers, who keep their own XP. The MATCH message carries `id`. A leaver's line is deleted. A unit from the manifest that a player takes to hp 0 pays that unit's XP once.
- **Career glue (`src/mp/careerLink.js`):** match modes set the career mode to `mp-match` and free modes to `mp-free`. `handleCareerXp` adds `round(xp × 1.5)` and schedules a flush. `commitMatchEnd` runs once per match id and only when this pilot has a line. It adds `round(win × 1.5)` and records win, loss or draw (PvP: by pilot key), then flushes. Kills and deaths for the lifetime stats come from DOWN and BOT_DOWN.
- **Results (`src/mp/match.js`, `mp.css`):** a live end (never the WELCOME copy) commits once. The screen shows "Kills +a · Objectives — · Medals — · Win/Draw bonus +d · Total N · Career +M (multiplayer +50 %)", adds "· N XP" to each pilot row, and shows a rank line (name, progress bar, XP to the next rank). Server text goes through `esc()`.
- **Level cap:** `RULES.levelCap` is null by default and set from the mode in MP (TDM 3). Past the cap, `addXP` skips the damage, HP and ammo block, but levels, XP, the banner and the DOM still update. `resetProgression()` runs when a match goes live. `maxHpAtLevel(level)` was added to the protocol, and the server clamps TDM `mh` and `hp` to 110.

## Task Commits

1. **Task 1 (tracer): ledger → MSG.XP → career × 1.5 → itemised end → results → win bonus**: `7007bec` (feat)
2. **Task 2: objectives XP, draw and PvP bonuses, nothing pays outside live**: `98fb13d` (feat)
3. **Task 3: TDM level cap 3, reset on live, server HP clamp**: `7e8e0ae` (feat)

## Files Created/Modified

- `src/mp/careerLink.js` (new): MP ↔ career (startCareerLink, handleCareerXp, commitMatchEnd)
- `server/server.mjs`: ledger, matchNo, payXp, matchXp, scoreDeath info, tally return value, objective XP, HP clamp
- `src/net/protocol.js`: MSG.XP, MATCH end id/xp doc, maxHpAtLevel
- `src/mp/match.js`: commit once, itemised line, per-pilot totals, rank line, resetProgression on live
- `src/mp/index.js`: startCareerLink, setRules levelCap
- `src/mp/mp.css`: .me-xp and .me-rank styles
- `src/game/rules.js`: RULES.levelCap
- `src/game/progression.js`: level-cap guard, resetProgression()
- `tests/mp-server.mjs`: xpAsEarned, itemisedXp, leaverNoLine, drawHalfBonus, pvpWinBonus, objectivesXp, noXpOutsideLive, hpClampedInTdm
- `tests/mp-browser.mjs`: resultsCommitsCareer, tdmLevelCap, levelCapOffInSp

## Decisions Made

See `key-decisions` in the frontmatter. The most important one: `payXp` also needs a match lifecycle, not only `scoring(room)`. Co-op has no lifecycle, so `scoring` is always true there, and server XP on top of the client's `mp-free` XP would count every co-op kill twice.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] No server XP in rooms without a match**
- **Found during:** Task 1
- **Issue:** The plan gates `payXp` on `scoring(room)` only. That is always true in co-op and shared skies, where the career already takes the in-game XP × MP_BONUS (`mp-free`), so those kills would have been paid twice.
- **Fix:** `payXp` also requires `lifecycle(room)`. `handleCareerXp` ignores MSG.XP unless the career mode is `mp-match`.
- **Files modified:** server/server.mjs, src/mp/careerLink.js
- **Commit:** 7007bec

**2. [Rule 1 - Bug] The deciding kill must be paid before the match ends**
- **Found during:** Task 1
- **Issue:** The plan has the XP paid "after a scored death". But `checkLimits` inside `scoreDeath` can end the match, which flips scoring off and computes the end's XP, so the last kill would have been neither paid nor itemised.
- **Fix:** `tally()` returns whether the kill was credited, and `scoreDeath` pays between `tally` and `checkLimits`.
- **Files modified:** server/server.mjs
- **Commit:** 7007bec

**3. [Rule 2 - Missing critical] Deaths in multiplayer reach the career**
- **Found during:** Task 1
- **Issue:** Multiplayer has no game over, so career.js's `gameOver` listener never counts an MP death.
- **Fix:** careerLink counts `countDeath()` on a DOWN for this pilot in every MP mode.
- **Files modified:** src/mp/careerLink.js
- **Commit:** 7007bec

**4. [Rule 1 - Robustness] The results keep showing the committed line on a repeat**
- **Found during:** Task 1
- **Issue:** `commitMatchEnd` returns null for a match id it has already committed, so a repeated end message would have dropped the itemised line from the screen.
- **Fix:** match.js keeps `{ id, res }` from the first commit and renders it for the same id.
- **Files modified:** src/mp/match.js
- **Commit:** 7007bec

**Total deviations:** 4 auto-fixed (3 bugs or robustness, 1 missing critical). **Impact:** no double XP in free-flight modes, the deciding kill always counts, deaths are recorded. No scope change.

## Issues Encountered

- My first `drawHalfBonus` / `pvpWinBonus` run failed because the test helper respawned only the victim, and a downed killer's HIT is dropped. The helper now respawns both sides. This was a test bug, not a product bug.
- `src/game/rules.js` and `progression.js` use CRLF line endings, so the scripted edits had to match `\r\n`.

## Verification

- `npm run lint`: clean
- `npm run test:mp`: 0 FAIL, all checks pass (including the 8 new ones)
- `npm run test:sim`: pass
- `npm run test:mp-browser`: all passed (tdmMatchScreen, resultsCommitsCareer, tdmLevelCap, levelCapOffInSp, noPageErrors)
- `npm run test:browser`: 44/44 PASS (aceTrace exact; spNoMp, careerSave, careerRank, combo, killFeedback)

## Known Stubs

- `server/server.mjs` `payXp(..., 'medal', medal)` and the `medals` bucket are never fed yet, so every line shows "Medals —". This is intentional: 03-07 adds the medal tracker on top of `scoreDeath`'s `info` (`weapon`, `victimTier`, `victimHuman`, which are passed but not read until then).
- `scoreDeath` `info.weapon` is null for bot kills because the sim's botDown event carries no `w` yet. 03-07 adds it.

## Threat Flags

None beyond the plan's threat model. MSG.XP and the MATCH end xp are covered by T-03-14 and T-03-15 (scoring gate, host xp clamp, once per match id), and the HP clamp by T-03-13.

## Next Phase Readiness

- 03-07 can call `payXp(room, key, xp, 'medal', id)` from a medal tracker fed by `scoreDeath`'s `info`. Medals then appear in the ledger, the end lines and the career with no client change.
- 03-10 can put the insignia next to the rank line (`.me-rank`).
- Not covered: in PvP, the host's kills of its own aces do not reach its career kill count, because a host never receives its own BOT_DOWN. Its XP is still paid by the server.

## Self-Check: PASSED
