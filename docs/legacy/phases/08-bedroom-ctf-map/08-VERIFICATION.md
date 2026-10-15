---
phase: 08-bedroom-ctf-map
verified: 2026-10-11T21:51:11Z
status: gaps_found
score: 44/46 must-haves verified
covered_files:
  - .planning/phases/08-bedroom-ctf-map/08-01-PLAN.md
  - .planning/phases/08-bedroom-ctf-map/08-01-SUMMARY.md
  - .planning/phases/08-bedroom-ctf-map/08-02-PLAN.md
  - .planning/phases/08-bedroom-ctf-map/08-02-SUMMARY.md
  - .planning/phases/08-bedroom-ctf-map/08-03-PLAN.md
  - .planning/phases/08-bedroom-ctf-map/08-03-SUMMARY.md
  - .planning/phases/08-bedroom-ctf-map/08-04-PLAN.md
  - .planning/phases/08-bedroom-ctf-map/08-04-SUMMARY.md
  - .planning/phases/08-bedroom-ctf-map/08-05-PLAN.md
  - .planning/phases/08-bedroom-ctf-map/08-05-SUMMARY.md
  - .planning/phases/08-bedroom-ctf-map/08-06-PLAN.md
  - .planning/phases/08-bedroom-ctf-map/08-06-SUMMARY.md
  - .planning/phases/08-bedroom-ctf-map/08-07-PLAN.md
  - .planning/phases/08-bedroom-ctf-map/08-07-SUMMARY.md
  - MULTIPLAYER.md
  - package.json
  - server/server.mjs
  - server/sim/botDirector.mjs
  - server/sim/combat.mjs
  - server/sim/flags.mjs
  - server/sim/roles.mjs
  - server/sim/roomSim.mjs
  - server/world.mjs
  - src/net/arena.js
  - src/net/protocol.js
  - src/net/rotation.js
  - src/sim/ace.js
  - src/sim/aceMissile.js
  - src/sim/bedroom.js
  - src/sim/solids.js
  - tests/ctf-balance.mjs
  - tests/helpers/world.mjs
  - tests/mp-browser.mjs
  - tests/mp-server.mjs
  - tests/mp-sim.mjs
  - tests/sim-bench.mjs
  - tests/solids.mjs
covered_digest: "v3:sha256:c890ff2a955ec8f8401ed52609485dbffce1e9552066e6cac47a8f712defbd96"
behavior_unverified: 0
overrides_applied: 0
gaps:
  - truth: "D-13 (08-CONTEXT.md, locked): chasers cut a hiding human off at the exits - hiding buys seconds, not safety"
    status: partial
    reason: "The exit split exists and is tested (bedroomExitSplit), but a human who simply stays inside any passage box is removed from the target list of every bot that chases it, with no limit by time, line of sight, flag carrying, stalemate or whether the passage is routed. Measured on the real sim, flag engine and objective layer (verifier probe, seeds 11-13): 0 hits on the hider in 9 of 9 runs - 120 s in the open-air chandelier box, 120 s under the desk, and 300 s (a whole match) while carrying the enemy flag - against 2 to 11 hits (70 to 273 damage, the first hit after 12 to 76 s) on the same circle flown just outside the box. The carried flag stayed carried for 100 % of the match and the enemy team scored 0: hiding buys the match, not seconds."
    artifacts:
      - path: "server/sim/roles.mjs"
        issue: "exitFor() (lines 458-476) makes a chaser of every bot that holds the hider as its target and of every hunter within CHASE_R (900 u, most of the room), and keeps it one through rec.cut for as long as the human stays in the box; targets() (lines 760-763) then drops that human unconditionally; think() runs the exit branch (line 713) before the enemy-carrier rules, so a flag carrier is covered too; the split is not limited to passages with routed: false, which is what D-13 names"
      - path: "tests/mp-sim.mjs"
        issue: "bedroomExitSplit (line 3157) asserts that targets() is empty for both chasers - the filter that is the defect - and never asserts that hiding ends, that a hider in plain sight is engaged, or that a hiding flag carrier is hunted"
      - path: "src/sim/bedroom.js"
        issue: "the passage boxes are volumes a plane can circle in indefinitely (underDesk 331 x 281 x 231, chairBase 200 x 210 x 200, underBed 660 x 82 x 437, chandelier 260 x 100 x 260 in open air): the verifier's 55-60 u circles touch no solid at radius 3"
    missing:
      - "targets(): keep the hidden human on the list for a bot that has a clear line to it (the room's own blocked() answers that), so only a human a bot cannot see is left out"
      - "Never cut an enemy flag carrier off the target list: the hunt-the-carrier rules (Phase 4 D-11, D-16) must outrank the exit split, in think() and in targets()"
      - "Decide and encode what bounds the hiding: a time limit on rec.cut, or the split only for passages with routed: false as D-13 words it (bots can follow a human into a routed passage by their own route)"
      - "A headless check that fails on today's tree: a human who stays in a passage box - in plain sight, behind cover, and carrying the flag - is fired on or loses the flag within a bounded time, while the exit split itself (two chasers, two exits, nearest to the far one) still holds for a human behind cover"
      - "Re-measure the bedroom balance afterwards (ctf-balance --map bedroom, 16 and 128 seeds) and the islands md5: bots-only matches have no humans, so both lines should not move; a moved line means the change reached further than intended"
