---
phase: 06-controls-and-first-run-polish
plan: 04
subsystem: controls
tags: [controls, keyboard, rebinding, keymap, settings, input, invert-pitch, playwright]

# Dependency graph
requires:
  - phase: 06-controls-and-first-run-polish
    provides: "06-01 — schema.js ACTIONS / HELD_ACTIONS / TAP_ACTIONS / DEFAULT_BINDINGS / CODE_RE / MAX_CODES, controls.js controls() / setControls / onControlsChange, the strict lint block that lists keymap.js; 06-03 — PROBE_TAP=1"
provides:
  - src/controls/keymap.js — pure key-binding logic (RESERVED, DEBUG_CODES, bindable, codeMap, conflicts, actionLabel, codeLabel)
  - src/input.js — action-named `keys` (one flag per HELD_ACTIONS member); keydown / keyup routed through the binding map; tapHandlers dispatch (camera and radar have no handler yet)
  - src/ui/controlsSettings.js — Settings → Controls → Keyboard (capture, conflicts, reset); exported renderControlsLists()
  - index.html hooks — #settings-controls (#settings-keys, #settings-pad), [data-controls-list="keyboard" | "instructions"], [data-key-label="<action>"]
  - settings.invertPitch scoped to the keyboard term and mouse steering
  - tests/controls.mjs (in npm run test:sim); browser probe rebind
affects: [06-05, 06-06, 06-07, 06-09, 06-10, gamepad layouts, button prompts, first-flight hint, settings audit, README controls]

# Actuals (#2632)
actuals:
  tokens: 15686
  tasks: 3
  commits: 5
plan_head_before: 5258c586f46d9beca95245a50d2255eb752389bc
plan_head_after: 24d7c6d3d841cebc9432d04f244de1d32c4f3ee5

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A key is a physical key (KeyboardEvent.code) that drives the actions bound to it; flight.js and camera.js read keys.<action>, never key names"
    - "Escape, Enter and Space-on-menus are decided by e.key and never consult the bindings"
    - "A bound key stops at input.js's document listener (stopPropagation); a listener that must see flight keys is on document or in the capture phase"
    - "A modal key capture is one capture-phase document listener with preventDefault + stopImmediatePropagation, and ends on one key, on blur, or when its dialog hides"
    - "Key names shown to the player come from the bindings: [data-controls-list] for whole lists, [data-key-label=action] for a key inside a fixed label"

key-files:
  created:
    - src/controls/keymap.js
    - src/ui/controlsSettings.js
    - tests/controls.mjs
  modified:
    - src/input.js
    - src/player/flight.js
    - src/player/camera.js
    - index.html
    - style.css
    - package.json
    - tests/browser-probes.mjs

key-decisions:
  - "codeMap leaves out reserved or unusable codes, so a stored or imported binding on Escape, Enter or Tab drives nothing"
  - "Held actions are tracked by the set of keys that are down: with two keys on one action, releasing one keeps the action on"
  - "Held input is released only when the key bindings themselves change, not on every controls change (a touch slider leaves the keyboard alone)"
  - "A conflict is flagged and allowed: a key bound to two actions drives both (the planner's reading of PC-01 — to confirm at UAT)"
  - "The controls lists show an action's first key only; camera and radar are left out of the lists until they do something (06-05)"
  - "At game over R (respawn) and G (debrief) are fixed physical keys (KeyR, KeyG), whatever is bound in flight"
  - "Mute and day/night notifications name the key that was pressed instead of a fixed (V) / (T)"

patterns-established:
  - "tapHandlers in input.js: one entry per tap action; a key bound to several actions runs them all"
  - "tests/controls.mjs is the Node home for the pure controls modules that follow (pad families, layouts, prompts)"

requirements-completed: [PC-01]

