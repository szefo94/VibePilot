---
phase: 06-controls-and-first-run-polish
plan: 01
subsystem: controls
tags: [controls, touch, career-save, input-shaping, playwright, eslint]

# Dependency graph
requires:
  - phase: 03-pilot-career-and-match-loop
    provides: the versioned career record (save.js sanitize / applyDelta / export code) and the live career (career.js setCosmetics pattern)
provides:
  - src/controls/schema.js — pure control schema (TOUCH_PRESETS, PAD_FAMILIES, PAD_LAYOUTS, HELD/TAP/ACTIONS, DEFAULT_BINDINGS, tunes and limits, CODE_RE, MAX_CODES, defaultControls, cleanControls, mergeControls)
  - src/controls/assist.js — pure input shaping (axis, stickRadial, autoThrottle, coordinatedYaw, YAW_MIX, CRUISE, THROTTLE_BAND)
  - src/controls/controls.js — live controls store (controls, setControls, onControlsChange, touchPreset, touchTune)
  - career record field `controls` inside save format 1; career.js setCareerControls(patch)
  - touch overlay Arcade stick preset (default) with automatic throttle and BOOST; applyPreset / root.dataset.preset
  - browser probe runner option `probe.context`; probe phoneArcade; strict lint block for pure controls modules
affects: [06-02, 06-03, 06-04, 06-05, 06-06, 06-07, 06-09, phone presets, key rebinding, gamepad layouts, settings audit]

# Actuals (#2632)
actuals:
  tokens: 15980
  tasks: 2
  commits: 3
plan_head_before: 4aa8d146389bbcc22cf1646bdd8071ee9d93265a
plan_head_after: 14b11bac964a96c202259993d605c206b2cec92d

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Portable control choices live in the career record's `controls` section; device settings stay in core/settings.js"
    - "Pure controls modules (no imports beyond ./*.js, no browser globals) are shared by the save and the Node tests"
    - "Input code reads a cached controls object per frame; the career view is never built per frame"
    - "A browser probe may ask for its own Playwright context (phone, reduced motion) through `context`"

key-files:
  created:
    - src/controls/schema.js
    - src/controls/assist.js
    - src/controls/controls.js
  modified:
    - src/career/save.js
    - src/career/career.js
    - src/ui/touch.js
    - style.css
    - eslint.config.js
    - tests/career.mjs
    - tests/browser-probes.mjs

key-decisions:
  - "A controls delta is merged, not swapped in: the parts it names replace the current ones, a whole section still replaces everything"
  - "mergeControls ignores unusable patch values (unknown preset, NaN, a non-list for a key) — the current choice stays"
  - "Automatic throttle runs at once on a touch-first device; elsewhere it waits for the first touch on an overlay control"
  - "controls.js takes its cache when it loads, so career.js must run first: input.js imports entities/rival.js before ui/touch.js"
  - "Tilt and Hybrid stored presets fly the Arcade overlay until 06-02; applyPreset is the one layout entry, applyLayout is Pro only"

patterns-established:
  - "cleanControls walks only the fixed lists, so output order is fixed and unknown keys can never reach the record"
  - "Shaping helpers take an optional `out` object, so per-frame callers make no garbage"

requirements-completed: [MOB-01]

