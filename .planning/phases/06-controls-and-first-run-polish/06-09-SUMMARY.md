---
phase: 06-controls-and-first-run-polish
plan: 09
subsystem: ui
tags: [settings, settings-audit, session-override, mouse-steering, touch, phone-layout, details-groups, day-night, playwright]

# Dependency graph
requires:
  - phase: 06-controls-and-first-run-polish
    provides: "06-08 — reducedMotion; 06-07 — hintsSeen, the Show controls hint again row, _hintState; 06-06 — promptStyle, promptStyleNow, summary in the focus order; 06-05 — cameraView, radarRange, padInvertSeeded, the Gamepad fields (data-control pad.*); 06-04 — #settings-controls and the key slots; 06-02 — Settings → Touch controls (data-control touch.*); 06-01 — probe.context"
provides:
  - src/core/settings.js — overrideForSession(key, value), savedSetting(key), SETTING_DEFAULTS; storage always gets the saved values
  - src/ui/touch.js — mouse steering suspended for the page only; the day / night glyph set from the setting; Touch controls first in the Controls group, open on touch devices
  - src/game/session.js — the Settings form shows and edits saved values
  - src/audio.js — _masterLevel()
  - index.html — Settings in four folding groups (Sound, Game, Display, Controls); style.css — rows that wrap inside a group
  - tests — browser probes settings (table-driven audit), settingsTouchFlag, settingsPhone; SETTINGS_AUDIT, CONTROL_COVERAGE, unfoldSettings
affects: [06-10, README, phase code review, UAT, any later plan that adds a setting or a Settings field]

# Actuals (#2632)
actuals:
  tokens: 18517
  tasks: 3
  commits: 4
plan_head_before: 80636f6fc111c1b72e2ca9625a924cbbf8ab8808
plan_head_after: 51734d915a71a96a6e27ff3d12f96f90b3b4226a

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A value that must hold for this page only goes through overrideForSession; storage is written from savedSetting, never from the live object"
    - "A new setting needs a row in SETTINGS_AUDIT (tests/browser-probes.mjs) and a new family of data-control fields needs an entry in CONTROL_COVERAGE, or the settings probe fails"
    - "A probe that drives a control in Settings calls unfoldSettings(page) first: Display and Controls start folded"
    - "A button that mirrors a setting sets its look from onSettingChange, not from its own tap handler"

key-files:
  created: []
  modified:
    - src/core/settings.js
    - src/ui/touch.js
    - src/game/session.js
    - src/audio.js
    - index.html
    - style.css
    - tests/browser-probes.mjs

key-decisions:
  - "A session override is kept in the settings store itself (overrideForSession / savedSetting), so the four readers of settings.mouseSteering are unchanged and the golden trace cannot move"
  - "setSetting on an overridden key changes and stores the saved value while the page keeps its override; the listeners still hear of it, so the Settings form follows"
  - "Settings opens on its first group's header (Sound); Sound and Game start open, Display and Controls folded; on a touch device the Controls group starts open with Touch controls first"
  - "Controls stays the last group, so the control after it is still Show controls hint again (padMenus keeps that expectation); the first control inside it is now Mouse steering"
  - "The audit keeps 'kbm' as the hintsSeen value that must survive the reload: Show controls hint again is checked first, then the hint is seen once more"
  - "A game key pressed while Settings is open does nothing (input.js, not in this plan); the audit checks the mute key in flight and the Mute checkbox with the dialog open, not the key with the dialog open"

patterns-established:
  - "SETTINGS_AUDIT: one row per setting — documented default, the change, how it is made, and what it does before and after"
  - "Probes of the dialog on a phone measure sideways overflow three ways (dialog, page, each group's right edge) and bring every field on screen with scrollIntoView"

requirements-completed: [POL-03]