coincidental_reliance_items:
  - truth: "D-04, D-05, D-06 (plan 06): an accepted pose inside a hard solid of an authored arena downs the pilot with DOWN { solid: true }"
    reason: undeclared-precondition
    harden: "The check tests one point per accepted report, so it only keeps a pilot out of furniture when consecutive accepted poses are closer together than the piece is thick plus 2 u. Nothing enforces that: the speed check allows 20.4 u per 50 ms report and 13 of the 52 hard pieces are 18.4 u thin or less (40 of 52 at a 200 ms report gap). Reproduced over a real socket: one STATE 18.4 u on, 55 ms after the last, crossed desk.top from below with no DOWN and no CORRECT and picked up the Blue flag. Test the chord from the last accepted pose to the new one (review CR-01), and enforce the fan's static hub and rod."
  - truth: "D-07 (plan 02): bots die to the fan on server time - the hit test uses world.toEpoch(sim clock)"
    reason: undeclared-precondition
    harden: "createAuthoredWorld latches epochAt = Date.now() - performance.now() once per world, so the fan follows epoch time only while the wall clock is not stepped during the room's life (an NTP correction on the Pi). D-07 wants the same angle on the server and on every client, and clients will read epoch time from SNAP: derive the offset at use or re-latch it per tick as toSnapTime does (review WR-06), before Phase 8.1 draws the blades."
---

# Phase 8: Bedroom CTF Map Verification Report

**Phase Goal:** The bedroom arena exists as shared data and plays capture the flag headlessly: a solid-volume collision engine and the authored room (furniture with flyable gaps, hard and soft surfaces, a turning ceiling fan), an authored server world, bots that fly marked routes through the passages, and a Map rule on CTF rooms. Proven by headless tests, with no rendering. First of three parts (8, 8.1, 8.2).
**Verified:** 2026-10-11T21:51:11Z
**Status:** gaps_found
**Re-verification:** No - initial verification
**Tree verified:** `fed2758` (HEAD after plan 07 plus two docs commits for the review); working tree clean apart from `.planning/` bookkeeping

## Verdict in one paragraph

The phase's deliverables exist, are substantive, are wired, and do what the plans say: I ran every headless gate myself on the final tree and each is green, and four probes against the real server confirm the room is played by the server's own tick. One locked decision is not achieved: **D-13's "Hiding buys seconds, not safety"**. The exit split is built and tested, but a human who stays inside a passage box is never fired on again, and a human who hides there with the enemy flag holds it for a whole match. That is bot behaviour on the server, which is this phase's scope, and it reproduces deterministically. Everything else the code review raised is confirmed where I tested it, and is security or robustness debt that does not defeat the phase goal; the two that matter most before a human plays the map (the furniture hop CR-01, the lobby default WR-09) are listed for the owner. The two long browser suites were not re-run by me or by the orchestrator.

## Goal Achievement

No Success Criteria block exists in ROADMAP.md for Phase 8 (requirements: TBD), so the must-haves are the 45 truths of the seven plans' frontmatter plus the outcome sentence of locked decision D-13, which no plan truth carries. Phases 8.1 and 8.2 own everything rendered or client-interactive; nothing below is failed for their absence.

### Observable Truths