coverage:
  - id: D1
    description: "Control choices live in a `controls` section of the career record inside save format 1; they survive a reload and travel in the export code, and an older client keeps the rest of the career"
    requirement: "MOB-01"
    verification:
      - kind: unit
        ref: "tests/career.mjs#controlsExportRoundTrip"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#controlsExportStable"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#controlsFormatOne"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#controlsOldClientKeepsCareer"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#controlsApplyDelta"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#phoneArcade (reload keeps preset, stored v === 1)"
        status: pass
    human_judgment: false
  - id: D2
    description: "cleanControls is a pure whitelist: defaults for empty or garbage input, clamped numbers, presets and layouts from fixed lists, bounded key-code lists, no prototype keys, one fixed key order"
    requirement: "MOB-01"
    verification:
      - kind: unit
        ref: "tests/career.mjs#controlsDefaults"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#controlsClamp"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#controlsPresetEnum"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#controlsKeyCodes"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#controlsEmptyVsMissing"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#controlsNoProto"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#controlsFixedOrder"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#controlsMerge"
        status: pass
    human_judgment: false
  - id: D3
    description: "A first-time phone player flies the Arcade stick: one stick for pitch and roll with a little yaw, automatic throttle, hold-to-BOOST, and GUN plus MSL/FLR/BOMB/NAP/LASER on screen; the Pro wheels fly as before"
    requirement: "MOB-01"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#phoneArcade (844x390, hasTouch, isMobile)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The Arcade stick feels right on a real phone: cruise at 0.75 x maxSpeed with a 0.1 band, 0.2 coordinated yaw, the size and place of the stick and BOOST under the thumbs"
    requirement: "MOB-01"
    verification: []
    human_judgment: true
    rationale: "Research A10 is a first estimate; feel and thumb reach on a real phone can't be measured in headless Chrome (plan truth marked verification: backstop)"
  - id: D5
    description: "Shaping helpers behave exactly at their boundaries: no jump at the dead zone, full deflection clamps to +-1, automatic throttle is 0 at cruise"
    requirement: "MOB-01"
    verification:
      - kind: unit
        ref: "tests/career.mjs#assistAxisBoundary"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#assistStickRadial"
        status: pass
      - kind: unit
        ref: "tests/career.mjs#assistAutoThrottle"
        status: pass
    human_judgment: false
  - id: D6
    description: "Desktop is untouched: the golden ace trace is exact, single-player loads no src/mp or src/net, and the whole browser suite passes"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
      - kind: e2e
        ref: "npm run test:browser (48 probes, 0 FAIL)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Pure controls modules are held to no browser globals and ./*.js imports only by ESLint"
    verification:
      - kind: other
        ref: "npm run lint (and a stdin check: '../config.js' import, document and performance are errors in src/controls/assist.js)"
        status: pass
    human_judgment: false

# Metrics
duration: 23min
completed: 2026-10-06
status: complete
---

# Phase 6 Plan 01: Controls in the career save + the Arcade stick (phone tracer) Summary

**A `controls` section in the format-1 career record (whitelisted by a pure schema), a cached controls store, and the Arcade stick as the default phone preset with automatic throttle and BOOST**

## Performance

- **Duration:** 23 min
- **Started:** 2026-10-06T19:52:09Z
- **Completed:** 2026-10-06T20:15:00Z
- **Tasks:** 2
- **Files modified:** 10 (3 created, 7 modified)

## Accomplishments

- Control choices now have one portable home: `controls` in the career record, inside save format 1. It holds the phone preset and per-preset tuning, gamepad tuning per controller family, and key bindings. It survives a reload and travels in the export code.
- `cleanControls` builds a fresh object from fixed lists only. Bad numbers are clamped or fall back to defaults, key-code lists are read to at most 8 entries and keep at most 2 codes, and prototype keys can never reach the record.
- A first-time phone player flies the Arcade stick: one stick for pitch and roll with a little yaw into the turn, automatic throttle, and a hold-to-BOOST button. Every weapon button stays on screen. The Pro wheels are unchanged and one choice away.
- Desktop flight is unchanged: the golden ace trace is exact, and single-player still loads nothing from `src/mp` or `src/net`.
- Browser probes can now ask for their own Playwright context (a phone, later reduced motion).

## Task Commits

1. **Task 1 (tracer): schema + record section + store + Arcade overlay, proven across a reload** — `7e1c514` (feat)
2. **Task 2 (TDD): controls schema hardening**
   - RED: `6ae0ffc` (test) — 16 new checks; 15 passed at once, `controlsApplyDelta` failed as intended
   - GREEN: `14b11ba` (feat) — `applyDelta` merges a controls delta; strict lint block for pure controls modules

Tracer gate: the Task 1 verify was re-run end to end after its commit (lint, test:sim, phoneArcade, careerSave, careerExport, startup, spNoMp, aceTrace — all PASS) before Task 2 started.

## Verification Results