coverage:
  - id: D1
    description: "Touching the screen no longer saves mouse steering as off: the first touch suspends it for the page (settings.mouseSteering false, cursor hidden), the saved value and the Settings checkbox keep the player's choice, a later change of another setting stores mouse steering as it was, and only the player's own click changes it"
    requirement: "POL-03"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#settingsTouchFlag (start, suspended, kept, chosen, persisted, back)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every setting has a row in the audit table and starts at its documented default on a profile with nothing stored; a setting, or a Settings control, without a row fails the probe"
    requirement: "POL-03"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#settings (defaults; with the radarRange row removed by hand: 'no audit row for radarRange')"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every setting applies at once: changed through its control in the dialog (or its own action), the value, a listener, the stored copy and the control agree, and its effect holds — master level for volume and mute, the difficulty preset and the start-menu button, Ace Hunt, the Freaky toggle, the sky's time of day, body.reduced-motion, the prompt style, the reference panels, the steering cursor in flight, the pitch sign, the hint coming back after Show controls hint again"
    requirement: "POL-03"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#settings (applied)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#settingsPhone (wheelsLive: a touchWheels mapping relabels the Pro wheels at once)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Ordering and persistence: all sixteen settings changed one after another in the dialog's order are in storage as one object and hold their changed values, with their effects, after a single reload"
    requirement: "POL-03"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#settings (persisted)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Bad stored data: a value of the wrong type, outside its list or malformed loads as the default for that setting alone (two good values in the same record are kept), an unknown key is dropped, a stored volume of 7 loads as 1, unreadable JSON loads as all defaults; setSetting refuses eleven bad calls and clamps the volume to 0…1"
    requirement: "POL-03"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#settings (malformed)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#storageDenied (blocked storage, unchanged)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Paired controls of one setting agree: the start-menu difficulty buttons and the Settings select (both ways), the Freaky checkbox and the start-menu toggle (both ways), the mute key in flight and the Mute checkbox, the camera and radar keys and their selects (a value chosen in Settings is what the next key press steps from), the T key, the Time of day select and the touch day / night button — also when the page loads at night"
    requirement: "POL-03"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#settings (paired)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#settingsPhone (dayNight)"
        status: pass
    human_judgment: false
  - id: D7
    description: "The settings dialog fits a phone held sideways at 844 × 390 and 667 × 375: four folding groups, the Sound and Game headers on the first screen, no sideways scrolling folded or with every group open, each of the 26 fields can be scrolled onto the screen, group headers 41 px tall, Done reachable, on top and closing the dialog on a tap"
    requirement: "POL-03"
    verification:
      - kind: automated_ui
        ref: "tests/browser-probes.mjs#settingsPhone (phone)"
        status: pass
    human_judgment: true
    rationale: "The probe measures boxes in an emulated phone. Whether the grouped dialog is comfortable on a real phone and with a D-pad on a Steam Deck is the plan's human-check, not run. On a touch device the Controls group starts open, which makes the dialog about five screens tall (1918 px at 844 × 390)"
  - id: D8
    description: "Fields stored with the pilot (Touch controls, Gamepad, key slots) each name a covering probe (touchTuning, padTuning, rebind); a field of a family that is not listed fails the audit, on a desktop page and on a touch page"
    requirement: "POL-03"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#settings (covered) and #settingsPhone (fields); with the pad. entry removed by hand both fail and list the seven pad fields"
        status: pass
    human_judgment: false
  - id: D9
    description: "Nothing else moved: golden ace trace exact, single-player loads no src/mp or src/net, lint, test:sim, the full browser suite and the multiplayer browser suite pass on the final tree"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace (181 samples per tier, fixture not re-recorded)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
      - kind: e2e
        ref: "npm run test:browser on the tree committed as 51734d9 (71 PASS, 0 FAIL, exit 0)"
        status: pass
      - kind: e2e
        ref: "npm run test:mp-browser on 51734d9, two runs (54 PASS, 0 FAIL, exit 0 each)"
        status: pass
      - kind: unit
        ref: "npm run test:sim on 51734d9 (79 PASS, 0 FAIL)"
        status: pass
    human_judgment: false

# Metrics
duration: 25h 17m (wall clock, including a usage-limit pause of about 23h 20m)
completed: 2026-10-09
status: complete
---

# Phase 6 Plan 09: Settings audit — every setting live, saved and defaulted; the dialog fits a phone Summary

