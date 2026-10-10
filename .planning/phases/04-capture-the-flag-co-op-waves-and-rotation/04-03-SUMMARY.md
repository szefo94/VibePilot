---
phase: 04-capture-the-flag-co-op-waves-and-rotation
plan: 03
subsystem: multiplayer
tags: [ctf, arena-bounds, server-authority, stalemate, artillery, flag-engine, bot-brain, protocol-v13, three.js, hud]

# Dependency graph
requires:
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "plan 01 — the arena table (ARENAS.islands: bounds 800 × 1000, caution 150, zoneOf, arenaRespawn, arenaSpawn), the flag engine, dropFlag on every death path, WELCOME.arena; plan 02 — the engine's own clock (`now`), the falling state, release(f) as the one way a flag leaves its carrier, the outside-the-safe-area return, _ctfApply"
  - phase: 01-server-run-bots-in-tdm
    provides: "RoomSim / BotDirector over the shared ace brain (src/sim/ace.js) and its world adapter contract with optional members; the golden aceTrace; the sim-bench checksums"
provides:
  - "server: an accepted pose past the arena's hard bounds downs the pilot (DOWN wall: true, nobody's kill, no point); downPlayer(c, m, collision, extra)"
  - "src/sim/ace.js: optional world.arena { outsideSoft(p), inward(p, out) } in applySafety — absent in single-player and TDM"
  - "server/sim/roomSim.mjs: createRoomSim({ arena }), adapter.arena, a bot past the wall crashes, bot.spec kept on the record and read by makeAce (rally / waypoint / patrol / farms / quiet) at spawn, respawn and restart"
  - "server/sim/botDirector.mjs: createBotDirector(sim, rng, { teamSize, arena }) — arena spawns, arena bots (rally false, hunt patrol, no farming)"
  - "src/net/arena.js: arenaOutsideSoft, arenaInward, arenaPatrol, arenaWaypoint"
  - "server/sim/flags.mjs: STALEMATE_MS, FLAK_PERIOD_MS, FLAK_DAMAGE, 'flak' events { team, key, dmg, n }, snapshot().stalemate { since, next }, _debugNow(ms)"
  - "server: shell() — FLAG flak to the room, BOT_FIRE w 'flak' from 'ARTILLERY' to a human carrier, HP off a bot carrier, c.flak per life and the forced DOWN flak: true"
  - "protocol docs: BOT_FIRE flak, FLAG flak / stalemate, DOWN wall / flak"
  - "src/mp/ctf.js: the hologram wall, #ctf-caution (TURN BACK countdown, OUT OF BOUNDS, the artillery countdown), flak bursts; debug wallBuilt, wall, caution, cautionOut, wallHits, bursts, stalemate, shelled"
affects: [04-04, 04-08, 04-09, 04-10, 04-11, 08-bedroom-ctf-map]

# Actuals (#2632) — estimateTokens scale: chars/4 over the realized diff (git diff 234bf52..27df5a4 outside .planning, changed lines only: 85188 chars)
actuals:
  tokens: 21297
  tasks: 3
  commits: 3
plan_head_before: 234bf528d066125fc31a7b520debfc3054eb737c
plan_head_after: 27df5a41e9a6c0bdae2475f4a594459b7da9ea63

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A server-originated death: downPlayer's fourth argument is the server's own reason (wall, flak), merged into DOWN; with it nobody is credited — no relayed hit, no bot's last hit, no client hint"
    - "A bot's kind lives on its record (bot.spec) and every brain it gets is built from it, so a respawn or a fresh match cannot turn it into another kind of pilot"
    - "A schedule in the pure engine, delivery in server.mjs: flags.mjs only says who is shelled, when and how hard ('flak' events); the server sends the damage and keeps the per-life total"
    - "Damage the server sends to a player is added up on the server and enforced by a forced DOWN: the client's reported HP is never the evidence"
    - "Browser checks time a page's death where it is decided (the server's record, the playerDown hook), not by the frame after it"

key-files:
  created: []
  modified:
    - src/net/arena.js
    - src/sim/ace.js
    - server/sim/roomSim.mjs
    - server/sim/botDirector.mjs
    - server/sim/flags.mjs
    - server/server.mjs
    - src/net/protocol.js
    - src/mp/ctf.js
    - src/mp/bots.js
    - src/mp/mp.css
    - tests/mp-sim.mjs
    - tests/mp-server.mjs
    - tests/mp-browser.mjs

