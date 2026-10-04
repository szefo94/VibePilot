---
phase: 03-pilot-career-and-match-loop
plan: 10
subsystem: multiplayer-identity
tags: [pilot-identity, cosmetics, insignia, remote-planes, trails, nemesis, tdm, server-validation]
status: complete
requires:
  - phase: 03-01
    provides: "catalog.js cleanPilot / COSMETICS / NEMESIS_BONUS_XP / MP_BONUS; career.js careerPilot, nemesis, tallyDowned, addCareerXp, scheduleFlush"
  - phase: 03-04
    provides: "src/ui/insignia.js drawInsignia / insigniaCanvas; cosmeticsChanged hook"
  - phase: 03-05
    provides: "src/mp/careerLink.js startCareerLink; match.js results with the rank line"
  - phase: 03-06
    provides: "src/player/paint.js buildPaintedPlane(pilot, { band }), decals, band mesh; Hangar runs cosmeticsChanged"
  - phase: 03-08
    provides: "src/ui/questHud.js radioSay; the single-player nemesis pattern (career/nemesis.js)"
  - phase: 03-09
    provides: "HELLO.nem and the server naming the enemy ace after it"
provides:
  - "HELLO.pilot { rank, paint, decal, title, trail } from careerPilot(); server c.pilot = cleanPilot(m.pilot), relayed in JOIN.pilot and WELCOME.players[].pilot; peer.pilot (cleaned again on the client)"
  - "src/mp/remotePlanes.js — remote planes from buildPaintedPlane with the team/slot band, built only after worldReady; remote wing trails in the catalog colour; buildLabel(name, slot, { bot, stars, rank, title, nemesis }) on a 512x200 canvas with insignia, catalog title line and red skull; _remoteDebug()"
  - "src/mp/scoreboard.js insigniaSrc(rank) and rank on scoreboardRows(); insignia on the Tab scoreboard, roster chip (index.js) and results rows + rank line (match.js)"
  - "src/mp/index.js — cosmeticsChanged while online rejoins the room (shared rejoin() with the Callsign button)"
  - "src/mp/careerLink.js — handleCareerDown, checkNemesisRoster, handleNemesisDown; src/mp/bots.js refreshNemesisTags() and label.nemesis in botStats()"
affects: [phase verification of PROF-04 / PROF-05, any later multiplayer cosmetic or label work]
actuals:
  tokens: 18400
  tasks: 3
  commits: 3
plan_head_before: d8071a58a06940280ace72a2f6130415d43f1a5b
plan_head_after: d0e757488dc354f19ee74c10ce773f2efcadc39c
tech-stack:
  added: []
  patterns:
    - "Remote three.js views wait for worldReady (a flag set by the hook); before it, peers simply have no view"
    - "Cosmetic data that crosses to other players is ids only: cleaned on the server against the catalog, cleaned again on the client, rendered from the catalog"
    - "Per-view point trails with a colour ramp filled once and a 60 Hz feed from wall time (no per-frame allocation)"
key-files:
  created: []
  modified:
    - src/net/net.js
    - src/net/protocol.js
    - server/server.mjs
    - src/mp/remotePlanes.js
    - src/mp/bots.js
    - src/mp/scoreboard.js
    - src/mp/match.js
    - src/mp/index.js
    - src/mp/careerLink.js
    - src/mp/mp.css
    - tests/mp-server.mjs
    - tests/mp-browser.mjs
    - MULTIPLAYER.md
key-decisions:
  - "03-10: the client cleans peer.pilot again with cleanPilot (defence in depth); remote tags take title text from the catalog by id only"
  - "03-10: the nemesis skull and callout apply only to bots on the other side (a teamless ace counts as an enemy); a same-named bot on the pilot's own team never gets a skull"
  - "03-10: the once-per-match callout resets on a fresh warmup or on live straight after the results (not on warmup → live), and re-checks the current roster at that moment because an ace that kept its name sends no new BOT_ROSTER"
  - "03-10: the nemesis bonus counts only a shoot-down (no col, not gone), as in single-player; ramming the nemesis gives no bonus"
  - "03-10: insignia images are drawn at 36 px and shown at 14-22 px (sharp on high-DPI screens) instead of the plan's 18-px canvas"
patterns-established:
  - "A test that makes a page reload itself waits for page.waitForNavigation({ waitUntil: 'load' }) before polling it with dynamic imports (modules imported before main.js runs fail on the missing THREE global)"
