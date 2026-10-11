---
phase: 08-bedroom-ctf-map
plan: 05
subsystem: net
tags: [protocol, rules, rotation, arena, bedroom, ctf, whitelist, hash, wire]

# Dependency graph
requires:
  - phase: 08-bedroom-ctf-map
    provides: "Plan 01 - ARENAS.bedroom (authored, solid) and the authored data module; Plans 03 and 04 - routes, passages and the eleven landing spots the hash has to cover"
  - phase: 04-capture-the-flag-co-op-waves-and-rotation
    provides: "cleanRules / rulesWire, the rotation's rot string and its cleaner, the ARENAS table and arenaFor, protocol 13"
provides:
  - "src/net/protocol.js - PROTOCOL_VERSION 14, MODES.ctf.maps, LOBBY_RULES, cleanRules' map, rulesWire's map, the message docs (HELLO.rules.map, the WELCOME / MODE arena descriptor, DOWN solid)"
  - "src/net/rotation.js - the ctf step's fifth number: the map's index"
  - "src/net/arena.js - arenaFor(modeRow, rules), arenaWire(arena), arenaHash(arena), keepOutSites([] for an authored arena)"
  - "tests/mp-sim.mjs - mapRuleWhitelist, mapRuleWire, rotationMapField, lobbyRules, protocolVersion14, arenaForRules, arenaWireShape, arenaHashStable, keepOutAuthored"
  - "tests/mp-server.mjs - protocolV13Rejected"
affects: [08-06, 08-07, 08.1]

# Actuals
actuals:
  tokens: 14100      # chars/4 over the realized diff (git diff plan_head_before..plan_head_after = 56291 chars)
  tasks: 2
  commits: 5
plan_head_before: d29f79e8ed8a57e37b41ef112205b3507f35c871
plan_head_after: ff60e0edc70188f5a5a8765879db88758fceb291

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A client's choice among server data is a whitelist by Array.includes on the mode row's own list, or a range-checked index into it; the client's string is never a key of any object"
    - "Heavy authored data stays off the wire: the server sends a small descriptor with a content hash, the client reads the rest from its own module by id and compares"
    - "A canonical string for a hash: explicit key order, every number through toFixed(2), a negative zero written as zero"

key-files:
  created:
    - .planning/phases/08-bedroom-ctf-map/deferred-items.md
  modified:
    - src/net/protocol.js
    - src/net/rotation.js
    - src/net/arena.js
    - tests/mp-sim.mjs
    - tests/mp-server.mjs
    - tests/mp-browser.mjs

key-decisions:
  - "A ctf room's arena is the cleaned rule rules.map: one of MODES.ctf.maps by name, or by its index (a number or numeric string, the rot string's form); anything else is the mode's own arena, the islands"
  - "LOBBY_RULES.ctf.map is 'bedroom' as data; the default rotation is untouched and its ctf step cleans to the islands (D-24)"
  - "arenaWire strips routes, passages and landings whole, with solids, room and fan: the landing disks are not sent - a client reads them from its own copy of the module, which the hash vouches for"
  - "arenaWire's cache is keyed by the row object (a WeakMap), not by the arena's id, and the descriptor is frozen"
  - "arenaHash writes a negative zero as zero, so a value a hair below zero hashes as the zero it rounds to"
  - "tests/mp-browser.mjs ctfCreateRoomLabel now expects map 'islands' in a ctf room's rules - a file outside the plan's list, changed because the Map rule made its whole-object comparison stale"

patterns-established:
  - "rules.map on every ctf room and every ctf step, on the islands too: a comparison of a ctf room's whole rules object names it"
  - "ctfStep(...nums) in tests/mp-sim.mjs builds a rot step from its numbers, so no test counts dots"

requirements-completed: [MATCH-05]

