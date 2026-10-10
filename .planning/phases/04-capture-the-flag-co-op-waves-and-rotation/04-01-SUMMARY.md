---
phase: 04-capture-the-flag-co-op-waves-and-rotation
plan: 01
subsystem: multiplayer
tags: [ctf, protocol-v13, arena-data, flag-engine, server-authority, match-lifecycle, world-generation, three.js]

# Dependency graph
requires:
  - phase: 01-server-run-bots-in-tdm
    provides: RoomSim / BotDirector, the World Manifest (server-side terrain heights), server-owned scoring
  - phase: 03-pilot-career-and-match-loop
    provides: the match lifecycle on the server tick (warmup / live / sudden / end), room rules (cleanRules), payXp
provides:
  - "protocol 13: MODES.ctf (objective, killScore, arena, per-mode rule defaults / bounds), MSG.FLAG, CTF_XP"
  - "src/net/arena.js: ARENAS.islands + arenaFor, keepOutSites, flagPole, arenaSpawn, arenaRespawn, zoneOf, insideCylinder"
  - "server/sim/flags.mjs: createFlags({ arena, heightAt }) — home / carried / ground on the match clock"
  - "server: room.flags, stepObjective, scoreCapture, dropFlag, the killScore gate, arena starts, WELCOME.arena + ctf, the warmup hold for objective rooms without a sim"
  - "src/mp/modeState.js (curMode, setCurrentMode, onModeChange, teamName) and src/mp/ctf.js (startCtf, updateCtf, _ctfDebug)"
  - "RULES.keepOut / RULES.hostileFire: the CTF world keeps bases 400 away from both flag sites and its armed units hold fire"
affects: [04-02, 04-03, 04-04, 04-05, 04-08, 04-09, 04-10, 04-11, 08-bedroom-ctf-map]

# Actuals (#2632) — estimateTokens scale: chars/4 over the realized diff (git diff fdb127f..b85521d, changed lines only)
actuals:
  tokens: 21600
  tasks: 3
  commits: 3
plan_head_before: fdb127fcc1773af1b6ef66c31d4702cb8e7d7707
plan_head_after: b85521df3141234d1c352528447a5722cc5a31f9

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A mode's objective is a MODES row key: the tick asks the row which engine to step (stepObjective), scoreDeath asks it whether a death scores (killScore), the client starts its module from the same row through curMode()"
    - "Arena numbers live in one data table (src/net/arena.js); helpers take the arena as an argument, the client draws from the copy WELCOME carries"
    - "Objective engines are pure and run on the match clock's own delta (advanceMatch returns it): no Date.now, no timers"
    - "World switches for a mode are RULES keys with single-player defaults, set only from compiled tables at load"

key-files:
  created:
    - src/net/arena.js
    - server/sim/flags.mjs
    - src/mp/ctf.js
    - src/mp/modeState.js
  modified:
    - src/net/protocol.js
    - server/server.mjs
    - src/mp/index.js
    - src/mp/bots.js
    - src/mp/rooms.js
    - src/game/rules.js
    - src/world/populate.js
    - src/ai.js
    - tests/mp-sim.mjs
    - tests/mp-server.mjs
    - tests/mp-browser.mjs

key-decisions:
  - "04-01: protocol 13; MODES.ctf carries objective 'ctf', killScore false, arena 'islands', defaults 3 captures / 10 min, score ceiling 10"
  - "04-01: cleanRules merges MATCH < the mode row's defaults < the server's match option (overrides), so a test server's limits still win over a mode row"
  - "04-01: a FLAG event's team is the flag's team, except for 'capture' (the team that scored); a FLAG without ev is a reset"
  - "04-01: the flag engine drops a carried flag whose carrier is missing from the step's planes or no longer alive, so a flag can never stay in the air"
  - "04-01: an objective room's warmup clock is held until room.sim exists; when it is released the server re-sends MATCH warmup so every countdown restarts"
  - "04-01: the carried flag copies its carrier's pose each frame (updateCtf, called after the planes move) instead of being re-parented to the plane"
  - "04-01: a CTF room's map differs from a TDM / single-player map of the same seed (keep-out r 400 around both flag sites); armed bases are scenery while the objective is ctf"