requirements-completed: [PROF-04, PROF-05]
coverage:
  - id: D1
    description: "HELLO.pilot is cleaned by the server (rank 1..20, catalog ids unlocked at that rank, free text and unknown fields dropped) and relayed in JOIN and WELCOME.players"
    requirement: PROF-04
    verification:
      - kind: integration
        ref: "tests/mp-server.mjs#pilotRelayed, pilotCleaned"
        status: pass
    human_judgment: false
  - id: D2
    description: "Another player sees a rank-20 pilot's Gold Leaf paint, skull decal, gold trail, the team band in its team colour, rank 20 and the Living Legend title on the tag; the World Manifest hash still matches (no mismatch)"
    requirement: PROF-04
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#tdmPeerCosmetics, worldHashMatches"
        status: pass
    human_judgment: false
  - id: D3
    description: "Insignia before player names on the roster chip, Tab scoreboard, results rows and rank line; bots have none"
    requirement: PROF-04
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#peerInsigniaEverywhere, tdmTabScoreboard, tdmBotBadges, tdmMatchScreen, resultsCommitsCareer"
        status: pass
    human_judgment: false
  - id: D4
    description: "A Hangar change while online rejoins the room (autostart, same name) and the others see the new paint"
    requirement: PROF-04
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#hangarChangeRejoins"
        status: pass
    human_judgment: false
  - id: D5
    description: "MP nemesis: tally from DOWN.bot only (no player, no collision), one radio callout per match, red skull on the enemy bot's tag only, +375 career XP when this pilot shoots it down"
    requirement: PROF-05
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#mpNemesis"
        status: pass
    human_judgment: false
  - id: D6
    description: "Single-player stays bit-exact and loads no multiplayer code; cosmetics keep the map"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace, spNoMp, cosmeticsKeepMap (47/47 PASS)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Visual readability in a live two-tab match: team identity with custom paints, trail look, tag sizes on a phone in landscape; callout timing and skull readability in a real match"
    requirement: PROF-04
    human_judgment: true
    rationale: "The plan's human-checks for Tasks 2 and 3: art readability and live timing can't be asserted by a test (a rendered sheet of six tags looked right: insignia, gold italic title, red skull)"
duration: 47 min
completed: 2026-10-04
---

# Phase 3 Plan 10: Pilot identity in multiplayer — rank, paint, decals, titles, trails and the nemesis seen by everyone Summary

**Each pilot's rank and Hangar look now travel to the room. `HELLO.pilot` is cleaned on the server to catalog ids and relayed in JOIN and WELCOME. Other players' planes are built after worldReady in the pilot's paint, with its decal, trail and a team-colour band. Name tags show the rank insignia and the catalog title. The insignia also appears on the roster, scoreboard and results. In multiplayer the nemesis bot is tallied from `DOWN`, called out once a match, marked with a red skull and worth 375 career XP.**

## Performance

- **Duration:** about 47 min
- **Started:** 2026-10-04T17:33:36Z
- **Completed:** 2026-10-04T18:21:20Z
- **Tasks:** 3 (1 tracer, 2 auto)
- **Files modified:** 13

## Accomplishments

- **The pilot on the wire.**
  - `net.js` sends `pilot: careerPilot()` in HELLO.
  - The server stores `c.pilot = cleanPilot(m.pilot)` and adds it to `JOIN` and `WELCOME.players[]`.
  - `addPeer` keeps a client-side cleaned copy as `peer.pilot`.
  - `protocol.js` comment lines document the fields. This is a doc-only change and the protocol stays 12.
- **Remote planes.**
  - `buildPlane(key, pilot)` is now `buildPaintedPlane(pilot, { band: colorOf(key) })` plus the laser. It uses the team colour in TDM and the slot colour elsewhere. The old whole-plane tint is gone.
  - `updateRemotePlanes` does nothing until worldReady, so no three.js object is made from the seeded map stream.
  - A pilot whose trail is not `off` gets two 70-point Points ribbons. They are fed from the wing tips at 60 Hz while the plane is shown, cleared while it is hidden, and disposed with the view. The ramp is filled once, so nothing is allocated per frame.
- **Name tags.**
  - The canvas is 512×200 and the sprite 14×5.5.
  - A player's tag has the insignia before the name and the catalog title in gold italics under it.
  - Bots keep the BOT badge and stars, and the nemesis gets a red ☠ before its name.
- **Insignia everywhere a player is named.**
  - `scoreboardRows()` gains `rank`: your own from `careerPilot()`, a peer's from `peer.pilot`, and 0 for bots.
  - The scoreboard, the roster chip (`index.js`), the results rows and the rank line (`match.js`) draw a cached insignia image.
  - Sizes are set in `mp.css`.
- **Rejoin after a Hangar change.** `onHook('cosmeticsChanged')` reloads with autostart and the same name while online. It uses the same `rejoin()` as the Callsign button.
- **The nemesis in multiplayer.** These handlers in `careerLink.js` are registered in `startCareerLink`:
  - `handleCareerDown`: only bots are tallied.
  - `checkNemesisRoster`: runs on `online`, `BOT_ROSTER` and a fresh match.
  - `handleNemesisDown`: adds 375 career XP and a feed line.
  - `bots.js` re-checks `label.nemesis` whenever the roster changes or the roster is checked for the callout.
