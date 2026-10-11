---
phase: 04-capture-the-flag-co-op-waves-and-rotation
verified: 2026-10-11T11:00:00Z
verified_head: 659a6ea
status: human_needed
score: 110/110 must-haves verified (4 roadmap success criteria + 106 plan truths from 04-01..04-11)
covered_files:
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-01-PLAN.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-01-SUMMARY.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-02-PLAN.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-02-SUMMARY.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-03-PLAN.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-03-SUMMARY.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-04-PLAN.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-04-SUMMARY.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-05-PLAN.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-05-SUMMARY.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-06-PLAN.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-06-SUMMARY.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-07-PLAN.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-07-SUMMARY.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-08-PLAN.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-08-SUMMARY.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-09-PLAN.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-09-SUMMARY.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-10-PLAN.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-10-SUMMARY.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-11-PLAN.md
  - .planning/phases/04-capture-the-flag-co-op-waves-and-rotation/04-11-SUMMARY.md
  - MULTIPLAYER.md
  - docs/multiplayer/game-modes.md
  - docs/multiplayer/test-1-two-tabs.md
  - package.json
  - server/server.mjs
  - server/sim/botDirector.mjs
  - server/sim/flags.mjs
  - server/sim/roles.mjs
  - server/sim/roomSim.mjs
  - server/sim/waves.mjs
  - src/ai.js
  - src/career/career.js
  - src/career/save.js
  - src/entities/bosses.js
  - src/game/rules.js
  - src/mp/bots.js
  - src/mp/careerLink.js
  - src/mp/ctf.js
  - src/mp/index.js
  - src/mp/match.js
  - src/mp/modeState.js
  - src/mp/mp.css
  - src/mp/plot.js
  - src/mp/rooms.js
  - src/mp/rotationBuilder.js
  - src/mp/scoreboard.js
  - src/mp/waveHud.js
  - src/net/arena.js
  - src/net/coopRun.js
  - src/net/net.js
  - src/net/protocol.js
  - src/net/rotation.js
  - src/sim/ace.js
  - src/ui/careerStats.js
  - src/world/populate.js
  - tests/career.mjs
  - tests/ctf-balance.mjs
  - tests/helpers/world.mjs
  - tests/mp-browser.mjs
  - tests/mp-server.mjs
  - tests/mp-sim.mjs
  - tests/wave-balance.mjs
covered_digest: "v3:sha256:22432ee52db8aede1279321356512ee215a59244033ae4e5de01a70d06d8dec0"
behavior_unverified: 0
overrides_applied: 0
decision_coverage:
  honored: 38
  total: 38
  not_honored: []
requirements:
  satisfied: [CTF-01, CTF-02, CTF-03, CTF-04, COOP-01, COOP-02, COOP-03, COOP-04, MATCH-05]
  blocked: []
  needs_human: []
  orphaned: []
prohibitions:
  tier: judgment
  total: 9
  flagged: 9
  note: "Every prohibition is judgment-tier. Verdicts below are NON-AUTHORITATIVE LLM judgments (unverified-prohibition — human review recommended); they are listed as human-verification item 12."
  items:
    - plan: 04-01
      requirement_id: CTF-02
      statement: "MUST NOT let a kill, a crash or a collision move the CTF score"
      verdict: "holds (non-authoritative): scoreDeath's team-point line is gated on modeOf(room).killScore !== false (server.mjs:1521); MODES.ctf has killScore false; mp-server ctfKillsDoNotScore passes (score [1,0] after a kill and a death)"
    - plan: 04-01
      requirement_id: CTF-01
      statement: "RULES.keepOut and RULES.hostileFire MUST NOT be set from a URL parameter, a setting or a message; a single-player page MUST NOT see either move"
      verdict: "holds (non-authoritative): the only writers are index.js:84 (keepOutSites(arenaFor(curMode()))) and applyStepRules() index.js:123, both from the compiled MODES/ARENAS tables; rules.js defaults [] / true; browser spWorldRulesAtDefaults (78/78 single-player probes pass)"
    - plan: 04-02
      requirement_id: CTF-03
      statement: "MUST NOT let a carrier drop the flag voluntarily; MUST NOT teleport a dropped flag home except 30 s on the ground or dropped outside the safe area"
      verdict: "holds (non-authoritative): flags.mjs releases a flag only through drop(key) or a carrier missing/dead in step(); toHome is called only from reset(), the 30 s ground timer, an own-team touch, a capture and the 'outside' release; no client message reaches the engine; mp-sim flagsNoVoluntaryDrop passes"
    - plan: 04-04
      requirement_id: CTF-04
      statement: "Bots MUST NOT be handicapped or boosted in reaction to how the humans are doing; only D-15's one-bot shift; a bot carrier at full tier speed"
      verdict: "holds (non-authoritative): roles.mjs reacts to the score only through setScore → shift (SCORE_SHIFT 2, one quota slot); nothing reads human performance; no speed is written anywhere in the layer"
    - plan: 04-04
      requirement_id: CTF-04
      statement: "The objective layer MUST NOT edit ace.js decision code, draw randomness, route both teams' attackers down the same x, or return an empty targets() list for any bot but a lone carrier"
      verdict: "holds with a documented deviation (non-authoritative): roles.mjs has 0 rng()/Math.random; ace.js's only Phase 4 edit is plan 03's optional world.arena steer (04-04 left ace.js untouched); laneNode gives team 0 x = −lane and team 1 x = +lane (mirrored); an empty list is also returned for an attacker inside commitR of a home flag — 04-04 SUMMARY records this as the plan's own Task-1 behaviour list taking precedence over the frontmatter's stricter wording"
    - plan: 04-05
      requirement_id: COOP-03
      statement: "Difficulty tiers MUST NOT introduce a separate balance; wave composition MUST NOT react to how well the humans are doing"
      verdict: "holds (non-authoritative): coopRun.js waveBudget reads COOP.growth[difficulty] and nothing else of the tier; waves.mjs sizes a wave from ctx.humans and w only"
    - plan: 04-05
      requirement_id: COOP-01
      statement: "A multiplayer co-op room MUST NOT start the host-run quest / arc plot"
      verdict: "holds (non-authoritative): index.js:88 setQuestAuthority(false) on every MP page; MSG.QUEST / MSG.UNIT_SPAWN no longer exist in protocol.js; plot.js keeps only the boss/minion relay; browser mpNoQuestPlot passes"
    - plan: 04-06
      requirement_id: COOP-02
      statement: "Allied bot deaths MUST NOT consume the shared pool; a human death outside a live wave MUST NOT either"
      verdict: "holds (non-authoritative): waves.mjs onHumanDown answers { respawn: true } unless state === 'wave' and the key is a known human key; allied bots never reach it (server.mjs benchIfPoolEmpty is called from downPlayer/downInCollision for humans only, and only while scoring(room)); mp-server coopLost shows no life taken under the results"
    - plan: 04-09
      requirement_id: MATCH-05
      statement: "A rotation switch MUST NOT change a human's slot, MUST NOT change a team except the co-op merge and its restore, MUST NOT wipe the cycle table before the winner has been shown"
      verdict: "holds (non-authoritative): switchStep writes no slot; applyTeams restores rot.home; the table is emptied only when idx wraps to 0, after the results that carried cycleEnd ran their extra cycleMs; mp-server rotationCycles / rotationJoinerTeam / rotationCycleEnd pass"
human_verification:
  - test: "CTF in two tabs (ts=1 room, then a bots room): fly through the enemy flag and bring it home; shoot a bot down"
    expected: "Two team-coloured flags 120 units in front of each start; the carried flag rides the carrier's tail and the other tab sees it; 'You have the flag — bring it home' then 'CAPTURE +200'; chip reads RED 1 : BLUE 0 · first to 3; a kill never moves the score"
    why_human: "Readability of the flags at flight speed and whether the pickup cylinder feels like flying through the flag (04-01 planner check; the carried cloth covering part of the carrier's own view is an open look item)"
  - test: "Shoot the carrier down (?invulnerable off) and watch the other tab; fly through the falling flag as an enemy and as a teammate; let one land"
    expected: "The flag swings down under a striped canopy for 20–30 s; an enemy catches it, a teammate returns it at once; a landed flag shows a tall beacon and goes home 30 s later; the carrier trails ribbons from its wing tips and a square radar marker both teams see"
    why_human: "Whether the descent reads as slow enough to catch and the ribbons are visible at range (04-02 planner check); no browser check shoots a real carrier down"
  - test: "Fly toward the arena's edge, then into the red wall; in a second session hold both flags for a minute"
    expected: "Pulsing red lattice wall; TURN BACK with a countdown in the caution band; the wall is instant death (OUT OF BOUNDS); after ~60 s of both flags held, flak bursts every 3 s growing from 8, with 'ARTILLERY — bring the flag home'; the first carrier down drops the flag and the shelling stops"
    why_human: "Fairness of wall and band at full speed, artillery pacing (04-03 planner check); every suite page is invulnerable, so a real page dying at the wall was never flown; also judge TURN BACK right after a respawn inside the band and the kill feed's silence about wall/artillery deaths (deferred items)"
  - test: "Join a CTF room alone (bots fill both teams) and play two or three minutes"
    expected: "Each team's bots split into guards over their flag, runners down the lanes and hunters mid-map; a bot carrier runs home at full speed and your side's bots chase it; when you carry, your attackers and hunters form up around you and the radio says 'Covering you'; a falling flag draws two bots a side; wingman lines read naturally"
    why_human: "Role legibility and escort/chase feel cannot be read from a headless capture count (04-04 planner check); the headless proof uses a scripted human that never shoots; also judge the attackers' head start in the warmup and a human being read as a defender at every match start (deferred items)"
  - test: "Open ?mp=coop&room=uat alone (allied bots fill the wing); play three waves; then open ?sp and start a Freaky sortie"
    expected: "'Wave 1: a wing of rookies from the north' on the radio; the banner counts enemies; the breather counts 20 s; each wave is bigger with more two- and three-star enemies; no quest tracker ever appears in the MP room; single-player's quest plot and bosses run exactly as before"
    why_human: "Pacing of the first waves against one human could not be measured headless (Pitfall 11; 04-05 planner check); also judge a wave appearing ~600 units from a wing at the map's edge and the wing's bots clearing a wave around a human who does not fight (deferred items)"
  - test: "Alone in co-op, play to wave 3 letting yourself be shot down once; press READY in a breather; take a medkit; be benched once at an empty pool"
    expected: "The pool shows 3 lives then 2; your death respawns you in 3 s while lives remain; at 0 lives you watch your allies from a following camera until the breather; wave 3 announces a base, the radar marks its units TARGET, allies bomb it with you, two reinforcements every 25 s; medkits are big, glowing and easy to find; READY skips the breather when you are alone"
    why_human: "Pool pressure, medkit theatre and formation feel are design judgments (04-06 planner check); no gamepad button sends READY yet (deferred item)"
  - test: "A 5-wave co-op run with two tabs; reach the boss; close the host tab mid-fight; finish it in the other tab"
    expected: "'Final wave: <boss> rises …' with escorts; the boss HP matches on both tabs; after the host closes, the other tab's boss stands at the same HP and keeps fighting; it never leaves on its own; the win pays +300 boss XP and the results say 'boss down'"
    why_human: "Handover smoothness and the boss's scale against a wing (04-07 planner check); no check flies a real fight against the boss; also decide whether a pilot benched during the boss wave should stay out until the run ends and whether the K boss-summon key should work on a co-op host's page (deferred items)"
  - test: "Create a co-op room with 7 waves, lone wolf, Hard; create a CTF room with 5 captures; lose a run in wave 2+ and vote with two pages; play the retried run; open the Hangar's Pilot tab"
    expected: "The co-op form shows Waves / Lone wolf / Difficulty / Pilots per team / Max humans; the CTF form says Captures with 3 and 10 min preselected; room rows read '7 waves · lone wolf · Hard' and '5 captures · 10 min · 5 v 5'; after a loss the vote box shows two buttons with counts (D-pad, confirm, touch, mouse, keys 1/2); a retry majority restarts at the lost wave with fresh lives and a B cap; the Pilot tab shows 'Co-op runs: 7 waves: C (lone wolf)'"
    why_human: "Form legibility on a phone and the vote box under the results on a small landscape screen (04-08 planner check); two pages voting in one room and a retried run actually flown are not covered by any check; the vote box's reach by pad (Start does not pause, toasts cross the buttons, Tab moves focus) is an open look item"
  - test: "From the picker create a rotation room: arrange CTF → Co-op → TDM with a gamepad only, again on a phone with touch, then by mouse drag; join and play through all three steps to the cycle winner screen"
    expected: "The blocks feel like arranging, not a form; the room list reads 'Rotation · myroom · now: Capture the flag · 1 of 3'; at each switch 'Next up: …', your team and slot stay (co-op merges everyone into the Wing, the next team step restores Red/Blue); the Tab scoreboard gains a Cycle section; after the loop the winner screen shows '+500 XP' once"
    why_human: "The builder's feel by pad and touch and the switch's smoothness are design judgments (04-10 planner check); no touch drag was made on a phone; the cycle screen in the suite is injected, not reached by playing three steps; also decide whether a rotation room should have one human limit instead of the current step's (deferred item)"
  - test: "Read docs/multiplayer/game-modes.md and follow checklist sections 6–8 of docs/multiplayer/test-1-two-tabs.md in two tabs on a local server"
    expected: "Every checklist step matches what the game does; nothing in the guide describes a feature that is not there and nothing built is missing from it"
    why_human: "Doc accuracy against play is a reading judgment (04-11 planner check); the docs were checked against the source, not against play"
  - test: "Owner decisions surfaced by the phase: (a) RULES.mission false now hides the base-conquest objective panel on every multiplayer page, TDM and PvP included, where it used to show; (b) co-op has levelCap 3 like TDM and CTF although MATCH-06 names only those two"
    expected: "The owner confirms both, or asks for the panel back in TDM/PvP (`mission: enemies && !curMode().objective`) / the cap removed from MODES.coop"
    why_human: "Product decisions, not defects: both are documented in MULTIPLAYER.md §8 as UAT items for the owner"
  - test: "Review the nine judgment-tier prohibitions listed in the frontmatter (unverified-prohibition — human review recommended)"
    expected: "Each verdict is confirmed by the owner, in particular the documented deviation on 04-04's empty-targets rule (a committed attacker inside commitR also gets an empty list)"
    why_human: "Judgment-tier prohibitions carry only a non-authoritative LLM verdict in an autonomous verify run (ADR-550 D4)"