| # | Truth (plan) | Status | Evidence |
|---|--------------|--------|----------|
| 1 | D-05: DOM-free engine answers point, swept-segment and floor queries over box / yaw box / cylinder / sphere in an inside-out room, no allocation per query, time as an argument (01) | ✓ VERIFIED | `src/sim/solids.js` read in full (521 lines, imports nothing, one scratch record, `tMs` always an argument); `simLintClean {"files":7}`; `engineParityPoints` 2000 points and `engineParitySegments` 2000 segments equal to brute force, `engineThinHardBox`, `engineNearestContact`, `engineFloorAt` PASS |
| 2 | D-06: every primitive carries a material; the shell is hard (01) | ✓ VERIFIED | `dataMinThickness {"hard":52,"soft":3}`; `shell()` returns HARD `'room'`; `tracerBotHitsWall` |
| 3 | D-04: `ARENAS.bedroom` is a second row (authored, solid, caution 0, softInset, floor, ceiling 775); the islands row is unchanged (01) | ✓ VERIFIED | `bedroomArenaRow` PASS; `git diff 1e3ae69..HEAD -- src/net/arena.js` removes no line of the islands row; islands md5 `ab2bf8692043c9727a8da49a368eb828` (my run) |
| 4 | D-01, D-02: flag sites on the bed and the desk, 25-30 s apart, each pole base the engine's surface there (01) | ✓ VERIFIED | `dataFlagSites` (y 115 / 247 equal to `floorAt`, 27.08 s); `bedroomPolesOnSurfaces` (bases 115 / 247, cloth 218 / 350) |
| 5 | D-03: both sites the same distance from the middle; starts and respawn disks in open air (01) | ✓ VERIFIED | `dataFlagSites`; `dataStartsClear` 237 points per team free at radius 19 |
| 6 | D-07: `fanAngle(tMs, fan)` is a pure function of epoch ms; the blade test is exact (01) | ✓ VERIFIED | `fanAngleDeterministic`, `fanBladeTest`, `fanPassWindow` PASS; code read |
| 7 | The server learns the bedroom without a World Manifest: `createAuthoredWorld` is ready from creation (01) | ✓ VERIFIED | `server/world.mjs:254-298`; `bedroomRoomReady` over a socket (`world: 'ready'`, 0 `WORLD_NEED`); my tick probe on `ctf:lobby` |
| 8 | A server bot whose step ends inside a hard solid is down at once with `solid: <id>` (01) | ✓ VERIFIED | `tracerBotHitsDesk` (frame 141, `desk.leftPanel`), `tracerBotHitsWall`, `tracerDeterministic`, `bedroomHardIsDeath`; `roomSim.mjs:655` before the wall test at `:677` |
| 9 | Single-player and the islands are untouched (01) | ✓ VERIFIED | `PASS aceTrace {"easy":181,"normal":181,"hard":181}` and `PASS spNoMp` run by me; fixture md5 `a594b6801b69b304a99a33bf43ad3d32`, `git diff` of `tests/fixtures` empty; `test:sim` 112 PASS |
| 10 | D-05, D-10: the brain flies the room's volume through an optional `world.volume`; without it the same instructions (02) | ✓ VERIFIED | every `ace.js` / `aceMissile.js` edit is `vol?.x ?? <old constant>` or `vol?.fn()` (diff read); `bedroomBotsFlyTheRoom` (top y 602, 0 furniture deaths); aceTrace |
| 11 | D-06: soft contact pushes out, slows to 0.6, costs SOFT_HP once per SOFT_CD; hard and the fan are a crash (02) | ✓ VERIFIED | `bedroomSoftBedding` (costs at frames 80, 115, 151, 187, 224), `bedroomHardIsDeath`, `bedroomFanKillsOnTime` |
| 12 | D-08: bot bullets, missiles and ghosts stop on furniture; lock lost behind cover; no acquire through a solid (02) | ✓ VERIFIED | six checks each with a no-obstacle control: `bedroomBulletStopsOnDesk`, `...OnBedding`, `bedroomMissileBurstsOnDesk`, `bedroomMissileLosesLock`, `bedroomGhostStopsOnDesk`, `bedroomAcquireNeedsLineOfSight` |
| 13 | D-07: bots die to the fan on server time through `world.toEpoch` (02) | ✓ VERIFIED (coincidental-reliance) | `bedroomFanKillsOnTime`: death frame 119 at `epochAt 0`, 57 at `epochAt 1125`. Holds while the wall clock is not stepped during a room's life - see `coincidental_reliance_items` |
| 14 | Islands and single-player unchanged after the brain edits (02) | ✓ VERIFIED | as 9 |
| 15 | D-10: `routes.paths` through both main passages, flown node to node; the trickiest gaps carry no route (03) | ✓ VERIFIED | `routeCounts` (3 attack + 1 carry per team; `behindMonitor`, `chandelier`, `chairBase` unrouted); `bedroomRoutesFlownSolo` (all six routes: pickup and capture); `bedroomAttackersFlyRoutes` |
| 16 | D-23, D-11: one blade route per team with a gate and a hold; the open route above the fan (03) | ✓ VERIFIED | `fanGateGeometry`, `bedroomFanGateTimes` (16 of 16 passes at eight fan phases), `bedroomFanHold`; 128 seeds: 0.012 fan deaths a bot-minute |
| 17 | D-13 mechanism: every passage lists two exits; chasers of a human in a passage box drop the target and split to the exits (03) | ✓ VERIFIED | `bedroomExitSplit` (nearer chaser to the far exit, two different exits, target back once the human is out). The mechanism only - see 46 |
| 18 | D-03: equal attack-route counts; routed passages clear a bot; flood fill reaches every marked point (03) | ✓ VERIFIED | `routeCounts`, `passageClearance` (397 u and 191 u windows), `reachability` (513 380 cells from each start, nothing missing) |
| 19 | D-05: the flood fill goes under the bed and under the desk (03) | ✓ VERIFIED | `reachability`, `dataUnderGaps` (63 915 samples, none hard) |
| 20 | Hunters and defenders fly marked loops; roof and turn-back line from the arena (03) | ✓ VERIFIED | `bedroomLoopsCycle`; `arenaSoftInset` used by `arenaOutsideSoft` and `roles.mjs` |
| 21 | CTF-01, CTF-03: poles stand on `site.y`; a released flag rests on the surface under it; islands flags identical (03) | ✓ VERIFIED | `flags.mjs:155,163`; `bedroomPolesOnSurfaces`, `bedroomFlagFallFloor`, `islandsFlagsUnchanged` |
| 22 | `ctf-balance --map bedroom` plays whole headless matches; the islands run is byte-identical (03) | ✓ VERIFIED | my runs: 128 bedroom matches, exit 0; islands md5 unchanged |
| 23 | D-10's own measure: furniture deaths apart from the fan's, bounded at 0.5, aimed at 0.25 (03) | ✓ VERIFIED | my 128-seed run: `solidPerBotMinute` 0.043, `fanPerBotMinute` 0.012 |
| 24 | D-03: one fairness rule, `fairSplit`, reported as `total.fair` (03) | ✓ VERIFIED | my 128-seed run: 66 : 83, balance 0.114, `fair: true` |
| 25 | D-12: a flag settles only on marked spots reachable from the release height, slides within SLIDE_MAX, else goes home; never under furniture; bots reach it by the chain (04) | ✓ VERIFIED | `bedroomFlagLandsOnDesk`, `...SlidesToSpot`, `...HomeFromDeadCorner`, `...UnderDeskGoesHome` (1092 samples, 0 wrong), `...UnderBedGoesHome` (960, 0 wrong), `landingDrops`, `landingApproachReach`, `bedroomChaseApproach`, `bedroomLandedFlagsReached` (11 of 11 spots) |
| 26 | The landing rule is additive; the islands flags are identical (04) | ✓ VERIFIED | `arena.landings` branch only; `islandsFlagsUnchanged`; md5 |
| 27 | D-10, D-13, D-11, D-23 are each held by a headless check (04) | ✓ VERIFIED | the five behaviour checks PASS in my run. D-13's check holds the split, not the outcome (see 46 and the test audit) |
| 28 | The bedroom is gated in `tests/mp-sim.mjs` (`bedroomCaptureRate`), thresholds by one rule from this tree's run; the islands gate unchanged (04) | ✓ VERIFIED | my run: 1.38 a match, 14 of 16, wall 0, outside 0, 0.042; thresholds 1.0 / 12 / 0.06 (`tests/mp-sim.mjs:1682`); `ctfCaptureRate` 1.25, 8 of 12. Margins: see owner decision 4 |
| 29 | D-03: the 128-seed split is fair by exit status (04) | ✓ VERIFIED | my run, `fair: true` |
| 30 | Every tuning loop is bounded: at most three data retunes in plan 04 Task 3 (04) | ✓ VERIFIED | `4b8e758` changes `tests/mp-sim.mjs` only; `git log 4b8e758..HEAD` shows no later commit to `bedroom.js`, `roles.mjs`, `flags.mjs` or `roomSim.mjs` |
| 31 | D-14: `MODES.ctf.maps`, `cleanRules` whitelist, `rulesWire`, `LOBBY_RULES` names the bedroom (05) | ✓ VERIFIED | `mapRuleWhitelist` (31 hostile values to islands), `mapRuleWire`, `lobbyRules` |
| 32 | D-15: the rot string's ctf step has a fifth numeric field; older strings stay valid (05) | ✓ VERIFIED | `rotationMapField` |
| 33 | D-24: `DEFAULT_ROTATION` is unchanged, its ctf step plays the islands (05) | ✓ VERIFIED | `rotation.js` diff changes `STEP_FIELDS.ctf` only; probe: default rotation cleans to `-, islands, -` |
| 34 | `PROTOCOL_VERSION` 14; a v 13 client is turned away over a real socket (05) | ✓ VERIFIED | `protocolV13Rejected`: `protocol 13 ≠ server 14 — reload the page`; `protocolVersion14` |
| 35 | `arenaFor(modeRow, rules)`, `arenaWire`, `arenaHash`, `keepOutSites` empty for an authored arena (05) | ✓ VERIFIED | `arenaForRules`, `arenaWireShape` (347 bytes, 15 keys, no heavy data), `arenaHashStable` (40 edits, 40 hashes), `keepOutAuthored` |
| 36 | D-14: the server picks a ctf room's arena through `arenaOf`; the lobby is the bedroom and `GET /rooms` says so; no map or an unknown one is the islands (06) | ✓ VERIFIED | `arenaFor(` is called only at `server.mjs:1039`; `bedroomRoomReady`, `bedroomMapWhitelist`, `bedroomLobbyDefault` |
| 37 | D-15, D-24: a rotation's ctf step plays its named arena over an authored world while the manifest world stays; slots, teams and the cycle table survive (06) | ✓ VERIFIED | `bedroomRotationStep`, `bedroomRotationBack` (capture from poses ends the step, co-op step back on the manifest world) |
| 38 | A pure bedroom room is ready at creation, starts bots at once, never sends `WORLD_NEED`, ignores `WORLD_HASH`, is never reset (06) | ✓ VERIFIED | `bedroomRoomReady` (9 bots), `bedroomWorldHashIgnored`; guards at `server.mjs:825,1690` |
| 39 | D-04, D-05, D-06: an accepted pose inside a hard solid downs the pilot with `DOWN { solid: true }`; never the fan, never soft; the pose bounds use the arena's floor and ceiling (06) | ✓ VERIFIED (coincidental-reliance) | `bedroomPoseKills`; my socket probes: a 9.1 u step ending inside `desk.top` is `DOWN solid`, poses on `fan.hub` and `fan.rod` are accepted and not downed. The same probe crossed the slab in one 18.4 u hop - see `coincidental_reliance_items` and CR-01 below |
| 40 | CTF-01, CTF-02: a bedroom room's flags stand on the bed and the desk from creation and the lifecycle runs over them (06) | ✓ VERIFIED | `bedroomRoomReady` (flag y 218 / 350 in WELCOME), `bedroomRotationBack` (winner by score), tick probe (`phase: live`, both flags home) |
| 41 | MULTIPLAYER.md documents v14, the Map rule, the authored world and the constants (06) | ✓ VERIFIED | `protocol v14` x4, `What protocol v14 added or changed`, `ARENAS.bedroom`, `rules.map` x6, `LOBBY_RULES` x3, `SOLID_RECHECK_R`, `SLIDE_MAX`; the v13 table and the islands row still there |
| 42 | `sim-bench --map bedroom` measures a bedroom room; the islands run is unchanged (07) | ✓ VERIFIED | my runs: islands quick checksum `26c69655`, no `map` key; bedroom `"map":"bedroom"`, checksum `99d93e78` |
| 43 | The whole Phase 8 gate is green on one tree, both browser suites included (07) | ? UNCERTAIN | Green in my own runs: lint, check (145 modules), `test:sim` 112 PASS, `test:mp` 368 PASS (mp-server 234 `all passed`, mp-sim 134), islands md5, 128-seed fairness, aceTrace. **Not verified by anyone but plan 07's executor:** `test:browser` (78 / 78) and `test:mp-browser` (84 / 84), each reported once; `test:mp-browser` had scored 83 / 84 three times earlier the same day with a different failing check each time |
| 44 | CTF-01..04 and MATCH-05 keep holding on the islands and hold in the bedroom headlessly (07) | ✓ VERIFIED | every Phase 1-4 check of both MP suites passes in my run; islands md5; the bedroom gates |
| 45 | The owner is told prominently that master must not be pushed before 8.1, with the one-value revert (07) | ✓ VERIFIED | `08-07-SUMMARY.md` opens "Numbers for 8.1" and "Next Phase Readiness" with the HOLD; `STATE.md:333,340,353`; `MULTIPLAYER.md:298` |
| 46 | **D-13 outcome (08-CONTEXT.md, locked): "Hiding buys seconds, not safety"** | ✗ FAILED (partial) | Verifier probe on the real sim, flag engine and objective layer: **0 hits on a hiding human in 9 of 9 runs**, 2-11 hits in every matched open-air control. Table below |