key-decisions:
  - "04-03: a pose the server accepted that lies past the arena's hard bounds (zoneOf 'out') downs the pilot at once: DOWN wall: true, nobody credited (downPlayer's `extra` drops a relayed hit, a bot's last hit and every hint), no point; a carrier's flag is released as for any death, which out there means home at once"
  - "04-03: the brain's one change is an optional world.arena in applySafety — past the soft line (half-way into the caution band) the heading bends back to the arena's centre with the map-edge weight 0.6; a bot whose step ends past the bounds is downed by roomSim as a crash; spWorld and TDM rooms never set it (aceTrace exact, checksums 8064f2ec / 48496a95)"
  - "04-03: makeAce builds every brain from bot.spec: `rally: false` is an arena bot in any room — no flagWaypoint draw (three rng draws fewer), no rally, no first waypoint — at spawn, respawn and restart; the director gives arena bots the hunters' patrol and farms false, and never spawns one past the wall"
  - "04-03: the stalemate runs on the flag engine's clock: both flags carried for 60 s, then one burst on each carrier every 3 s doing 8, 12, 16 … 40 and 40 from then on; any flag leaving its carrier (release or home) ends it at once and the next one counts a fresh minute; at most one burst a step"
  - "04-03: artillery is delivered by server.mjs shell(): FLAG { flak: [{ key, p, n }] } to the room (no ev), then BOT_FIRE { w: 'flak', bot: 'ARTILLERY', team: null } to a human carrier and HP off a bot carrier; the flak sent to a pilot is added up per life (c.flak, reset in placeAtSpawn) and at its max HP the server sends DOWN flak: true — with 100 HP that is the sixth burst (108), not the fifth"
  - "04-03: on the page the wall is a lattice-textured red hologram on the bounds from WELCOME.arena; one warning line (#ctf-caution) with the priority OUT OF BOUNDS > TURN BACK — n s > the artillery countdown; a carrier is warned from 10 s before the first burst; flak bursts are createExplosion 0.3 with three 0.14 puffs"

patterns-established:
  - "Arena-mode options default to null and are read once from arenaFor(MODES[room.mode]) at the three server sites (acceptState, startSim for the sim and for the director): the rotation sweep to modeOf(room) covers them"
  - "Tests that need a minute of stalemate jump the engine's clock with room.flags._debugNow(ms); a carrier that must survive a burst the other does not reports the level cap's max HP (110)"

requirements-completed: [CTF-02]

