---
phase: 03-pilot-career-and-match-loop
plan: 07
subsystem: multiplayer-match
tags: [medals, career, match-xp, results-screen, tdm, pvp, server-authority]
status: complete

requires:
  - phase: 03-01
    provides: "src/career/catalog.js MEDALS (9 combat medals { id, name, desc, xp, max }); career.js countMedal; the strict lint block for src/career/medals.js; the tests/career.mjs harness"
  - phase: 03-03
    provides: "server/sim/roomSim.mjs setScoring gate; bot.tierName ('hard' = ★★★ slot)"
  - phase: 03-05
    provides: "server payXp(room, key, xp, 'medal', id), room.ledger medals bucket, scoreDeath info { xp, weapon, victimTier, victimHuman }, lastPvpHit.w; careerLink handleCareerXp; match.js itemised results"
provides:
  - "src/career/medals.js — pure createMedalTracker() → { onKill, onDeath, awards, reset }, MULTI_KILL_MS and the medal thresholds, shared with the server"
  - "server/server.mjs — room.medals (reset with the ledger), awardMedals from scoreDeath and the host's BOT_DOWN, medal XP via payXp before checkLimits, MATCH end `medals`, DOWN / BOT_DOWN `w`"
  - "server/sim/roomSim.mjs — downBot { w } → botDown ev.w (the validated weapon of a player's killing hit)"
  - "src/mp/careerLink.js — a medal XP message counts the medal in the career and shows a toast; DOWN's w goes into the career's weapon counts"
  - "src/mp/match.js + mp.css — medal chips under each pilot's results row and in the pilot's own itemised block"
affects: [03-08 nemesis (same scoreDeath hook point), 03-10 insignia on the results, phase 4/5 match modes that reuse scoreDeath]

actuals:
  tokens: 12100
  tasks: 2
  commits: 3
plan_head_before: 6fd40517532156d259c8fba78eed71a53f7f557a
plan_head_after: 2aa8618e9c5c75e8836b7ce2fc2766a3369bb3ea

tech-stack:
  added: []
  patterns:
    - "Medals come only from deaths the server has scored: awardMedals runs inside scoreDeath (and the host BOT_DOWN path) after tally, so the credit rule (no teamkill, no crash credit) is the kill count's own"
    - "Medal XP is paid before checkLimits, so the medals of the deciding kill are on the ledger and in the end's medals"
    - "A medal reaches the client only as MSG.XP { src: 'medal', medal: id }; the client never claims one and ignores unknown ids"

key-files:
  created:
    - src/career/medals.js
  modified:
    - server/server.mjs
    - server/sim/roomSim.mjs
    - src/mp/careerLink.js
    - src/mp/match.js
    - src/mp/mp.css
    - src/net/protocol.js
    - tests/career.mjs
    - tests/mp-server.mjs

key-decisions:
  - "Multi-kill chain slides: each kill within 5000 ms of the pilot's previous kill extends it; the 2nd kill of a chain is a Double Kill and every further one a Triple Kill (until its cap of 3). A death or a pause longer than 5 s ends the chain"
  - "Killing Spree at the 5th and Rampage at the 10th kill of one life (a death resets the streak); their per-match caps (3 and 2) come into play across lives"
  - "Ace Slayer needs a bot victim with tierName 'hard'; Bot Hunter / Pilot Hunter at the 10th bot / 5th human kill; Missile Ace at the 3rd kill whose weapon is exactly 'missile' (gun, bomb, napalm, ram and unknown do not count)"
  - "Medals exist only in match rooms (lifecycle) while scoring; co-op and shared skies have none. Server bots and 'b:' killers never earn any"
  - "The host's pvp BOT_DOWN path also feeds the tracker, with weapon and tier null (the server has no word on them), so a host-ace kill still counts for first blood, multi-kills, streaks and Bot Hunter"
  - "MATCH end `medals` lists only humans still in the room who earned any (a leaver keeps the XP it was already paid, as with the ledger)"

patterns-established:
  - "Server tests that check exact XP totals take medal XP from the MSG.XP medal messages instead of hard-coding it (itemisedXp, pvpWinBonus)"

requirements-completed: [MATCH-04]

coverage:
  - id: D1
    description: "Pure medal tracker: all nine D-12 medals with the right thresholds, streak reset on death, per-match caps, bots earn nothing, reset() clears everything"
    requirement: MATCH-04
    verification:
      - kind: unit
        ref: "tests/career.mjs#medalFirstBlood, medalDouble, medalBotsGetNone, medalTriple, medalSpreeRampage, medalStreakResets, medalAceSlayer, medalHunters, medalMissileAce, medalCaps, medalReset"
        status: pass
    human_judgment: false
  - id: D2
    description: "The server computes medals from its own scored deaths and pays each one's catalog XP at once (MSG.XP with the medal id); the MATCH end lists each present pilot's medals; nobody else gets first blood"
    requirement: MATCH-04
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#medalsInEnd, itemisedXp, leaverNoLine, drawHalfBonus, pvpWinBonus"
        status: pass
    human_judgment: false
  - id: D3
    description: "The killing weapon reaches the medals from the server's own record (relayed HIT w, the sim's validated BOT_HIT weapon, 'ram' for collisions); Missile Ace is paid once at the third missile kill; DOWN and BOT_DOWN carry w"
    requirement: MATCH-04
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#medalMissileAceServer"
        status: pass
    human_judgment: false
  - id: D4
    description: "Client: a medal XP message counts the medal in the career and shows a toast; the results show medal chips per pilot and in the pilot's own block; no page errors; single-player stays bit-exact"
    requirement: MATCH-04
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#resultsCommitsCareer, noPageErrors (suite exit 0)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace, spNoMp (46/46 PASS)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Whether the medal toasts and chips are readable in a real match on desktop and on a phone, and whether the Pilot tab shows the medal counts after a reload"
    requirement: MATCH-04
    human_judgment: true
    rationale: "The plan's human-check: readability of the medal chips on desktop and phone is a judgment call; no committed browser test renders a real medal end"

