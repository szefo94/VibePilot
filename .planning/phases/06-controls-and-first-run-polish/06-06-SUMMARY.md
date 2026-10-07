---
phase: 06-controls-and-first-run-polish
plan: 06
subsystem: controls
tags: [controls, gamepad, menus, button-prompts, steam-deck, switch, joy-con, input-mode, settings, multiplayer, playwright]

# Dependency graph
requires:
  - phase: 06-controls-and-first-run-polish
    provides: "06-05 — padFamily.js (padFamily, isSingleJoyCon, isSteamDeck), padLayouts.js (PAD_BUTTONS, buttonDown, pickActivePad), pollGamepad over the pad in use, the pad stub helpers in tests/browser-probes.mjs; 06-04 — tests/controls.mjs, the key-capture slot that ends on Escape; 06-01 — controls.js, the strict lint block that lists prompts.js"
provides:
  - src/controls/prompts.js — pure prompt tables (PROMPT_STYLES, GLYPHS, glyph, styleFor, menuButtons, menuHint, padControlsLine, touchControlsLine)
  - src/controls/inputMode.js — the input in use (inputMode, onInputModeChange, notePadInput, promptStyleNow)
  - src/ui/promptHints.js — renders [data-prompts], [data-controls-list="gamepad" | "touch"] and a .pad-hint line on open dialogs
  - src/game/session.js — the menu in use is the dialog on top; menuBack, menuAdjust, menuStart; summary in the focus order
  - src/input.js — family-aware confirm / back, D-pad and left-stick navigation and adjust, the one-press-one-action guard, pad use reported to inputMode
  - src/core/settings.js — promptStyle; index.html — data-prompts hooks, generated Touch / Gamepad lines, the Button prompts select
  - tests — seven prompt checks in tests/controls.mjs; probes padMenus, prompts, promptsDeck; mp-browser checks padRoomPicker, padCreateRoomAdjust
affects: [06-07, 06-09, 06-10, first-flight hint, settings audit, README controls, real-device UAT]

# Actuals (#2632)
actuals:
  tokens: 23738
  tasks: 3
  commits: 3
plan_head_before: ca8c480b60e16a19237202211aed9f617661b0a6
plan_head_after: 722954483f98e0f0e45798097fd8042222915cb4

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "The menu a gamepad drives is the .menu-screen dialog on top (highest z-index, later in the page among equals); no dialog is known by name and nothing from src/mp is imported"
    - "A gamepad can only click the focused control or send Esc: confirm = element.click(), back = a synthetic Escape keydown on the focused element"
    - "Confirm / back indices and button names come from one prompt style: styleFor(pad, settings.promptStyle)"
    - "The input in use changes on a new press or a real stick move, never on a state that merely persists"
    - "Text that names buttons is generated from fixed tables (prompts.js) and PAD_BUTTONS, and set as text nodes"

key-files:
  created:
    - src/controls/prompts.js
    - src/controls/inputMode.js
    - src/ui/promptHints.js
  modified:
    - src/game/session.js
    - src/input.js
    - src/core/settings.js
    - index.html
    - tests/controls.mjs
    - tests/browser-probes.mjs
    - tests/mp-browser.mjs

key-decisions:
  - "Gamepad Start goes through session.js menuStart: it never starts or resumes a flight underneath a dialog that would stay open (Settings over pause, multiplayer's room picker and callsign form)"
  - "One press, one action pairs Enter with confirm and Esc with back, in either order, within 150 ms; it compares the key event's own time, drops the swallowed key's auto-repeats, and still applies when the pad's action has just closed the menu"
  - "A pad counts as the input in use on a new button press or a stick moved more than 0.2 to a place past the dead zone; a held button or a resting stick does not"
  - "A key within 150 ms after gamepad input, and a held key's auto-repeat, are not keyboard use (a Steam Deck in Desktop Mode types keys for its own buttons)"
  - "A single Joy-Con's automatic throttle runs only while that pad is the input in use"
  - "The Gamepad line is built from PAD_BUTTONS, so it cannot drift from what a layout fires; BOOST is named only on the phone presets that have it"
  - "menuHint has a fourth screen, 'dialog': the line added to dialogs with no hint of their own"

