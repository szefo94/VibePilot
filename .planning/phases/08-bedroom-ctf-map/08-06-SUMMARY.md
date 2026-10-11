---
phase: 08-bedroom-ctf-map
plan: 06
subsystem: server
tags: [server, rooms, authored-world, bedroom, ctf, rotation, pose-recheck, protocol-14, docs]

# Dependency graph
requires:
  - phase: 08-bedroom-ctf-map
    provides: "Plan 01 - createAuthoredWorld, the solid-volume engine; Plan 03/04 - the flag engine's heightAt(x, z, y) landing rule, routes and landings; Plan 05 - arenaFor(modeRow, rules), arenaWire, arenaHash, LOBBY_RULES, rules.map, protocol 14"
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "the rotation room (room.cur, switchStep, resetForMode), the ctf room lifecycle, the World Manifest lifecycle"
provides:
  - "server/server.mjs - arenaOf(room), worldOf(room), the room record's `authored` map, authored room creation (ready at once, bots at creation), acceptState's solid re-check and arena floor/ceiling bounds, DOWN { solid: true }, the WORLD_HASH / reconsiderWorld guards, LOBBY_RULES in join and the list row, arenaWire on WELCOME and MODE, the map in the rules log line"
  - "tests/mp-server.mjs - bedroomRoomReady, bedroomMapWhitelist, bedroomLobbyDefault, bedroomPoseKills, bedroomWorldHashIgnored, bedroomRotationStep, bedroomRotationBack"
  - "MULTIPLAYER.md - protocol v14 table, 'The Map (Phase 8)' subsection, the bedroom's constants, a section 8 log entry"
affects: [08-07, 08.1, 08.2]

# Actuals
actuals:
  tokens: 14100      # chars/4 over the realized diff (git diff plan_head_before..plan_head_after = 56327 chars)
  tasks: 3
  commits: 3
plan_head_before: 5af87b953c649e59804d77ccb05b215d7f5f9ead
plan_head_after: f067d922411d49e90bd26086bdcef937c0085169

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "One helper owns the room's arena (arenaOf) and one the room's world (worldOf); nothing else reads arenaFor or builds a world"
    - "A rotation room keeps its manifest world on room.world and reaches an authored world per step through worldOf; a pure authored room's room.world IS the authored world"
    - "A server-side death that is the server's own word travels as an `extra` flag on DOWN (wall, flak, solid): nobody's kill, no bot credited"

key-files:
  created: []
  modified:
    - server/server.mjs
    - tests/mp-server.mjs
    - MULTIPLAYER.md

key-decisions:
  - "A pure authored room's room.world is the authored world itself; a rotation room's room.world stays the manifest world and worldOf(room) hands the sim, the flags and WELCOME.world the authored one at a bedroom ctf step"
  - "WORLD_HASH is ignored on room.world.authored only (a pure authored room); a rotation room's hashes are judged against its manifest world as before, also during a bedroom step"
  - "The solid re-check radius is SOLID_RECHECK_R = 1 (the client's own crash test is 3), and the fan ('fan', 'fan.hub', 'fan.rod') is skipped by id prefix; soft solids (result 1) never down a human"
  - "The room record carries `authored: new Map()` (arena id -> authored world), built on first use and kept for the room's life, so a rotation room reuses its bedroom world at every ctf step"

patterns-established:
  - "Rules for a room come from one expression: own HELLO rules (non-default rooms), else LOBBY_RULES[mode] for the default room, else {} - always through cleanRules"
  - "A ready world starts the sim at creation: `if (worldOf(room).ready) startSim(room)` after the first warmup phase"

requirements-completed: [CTF-01, CTF-02, MATCH-05]

