---
phase: 06-controls-and-first-run-polish
plan: 02
subsystem: controls
tags: [controls, touch, tilt, motion-permission, phone-presets, settings, playwright]

# Dependency graph
requires:
  - phase: 06-controls-and-first-run-polish
    provides: "06-01 — controls in the career record (controls.js setControls / touchPreset / touchTune, schema.js TOUCH_PRESETS / TOUCH_LIMITS), assist.js shaping, touch.js applyPreset and the Arcade stick, probe.context"
provides:
  - src/ui/motion.js — askMotion() (permission request called synchronously inside a tap), motionPermission(), onMotionPermission(fn), motionNeedsTap()
  - src/ui/presetChooser.js — first-launch phone chooser: openPresetChooser(), maybeOfferChooser(), closePresetChooser(), chooserOpen()
  - touch overlay presets Tilt, Pro dual-wheels (tuned) and Hybrid beside Arcade; Arcade fallback while tilt is not live
  - Settings → Touch controls fieldset (data-control touch.preset / touch.sensitivity / touch.deadzone / touch.invert / touch.size / touch.opacity) and CSS variables --tc-scale / --tc-opacity
  - pause-menu preset switch (data-action touch-preset) and the Start-tap motion ask in session.js
  - browser probes phoneChooser, touchTuning, phonePause, phoneMotion; shared PHONE context constant
affects: [06-03, 06-04, 06-06, 06-07, phone hardening, safe areas, first-flight hint, settings audit]

# Actuals (#2632)
actuals:
  tokens: 20481
  tasks: 3
  commits: 3
plan_head_before: f09c946e877cc82ecea8f511bd2ee94d2d16c358
plan_head_after: 47a0e58190ce51552ce5314fb0c16679061b2ff1

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Motion access is asked through one module (ui/motion.js); callers call askMotion() first in their click / touchend handler and react through onMotionPermission"
    - "The overlay flies an effective preset: the saved one, or the Arcade stick while a tilt preset is not live; the saved preset is never rewritten by a fallback"
    - "Per-preset size and opacity are CSS variables on #touch-controls; every px size in the touch section is calc(px * var(--tc-scale, 1))"
    - "Settings fields for career-stored choices carry data-control names (not data-setting) and are built with createElement / textContent"

key-files:
  created:
    - src/ui/motion.js
    - src/ui/presetChooser.js
  modified:
    - src/ui/touch.js
    - src/game/session.js
    - index.html
    - style.css
    - tests/browser-probes.mjs

key-decisions:
  - "motion.js works out 'insecure' and 'unavailable' at load as well as 'granted'; it still never asks outside a caller's tap"
  - "A tilt preset whose sensor reports nothing for 3 s gives the stick back with one message, and returns to tilt at the first reading"
  - "The first-launch chooser is offered only on touch-first devices (coarse pointer), not on the first touch of a touch-screen laptop"
  - "LEVEL acts on touchend/click (it used to act on touch-down), because that is the tap that may have to ask for motion access"
  - "The pause switch compares against the preset in use (saved, or Arcade when none is saved), so tapping the lit button never writes"
  - "Button size and opacity come from the preset being flown; the Settings sliders edit the saved preset"

patterns-established:
  - "tilt.by ('preset' | 'toggle') says who switched the sensors on, so the Pro TILT toggle and the tilt presets do not fight"
  - "Probes that need the permission API stub DeviceMotionEvent.requestPermission in an init script and record navigator.userActivation.isActive at the call"

requirements-completed: [MOB-01, MOB-02, MOB-03]