**Score:** 44/46 truths verified (0 present, behavior-unverified)

#### Evidence for truth 46 (verifier probe, read-only, real modules)

A bedroom room built as `tests/mp-sim.mjs` `bedroomRoom` builds it (9 bots, real flag engine and objective layer, director ticking). One scripted Red human flies a 55-60 u circle that touches no solid at radius 3.

| Run (each on seeds 11, 12, 13) | Hits on the human | Damage | First hit | Seconds an enemy bot holds it as target |
|---|---|---|---|---|
| 120 s inside the `chandelier` box (open air, y 540) | 0 / 0 / 0 | 0 | never | 0.3 / 0.3 / 0.3 |
| 120 s on the same circle 70 u lower (y 470, outside the box) | 11 / 8 / 6 | 106 / 125 / 179 | 19.3 / 11.7 / 19.6 s | 98.7 / 94.2 / 71.0 |
| 120 s inside the `underDesk` box | 0 / 0 / 0 | 0 | never | 0 / 0 / 4.9 |
| 120 s on the same circle south of the desk | 2 / 6 / 4 | 70 / 210 / 140 | 26.1 / 26.0 / 17.2 s | 120 / 120 / 111.7 |

| Run (seeds 11, 12): the human carries the Blue flag for 300 s | Hits | Flag carried | Blue captures |
|---|---|---|---|
| inside the `chandelier` box | 0 / 0 | 100 % of the match | 0 |
| inside the `underDesk` box | 0 / 0 | 100 % of the match | 0 |
| same circle at y 470, outside any box | 9 / 11 (191 / 273 damage) | (the script applies no damage) | 0 |