---

# Phase 4: Capture the Flag, Co-op Waves and Rotation — Verification Report

**Phase Goal:** Players can play capture the flag and co-op wave runs against server bots, even a lone player with bots on both sides. A rotation room keeps cycling TDM → CTF → co-op.
**Verified:** 2026-10-11T11:00:00Z at HEAD `659a6ea` (last code commit `e66c75b`; later commits are docs and a comment-only edit of `src/net/protocol.js`)
**Status:** human_needed
**Re-verification:** No — initial verification

> **MVP-mode note:** ROADMAP marks Phase 4 `Mode: mvp` (as it marks every phase), but the goal is not a User Story. As in Phases 1, 3 and 6 the owner accepted the plain goal; verification went ahead goal-backward against the 4 roadmap success criteria and all 11 plans' must_haves. No UI-SPEC.md exists; the owner chose to continue without one (not counted as a gap).

## Summary

The goal is achieved in the code. Three server-authoritative modes exist on the Phase 1 bot sim under protocol v13: capture the flag (`server/sim/flags.mjs` state machine on the match clock, `src/net/arena.js` as data, roles in `server/sim/roles.mjs`, the client in `src/mp/ctf.js`), the co-op wave run (`server/sim/waves.mjs`, the shared curve `src/net/coopRun.js`, the client in `src/mp/waveHud.js`, the host-run boss in `src/mp/plot.js` with a server-held record), and the rotation room (`modeOf(room)` sweep, `switchStep` / `resetForMode` / `applyTeams` in `server/server.mjs`, `src/net/rotation.js`, `src/mp/modeState.js` on the client, the block builder `src/mp/rotationBuilder.js`). Every must-have truth, artifact and key link resolved to VERIFIED on code evidence plus a passing named check; I re-ran the two Node suites myself (mp-server 227 PASS / 0 FAIL in 56 s; mp-sim 95 PASS / 0 FAIL in 4.6 s), both sim-bench golden checksums (`8064f2ec`, `48496a95`), `tests/career.mjs`, `npm run lint` (clean) and `npm run check` (143 modules, 0 problems); the orchestrator's full browser runs (test:browser 78/78 with the exact `aceTrace`, test:mp-browser 84/84) are cited for the page-side checks.

The lone-player clause holds on evidence, not on claims: `ctfLoneHumanFullMatch` plays a real 600 s match with one scripted human and bots on both teams (seed 1: 2 captures, first at 61.5 s, every attacker life reaching a lane node, no bot at the wall), `ctfCaptureRate` averages 1.25 captures per 300 s over 12 seeds bots-only; a one-human co-op room fills the Wing with allied bots (`fill: [0]`) and the single human is the host that flies the boss (`coopWelcome`, `coopEnemiesSpawn`, `coopRunWon`, `bossWaveIsLast`); a rotation room's TDM step ends by its bots' kills, its CTF step by captures or the 10-minute limit, its co-op step by the run, and the default room cycles and expires per D-38 (`rotationCycles`, `rotationDefaultRoomExpires`).

What remains is human: no person has played any of the three modes (config `human_verify_mode: end-of-phase`; all ten planner `<human-check>` blocks were deferred to the Phase 4 playtest), nine judgment-tier prohibitions carry only non-authoritative verdicts, and two product decisions the executors surfaced (the base-conquest panel hidden in TDM/PvP, the co-op level cap) need the owner. The three open code-review warnings are hardening, not goal breaks (see Anti-Patterns).

## Goal Achievement

### Observable Truths

Legend: SC = roadmap success criterion; "mp-server" / "mp-sim" / "mp-browser" / "career" name the check in the suite of that name. Node checks were run by me on HEAD; browser checks are the orchestrator's full runs on HEAD.