coverage:
  - id: D1
    description: "First launch on a phone: a chooser with four cards in fixed order (Arcade stick first, focused, marked Recommended; Tilt; Pro dual-wheels; Hybrid). One tap stores the preset in the career and returns to the start menu with Start focused. Esc keeps the Arcade stick; a career that already has a preset, a reload, and ?autostart pages never see it"
    requirement: "MOB-01"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#phoneChooser (844x390, hasTouch, isMobile)"
        status: pass
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#phoneMotion (Escape closes the chooser and stores arcade)"
        status: pass
    human_judgment: false
  - id: D2
    description: "All four presets fly, each with GUN, MSL, FLR, BOMB, NAP and LASER on screen: Tilt (phone tilt steers pitch and roll, coordinated yaw, automatic throttle, BOOST, LEVEL), Pro dual-wheels (two wheels and the touchWheels mapping as before), Hybrid (tilt for pitch and roll, a small right stick for yaw and throttle, no BOOST)"
    requirement: "MOB-01"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#phoneChooser (tilt overlay, devicemotion events steer)"
        status: pass
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#touchTuning (pro overlay, hybrid small stick: yaw and throttle)"
        status: pass
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#phoneArcade (arcade and pro axes unchanged)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Settings → Touch controls (touch devices only): preset select plus the saved preset's sensitivity, dead zone, invert pitch, button size and opacity. Every change applies at once without a reload and is stored per preset in the career; the wheel pickers show for Pro only"
    requirement: "MOB-02"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#touchTuning (sensitivity doubles the axis, 0.2 inside a 0.3 dead zone gives 0, invert flips pitch, size 1.5 → 225px, opacity 0.5, per-preset defaults, reload keeps everything)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#settings (the existing settings still apply and persist)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Pause menu on touch devices: a one-tap preset switch (Stick, Tilt, Wheels, Hybrid) with aria-pressed on the preset in use. Tapping the preset in use changes nothing; a switch while a finger is down leaves every axis at rest at once"
    requirement: "MOB-01"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#phonePause (0 career events and unchanged stored record on the same-preset tap; all axes 0 after a mid-touch switch)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Page-side motion permission logic: the permission request is made only from a tap that needs tilt (Tilt/Hybrid chooser card, Start with a saved tilt preset, the Tilt/Hybrid pause button, LEVEL while waiting or refused, the Pro TILT toggle, the Settings preset select), synchronously inside that tap, never on load or when a preset is merely stored. Refused: the Arcade stick flies with one message, the saved preset stays, LEVEL stays on screen and asks again"
    requirement: "MOB-03"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#phoneMotion (0 asks on load and after storing tilt; Start tap asks with userActivation true; refusal → arcade overlay, saved 'tilt', one message; LEVEL tap asks again → tilt)"
        status: pass
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#phoneChooser (one ask, inside the card tap; Start does not ask again)"
        status: pass
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#phonePause (no ask for Stick or Wheels; one ask inside the Hybrid tap)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Desktop is untouched: no overlay, no chooser, no Touch controls fieldset, no permission request; the pause switch is not displayed and not focusable; the golden ace trace is exact; single-player loads no src/mp or src/net"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
      - kind: e2e
        ref: "npm run test:browser (52 probes, 0 FAIL, exit 0)"
        status: pass
      - kind: other
        ref: "one-off desktop check (1440x900, no touch): body.touch false, no #touch-controls, no #preset-chooser, 0 permission calls, .preset-switch display none, pause focusables = resume, restart, settings, menu"
        status: pass
    human_judgment: false
  - id: D7
    description: "On a real iPhone (Safari, LAN https via npm run mp-server -- --tls) the Tilt card and the Start tap raise the iOS motion prompt on the tap itself, tilt flies after Allow, and Deny falls back to the stick with the message"
    requirement: "MOB-03"
    verification: []
    human_judgment: true
    rationale: "Not run. The real iOS prompt and its timing cannot be produced in headless Chrome; the probes use a stub of the permission API (plan truth marked verification: backstop, research A4/A5)"
  - id: D8
    description: "Each preset feels right on a real phone: Tilt and Hybrid response, the Hybrid small stick under the right thumb, slider ranges, and readability at the largest button size"
    requirement: "MOB-02"
    verification: []
    human_judgment: true
    rationale: "Not run. Feel, thumb reach and readability cannot be judged headless. One known layout limit to look at: at button size 1.5 on a 390px-high screen the weapon row crosses the objective line and the Ace Hunt panel (it no longer covers the pause button)"

# Metrics
duration: 50min
completed: 2026-10-06
status: complete
---

# Phase 6 Plan 02: Every phone preset in one tap — chooser, Tilt / Pro / Hybrid, per-preset sliders, pause switch, motion permission from the tap Summary

