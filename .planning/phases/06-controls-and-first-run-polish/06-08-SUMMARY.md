---
phase: 06-controls-and-first-run-polish
plan: 08
subsystem: ui
tags: [reduced-motion, accessibility, settings, prefers-reduced-motion, camera-fov, css-animations, tubes, hearts, playwright]

# Dependency graph
requires:
  - phase: 06-controls-and-first-run-polish
    provides: "06-01 — a probe may ask for its own Playwright context (reducedMotion: 'reduce'); 06-07 — the Settings row above Done, the padMenus expectation (reset-hints), seenByFrames-style synchronous waits on simulated time"
provides:
  - src/core/settings.js — the reducedMotion setting (auto | on | off, default auto), the live reducedMotion() predicate, motionQuery
  - src/game/session.js — applyMotionClasses (body.reduced-motion / body.motion-on), from module load, on the setting and on the system's change event
  - src/effects/effects.js — tubes and hearts hold their place and their motion clock stands still while reducedMotion()
  - src/player/camera.js — fastFov(): 80 with reduced motion, 88 otherwise, read every frame
  - style.css — every reduced-motion rule under the system preference (until body.motion-on) and under body.reduced-motion; quest banner and close-kill rules
  - index.html — Settings → Reduced motion select
  - tests — browser probes reducedMotion and reducedMotionOs
affects: [06-09, 06-10, settings audit, README, phase code review, UAT]

# Actuals (#2632)
actuals:
  tokens: 8748
  tasks: 2
  commits: 3
plan_head_before: fe7cce236c29339e48e17461cb3bfd2e2c303de3
plan_head_after: 0c7e0744dc6ffad4fe2d769de49e8556fdd2cc81

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A system preference that code reads every frame is kept in a variable renewed by the media query's change event; the query's .matches is read once, at load"
    - "A reduced-motion CSS rule is written twice: inside the prefers-reduced-motion media block under body:not(.motion-on), and under body.reduced-motion"
    - "A motion that can be switched off stops its own clock too, so it goes on from where it stood when it is switched back on"
    - "A probe reads a computed style a few frames after the change: with every transition cut to 0.01 ms, a read in the same frame still gives the old value"

key-files:
  created: []
  modified:
    - src/core/settings.js
    - src/game/session.js
    - src/effects/effects.js
    - src/player/camera.js
    - index.html
    - style.css
    - tests/browser-probes.mjs

key-decisions:
  - "With reduced motion the clock that drives tubes and hearts stands still, not only the two move calls: turning motion back on then continues from that place instead of jumping to where the loop would be by now (53.6 m in the check)"
  - "reducedMotion() reads the system preference from a variable kept current by the query's change event, not from .matches every frame: on the game page the per-frame read left the change event unfired in Chrome 154"
  - "Under reduced motion the CLOSE KILL line shows steadily for its 1.6 s; cut short like every other animation it was never visible"
  - "The Reduced motion select sits after Radar range and before Button prompts, so the control after the folded Controls group is still reset-hints (padMenus unchanged)"
  - "A page that loads with reduced motion keeps tubes at their start place and hearts at their origin (as planned); an explicit Off then puts them on their loop in one step"

patterns-established:
  - "reducedMotion() from core/settings.js is the one predicate for less motion; CSS follows body.reduced-motion / body.motion-on"
  - "Probes of motion wait on simulated frames (state._gameElapsed) through a synchronous predicate and compare positions with ==="

requirements-completed: [POL-01]