coverage:
  - id: D1
    description: "A ctf room's map is a whitelisted, defaulted rule: by name or by index, every other value the mode's own arena; rooms of other modes have no such key; GET /rooms and MODE carry it and the wire form reads back"
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#mapRuleWhitelist"
        status: pass
      - kind: unit
        ref: "tests/mp-sim.mjs#mapRuleWire"
        status: pass
    human_judgment: false
  - id: D2
    description: "A rotation's ctf step names its map with a fifth number; a four-number step stays valid, a six-number one is refused whole; the default rotation is unchanged and its ctf step plays the islands"
    requirement: MATCH-05
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#rotationMapField"
        status: pass
      - kind: unit
        ref: "tests/mp-sim.mjs#cleanRotationClamps"
        status: pass
    human_judgment: false
  - id: D3
    description: "LOBBY_RULES names the bedroom for the ctf lobby and has no entry for any other mode"
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#lobbyRules"
        status: pass
    human_judgment: false
  - id: D4
    description: "Protocol 14: a client that says v 13 is rejected over a real socket with 'protocol 13 ≠ server 14 — reload the page', and the rest of the server suite passes with 14"
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#protocolVersion14"
        status: pass
      - kind: integration
        ref: "tests/mp-server.mjs#protocolV13Rejected"
        status: pass
    human_judgment: false
  - id: D5
    description: "arenaFor picks the arena from the cleaned rule of a row that lists maps; a one-argument call and every other row answer what they did"
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#arenaForRules"
        status: pass
    human_judgment: false
  - id: D6
    description: "arenaWire is the islands row itself and, for the bedroom, a 347-byte descriptor with no heavy data and the content hash; arenaHash changes with any of 40 edits across the room's data and not with float noise"
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#arenaWireShape"
        status: pass
      - kind: unit
        ref: "tests/mp-sim.mjs#arenaHashStable"
        status: pass
    human_judgment: false
  - id: D7
    description: "keepOutSites of an authored arena is empty; the islands keep their two disks of 400"
    verification:
      - kind: unit
        ref: "tests/mp-sim.mjs#keepOutAuthored"
        status: pass
    human_judgment: false
  - id: D8
    description: "No simulation behaviour moved: the islands report is byte-identical, both capture-rate gates print the lines they did, golden aceTrace and spNoMp pass"
    verification:
      - kind: other
        ref: "node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json | md5 | grep -x ab2bf8692043c9727a8da49a368eb828"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#bedroomCaptureRate"
        status: pass
      - kind: integration
        ref: "tests/mp-sim.mjs#ctfCaptureRate"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
    human_judgment: false
  - id: D9
    description: "The islands client against the protocol-14 server in the browser: the multiplayer browser suite did not finish clean - two runs on this tree, 83 of 84 each, a different rotation check failing in each"
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs (whole suite, run 1: FAIL rotationCycleScreen; run 2: FAIL rotationSwitchOnClient)"
        status: fail
    human_judgment: true
    rationale: "Both failed reads sit on page timing this plan did not change, and the tree before the plan failed a third check in its one run, but none of that is a clean run. Whether to fix the two checks before the phase gate (plan 07 needs the suite at exit 0) is a call for the orchestrator or the owner"

# Metrics
duration: 91min
completed: 2026-10-11
status: complete
---

# Phase 8 Plan 05: The Map rule and protocol 14 Summary

**A capture-the-flag room's arena is now a cleaned, whitelisted rule (`rules.map`, by name or by the index a rotation's `rot` string carries), `arenaFor` reads it, the bedroom travels as a 347-byte descriptor with the content hash `6ae6188f` of its 9.9 KB of authored data, and the protocol is 14 - with the islands report byte-identical and both capture-rate gates printing the lines they did.**

## Performance