coverage:
  - id: D1
    description: "The wall for players: an accepted pose past the arena's hard bounds is the pilot's death on the server's word (DOWN wall: true, no credit even with a relayed hit on record, no point); the caution band and the bound itself are inside; a report that jumps there is refused like any other; a carrier's flag goes home at once"
    requirement: CTF-02
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#boundaryKills, boundaryDropsFlag"
        status: pass
    human_judgment: false
  - id: D2
    description: "The wall for bots: arena bots spawn inside their team's respawn disk, patrol inside the arena, turn back half-way into the caution band (no wall death in the checked 60 s; 0 in 16 seeds × 5 min measured), go down past the bounds as a crash, and never rally to the TDM pole — after a spawn, a respawn or a fresh match"
    requirement: CTF-02
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#arenaHelpers, arenaKeepsBots, arenaBotCrashesPastWall, arenaBotsNoPoleRally"
        status: pass
    human_judgment: false
  - id: D3
    description: "Single-player and TDM are bit-exact: the brain's arena branch is guarded, a TDM room's world has no arena, its bots fly where they flew (recorded poses), the golden aceTrace is exact and its fixture untouched"
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#tdmDrawsUnchanged"
        status: pass
      - kind: other
        ref: "node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json → 8064f2ec; --team-size 8 → 48496a95"
        status: pass
      - kind: e2e
        ref: "npm run test:browser (78 probes, incl. aceTrace, spNoMp, startup)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The stalemate schedule in the flag engine: 60 s of both flags carried, then a burst on each carrier every 3 s (8, 12, 16 … 40, 40 …); it stands still with the match clock; a flag leaving its carrier ends it and the next stalemate needs a fresh minute; no flag is sent home for it"
    requirement: CTF-02
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#flagsStalemateClock, flagsStalematePauses, flagsNoVoluntaryDrop"
        status: pass
    human_judgment: false
  - id: D5
    description: "Artillery on the wire: both carriers get BOT_FIRE w 'flak' from 'ARTILLERY' (8, then 12), the room gets FLAG flak with where to draw; a carrier that goes on reporting full HP is downed by the server at its max HP (DOWN flak: true, its flag falls, the other carrier is shelled no more, the score does not move); a bot carrier loses the HP in the sim and goes down from it"
    requirement: CTF-02
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#stalemateArtillery, artilleryForcesDown, artilleryHitsBotCarrier"
        status: pass
    human_judgment: false
  - id: D6
    description: "The arena on the page: the wall is built on the bounds the server sent and pulses; in the caution band heading for the wall the line reads TURN BACK with the seconds to it (checked against the plane's own position, heading and speed); past the wall the server downs the plane within 2 s and the line reads OUT OF BOUNDS until the respawn"
    requirement: CTF-02
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#ctfCautionHud"
        status: pass
    human_judgment: false
  - id: D7
    description: "The artillery on the page: a FLAG flak draws one burst per shelled carrier (two at most, malformed entries skipped); a carrier sees 'ARTILLERY — bring the flag home · next burst in n s', from ten seconds before the first burst; nothing is shown without a stalemate"
    requirement: CTF-02
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#ctfFlakDrawn"
        status: pass
    human_judgment: false
  - id: D8
    description: "How it plays: do the wall and the caution band feel fair at full speed, and does the artillery's pacing read as pressure rather than punishment (the plan's two-session human check)"
    requirement: CTF-02
    verification: []
    human_judgment: true
    rationale: "A feel judgment no test asserts; planned for the Phase 4 playtest (human_verify_mode end-of-phase). Screenshots of the wall, the warning line and a burst were looked at during execution, at one speed and one time of day only"
  - id: D9
    description: "A bot carrier under artillery runs the shortest route home (the first half of the plan's third truth, D-16)"
    verification: []
    human_judgment: true
    rationale: "Not built by this plan: no task of it gives a bot a route, and bots have no roles until plan 04, whose own truths name this behaviour (setStalemate). What this plan delivers and tests is the other half — a bot carrier takes the flak off its HP and goes down at 0. Until plan 04 a bot carrier flies its hunters' patrol in the middle"

# Metrics
duration: 1h 31m
completed: 2026-10-10
status: complete
---

# Phase 4 Plan 03: The arena and the stalemate Summary

**The CTF arena is now bounded on the server's word — an accepted pose past ±800 × ±1000 is instant death for players, and bots turn back before a wall they also die at — with a pulsing red hologram wall and a TURN BACK countdown on the page; and a both-flags-taken stalemate is broken after 60 s by server artillery on both carriers (8 → 40 every 3 s), with a forced DOWN for a client that ignores it.**

## Performance

- **Duration:** 1h 31m
- **Started:** 2026-10-10T19:40:20Z
- **Completed:** 2026-10-10T21:12:00Z
- **Tasks:** 3 of 3
- **Files modified:** 13

## Accomplishments