patterns-established:
  - "menuBack / menuAdjust / menuStart in session.js are the only ways a pad acts on a menu besides menuNavigate and menuActivate"
  - "[data-prompts=<screen>] for a hint that follows the input; [data-controls-list=gamepad|touch] for a generated controls line"
  - "Probes that pair a pad press with a real key press wait 300 ms between steps, so one step is never the next one's echo"

requirements-completed: [PAD-01, PAD-02, PAD-03]

coverage:
  - id: D1
    description: "Confirm and back follow the controller: a Switch Pro Controller confirms with A (right, index 1) and goes back with B (bottom, index 0); an Xbox-style pad keeps bottom = confirm, right = back; one Joy-Con goes by position (right confirms, bottom goes back)"
    requirement: "PAD-02"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#padMenus (nintendo, xbox, joycon)"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#promptsMenuButtons"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#promptsStyleFor"
        status: pass
    human_judgment: false
  - id: D2
    description: "Back is what Esc is: nothing at the start menu; it closes Settings, the Hangar and the phone chooser, cancels a waiting key slot (Settings stays), and resumes from pause"
    requirement: "PAD-02"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#padMenus (nintendo, xbox, hangar, chooser, group)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every dialog by pad: the menu in use is the dialog on top; D-pad up / down moves the focus; left / right steps a slider (volume +0.05, saved), a select (no wrap) and the Hangar's tabs; a folded group gives only its header until confirm opens it"
    requirement: "PAD-01"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#padMenus (hangar, adjust, group)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#padDpad, #padTuning (unchanged behaviour in flight and in Settings)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The multiplayer room picker by pad alone (D-10): D-pad to a room and confirm joins it through the row's own click; the create-room form's game-mode select changes with D-pad right and the form's own change handler runs; Start does not begin a flight underneath the picker; single-player still loads no src/mp or src/net"
    requirement: "PAD-01"
    verification:
      - kind: e2e
        ref: "tests/mp-browser.mjs#padRoomPicker"
        status: pass
      - kind: e2e
        ref: "tests/mp-browser.mjs#padCreateRoomAdjust"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
    human_judgment: false
  - id: D5
    description: "One press acts once where the pad also types Enter / Esc: a real Enter or Esc within 150 ms of the pad's confirm or back, in either order, is dropped; a real key or a pad press on its own still acts"
    requirement: "PAD-01"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#padMenus (once, escOnce; with the window set to 0 by hand both fail)"
        status: pass
    human_judgment: true
    rationale: "Proven with a stub and real key events. Whether a Steam Deck in Desktop Mode really sends both, and inside 150 ms, exists only on the device (research A9, Pitfall 8; the plan's human-check)"
  - id: D6
    description: "A single Joy-Con, which has no D-pad, moves the focus with its stick: one step when pushed past 0.6, no repeat while held, a new step only after it has fallen under 0.3 or been thrown to the other side; stick right steps a focused slider once"
    requirement: "PAD-02"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#padMenus (joycon)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Prompts follow the input in use: keyboard and mouse, touch, Xbox, PlayStation (✕ ○ □ △, L1 R1 L2 R2, Create, Options), Nintendo (B A Y X, L R, ZL ZR, − +), one Joy-Con (position names, 'stick', its compact layout). The pause, Settings and start hints and the start menu's Gamepad and Touch lines re-render on a change; a pad counts from its first press, not at load; a pad lying on the desk does not take the prompts back"
    requirement: "PAD-03"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#prompts (kbmTouch, playstation, lying, nintendo, single)"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#promptsMenuHint"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#promptsMenuHintJoyCon"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#promptsPadLine"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#promptsTouchLine"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#promptsGlyphs"
        status: pass
    human_judgment: false
  - id: D8
    description: "On a Steam Deck (Steam Input pad, Linux browser, 1280 × 800) the names are the Deck's: A B X Y, L1 R1, L2 R2, View, Menu; bottom = confirm"
    requirement: "PAD-01"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#promptsDeck"
        status: pass
    human_judgment: false
  - id: D9
    description: "Settings → Button prompts (Auto / Xbox / PlayStation / Nintendo / Steam Deck) overrides the guess at once, for the names and for confirm / back, and is stored; a value that is not on the list is refused"
    requirement: "PAD-03"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#prompts (override: an XInput pad with Nintendo picked shows ZR / B and confirms with the right button; stored; 'sega' refused)"
        status: pass
    human_judgment: false
  - id: D10
    description: "Open dialogs with no hint of their own (the Hangar, the chooser, multiplayer dialogs) show one gamepad line while a pad is in use, and lose it with the keyboard; no element is made from prompt text"
    requirement: "PAD-03"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#prompts (dialogs)"
        status: pass
    human_judgment: true
    rationale: "The line is proven on the Hangar only. On the multiplayer dialogs it is covered by the code path (any .menu-screen dialog) and by noPageErrors, not by a check that reads it. It has no style of its own (it reuses .menu-hint; style.css is outside this plan)"
  - id: D11
    description: "A single Joy-Con's automatic throttle runs only while that pad is the input in use: after a key press the keyboard has the throttle"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#prompts (single: throttleUp 1 with the Joy-Con, 0 after a key press)"
        status: pass
    human_judgment: true
    rationale: "Not in the plan (asked for in the executor notes). The owner should confirm the behaviour on a real Joy-Con"
  - id: D12
    description: "Nothing else moved: golden ace trace exact, single-player loads no src/mp or src/net, full browser suite and multiplayer browser suite pass on the final tree"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
      - kind: e2e
        ref: "npm run test:browser on the tree committed as 7229544 (65 PASS, 0 FAIL, exit 0)"
        status: pass
      - kind: e2e
        ref: "npm run test:mp-browser on the tree committed as 7229544 (rerun: 54 PASS, 0 FAIL, exit 0; the first run had 1 FAIL — see Issues Encountered)"
        status: pass
    human_judgment: true
    rationale: "The multiplayer suite failed in its co-op section on the first run of two of its trees today (four runs, two failures, each followed by a clean rerun). The cause was not established"
  - id: D13
    description: "On real hardware: a Steam Deck in Game Mode and in Desktop Mode drives every menu and the room picker with D-pad, A and B, each press acting once; an Xbox pad, a DualSense, a Switch Pro Controller, Joy-Cons and the Deck show the names printed on them; in Safari a Switch Pro Controller's A confirms (or Button prompts corrects it)"
    requirement: "PAD-02"
    verification: []
    human_judgment: true
    rationale: "Not run. Real Gamepad.id strings, Steam Input's key emulation and Safari's Nintendo button order cannot be reproduced by a stub (the plan's backstop truth and both human-checks; research A2, A3, A9, Pitfalls 8–10)"