- **Duration:** 91 min, of which about 70 min are three runs of the multiplayer browser suite (see Issues Encountered)
- **Started:** 2026-10-11T18:47:00Z
- **Completed:** 2026-10-11T20:18:00Z
- **Tasks:** 2 (both with TDD)
- **Files modified:** 6 (5 of the plan's, 1 outside it) and 1 created (deferred-items.md)
- **Model:** opus (`src/net/protocol.js`)

## Accomplishments

- **D-14, the rule.** `MODES.ctf.maps` is `['islands', 'bedroom']`. `cleanRules` gives every ctf room a `map`: the name when it is one of those, the entry at an index when the value is a number or numeric string that rounds to one, the mode's own arena for everything else (31 hostile values are held to that, among them `__proto__`, `constructor`, objects with their own `toString` or `valueOf`, near misses such as `' bedroom'` and `'Bedroom'`). Rooms of other modes have no such key. `rulesWire` carries the name, and the wire form cleans back to the same rules.
- **D-14, the lobby.** `LOBBY_RULES` is `{ ctf: { map: 'bedroom' } }`, frozen, with no entry for any other mode.
- **D-15, the rotation.** A ctf step's fifth number is the map's index: `ctf.3.10.5.10.1`. A four-number step stays valid (the islands), a six-number one is refused whole, tdm and coop steps gained nothing.
- **D-24.** `DEFAULT_ROTATION` is the three frozen bare steps it was; its ctf step cleans to the islands.
- **Protocol 14**, with the message docs. Over a real socket a `v: 13` client gets `protocol 13 ≠ server 14 — reload the page`.
- **The shared helpers for plan 06.** `arenaFor(modeRow, rules)`, `arenaWire`, `arenaHash`, and `keepOutSites` returning `[]` for an authored arena.
- **Nothing in the simulation moved.** The islands md5 holds, `ctfCaptureRate` and `bedroomCaptureRate` print the same lines as on the starting tree (their `ms` aside), `tests/fixtures/ace-trace.json` is untouched.

## Task Commits

1. **Task 1: the Map rule, the rot field, LOBBY_RULES, protocol 14** - RED `784c17c` (test), GREEN `89dea1b` (feat; `tests/mp-server.mjs` moved with the constant in this commit, as the plan asks)
2. **Task 2: arenaFor with rules, arenaWire, arenaHash, the authored keep-out** - RED `a7ed4a9` (test), GREEN `1db1ebb` (feat)
3. **Deviation 1: the browser suite's stale expectation** - `ff60e0e` (fix)

No refactor commit was needed.

## The numbers the plan asked for

- **The bedroom descriptor's JSON length: 347 bytes** (the plan's bound: under 1200). The whole row is 9877 bytes; the islands row is 364.
- **Its hash: `6ae6188f`** (`arenaHash(ARENAS.bedroom)` on this tree; the islands row hashes to `cfa2a023`).
- The descriptor, whole: `{"id":"bedroom","floor":-50,"ceiling":775,"flags":[{"x":0,"z":-650,"y":115},{"x":0,"z":650,"y":247}],"starts":{"back":70,"abreast":30,"y":450},"respawn":{"radius":60,"dy":30,"yaw":0.4},"bounds":{"x":412,"z":825},"caution":0,"softInset":40,"groundMargin":18,"patrolY":450,"pickup":{"r":40,"above":40},"authored":true,"solid":true,"hash":"6ae6188f"}`

### The hash against the data as it is now

Plan 01's note said the `toFixed(2)` replacer covers the solids' unrounded yaws and two-decimal centres. Checked on this tree, after plans 03 and 04 changed `src/sim/bedroom.js`:

- The canonical string is 14038 characters and holds 890 numbers. Nine of them have more than two decimals: the yaws of the chair's five arms and the chandelier's six (k x 2π / 5 and k x 2π / 6, the two zero yaws aside). Every other number, the centres included, has two decimals or fewer.
- The one nearest a rounding boundary is 2.0943951 (0.0006 from one), so no last-bit difference between two engines can turn a digit. No number is a negative zero and none is non-finite.
- A change of 0.01 or more anywhere changes the hash. `arenaHashStable` makes 40 single edits - the shell, the fan (period, phase, tip), a box, a yaw box (yaw, half-extent), a cylinder, a sphere, a material, an id, a removed primitive, two swapped, the flag's y, `starts.back`, respawn, bounds, caution, softInset, floor, ceiling, groundMargin, patrolY, pickup, `commitR`, a route node, a route's last node, a gate's arc and its hold circle, a passage tag, a route's team, a hunt node, a defend node, a passage's exit, box and `routed`, a landing spot's r and y, an approach node, a shortened chain - and gets 40 hashes, all different from the base and from each other.
- A change under 0.005 is not seen. That is the rule's price, and the same one the World Manifest's hash pays.