- A pilot whose accepted pose lies past the arena's hard bounds is downed by the server at once: DOWN `wall: true`, nobody's kill, no point. Only an accepted pose is ever tested, so a made-up jump decides nothing.
- The server's bots live inside the arena: they spawn behind their own flag, patrol the middle, bend their heading back half-way into the caution band through one optional hook in the shared brain, and go down past the wall like anyone else. None rallies to the TDM centre pole any more, after a respawn or a fresh match either.
- Single-player and TDM are untouched: the golden aceTrace is exact, both sim-bench checksums are unchanged, and a recorded TDM pose fixture now guards it in the test suite.
- The flag engine keeps a stalemate clock on its own clock; the server delivers the artillery — the first damage it originates itself — and adds up what it has sent each carrier, so a client that ignores the damage is downed at its max HP anyway.
- On the page: a red lattice wall on the bounds the server sent, one warning line (TURN BACK with the seconds to the wall, OUT OF BOUNDS, the artillery's countdown for a carrier), and a burst drawn around each shelled plane.

## Task Commits

1. **Task 1: the hard boundary — server death past the wall for humans and bots, the brain's arena hook, arena spawns** — `88cae28` (feat)
2. **Task 2: stalemate artillery — the engine's schedule, delivery, the forced DOWN** — `8f83fec` (feat)
3. **Task 3: the client's arena — hologram wall, caution countdown, flak bursts, the artillery warning** — `27df5a4` (feat)

`workflow.tdd_mode` is false, so each task is one commit. The checks were written before the code they test where that could be shown: the two wall checks of mp-server failed against the unchanged server (2 FAIL), and the sim suite could not load without the engine's stalemate exports. Task 1's sim checks were written together with the sim changes.

## Files Created/Modified

- `src/net/arena.js` — `arenaOutsideSoft`, `arenaInward`, `arenaPatrol`, `arenaWaypoint`
- `src/sim/ace.js` — one guarded line in `applySafety`; `arena?` in the world contract's header
- `server/sim/roomSim.mjs` — `arena` option, `adapter.arena`, the wall crash in `step()`, `bot.spec`, `makeAce` reading the spec
- `server/sim/botDirector.mjs` — `arena` option: `arenaRespawn` draws, rings from the arena's respawn radius and never past the wall, the arena bot's spec
- `server/sim/flags.mjs` — the stalemate clock, `'flak'` events, `snapshot().stalemate`, `_debugNow`
- `server/server.mjs` — the zone test in `acceptState`, `downPlayer`'s `extra`, the arena passed to the sim and the director, `shell()`, `c.flak`
- `src/net/protocol.js` — documentation only: BOT_FIRE flak, FLAG `flak` / `stalemate`, DOWN `wall` / `flak`, the ctf mode note
- `src/mp/ctf.js` — the wall, the warning line, flak bursts, the stalemate in `apply()`, new debug fields
- `src/mp/bots.js` — BOT_FIRE `w: 'flak'` names no bot
- `src/mp/mp.css` — `#ctf-caution`
- `tests/mp-sim.mjs`, `tests/mp-server.mjs`, `tests/mp-browser.mjs` — the checks under Verification

## Verification

| Command | Result |
|---------|--------|
| `npm run lint` | pass (before every commit and on the final HEAD) |
| `npm run check` | pass — 139 modules, preload list 113 modules |
| `npm run test:mp`, Task 1 | pass — 251 PASS, 0 FAIL |
| `npm run test:mp`, Task 2 and final HEAD | pass — 256 PASS, 0 FAIL (mp-server alone twice more: 191 PASS each) |
| `npm run test:sim`, final HEAD | pass |
| `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` | `"checksum":"8064f2ec"`; with `--team-size 8` `"checksum":"48496a95"` — before the first edit, after Task 1 and on the final HEAD |
| `npm run test:browser -- aceTrace spNoMp`, Task 1 | pass — 2 PASS |
| `npm run test:browser` (full), final code | pass — 78 PASS, 0 FAIL (aceTrace exact, spNoMp, startup among them); `tests/fixtures/` untouched |
| `npm run test:mp-browser`, Task 1's tree | pass — 63 PASS, 0 FAIL |
| `npm run test:mp-browser`, Task 2's tree | pass — 63 PASS, 0 FAIL |
| `npm run test:mp-browser`, Task 3, run 1 | 64 PASS, **1 FAIL** (`ctfCautionHud`, the new check itself — see Issues Encountered) |
| `npm run test:mp-browser`, Task 3, run 2 (the check reworked) | pass — 65 PASS, 0 FAIL |
| `npm run test:mp-browser`, Task 3, run 3 (the committed tree) | pass — 65 PASS, 0 FAIL |

`pickerCountsPlayersAndBots` (the known PvP race) passed in all five full runs of this plan.

Acceptance criteria of all three tasks were re-run as greps on the final HEAD and hold (`world.arena` in ace.js 2, `if (world.arena` 1, `adapter.arena` 1, `spec.rally === false` 1, `rally = true` in roomSim.mjs 0, `rally: false` and `arenaRespawn` in botDirector.mjs 1 and 3, `wall: true` in server.mjs 3, `STALEMATE_MS` 6, `type: 'flak'` 2, `'ARTILLERY'` 2, `flak: true` 4, `w: 'flak'` in protocol.js 1, `ctf-caution` / `TURN BACK` / `ARTILLERY` in ctf.js 3 / 2 / 4, `#ctf-caution` in mp.css 6).

New checks: mp-sim `arenaHelpers`, `arenaKeepsBots`, `arenaBotCrashesPastWall`, `arenaBotsNoPoleRally`, `tdmDrawsUnchanged`, `flagsStalemateClock`, `flagsStalematePauses`; mp-server `boundaryKills`, `boundaryDropsFlag`, `stalemateArtillery`, `artilleryForcesDown`, `artilleryHitsBotCarrier`; mp-browser `ctfFlakDrawn`, `ctfCautionHud`.

A look at the result: eight screenshots of a live CTF page (a throwaway script outside the repo) — the wall from mid-map, from 100 and from 27 units, the warning line in its three forms, a burst on the page's own plane.

What the tests do not cover:

- **A page that is not invulnerable dying at the wall by itself.** Every page of the browser suite flies with `?invulnerable`, so the page's own `damagePlayer` there does nothing; the check counts that the page made the call once (`wallHits`) and that the server's DOWN ends the flight.
- **A whole stalemate in one browser run.** `ctfFlakDrawn` hands the page FLAG messages through the server's own handler; the server's side of them is checked in mp-server. No browser check holds two flags for a minute.
- **Bots at the wall with humans in the room.** `arenaKeepsBots` is bots only; a bot chasing a player along the wall was not measured.
- **The plan's human check** (the wall and the caution band at full speed, the artillery's pacing) — coverage D8.

