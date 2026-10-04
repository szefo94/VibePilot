---
phase: 03-pilot-career-and-match-loop
plan: 09
subsystem: multiplayer-rooms
tags: [room-rules, room-caps, create-room-dialog, nemesis, server-bots, tdm, pvp]
status: complete

requires:
  - phase: 03-01
    provides: "src/career/career.js nemesis(); src/career/catalog.js ACE_CALLSIGNS"
  - phase: 03-02
    provides: "server/server.mjs limits(room) seam reading room.rules, matchMsg, enterPhase('warmup') → director.restart()"
  - phase: 03-07
    provides: "medal tracker and ledger reset at warmup (a renamed bot starts with empty stats)"
provides:
  - "src/net/protocol.js — ROOM_CAPS { teamSize: 5, humans: 10 } (the one constant 02-08 replaces), RULE_BOUNDS, cleanRules(raw, { caps, defaults }, mode), defaultRules(caps, defaults, mode), rulesWire(rules); HELLO rules / nem and WELCOME rules documented"
  - "server/server.mjs — startMpServer({ roomCaps }); room.rules from the creating HELLO of a non-default room; limits(room) from room.rules; per-room 'both teams full' / 'room full' and team pick; /rooms rows rules + max, top-level caps; WELCOME.rules; c.nem; wantedNames(room) to director.sync and director.restart"
  - "src/net/net.js — HELLO.rules from the sl / tl / ts / mh URL parameters; HELLO.nem from nemesis()"
  - "src/mp/rooms.js — Create-room dialog (score limit, time limit or none, pilots per team, max humans) clamped to /rooms caps, fields per mode, 'Server maximum' hint; roomUrl(mode, room, rules); rules line on each row"
  - "src/net/callsigns.js — cleanNemesis(name)"
  - "server/sim/botDirector.mjs — sync(humansPerTeam, now, humanNames, wanted) and restart(wanted, humanNames)"
  - "server/sim/roomSim.mjs — renameBot(id, name)"
affects: [02-08 (replaces ROOM_CAPS from the Pi measurements), 03-10 (MP nemesis callout, skull and bonus)]

actuals:
  tokens: 20200
  tasks: 3
  commits: 4
plan_head_before: 7085f7f2d41808148540ae1f708d8e7a1aa7760e
plan_head_after: df6209842fb6c1de23d03f08617ce76ddae43b5d

tech-stack:
  added: []
  patterns:
    - "Room-scoped rules: every room carries room.rules (the creator's, or the defaults within the caps); joins, bot fill and the lifecycle read it instead of globals"
    - "Untrusted client values that shape a shared room are read only on the creating HELLO (same as the bench bts) and clamped by one shared pure function"
    - "Names a client may give a server bot come from a closed set (pool + SP aces), canonicalised; a rename happens only at bot creation or a fresh match"

key-files:
  created: []
  modified:
    - src/net/protocol.js
    - server/server.mjs
    - src/net/net.js
    - src/mp/rooms.js
    - src/mp/mp.css
    - src/mp/bots.js
    - src/net/callsigns.js
    - server/sim/botDirector.mjs
    - server/sim/roomSim.mjs
    - tests/mp-server.mjs
    - tests/mp-sim.mjs
    - tests/mp-browser.mjs
    - MULTIPLAYER.md

key-decisions:
  - "03-09: a missing timeLimit (tl) takes the server's timeLimitMs as-is (not rounded to minutes), and a missing score limit the server's scoreLimit unclamped, so test servers with scoreLimit 1000 / timeLimitMs 0 keep their behaviour; only values a creator sends are clamped to 1..200 and 0/1..30 min"
  - "03-09: in TDM 'both teams full' is checked before 'room full', so a room whose humans fill both teams says why (with mh = 2 × ts both hold at once)"
  - "03-09: every room now has room.teamSize from its rules (the bench bts still overrides after it), so debugRoom().teamSize is 5 for a plain room instead of undefined"
  - "03-09: roomCaps is normalised at start: whole numbers ≥ 1, humans never above LIMITS.maxPlayers (the protocol-wide ceiling and spawn-slot range), team size at most 64"
  - "03-09: restart(wanted) renames the ace to the first wanted name no other bot or human holds (its own name counts as free); when that is already its name nothing changes"
  - "03-09: the room link only carries the rule fields its mode uses (TDM all four, PvP sl/tl/mh, co-op and skies mh)"