patterns-established:
  - "Objective by mode row: MODES[mode].objective / killScore / arena, read through curMode() on the client"
  - "Server tests fly a pilot by placing its accepted pose just outside a cylinder and sending one STATE into it (mp-server flyInto, mp-browser holdAt)"

requirements-completed: [CTF-01, CTF-02]

coverage:
  - id: D1
    description: "Server-owned flags: flying an enemy plane through a flag's pickup cylinder takes it; bringing it to the own flag while that one is exactly home scores a capture; no client message can claim a flag"
    requirement: CTF-01
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#flagsEmptyStep, flagsPickupAdjacency, flagsPickupOrdering, flagsCaptureNeedsHomeFlag, flagsDropAndReturn, flagsOrphanCarrierDrops"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#ctfWelcome, ctfNoClientClaim, ctfPickupByPose, ctfCaptureScores, ctfDropOnDown, ctfCarrierLeaveDrops, ctfJoinerSeesFlags"
        status: pass
    human_judgment: false
  - id: D2
    description: "CTF runs on the generic match lifecycle with captures as the score: default 3 captures / 10 minutes, the capture limit ends the match, kills and crashes are tallied but never move the score"
    requirement: CTF-02
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#ctfKillsDoNotScore, ctfCaptureLimitEnds"
        status: pass
      - kind: unit
        ref: "tests/mp-sim.mjs#ctfRulesDefaults"
        status: pass
    human_judgment: false
  - id: D3
    description: "Arena as data: ARENAS.islands (flags, starts, bounds ±800 × ±1000, caution, pickup, keepOut, routes) with pure helpers; WELCOME.arena carries the object the server plays by"
    requirement: CTF-01
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#arenaZones"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#ctfWelcome"
        status: pass
    human_judgment: false
  - id: D4
    description: "Protocol 13: a v12 client is turned away with 'protocol 12 ≠ server 13 — reload the page'; TDM bots are bit-identical (sim-bench checksums 8064f2ec and 48496a95)"
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#protocolV12Rejected"
        status: pass
      - kind: other
        ref: "node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json (and --team-size 8)"
        status: pass
    human_judgment: false
  - id: D5
    description: "An objective room's warmup waits for its sim: no World Manifest, no clock; the manifest starts the warmup and seats the poles on the real terrain; a TDM room is not held"
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#ctfWarmupWaitsForSim"
        status: pass
    human_judgment: false
  - id: D6
    description: "Every client draws both team flags where the server has them; the carried flag rides behind its carrier on the carrier's own screen and on a peer's; flag events are announced; the chip shows the capture score"
    requirement: CTF-01
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#ctfFlagsBuilt, ctfCarriedFlagFollows"
        status: pass
    human_judgment: false
  - id: D7
    description: "The CTF world: no base within 400 of a flag site on every client of the room (one map hash), the armed bases hold fire; TDM and single-player keep their map and their armed bases"
    requirement: CTF-01
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#ctfKeepOutApplied, ctfBasesHoldFire, tdmWorldUnchangedByKeepOut, spWorldRulesAtDefaults, worldHashMatches"
        status: pass
      - kind: e2e
        ref: "npm run test:browser -- aceTrace spNoMp startup"
        status: pass
    human_judgment: false
  - id: D8
    description: "Feel of the flags in flight: are they readable at speed, does the pickup cylinder feel like flying through the flag (the plan's two-tab human check)"
    requirement: CTF-01
    verification: []
    human_judgment: true
    rationale: "Readability at flight speed and the feel of the pickup radius cannot be asserted by a test; planned for the Phase 4 playtest (human_verify_mode end-of-phase)"

# Metrics
duration: 1h 20m
completed: 2026-10-10
status: complete
---

# Phase 4 Plan 01: Capture the flag — the tracer Summary

**Capture the flag end to end on protocol 13: a server-owned flag engine on the match clock (pickup by flying through, capture with the own flag home, 3 captures / 10 min), arena numbers as one data table sent to clients, team flags and the carried flag drawn on every screen, and a CTF map that keeps bases 400 units from both flag sites with silent guns.**

## Performance