## Gates run and their measured results

On the final tree (`ff60e0e`) unless noted.

| Gate | Result |
|------|--------|
| `npm run lint` | clean (exit 0), after every task and on the final tree |
| `node tests/mp-sim.mjs` | exit 0, **134 PASS, 0 FAIL** (125 + 9), 12.3 s |
| `ctfCaptureRate` | PASS `{"perMatch":1.25,"withCapture":"8/12","medianFirst":118.9,"pickups":55,"wallDeaths":0}` - its two lines identical to the starting tree's, `ms` aside |
| `bedroomCaptureRate` | PASS `{"perMatch":1.38,"withCapture":"14/16","medianFirst":101.8,"pickups":117,"wallDeaths":0,"outside":0,"solidPerBotMinute":0.042,"fanPerBotMinute":0.012,"softHits":4,"teamCaptures":[9,13],"fair":true}` - identical likewise, per-seed line included |
| Islands gate: `node tests/ctf-balance.mjs --seeds 1..16 --seconds 300 --json \| md5 \| grep -x ab2bf8692043c9727a8da49a368eb828` | exit 0, md5 `ab2bf8692043c9727a8da49a368eb828`: in Task 2's verify and again on the final tree |
| `node tests/mp-server.mjs`, run 1 (Task 1's tree `89dea1b`, before its commit) | **exit 1, 226 PASS, 1 FAIL: `coopObjectiveOnServer`.** CPU before: 2.93 % user, 10.37 % sys, 86.69 % idle. `PASS protocolV13Rejected` |
| `node tests/mp-server.mjs`, run 2 (the rerun, same tree) | **exit 0, 227 PASS, 0 FAIL, "all passed".** CPU before: 3.75 % user, 10.86 % sys, 85.37 % idle |
| `node tests/mp-server.mjs`, run 3 (the final tree) | **exit 0, 227 PASS, 0 FAIL, "all passed".** CPU before: 6.6 % user, 11.94 % sys, 81.98 % idle |
| `protocolV13Rejected` | PASS in all three runs: `{"reason":"protocol 13 ≠ server 14 — reload the page","t":"reject"}` |
| `npm run check` (extra) | exit 0: 145 modules, 0 problems; preload list 113 modules, 0 problems |
| `npm run test:sim` (extra) | exit 0, 112 PASS, 0 FAIL; `node tests/solids.mjs` 25 PASS |
| `BROWSER_PATH=... node tests/browser-probes.mjs aceTrace` (extra) | exit 0, `PASS aceTrace {"samples":{"easy":181,"normal":181,"hard":181},"pass":true}`, one run. CPU before: 4.52 % user, 10.75 % sys, 84.71 % idle |
| `BROWSER_PATH=... node tests/browser-probes.mjs spNoMp` (extra) | exit 0, `PASS spNoMp {"spRequests":114,"mpRequestsWithoutMp":[],"mpIndexWithMp":true,"pass":true}`, one run. CPU before: 4.57 % user, 10.66 % sys, 84.76 % idle |
| `tests/fixtures/ace-trace.json` | untouched: md5 `a594b6801b69b304a99a33bf43ad3d32`, `git diff --quiet` exit 0 |
| `BROWSER_PATH=... node tests/mp-browser.mjs` (extra), run 1, this tree | **exit 1, 83 PASS, 1 FAIL: `rotationCycleScreen`**, 1602 s. CPU before: 4.2 % user, 10.53 % sys, 85.44 % idle. `PASS ctfCreateRoomLabel`, `PASS noPageErrors []` |
| the same, run 2 (the rerun), this tree | **exit 1, 83 PASS, 1 FAIL: `rotationSwitchOnClient`**, 1197 s. CPU before: 6.65 % user, 11.51 % sys, 81.83 % idle. `PASS rotationCycleScreen`, `PASS ctfCreateRoomLabel`, `PASS noPageErrors []` |
| the same, on the tree before the plan (`d29f79e`, exported to a scratch directory) | **exit 1, 83 PASS, 1 FAIL: `coopWaveHud`**, 1360 s. CPU before: 6.11 % user, 12.22 % sys, 81.66 % idle. Both rotation checks passed there |

The plan's own verify does not include the browser suite; I ran it because Task 1 changes what every ctf room's rules hold. See Issues Encountered for what its three runs do and do not show.

## Files Created/Modified

- `src/net/protocol.js` - `PROTOCOL_VERSION = 14`; `MODES.ctf.maps` and its comment key; `LOBBY_RULES`; `mapOf` and the `map` line of `cleanRules`; `rulesWire`'s `map`; the header's ctf and rotation paragraphs; the MSG docs for HELLO, WELCOME, DOWN and MODE
- `src/net/rotation.js` - `STEP_FIELDS.ctf` with `'map'`; the header's wire description; `encodeRotation`'s doc
- `src/net/arena.js` - `arenaFor(modeRow, rules)`, `arenaWire`, `arenaHash`, `keepOutSites`' authored rule, the header's helper list; imports `fnv1a32` from `./hash.js`
- `tests/mp-sim.mjs` - section "Phase 8, plan 05: the Map rule", nine checks
- `tests/mp-server.mjs` - `protocolV12Rejected` became `protocolV13Rejected` (three lines); nothing else
- `tests/mp-browser.mjs` - one expected value (deviation 1)
- `.planning/phases/08-bedroom-ctf-map/deferred-items.md` - new: the two browser checks that failed once each

## Decisions Made

- **The landing disks are not sent.** The dispatch asked for this to be decided. `arenaWire` strips `landings` whole, as the plan writes it, with `solids`, `room`, `fan`, `routes` and `passages`. The `approach` chains are the server's alone; the disks a client could use, but it has them in its own copy of the module, which the hash vouches for, and a falling flag's `p0` and `floor` already travel in FLAG. The eleven spots are about 1.9 KB with their chains.
- **`routes` goes whole,** the islands keys (`attack`, `defend`, `hunt`) with the room's own. No page module reads `arena.routes` (checked by grep over `src/mp`, `src/net/net.js` and `src/world`). This also covers plan 03's note (strip `routes.paths`, `routes.hunt.nodes`, `routes.defend.nodes`).
- **The index form rounds, as every wire number does:** `0.6` is index 1. `1.5` rounds to 2 and is off the list, so it is the islands, as the plan's behaviour list has it.
- **`arenaFor` reads a name only.** It is given cleaned rules; an index there is the row's own arena.
- **A row that lists a map the table does not have gets null from `arenaFor`**, as the plan's code does. `protocolVersion14` holds every listed map to be an `ARENAS` key, so that cannot happen with the shipped tables.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A browser check compared a ctf room's whole rules object: its expected value now names the map**
- **Found during:** after Task 2, by grep over the test files for whole-object comparisons of rules
- **Issue:** `ctfCreateRoomLabel` in `tests/mp-browser.mjs` asserts `JSON.stringify(ctfRules) === JSON.stringify({ scoreLimit: 5, timeLimitMs: 600000, teamSize: 5, maxHumans: 10 })`. Since Task 1 a ctf room's rules also hold `map: 'islands'`. The plan foresaw this for `tests/mp-server.mjs` (which has no such comparison) and not for the browser suite. Confirmed before the fix without a browser: a scratch script started the server with that suite's `match` option, sent the HELLO the form sends, and read the same `debugRoom('ctf:uat-ctf').rules`; the comparison was false.
- **Fix:** `map: 'islands'` added to the expected object, with a comment. The file is not in the plan's `files_modified`; the plan cannot hold its first truth and leave that assertion as it was.
- **Files modified:** tests/mp-browser.mjs
- **Verification:** `PASS ctfCreateRoomLabel` in both browser runs on this tree
- **Commit:** `ff60e0e`. Between `89dea1b` and this commit that check would fail.

### Other departures from the plan's wording

**2. `arenaWire`'s cache is keyed by the row object, not by the arena's id.** The plan says "a module Map per arena id". The tests and the balance harness pass copies of a row with the same id (`playMatch({ arena })`, the hash check's own variants); an id-keyed cache would hand a copy another row's descriptor and hash. A `WeakMap` on the row does what the plan wants - nothing is rebuilt per join - without that. The descriptor is also frozen (shallow), since every WELCOME of a room shares the one object. `arenaWireShape` asserts both.

**3. `arenaHash` writes a negative zero as zero.** `(-1e-12).toFixed(2)` is `"-0.00"`, so a computed value a hair below zero would hash differently from the zero it rounds to. No number in the data is one today; the rule is two lines and the hash's value is the same with or without it.

**4. A test edit after Task 2's RED commit.** The float-noise case of `arenaHashStable` gained two nudges (`fan.phase -= 1e-12`, `fan.c[0] = -0`) with deviation 3; they went into the GREEN commit. No other assertion changed after either RED commit.

**5. The checks hold more than the plan's behaviour list.** 31 refused values where the plan lists nine; the wire form cleaned back; a rotation room's own `map` not read; `arenaFor` with a rotation's step rows; the descriptor read by the module's helpers after a JSON round trip; the exact key set of the descriptor, so a field added to `BEDROOM` later fails `arenaWireShape` until someone decides whether it travels.

**Total deviations:** 1 auto-fixed (Rule 1), 4 documented departures. **Impact:** the plan's exports, shapes and check names hold as written. One file outside the plan's list changed by one expected value.

## TDD record

**Task 1**
- **RED (`784c17c`):** `node tests/mp-sim.mjs`: exit 1, 125 PASS, 5 FAIL - `mapRuleWhitelist` (every `map` undefined), `mapRuleWire` (no `map` on the wire), `rotationMapField` (`'ctf.3.10.5.10.1'` refused, so the rotation fell to the default and no step had a map), `lobbyRules` (`LOBBY_RULES` undefined), `protocolVersion14` (`v: 13`, no `maps`).
- **GREEN (`89dea1b`):** 130 PASS, 0 FAIL.
- **Mutations of the rule, run in the working tree and restored:** nine. Eight fail at least one check: no index form; a name not whitelisted; the bedroom as every ctf room's default; a map for every mode; the wire without the map; the lobby on the islands; no fifth field; a fifth field for tdm too. The ninth, `row.maps[i] ?? row.arena` in place of the range check, fails nothing: it behaves the same, because an index off a plain array is undefined.

**Task 2**
- **RED (`a7ed4a9`):** exit 1, 130 PASS, 4 FAIL - `arenaForRules` (the rule ignored: islands for every call), `arenaWireShape` and `arenaHashStable` (no descriptor, no hash), `keepOutAuthored` (two sites for the bedroom, each with `r` undefined: RESEARCH Pitfall 5 as it stood).
- **GREEN (`1db1ebb`):** 134 PASS, 0 FAIL.
- **Mutations, likewise:** eight, each fails a check: the hash without the negative-zero rule, without `landings`, without `routes`, with raw numbers; a descriptor that keeps `landings`; a keep-out for an authored arena; `arenaFor` without the whitelist, and for any row.

**Semantic assessment of RED:** all nine target checks ran and failed on a value the missing behaviour would have produced; none failed on a load error or a thrown exception. The new exports are read off a namespace import (`PROTOCOL.LOBBY_RULES`, `ARENA.arenaWire?.()`) so that a missing one is a value. Every earlier check passed in the same runs.

**Classifier:** `gsd-tools check tdd-red-evidence` was not run. The project's tests print PASS / FAIL lines, none of the formats it reads, and `workflow.tdd_mode` is off. The evidence is the raw output and my reading of it, as in plans 01 and 04.

## Notes for later plans

**API as built**

- `PROTOCOL_VERSION` is 14. `MODES.ctf.maps` is `['islands', 'bedroom']`; `MODES.ctf.arena` is still `'islands'`, the default. No other row has `maps`; `MODES.rotation.arena` is `'islands'`.
- `LOBBY_RULES` = `Object.freeze({ ctf: Object.freeze({ map: 'bedroom' }) })`, in the wire form. **Nothing reads it yet.** Plan 06: at `server.mjs` line 370 a room that is not `own` gets `defaultRules(...)`; `own` is false for the lobby and also for a named room whose creator sent no rules, so apply `LOBBY_RULES` only where `name === DEFAULT_ROOM` (RESEARCH Pitfall 9) - `cleanRules(LOBBY_RULES[mode] ?? {}, { caps, defaults, overrides }, mode)`. The list row of a default room that is not running (line 212) needs the same rules, or the picker shows the islands for a lobby that will open on the bedroom.
- `cleanRules(raw, opts, 'ctf').map` is always `'islands'` or `'bedroom'`. Key order: `scoreLimit, timeLimitMs, teamSize, maxHumans, map`.
- `rulesWire(rules).map` is the name; the key is there only when `rules.map` is.
- `arenaFor(modeRow, rules)` wants the cleaned rules. For a rotation room pass the step's own row and rules - `arenaFor(MODES[room.cur], room.rules)`: `MODES.rotation` lists no maps, so with that row the answer is the islands whatever the rules say. A rotation room's `rules` are its current step's, and carry `map` only while that step is ctf.
- `arenaWire(arena)`: the islands row itself (the same object); for an authored row a frozen descriptor, one per row object; `null` and `undefined` come back as they are, so `arenaWire(arenaOf(room)) ?? undefined` works in WELCOME. Keys, in order: `id, floor, ceiling, flags, starts, respawn, bounds, caution, softInset, groundMargin, patrolY, pickup, authored, solid, hash`.
- `arenaHash(arena)` needs the whole row. `arenaHash(arenaWire(B))` is a different string. Phase 8.1's check is `Object.hasOwn(ARENAS, m.arena.id) && arenaHash(ARENAS[m.arena.id]) === m.arena.hash`.
- `keepOutSites` is `[]` for a row or a descriptor with `authored`.

**The rot string**

- `ctf.sl.tl.ts.mh.map`: the map alone is **five dots**, `ctf.....1`. `ctf....1` is `mh` 1 on the islands. `rotationMapField` asserts both.
- `encodeRotation` writes numbers only. `{ map: 1 }` is written; **`{ map: 'bedroom' }` is left empty, which is the islands.** Phase 8.1's rotation builder must hand it `MODES.ctf.maps.indexOf(name)`.
- A rotation room's own `HELLO.rules.map` is never read; only `rot` picks a step's map.
- `HELLO.rules.map` for a plain room takes the name or the index. `net.js` `RULE_KEYS` are numeric; Phase 8.1 adds `map` as a text key.

**Traps**

- **Every ctf room's rules hold `map` now, on the islands too**: WELCOME.rules, MODE.rules and `wire`, GET /rooms rows (`"map":"islands"`). A comparison of a whole rules object must name it.
- **On this tree the rule is carried and not yet played.** `server.mjs` still calls `arenaFor` with one argument, so a ctf room created with `rules: { map: 'bedroom' }` says `map: 'bedroom'` in its WELCOME and its list row and plays the islands. No page sends `map`. Plan 06 closes this; until it does, nothing should be read from `rules.map` on a live server.
- **DOWN `solid` and the arena descriptor are documented in `protocol.js` and not sent yet**; the header's sentence that the lobby plays the bedroom is true from plan 06 on.
- **The hash moves with the data.** Any retune of `src/sim/bedroom.js` in plan 07 or later changes `6ae6188f`. No test pins the value; `arenaWireShape` and `arenaHashStable` print it.
- **A field added to `BEDROOM` travels by default.** The descriptor leaves out six named keys; `arenaWireShape` asserts the exact key set and fails until the new key is listed there or added to `HEAVY` in `arena.js`. A new key is also not hashed until it is added to `arenaHash`'s list.
- **The revert named in the hold** (`LOBBY_RULES.ctf.map = 'islands'`) fails `lobbyRules` and `arenaForRules`; their expected values move with it.

**The browser suite**

- Three runs today, 83 of 84 each, a different check each time: `rotationCycleScreen`, `rotationSwitchOnClient` (this tree), `coopWaveHud` (the tree before the plan). Each took 20 to 27 minutes. Plan 07 needs the suite at exit 0: the two rotation checks are in `deferred-items.md` with a suggested fix each.
- `tests/mp-browser.mjs` runs whole; it has no way to pick a check.

## Issues Encountered

- **`node tests/mp-server.mjs` failed once**, as the dispatch said it might: run 1, `coopObjectiveOnServer`, with every printed value right (`helped: 2`, the base's counts, the wave held) - the signature of the race Phase 4's deferred-items.md describes. Runs 2 and 3 passed. Co-op rooms read nothing this plan changed but the protocol number. I did not look for another cause.
- **The multiplayer browser suite did not finish clean in any of three runs.** On this tree: run 1 failed `rotationCycleScreen`, run 2 failed `rotationSwitchOnClient`; each passed in the other run. By reading, both are timing reads the plan does not touch: the first waits 3 s for a panel a 250 ms timer turns, the second reads the roster chip once before the frame loop's quarter-second timer has repainted it. To see whether the suite passes here at all today I exported the tree before the plan (`git archive d29f79e`) to a scratch directory and ran it once: it failed a third check, `coopWaveHud`, a flake Phase 4 already lists. So the starting tree does not pass either, and the failing check moves. What that does not show is that the two rotation checks fail without this plan: they passed in the baseline's one run. I have not shown these failures to be load, and I have not reproduced either on purpose.
- The machine was in use during those runs (before the second: WindowServer 26 %, two browser helper processes at 15 % and 11 %).

## Known Stubs

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

HOLD — do not push master until Phase 8.1 ships: protocol 14 and the bedroom ctf lobby are live-visible changes no page can draw yet; one-value revert if needed: LOBBY_RULES.ctf.map = 'islands'

- What is live-visible as of this plan: the protocol number. A page on 14 is rejected by a server still on 13, and the reverse (`server.mjs` line 348), so the page and the server have to go out together. The lobby's bedroom is data only until plan 06 makes the server read `LOBBY_RULES`; from then on the hold covers the lobby too.
- Ready for 08-06: `arenaFor(modeRow, rules)`, `arenaWire`, `arenaHash`, `LOBBY_RULES` and protocol 14 are in place, and `tests/mp-server.mjs` ends "all passed" on this tree (two of its three runs; the third failed the known co-op race).
- **For the orchestrator, before plan 07:** the browser suite has two rotation checks that failed once each on this tree (deferred-items.md). Plan 07's gate needs `npm run test:mp-browser` at exit 0. Either the two checks get the suggested waits first, or plan 07 will meet them.
- The bedroom capture gate did not move, so plan 04's open question about its margins stands as it was.

## Self-Check: PASSED

- Files exist: `src/net/protocol.js`, `src/net/rotation.js`, `src/net/arena.js`, `tests/mp-sim.mjs`, `tests/mp-server.mjs`, `tests/mp-browser.mjs`.
- Commits exist on this branch: `784c17c`, `89dea1b`, `a7ed4a9`, `1db1ebb`, `ff60e0e`; `git rev-list --count d29f79e..ff60e0e` = 5; `check evaluation-scope --plan 08-05` resolves them.
- Every task's acceptance criteria were run after its task and again on the final tree; the plan-level verification was run on the final tree (table above).
- RED and GREEN commits exist for both tasks (`test(08-05)` twice, `feat(08-05)` twice).

---
*Phase: 08-bedroom-ctf-map*
*Completed: 2026-10-11*