| Check | Result |
|-------|--------|
| `npm run lint` | clean |
| `npm run test:sim` | 57 PASS (12 sim + 45 career, 16 of them new), 0 FAIL |
| `npm run test:browser` (full, unfiltered) | 48 PASS, 0 FAIL, exit 0 |
| aceTrace | exact (181 samples per tier), fixture not re-recorded |
| spNoMp | 0 requests to src/mp or src/net without `?mp` |
| phoneArcade | PASS (see D3) |

Task 1 acceptance: `controls: cleanControls(` appears 2 times in save.js; `FORMAT = 1` kept; `export function setCareerControls` present; schema.js has 0 imports; touch.js has 0 mentions of `careerView`.
Task 2 acceptance: all 16 named PASS lines present; `src/controls/schema.js` appears 2 times in eslint.config.js.

## Files Created/Modified

- `src/controls/schema.js` — the fixed lists, defaults and limits; `defaultControls`, `cleanControls`, `mergeControls`
- `src/controls/assist.js` — `axis`, `stickRadial`, `autoThrottle`, `coordinatedYaw` and their constants
- `src/controls/controls.js` — cached controls over the career; change events only when the controls really change
- `src/career/save.js` — `controls` in `emptyRecord` and `sanitize`; `applyDelta` merges a controls delta; format stays 1
- `src/career/career.js` — `controls: null` in the delta; `setCareerControls(patch)`
- `src/ui/touch.js` — Arcade preset, BOOST hold button, `applyPreset`, `stopTilt`, the Arcade branch of `updateTouchAxes`
- `style.css` — `.tc-boost` and the `data-preset="arcade"` rules; BOOST hidden behind menus
- `eslint.config.js` — strict block for six pure controls modules (four are created by later plans)
- `tests/career.mjs` — controls section (13 checks) and shaping section (3 checks)
- `tests/browser-probes.mjs` — per-probe context in the runner; probe `phoneArcade`

## Decisions Made

- **A controls delta is merged.** The parts a delta names replace the current ones; the rest stay. A whole section still replaces everything, so `career.js` behaves as the plan describes.
- **Unusable patch values are ignored.** An unknown preset name, a NaN, or a non-list for a key leaves the current choice in place instead of resetting it to the default.
- **Automatic throttle waits for touch on non-phone devices.** See deviation 1.
- **The cache is taken at load.** `controls.js` reads the career when it loads, as the plan asks. This works because `input.js` imports `entities/rival.js` (which loads the career) before `ui/touch.js`. The header of `controls.js` says so.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A stray tap on a touch-screen laptop would have taken the throttle from the keyboard**
- **Found during:** Task 1
- **Issue:** The overlay switches on at the first touch anywhere. With the Arcade default, automatic throttle would then run for a keyboard player. `flight.js` checks `throttleUp > 0` first, so below cruise speed the S key could no longer brake.
- **Fix:** Automatic throttle runs at once only on a touch-first device (`pointer: coarse`). Elsewhere it starts with the first touch on an overlay control.
- **Files modified:** src/ui/touch.js
- **Verification:** phoneArcade (coarse pointer: throttle up at low speed, down at top speed); desktop probes and aceTrace unchanged
- **Committed in:** `7e1c514`

**2. [Rule 1 - Bug] A partial controls delta reset every other control choice**
- **Found during:** Task 2 (RED)
- **Issue:** Task 1 asked `applyDelta` to replace the whole section with `cleanControls(delta.controls)`. The plan's own example, `{ controls: { touch: { preset: 'pro' } } }`, then reset key bindings and pad tuning to defaults. 06-RESEARCH Pattern 6 and 06-PATTERNS both describe "replaces the given sub-sections".
- **Fix:** `applyDelta` calls `mergeControls(record.controls, delta.controls)`.
- **Files modified:** src/career/save.js
- **Verification:** `controlsApplyDelta` (failed before, passes now), careerSave, careerExport
- **Committed in:** `14b11ba`

**3. [Rule 2 - Missing critical] The Pro layout could be laid over the Arcade stick**
- **Found during:** Task 1
- **Issue:** `setTiltMode` and the Settings "Touch wheels" listener called `applyLayout()` directly. In the Arcade preset that would have re-locked the stick as a Pro wheel. Tilt left on from Pro would also have kept its sensors and the LEVEL button after a switch to Arcade.
- **Fix:** Both now call `applyPreset()`, which calls `applyLayout()` only for Pro. Arcade stops tilt through a small `stopTilt()`.
- **Files modified:** src/ui/touch.js
- **Verification:** phoneArcade switches Arcade → Pro → Arcade and checks the overlay and axes each time
- **Committed in:** `7e1c514`