| # | Truth | Status | Evidence |
| --- | ----- | ------ | -------- |
| SC1 | In CTF, flying through the enemy flag picks it up; home while own flag is home scores; ends at 3 captures or 10 min; a both-flags stalemate is broken | ✓ VERIFIED | `flags.mjs` step(): touches (pickup/catch), captures require `own.state === 'home'`; `MODES.ctf.defaults { scoreLimit: 3, timeLimitMs: 600000 }`; `scoreCapture` → `checkLimits`; STALEMATE_MS 60000 → flak events → `shell()` with forced DOWN at max HP. mp-server `ctfPickupByPose`, `ctfCaptureScores`, `ctfCaptureLimitEnds`, `stalemateArtillery`, `artilleryForcesDown`, `artilleryHitsBotCarrier` all PASS |
| SC2 | Carrier down drops the flag; it falls; another pilot can catch it mid-air; home after 30 s untouched; bots attack / guard / chase so one human with bots on both teams gets a full match | ✓ VERIFIED | `release()` → state 'falling' with { p0, t0, vy }; `catch` from falling/ground; GROUND_RETURN_MS 30000 from landing; `roles.mjs` quotas/escort/chase/hunt; mp-sim `flagsParachute`, `flagsCatchMidAir`, `flagsGroundTimerFromLanding`, `ctfLoneHumanFullMatch` (600 s, humans: 1, captures [0,2], firstCapture 61.5 s, wallDeaths 0), `ctfCaptureRate` (1.25/match over 12 seeds); mp-server `ctfDropOnDown`, `ctfParachuteOnServer`, `ctfRolesOnServer` PASS |
| SC3 | A co-op run is 5–8 waves of server bots with a short breather, harder with more players; shared respawn pool, lost when empty; finishes with a Freaky boss wave and a grade | ✓ VERIFIED | `cleanRules` wv → 5..8 default 6; `waves.mjs` wave → breather (COOP.breatherMs 20000) → …; `waveBudget(w, humans)`; pool `(3 + lw) × humans`, +1 per clean wave, 'lost' at pool 0 with nobody flying; last wave kind 'boss' from BOSS_KINDS, won by `onBossDefeated`; `gradeRun` S–D. mp-server `coopRulesClamp`, `coopWaveClears`, `coopPoolDown`, `coopLost`, `bossWaveIsLast`, `coopRunWon`; mp-sim `waveCurveTable`, `gradeRunTable`, `waveRunPool`, `waveRunLost` PASS |
| SC4 | A rotation room cycles TDM → CTF → co-op; players keep slot, team and stats across each switch | ✓ VERIFIED | `DEFAULT_ROTATION`, `switchStep` (idx → resetForMode → cur/rules → applyTeams → setupMode → startSim → MODE → warmup), no slot written, `rot.home` restores teams, `rot.cycle.rows` accumulate; client `net.cur` + `modeState` fan-out, `applyStepRules`. mp-server `rotationCycles`, `rotationJoinerTeam`, `rotationCycleTable`, `rotationCycleEnd`, `rotationDefaultRoomExpires`; mp-browser `rotationSwitchOnClient`, `rotationJoinDuringCtf`, `rotationSwitchCoopOnClient`, `rotationCycleScreen` PASS |
| 01.1 | Server-owned flags at each base; pickup by an enemy plane through the cylinder; capture while own flag home (CTF-01) | ✓ VERIFIED | `createFlags` per room with `objective 'ctf'` (`setupMode`), `insideCylinder` r 45; mp-server `ctfWelcome`, `ctfPickupByPose`, `ctfCaptureScores` |
| 01.2 | Generic lifecycle with captures as the score: 3 / 10 min, sudden death on a tie, kills/crashes/collisions never score but are tallied | ✓ VERIFIED | `scoreDeath` gated on `killScore !== false`; `timeUp` → sudden death; `checkLimits`; mp-server `ctfKillsDoNotScore` (stats k/d kept, score unchanged), `ctfCaptureLimitEnds` |
| 01.3 | Edge adjacency: exactly r 45.00 picks up (<=); capture needs own flag exactly 'home' | ✓ VERIFIED | `insideCylinder` `<=` on every limit; step() 3. requires `own.state !== 'home'` → skip; mp-sim `flagsPickupAdjacency`, `flagsCaptureNeedsHomeFlag` |
| 01.4 | Edge empty: step() with no planes returns no events, both flags home | ✓ VERIFIED | mp-sim `flagsEmptyStep` |
| 01.5 | Edge ordering: first in planes order (humans by id, then bots in sim order) takes a shared cylinder | ✓ VERIFIED | `stepObjective` sorts humans by id then appends bots; step() 2. iterates in order; mp-sim `flagsPickupOrdering` |
| 01.6 | Every client sees both flags and the carried flag on the carrier; FLAG events notify; the chip shows the capture score | ✓ VERIFIED | `ctf.js` build()/updateCtf (carried flag behind the carrier's group), `announce()`, `renderChip` prints `net.score` for teams modes; mp-browser `ctfFlagsBuilt`, `ctfCarriedFlagFollows` |
| 01.7 | PROTOCOL_VERSION 13; a v12 client is turned away with 'protocol 12 ≠ server 13 — reload the page' | ✓ VERIFIED | `protocol.js:70`; `join()` rejects on `m.v !== PROTOCOL_VERSION`; mp-server `protocolV12Rejected` (exact reason string) |
| 01.8 | TDM untouched: test:mp passes, sim-bench 8064f2ec / 48496a95 | ✓ VERIFIED | Re-run by me: both checksums deterministic across 3 runs each; mp-sim `tdmDrawsUnchanged` |
| 01.9 | CTF world playable on the seeded map: keep-out r 400 round both sites via RULES.keepOut read by populate.js; hostile units hold fire while objective is 'ctf'; both set only from compiled tables | ✓ VERIFIED | `arena.js keepOut: 400`, `populate.js:60` extra predicate (no extra draw: 04-01 counted 6 random calls before/after), `ai.js:79,107` gated on `RULES.hostileFire`, `index.js:84,123`; mp-browser `ctfKeepOutApplied`, `ctfBasesHoldFire`, `tdmWorldUnchangedByKeepOut`, `spWorldRulesAtDefaults` |
| 01.10 | The arena reaches clients as data (WELCOME.arena / MODE.arena); ctf.js builds from that object only | ✓ VERIFIED | `server.mjs:414` `arena: arenaFor(modeOf(room))`, `switchStep` MODE `arena`; `net.js:154,175` stores `net.arena`; `ctf.js` reads `cleanArena(net.arena)` and imports only helpers from `arena.js`, never `ARENAS` |
| 01.11 | An objective-mode room holds its match clock at warmup until room.sim exists (R8) | ✓ VERIFIED | `advanceMatch` lines 1118–1122 (`m.held`, `lastAt = null`, return 0); `startSim` releases and re-broadcasts MATCH; mp-server `ctfWarmupWaitsForSim`, `coopWarmupWaitsForSim` |
| 01.12 | Flagged assumption OQ 8 (armed bases are scenery in CTF) documented for the playtest | ✓ VERIFIED | MULTIPLAYER.md §8 "Silent bases and the keep-out in CTF (04-01, OQ 8)" with the reversal recipe |
| 01.13 | Flagged assumption OQ 9 (fixed flag-site table) documented | ✓ VERIFIED | MULTIPLAYER.md §8 "The arena as WELCOME data (04-01, OQ 9)" |
| 01.14 | Flagged assumption OQ 10 (x half-width 800) documented | ✓ VERIFIED | `ARENAS.islands.bounds { x: 800, z: 1000 }`; MULTIPLAYER.md §8 "The ±800 arena (04-01, OQ 10)" |
| 01.15 | Flagged assumption OQ 11 (frozen warmup countdown while no manifest) documented | ✓ VERIFIED | MULTIPLAYER.md §8 "The warmup hold (04-01, OQ 11)" |
| 02.1 | A carrier that is shot down / crashes / collides / leaves / is trimmed drops its flag where it was; it parachutes at max(4, height/25) u/s on the match clock | ✓ VERIFIED | `release()` sets vy = −max(FALL_MIN, (top−floor)/FALL_S); drop callers: `downPlayer`, `downInCollision`, `leave`, `syncBots` trim, `simEvent` botDown; step() advances only by dtMs; mp-sim `flagsParachute`, `flagsOrphanCarrierDrops`; mp-server `ctfDropOnDown`, `ctfCarrierLeaveDrops`, `ctfParachuteOnServer` |
| 02.2 | Anyone can catch a falling or grounded flag: an enemy carries on, an own-team pilot returns it at once (return XP to a human) | ✓ VERIFIED | step() 2.: own team → toHome + 'return' with by; enemy → 'catch'; `stepObjective` pays CTF_XP.return to a human `by`; mp-sim `flagsCatchMidAir`; mp-server `ctfParachuteOnServer` (returned, caught) |
| 02.3 | A landed flag waits 30 s untouched then returns; the timer counts from the landing, never the drop | ✓ VERIFIED | `f.since = 0` at landing, `since += dtMs` only in 'ground'; mp-sim `flagsGroundTimerFromLanding` (fellMs 10000, fromLanding true) |
| 02.4 | A flag dropped outside the safe area returns home at the drop | ✓ VERIFIED | `release()`: `zoneOf !== 'safe'` → toHome, reason 'outside'; mp-sim `flagsDropOutsideSafeGoesHome`; mp-server `ctfDropOutsideGoesHome`, `boundaryDropsFlag` |
| 02.5 | Every client draws the fall from { p0, t0, vy } and the engine clock between FLAG messages; a grounded flag shows a beacon; the carrier trails a ribbon and carries a radar marker both teams see | ✓ VERIFIED | `ctf.js` `engineNow()` = snapshot `now` carried by `performance.now()` (the plan's `clockOffset` name is not used; the same extrapolation is built on the engine clock instead), canopy/beacon meshes, `syncRibbon`, `radarBlips` for both teams; mp-browser `ctfParachuteDrawn` (height equals the formula at the engine time; beacon; trail points) |
| 02.6 | Flagged assumption: the catch cylinder is the pickup cylinder centred on the flag's point (r 45, 5 below to 40 above) | ✓ VERIFIED | `cylinder(f)` builds a zero-height pole at the flag's point; `insideCylinder` JSDoc documents it; mp-sim `flagsCatchMidAir` (edges at r 45, +40, −5) |
| 03.1 | Bounded play area: safe / caution 150 / hard ±800×±1000 from the table; an accepted pose past the bound is instant death on the server (DOWN, no credit, no team point) and the client dies at once; bots steer back and die past the wall | ✓ VERIFIED | `acceptState:477` → `downPlayer(c, {}, null, { wall: true })` with `extra` dropping every credit (line 733); `ctf.js updateArena` damagePlayer on 'out'; `ace.js:282` soft steer; `roomSim.mjs` crash past the wall; mp-server `boundaryKills` (Blue's hit on record, no credit), mp-sim `arenaKeepsBots`, `arenaBotCrashesPastWall`, `arenaZones`; mp-browser `ctfCautionHud`. See WR-01 below for the client-first DOWN race (not an accepted-pose path) |
| 03.2 | Stalemate: both flags carried 60 s → flak every 3 s growing 8..40 as BOT_FIRE 'flak' from 'ARTILLERY' with bursts and a HUD warning; cumulative flak at max HP → server DOWN; the first carrier down drops the flag and ends it; flags never teleport home for it | ✓ VERIFIED | `flags.mjs` STALEMATE_MS / FLAK_PERIOD_MS / FLAK_DAMAGE; `shell()`; `c.flak >= mh` → `downPlayer(…{ flak: true })`; `release()` calls `calm()`; mp-server `stalemateArtillery`, `artilleryForcesDown` (80 after 5, 108 and down after 6); mp-browser `ctfFlakDrawn` |
| 03.3 | A bot carrier under artillery runs the shortest route home and dies at 0 HP from flak | ✓ VERIFIED | `shell()` bot branch `ace.hp -= dmg` → `downBot(crash)`; `roles.mjs think()` carrier: `rallyThrough(own)`, empty targets; mp-server `artilleryHitsBotCarrier`; mp-sim `ctfStalemateRunsHome` (ranHome, straight, at 20 % HP, shells 6) |
| 03.4 | Client caution: TURN BACK with seconds to the wall in the band; the hard boundary is a pulsing red hologram wall | ✓ VERIFIED | `ctf.js secondsToWall()`, `setCaution`, `buildWall` (lattice panes on `arena.bounds`), `WALL_PULSE`; mp-browser `ctfCautionHud` (count matches the plane's own kinematics; four panes on the bounds; glow 0.12–0.3). The wall is a lattice texture rather than the plan's plain panes (04-03 deviation 5) — intent (visible pulsing red wall) holds |
| 03.5 | Single-player bit-exact: only an optional world.arena the SP world never sets; aceTrace exact; checksums unchanged | ✓ VERIFIED | `ace.js:282` guarded on `world.arena`; checksums re-run by me; orchestrator's test:browser 78/78 with `aceTrace` pass true |
| 03.6 | Flagged assumption: generic match-end rules; the stalemate breaker only forces a drop, never ends the match | ✓ VERIFIED | `shell()` moves no score; `endMatch` is reached only via `checkLimits`/`timeUp`; documented in MULTIPLAYER.md §3 CTF |
| 04.1 | Every CTF bot has a role: ace always hunts; 1/3 defend / attack / hunt with remainder to attack then defend; defenders circle own flag with a 600 leash; attackers fly keep-right lanes as rally nodes, commit inside 300, pick up at full speed, run home alone; hunters work the midfield and go for a carrier | ✓ VERIFIED | `roles.mjs` `quotas()`, `assign()` (spec.role 'hunt' outside the ratio), `laneNode` (team 0 x = −lane, team 1 x = +lane), `COMMIT_R`, `LEASH`, carrier branch; mp-sim `ctfRoleQuotas`, `ctfSlotRoles`, `ctfRoleBehaviours`, `ctfKeepRightLanes`, `ctfThinkDisciplines` |
| 04.2 | Humans' roles are read from position/heading, re-read every 5 s with hysteresis (two readings; 15 s dwell); bots fill the missing roles | ✓ VERIFIED | `inferHumanRole`, INFER_EVERY 300 frames, CONFIRM 2, DWELL_FRAMES 900, `assign()` subtracts `played`; mp-sim `ctfInferHumanRole`; mp-server `ctfRolesOnServer` |
| 04.3 | A human carrier is escorted by attackers and hunters in a loose rotated formation (spacing ≥ 120), defenders stay home; bots meeting an escorted carrier shoot the nearest escort; both sides chase a loose flag (≤ 2 per side, by distance and role) | ✓ VERIFIED | `humanCarrier`, `escorts`, ESCORT_OFFSETS turned by heading with FORMATION_SPACING = RIVAL.separation; `targets()` returns the carrier's group (nearest of it wins); `chasers()` CHASE_MAX 2; mp-sim `ctfEscortHumanCarrier` (formed, spaced, said), `ctfChaseFallingFlag` |
| 04.4 | Warmup: bots take positions by role and circle (D-14); at a two-capture difference one bot shifts each way (D-15); in a stalemate a bot carrier runs home and hunters/defenders go for the enemy carrier's group (D-16) | ✓ VERIFIED | `objective.reset()` at warmup and the sim stepping through it (defenders circle, hunters circle the middle); `setScore` SCORE_SHIFT 2; `setStalemate` → `targets()` `all` branch; mp-sim `ctfScoreShift`, `ctfStalemateRunsHome`. Note: attackers fly their lane from the first warmup think instead of forming up near the start — the plan's own action text ("warmup positions need nothing special") was executed; the look is a deferred item for the playtest (human item 4) |
| 04.5 | Bots send radio lines about flag events as ids rendered from a client table, never server text | ✓ VERIFIED | `say()` queues `{ id, by, team }`; `sendRadio` filters on RADIO_IDS; `ctf.js RADIO_LINES` + `onRadio` validation; mp-server `ctfRadioRelayed`; mp-browser `ctfRadioSpoken` |
| 04.6 | One human with bots on both teams gets a full match: a 600 s headless run holds every role, keeps bots inside, gets attacker lives to a lane node, ≥ 1 capture; a 12-seed bots-only rate ≥ 0.5 captures / 300 s | ✓ VERIFIED | mp-sim `ctfLoneHumanFullMatch` (seed 1: captures [0,2], firstCapture 61.5, inside, lanes true), `ctfCaptureRate` (perMatch 1.25, 8/12 with a capture, wallDeaths 0) — both re-run by me |
| 04.7 | The layer writes only ace.patrol / ai.waypoint / ai.rally / ai.sinceFix and filters targets()/pickups(); clears stale rallies (T1), ends the search tail (T4), never hands an empty list except to a lone carrier (T3), heal detours stay in the arena (T5) | ✓ VERIFIED | `think()` writes only those four; `roomSim.mjs:175-180` reachable pickups; `targetById` re-asks the filter; mp-sim `ctfThinkDisciplines`. The committed attacker also gets an empty list (documented deviation, see prohibitions) |
| 04.8 | Edge adjacency: quotas at 3k / 3k+1 / 3k+2; a human exactly 350.00 from its own flag counts as a defender (<=) | ✓ VERIFIED | `quotas()` remainder rule; `R_DEF` with `dOwn <= R_DEF`; mp-sim `ctfRoleQuotas`, `ctfInferHumanRole` |
| 04.9 | Edge empty: no humans → bots fill every role; no bots → no bot roles, inference harmless | ✓ VERIFIED | `assign()` with `humans 0` / `rest []`; mp-sim `ctfSlotRoles` |
| 04.10 | Edge ordering: role assignment is a pure function of slot order and human roles (no rng); TDM rooms draw exactly the same rng values | ✓ VERIFIED | `roles.mjs` has 0 `rng(`/`Math.random` (grep by me); mp-sim `ctfRolesDeterministic`, `tdmDrawsUnchanged` (next rng value pinned) |
| 04.11 | Flagged OQ 14 (600 s run + 12-seed 0.5 gate) documented, thresholds one constant each | ✓ VERIFIED | mp-sim constants; MULTIPLAYER.md §8 "The capture-rate gates and the lane and leash numbers (04-04, OQ 14, A14, A3)" |
| 04.12 | Flagged A14 (lane/leash/commit numbers live in ARENAS.islands.routes and roles.mjs constants; tuned with npm run balance:ctf) | ✓ VERIFIED | `arena.js routes`, `roles.mjs` exports; `package.json balance:ctf`; `tests/ctf-balance.mjs` (217 lines) |
| 04.13 | Flagged A3 (escorts form around a human carrier only; a bot carrier runs home alone) | ✓ VERIFIED | `humanCarrier()` requires a `p<id>` key; carrier branch `rec.group = null`; mp-sim `ctfStalemateRunsHome` (alone true) |
| 05.1 | A coop room is a wave run: humans on team 0 (Wing), allied bots fill the wing, enemies are waves of server bots, 5–8 waves (default 6), 20 s breather, won when the last wave is cleared | ✓ VERIFIED | `MODES.coop { humanTeam: 0, fill: [0], match: 'waves', objective: 'waves' }`; `join()` humanTeam; `startRun`; `waves.mjs`; mp-server `coopWelcome`, `coopEnemiesSpawn`, `coopWaveClears`, `coopRunWon` |
| 05.2 | Wave strength scales with the humans: B0 = 2h+1, (1 + g(w−1))^1.15, g by difficulty, pre-boss ×0.8, tiers at 1 : 1.6 : 2.4, ≤ 12 alive with the rest queued | ✓ VERIFIED | `coopRun.js COOP`, `waveBudget`, `composeWave`; `waves.mjs fill()`; mp-sim `waveCurveTable`, `composeWaveWhole`, `waveRunQueue` |
| 05.3 | Grade S/A/B/C/D from waves (boss worth most), lives, tempo; S only without a lost life; results show the grade large then waves/losses/time then the pilot table; a won run pays WIN_BONUS to everyone; gradeRun clamps cleared and the ratio | ✓ VERIFIED | `gradeRun()` (clamp `done` to n−1, ratio ≤ 1, S needs lives 0); `matchXp` run branch; `waveHud.js renderRunEnd` (.run-grade, .run-stats, rowList); mp-sim `gradeRunTable`; mp-server `coopRunWon`; mp-browser `coopRunResults` |
| 05.4 | Edge COOP-01 boundary: wv 5 and 8 accepted; 4 → 5, 9 → 8; missing → 6; the breather ends exactly at 20000 ms of match clock | ✓ VERIFIED | `cleanRules clampInt(wv, 5, 8, 6)`; `breatherUntil = now + COOP.breatherMs`; mp-server `coopRulesClamp`; mp-sim `waveRunHeadless` |
| 05.5 | Edge precision: timers accumulate the match clock's whole-ms deltas; nothing in waves.mjs reads the wall clock | ✓ VERIFIED | `step(dtMs)` `now += dtMs`; grep `Date.now|setTimeout|setInterval` in waves.mjs = 0 |
| 05.6 | Edge COOP-03 boundary: h = 1 → 3 enemies at wave 1; h = 10 → 21 easy-units (19 pilots, 12 + 7); S requires livesUsed 0; a ratio exactly at a threshold takes the higher grade; h = 0 uses h = 1 | ✓ VERIFIED | `waveBudget` `Math.max(1, …)`; `gradeRun` `>=` thresholds; mp-sim `waveCurveTable`, `gradeRunTable` (the plan's "12 alive with 9 queued" was corrected to 12 + 7 by the formulas — 04-05 deviation 8) |
| 05.7 | Edge precision: tier counts are Math.round; tempo clamped 0..1; points rounded; a retried run caps S and A at B | ✓ VERIFIED | `composeWave` rounds; `gradeRun` tempo `Math.max(0, Math.min(1, …))`, `Math.round(pts)`, retried cap; mp-server `runVoteRetry` (grade B, uncapped S) |
| 05.8 | Edge empty: nothing cleared → D, points may be negative; gradeRun({}) → D with 0 points, never NaN | ✓ VERIFIED | `num()` guards; mp-sim `gradeRunTable` |
| 05.9 | The curve's output is pinned: h = 1 → 3, 3, 5, 4, 3 (sawtooth); h = 3 → 6, 8, 9, 9, 9; h = 5 → 10, 12, 15, 15, 13 | ✓ VERIFIED | mp-sim `waveCurveTable` (h1 "3(0/0/3)","3(0/1/2)","5(0/1/4)","4(1/2/1)",… PASS) |
| 05.10 | A co-op room holds its warmup until room.sim exists | ✓ VERIFIED | `advanceMatch` reads `modeOf(room).objective` ('waves'); mp-server `coopWarmupWaitsForSim` |
| 05.11 | Flagged edge COOP-01 (no further edge) documented | ✓ VERIFIED | 04-05 SUMMARY; MULTIPLAYER.md §3 "Co-op wave run" |
| 05.12 | Flagged OQ 11 for co-op (frozen countdown) documented | ✓ VERIFIED | MULTIPLAYER.md §8 warmup hold entry |
| 05.13 | Flagged A2 (exponent 1.15, growth 0.30/0.38/0.46, ×0.8 pre-boss; tuned in COOP and tests/wave-balance.mjs) | ✓ VERIFIED | `COOP.countExponent 1.15`, `growth`, `preBossFactor`; `tests/wave-balance.mjs` (137 lines, `npm run balance:waves`); MULTIPLAYER.md §8 curve entry |
| 05.14 | Flagged A6 (co-op levelCap 3) documented | ✓ VERIFIED | `MODES.coop.levelCap 3`; mp-server `hpClampedInTdm` (co-op capped at 110); MULTIPLAYER.md §8 names it a UAT item (human item 11) |
| 05.15 | Flagged A19 (linear per-human base 2h+1) documented | ✓ VERIFIED | `waveBudget` `(2 * humans + 1)`; MULTIPLAYER.md §8 |
| 05.16 | Flagged A5 (allied bots respawn after 3 s, never consume the pool) | ✓ VERIFIED | Director respawn unchanged; `onHumanDown` sees human keys only; MULTIPLAYER.md §8 "allied bots respawn after 3 s and never take pool lives" |
| 05.17 | The Freaky quest plot no longer runs in MP: no QUEST / UNIT_SPAWN, plot.js keeps only the boss relay, MP pages set RULES.mission false; SP quests untouched | ✓ VERIFIED | `MSG` has no QUEST/UNIT_SPAWN (grep); `index.js:77` `mission: false`, `:88` `setQuestAuthority(false)`; `plot.js` no `game/quests.js` import; mp-server `plotMessagesGone`; mp-browser `mpNoQuestPlot`; orchestrator's single-player suite 78/78. Side effect (base-conquest panel hidden in TDM/PvP) is an owner decision — human item 11 |
| 06.1 | Pool of 3 lives per human (+1 each in lone wolf), +1 per wave cleared without a loss; a death during a wave takes a life and respawns in 3 s; at an empty pool the pilot stays down and spectates; last pilot down with an empty pool → run lost | ✓ VERIFIED | `waves.mjs` pool init, `pool++` on `downsThisWave === 0`, `onHumanDown`, 'lost' event; `benchIfPoolEmpty` → `respawnAt Infinity`, DOWN `spectate: true`; mp-sim `waveRunPool`, `waveRunLoneWolfPool`, `waveRunLost`; mp-server `coopPoolDown`, `coopLost` |
| 06.2 | The breather is ~20 s with a summary and countdown; every downed pilot returns at its start; skipped only when every living human pressed READY | ✓ VERIFIED | 'breather' event with `revive: [...benched]`; `onReady` + `livingKeys.every`; `waveHud.js` countdown + READY button + Enter; mp-sim `waveRunReadySkips`, `waveRunCasualtiesReturn`; mp-server `coopReadySkip`; mp-browser `coopPoolHud` |
| 06.3 | Medkits: one per friendly pilot where the wave ended, enlarged/animated/pinged, full heal to the first through it, gone at the next wave; no other refill | ✓ VERIFIED | `dropKits` (present + allies, KIT_RING round `lastDeathP`), `takeKits` within COOP.kitRadius, `spawnWave` clears kits; server repairs a bot taker, the page heals on `WAVE kit` only; `waveHud.js buildKit`/`animateKits`/radar rings; mp-sim `waveRunKits`; mp-server `coopKitHeals`; mp-browser `coopMedkitDrawn` |
| 06.4 | Waves 3 and 6 (never the boss) carry a ground objective: a cluster of the map's hostile ground units, no timer, keeps firing, two reinforcements every 25 s, cleared only when wing and objective are both down; depleted clusters → plain wing (R7, documented) | ✓ VERIFIED | `objectiveWaves` [3, 6] < waves; `pickObjective` (min 2, max 6 + protectors); `stepObjective` reinforce COOP.reinforceMs/Count; clear condition includes `objective.left > 0`; mp-sim `waveRunObjective`, `waveRunObjectiveDepleted`; mp-server `coopObjectiveOnServer`; MULTIPLAYER.md §8 "Depleted objective clusters" |
| 06.5 | Allied bots stick to the humans: loose formation on the nearest human, fight what attacks them, bomb the objective only with the humans, never farm elsewhere, never win a wave alone from afar | ✓ VERIFIED | `createAllyObjective` (ALLY_OFFSETS, ALLY_REJOIN, `ace.farms` only with the leader within ALLY_BOMB_R of the base, `setFarmFilter(ids)`); mp-sim `coopAlliesStickToHumans` (share 1, far 0), `coopAlliesBombObjective`. "Still clear a wave around a human who does not fight" is logged as a pacing item (human item 5) |
| 06.6 | A mid-run joiner spectates (camera on the nearest living ally, wave counter shown), then starts in the breather in place of the weakest bot; the pool grows by 1 | ✓ VERIFIED | `joinRun` → bench + DOWN spectate; `onHumanJoin` (+1 only for a larger wing — 04-06 deviation 1 against farming); `c.late` keeps the fill until the breather; `waveHud.js followAlly` on `_gameOverPos`; mp-sim `waveRunJoin`; mp-server `coopSpectateJoin`; mp-browser `coopPoolHud` |
| 06.7 | Every wave has a short radio announcement ('Wave 3: a wing of aces from the north' / 'base to the south — destroy it') | ✓ VERIFIED | `waveHud.js apply()` `command()` with `describeWave` / `describeObjective`; mp-browser `coopWaveHud` |
| 06.8 | Flagged edge COOP-02 (a death in the breather/results costs nothing; a death at pool 0 benches until the breather) | ✓ VERIFIED | `onHumanDown` state gate; `benchIfPoolEmpty` `scoring(room)` gate; mp-server `coopReadySkip` (brDown: no life), `coopLost` |
| 06.9 | Edge boundary: pool 0 with one pilot alive is not lost; lost only when the last pilot is down with pool 0 and nobody pending | ✓ VERIFIED | `step()` `humansAlive === 0 && humansPending === 0 && pool === 0`; mp-sim `waveRunLost` |
| 06.10 | Edge empty: onHumanDown for an unknown key changes nothing ({ respawn: true }); an empty room's run is paused | ✓ VERIFIED | `known && !known.has(key)` guard; `stepRun` returns on `!room.players.size`; mp-sim `waveRunPool` |
| 06.11 | Flagged R7 (depleted clusters accepted) documented | ✓ VERIFIED | MULTIPLAYER.md §8; mp-sim `waveRunObjectiveDepleted` |
| 06.12 | Flagged A5 / D-27 reading (allied bots fight and sit in the graded table with BOT badge; only pool lives feed the grade) | ✓ VERIFIED | `renderRunEnd` bot rows with `bot: true`; `gradeRun` reads `livesUsed` only; MULTIPLAYER.md §8 |
| 07.1 | The last wave is a Freaky boss from a pool that fits every map (kaiju, kraken, serpent, zombot, phoenix), announced in WAVE, spawned by the host at maxHp = def.hp × (1 + 0.5 × (humans − 1)) independent of level; the run is won when the server accepts its defeat | ✓ VERIFIED | `BOSS_KINDS`, `bossWave()` (rng pick, `hpMul`), WAVE `boss/hpMul/escort`; `plot.js:62-66` target = round(def.hp × factor) via absolute `hp/maxHp` options; `bosses.js:193-194` bypasses the level when `maxHp` given; `winRun` → `endMatch('won')`; mp-server `bossWaveIsLast`, `coopRunWon`; mp-browser `coopBossWave` (spawn at base × 1.5) |
| 07.2 | The boss stays host-run but the server holds its state (kind whitelist, finite hp, never above the held value except the phoenix's one rebirth) and pays its own BOSS XP | ✓ VERIFIED | `holdBoss()` lines 1410–1424; `winRun` pays `COOP_XP.boss` 300 and strips `s.xp`; mp-server `bossKindWhitelisted`, `bossHpMonotone`, `bossDefeatNeedsLowHp`. The first `maxHp` is the host's word (WR-03, documented residual) |
| 07.3 | When the host leaves during the boss wave the next host takes the boss over at its held HP via HOST { kind, hp, maxHp } | ✓ VERIFIED | `leave()` → HOST with `bossHandover(room)` while `bossFlying`; `plot.js:222` HOST → `want`; mp-server `bossHandoverCarriesHp`; mp-browser `coopBossWave` (handover at the held HP) |
| 07.4 | The run's boss never escapes on its own; SP bosses keep escaping | ✓ VERIFIED | `plot.js` passes `escape: false` → `bosses.js:198 noEscape`, the only leave path (`:287`) is guarded on `!b.noEscape`; SP passes no option (`escape = true` default); `dismissBoss()` sends it away when the run ends (mp-browser `coopBossLeavesLostRun`) |
| 07.5 | The boss wave carries an escort wing of min(4, 1 + humans) medium bots; optional for the win; the escort never clears the wave | ✓ VERIFIED | `bossWave()` escort = min(escortMax 4, maxEnemies, 1 + h) medium; `step()` never clears a 'boss' wave; mp-server `bossEscortOptional`; mp-sim `waveRunHeadless` (escort down ends nothing) |
| 07.6 | Flagged OQ 12 (escort wing; escortMax 0 to disable) documented | ✓ VERIFIED | `BOSS_RULES.escortMax 4`; MULTIPLAYER.md §8 boss entry |
| 07.7 | Flagged R4 / A15 (HP via absolute options; 0.5 per human) documented | ✓ VERIFIED | `BOSS_RULES.hpMulPerHuman 0.5`; MULTIPLAYER.md §8 |
| 07.8 | Flagged A10 (boss pool = sea/sky kinds) documented | ✓ VERIFIED | `BOSS_KINDS` comment; MULTIPLAYER.md §8 |
| 07.9 | Flagged edge COOP-04 (no further edge) documented | ✓ VERIFIED | 04-07 SUMMARY; MULTIPLAYER.md §3/§7 BOSS rules |
| 07.10 | Edge boundary: a defeat is accepted only when the held hp was ≤ 40 % within 5 s (exactly 40 % counts); a report above the held value is clamped except the phoenix's rebirth; a kind outside the pool is dropped whole | ✓ VERIFIED | `holdBoss` `hp <= defeatHpFrac * maxHp` → lowAt; BOSS handler `now - was.lowAt <= defeatWindowMs` judged on the record *before* the message; `return false` drops the message; mp-server `bossDefeatNeedsLowHp`, `bossKindWhitelisted`, `bossHpMonotone` |
| 07.11 | Edge precision: hp rounded and clamped to 0..min(maxHp, 100000); hpMul from humans present at the wave start on def.hp; BOSS_HIT capped at 300 and the per-shooter budget | ✓ VERIFIED | `holdBoss` `Math.round`, `BOSS_RULES.hpMax`; `bossWave()` `present`; `MSG.BOSS_HIT` `Math.min(300, …, BOT_HIT_BUDGET_PER_S − used)`; mp-server `bossHitBudget` |
| 08.1 | After a lost run the results offer a vote: restart, or (more than half) retry the lost wave with a fresh pool and a B cap; the box is a .menu-screen dialog usable by pad, touch, mouse and keys 1/2 | ✓ VERIFIED | `voting()`, `tallyVotes`, `decideNextRun` `retry * 2 > humans`, `startRun` with `nextRun` (fresh pool, `cleared = startWave − 1`, retried → B cap); `waveHud.js syncVote` (`.menu-screen`, role dialog, click, keys 1/2); mp-server `runVoteRetry`, `runVoteRestartDefault`, `voteOnlyInLostResults`; mp-browser `coopVoteBox`, `coopVoteBoxByPad`. Deviation: a vote only for a run lost in wave 2+ (a retry of wave 1 would be the same run capped) — intent holds |
| 08.2 | The career keeps the best grade per run length with a lone-wolf mark inside save format 1; the Pilot tab shows 'Co-op runs: 6 waves: A · 7 waves: B (lone wolf)'; a run grows the match counters and a won run the missions counter | ✓ VERIFIED | `save.js` `coop: { best }` in emptyRecord/sanitize/applyDelta (`bestOf`), `career.js recordRun` (missions++ on victory), `careerStats.js:70` 'Co-op runs' row; career `coopBestKept`, `coopSanitize`, `coopExportImport`, `coopDeltaIgnoresJunk`, `recordRun`, `coopOldSaveLoads` (all PASS, run by me); mp-browser `coopRunResults` |
| 08.3 | The Create-room dialog offers 5/6/7/8 waves (default 6), lone wolf and difficulty for co-op, 'Captures' for CTF, and room rows read '3 captures · 10 min · 5 v 5' / '7 waves · lone wolf · Hard' | ✓ VERIFIED | `rooms.js MODE_FIELDS.coop ['wv','lw','df','ts','mh']`, `FIELD` wv/lw/df, 'Captures' label (`:98`, `:217`), `rulesLine` (`:146-151`); mp-browser `coopCreateRoomDialog`, `ctfCreateRoomLabel` |
| 08.4 | Every new client value (vote, wv/lw/df) is cleaned on the server; the server's clamp decides | ✓ VERIFIED | `MSG.VOTE` `VOTE_OPTIONS.includes`; `cleanRules` wv/lw/df clamps; `net.js RULE_KEYS` carries them; mp-server `coopRulesClamp` (4 → 5, 9 → 8) |
| 09.1 | A rotation room cycles its creator's steps (default TDM → CTF → co-op): at the results' end it switches to the next step's rules, flags/run, bots and spawns and starts its warmup; every human keeps its slot | ✓ VERIFIED | `advanceMatch:1131` → `switchStep`; order documented and implemented lines 1295–1309; no slot write; mp-server `rotationCycles` (okCtf, okCoop, okTdm) |
| 09.2 | Teams persist: Red/Blue carry over; co-op merges everyone into the Wing and the next team step restores; a mid-cycle joiner goes to the team with fewer humans (Wing in co-op) with a zero cycle row | ✓ VERIFIED | `applyTeams`, `rot.home` written at a team-step join (04-09 deviation 1 fixed the plan's merge-time write), `cycleRow` at join; mp-server `rotationJoinerTeam`, `rotationCycles` |
| 09.3 | Each human's cycle row (k, d, caps, rets, waves, pts) accumulates; after the last step the cycle winner shows with an XP bonus for 10 s before the table is emptied | ✓ VERIFIED | `addCycle` on tally/capture/return/wave/boss/win/run; `cycleEnd` (winners, bonus 500, `cycleMs` 10000 added to the results); `switchStep` wraps and empties; mp-server `rotationCycleTable`, `rotationCycleEnd`, `rotationCycleLeaverRow` |
| 09.4 | D-38 by expiry: the default rotation room expires after emptyRoomTtl but stays listed; the next joiner starts a fresh room at step 1 with an empty table and its own seed | ✓ VERIFIED | `tickRoom` expiry; `roomList` lists `rotation:lobby` with step 1 of DEFAULT_ROTATION when not running; mp-server `rotationDefaultRoomExpires` (deleted → listed step 1 → fresh seed 888, n 1, idx 0) |
| 09.5 | Every server mode read goes through modeOf(room) = MODES[room.cur ?? room.mode]; room.mode is only the key, the list label and the manifest's expected mode | ✓ VERIFIED | `const modeOf` line 1011; grep `MODES[(c.)room.mode]` = 0 (04-09); the 04-09 mutation test (stale read → `rotationWelcome` red) recorded in the SUMMARY; mp-server `rotationKillsDontScoreInCoopStep` |
| 09.6 | After a switch the sim is rebuilt from the new row after cur/rules/teams/flags: a CTF step's sim has the arena and an objective bound to room.flags; a co-op step fills the Wing only; the TDM step after has neither | ✓ VERIFIED | `switchStep` → `startSim` after `setupMode`; `startSim` reads `modeOf`, `fillTeams`, `createObjective({ flags: room.flags })`; mp-server `rotationCycles` (tdmSim objective null, bots [4,4]; ctf step with flags; coop step wing only) |
| 09.7 | The rot wire string (≤ 200 chars, ≤ 6 steps, tdm/ctf/coop only, every number through cleanRules per step) is read only on the creating HELLO of a non-default room; anything invalid → default rotation | ✓ VERIFIED | `rotation.js decodeRotation/cleanRotation`; `join()` `own` guard (`name !== DEFAULT_ROOM`); mp-sim `cleanRotationClamps`; mp-server `rotationWelcome` (a joiner's list changes nothing) |
| 09.8 | Flagged edge: a leaver who rejoins gets a fresh row (rows keyed by connection id) | ✓ VERIFIED | `leave()` deletes the row and `home`; mp-server `rotationCycleLeaverRow`; MULTIPLAYER.md §8 |
| 09.9 | Edge ordering: winners are everyone tied on the highest pts (> 0) in insertion order; a client sorts rows by pts desc, k desc, name | ✓ VERIFIED | `cycleWinners`; `scoreboard.js cycleRows` sort; mp-sim `cleanRotationClamps` (winners tie/order/none/zero) |
| 09.10 | Edge empty: an empty table has no winner and no bonus; a single valid step is a one-step rotation; an invalid/empty rot falls back to the default | ✓ VERIFIED | `cycleEnd` bonus 0 without winners; `cleanRotation` never zero steps; mp-sim `cleanRotationClamps` (`one`, `empties`); mp-server r3 one-step case in `rotationCycleEnd` |
| 09.11 | The rotation row carries arena 'islands': the world is generated once with the keep-out; TDM and co-op steps are armed outside CTF; documented | ✓ VERIFIED | `MODES.rotation.arena 'islands'`; `index.js:84` keep-out from the rotation row, `applyStepRules` toggles hostileFire; MULTIPLAYER.md §8 (04-09 assumption 6); mp-browser `rotationJoinDuringCtf` |
| 09.12 | Flagged OQ 13 / A16 (D-38 by expiry; in-place reset as the alternative) documented | ✓ VERIFIED | MULTIPLAYER.md §8 "D-38 by expiry (04-09, OQ 13, A16)" |
| 09.13 | Flagged R7 for rotation rooms (clusters used up by TDM farming) documented | ✓ VERIFIED | MULTIPLAYER.md §8 "long-lived rooms (rotation above all) play their objective waves as plain wings" |
| 10.1 | A client follows the switch without a reload: on MODE it takes the new mode, its and the peers' teams, re-colours, resets per-mode state, applies the level cap and rules, says 'Next up: …'; chip and scoreboard name the mode and step | ✓ VERIFIED | `net.js case MSG.MODE` stores cur/step/steps/arena/teams/rules; `index.js:188-195` (colours, applyStepRules, notification, renderChip); `ctf.js reset()`, `waveHud.js resetRun()`; `scoreboard.js` `step n/m`; mp-browser `rotationSwitchOnClient`, `rotationSwitchCoopOnClient`, `rotationNoVoteBox` |
| 10.2 | Every mp module reads the effective mode through curMode(); no load-time MODES[net.mode] read remains in src/mp except the superset-row starts | ✓ VERIFIED | `modeState.js curMode()` reads `net.cur ?? net.mode` live; `index.js` keeps `MODES[net.mode]` only for enemies/teams/rotation/match starts (the documented exception); `ctf.js`, `waveHud.js`, `scoreboard.js`, `match.js`, `careerLink.js`, `plot.js` import `curMode` |
| 10.3 | From the first frame after WELCOME a rotation page's hostileFire and level cap match the current step (applyStepRules on 'online' and on every MODE) | ✓ VERIFIED | `index.js:124` on 'online', `:192` on MODE; `net.js:150-156` stores the step before emitting 'online'; mp-browser `rotationJoinDuringCtf` |
| 10.4 | The Tab scoreboard has a Cycle tab in a rotation room; after a full loop the results panel becomes the cycle winner screen for 10 s with the winner's name and +500 XP, committed to the career exactly once per cycle | ✓ VERIFIED | `scoreboard.js cycleSection()` on `net.steps`; `match.js` cycle screen (`cycleOn`, 'CYCLE n COMPLETE'); `careerLink.js commitCycle` with the `committed` set keyed `ep:cycle:n`; server `cycleEnd` + SCORE carrying `cycle`/`cycleN`; mp-browser `rotationCycleScreen` ("the winner's career gets the bonus once (the same end handled again adds nothing)") |
| 10.5 | Creating a rotation room opens the builder: blocks (◀ ▶ ✕, palette, pointer drag), then each mode's rules, by pad and touch; Create & join encodes rot=; the room list shows the current mode and what is left | ✓ VERIFIED | `rotationBuilder.js openRotationBuilder` (182 lines, `.menu-screen`, `setPointerCapture`), `rooms.js:305-307` → `encodeRotation` → `roomUrl rot=`, `rulesLine` 'now: … · n of m'; mp-browser `rotationBuilderByPad`, `rotationBuilderByPointer`, `pickerShowsRotation`. Touch drag on a phone: human item 9 |
| 11.1 | MULTIPLAYER.md describes the three modes as built, protocol v13, URL params, constants with modules, and §8 logs every owner-visible assumption | ✓ VERIFIED | §3 "Capture the flag (protocol v13)", "Co-op wave run", "Rotation"; §7 v13 reference (`PROTOCOL_VERSION` 13; 186 lines naming the new messages/assumption keywords); §8 entry listing silent bases/keep-out, arena as data, ±800, warmup hold, capture-rate gates, curve exponent + level cap, depleted clusters, escort wing + level-independent HP, D-38 by expiry, no vote, human limit follows the step (all read by me) |
| 11.2 | game-modes.md lists CTF, the redefined co-op and Rotation with addresses; the Freaky plot section says SP-only and the host runs only the co-op boss | ✓ VERIFIED | Table rows for ctf/coop/rotation with `?mp=` addresses; "The quest plot is single-player only since Phase 4"; "In a co-op room the host runs only the boss wave" |
| 11.3 | test-1-two-tabs.md has a checklist section for each new mode | ✓ VERIFIED | §6 Capture the flag (?mp=ctf), §7 Co-op: the wave run (?mp=coop), §8 Rotation (?mp=rotation) |
| 11.4 | The whole quality gate is green at the end of the phase | ✓ VERIFIED | Run by me on HEAD: `npm run lint` clean, `npm run check` 143 modules / 113 preload 0 problems, mp-server 227/0, mp-sim 95/0, career all passed, sim-bench 8064f2ec / 48496a95; orchestrator: test:browser 78/78 (`aceTrace` pass true), test:mp-browser 84/84 |

**Score:** 110/110 truths verified (0 present, behavior-unverified; 0 overrides)

### Reliance check (advisory)

No ✓ VERIFIED truth rests on an undeclared precondition, incidental ordering or fixture-only setup that I could name. The one ordering the client depends on — a FLAG reset arriving before MODE at a rotation switch — is enforced by `ctf.js onFlag` ignoring FLAG outside a CTF step (04-10 deviation 4), and `updateCtf` is called after the planes move by explicit sequencing in `index.js`'s frame hook. No `coincidental_reliance_items`.

### Deferred Items

None. No gap was found to defer; the deferred-items.md entries are look/pacing judgments and pre-existing test races, all routed to human verification or left as documented limits, not Phase 4 must-haves.

### Required Artifacts

`gsd query verify.artifacts` passed every declared artifact of all 11 plans (9 + 3 + 5 + 5 + 5 + 5 + 5 + 4 + 3 + 4 + 3 = 51/51, exit 0 each). Levels 2–4 by reading and greps:

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `src/net/protocol.js` | MODES.ctf / coop / rotation rows, v13, MSG.FLAG/WAVE/RADIO/MODE/READY/VOTE, CTF_XP, COOP_XP, BOSS_KINDS/RULES, cleanRules wv/lw/df/rot | ✓ VERIFIED | 490 lines; rows at lines 2–10 of MODES; `PROTOCOL_VERSION = 13`; imported by server, net, every mp module |
| `src/net/arena.js` | ARENAS.islands + pure helpers | ✓ VERIFIED | 145 lines; imported by server.mjs, flags.mjs, roomSim.mjs, botDirector.mjs, ctf.js, index.js |
| `server/sim/flags.mjs` | createFlags state machine, GROUND_RETURN_MS, STALEMATE_MS | ✓ VERIFIED | 178 lines; wired in `setupMode` / `stepObjective` / `dropFlag` |
| `server/server.mjs` | room.flags, stepObjective, scoreCapture, shell, acceptState wall, run/vote/boss/rotation handling, modeOf, switchStep, resetForMode | ✓ VERIFIED | 1956 lines; every named function present and called from the tick / handlers (read in full) |
| `src/mp/ctf.js` | startCtf, flags, parachute, ribbons, wall, caution, flak, RADIO_LINES | ✓ VERIFIED | 597 lines; `startCtf` called from index.js:96; `updateCtf` from the frame hook |
| `src/mp/modeState.js` | curMode, onModeChange, setCurrentMode, teamName; onNet(MSG.MODE) | ✓ VERIFIED | 45 lines; imported by 7 mp modules |
| `src/game/rules.js`, `src/world/populate.js`, `src/ai.js` | keepOut / hostileFire defaults, the keep-out predicate, the two fire gates | ✓ VERIFIED | rules.js:14-15; populate.js:60; ai.js:79,107 |
| `src/sim/ace.js` | optional world.arena soft steer | ✓ VERIFIED | line 282 guarded; SP never sets it (checksums, aceTrace) |
| `server/sim/roomSim.mjs` | arena option, objective seam (think/targets/targetById), setFarmFilter, reachable pickups, bot.index | ✓ VERIFIED | 660 lines; lines 175–180, 206, 293–301, 331–337, 525 |
| `server/sim/botDirector.mjs` | arena spawns/rings, slot roles, fill, carrier release before trim | ✓ VERIFIED | 175 lines; `arenaSpec`, `inside()`, `fill` loop, `onBotRemoved` |
| `server/sim/roles.mjs` | quotas, inferHumanRole, createObjective, ROLES, createAllyObjective | ✓ VERIFIED | 521 lines; both layers attached in `startSim` |
| `src/net/coopRun.js` | COOP, waveBudget, composeWave, gradeRun, objectiveWaves, describeWave | ✓ VERIFIED | 95 lines; imported by waves.mjs, protocol.js, waveHud.js, save.js (COOP_LENGTHS mirror) |
| `server/sim/waves.mjs` | createWaveRun with pool, kits, objective, boss wave, retry | ✓ VERIFIED | 448 lines; `startRun` → `room.run`; `stepRun` every tick |
| `src/mp/waveHud.js` | startWaveHud, renderRunEnd, READY, pool, spectate, medkits, objective, vote box | ✓ VERIFIED | 474 lines; `startWaveHud` from index.js:97; `renderRunEnd` from match.js:209 |
| `tests/wave-balance.mjs`, `tests/ctf-balance.mjs` | tuning harnesses (`npm run balance:waves`, `balance:ctf`) | ✓ VERIFIED | 137 / 217 lines; scripts in package.json |
| `src/entities/bosses.js` | spawnBoss hp/maxHp/escape options, dismissBoss | ✓ VERIFIED | `:179` signature, `:193-198`; `dismissBoss` export |
| `src/mp/plot.js` | boss spawn from WAVE, resume from HOST.boss, retried spawn, dismiss on a dead match | ✓ VERIFIED | 249 lines; `spawnBoss(want.kind, want.opts)` with `escape: false` |
| `src/career/save.js`, `src/career/career.js`, `src/ui/careerStats.js` | stats.coop.best, recordRun, 'Co-op runs' row | ✓ VERIFIED | save.js:79/109/154; career.js:112; careerStats.js:70 |
| `src/mp/rooms.js` | MODE_FIELDS ctf/coop, wv/lw/df controls, 'Captures', rulesLine, rot= link, openRotationBuilder | ✓ VERIFIED | 318 lines; lines 40, 64–66, 98, 132, 144–151, 305–307 |
| `src/net/rotation.js` | STEP_MODES, DEFAULT_ROTATION, encode/decode/cleanRotation, CYCLE_POINTS, CYCLE_BONUS_XP, cycleWinners | ✓ VERIFIED | 106 lines; imported by server.mjs and rooms.js; registers itself with protocol.js |
| `src/mp/rotationBuilder.js` | openRotationBuilder two-step dialog | ✓ VERIFIED | 182 lines; called from rooms.js:306 |
| `src/mp/scoreboard.js`, `src/mp/careerLink.js`, `src/mp/match.js`, `src/net/net.js` | Cycle section, commitCycle, cycle winner screen, MODE storage + rot= | ✓ VERIFIED | scoreboard.js:65-83; careerLink.js:83-88; match.js:21-24, 207-216; net.js:47-65, 150-175 |
| `MULTIPLAYER.md`, `docs/multiplayer/game-modes.md`, `docs/multiplayer/test-1-two-tabs.md` | mode docs, v13 reference, §8 log, mode table, checklists | ✓ VERIFIED | Sections read (see 11.1–11.3) |

### Key Link Verification

`gsd query verify.key-links` could resolve only the 4 links whose `from:` is a bare path (all 4 verified: ctf.js → arena.js; waves.mjs → coopRun.js composeWave; plot.js → spawnBoss escape: false; server.mjs → `const modeOf = `); the other 30 carry a descriptive `from:` ("server/server.mjs tickRoom") the verb cannot open. I grepped each declared `pattern` in its named file:

| From | To | Via | Status | Details |
| ---- | --- | --- | ------ | ------- |
| server.mjs tickRoom | room.flags.step | stepObjective after advanceMatch while scoring | ✓ WIRED | line 1339; `scoring(room)` gate line 1331 |
| server.mjs scoreDeath | killScore !== false | team point skipped in CTF | ✓ WIRED | line 1521 (3 `killScore` hits) |
| server.mjs scoreCapture | checkLimits | score++ then limits | ✓ WIRED | lines 1487–1496 |
| index.js setRules | RULES.keepOut / hostileFire | compiled tables only | ✓ WIRED | lines 84, 123 |
| server.mjs advanceMatch | the warmup hold | `!room.sim` | ✓ WIRED | line 1118 |
| server.mjs dropFlag | room.flags?.drop | one helper on every path | ✓ WIRED | line 1504; callers 433, 641, 699, 742, 772 |
| ctf.js | SNAP/engine time | parachute extrapolation | ✓ WIRED (alternative) | pattern `clockOffset` absent; `engineNow()` (line 321) extrapolates from the snapshot's `now` instead — same behaviour, proven by `ctfParachuteDrawn` |
| server.mjs acceptState | zoneOf 'out' | downs the player | ✓ WIRED | line 477 |
| roomSim.mjs adapter | ace.js applySafety | adapter.arena | ✓ WIRED | roomSim.mjs:331; ace.js:282 |
| server.mjs stepObjective | flak → BOT_FIRE / bot hp / forced DOWN | `type === 'flak'` | ✓ WIRED | lines 1339, 1348, 1461–1482 |
| roomSim.mjs step | objective.think | every 20 frames staggered | ✓ WIRED | line 525 |
| roomSim.mjs adapter.targets | objective.targets | filtered list (+ held target) | ✓ WIRED | lines 293–301 |
| server.mjs stepObjective | onFlagEvent / setScore | role switches | ✓ WIRED | lines 1344, 1490, 1507 |
| server.mjs tickRoom | room.run.step | stepRun while scoring | ✓ WIRED | line 1372 |
| waves.mjs | coopRun.js composeWave | shared curve | ✓ WIRED | waves.mjs:230 |
| match.js showMatchEnd | waveHud.js renderRunEnd | kind 'run' | ✓ WIRED | match.js:207–209 |
| server.mjs downPlayer | run.onHumanDown | benchIfPoolEmpty | ✓ WIRED | lines 555–561, 740, 770 |
| server.mjs MSG.READY | run.onReady(key, livingKeys) | everyone ready ends the breather | ✓ WIRED | line 984 |
| roles.mjs createAllyObjective | sim.setFarmFilter | only the objective cluster | ✓ WIRED | roles.mjs:492 |
| server.mjs MSG.BOSS | room.boss record | validated and clamped | ✓ WIRED | lines 887–916, holdBoss 1410 |
| server.mjs leave() | MSG.HOST { hostId, boss } | handover | ✓ WIRED | line 441 |
| plot.js | spawnBoss(kind, { hp, maxHp, escape: false }) | resume held / spawn from WAVE | ✓ WIRED | plot.js:66, 72, 86 |
| careerLink.js commitMatchEnd | career.js recordRun | once per matchKey | ✓ WIRED | careerLink.js:60–67 |
| rooms.js formRules | net.js RULE_KEYS → HELLO.rules | wv/lw/df on the link | ✓ WIRED | rooms.js `'wv'` ×4; net.js:47 |
| server.mjs advanceMatch end → warmup | room.nextRun | retry by vote | ✓ WIRED | lines 586–594, 532–536, 1132 |
| server.mjs advanceMatch | switchStep / enterPhase | rotation vs plain | ✓ WIRED | lines 1131–1132 |
| server.mjs switchStep | startSim(room) | after teams and setupMode | ✓ WIRED | lines 1302–1304 |
| server.mjs (every mode read) | modeOf(room) | sweep | ✓ WIRED | line 1011; no `MODES[room.mode]` reads remain |
| server.mjs tally / scoreCapture / waves / end | cycle.rows | CYCLE_POINTS on every scoring path | ✓ WIRED | `addCycle` at 1346, 1374, 1433, 1492, 1570–1571, 1096 |
| net.js MSG.MODE | modeState onNet(MSG.MODE) → listeners | store then fan out | ✓ WIRED | net.js:171–175; modeState.js:570 |
| rooms.js (rotation chosen) | rotationBuilder → encodeRotation → rot= | link | ✓ WIRED | rooms.js:305–307 |
| match.js showMatchEnd (m.cycle) | careerLink.commitCycle | once per cycle | ✓ WIRED | match.js:32 import, `commitCycle(` ×1 |
| MULTIPLAYER.md §7 constants | defining modules | names in brackets | ✓ WIRED | `coopRun` ×4, `server/sim/flags.mjs` ×5, `arena.js`, `rotation.js`, `waves.mjs`, `roles.mjs` named |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| -------- | ------------- | ------ | ------------------ | ------ |
| `src/mp/ctf.js` | `flagsState`, `arena`, `stalemate` | WELCOME.ctf / FLAG from `room.flags.snapshot()`; WELCOME/MODE `arena` from `arenaFor(modeOf(room))` | Yes — the server's live engine state | ✓ FLOWING |
| `src/mp/waveHud.js` | `run` (w, of, pool, kits, objective, boss, vote) | WAVE / WELCOME.run from `room.run.snapshot()`; `vote` from `tallyVotes` | Yes | ✓ FLOWING |
| `src/mp/index.js` chip / `scoreboard.js` | `net.score`, `net.stats`, `net.cycle`, `net.cycleN`, `net.step/steps` | SCORE / WELCOME `scoreMsg(room)` (cycle rows included in a rotation room) | Yes | ✓ FLOWING |
| `src/mp/match.js` results / cycle screen | MATCH end `{ kind: 'run', grade, … }` / `cycle` | `endMatch` → `room.run.result()` / `cycleEnd(room)` | Yes | ✓ FLOWING |
| `src/mp/plot.js` boss | `want` { kind, opts } | WAVE kind 'boss' (`bossKind`, `hpMul`) / HOST.boss (`bossHandover`) | Yes | ✓ FLOWING |
| `src/ui/careerStats.js` 'Co-op runs' | `s.coop.best` | `recordRun` → `addRunToDelta` → `applyDelta` from the live MATCH end | Yes | ✓ FLOWING |
| `src/mp/rooms.js` room rows | `r.cur / step / steps / wv / lw / df` | GET /rooms `roomList()` | Yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Flags engine, roles, lone-human 600 s match, capture rate, wave curve, pool, lost run, kits, objective, allies, rotation codec | `node tests/mp-sim.mjs` (once, background) | 95 PASS, 0 FAIL, exit 0, 4.6 s | ✓ PASS |
| CTF end-to-end, wall, artillery, roles on server, co-op run/pool/READY/lost/kits/objective, boss record/handover/defeat window, vote, rotation switch/teams/cycle/expiry, protocol v12 rejected | `node tests/mp-server.mjs` (once) | 227 PASS, 0 FAIL, exit 0, 56 s | ✓ PASS |
| TDM bit-exact guard | `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` and `--team-size 8` | `8064f2ec` ×3, `48496a95` ×3 (deterministic) | ✓ PASS |
| Career co-op grade section | `node tests/career.mjs` | coopBestKept, coopSanitize, coopExportImport, coopDeltaIgnoresJunk, recordRun, coopOldSaveLoads PASS; "all career checks passed" | ✓ PASS |
| Lint / module check | `npm run lint`; `npm run check` | clean; 143 modules 0 problems, preload 113 | ✓ PASS |
| Page-side: flags/parachute/flak/caution/radio/keep-out/silent bases, wave HUD/pool/medkits/results/vote/boss wave, rotation switch/join/cycle screen/builder, picker/dialogs; single-player 78 probes incl. exact `aceTrace` | orchestrator's full `npm run test:mp-browser` (84/84) and `npm run test:browser` (78/78) on HEAD | cited, not re-run (5 and 18 min, load-sensitive) | ✓ PASS (cited) |
| A human playing any mode | — | no runnable proxy; every plan's human check deferred to end-of-phase | ? SKIP → Human Verification |

### Probe Execution

No `scripts/*/tests/probe-*.sh` exist and no plan declares a probe script; the phase's "probes" are the browser-probe checks run by `npm run test:browser` (above). Not applicable.

### Requirements Coverage

| Requirement | Source Plan(s) | Description | Status | Evidence |
| ----------- | ------------- | ----------- | ------ | -------- |
| CTF-01 | 04-01, 04-11 | Server-owned flag; fly through to pick up; home while own flag home scores | ✓ SATISFIED | SC1, truths 01.1–01.6; `ctfPickupByPose`, `ctfCaptureScores` |
| CTF-02 | 04-01, 04-03, 04-11 | Ends at 3 captures or 10 min; stalemate breaker | ✓ SATISFIED | SC1, 01.2, 03.2; `ctfCaptureLimitEnds`, `stalemateArtillery`, `artilleryForcesDown` |
| CTF-03 | 04-02, 04-11 | Carrier down drops; falls; mid-air catch; home after 30 s | ✓ SATISFIED | SC2, 02.1–02.4; `flagsParachute`, `flagsCatchMidAir`, `flagsGroundTimerFromLanding` |
| CTF-04 | 04-04, 04-11 | Bots attack, guard, chase a carrier | ✓ SATISFIED | SC2, 04.1–04.6; `ctfRoleBehaviours`, `ctfLoneHumanFullMatch`, `ctfCaptureRate` |
| COOP-01 | 04-05, 04-06, 04-08, 04-11 | 5–8 waves with a short breather | ✓ SATISFIED | SC3, 05.1, 05.4, 06.2; `coopRulesClamp`, `coopWaveClears`, `coopReadySkip` |
| COOP-02 | 04-06, 04-11 | Shared pool; lost when empty | ✓ SATISFIED | SC3, 06.1, 06.9; `coopPoolDown`, `coopLost`, `waveRunLost` |
| COOP-03 | 04-05, 04-06, 04-08, 04-11 | Scales with players; ends with a grade | ✓ SATISFIED | SC3, 05.2, 05.3, 08.2; `waveCurveTable`, `gradeRunTable`, `coopRunWon`, career `recordRun` |
| COOP-04 | 04-07, 04-11 | Last wave a host-run Freaky boss (documented limit) | ✓ SATISFIED | SC3, 07.1–07.5; `bossWaveIsLast`, `bossHandoverCarriesHp`, `coopBossWave`; MULTIPLAYER.md documents the host-run limit |
| MATCH-05 | 04-09, 04-10, 04-11 | Rotation cycles; slot, team, stats persist | ✓ SATISFIED | SC4, 09.1–09.6, 10.1–10.5; `rotationCycles`, `rotationJoinerTeam`, `rotationCycleEnd`, `rotationSwitchOnClient` |

Orphaned requirements: none — REQUIREMENTS.md maps exactly these nine IDs to Phase 4 (lines 186–197) and every one appears in a plan's `requirements`. All nine are already ticked `[x]` / "Complete" in REQUIREMENTS.md; this report confirms them.

### Decision Coverage

`gsd query check.decision-coverage-verify`: All trackable CONTEXT.md decisions are honored by shipped artifacts — 38 of 38, `not_honored: []`. Two decisions are honored in a reduced form the executors recorded and routed to the playtest: D-14's "attackers forming up near the start" (attackers fly their lanes from the first warmup think) and D-38's "never removed, resets" (delivered by expiry — the list row persists, the room object does not). Neither affects the Step 9 status.

### Test Quality Audit

| Test File | Linked Req | Active | Skipped | Circular | Assertion Level | Verdict |
| --------- | ---------- | ------ | ------- | -------- | --------------- | ------- |
| tests/mp-sim.mjs | CTF-01..04, COOP-01..03, MATCH-05 | 95 | 0 | no — `waveCurveTable` pins values derived from the documented formulas (PARTIAL provenance, deliberate retune guard) | value / behavioral (600 s match, pool state machine) | OK |
| tests/mp-server.mjs | all nine | 227 | 0 | no | behavioral (end-to-end over sockets) | OK |
| tests/mp-browser.mjs | CTF-01..04, COOP-01..04, MATCH-05 | 84 (orchestrator) | 0 | no | behavioral / DOM value | OK |
| tests/career.mjs | COOP-03 | all | 0 | no | value | OK |
| tests/sim-bench.mjs | regression guard | 2 checksums | 0 | golden (by design: "unchanged") | value | OK |
| tests/ctf-balance.mjs, tests/wave-balance.mjs | CTF-04, COOP-03 | reports, not gates | — | — | — | OK (documented as tuning harnesses) |

**Disabled tests on requirements:** 0. **Circular patterns:** 0. **Insufficient assertions:** 0. The five checks the executors flagged as occasionally flaky (`pickerCountsPlayersAndBots`, `coopWaveHud`, `mpNemesis`, `coopBossWave` before its fix, `coopObjectiveOnServer`) are pre-existing or test-side races documented in deferred-items.md; all passed in the orchestrator's final runs and in mine.

### Anti-Patterns Found

Debt-marker scan over all 30 modified source files: 0 `TBD` / `FIXME` / `XXX`, 0 `TODO` / `HACK` / `PLACEHOLDER`; the two `placeholder` hits are HTML input attributes. Empty-arrow matches are socket error swallowers and a default `onEvent` — not stubs. `.planning/WINDOWS.md`: 3 entries, all fixed, 0 open.

| File | Line | Pattern | Severity | Impact |
| ---- | ---- | ------- | -------- | ------ |
| `src/mp/ctf.js:361-365`, `server/server.mjs:811,720-754` | — | Review WR-01: a wall death the page reports first (DOWN before the out-of-bounds STATE, ~2 of 3 frames) is scored as an ordinary death — a recent bot hit gets a `k`, no `wall: true` in DOWN | ⚠️ Warning | Does not break a must-have: an *accepted* pose past the wall is handled exactly as 03.1 says, CTF's team score never moves (killScore false), the flag is released by the usual path and the pilot dies either way. It contradicts the documented "nobody's kill" for the client-first race. Hardening (flush the pose before `damagePlayer`, or route a `wall: true` DOWN from the caution band) |
| `server/server.mjs:811,739-740,555-561` | — | Review WR-02: the shared co-op pool is spent on an unverified client `DOWN` (a griefer can drain it) | ⚠️ Warning | Honest clients: 06.1 holds exactly. Self-reported DOWN is the Phase 1 contract; in the wave run it now costs the room. Hardening (charge the pool only for a server-explained death) |
| `server/server.mjs:1410-1424` | — | Review WR-03: the host's first `maxHp` is trusted (two messages can win the boss wave) | ⚠️ Warning | Documented residual (T-04-43, MULTIPLAYER.md §8 "the first maxHp is the host's word"); 07.2's "hp never above the held value" holds. Hardening (per-kind base-HP table in protocol.js) |
| `src/mp/ctf.js:568-572` | 571 | IN-01: `announce(m.ev)` runs even when `apply(m)` rejected the flags | ℹ️ Info | Cosmetic; `announce` validates on its own |
| `server/sim/waves.mjs:209` | 209 | IN-02: fallback callsign `Raider n` not checked against taken names | ℹ️ Info | Only when the pool runs dry; kill-feed name clash |
| `server/server.mjs:984`, `waves.mjs:404-409` | — | IN-03: a pilot dead in the breather cannot READY, so the early start waits its 3 s respawn | ℹ️ Info | Documented "every living pilot" is really "every flying pilot"; breather still ends at 20 s |
| `server/sim/roles.mjs:328` | 328 | IN-04: `loose || role === 'defend' ? null : …` reads ambiguously (parses as intended) | ℹ️ Info | Readability |
| `src/mp/rotationBuilder.js:72` | 72 | IN-05: unguarded `setPointerCapture` can throw `NotFoundError` on a stale pointer | ℹ️ Info | Console error only; no state sticks |
| `tests/mp-server.mjs:2433-2438` | — | IN-06: wall-clock bound duplicates `until` timeout in the READY test | ℹ️ Info | Test robustness on a loaded machine |
| `src/mp/index.js:77` | 77 | `mission: false` on every MP page hides the base-conquest panel in TDM/PvP too (deferred item, owner decision) | ℹ️ Info | Not a Phase 4 requirement; routed to human item 11 |

No 🛑 Blocker.

### Human Verification Required

The config is `human_verify_mode: end-of-phase`; all ten planner `<human-check>` blocks were deferred to the Phase 4 playtest and no human has yet played the three modes. The twelve items are listed in the frontmatter `human_verification:` (planner checks 1–10 merged with the executors' "not covered" lists and deferred look items; 11 = owner decisions; 12 = the nine judgment-tier prohibitions, which carry non-authoritative verdicts only — unverified-prohibition, human review recommended).

Summary of what only a person can settle:

1. **CTF two tabs** — flag readability, pickup feel, chip score; the carried cloth over the carrier's own view.
2. **Parachute, catch, return, ribbons at range** — no browser check shoots a real carrier down.
3. **Wall, caution band, artillery pacing** — every suite page is invulnerable; TURN BACK after a respawn in the band; the kill feed's silence about wall/artillery deaths.
4. **Bot roles in a lone-human CTF room** — role legibility, escort and chase feel, wingman lines; the attackers' warmup head start; a human read as a defender at every start.
5. **Co-op alone, three waves; SP Freaky untouched** — first-wave pacing against a real human; waves spawning ~600 units from a wing at the map's edge; allies clearing a wave around a passive human.
6. **Pool, READY, medkits, ground objective, spectating** — feel; READY has no gamepad button.
7. **Boss wave with a host handover** — a real fight against the boss; no escape; +300; the bench in the boss wave; the K summon key on a co-op host's page.
8. **Create-room forms, the vote with two pages, a retried run flown, the Pilot tab** — phone legibility; the vote box's reach by pad.
9. **Rotation builder by pad / touch / mouse and a full played cycle** — touch drag on a phone was never made; the cycle screen was injected in the suite; whether a rotation room needs one human limit.
10. **Docs checklists §6–8 followed in two tabs.**
11. **Owner decisions** — the base-conquest panel hidden in TDM/PvP by `mission: false`; co-op's levelCap 3 beyond MATCH-06's wording.
12. **Nine judgment-tier prohibitions** — confirm the verdicts, especially 04-04's documented empty-targets deviation for a committed attacker.

### Gaps Summary

No gaps. Every roadmap success criterion and every plan truth is present, wired and exercised by a passing named check (Node suites re-run here; browser suites cited from the orchestrator's full runs on the same HEAD). The deviations the executors recorded — the objective cap of six units, no vote in a rotation room, a vote only for a run lost in wave 2 or later, the forced DOWN on the sixth burst (8+12+16+20+24 = 80 < 100), the lattice wall texture, the burst size, `mission: false` on every MP page, the empty-targets list for a committed attacker, `rot.home` written at a team-step join, D-38 by expiry — each keeps the truth's intent and is documented in MULTIPLAYER.md §8 with its reversal. The three open code-review warnings are hardening against a dishonest client or a timing race, not breaks of any must-have; they are listed above and in 04-REVIEW.md for a follow-up. The phase stands at `human_needed` solely because the playtest, the owner's two product decisions and the prohibition review remain.

---

_Verified: 2026-10-11T11:00:00Z_
_Verifier: Claude (gsd-verifier, Fable 5.1)_