coverage:
  - id: D1
    description: "Settings → Reduced motion: On stops tube drift, rise and sway, the hearts sliding along a tube, the hearts' swirl and their constellation turning — where they are, not back at their start. Hearts still bob. The choice applies at once and is stored"
    requirement: "POL-01"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#reducedMotion (moving, applied, held, bobbing)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Off turns the motion back on from the place where it stood: ten simulated seconds of effects with On move nothing, and the first step after Off is 0.09 m along the loop"
    requirement: "POL-01"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#reducedMotion (resumed; with the clock left running the same check fails with a 53.6 m step)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Auto, the default, follows a system that asks for reduced motion: the page loads calm (tubes at their start place, hearts only bob, 80°, steady alerts), also from the style sheet alone before any script has set a class; and Auto follows the system when its preference changes while the page is open"
    requirement: "POL-01"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#reducedMotionOs (follows, live)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Off overrides the system preference (body.motion-on): tubes move, 88°, the vignette pulses, warnings blink; Auto again restores the calm state"
    requirement: "POL-01"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#reducedMotionOs (overrides, restored)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Speed FOV: the camera widens to 80° instead of 88° at dive speed with reduced motion, read every frame (changed in mid-flight, no reload)"
    requirement: "POL-01"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#reducedMotion (calmer: fastFov() and the camera's own fov after a long step at dive speed — 88 / 80 / 88)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Vignettes, alerts and warnings with reduced motion: the boss vignette is a steady tint (opacity 0.4, no animation), the boss alert and the quest banner come without the scale-in, the flight, rival and parasite warnings stop blinking and stay visible, a close kill shows for its 1.6 s. With motion on each has the game's own animation"
    requirement: "POL-01"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#reducedMotion (calmer) and #reducedMotionOs (computed animation name, duration, count and opacity three frames after each element came up)"
        status: pass
    human_judgment: true
    rationale: "The probe reads computed styles of stand-in elements, not a real boss fight. The enraged frame's rule is not read by a probe. Whether the calm version still reads well and nothing essential is lost is a visual judgement (the plan's human-check, not run)"
  - id: D7
    description: "The setting accepts only auto, on and off: seven other values are refused and a stored 'always' loads as Auto (T-06-17)"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#reducedMotion (checked)"
        status: pass
    human_judgment: false
  - id: D8
    description: "Nothing else moved: with the default and no system preference the motion is today's — golden ace trace exact, single-player loads no src/mp or src/net, lint, test:sim, the full browser suite and the multiplayer browser suite pass"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace (181 samples per tier, fixture not re-recorded)"
        status: pass
      - kind: e2e
        ref: "tests/browser-probes.mjs#spNoMp"
        status: pass
      - kind: e2e
        ref: "npm run test:browser on 0c7e074 (69 PASS, 0 FAIL, exit 0)"
        status: pass
      - kind: e2e
        ref: "npm run test:mp-browser on 5590eca, one run, CPU 0–3 % before it (54 PASS, 0 FAIL, exit 0)"
        status: pass
      - kind: unit
        ref: "npm run test:sim on 0c7e074 (79 PASS, 0 FAIL)"
        status: pass
    human_judgment: false
  - id: D9
    description: "Played by a person: a Freaky-mode boss fight and a tube run with Reduced motion On and Off, and the system's reduce-motion option with the setting on Auto"
    requirement: "POL-01"
    verification: []
    human_judgment: true
    rationale: "Not run. Open for the owner (the plan's questions): hearts keep their spin and bob; tubes freeze where they are instead of going home; the FOV cap of 80°"

# Metrics
duration: 47 min
completed: 2026-10-08
status: complete
---

# Phase 6 Plan 08: Reduced motion — a real setting that stops drifting and swirling, calms FOV, vignettes and alerts Summary

**Settings → Reduced motion (Auto / On / Off, default Auto) through one predicate, reducedMotion(): tubes and hearts hold still while hearts keep bobbing, the speed zoom tops out at 80° instead of 88°, and style.css calms the vignette, alerts, banners and blinking warnings under body.reduced-motion or the system preference, which an explicit Off overrides**

## Performance

- **Duration:** 47 min
- **Started:** 2026-10-08T08:04:22Z
- **Completed:** 2026-10-08T08:51:30Z
- **Tasks:** 2
- **Files modified:** 7 (none created) — exactly the plan's `files_modified`

## Accomplishments

