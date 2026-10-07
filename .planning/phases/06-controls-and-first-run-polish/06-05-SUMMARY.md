---
phase: 06-controls-and-first-run-polish
plan: 05
subsystem: controls
tags: [controls, gamepad, steam-deck, switch, joy-con, pad-layouts, settings, camera, minimap, playwright]

# Dependency graph
requires:
  - phase: 06-controls-and-first-run-polish
    provides: "06-01 — schema.js PAD_FAMILIES / PAD_LAYOUTS / DEFAULT_PAD_TUNE / PAD_LIMITS, controls.js controls() / setControls / onControlsChange, assist.js axis / stickRadial / autoThrottle / coordinatedYaw, the strict lint block that lists padFamily.js and padLayouts.js; 06-04 — tapHandlers, controlsSettings.js (#settings-pad, renderControlsLists), tests/controls.mjs; 06-03 — PROBE_TAP=1"
provides:
  - src/controls/padFamily.js — pure controller-family detection (padVendor, padProduct, padFamily, isSingleJoyCon, isSteamDeck)
  - src/controls/padLayouts.js — pure layouts and tuning (padAxes for arcade / classic / joycon, PAD_BUTTONS, buttonDown, pickActivePad)
  - src/input.js — pollGamepad over the pad in use, per-family tuning from the career, D-pad camera / radar in flight, _activePad(), camera and radar key handlers
  - src/ui/controlsSettings.js — Settings → Controls → Gamepad (data-control pad.*), exported setActivePadInfo(info)
  - src/core/settings.js — cameraView, radarRange, CAMERA_VIEWS, RADAR_RANGES, padInvertSeeded
  - camera.js and minimap.js read cameraView / radarRange live; index.html has the two selects
  - tests — eight pad checks in tests/controls.mjs; probes padDeck, padSwitch, padActive, padTuning, padDpad, padInvertCarry; pad stub helpers (PAD_INIT, PAD_IDS, DECK, seenByFrames); probe option initArg
affects: [06-06, 06-07, 06-09, 06-10, button prompts, gamepad menus, first-flight hint, settings audit, README controls]

# Actuals (#2632)
actuals:
  tokens: 25295
  tasks: 3
  commits: 5
plan_head_before: f0fbd9751b19ae5bd58f08d8b3e55433395d884f
plan_head_after: 749888401e386cdfc3f49e7aff7f148a46c91c84

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "The pad in use is the connected pad whose inputs changed most recently (pickActivePad over a caller-owned memo); nothing reads slot 0"
    - "A pad's family comes from Gamepad.id: a known vendor decides, a name is the fallback; tuning is keyed by family and the id is never stored"
    - "A layout is a pure function (padAxes) plus a frozen button table (PAD_BUTTONS); input.js only dispatches"
    - "View settings (cameraView, radarRange) are read live by their consumers and stepped by one helper (stepView) from keys and the D-pad"
    - "A probe that waits on the frame loop hands Playwright a synchronous predicate (seenByFrames): an async predicate counts as true at once"

key-files:
  created:
    - src/controls/padFamily.js
    - src/controls/padLayouts.js
  modified:
    - src/input.js
    - src/ui/controlsSettings.js
    - src/core/settings.js
    - src/player/camera.js
    - src/ui/minimap.js
    - index.html
    - tests/controls.mjs
    - tests/browser-probes.mjs

key-decisions:
  - "padFamily: a known vendor id decides the family; names are used only without one, and 'wireless controller' means PlayStation only after the Xbox names were tried"
  - "A single Joy-Con always flies its own stick: swap sticks and invert yaw do not apply to the compact layout (its yaw follows the roll)"
  - "When another pad takes over, its held buttons count as fresh presses (the press that takes over is a press)"
  - "Settings opened with a pad in use opens the Controls group, so the D-pad reaches the Gamepad section"
  - "The old Invert pitch is carried over to every gamepad type once per browser (settings.padInvertSeeded); a new player is not touched and nothing is written at load"
  - "The D-pad steps the view in every layout (Arcade and Classic); the right face button does nothing in Arcade flight"
  - "In the in-flight Controls panel bomb and napalm share a line, so the new Camera / Radar line adds no height"