**Session overrides in the settings store (a touch suspends mouse steering for the page without saving it), Settings regrouped into four folding groups that fit 844 × 390 and 667 × 375, and the `settings` probe rewritten as a table-driven audit of all sixteen settings that fails on any setting or Settings field it does not cover**

## Performance

- **Duration:** 25h 17m wall clock. The run was cut off by a usage limit at about 10:38Z on 2026-10-08 and resumed at 09:59Z on 2026-10-09, so the working time was about 2 hours.
- **Started:** 2026-10-08T08:53:27Z
- **Completed:** 2026-10-09T10:10:00Z
- **Tasks:** 3
- **Files modified:** 7 (none created) — exactly the plan's `files_modified`

## Accomplishments

- A touch on a touch-screen laptop or a phone no longer turns mouse steering off for good. The overlay suspends it for the page; storage, and the Settings checkbox, keep the player's choice.
- Settings is four folding groups: Sound and Game open, Display and Controls folded. On a phone the first screen is short, nothing scrolls sideways, and Done can always be reached.
- The touch ☾ / ☀ button follows the setting, whoever changed it: the button, the T key or the Settings select. It is right from the moment the overlay is built.
- One probe now audits every setting: default, change, listener, storage, control, effect, one reload, bad stored data, paired controls.
- The audit found no setting that fails to apply at once, persist or default. The only code it needed was a read-only reader for the audio master level.
- A future setting, Settings control or family of career-backed fields cannot be added without the audit knowing it.

## Task Commits

1. **Task 1 (tracer): session overrides, the touch fix, the saved-value form, probe settingsTouchFlag** — `4f0aad6` (fix)
2. **Task 2: four folding groups, the day / night glyph, Touch controls in the Controls group, probe settingsPhone** — `6c45ca7` (feat)
3. **Task 3 (TDD): the audit** — `78b47f4` (test, RED) → `51734d9` (feat, GREEN)

Tracer gate: the run is interactive with `human_verify_mode: end-of-phase` and Task 1's verify is automated-only, so its verify was re-run after the commit (lint; settingsTouchFlag, settings, storageDenied, phoneArcade, touchTuning, menus, pause, startup, spNoMp, aceTrace — 10 PASS, 0 FAIL) before Task 2 started.

Commits are on `master`, local, hooks on, nothing pushed.

## Verification Results

| Check | Result |
|-------|--------|
| `npm run lint` (each committed tree; again on `51734d9` after the resume) | clean |
| `npm run test:sim` on the tree committed as `51734d9`, and again on `51734d9` after the resume | 79 PASS, 0 FAIL, both times |
| Task 1 verify, before the commit and again after it (ten probes) | 10 PASS, 0 FAIL, both times |
| Task 2 verify (twelve probes) plus padDpad, prompts, reducedMotionOs | 15 PASS, 0 FAIL |
| Task 3 RED, `PROBE_TAP=1 node tests/browser-probes.mjs settings settingsPhone settingsTouchFlag` on `78b47f4` | exit 1: `not ok 1 - settings` (six audio checks), `ok` settingsTouchFlag, `ok` settingsPhone |
| `npm run test:browser`, full, on the tree committed as `51734d9` | 71 PASS, 0 FAIL, exit 0 |
| `npm run test:mp-browser` on `51734d9`, run 1 | 54 PASS, 0 FAIL, "all passed", exit 0, 10 min 19 s |
| `npm run test:mp-browser` on `51734d9`, run 2 (after the resume) | 54 PASS, 0 FAIL, "all passed", exit 0, 9 min 12 s. CPU just before: 13 %, 11 %, 12 %, 3 % |
| aceTrace | exact (181 samples per tier), fixture not re-recorded |
| spNoMp | 0 requests to src/mp or src/net without `?mp` |