duration: 18 min
completed: 2026-10-04
---

# Phase 3 Plan 07: Combat medals — earned in the match, shown on the results screen, kept in the career Summary

**The server tracks the nine combat medals (D-12) from the deaths it scores itself, using `src/career/medals.js`, a pure tracker shared with the browser. It pays each medal's catalog XP to the pilot as it is earned (MSG.XP with the medal id), and the client counts the medal in the career (× 1.5 XP) and shows a toast. The MATCH end lists every present pilot's medals, which appear as chips on the results screen. The killing weapon now flows from the server's own records (relayed HIT, the sim's validated BOT_HIT, ram), so Missile Ace cannot be claimed by a client.**

## Performance

- **Duration:** about 18 min
- **Started:** 2026-10-04T11:24:15Z
- **Completed:** 2026-10-04T11:42:21Z
- **Tasks:** 2 (1 tracer, 1 auto TDD)
- **Files modified:** 9 (1 created, 8 modified)

## Accomplishments

- **Tracker (`src/career/medals.js`):** `createMedalTracker()` → `onKill({ killer, victim, victimTier, victimHuman, weapon, at })` returns the newly awarded ids in catalog order. `onDeath(victim)` ends the victim's chain and streak, `awards()` returns `{ key: [[id, n], …] }` and `reset()` starts a fresh match. Every medal stops at its catalog `max`. 'b:' killers, self-kills and a missing killer earn nothing. The module is pure (no clock, DOM or randomness) and lints under the strict career block.
- **Server (`server/server.mjs`):** `room.medals` resets with the ledger at warmup and live. `scoreDeath` keeps tally's credit result and calls `awardMedals` before `checkLimits`. `awardMedals` runs only in a lifecycle room while scoring: it calls `onDeath` for the victim and, for a credited human killer, `onKill`, then `payXp(..., 'medal', id)` for each award. The host's pvp BOT_DOWN path does the same with weapon and tier null. `endMatch` adds `medals: matchMedals(room)` (humans present who earned any), and late joiners get it through `matchMsg`.
- **Weapon plumbing:** `roomSim.downBot` takes `{ w }` and puts it on the botDown event. `playerHit` passes the weapon after its known-weapon check. `simEvent` already passed `ev.w` (or 'ram' for a collision) into `scoreDeath`. BOT_DOWN now carries `w` for a player's non-collision kill, and DOWN carries `w` from `lastPvpHit` when a player gets the credit.
- **Client:** `handleCareerXp` adds the XP as before. For `src: 'medal'` with a catalog id it also calls `countMedal(id)` and shows the toast "🎖 <name> +N XP". DOWN's `w` goes to `countKill('pilot', w)`. On the results screen, `medalsOf` reads only catalog ids with whole counts ≥ 1 from the server text. Gold chips (`.me-medal`) appear under each pilot's row and under the pilot's own itemised line.

## Task Commits

1. **Task 1 (tracer): first blood and double kill, end to end (tracker → server → XP → results and career)**: `3d40796` (feat)
2. **Task 2 RED: the remaining medal behaviours**: `7bf94eb` (test)
3. **Task 2 GREEN: all nine medals and the killing weapon**: `2aa8618` (feat)

Tracer feedback gate: the Task 1 `<verify>` (lint, test:sim, test:mp) re-ran green before expanding into Task 2. The tracer has no `<human-check>`, so no checkpoint was needed (end-of-phase mode).

## Files Created/Modified

- `src/career/medals.js` (new): the pure medal tracker and its thresholds
- `server/server.mjs`: MEDAL_XP, room.medals, awardMedals, matchMedals, the end's `medals`, DOWN / BOT_DOWN `w`, medals on the host BOT_DOWN path
- `server/sim/roomSim.mjs`: downBot `{ w }` → ev.w; playerHit passes the validated weapon
- `src/mp/careerLink.js`: countMedal plus a toast on a medal XP message; DOWN's w goes into the weapon count
- `src/mp/match.js`: medalsOf / medalChips; chips per pilot row and in the itemised block
- `src/mp/mp.css`: `.me-medals` / `.me-medal` chips; `.me-best li` wraps
- `src/net/protocol.js`: comments only, documenting MATCH end `medals`, DOWN `w?` and BOT_DOWN `w`
- `tests/career.mjs`: 11 medal checks
- `tests/mp-server.mjs`: medalsInEnd and medalMissileAceServer; xpAsEarned, itemisedXp, drawHalfBonus and pvpWinBonus now account for medal XP