patterns-established:
  - "PAD_INIT / PAD_IDS / DECK in tests/browser-probes.mjs: a gamepad stub with initArg ids, moved with __press and __stick; probes poll the pad synchronously for exact edges"
  - "setActivePadInfo(info): input.js tells the Settings UI about the pad in use; controlsSettings.js still never imports input.js"

requirements-completed: [PAD-01, PAD-02, PAD-04]

coverage:
  - id: D1
    description: "A Steam Input pad (a Steam Deck's built-in controls, vendor 28de) flies the Arcade layout: left stick pitch + roll, right stick yaw + throttle, RT guns, LT missiles, LB flares, RB bombs, bottom napalm, left laser, top and View night / day, right nothing, Start pause"
    requirement: "PAD-01"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#padDeck (1280x800 Linux browser context; axes and one-press buttons polled synchronously, stick and Start also through the real frame loop)"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#padAxesArcade"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#padSteamDeck"
        status: pass
    human_judgment: false
  - id: D2
    description: "Controller families are read from Gamepad.id in both id forms, case-insensitively; an id with no vendor or an unknown one goes by its name, then to generic; a non-string id is generic"
    requirement: "PAD-02"
    verification:
      - kind: unit
        ref: "tests/controls.mjs#padFamilyTable (23 ids)"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#padJoyCon"
        status: pass
    human_judgment: false
  - id: D3
    description: "A Switch Pro Controller and a Joy-Con pair fly Arcade by position; one Joy-Con flies the compact layout (stick steers, yaw follows the roll, bottom button = full throttle, SR guns, SL missiles, plus or minus pauses)"
    requirement: "PAD-02"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#padSwitch"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#padAxesJoyCon"
        status: pass
    human_judgment: false
  - id: D4
    description: "The pad in use is the one whose inputs changed last; an idle slot 0 never blocks slot 1; an unplugged pad hands over at once; no pad, a short pad or a refused getGamepads call is no input and no error"
    requirement: "PAD-01"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#padActive (with a slot-0 read put back by hand the probe fails)"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#padPickActive"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#padAxesEmpty"
        status: pass
    human_judgment: false
  - id: D5
    description: "Classic layout gives today's numbers for the same stick positions at the default tuning, and today's buttons (A / B bomb, X missiles, Y flares, LB napalm, RB laser)"
    requirement: "PAD-04"
    verification:
      - kind: unit
        ref: "tests/controls.mjs#padAxesClassicExact"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#padTuning (classic axes, A drops a bomb)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Settings → Controls → Gamepad: layout, swap sticks, invert pitch / yaw, sensitivity and dead zone per controller type; a change flies on the next poll, is stored per type in the career (format 1), survives a reload and leaves other types alone; a type picker while no pad is in use; no per-button editor"
    requirement: "PAD-04"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#padTuning"
        status: pass
    human_judgment: false
  - id: D7
    description: "A controller's identity is never stored or exported: the name is shown as text (cut to 60 characters, no element made from it) and no part of it is in localStorage"
    requirement: "PAD-04"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#padTuning (hostile id; leaks: no 'XInput', 'Vendor', 'Xbox 360' or 'STANDARD GAMEPAD' in any stored value)"
        status: pass
    human_judgment: false
  - id: D8
    description: "In flight the D-pad steps the camera distance (up / down) and the radar range (left / right); both are saved settings with a select in Settings and a rebindable key (Z, O); in a menu the D-pad moves the focus and nothing changes the view; Normal is today's chase offset (0, 8, -22)"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#padDpad"
        status: pass
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#rebind (the two new key labels in Settings and both lists)"
        status: pass
    human_judgment: true
    rationale: "The values are proven; whether close (0, 6, -16), far (0, 11, -30) and the 0.5x / 2x radar ranges are the right distances is a matter of feel. The radar was checked by eye on two screenshots only"
  - id: D9
    description: "A profile that had Invert pitch on keeps an inverted pad: every controller type starts inverted once, a later choice per type stays, a new player is not touched"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#padInvertCarry"
        status: pass
    human_judgment: true
    rationale: "Not in the plan (asked for in the executor notes). The owner should confirm that carrying the old setting over to all controller types is what is wanted"
  - id: D10
    description: "Nothing else moved: golden ace trace exact, single-player loads no src/mp or src/net, full browser suite and multiplayer browser suite pass on the final tree"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
      - kind: e2e
        ref: "npm run test:browser on 7498884 (62 PASS, 0 FAIL, exit 0)"
        status: pass
      - kind: e2e
        ref: "npm run test:mp-browser on 7498884 (rerun: 52 PASS, 0 FAIL, exit 0; the first run had 1 FAIL — plotMinionsBiteGuest, see Issues Encountered)"
        status: pass
    human_judgment: true
    rationale: "The multiplayer suite failed one check on its first run (plotMinionsBiteGuest, on the phase's list of known flaky checks) and passed on the rerun"
  - id: D11
    description: "On real hardware: a Steam Deck in Game Mode (Chrome with the 'Gamepad with Mouse Trackpad' template) flies as the Arcade layout describes; a Switch Pro Controller, a Joy-Con pair and one sideways Joy-Con fly as described; Classic and the sliders behave"
    requirement: "PAD-01"
    verification: []
    human_judgment: true
    rationale: "Not run. Real controllers, Steam Input templates and real Gamepad.id strings cannot be reproduced by a stub (the plan's backstop truth and human-check; research A1, A2, Pitfall 8)"