- A player who wants less motion gets it from the system preference or from Settings, and the choice is stored.
- With reduced motion, tubes stop drifting, rising and swaying, their hearts stop sliding, and free hearts stop swirling and turning with their constellation. They stay where they are. Hearts still spin, bob and glow.
- The camera's speed zoom stops at 80° instead of 88°, read every frame.
- The boss vignette is a steady tint, the boss alert and the quest banner appear without the scale-in, the enraged frame does not pulse, and the flight, rival and parasite warnings show steadily.
- Auto follows the system from the first paint and when the system preference changes with the page open. Off overrides the system.
- With the default and no system preference nothing changes: the golden ace trace is exact.
- POL-01 is complete as far as probes can show; the visual check is the owner's.

## Task Commits

1. **Task 1 (tracer): the setting, the predicate, the body classes, guarded tube and heart motion, the Settings select, probe reducedMotion** — `3bf581f` (feat)
2. **Task 2: fastFov(), class-driven reduced-motion CSS, the system preference kept from its change event, probe reducedMotionOs** — `5590eca` (feat)
3. **Extra check for the threat model (T-06-17): the setting refuses bad values** — `0c7e074` (test)

Tracer gate: the run is interactive with `human_verify_mode: end-of-phase` and Task 1's verify is automated-only, so its verify was re-run after the commit (lint; reducedMotion, settings, questPanelMapTubes, startup, spNoMp, aceTrace — all PASS) before Task 2 started.

Commits are on `master`, local, hooks on, nothing pushed.

## Verification Results

| Check | Result |
|-------|--------|
| `npm run lint` (on each committed tree) | clean |
| `npm run test:sim` on `5590eca` and again on `0c7e074` | 79 PASS, 0 FAIL |
| Task 1 verify, before the commit and again after it (six probes) | 6 PASS, 0 FAIL, both times |
| `npm run test:browser`, full, on the tree committed as `5590eca` | 69 PASS, 0 FAIL, exit 0 |
| `npm run test:browser`, full, on the final tree `0c7e074` | 69 PASS, 0 FAIL, exit 0 |
| `npm run test:mp-browser` on `5590eca`, one run | 54 PASS, 0 FAIL, "all passed", exit 0, 10 min 32 s. CPU before the run: 0 %, 2 %, 3 %, 2 % (four readings, two seconds apart) |
| aceTrace | exact (181 samples per tier), fixture not re-recorded |
| spNoMp | 0 requests to src/mp or src/net without `?mp` |

The multiplayer suite was not run again on `0c7e074`. That commit changes only `tests/browser-probes.mjs`, which the multiplayer suite does not load (it names the file in two comments).

The CPU readings are `Win32_Processor.LoadPercentage`. `Get-Counter '\Processor(_Total)\% Processor Time'` fails on this machine ("The specified object was not found").

Before the multiplayer run no browser, test server or other process of mine was alive. Twelve `node.exe` processes of another application were running and were left alone. After the run nothing of mine was left.

Acceptance criteria, re-run on the final tree:

- Task 1: `export const reducedMotion` in settings.js: 1. `reducedMotion()` lines in effects.js: 1. `data-setting="reducedMotion"` in index.html: 1. PASS reducedMotion, settings, questPanelMapTubes, startup, spNoMp, aceTrace.
- Task 2: `export const fastFov` in camera.js: 1; `matchMedia` in camera.js: 0. `body.reduced-motion` lines in style.css: 7; `motion-on` lines: 7. The full run prints PASS reducedMotion, reducedMotionOs, settings, bosses, aceTrace, spNoMp and no FAIL line.

**Not verified here (needs the owner):** D9 — the plan's human-check.

## Files Created/Modified

- `src/core/settings.js` — `reducedMotion` in DEFAULTS and ENUMS, `motionQuery`, the kept system answer, `reducedMotion()`
- `src/game/session.js` — `applyMotionClasses`, called at module load, on the setting and on the query's change event
- `src/effects/effects.js` — the motion clock and the two move calls stand still while `reducedMotion()`
- `src/player/camera.js` — `fastFov()` replaces the load-time constant
- `index.html` — the Reduced motion select, after Radar range
- `style.css` — the three reduced-motion blocks in two scopes each; quest banner; `combo-close-still`
- `tests/browser-probes.mjs` — probes `reducedMotion` and `reducedMotionOs` and their helpers (`armMotion`, `flyOn`, `pickMotion`, `motionLook`)

