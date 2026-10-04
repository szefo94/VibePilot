---
phase: 03-pilot-career-and-match-loop
plan: 06
subsystem: ui
tags: [hangar, cosmetics, paint, decals, trails, three.js, webgl, career, seeded-map]
status: complete

requires:
  - phase: 03-01
    provides: "COSMETICS / DEFAULT_COSMETICS / cleanCosmetics / RANKS (catalog.js); careerView, careerRank, setCosmetics, flush (career.js)"
  - phase: 03-04
    provides: "Hangar dialog with a TABS array and the Pilot tab; Hangar button enabled at worldReady; cosmeticsChanged hook documented"
provides:
  - "src/entities/models.js playerPlaneGeos(palette) → { fuselage, wingL, wingR, tail }, cached per palette (factory palette returns the default geometries)"
  - "src/player/paint.js — paintGeos(id), decalMesh(id, material?), bandMesh(color), paintMaterial(), buildPaintedPlane(pilot, { band }), applyOwnCosmetics() (worldReady + 1 frame)"
  - "src/player/wingTrails.js setTrailColor(rgb | null)"
  - "src/ui/hangar.js Plane tab (default): rotating preview on its own renderer, Paint/Decal/Title/Trail pickers with rank locks, name-tag sample, None/Red/Blue team-band preview; runs cosmeticsChanged; _hangarDebug()"
  - "browser probes hangar and cosmeticsKeepMap"
affects: [03-10 remote planes (buildPaintedPlane, bandMesh, cosmeticsChanged rejoin), 03-07 medals, any later Hangar tab]

actuals:
  tokens: 10800
  tasks: 3
  commits: 3
plan_head_before: 011a2a959ff879e8e2873ca78e1ad72f62b95526
plan_head_after: b1c11c15ade4fd70e1eee4b68157e3a680595fcd

tech-stack:
  added: []
  patterns:
    - "Cosmetic three.js objects are built lazily after worldReady and cached (markShared); the default look builds nothing"
    - "A second short-lived WebGLRenderer for UI previews: created when its tab opens, dispose() + forceContextLoss() when it closes"
    - "Hangar tabs may define leave(); each tab renders into a fresh host element so a tab's career-change listener never writes into another tab"
    - "Flat decals: 2-D shapes baked per side, layers a hair apart by an explicit depth so stacked layers never z-fight"

key-files:
  created:
    - src/player/paint.js
  modified:
    - src/entities/models.js
    - src/player/wingTrails.js
    - src/ui/hangar.js
    - style.css
    - tests/browser-probes.mjs

key-decisions:
  - "The Hangar opens on the Plane tab; the Pilot-tab probes now select the Pilot tab explicitly"
  - "Both ways of closing the Hangar (Done and Esc) keep the chosen look; the look is saved only if the player picked something and it differs from the career's"
  - "The own plane's decal uses the plane's material, so it blinks with the plane when hit"
  - "Re-applying the look changes the trail visibility only when the trail choice changed, so the N toggle stands otherwise"
  - "On short landscape screens the preview stays beside the pickers and shrinks to 220 px; it stacks only below 560 px wide"
  - "cosmeticsKeepMap runs without autostart so no unit moves between worldReady and the fingerprint"

patterns-established:
  - "UI previews that need WebGL own their renderer and release its context on close (T-03-11)"
  - "Team colours in single-player code are literal copies of protocol.js TEAMS with a comment, never an import of src/net"

requirements-completed: [PROF-04]