# Metrics
duration: 5h 17m (wall clock, including a usage-limit pause)
completed: 2026-10-07
status: complete
---

# Phase 6 Plan 05: Gamepads fly right — Arcade and Classic layouts, controller families, Joy-Cons, the most recent pad, per-type tuning, D-pad camera and radar Summary

**Gamepad input now goes through controller-family detection (padFamily.js), pure layouts (padLayouts.js: Arcade default, Classic, single Joy-Con) and the most recently used pad, with per-type tuning in Settings → Controls → Gamepad and a D-pad / Z / O camera-distance and radar-range step**

## Performance

- **Duration:** 5h 17m wall clock. The run was cut off once by a usage limit and resumed; the length of that pause is not known, so there is no net figure.
- **Started:** 2026-10-07T08:08:23Z
- **Completed:** 2026-10-07T13:25:36Z
- **Tasks:** 3
- **Files modified:** 10 (2 created, 8 modified) — exactly the plan's `files_modified`

## Accomplishments

- Any standard-mapped pad flies the Arcade layout by default: left stick pitch + roll, right stick yaw + throttle, RT guns, LT missiles, LB flares, RB bombs, bottom button napalm, left button laser, top button or View night / day, Start pause. The right face button does nothing in flight.
- The old mapping is kept as the Classic layout. At the default tuning it gives the same numbers as before for the same stick positions.
- Controller types are recognised from `Gamepad.id`: Steam Input (a Steam Deck's built-in controls), Nintendo Switch, PlayStation, Xbox-style, and "other". A Joy-Con pair is a full pad. One Joy-Con flies a compact layout of its own.
- The pad in use is the one whose buttons or sticks changed last. An idle or missing pad in slot 0 no longer blocks another pad.
- Settings → Controls → Gamepad shows the controller in use and tunes its type: layout, swap sticks, invert pitch, invert yaw, sensitivity, dead zone. Each type keeps its own tuning in the career. The controller's name is shown and never stored.
- In flight the D-pad steps the camera distance (up / down) and the radar range (left / right). The Z and O keys do the same and can be rebound. Both are saved settings with a select in Settings.
- A player who had Invert pitch on before keeps an inverted pad (carried over once).
- Zero-input flight is unchanged: the golden ace trace is exact.

## Task Commits

1. **Task 1 (tracer): family detection + layouts + pollGamepad, proven with a Steam Deck stub** — `08009f6` (feat)
2. **Task 2 (TDD): every family, Classic, the single Joy-Con, the most recent pad, Gamepad tuning** — `fa0218e` (test, RED) → `537cbca` (feat, GREEN)
3. **Task 3: D-pad and Z / O step the camera distance and the radar range** — `b30dcf9` (feat)
4. **Extra (deviation 3): carry the old Invert pitch over to the gamepad types once** — `7498884` (feat)

Tracer gate: the run is interactive with `human_verify_mode: end-of-phase` and Task 1's verify is automated-only, so its verify was re-run after the commit (lint, test:sim, padDeck, rebind, menus, pause, phoneArcade, startup, spNoMp, aceTrace — all PASS) before Task 2 started.

Commits are on `master`, local, hooks on, nothing pushed.

## Verification Results

| Check | Result |
|-------|--------|
| `npm run lint` (final tree `7498884`) | clean |
| `npm run test:sim` (final tree) | 71 PASS, 0 FAIL (12 sim + 45 career + 14 controls, 8 of them new) |
| `npm run test:browser`, full, on the Task 3 tree before two probe fixes | 59 PASS, **2 FAIL** (`rebind`, `padDpad`) — both were test faults, see Issues Encountered |
| `npm run test:browser`, full, on the tree committed as `b30dcf9` | 61 PASS, 0 FAIL, exit 0 |
| `npm run test:browser`, full, on the final tree `7498884` | 62 PASS, 0 FAIL, exit 0 |
| `npm run test:mp-browser` on the final tree, first run | 51 PASS, **1 FAIL** (`plotMinionsBiteGuest`), PASS noPageErrors, exit 1 |
| `npm run test:mp-browser` on the final tree, rerun | 52 PASS, 0 FAIL, "all passed", exit 0 |
| aceTrace | exact (181 samples per tier), fixture not re-recorded |
| spNoMp | 0 requests to src/mp or src/net without `?mp` |
| No module under src/controls imports src/mp or src/net | 0 matches |

`pvpAceSharedWithGuest` (failed once in 06-04) passed in both multiplayer runs here.

Acceptance criteria, re-run on the final tree:

- Task 1: `getGamepads()[0]` in input.js: 0. `../` imports in padFamily.js: 0, in padLayouts.js: 0. `Math.random` in input.js: 0. PASS padDeck, rebind, menus, pause, phoneArcade, startup, spNoMp, aceTrace.
- Task 2: eight `PASS pad…` lines in test:sim. `export function setActivePadInfo` in controlsSettings.js: 1. PASS padSwitch, padActive, padTuning, padDeck, rebind, careerExport, aceTrace, spNoMp.
- Task 3: `cameraView` lines in settings.js: 2, `radarRange`: 2. `data-setting="cameraView"` in index.html: 1, `data-setting="radarRange"`: 1. The full run prints PASS padDpad and PASS aceTrace and no FAIL line.

**Not verified here (needs the owner and real hardware):** a Steam Deck in Game Mode, a Switch Pro Controller, a Joy-Con pair and one sideways Joy-Con (D11).

## Files Created/Modified

- `src/controls/padFamily.js` — vendor / product parsing, `padFamily`, `isSingleJoyCon`, `isSteamDeck`
- `src/controls/padLayouts.js` — `padAxes` for the three layouts, `PAD_BUTTONS`, `buttonDown`, `pickActivePad`
- `src/input.js` — `pollGamepad` over the pad in use, the family cache, `_activePad()`, `toggleDayNight`, `stepView`, the D-pad view steps, the camera and radar key handlers, the one-time invert carry-over
- `src/ui/controlsSettings.js` — the Gamepad section, `setActivePadInfo`, the two new keys in the controls lists
- `src/core/settings.js` — `cameraView`, `radarRange`, `CAMERA_VIEWS`, `RADAR_RANGES`, `padInvertSeeded`
- `src/player/camera.js` — the chase offset per camera distance, read every frame
- `src/ui/minimap.js` — the view range per radar range, read at every redraw
- `index.html` — the two selects with their key labels; the start-menu Gamepad line
- `tests/controls.mjs` — eight pad checks
- `tests/browser-probes.mjs` — six probes, the pad stub helpers, `initArg`, `seenByFrames`; `rebind` expects the two new key labels

## Decisions Made

- **A known vendor decides the family.** See deviation 1.
- **A single Joy-Con ignores swap sticks and invert yaw.** It has one stick, and its yaw is not the player's: it follows the roll. Dead zone, sensitivity and invert pitch of the Switch type do apply.
- **The press that takes over is a press.** When another pad becomes the pad in use, the edge memory is reset, so a button held on it at that moment fires once.
- **A trigger that the browser reports as pressed counts as fully pulled**, even if its value is missing.
- **The D-pad steps the view in every layout**, Classic included, as the plan says. D-pad up and right go to the next value, down and left to the previous one; both wrap. The Z and O keys go to the next value.
- **A pad's day / night press shows no key name** in the notification. The key press still names its key.
- **The Gamepad section uses inline styles** for row and select widths. `style.css` is not in this plan's files; the rows would otherwise be wider than the group.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The planned matching order called an Xbox pad a PlayStation pad**
- **Found during:** Task 1
- **Issue:** The plan tests each family in turn with "vendor or name". `045e-02ea-Xbox Wireless Controller` and Safari's `Xbox Wireless Controller Extended Gamepad` both contain "wireless controller", which is the PlayStation name pattern and comes before Xbox in that order. Both ids are in the plan's own test table as Xbox.
- **Fix:** A known vendor id decides the family at once. Names are used only without one, and "wireless controller" means PlayStation only after the Xbox names were tried.
- **Files modified:** src/controls/padFamily.js
- **Verification:** `padFamilyTable` (23 ids, including the two above and an Xbox pad with vendor 045e)
- **Committed in:** `08009f6` (test in `fa0218e`)

**2. [Rule 2 - Missing critical] A gamepad could not reach the Gamepad section**
- **Found during:** Task 2 (from the 06-04 notes)
- **Issue:** The section sits in the folded Controls group, and gamepad menu navigation does not list the group's header (`session.js`, outside this plan's files).
- **Fix:** When Settings opens with a pad in use, `controlsSettings.js` opens the Controls group. The fields are then in the D-pad's focus order.
- **Files modified:** src/ui/controlsSettings.js
- **Verification:** `padTuning` (`open: true` without a click on the header)
- **Committed in:** `537cbca`
- **Limit:** with a pad, A toggles the three checkboxes. The layout select and the two sliders still need a mouse, touch or keyboard until 06-06 adds D-pad left / right for menus.

