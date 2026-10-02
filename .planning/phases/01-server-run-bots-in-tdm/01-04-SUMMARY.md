---
phase: 01-server-run-bots-in-tdm
plan: 04
subsystem: net
tags: [protocol-v12, world-manifest, fnv1a, http-upload, terrain, multiplayer]

requires:
  - phase: 01-03
    provides: "src/sim/heightField.js heightAt(fields, x, z) on the multiplayer branch (master merged)"
provides:
  - "src/net/protocol.js: PROTOCOL_VERSION 12, MODES.tdm.serverBots, MSG WORLD_HASH/WORLD_NEED/WORLD_OK/WORLD_BAD/BOT_ROSTER, WORLD, BOT_FLAGS, BOT_STARS, the v12 doc comments (SNAP bots/m/sh/fx, WELCOME world/bots/unitHp, BOT_HIT p, UNIT_HIT hp, FIRE tb, DOWN hints)"
  - "src/net/hash.js: fnv1a32, canonicalManifest, manifestHash (pure, no imports)"
  - "server/world.mjs: validateManifest, createRoomWorld (the RoomWorld contract: ready, heightAt, units, pickups, plus status, hash, mismatches, tokens)"
  - "server/server.mjs: room.world, WORLD_HASH handler, POST /world, WELCOME.world, debugRoom(key), stats().worldMismatches"
  - "src/mp/worldManifest.js: buildManifest, startWorldManifest, worldManifestState"
affects: [01-05, 01-06, 01-07, 01-08, server RoomSim, server bot director, unit HP authority]

actuals:
  tokens: 13733    # chars/4 over git diff bc978fc..cf5c58e (54933 chars)
  tasks: 2
  commits: 2       # MEASURED: git rev-list --count bc978fc..HEAD
plan_head_before: bc978fc4e706b3b6ded095dc5c236c7a97e4c72c
plan_head_after: cf5c58e1c906c9c1506a7d1ef3795d12145b2d4d

tech-stack:
  added: []
  patterns:
    - "Token-gated HTTP upload: WORLD_NEED gives a single-use token bound to room + client (30 s). Any failed upload uses the token up, and the server's next tick asks again (preferring a different client)"
    - "Streamed body cap: bytes are counted while reading. Past WORLD.maxBytes nothing more is buffered and the server answers 413 at the end; past 4 × maxBytes it cuts the connection. Separate 15 s timer → 408"
    - "Validate-by-construction: validateManifest builds a new object field by field and never spreads or assigns the parsed JSON"
    - "Same canonical string on both sides: numbers through toFixed(2) (field x0/z0 too), heights as the base64 string as sent"

key-files:
  created:
    - "C:/Programowanie/VibePilot/src/net/hash.js"
    - "C:/Programowanie/VibePilot/server/world.mjs"
    - "C:/Programowanie/VibePilot/src/mp/worldManifest.js"
  modified:
    - "C:/Programowanie/VibePilot/src/net/protocol.js"
    - "C:/Programowanie/VibePilot/server/server.mjs"
    - "C:/Programowanie/VibePilot/src/mp/index.js"
    - "C:/Programowanie/VibePilot/tests/mp-server.mjs"
    - "C:/Programowanie/VibePilot/tests/mp-browser.mjs"

key-decisions:
  - "Any failed upload (400/408/413, or the uploader leaving mid-body) uses the token up. tick() then sends a fresh WORLD_NEED to a client that reported a hash, preferring one other than the last one asked. This also covers an expired token and a token holder who left"
  - "createRoomWorld takes an optional expect: { seed, mode }. The server passes the room's, so a manifest for another map or mode gets 400"
  - "Field x0/z0 go into the canonical string through toFixed(2), like every other number, so a last-bit float difference between browsers can't change the hash"
  - "Manifest unit hp is the spawn HP (maxHp), and collectibles use their spawn point (userData.originX/Y/Z). Damage already applied and the heart bob/swirl can't change a client's hash"
  - "409 for an upload when the room is already ready; 405 for a non-POST /world"

patterns-established:
  - "Server HTTP routes that take a body: count while streaming, one timer, answer exactly once, log at most once per request, CORS *"

requirements-completed: [BOT-09]