# Metrics
duration: 3h 56m (wall clock, including a usage-limit pause)
completed: 2026-10-07
status: complete
---

# Phase 6 Plan 06: Menus by gamepad with the right buttons and prompts — Nintendo confirm, every dialog, Button prompts setting Summary

**Gamepad menu navigation now works on whichever dialog is on top, with confirm / back and button names taken from one prompt style (controls/prompts.js) that follows the controller in use or the new Button prompts setting, and hints that follow the last-used input (controls/inputMode.js, ui/promptHints.js)**

## Performance

- **Duration:** 3h 56m wall clock. The run was cut off once by a usage limit and resumed. The pause was at least 1h 15m (the last test log before it was written at 17:49 local, the first command after it ran at 19:07), so the working time was at most about 2h 40m.
- **Started:** 2026-10-07T13:29:41Z
- **Completed:** 2026-10-07T17:26:00Z
- **Tasks:** 3
- **Files modified:** 10 (3 created, 7 modified) — exactly the plan's `files_modified`

## Accomplishments

- Switch controllers confirm with A (the right button) and go back with B (the bottom one). Xbox, PlayStation, Steam Deck and unknown pads keep bottom = confirm, right = back. One Joy-Con goes by position.
- Back does what Esc does everywhere: it closes Settings, the Hangar and the phone chooser, cancels a waiting key slot, and resumes from pause.
- A gamepad drives whichever dialog is on top, the multiplayer room picker, its create-room form and the callsign dialog included. Session code knows none of them by name and imports nothing from `src/mp`.
- D-pad or left stick left / right steps a focused slider, select or Hangar tab. A folded Settings group is reached through its header.
- Where a pad also types Enter / Esc (a Steam Deck in Desktop Mode), one press acts once.
- Hints and the start menu's Gamepad and Touch lines show the buttons of whatever the player used last: keyboard and mouse, touch, Xbox, PlayStation, Nintendo, Steam Deck, or one Joy-Con.
- Settings → Button prompts (Auto / Xbox / PlayStation / Nintendo / Steam Deck) overrides the guess for the names and for confirm / back, at once, and is stored.
- Zero-input flight is unchanged: the golden ace trace is exact.