patterns-established:
  - "Server tests for per-room limits open each room with its own rules on one server and read WELCOME.rules, /rooms rows and debugRoom"

requirements-completed: [MATCH-07, MATCH-08, PROF-05]

coverage:
  - id: D1
    description: "A new room's creator sets score and time limits (or none); the lifecycle, WELCOME and /rooms use them; clamps at 0/1/200/201 and 0/30/31 min; non-numeric → defaults; lobby rooms and joiners can't change them"
    requirement: MATCH-07
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#roomRules, rulesClampScoreTime, rulesIgnoredOnLobby, rulesIgnoredForJoiner"
        status: pass
    human_judgment: false
  - id: D2
    description: "Pilots per team and max humans within ROOM_CAPS (or the roomCaps option, published as /rooms caps); joins refused at the room's maxHumans ('room full') and when both teams hold teamSize ('both teams full'); bots fill to teamSize"
    requirement: MATCH-08
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#roomCapsClamp, joinRefusedAtRoomMax, teamSizeFill, bothTeamsFull, roomCap, roomsListDefaults, roomsListCounts, benchTeamSizeOverride, benchTeamSizeNeedsBench"
        status: pass
    human_judgment: false
  - id: D3
    description: "The Create-room dialog sends the rules on the new room's link into HELLO.rules; the picker row shows '12 kills · 5 min · 3 v 3' and '1 / 6 players'"
    requirement: MATCH-07
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#createRoomDialog, pickerListsEveryMode, pickerCountsPlayersAndBots, noPageErrors"
        status: pass
    human_judgment: false
  - id: D4
    description: "Dialog usability and layout on desktop and a phone in landscape (fields hidden per mode, limits within the server maximum)"
    requirement: MATCH-08
    human_judgment: true
    rationale: "The plan's human-check: form usability and phone layout can't be asserted by a test"
  - id: D5
    description: "A pilot's nemesis (HELLO.nem, pool or SP ace callsign only) names the enemy team's ★★★ bot at its creation or the next warmup, never mid-match and never after a human; no nem → the same draws as before"
    requirement: PROF-05
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#directorWantedNames, directorNoWantedSameNames"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#nemesisName, nemesisRejectsFreeText, nemesisAtWarmup, tdmServerBots, botLeavesForPlayer, botRespawns"
        status: pass
    human_judgment: false
  - id: D6
    description: "Single-player stays bit-exact and loads no multiplayer code"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace, spNoMp, nemesisSp"
        status: pass
    human_judgment: false

duration: 34 min
completed: 2026-10-04
---

# Phase 3 Plan 09: Room rules and caps, and the nemesis returning in multiplayer Summary

**The room picker's Create-room dialog now sets a new room's score limit, time limit (or none), pilots per team and max humans, clamped to one server constant (`ROOM_CAPS`, 5 v 5 / 10 humans). The server reads them only from the HELLO that creates a non-default room, and joins, bot fill and the match lifecycle all use them. A pilot's nemesis, if it is a known bot or ace callsign, comes back by name as the enemy team's ★★★ ace.**

## Performance

- **Duration:** about 34 min
- **Started:** 2026-10-04T16:57:14Z
- **Completed:** 2026-10-04T17:31:16Z
- **Tasks:** 3 (1 tracer, 1 auto, 1 TDD)
- **Files modified:** 13

## Accomplishments