coverage:
  - id: D1
    description: "Protocol v12: a v11 client is rejected with 'reload the page'; the full v12 contract is written down in protocol.js"
    requirement: BOT-09
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#protocolV11Rejected"
        status: pass
    human_judgment: false
  - id: D2
    description: "The first client is asked for the manifest, uploads it with a single-use token, and the server's heightAt matches the client's within 0.06"
    requirement: BOT-09
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#worldNeed, #worldUploadOk (maxDiff 0.045 on a 20 × 20 grid)"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#worldManifestUploaded (diff 0.036 over 400 grid + 10 islet points, 65 on land; 179 units on both sides)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A client whose hash differs gets WORLD_BAD, sees a notification, and the server logs and counts it; a matching client gets WORLD_OK"
    requirement: BOT-09
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#worldBadHash"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#worldHashMatches"
        status: pass
    human_judgment: false
  - id: D4
    description: "POST /world rejects bad, used or missing tokens (403), oversized bodies (413), bad JSON, invalid manifests or a different hash (400), and slow uploads (408); a __proto__ key never reaches Object.prototype; zero units is accepted"
    requirement: BOT-09
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#worldTokenRejected, #worldTooBig, #worldMalformed, #worldZeroUnitsOk, #worldNoProtoPollution"
        status: pass
      - kind: other
        ref: "ad-hoc script: a slow POST /world gets 408 after 15017 ms with Access-Control-Allow-Origin: * (not in the suite: the timeout is a 15 s constant)"
        status: pass
    human_judgment: false

duration: 73min
completed: 2026-10-02
status: complete
---

# Phase 1 Plan 04: Protocol v12 and the World Manifest Summary

**Protocol v12 now defines the whole server-bot contract. The first client in a room uploads its terrain, unit table and pickup points to a token-gated `POST /world`. The server checks the upload, hashes it with FNV-1a, and answers `heightAt` over the shared `src/sim` height field (within 0.05 of the client). It also checks every later client's hash and warns a client whose map differs.**

## Performance

- **Duration:** 73 min (most of it spent waiting on four test:mp-browser runs; there was also a pause for an API rate limit)
- **Started:** 2026-10-02T19:09:17Z
- **Completed:** 2026-10-02T20:23:03Z
- **Tasks:** 2
- **Files modified:** 8 (3 created, 5 modified)

## Accomplishments

- `src/net/protocol.js` is at v12. It adds `MODES.tdm.serverBots`, five new message types, the `WORLD`, `BOT_FLAGS` and `BOT_STARS` constants, and doc comments for every v12 shape that Plans 05–08 will implement.
- `src/net/hash.js` is pure, with no Buffer or btoa. Browser and server build the same canonical string and the same 8-hex FNV-1a.
- `server/world.mjs`:
  - `validateManifest` checks every count, size and bound, the base64 length and the decoded byte count, and rejects duplicate unit ids. It builds a new object, so nothing extra from the body gets through.
  - `createRoomWorld` provides the RoomWorld contract that Plan 05 reads (`ready`, `heightAt`, `units` with Vector3 `position` and `maxHp`, `pickups`). It also holds the upload token, the hash and the mismatch counter.
- `server/server.mjs` gives every room a `world`. It adds `WELCOME.world`, the `WORLD_HASH` handler, `POST /world` (streamed, with 413/408/403/400/409 answers and CORS `*`), a tick that asks again until some client uploads, `debugRoom(key)` and `stats().worldMismatches`.
- `src/mp/worldManifest.js` builds the manifest on `worldReady` in every mode. It reports the hash once per connection, uploads as `text/plain` when the server sends `WORLD_NEED`, and shows "⚠ Your map differs from the room’s — reload the page" on `WORLD_BAD`.
- Test results: test:mp passes with 73 checks (9 of them new), and test:mp-browser passes 23/23 (2 new). Lint is clean.

## Task Commits

1. **Task 1: World Manifest end to end on the server (tracer)**, commit `05880b1` `feat(01-04): protocol v12 and the World Manifest on the server`.
   - Before the commit: lint, test:mp and test:mp-browser (21/21) all passed.
   - Tracer gate: lint and test:mp passed again on the committed tree before Task 2 started.
2. **Task 2: Browser builds, hashes and uploads the manifest**, commit `cf5c58e` `feat(01-04): browser builds, hashes and uploads the World Manifest`. Lint, test:mp and test:mp-browser (23/23) passed.

**Plan metadata:** docs commit on `multiplayer` (docs(01-04)).

## Files Created/Modified