coverage:
  - id: D1
    description: "A key binding stored with the pilot flies the plane: `keys` holds one flag per held action, a rebound key works at once, the old key is dead, and the binding is still there after a reload (career format 1)"
    requirement: "PC-01"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#rebind (tracer part: pitchUp on ArrowUp, missile moved to Y, reload keeps missile Y and throttle U, stored v === 1)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#cadence, #fixedStep (action names)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Default bindings are today's keys (arrows, WASD, Space, R, E, Q, X, F, T, V, H, K) plus Z and O, with no conflict among them"
    requirement: "PC-01"
    verification:
      - kind: unit
        ref: "tests/controls.mjs#keymapDefaultsMatchToday"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#keymapNoDefaultConflicts"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#pause, #menus (the old key presses still work)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Settings → Controls → Keyboard: 20 rows with two slots each; a click waits for a key; Esc cancels, Backspace clears, Enter / Tab / Esc are refused with a message, auto-repeat is ignored, Settings stays open and no game shortcut fires; the wait ends on blur or when Settings closes; an unbound action has no key"
    requirement: "PC-01"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#rebind (capture part)"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#keymapReserved"
        status: pass
    human_judgment: false
  - id: D4
    description: "Conflicts are flagged, not hidden: a shared key marks both rows with each other's name and drives both actions; a key on a debug shortcut (B, P checked) is marked and silences that shortcut — the profiler included, in flight and in the pause menu; a line counts the conflicts"
    requirement: "PC-01"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#rebind (flags part: 4 conflicts, B fires a missile with no hitboxes, P drops a bomb with no profiler, Y holds the gun and fires one missile)"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#keymapConflicts"
        status: pass
      - kind: unit
        ref: "tests/controls.mjs#keymapCodeMap"
        status: pass
    human_judgment: false
  - id: D5
    description: "Reset keys to defaults restores every default binding and clears every flag; afterwards B toggles hitboxes again"
    requirement: "PC-01"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#rebind (resetFirst, resetLast, unflagged, debugBack)"
        status: pass
    human_judgment: false
  - id: D6
    description: "No stuck control: a binding changed under a held key releases every held input; with two keys on one action, releasing one keeps the action while the other is down"
    requirement: "PC-01"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#rebind (swapped; oneOfTwo / noneOfTwo — a release that cleared the action outright fails it, tried once by hand)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Key labels: the browser's keyboard layout map where it has one (a stubbed map with KeyQ → a shows A), else the built-in table"
    requirement: "PC-01"
    verification:
      - kind: unit
        ref: "tests/controls.mjs#keymapLabels"
        status: pass
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#rebind (init stub of navigator.keyboard.getLayoutMap; flares slot and both lists show A)"
        status: pass
    human_judgment: false
  - id: D8
    description: "The start-menu Controls sentence, the in-flight Controls panel and the keys named in Settings labels follow the bindings; an unbound action shows a dash; the gun damage value still updates"
    requirement: "PC-01"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#rebind (keyboardList, instructions, settingLabels, damageShown)"
        status: pass
    human_judgment: false
  - id: D9
    description: "Settings → Invert pitch flips the keyboard term and mouse steering only; an analog pitch (touch preset, gamepad) keeps its sign"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#rebind (invert: key -1, keyInverted 1, axis 1, axisInverted 1, rest 0)"
        status: pass
    human_judgment: true
    rationale: "The key and analog terms are proven. Mouse steering still reads invertPitch on an unchanged line, with no probe of its own. And a gamepad has no invert at all until 06-05 gives each controller type its own — the owner should know before flying with a pad in between"
  - id: D10
    description: "Nothing else moved: golden ace trace exact, single-player loads no src/mp or src/net, full browser suite and multiplayer browser suite pass"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
      - kind: e2e
        ref: "npm run test:browser on 3920d6d (56 PASS, 0 FAIL, exit 0)"
        status: pass
      - kind: e2e
        ref: "npm run test:mp-browser (rerun: 52 PASS, 0 FAIL, exit 0; the first run had 1 FAIL — see Issues Encountered)"
        status: pass
    human_judgment: true
    rationale: "The multiplayer suite failed one check on its first run (pvpAceSharedWithGuest) and passed on the rerun. The cause was not established. Also, the last commit (24d7c6d, one more check in the rebind probe) was verified with lint and four probes, not with a third full run"
  - id: D11
    description: "On a real PC the Keyboard section reads well, a rebound key (e.g. Fire on Left Shift) works at once, a double binding is marked on both rows, Reset brings the defaults back, and on a non-QWERTY layout (AZERTY) the labels show the printed letters in Chrome / Edge"
    requirement: "PC-01"
    verification: []
    human_judgment: true
    rationale: "Not run. Readability and real keyboard layouts are not observable headless (the plan's human-check); the probe uses a stub of the layout map"

# Metrics
duration: 70min
completed: 2026-10-07
status: complete
---

# Phase 6 Plan 04: PC key rebinding — action-named input, Settings → Controls → Keyboard, conflicts and reset Summary

**Keyboard input now runs through a binding table over physical keys (controls/keymap.js), with a Settings → Controls → Keyboard section that captures, flags conflicts and resets, controls lists generated from the bindings, and Invert pitch scoped to keyboard and mouse**