Why: `exitFor()` makes a chaser of every bot whose target is the hider, and of every hunter within `CHASE_R` 900; `targets()` then leaves the hider out for as long as it stays in the box; the exit branch of `think()` runs before the hunt-the-carrier rules. A bot that acquires the hider later is cut at its next think (20 frames). D-13 names gaps "without a bot route"; the split is applied to all five passages. The plan's truth (17) was executed as written; the plan's mechanism does not deliver the decision's outcome.

### Locked decisions in this phase's scope

| Decision | Server / data side | Status |
|---|---|---|
| D-01 huge room, flags 25-30 s apart | 1300 u, 27.08 s | honoured |
| D-02 bed vs desk | Red (0, 115, -650), Blue (0, 247, 650) | honoured |
| D-03 bases tuned to match, checked by bot-vs-bot rates | equal distance, 3 attack routes each, 66 : 83 over 128 seeds (fair by the rule; Blue has led in every large sample) | honoured |
| D-04 the room is the arena's edge | shell hard, `caution 0`; a pose outside the shell is `wall` or `solid`; 0 wall deaths in 128 matches | honoured |
| D-05 every real gap flyable (engine, data, bots) | under-bed and under-desk free and reached by a bot-sized fill | honoured |
| D-06 hard crashes, soft forgives (bots) | checks 8, 11 | honoured |
| D-07 the fan turns, same angle everywhere | pure function of epoch ms; server offset latched per world | honoured, with a hardening note |
| D-08 furniture is cover for bot weapons | check 12 | honoured |
| D-10 bots fly marked routes and never crash into furniture on their own | routes flown; "never" is 0.043 furniture deaths a bot-minute, about two a match of ten bots | honoured as a bounded rate |
| D-11, D-23 bots time the fan; a blade route and the open route | checks 16 | honoured (both teams climb: owner decision 3) |
| D-12 a flag settles only in reachable spots | check 25 | honoured |
| **D-13 chasers cut a hiding human off; hiding buys seconds, not safety** | the split exists; the hider is permanently safe | **partial - gap** |
| D-14 Map is a whitelisted rule; the default ctf room uses the bedroom | checks 31, 36 | honoured (see WR-09 and the HOLD) |
| D-15 bedroom in ctf rooms and in a rotation's ctf step | checks 32, 37 | honoured |
| D-24 the default rotation keeps the islands | check 33 | honoured |

### Decision Coverage

`check.decision-coverage-verify`: **16 of 16 trackable CONTEXT.md decisions honoured by shipped artifacts** (`not_honored: []`, non-blocking gate). That gate is a substring heuristic over artifacts: it finds D-13 named in plans, summaries and code, and cannot see that the decision's outcome sentence does not hold at runtime (truth 46).

### Required Artifacts

`verify.artifacts` on all seven plans: 32 of 32 passed, exit 0 each. Levels 2 and 3 checked by reading and by the runs above.

| Artifact | Expected | Status | Details |
|---|---|---|---|
| `src/sim/solids.js` | engine, 9 exports | ✓ VERIFIED | 521 lines, no imports, used by `server/world.mjs`, `tests/solids.mjs`, `bedroom.js` |
| `src/sim/bedroom.js` | authored data | ✓ VERIFIED | 55 primitives, fan, flags, routes (8 paths), 5 passages, 11 landings; spread into `ARENAS.bedroom` |
| `src/net/arena.js` | bedroom row, `arenaFor(row, rules)`, `arenaWire`, `arenaHash`, `arenaSoftInset` | ✓ VERIFIED | read by `server.mjs` (`arenaOf`, WELCOME, MODE), `roles.mjs`, tests |
| `server/world.mjs` | `createAuthoredWorld` | ✓ VERIFIED | built by `worldOf` (`server.mjs:1045`) and `bedroomWorld()` |
| `server/sim/roomSim.mjs` | solid kill, `adapter.volume`, soft bounce, obstacles | ✓ VERIFIED | lines 359-385, 444, 477, 655 |
| `server/sim/combat.mjs` | `createCombat({ obstacles })` | ✓ VERIFIED | lines 117, 143-145, 206, 270 |
| `server/sim/flags.mjs` | `site.y`, fall floor, `SLIDE_MAX`, `nearestLanding`, `spotAt` | ✓ VERIFIED | lines 91-120, 152-163 |
| `server/sim/roles.mjs` | routes, passages, gate, exits, loops, approach chase | ✓ VERIFIED | substantive and wired; the exit split's outcome is the gap |
| `server/sim/botDirector.mjs` | `SPAWN_SOLID_R` | ✓ VERIFIED | line 86 |
| `server/server.mjs` | `arenaOf`, `worldOf`, authored room, pose re-check, wire | ✓ VERIFIED | lines 142, 380-401, 480-497, 825, 1039-1050, 1244, 1346 |
| `src/net/protocol.js`, `src/net/rotation.js` | v 14, `maps`, `LOBBY_RULES`, `map` field | ✓ VERIFIED | |
| `src/sim/ace.js`, `src/sim/aceMissile.js` | optional `world.volume`, `world.blocked`, `world.ceiling` | ✓ VERIFIED | every edit gated; golden trace exact |
| `tests/solids.mjs`, `tests/mp-sim.mjs`, `tests/mp-server.mjs`, `tests/ctf-balance.mjs`, `tests/sim-bench.mjs`, `tests/helpers/world.mjs` | checks and harness | ✓ VERIFIED | 25 + 39 + 7 new checks; `tests/solids.mjs` is in `npm run test:sim` |
| `MULTIPLAYER.md` | v14 documentation | ✓ VERIFIED | |

