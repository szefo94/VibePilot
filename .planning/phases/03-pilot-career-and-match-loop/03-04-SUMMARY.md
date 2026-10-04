---
phase: 03-pilot-career-and-match-loop
plan: 04
subsystem: ui
tags: [career, hangar, insignia, stats, export-code, hooks, canvas]
status: complete

requires:
  - phase: 03-01
    provides: "src/career/career.js API (careerView, careerRank, nemesis, flush, requestPersist, exportCareerCode, readImportCode, applyImport, onCareerChange) and the playerKill / gameOver listeners"
provides:
  - "src/ui/hangar.js — openHangar({ tab }), closeHangar(), hangarOpen(): modal Hangar dialog with a tab bar (Pilot tab; 03-06 adds Plane to TABS)"
  - "src/ui/careerStats.js — renderPilotTab(el) (rank header, lifetime stats, export/import) and statRows(view)"
  - "src/ui/insignia.js — drawInsignia(ctx, rank, x, y, size), insigniaCanvas(rank, size), insigniaParts(rank)"
  - "playerKill hook (combat/hits.js) and gameOver hook (game/gameOver.js) — the career now counts kills, weapons, deaths, best score, missions and aces"
  - "Start-menu Hangar button (enabled on worldReady); Start and Hangar request persistent storage"
affects: [03-05 MP career (playerKill kinds bot/pilot), 03-06 Plane tab and cosmeticsChanged, 03-07 medals, 03-08 nemesis]

actuals:
  tokens: 9650
  tasks: 3
  commits: 3
plan_head_before: c47f4ecd06655bcf73714e6acf9e53e96d8e7413
plan_head_after: 97e6699cf1e46cb19184c01fcfd840ccbd42bec2

tech-stack:
  added: []
  patterns:
    - "Hangar tabs are a TABS array of { id, label, render(panel) } — a later plan adds a tab by adding an entry"
    - "One onCareerChange listener per module, re-rendering whichever panel is mounted (career.js has no unsubscribe)"
    - "Career-change re-renders touch only the rank header and stats, never the export/import section (a flush during Export must not wipe the textarea)"
    - "Static markup through innerHTML templates; every career-derived or pasted string through textContent"

key-files:
  created:
    - src/ui/insignia.js
    - src/ui/hangar.js
    - src/ui/careerStats.js
  modified:
    - src/game/hooks.js
    - src/combat/hits.js
    - src/game/gameOver.js
    - src/game/session.js
    - index.html
    - style.css
    - tests/browser-probes.mjs

key-decisions:
  - "Insignia layout: ranks 1-9 = 1..3 chevrons with 0..2 bars, rank 10 = 3 chevrons + 3 bars, 11-16 = 1..6 bars, 17-20 = 1..4 stars"
  - "While the Hangar is open, session.js activeMenu() returns it, so gamepad D-pad/A navigate the Hangar rather than the inert start menu; Start (Enter / gamepad Start) closes the Hangar before flying"
  - "Closing the Hangar returns focus to the element that opened it (the Hangar button), falling back to the covered menu's first button"
  - "A pasted-code edit drops any pending confirmation, so Replace can only apply the code that the confirmation names"

patterns-established:
  - "Pilot-screen code lives in src/ui, imports only src/career and other SP modules, builds no three.js object"

requirements-completed: [PROF-02, PROF-03]

coverage:
  - id: D1
    description: "Start-menu Hangar button, enabled once the world is ready, opens the Hangar on the Pilot tab with the rank insignia, full rank name, 'Rank r of 20' and an XP bar; Esc closes it, flushes the career and returns focus"
    requirement: PROF-03
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#careerRank"
        status: pass
    human_judgment: false
  - id: D2
    description: "A single-player sortie feeds the lifetime stats through the playerKill and gameOver hooks, and the Pilot tab lists them (XP, time flown, sorties, best score, missions, aces, kills by kind, deaths, K/D, MP matches, medals, favourite weapon, nemesis)"
    requirement: PROF-03
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#careerStats"
        status: pass
    human_judgment: false
  - id: D3
    description: "Export/import on the Pilot tab: the code with Copy; a tampered code shows 'damaged code' and changes nothing; a valid code asks for confirmation naming both ranks; Cancel changes nothing; Replace applies it and keeps the old pilot as the backup"
    requirement: PROF-02
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#careerExportUi"
        status: pass
    human_judgment: false
  - id: D4
    description: "Single-player stays bit-exact and never loads src/mp or src/net; multiplayer unaffected"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#aceTrace, spNoMp (full suite 44/44 PASS)"
        status: pass
      - kind: integration
        ref: "npm run test:mp and npm run test:mp-browser (44/44 PASS)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Clipboard copy, moving the career to a second browser, visual layout and fit on a phone in landscape"
    requirement: PROF-02
    human_judgment: true
    rationale: "Plan's human-check: clipboard, a second browser and visual fit cannot be judged headlessly (a 780x360 screenshot showed the dialog scrolling and readable)"

duration: 31 min
completed: 2026-10-04
---

# Phase 3 Plan 04: The Pilot screen Summary