## Performance

- **Duration:** 70 min
- **Started:** 2026-10-07T06:54:22Z
- **Completed:** 2026-10-07T08:04:29Z
- **Tasks:** 3
- **Files modified:** 10 (3 created, 7 modified) — exactly the plan's `files_modified`

## Accomplishments

- A PC player can rebind any of 20 actions in Settings → Controls → Keyboard, with up to two keys each. A binding works at once, is stored with the pilot inside career format 1, and survives a reload.
- The default keys are the ones the game has always had, plus Z (camera distance) and O (radar range). A player who never opens the section loses nothing.
- Capture is safe. Esc cancels, Backspace or Delete clears, and Enter, Tab and Esc are refused with a message. Settings stays open, and no game shortcut fires while a slot waits for a key.
- Conflicts are shown on both rows with a count. A key bound to two actions drives both. A key on a debug shortcut silences that shortcut, the profiler's P included.
- "Reset keys to defaults" restores every default and clears every flag.
- The start-menu Controls sentence, the in-flight Controls panel and the keys named in four Settings labels are now made from the bindings.
- Settings → Invert pitch now flips the keyboard and mouse only, and is labelled so.
- Zero-input flight is unchanged: the golden ace trace is exact.

## Task Commits

1. **Task 1 (tracer): keymap + action-named keys through flight, proven across a reload** — `9d41eda` (feat)
2. **Task 2: Settings → Controls → Keyboard — capture, cancel, clear, reserved keys, Reset** — `ab398e7` (feat)
3. **Task 3 (TDD): conflicts, layout labels, generated lists, Node tests** — `32a0302` (test, RED) → `3920d6d` (feat, GREEN)
4. **Extra check for deviation 2** — `24d7c6d` (test)

Tracer gate: the run is interactive with `human_verify_mode: end-of-phase` and Task 1's verify is automated-only, so its verify was re-run after the commit (lint, test:sim, rebind, cadence, fixedStep, menus, pause, settings, phoneArcade, startup, spNoMp, aceTrace — all PASS) before Task 2 started.

Commits are on `master`, local, hooks on, nothing pushed.

## Verification Results

| Check | Result |
|-------|--------|
| `npm run lint` (final tree) | clean |
| `npm run test:sim` (final tree) | 63 PASS, 0 FAIL (12 sim + 45 career + 6 new keymap checks) |
| `npm run test:browser`, full and unfiltered, on `3920d6d` | 56 PASS, 0 FAIL, exit 0 (run twice: once before the invert check was added to the probe, once after) |
| `npm run test:mp-browser`, first run | 51 PASS, **1 FAIL** (`pvpAceSharedWithGuest []`), PASS noPageErrors, exit 1 |
| `npm run test:mp-browser`, rerun | 52 PASS, 0 FAIL, "all passed", exit 0 |
| After `24d7c6d` (test-only) | lint clean; probes rebind, cadence, fixedStep, pause PASS. No third full run |
| aceTrace | exact (181 samples per tier), fixture not re-recorded |
| spNoMp | 0 requests to src/mp or src/net without `?mp` |

Acceptance criteria, re-run on the final tree:

- Task 1: `export const keys` in input.js: 1. `keys.throttleUp` in flight.js: 1. Old key names in flight.js: 0, in camera.js: 0. `../` imports in keymap.js: 0.
- Task 2: `id="settings-controls"` in index.html: 1. `import './ui/controlsSettings.js'` in input.js: 1. `innerHTML` in controlsSettings.js: 0.
- Task 3: six `PASS keymap…` lines in test:sim. `node tests/controls.mjs` in package.json: 1. `data-controls-list="keyboard"` in index.html: 1. `id="bullet-damage-value"`: 1.

**Not verified here (needs the owner):** the section on a real PC and on a non-QWERTY keyboard (D11).

## Files Created/Modified

- `src/controls/keymap.js` — reserved and debug key sets, `bindable`, `codeMap`, `conflicts`, `actionLabel`, `codeLabel`
- `src/ui/controlsSettings.js` — the Keyboard section, the layout map, `renderControlsLists()`
- `tests/controls.mjs` — six keymap checks, run by `npm run test:sim`
- `src/input.js` — action-named `keys`, the binding map, `hold` / `release`, `tapHandlers`, debug toggles by key code
- `src/player/flight.js` — reads action names; Invert pitch on the key term only
- `src/player/camera.js` — the game-over orbit reads action names
- `index.html` — `#settings-controls`, the list and label hooks, the Invert pitch label
- `style.css` — `.settings-group`, key rows, `.capturing`, `.ctl-conflict`
- `package.json` — `test:sim` runs `tests/controls.mjs`
- `tests/browser-probes.mjs` — probe `rebind`; `cadence` and `fixedStep` use action names

