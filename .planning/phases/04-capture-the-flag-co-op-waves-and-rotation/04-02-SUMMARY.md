---
phase: 04-capture-the-flag-co-op-waves-and-rotation
plan: 02
subsystem: multiplayer
tags: [ctf, flag-engine, parachute, server-authority, match-clock, protocol-v13, three.js, radar]

# Dependency graph
requires:
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "plan 01 — the flag engine (home / carried / ground), MSG.FLAG, dropFlag on every death / leave / trim path, arena data (zoneOf, insideCylinder), src/mp/ctf.js with the team flags and the carried flag"
provides:
  - "server/sim/flags.mjs: state 'falling' { p0, t0, vy, floor } on the engine's own clock; events 'landed', 'catch', 'return' with reason 'outside'; FALL_S, FALL_MIN; snapshot().now"
  - "MSG.FLAG / WELCOME.ctf: `now` (the engine clock) and the falling fields; ev types pickup | capture | drop | return | landed | catch"
  - "src/mp/ctf.js: the parachute drawn by extrapolation, the ground beacon, the carrier's wing-tip ribbons, the carrier radar marker; _ctfApply(m); debug canopyY, canopyVisible, beaconVisible, fallMs, trailFor, trailPoints"
affects: [04-03, 04-04, 04-09, 04-10, 04-11, 08-bedroom-ctf-map]

# Actuals (#2632) — estimateTokens scale: chars/4 over the realized diff (git diff 09398a9..3e07918, changed lines only: 60381 chars)
actuals:
  tokens: 15095
  tasks: 2
  commits: 2
plan_head_before: 09398a905580b547e2fa406ad299d1a25c738180
plan_head_after: 3e079189c6451075a4b79e12e516d065e4b33225

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A server-timed motion with no per-tick traffic: the engine keeps its own clock (the sum of the match-clock deltas it was stepped with), sends it with the motion's start values, and the client carries that clock on by local time since the message arrived"
    - "One release path for a carried flag (release(f) in flags.mjs): drop(key) and the missing-carrier rule share it, and it alone decides between the parachute and home-at-once"
    - "Client snapshot validation is all-or-nothing: one malformed entry and the whole FLAG is ignored, the last good one stays"

key-files:
  created: []
  modified:
    - server/sim/flags.mjs
    - server/server.mjs
    - src/net/protocol.js
    - src/net/arena.js
    - src/mp/ctf.js
    - tests/mp-sim.mjs
    - tests/mp-server.mjs
    - tests/mp-browser.mjs

key-decisions:
  - "04-02: a released flag falls straight down at max(4, height over its floor / 25) units a second on the flag engine's own clock (the sum of the match-clock deltas); the 30 s count from the landing; released beyond the caution line (zoneOf not 'safe') it is home at once (ev return, reason 'outside', no return XP)"
  - "04-02: the engine clock travels as `now` in FLAG and WELCOME.ctf, not `t` — encode() writes the message type into `t`; a client draws a falling flag from p0, t0, vy, floor with `now` carried on by its own clock since the message arrived"
  - "04-02: an enemy of the flag taking it out of the air or off the ground is ev 'catch'; 'pickup' is only from the pole; the cylinder around a flag off its pole is r 45 from 5 below to 40 above the flag's current point"
  - "04-02: the carrier's ribbons stream from both wing tips (two crossed strips each, the flag's colour), not from the tail — a tail ribbon runs through the chase camera on the carrier's own screen"
  - "04-02: flag radar markers — a square at the pole, a square riding with the carrier under '⚑ <name>' for both teams, a ring while the flag falls or lies on the ground"

patterns-established:
  - "Server tests move every pilot out of a flag's cylinder before a drop: a pilot left there returns or catches the flag in the very next step"
  - "Browser checks of flag drawing hand FLAG messages to the page through _ctfApply (the server's own handler), after the room's sim is up, with the other pilot parked mid-map"

requirements-completed: [CTF-03]