## Task Commits

1. **Task 1 (tracer): prompt tables + family-aware confirm / back, proven with a Switch Pro and an XInput stub** — `68efb52` (feat)
2. **Task 2: the dialog on top, D-pad adjust, the room picker, one press one action** — `1832bb8` (feat)
3. **Task 3: the input in use, hint rendering, generated Gamepad / Touch lines, Button prompts** — `7229544` (feat)

Tracer gate: the run is interactive with `human_verify_mode: end-of-phase` and Task 1's verify is automated-only, so its verify was re-run after the commit (lint, test:sim, padMenus, padDeck, padSwitch, menus, pause, hangar, startup, spNoMp, aceTrace — all PASS) before Task 2 started.

Commits are on `master`, local, hooks on, nothing pushed.

## Verification Results

| Check | Result |
|-------|--------|
| `npm run lint` (tree committed as `7229544`) | clean |
| `npm run test:sim` (same tree) | 78 PASS, 0 FAIL (12 sim + 45 career + 21 controls, 7 of them new) |
| `npm run test:browser`, full (same tree) | 65 PASS, 0 FAIL, exit 0 |
| `npm run test:mp-browser` on the Task 2 tree (`1832bb8`), first run | 38 PASS, **2 FAIL** (`plotQuestOnGuest [null,null]`, then `exception … Cannot read properties of null (reading 'goal')`), PASS noPageErrors, exit 1. The run stopped before the new checks |
| `npm run test:mp-browser` on the Task 2 tree, rerun | 54 PASS, 0 FAIL, "all passed", exit 0 |
| `npm run test:mp-browser` on the Task 3 tree (`7229544`), first run | 38 PASS, **1 FAIL** (`exception page.waitForURL: Timeout 120000ms exceeded`), PASS noPageErrors, exit 1. Again stopped before the new checks |
| `npm run test:mp-browser` on the Task 3 tree, rerun | 54 PASS, 0 FAIL, "all passed", exit 0 |
| aceTrace | exact (181 samples per tier), fixture not re-recorded |
| spNoMp | 0 requests to src/mp or src/net without `?mp` |

The lint, test:sim, full browser and multiplayer runs for Task 3 were made on the working tree that was then committed unchanged as `7229544`.

Acceptance criteria, re-run on the final tree:

- Task 1: `export function menuBack` in session.js: 1. `menuButtons(` in input.js: 1. PASS promptsStyleFor, promptsMenuButtons, promptsGlyphs. PASS padMenus, padDeck, padSwitch, menus, pause, hangar, startup, spNoMp, aceTrace.
- Task 2: `export function menuAdjust` in session.js: 1. Imports from `../mp/` or `../net/` in session.js and input.js: none. PASS padMenus, menus, pause, hangar, careerExportUi, settings, phoneChooser, spNoMp, aceTrace. mp-browser: PASS padRoomPicker, padCreateRoomAdjust, noPageErrors (on both reruns).
- Task 3: `data-setting="promptStyle"` in index.html: 1. `promptStyle` lines in settings.js: 2. `data-prompts=` lines in index.html: 3. Imports from `../mp/` or `../net/` in promptHints.js: 0. PASS promptsMenuHint, promptsPadLine, promptsTouchLine. PASS prompts, promptsDeck, spNoMp, aceTrace and no FAIL line in the full browser run.

**Not verified here (needs the owner and real hardware):** D13 — a Steam Deck in both modes, real controllers, Safari's Nintendo button order.

## Files Created/Modified

