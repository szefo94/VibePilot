---
phase: 06-controls-and-first-run-polish
plan: 03
subsystem: controls
tags: [phone, history-api, back-guard, safe-area, viewport-fit, rotate-prompt, low-power-mode, playwright]

# Dependency graph
requires:
  - phase: 06-controls-and-first-run-polish
    provides: "06-02 — touch overlay presets, --tc-scale sizes, the first-launch chooser, probe.context / PHONE"
provides:
  - src/ui/phoneGuard.js — back guard (one history entry while flying, back = pause), edge-touch guard, low-frame-rate notice, the #rotate-prompt layer; exports lowPowerVerdict, _lowPowerFrame, _phoneGuardState
  - src/game/session.js offBackGuard(go) — runs a location.replace on the page's own history entry (steps off the guard entry first)
  - history-neutral Restart, Replay, Main menu (single-player) and map change
  - viewport-fit=cover and safe-area insets on every HUD edge element, touch control and .menu-screen
  - browser probes backGuard, phoneHardening, lowPower; LOW_POWER_INIT; PROBE_TAP=1 (TAP report from the probe runner)
affects: [06-04, 06-06, 06-07, 06-09, first-flight hint, settings audit, real-device UAT]

# Actuals (#2632)
actuals:
  tokens: 13102
  tasks: 3
  commits: 4
plan_head_before: 1e15006f52f104c335ed40c31073a195bda58474
plan_head_after: 53b40ea907c82c2c6ebd54a7e9b4ac5d40a349f9

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Any navigation that replaces the game page goes through session.js offBackGuard(() => location.replace(url)); a bare location.replace on the guard entry leaves the page's own entry underneath"
    - "The back guard is identified by history.state.vpFlight, so it survives a reload; popstate only reads it, never pushes"
    - "Screen-edge offsets are max(<offset>, env(safe-area-inset-*)); elements stacked under an edge element use calc(max(...) + distance)"
    - "Probes can emulate a notch with CDP Emulation.setSafeAreaInsetsOverride and check real layout boxes"
    - "Frame-rate logic reads rawDelta in ms from the 'frame' hook; nothing counts frames"

key-files:
  created:
    - src/ui/phoneGuard.js
  modified:
    - src/game/session.js
    - src/ui/mapPicker.js
    - src/ui/touch.js
    - src/main.js
    - index.html
    - style.css
    - tests/browser-probes.mjs

key-decisions:
  - "Restart, Replay, Main menu and a map change step back off the guard entry before location.replace (offBackGuard): replacing the guard entry itself left the page's own entry underneath and added one old game page per sortie"
  - "The guard is recognised from history.state.vpFlight at load, so a reload in mid-flight keeps the one entry instead of adding another"
  - "A back press at a pause menu opened with Esc or the pause button, or at game over, is absorbed once (the guard entry is still current there); the next back leaves"
  - "The low-frame-rate notice is 64 characters ('Low frame rate — Low Power Mode may be on. Game speed is normal.'): the planned 108-character text started 265 px off an 844 px screen"
  - "Frames longer than 0.25 s are not samples; a 5 s window is 5 s of summed frame intervals, and a window that is not low starts a fresh one"
  - "The probe runner reports in TAP when PROBE_TAP=1, so the RED evidence check can read a failed probe"

patterns-established:
  - "offBackGuard(go): the one way to leave the game page for another game page"
  - "LOW_POWER_INIT: a shared probe init that holds animation frames to 33 ms or more and keeps every notification"

requirements-completed: [MOB-03]