**A first-launch chooser, Tilt and Hybrid overlays beside the Arcade stick and the Pro wheels, per-preset sliders in Settings, a one-tap switch in the pause menu, and motion access asked synchronously inside the tap that needs it (ui/motion.js)**

## Performance

- **Duration:** 50 min
- **Started:** 2026-10-06T20:16:03Z
- **Completed:** 2026-10-06T21:06:13Z
- **Tasks:** 3
- **Files modified:** 7 (2 created, 5 modified) — exactly the plan's `files_modified`

## Accomplishments

- A first-time phone player sees "How do you want to fly?" with four big cards. One tap stores the preset in the career and returns to the start menu with Start focused. Closing it any other way keeps the Arcade stick, and it is never offered again.
- All four presets fly. Tilt: the phone steers, automatic throttle, BOOST, LEVEL. Pro dual-wheels: as before, now with its own dead zone, sensitivity and invert. Hybrid: tilt steers, a small right stick gives yaw and throttle. Every preset keeps all six weapon buttons.
- Settings → Touch controls holds the preset and its sensitivity, dead zone, invert pitch, button size and opacity. Changes apply at once and are stored per preset in the career.
- The pause menu has a one-tap preset switch on touch devices.
- Motion access is asked for only from a tap that needs tilt, and the browser call runs synchronously inside that tap. The old awaited loop over two permission APIs in `toggleTilt` is gone; `touch.js` no longer calls the permission API at all.
- When tilt is refused, the page is not https://, or no motion data arrives, the Arcade stick flies with one message. The saved preset stays as chosen and LEVEL stays on screen to ask again.
- Desktop is unchanged: the golden ace trace is exact and single-player loads nothing from `src/mp` or `src/net`.

## Task Commits

1. **Task 1 (tracer): chooser + motion.js + Tilt overlay, one path end to end** — `0443ae9` (feat)
2. **Task 2: Hybrid, Pro tuning, Settings → Touch controls, CSS-variable size and opacity** — `7b3d3c5` (feat)
3. **Task 3: pause-menu switch, probes for the no-op, mid-touch and refusal edges** — `47a0e58` (feat)

Tracer gate: the run is interactive with `human_verify_mode: end-of-phase` and Task 1's verify is automated-only, so its verify was re-run end to end after the commit (lint, phoneChooser, phoneArcade, menus, startup, spNoMp, aceTrace — all PASS) before Task 2 started.

Commits were made on `master`, locally, with hooks on and nothing pushed. The executor's branch check reports `master` as protected; the phase rules state that committing on `master` is correct for this single-trunk repo.

## Verification Results

| Check | Result |
|-------|--------|
| `npm run lint` | clean |
| `npm run test:sim` | 57 PASS, 0 FAIL |
| `npm run test:browser` (full, unfiltered, run on the tree committed as `47a0e58`) | 52 PASS, 0 FAIL, exit 0 |
| aceTrace | exact (181 samples per tier), fixture not re-recorded |
| spNoMp | 0 requests to src/mp or src/net without `?mp` |
| phoneChooser, touchTuning, phonePause, phoneMotion (new) | PASS |
| phoneArcade, menus, pause, settings, hangar, careerExportUi, startup | PASS |
| Desktop one-off check | no overlay, chooser, fieldset or permission call; switch not displayed |

Acceptance criteria, re-run on the final tree:

- Task 1: `requestPermission` in touch.js: 0. `askMotion` in session.js: 3, in presetChooser.js: 2.
- Task 2: `touch.sensitivity` in touch.js: 1. `--tc-scale` lines in style.css: 15.
- Task 3: `data-action="touch-preset"` lines in index.html: 4. `'touch-preset'` in session.js: 1.

**Not verified here (needs the owner and a real device):** the real iOS motion prompt (D7) and the feel of each preset on a phone (D8). Both are the plan's `<human-check>` items.

## Files Created/Modified