**The start menu now has a Hangar button. It opens a modal Hangar on its Pilot tab, which shows a procedural canvas rank insignia next to the full rank name, the XP bar to the next rank, 13 lifetime stats and a career code export/import. An import only happens after a confirmation that names both ranks. The new playerKill and gameOver hooks feed the stats.**

## Performance

- **Duration:** about 31 min
- **Started:** 2026-10-04T09:44:33Z
- **Completed:** 2026-10-04T10:15:00Z
- **Tasks:** 3 (1 tracer, 2 auto)
- **Files modified:** 10 (3 created, 7 modified)

## Accomplishments

- `src/ui/insignia.js`: gold-on-dark badge drawn with canvas 2D. Chevrons and bars cover the enlisted ranks, sleeve bars the officers, stars the air officers. `insigniaCanvas` renders sharp on high-DPI screens and carries an aria-label.
- `src/ui/hangar.js`: the modal follows the rooms.js pattern (covered menus made inert and hidden, role=dialog, aria-modal, Esc or Done closes it, keydown does not propagate). It has a WAI-ARIA tab bar (arrow keys move between tabs). Opening it calls `requestPersist()` and closing it calls `flush()`.
- `src/ui/careerStats.js`: the rank header, a lifetime stats definition list and the export/import section. The rank and stats re-render on every career change while the tab is open.
- `src/combat/hits.js` runs `playerKill` (target, weapon, 'ace' | 'unit') after each rewarded kill is applied. `src/game/gameOver.js` runs `gameOver` ({ victory, aces }) after the high-score write. `hooks.js` documents playerKill, gameOver, cosmeticsChanged and matchPhase.
- `session.js`: dispatches the 'hangar' action and enables the button on worldReady. `startGame()` calls `requestPersist()` and closes an open Hangar. `activeMenu()` knows about the Hangar.
- Three new browser probes: careerRank, careerStats, careerExportUi.

## Task Commits

1. **Task 1 (tracer): Hangar button → Pilot tab with insignia, rank name, XP bar** - `5fdcaeb` (feat). The tracer gate re-ran its verify (careerRank, menus, spNoMp, startup) and it passed.
2. **Task 2: lifetime stats, playerKill and gameOver hooks** - `6f8646f` (feat)
3. **Task 3: export and import on the Pilot tab** - `97e6699` (feat)

## Files Created/Modified

- `src/ui/insignia.js`: procedural rank insignia (canvas only)
- `src/ui/hangar.js`: Hangar dialog and tab bar
- `src/ui/careerStats.js`: Pilot tab (rank header, stats, export/import)
- `src/game/hooks.js`: documents the four new hooks
- `src/combat/hits.js`: playerKill emitter
- `src/game/gameOver.js`: gameOver emitter
- `src/game/session.js`: Hangar dispatch, worldReady enable, requestPersist on Start, activeMenu
- `index.html`: Hangar button (disabled until worldReady)
- `style.css`: #hangar, tabs, rank header, stats grid, export/import, and a short-screen layout
- `tests/browser-probes.mjs`: careerRank, careerStats, careerExportUi

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Gamepad and Start while the Hangar is open**
- **Found during:** Task 1
- **Issue:** `activeMenu()` returned the inert start menu while the Hangar was open, so the gamepad D-pad and A could not reach the Hangar's buttons. Gamepad Start or Enter would start the flight with the Hangar still covering the screen.
- **Fix:** `activeMenu()` returns `#hangar` when it is open, and `startGame()` calls `closeHangar()` first.
- **Files modified:** src/game/session.js
- **Commit:** 5fdcaeb

**2. [Rule 1 - Bug prevention] The export textarea must survive a flush**
- **Found during:** Task 3
- **Issue:** `exportCareerCode()` flushes, and a flush triggers `onCareerChange`. A full re-render would have wiped the code that was just exported.
- **Fix:** Career-change updates re-render only the rank header and stats. The export/import section is built once per opening.
- **Files modified:** src/ui/careerStats.js
- **Commit:** 97e6699

Minor additions beyond the listed API: `closeHangar()`, `hangarOpen()`, `statRows(view)` and `insigniaParts(rank)`.

**Total deviations:** 2 auto-fixed (1 Rule 2, 1 Rule 1). **Impact:** none on scope. Single-player gameplay is unchanged (aceTrace exact).

## Issues Encountered

None. Results: lint clean, test:sim passed, test:browser 44/44 PASS (including aceTrace, spNoMp, careerSave, careerExport and the three new probes), test:mp passed, test:mp-browser 44/44 PASS.

## Known Stubs

None. The Plane tab is 03-06's scope. The `cosmeticsChanged` hook is documented here, but nothing emits it until 03-06, as the plan says.

## Threat Flags

None. T-03-02 (textContent only for career strings) and T-03-28 (applyImport only behind Replace in a confirmation that shows both ranks; Cancel tested) are mitigated as planned.

## Next Phase Readiness

- 03-05 can emit `playerKill` with kind 'bot' / 'pilot' or call `countKill` directly. The stats list already shows the bot and pilot counts and MP wins/losses/draws.
- 03-06 adds `{ id: 'plane', label: 'Plane', render }` to `TABS` in hangar.js and builds its three.js preview after worldReady (the Hangar button is enabled only then).

## Self-Check: PASSED