coverage:
  - id: D1
    description: "Going back while flying pauses the game on the same page (one guard history entry, added at the first real input of a flight: Start, Resume, or the first key after ?autostart). The next back leaves the game; nothing is pushed in answer to going back"
    requirement: "MOB-03"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#backGuard"
        status: pass
    human_judgment: false
  - id: D2
    description: "Restart (twice, with a real input in between), a map change and Main menu replace the page: history.length stays at the page's entries plus the one guard entry, and the second back still leaves the game rather than landing on an earlier sortie"
    requirement: "MOB-03"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#backGuard (sortie2, guarded2, sortie3, map, mainMenu, left)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#replay"
        status: pass
    human_judgment: false
  - id: D3
    description: "viewport-fit=cover, and with a notch and home indicator (emulated insets top 11, left 47, bottom 21, right 59) the stats, minimap, ammo, objective, Ace Hunt panel, motion indicator, system buttons, stick, BOOST, weapon row and GUN all stay inside the safe area; .menu-screen padding follows the insets; with no insets every offset is the one from before"
    requirement: "MOB-03"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#phoneHardening (unchanged, outside = [], menuPadding)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Rotate prompt: a layer of its own (z-index 10000, clicks pass through), shown on a touch device held upright or square — over an open Settings dialog too — and hidden when held sideways; .tc-rotate is gone"
    requirement: "MOB-03"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#phoneHardening (upright 390x844, square 600x600, turnedBack 844x390)"
        status: pass
      - kind: other
        ref: "scratch screenshot: upright first-launch chooser with the prompt on top, one line"
        status: pass
    human_judgment: false
  - id: D5
    description: "Edge guard: while flying on a touch device a touch that starts closer than 24 px (plus the safe-area inset) to the left or right edge is cancelled; exactly 24 px is not; nothing is guarded when paused with Settings open, or without body.touch"
    requirement: "MOB-03"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#phoneHardening (edges, notchedEdges, inMenu, notTouch)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Low Power Mode: on a touch device one 'Low frame rate' notice per page once the median frame interval over 5 s of flight is 30 ms or more (29.9 ms and 60 fps give none, stalls are not counted, a desktop is never watched); simulated seconds equal the frame time given to the loop (each frame capped at 0.1 s) within 2 %"
    requirement: "MOB-03"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#lowPower"
        status: pass
    human_judgment: false
  - id: D7
    description: "Nothing else moved: golden ace trace exact, single-player loads no src/mp or src/net, module evaluation order unchanged, full browser suite and multiplayer browser suite pass"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
      - kind: e2e
        ref: "npm run test:browser (55 PASS, 0 FAIL, exit 0)"
        status: pass
      - kind: e2e
        ref: "npm run test:mp-browser (second run: 52 PASS, 0 FAIL, exit 0; the first run had 1 FAIL — see Issues Encountered)"
        status: pass
    human_judgment: true
    rationale: "The multiplayer suite failed once (a 120 s join timeout) and passed once. The log timestamps put a nine-hour machine suspension inside the failed run, but that the failure was caused by it is an inference, not something measured"
  - id: D8
    description: "On a real iPhone: HUD and controls clear of the notch and home indicator in both landscape directions, an edge back-swipe during flight pauses rather than leaves, and with Low Power Mode on the game keeps normal speed and shows the notice once"
    requirement: "MOB-03"
    verification: []
    human_judgment: true
    rationale: "Not run. Real safe-area insets, the iOS edge-swipe gesture and Low Power Mode throttling exist only on the device (the plan's two human-check items; plan truth marked verification: backstop)"

# Metrics
duration: 45min
completed: 2026-10-07
status: complete
---

# Phase 6 Plan 03: Phone hardening — back-swipe pauses, no history trail, safe areas, rotate prompt on top, Low Power Mode Summary

**A back guard that turns back-while-flying into pause, restarts that replace the page instead of piling up old ones, viewport-fit=cover with safe-area insets on the whole HUD, a top-layer rotate prompt, an edge-touch guard and a one-time low-frame-rate notice (src/ui/phoneGuard.js)**

## Performance

- **Duration:** about 45 min of work. Wall clock was 9h 38m: the machine sat idle overnight (23:41 → 08:37 local, by log timestamps) in the middle of the first multiplayer suite run.
- **Started:** 2026-10-06T21:09:52Z
- **Completed:** 2026-10-07T06:47:52Z
- **Tasks:** 3
- **Files modified:** 8 (1 created, 7 modified) — exactly the plan's `files_modified`

## Accomplishments

- Going back during a flight now opens the pause menu on the same page. Going back again leaves the game.
- Restart, Replay this map, Main menu and choosing another map replace the current page. Across two restarts, a map change and Main menu, `history.length` stayed at the page's entries plus the one guard entry.
- The page declares `viewport-fit=cover`, and the HUD, the touch controls and every menu keep clear of the notch and the home indicator. Offsets are unchanged where there is no inset.
- "Turn your phone sideways" is its own layer above every menu, the chooser and the splash.
- A touch that starts within 24 px of the left or right edge during a flight has its default action cancelled.
- At 30 fps the game keeps its speed, and a touch device shows one notice explaining the choppiness.