- `src/ui/motion.js` — the one place that asks for motion access; state, listeners, `motionNeedsTap()`
- `src/ui/presetChooser.js` — the first-launch chooser modal (hangar.js pattern), fixed text via `textContent`
- `src/ui/touch.js` — Tilt and Hybrid overlays, tuned Pro wheels, the Arcade fallback and its messages, LEVEL as the ask button, Settings → Touch controls, CSS variables, `releaseAll()`
- `src/game/session.js` — Start-tap ask, `touch-preset` action and its `aria-pressed` sync, the chooser as an open menu
- `index.html` — the pause-menu preset switch
- `style.css` — chooser cards, preset switch, `--tc-scale` / `--tc-opacity`, Hybrid small stick, LEVEL while tilt is wanted
- `tests/browser-probes.mjs` — probes phoneChooser, touchTuning, phonePause, phoneMotion; `PHONE` context constant

## Decisions Made

- **LEVEL acts on touchend/click.** It used to recentre on touch-down. The tap that may have to ask for motion access must be a completed tap, so recentring now happens on release as well.
- **Size and opacity follow the preset being flown.** While a saved Tilt preset flies the stick, the stick uses the Arcade tuning; the Settings sliders edit the saved preset.
- **The pause switch compares with the preset in use.** With nothing saved, Stick is lit and tapping it writes nothing.
- **Task 3 needed no change in touch.js.** Releasing every wheel, BOOST and GUN on a switch landed with Task 1's layout rework (`releaseAll()` in `applyPreset`); Task 3 added the probe that proves it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] An http:// page with a saved Tilt preset would have waited for a tap that could never come**
- **Found during:** Task 1
- **Issue:** The plan has motion.js compute only `'granted'` at load. On an insecure page a browser without a permission function would stay `'unknown'` with `motionNeedsTap()` false: no LEVEL, no ask, and the wrong message.
- **Fix:** `'insecure'` and `'unavailable'` are also worked out at load. Nothing is asked at load.
- **Files modified:** src/ui/motion.js
- **Commit:** `0443ae9`

**2. [Rule 2 - Missing critical] A tilt preset with access allowed but no sensor data left the plane with no steering**
- **Found during:** Task 1
- **Issue:** Desktop Chrome delivers motion events whose readings are null. With Tilt saved, no wheel is on screen and nothing steers.
- **Fix:** If no reading arrives within 3 s the stick comes back with "No motion sensor — flying with the stick". The first real reading returns to tilt.
- **Files modified:** src/ui/touch.js
- **Verification:** the phone probes dispatch readings and end on the tilt overlay; not covered by a dedicated probe (see Next Phase Readiness)
- **Commit:** `0443ae9`

**3. [Rule 1 - Bug] On a touch-screen laptop the tap that wakes the overlay could have landed on a chooser card**
- **Found during:** Task 1
- **Issue:** The plan offers the chooser at the end of `enable()`. On a non-touch-first device `enable()` runs at the first touchstart, so the chooser could open under the finger before that tap's click.
- **Fix:** The chooser is offered only on touch-first devices (coarse pointer). Others keep the Arcade default and can choose in Settings or the pause menu.
- **Files modified:** src/ui/touch.js
- **Commit:** `0443ae9`

**4. [Rule 2 - Missing critical] Gamepad Start would have started the game underneath an open chooser**
- **Found during:** Task 1
- **Issue:** `input.js` calls `startGame()` on Start while awaiting; the chooser would have stayed open over a running game, and D-pad focus went to the inert start menu.
- **Fix:** `startGame()` closes the chooser (the Arcade stick is kept) and `activeMenu()` returns the chooser while it is open.
- **Files modified:** src/game/session.js, src/ui/presetChooser.js (`closePresetChooser`)
- **Commit:** `0443ae9`

**5. [Rule 1 - Bug] At a large button size the weapon row covered the pause button**
- **Found during:** Task 2 (screenshot at size 1.5 on 844×390)
- **Issue:** The row rises with the wheel size and reached the top-right system buttons.
- **Fix:** The row stops 60px from the top. It still crosses HUD panels at the largest size on a short screen (D8).
- **Files modified:** style.css
- **Commit:** `7b3d3c5`