## Decisions Made

- **No credit at all for a wall or artillery death.** The plan says the death is "skipped for the kill record"; `extra` therefore also drops a relayed PvP hit and a bot's last hit, not only the client's hints. `boundaryKills` pins it with Blue's hit on record.
- **The stalemate ends in `release()` and `toHome()`**, not only by the end-of-step test, so a flag dropped and caught again within one step starts a fresh minute.
- **The room is told before the carriers are hurt.** `shell()` sends FLAG flak (both flags still carried in its snapshot) and then the damage; a flak FLAG has no `ev`.
- **Arena rings.** The director's fallback rings are the arena's respawn radius + 100, + 180, + 260, and a ring point past the wall is never taken.
- **`arenaPatrol` returns plain `{ x, z }` centres** copied from the table (a brain can never write into it); the attackers' radius is two thirds of the pickup radius (30), read from the table.
- **The wall is a lattice.** See deviation 5.
- **A carrier is warned before the first burst**, in its last ten seconds, with the same line as between bursts. See "Other differences".
- **The warning line sits above the first-flight hint** (z-index 140 over 130): both stand at the top centre in a new pilot's first seconds, and the warning must win.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The forced DOWN comes with the sixth burst, not the fifth**
- **Found during:** Task 2 (writing `artilleryForcesDown`)
- **Issue:** the plan expects the cumulative flak to reach 100 "after the 5th burst"; 8 + 12 + 16 + 20 + 24 is 80.
- **Fix:** nothing in the rule changed (cumulative ≥ max HP); the check asserts 80 and still flying after five, 108 and down after six.
- **Files modified:** tests/mp-server.mjs
- **Committed in:** 8f83fec

**2. [Rule 1 - Bug] `addBot` did pass `rally` to `makeAce`: test-only specs change kind**
- **Found during:** Task 1
- **Issue:** the plan states that today's three callers pass `p / q / level / maxHp / xp` only. `addBot` passed the whole spec, and twelve existing sim checks add bots with `rally: false` in rooms without an arena. Under the plan's rule (`spec.rally === false` is an arena bot) those bots no longer draw a pole waypoint (they used to draw one and not rally to it) and keep `rally: false` across a respawn (they used to rally after one).
- **Fix:** the plan's rule as written — one meaning for `rally: false` in every room. All twelve checks pass unchanged; the TDM director never sets the key, so real TDM rooms draw what they did (tdmDrawsUnchanged, both checksums).
- **Files modified:** server/sim/roomSim.mjs
- **Committed in:** 88cae28

**3. [Rule 2 - Missing critical] A fallback spawn ring could put a bot past the wall**
- **Found during:** Task 1
- **Issue:** the plan scales the director's fallback rings to the arena's respawn radius; the first ring (300) around a start at z ∓770 reaches |z| 1070 — past the bound of 1000, where the bot would be downed in its first step.
- **Fix:** in an arena room a spawn point past the wall is never "clear" (`inside()` in `clearOf`).
- **Files modified:** server/sim/botDirector.mjs
- **Verification:** `arenaKeepsBots` (no respawn past the wall in 60 s of fighting)
- **Committed in:** 88cae28

