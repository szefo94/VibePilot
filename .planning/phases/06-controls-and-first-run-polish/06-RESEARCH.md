# Phase 6: Controls and First-Run Polish - Research

**Researched:** 2026-10-06
**Domain:** Browser input (Gamepad API, touch, DeviceMotion, keyboard), mobile web hardening, startup performance, accessibility (reduced motion), settings persistence. Vanilla ES modules, no build step.
**Confidence:** MEDIUM-HIGH overall. Codebase facts are HIGH (read this session). Playwright emulation facts are HIGH (run this session). Chrome's Gamepad behaviour is HIGH (Chromium source). Safari and Steam Deck behaviour is MEDIUM. Real-device behaviour of iOS and Safari with Nintendo pads is LOW and needs owner UAT.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Carried forward
- Control choices and tuning live in the career save (Phase 3 `src/career/save.js`), so they follow export/import; settings that already live in `src/core/settings.js` stay there unless the planner moves them deliberately.
- Single trunk `master`; never push; golden aceTrace exact; single-player never loads `src/mp`/`src/net` (spNoMp).
- Tilt and the iOS motion permission are tested over the LAN with the server's self-signed `--tls` (Phase 2's public host is not required).

#### Phone presets
- **D-01:** Four presets: **Arcade stick**, **Tilt**, **Pro dual-wheels** (today's two remappable wheels) and **Hybrid** (tilt for pitch/roll + a small stick for yaw/throttle).
- **D-02:** **Arcade stick is the default** for a first-time phone player: one left stick steers pitch + roll, automatic throttle with a boost button, fire on the right.
- **D-03:** **Keep today's weapon buttons** (GUN, MSL, FLR, BOMB, NAP, LASER) on every preset, with **size and opacity sliders** per preset (plus sensitivity, dead zone and invert per MOB-02).
- **D-04:** Preset choice: a **first-launch chooser on phones** (big cards, one tap) and a **one-tap switch in the pause menu**; sliders in Settings.

#### Controller layouts
- **D-05:** Default gamepad flight layout for every brand is **Arcade**: left stick = pitch + roll, right stick = yaw + throttle, RT = guns, LT = missiles, bumpers = flares / bombs (planner finishes the face-button and D-pad assignments: napalm, laser, night/day, pause, menus). Today's mapping (left stick yaw + throttle, right stick roll + pitch) remains available as a second named layout ("Classic") so existing players aren't stranded.
- **D-06:** Pad customisation = **choose a layout, swap sticks, invert axes, sensitivity and dead zone** (PAD-04), saved per controller type. **No per-button pad editor** (Steam Input covers that on Steam Deck).
- **D-07:** **Switch controllers use Nintendo-style confirm**: A (right button) = confirm, B (bottom) = back, prompts show Nintendo letters. Xbox/PlayStation/Steam Deck keep their native confirm/back. Requires detecting the controller family from the Gamepad API id (and handling Joy-Con pairs/single Joy-Con sensibly).
- **D-08:** **Gyro only via Steam Input**: browsers don't expose controller gyro, so no in-game gyro code; document a recommended Steam Input layout for Steam Deck (gyro → right stick or mouse) in the docs.
- Steam Deck built-in controls (PAD-01) appear as an Xbox-style pad through Steam Input; prompts must show Steam Deck names (A/B/X/Y, L1/R1/L2/R2, View/Menu) when on a Deck.
- Prompts and the first-flight hint follow the controller in use: keyboard/mouse, touch, Xbox, PlayStation, Switch, Steam Deck (PAD-03).

### Claude's Discretion
- **Keyboard rebinding (PC-01):** every flight and weapon action rebindable, conflicts flagged, reset to defaults; place it in Settings (a Controls section) unless the planner finds the Hangar a better fit; mouse buttons optional.
- **First run & loading (POL-02):** measure time to first frame and to playable before/after; defer what the start menu doesn't need; the one-time dismissible hint shows the controls for the input in use (and the chosen phone preset).
- **Reduced motion (POL-01):** tubes stop drifting, hearts stop swirling (still bob), check speed FOV, vignettes, boss alerts.
- **Settings audit (POL-03):** every setting applies immediately, persists, has a default; the dialog fits a phone; extend the existing settings probe to every setting.
- Supporting more than the first connected gamepad (pick the most recently used pad instead of `getGamepads()[0]`).

### Deferred Ideas (OUT OF SCOPE)
- Standalone desktop app → Phase 7.
- Per-button gamepad editor — declined (Steam Input covers it on Deck).
- In-game controller gyro — not possible in browsers; Steam Input only.
- (From the phase boundary) point-and-fly mouse mode and real-phone default selection (v2), drag-to-place touch editor (v2).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| MOB-01 | Choose Arcade stick, Tilt or Pro dual-wheel preset in one tap; choice saved; sensible default | Pattern 3 (preset pipeline in `touch.js`), Pattern 6 (career `controls` record), first-launch chooser + pause switch (D-04). Arcade is the default (D-02). |
| MOB-02 | Per-preset sliders: sensitivity, dead zone, invert, button size and opacity | Pattern 3 (CSS custom properties `--tc-scale` / `--tc-opacity`; axis shaping in `updateTouchAxes`). Pitfall 2 (double invert with `settings.invertPitch`). |
| MOB-03 | iOS motion permission from the Play tap; safe areas; back-swipe guard; landscape prompt; Low Power Mode | Pattern 7 (sync `requestPermission` in the click), Pitfalls 4, 5, 6, 7, 15 (`viewport-fit=cover` missing, rotate prompt under menus, history trap, rAF 30 fps). |
| PC-01 | Rebind keyboard keys; saved; conflicts flagged; reset | Pattern 4 (`event.code` bindings → action-named `keys`), Pitfall 1 (aceTrace imports `keys`), Pitfall 12 (capture mode). |
| PAD-01 | Steam Deck built-in controls fly and navigate with Deck prompts | Pattern 1 (family detection: vendor `28de`), Pattern 2 (Arcade layout), Pattern 5 (menu nav). Pitfall 8 (Steam Input templates and desktop-mode double input). |
| PAD-02 | Switch Pro and Joy-Cons recognised; Nintendo labels; menus and flight | Pattern 1 (`057e`; Chrome composites a Joy-Con pair as "Joy-Con L+R"), D-07 confirm = standard index 1. Pitfall 9 (Safari A/B uncertainty). Single Joy-Con mini layout. |
| PAD-03 | Prompts and first-flight hint show the glyphs of the controller in use | Pattern 8 (`inputMode` tracker + glyph tables), plus a manual "Button prompts" override (Pitfall 10). |
| PAD-04 | Pad sensitivity, dead zone, invert, saved per controller type | Pattern 2 (scaled radial dead zone, per-family settings in career `controls.pad[family]`). |
| POL-01 | Reduced motion stops drifting and swirling; FOV, vignettes, boss alerts checked | Pattern 9 (`body.reduced-motion` class + `reducedMotion()` helper; `moveTube` / `moveCollectible` skipped; `FAST_FOV` read live). |
| POL-02 | Time to first frame and to playable measured and improved; one-time first-flight hint | Baseline measured this session (see the Startup Baseline section). `<link rel="modulepreload">` flattens a 28-deep import chain. Hint pattern (Pattern 8). |
| POL-03 | Every setting applies immediately, persists, has a default; dialog fits a phone | Settings audit table. Pitfall 3 (`touch.js` writes `settings.mouseSteering` and it gets persisted). Probe extension (Validation Architecture). |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Vanilla ES modules, vendored Three.js r164, **no build step, no frameworks**. Any "generated" artefact (e.g. a modulepreload list) must be committed source, produced by a plain Node script, and checked by a test. It must not be a build step.
- Persistence is **browser storage only** (localStorage/IndexedDB). No accounts, no database.
- Platforms: desktop browsers (keyboard/mouse/gamepad) and mobile browsers (touch/tilt), landscape.
- Git: **commit locally, never push**. Leave `VibePilot.7z` and `backup/` untouched.
- Quality gate: **ESLint plus the relevant browser/MP suites pass before every commit** (`npm run lint`, `npm run test:browser`, `npm run test:sim`. Add `npm run test:mp` / `test:mp-browser` when a shared file touches MP).
- Conventions: 4-space indent, named exports only, `UPPER_SNAKE` constants, `_underscore` module-internal helpers, no throws (fall back to defaults), `console.warn` for non-fatal problems, `// --- Section ---` markers, JSDoc on non-obvious contracts.
- `src/state.js` is the only module-crossing mutable singleton. No circular imports. `src/core/three.js` is the first import.
- Single-player must never load `src/mp/` or `src/net/` (spNoMp probe). Golden `aceTrace` must stay byte-exact.
- GSD workflow: edits happen inside `/gsd-execute-phase`.
- Tests run on Node 24.19 with `BROWSER_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"` (memory note; verified present this session).

## Summary

Phase 6 is mostly **input plumbing plus DOM/CSS work** inside one browser tier. No new packages are needed. Everything uses web platform APIs the code already touches: the Gamepad API, Touch events, DeviceMotionEvent, KeyboardEvent, `matchMedia`, CSS `env()`, and the History API. The key design fact is that flight reads exactly two sources: the `keys` object and `_gpAxes` in `src/input.js`, which `src/player/flight.js` and `src/player/camera.js` consume. Every new feature plugs in **upstream** of those two objects:
- keyboard bindings decide which `event.code` sets which action;
- pad layouts decide which stick and button feed which axis;
- touch presets shape `touchAxes`.

`flight.js` keeps its zero-input behaviour. That is what keeps the golden `aceTrace` exact, because the trace flies with every input false and every axis 0.

Controller support is achievable with one family-detection function over `Gamepad.id`:
- vendor `28de` = Steam Input / Steam Deck;
- `057e` = Nintendo;
- `054c` = PlayStation;
- `045e` / `xinput` = Xbox.

Chrome's standard mapping is **positional**. Index 0 is the bottom face button, which is Nintendo B. Index 1 is the right one, which is Nintendo A. So D-07 reduces to "confirm = index 1, back = index 0 for the Switch family", and the flight mapping stays positional for every brand. Chromium composites a Joy-Con pair into one "Joy-Con L+R" pad (product `200e`) and remaps a sideways single Joy-Con onto standard indices.

The weak spots are outside our control:
- On Windows, XInput pads hide their vendor.
- Steam Input virtualises any pad as an Xbox 360 pad.
- Safari's mapping of Nintendo A/B is unverified.

So a **manual "Button prompts: Auto / Xbox / PlayStation / Nintendo / Steam Deck" override** is the cheap safety net.

Mobile hardening has four concrete, code-verified defects to fix:
1. `index.html` has no `viewport-fit=cover`, so every `env(safe-area-inset-*)` in `style.css` evaluates to 0 on iOS.
2. The portrait "rotate" prompt lives in the touch overlay at `z-index: 30`, under every menu (`z-index: 800`).
3. `restart()` and "Main menu" use `location.assign`. Each one leaves a history entry that a back-swipe returns to.
4. `toggleTilt` awaits the first `requestPermission` before calling the second one, which risks losing the user gesture on iOS.

Startup was measured this session: first frame about 0.5 s and world ready about 1.85 s (headless, localhost), with 99 static modules at an import depth of about 28. On GitHub Pages over a phone network, that depth costs one round trip per level, which is the biggest load-time lever. A `modulepreload` list fixes it without a build step. The list must exclude `src/mp` and `src/net`.

**Primary recommendation:**
- Build a small `src/controls/` layer (bindings, pad family and layouts, input-mode tracker, prompt glyphs, a pure `cleanControls` schema used by `career/save.js`). It writes into the existing `keys` / `_gpAxes` / `touchAxes`.
- Store all new control choices in a new optional `controls` section of the career record. Keep FORMAT 1, because the section is additive.
- Generalise menu navigation to "the topmost open `[role=dialog][aria-modal=true]`", with family-aware confirm and back.
- Fix the four mobile defects.
- Add `modulepreload`.
- Extend the probe runner to accept per-probe browser-context options (touch, viewport, reducedMotion), so every requirement gets a headless probe.

## Architectural Responsibility Map

The application is a single static browser client. The server tier is irrelevant to this phase, except that the `--tls` server serves the game for LAN phone tests.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Keyboard bindings, conflict check | Browser / Client (`src/controls/`) | Storage (career record) | Pure mapping of `KeyboardEvent.code` → action. Persisted with the career (locked decision). |
| Gamepad family detection, layouts, tuning | Browser / Client (`src/input.js` + `src/controls/`) | Storage (career `controls.pad`) | Gamepad API is client-only. Per-family tuning follows export/import. |
| Touch presets, sliders, chooser | Browser / Client (`src/ui/touch.js`, new UI modules) | Storage (career `controls.touch`) + CSS | Axis shaping in JS. Button size and opacity via CSS custom properties. |
| iOS motion permission, tilt | Browser / Client (`touch.js`) | — | Must run inside a user-gesture handler. Secure context required (LAN `--tls`). |
| Safe areas, rotate prompt, overscroll | CDN / Static (`index.html`, `style.css`) | Browser (JS class toggles) | Pure markup and CSS, except the back-swipe trap (JS History API). |
| Menu navigation (pad confirm/back) | Browser / Client (`src/game/session.js`) | — | `session.js` owns `activeMenu`/`menuNavigate`/`menuActivate`. |
| Reduced motion | Browser / Client (`settings.js` + effects/camera) | CSS (`body.reduced-motion`) | Setting + OS media query → one class + one JS predicate. |
| Startup (TTFF / playable) | CDN / Static (`index.html` modulepreload) | Browser (deferred init) | Fewer round trips. World init is already deferred two rAFs. |
| First-flight hint "seen" flags | Browser / Client (`settings.js`, device-local) | — | Device-specific, not career data (recommendation, see Pattern 8). |
| Settings audit | Browser / Client (`settings.js`, `session.js`) | Tests (`browser-probes.mjs`) | — |

## Standard Stack

### Core (no new packages; web platform APIs)
| API / Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Gamepad API (`navigator.getGamepads`, `gamepadconnected`/`gamepaddisconnected`, `mapping === 'standard'`) | W3C Gamepad (Baseline) | Pads, Steam Deck, Switch | The only browser pad API. Chrome maps Switch Pro, Joy-Con and DS4/DualSense to the standard layout [VERIFIED: Chromium `device/gamepad/nintendo_controller.cc` fetched this session] |
| `KeyboardEvent.code` | Baseline | Layout-independent key bindings | Physical-key identity (WASD stays in place on AZERTY). `key` is used only for labels [CITED: developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code] |
| `navigator.keyboard.getLayoutMap()` (optional) | Chromium only, secure context | Show the printed label of a bound `code` | Progressive enhancement. Fall back to a static code→label table [CITED: developer.mozilla.org/en-US/docs/Web/API/Keyboard/getLayoutMap] |
| Touch Events (existing) | Baseline | Wheels/stick/buttons | Already used by `touch.js` with `{ passive: false }` and per-identifier tracking. Keep it (no rewrite to Pointer Events this phase) |
| `DeviceMotionEvent` + `requestPermission()` (iOS 13+) | WebKit | Tilt | Already the primary tilt path (gravity vector) |
| CSS `env(safe-area-inset-*)` + `<meta name="viewport" content="…, viewport-fit=cover">` | Baseline | Notch / home indicator | `env()` is 0 without `viewport-fit=cover` [CITED: webkit.org/blog/7929/designing-websites-for-iphone-x/] |
| `overscroll-behavior`, `touch-action` (existing on `body.touch`) | Baseline | No pull-to-refresh / zoom | Already present (`style.css:935`) |
| History API (`pushState`/`popstate`) | Baseline | Back-swipe/back-button → pause instead of leaving | Chrome only skips entries pushed **without** user activation [CITED: chromium.googlesource.com/chromium/src/+/main/docs/history_manipulation_intervention.md] |
| `matchMedia('(prefers-reduced-motion: reduce)')` | Baseline | Reduced motion default | Already used in `camera.js:14` and in CSS |
| `<link rel="modulepreload">` | Chrome 66+, Safari 17+, Firefox 115+ | Flatten the module waterfall without bundling | [ASSUMED: browser versions from training knowledge] |

### Supporting (dev only, already installed)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| playwright-core | ^1.63.0 (in `package.json`) | Headless probes: touch contexts, gamepad stubs, motion events, reduced motion | Every probe in this phase |
| eslint | ^10.10.0 | Lint gate | Every commit |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Own family detection from `id` | A gamepad DB library (SDL `gamecontrollerdb` port) | Large data file, a build/vendoring burden, and it still can't see through XInput or Steam Input. Not worth it for 5 families. |
| Touch Events | Pointer Events + `setPointerCapture` | PITFALLS.md recommends pointer capture. `touch.js` already tracks by `identifier` across `touchmove` on the wheel element (a finger sliding off still moves the knob, because touch targets stay on the original element). A rewrite is not needed for this phase. |
| `modulepreload` list | A bundler | Forbidden (no build step). |
| Career `controls` in FORMAT 1 (additive key) | Bump to FORMAT 2 | FORMAT 2 makes any older client (an open old tab, a lagging Phase 7 app) treat the save as "newer", which means read-only and import refused. An additive optional key degrades gracefully: an old client just drops `controls` on its next write. **Decided: additive in FORMAT 1** (D-12; Open Question 1 RESOLVED). |

**Installation:** none.

## Package Legitimacy Audit

No external packages are installed in this phase. All work uses web platform APIs and the already-installed dev dependencies (`playwright-core`, `eslint`).

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Startup Baseline (measured this session)

Headless Chrome (system, `--use-angle=swiftshader`), `scripts/serve.mjs` on 127.0.0.1 (no-store), 3 cold loads of `index.html` (start menu, no autostart) [VERIFIED: scratch Playwright run this session]:

| Metric | Run 1 | Run 2 | Run 3 |
|--------|-------|-------|-------|
| First contentful paint (ms) | 452 | 88 | 76 |
| First `requestAnimationFrame` (ms) | 677 | 493 | 506 |
| DOMContentLoaded (ms) | 666 | 483 | 497 |
| World ready = Hangar button enabled (ms) | 2277 | 1865 | 1833 |
| Requests / JS requests | 105 / 100 | 105 / 100 | 105 / 100 |

Static import graph from `src/main.js` [VERIFIED: scratch script this session]: **99 modules, about 1.41 MB source, longest import chain about 28 levels**. The biggest file is `three.module.min.js` at 659 KB, then `entities/bosses.js` (40 KB), `sim/ace.js` (30 KB) and `entities/models.js` (27 KB).

Interpretation:
- Localhost hides latency. Over a mobile network (RTT 80–150 ms), a depth of about 28 can add 2–4 s before the first frame [ASSUMED: arithmetic estimate, not measured on a phone].
- World init (`createAllUnits` + `buildBaseFences`) already runs after the first two frames (`main.js:54`). `perf.record('init.createAllUnits', …)` and `perf.record('startup.firstFrameAt', …)` exist (`main.js:59`, `main.js:69`).

**Definitions to lock in the plan:**
- **TTFF** = `performance.now()` at the first `animate()` (already recorded as `startup.firstFrameAt`).
- **Time to playable** = when `runHooks('worldReady')` fires, i.e. the Start button can start a populated world and the Hangar enables.
- Record both into `perf` timings. Write a reproducible bench that also runs with CDP `Network.emulateNetworkConditions` (e.g. 150 ms latency) so "before/after" shows the modulepreload win.

## Architecture Patterns

### System Architecture Diagram

```
 Keyboard ─(keydown/keyup: event.code)──► keymap (bindings: code→action) ──► keys{action:bool} ──┐
 Mouse ───(buttons, NDC)───────────────────────────────────────────────► _mouseLMB, state._mouseNDC ┤
                                                                                                     │
 Gamepads ─(getGamepads each frame)──► pickActivePad (most recently changed)                        │
                                        │                                                            │
                                        ├─► padFamily(id) → xbox | playstation | switch | steam | generic
                                        │          └─► glyph set (deck if steam+Deck heuristics) ◄── "Button prompts" override
                                        ├─ menu open? ──► menuNavigate / menuActivate(confirm idx) / back(idx) ──► session.js
                                        └─ flying ────► layout(Arcade | Classic | Joy-Con mini)
                                                         + tuning(family: deadzone, sensitivity, invert, swap)
                                                         ──► _gpAxes{pitch,roll,yaw,throttleUp/Down,shoot} + one-shot weapons
 Touch ─(touch events)──► preset(Arcade | Tilt | Pro dual | Hybrid) + sliders ──► touchAxes ──► added into _gpAxes
 DeviceMotion ─(gravity vector)──► tilt (Tilt/Hybrid presets) ──┘
                                                                                                     ▼
                                                     flight.js updatePhysics(dt)  ◄── keys + _gpAxes (unchanged contract)
 Any input event ──► inputMode tracker (kbm | touch | pad:<family>) ──► prompts, first-flight hint, menu hints
 career record.controls ◄──► controls store (careerView / setControls / flush) ◄── Settings "Controls" UI, chooser, pause switch
 settings (device-local): reducedMotion, hintsSeen, promptStyle?, … ──► body classes / effects / camera
```

### Recommended Project Structure
```
src/
├── controls/            # NEW — pure-ish control logic (no THREE, no DOM at module load where possible)
│   ├── schema.js        # PURE: DEFAULT_CONTROLS, ACTIONS, cleanControls(raw) — imported by career/save.js (Node-testable)
│   ├── controls.js      # live store: controls() view, setControls(patch) → career pending + scheduleFlush, onControlsChange
│   ├── keymap.js        # default bindings (event.code), actionForCode(), conflicts(), codeLabel()
│   ├── padFamily.js     # PURE: padFamily(id), isSingleJoyCon(id), isSteamDeck(env) heuristics
│   ├── padLayouts.js    # PURE: Arcade / Classic / Joy-Con-mini: (gamepad, tuning) → axes + edge actions
│   ├── inputMode.js     # last-used input (kbm | touch | pad), onInputModeChange
│   └── prompts.js       # PURE: glyph/label tables per family; promptFor(action, mode)
├── ui/
│   ├── touch.js         # EXTEND: presets (Arcade/Tilt/Pro dual/Hybrid), sliders via CSS vars, permission fix
│   ├── controlsSettings.js # NEW: Settings → Controls section (keyboard rebind, pad, touch sliders)
│   ├── presetChooser.js # NEW: first-launch phone chooser (big cards) + pause-menu switch
│   ├── firstFlightHint.js # NEW: one-time hint per input mode
│   └── phoneGuard.js    # NEW: back-swipe/history trap, edge-touch guard, low-power fps watcher, rotate prompt layer
├── input.js             # REFACTOR: keys become action-named; pollGamepad uses pickActivePad + layouts; menu confirm/back per family
└── game/session.js      # EXTEND: activeMenu = topmost open dialog; menuBack(); menuAdjust(±1) for ranges/selects
```

### Pattern 1: Controller family detection from `Gamepad.id`
**What:** Classify the pad once on connect (and cache by `index`+`id`). Order matters: vendor `28de` first, because Firefox reports Steam's virtual pad as `28de-11ff-Microsoft X-Box 360 pad 0`, which also matches "x-box".

**ID formats** [CITED: gist.github.com/Enichan/de1618d2c481523bd0c1123800bfe747; WebKit `GameControllerGamepad.mm`]:
- Chrome: `Name (STANDARD GAMEPAD Vendor: 057e Product: 2009)`. On Windows, XInput pads show as `Xbox 360 Controller (XInput STANDARD GAMEPAD)` with **no vendor**.
- Firefox: `057e-2009-Pro Controller`. On Windows, XInput pads show as `xinput`.
- Safari (GameController framework): `vendorName + " Extended Gamepad"` (or `" Gamepad"`), with **no ids** [VERIFIED: WebKit source fetched this session: `makeString(String(m_gcController.get().vendorName), m_gcController.get().extendedGamepad ? " Extended Gamepad"_s : " Gamepad"_s)`].

**Vendor IDs:**
- Nintendo `057e`: Pro `2009`, Joy-Con L `2006`, Joy-Con R `2007`, Chrome's composite "Joy-Con L+R" `200e` [VERIFIED: Chromium `nintendo_controller.cc`: `kProductNameSwitchCompositeDevice[] = "Joy-Con L+R"`, `kProductSwitchChargingGrip = 0x200e`].
- Steam `28de`: virtual Xbox 360 pad `11ff`; raw Deck controller `1205` [CITED: blogs.gnome.org/alicem/2024/10/24/steam-deck-hid-and-libmanette-adventures/].
- Sony `054c` [ASSUMED: from training data; DS4 `05c4`/`09cc` and DualSense `0ce6` product ids are ASSUMED].
- Microsoft `045e` [ASSUMED].

```javascript
// src/controls/padFamily.js — PURE (no DOM). Families: 'xbox' | 'playstation' | 'switch' | 'steam' | 'generic'
const VENDOR_RE = /vendor:?\s*([0-9a-f]{1,4})(?:[^0-9a-f]|$)/i;      // Chrome "Vendor: 057e"
const FF_RE = /^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i;                   // Firefox/Safari-HID "57e-2009-Name"
export function padVendor(id = '') {
    const m = VENDOR_RE.exec(id) ?? FF_RE.exec(id);
    return m ? m[1].toLowerCase().padStart(4, '0') : null;
}
export function padFamily(id = '') {
    const v = padVendor(id), s = id.toLowerCase();
    if (v === '28de' || /steam/.test(s)) return 'steam';                                   // Steam Input / Deck
    if (v === '057e' || /pro controller|joy-con|nintendo|switch/.test(s)) return 'switch';
    if (v === '054c' || /dualsense|dualshock|playstation|wireless controller/.test(s)) return 'playstation';
    if (v === '045e' || /xbox|xinput|x-box/.test(s)) return 'xbox';
    return 'generic';                                                                       // standard-mapped → Xbox-style prompts
}
/** A single sideways Joy-Con (not Chrome's "Joy-Con L+R" composite). */
export const isSingleJoyCon = id => /joy-con/i.test(id) && !/l\+r|\(l\/r\)/i.test(id) || /product:\s*200[67]/i.test(id);
```

**Steam Deck vs other Steam Input pads:** both show vendor `28de`. Show Deck glyphs when the family is `steam` and the device looks like a Deck: a Linux UA (not Android) and `screen.width × screen.height` is 1280×800 in either orientation [ASSUMED heuristic]. Otherwise show Xbox-style glyphs. Always let the **"Button prompts" override** win. Phase 7's Electron app can set a flag from the `SteamDeck=1` environment variable [ASSUMED].

### Pattern 2: Pad layouts, tuning and the most-recently-used pad
**What:** Replace `navigator.getGamepads()[0]` (`input.js:114`) with the pad whose buttons or axes changed most recently. Don't trust `Gamepad.timestamp` (MDN marks it "not currently supported anywhere" [CITED: developer.mozilla.org/en-US/docs/Web/API/Gamepad/timestamp]). Keep a per-index signature and compare it each frame.

**Layouts on standard indices** (W3C standard mapping: 0 bottom, 1 right, 2 left, 3 top, 4 LB, 5 RB, 6 LT, 7 RT, 8 back/select, 9 start, 10 L3, 11 R3, 12–15 D-pad up/down/left/right, 16 home; axes 0/1 left stick, 2/3 right stick [CITED: w3c.github.io/gamepad/#remapping]):

| Action | Arcade (D-05, default) | Classic (today, `input.js:117-143`) | Single Joy-Con mini (recommended) |
|--------|------------------------|-------------------------------------|-----------------------------------|
| Pitch | LS Y (axes[1]) | RS Y (axes[3]) | stick Y |
| Roll | LS X (axes[0]) | RS X (axes[2]) | stick X |
| Yaw | RS X (axes[2]) | LS X (axes[0], negated) | auto: follows roll (like tilt `yawMix`) |
| Throttle | RS Y up / down (axes[3]) | LS Y up / down (axes[1]) | auto-throttle (cruise), boost = a face button |
| Gun (hold) | RT (7) analog > 0.1 | RT (7) | SR (Chrome maps it to 5) |
| Missile | LT (6) edge (value > 0.5) | X (2) | SL (4) |
| Flares | LB (4) | Y (3) | face button |
| Bombs | RB (5) | A/B (0/1) | face button |
| Napalm | South / bottom (0) — D-09 | LB (4) | face button |
| Laser toggle | West / left (2) — D-09 | RB (5) | — |
| Night/day | North / top (3) and View/Select (8) — D-09 | — | — |
| East / right (1) | free in flight (it is "back" in menus on Xbox/PS/Deck) — D-09 | (bomb, as today) | — |
| D-pad in flight | cycles the camera view (up/down) and the radar range (left/right) — D-09 | same (additive) | — |
| Pause | Start/Menu/+ (9) | Start (9) | +/− (9 or 8) |

- Chrome remaps a sideways single Joy-Con onto standard indices: D-pad/face → 0–3, SL/SR → 4/5, minus → 9 [VERIFIED: Chromium `nintendo_controller.cc` summary].
- Keep the **current sign conventions**: stick down = +pitch = nose down, matching keyboard ↑ = nose up (`flight.js:75`). Invert flips it.
- Keep the **Classic layout byte-for-byte** as today's mapping, so existing players are not stranded.

**Tuning per family** (PAD-04, career `controls.pad[family]`): `{ layout: 'arcade'|'classic', swapSticks: bool, invertPitch: bool, invertYaw: bool, sensitivity: 0.5–2 (default 1), deadzone: 0.05–0.35 (default 0.15) }`. The default dead zone comes from `input.js:99` `const GP_DEADZONE = 0.15;` [VERIFIED: src/input.js:99].

```javascript
// Scaled radial dead zone for a 2-axis stick (no jump at the dead-zone edge, unlike today's per-axis dz())
export function stick(x, y, deadzone, sensitivity) {
    const m = Math.hypot(x, y);
    if (m <= deadzone) return [0, 0];
    const k = Math.min(1, (m - deadzone) / (1 - deadzone)) * sensitivity / m;
    return [Math.max(-1, Math.min(1, x * k)), Math.max(-1, Math.min(1, y * k))];
}
// Most recently used pad: the index whose inputs changed last (Gamepad.timestamp is unreliable)
const _sig = new Map(); let _active = -1;
export function pickActivePad(pads) {
    for (const gp of pads) {
        if (!gp?.connected) continue;
        const sig = gp.buttons.map(b => (b.pressed ? 1 : 0)).join('') + gp.axes.map(a => Math.round(a * 4)).join(',');
        if (_sig.has(gp.index) && _sig.get(gp.index) !== sig) _active = gp.index;
        _sig.set(gp.index, sig);
        if (_active < 0) _active = gp.index;
    }
    const gp = pads[_active];
    return gp?.connected ? gp : (pads.find(p => p?.connected) ?? null);
}
```

Also listen to `gamepaddisconnected` and drop the index from `_sig`. Chrome hides pads until a button is pressed (fingerprinting defence) [CITED: web.dev/articles/gamepad]. So the hint and prompts switch to the pad mode on the first real press, not on page load.

### Pattern 3: Touch presets in `touch.js`
**What:** Keep the existing `touchAxes` contract (`touch.js:33` `export const touchAxes = { pitch: 0, roll: 0, yaw: 0, throttleUp: 0, throttleDown: 0, shoot: false };` [VERIFIED: src/ui/touch.js:33]). Branch inside `updateTouchAxes()` on the active preset:

| Preset | Pitch/Roll | Yaw | Throttle | Visible controls |
|--------|-----------|-----|----------|------------------|
| **Arcade stick** (default, D-02) | left stick (x → roll, y → pitch) | auto-coordinated: `−roll × yawMix` (reuse `TILT.yawMix: 0.2`) | auto: hold a cruise speed. **BOOST** (hold) = `throttleUp 1` | left stick, GUN, weapons, BOOST |
| **Tilt** | phone tilt (existing gravity path) | auto-coordinated (existing) | auto + BOOST | weapons, GUN, BOOST, LEVEL |
| **Pro dual-wheels** | today's two wheels, remapped by `settings.touchWheels` | wheels | wheels | today's overlay unchanged |
| **Hybrid** | tilt | small right-thumb stick X | small stick Y | small stick, weapons, GUN, LEVEL |

- **Auto-throttle:** `state.speed` is readable (`touch.js` imports `state`). Use `touchAxes.throttleUp = clamp((cruise − speed) / band, 0, 1)` and `throttleDown` symmetric. Choose cruise ≈ 0.75 × `maxSpeed` [ASSUMED tuning]. It affects only touch, so the desktop and the golden trace are untouched.
- **Sliders** (MOB-02, per preset): `sensitivity` scales the shaped axis; `deadzone` replaces `WHEEL_DEADZONE = 0.12` (`touch.js:36`) and `TILT.deadzone` for tilt; `invert` (pitch); `buttonSize` → `--tc-scale`; `opacity` → `--tc-opacity` on `#touch-controls`.
- Apply on change through the controls store listener, so it updates immediately without a reload (POL-03).
- **Tilt/Hybrid with permission denied or unavailable:** fall back to Arcade for this session with one message. Don't overwrite the saved preset; the player may grant permission later.

### Pattern 4: Keyboard rebinding on `event.code`
**What:** Turn `keys` into **action-named** booleans and route `keydown`/`keyup` through a binding table.

Today's `keys` object [VERIFIED: src/input.js:21]:
`export const keys = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false, w: false, s: false, a: false, d: false, ' ': false };`

Its consumers are `flight.js:18,31-32,75-77,88` and `camera.js:25-28` (game-over orbit). The golden trace clears it by iterating `Object.keys(keys)` (`browser-probes.mjs`, `recordAceTrace`), so any shape works as long as `keys` stays exported and every entry is false at rest.

```javascript
// src/controls/keymap.js
export const HELD_ACTIONS = ['pitchUp', 'pitchDown', 'rollLeft', 'rollRight', 'yawLeft', 'yawRight', 'throttleUp', 'throttleDown', 'fire'];
export const TAP_ACTIONS = ['missile', 'bomb', 'flares', 'napalm', 'laser', 'dayNight', 'mute', 'aceSpawn', 'bossSummon'];
export const DEFAULT_BINDINGS = Object.freeze({
    pitchUp: ['ArrowUp'], pitchDown: ['ArrowDown'], rollLeft: ['ArrowLeft'], rollRight: ['ArrowRight'],
    yawLeft: ['KeyA'], yawRight: ['KeyD'], throttleUp: ['KeyW'], throttleDown: ['KeyS'], fire: ['Space'],
    missile: ['KeyR'], bomb: ['KeyE'], flares: ['KeyQ'], napalm: ['KeyX'], laser: ['KeyF'],
    dayNight: ['KeyT'], mute: ['KeyV'], aceSpawn: ['KeyH'], bossSummon: ['KeyK'],
});
// Never rebindable (menus/system): Escape (pause/back), Enter (start/confirm), Tab (focus, MP scoreboard).
// Debug keys stay hard-wired but count as conflicts if bound: B, M, N, C, I, P (perf.js), Shift+H (Ace Hunt toggle).
export const RESERVED = new Set(['Escape', 'Enter', 'NumpadEnter', 'Tab']);
export const DEBUG_CODES = new Set(['KeyB', 'KeyM', 'KeyN', 'KeyC', 'KeyI', 'KeyP']);
/** Conflicts: one code bound to two actions, or to a debug key → [{ code, actions }] for the UI to flag. */
export function conflicts(bindings) {
    const by = new Map();
    for (const [action, codes] of Object.entries(bindings)) for (const c of codes) by.set(c, [...(by.get(c) ?? []), action]);
    return [...by].filter(([c, a]) => a.length > 1 || DEBUG_CODES.has(c)).map(([code, actions]) => ({ code, actions }));
}
```

- The default bindings above reproduce today's keys exactly (`input.js:84-91`, `index.html:160`).
- `flight.js` changes from `keys.w` to `keys.throttleUp` and so on. With all false, `updatePhysics` is identical, so the trace is exact.
- `camera.js` orbit uses `keys.rollLeft || keys.yawLeft`, etc.
- Mouse buttons (LMB gun, RMB missile) can stay fixed (optional per Discretion).
- **Labels:** use `navigator.keyboard?.getLayoutMap?.()` when present (Chromium, secure context). Otherwise use a static table (`KeyW` → `W`, `ArrowUp` → `↑`, `Space` → `Space`). Display with `textContent` only.
- **Capture UI:** "press a key" mode listens in the capture phase on `document` and calls `stopPropagation()` + `preventDefault()`. Escape cancels, Backspace clears. Ignore `e.repeat`. Refuse RESERVED.
- Keep the generated controls list (start menu `<details>`, `#instructions`) **built from the bindings**, which fixes the P3.2 doc drift (FEATURES.md).

### Pattern 5: Menu navigation by pad, family-aware confirm/back
**What:** `session.js` `activeMenu()` (`session.js:32-40`) knows settings, hangar, start, paused and game over. It does not know the MP dialogs (`#mp-rooms`, `#mp-lobby`). All of them are `.menu-screen[role="dialog"][aria-modal="true"]` [VERIFIED: src/mp/rooms.js:72-73, src/mp/lobby.js:14-15, src/ui/hangar.js:232].

Generalise:
- `activeMenu` = the open dialog with the highest z-index (settings 900 > hangar 850 > others 800).
- **Back** = dispatch `new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })` on the focused element. Every dialog already closes on Escape (`hangar.js:284`, `rooms.js:187`, `lobby.js:35`, `input.js:57`, pause via `input.js:71`), so one path serves all of them.
- **Adjust:** D-pad left/right on a focused `input[type=range]` calls `stepUp()`/`stepDown()` and dispatches `input`; on a `select` it changes `selectedIndex` and dispatches `input` + `change`. On Hangar tabs it already works through the arrow-key handler (`hangar.js:264`), if a synthetic `ArrowLeft/Right` keydown is dispatched.

Confirm and back by family (D-07):

| Family | Confirm | Back | Prompt labels (0/1/2/3, 4/5, 6/7, 8/9) |
|--------|---------|------|----------------------------------------|
| xbox / generic | 0 (A) | 1 (B) | A B X Y · LB RB · LT RT · View Menu |
| playstation | 0 (✕) | 1 (○) | ✕ ○ □ △ · L1 R1 · L2 R2 · Create/Share Options |
| steam (Deck glyphs) | 0 (A) | 1 (B) | A B X Y · L1 R1 · L2 R2 · View Menu |
| switch | **1 (A, right)** | **0 (B, bottom)** | B A Y X · L R · ZL ZR · − + |

In Chrome, standard index 0 on a Switch Pro is Nintendo **B** and index 1 is **A** [CITED: search summary of Chrome behaviour; consistent with Chromium `BUTTON_INDEX_PRIMARY` → B in `nintendo_controller.cc`]. Safari's mapping for Nintendo pads is **not verified** (Pitfall 9).

### Pattern 6: Controls in the career record (locked: career save)
**What:** Add an optional `controls` section to `emptyRecord()` / `sanitize()` / `applyDelta()` in `src/career/save.js`.
- `sanitize` builds a fresh object from known keys only (`save.js:90-112`), so an unhandled `controls` key would be **silently dropped**.
- FORMAT stays 1: `const FORMAT = 1, XP_MAX = 1e9, TALLY_MAX = 50, CALLSIGN_MAX = 24;` [VERIFIED: src/career/save.js:23].
- Delta semantics copy cosmetics: "cosmetics (replaces the given kinds)" (`save.js:138-139`) → `controls` replaces the given sub-sections (`keys`, `pad.<family>`, `touch`).

```javascript
// src/controls/schema.js — PURE (Node-testable, imported by career/save.js; no DOM, no THREE)
export const TOUCH_PRESETS = Object.freeze(['arcade', 'tilt', 'pro', 'hybrid']);
export const PAD_FAMILIES = Object.freeze(['xbox', 'playstation', 'switch', 'steam', 'generic']);
const CODE_RE = /^[A-Za-z0-9]{1,24}$/;                 // KeyW, ArrowUp, Space, Numpad8, ShiftLeft …
const num = (v, lo, hi, def) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def);
const bool = (v, def) => (typeof v === 'boolean' ? v : def);
export function cleanControls(raw) { /* own-props only; unknown actions/families dropped; ≤ 2 codes per action;
    touch: { preset ∈ TOUCH_PRESETS | null (null = chooser not yet shown), tune: { [preset]: { sensitivity, deadzone, invert, size, opacity } } };
    pad: { [family]: { layout ∈ ['arcade','classic'], swapSticks, invertPitch, invertYaw, sensitivity, deadzone } };
    keys: { [action]: [code…] } — every number clamped, every string matched by CODE_RE, keys in fixed order (exportCode is deterministic) */ }
```

`career.js` gains `controls()` / `setControls(patch)`, mirroring `setCosmetics` (`career.js:128-137`): pending replace → `emit()` → `scheduleFlush()`. Readers (`input.js`, `touch.js`) subscribe with `onCareerChange` (it already fires on import, restore and cross-tab `storage`). An import therefore swaps the controls live.

### Pattern 7: iOS motion permission, called synchronously in the tap
**What:** The existing code [VERIFIED: src/ui/touch.js:275-279] awaits `DeviceMotionEvent.requestPermission()` and only then calls `DeviceOrientationEvent.requestPermission()`. The second call happens after an `await`, possibly outside the transient user activation. Any rejection is reported as "denied".

```javascript
// In the Start / chooser-card click handler, before any await:
function askMotion() {
    const DME = window.DeviceMotionEvent;
    if (typeof DME?.requestPermission !== 'function') return Promise.resolve(window.isSecureContext ? 'granted' : 'insecure');
    return DME.requestPermission().catch(() => 'denied'); // called synchronously inside the gesture
}
// Orientation is only the fallback path: request it lazily, and only if no devicemotion data arrives.
```

- Ask from the **Start tap** (and the chooser's Tilt/Hybrid card) when the saved preset needs tilt (MOB-03 "asked from the Play tap"). `startGame()` is reached through `document` `click` (`session.js:149-151`), which is a valid activation on iOS.
- iOS caches the answer for the session/page and "denied" can stick until Safari is restarted or website data is cleared [CITED: discussions.apple.com/thread/255598032; search summary, MEDIUM].
- On denial: Arcade fallback plus the message "Tilt needs motion access: Settings → Safari → … or pick Arcade".

### Pattern 8: Input-mode tracker, prompts and the first-flight hint
**What:** `inputMode.js` sets the mode from the **last meaningful input**:
- `keydown` → `kbm`;
- `mousemove` beyond a few px → `kbm`;
- `touchstart` → `touch`;
- a pad button or axis beyond the dead zone → `pad:<family>`.

Prompts (pause hint line `index.html:136`, settings hint `index.html:192`, start-menu hint `index.html:165`, the first-flight hint) re-render on change.

**First-flight hint:**
- Shown once per input mode, on the first `startGame()` (and on the first switch to a new mode while flying).
- Dismissed by any confirm, by tap, or after N seconds of flight measured in **simulated** seconds (`state._gameElapsed`), not frames.
- Content: the 5–6 essential actions for that mode and preset, from the bindings and prompt tables.
- Store `hintsSeen` as a device-local setting (a string list with a `VALID` checker in `settings.js`), not in the career: it is about this device's inputs [recommendation].

### Pattern 9: Reduced motion as one predicate and one class
**What:** Add `reducedMotion: 'auto'` to settings `DEFAULTS` with an `ENUMS` table `{ auto, on, off }`. The ENUMS check uses `Object.hasOwn(table, value)` (`settings.js:31,49`).

```javascript
// settings.js (or core/motion.js)
const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => settings.reducedMotion === 'on' || (settings.reducedMotion === 'auto' && mq.matches);
const apply = () => document.body.classList.toggle('reduced-motion', reducedMotion());
mq.addEventListener?.('change', apply); onSettingChange(k => { if (k === 'reducedMotion') apply(); }); apply();
```

- `effects.js:65,70`: skip `moveCollectible` and `moveTube` when `reducedMotion()`. Hearts keep the bob (`effects.js:66`, `bobPhase`). Tubes stay at `home`.
- `camera.js:14`: `FAST_FOV` is computed **once at load** from the media query. Make it a function of `reducedMotion()`.
- CSS: duplicate each `@media (prefers-reduced-motion: reduce)` block (`style.css:676`, `968`, `1015`) as `body.reduced-motion …` selectors. Also calm `flight-warning-blink` and the parasite warning (`steps(1) infinite` blinks) and the conquered ticker.
- MP safety: the server and bots use pickup **origins** (`worldManifest.js:51-53` "Collectibles bob and swirl: their spawn point (origin) is the same on every client at any time"), so a static heart in one client is harmless [VERIFIED: src/mp/worldManifest.js:51-53].
- The golden trace runs with the OS preference off and the default `'auto'`, so the trace is unchanged.

### Anti-Patterns to Avoid
- **Reading `getGamepads()[0]`:** index 0 can be a phantom or virtual device (Steam's duplicate pads, a disconnected slot). Use the most recently used pad.
- **Label-based flight mapping for Nintendo:** keep flight positional on standard indices. Only confirm/back and prompt labels follow the family.
- **Requesting motion permission on load or from a timer:** it silently fails on iOS (PITFALLS.md).
- **Writing control choices in two stores:** new choices go in career `controls`. Existing `settings.invertPitch` / `touchWheels` stay where they are, with clear scope (Pitfall 2).
- **`innerHTML` with device strings:** `Gamepad.id` and layout-map labels are outside our control. Render them with `textContent`.
- **Frame-counted timers** for hints or low-power detection: rAF can be 30 fps (Low Power Mode). Use `rawDelta` / simulated seconds.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Physical key identity across layouts | `e.key` lowercasing (today) | `KeyboardEvent.code` + optional `getLayoutMap()` | `key` changes with layout, Shift and IME. `code` is the physical key |
| Pad button normalisation per brand | Per-device raw index tables | Browser standard mapping (`mapping === 'standard'`) + positional indices | Chrome already normalises Switch, Joy-Con and DS4. Raw tables break per OS and browser |
| Gyro aim | DeviceMotion of the pad / WebHID | Steam Input (gyro → right stick/mouse), documented (D-08) | Browsers don't expose pad IMU through the Gamepad API |
| Bundling to cut load time | A build step | `<link rel="modulepreload">` list + a check script | Constraint: no build step |
| Settings persistence | New ad-hoc localStorage keys | `settings.js` (device) / career `controls` (portable) | Validation, migration and export already exist |
| Menu focus traps | New per-dialog pad code | Generic `activeMenu()` + synthetic Escape/Arrow keydowns | Every dialog already handles the keyboard |

**Key insight:** almost every hard problem here (pad normalisation, gesture-gated permissions, safe areas) is solved by the platform once the right flag or call site is used. The work is wiring and verification, not algorithms.

## Runtime State Inventory

This is not a rename phase, but `keys` is refactored and settings gain new keys:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `localStorage.vibepilot_settings` (JSON of `DEFAULTS` keys; unknown keys ignored on load, `settings.js:24-34`). Career `vibepilot_career` (+ `_bak`, `_corrupt`, `_preimport`). | New settings keys get defaults automatically (load copies only `DEFAULTS` keys). Career: add `controls` to `sanitize` (a missing section → defaults). No data migration. |
| Live service config | None. The server never sees controls (verified: no `controls`/`keys` in `src/net`, `server`). | None |
| OS-registered state | Steam Input per-app controller template on the Deck (Chrome as a non-Steam game). It lives in Steam, not in git. | Documentation only (D-08): recommend the "Gamepad with Mouse Trackpad" template [CITED: gamingonlinux.com 2022-03 article]. |
| Secrets/env vars | None | None |
| Build artifacts | None (no build). A new `modulepreload` list in `index.html` is source and must be regenerated when imports change. | Add a check (script or probe) that the list equals the static SP graph |

## Common Pitfalls

### Pitfall 1: Breaking the golden aceTrace
**What goes wrong:** `aceTrace` (`tests/browser-probes.mjs`, `recordAceTrace`) imports `keys` from `./src/input.js`, sets every entry false, then runs `simulate(1)` 5400 times per tier. Any change to `flight.js` behaviour at zero input, any new `Math.random` draw in the simulation, or auto-throttle leaking into desktop shifts the trace.
**How to avoid:** keep `keys` exported. All new behaviour (auto-throttle, coordinated yaw, sensitivity) lives in `touch.js` / pad layouts, which produce exactly 0 with no device. Never call `Math.random` in input code. Run `npm run test:browser -- aceTrace` after every input refactor. **Never re-record** the fixture for this phase.
**Warning signs:** the first differing field is `x`/`qx` on sample 1–2 (player motion changed), or `draws` (a random draw was added).

### Pitfall 2: Double inversion of pitch
**What goes wrong:** `flight.js:75` multiplies keyboard **plus `_gpAxes.pitch`** (which already includes touch) by `settings.invertPitch ? -1 : 1`. A new per-preset or per-family invert stacks on top.
**How to avoid:** apply device inverts upstream (`touch.js`, pad layouts). Re-scope `settings.invertPitch` to "keyboard & mouse" (it also drives mouse steering, `flight.js:44`) by applying it only to the key term. Relabel it in Settings.

### Pitfall 3: `touch.js` persists a session override
**What goes wrong:** `enable()` sets `settings.mouseSteering = false; // session only` (`touch.js:82`). `setSetting` writes `JSON.stringify(settings)` (`settings.js:52`), so the next change of **any** setting saves `mouseSteering: false` permanently. A touchscreen laptop loses mouse steering after one touch. The Settings checkbox also shows the overridden value.
**How to avoid:** keep a separate session flag (e.g. `state._touchActive`) and read `settings.mouseSteering && !touchActive` in `flight.js:29`, `main.js:108`, `session.js:51` and `splash.js:60`. Cover it in the settings audit probe.

### Pitfall 4: Safe-area insets are 0 on iOS today
**What goes wrong:** `index.html:5` is `<meta name="viewport" content="width=device-width, initial-scale=1.0">` (no `viewport-fit=cover`). `style.css` uses `env(safe-area-inset-left/right)` (`:884-905`), but WebKit evaluates `env()` to 0 unless the page opts into cover [CITED: webkit.org/blog/7929/designing-websites-for-iphone-x/]. Today Safari letterboxes landscape instead. After adding `cover`, every HUD edge element must be padded: `#player-stats`, minimap, `#ammo-hud`, `#objective`, `.tc-system`, wheels/stick bottom (the home indicator: `bottom: max(20px, env(safe-area-inset-bottom))`), and the menus.
**Warning signs:** HUD clipped under the notch in screenshots. A wheel touch near the bottom edge triggers the iOS home gesture.

### Pitfall 5: The rotate prompt is hidden under menus
**What goes wrong:** `.tc-rotate` is inside `#touch-controls` (`z-index: 30`, `style.css:873`). The start menu, pause and settings are `.menu-screen` at `z-index: 800`/`900`. On a phone in portrait at the start menu (the first-launch chooser!), the prompt is covered.
**How to avoid:** move the rotate prompt into its own top-level layer (`z-index` above all menus, e.g. 2000), shown for `body.touch` in `(orientation: portrait)`. The verified probe shows the media query works at 390×844 with `hasTouch`.

### Pitfall 6: Back-swipe and back button leave the flight
**What goes wrong:** `restart()` and "Main menu" use `location.assign` (`session.js:88-109`). Each one adds a history entry, so an iOS edge-swipe or the Android back gesture returns to the previous game page (losing the run). iOS Safari's edge swipe can be suppressed only partly with `touchstart` `preventDefault` near the edges (`{ passive: false }`) [CITED: medium.com/@joelmalone/prevent-edge-swipe-gestures-in-your-html-game-but-only-in-safari-fba815a529a2]. Android's system back can't be blocked.
**How to avoid:**
- Use `location.replace` for restart, replay and main menu, so no back target is created inside the game.
- On `startGame()` (a user gesture, so Chrome's history intervention doesn't skip it [CITED: Chromium history_manipulation_intervention.md]), `history.pushState({ vpFlight: 1 }, '')`.
- On `popstate` while flying: `setPaused(true)` and push again, so back = pause.
- Add an edge `touchstart` guard (left/right about 24 px plus the safe-area inset) on `body.touch`.

### Pitfall 7: iOS motion permission lost to an await
See Pattern 7. Also: permission needs a secure context. On LAN, use `npm run mp-server -- --tls` (`server.mjs:1156` "serve https:// with a self-signed certificate"); `http://192.168.x.x` gives `isSecureContext === false` (PITFALLS.md). Chrome and Firefox may also gate the Gamepad API to secure contexts [CITED: hacks.mozilla.org/2020/07/securing-gamepad-api/; Chromium status MEDIUM]. So test pads over `--tls` or localhost too.

### Pitfall 8: Steam Deck delivers no pad, or double input
**What goes wrong:**
- In Game Mode, Chrome added as a non-Steam game gets a Steam Input template. With the "Web Browser" template, the controls emulate mouse and keyboard, and the Gamepad API sees no pad.
- With "Gamepad with Mouse Trackpad" the pad appears [CITED: gamingonlinux.com/2022/03/chrome-on-steam-deck-now-supports-the-deck-controller…]. Flatpak Chrome also needs `flatpak --user override --filesystem=/run/udev:ro com.google.Chrome`.
- In Desktop Mode, "lizard mode" maps the D-pad to arrow keys, A to Enter and B to Esc [CITED: blogs.gnome.org/alicem/2024/10/24/…]. If both lizard keys and the virtual pad reach the page, a menu press may activate twice (Enter click + pad confirm).
**How to avoid:** document the Deck setup (D-08 doc task). Dedupe in `inputMode`/session: ignore a keyboard Enter/Escape that arrives within about 150 ms of the same pad action [ASSUMED mitigation; needs Deck UAT].
Also: Steam re-creates its virtual pad on every app launch in Game Mode (steam-for-linux issue #13665). Handle `gamepaddisconnected`/`gamepadconnected` gracefully (Pattern 2).

### Pitfall 9: Nintendo A/B on Safari and through Steam Input
**What goes wrong:**
- WebKit binds `GCInputButtonA` → bottom (index 0) with no Nintendo special-casing [VERIFIED: WebKit `GameControllerGamepad.mm` fetched]. Whether Apple's framework reports the Switch Pro's physical A (right) or the bottom button as `buttonA` is **unverified**.
- Steam Input on PC/Deck presents a Switch Pro as an Xbox 360 pad (vendor `28de`), with its own "Nintendo layout" option.
**How to avoid:** the Settings **"Button prompts"** override (Auto/Xbox/PlayStation/Nintendo/Steam Deck), which also selects the confirm/back convention. Put an owner UAT item on iPhone/iPad with a Switch Pro and Joy-Cons.

### Pitfall 10: Windows XInput hides the brand
**What goes wrong:** in Chrome/Edge on Windows, XInput pads read `Xbox 360 Controller (XInput STANDARD GAMEPAD)`. In Firefox they read `xinput`. A DualSense driven through Steam or DS4Windows looks like Xbox.
**How to avoid:** treat these as `xbox` and rely on the manual override (Pitfall 9).

### Pitfall 11: Settings dialog overflow on phones
**What goes wrong:** the dialog is one long column (`index.html:169-193`, `#settings-dialog label { min-width: min(340px, 90vw) }`). Adding Controls (keyboard list, pad and touch sliders) at 844×390 makes it very long. Touch-only sections already append (`touch.js:248-264`).
**How to avoid:** sections that show only for the relevant input (e.g. `<details>` groups or simple tabs: Game · Controls · Display). Then check in a probe at 844×390: no horizontal overflow (`scrollWidth <= clientWidth`), every `[data-setting]` reachable by scrolling, and the Done button visible after `scrollIntoView`.

### Pitfall 12: Rebind capture leaks into game shortcuts
**What goes wrong:** the document `keydown` handler (`input.js:54-92`) toggles hitboxes, night and so on. While capturing a binding, those fire.
**How to avoid:** capture in the capture phase with `stopImmediatePropagation()`. Settings open already short-circuits (`input.js:57` `if (settingsOpen()) { … return; }`), so if capture lives in the Settings dialog this is mostly covered. Verify it in the rebind probe.

### Pitfall 13: modulepreload pulling MP code into SP
**What goes wrong:** a generated preload list that includes `src/mp/*` or `src/net/*` makes the `spNoMp` probe fail (it counts requests to `/src/(mp|net)/`).
**How to avoid:** generate the list from the **static** graph of `src/main.js` only (the dynamic `import('./mp/index.js')` is excluded). Add a check that no entry matches `/src\/(mp|net)\//`.

### Pitfall 14: Career sanitize drops controls
**What goes wrong:** `sanitize()` (`save.js:91-112`) whitelists keys. `exportCode` relies on a fixed key order for determinism (`save.js:305`).
**How to avoid:** `cleanControls` returns objects in a fixed key order. Add tests in `tests/career.mjs` (Node, `npm run test:sim`): round trip, hostile input (`__proto__`, huge arrays, NaN), import into an older client (drops controls, keeps xp).

### Pitfall 15: Low Power Mode at 30 fps
**What goes wrong:** iOS throttles rAF (and CSS animations) to about 30 fps in Low Power Mode, and there is no API to detect it [CITED: popmotion.io/blog/20180104-when-ios-throttles-requestanimationframe/; github.com/pixijs/pixijs/discussions/7079].
**State today:** the simulation is frame-rate independent. `main.js:73` `dt = Math.min(rawDelta * TARGET_FPS, 6)`, and `simulation.js` sub-steps at `MAX_SIM_STEP = 1` [VERIFIED: src/game/simulation.js:18]. The renderer uses the default pixel ratio 1 (`scene.js:29-30`, no `setPixelRatio`), so it is already cheap.
**How to handle (MOB-03):**
1. A watcher measures the median frame interval over about 5 s of flight. When it stays ≥ 30 ms on a touch device, show one local notification (no repeated nags).
2. Verify that game speed in simulated seconds per real second is unchanged at 30 fps (a probe with throttled rAF).
3. Make sure no new hint or tuning logic counts frames.

## Code Examples

### Playwright: per-probe context options (runner change)
The runner creates every page with `browser.newPage({ viewport: { width: 1440, height: 900 } })` [VERIFIED: tests/browser-probes.mjs, runner loop]. Add an optional `probe.context` that is passed to `browser.newContext(...)`:

```javascript
// tests/browser-probes.mjs runner (sketch)
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...(probe.context ?? {}) });
const page = await ctx.newPage();
// … existing goto/probe …
await ctx.close();
// A phone probe:
// phonePresets: Object.assign(async page => {…}, { context: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, query: '' })
```

Verified this session with system Chrome + playwright-core 1.63 [VERIFIED: scratch run]:
- `hasTouch: true` → `matchMedia('(pointer: coarse)')` is true and `body.touch` is set (overlay enabled).
- 390×844 + `hasTouch` → `(orientation: portrait)` matches and `.tc-rotate` is `display: block`.
- `reducedMotion: 'reduce'` context option → `(prefers-reduced-motion: reduce)` matches.
- `new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x, y, z } })` dispatched on `window` reaches listeners.
- `new Touch({ identifier, target, clientX, clientY })` constructs.
- `http://127.0.0.1` is a secure context (tilt path reachable).
- A gamepad stub from `addInitScript` (`navigator.getGamepads = () => [pad, null, null, null]`) is read by `pollGamepad`: setting `axes[3] = 1` gave `_gpAxes.pitch === 1`.

### Gamepad stub (init script) with per-frame mutation
```javascript
init: () => {
    const mk = id => ({ id, index: 0, connected: true, mapping: 'standard', timestamp: 0,
        axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) });
    window.__pads = [mk('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)'), null, null, null];
    navigator.getGamepads = () => window.__pads;
    window.__press = (i, on = true) => { const b = window.__pads[0].buttons[i]; b.pressed = on; b.value = on ? 1 : 0; };
}
// probe: __press(1) → two rAFs → __press(1, false) → expect the focused menu button activated (Switch confirm = index 1)
```

### iOS permission stub
```javascript
init: () => { window.__permCalls = 0; DeviceMotionEvent.requestPermission = () => { window.__permCalls++; return Promise.resolve('granted'); }; }
// probe: choose the Tilt preset, tap Start via page.touchscreen.tap(x, y) → expect __permCalls === 1 and tilt active
```

### Multi-touch (stick + GUN together) via CDP
```javascript
const cdp = await page.context().newCDPSession(page);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 95, y: 300, id: 1 }, { x: 640, y: 330, id: 2 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 95, y: 250, id: 1 }, { x: 640, y: 330, id: 2 }] });
// read touchAxes from ./src/ui/touch.js: pitch ≠ 0 and shoot === true
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
```
[ASSUMED: CDP `Input.dispatchTouchEvent` with multiple touchPoints works in this headless setup. Single-touch `page.touchscreen.tap` is standard Playwright.]

### Throttled rAF (Low Power Mode simulation)
```javascript
init: () => { const raf = window.requestAnimationFrame.bind(window); let last = 0;
    window.requestAnimationFrame = cb => raf(function tick(t) { if (t - last >= 33) { last = t; cb(t); } else raf(tick); }); }
// probe: like `grace` — simulated seconds advanced ≈ wall-clock seconds while flying
```

## Settings Audit (POL-03 starting inventory)

`DEFAULTS` [VERIFIED: src/core/settings.js:6-17, verbatim]:
```
volume: 0.9, muted: false, mouseSteering: MOUSE_STEERING, invertPitch: false, showReferencePanels: true,
difficulty: 'normal', aceHunt: true, freakyMode: false, timeOfDay: 'day', touchWheels: 'pitch,yaw,throttle,roll'
```

| Setting | Applies immediately via | Persists | UI | Audit note |
|---------|------------------------|----------|-----|------------|
| volume | `audio.js:32` listener (`masterGain`) | yes | range | ok. Probe: gain value changes |
| muted | `audio.js` listener; V key | yes | checkbox | ok |
| mouseSteering | read live (`flight.js:29`, `main.js:108`); `session.js:144` refresh | yes, **but polluted by `touch.js:82`** | checkbox | Pitfall 3 |
| invertPitch | read live (`flight.js:44,75`) | yes | checkbox | re-scope to keyboard/mouse (Pitfall 2) |
| showReferencePanels | `session.js:141` | yes | checkbox | ok (existing probe) |
| difficulty | read live (`difficulty()`), `session.js:142` | yes | select + start toggle | ok |
| aceHunt | `rival.js:84` listener | yes | checkbox + Shift+H | ok |
| freakyMode | `quests.js:267` listener; `session.js:143` | yes | checkbox + start toggle | ok |
| timeOfDay | `world/sky.js:104` listener, T key, touch ☾ | yes | select | the touch ☾/☀ glyph only updates on tap (`touch.js:146`). Sync it on setting change |
| touchWheels | `touch.js:262` | yes | touch-only selects | becomes the "Pro dual-wheels" preset's mapping |
| **new** reducedMotion | Pattern 9 | yes | select (Auto/On/Off) | POL-01 |
| **new** hintsSeen | — | yes | "Show controls hint again" button | POL-02 |
| **new** promptStyle | prompts re-render | yes | select (Auto/Xbox/PlayStation/Nintendo/Steam Deck) | Pitfalls 9/10. Device-local (it describes this device) |

The existing `settings` probe covers only invertPitch, volume and showReferencePanels. Extend it into a table-driven loop over every `[data-setting]`: change → check the live effect → reload → check the persisted value → reset defaults.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Firefox: Switch Pro garbage on Windows | Parsed natively, maps correctly | Firefox 155 (Windows) [CITED: bugzilla.mozilla.org/show_bug.cgi?id=1704419] | Firefox/Windows Switch Pro now usable. Firefox on other OSes is unverified |
| Gamepad API on any origin | Secure-context gating (Firefox; Chrome partially) | 2020–2021 [CITED: hacks.mozilla.org/2020/07/securing-gamepad-api/] | Test pads over https/localhost |
| iOS without controller support for Nintendo | iOS 16+ supports Switch Pro and Joy-Cons via GameController | iOS 16 (2022) [CITED: 9to5mac.com/2022/06/06/ios-16-game-controllers-nintendos-joy-cons/] | PAD-02 on a phone is possible on iPhone too |

**Deprecated/outdated:**
- `window.orientation` (used as a fallback in `touch.js:180`): deprecated. Keep it only as a fallback behind `screen.orientation?.angle`.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Steam Deck heuristic: Linux UA + 1280×800 screen + vendor `28de` | Pattern 1 | Wrong glyphs (letters match Xbox anyway). The override covers it |
| A2 | Sony vendor `054c` and DS4/DualSense product ids; Microsoft `045e` | Pattern 1 | PS pads shown as generic/Xbox. Name regexes still catch most |
| A3 | Safari reports Nintendo A/B positionally (index 0 = bottom) | Pitfall 9 | Confirm/back reversed on iPhone with Switch pads. Override + UAT |
| A4 | Requesting `DeviceOrientationEvent` permission after an await can fail on iOS | Pattern 7 | Low: the recommended change is safe either way |
| A5 | iOS permission persists per session; denial sticky until Safari restart/data clear | Pattern 7 | Message wording only |
| A6 | modulepreload browser support (Chrome 66+, Safari 17+, Firefox 115+) | Standard Stack | Older browsers just ignore the hint |
| A7 | Mobile RTT turns about 28 import levels into 2–4 s | Startup Baseline | Over- or understates the win. Measure with CDP throttling |
| A8 | CDP `Input.dispatchTouchEvent` multi-touch works in headless Chrome here | Code Examples | Fall back to synthetic `TouchEvent` dispatch (`Touch` ctor verified) |
| A9 | Desktop-mode lizard keys plus the virtual pad both reach the page (double activation) | Pitfall 8 | Unneeded dedupe code (harmless) |
| A10 | Auto-throttle cruise ≈ 0.75 × maxSpeed; Arcade yaw mix 0.2 | Pattern 3 | Tuning only. Adjust in UAT |
| A11 | Steam's Deck env var `SteamDeck=1` for Phase 7 | Pattern 1 | Phase 7 only |

## Open Questions (RESOLVED)

All six were settled after research (CONTEXT.md D-09..D-12, 2026-10-06) or by the planner within Claude's Discretion. CONTEXT.md wins on any conflict.

1. **Career FORMAT bump for `controls`? (RESOLVED → D-12)**
   - Control choices live in an additive, optional `controls` section of the career record **within save format 1** (no format bump). An older client simply drops the unknown section on its next write. Planned in 06-01.
2. **Face-button and D-pad assignments for Arcade (RESOLVED → D-09)**
   - Bottom (South, index 0) = napalm, left (West, 2) = laser, top (North, 3) and View/Select (8) = night/day, right (East, 1) left free in flight, Start (9) = pause; **the D-pad cycles the camera view (up/down) and the radar range (left/right) in flight**. In menus the bottom button confirms (the right button = Nintendo A on Switch controllers, per D-07). Planned in 06-05 (flight) and 06-06 (menus).
3. **Where does the Controls UI live? (RESOLVED — planner, Claude's Discretion)**
   - Settings → a Controls group (keyboard bindings, gamepad layout and tuning, touch preset sliders). The Hangar stays the cosmetics/pilot screen. Planned in 06-02 (touch), 06-04 (keyboard), 06-05 (gamepad), grouped for phones in 06-09.
4. **First-launch chooser trigger (RESOLVED — planner, D-04)**
   - "Phone" = `body.touch` at load and career `controls.touch.preset === null`; the chooser shows over the start menu. An imported career that already has a preset skips it; closing the chooser without a pick stores Arcade (no nagging). Planned in 06-02.
5. **Gamepad support in MP dialogs (RESOLVED → D-10)**
   - Included: gamepad navigation extends to the multiplayer room picker, create-room dialog and lobby through the generic `activeMenu()`, with an `mp-browser` check. Planned in 06-06.
6. **Real-device verification (RESOLVED → end-of-phase UAT on the owner's devices)**
   - iPhone Safari (motion permission, safe areas, back-swipe, Low Power Mode), Steam Deck in Game Mode and Desktop Mode, and Switch Pro / Joy-Cons on PC, Steam Deck and phone. Collected from the plans' `<human-check>` items at end of phase (`human_verify_mode: end-of-phase`); setup steps documented in README (06-10).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | tests, scripts | ✓ | v24.19.0 | — |
| Google Chrome (system) | `test:browser` via `BROWSER_PATH` | ✓ | `C:/Program Files/Google/Chrome/Application/chrome.exe` | — |
| playwright-core | probes | ✓ | node_modules (`^1.63.0`) | — |
| `npm run mp-server -- --tls` (selfsigned) | LAN phone tilt tests | ✓ (code present, `server.mjs:1156`) | — | — |
| iPhone / Android phone, Steam Deck, Switch Pro / Joy-Cons | UAT (MOB-03, PAD-01/02) | owner devices (not probeable) | — | Headless stubs for logic; owner UAT for real behaviour |

**Missing dependencies with no fallback:** none for automated work. Real-device checks need the owner (end-of-phase UAT).

## Validation Architecture

(`workflow.nyquist_validation` is `false` in `.planning/config.json`, but the orchestrator explicitly asked for this section.)

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Custom Playwright probe runner (`tests/browser-probes.mjs`) + Node scripts (`tests/career.mjs`, `tests/sim-headless.mjs`) |
| Config file | none. Probes are entries in the `probes` object, with optional `{ init, query }`. Add `context` (Wave 0) |
| Quick run command | `BROWSER_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" npm run test:browser -- <probe names>` |
| Full suite command | `npm run lint && npm run test:sim && BROWSER_PATH=… npm run test:browser` (+ `npm run test:mp && npm run test:mp-browser` if `session.js` menu changes touch MP dialogs) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| MOB-01 | Chooser shows on first touch launch; one tap sets preset; survives reload; pause switch works; default Arcade | browser probe (touch context) | `npm run test:browser -- phonePresets` | ❌ Wave 0 |
| MOB-02 | Sliders change `touchAxes` scaling, dead zone, invert; CSS vars change size/opacity; persisted per preset | browser probe | `npm run test:browser -- touchTuning` | ❌ |
| MOB-03 | Start tap calls `requestPermission` once (stub); denial → Arcade fallback; `viewport-fit=cover` present and HUD uses insets; rotate prompt above menus in portrait; `popstate` while flying → paused; restart uses replace; sim speed correct at 30 fps rAF | browser probes | `npm run test:browser -- phoneHardening lowPower` | ❌ |
| PC-01 | Rebind via capture; `keys.<action>` follows the new code; conflict flagged; reload keeps it; reset restores defaults; Escape not bindable | browser probe | `npm run test:browser -- rebind` | ❌ |
| PAD-01 | Stub `Microsoft X-Box 360 pad 0 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)` + 1280×800 Linux UA → family steam, Deck labels (L1/R1…), Arcade axes drive `_gpAxes`, menu nav works | browser probe | `npm run test:browser -- padDeck` | ❌ |
| PAD-02 | Stub Switch Pro and "Joy-Con L+R" (`200e`) and a single Joy-Con: index 1 confirms, index 0 backs in menus; Nintendo prompt labels; flight works | browser probe | `npm run test:browser -- padSwitch` | ❌ |
| PAD-03 | `inputMode` switches kbm → touch → pad:playstation; prompts and hint text change | browser probe | `npm run test:browser -- prompts` | ❌ |
| PAD-04 | Per-family dead zone, sensitivity, invert, swap saved in career `controls.pad.<family>`; reload keeps; another family unaffected | browser probe + Node | `npm run test:browser -- padTuning` / `npm run test:sim` | ❌ / extend `tests/career.mjs` |
| PAD-* | Most recently used pad picked over index 0 | browser probe | `npm run test:browser -- padActive` | ❌ |
| POL-01 | Setting On (and the context `reducedMotion: 'reduce'` with Auto): tube position constant, heart XZ constant while Y bobs; FAST_FOV reduced; `body.reduced-motion` set; boss vignette animation none | browser probe | `npm run test:browser -- reducedMotion` | ❌ |
| POL-02 | `perf` timings record firstFrame + worldReady; hint shows once per mode, dismissible, not again after reload; modulepreload list = static SP graph, no mp/net | browser probe + script | `npm run test:browser -- firstFlightHint startupTimings` + `npm run check` (or a `preloadList` probe) | ❌ |
| POL-03 | Every `[data-setting]`: change → live effect → persisted → default exists; dialog fits 844×390 (no horizontal overflow, Done reachable); mouseSteering not polluted by touch | browser probe | `npm run test:browser -- settings settingsPhone` | ✅ `settings` (extend) / ❌ `settingsPhone` |
| (gate) | Golden trace unchanged; SP loads no mp/net | existing probes | `npm run test:browser -- aceTrace spNoMp` | ✅ |
| (career) | `cleanControls` sanitises hostile input; round trip via export code; old-client drop | Node | `npm run test:sim` | ✅ `tests/career.mjs` (extend) |

### Sampling Rate
- **Per task commit:** `npm run lint` + the probes named in the task + `aceTrace spNoMp` whenever `input.js`, `flight.js`, `effects.js`, `camera.js` or `index.html` changed.
- **Per wave merge:** `npm run test:sim && npm run test:browser` (full).
- **Phase gate:** full suite green + `npm run test:mp && npm run test:mp-browser` (session/menu changes reach MP dialogs) before `/gsd-verify-work`, then the owner UAT list.

### Wave 0 Gaps
- [ ] `tests/browser-probes.mjs`: runner support for `probe.context` (newContext per probe, closed after), so probes can use `hasTouch`/`isMobile`/viewport/`reducedMotion`.
- [ ] Shared helpers in the probe file: `padStub(id)`, `press(i)`, `cdpTouch(page, points)`, `permStub`, `throttleRaf(ms)`.
- [ ] `tests/career.mjs`: `cleanControls` cases.
- [ ] A preload-list check (`scripts/check.mjs` addition or a probe) comparing the `index.html` list with the static import graph of `src/main.js` (excluding the dynamic `./mp/index.js`).
- [ ] Owner UAT checklist file for real devices (iPhone Safari, Android Chrome, Steam Deck Game + Desktop Mode, Switch Pro/Joy-Con on PC, Deck and phone).

## Security Domain

`security_enforcement: true`, ASVS level 1. A client-only game with no auth. The attack surface is **untrusted data entering the client**: imported career codes (now carrying `controls`), `Gamepad.id` strings, and keyboard layout labels.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes | `cleanControls` whitelist: known actions, families and presets only; `CODE_RE` for key codes; numbers clamped; ≤ 2 codes per action. `decodeCode` already refuses `__proto__`/`constructor`/`prototype` keys and own `toString`/`valueOf` (`save.js:327`) |
| V6 Cryptography | no | (export code checksum is integrity only, FNV-1a, unchanged) |
| V14 / output encoding (DOM) | yes | `textContent` for `Gamepad.id`, key labels and preset names. No `innerHTML` with device or import data |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Hostile export code with oversized or polluted `controls` | Tampering / DoS | `CODE_MAX` 64 KB (existing) + `cleanControls` caps + fixed-order fresh objects |
| HTML in a pad name shown in Settings ("Connected: …") | Tampering (XSS) | `textContent` only |
| History trap abuse (back button never leaves) | Repudiation/UX | Trap only while flying, pause on the first back, and let a second back from the pause menu leave (no loop) |
| Motion permission prompt spam | UX | Ask only from explicit taps (Start with a tilt preset, the chooser card, the TILT button) |

## Sources

### Primary (HIGH confidence)
- Codebase, read this session: `src/input.js`, `src/ui/touch.js`, `src/core/settings.js`, `src/core/storage.js`, `src/game/session.js`, `src/player/flight.js`, `src/player/camera.js`, `src/main.js`, `src/game/simulation.js`, `src/effects/effects.js`, `src/entities/tubes.js`, `src/entities/collectibles.js`, `src/career/save.js`, `src/career/career.js`, `src/ui/hangar.js`, `src/ui/motionIndicator.js`, `src/mp/worldManifest.js`, `index.html`, `style.css`, `tests/browser-probes.mjs`, `package.json`.
- Scratch Playwright runs this session (startup timings; touch/motion/gamepad/reduced-motion emulation).
- Chromium `device/gamepad/nintendo_controller.cc` (raw.githubusercontent.com/chromium/chromium/main/…): Joy-Con composite and single Joy-Con remap.
- WebKit `Source/WebCore/platform/gamepad/cocoa/GameControllerGamepad.mm`: Safari id format and A/B/X/Y binding.

### Secondary (MEDIUM confidence)
- [Bugzilla 1704419: Nintendo Switch gamepad support (Firefox 155)](https://bugzilla.mozilla.org/show_bug.cgi?id=1704419)
- [Gamepad id strings across browsers (gist)](https://gist.github.com/Enichan/de1618d2c481523bd0c1123800bfe747)
- [Steam Deck, HID, and libmanette adventures (GNOME blog)](https://blogs.gnome.org/alicem/2024/10/24/steam-deck-hid-and-libmanette-adventures/)
- [Chrome on Steam Deck supports the Deck controller (GamingOnLinux)](https://www.gamingonlinux.com/2022/03/chrome-on-steam-deck-now-supports-the-deck-controller-with-geforce-now-working/)
- [steam-for-linux #13665: virtual pad recreated per launch](https://github.com/ValveSoftware/steam-for-linux/issues/13665)
- [MDN Gamepad.timestamp](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad/timestamp), [MDN getGamepads](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/getGamepads), [web.dev gamepad](https://web.dev/articles/gamepad)
- [Securing Gamepad API (Mozilla Hacks)](https://hacks.mozilla.org/2020/07/securing-gamepad-api/), [Chromium issue 40221455](https://issues.chromium.org/issues/40221455)
- [Chromium history manipulation intervention](https://chromium.googlesource.com/chromium/src/+/main/docs/history_manipulation_intervention.md)
- [Prevent edge-swipe gestures in Safari (Joel Malone)](https://medium.com/@joelmalone/prevent-edge-swipe-gestures-in-your-html-game-but-only-in-safari-fba815a529a2), [pqina: blocking navigation gestures on iOS](https://pqina.nl/blog/blocking-navigation-gestures-on-ios-13-4/)
- [When iOS throttles requestAnimationFrame (Popmotion)](https://popmotion.io/blog/20180104-when-ios-throttles-requestanimationframe/), [pixijs discussion 7079](https://github.com/pixijs/pixijs/discussions/7079)
- [Apple discussions: re-request DeviceMotion after cancel](https://discussions.apple.com/thread/255598032), [MDN requestPermission](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static)
- [iOS 16 adds Nintendo controller support (9to5Mac)](https://9to5mac.com/2022/06/06/ios-16-game-controllers-nintendos-joy-cons/)
- [WebKit: Designing websites for iPhone X (viewport-fit, env())](https://webkit.org/blog/7929/designing-websites-for-iphone-x/)

### Tertiary (LOW confidence)
- Search-summary claims on the Chrome secure-context status of the Gamepad API (conflicting reports).
- Steam Deck detection heuristics and lizard/virtual-pad double input (A1, A9).

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. No new packages; the APIs are already in use in the codebase.
- Architecture: HIGH. Built on verified code seams (`keys`, `_gpAxes`, `touchAxes`, `sanitize`, `activeMenu`).
- Pad detection: MEDIUM. Chrome is verified from source; Safari, Steam Input and Windows XInput are partly assumed. A manual override mitigates.
- Mobile hardening: MEDIUM. The defects are verified in code; iOS runtime behaviour needs owner UAT.
- Startup: MEDIUM. Baseline measured locally; the mobile-network gain is estimated.

**Research date:** 2026-10-06
**Valid until:** about 2026-11-05 (browser gamepad and iOS behaviours change with releases; the codebase facts hold until the files change)