- `src/net/hash.js` (new): `fnv1a32`, `canonicalManifest`, `manifestHash`
- `server/world.mjs` (new): `validateManifest`, `createRoomWorld`
- `src/mp/worldManifest.js` (new): `buildManifest`, `startWorldManifest`, `worldManifestState`
- `src/net/protocol.js`: v12 constants, message types and doc comments
- `server/server.mjs`: room world, WORLD_HASH, POST /world, upload re-offer in tick, debugRoom, worldMismatches
- `src/mp/index.js`: `startWorldManifest()` beside `startCoop()`
- `tests/mp-server.mjs`: worldNeed, worldUploadOk, worldBadHash, worldTokenRejected, worldTooBig, worldMalformed, worldZeroUnitsOk, worldNoProtoPollution, protocolV11Rejected (on their own server instance, so the existing room and player counts don't change)
- `tests/mp-browser.mjs`: worldManifestUploaded, worldHashMatches

## Decisions Made

See `key-decisions` in the frontmatter. In short:
- A failed upload uses up its token, and the server asks again on its next tick.
- An upload must match the room's seed and mode.
- Every number in the hash string, field origins included, goes through `toFixed(2)`.
- The manifest uses spawn HP and the collectibles' spawn points, so things that change during play don't change the hash.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Wrong import of groundUnitWorldPos**
- **Found during:** Task 2, first test:mp-browser run
- **Issue:** I first imported `groundUnitWorldPos` from `src/entities/registry.js`, but it lives in `src/combat/damage.js`, as the plan said. The page failed to load (`noPageErrors` FAIL).
- **Fix:** Import it from `../combat/damage.js`.
- **Files modified:** src/mp/worldManifest.js
- **Commit:** cf5c58e

**2. [Rule 1 - Bug] My own land-coverage criterion in worldManifestUploaded**
- **Issue:** My extra "some samples are on land" guard used `y > 10`, but `groundLevel` is −50, so no point ever counted as land. The real comparison already passed (diff 0.047, 174/174 units).
- **Fix:** Count land in the page as `heightAt > waterLevel + 1`. The check now covers 65 land points.
- **Files modified:** tests/mp-browser.mjs
- **Commit:** cf5c58e

**3. [Rule 2 - Correctness] Re-offering the upload, and the seed/mode check**
- **Why:** The plan asks for a single-use token. If a failed upload burns the token, the room could stay without a manifest for good. To prevent that, the server's tick sends a fresh `WORLD_NEED`. This also handles an expired token and an uploader who left (RESEARCH Pattern 4: "ask the next client").
- **Also:** `expect: { seed, mode }` stops a manifest for another map from being stored as the room's terrain (T-01-08).
- **Files modified:** server/server.mjs, server/world.mjs
- **Commit:** 05880b1

**4. [Plan addition] world API beyond the planned list**
- **What:** `tokenHolder`, `checkToken`, `dropToken`, `uploading`, `lastHolder`, `seed` and `key` were added next to the planned members.
- **Why:** The server needs to check the token before buffering a body, and to make one upload at a time per room.
- **Impact:** The RoomWorld names that Plan 05 consumes are unchanged.

---

**Total deviations:** 4 (2 bugs in my own code fixed before commit, 1 correctness addition, 1 API addition)
**Impact on plan:** None on scope. Every planned artifact, export and check is present and passing.

## Issues Encountered

- An API rate limit cut the run off before the first commit. The work was resumed from the uncommitted tree. The Task 1 browser-suite log from before the cut showed 21/21 PASS. Lint and test:mp were run again before committing.
- Node prints a `TimeoutNegativeWarning` during test:mp-browser. It is harmless and was already there before this plan.
- Git warns that LF becomes CRLF on touched files, as in earlier plans.

## Threat Flags

None beyond the plan's threat model. The new surface (POST /world, WORLD_HASH) is the one planned in T-01-08 to T-01-13, and each mitigation is in place.

## Known Stubs

None. `MODES.tdm.serverBots`, `BOT_ROSTER`, `BOT_FLAGS`, `BOT_STARS` and the v12 SNAP/WELCOME fields are defined but not yet read. That is intended: Plans 05–08 implement them.

## User Setup Required

None. Commits are local only, and nothing was pushed.

## Next Phase Readiness

- Plans 05–06 (RoomSim, bot director) can use `room.world` for the room's terrain and units. Spawn nothing until `room.world.ready`. Use `room.world.heightAt(x, z)`, `room.world.units` and `room.world.pickups`.
- Plan 08 (unit HP authority) has the unit table: `n`, `hp`/`maxHp`, `protector` as a net id, `bombOnly`, `hostile`, `air`.

---
*Phase: 01-server-run-bots-in-tdm*
*Completed: 2026-10-02*

## Self-Check: PASSED