- **Duration:** 1h 20m (the work itself; an earlier start of this dispatch stopped before any edit, see Issues Encountered)
- **Started:** 2026-10-10T17:06:01Z
- **Completed:** 2026-10-10T18:26:27Z
- **Tasks:** 3 of 3
- **Files modified:** 15 (4 created, 11 modified)

## Accomplishments

- A room of mode `ctf` scores captures on the server from accepted poses only; kills, crashes and collisions are tallied and never move the score; the match ends at the capture limit through the existing `checkLimits` / sudden death.
- `src/net/arena.js` is the one place the arena's numbers live; the server sends the arena object in WELCOME and the client builds from that copy.
- Both team flags stand at the arena's sites on every client; the carried flag rides behind its carrier (own plane, another player, a server bot) and every flag event is announced.
- The CTF world: bases are generated at least 400 (+ their own footprint) from both flag sites, identically on every client of the room, and hostile units do not fire; single-player and TDM generate and fight exactly as before.
- An objective room's warmup no longer runs without a World Manifest.

## Task Commits

1. **Task 1 (tracer): protocol 13 + arena data + flag engine + server wiring** — `ea26fd2` (feat)
2. **Task 2: the flags on every screen, modeState** — `b256a48` (feat)
3. **Task 3: RULES.keepOut at generation, RULES.hostileFire off in CTF** — `b85521d` (feat)

Tracer gate: Task 1's `<verify>` carries only `<automated>` and `human_verify_mode` is `end-of-phase`; it was re-run and passed before Task 2 started.

## Files Created/Modified

- `src/net/protocol.js` — `PROTOCOL_VERSION = 13`, the `ctf` row and its row keys, `cleanRules` per-mode defaults / bounds / `overrides`, `CTF_XP`, `MSG.FLAG`, the WELCOME doc (`arena`, `ctf`)
- `src/net/arena.js` (new) — `ARENAS.islands` and the pure helpers
- `server/sim/flags.mjs` (new) — `createFlags`, `GROUND_RETURN_MS`
- `server/server.mjs` — `room.flags`, `stepObjective`, `scoreCapture`, `dropFlag`, `sendFlags`, `advanceMatch` returns its delta and holds an objective room's warmup, the `killScore` gate, arena-aware `placeAtSpawn`, WELCOME `arena` + `ctf`, `rulesText` noun
- `src/mp/ctf.js` (new) — `startCtf`, `updateCtf`, `_ctfDebug`
- `src/mp/modeState.js` (new) — `curMode`, `setCurrentMode`, `onModeChange`, `teamName`
- `src/mp/index.js` — starts and updates ctf.js; team headings through `teamName`; `keepOut` / `hostileFire` in the load-time `setRules`
- `src/mp/bots.js` — `botGroup(id)`, `botName(id)`
- `src/mp/rooms.js` — `MODE_FIELDS.ctf`, `MODE_HINT.ctf`
- `src/game/rules.js` — `keepOut: []`, `hostileFire: true`
- `src/world/populate.js` — the keep-out term in `place()`'s predicate
- `src/ai.js` — `RULES.hostileFire &&` at both hostile fire sites
- `tests/mp-sim.mjs`, `tests/mp-server.mjs`, `tests/mp-browser.mjs` — the checks listed under Verification

`src/mp/mp.css` is in the plan's file list and was not changed (the plan allows that: no new class was needed).

## Verification

