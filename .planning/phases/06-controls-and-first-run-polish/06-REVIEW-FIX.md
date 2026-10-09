---
phase: 06-controls-and-first-run-polish
fixed_at: 2026-10-09T19:40:00+02:00
review_path: .planning/phases/06-controls-and-first-run-polish/06-REVIEW.md
iteration: 1
findings_in_scope: 10
fixed: 10
skipped: 0
status: all_fixed
---

# Phase 6: Code Review Fix Report

**Fixed at:** 2026-10-09
**Source review:** `.planning/phases/06-controls-and-first-run-polish/06-REVIEW.md`
**Owner decisions:** `06-REVIEW-DISPOSITION.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 10 (CR-01 fixed earlier, WR-01 to WR-05, WR-07, IN-01, IN-03; WR-06 accepted as is, IN-02 and IN-04 to IN-09 left open by the owner)
- Fixed: 10 (CR-01 by an earlier agent, 9 in this run)
- Skipped: 0 (WR-07 was first skipped, then fixed with a size cap once the owner chose from the options below)

Work was done on `master` in the main checkout (no worktree, as instructed). One local commit per finding; nothing was pushed.

## Fixed Issues

### CR-01: Multiplayer page handled network messages before its world existed

**Files modified:** `src/mp/index.js`, `tests/mp-browser.mjs`
**Commits:** `3314e00` (failing test `lateFramesJoinKeepsWorld`), `bc5569a` (fix), by an earlier agent
**Applied fix:** the connection opens on `worldReady`; the manifest is registered before the co-op replay.
**Checked by:** `lateFramesJoinKeepsWorld` (mp-browser), which holds a joining page's first four frames and asserts its map hash equals the room's.

### WR-01: Multiplayer navigation added history entries on top of the back guard

**Files modified:** `src/mp/index.js`, `src/mp/rooms.js`, `tests/mp-browser.mjs`
**Commit:** `7ce2978`
**Applied fix:** `rejoin()` and the room picker's join, single-player and create links now call `offBackGuard(() => location.replace(...))` instead of `location.assign`. `src/mp/index.js` still registers `onHook('worldReady', startNet)` and `startWorldManifest()` before `startCoop()` exactly as before; single-player still never loads `src/mp` or `src/net` (`spNoMp` passes).
**Checked by:** new mp-browser check `mpNavigationKeepsHistory`: from a guarded flight, a Hangar-style rejoin and then a room change from the pause menu's "Rooms" picker leave `history.length` unchanged and the guard entry gone. Without the fix the same check fails (length 3, then 4, 5 and 6).

### WR-02: One back press swallowed at a pause menu and at game over

**Files modified:** `src/ui/phoneGuard.js`, `src/game/session.js` (exports `leavingPage()`), `README.md`, `tests/browser-probes.mjs`
**Commit:** `da09a97`
**Applied fix:** when a back pops the guard entry while the session is not `playing` (an Esc / button / Start pause, game over, a stale entry at the start menu), the module steps back once more, so the first press leaves. Back during a flight still pauses. The step-off that `offBackGuard` itself causes is ignored through `leavingPage()`, so Restart, Replay and Main menu keep working. The module header and the README now say what happens.
**Checked by:** new probe `backLeaves` (Esc pause, pause button, game over: the first back leaves the page; fails without the fix); `backGuard` still passes (back while flying pauses, the next back leaves).

### WR-03: An idle pad could take the active slot

**Files modified:** `src/controls/padLayouts.js`, `tests/controls.mjs`
**Commit:** `9369689`
**Applied fix:** `pickActivePad` no longer compares quarter-rounded readings. Each slot keeps the place where every button and axis last counted, and an input counts as used only after it travels more than 0.2 from that place (the travel `padUsed` in `input.js` already uses). A pad's resting position at first sight is the baseline.
**Checked by:** `padPickActive` in `tests/controls.mjs` now has a resting stick that flickers across the 0.125 rounding boundary on 20 polls while slot 0 is held; slot 0 stays active, and a real move (0.62) still takes the slot. Fails with the old signature.

### WR-04: A keyboard with an empty `KeyboardEvent.code` could not fly

**Files modified:** `src/controls/keymap.js` (new `codeOf`), `src/input.js`, `src/ui/controlsSettings.js` (does not import `input.js`), `README.md`, `tests/controls.mjs`, `tests/browser-probes.mjs`
**Commit:** `8aa9608`
**Applied fix:** `codeOf(e)` returns `e.code`, or, when it is empty or `Unidentified`, the code the printed key stands for (letters, digits, Space, arrows, Shift, Control, Alt and the punctuation keys). `input.js` uses it in the keydown and keyup handlers, the game-over R / G keys, the debug keys and the pressed-key label; the Settings capture slot uses it too. A real code always wins (AZERTY is unchanged). Import order in `input.js` is untouched.
**Checked by:** Node test `keymapCodeOf` (covers every default key) and probe `emptyCodeKeys`, which dispatches key events with `code: ''` and sees every default flight key hold and release; the probe fails without the fix.

### WR-05: Reduced motion Off after a reduced load jumped every tube and heart

**Files modified:** `src/effects/effects.js`, `tests/browser-probes.mjs`
**Commit:** `5fecfe1`
**Applied fix:** while motion is reduced, each tube and heart is laid on its loop once, at the motion clock's time (a `WeakSet` remembers which), instead of being left at its home or origin, which is not a point of the loop. Tubes and hearts created later get the same single placement. The clock still stops while motion is reduced. Noted in the comment.
**Checked by:** `reducedMotionOs` now measures the first step after Off on a page that loaded reduced: tube, tube orb and heart all move less than 1 m (0.09 m, 0.07 m, 0.10 m) where, without the fix, the tube jumped 42.0 m, the orb 25.6 m and the heart 3.2 m. The same probe's "held at the start" expectation became "held at the loop's time-0 place". `reducedMotion` still passes. The golden `aceTrace` matches (no change to aces).
**Player-visible:** a player who loads with reduced motion on (or a system that asks for it) now sees the tubes hold the place they would have at the start of a normal flight, up to 42 m from where they used to sit; nothing else changes.

### IN-01: Three fixed key names ignored rebinding

**Files modified:** `src/entities/rival.js`, `src/game/gameOver.js`, `src/controls/prompts.js`, `src/ui/promptHints.js`, new `src/controls/layoutLabel.js`, `index.html` (preload list regenerated with `npm run preload`), `tests/controls.mjs`, `tests/browser-probes.mjs`
**Commit:** `c407d47`
**Applied fix:** the Ace Hunt notification names `Shift+<key bound to Spawn an ace>` (no key named when unbound). The game-over hint lists the first key bound to pitch up / down and roll left / right (`W S A D orbit the camera` for a WASD pilot) and prints the fixed R and G as the player's keyboard prints them; it is set with `textContent`. The start hint's fixed R goes through `menuHint(..., ctx)` with the keyboard layout map. `layoutLabel.js` holds the single `navigator.keyboard.getLayoutMap()` lookup (Chrome and Edge; other browsers use the built-in table).
**Checked by:** probe `keyNamesFollowBindings` (default text, rebound keys, unbound key, mocked layout map for R and G) and `menuHint` cases in `tests/controls.mjs`; the probe fails without the change.

### IN-03: Gamepad Start with a saved Tilt preset asked for motion access outside a gesture

**Files modified:** `src/game/session.js`, `tests/browser-probes.mjs`
**Commit:** `294f316`
**Applied fix:** `startGame()` asks for motion access only when `navigator.userActivation.isActive` (assumed true where the browser has no such API). A pad's Start press asks nothing: the Arcade stick flies, "Tap Start or LEVEL to turn tilt on" stands, and the tap on LEVEL asks inside a gesture as before.
**Checked by:** new probe `padStartTilt`, with a `requestPermission` stand-in that answers like iOS (granted inside a gesture, denied outside): the pad Start path makes no ask and shows no "motion access" notice; LEVEL then asks inside a tap and tilt turns on. Without the fix the probe sees one ask outside a gesture and the denied notice. `phoneMotion` and `phoneChooser` (taps) still pass.

## Fixed in a second pass

### WR-07: Weapon row crossed the objective line, the Ace Hunt panel and the first-flight hint above button size 1.0

**Files modified:** `src/controls/assist.js` (new `fitTouchSize`), `src/ui/touch.js`, `src/ui/firstFlightHint.js`, `index.html` (preload list regenerated), `tests/controls.mjs`, `tests/browser-probes.mjs`
**Commit:** `937740a`
**What happened first:** wrapping the row alone was tried on paper and in a search of the screen and cannot fit 667 x 375 at size 1.5 (below). I reported it with three options; the owner answered "do recommended", and I took that to mean option 1, the cap (the only option I had said works on the smallest phones). That reverses the earlier "do not cap the button size", so it is the owner's to confirm. Nothing else was moved.
**Applied fix:** a size above 1.0 is drawn at `min(chosen, (height - 146) / 214, (width - 248) / 408)`, never below 1.0, from the window's inner size: 1.14 on 844 x 390, 1.02 on 667 x 375, the full size on tablets and any roomy screen. The chosen size is still stored and shown on the slider; Settings → Touch controls adds a line ("Button size 1.5 is drawn at 1.14 on this screen") when the two differ. The wheels' reach and the first-flight hint's room follow the drawn size, and a turned or resized screen re-fits it without letting go of the stick. Panels were not moved.
**Checked by:** probe `touchOverlap` (new): fresh phone context per screen (844 x 390 and 667 x 375), sizes 1.0 / 1.25 / 1.5, all four presets, with the objective line, Ace Hunt panel and first-flight hint showing; asserts zero overlap of any weapon button with them, the pause row, the wheels and BOOST and with each other, every button whole on screen and at least 36 px, the drawn size, and the Settings note. It fails without the change (31 failed checks across the 24 combinations) and passes with it. Node test `touchSizeFits`; `touchTuning` now expects the wheel at 171 px (1.14) for a stored 1.5 on 844 x 390.
**Player-visible:** on a phone the button size slider still goes to 1.5, but above about 1.14 (844 x 390) or 1.02 (667 x 375) the buttons stop growing, and Settings says so. Roomy screens are unaffected.

**Measured before (probe `touchOverlap`, a fresh phone context per screen, in flight, the three panels showing, overlap width x height in px; "clear" means none against the objective line, Ace Hunt panel, first-flight hint, pause row, wheels and BOOST). It reproduces the 06-09 table and extends it to every preset:**

| Screen | Size | Arcade / Tilt / Pro | Hybrid |
|--------|------|---------------------|--------|
| 844 x 390 | 1.0 | clear | clear |
| 844 x 390 | 1.25 | NAP 63x17, LASER 73x17 (Ace Hunt) | clear |
| 844 x 390 | 1.5 | MSL 75x25, FLR 21x25 (objective); MSL 8x39 (hint); NAP 51x59, LASER 87x59 (Ace Hunt) | MSL 8x75 (hint); NAP 51x10, LASER 87x10 (Ace Hunt) |
| 667 x 375 | 1.0 | clear | clear |
| 667 x 375 | 1.25 | MSL 63x2, FLR 60x2 (objective); MSL 63x54, FLR 13x54 (hint); NAP 63x32, LASER 73x32 (Ace Hunt); Tilt / Pro also GUN 38x7..50 (hint) | MSL 63x63, FLR 13x63 (hint) |
| 667 x 375 | 1.5 | MSL 59x25, FLR 75x25, BOMB 29x25 (objective); GUN 132x14..72, MSL 50x39, FLR 75x39, BOMB 19x39 (hint); NAP 51x59, LASER 87x59 (Ace Hunt); Arcade / Pro also MSL 19x7 (left stick), Pro BOMB 49x7, NAP 75x7, LASER 87x7 (right wheel) | GUN 75x29, MSL 50x73, FLR 75x73, BOMB 19x73 (hint); NAP 51x25, LASER 87x25 (Ace Hunt) |

**After:** zero overlap in all 24 combinations; the weapon row's top is at y 126 to 137 on the tight cases (Ace Hunt panel ends at y 119).

**Why wrapping alone does not settle it.** The Ace Hunt panel (y 60 to 119, right edge) and the objective line (y 64 to 89, centre) stay where they are, so the weapons must sit below y 123 at the right, and must not sit on BOOST, the stick or GUN. At 667 x 375 and size 1.5, left to right along the bottom: left stick 225 px (x 20 to 245), GUN 132 px (x 278 to 410), BOOST 195 px (x 437 to 632). There is 33 px between the stick and GUN and 27 px between GUN and BOOST, and only 27 px of height (y 123 to 150) between the Ace Hunt panel and the top of BOOST. Five weapon buttons of 75 px (LASER 87 px) fit nowhere: even two columns beside GUN need 20 + 225 + 8 + 132 + 8 + 75 + 8 + 195 + 35 = 706 px of the 667 available. I also searched the screen for a placement of the five buttons with GUN, BOOST and the stick fixed and the three panels fixed: none exists at 667 x 375 / 1.5 (Arcade or Tilt, where the search ran out of room); at 667 x 375 / 1.25 and 844 x 390 / 1.5 the search finds only buttons scattered across the middle of the screen, not a row or a block a thumb could use, and the first-flight hint would have to move in every case. So the zero-overlap probe the decision asks for cannot pass on 667 x 375 / 1.5 without moving GUN or BOOST, shrinking the buttons, or moving the hint, and the decision rules out capping the size and moving the panels but does not say which of those to take.

## Verification (final tree, main checkout, no worktree)

All gates ran in the main checkout on `master`, with `BROWSER_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"`, one suite at a time. All gates were run again after the WR-07 cap, with the results below; the first set (before WR-07: sim 80, mp 219, browser 77, mp-browser 56, all passing, CPU 4 % and 7 %) is superseded.

| Gate | Result | CPU load just before |
|------|--------|----------------------|
| `npm run lint` | clean | |
| `npm run check` | 136 modules, 0 problems; preload list 113 modules, 0 problems | |
| `npm run test:sim` | 81 PASS, 0 FAIL | |
| `npm run test:mp` | 219 PASS, 0 FAIL | |
| `npm run test:browser` (full) | 78 PASS, 0 FAIL (includes `touchOverlap`, `aceTrace`, `spNoMp`, `preloadList`, `backGuard`, `reducedMotion`, `reducedMotionOs` and the four new probes `backLeaves`, `emptyCodeKeys`, `keyNamesFollowBindings`, `padStartTilt`) | 26 % (another application's tool was also running) |
| `npm run test:mp-browser` (full) | run 1: 55 PASS, 1 FAIL (`mpNemesis`, a bot-timing check unrelated to these changes); run 2 (rerun, CPU 4 %): 56 PASS, 0 FAIL, "all passed" (the earlier 55 incl. `lateFramesJoinKeepsWorld`, plus `mpNavigationKeepsHistory`) | run 1: 10 %, run 2: 4 % |

`tests/fixtures/ace-trace.json` was not touched; seeded maps are unchanged.

---

_Fixed: 2026-10-09_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