**4. [Rule 2 - CLAUDE.md quality gate] `tests/mp-browser.mjs` changed in Task 1's commit**
- **Found during:** Task 1
- **Issue:** `ctfBasesHoldFire` holds its pilot over "the first hostile ground unit", wherever that is on the map; with the wall the server downs a pilot held past the bounds. Task 1's file list has no browser test, but the project's gate wants the suite green at every commit.
- **Fix:** the check picks a hostile unit inside the arena's safe area. The full browser suite was run on Task 1's tree.
- **Files modified:** tests/mp-browser.mjs
- **Committed in:** 88cae28

**5. [Rule 1 - Bug] The planned wall could hardly be seen**
- **Found during:** Task 3 (screenshots at 100 and 27 units from the wall)
- **Issue:** four plain panes at an opacity of 0.12–0.3 with a line every 100 units showed as a faint tint and one hairline: from close by a pilot could not tell where the wall stood.
- **Fix:** the panes carry a repeating lattice texture (cells of 25 units, bright rims, the glow between them at the planned 0.12–0.3) over the planned grid of uprights and rails every 100 units; the lines breathe with the glow. One texture, one material, built after the world.
- **Files modified:** src/mp/ctf.js
- **Verification:** screenshots; `ctfCautionHud` (four panes on the arena's bounds, the glow within 0.12–0.3)
- **Committed in:** 27df5a4

**6. [Rule 1 - Bug] The planned burst size is a 60-unit ball**
- **Found during:** Task 3
- **Issue:** `createExplosion(p, 1.2)` grows to `explosionMaxSize × 1.2` = 60 units, five wingspans, centred on the carrier's own plane.
- **Fix:** a burst of size 0.3 (15 units) nine units above the plane and three puffs of 0.14 twelve units around it, turned a little further with every burst.
- **Files modified:** src/mp/ctf.js
- **Committed in:** 27df5a4

### Other differences from the plan's text

- **The third truth is half delivered.** "A bot carrier under artillery runs the shortest route home" has no task in this plan and needs the roles of plan 04; the tested half is that it takes the flak and goes down at 0 HP (coverage D9).
- **A carrier is warned ten seconds before the first burst.** The plan shows the warning once the artillery has fired at the pilot. The snapshot carries the stalemate's clock from its first second, so the page can say what is coming; after the first burst the line stays until the stalemate ends, as planned.
- **Checks beyond the plan:** `arenaHelpers` (the soft line, the inward direction, the role areas, the waypoint's three draws) and `artilleryHitsBotCarrier` (the plan's key link "a bot loses hp in the sim" had no check).
- **`flagsNoVoluntaryDrop` (plan 02) was adapted:** the engine's surface now ends in `_debugNow`.
- **`arenaKeepsBots` counts wall deaths** from the sim's events and wants none: "no living bot past the bounds" alone is always true once the wall downs them.
- **`tdmDrawsUnchanged` also pins the room's next rng value**, so an extra draw that happens not to move a pose in 600 steps is caught too.
- **`arena.js` imports `Vector3`** for `arenaWaypoint`'s default `out` (built per call, nothing at module load); `arenaInward` only writes into the caller's vector.
- **`ctfCautionHud` flies its plane at the wall** at 15 units a second and compares the line's count with one worked out from the plane's own position, heading and speed (7 s in the committed run), and times the death at the server and at the page's `playerDown` hook.
- **`ctfFlakDrawn` hands the page a full stalemate snapshot** (both flags carried, this pilot one of the carriers): the warning is for a carrier, as on the wire.

---

**Total deviations:** 6 auto-fixed (4 bugs: two in the plan's text, two found on screen; 2 missing critical incl. the quality-gate reorder)
**Impact on plan:** none on scope. Every artifact is delivered; of the truths, the bot carrier's route home waits for plan 04. Two looks differ from the plan's numbers (the wall's lattice, the burst's size).

## Issues Encountered

- **`ctfCautionHud` failed in its first full run** (64 PASS, 1 FAIL). The server had downed the plane 0.2 s after it passed the wall, but the check measured the death by the page's next frame, and that frame took 6.3 s: the first death on a page holds its next frame for seconds in the suite's software-rendered Chrome. Reproduced outside the suite (5.7 s in a CTF room, 6.6 s in a TDM room with `playerDown()` called by hand, 10.7 s at the wall; a second death costs a normal frame), so it is not this plan's code — logged in `deferred-items.md`. The check now reads both clocks where the death is decided (server 208 ms, page 194 ms in the committed run) and passed in the two runs that followed.
- **`arenaKeepsBots` would have passed with a wall that kills every bot.** Noticed while writing it; it now counts wall deaths (none) and a 16-seed, 5-minute measurement outside the suite found none either.

## Known Stubs

None.

## Notes for later plans

- **Wire names.** DOWN may carry `wall: true` or `flak: true` (then `by`, `byTeam`, `bot` are null). BOT_FIRE `w: 'flak'` comes from `bot: 'ARTILLERY'`, `team: null`. FLAG and WELCOME.ctf carry `stalemate: null | { since, next }` on the engine's clock; a FLAG with `flak: [{ key, p, n }]` has no `ev`. The engine's event is `{ type: 'flak', team, key, dmg, n }` — `team` is the flag's team, `key` its carrier.
- **Plan 04 (roles).** `bot.spec` is the object the director passed to `addBot`; add `role` there. An arena bot starts with `ai.rally === null` and `ai.waypoint === null` and patrols `arenaPatrol(arena, team, 'hunt')` until the objective layer writes something else; a respawn rebuilds exactly that. `arenaWaypoint(arena, team, role, rng, out)` draws x, y, z in that order. The stalemate is `room.flags.snapshot().stalemate`; the engine's `'flak'` events are filtered out of the flag-event loop in `stepObjective` and handled by `shell()` — pass them to the objective layer from there if it wants them. A bot carrier under artillery only loses HP today: the route home is yours (D-16). `adapter.pickups()` is not filtered to the arena yet (trap T5).
- **The soft line is the bots' only brake.** It is a 0.6 lerp towards the arena's centre from half-way into the band (75 units before the wall). Bots fighting each other never reached the wall in 80 simulated minutes; a role that sends a bot along the wall, or a target list that keeps it chasing a player out there, has not been measured.
- **`rally: false` in a spec means arena bot everywhere**, including the test rooms of mp-sim that pass it without an arena: no pole waypoint is drawn for such a bot.
- **Plan 09 / 10 (rotation).** `arenaFor(MODES[...])` is read in `acceptState` and twice in `startSim`; `c.flak` must be cleared in `resetForMode` (it is only reset at a respawn). On the page the wall follows `curMode()` (hidden outside ctf, as is the warning line), but it is built once from the arena of the page's first WELCOME.
- **Plan 08 (texts).** The warning line's words are "TURN BACK — n s", "OUT OF BOUNDS", "ARTILLERY — bring the flag home · next burst in n s". The kill feed still says "went down" for a wall or artillery death (`deferred-items.md`).
- **Plan 11 (docs).** MULTIPLAYER.md needs the wall (accepted pose past the bounds → DOWN wall), the stalemate numbers (60 s, every 3 s, 8 … 40, forced DOWN at the pilot's max HP — the sixth burst for 100 HP) and the three wire additions above.
- **Tests.** `room.flags._debugNow(ms)` jumps the engine's clock (a falling flag jumps with it). A pilot held past the bounds is downed, so hold pilots inside the arena; a pilot left within 45 of a dropped flag catches or returns it in the next step. A page's first death can hold its next frame for seconds here: time a death at the server or with `onHook('playerDown')`.
- **CTF-02 stays unchecked in REQUIREMENTS.md** until plan 11 (which also declares it) has its summary: `requirements.ready-ids` reports it blocked.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 04-04 (bot roles): arena bots stay inside, carry their spec across lives, and the stalemate is readable from the engine's snapshot.
- Open for the Phase 4 playtest: the wall and the caution band at full speed, the artillery's pacing (coverage D8), the inherited OQ 10 numbers, and the three look questions logged in `deferred-items.md` (a first death's long frame, the kill feed's wording, TURN BACK right after a respawn in the band).

## Self-Check: PASSED

- Modified files exist: src/net/arena.js, src/sim/ace.js, server/sim/roomSim.mjs, server/sim/botDirector.mjs, server/sim/flags.mjs, server/server.mjs, src/net/protocol.js, src/mp/ctf.js, src/mp/bots.js, src/mp/mp.css, tests/mp-sim.mjs, tests/mp-server.mjs, tests/mp-browser.mjs
- Commits are ancestors of HEAD: 88cae28, 8f83fec, 27df5a4 (measured: 3 commits since 234bf52)
- Golden fixtures untouched: `git diff --quiet 234bf52 HEAD -- tests/fixtures/` exits 0; package.json, package-lock.json and index.html unchanged

---
*Phase: 04-capture-the-flag-co-op-waves-and-rotation*
*Completed: 2026-10-10*