## Task Commits

1. **Task 1 (tracer): back guard + history-neutral navigation** — `f466602` (feat)
2. **Task 2: safe areas, rotate prompt layer, edge-touch guard** — `5e95e19` (feat)
3. **Task 3 (TDD): low-frame-rate notice** — `32fb787` (test, RED) → `53b40ea` (feat, GREEN)

Tracer gate: the run is interactive with `human_verify_mode: end-of-phase` and Task 1's verify is automated-only, so its verify was re-run after the commit (lint, backGuard, replay, menus, pause, startup, spNoMp, aceTrace — all PASS) before Task 2 started.

Commits are on `master`, local, hooks on, nothing pushed. `53b40ea` was amended once (message only) so that it states the multiplayer suite result accurately.

## Verification Results

| Check | Result |
|-------|--------|
| `npm run lint` | clean |
| `npm run test:sim` | 57 PASS, 0 FAIL |
| `npm run test:browser` (full, unfiltered, on the tree committed as `53b40ea`) | 55 PASS, 0 FAIL, exit 0 |
| `npm run test:mp-browser`, first run | 38 PASS, **1 FAIL** (`exception page.waitForURL: Timeout 120000ms exceeded`), then PASS noPageErrors |
| `npm run test:mp-browser`, second run | 52 PASS, 0 FAIL, "all passed", exit 0 |
| aceTrace | exact (181 samples per tier), fixture not re-recorded |
| spNoMp | 0 requests to src/mp or src/net without `?mp` |
| backGuard, phoneHardening, lowPower (new) | PASS |

Acceptance criteria, re-run on the final tree:

- Task 1: `location.assign` in session.js: 0, in mapPicker.js: 0. `import './ui/phoneGuard.js'` in main.js: 1. Imports from `../mp/` or `../net/` in phoneGuard.js: 0.
- Task 2: `viewport-fit=cover` in index.html: 1. `safe-area-inset-bottom` lines in style.css: 10, `safe-area-inset-top`: 12. `tc-rotate` in style.css: 0, in touch.js: 0.
- Task 3: `export function lowPowerVerdict` in phoneGuard.js: 1. Full browser run has PASS lowPower, backGuard, phoneHardening, aceTrace, spNoMp and no FAIL line. The multiplayer suite ended with PASS noPageErrors on both runs, with no FAIL line only on the second.

**Not verified here (needs the owner and a real iPhone):** real notch and home-indicator insets, the iOS edge back-swipe, and Low Power Mode (D8).

## Files Created/Modified

- `src/ui/phoneGuard.js` — back guard, edge guard, the rotate prompt element, the low-frame-rate watcher
- `src/game/session.js` — `offBackGuard(go)`; `restart()` and the default Main menu action use `location.replace` through it
- `src/ui/mapPicker.js` — `goToMap` uses `location.replace` through `offBackGuard`
- `src/ui/touch.js` — the `.tc-rotate` element is gone from the overlay markup
- `src/main.js` — static import of `./ui/phoneGuard.js`
- `index.html` — `viewport-fit=cover`
- `style.css` — safe-area insets, `#rotate-prompt`
- `tests/browser-probes.mjs` — probes backGuard, phoneHardening, lowPower; `LOW_POWER_INIT`; `PROBE_TAP=1`

## Decisions Made