- `src/controls/prompts.js` — button names per style, `styleFor`, `menuButtons`, `menuHint`, `padControlsLine`, `touchControlsLine`
- `src/controls/inputMode.js` — the input in use and its change event; `promptStyleNow`
- `src/ui/promptHints.js` — renders the hints, the Gamepad and Touch lines and the `.pad-hint` line
- `src/game/session.js` — `topDialog` / `activeMenu`, `summary` in `focusables`, `menuBack`, `menuAdjust`, `menuStart`
- `src/input.js` — confirm / back from the prompt style, stick steps, D-pad adjust, the Enter / Esc guard, `padUsed` → `notePadInput`, the Joy-Con throttle switch
- `src/core/settings.js` — `promptStyle` and its allowed values
- `index.html` — `data-prompts` on three hints, `data-controls-list` on the Touch and Gamepad lines, the Button prompts select
- `tests/controls.mjs` — seven prompt checks
- `tests/browser-probes.mjs` — probes `padMenus`, `prompts`, `promptsDeck`; `PAD_IDS.dualSense`
- `tests/mp-browser.mjs` — a gamepad block with `padRoomPicker` and `padCreateRoomAdjust`

## Decisions Made

- **Start goes through the session.** See deviation 1.
- **Enter pairs with confirm, Esc with back.** The plan compares "the last gamepad confirm / back" with "the last Enter / Escape". Pairing them keeps an Esc from cancelling a confirm that had nothing to do with it.
- **A pad is "in use" on a change, not on a state.** See deviation 3.
- **The Gamepad line names every button from `PAD_BUTTONS`.** A day / night entry reads "Y / View", because both fire it.
- **A full pad is never described with position names.** If the style is the single Joy-Con's and the layout is not, Nintendo letters are used.
- **Button prompts wins over a single Joy-Con too**, as the plan states: with Nintendo picked, one Joy-Con shows letters and its right button still confirms.
- **`settings.js` imports `PROMPT_STYLES` from `controls/prompts.js`**, so the list of styles exists once. `prompts.js` in turn imports `PAD_BUTTONS` from `padLayouts.js`. All of these are pure modules.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Gamepad Start began a flight underneath the room picker**
- **Found during:** Task 2
- **Issue:** `pollGamepad` called `startGame()` on Start whenever the game was waiting at the start menu, and toggled pause whenever Settings was closed. With the room picker now usable by pad, Start in the picker would have started an offline flight under the dialog and hidden the mouse cursor. Start with the Hangar or the picker open over the pause menu would have resumed underneath it. The first case existed before this plan; D-10 makes it reachable in normal use.
- **Fix:** `session.js menuStart()`. At the start menu Start begins the flight only when the dialog on top is the start menu, or one `startGame()` closes itself (Settings, the chooser, the Hangar). Pause is toggled only when no dialog is above the pause menu.
- **Files modified:** src/game/session.js, src/input.js
- **Verification:** `padRoomPicker` (`awaiting` stays true after Start in the picker); `padMenus` (+ in Settings over pause does nothing)
- **Committed in:** `1832bb8`

**2. [Rule 2 - Missing critical] The Enter / Esc guard as planned would have missed two cases**
- **Found during:** Task 2
- **Issue:** (a) The plan runs the guard only while a menu is open. But the pad's own action often closes the menu (B resumes from pause), and the key that follows then arrives in flight: Esc would pause again. (b) A swallowed key that is held sends auto-repeats, which would have clicked the focused button again.
- **Fix:** The pad's confirm / back times are recorded only from menu actions, and a real Enter / Esc within 150 ms of its pair is dropped whether or not a menu is still open. The dropped key's auto-repeats are dropped too. Real key times are always recorded, so the pad's press after a real Esc that opened the pause menu is skipped. Times are the key event's own (a slow frame delays only its handling). Flight keys are not touched: Enter and Esc can never be bound.
- **Files modified:** src/input.js
- **Verification:** `padMenus` (`escOnce`: B then Esc stays resumed; `once`). With the window set to 0 by hand both fail.
- **Committed in:** `1832bb8`