### Key Link Verification

`verify.key-links` on all seven plans: 21 of 21 verified, exit 0 each. Spot-confirmed by hand:

| From | To | Via | Status |
|---|---|---|---|
| `src/net/arena.js` | `src/sim/bedroom.js` | `bedroom: Object.freeze({ ...BEDROOM, authored: true, solid: true })` | WIRED |
| `server/world.mjs` | `src/sim/solids.js` | `createSolids(arena)` in `createAuthoredWorld` | WIRED |
| `server/sim/roomSim.mjs` | `src/sim/ace.js` | `adapter.volume` only when `world.solids` exists | WIRED |
| `server/sim/roomSim.mjs` | `server/sim/combat.mjs` | `obstacles: { blocks, ceiling }` | WIRED |
| `server/sim/flags.mjs` | `server/world.mjs` | `heightAt(x, z, y)`; the server's wrapper passes the third argument (`server.mjs:1244`) | WIRED |
| `server/sim/roles.mjs` | `src/sim/bedroom.js` | `routes.paths`, `passages`, `hunt.nodes`, `defend.nodes`, `landings` | WIRED |
| `server/server.mjs` | `src/net/arena.js` | `arenaOf` is the only caller of `arenaFor`; `arenaWire(arenaOf(room))` on WELCOME and MODE | WIRED |
| `server/server.mjs` | `server/world.mjs` | `worldOf` hands the authored world to the sim, the flags and `WELCOME.world` | WIRED (not to `UNIT_HIT` or `WELCOME.unitHp`: WR-03) |
| `server/server.mjs` | `src/net/protocol.js` | `LOBBY_RULES[mode]` in `join` and the list row | WIRED |
| `tests/ctf-balance.mjs`, `tests/sim-bench.mjs` | `tests/helpers/world.mjs` | `bedroomWorld()` | WIRED |

### Data-Flow Trace (Level 4)

Nothing is rendered in this phase; the trace is authored data to the wire.

| Stage | Variable | Source | Real data | Status |
|---|---|---|---|---|
| Room data | `ARENAS.bedroom` | `BEDROOM` literal in `src/sim/bedroom.js` | 55 primitives, hash `6ae6188f` | ✓ FLOWING |
| Server world | `room.world` / `worldOf(room)` | `createAuthoredWorld(arenaOf(room))` | tick probe: `worldAuthored: true`, `world: 'ready'` | ✓ FLOWING |
| Bots | `room.sim.bots` | `startSim` at creation over the authored world | tick probe: 9 bots, all moved more than 50 u in 5 s, none outside the shell, 313 sim frames | ✓ FLOWING |
| Flags | `room.flags` | `createFlags({ arena: arenaOf(room), heightAt: worldOf(room).heightAt })` | both home at y 218 / 350; a pickup over the real socket | ✓ FLOWING |
| Wire | `WELCOME.arena`, `MODE.arena`, `SNAP` | `arenaWire(arenaOf(room))` | 15-key descriptor with the hash; 107 SNAPs carrying 9 bots in 5 s | ✓ FLOWING |

### Behavioral Spot-Checks

All run by the verifier on `fed2758`, machine 87-89 % idle before each.

| Behavior | Command | Result | Status |
|---|---|---|---|
| Lint | `npm run lint` | exit 0 | ✓ PASS |
| Modules and preload list | `npm run check` | 145 modules, 0 problems; preload 113, 0 problems | ✓ PASS |
| Headless sim suite | `npm run test:sim` | exit 0, 112 PASS, 0 FAIL | ✓ PASS |
| Multiplayer headless suite (once) | `npm run test:mp` | exit 0, 368 PASS, 0 FAIL, mp-server `all passed`, 69.5 s | ✓ PASS |
| Islands regression | `node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json \| md5` | `ab2bf8692043c9727a8da49a368eb828` | ✓ PASS |
| Bedroom, 128 seeds | `node tests/ctf-balance.mjs --map bedroom --seeds 1..128 --seconds 300 --json` | 1.16 a match, 100 / 128, wall 0, outside 0, furniture 0.043, fan 0.012, 66 : 83, `fair: true` | ✓ PASS |
| Golden single-player trace | `node tests/browser-probes.mjs aceTrace spNoMp` | `PASS aceTrace` 181 / 181 / 181, `PASS spNoMp` | ✓ PASS |
| Bench | `node tests/sim-bench.mjs --quick --json` and `--map bedroom` | checksums `26c69655` and `99d93e78` | ✓ PASS |
| The server's own tick plays the lobby | verifier probe, ephemeral in-process server | bedroom, ready, 9 bots flying, `phase: live`, 0 `WORLD_NEED` | ✓ PASS |
| Pose inside the desk slab | verifier socket probe | `DOWN { solid: true, by: null }` | ✓ PASS |
| Pose hop across the desk slab (CR-01) | verifier socket probe | accepted, no DOWN, no CORRECT, Blue flag picked up | ✗ the control is bypassed |
| A human stays in a passage box (D-13) | verifier sim probe | 0 hits in 9 of 9 runs | ✗ FAIL - the gap |
| Long browser suites | `npm run test:browser`, `npm run test:mp-browser` | not run (excluded by the orchestrator) | ? SKIP |

### Probe Execution

No `scripts/*/tests/probe-*.sh` exists and no plan or summary declares one. The plans name the browser probe `tests/browser-probes.mjs aceTrace`; it was run by the verifier and passed (row above).