The full browser run was made on the working tree that was then committed unchanged as `51734d9` (the diff's hash was the same before the run and at the commit). Its complete output was on disk after the resume, so it was not run again.

**Multiplayer run 1 and its CPU reading.** I read the CPU load (1 %, 4 %, 3 %, 0 %) at 11:25 local and started the suite right after. The suite's own timestamps show that it began at 12:27 local, about 62 minutes later. I do not know what held the start up; the usage limit cut the session off in that period. So the load at the moment run 1 started is not known. Run 2 was made after the resume with the reading taken in the same command, seconds before the suite.

`tdmPeerCosmetics` passed in both runs (`aWorld: true, mismatches: 0`); no terrain mismatch was logged.

CPU readings are `Win32_Processor.LoadPercentage`. Before run 1 twelve `node.exe` processes of another application were running (all started before this plan) and were left alone; before run 2 there was none. After each run no browser or test server of mine was alive.

Acceptance criteria, on the final tree:

- Task 1: `settings.mouseSteering = false` in touch.js: 0. `export function overrideForSession` in settings.js: 1; `export const savedSetting`: 1. PASS settingsTouchFlag, settings, storageDenied, phoneArcade, touchTuning, menus, pause, startup, spNoMp, aceTrace.
- Task 2: `class="settings-group"` lines in index.html: 4. `data-setting=` lines: 13. PASS settingsPhone, settingsTouchFlag, settings, touchTuning, padTuning, rebind, padMenus, hintModes, reducedMotion, phoneHardening, spNoMp, aceTrace.
- Task 3: `no audit row for` lines in browser-probes.mjs: 2. `export function _masterLevel` in audio.js: 1. The full run prints PASS settings, settingsPhone, settingsTouchFlag, storageDenied, aceTrace, spNoMp and no FAIL line.

**Not verified here (needs the owner):** the plan's human-check for Task 2 — the grouped dialog on a real phone, from the start menu and from pause, and on a Steam Deck with the D-pad only.

## Files Created/Modified

- `src/core/settings.js` — `overrideForSession`, `savedSetting`, `SETTING_DEFAULTS`; one `accepts` check for both writers; storage written from the saved values
- `src/ui/touch.js` — the override in place of the direct write; `syncDayNight`; Touch controls mounted first in `#settings-controls`, which it opens
- `src/game/session.js` — `syncSettingsForm` shows `savedSetting(key)`
- `src/audio.js` — `_masterLevel()`
- `index.html` — the four `<details class="settings-group">` blocks; Mouse steering and Invert pitch inside Controls; the touch note in the Mouse steering label
- `style.css` — group headers, rows that wrap, controls no wider than their group, 40 px headers on touch, `.touch-note`
- `tests/browser-probes.mjs` — `settings` rewritten; `settingsTouchFlag`, `settingsPhone`; `SETTINGS_AUDIT`, `CONTROL_COVERAGE`, `AUDIT_PAGE`, `uncoveredControls`, `unfoldSettings`; `padMenus`, `padDpad`, `prompts` and `pickMotion` follow the groups

## Decisions Made

- **The override lives in the store.** RESEARCH suggested a separate flag read by four modules (`flight.js`, `main.js`, `session.js`, `splash.js`). The plan chose the store instead, and that is what was built: no reader changes, and `flight.js` is untouched.
- **A change to an overridden key is still broadcast.** The live value does not change, but the listeners are called, so the Settings form shows the new saved value.
- **Where Settings opens.** On the Sound header, the first control in focus order. With a pad, confirm there folds Sound; D-pad down goes to the volume slider.
- **Group ids.** `settings-sound`, `settings-game`, `settings-display`, and the existing `settings-controls`.
- **Label text is unchanged.** Bare label text is now wrapped in a `<span>` so it can wrap beside its control.
- **The touch note.** "(off while touch controls are active)" under Mouse steering, shown only under `body.touch`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] A setting key was looked up through the prototype chain**
- **Found during:** Task 1
- **Issue:** `setSetting` tested `key in DEFAULTS`. `'toString' in DEFAULTS` is true, so `setSetting('toString', fn)` passed the key and type checks and would have written a `toString` property onto the live settings object and into storage. The plan's threat T-06-18 asks for known keys only.
- **Fix:** One `accepts(key, value)` for `setSetting` and `overrideForSession`, with `Object.hasOwn(DEFAULTS, key)`.
- **Files modified:** src/core/settings.js
- **Verification:** `settings` (malformed: `setSetting('toString', () => '')` and `setSetting('extra', 1)` leave the object unchanged); `settingsTouchFlag` (the same two keys through `overrideForSession`)
- **Committed in:** `4f0aad6`