## Decisions Made

See `key-decisions` in the frontmatter. Three of them change behaviour:
- **Triple Kill slides.** Once a chain reaches three kills, every further quick kill is another Triple Kill until the cap of 3.
- **Host-ace kills feed the tracker in pvp.** That path has no server record of the weapon or tier, so it passes weapon and tier as null. Missile Ace and Ace Slayer are therefore never earned on host aces; the plan's Edge Coverage already assumed this.
- **Medals exist only in match rooms**, the same gate as payXp (03-05).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Existing match-XP tests assumed no medal XP**
- **Found during:** Task 1
- **Issue:** xpAsEarned, itemisedXp, drawHalfBonus and pvpWinBonus hard-coded `medals === 0` and kill-only totals. With medals live, first blood and multi-kills add XP to those lines, and the server behaviour is correct.
- **Fix:** Those checks now take the medal XP from the MSG.XP medal messages (or `l.medals`) and keep checking that the bonus is computed on kills + objectives + medals.
- **Files modified:** tests/mp-server.mjs
- **Committed in:** 3d40796

**2. [Rule 2 - Missing critical] Medals on the host's pvp BOT_DOWN path**
- **Found during:** Task 1
- **Issue:** The plan feeds the tracker from `scoreDeath`, but the host's BOT_DOWN in pvp scores and pays outside `scoreDeath`. Its kills would have skipped first blood and every streak, and a host-ace kill would not have ended a pilot's chain.
- **Fix:** That path keeps tally's credit result and calls the same `awardMedals` with weapon and tier null.
- **Files modified:** server/server.mjs
- **Committed in:** 3d40796

**3. [Scope - doc only] `src/net/protocol.js` comments**
- **Found during:** Task 1 and Task 2
- **Issue:** The plan's action says to document `medals` in the MSG.MATCH comment, which lives in protocol.js, a file the frontmatter `files_modified` does not list. DOWN and BOT_DOWN gained `w` on the wire, too.
- **Fix:** Changed comments only, with no code change, in the MSG.MATCH, MSG.DOWN and MSG.BOT_DOWN entries.
- **Files modified:** src/net/protocol.js
- **Committed in:** 3d40796, 2aa8618

**4. [Rule 1 - Test] Exact-award checks vs the hunter medals**
- **Found during:** Task 2 GREEN
- **Issue:** medalDouble, medalTriple and medalSpreeRampage use a human victim by default, so after Task 2 their 5th kill also earns Pilot Hunter (and that pilot's 5th kill is a spree too). The tracker was right; the exact-array expectations were not.
- **Fix:** Those checks drop hunter medals (and the spree, where it is not under test) before comparing.
- **Files modified:** tests/career.mjs
- **Committed in:** 2aa8618

**Total deviations:** 4 (2 test fixes, 1 missing critical, 1 doc-only scope extension). **Impact:** no scope creep in behaviour. The host-ace path now gets the same medal rules as every other kill.

## Issues Encountered

- medalReset already passed during RED, because Task 1's tracker had `reset()`. The other 7 new checks failed as expected.
- A scratch Playwright check, not committed, confirmed that the toast "🎖 Double Kill +50 XP" appears, the career medal count goes from 0 to 1, an unknown id is ignored and the chips render, with no page errors. The screenshot was taken at the start menu, which covers the results panel, so chip readability still needs the human check.

## Verification

- `npm run lint`: clean
- `npm run test:sim`: all career checks passed (11 medal checks)
- `npm run test:mp`: exit 0, 201 PASS, 0 FAIL (medalsInEnd, medalMissileAceServer)
- `npm run test:mp-browser`: exit 0, all passed (resultsCommitsCareer, noPageErrors)
- `npm run test:browser`: 46/46 PASS (aceTrace exact, spNoMp)

## Known Stubs

None. The 03-05 stubs ("Medals —" was never fed; `info.weapon` was null for bot kills) are resolved by this plan.

## Threat Flags

None beyond the plan's threat model. T-03-27 is mitigated: medals are computed only from deaths the server scored, the weapon comes from the sim-validated BOT_HIT or from the relayed HIT (`PVP_DAMAGE` caps it), and no client message names a medal. T-03-SC: no packages were added.

## User Setup Required

None. No external service configuration required.

## Next Phase Readiness

- 03-08 (nemesis) can hook into the same place in `scoreDeath`/`awardMedals` and pay `NEMESIS_BONUS_XP` through `payXp`.
- 03-10 can put the insignia next to the medal chips in `.me-best`.
- Open for the end-of-phase UAT: chip readability on a phone (D5).

## Self-Check: PASSED

- FOUND: src/career/medals.js
- FOUND: 3d40796, 7bf94eb, 2aa8618

---
*Phase: 03-pilot-career-and-match-loop*
*Completed: 2026-10-04*
