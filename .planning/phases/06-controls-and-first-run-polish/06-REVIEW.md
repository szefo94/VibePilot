---
phase: 06-controls-and-first-run-polish
reviewed: 2026-10-09T13:33:25Z
depth: standard
files_reviewed: 44
files_reviewed_list:
  - index.html
  - package.json
  - scripts/preload-list.mjs
  - src/audio.js
  - src/career/career.js
  - src/career/save.js
  - src/controls/assist.js
  - src/controls/controls.js
  - src/controls/inputMode.js
  - src/controls/keymap.js
  - src/controls/padFamily.js
  - src/controls/padLayouts.js
  - src/controls/prompts.js
  - src/controls/schema.js
  - src/core/settings.js
  - src/effects/effects.js
  - src/game/session.js
  - src/input.js
  - src/main.js
  - src/player/camera.js
  - src/player/flight.js
  - src/ui/controlsSettings.js
  - src/ui/firstFlightHint.js
  - src/ui/mapPicker.js
  - src/ui/minimap.js
  - src/ui/motion.js
  - src/ui/phoneGuard.js
  - src/ui/presetChooser.js
  - src/ui/promptHints.js
  - src/ui/touch.js
  - style.css
  - tests/browser-probes.mjs
  - tests/career.mjs
  - tests/controls.mjs
  - tests/mp-browser.mjs
  - tests/startup-bench.mjs
  - src/mp/index.js
  - src/mp/bots.js
  - src/mp/coop.js
  - src/mp/remoteFx.js
  - src/mp/rooms.js
  - src/mp/worldManifest.js
  - src/game/gameOver.js
  - src/entities/rival.js
findings:
  critical: 1
  warning: 7
  info: 9
  total: 17
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-10-09T13:33:25Z
**Depth:** standard
**Files Reviewed:** 44
**Status:** issues_found

## Summary

I reviewed the diff `86b88f6..HEAD` for the 36 source, test and script files the phase changed (`86b88f6` is the parent of the first `(06-01)` commit, so the base is right), and read eight files outside the diff that the must-examine list points at: `src/mp/index.js`, `bots.js`, `coop.js`, `remoteFx.js`, `rooms.js`, `worldManifest.js`, `src/game/gameOver.js` and `src/entities/rival.js`. `npm run lint`, `node scripts/preload-list.mjs --check` and `node tests/controls.mjs` were run and pass. No browser suite was started.

Focus: everything reachable from an imported career code, stored settings, URL parameters or network messages; the new input paths (bindings, gamepad layouts, menus by pad, the Enter/Esc echo guard); the history guard; reduced motion's effect on the simulation; the start-up tooling; and the seventeen points raised during execution.

Several areas checked out:

- **Imported career data.** `cleanControls` walks fixed lists only (`schema.js:91-98`): presets, families, layouts and actions come from frozen enums, numbers are clamped, booleans must be booleans, key codes must match `^[A-Za-z0-9]{1,24}$` and are read to at most 8 entries / kept to 2. Prototype keys cannot reach the record (`own()` uses `Object.hasOwn`; `decodeCode`'s reviver rejects them outright). Every label made from a code goes through `codeLabel` and `textContent`; the pad's name is cut to 60 characters and set as text; nothing from the save becomes an element, an id, an attribute selector or a CSS value other than the clamped `--tc-scale` / `--tc-opacity`.
- **Settings.** `accepts()` uses `Object.hasOwn(DEFAULTS, key)` before the `in ENUMS` / `in VALID` checks, so `toString` and friends are refused; `hintsSeen`, `promptStyle`, `reducedMotion`, `cameraView` and `radarRange` are validated at load and in both writers; a non-object stored value (`[]`, `5`, `"x"`) loads as defaults. `padInvertSeeded` is set in memory only for a profile with nothing stored, so the seeding never writes at load for a new player.
- **Reserved keys.** `codeMap` drops `Escape`, `Enter`, `NumpadEnter` and `Tab` whatever a stored list says, and Escape / Enter / Space-on-menus are decided by `e.key` before the bindings are consulted (`input.js:158-172`), so no import can take the menus away. The one-press-one-action guard only ever swallows real `Enter` / `Escape` within 150 ms of a pad action and never touches a flight key.
- **Motion permission.** `askMotion()` reaches `DeviceMotionEvent.requestPermission` synchronously from every tap that needs it (chooser card, Start click, pause switch, LEVEL, Pro TILT, the Settings select); the insecure-context and no-sensor fallbacks are computed at load without asking; the 3 s silence fallback returns the stick when a browser delivers null readings.
- **Start-up.** `scripts/preload-list.mjs` follows static `import` / `export … from` only, so a dynamic `import()` is never walked; `--write` refuses and `--check` fails on any `src/mp` or `src/net` entry; the Controls rows are built on first show of Settings and the pad reported before that is kept.
- **Safe areas.** Every edge element uses `max(<offset>, env(safe-area-inset-*))`, stacked elements add their distance to that, and `viewport-fit=cover` is declared.

**One defect must be fixed before the multiplayer side ships again, and it predates this phase:** a multiplayer page handles WELCOME / SNAP / FIRE before its world is built, so its seeded world and its unit numbering diverge from the room's (CR-01). Phase 6 neither caused nor fixed it; its executor reproduced it on 5 of 27 normal joins.

The warnings are: multiplayer navigation still piles up history entries from a guarded flight; one back press is swallowed at an Esc-opened pause menu and at game over, against the module's own contract; an idle pad with a stick resting near a quarter of its travel can take the flight input away from the pad in hand; a keyboard that reports an empty `code` cannot fly; switching Reduced motion Off after a page loaded with it on jumps every tube and heart onto its loop in one frame; the "faster start-up" gate proves less than POL-02 says; and the phone layout overlaps at button sizes above 1.0.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A multiplayer page handles network messages before its world exists, so its map and unit ids diverge from the room's (must-examine 1 — confirmed; predates Phase 6)

**File:** `src/mp/index.js:254` (`startNet()` at module evaluation), `src/main.js:48` and `src/main.js:56-64` (world built two animation frames later), `src/mp/bots.js:193-202` (`botFor` → `createRivalVisual`, `buildLabel`, `scene.add`), `src/mp/bots.js:265-284` (`onSnapBots` → `botFor`, `onSnapMissiles`, `drawDrops`), `src/mp/bots.js:310` (`missileModel`), `src/mp/remoteFx.js:58-91` (`onRemoteFire` builds meshes and draws `Math.random`), `src/mp/index.js:60-61` (`startCoop()` registered before `startWorldManifest()`), `src/mp/coop.js:71-76` (worldReady: numbers `g<i>`, then replays queued damage), `src/entities/groundUnits.js:96` (`killGroundUnit` splices `groundUnits`), `src/mp/worldManifest.js:40-45` (numbers `g<i>` over the list as it is then)
**Verdict:** confirmed by reading, both mechanisms. All of this code was last changed in Phases 1–3 (`git log -1` on each file: `cffdc29`, `d0e7574`, `246687a`, `b94fbcf`, `c2fa303`); nothing in the Phase 6 diff touches `src/mp` or `src/net`, so the race predates the phase. The phase's own fingerprint check (12 single-player loads, one fingerprint) shows the phase did not add draws before the world in single-player; whether the preload list changes the race's odds in multiplayer is not shown either way (1 of 13 against 4 of 14 is too small a sample).
**Issue:**
- **(A) Random draws before `createAllUnits`.** `startNet()` runs while `src/mp/index.js` is evaluated, which `main.js` awaits before its own body; the world is built two `requestAnimationFrame`s later. The WebSocket's first messages are delivered whenever the event loop gets to them. `onSnapBots` (every SNAP) calls `botFor`, which calls `createRivalVisual` and `buildLabel` and adds them to the scene; `onSnapMissiles` builds `missileModel`; `onBots` and `BOT_FIRE` do the same for the host's aces; `onRemoteFire` (FIRE, and `drawDrops` from SNAP) builds meshes and calls `Math.random` directly. Every three.js object draws `Math.random` for its uuid. With `?seed=`, those draws shift the seeded stream, so `createAllUnits` builds a different world. Only `remotePlanes.js:252` has a worldReady gate; the bots and the remote effects have none.
- **(B) The manifest of a shortened unit list.** `startCoop()` registers its worldReady listener before `startWorldManifest()` does, so it runs first (`hooks.js:25-26` keeps registration order). Inside it, after numbering `g<i>`, it replays the damage queued from a WELCOME that arrived early; `setHp` / `apply` can reach `killGroundUnit`, which removes the unit from `groundUnits`. The next listener, `worldManifest.js`, then numbers `g<i>` over the shortened list and hashes it. The hash differs from the room's, the server answers WORLD_BAD, and from then on the client's `g<i>` ids no longer match the server's table — co-op damage lands on the wrong units for that player.

Either way the player is told "Your map differs from the room's — reload the page", the server counts a mismatch, the server's bots fly the wrong terrain for that client, and co-op hits desync. The executor measured 7 of 7 joins with the first frames held 600 ms and 5 of 27 normal joins on a loaded machine; it matches the `tdmPeerCosmetics` failure seen in 06-07 (`aWorld false, mismatches 1`). Phones and the Pi-hosted room on a busy evening are exactly the slow-first-frame case.
**Fix:** start the connection when the world exists — one line, and it closes the whole class (every present and future handler that builds a three.js object or touches the world):
```js
// src/mp/index.js:254
if (needsRoomPick()) { net.status = 'picking'; renderChip(); openRoomPicker(); }
else onHook('worldReady', startNet); // the world is built first: no handler can draw a uuid or kill a unit before createAllUnits
```
and, as a belt and braces that costs nothing, register the manifest before the co-op replay:
```js
// src/mp/index.js:60-61
startWorldManifest(); // numbers and hashes the world as built
if (enemies) startCoop(); // its replay may remove units — after the manifest
```
Risks of this choice: a join is delayed by one world build (about 0.5–1 s on a desktop, more on a phone); a page that must reload onto the room's seed (`net.js:103-108`) now builds one world it throws away first; `net.status` stays at its initial value instead of `'connecting'` until worldReady, so the chip's "connecting…" line shows a little longer. None of these change game state.
The alternative — gate every handler (`onSnapBots`, `onBots`, `BOT_FIRE`, `BOT_DOWN`, `onRemoteFire`, `drawDrops`, `onSnapMissiles`) on a worldReady flag as `remotePlanes.js` does, and reorder the two `start*` calls — keeps the early join but needs seven sites today and one more for every future handler; a missed site brings the race back silently. SNAPs dropped before the world are harmless (the next one re-creates the bot). I recommend the first fix; if the join delay matters, do both and keep the gates as defence in depth. Whichever is chosen, add a check to `tests/mp-browser.mjs` that holds a joining page's first frames (the scratch script already exists) and asserts `worldManifestState().ok`.

## Warnings

### WR-01: Multiplayer navigation adds history entries on top of the back guard, so a phone player who rejoins or picks a room gets the trail the phase removed (must-examine 2 — confirmed)

**File:** `src/mp/index.js:226-230` (`rejoin`: `location.assign`, with `autostart` when flying), `src/mp/rooms.js:161`, `src/mp/rooms.js:189`, `src/mp/rooms.js:198` (join a room, single-player link, create a room: `location.assign`); contrast `src/game/session.js:137-153` (`offBackGuard`) and `src/ui/mapPicker.js:27`
**Issue:** While flying, `phoneGuard.js` keeps a `vpFlight` entry on top of the page's own. `rejoin()` runs from the Hangar's `cosmeticsChanged` hook and from "Callsign" — both reachable from the pause menu, i.e. with the guard entry current — and `location.assign`s a new page with `?autostart`. The old game page and its guard entry stay in history; a back-swipe on the new page lands on the old sortie, which reloads with `?autostart` straight into a flight, and a second swipe lands on its own entry. Every rename or paint change adds one such page. The room picker's join, create and "single-player" links do the same from the pause menu's "Rooms". Single-player went through `offBackGuard(() => location.replace(...))` for exactly this reason (06-03 deviation 1); multiplayer was outside that plan's files and was left on the old call.
**Fix:**
```js
// src/mp/index.js
import { offBackGuard, setMainMenuAction } from '../game/session.js';
const rejoin = (name = net.name) => {
    const u = new URL(location.href); u.searchParams.set('name', name);
    if (!state.awaitingStart) u.searchParams.set('autostart', '');
    offBackGuard(() => location.replace(u.href));
};
// src/mp/rooms.js — the three location.assign calls:
import { offBackGuard } from '../game/session.js';
b.addEventListener('click', () => offBackGuard(() => location.replace(roomUrl(r.mode, r.room))));
```
`session.js` imports nothing from `src/mp`, so no cycle. Add a `backGuard`-style step to `tests/mp-browser.mjs` (history.length before and after a rename) so it cannot regress.

### WR-02: One back press is swallowed at a pause menu opened with Esc / the pause button and at game over, against the module's own contract (must-examine 3 — confirmed)

**File:** `src/ui/phoneGuard.js:7` ("Going back from the pause menu leaves"), `src/ui/phoneGuard.js:45-50` (popstate), `src/ui/phoneGuard.js:34-43` (`arm` only while `playing`)
**Issue:** The guard entry is pushed at the first input of a flight and only popped by a back. When the player pauses with Esc, the ⏸ button or Start, or crashes, the guard entry is still current. The first back then pops it; `popstate` sees `wasArmed && !armed` but the phase is `'paused'` / `'game over'`, so nothing happens on screen: the player presses back and the page does not react. The second back leaves. 06-03 recorded this as a deliberate "absorbed" press, but the header comment and the README say back from pause leaves, and the `backGuard` probe tests only the back-while-flying path. On a phone that is one unexplained dead swipe per pause and per crash. If it is wanted as protection against a stray edge swipe, the contract should say so; if not, it is a defect.
**Fix:** drop the guard entry when the flight stops, so that back from pause or game over leaves at once and the next Resume / respawn re-arms it:
```js
// src/ui/phoneGuard.js — after the popstate listener
import { onHook } from '../game/hooks.js';
function disarmIfIdle() {
    if (!armed || sessionPhase() === 'playing' || !onGuardEntry()) return;
    leaving = true;             // the popstate this causes is ours: do not pause
    history.back();             // pops the guard entry; popstate sets armed = false
}
// call it from session.js's refresh() through a hook (e.g. runHooks('sessionPhase', phase)) when the phase leaves 'playing'
```
and in the popstate listener skip `setPaused` while `leaving` is set, then clear it. Alternatively keep the absorbed press and write it into the header, the README and the `backGuard` probe (`guarded → pause → back → still here → back → left`).

### WR-03: `pickActivePad` lets a pad nobody holds take the flight input: a stick resting near a quarter of its travel flips its rounded reading every poll (must-examine 4 — confirmed)

**File:** `src/controls/padLayouts.js:88-94` (`signature`: `Math.round(axis * 4)`), `src/controls/padLayouts.js:116-118` (any change of the signature makes that slot active), `src/input.js:292-309` (the active pad's axes are the only ones read)
**Issue:** The signature rounds every axis to quarters. A stick that rests at 0.12–0.13 (worn sticks and some wireless pads sit there) reads 0 on one poll and 1 on the next, so `before !== sig` fires on most frames and `memo.active` keeps being set to that slot. Because `padAxes` is computed for the active pad only, the pad the player is holding is ignored: the plane stops answering the sticks, and its buttons are ignored too (`pressedAny` reads the active pad). The player sees a plane that will not turn, with no message. The `padPickActive` test uses a drift of 0.05 ("under a quarter"), which never crosses a rounding boundary, so it does not catch this. The prompts no longer follow this signal (06-06 fixed `padUsed` with a 0.2 travel and a dead-zone check), but the choice of pad still does.
**Fix:** decide "changed" by travel since the value last counted, with the same rule `padUsed` uses, and keep the raw values in the memo:
```js
// padLayouts.js — replace signature()/memo.sig with per-slot last values
const MOVED = 0.2; // the same travel padUsed in input.js counts as moving a stick
function changed(gp, last) { // last: { buttons: number (bitmask), axes: number[] } for this slot
    let down = 0, moved = false;
    for (let i = 0, n = Math.min(gp.buttons?.length ?? 0, 31); i < n; i++) if (buttonValue(gp, i) > DOWN_PULL) down |= 1 << i;
    if (down !== last.buttons) { last.buttons = down; moved = true; }
    for (let i = 0, n = gp.axes?.length ?? 0; i < n; i++) {
        const v = axisAt(gp, i);
        if (Math.abs(v - (last.axes[i] ?? 0)) > MOVED) { last.axes[i] = v; moved = true; }
    }
    return moved;
}
```
Then in `pickActivePad`: `if (memo.last.has(slot) && changed(gp, memo.last.get(slot))) memo.active = slot;` (create the entry on first sight without counting it). Extend `padPickActive` with a stick that alternates 0.12 / 0.13 on slot 1 while slot 0 is held, and assert slot 0 stays active.

### WR-04: A keyboard that reports an empty `KeyboardEvent.code` can no longer fly the plane (must-examine 7 — confirmed)

**File:** `src/input.js:155-157` (`byCode.get(e.code)`), `src/input.js:190-194`, `src/controls/keymap.js:31-44`
**Issue:** Bindings are keyed by `code`. Android's software keyboards, several remote-desktop and TV-box keyboards, some Bluetooth keyboards through accessibility services, and synthetic key events from assistive tools send `code: ''` with a real `key`. Before this phase those keys flew the plane (lookups went by `e.key`); now `byCode.get('')` is `undefined`, so pitch, roll, yaw, throttle and fire do nothing, and no message says why. The 06-04 summary lists this as a known limit; it is a regression for whoever it hits, and it is cheap to close for the default bindings.
**Fix:** derive a code from `key` when the event has none, so the default and the common rebound keys keep working:
```js
// src/input.js
function codeOf(e) {
    if (e.code) return e.code;
    const k = e.key;
    if (k.length === 1) { const u = k.toUpperCase(); if (/[A-Z]/.test(u)) return `Key${u}`; if (/[0-9]/.test(u)) return `Digit${u}`; if (k === ' ') return 'Space'; }
    return /^(Arrow(Up|Down|Left|Right)|Shift|Control|Alt|Backspace|Delete|Home|End|PageUp|PageDown)$/.test(k) ? (k.length > 5 && /^(Shift|Control|Alt)$/.test(k) ? `${k}Left` : k) : '';
}
// use codeOf(e) in place of e.code in the keydown / keyup listeners and in the capture slot
```
and note in the Keyboard section that a keyboard with no physical-key codes binds by its printed letter.

### WR-05: Switching Reduced motion Off after a page loaded with it on moves every tube and heart onto its loop in one frame (must-examine 11 — confirmed for the jump; no other simulation difference found)

**File:** `src/effects/effects.js:61-76`, `src/entities/tubes.js:144-153` (`moveTube`: position = `home + sin(phase) * drift`, not `home`, at any time), `src/entities/collectibles.js:54` (`moveCollectible`: same shape)
**Issue:** With reduced motion on from the first frame, `_motionTime` stays 0 and `moveTube` / `moveCollectible` are never called, so tubes sit at `home` and hearts at their origin. Those are not points on their loops: at `time = 0` a tube's loop position is `home + sin(tube.phase) * TUBE_MOTION.drift` (up to 42 m away, as the 06-08 summary measured on seed 4242) and a heart's is its origin plus its swirl offset. The first Off call then places them there in one step. That is the same class of jump 06-08 deviation 1 removed for the On → Off case after flying, and it can put a tube wall through a plane that was inside it (Settings is reached from pause, and the player resumes into the moved tube). The clock stop itself is right: positions are a pure function of `_motionTime`, so On → Off after flying continues from where they stood. Beyond the intended still tubes and hearts I found no other simulation or seeded-draw difference: `moveTube` and `moveCollectible` draw no random number, `fastFov()` touches the camera only, and the CSS changes are visual.
**Fix:** place tubes and hearts on their loop once at `time = 0` whether or not motion is reduced, so "still" always means "held at a loop position":
```js
// src/effects/effects.js — in updateEffects, replace the two guarded calls
let _placed = false;
const _still = reducedMotion();
if (!_still) _motionTime += dt / 60;
const _move = !_still || !_placed; // the first frame always lays them on their loop; afterwards only while motion is on
for (const _hc of collectibles) { …; if (_move) moveCollectible(_hc, _motionTime); … }
for (const _tb of tubes) { if (!_tb.completed && _move) moveTube(_tb, _motionTime); … }
_placed = true;
```
Tubes and hearts added later (quests, plot.js spawns) get their first `moveTube` on the next frame when motion is on; if they can appear while reduced motion is on, call `moveTube(tube, _motionTime)` once where they are created. Extend `reducedMotion` (`resumed`) with a page that loads with `On` stored and measure the first step after Off.

### WR-06: The "faster start-up" gate proves less than POL-02 claims: three runs, no margin, one transport, strict `<` (must-examine 16)

**File:** `tests/startup-bench.mjs:295-305` (`--assert-faster`: medians of `RUNS` = 3 loads, `after < before` with no margin), `tests/startup-bench.mjs:53` (HTTP/2 + gzip by default; `--http1` fails by 66–70 ms), `tests/browser-probes.mjs:80-83` (`worldReady`), `.planning/phases/…/startup-before.json` (second target labelled `b0f00d7`, not `WORKTREE`)
**Issue:** POL-02 says "time to first frame and to playable are measured and improved". What the gate as written proves: on this machine, with Chrome's network emulation at 150 ms / 10 Mbit/s, served over HTTP/2 with gzip, the medians of three cold loads of the finished tree were lower than the base's. It does not prove: an improvement over HTTP/1.1 (measured: 70 ms / 66 ms slower, within the run-to-run spread of ±40 ms the summary itself reports), an improvement on localhost (none), or an improvement on a phone over mobile data (not run — the plan's backstop truth). With three samples and no margin, a 1 % difference passes or fails on noise; the summary's own HTTP/2 result (1731 → 1197 ms) is large enough that the gate is not what carries the claim — the numbers are. The transport choice is defensible (the public host serves HTTP/2 with gzip; I did not re-check it), but it was chosen after the HTTP/1.1 gate failed, so it must be written as a decision, not left implicit. The `worldReady` fix is sound (a synchronous predicate; a 60 s cap) and keeping the runner's 1.2 s pause beside it is redundant but harmless; all 71 probes kept their results. `startup-before.json`'s second target is the Task 1 commit, not the tree the plan names.
**Fix:** make the gate say what it proves and keep it off noise:
```js
// tests/startup-bench.mjs
// --assert-faster [MARGIN]: both medians lower by at least MARGIN ms (default 100) over RUNS ≥ 5
const faster = key => after[key].median <= before[key].median - MARGIN;
```
Record both transports in `startup-after.json` (`--http1` as a second block) and state in the README and the phase summary that the improvement holds over HTTP/2 with gzip and not over uncompressed HTTP/1.1. Drop the runner's 1.2 s pause now that `worldReady` waits, or document why both stay. Re-record `startup-before.json` with `WORKTREE` as its second target or rename the file's description.

### WR-07: On phones the weapon row crosses the objective line, the Ace Hunt panel and the first-flight hint at button sizes above 1.0 (must-examine 17 — recorded; decision left to the owner)

**File:** `style.css` (`.tc-weapons` bottom: `min(max(20px, inset) + 164px * scale, 100% - max(8px, inset) - 52px - 50px * scale)`), `body.touch #objective` (top: inset + 60px), `body.touch #rival-panel` (top: inset + 52px), `#first-flight-hint` phone rules, `src/controls/schema.js:41` (`size` limit 0.75–1.5)
**Issue:** Measured by the executor (06-09, one scratch run, not a probe), overlap as width × height in px with the Arcade stick in flight:

| Screen | Size | Objective line | Ace Hunt panel | First-flight hint |
|--------|------|----------------|----------------|-------------------|
| 844 × 390 | 1.25 | clear | NAP 63 × 16, LASER 72 × 16 | clear |
| 844 × 390 | 1.5 | MSL 75 × 25, FLR 29 × 25 | NAP 51 × 59, LASER 87 × 59 | MSL 8 × 39 |
| 667 × 375 | 1.25 | MSL 62 × 1, FLR 63 × 1 | NAP 63 × 31, LASER 72 × 31 | MSL 62 × 54, FLR 13 × 54 |
| 667 × 375 | 1.5 | MSL/FLR/BOMB 25 px tall | NAP 51 × 59, LASER 87 × 59 | GUN 132 × 14, MSL 50 × 39, … |

At the default size 1.0 everything is clear. Above it a tap on NAP or LASER can land on the Ace Hunt panel (which is not interactive, so the tap is lost), and the first-flight hint — which takes taps — sits over MSL and FLR on a 667 px-wide phone at 1.25, so a tap meant to fire a missile dismisses the hint. The slider's upper limit was chosen for readability, but the HUD was not made for it.
**Options (not decided here):**
1. Limit `size` on short screens: clamp the effective scale so that the row's top stays below the Ace Hunt panel, e.g. `--tc-scale: min(var(--tc-scale), (100vh - 230px) / 214px)` in CSS, and show the slider's real effect ("1.5 — limited to 1.2 on this screen").
2. Move the objective line and the Ace Hunt panel on phones: objective to the top-left under the minimap, Ace Hunt panel to the left of the system buttons; the weapon row then owns the right edge.
3. Lay the weapon row out as two rows of three above size 1.2 (`flex-wrap: wrap; width: calc(3 * 50px * scale + 2 * 8px)`), which keeps its top where the 1.0 top is.
4. Move the first-flight hint below the row's top edge on phones at any size (it is the one element that takes taps).
Whichever is chosen, turn the table above into a probe (`hintModes` already checks ten boxes at size 1.0; run it at 1.25 and 1.5 on both screens).

## Info

### IN-01: Three fixed key names ignore rebinding (must-examine 6 — confirmed)

**File:** `src/entities/rival.js:250` (`'☠ Ace Hunt on (Shift+H)'`), `src/game/gameOver.js:44` (`'arrows orbit the camera'`; R and G fixed), `src/controls/prompts.js:94` (`'R respawns you in the same session'`)
**Issue:** After rebinding, the Ace Hunt notification names a key that no longer does it. The game-over orbit follows the bound pitch / roll / yaw keys since 06-04 (`camera.js:31-34`), so "arrows" is wrong for a WASD-only pilot. R and G at game over are deliberately fixed physical keys (`input.js:166-168`), so "R" and "G" are right on a QWERTY layout and wrong on AZERTY or Dvorak, where the layout map would say what is printed there.
**Fix:** `rival.js`: import `controls` and `codeLabel` and build `Shift+${codeLabel(controls().keys.aceSpawn[0] ?? '')}` (or `—`). `gameOver.js`: build the hint from the bindings ("W/S A/D ←/→ orbit the camera") or say "pitch / roll keys orbit the camera". `prompts.js:94`: pass the layout map through `menuHint` (it already reaches `hintLines`) and show `codeLabel('KeyR', layoutMap)`.

### IN-02: The Controls group is opened by `controlsSettings.js` for a pad, so the first confirm on its header folds it (must-examine 5 — confirmed, now redundant)

**File:** `src/ui/controlsSettings.js:290-295`, `src/game/session.js:69` (`summary` in the focus order since 06-06)
**Issue:** 06-05 opened the group because a pad could not reach a folded group's header. 06-06 put `summary` in the focus order, so a pad can open it with confirm. With both, Settings opens with the group already open and the header focused later; confirm on it closes the group, which reads as "it does the opposite". `padMenus` encodes the current behaviour (it folds the group first).
**Fix:** delete lines 293-294 (keep `buildSections()`), and change `padMenus` to expect "confirm on the header opens the group".

### IN-03: Gamepad Start with a saved Tilt preset asks for motion access outside a user gesture and shows the "denied" notice (must-examine 14)

**File:** `src/game/session.js:83-86` (`startGame` → `askMotion()`), `src/input.js:322` → `src/game/session.js:299-304` (`menuStart` from the pad poll), `src/ui/motion.js:45-53`, `src/ui/touch.js:72-77`
**Issue:** A gamepad press is not a user activation for the browser. On an iPhone with a pad, Start on the pad calls `requestPermission()` from a frame callback: iOS rejects it, `askMotion` settles `'denied'`, and the player is told "Tilt needs motion access (iPhone: Settings → Safari → Motion & Orientation Access)" although nothing was refused. LEVEL still re-asks (`motionNeedsTap()` stays true), so it recovers. On desktop Chrome, where the suite found `requestPermission` present, the call resolves `'granted'` without a prompt and the 3 s silence fallback does the rest; that path is fine.
**Fix:** in `startGame`, ask only when the call comes from a real tap: `if (tiltNeedsAsk(...) && navigator.userActivation?.isActive) askMotion();` — otherwise leave `'unknown'` so the "Tap Start or LEVEL" notice (not the denied one) shows. `motion.js` could also map a rejection with `NotAllowedError` from outside a gesture back to `'unknown'`.

### IN-04: A pad can focus a text field but not type in it, and cannot dismiss the first-flight hint (must-examine 12)

**File:** `src/game/session.js:276-293` (`menuAdjust` leaves text fields alone), `src/mp/rooms.js` (room name), `src/mp/lobby.js` (callsign), `src/ui/firstFlightHint.js:117-120` (click or Enter only)
**Issue:** Documented limits, not defects: creating a room or changing a callsign by pad needs the device's on-screen keyboard; the gamepad hint ends after 12 s or with Enter / a click. The 150 ms echo guard, `menuStart()` under dialogs and the Nintendo confirm/back swap are correct as read (`styleFor` → `menuButtons`; `padMenuAt` / `keyMenuAt` pair Enter with confirm and Esc with back; the guard records only trusted key events).
**Fix:** optional: focus on a text field + confirm could open a small on-screen keyboard or at least show "use the device keyboard"; a pad's back could dismiss the hint while it shows (it is not a menu, so `menuBack` does not reach it).

### IN-05: Conflicts are allowed, and the storable code set is wider than the UI can bind (must-examine 8 — not a defect)

**File:** `src/controls/keymap.js:17-23`, `src/controls/schema.js:46`, `src/ui/controlsSettings.js:177-187`
**Issue:** A key bound to two actions drives both and both rows say so — the plan's reading of "conflicts flagged", to confirm at UAT. An imported code may bind `Backspace`, `Delete`, `F5`, `F11`, `F12`, `MetaLeft` or `ContextMenu`, which the capture UI never offers (Backspace / Delete clear a slot). Such a binding only stops propagation (`input.js:157`) and never `preventDefault`s, so the browser still reloads on F5 and opens the menu on ContextMenu; harmless, but the Keyboard rows then show a key the player cannot reproduce by capture.
**Fix:** none needed. If conflicts should be refused, `store()` in `controlsSettings.js` is the place. Consider adding `Backspace`, `Delete` and the function keys to `RESERVED` so an import cannot show a key the UI refuses.

### IN-06: `swallowKeyUp` can leave a capture-phase keyup listener behind

**File:** `src/ui/controlsSettings.js:190-197`
**Issue:** The listener removes itself on the matching keyup. If the window loses focus between keydown and keyup (alt-tab while a slot waits), the keyup never arrives and the listener stays until the next release of that code — one per occurrence. Small, but a leak.
**Fix:** also remove it on `blur` and in `endCapture`: keep the handler in a variable and call `document.removeEventListener('keyup', onKeyUp, true)` from both.

### IN-07: An older client rewriting `vibepilot_settings` drops the new keys, after which the invert carry-over runs again and overwrites per-type pad choices

**File:** `src/core/settings.js:60`, `src/input.js:276-281`, the pre-phase `load()` / `persist()` (keeps `DEFAULTS` keys only)
**Issue:** The live Pages build (older) keeps only the keys it knows and writes the whole object on any change, so `padInvertSeeded`, `promptStyle`, `hintsSeen`, `reducedMotion`, `cameraView` and `radarRange` are lost when the owner plays the live site after this build on the same browser. On the next load of this build `padInvertSeeded` is false again: with `invertPitch` on, every pad family is set to `invertPitch: true`, over a per-type "off" the player chose. The hint also shows again. This is the owner's own local-vs-live workflow; players on the live site only ever see one build. Also noted: `input.js:278-281` writes storage at module load (a `setSetting` and possibly a career flush), against the "no module-level side effects" convention; `inputMode.js`, `promptHints.js`, `firstFlightHint.js` and `phoneGuard.js` register document listeners and append elements at import, as `career.js` already did (03 IN-07).
**Fix:** keep the seeded flag out of the settings object the old client rewrites — a separate key (`vibepilot_pad_invert_seeded`) or a value inside the career's `controls` section (which old clients drop as a whole but never partially). Move the seeding into an `initInput()` called from `main.js`.

### IN-08: `applyPreset()` runs on every controls change and releases everything held, including a change from another tab in mid-flight

**File:** `src/ui/touch.js:163`, `src/ui/touch.js:336-348` (`releaseAll()`)
**Issue:** `onControlsChange(applyPreset)` fires for key bindings and pad tuning as well as touch choices, and for a career change that arrives through the storage event from another tab. Each call lays the overlay out again and lets go of the stick, BOOST and GUN. In-page changes happen with a menu open, so nothing is held; a second tab saving a binding while this one flies drops the stick for one frame and re-arms it on the next touch.
**Fix:** in the listener, compare `JSON.stringify(c.touch)` with the last one seen and return early when only `keys` or `pad` changed (as `input.js:75-81` does for bindings).

### IN-09: `.pad-hint` has no rule of its own, `#hangar .menu-hint` hides it on small screens, and the Gamepad section uses inline styles

**File:** `src/ui/promptHints.js:44-48`, `style.css:819` (`#hangar .menu-hint { display: none; }` on small screens), `src/ui/controlsSettings.js:226`, `src/ui/controlsSettings.js:230`
**Issue:** The pad line on dialogs reuses `.menu-hint` because `style.css` was outside 06-06's files, so on small screens the Hangar hides it with its own hint. The Gamepad section sets `minWidth` and a `cssText` block inline for the same reason (06-05). Both are convention breaks (styles live in `style.css`) rather than bugs.
**Fix:** add `.pad-hint` and `.key-list p` rules to `style.css` and remove the inline styles; show `.pad-hint` on small screens even where the Hangar's own hint is hidden.

---

**Must-examine items without a finding of their own, with their verdict:**

- **9 (career `controls` section):** not a defect — see Summary; `applyDelta` merges and re-sanitizes (`save.js:168-171`), `setCareerControls` keeps the merged section in `pending` (full replacement on flush, which is the documented "whole section replaces everything").
- **10 (`settings.js`):** not a defect — `Object.hasOwn` on the key, enum and validator tables, defaults for every bad value, volume clamped, `padInvertSeeded` right for both a fresh and a stored profile (the cross-build case is IN-07).
- **13 (phone hardening):** not a defect — `offBackGuard` steps off the guard before replacing, `history.state.vpFlight` survives a reload and bfcache (`pageshow`), the safe-area CSS is complete for the touch layout, the Low Power notice needs a median of ≥ 30 ms over 5 s of flight on a touch device with stalls excluded; a merely slow phone gets the same notice, and the text says "may be on". The absorbed back press is WR-02.
- **15 (start-up):** not a defect — the generator cannot list `src/mp` / `src/net`, the check fails on drift and order, the deferred Controls rows are complete on first show (`settingsControlsDeferred`).

_Reviewed: 2026-10-09T13:33:25Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