### Differences from the plan's wording

- **The mute key with the dialog open.** The plan's sync check says "the V key flips the Mute checkbox while the dialog is open". That cannot happen: `input.js` returns early for every game key while Settings is open, and `input.js` is not in this plan's files. I did not change it. The audit checks instead: V in flight, then the checkbox when Settings opens; `toggleMute()` (what the key calls) with the dialog open, and the checkbox at once; and that after a V press with the dialog open the checkbox and the setting still agree. The probe's result records that the key did nothing (`keyInDialog: false`). If the owner wants the mute key to work inside Settings, that is a change in `input.js`.
- **D-pad after a choice in Settings.** The plan says "the next key press or D-pad press". The audit presses the Z and O keys. The D-pad calls the same `stepView`, and `padDpad` covers D-pad steps; no probe presses the D-pad right after a choice made in Settings.
- **Task 1 also changed `index.html` and `style.css`** (the touch note). Both are in the plan's `files_modified`; the task's own file list names only the other four.
- **`padMenus` was updated deliberately.** Settings now opens on the Sound header, not on the volume slider; a group header reads `group:<name>`; the first control inside Controls is Mouse steering, so the probe goes on to the first key slot. The control after the folded Controls group is still `reset-hints`: that expectation did not change. The probe also checks that the folded Display group gives only its header.
- **Three probes unfold the groups first** (`padDpad`, `prompts`, and `pickMotion` used by `reducedMotion` and `reducedMotionOs`): their selects are in the Display group.
- **The bad-data record has two good values added** (`timeOfDay: 'night'`, `aceHunt: false`) to show that only the bad settings fall back. Unreadable JSON is a third case.
- **`padInvertSeeded` has a row with two starting values:** `false` is the default in the code, `true` is what a profile with nothing stored starts with. Its change is the game's own, at load (`padInvertCarry`).
- **`touchWheels` is changed through `setSetting` in the audit**, as planned; what it does is checked on a touch page, in `settingsPhone`.
- **`session.js` was not changed in Task 2.** Every control could be reached.
- **RED covers one gap.** The audit failed at RED only on the six audio checks (no `_masterLevel`). Every other part passed at once, because Tasks 1 and 2 had already made it true. To check that the two gates can fail, the probe was run from a scratch copy with one row removed and with one coverage entry removed; both failed as intended. The copy was deleted and never staged.
- **A second multiplayer run** after the resume, because the first run's CPU reading was an hour old when the run began.

---

**Total deviations:** 1 auto-fixed (1 missing critical)
**Impact on plan:** The fix is inside `settings.js`. One planned check could not be written as worded (the mute key with the dialog open). No file outside `files_modified` was touched.

## TDD Gate Compliance

The plan is `type: execute` and the phase runs with `tdd_mode: false`, so the runtime gate was not active. Task 3 still followed RED → GREEN:

- **RED** `78b47f4`: `PROBE_TAP=1 node tests/browser-probes.mjs settings`, exit 1, `not ok 1 - settings`. The probe ran to its end; its problems were "volume / muted … effect null" at the default, after the change and after the reload. `check tdd-red-evidence` → `RED_EVIDENCE_OK (target_test_failed)`.
- **GREEN** `51734d9`: `settings` passes.
- No refactor commit.

## Issues Encountered

- **The run was cut off by a usage limit** while the first multiplayer run was starting. Its complete output and exit code were on disk after the resume; nothing of mine was still running.
- **The first multiplayer run began an hour after its CPU reading.** See Verification Results.
- **Playwright cannot pick an option of a select inside a folded group.** Found before any run: three existing probes drive selects that moved into Display. They now unfold the groups.
- **Line endings.** Git warns that several working copies will move from LF to CRLF; the committed diffs contain only the intended lines.

## Known Stubs

None.

`.planning/WINDOWS.md` does not exist, so no ledger entry was written.