- **MULTIPLAYER.md** covers pilot identity (wire fields, cleaning, rendering, worldReady gate, rejoin) and the nemesis client flow. It also gets a development-plan line and a log entry.

## Task Commits

1. **Task 1 (tracer): HELLO.pilot → server clean and relay → painted remote plane with band and tag** - `a768dbb` (feat). Tracer gate: verify re-ran (lint, test:mp, test:mp-browser all passing), then expanded.
2. **Task 2: remote trails, insignia on scoreboard/chip/results, rejoin after a Hangar change** - `cffdc29` (feat)
3. **Task 3: MP nemesis — tally, callout, skull, bonus; MULTIPLAYER.md** - `d0e7574` (feat)

## Files Created/Modified

- `src/net/net.js`: HELLO.pilot; `peer.pilot` (cleaned)
- `src/net/protocol.js`: HELLO / WELCOME / JOIN doc lines (no code change)
- `server/server.mjs`: `cleanPilot` import, `c.pilot`, JOIN and WELCOME.players pilot
- `src/mp/remotePlanes.js`: painted planes, worldReady gate, trails, tag layout with insignia, title and skull, `_remoteDebug()`
- `src/mp/bots.js`: `isNemesis`, `refreshNemesisTags`, `nemesis` on the label and in `botStats()`
- `src/mp/scoreboard.js`: `insigniaSrc`, rank on rows, insignia in the table
- `src/mp/match.js`: insignia on results rows and the rank line
- `src/mp/index.js`: insignia on chip rows; `rejoin()`; cosmeticsChanged → rejoin
- `src/mp/careerLink.js`: the three nemesis handlers and their wiring
- `src/mp/mp.css`: `.mp-ins` sizes
- `tests/mp-server.mjs`: pilotRelayed, pilotCleaned
- `tests/mp-browser.mjs`: tdmPeerCosmetics, peerInsigniaEverywhere, hangarChangeRejoins, mpNemesis
- `MULTIPLAYER.md`: pilot identity and the nemesis in multiplayer

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The pilot tests needed their own server**
- **Found during:** Task 1
- **Issue:** The main test server is closed earlier in `tests/mp-server.mjs`, so connecting to it got ECONNREFUSED.
- **Fix:** The pilot block starts its own server and closes it at the end.
- **Files modified:** tests/mp-server.mjs
- **Commit:** a768dbb

**2. [Rule 1 - Bug] The rejoin test polled the page before it had loaded**
- **Found during:** Task 2
- **Issue:** A dynamic import on the reloading page ran before main.js had set the THREE global. That raised "THREE is not defined" and a page error.
- **Fix:** The test waits for `page.waitForNavigation({ waitUntil: 'load' })` before polling.
- **Files modified:** tests/mp-browser.mjs
- **Commit:** cffdc29

**3. [Rule 2 - Missing critical] Defence in depth on relayed pilots, enemy-only skull, and a callout check when the match restarts**
- **Found during:** Tasks 1 and 3
- **Fix:**
  - `peer.pilot` is cleaned again on the client.
  - The skull and callout apply only to enemy bots.
  - A fresh match re-checks the current roster, because an ace that kept its name sends no BOT_ROSTER.
- **Commits:** a768dbb, d0e7574

**Other notes:**
- `src/net/protocol.js` changed only in comment lines. The plan allows this, and the protocol stays 12.
- `src/mp/index.js` needed no Task 3 change, because `startCareerLink` wires the nemesis handlers.
- Insignia are rendered at 36 px instead of 18 px so they stay sharp.
- Two checks were added beyond the plan's list: `peerInsigniaEverywhere` and `hangarChangeRejoins`.

**Total deviations:** 3 auto-fixed (1 Rule 1, 1 Rule 2, 1 Rule 3). **Impact:** none on scope. Single-player is bit-exact (aceTrace) and loads no multiplayer code (spNoMp).

## Verification

- `npm run lint`: clean
- `npm run test:sim`: all career checks passed
- `npm run test:mp`: all passed, including pilotRelayed and pilotCleaned
- `npm run test:mp-browser`: all passed, including tdmPeerCosmetics, peerInsigniaEverywhere, hangarChangeRejoins, mpNemesis, worldHashMatches, tdmBotNameTag and noPageErrors
- `npm run test:browser`: 47/47 PASS, including aceTrace, spNoMp and cosmeticsKeepMap

## Issues Encountered

None open. The plan's human-checks are still to do at phase verification: a two-tab live match for readability, and the nemesis callout in a real warmup.

## Next Phase Readiness

This was the last plan of Phase 3. The phase is ready for verification.

## Self-Check: PASSED