coverage:
  - id: D1
    description: "A CTF room's arena comes from its cleaned rules.map through arenaOf(room): a bedroom room is ready at creation with 9 bots, a hashed descriptor, no WORLD_NEED, flags on the bed and the desk; unknown maps and a later joiner's map change nothing"
    requirement: CTF-01
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#bedroomRoomReady"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#bedroomMapWhitelist"
        status: pass
    human_judgment: false
  - id: D2
    description: "The always-open ctf lobby plays the bedroom (room and list row), a ctf room without rules plays the islands, and the default rotation keeps its ctf step on the islands"
    requirement: CTF-02
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#bedroomLobbyDefault"
        status: pass
    human_judgment: false
  - id: D3
    description: "An accepted pose inside hard furniture downs the pilot with DOWN { solid: true } and nobody's credit; the fan and the soft mattress never do; the room's ceiling (not VALIDATION.maxY) bounds the pose"
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#bedroomPoseKills"
        status: pass
    human_judgment: false
  - id: D4
    description: "An authored room ignores WORLD_HASH and is never reset"
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#bedroomWorldHashIgnored"
        status: pass
    human_judgment: false
  - id: D5
    description: "A rotation room plays its ctf step in the bedroom over an authored world while its manifest world stays for the other steps; slots, teams and the cycle table survive the switch into and out of the bedroom step"
    requirement: MATCH-05
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#bedroomRotationStep"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#bedroomRotationBack"
        status: pass
    human_judgment: false
  - id: D6
    description: "MULTIPLAYER.md documents protocol v14, the Map rule, the authored world, the pose re-check and the bedroom's constants"
    verification:
      - kind: other
        ref: "grep -c over MULTIPLAYER.md for 'protocol v14', 'ARENAS.bedroom', 'rules.map', 'LOBBY_RULES' (4, 1, 6, 3)"
        status: pass
    human_judgment: false
  - id: D7
    description: "No simulation behaviour moved: islands report byte-identical, bedroom and ctf capture-rate gates unchanged, golden aceTrace fixture untouched"
    verification:
      - kind: other
        ref: "node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json | md5 | grep -x ab2bf8692043c9727a8da49a368eb828"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomCaptureRate"
        status: pass
    human_judgment: false

status: complete
---

# Phase 8 Plan 06: The server plays the map Summary

**`server.mjs` now picks a ctf room's arena from its cleaned `rules.map` through one helper (`arenaOf`), builds an authored world per arena id (`worldOf`) with no World Manifest, starts a bedroom room's bots at creation, re-checks accepted human poses against hard furniture (`DOWN { solid: true }`) within the room's own floor and ceiling, sends the hashed arena descriptor, and makes the always-open `ctf:lobby` a bedroom room; seven new socket checks prove it, including the rotation step switch into and out of the bedroom.**

## Performance

- **Duration:** about 20 minutes (the server edit was a single pass; two full `mp-server` runs of about a minute each)
- **Tasks:** 3
- **Files modified:** 3 (`server/server.mjs`, `tests/mp-server.mjs`, `MULTIPLAYER.md`)

## Accomplishments