coverage:
  - id: D1
    description: "A downed, leaving or trimmed carrier's flag parachutes down on the match clock: straight down at max(4, height / 25) units a second, on the ground when it reaches its floor, home 30 s after the landing"
    requirement: CTF-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#flagsParachute, flagsGroundTimerFromLanding, flagsDropAndReturn, flagsOrphanCarrierDrops"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#ctfDropOnDown, ctfParachuteOnServer, ctfCarrierLeaveDrops, ctfJoinerSeesFlags"
        status: pass
    human_judgment: false
  - id: D2
    description: "Anyone flying through a falling or grounded flag has it: an enemy of the flag carries on as the new carrier (catch), a pilot of its own team sends it home (return, CTF_XP.return to a human)"
    requirement: CTF-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#flagsCatchMidAir"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#ctfParachuteOnServer"
        status: pass
    human_judgment: false
  - id: D3
    description: "A flag released beyond the caution line is home at once: no parachute into the buffer; the carrier's killer is still paid, nobody is paid a return"
    requirement: CTF-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#flagsDropOutsideSafeGoesHome"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#ctfDropOutsideGoesHome"
        status: pass
    human_judgment: false
  - id: D4
    description: "Prohibition: no voluntary drop, and no teleport home beyond the two locked rules (30 s untouched on the ground; released outside the safe area)"
    requirement: CTF-03
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#flagsNoVoluntaryDrop"
        status: pass
    human_judgment: true
    rationale: "The plan classes this prohibition as judgment-verified. The structural half is tested (the engine's surface is flags, step, drop, reset, snapshot; drop(key) frees only that key's flag; no client message reaches the engine — plan 01's ctfNoClientClaim). That no other path sends a flag home is a reading of flags.mjs: toHome is called from reset, the ground timer, an own-team touch, a capture and an outside release only"
  - id: D5
    description: "Every client draws the falling flag under a canopy at the height the server's numbers give, a grounded flag under a beacon, and ignores a FLAG whose falling fields are malformed (T-04-06)"
    requirement: CTF-03
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#ctfParachuteDrawn"
        status: pass
    human_judgment: false
  - id: D6
    description: "The carrier is easy to see (D-02): ribbons in the flag's colour on the local carrier's plane, and a square radar marker under the carrier's name at the plane's position"
    requirement: CTF-03
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#ctfParachuteDrawn"
        status: pass
    human_judgment: false
  - id: D7
    description: "How it reads in play: the descent is slow enough to catch, the ribbons show at range on another player's or a bot's plane, the beacon makes a grounded flag findable (the plan's two-tab human check)"
    requirement: CTF-03
    verification: []
    human_judgment: true
    rationale: "No test asserts the ribbons on a remote carrier or a bot (only on the local plane; the lookup of the carrier's drawn plane is the one the carried cloth uses), and whether the fall and the ribbons read well at flight speed is a judgment for the Phase 4 playtest (human_verify_mode end-of-phase)"

# Metrics
duration: 1h 6m
completed: 2026-10-10
status: complete
---

# Phase 4 Plan 02: The flag's life after a carrier goes down Summary

**A downed carrier's flag now comes down on a server-timed parachute (max(4, height / 25) u/s, no drift), is caught or returned by whoever flies through it, goes home 30 s after landing or at once when released beyond the caution line — and every client draws the canopy from the snapshot's own numbers, a beacon on the ground, and the carrier's flag-coloured wing-tip ribbons and radar marker.**

## Performance

- **Duration:** 1h 6m
- **Started:** 2026-10-10T18:31:14Z
- **Completed:** 2026-10-10T19:37:00Z
- **Tasks:** 2 of 2
- **Files modified:** 8

## Accomplishments

- The flag engine has a fourth state, `falling`: a released flag descends on the engine's own clock and lands as `ground`; the 30 s home timer starts at the landing.
- A plane in the cylinder around a falling or grounded flag takes it (an enemy of that flag, `catch`) or sends it home (its own team, `return`), humans and bots through the one loop.
- A flag released beyond the caution line never parachutes: it is home at once (`return`, `reason: 'outside'`).
- The server needed no new code path: every death, leave and trim already went through `dropFlag`, and every engine event was already broadcast.
- Clients draw the descent with no per-tick traffic, the grounded flag under a beacon, the carrier's ribbons and its radar marker; four new announcements.

## Task Commits

1. **Task 1: the 'falling' state — parachute descent, catch, return, 30 s from the landing, outside-the-safe-area → home** — `2500556` (feat)
2. **Task 2: what everyone sees — the parachute, the ground beacon, the carrier's ribbons and radar marker** — `3e07918` (feat)