**6. [Rule 2 - Missing critical] The pause box with the new row filled a phone screen edge to edge**
- **Found during:** Task 3 (screenshot)
- **Issue:** The box is centred with no scrolling; a slightly shorter viewport would have clipped it.
- **Fix:** On touch devices the box has tighter padding and scrolls instead of clipping.
- **Files modified:** style.css
- **Commit:** `47a0e58`

### Probe differences from the plan's wording

- `phoneChooser` uses `?invulnerable` instead of an empty query, so a crash cannot hide the overlay mid-probe.
- `touchTuning` stubs the permission API. The plan assumed a non-iPhone browser has no permission function, but the Chrome build used by the suite does have `DeviceMotionEvent.requestPermission`, so without the stub Hybrid would have flown the stick. The probe also checks the small stick's yaw and throttle.
- `phonePause` also counts career change events around the same-preset tap. The plan's "stored string unchanged" check alone could not tell a true no-op from a redundant save, because a delta that changes nothing writes nothing.
- `phoneMotion` presses Escape on the chooser first (the page starts with no preset), which also covers the "closing keeps Arcade" path.

---

**Total deviations:** 6 auto-fixed (3 bugs, 3 missing critical)
**Impact on plan:** All protect steering, taps or layout on real devices. No file outside `files_modified` was touched.

## Issues Encountered

- **One acceptance criterion failed on the first pass and was fixed.** Task 2's grep for `touch.sensitivity` in touch.js returned 0, because the `data-control` names were built from a key table. The table now holds the full names (`touch.sensitivity`, …), all Task 2 criteria were re-run and its verify repeated, and only then was the task committed.
- **The Chrome build used by the suite exposes `DeviceMotionEvent.requestPermission`.** So the "needs a tap" path is not iPhone-only there. This was measured on the local desktop Chrome only; real Android Chrome was not checked.
- A scratch screenshot script timed out once when it kept five pages open at the same time. It was the script, not the game; each page loads on its own.

## Known Stubs

None. The 06-01 stub (`overlayPreset()` flying the Arcade stick for a stored Tilt or Hybrid) is resolved by this plan.

`.planning/WINDOWS.md` does not exist, so no ledger entry was written.

## Threat Flags

None. The only new surface is the motion-sensor permission, which is T-06-04 in the plan's threat model; its mitigation is tested by phoneChooser, phonePause and phoneMotion (call counts and `navigator.userActivation.isActive`). T-06-05: all chooser and Settings text is fixed and set with `textContent`; tune values reach CSS variables only after `cleanControls` clamps them. T-06-SC: no packages added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 06-03 (safe areas, back-swipe, rotate prompt, Low Power Mode) can build on `motion.js` and the `--tc-scale` sizes. The rotate prompt is still inside `#touch-controls`, so it sits under the chooser in portrait (research Pitfall 5).
- MOB-03 is only partly done here (the permission flow). 06-03 also declares it and completes it.
- **Owner checks on real devices (not done):** the iOS motion prompt on the card, Start, pause and LEVEL taps (D7); the feel of Tilt, Hybrid and the sliders, and the crowding at the largest button size (D8).
- **After Restart a tilt player may have to tap LEVEL once.** Restart reloads with `?autostart`, so there is no Start tap to carry the ask. This is inherent on iPhone; whether Android Chrome behaves the same was not verified. On such a page the message still says "Tap Start or LEVEL", although there is no Start.
- The 3-second "no sensor data" fallback has no probe of its own.
- For 06-04: `settings.invertPitch` still multiplies touch pitch in `flight.js`, so it stacks with a preset's own invert until the key-only scoping lands (unchanged from 06-01).
- For 06-05: gamepad "back" does not close the chooser yet; a synthetic Escape on the focused element will, since the dialog handles Escape.

## Self-Check: PASSED

- All 7 files in key-files exist on disk; `motion.js` and `presetChooser.js` export the planned functions.
- Commits `0443ae9`, `7b3d3c5`, `47a0e58` exist; `git rev-list --count f09c946..HEAD` = 3 before this summary.
- Every task's acceptance criteria were re-run on the final tree and pass.

---
*Phase: 06-controls-and-first-run-polish*
*Completed: 2026-10-06*