## Decisions Made

- **Reserved keys in stored bindings do nothing.** See deviation 1.
- **A conflict is flagged and allowed.** This is the plan's reading of "conflicts flagged" and is still to be confirmed by the owner at UAT.
- **The lists show an action's first key.** A second key is a spare; listing both made the paired entries ("↑/↓ pitch") unreadable.
- **Camera and radar are rows but not list entries.** They do nothing until 06-05, so the lists do not advertise them yet.
- **Game-over keys are physical.** R (respawn) and G (debrief) are `KeyR` and `KeyG` whatever the player bound. On a layout that prints another letter there, the hint text still says R and G.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] A stored binding on Tab, Enter or Escape could still act**
- **Found during:** Task 1
- **Issue:** The capture UI refuses reserved keys, but the save's whitelist accepts any well-formed code. An imported or hand-edited career with Tab bound would have made `input.js` stop that key, hiding it from the multiplayer scoreboard. Pause and Start were safe either way, since they go by `e.key`.
- **Fix:** `codeMap` leaves out every code that is not `bindable`, so such a binding drives nothing and is not counted as a conflict. The Keyboard rows show only bindable codes, and the next change to that action drops the reserved one.
- **Files modified:** src/controls/keymap.js, src/ui/controlsSettings.js
- **Verification:** `keymapReserved`
- **Commit:** `9d41eda` (test in `32a0302`)

**2. [Rule 1 - Bug] With two keys on one action, releasing one dropped the action**
- **Found during:** Task 1
- **Issue:** The plan has keyup clear every held action bound to the key. With the gun on Space and Y, letting go of Space while Y was still down would have stopped the gun.
- **Fix:** `input.js` keeps the set of held keys. A held action stays on while any of its keys is down.
- **Files modified:** src/input.js, tests/browser-probes.mjs
- **Verification:** `rebind` (oneOfTwo / noneOfTwo). With the planned behaviour put back by hand the probe failed on exactly that check.
- **Commit:** `9d41eda`; check added in `24d7c6d`

**3. [Rule 2 - Missing critical] Four Settings labels named keys that can now change**
- **Found during:** Task 3
- **Issue:** "Mute (V)", "Ace Hunt (Shift+H)", "Time of day (T)" and "(K summons one)" would have been wrong after a rebind. The plan's truth is "no stale key names" but lists only the two controls lists.
- **Fix:** `[data-key-label="<action>"]` spans, filled by `renderControlsLists()`.
- **Files modified:** index.html, src/ui/controlsSettings.js
- **Verification:** `rebind` (settingLabels)
- **Commit:** `3920d6d`

**4. [Rule 1 - Bug] A separate "Gun damage" line would have pushed the Controls panel under the minimap**
- **Found during:** Task 3 (screenshot)
- **Issue:** The in-flight panel ended at 509 px on a 1440×900 screen and the minimap starts at 508 px. One more line hid the panel's last line behind the minimap.
- **Fix:** The value sits in the heading ("Controls · Gun damage: 1"). Measured: 509 px before this plan and after.
- **Files modified:** index.html
- **Commit:** `3920d6d`

### Smaller differences from the plan's wording

- **Held input is released only when the key bindings change.** The plan releases it on every controls change; a touch slider or preset switch now leaves held keys alone.
- **Capture details:** the slot is focused explicitly (some browsers do not focus a clicked button), the captured key's release is swallowed (Space would click the slot again on keyup), and a watcher on the dialog ends the wait when Settings closes.
- **Notifications:** mute and day/night show the key that was pressed, not a fixed "(V)" or "(T)".
- **Probe `rebind`:** uses `?autostart&invulnerable`; stubs `navigator.keyboard.getLayoutMap` so labels do not depend on the test machine's layout; opens Settings through the pause menu; also checks Tab, a held key's auto-repeat, Space, a modifier key, blur, the Invert pitch scope and the Settings labels.

---

**Total deviations:** 4 auto-fixed (2 bugs, 2 missing critical)
**Impact on plan:** All four keep the plan's own truths true in practice. No file outside `files_modified` was touched.

## TDD Gate Compliance