coverage:
  - id: D1
    description: "Plane tab: 8 paints (7 locked for a new pilot, each showing '🔒 Rank N — <rank name>'), all unlocked at rank 20; pick, Done, the career stores it, the own plane wears it, a reload keeps it"
    requirement: PROF-04
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#hangar"
        status: pass
    human_judgment: false
  - id: D2
    description: "Decal, title and trail pickers with the same locks and Done flow; the decal sits on the own plane, the trail shows in its colour, cosmeticsChanged runs with the saved look; every decal is under 200 triangles"
    requirement: PROF-04
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#hangar"
        status: pass
    human_judgment: false
  - id: D3
    description: "The preview renderer is disposed and its WebGL context lost when the Hangar closes (no canvas left behind)"
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#hangar (_hangarDebug().contextLost === true)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A pilot's look never moves the seeded map and changes no gameplay number (unit layout, counts, max HP, damage multiplier, ammo and collision boxes equal with an empty career and a rank-20 Gold Leaf career); single-player stays bit-exact"
    requirement: PROF-04
    verification:
      - kind: e2e
        ref: "tests/browser-probes.mjs#cosmeticsKeepMap (mutation-checked), #aceTrace, #spNoMp (full suite 46/46 PASS)"
        status: pass
      - kind: integration
        ref: "npm run test:mp and npm run test:mp-browser (44/44 PASS)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Art and layout: each paint reads as a distinct flat-shaded scheme, decals sit on the fin (shark mouth on the nose) without z-fighting, the band reads as Red or Blue, the trail colour shows and N still toggles it, the tab fits a phone in landscape"
    requirement: PROF-04
    human_judgment: true
    rationale: "Plan's human-check: art quality, readability and layout cannot be judged by a probe (headless screenshots at 1280x800 and 780x360 looked right and fit without scrolling)"

duration: 30 min
completed: 2026-10-04
---

# Phase 3 Plan 06: The Hangar — paints, decals, titles and trails Summary

**The Hangar now opens on a Plane tab. It shows a rotating preview on its own short-lived WebGL renderer and pickers for 8 paints (baked palette variants of the same airframe), 6 fin decals, 5 titles and 5 trail colours. Locked items show the rank they need. There is also a Red/Blue team-band preview. The chosen look is saved to the career and worn by the player's own plane. Everything is built after worldReady, so the seeded map and the golden ace trace do not change.**

## Performance

- **Duration:** about 30 min
- **Started:** 2026-10-04T10:52:24Z
- **Completed:** 2026-10-04T11:22:05Z
- **Tasks:** 3 (1 tracer, 2 auto)
- **Files modified:** 6 (1 created, 5 modified)

## Accomplishments

- `models.js`: the player's part lists are now functions of a palette `[body, trim, accent, dark]`. The factory geometries are built at the same moments, in the same order and in the same number as before. Checked with a module-evaluation-order diff: the only change is the new paint.js. `playerPlaneGeos(palette)` builds and caches painted airframes. They have the same shapes, so `planePartLocalBoxes` stay valid.
- `paint.js`: `paintGeos` and `applyOwnCosmetics` (geometry swap, decal child, trail), plus six flat baked decals. Five go on both sides of the fin. The shark mouth goes on both sides of the nose, with teeth and an eye. Each decal is 44 to 136 triangles. Also `bandMesh(color)`: white stripes around both wing tips and the fin top, with one kit material per colour. And `buildPaintedPlane(pilot, { band })` for the preview and for 03-10.
- `wingTrails.js`: `setTrailColor(rgb | null)` swaps the ramp's base colour and keeps the same falloff.
- `hangar.js`: a Plane tab with the preview, four picker rows (aria-pressed, locked buttons disabled), a sample name tag showing the title, and a None/Red/Blue team-colours toggle. Closing it saves a changed look (setCosmetics → flush → applyOwnCosmetics → `cosmeticsChanged`) and releases the preview's WebGL context.
- Probes: `hangar` (locks, unlock at rank 20, all four kinds, the hook, the own plane, context loss, reload, decal triangle budget) and `cosmeticsKeepMap` (same map and stats with and without cosmetics). A mutation check showed the probe fails if the plane is dressed at module load.

## Task Commits

1. **Task 1 (tracer): pick a paint in the Hangar, fly it** - `63cec0b` (feat). Tracer gate: verify re-ran (hangar, aceTrace, sharedGeometry, startup, plus the three Pilot-tab probes) and passed.
2. **Task 2: decals, titles, trail colours, team-band preview** - `f97e0a8` (feat)
3. **Task 3: cosmeticsKeepMap proof** - `b1c11c1` (test)

## Files Created/Modified