## Threat Flags

None. T-06-18: known own keys only, same type, lists checked with `Object.hasOwn`, validators for `touchWheels` and `hintsSeen`, the volume clamped — at load and in both writers (`settings`: malformed). T-06-19: an override is never written; every write stores the saved values (`settingsTouchFlag` reads the stored JSON after the override and after each click). T-06-SC: no packages added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **For 06-10 (startup, preload, README):**
  - No new module and no new import edge between modules that were not already linked (`touch.js` and `session.js` already imported `core/settings.js`).
  - README: Settings is grouped (Sound, Game, Display, Controls); Mouse steering and Invert pitch are under Controls; on a touch device mouse steering is off while the touch controls are up, and the saved choice is kept.
  - A probe that drives a control in Settings must call `unfoldSettings(page)` first.
  - A new setting needs a `SETTINGS_AUDIT` row; a new `[data-setting]` control needs a row with `by` range, check or select.
  - The `settings` probe reads "nothing stored" right at its start. If start-up work is deferred so that something writes settings at load, that check will say so.
- **Open, outside this plan's files:**
  - `src/ui/controlsSettings.js` still opens the Controls group by itself when Settings opens with a pad in use, so the first confirm on its header folds it. The header is in the focus order since 06-06, so the auto-open is no longer needed. `padMenus` still expects it.
  - `src/input.js` keeps every game key out while Settings is open, the mute key included.
- **Open layout issue, measured, not fixed.** The weapon row against the objective line, the Ace Hunt panel and the first-flight hint, by button size (Arcade stick, in flight, overlap as width × height in px):

  | Screen | Size | Objective line | Ace Hunt panel | First-flight hint |
  |--------|------|----------------|----------------|-------------------|
  | 844 × 390 | 1.0 | clear | clear | clear |
  | 844 × 390 | 1.25 | clear | NAP 63 × 16, LASER 72 × 16 | clear |
  | 844 × 390 | 1.5 | MSL 75 × 25, FLR 29 × 25 | NAP 51 × 59, LASER 87 × 59 | MSL 8 × 39 |
  | 667 × 375 | 1.0 | clear | clear | clear |
  | 667 × 375 | 1.25 | MSL 62 × 1, FLR 63 × 1 | NAP 63 × 31, LASER 72 × 31 | MSL 62 × 54, FLR 13 × 54 |
  | 667 × 375 | 1.5 | MSL 70 × 25, FLR 75 × 25, BOMB 40 × 25 | NAP 51 × 59, LASER 87 × 59 | GUN 132 × 14, MSL 50 × 39, FLR 75 × 39, BOMB 19 × 39 |

  This plan's layout work was the Settings dialog, which does not touch these. A fix needs a decision: move the objective line and the Ace Hunt panel on phones, or limit the button size on short screens. The numbers come from one scratch run, not from a probe.
- **Limits to know:**
  - On a touch device the Controls group starts open (as planned), so the dialog is about five screens tall at 844 × 390. The first screen is still Sound and Game.
  - On a desktop the groups are 340 px wide, so a select with long options sits under its label instead of beside it. This is a change in how Settings looks on a PC.
  - A group stays as the player left it until the page is reloaded; the open state is not stored.
  - With an override active, the Mouse steering checkbox can be ticked while mouse steering stays off on that page. The note under it says why.
  - The audit checks Camera distance and Radar range by the value the camera and the minimap read; the camera offsets themselves are `padDpad`'s.
  - `.pad-hint` still has no rule of its own, and the Settings hint is still empty on touch.
- **Owner checks (not done):** the plan's human-check (D7); whether Controls should start open on a phone; whether the mute key should work while Settings is open; the desktop look of the grouped dialog.

## Self-Check: PASSED

- All 7 files in key-files exist on disk.
- Commits `4f0aad6`, `6c45ca7`, `78b47f4`, `51734d9` exist; `git rev-list --count 80636f6..HEAD` = 4 before this summary.
- Every task's acceptance criteria were re-run on the final tree and pass.

---
*Phase: 06-controls-and-first-run-polish*
*Completed: 2026-10-09*