- **Room rules end to end.** `cleanRules` in `src/net/protocol.js` turns the wire fields `{ sl, tl, ts, mh }` into `{ scoreLimit, timeLimitMs, teamSize, maxHumans }`: rounded, clamped, and a missing or junk value takes the default.
  - The server sets `room.rules` when a room is created, and `limits(room)` reads it.
  - `WELCOME.rules`, the `/rooms` rows (`rules`, `max`) and `/rooms` `caps` publish them.
  - A creator's rules are logged once (`⚙ tdm:<room> rules 12 kills · 5 min · 3 v 3 · 6 humans`).
- **One cap constant.** `ROOM_CAPS = { teamSize: 5, humans: 10 }` is the only cap value; `startMpServer({ roomCaps })` overrides it. Joins refuse `'both teams full'` and `'room full'` against the room's own numbers, the team pick never chooses a full team, and bots fill each team to its `teamSize`. The old global `TEAM_SIZE` join check is gone.
- **Create-room dialog.** New fields: score limit, time limit (No limit / 3–30 min), pilots per team and max humans. Each mode shows only the fields it uses. Values clamp to the caps from the last `/rooms` answer as they change and on submit. A "Server maximum: 5 a side · 10 humans" hint sits under the form. Each row shows "30 kills · 8 min · 5 v 5" (TDM) or "8 min · 30 kills" (PvP) and "n / max players". The form wraps onto one or two rows for a phone in landscape.
- **The nemesis returns.**
  - `cleanNemesis` accepts only the 400 pool callsigns and the 7 SP ace callsigns, and returns the canonical spelling.
  - `net.js` sends `nem` from the career's `nemesis()`.
  - The server builds `wantedNames(room)`: the other team's nemeses, never a name a human in the room flies under.
  - The director gives a wanted name to a team's ace slot when that bot is created (no rng draw), or renames the ace at the next warmup with `renameBot`. With no `nem` the bots draw exactly as before.
- **MULTIPLAYER.md** documents the room rules (who sets them, clamps, wire fields), `ROOM_CAPS` and `roomCaps` (to be replaced by 02-08), `/rooms` rules and caps, the URL parameters, nemesis naming, a development-plan line and a log entry.

## Task Commits

1. **Task 1: the creator sets score and time limits (tracer)**: `7ee4056` (feat)
2. **Task 2: pilots per team and max humans within the cap**: `03c84f6` (feat)
3. **Task 3: the nemesis returns as the enemy ace**: `52dfe40` (test, RED), `df62098` (feat, GREEN)

## Files Created/Modified

- `src/net/protocol.js`: ROOM_CAPS, RULE_BOUNDS, cleanRules, defaultRules, rulesWire; HELLO and WELCOME docs
- `server/server.mjs`: roomCaps option, room.rules, limits from rules, per-room join checks, /rooms rules and caps, WELCOME.rules, c.nem, wantedNames
- `src/net/net.js`: HELLO.rules from the URL, HELLO.nem from the career
- `src/mp/rooms.js`: Create-room dialog, caps from /rooms, rules on the link and on each row
- `src/mp/mp.css`: dialog fields, caps hint, rules line, touch sizes
- `src/mp/bots.js`: a bot renamed in the roster is redrawn with its new name tag
- `src/net/callsigns.js`: cleanNemesis
- `server/sim/botDirector.mjs`: wanted names at creation and restart
- `server/sim/roomSim.mjs`: renameBot
- `tests/mp-server.mjs`: 11 new checks; bench size expectations now the rules' 5
- `tests/mp-sim.mjs`: directorWantedNames, directorNoWantedSameNames
- `tests/mp-browser.mjs`: createRoomDialog
- `MULTIPLAYER.md`: room rules, caps, nemesis naming, log

## Decisions Made

See `key-decisions` in the frontmatter. The two that matter most:
- Only values a creator actually sends are clamped. Missing ones take the server's own defaults unchanged, so the test servers' `scoreLimit: 1000` / `timeLimitMs: 0` behave as before.
- In TDM, "both teams full" is checked before "room full".

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A renamed bot kept its old name tag in the browser**
- **Found during:** Task 3
- **Issue:** `src/mp/bots.js` `setRoster` updated only the level and max HP of a bot it was already drawing. A bot renamed at warmup (same id) would keep its old name tag, so the nemesis would not show by name in the sky.
- **Fix:** When the roster's name differs from the drawn bot's, the bot is removed and rebuilt on the next SNAP with its new tag. This is one line, in a file outside `files_modified`.
- **Files modified:** src/mp/bots.js
- **Commit:** df62098