**3. [Rule 2 - Missing critical] A player with Invert pitch on lost the inverted pad**
- **Found during:** Task 3 (from the 06-04 notes)
- **Issue:** Since 06-04 Invert pitch flips keyboard and mouse only, and each gamepad type defaults to not inverted.
- **Fix:** Once per browser, a profile that has Invert pitch on gets every gamepad type inverted. `settings.padInvertSeeded` marks it done. A profile with no stored settings is marked done in memory and nothing is written at load.
- **Files modified:** src/core/settings.js, src/input.js, tests/browser-probes.mjs
- **Verification:** `padInvertCarry`; `padTuning` and `padDpad` start with no invert and no stored settings
- **Committed in:** `7498884`

**4. [Rule 1 - Bug] The start-menu Gamepad line described the old layout**
- **Found during:** Task 3
- **Issue:** "left stick yaw/throttle · right stick roll/pitch · A/B bomb …" is now the Classic layout, not the default.
- **Fix:** The line describes Arcade by button position and points to Settings → Controls → Gamepad for Classic and tuning.
- **Files modified:** index.html
- **Committed in:** `b30dcf9`

**5. [Rule 1 - Bug] One more line would have pushed the in-flight Controls panel under the minimap**
- **Found during:** Task 3
- **Issue:** The panel has no spare height (06-04). A Camera / Radar line would have hidden its last line.
- **Fix:** Bomb and napalm share one line ("E: Bomb · X: Napalm"). Measured: the panel ends at 509 px before and after; the minimap starts at 510 px.
- **Files modified:** src/ui/controlsSettings.js
- **Committed in:** `b30dcf9`