- **Step off the guard before replacing the page.** See deviation 1.
- **The guard is whatever entry carries `history.state.vpFlight`.** A reload keeps an entry's state, so the reloaded page starts with the guard already in place.
- **One back is absorbed at a pause menu opened with Esc or the pause button, and at game over.** The guard entry is still current there, so the first back only removes it; the second leaves. Measured in a scratch run for both cases. This protects a run from one stray edge swipe on a menu. Strictly, the guard is *created* only while flying but can outlive the flight by one back press.
- **An `?autostart` flight is guarded from its first key or touch, not from the first frame** (as planned: a browser lets the back button stop only at an entry added during real input).
- **The inset used by the edge guard is read at load and on resize / orientationchange** (as planned), from a hidden element padded with `env()`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `location.replace` on the guard entry would have built the trail the plan set out to remove**
- **Found during:** Task 1
- **Issue:** While flying, the current history entry is the guard entry, with the page's own entry underneath. Replacing the guard entry leaves that page entry in place, and the next flight pushes a new guard on top. Measured in a scratch page: length 3 → 4 after the replace → 5 after the next push, and the second back landed on the old page. Each sortie would have added one old game page, with `?autostart`, to go back through.
- **Fix:** `offBackGuard(go)` in session.js. On a guard entry it clears the entry's state, steps back, and runs the `location.replace` on the page's own entry (with a 500 ms fallback). Restart, Main menu and `goToMap` all go through it. The backGuard probe gained a second sortie with a real input and a Main menu step; with the planned code `guarded2.length` would have been one higher.
- **Files modified:** src/game/session.js, src/ui/mapPicker.js, tests/browser-probes.mjs
- **Commit:** `f466602`

**2. [Rule 1 - Bug] A reload in mid-flight would have added a second guard entry**
- **Found during:** Task 1
- **Issue:** The plan starts every page with `armed = false`. A reload keeps the guard entry's state, so the first input after it would have pushed another entry, and leaving would have taken one more back per reload.
- **Fix:** `armed` starts from `history.state.vpFlight`, and is re-read on `pageshow`. Measured: after a reload the length is unchanged, Start adds nothing, and back pauses on the same page.
- **Files modified:** src/ui/phoneGuard.js
- **Commit:** `f466602`

**3. [Rule 1 - Bug] The planned notice text did not fit a phone screen**
- **Found during:** Task 3
- **Issue:** Notifications are one line, anchored right, and slide left. The planned 108-character text measured 1099 px on an 844 px screen: it started 265 px off the left edge, so its first words were never visible.
- **Fix:** `Low frame rate — Low Power Mode may be on. Game speed is normal.` (64 characters). The probe checks that the notice starts on screen. "Turn it off for smoother flight" was dropped.
- **Files modified:** src/ui/phoneGuard.js, tests/browser-probes.mjs
- **Commit:** `53b40ea`

**4. [Rule 2 - Missing critical] More edge elements than the plan listed needed insets**
- **Found during:** Task 2
- **Issue:** The plan's truth says every HUD edge element; its list left out the notifications (right edge — where the new notice appears), the Ace Hunt panel (right edge), the conquered panel, and the boss frame and objective offsets that stack under the ammo panel.
- **Fix:** Insets on those too, and on the non-touch minimap and ammo positions. Values are unchanged at inset 0 (checked by the probe for the touch layout).
- **Files modified:** style.css
- **Commit:** `5e95e19`

**5. [Rule 3 - Blocking] The RED evidence check could not read the probe runner's output**
- **Found during:** Task 3 (RED)
- **Issue:** `check tdd-red-evidence` returned `INVALID_RED (zero_tests_discovered)` on the real output, because it parses TAP and the runner prints `PASS name` / `FAIL name`.
- **Fix:** The runner also reports in TAP when `PROBE_TAP=1`. A probe that threw, or failed only on a page error, is named apart (`name (probe error)`), so only a failed check can count as RED. Default output is unchanged. Re-run on the RED tree: `RED_EVIDENCE_OK (target_test_failed)`.
- **Files modified:** tests/browser-probes.mjs
- **Commit:** `32fb787`

### Smaller differences from the plan's wording

- **Rotate prompt look:** `width: max-content` (it wrapped to two lines at 390 px) and a more opaque background, since it now sits over menus.
- **Extra exports:** `offBackGuard` (session.js) and `_lowPowerFrame` (phoneGuard.js, so a probe can feed frame times by hand).
- **backGuard probe:** loads a neutral page first so that "leaves" can be observed; waits for the `load` event instead of `waitForNavigation`, which also resolves on the same-page step back.
- **phoneHardening probe:** `?invulnerable`; besides the planned stylesheet text check it emulates a notch through CDP and checks real layout boxes; it also checks the right-edge and inset boundaries and a page without `body.touch`. If the CDP call is not available the layout part is skipped and the result says `emulated: false` — it would then pass without proving the layout.
- **lowPower probe:** flies until the notice is up (45 s at most) rather than a fixed 6 s, and uses two more pages (desktop; a phone at the start menu fed frame times by hand for the 29.9 / 30 ms boundary).