The plan is `type: execute` and the phase runs with `tdd_mode: false`, so the runtime gate was not active. Task 3 still followed RED → GREEN:

- **RED** `32a0302`: `PROBE_TAP=1 node tests/browser-probes.mjs rebind`, exit 1, `not ok 1 - rebind`. The probe ran to its end and failed its own checks: no conflict summary, no row notes, the flares slot showed Q instead of the layout's A, and both lists were missing. The tracer and capture parts passed. `check tdd-red-evidence` → `RED_EVIDENCE_OK (target_test_failed)`.
- The six Node checks in `tests/controls.mjs` passed at once at RED. `keymap.js` shipped complete with Task 1, as that task's action specified.
- **GREEN** `3920d6d`: rebind passes.
- No refactor commit. `24d7c6d` is a later test-only commit for deviation 2.

## Issues Encountered

- **The multiplayer suite failed one check on its first run.** `pvpAceSharedWithGuest` reported an empty bot list: the guest did not see the host's ace within 15 s. The rerun passed all 52 checks. The check spawns the ace by a direct function call and presses no key, so it does not go through the code this plan changed. That is a reading of the test, not a diagnosis: I did not reproduce or investigate the failure. This check is not on the phase's list of known flaky ones.
- **Line endings.** The working copies of several files moved between CRLF and LF while they were edited. Git normalises them, and the committed diffs contain only the intended lines.

## Known Stubs

- `src/input.js` `tapHandlers` has no entry for `camera` and `radar`. Their rows can be rebound, flagged and reset, but pressing Z or O does nothing yet. Intentional and in the plan: 06-05 registers the handlers with the two settings they step.

`.planning/WINDOWS.md` does not exist, so no ledger entry was written.

## Threat Flags

None. T-06-08: every label, note and list is set as text; `controlsSettings.js` has no `innerHTML`; layout-map values are treated as text. T-06-09: reserved keys are refused in capture, left out by `codeMap`, and Escape / Enter never consult the bindings; Reset restores the defaults (`keymapReserved`, `rebind`). T-06-SC: no packages added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **For 06-05 (gamepads):**
  - A gamepad has no pitch invert right now. `settings.invertPitch` no longer reaches `_gpAxes.pitch`, and the per-family `invertPitch` defaults to off. A player who flew a pad with Invert pitch on will have to switch it on again in the new Gamepad section, unless 06-05 seeds it from the old setting.
  - `session.js` `focusables()` lists `button, input, select` — not `summary`. A gamepad player cannot open the folded Controls group that holds `#settings-pad`.
  - Add the `camera` and `radar` entries to `tapHandlers` in `input.js`, and add both keys to `renderControlsLists()` once they do something.
  - `controlsSettings.js` must still not import `input.js`.
- **For 06-06 (prompts and hints):**
  - Key names remain fixed in files outside this plan: the Ace Hunt notification in `src/entities/rival.js` ("Shift+H"), the game-over hint in `src/game/gameOver.js` ("arrows orbit the camera" — the orbit now follows the bound pitch / roll / yaw keys), and the start-menu hint ("R respawns you").
  - A synthetic Escape keydown (gamepad "back") cancels a waiting key slot: the capture checks `e.key` as well as `e.code`.
- **For 06-09 (settings audit):** the Controls group is a `<details>`; fields inside it are reachable only when it is open. Four labels now wrap their text in a `<span>`.
- **For 06-10 / docs:** the README's Controls section still lists fixed keys.
- **Limits to know:**
  - A keyboard that sends an empty `code` (some on-screen or remote keyboards) no longer flies the plane; before, keys went by `e.key`.
  - The in-flight Controls panel has no spare height: longer key labels (for example "L Shift/R Shift") wrap and push its last line under the minimap.
  - Still open from earlier plans, not touched here: the weapon row at the largest touch button size on 390 px-high screens.
- **Owner checks (not done):** the Keyboard section on a real PC and on a non-QWERTY layout (D11); whether a conflict should be allowed, as now, or refused.

## Self-Check: PASSED

- All 10 files in key-files exist on disk.
- Commits `9d41eda`, `ab398e7`, `32a0302`, `3920d6d`, `24d7c6d` exist; `git rev-list --count 5258c58..HEAD` = 5 before this summary.
- Every task's acceptance criteria were re-run on the final tree and pass, with the one exception stated above: the multiplayer suite had a FAIL line on its first run.

---
*Phase: 06-controls-and-first-run-polish*
*Completed: 2026-10-07*