### Small additions within the plan's intent

- `stickRadial` and `autoThrottle` take an optional `out` argument, so `touch.js` makes no per-frame garbage. The documented return shapes are unchanged.
- `phoneArcade` also checks the Pro wheels (overlay, no automatic throttle, wheel axes) and uses `?autostart&invulnerable` so a crash can't hide the overlay mid-probe.

---

**Total deviations:** 3 auto-fixed (2 bugs, 1 missing critical)
**Impact on plan:** All three protect existing behaviour or stored choices. No scope creep; no file outside `files_modified` was touched.

## TDD Gate Compliance

The plan is `type: execute` and the phase runs with `tdd_mode: false`, so the runtime gate was not active. Task 2 still followed RED → GREEN:

- **RED** `6ae0ffc`: `node tests/career.mjs` exit 1; target `controlsApplyDelta` failed on its own assertion — expected the preset to change with every other choice kept; actual `fire: ["Space"]`, `switchLayout: "arcade"` (reset to defaults). The other 15 new checks passed at once, because Task 1's action already specified the full schema.
- **GREEN** `14b11ba`: all 45 career checks pass.
- `gsd-tools check tdd-red-evidence` was tried on the real output and returned `INVALID_RED (zero_tests_discovered)`. It parses node:test TAP or Surefire output; this project's harness prints `PASS name` / `FAIL name` lines. The evidence above was therefore recorded by hand. No output was reshaped to satisfy the tool.

## Issues Encountered

- `career.js` reaches `touch.js` through its own imports (progression → … → input → touch), so the new `touch → controls → career` edge closes an import cycle. An evaluation-order simulation showed `career.js` runs before `controls.js` with today's import order, and the browser suite confirms it. A future reorder of `input.js` imports would show up at once as a page error in `startup` and `phoneArcade`.

## Known Stubs

- `src/ui/touch.js` `overlayPreset()` — a stored `tilt` or `hybrid` preset flies the Arcade overlay. Intentional and written in the plan: their overlays arrive with 06-02. No UI can store those values before 06-02.
- `src/controls/schema.js` `camera` (KeyZ) and `radar` (KeyO) actions have default bindings but no handler yet. Intentional: 06-05 adds the handlers; `input.js` does not read the bindings table until 06-04.

`.planning/WINDOWS.md` does not exist, so no ledger entry was written.

## Threat Flags

None. The only new surface is the `controls` section crossing the two boundaries already in the plan's threat model (T-06-01..03), and the mitigations are tested (controlsNoProto, controlsKeyCodes, controlsClamp).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 06-02 can build the chooser, the Tilt and Hybrid overlays and the sliders on `setControls`, `touchTune`, `applyPreset` and `probe.context`.
- 06-04 and 06-05 have `ACTIONS`, `DEFAULT_BINDINGS`, the pad tuning shape and a lint block that already lists their pure modules.
- MOB-01 is only partly done here (default + saved field). It completes with 06-02 (one-tap chooser, Tilt, Hybrid).
- For 06-06: once the input-mode tracker exists, it is a better switch for automatic throttle than the first-touch flag in `touch.js`.
- For 06-04: `settings.invertPitch` still multiplies touch pitch in `flight.js`, so it stacks with a preset's own `invert` until the key-only scoping lands.
- Owner check on a real phone: Arcade cruise speed, yaw mix, and the size and place of the stick and BOOST (D4).
- `.planning/codebase/STRUCTURE.md` does not list `src/controls/` (it does not list `src/career/` either); left for a map refresh.

## Self-Check: PASSED

- All 10 files in key-files exist on disk.
- Commits `7e1c514`, `6ae0ffc`, `14b11ba` exist; `git rev-list --count 4aa8d14..HEAD` = 3 before this summary.

---
*Phase: 06-controls-and-first-run-polish*
*Completed: 2026-10-06*