## Decisions Made

- **The motion clock stops.** See deviation 1.
- **The system preference is kept, not read every frame.** See deviation 2.
- **CLOSE KILL shows steadily.** See deviation 3.
- **Where the select sits.** After Radar range, before Button prompts. The control after the folded Controls group stays `reset-hints`, so `padMenus` did not have to change.
- **Label.** "Reduced motion (still tubes and hearts, calmer zoom and alerts)" with Auto — follow the system, On, Off.
- **`body` is in the global rule.** The old `*` selector also cut `body`'s own background transition; the scoped rule names `body` as well as its descendants, so that stays.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Turning motion back on would have moved a tube tens of metres in one step**
- **Found during:** Task 1
- **Issue:** The plan skips the two move calls and changes nothing else in `updateEffects`. The clock behind them (`_motionTime`) would have kept running, so on Off a tube lands where its loop is by now. A tube drifts up to 42 m from its centre; a player can be inside one when the pause menu's Settings closes.
- **Fix:** While `reducedMotion()` the clock does not advance either. The positions are the same as with skipped calls; on Off they continue from there.
- **Files modified:** src/effects/effects.js
- **Verification:** `reducedMotion` (`resumed`): after ten simulated seconds with On the first step after Off is 0.09 m. With the clock left running (changed by hand, then restored) the same check failed with a 53.6 m step.
- **Committed in:** `3bf581f`