- `src/player/paint.js` (new): paints, decals, band, painted-plane builder, own-plane dressing
- `src/entities/models.js`: palette part lists, `playerPlaneGeos`
- `src/player/wingTrails.js`: `setTrailColor`
- `src/ui/hangar.js`: Plane tab, preview renderer, pickers, band toggle, name tag, `_hangarDebug`, a tab `leave()` hook and a fresh host per tab
- `style.css`: Plane tab layout, items, locks, swatches, tag, band toggle, short-screen tightening
- `tests/browser-probes.mjs`: `hangar` and `cosmeticsKeepMap`. careerRank, careerStats and careerExportUi now open the Pilot tab.

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The Pilot tab's career listener would write into the Plane tab**
- **Found during:** Task 1
- **Issue:** careerStats.js re-renders its `mounted` element on every career change as long as it is connected. Every tab rendered into the same panel. After the Pilot tab had been shown, saving a look from the Plane tab would therefore call `renderRank(null)` and throw.
- **Fix:** `select()` gives each tab a fresh host element, so the old host is disconnected.
- **Files modified:** src/ui/hangar.js
- **Commit:** 63cec0b

**2. [Rule 2 - Missing critical] An untouched draft must not overwrite an import**
- **Found during:** Task 1
- **Issue:** A draft taken when the Hangar opened would overwrite the cosmetics of a pilot imported on the Pilot tab when the Hangar closed.
- **Fix:** The draft is saved only after the player has picked something (`dirty`), and only if it differs from the career's look. It is re-read from the career on each Plane-tab render until then.
- **Files modified:** src/ui/hangar.js
- **Commit:** 63cec0b

**3. [Rule 3 - Blocking] Existing Pilot-tab probes assumed the Pilot tab was the default**
- **Found during:** Task 1
- **Issue:** The plan makes Plane the default tab, which broke careerRank, careerStats and careerExportUi.
- **Fix:** Those probes now click or open the Pilot tab. careerRank also checks that the first tab is Plane.
- **Files modified:** tests/browser-probes.mjs
- **Commit:** 63cec0b

**4. [Rule 1 - Bug] cosmeticsKeepMap query**
- **Found during:** Task 3
- **Issue:** With `&autostart` (as planned), units move between worldReady and the fingerprint, so two loads cannot be compared exactly.
- **Fix:** The probe uses `?seed=4242`. The world waits for Start, so nothing moves. It still checks after worldReady plus two frames, once the paint has been applied.
- **Files modified:** tests/browser-probes.mjs
- **Commit:** b1c11c1

**5. Layout on a phone in landscape (judgment call)**
- The plan says "stacked on a phone in landscape with the preview shrinking". Stacking on a 360-px-tall screen pushed Done off-screen. So on short screens the preview stays beside the pickers and shrinks to 220 px, and it stacks only below 560 px wide. A 780×360 screenshot fits without scrolling.

**Total deviations:** 4 auto-fixed (2 Rule 1, 1 Rule 2, 1 Rule 3) plus 1 layout judgment. **Impact:** none on scope. Single-player is bit-exact (aceTrace) and multiplayer is unaffected.

## Issues Encountered

None. Final runs: lint clean, test:sim passed, test:browser 46/46 PASS (including aceTrace, spNoMp, sharedGeometry, careerSave, careerExport, careerRank, careerStats, careerExportUi, hangar and cosmeticsKeepMap), test:mp passed, test:mp-browser 44/44 PASS.

## Known Stubs

None. `buildPaintedPlane`, `bandMesh` and the `cosmeticsChanged` hook have no multiplayer consumer yet. That is by design: plan 03-10 adds it.

## Threat Flags

None. T-03-10 (the stored look is cleaned with cleanCosmetics at load, at setCosmetics and again at Done, and paint.js only looks up catalog ids), T-03-11 (dispose plus forceContextLoss, asserted by the probe) and T-03-12 (built lazily after worldReady plus one frame, the default look builds nothing, cosmeticsKeepMap and aceTrace pass) are mitigated as planned. No packages were added (T-03-SC).

## User Setup Required

None.

## Next Phase Readiness

- 03-10 can build remote planes with `buildPaintedPlane(peer.pilot, { band: colorOf('t0'|'t1') })` and listen for `cosmeticsChanged` to rejoin. The title text is in `COSMETICS.title[].text`.
- Human check pending (plan Task 2): the art, decal placement, band readability and the trail colour with the N toggle.

## Self-Check: PASSED