**2. [Rule 3 - Blocking] Bench test expectations of `teamSize`**
- **Found during:** Task 1
- **Issue:** `benchTeamSizeOverride` and `benchTeamSizeNeedsBench` expected `debugRoom().teamSize === undefined` for a room without `bts`. Every room now takes `teamSize` from its rules, as the plan's action specifies.
- **Fix:** The checks now expect 5 (`ROOM_CAPS.teamSize`). The bench override (20) is unchanged.
- **Files modified:** tests/mp-server.mjs
- **Commit:** 7ee4056

**3. [Rule 2 - Coverage/docs] Nemesis naming documented in MULTIPLAYER.md in Task 3**
- **Found during:** Task 3
- **Issue:** The plan's artifact list names "MULTIPLAYER.md → room rules, caps, nemesis naming", but Task 3's file list leaves MULTIPLAYER.md out.
- **Fix:** Added one paragraph on nemesis naming in the server-bots section, in the Task 3 commit.
- **Commit:** df62098

**4. [Rule 2 - Robustness] roomCaps normalised and director.restart takes humanNames**
- **Found during:** Task 2 / Task 3
- **Issue:** A `roomCaps` value that is not a whole number, or humans above `LIMITS.maxPlayers`, would break the clamps and the spawn-slot range. The director's restart had no way to skip a wanted name that a human holds.
- **Fix:** `roomCaps` is normalised at server start: whole numbers ≥ 1, humans ≤ `LIMITS.maxPlayers`, team size ≤ 64. `restart(wanted, humanNames)`; the server passes the room's human names, and `wantedNames` also leaves them out.
- **Files modified:** server/server.mjs, server/sim/botDirector.mjs
- **Commits:** 7ee4056, df62098

**Total deviations:** 4 auto-fixed (1 bug, 1 blocking, 2 coverage/robustness). **Impact:** none on scope; one small client file outside the list was touched for correctness.

## TDD Gate Compliance

Task 3 (`tdd="true"`): RED commit `52dfe40` (directorWantedNames, nemesisName, nemesisRejectsFreeText and nemesisAtWarmup failed; directorNoWantedSameNames passed already as the no-change guard) → GREEN commit `df62098` (all pass). No refactor commit was needed.

## Issues Encountered

None. Every suite passed on the first run; none of the known flaky checks failed.

## Known Stubs

None. The multiplayer nemesis callout, skull and bonus belong to 03-10 by plan.

## Verification

- `npm run lint`: clean
- `npm run test:mp`: exit 0, 214 PASS, 0 FAIL (mp-server and mp-sim)
- `npm run test:mp-browser` (BROWSER_PATH set): all passed, including createRoomDialog, tdmServerFillsTeams and noPageErrors (run after Task 2 and again after Task 3)
- `npm run test:browser`: all passed: aceTrace (exact), spNoMp (no src/mp or src/net requests in SP), nemesisSp
- Acceptance greps: `export const ROOM_CAPS` 1, `export function cleanRules` 1, `cleanRules(` in server 1, `caps: roomCaps` 2, `room.rules.maxHumans` ≥ 1, `n(0) >= TEAM_SIZE` 0, `export function cleanNemesis` 1, `function renameBot` 1, `nem: nemesis()` 1
- No real IPs or domains added (tests use 127.0.0.1 and placeholder hostnames only)

## Next Phase Readiness

Ready for 03-10 (the multiplayer nemesis callout, red skull and bonus: the enemy ace now carries the name). Phase 2's 02-08 replaces `ROOM_CAPS` (or passes `roomCaps`) once the Pi is measured.

## Self-Check: PASSED