**2. [Rule 1 - Bug] The body class did not follow a change of the system preference**
- **Found during:** Task 2 (the `reducedMotionOs` probe, `live`)
- **Issue:** As planned, `reducedMotion()` read the media query's `.matches`. Effects and camera call it every frame. On the game page that query then never fired its change event when the preference changed (Chrome 154), so `body.reduced-motion` stayed as it was while the predicate itself had the new answer.
- **Fix:** `settings.js` keeps the answer in a variable, set at load and renewed by the query's change event. Its listener is registered before `session.js`'s, so the class updater sees the new answer.
- **Files modified:** src/core/settings.js
- **Verification:** `reducedMotionOs` (`live`): the class goes and comes back when the emulated preference changes, and `fastFov()` follows.
- **Committed in:** `5590eca`
- **What is known and what is not:** on the game page, two other queries for the same media feature (one made before the page's scripts, one made later) did get the event while the module's own did not. On an empty page a query read every frame, or every millisecond, still got its event. So the read alone is not enough to lose the event; I did not find what else it takes. On a browser without `MediaQueryList.addEventListener` (Safari before 14) Auto takes the system's answer at load only.

**3. [Rule 1 - Bug] With reduced motion the CLOSE KILL line was never visible**
- **Found during:** Task 2 (the plan asks for a check of every animation that ends invisible)
- **Issue:** `.cm-close` has opacity 0 and is seen only through its flash animation. The global rule cuts every animation to 0.01 ms, so with the system preference set the line never showed (measured before the change: opacity 0 three frames after the flash began). This was already so for system users; the new setting would have spread it.
- **Fix:** In both scopes the flash runs `combo-close-still`: opacity 1 for the same 1.6 s, in one step, without the scale. The plan says the combo-meter block keeps its rules; this one rule changed.
- **Files modified:** style.css
- **Verification:** `reducedMotion` and `reducedMotionOs` (the `close` part of each look: `combo-close-still`, opacity 1)
- **Committed in:** `5590eca`

### Smaller differences from the plan's wording

- **Probes wait on simulated time.** The plan's "600 ms" is 36 simulated frames of `state._gameElapsed`, waited for with a synchronous predicate. `worldReady` is called as every probe does; the real wait is for the Hangar button to be enabled (the `worldReady` hook has run).
- **The probes check more than the plan lists:** that the tube is not at its home when held; a tube heart's slide and bob; the first step after Off; the camera's real field of view after a long step at dive speed; the quest banner, the rival and parasite warnings and the close-kill line; the style sheet alone with the class taken off; a change of the system preference with the page open; refused values.
- **Stand-in elements.** The warnings and the close-kill line are checked on stand-ins carrying the real ids, because the game hides its own elements again every frame. The vignette, the boss alert and the quest banner are the real elements.
- **`session.js` was not changed in Task 2.** `applyMotionClasses` already runs at module load from Task 1.
- **`settings.js` was changed in Task 2** as well as Task 1 (deviation 2).
- **A third commit** for the threat model's check (`0c7e074`), as 06-07 did.

---

**Total deviations:** 3 auto-fixed (3 bugs)
**Impact on plan:** Deviation 1 changes one more line in `updateEffects` than the plan allows; deviation 2 changes how the predicate gets the system's answer; deviation 3 changes one existing CSS rule. No file outside `files_modified` was touched.

## Issues Encountered

- **`Get-Counter` does not work on this machine** with the English counter name. CPU load was read through `Win32_Processor.LoadPercentage` instead.
- **A style read in the frame of a change gives the old value** when reduced motion is on, because every element then has a 0.01 ms transition on every property. The first version of the style check read the vignette's opacity as 0 for that reason. The probes now read three frames later.
- **Three scratch scripts** (`tests/_p8debug.mjs`) were written to find deviation 2's cause and deleted after each run; none was staged.
- **Line endings.** Git warns that several working copies will move from LF to CRLF; the committed diffs contain only the intended lines.

## Known Stubs

None.

`.planning/WINDOWS.md` does not exist, so no ledger entry was written.

## Threat Flags

None. T-06-17: `reducedMotion` is in the ENUMS table, checked with `Object.hasOwn` on load and in `setSetting` (`reducedMotion` probe, `checked`: seven bad values refused, including `'toString'`; a stored `'always'` loads as `'auto'`). The value only toggles two body classes and three guards; it never reaches the DOM as text. T-06-SC: no packages added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- **For 06-09 (settings audit):**
  - `reducedMotion` is a new setting: `auto` | `on` | `off`, default `auto`, select `[data-setting="reducedMotion"]` after Radar range. It applies at once (body classes, tubes, hearts, FOV) and is stored.
  - The Settings dialog has one more row. The phone-fit probes pass with it.
  - `padMenus` still names `reset-hints` after the folded Controls group; the new select is above the group.
  - With reduced motion on, a probe that reads a computed style in the same frame as a class change gets the old value. Read a few frames later.
  - `body.reduced-motion` and `body.motion-on` are set by `session.js` at module load.
- **For 06-10 (startup, preload, README):**
  - No new module. New static import edge: `src/effects/effects.js` → `src/core/settings.js` (already in the single-player graph).
  - `src/player/camera.js` no longer calls `matchMedia` at load.
  - README: Settings → Reduced motion, what it stops, and that Auto follows the system.
- **Limits to know:**
  - Reduced motion changes where tubes and hearts are: they stop. A tube run and a heart pickup happen at fixed places. No random draw was added, and the default path is unchanged (golden trace exact). In multiplayer each client already moved its tubes and hearts on its own clock.
  - A page that loads with reduced motion has tubes at their start place and hearts at their origin. An explicit Off then puts them on their loop in one step (42 m for the first tube on seed 4242, up to 3.2 m for a heart). This happens once, with Settings open.
  - With On stored and no system preference, the first paints before the modules load still animate (the splash cursor blinks). With Off stored and a system preference, those first paints are calm.
  - The splash's typing, explosions, the hearts' spin and bob, and the boss models are not changed by this plan.
  - The enraged frame's rule has no probe.
- **Multiplayer suite:** one run, 54 of 54, on an idle machine. The terrain mismatch seen in 06-07 did not show; it was not looked into here.
- **Owner checks (not done):** D9, and the plan's open questions — hearts keep their spin and bob; tubes freeze where they are; the 80° cap.

## Self-Check: PASSED

- All 7 files in key-files exist on disk.
- Commits `3bf581f`, `5590eca`, `0c7e074` exist; `git rev-list --count fe7cce2..HEAD` = 3 before this summary.
- Every task's acceptance criteria were re-run on the final tree and pass.

---
*Phase: 06-controls-and-first-run-polish*
*Completed: 2026-10-08*