### Smaller differences from the plan's wording

- **The two new Settings labels name their keys** ("Camera distance (Z)", "Radar range (O)") through the 06-04 `data-key-label` spans. The `rebind` probe's exact list of those labels was extended by the two.
- **`padAxes` takes an optional `out` object** and a speed that is not a number switches the Joy-Con's automatic throttle off.
- **Probes poll the pad synchronously** (`pollGamepad()` inside one `page.evaluate`) for exact one-press checks, and use the real frame loop for one stick, Start and one D-pad press.
- **Probe `padTuning`** opens Settings through the pause menu and also checks the type picker with no pad, a no-op on an unchanged value, and that no button exists in the section (no per-button editor).
- **Probe `padActive`** also checks a refused `getGamepads` call and a missing Gamepad API.
- **Probe runner:** `initArg` is passed to a probe's init script.

---

**Total deviations:** 5 auto-fixed (3 bugs, 2 missing critical)
**Impact on plan:** Deviations 1, 4 and 5 keep the plan's own truths true. Deviations 2 and 3 were asked for in the executor notes and stay inside the plan's files. No file outside `files_modified` was touched.

## TDD Gate Compliance

The plan is `type: execute` and the phase runs with `tdd_mode: false`, so the runtime gate was not active. Task 2 still followed RED → GREEN:

- **RED** `fa0218e`: `PROBE_TAP=1 node tests/browser-probes.mjs padSwitch padActive padTuning`, exit 1, `not ok 3 - padTuning`. The probe ran to its end and failed its own checks: no Gamepad section (legend and fields null), and the axes unchanged after every setting. `check tdd-red-evidence` → `RED_EVIDENCE_OK (target_test_failed)`.
- **Passed at once at RED:** the eight Node checks and the probes `padSwitch` and `padActive`. Task 1's action specified the complete pure modules and the complete `pollGamepad`, so that code already existed. To check that these tests can fail: `padActive` was run once with a slot-0 read put back by hand and failed; `padFamilyTable` fails against the plan's original matching order (deviation 1).
- The first RED attempt was not valid evidence and was fixed before the commit: `padTuning` threw on a missing field (a probe error, not a failed check) and `padSwitch` failed on a fault in the test (it ran out of napalm).
- **GREEN** `537cbca`: padTuning passes.
- No refactor commit.

## Issues Encountered

- **`page.waitForFunction` with an async predicate does not wait.** Measured in a scratch run: `waitForFunction(async () => false)` resolved in 33 ms, because the returned Promise is truthy. `worldReady` in `tests/browser-probes.mjs` uses exactly that form, so it has never waited for the world; every probe relies on the runner's 1.2 s pause after load. I did not change `worldReady` (it is older than this plan and every probe depends on its timing). The new pad probes use a synchronous predicate instead (`seenByFrames`).
- **Two probes failed in the first full browser run of Task 3; both were faults in the tests.** `rebind` compared the exact list of key labels in Settings, which now has two more. `padDpad` held the D-pad for a fixed 400 ms, and a headless frame in this suite can take longer than that (16 frames in 4 s were measured in the Deck-sized context). The first fix used an async `waitForFunction` and made `padDeck` fail, which is how the point above was found.
- **The multiplayer suite failed one check on its first run.** `plotMinionsBiteGuest` failed with no detail; the rerun passed all 52. The check is on the phase's list of known flaky checks. I did not investigate it further.
- **The run was cut off once by a usage limit** between the RED tests and their commit. The work on disk was complete and was picked up from `git status`.
- **Line endings.** Several working copies moved between CRLF and LF; the committed diffs contain only the intended lines.