- **One arena helper, one world helper.** `arenaOf(room) = arenaFor(modeOf(room), room.rules)` is now the only caller of `arenaFor` in `server/server.mjs` (`grep -n 'arenaFor(' server/server.mjs` lists the helper's line only; `arenaOf(` has eight uses). `worldOf(room)` returns the manifest world for a non-authored arena and the room's own `createAuthoredWorld(arena)` (cached in `room.authored` by arena id) for an authored one.
- **The authored room.** A pure bedroom room's `room.world` is the authored world: `WELCOME.world` is `'ready'`, its sim and 9 bots exist before the first player is placed (`if (worldOf(room).ready) startSim(room)` after the first warmup), no `WORLD_NEED` is ever sent, `WORLD_HASH` is ignored and `reconsiderWorld` skips it. The flag engine's `heightAt` wrapper passes the third argument (`(x, z, y) => worldOf(room).heightAt(x, z, y)`), as plan 04 asked.
- **The pose re-check.** `acceptState` bounds the pose by the arena's own `floor` / `ceiling` (the room is 825 u tall; `VALIDATION.maxY` is 150), then, after the wall kill, tests the accepted pose against the authored world's solids with a radius-1 sphere (`SOLID_RECHECK_R`): a hard hit (2) that is not the fan is `DOWN { solid: true }`, the server's own word. Log line: `✕ name#id hit the furniture`.
- **The lobby.** `LOBBY_RULES` is applied only where `name === DEFAULT_ROOM` (and to the not-yet-running list row), so `GET /rooms` says `map: 'bedroom'` for the default ctf row before it runs and the lobby opens on the bedroom. A named ctf room without rules, and the default rotation's ctf step, play the islands.
- **The wire.** WELCOME and MODE carry `arenaWire(arenaOf(room))`. The bedroom descriptor as the server sent it has hash `6ae6188f` and exactly the 15 keys `arenaWireShape` pins (`id, floor, ceiling, flags, starts, respawn, bounds, caution, softInset, groundMargin, patrolY, pickup, authored, solid, hash`).
- **MULTIPLAYER.md** documents v14 (the table, "The Map (Phase 8, protocol v14)", the constants, the log entry, a Phase 8 block in the development plan).

## Task Commits

1. **Task 1: server.mjs - arenaOf, worldOf, the authored room, the pose re-check, the wire** - `75d68d6` (feat)
2. **Task 2: socket checks** - `b8935c2` (test)
3. **Task 3: MULTIPLAYER.md** - `f067d92` (docs)

`git rev-list --count 5af87b9..f067d92` = 3. Each task was committed once; TDD does not apply to this plan, so there are no RED/GREEN pairs.

## Gates run and their measured results

Machine load before each run: 88 to 89 % CPU idle (`top -l 1 -n 0`), load average 1.3 to 1.5 (`uptime`); nothing else running.

| Gate | Result |
|---|---|
| `npm run lint` | clean (after each task) |
| `npm run check` | 145 modules checked, 0 problems; preload list 113 modules, 0 problems |
| `node tests/mp-server.mjs` after Task 1 (before the new checks) | `all passed`, 56.0 s wall-clock |
| `node tests/mp-server.mjs` after Task 2 (the final tests) | `all passed`, 57.7 s wall-clock; the seven bedroom checks PASS |
| `npm run test:mp` (mp-server, then mp-sim) | exit 0; 1:09.8 total; mp-server **234 PASS**, mp-sim **134 PASS, 0 FAIL** (the same 134 as the starting tree); no FAIL line |
| the known flake `coopObjectiveOnServer` | PASS in all three mp-server runs of this plan (no failure to report, none rerun) |
| `bedroomCaptureRate` | `{"perMatch":1.38,"withCapture":"14/16","medianFirst":101.8,"pickups":117,"wallDeaths":0,"outside":0,"solidPerBotMinute":0.042,"fanPerBotMinute":0.012,"softHits":4,"teamCaptures":[9,13],"fair":true,"ms":7004}` - identical to plan 04's line |
| `node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json \| md5 \| grep -x ab2bf8692043c9727a8da49a368eb828` | match, exit 0 |
| `git diff 5af87b9 -- tests/fixtures/ace-trace.json` | empty (golden aceTrace untouched) |
| the browser suites | not run (plan 07 owns them) |

The bedroom descriptor's hash as the server sent it (WELCOME, MODE and the check output): **`6ae6188f`**, unchanged since plan 05.

## Files Created/Modified

- `server/server.mjs` (+57/-27 lines of code, plus a header paragraph) - the helpers, room creation, `acceptState`, `startSim`, `setupMode`, `switchStep`, `downPlayer` log line, the WORLD_HASH case, `reconsiderWorld`, `roomList`, `rulesText`, imports.
- `tests/mp-server.mjs` (+110 lines) - a "Phase 8: the bedroom arena on the server" section after the CTF section (own server, `warmupMs: 0`), and the rotation checks at the end of the rotation section (room `r8`).
- `MULTIPLAYER.md` (+42 lines) - see above.

## Decisions Made

- A pure authored room's `room.world` is the authored world; a rotation room's `room.world` stays the manifest world and `worldOf` reaches the authored one per step (plan's design, kept).
- The `WORLD_HASH` guard is `room.world.authored`, so a rotation room is judged against its manifest world even during a bedroom step, and its manifest is still requested (`tickRoom`'s `offerUpload` reads `room.world`): the bedroom step does not stop a rotation room from collecting the manifest its tdm and co-op steps need.
- `roomList`'s row for a not-yet-running default room uses `cleanRules(LOBBY_RULES[mode] ?? {}, ...)` instead of `defaultRules(...)`; for a mode with no entry the two are equal (every `rotationDefaultRoomExpires`-style row in the suite is unchanged), so `defaultRules` is no longer imported by the server.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing test coverage] A seventh socket check, `bedroomRotationBack`**
- **Found during:** Task 2
- **Issue:** the plan asked for `bedroomRotationStep` to end the ctf step by setting `room().match.ms` past the limit "as the Phase 4 check does". The Phase 4 check ends the ctf step by a capture of poses, and the bedroom rotation room has `timeLimitMs` 0, so a clock push ends nothing. The plan's return half (the co-op step back on the manifest world, `arena === null`) needed a step end to be tested at all.
- **Fix:** the room is driven round by the same means as the `r1` check (poses into the flags' cylinders, 1-capture step); that second half is its own check, `bedroomRotationBack`, which also proves the flags engine captures over the bedroom from poses (CTF-01/CTF-02 over a rotation room). `bedroomRotationStep` keeps the plan's assertions.
- **Files modified:** `tests/mp-server.mjs`
- **Commit:** `b8935c2`

### Other differences from the plan's text (no rule triggered)

- Task 1: the room record's `authored: new Map()` is in the record literal (the plan's acceptance string), `room.world` is assigned after the rules and the rotation block (it needs `room.rules`), and `defaultRules` left the server's import list (lint: unused).
- Task 1: the header comment got its paragraph on authored arenas as the plan asked.

None needed a Rule 4 stop; two deviations in total counting the test addition, well under the escalation line.

## Notes for later plans

**API as built (server)**

- `arenaOf(room)` and `worldOf(room)` are closures inside `startMpServer`'s scope; tests reach the results through `debugRoom(key)`: `room.world` (the room's own: authored for a pure bedroom room, manifest otherwise), `room.authored` (Map of arena id -> authored world), `room.sim.world` (the world the sim was built on), `room.flags.flags[t].pole.base` (the flag's pole base: `ARENAS.bedroom.flags[t].y`, i.e. 115 and 247).
- `WELCOME.world` now answers for the world in force (`worldOf(room).ready`), so a rotation room standing in a bedroom ctf step says `'ready'` even before its manifest is in. No page reads the field (`grep` over `src/mp` and `src/net`: none).
- `DOWN { solid: true }` is sent only from `acceptState` (the human pose re-check). Bots' furniture deaths are the sim's (`botDown.solid`), unchanged.
- `startSim` runs at creation for an authored room, so the room's first player is placed with the roster already built (`WELCOME.bots` is still the sim's roster at that instant; `syncBots` at the end of `join` adds the bots and the following `BOT_ROSTER` lists 9). A page must not read the bot count from WELCOME.
- A ctf room's per-room numbers in the test: warmup 0, 9 bots (5 v 5 minus the one human), spawn y exactly `starts.y` (450), spawn `[-60, 450, -720]` for team 0 slot 0 (`arenaSpawn`).

**Numbers that did not move**

- Descriptor hash `6ae6188f`; mp-sim 134 PASS; islands md5; bedroom capture-rate line; `PROTOCOL_VERSION` 14.

**Traps**

- **`mp-server` timing:** about 56 to 58 s alone, 1:10 for `npm run test:mp`.
- **The test poses depend on `src/sim/bedroom.js`.** `bedroomPoseKills` places the pose 12 u from the desk top's front face (z 594) and 11 u from the mattress's north face (z -363), and the fan sweep at (0, 660, 100 -> 95). A retune in plan 07 or later that moves the desk top, the mattress or the fan's reach needs those coordinates read again; I confirmed them against the file as it is now with `createSolids` before writing them (desk.top hard at z 597, mattress soft at z -364, fan hard at radius 95/100).
- **A rotation room keeps asking for its manifest in a bedroom step.** `tickRoom` offers an upload while `room.world.ready` is false; that is wanted (the tdm and co-op steps need the terrain), and `bedroomRotationStep` checks that the WORLD_NEED count does not change across the switch once the manifest is in.
- **Units and pickups still read `room.world`** (`UNIT_HIT`, the co-op run's world, `unitHp` in WELCOME): in a bedroom step they see the manifest world's units, which a ctf page never draws. If Phase 8.1 draws units in a rotation room's bedroom step it will need to hide them.
- **Phase 8.1 must send `rules.map`** from Create-room (as a text key; `net.js` `RULE_KEYS` are numeric today) and, for the rotation builder, hand `encodeRotation` the index (`MODES.ctf.maps.indexOf(name)`), not the name.
- **Nobody sends `rules.map` today**, so the only live bedroom room is `ctf:lobby`; `master` must not be pushed while that is true (see the hold below).
- The `bedroomLobbyDefault` check reads the default ctf list row before any ctf lobby exists; if a later test file starts a ctf lobby on the same server first, that read changes meaning (it would read a running room's rules - the same value).

## Issues Encountered

None. No stop rule or precondition fired; `git stash` was not used; no server was left running (every started server was closed by its test, and the test processes exited).

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

HOLD — do not push master until Phase 8.1 ships: the live ctf lobby on protocol 14 would draw the islands under bedroom flags; one-value revert if needed: LOBBY_RULES.ctf.map = 'islands' in src/net/protocol.js

- What changed for the hold: with this plan the always-open `ctf:lobby` really is a bedroom room on the server (before it only said so in its rules). A page on v14 that joins it draws the islands and flies into furniture it cannot see, and the server downs it for it. The revert (`LOBBY_RULES.ctf.map = 'islands'`) fails `lobbyRules` and `arenaForRules` in `tests/mp-sim.mjs` and `bedroomLobbyDefault` here: their expected values move with it.
- Ready for 08-07: the server side of Phase 8 is complete and the full headless gate is green on this tree. Plan 07 runs the long gate; its open item from plan 05 still stands (the two rotation browser checks `rotationCycleScreen` and `rotationSwitchOnClient` failed once each; see `deferred-items.md`), and the browser suite must exit 0 there.
- Plan 04's open question about the bedroom capture gate's margins is unchanged: the gate did not move (`bedroomCaptureRate` prints the same line).

## Self-Check: PASSED

- Modified files exist: `server/server.mjs`, `tests/mp-server.mjs`, `MULTIPLAYER.md`.
- Commits exist on this branch: `75d68d6`, `b8935c2`, `f067d92`; `git rev-list --count 5af87b9..f067d92` = 3.
- Every task's acceptance criteria were run after its task; the plan-level verification (lint, check, `test:mp`, the islands md5) was run on the final tree (table above).

---
*Phase: 08-bedroom-ctf-map*
*Completed: 2026-10-11*
