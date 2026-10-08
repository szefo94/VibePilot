---
phase: 06-controls-and-first-run-polish
plan: 07
subsystem: ui
tags: [first-flight-hint, controls, input-mode, button-prompts, gamepad, touch-presets, key-bindings, settings, playwright]

# Dependency graph
requires:
  - phase: 06-controls-and-first-run-polish
    provides: "06-06 — inputMode.js (inputMode, onInputModeChange, promptStyleNow), prompts.js (glyph, PROMPT_STYLES, the 'joycon' style), the pad stub helpers and seenByFrames in tests/browser-probes.mjs; 06-05 — PAD_BUTTONS, per-type pad tuning (layout, swapSticks); 06-04 — keymap.js (bindable, codeLabel), key bindings in the career; 06-01 / 06-02 — controls.js (controls, touchPreset, touchTune), the overlay's data-preset"
provides:
  - src/ui/firstFlightHint.js — the one-time controls hint (#first-flight-hint), _hintState(), the Show controls hint again handler
  - src/controls/prompts.js — hintLines(kind, ctx): 3 to 6 lines for keyboard and mouse, each phone preset, each gamepad layout and prompt style
  - src/core/settings.js — hintsSeen (device-local, validated) and HINT_KINDS
  - index.html — Settings → Show controls hint again; style.css — #first-flight-hint (desktop and phone placement)
  - tests — promptsHintLines in tests/controls.mjs; probes firstFlightHint and hintModes
affects: [06-08, 06-09, 06-10, settings audit, modulepreload list, README controls, real-device UAT]

# Actuals (#2632)
actuals:
  tokens: 13195
  tasks: 2
  commits: 4
plan_head_before: 49455cad9f21c54167b282c6d866f2aecf211f6e
plan_head_after: 39b9666fdd95e8d16e85d2317db1e53fda918d70

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Hint time is the growth of state._gameElapsed / TARGET_FPS, so it counts flight only: no frame counting, and menus, pause and game over stop it"
    - "A hint that must not obstruct uses no preventDefault and no stopPropagation; its only listeners are a click on its own box and a capture-phase Enter"
    - "Text for the hint is built by a pure function from a context object (bindings, layout map, preset on screen, wheels, pad layout, swap sticks, prompt style) and set as text nodes"
    - "A phone overlay element that is not inside #touch-controls gets the flown preset's button size by copying --tc-scale onto itself"

key-files:
  created:
    - src/ui/firstFlightHint.js
  modified:
    - src/controls/prompts.js
    - src/core/settings.js
    - src/main.js
    - index.html
    - style.css
    - tests/controls.mjs
    - tests/browser-probes.mjs

key-decisions:
  - "The touch hint describes the preset on screen (the overlay's data-preset), not only the saved one: a Tilt or Hybrid preset that is not live flies the stick, and the hint says so"
  - "On phones the panel sits in the column between the left stick and the weapon row, under the objective line, and follows the button size being flown; the plan's top centre covered weapon buttons"
  - "A press on the panel counts for the mode that was showing when the finger or the mouse went down, because that press can itself be new input that swaps the lines"
  - "A mode replaced by another input's hint is not counted as seen and starts its 12 s over when its input is back (as planned); a hint keeps showing when the player moves to an input whose hint was already seen"
  - "Show controls hint again also drops a hint that is waiting behind a menu, so every hint starts over with its full time"
  - "The keyboard line names the laser too; the Classic gamepad hint has no line pointing at another layout; the Pro wheels are named as Settings has them (settings.touchWheels)"

patterns-established:
  - "hintLines(kind, ctx) is the one source of hint text; ctx.preset is the preset being flown, ctx.layout is 'joycon' for a single Joy-Con"
  - "Probes of the hint wait on simulated time (state._gameElapsed) and on synchronous predicates over window.__hint(), never on fixed milliseconds"

requirements-completed: [POL-02, PAD-03]

coverage:
  - id: D1
    description: "A keyboard player's first flight shows a small Controls panel with their own keys: pitch and roll, yaw and throttle, guns / missiles / bombs, flares / napalm / laser, Esc and where to rebind, plus a mouse line while mouse steering is on. A rebound key is named (Y missiles), an unbound action shows —, a stored reserved key is not named"
    requirement: "POL-02"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#firstFlightHint (first)"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#promptsHintLines (keysOk)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The hint is dismissible — a click or tap anywhere on it, Got it, or Enter — and leaves by itself after 12 seconds of simulated flight time; in pause it is not on screen and its time stands still, and after resume it is back for the time that is left"
    requirement: "POL-02"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#firstFlightHint (dismissed)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#hintModes (pausing, timedOut: 13 simulated seconds added to state._gameElapsed end it; Enter ends it)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Once per input mode on this device: after Got it or the time-out the mode is in settings.hintsSeen and the next flight and a reload show nothing; another input taken up in mid-flight shows its own hint (keyboard → gamepad, then back to the keyboard), and the replaced hint is not counted as seen"
    requirement: "POL-02"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#firstFlightHint (once: reload, two seconds of flight, no hint)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#hintModes (switched, timedOut: hintsSeen 'pad' without 'kbm', then the keyboard hint)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Phone players get the hint of the preset being flown: Arcade stick and Tilt name BOOST, the Pro wheels name each wheel's axes as Settings has them and no BOOST, Hybrid names tilt and the small stick. A stick touch still steers while it shows, a tap on it is Got it, and at 844 × 390 it shares no pixel with the stick, BOOST, the weapon row, the system buttons, the objective line, the minimap or the ammo panel"
    requirement: "POL-02"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#hintModes (phone)"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#promptsHintLines (touchOk)"
        status: pass
    human_judgment: true
    rationale: "The probe checks the Arcade stick's geometry on one screen size. The Tilt, Hybrid and Pro layouts and a 667 × 375 screen were checked once with scratch screenshots (no overlap), not by a probe. On a 667 px wide screen the panel is a narrow column up to 180 px tall. Readability and placement on real phones need a person (the plan's human-check)"
  - id: D5
    description: "Gamepad players get the hint of the layout the pad flies, with the names printed on that controller: Arcade (sticks, RT / LT, bumpers, bottom button, D-pad, Start, and where Classic is), Classic, and a single Joy-Con's compact layout by position (SR guns, SL missiles, the bottom button to boost, no right stick, no D-pad). Swapped sticks swap the two stick lines; Button prompts changes the names"
    requirement: "PAD-03"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#hintModes (switched: DualSense — R2, L2, ✕, Options; joyCon)"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#promptsHintLines (padOk: every prompt style, the three layouts, swap sticks, buttons taken from PAD_BUTTONS)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Settings → Show controls hint again empties hintsSeen, says so in a notification, and the hint is up on the next flight frames"
    requirement: "POL-02"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#hintModes (showAgain)"
        status: pass
    human_judgment: false
  - id: D7
    description: "The hint never gets in the way: the game is not paused for it, it never holds the focus, a flight key pressed while it shows still flies, a gamepad's Start still pauses, and firstFlightHint.js calls neither preventDefault nor stopPropagation"
    requirement: "POL-02"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#firstFlightHint (outOfTheWay: ArrowUp → keys.pitchUp, focus outside, elapsed grows)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#hintModes (phone: roll 0.89 from a stick touch; pausing: Options pauses)"
        status: pass
      - kind: other
        ref: "grep preventDefault|stopPropagation src/ui/firstFlightHint.js → only the header comment"
        status: pass
    human_judgment: false
  - id: D8
    description: "The seen flags are a device-local setting, not career data: hintsSeen is '' or a list of kbm, touch, pad, each once; any other value is refused by setSetting and a bad stored value loads as ''; hint text built from a keyboard layout map is shown as text (no element is made from it)"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#firstFlightHint (checked: seven bad values refused, stored 'kbm,evil' → ''; asText: '<i>E</i> bombs' shown literally, 0 elements)"
        status: pass
    human_judgment: false
  - id: D9
    description: "Nothing else moved: golden ace trace exact, single-player loads no src/mp or src/net, full browser suite passes, the multiplayer browser suite passes on the final source tree"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
      - kind: e2e
        ref: "npm run test:browser on the tree committed as 8e0ebc5 (67 PASS, 0 FAIL, exit 0)"
        status: pass
      - kind: e2e
        ref: "npm run test:mp-browser on 8e0ebc5, third run, idle machine (54 PASS, 0 FAIL, exit 0); the first two runs on that tree failed — see Issues Encountered"
        status: pass
    human_judgment: true
    rationale: "The multiplayer suite failed twice on 8e0ebc5 on a machine at 96 % CPU (five different failing checks, one of them a terrain mismatch) and passed once on the idle machine; the baseline on 49455ca passed once. I found no way for this plan's code to cause those failures, but I did not find their cause either"
  - id: D10
    description: "On real devices: the hint is readable, sits clear of the HUD, the sticks and the weapon buttons, names the right keys or buttons for what is in the player's hands, goes away after about 12 seconds or a tap, and does not come back on the next flight"
    requirement: "POL-02"
    verification: []
    human_judgment: true
    rationale: "Not run. Placement, readability and 'does not get in the way' on real screens need a person (the plan's human-check). Open for the owner: 12 seconds, and once per input mode rather than once per controller brand"

# Metrics
duration: 14h 33m (wall clock, including an overnight usage-limit pause of about 12h 20m)
completed: 2026-10-08
status: complete
---

# Phase 6 Plan 07: The one-time first-flight hint for the input in use Summary

**A small Controls panel (ui/firstFlightHint.js) shows once per input mode on the first flight frames — the pilot's own keys, the phone preset on screen, or the gamepad layout with that controller's button names, all from prompts.js hintLines — leaves on a click, Enter or 12 simulated seconds, and is remembered in the device-local hintsSeen setting**

## Performance

- **Duration:** 14h 33m wall clock. The run was cut off by a usage limit at about 19:27Z and resumed at about 07:46Z, so the working time was about 2h 15m.
- **Started:** 2026-10-07T17:28:30Z
- **Completed:** 2026-10-08T08:02:00Z
- **Tasks:** 2
- **Files modified:** 8 (1 created, 7 modified) — exactly the plan's `files_modified`

## Accomplishments

- A first-time player sees the controls for what is in their hands, once: keyboard and mouse with their own bindings, the phone preset being flown, or the gamepad's layout with the names printed on that controller.
- The hint goes away on a click or tap on it, on Got it, on Enter, or by itself after 12 seconds of flight. The 12 seconds are simulated time, so pause, menus and game over stop the clock.
- It does not get in the way: no pause, no focus, no key, stick, touch or pad button stopped.
- Picking up another input in mid-flight shows that input's hint if it has not been seen.
- Settings → Show controls hint again brings every hint back.
- The seen list is a device-local setting (`hintsSeen`), validated, and not part of the career or its export code.
- PAD-03 is complete: with 06-06's prompts, the first-flight hint shows the buttons of the controller in use.
- POL-02 is done for its hint half only. Measuring and improving the time to first frame is 06-10's, so POL-02 stays open in REQUIREMENTS.md until then.
- Zero-input flight is unchanged: the golden ace trace is exact.

## Task Commits

1. **Task 1 (tracer): hintsSeen + hintLines (keyboard and mouse) + the overlay, proven across a reload** — `a9845ea` (feat)
2. **Task 2 (TDD): touch and gamepad hints, switching, time-out, pause, Show again** — `f5b1c90` (test, RED) → `8e0ebc5` (feat, GREEN)
3. **Extra check for the threat model (T-06-16): the seen list refuses bad values** — `39b9666` (test)

Tracer gate: the run is interactive with `human_verify_mode: end-of-phase` and Task 1's verify is automated-only, so its verify was re-run after the commit (lint, test:sim 78 PASS, firstFlightHint, menus, pause, settings, rebind, startup, spNoMp, aceTrace — all PASS) before Task 2 started.

Commits are on `master`, local, hooks on, nothing pushed.

## Verification Results

| Check | Result |
|-------|--------|
| `npm run lint` (tree committed as `8e0ebc5`, and again on `39b9666`) | clean |
| `npm run test:sim` (tree committed as `8e0ebc5`) | 79 PASS, 0 FAIL (12 sim + 45 career + 22 controls, 1 of them new) |
| `npm run test:browser`, full, first run on the Task 2 tree | 66 PASS, **1 FAIL** (`padMenus`) — the probe named the control after the folded Controls group, which is now the new button; see deviation 4 |
| `npm run test:browser`, full, on the tree committed as `8e0ebc5` | 67 PASS, 0 FAIL, exit 0 |
| After `39b9666` (test-only) | lint clean; probes firstFlightHint, hintModes, padMenus PASS. No further full run |
| `npm run test:mp-browser`, **baseline on the unchanged tree `49455ca`**, before any file changed | 54 PASS, 0 FAIL, "all passed", exit 0 (about 15.5 min) |
| `npm run test:mp-browser` on `8e0ebc5`, first run | 38 PASS, **1 FAIL** (`exception page.waitForURL: Timeout 120000ms exceeded`, a co-op guest joining), PASS noPageErrors, exit 1 (11 min). The run stopped there |
| `npm run test:mp-browser` on `8e0ebc5`, rerun | 48 PASS, **4 FAIL** (`tdmPeerCosmetics`, `peerInsigniaEverywhere`, `botsSurviveHostLeave`, `exception page.click: Timeout 120000ms exceeded`), PASS noPageErrors, exit 1 (23 min, CPU at 96–97 %) |
| `npm run test:mp-browser` on `8e0ebc5`, third run, after the resume, machine idle (CPU 9 %) | 54 PASS, 0 FAIL, "all passed", exit 0 (9.2 min) |
| aceTrace | exact (181 samples per tier), fixture not re-recorded |
| spNoMp | 0 requests to src/mp or src/net without `?mp` |

The lint, test:sim and full browser runs for Task 2 were made on the working tree that was then committed unchanged as `8e0ebc5` (the diff's hash was the same before the run and at the commit). `39b9666` changes only `tests/browser-probes.mjs`.

The plan measures no load times; those are 06-10's.

Acceptance criteria, re-run on the final tree:

- Task 1: `hintsSeen` lines in settings.js: 3. `import './ui/firstFlightHint.js'` in main.js: 1. `innerHTML` in firstFlightHint.js: 0. PASS firstFlightHint, menus, pause, settings, rebind, startup, spNoMp, aceTrace.
- Task 2: PASS promptsHintLines in test:sim. `data-action="reset-hints"` lines in index.html: 1. The full browser run prints PASS hintModes, PASS firstFlightHint, PASS aceTrace, PASS spNoMp and no FAIL line.

**Not verified here (needs the owner):** D10 — the hint on real screens and controllers.

## Files Created/Modified

- `src/ui/firstFlightHint.js` — the panel, its timer, the seen list, following the input in use, the Show again handler, `_hintState()`
- `src/controls/prompts.js` — `hintLines(kind, ctx)` with the keyboard, touch and gamepad line builders
- `src/core/settings.js` — `hintsSeen`, its validator, `HINT_KINDS`
- `src/main.js` — the static import, after `phoneGuard.js` and before the gated multiplayer import
- `index.html` — the Show controls hint again row in Settings, above Done
- `style.css` — `#first-flight-hint` on desktop and on phones, the Settings button
- `tests/controls.mjs` — `promptsHintLines`
- `tests/browser-probes.mjs` — probes `firstFlightHint` and `hintModes`; `padMenus` expects the new button after the folded group

## Decisions Made

- **The touch hint follows the overlay, not only the saved preset.** See deviation 1.
- **Phone placement.** See deviation 2.
- **A hint stays when the player moves to an input already seen.** This is the plan's rule ("a change to a kind that is not in hintsSeen replaces the showing hint"). It keeps the promise that each hint ends for good after its 12 seconds, at the price of a keyboard hint staying up for a moment while a pad is in use.
- **Show again restarts everything.** A hint waiting behind the pause menu is dropped too, so it comes back with its full 12 seconds.
- **Desktop size.** The panel is 354 × 148 px at 12 px type, with the title and Got it on one row. At 13 px with the button underneath it reached the aiming area on a 1024 × 600 window.
- **Wording.** The mouse line is "Mouse steers · click guns · right-click missiles" and the Arcade pointer is "Old layout? Settings → Controls → Gamepad → Classic": the planned sentences wrapped to two lines.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] A Tilt or Hybrid player whose tilt is not live would have been told to tilt the phone**
- **Found during:** Task 2
- **Issue:** The plan builds the touch hint from `touchPreset()`, the saved preset. When motion access is refused, not asked yet, or no sensor data arrives, `touch.js` flies the Arcade stick instead. The hint would then have described controls that are not on screen.
- **Fix:** The hint reads the preset the overlay was laid out for (`#touch-controls[data-preset]`) and falls back to the saved one. While a touch hint shows, a change of that preset redraws it.
- **Files modified:** src/ui/firstFlightHint.js
- **Verification:** `hintModes` (`phone`: with Tilt saved and no motion access the lines equal `hintLines` for the overlay's preset, `arcade`)
- **Committed in:** `8e0ebc5`

**2. [Rule 1 - Bug] At the planned top centre the panel covered weapon buttons on a phone**
- **Found during:** Task 2 (screenshots, then the probe's geometry check)
- **Issue:** The box takes taps. At 844 × 390 it overlapped the weapon row by 24 px, and by 113 px at 667 × 375. A tap on MSL there would have dismissed the hint instead of firing.
- **Fix:** On phones the panel sits under the objective line, in the column between the left stick and the weapon row, and grows downwards. Its edges follow the button size of the preset being flown: `firstFlightHint.js` copies `--tc-scale` onto the panel. With a boss up it moves below the lowered objective line.
- **Files modified:** style.css, src/ui/firstFlightHint.js
- **Verification:** `hintModes` (`phone`: no shared pixel with ten HUD and control boxes at 844 × 390). Scratch screenshots of all four presets at 844 × 390 and 667 × 375: no overlap.
- **Committed in:** `8e0ebc5`
- **Limit:** at the largest button size (1.5) on an 844 px screen the column is narrower than the panel's 160 px minimum and it overlaps the weapon row by about 8 px. On screens narrower than about 660 px it overlaps more.

**3. [Rule 2 - Missing critical] A tap on the panel could dismiss the wrong hint**
- **Found during:** Task 2
- **Issue:** A press on the panel can itself be new input. On a laptop with a touch screen, a tap on the keyboard hint makes touch the input in use at `touchstart`; the touch hint replaces the lines under the finger, and the click that follows would have marked `touch` as seen instead of `kbm`.
- **Fix:** The panel remembers which mode was showing at `pointerdown`; the click counts for that mode.
- **Files modified:** src/ui/firstFlightHint.js
- **Verification:** by reading only; no probe drives this case (see Next Phase Readiness)
- **Committed in:** `8e0ebc5`

**4. [Rule 1 - Bug] The `padMenus` probe named the control after the folded Controls group**
- **Found during:** Task 2 (first full browser run: 66 PASS, 1 FAIL)
- **Issue:** The probe expected D-pad down from the folded group's header to land on Done. The new Show controls hint again button now sits between the group and Done.
- **Fix:** The probe expects `reset-hints`. What it proves is unchanged: a folded group's controls are skipped.
- **Files modified:** tests/browser-probes.mjs
- **Committed in:** `8e0ebc5`

### Smaller differences from the plan's wording

- **The keyboard hint names the laser** ("Q flares · X napalm · F laser"). Task 1 lists four key lines without it, and Task 2's behaviour asks for "laser unbound shows —".
- **The Pro wheels take two lines and name the axes as Settings has them** (`ctx.wheels` = `settings.touchWheels`), instead of one fixed sentence.
- **Swapped sticks swap the two stick lines** (`ctx.swapSticks`). The plan does not mention swap sticks.
- **The Classic hint has five lines and no pointer to another layout.** A pilot on Classic chose it.
- **`hintLines` also takes `ctx.layoutMap`**, so key labels match Settings → Controls on a non-QWERTY keyboard. `firstFlightHint.js` asks the browser for the map itself, because `controlsSettings.js` (not in this plan) keeps its copy private.
- **`settings.js` exports `HINT_KINDS`**, and the seen list is always written in that order (`kbm,pad`, never `pad,kbm`).
- **`firstFlightHint.js` also imports `ui/notifications.js` and `touchTune`** — the plan's import list has neither.
- **Probes wait on simulated time.** "Within 1 s" is "shown before one simulated second has passed" (measured: 6 frame units, 0.1 s). "Wait 2 s" is two simulated seconds of the next flight. The probes also check that hint text from a layout map is not parsed as markup, that Got it leaves no focus behind, and that an Options press still pauses.
- **A fourth mp-browser run.** The rules say to rerun once. Both runs on the final tree had failed on a machine at 96 % CPU; after the resume the machine was idle and the coordinator asked for the run, so it was made once more. All four runs are in the table.

---

**Total deviations:** 4 auto-fixed (2 bugs, 2 missing critical)
**Impact on plan:** Deviations 1 and 2 are what make "names what is in the player's hands" and "never gets in the way" hold on a phone. No file outside `files_modified` was touched.

## TDD Gate Compliance

The plan is `type: execute` and the phase runs with `tdd_mode: false`, so the runtime gate was not active. Task 2 still followed RED → GREEN:

- **RED** `f5b1c90`: `node tests/controls.mjs` exit 1 with `FAIL promptsHintLines` (the keyboard part passed; no touch or gamepad lines). `PROBE_TAP=1 node tests/browser-probes.mjs hintModes firstFlightHint` exit 1 with `not ok 2 - hintModes`: the probe ran to its end and failed all six of its groups (no pad or touch hint, no reset button). `check tdd-red-evidence` → `RED_EVIDENCE_OK (target_test_failed)`.
- **GREEN** `8e0ebc5`: promptsHintLines and hintModes pass.
- No refactor commit. `39b9666` is a later test-only commit.
- The Task 1 probe was checked once against a broken build: with the write to `hintsSeen` removed by hand, `firstFlightHint` failed on `dismissed` and `once`.

## Issues Encountered

- **The multiplayer suite failed on both of its first two runs on the final tree, and passed on the third.**
  - Baseline on `49455ca`, before any change: 54 PASS, 0 FAIL.
  - First run on `8e0ebc5`: a co-op guest's page navigated to the room's `seed=` URL, but its `load` event did not arrive within 120 s. This is the failure seen in 06-03 and 06-06.
  - Rerun on `8e0ebc5`: four failures. The server logged a terrain mismatch for Alpha's page after its reload (`tdmPeerCosmetics`: `aWorld false, mismatches 1`); then `peerInsigniaEverywhere` (no trail seen) and `botsSurviveHostLeave` (`seen 8, movedOnB 0`); at the end a click on a room row that kept being re-rendered timed out. During this run the machine was at 96–97 % CPU, and my own wait commands took more than twice their set time.
  - Third run on `8e0ebc5`, the next morning, CPU at 9 %: 54 PASS, 0 FAIL in 9.2 minutes.
  - **What is known:** the hint draws no random number and builds no three.js object. A single-player check (20 loads of `?seed=4242&autostart`, with the hint, with every hint already seen, and both with the first frames slowed by 150 ms each) gave one and the same fingerprint of terrain and ground units every time, and the same time to world-ready with and without the hint (medians 763 and 767 ms; 1174 and 1151 ms slowed). No setting listener reacts to `hintsSeen`. The last failing step of the rerun was on a page at the room picker, where no hint shows.
  - **What is not known:** why Alpha's reloaded page built a different world in the rerun, and why the co-op guest's page did not finish loading. I did not reproduce either. My fingerprint leaves out air units and pickups, and it was taken in single-player, so it does not rule out a multiplayer-only cause — for example a network message handled before the world is built. Three runs cannot show whether this plan makes the failures more likely.
- **The run was cut off by a usage limit** right after the rerun ended. Both result files were complete on disk. After the resume no browser, test server or other process of mine was running.
- **`bash.exe.stackdump` in the repo root** is a Git Bash crash dump written at 21:26:50 local, one minute after my last command before the cut-off, in the directory my commands run in. It most likely came from one of my shell calls (the wait commands were being moved to the background at the time); I cannot say which. It is untracked and was neither staged nor deleted.
- **One acceptance run failed first** (`padMenus`, deviation 4) and was fixed before the commit.
- **Line endings.** Several working copies moved between CRLF and LF; the committed diffs contain only the intended lines.

## Known Stubs

None.

`.planning/WINDOWS.md` does not exist, so no ledger entry was written.

## Threat Flags

None. T-06-16: every hint line is a text node (`firstFlightHint` probe: a layout-map label `<i>E</i>` is shown literally and makes no element; `innerHTML` does not occur in the module); key codes pass `bindable`, button names come from `GLYPHS` and `PAD_BUTTONS`; `hintsSeen` accepts only kbm, touch and pad, each once, and a bad stored value loads as '' (`firstFlightHint` probe, `checked`). T-06-SC: no packages added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **For 06-08 (reduced motion):** the panel has no animation and no transition. `index.html` now has a `menu-buttons menu-row` row above Done in Settings.
- **For 06-09 (settings audit):**
  - `hintsSeen` is a setting with no form control; its row action is Show controls hint again (`[data-action="reset-hints"]`), which sets it to ''. A stored `'kbm,evil'` already loads as ''.
  - On a page that has flown 12 simulated seconds, `vibepilot_settings` now exists in storage (the hint writes the whole settings object when it marks a mode seen). A check that expects "nothing stored" on a fresh profile must run before that, or preset `hintsSeen`.
  - The `padMenus` probe names the control after the folded Controls group (`reset-hints`). Regrouping the dialog will move it again.
  - On phones `touch.js` puts its Touch controls fieldset before the first `.menu-buttons` in Settings, which is now the Show again row: the order is Controls group, Touch controls, Show controls hint again, Done.
  - `.pad-hint` still has no rule of its own, and `#hangar .menu-hint` is still hidden on small screens.
- **For 06-10 (startup, preload, README):**
  - `src/ui/firstFlightHint.js` is a new module in the static graph of `src/main.js` (imports: config, state, hooks, settings, inputMode, prompts, controls, splash, notifications — nothing from src/mp or src/net). The preload list needs it.
  - With `?autostart` the hint is drawn on the first flight frame, before the world is built. Measured: no difference in time to world-ready. If start-up work is deferred, the probes do not rely on the runner's 1.2 s pause: `firstFlightHint` waits for the Hangar button to be enabled, `hintModes` waits on `window.__hint()` with synchronous predicates.
  - README: the one-time hint, what dismisses it, and Settings → Show controls hint again.
  - Fixed key names still outside any plan so far: the Ace Hunt notification in `src/entities/rival.js` ("Shift+H"), the game-over hint in `src/game/gameOver.js` ("arrows orbit the camera"), and the keyboard start hint in `prompts.js` `menuHint` ("R respawns you" — R is a fixed physical key at game over, so the text is right on a QWERTY layout only). Not changed here: the first two files are not in this plan, and the third has no layout map to read.
- **Limits to know:**
  - The gamepad hint cannot be dismissed with a pad button; it ends after 12 seconds, or with Enter or a click.
  - A click on the panel also reaches the game (a left click fires the guns for that moment). This is deliberate: with mouse steering the cursor can be over the panel while the player shoots.
  - The 12 seconds are simulated seconds. Below about 10 fps simulated time runs slower than the clock, so the hint stays longer.
  - On a 667 px wide phone the panel is a narrow column (171 px) up to 180 px tall for the Pro wheels.
  - Deviation 3 (the press that swaps the lines) has no probe.
  - The Arcade gamepad hint names neither the laser nor day / night (six lines at most).
- **Multiplayer suite:** see Issues Encountered. The terrain mismatch on a reloaded page in a room with live bots deserves its own look; it is not on the phase's list of known flaky checks.
- **Owner checks (not done):** D10 on real devices; whether 12 seconds and "once per input mode" are right (the plan's open questions).

## Self-Check: PASSED

- All 8 files in key-files exist on disk.
- Commits `a9845ea`, `f5b1c90`, `8e0ebc5`, `39b9666` exist; `git rev-list --count 49455ca..HEAD` = 4 before this summary.
- Every task's acceptance criteria were re-run on the final tree and pass. The multiplayer suite is not part of this plan's acceptance criteria; its four runs are reported above, two of them failing.

---
*Phase: 06-controls-and-first-run-polish*
*Completed: 2026-10-08*