**3. [Rule 2 - Missing critical] "A button down or a stick beyond its dead zone" would let an idle pad hold the prompts**
- **Found during:** Task 3 (from the 06-05 notes)
- **Issue:** As planned, a pad with a stuck button, a trigger axis that rests off centre, or a stick resting past the dead zone would report input on every frame. The hints would stay on the pad for a keyboard player.
- **Fix:** `padUsed` in input.js reports a pad only when a button goes down or a stick moves by more than 0.2 to a place past the dead zone. In `inputMode.js`, a key within 150 ms after gamepad input and a held key's auto-repeat are not keyboard use (a Steam Deck in Desktop Mode types keys for its own buttons).
- **Files modified:** src/input.js, src/controls/inputMode.js
- **Verification:** `prompts` (`lying`: a held button and a trembling stick leave the keyboard's hints)
- **Committed in:** `7229544`

**4. [Rule 2 - Missing critical] A connected single Joy-Con took the throttle from the keyboard**
- **Found during:** Task 3 (from the 06-05 notes)
- **Issue:** Its automatic throttle ran whenever it was the pad in use, so a keyboard player could not brake below cruise speed.
- **Fix:** The automatic throttle runs only while that pad is the input in use.
- **Files modified:** src/input.js
- **Verification:** `prompts` (`single`: throttleUp 1 with the Joy-Con, 0 after a key press)
- **Committed in:** `7229544`

**5. [Rule 1 - Bug] With nothing focused, D-pad up went to the second-to-last control**
- **Found during:** Task 2
- **Issue:** `menuNavigate(-1)` with no focused control computed index −2.
- **Fix:** With nothing focused, down goes to the first control and up to the last.
- **Files modified:** src/game/session.js
- **Committed in:** `1832bb8`

### Smaller differences from the plan's wording

- **`focusables()` leaves out a folded group's controls explicitly** (`details:not([open])`), not only through `offsetParent`.
- **`menuAdjust` on a select skips disabled options and does not wrap.** A range or number field reports a change only if its value changed.
- **`menuHint` has a fourth screen, `'dialog'`**, for the `.pad-hint` line.
- **`touchControlsLine` names BOOST only for Arcade stick and Tilt.** The plan says every sentence names it; Pro and Hybrid have no BOOST button.
- **The `.pad-hint` line carries the class `menu-hint` as well**, because `style.css` is outside this plan.
- **Probe `padMenus`** uses `?invulnerable`, reloads once for the start-menu part, and also covers the phone chooser, a select, a waiting key slot and the Esc pair. For the Controls group it first folds the group: 06-05 opens it when Settings opens with a pad in use, so the plan's "confirm → the group opens" is the second press.
- **Probe `prompts`** gives its touch to `document` only, so the phone overlay does not wake on a desktop page. It also checks mouse movement, the 1 s after a touch, an idle pad, a refused setting value and the Joy-Con throttle.
- **`padRoomPicker` / `padCreateRoomAdjust`** press through the game's real frame loop (two frames down, two up). The select is reached with the D-pad, not focused by script. `padCreateRoomAdjust` runs first and steps left if the select is on its last option.

---

**Total deviations:** 5 auto-fixed (1 bug, 4 missing critical)
**Impact on plan:** Deviations 1 and 2 are what make "every dialog by pad" and "one press acts once" hold in practice. Deviations 3 and 4 were asked for in the executor notes. No file outside `files_modified` was touched.

## Issues Encountered

- **The multiplayer suite failed on the first run of both trees, each time in its co-op plot section and each time before this plan's new checks.** On the Task 2 tree `plotQuestOnGuest` reported no quest on host or guest, and the next step threw on the missing quest. On the Task 3 tree a co-op guest's page did not reach its `seed=` URL within 120 s. Each rerun passed all 54 checks. I did not find the cause. What I can say: the code reads suggest the host was not the quest authority in the first case; the PvP section's two pages are still open during the co-op section, so four game pages render at once; and this plan's code does nothing per frame on a page with no gamepad. That is a reading, not a diagnosis. `plotQuestOnGuest` is not on the phase's list of known flaky checks; a `waitForURL` timeout at the same place was seen in 06-03.
- **The run was cut off once by a usage limit**, while the multiplayer suite for Task 3 was running. The suite finished on its own; its result was read from the log after the resume, and no test server or browser was left running (no listener on the suite's port).
- **`confirm → the group opens` met 06-05's auto-open.** `controlsSettings.js` opens the Controls group when Settings opens with a pad in use, a moment after the dialog (a mutation observer). The probe first read the group as closed and failed once on that; it now reads it one step later.
- **One probe step measured mouse travel from the wrong point** (my error in the test); fixed before the commit.
- **Line endings.** Several working copies moved between CRLF and LF; the committed diffs contain only the intended lines.

## Known Stubs

None. `isSteamDeck` (exported in 06-05, unused until now) is called by `input.js`.

`.planning/WINDOWS.md` does not exist, so no ledger entry was written.

## Threat Flags

None. T-06-13: confirm calls `click()` on the focused control and back dispatches Esc; `padRoomPicker` joins through the row's own click, and a waiting key slot or a picker that cannot close keeps its own rule. T-06-14: the 150 ms guard, real key events only (`padMenus`). T-06-15: all hint text comes from the tables in `prompts.js` and is set as text nodes; `promptStyle` is checked against its list (`prompts`: 'sega' refused, no element made from prompt text). T-06-SC: no packages added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **For 06-07 (first-flight hint):**
  - `inputMode()` gives `{ kind, family, deck, single }`; `onInputModeChange(fn)` fires on a real change; `promptStyleNow()` gives the style; `glyph(style, index)` and `PAD_BUTTONS[layout]` give the names. The layout a pad flies is `'joycon'` when `single`, else `controls().pad[family].layout` (see `padLayout` in `promptHints.js`).
  - `family` is `null` until a pad has been used. A pad is seen only after its first press.
  - PAD-03 is complete here only for prompts; the first-flight hint is 06-07's.
  - `#rotate-prompt` is at z-index 10000; dialogs are at 800–900.
- **For 06-09 (settings audit):** a new setting `promptStyle` (a select with `data-setting`). The Settings hint is empty on touch. D-pad left / right now changes every select and slider in Settings, so the 06-05 limit (Layout select, sensitivity and dead-zone sliders by pad) is gone. `controlsSettings.js` still opens the Controls group by itself for a pad; with the header now in the focus order that is no longer needed, and it makes the first confirm on the header fold the group.
- **For 06-10 / docs:** the README's Gamepad and Controls sections describe neither the layouts nor confirm / back per controller nor Button prompts. The Steam Deck notes should say that in Desktop Mode B pauses in flight (Steam types Esc for it).
- **Still open, outside this plan's files:**
  - `src/mp/index.js` and `src/mp/rooms.js` still navigate with `location.assign` (the plan allowed no edits under `src/mp`).
  - `pickActivePad`'s rounded signature (`padLayouts.js`) can still keep "the pad in use" on a pad with a stick resting near a quarter of its travel. That choice decides which pad flies; the prompts no longer follow it.
  - Fixed key names remain in `src/entities/rival.js` ("Shift+H"), `src/game/gameOver.js`, and the keyboard start hint ("R respawns you").
  - `style.css` has no rule for `.pad-hint`; on small screens `#hangar .menu-hint` is hidden, and the gamepad line with it.
- **Limits to know:**
  - A pad can focus a text field but not type in it. Creating a room or changing a callsign by pad needs the device's on-screen keyboard (Steam + X on a Deck). Confirm on a text field does nothing; the "Create & join" and "Save" buttons are reachable.
  - Menu navigation always reads the left stick (axes 0 / 1), whatever "swap sticks" says, and the Gamepad line does not reflect swapped sticks.
  - The start hint for a pad reads "Menu to fly" (the Start button's name); confirm on the focused Start button works too.
  - Prompts are text labels (A, ✕, ZR, L1), not drawn button images — the plan's open question for UAT.
  - `worldReady` in `tests/browser-probes.mjs` still does not wait (06-05); the new probes wait with synchronous predicates.
  - The multiplayer suite's co-op section failed on two of four runs today.
- **Owner checks (not done):** D13 on real hardware; whether 150 ms is the right window on a Deck in Desktop Mode (D5); the Joy-Con throttle rule (D11); in Safari, which button of a Switch Pro Controller confirms.

## Self-Check: PASSED

- All 10 files in key-files exist on disk.
- Commits `68efb52`, `1832bb8`, `7229544` exist; `git rev-list --count ca8c480..HEAD` = 3 before this summary.
- Every task's acceptance criteria were re-run on the final tree and pass, with the one exception stated above: the multiplayer suite had a FAIL line on the first run of each tree.

---
*Phase: 06-controls-and-first-run-polish*
*Completed: 2026-10-07*