## Known Stubs

None. The 06-04 stub (`camera` and `radar` key rows with no handler) is resolved by this plan.

`isSteamDeck` is exported and tested but nothing calls it yet: 06-06 uses it for button prompts.

`.planning/WINDOWS.md` does not exist, so no ledger entry was written.

## Threat Flags

None. T-06-10: the pad's name is cut to 60 characters and set with `textContent`; families come from a fixed list; `padTuning` uses an id with HTML tags and finds no element made from it. T-06-11: tuning is keyed by family only; `padTuning` finds no fragment of the id in any stored value. T-06-12: defensive reads in `padLayouts.js` and a guarded `getGamepads` call (`padAxesEmpty`, `padActive`). T-06-SC: no packages added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **For 06-06 (prompts, menus by pad):**
  - The menu block in `pollGamepad` is unchanged: button 0 activates, button 1 closes Settings, D-pad up / down moves the focus, whatever the family. `_activePad()` gives `{ index, id, family, layout }`; `padFamily.js` has `isSteamDeck`.
  - D-pad left / right does nothing in menus yet. Until it adjusts a control, a gamepad cannot change the Layout select or the two sliders in the Gamepad section.
  - The Controls group opens by itself only when a pad is in use at the moment Settings opens. `focusables()` in `session.js` still does not list `summary`.
  - A single Joy-Con's automatic throttle runs whenever that Joy-Con is the pad in use. If it is connected but the player flies with the keyboard, S cannot brake below cruise speed (the same effect 06-01 guarded against for touch). The input-mode tracker is the right switch for it.
  - The start-menu Gamepad line and the "Esc / B back" hint are fixed text in `index.html`; the Touch line there still describes only the Pro wheels.
- **For 06-07 (first-flight hint):** `PAD_BUTTONS[layout]` is the source for which button does what.
- **For 06-09 (settings audit):** new settings `cameraView` and `radarRange` (selects with `data-setting`), and `padInvertSeeded`, a flag with no control. The Gamepad fields carry `data-control="pad.*"`, not `data-setting`, and sit in the Controls group. The sliders show no number.
- **For 06-10 / docs:** the README's Gamepad section still describes the old mapping.
- **Test suite:** `worldReady` does not wait (see Issues Encountered). A fix would be a synchronous predicate; it changes the timing of every probe, so it deserves its own task.
- **Limits to know:**
  - A stick that sits near a quarter of its travel can keep changing its rounded reading and so keep the "pad in use" on a pad nobody is holding.
  - Detection of a single Joy-Con needs "(L)" / "(R)" in the name or product 2006 / 2007; whether Chrome turns a sideways Joy-Con's stick axes the way the layout expects was not checked on hardware.
  - The radar's far range draws the same blip and label sizes over twice the distance; labels can crowd.
- **Owner checks (not done):** real controllers and a Steam Deck (D11); whether the camera distances and radar ranges feel right (D8); whether carrying Invert pitch over to all gamepad types is wanted (D9); "saved per controller type" is read as per family, not per physical controller (the plan's open question for UAT).

## Self-Check: PASSED

- All 10 files in key-files exist on disk.
- Commits `08009f6`, `fa0218e`, `537cbca`, `b30dcf9`, `7498884` exist; `git rev-list --count f0fbd97..HEAD` = 5 before this summary.
- Every task's acceptance criteria were re-run on the final tree and pass, with the one exception stated above: the multiplayer suite had a FAIL line on its first run.

---
*Phase: 06-controls-and-first-run-polish*
*Completed: 2026-10-07*