`workflow.tdd_mode` is false, so Task 1 is one commit: its checks were written first and failed (the suite could not load without the engine's new exports), then the engine was written.

## Files Created/Modified

- `server/sim/flags.mjs` — `falling` state, `release(f)` (parachute or home at once), the descent and landing in `step()`, `catch`, `FALL_S` / `FALL_MIN`, `snapshot().now` and the falling fields
- `server/server.mjs` — comments only (the file header, `stepObjective`, `dropFlag`)
- `src/net/protocol.js` — the `MSG.FLAG` doc (states, `now`, falling fields, events, `reason`), the ctf mode note, the `CTF_XP` note
- `src/net/arena.js` — `insideCylinder` JSDoc: how a flag off its pole is tested
- `src/mp/ctf.js` — canopy, beacon, ribbons, radar markers, validation of falling fields, announcements, `_ctfApply`, new debug fields
- `tests/mp-sim.mjs` — five new checks; three plan-01 checks adapted to a flag that falls before it lies
- `tests/mp-server.mjs` — two new checks; three plan-01 checks adapted
- `tests/mp-browser.mjs` — one new check

`src/mp/mp.css` is in the plan's file list and was not changed (the plan allows that: no HUD element was added).

## Verification

| Command | Result |
|---------|--------|
| `npm run lint` | pass (before both commits) |
| `npm run check` | pass — 139 modules, preload list 113 modules |
| `npm run test:mp`, Task 1 | pass — 244 PASS, 0 FAIL |
| `npm run test:mp`, final HEAD | pass — 244 PASS, 0 FAIL |
| `npm run test:sim`, final HEAD | pass |
| `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` | `"checksum":"8064f2ec"` (after Task 1 and on the final code); with `--team-size 8` `"checksum":"48496a95"` |
| `npm run test:mp-browser`, Task 1's code | pass — 62 PASS, 0 FAIL |
| `npm run test:mp-browser`, Task 2, run 1 | 62 PASS, **1 FAIL** (`pickerCountsPlayersAndBots`, see Issues Encountered) |
| `npm run test:mp-browser`, Task 2, run 2 (same code) | pass — 63 PASS, 0 FAIL |
| `npm run test:mp-browser`, Task 2's final code (after the ribbon and canopy changes) | pass — 63 PASS, 0 FAIL |
| `npm run test:browser -- aceTrace spNoMp startup`, final code | pass — 3 PASS; `tests/fixtures/` untouched |

Acceptance criteria of both tasks were re-run as greps and hold (`'falling'` in flags.mjs 3 and protocol.js 2; `reason: 'outside'` 2; `Date.now|setTimeout|setInterval` in flags.mjs 0; `canopy` 14; `receivedAt` 3; `export function _ctfApply` 1; `ctfParachuteDrawn` in the browser suite 1; `room.flags?.drop(` in server.mjs 1).

New checks: mp-sim `flagsParachute`, `flagsCatchMidAir`, `flagsGroundTimerFromLanding`, `flagsDropOutsideSafeGoesHome`, `flagsNoVoluntaryDrop`; mp-server `ctfParachuteOnServer`, `ctfDropOutsideGoesHome`; mp-browser `ctfParachuteDrawn`.

A look at the result: three screenshots of a live CTF page (a throwaway script outside the repo) show the striped canopies over the small flags, the two beacons, and the ribbons from the wing tips.

What the tests do not cover:

- **The whole chain in one browser run.** `ctfParachuteDrawn` hands the page FLAG messages through the server's own handler; the server's side of the same messages is checked in `ctfParachuteOnServer`. No browser check shoots a carrier down and watches the other tab.
- **The ribbons on another player's or a bot's plane.** Only the local carrier's ribbons are asserted.
- **The plan's two-tab human check** (is the descent slow enough to catch, do the ribbons show at range) — coverage D7, for the Phase 4 playtest.

## Decisions Made

- **The engine clock is `now` on the wire.** The plan named it `t`, which `encode()` overwrites with the message type (deviation 1).
- **`catch` covers the ground too.** An enemy taking a flag that is not on its pole — falling or lying — is a `catch`; `pickup` stays for the pole, as the plan's step text says.
- **The landing has a tolerance of 0.005** (half the wire's rounding step): a descent added up in slices can stop a hair above the floor, and the test "lands after exactly 25 s" would then land one step late.
- **A carrier at or under the floor releases on the floor.** A crashed carrier's flag starts on its floor and lands on the next step; it is never drawn under the ground.
- **The ribbons come from the wing tips.** See deviation 3.
- **The canopy is striped**, every other gore white, at the planned 60 % opacity: Blue's colour is close to the sky's and the sea's, the white gores keep the canopy readable against both.
- **A falling flag is drawn 6 units above the server's point**, like a grounded one (its floor is 1 over the terrain), so nothing jumps at the landing. The catch cylinder reaches 40 above the server's point, so a plane through the drawn flag is inside it.
- **A fall that has reached its floor on the page is drawn as down** (beacon, no canopy) even before the server's `landed` arrives.
- **Wording.** A drop is announced as "⚑ The Blue flag is falling — catch it" (enemy flag) or "⚑ Our flag is falling — fly through it to return it" (own flag), instead of plan 01's "is down": the player has to know the flag can be taken out of the air. Your own catch reads "⚑ You caught the flag — bring it home".

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The snapshot's clock field `t` could never reach a client**
- **Found during:** Task 1 (`ctfParachuteOnServer` and `ctfCarrierLeaveDrops` failed on the first run: the FLAG message's `t` was `'flag'`)
- **Issue:** the plan has the engine expose its clock in the snapshot as `t`. `encode(t, data)` builds `{ ...data, t }`, so in every FLAG message the type overwrites it; only WELCOME.ctf (nested) carried the number.
- **Fix:** the field is `now` (`snapshot()` → `{ now, flags }`), documented at `MSG.FLAG`; the client reads `m.now`.
- **Files modified:** server/sim/flags.mjs, src/net/protocol.js, src/mp/ctf.js, tests
- **Verification:** mp-server `ctfParachuteOnServer` (`now >= t0` in FLAG and in WELCOME.ctf), mp-sim `flagsParachute`
- **Committed in:** 2500556

**2. [Rule 1 - Bug] The plan's synthetic pole would have doubled the catch cylinder's height**
- **Found during:** Task 1
- **Issue:** the action text builds the cylinder around a falling flag as `{ base: p[1] − 5, top: p[1] + above }` and passes it to `insideCylinder`, which itself reaches 5 below the base and `above` over the top — 10 below to 80 above. The plan's own truth and edge table say 5 below to 40 above.
- **Fix:** a pole of no height at the flag's point (`base` and `top` both `p[1]`), which plan 01's ground cylinder already was; documented in `insideCylinder`'s JSDoc.
- **Files modified:** server/sim/flags.mjs, src/net/arena.js
- **Verification:** mp-sim `flagsCatchMidAir` (a catch exactly at r 45, at 40 above and at 5 below; none a hair past each)
- **Committed in:** 2500556

**3. [Rule 1 - Bug] A ribbon from the tail runs through the chase camera**
- **Found during:** Task 2 (a screenshot of the carrier's own screen)
- **Issue:** the plan's single ribbon on the carrier's group, emitted behind the tail, passes through the chase camera: on the carrier's own screen its upright strip filled the middle of the view. D-02 wants the carrier visible, with no handicap.
- **Fix:** two ribbons, one from each wing tip (±6, where the cosmetic wing trails start), each a pair of crossed strips 2 units wide so it shows from every side; one mesh and one ring buffer per carried flag, as planned. From the chase camera they run left and right of the plane.
- **Files modified:** src/mp/ctf.js
- **Verification:** screenshot; mp-browser `ctfParachuteDrawn` (`trailFor`, `trailPoints`); the full browser suite re-run on that code
- **Committed in:** 3e07918

### Other differences from the plan's text

- **`server/server.mjs` changed in comments only.** `dropFlag(room, key, killerKey)` and the killer passed from every death path were already there from plan 01, and `stepObjective` already sent every engine event; the engine's new events and the outside return needed nothing more. An outside return has `by: null`, so the existing "pay a human returner" line pays nobody.
- **`drop(key)` keeps its one argument.** The frontmatter names it `drop(key, zone-aware)`; the zone is read inside the engine from the flag's own position.
- **Six plan-01 checks were adapted** to a flag that falls before it lies: mp-sim `flagsPickupAdjacency`, `flagsDropAndReturn` (the retake off the ground is now `catch`), `flagsOrphanCarrierDrops`; mp-server `ctfDropOnDown`, `ctfCarrierLeaveDrops`, `ctfJoinerSeesFlags`.
- **One check beyond the plan:** mp-server `ctfDropOutsideGoesHome` (the outside return on the wire: one FLAG, the killer's carrier-kill XP, no return XP).
- **`ctfParachuteDrawn` measures over 2 s, not 1 s**, and checks two things: the canopy's height is exactly the formula at the engine time the page used that frame, and it falls 6–10 units per second of wall time. It also covers the beacon, the ring marker, malformed falling fields and the four announcements.
- **Debug fields beyond the plan:** `beaconVisible`, `fallMs`, `trailPoints`.

---

**Total deviations:** 3 auto-fixed (3 bugs: two in the plan's text, one found on screen)
**Impact on plan:** none on scope; every truth and artifact is delivered. One name differs from the plan: the snapshot's clock is `now`, not `t`.

## Issues Encountered

- **`pickerCountsPlayersAndBots` failed once**, in Task 2's first full browser run: the picker listed the PvP room with "🤖 0 bots". The rerun on the same code passed, and so did the run on the final code. It is the race already logged in `deferred-items.md` (the PvP room's Ace Hunt ace between two lives); this plan's code runs only in rooms whose mode has objective 'ctf'. Not fixed here; the second occurrence is logged.
- **Two of the four full browser runs took longer than ten minutes** on this machine (the suite's own software-rendered Chrome was the only load), so they were finished in the background and read from their logs.
- **A FLAG injected before the room's sim is up is overwritten**: the World Manifest arriving makes the server send a reset. The first screenshot of the canopy showed nothing for that reason; `ctfParachuteDrawn` runs after `simUp`.

## Known Stubs

None.

## Notes for later plans

- **Wire names.** The engine clock is `now` (never `t`: that key is the message type in every message). Flag events are now `pickup | capture | drop | return | landed | catch`; a `return` may carry `reason: 'outside'` and then has `by: null`. A falling entry carries `p0, t0, vy, floor`; `p` is its current point on the server.
- **Plan 03 (artillery, the wall, zones).** A new event type (`flak`) must be added to `EVENTS` in `src/mp/ctf.js` or it is not announced; a new flag *state* must be added to `STATES` or the whole FLAG is ignored. Extra top-level snapshot fields (`stalemate`) pass through untouched. The engine's clock is the local `clock` in `createFlags`; timers for the stalemate can count on `dtMs` as the ground timer does. A carrier that goes down in the caution band sends its flag home at once — together with the wall this decides what a carrier pushed to the edge is worth.
- **The engine is stepped only while the match scores.** A flag falling when the match ends stays `falling` on the server through the results; pages keep counting, draw it reaching its floor and show it as down; the next warmup resets both flags. Nothing breaks, but the picture and the server disagree for those seconds.
- **Plan 04 (bots chase a falling flag).** `flags[team].p` is the flag's current point every step; it lands after `(p[1] − floor) / −vy` seconds; the catch cylinder is r 45, 5 below to 40 above that point. Bots already catch and return falling flags by accident, as they pick them up from the poles.
- **Tests with drops.** A pilot left inside a flag's cylinder returns or catches a new drop in the next step: move pilots out first (`flyTo(c, spawn)` in mp-server). A team's respawn disk reaches within 45 of its own pole (about 5 % of respawns), so a pilot who respawns during a check can return its own falling flag there — keep such pilots alive and parked.
- **Browser checks of flag drawing.** `_ctfApply(m)` goes through the handler the server's FLAG goes through. Wait for `room().sim` first, and park the other pilot (`holdAt(D, id, [400, 60, 0], …)`): a real FLAG replaces the injected state.
- **The browser suite takes about ten minutes** here; run it in the background and read its log rather than relying on a ten-minute foreground limit.
- **The carried cloth on the carrier's own screen** (plan 01's drawing) covers part of the view from the chase camera — logged in `deferred-items.md` for the playtest; the ribbons were moved to the wing tips for the same reason.
- **Plan 08 / wording.** The announcements say "catch it" and "fly through it to return it"; if the dialog texts explain CTF, use the same words.
- **Plan 11 (docs).** MULTIPLAYER.md needs the FLAG fields above, the fall rule (`max(4, height / 25)`, 30 s from landing, outside → home) and the radar markers.
- **CTF-03 stays unchecked in REQUIREMENTS.md** until plan 11 (which also declares it) has its summary: `requirements.ready-ids` reports it blocked.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 04-03 (stalemate artillery, the arena wall): the falling and ground states, the catch and the outside rule are in place and tested on the server.
- Open for the Phase 4 playtest: the plan's two-tab check (coverage D7), and the inherited assumption OQ 10 (arena ±800 × ±1000, caution 150), which sets where "outside the safe area" begins.

## Self-Check: PASSED

- Modified files exist: server/sim/flags.mjs, server/server.mjs, src/net/protocol.js, src/net/arena.js, src/mp/ctf.js, tests/mp-sim.mjs, tests/mp-server.mjs, tests/mp-browser.mjs
- Commits are ancestors of HEAD: 2500556, 3e07918 (measured: 2 commits since 09398a9)
- Golden fixtures untouched: `git diff --quiet HEAD -- tests/fixtures/` exits 0; package.json, package-lock.json and index.html unchanged

---
*Phase: 04-capture-the-flag-co-op-waves-and-rotation*
*Completed: 2026-10-10*