| Command | Result |
|---------|--------|
| `npm run lint` | pass (before every commit) |
| `npm run check` | pass — 139 modules, preload list unchanged (113 modules) |
| `npm run test:mp` (final HEAD) | pass — 237 PASS, 0 FAIL |
| `npm run test:sim` (final HEAD) | pass |
| `node tests/sim-bench.mjs --rooms 1 --seconds 10 --runs 2 --warmup 2 --json` | `"checksum":"8064f2ec"`; with `--team-size 8` `"checksum":"48496a95"` (before the Task 1 commit and on the final HEAD) |
| `npm run test:browser -- aceTrace spNoMp startup` (Task 3's code) | pass — 3 PASS |
| `npm run test:mp-browser`, Task 1 | pass — 56 PASS |
| `npm run test:mp-browser`, Task 2 | run 1: 1 FAIL (`ctfCarriedFlagFollows` — a real defect, deviation 5); run 2 after the fix: pass — 58 PASS |
| `npm run test:mp-browser`, Task 3 | run 1: 1 FAIL (`pickerCountsPlayersAndBots`, see Issues Encountered); run 2, same code: pass — 62 PASS |

Acceptance criteria of all three tasks were re-run as greps and hold. Two recorded numbers the plan asks for:

- `grep -c "randomRange\|Math.random" src/world/populate.js` — 6 before the keep-out edit, 6 after.
- Seed 4242: the TDM room's map hash is `15b0a289` (equal to `manifestHash` of `tests/fixtures/manifest-tdm-4242.json`); the CTF room's is `3857bf1a`, on both of its clients, with 0 world mismatches. Nearest base to a flag site: 537; nearest hostile ground unit: 516 (the research measured a tank group at 198 before the keep-out). All 18 bases were placed, none skipped.

New checks: mp-sim `flagsEmptyStep`, `flagsPickupAdjacency`, `flagsPickupOrdering`, `flagsCaptureNeedsHomeFlag`, `flagsDropAndReturn`, `flagsOrphanCarrierDrops`, `arenaZones`, `ctfRulesDefaults`; mp-server `protocolV12Rejected`, `ctfWelcome`, `ctfNoClientClaim`, `ctfPickupByPose`, `ctfCaptureScores`, `ctfKillsDoNotScore`, `ctfCaptureLimitEnds`, `ctfDropOnDown`, `ctfCarrierLeaveDrops`, `ctfJoinerSeesFlags`, `ctfWarmupWaitsForSim`; mp-browser `ctfFlagsBuilt`, `ctfCarriedFlagFollows`, `ctfKeepOutApplied`, `ctfBasesHoldFire`, `tdmWorldUnchangedByKeepOut`, `spWorldRulesAtDefaults`.

Not verified by this plan: the plan's two-tab human check (flag readability at flight speed, the feel of the pickup cylinder) — coverage D8, for the Phase 4 playtest.

## Decisions Made

- **Rule defaults order** — `MATCH` < the mode row's `defaults` < the server's `match` option. The plan's own test needs a test server's `timeLimitMs: 0` to win over the ctf row's 10 minutes, which the plan's two-level merge cannot do (deviation 1).
- **Capture events name the scoring team** in `ev.team`; every other flag event names the flag's team. Documented at `MSG.FLAG`.
- **The carried flag follows, it is not re-parented.** A remote plane's group can be disposed with its peer; a flag that copies the carrier's pose each frame has no such coupling. Visually the same.
- **`updateCtf` is called from index.js's frame hook**, after the remote planes and bots have moved (deviation 5).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `cleanRules` needed a third level so the server's `match` option still wins over a mode row**
- **Found during:** Task 1
- **Issue:** the plan's formula `{ ...defaults, ...MODES[mode].defaults }` makes the ctf row's 10 minutes override a test server's `timeLimitMs: 0`, while the plan's own `ctfWelcome` check expects `WELCOME.timeLimitMs === 0` "because the test server overrides it".
- **Fix:** `cleanRules(raw, { caps, defaults, overrides }, mode)` and `defaultRules(caps, defaults, mode, overrides)`; the server passes its `match` option as `overrides`. With no row defaults every existing call returns what it did.
- **Files modified:** src/net/protocol.js, server/server.mjs
- **Verification:** mp-sim `ctfRulesDefaults`, mp-server `ctfWelcome`, `roomsListDefaults`
- **Committed in:** ea26fd2

**2. [Rule 2 - Missing critical] The flag engine drops a flag whose carrier is gone**
- **Found during:** Task 1
- **Issue:** a carried flag whose carrier disappears without a `drop()` call would stay "carried" for the rest of the match, and the other team could never capture (its own flag would never be home).
- **Fix:** `step()` puts such a flag on the ground (a `drop` event) when its carrier is missing from the planes or not alive. The explicit drops on down / leave / trim stay as planned.
- **Files modified:** server/sim/flags.mjs
- **Verification:** mp-sim `flagsOrphanCarrierDrops`
- **Committed in:** ea26fd2

**3. [Rule 2 - Missing critical] MATCH warmup is sent again when the warmup hold is released**
- **Found during:** Task 1
- **Issue:** clients count the warmup down locally from the MATCH message; after a hold their countdown would reach zero long before the server goes live.
- **Fix:** `startSim` re-broadcasts MATCH (same phase, so the client only resyncs its clock) and logs the release.
- **Files modified:** server/server.mjs
- **Verification:** mp-server `ctfWarmupWaitsForSim` (`resync.left === 300`)
- **Committed in:** ea26fd2

**4. [Rule 2 - CLAUDE.md quality gate] The picker's ctf entries and test expectations moved from Task 2 into Task 1's commit**
- **Found during:** Task 1
- **Issue:** the moment `MODES.ctf` exists the room picker lists it and `padCreateRoomAdjust` steps onto it, so `npm run test:mp-browser` would be red at Task 1's commit (project rule: the relevant suites pass before every commit).
- **Fix:** `MODE_FIELDS.ctf` / `MODE_HINT.ctf` (src/mp/rooms.js) and the two expectation lines in tests/mp-browser.mjs went into Task 1's commit; the full browser suite was run before it.
- **Files modified:** src/mp/rooms.js, tests/mp-browser.mjs
- **Committed in:** ea26fd2

**5. [Rule 1 - Bug] The carried flag trailed a remote carrier by one frame**
- **Found during:** Task 2 (`ctfCarriedFlagFollows` failed in the first full browser run)
- **Issue:** ctf.js's own `frame` hook was registered before index.js's, so it placed the flag from the carrier's pose of the previous frame; on a slow page that is a visible gap (in the failing run the flag was drawn where the carrier had been before a jump).
- **Fix:** `updateCtf(rawDelta)` is exported and called from index.js's frame hook after `updateRemotePlanes` and `updateBots`; ctf.js registers no frame hook.
- **Files modified:** src/mp/ctf.js, src/mp/index.js
- **Verification:** `ctfCarriedFlagFollows` reads the flag and the peer's plane in one frame: the flag is exactly the offset behind it; the full suite then passed
- **Committed in:** b256a48

**6. [Rule 3 - Blocking] The manifest fixture has no `hash` field**
- **Found during:** Task 3
- **Issue:** the plan compares the TDM room's hash with "the `hash` field of tests/fixtures/manifest-tdm-4242.json"; the fixture is a bare manifest (`v, seed, mode, fields, units, pickups`).
- **Fix:** `tdmWorldUnchangedByKeepOut` computes `manifestHash(fixture)` (src/net/hash.js), the same function the server uses. The fixture is unchanged.
- **Files modified:** tests/mp-browser.mjs
- **Committed in:** b85521d

### Other differences from the plan's text

- **Checks beyond the plan:** `flagsOrphanCarrierDrops`, `ctfRulesDefaults`, `ctfNoClientClaim` (threat T-04-01), `ctfBasesHoldFire` (the hostile-fire gate, both ways), `spWorldRulesAtDefaults` (the prohibition that a single-player page never sees either switch move).
- **`ctfCarriedFlagFollows` uses two pilots with `ts=1`** instead of one pilot. With bots in the room the test cannot be deterministic (today's bots fly TDM patterns and take flags by accident), and the second pilot also proves the plan's "the other tab sees it on your plane". The pilot's plane is placed by putting the server's accepted pose there first: a jump across the map is never an accepted report.
- **ctf.js imports** only what it uses (`zoneOf`, `waterLevel`, `flagTopY` from the plan's import list are not needed yet).

---

**Total deviations:** 6 auto-fixed (2 bugs, 3 missing critical incl. the quality-gate reorder, 1 blocking)
**Impact on plan:** none on scope; every artifact and truth of the plan is delivered. One API differs from the plan's text: `cleanRules` / `defaultRules` take `overrides`.

## Issues Encountered

- **The first start of this dispatch stopped before any edit.** The executor's pre-commit assertion refused commits on `master` (the default branch) because `git.allow_default_branch_commits` was not set. It was reported as a blocker; the coordinator relayed the owner's choice to keep the single trunk and set the key in `.planning/config.json`; the assertion then passed and has been run before every commit of this plan.
- **`pickerCountsPlayersAndBots` failed once** in Task 3's first full browser run and passed in the rerun on the same code. Cause, from the code: the picker expects the PvP room's Ace Hunt ace to be alive; that room is unseeded, its players are invulnerable, and after a crash the host launches the next ace only 25 s later. The PvP path is not touched by this plan. Logged in `deferred-items.md`; not fixed here.

## Known Stubs

None. (`setCurrentMode` / `onModeChange` have no caller yet by design: plan 10 wires the MODE message.)

## Notes for later plans

- **Bots are still TDM bots in a CTF room (plans 03, 04).** They start at TDM's team starts (z = ±1100, outside the arena's z bound of 1000), rally to the centre pole and patrol a 700 radius, so they pick up and even capture flags by accident. Any test that needs deterministic flags must keep bots away (`ts=1` with two humans) or reset the flags first.
- **`stepObjective` runs before `sim.advance` in the tick**, so the bots' poses it sees are one tick (50 ms) old. The planes list must contain every living carrier on every step: a carrier left out of it is dropped by the engine.
- **Plan 02 (parachute):** route every drop through `toGround` in flags.mjs (the explicit `drop(key)` and the orphan rule share it). A flag on the ground today lies at terrain / water + 1, and its pickup cylinder is 5 below to 40 above that point — a plane must fly very low to touch it.
- **Plan 03 (wall, zones):** `arenaRespawn` can land in the caution band (the respawn disk reaches |z| = 970; safe ends at 850). `zoneOf` includes the bound itself in 'caution'.
- **Plan 08 (dialog wording):** the Create-room form's score field still defaults to `MATCH.scoreLimit` (30) and its time field to 8 min for every mode; for ctf the server clamps 30 to 10 captures. `rulesLine` in rooms.js and match.js still say "kills" ("SUDDEN DEATH — next kill wins"). Use `MODES[mode].defaults` / `bounds` there.
- **Plan 09 / 10 (rotation):** `MODES[room.mode]` is read directly in `stepObjective`, `advanceMatch`, `scoreDeath`, `placeAtSpawn`, `rulesText` and WELCOME — the sweep to `modeOf(room)` covers them. On the client, `startCtf` runs only when the page's own mode has objective 'ctf' at load, and the two masts stay solid obstacles once built; a mode switch must hide the flags and take the masts out of `obstacles`. `RULES.hostileFire` is set once at load.
- **Test servers:** a `match` option's `scoreLimit` / `timeLimitMs` now override a mode row too (`NO_LIFECYCLE` gives a ctf room a limit of 1000).
- **Wire facts:** a FLAG without `ev` is a reset (warmup, the World Manifest arriving); `ev.team` of a capture is the scoring team; a flag key is `p<id>` for a human and the bot's id (`b<n>`) for a server bot — `botName(id)` / `botGroup(id)` in bots.js resolve it.
- **Seed 4242 in CTF:** the Blue site stands on an islet (pole base −3.75), the Red site floats on the water (−49.5); the map hash is `3857bf1a`.
- **Docs:** MULTIPLAYER.md still describes protocol 12 (plan 11).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ready for 04-02 (parachute and catch): the engine's states, `drop`, the FLAG message and the client's carried-flag drawing are in place.
- Open for the Phase 4 playtest: the four flagged assumptions of the plan (OQ 8–11) and the flag readability check (coverage D8).

## Self-Check: PASSED

- Created files exist: src/net/arena.js, server/sim/flags.mjs, src/mp/ctf.js, src/mp/modeState.js
- Commits are ancestors of HEAD: ea26fd2, b256a48, b85521d (measured: 3 commits since fdb127f)
- Golden fixtures untouched: `git diff --quiet HEAD -- tests/fixtures/ace-trace.json tests/fixtures/manifest-tdm-4242.json` exits 0; package.json, package-lock.json and index.html unchanged

---
*Phase: 04-capture-the-flag-co-op-waves-and-rotation*
*Completed: 2026-10-10*