### Requirements Coverage

No requirement ID is mapped to Phase 8 in REQUIREMENTS.md (ROADMAP: TBD) and none is orphaned (`grep "Phase 8" .planning/REQUIREMENTS.md`: no row). The five IDs the plans declare are Phase 4 requirements this phase must keep holding.

| Requirement | Source plans | Description | Status | Evidence |
|---|---|---|---|---|
| CTF-01 | 01, 03, 04, 06, 07 | server-owned flags, pick up and score | ✓ SATISFIED (kept) | Phase 4 flag checks pass; islands md5; pickup and capture over the bedroom (`bedroomRotationBack`, `bedroomRoutesFlownSolo`) |
| CTF-02 | 06, 07 | 3 captures or 10 minutes, stalemate rule | ✓ SATISFIED (kept) | lifecycle code untouched for the islands; `bedroomRotationBack` ends a bedroom step by score |
| CTF-03 | 03, 04, 07 | a downed carrier drops the flag, it falls, can be caught, returns | ✓ SATISFIED (kept) | `islandsFlagsUnchanged`; the five bedroom landing checks; 128 seeds: 750 drops, 74 catches, 632 returns by touch |
| CTF-04 | 01-04, 07 | bots play the flag simply | ✓ SATISFIED (kept) | `ctfCaptureRate` unchanged; `bedroomCaptureRate` |
| MATCH-05 | 05, 06, 07 | rotation keeps slot, team and stats | ✓ SATISFIED (kept) | `bedroomRotationStep` / `Back`: slots `0,1`, teams `0,1`, both cycle rows across the switch into and out of the bedroom |

### Anti-Patterns and Review Findings