---

**Total deviations:** 5 auto-fixed (3 bugs, 1 missing critical, 1 blocking)
**Impact on plan:** Deviations 1 and 2 are what make the "no trail" truth hold in practice. No file outside `files_modified` was touched.

## TDD Gate Compliance

The plan is `type: execute` and the phase runs with `tdd_mode: false`, so the runtime gate was not active. Task 3 still followed RED → GREEN:

- **RED** `32fb787`: `PROBE_TAP=1 npm run test:browser -- lowPower`, exit 1, `not ok 1 - lowPower`. The probe ran to its end and failed its own checks: `verdicts` null (no `lowPowerVerdict`), 0 notices after 45 s of flight, no window results. `check tdd-red-evidence` → `RED_EVIDENCE_OK`. The speed check (simulated seconds = frame time given) already passed at RED: that part of the task is proof of existing behaviour, not new code.
- **GREEN** `53b40ea`: lowPower passes.
- No refactor commit.

## Issues Encountered

- **The first multiplayer suite run failed once.** It stopped with `page.waitForURL: Timeout 120000ms exceeded` while a co-op guest page was joining a room, after 38 passing checks. The run's log was written from 23:41 to 08:37 local, against about 8 minutes for a normal run, so the machine was idle or suspended for about nine hours in the middle of it. A second run passed all 52 checks. The failing step is a page load with no input, which the new code does not touch (the guard needs a real input). I did not reproduce the failure, so the suspension is the likely cause, not a proven one.
- **Headless frames are slow here.** Software rendering gave 40–190 ms a frame, so the 33 ms throttle in `lowPower` made no difference on this machine, and most frames hit the 0.1 s cap. The probe therefore proves "simulated time = frame time given" and the notice, but not specifically at 30 fps. The 29.9 / 30 ms boundary is covered by the hand-fed frames.
- **`triggerGameOver()` does nothing on an `?invulnerable` page.** A scratch check used it first and had to be repeated without it.

## Known Stubs

None.

`.planning/WINDOWS.md` does not exist, so no ledger entry was written.

## Threat Flags

None. The new surface is the history and touch handling in the plan's threat model. T-06-06: at most one guard entry (recognised from `history.state`), added only by trusted input while flying, never pushed from `popstate`, the second back leaves, restarts replace — all in backGuard. T-06-07: only within 24 px + inset of the left or right edge, only while flying, only with `body.touch` — in phoneHardening. T-06-SC: no packages added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- MOB-03 is complete in code and probes (the permission part came from 06-02). The real-device checks are open (D8).
- **Still open: the weapon row at the largest button size.** On a 390 px-high screen at size 1.5 it still crosses the objective line and the Ace Hunt panel. Not fixed here: it needs a decision on where those two panels go on a phone, not an inset. This plan did not change it.
- **Multiplayer navigation still adds history entries.** `src/mp/index.js` (rejoin) and `src/mp/rooms.js` (join, create, single-player link) use `location.assign` and are outside this plan. From a guarded flight they leave a page to go back to. They should move to `offBackGuard(() => location.replace(...))`.
- **The edge guard is a partial measure on iOS.** Cancelling `touchstart` stops the edge swipe only in part (research Pitfall 6); the back guard is what keeps the flight.
- **A slow phone gets the same notice** as one in Low Power Mode (the text says "may be on").
- For 06-04: `phoneGuard.js` listens for `keydown` on `document` in the bubble phase; `stopPropagation` on another `document` listener does not hide the event from it, `stopImmediatePropagation` would.
- For 06-06 (first-flight hint): `#rotate-prompt` is at z-index 10000; anything meant to sit under it must stay below.

## Self-Check: PASSED

- All 8 files in key-files exist on disk.
- Commits `f466602`, `5e95e19`, `32fb787`, `53b40ea` exist; `git rev-list --count 1e15006..HEAD` = 4 before this summary.
- Every task's acceptance criteria were re-run on the final tree and pass, with the one exception stated above: the multiplayer suite had a FAIL line on its first run.

---
*Phase: 06-controls-and-first-run-polish*
*Completed: 2026-10-07*