Debt markers (`TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, placeholder text) in the 23 changed files: none, on any line. Disabled tests: none. Stubs: none.

Every finding of `08-REVIEW.md`, classified against the must-haves and locked decisions. "Reproduced" means by a verifier probe in this pass.

| Finding | Where | Reproduced | Severity here | Why |
|---|---|---|---|---|
| WR-01 a hiding human is permanently safe | `server/sim/roles.mjs:458-476, 713, 760-763` | yes | **BLOCKER** | contradicts locked decision D-13 in this phase's scope; truth 46; in `gaps` |
| CR-01 the solid re-check tests one point per report | `server/server.mjs:493-497` | yes, over a socket | WARNING | truth 39 holds as written (an accepted pose inside a hard solid is a kill). The hop needs a modified client, and crashes are client-authoritative on the islands too, so no must-have fails; but threat T-08-14 ("mitigate") is not mitigated for tampering and furniture stops being an obstacle or cover for such a client. Must be closed before a human can play the map - owner decision A |
| WR-02 soft solids are not enforced for humans | `server/server.mjs:493-497` | yes (`[0, 111, -650]` is soft, in the Red pickup cylinder, unseen and unhittable) | WARNING | by design in plan 06; needs a client without its own push-out; same class as CR-01 |
| WR-03 `UNIT_HIT` and `WELCOME.unitHp` read `room.world` | `server/server.mjs:425, 868, 875, 884` | by reading | WARNING | in a rotation's bedroom step the islands' units can be damaged and pay XP; in a pure bedroom room the damage log (up to 2000 ids) is never drained. Two lines to fix |
| WR-04 `enterPath` keeps a stale `nearTo` / `near` | `server/sim/roles.mjs:319-330` | not reproduced by me (the review did) | WARNING | a rejoined route can skip one node; furniture deaths stay at 0.043 a bot-minute |
| WR-05 `hit()` / `floorAt()` throw on a non-finite x or z | `src/sim/solids.js:391-392` | yes (`TypeError`; `segment(NaN)` returns 0) | WARNING | no current caller passes NaN; the tick has no guard; the engine goes to the client in 8.1 |
| WR-06 the fan's epoch offset is latched once per world | `server/world.mjs:254, 296` | by reading | advisory | `coincidental_reliance_items`; fix before 8.1 draws the blades |
| WR-07 `bedroomPoseKills`' fan assertion is mostly vacuous | `tests/mp-server.mjs:1971-1977` | yes: `[0, 660, 95]` is on a blade 10.7 % of a period | WARNING | the clause it means to test holds: my probe at `fan.hub` and `fan.rod` (hard at every time) is accepted and not downed. The test should use those poses |
| WR-08 `bedroomCaptureRate` thresholds are fitted to the seeds they gate | `tests/mp-sim.mjs:1663-1687` | by the recorded block table | WARNING | owner decision 4 |
| WR-09 the `ctf:lobby` plays an arena no page can draw | `src/net/protocol.js` `LOBBY_RULES` | tick probe confirms the lobby is the bedroom | WARNING | D-14 as decided, guarded by the HOLD only - owner decision B |
| IN-01 .. IN-07 | see review | IN-02 confirmed (fan blades 6 u thick against `MIN_HARD_THICKNESS` 8) | INFO | no must-have touched. IN-05 (`encodeRotation` drops a map given by name) is a trap for 8.1's rotation builder |

### Test Quality Audit

| Test file | Linked to | Active | Skipped | Circular | Assertion level | Verdict |
|---|---|---|---|---|---|---|
| `tests/solids.mjs` (25) | D-01..D-07, D-10, D-12 data and engine | 25 | 0 | no: brute-force and an independent distance function as oracles | value, behavioural | sound |
| `tests/mp-sim.mjs` (39 new) | D-06..D-15, CTF-01/03/04 | 39 | 0 | partly: `bedroomCaptureRate` thresholds come from the run they gate; an independent floor (0.5 / 8 / 0.5) was set before measuring and is met | behavioural | sound, two notes below |
| `tests/mp-server.mjs` (7 new, 1 renamed) | D-04, D-14, D-15, MATCH-05 | 8 | 0 | no | behavioural, over real sockets | sound, one note below |
| `tests/ctf-balance.mjs` islands md5 | regression | - | - | by intent: a consistency hash, not a correctness proof | value | as designed |

**Disabled tests on requirements:** 0.
**Circular patterns:** 1 partial (`bedroomCaptureRate`, WARNING).
**Insufficient assertions:** 2 (WARNING): `bedroomExitSplit` asserts the mechanism that defeats D-13 and nothing about its outcome; `bedroomPoseKills`' fan clause passes about nine times in ten without exercising the exemption.
Also noted: `bedroomLandedFlagsReached` allows up to 60 s to reach a landed flag and one spot (`floor.east.south`) takes 41.6 s, longer than the 30 s return timer; D-12 lets such a flag go home, so no truth fails.

### Human Verification Required

Status is `gaps_found`, so these do not set the status; they are what the owner or the orchestrator still has to do or decide.

#### 1. The two browser suites on the final tree

**Test:** `BROWSER_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:browser`, then `npm run test:mp-browser`, one at a time, nothing else running (about 9 and 23 minutes).
**Expected:** exit 0, 78 PASS and 84 PASS, `all passed`.
**Why human:** truth 43. Only plan 07's executor ran them (once each); this pass was told not to. Phase 8 changed `src/net/protocol.js`, `src/net/arena.js` and `src/net/rotation.js`, which the multiplayer page loads, and the earlier runs of the day scored 83 / 84 three times with a different check failing each time.

#### Owner decisions made during execution without an owner decision

None of these is settled. Each is the tree's current state until the owner says so.

1. **The under-desk space is a tunnel.** `desk.leftPanel` hangs from the slab at y 40 on two feet (`src/sim/bedroom.js:67-69`), a 199 x 90 u opening. Orchestrator's default; the owner was asked and had not answered. Reverting is the panel's y back to the floor, `underDesk` to `routed: false`, and another passage route for Red.
2. **`attack.commitR` is 1500 in the bedroom** (`bedroom.js:212`): an attacker on its way to a flag that is home fights nobody, a human who engages it included. It doubled the capture rate on development seeds (0.63 to 1.23).
3. **Both teams climb through the fan**; the plan had one team dive.
4. **The `bedroomCaptureRate` thresholds (1.0 a match, 12 of 16, 0.06) sit at the map's own average.** Two of the eight 16-seed blocks of the 128-seed run fall under them (0.81 / 10 and 0.69 / 8). A change that only reshuffles the bots' draws can trip the gate, and the documented answer ("measure again, apply the rule again") absorbs a real regression the same way. Options: keep the rule, widen its margins, or gate on 128 seeds (55 s).
5. **Two waits in `tests/mp-browser.mjs` were lengthened** (`a79002d`, Phase 4 rotation checks). I read the diff: one new wait and one from 3 s to 20 s, no assertion changed; a third line adds `map: 'islands'` to an expected rules object, which protocol 14 requires.

#### Decisions this verification adds

- **A. CR-01, the furniture hop.** Reproduced over a real socket at the normal report rate. Not a failed must-have, but it should not survive into a build a human can play. Fix it with the D-13 gap closure (the owning file is `server/server.mjs`, Phase 8 code) or carry it explicitly into 8.1 with the client's own collision. The project's security gate blocks on `high`; T-08-14 is rated `medium`, so nothing automatic will stop it.
- **B. WR-09, the lobby default.** D-14 says the always-open ctf room uses the bedroom, and it does. Until 8.1 ships that room is unplayable from any page (the islands are drawn, invisible furniture downs honest pilots, the client's ceiling of 150 is under the Blue flag at 247), and the only guard is the HOLD on pushing `master`, which also holds back every unrelated change. Keep the HOLD, or set `LOBBY_RULES.ctf.map` to `'islands'` until 8.1 (three checks' expected values move with it).
- **C. Fairness trend.** Blue (the desk side) has led in every large sample: 134 : 150, 68 : 84, 66 : 83. Each is fair by `fairSplit`; nobody has looked for a cause.
- **D. Underneath this phase,** Phase 4's own human UAT (12 checks) is still pending.

### Gaps Summary

One gap, one root cause, one file.

**D-13 is half built.** The decision has two sentences. The first - chasers split and fly round to a passage's exits - is implemented, deterministic and tested. The second - "Hiding buys seconds, not safety" - is the opposite of what the code does: the same lines that send the chasers to the exits also take the hider off their target lists, for every bot that ever targets it, for as long as it stays in the box. Because the boxes are large enough to circle in and one of them is open air, a human can sit in one indefinitely; with the enemy flag in hand that decides the match, since the enemy cannot score while its flag is away and the stalemate artillery only fires when both flags are carried. The plan specified exactly this mechanism and the executor built it faithfully; the miss is between the decision and the plan, and the committed check (`bedroomExitSplit`) asserts the mechanism rather than the outcome.

The fix is local to `targets()`, `exitFor()` and the order of two branches in `think()` in `server/sim/roles.mjs`, plus a check that fails today. Bots-only matches contain no humans, so the islands md5 and both capture-rate lines should not move; that is the regression test for the closure.

Recommended to ride along in the same closure, because they are small, confirmed, and in the same server files, though none is a failed must-have: CR-01 (sweep the chord in `acceptState`), WR-03 (`worldOf` in `UNIT_HIT` and `WELCOME`), WR-05 (a total engine on non-finite input), WR-07 (the fan pose in `bedroomPoseKills`), WR-04 (reset `nearTo` / `near` in `enterPath`). WR-06 and IN-05 belong at the start of 8.1 at the latest.

Nothing here is deferred to a later phase by the roadmap: Phase 8.1's goal is the browser (the page's world swap, the player's own collision, HUD, the Create-room field) and Phase 8.2's is the looks; neither names bot behaviour toward a hiding human.

---

_Verified: 2026-10-11T21:51:11Z_
_Verifier: Claude (gsd-verifier)_
