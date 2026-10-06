# Phase 6: Controls and First-Run Polish - Pattern Map

**Mapped:** 2026-10-06
**Files analyzed:** 27 (13 new, 14 modified)
**Analogs found:** 25 / 27 (all paths git-tracked on `master`)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `src/controls/schema.js` (NEW) | utility (pure validator) | transform | `src/career/catalog.js` `cleanCosmetics` (l.102-110) + `src/career/save.js` helpers (l.47-55) | exact |
| `src/controls/controls.js` (NEW) | store | event-driven | `src/career/career.js` `setCosmetics` (l.128-137) | exact |
| `src/controls/keymap.js` (NEW) | utility (pure) | transform | `src/core/settings.js` DEFAULTS/VALID tables (l.6-22) | role-match |
| `src/controls/padFamily.js` (NEW) | utility (pure) | transform | `src/career/save.js` `cleanCallsign` (l.57-62) | partial |
| `src/controls/padLayouts.js` (NEW) | utility (pure) | transform | `src/input.js` `pollGamepad` (l.110-148) | exact (logic source) |
| `src/controls/inputMode.js` (NEW) | service | event-driven | `src/core/settings.js` `onSettingChange` listeners (l.37-39) + `src/input.js` window listeners (l.38-50) | role-match |
| `src/controls/prompts.js` (NEW) | utility (pure tables) | transform | `src/ui/touch.js` `SLOTS`/`AXES` tables (l.47-49) | partial |
| `src/ui/controlsSettings.js` (NEW) | component (settings section) | request-response | `src/ui/touch.js` `buildLayoutPicker` (l.248-264) | exact |
| `src/ui/presetChooser.js` (NEW) | component (modal) | request-response | `src/ui/hangar.js` `openHangar` (l.220-291) | exact |
| `src/ui/firstFlightHint.js` (NEW) | component (overlay) | event-driven | `src/ui/motionIndicator.js` (whole, 31 lines) | role-match |
| `src/ui/phoneGuard.js` (NEW) | middleware (browser guard) | event-driven | `src/input.js` blur/visibility listeners (l.48-50) + `session.js` restart (l.103-109) | partial |
| `scripts/preload-list.mjs` / `scripts/check.mjs` addition | config/test script | batch / file-I/O | `scripts/check.mjs` (whole, 30 lines) | exact |
| UAT checklist doc + README Controls/Steam Input section | docs | — | `README.md` § Controls | n/a |
| `src/input.js` (MOD) | controller (input) | event-driven | itself | — |
| `src/ui/touch.js` (MOD) | component | event-driven | itself | — |
| `src/core/settings.js` (MOD) | config store | CRUD | itself | — |
| `src/career/save.js` (MOD) | model | CRUD/transform | itself (`sanitize` / `applyDelta` cosmetics) | — |
| `src/career/career.js` (MOD) | store | event-driven | itself (`setCosmetics`) | — |
| `src/game/session.js` (MOD) | controller (menus) | request-response | itself (`activeMenu`, `menuNavigate`) | — |
| `src/player/flight.js` (MOD) | physics | transform | itself l.18, 31-32, 75-77 | — |
| `src/player/camera.js` (MOD) | physics/render | transform | itself l.14, 25-28 | — |
| `src/effects/effects.js` (MOD) | effects | transform | itself l.61-75 | — |
| `src/ui/mapPicker.js` (MOD, `goToMap` l.22-27) | utility | request-response | `session.js` restart | — |
| `src/main.js` (MOD, perf timings) | entry | — | itself l.54-69 | — |
| `index.html`, `style.css` (MOD) | config/markup | — | itself | — |
| `tests/browser-probes.mjs` (MOD) | test | — | itself (runner l.1459-1478, `settings` probe l.169-183) | exact |
| `tests/career.mjs` (MOD) | test | — | itself (l.1-25 harness) | exact |

## Pattern Assignments

### `src/controls/schema.js` (pure validator) — analogs `src/career/catalog.js`, `src/career/save.js`

Must be PURE (Node-importable by `tests/career.mjs`; no DOM, no THREE). Copy the own-prop helpers from `save.js` l.47-55:
```javascript
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const obj = v => (isObj(v) ? v : {});
/** Own properties only: a damaged or hostile record can't reach anything through its prototype. */
const own = (o, k) => (isObj(o) && Object.hasOwn(o, k) ? o[k] : undefined);
const count = (v, max = Number.MAX_SAFE_INTEGER) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.floor(Math.max(0, v))) : 0);
```
Fixed-key-order "iterate the DEFAULTS, read only known keys" pattern from `catalog.js` l.102-110:
```javascript
export function cleanCosmetics(c, rank) {
    const r = clampRank(rank), out = {};
    for (const [kind, def] of Object.entries(DEFAULT_COSMETICS)) {
        const id = c && typeof c === 'object' ? c[kind] : undefined;
        const found = typeof id === 'string' && COSMETICS[kind].find(i => i.id === id);
        out[kind] = found && found.unlock <= r ? id : def;
    }
    return out;
}
```
`cleanControls` = same shape: loop `TOUCH_PRESETS`, `PAD_FAMILIES`, `HELD_ACTIONS+TAP_ACTIONS` in fixed order (determinism of `exportCode`, Pitfall 14). Exported constants frozen: `Object.freeze([...])` like `save.js` l.24-25 (`KILL_KINDS`, `WEAPON_KEYS`). Reuse the `FORBIDDEN_KEYS` idea (`save.js` l.28). Keymap DEFAULT_BINDINGS must live where `schema.js` can import it without DOM (either here or in pure `keymap.js`).

### `src/career/save.js` (MOD) — add `controls`
- `sanitize` (l.92-112): add `controls: cleanControls(own(r, 'controls')),` to the returned literal (fixed position, e.g. after `cosmetics`). Keep `FORMAT = 1` (l.23, D-12).
- `emptyRecord()` (l.64ff): add `controls: cleanControls(undefined)`.
- `applyDelta` (l.140-160): copy the cosmetics replace rule:
```javascript
const cos = own(d, 'cosmetics');
if (isObj(cos)) for (const kind of Object.keys(r.cosmetics)) if (typeof own(cos, kind) === 'string') r.cosmetics[kind] = cos[kind];
```
→ `const ctl = own(d, 'controls'); if (isObj(ctl)) r.controls = cleanControls({ ...r.controls, ...ctl-subsections });` (replace given sub-sections `keys`, `touch`, `pad.<family>`).
- Header doc comment (l.1-15) lists record fields — add `controls`.

### `src/career/career.js` (MOD) + `src/controls/controls.js` (NEW store)
Analog `setCosmetics` (career.js l.128-137):
```javascript
export function setCosmetics(c) {
    const view = careerView();
    pending.cosmetics = cleanCosmetics({ ...view.cosmetics, ...(c && typeof c === 'object' ? c : {}) }, rankForXp(view.xp));
    emit();
    scheduleFlush();
}
```
Add `controls: null` to `newDelta()` (l.25-29) next to `cosmetics: null`; add `setControls(patch)` identical in shape; update header list (l.6-14). `controls.js` is a thin view: `controls()` = `careerView().controls`; `onControlsChange` wraps `onCareerChange` (fires on import/restore/cross-tab storage). Respect `careerReadOnly()` (read-only still applies changes in memory, same as cosmetics).

### `src/controls/keymap.js` (pure) — analog `src/core/settings.js` tables
Frozen defaults + validator table style (settings.js l.6-22):
```javascript
const DEFAULTS = Object.freeze({ ... });
const ENUMS = { difficulty: DIFFICULTY_PRESETS, timeOfDay: TIME_OF_DAY };
const VALID = { touchWheels: v => v.split(',').sort().join() === 'pitch,roll,throttle,yaw' };
```
Default bindings must reproduce today's hard-wired keys in `input.js` l.21 + l.84-91 (`f` laser, `e` bomb, `r` missile, `q` flares, `x` napalm, `i` interceptors, `k` boss, `h`/Shift+H ace, `t` night, `v` mute; debug `b m n c`). Use RESEARCH Pattern 4 code verbatim.

### `src/input.js` (MOD) — refactor in place
- `keys` (l.21) becomes action-named; keep `export const keys` and all-false-at-rest (aceTrace iterates `Object.keys(keys)`). `clearHeldInput` (l.30-34) unchanged in shape.
- Replace `heldKey(e)` (l.36) with `actionForCode(e.code)` from keymap; keep the branch order of the keydown handler (l.54-92): settings-open short-circuit → awaitingStart → gameOver → splash → Escape → display toggles (`!e.repeat`) → paused → held → tap actions.
- Gamepad: replace `navigator.getGamepads()[0]` (l.111) with `pickActivePad(navigator.getGamepads())`; replace the axis block l.114-124 with `padLayouts` output; **Classic layout must equal l.114-124 byte-for-byte**:
```javascript
_gpAxes.yaw         = -dz(gp.axes[0]);
const ly             =  dz(gp.axes[1]);
_gpAxes.throttleUp   = ly < 0 ? -ly : 0;
_gpAxes.throttleDown = ly > 0 ?  ly : 0;
_gpAxes.roll  =  dz(gp.axes[2]);
_gpAxes.pitch =  dz(gp.axes[3]);
_gpAxes.shoot = (gp.buttons[7]?.value ?? 0) > 0.1;
```
- Edge detection pattern to keep (l.108, 128, 147): `const pressed = b => !!gp.buttons[b]?.pressed && !_gpPrev[b];` … `_gpPrev[i] = !!gp.buttons[i]?.pressed;` — make `_gpPrev` per-pad-index or reset on active-pad change.
- Menu block l.132-137: confirm/back indices come from family (switch: confirm 1, back 0); back = synthetic Escape keydown; add D-pad left/right → `menuAdjust`.
- `addTouch()` (l.101-107) stays the merge point for touch.

### `src/controls/padLayouts.js`, `padFamily.js`, `prompts.js` (pure)
No direct analog beyond `pollGamepad`; use RESEARCH Pattern 1/2 code and table in Pattern 5. Module JSDoc header like `motionIndicator.js` l.1-7. No `Math.random` (aceTrace).

### `src/ui/touch.js` (MOD)
- Keep `touchAxes` contract (l.33) and `updateTouchAxes()` (l.287-300) as the only output; branch on preset inside it. Sign conventions comment at l.290-292 must stay true.
- `dead` (l.54) → parametrise by preset deadzone; `WHEEL_DEADZONE` (l.36) becomes the default.
- Pitfall 3: `enable()` l.82 `settings.mouseSteering = false; // session only` must become a session flag (e.g. `state._touchActive`) — readers `flight.js:29`, `main.js:108`, `session.js:51`, `splash.js:60`.
- Pattern 7: `toggleTilt` l.266-285 — replace the awaited loop over both permission APIs with a synchronous `DeviceMotionEvent.requestPermission()` call in the gesture.
- Button size/opacity: set CSS vars `--tc-scale`/`--tc-opacity` on `#touch-controls` (root built l.86-104).

### `src/ui/controlsSettings.js` (NEW) — analog `touch.js buildLayoutPicker` (l.248-264)
```javascript
const dialog = document.getElementById('settings-dialog');
if (!dialog) return;
const box = document.createElement('fieldset');
box.className = 'tc-layout';
box.innerHTML = '<legend>Touch wheels</legend>' + ...;
dialog.querySelector('.menu-buttons')?.before(box);
const sync = () => { ... };
box.addEventListener('change', e => { ...; setSetting('touchWheels', map.join()); });
onSettingChange(key => { if (key === 'touchWheels') { sync(); applyLayout(); } });
sync();
```
Write to `setControls(...)` instead of `setSetting`; sync via `onControlsChange`. Device strings (`Gamepad.id`, layout-map labels) via `textContent` only. Rebind capture: `document.addEventListener('keydown', fn, true)` + `stopImmediatePropagation()`; settings dialog already short-circuits game keys (`input.js` l.57). Group sections for phone fit (Pitfall 11).

### `src/ui/presetChooser.js` (NEW) — analog `src/ui/hangar.js openHangar` (l.220-291)
Modal skeleton to copy:
```javascript
const covered = [...document.querySelectorAll('#start-menu, #paused')].filter(el => !el.inert);
for (const el of covered) { el.inert = true; el.style.visibility = 'hidden'; }
const dialog = document.createElement('div');
dialog.id = 'hangar'; dialog.className = 'menu-screen';
dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', 'hangar-title');
...
dialog.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' && !e.repeat) close(); });
```
plus the `close()` restore-focus block (l.270-281) and Promise-returning API. Cards are `<button type="button">` so the generic pad menu navigation works. Tilt/Hybrid card click must call `askMotion()` synchronously (Pattern 7). Pause-menu one-tap switch: a `data-action` button handled in the `session.js` click switch (l.150-163).

### `src/game/session.js` (MOD)
- `activeMenu()` l.32-40 → topmost open `.menu-screen[role=dialog][aria-modal=true]` / existing fallbacks (z-index: settings 900 > hangar 850 > 800). Covers `#mp-rooms`, `#mp-lobby` (D-10) without importing `src/mp`.
- `menuNavigate` / `menuActivate` (l.166-181) are the pattern for new `menuBack()` / `menuAdjust(delta)`; `focusables` (l.43-45) reused.
- `restart` (l.103-109) and `mainMenuAction` (l.88-93): `location.assign` → `location.replace` (Pitfall 6). Same in `src/ui/mapPicker.js goToMap` l.22-27.
- `startGame()` (l.56ff): `history.pushState({ vpFlight: 1 }, '')`, first-flight hint trigger, motion permission ask (before any await).
- Settings form sync `syncSettingsForm` (l.112-118) + `input` listener (l.131-134) already make any new `[data-setting]` (reducedMotion, promptStyle) live — just add markup in `index.html`.

### `src/core/settings.js` (MOD)
Add to `DEFAULTS` (l.6-17): `reducedMotion: 'auto'`, `promptStyle: 'auto'`, `hintsSeen: ''`; ENUMS (l.18) gets `reducedMotion: { auto:1, on:1, off:1 }`, `promptStyle: {...}` (checked with `Object.hasOwn`, l.31/49); `hintsSeen` validator in `VALID` (l.22). Re-label `invertPitch` comment (l.10) to keyboard & mouse. Export `reducedMotion()` predicate next to `difficulty()` (l.41-43).

### `src/effects/effects.js` (MOD, l.61-75) / `src/player/camera.js` (MOD)
- effects: guard `moveCollectible(_hc, _motionTime)` (l.66) and `if (!_tb.completed) moveTube(_tb, _motionTime)` (l.70) with `!reducedMotion()`; keep bob lines (l.65, 67, 73-74).
- camera l.14: `FAST_FOV` constant → function `fastFov = () => reducedMotion() ? 80 : 88`. l.25-28 orbit keys → action names (`keys.rollLeft || keys.yawLeft`, etc.).

### `src/player/flight.js` (MOD, l.18, 31-32, 75-77)
Rename key reads only (`keys.w` → `keys.throttleUp`, `keys.ArrowUp` → `keys.pitchUp`, `keys.a` → `keys.yawLeft` …). Pitfall 2: apply `settings.invertPitch` to the key term only, l.75:
```javascript
const pitchIn = Math.max(-1, Math.min(1, (keys.ArrowUp ? -1 : 0) + (keys.ArrowDown ? 1 : 0) + _gpAxes.pitch)) * (settings.invertPitch ? -1 : 1);
```
Zero-input behaviour must stay identical (aceTrace).

### `src/ui/firstFlightHint.js` (NEW) — analog `src/ui/motionIndicator.js`
Module-load DOM creation + per-frame update that only touches DOM on change:
```javascript
const el = document.createElement('div');
el.id = 'motion-indicator'; el.setAttribute('aria-hidden', 'true');
el.innerHTML = '...static markup only...';
document.body.appendChild(el);
let last = '';
export function updateMotionIndicator() { ...; const key = ...; if (key === last) return; last = key; ... }
```
Timer in simulated seconds (`state._gameElapsed`), not frames. Text from `prompts.js` via `textContent`. Seen flags via `setSetting('hintsSeen', ...)`.

### `src/ui/phoneGuard.js` (NEW)
Listener style from `input.js` l.48-50:
```javascript
window.addEventListener('blur', clearHeldInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearHeldInput(); });
```
`popstate` while flying → `setPaused(true)` + re-push; edge `touchstart` guard `{ passive: false }` (touch.js l.69 style); rotate prompt as top-level element (z-index above 900); low-power watcher on rawDelta median, one `showNotification(text, false, { local: true })` (touch.js l.55 `local` helper).

### `scripts/check.mjs` (MOD) or `scripts/preload-list.mjs` (NEW) — analog `scripts/check.mjs`
Reuse its `walk` + import regex (l.10-16, l.24):
```javascript
for (const [, spec] of source.matchAll(/^import\s[^'"]*['"](\.[^'"]+)['"]/gm)) { ... }
console.log(`${files} modules checked, ${failures} problem(s)`);
process.exit(failures ? 1 : 0);
```
Walk the static graph from `src/main.js` (static `import` only, so dynamic `import('./mp/index.js')` is excluded), compare to `<link rel="modulepreload">` lines in `index.html`, fail on any `/src\/(mp|net)\//`.

### `index.html` / `style.css` (MOD)
- l.5 viewport → add `viewport-fit=cover`; modulepreload links before l.216 `<script type="module" src="src/main.js">`.
- Settings dialog markup (~l.169-193): new `[data-setting]` selects follow existing pattern so `session.js` sync works.
- CSS: duplicate `@media (prefers-reduced-motion: reduce)` blocks (style.css ~676, 968, 1015) as `body.reduced-motion …`; insets with `max(20px, env(safe-area-inset-bottom))`.

### `tests/browser-probes.mjs` (MOD)
Runner l.1459-1478 — change `browser.newPage(...)` to per-probe context:
```javascript
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
...
if (probe.init) await page.addInitScript(probe.init);
await page.goto(`${base}/index.html${probe.query ?? '?autostart'}`, { waitUntil: 'load' });
```
→ `const ctx = await browser.newContext({ viewport: {...}, ...(probe.context ?? {}) }); const page = await ctx.newPage(); … await ctx.close();`
Probe shape: `name: Object.assign(async page => {...}, { init, query, context })` (see l.167, 679). Probe body pattern = `settings` probe l.169-183 (`worldReady(page)` → `page.evaluate(async () => { await import('./src/...') ... return { ..., pass } })`). Extend `settings` into a table-driven loop over every `[data-setting]`.

### `tests/career.mjs` (MOD)
Harness l.1-25: `import * as S from '../src/career/save.js'`, `check(name, ok, info)`, `guard(name, fn)`, `fakeStore()`, `codeFor(json)` for hostile codes. Add `import * as C from '../src/controls/schema.js'` and `cleanControls` cases (round trip via export code, `__proto__`, huge arrays, NaN, old-client drop).

## Shared Patterns

### Validation of untrusted data
**Source:** `src/career/save.js` l.47-62, `src/core/settings.js` l.24-34, 46-53
**Apply to:** schema.js, settings additions, padFamily (Gamepad.id). Own-props only, clamp numbers, whitelist enums with `Object.hasOwn`, never throw — fall back to defaults.

### Change broadcast / live apply (POL-03)
**Source:** `settings.js` `onSettingChange` (l.37-39, 52) and `career.js` `emit()`/`onCareerChange`
**Apply to:** every control consumer (input.js, touch.js, controlsSettings, prompts, hint). Device-local → settings; portable control choices → career `controls`.

### Dialogs and menu navigation
**Source:** `hangar.js` l.231-233 (role/aria-modal/menu-screen), l.280 (stopPropagation + Escape close), `session.js` l.166-181
**Apply to:** presetChooser, controlsSettings capture mode, MP dialogs via generic `activeMenu()`.

### Local notifications
**Source:** `touch.js` l.55 `const local = text => showNotification(text, false, { local: true });`
**Apply to:** tilt denial, low-power notice, pad connected messages.

### Golden-trace / spNoMp safety
**Apply to:** input.js, flight.js, camera.js, effects.js, index.html changes — no `Math.random`, zero input = zero output, no `src/mp`/`src/net` import or preload; run `aceTrace spNoMp`.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `src/controls/padFamily.js` (detection logic) | utility | transform | No vendor/id parsing exists; use RESEARCH Pattern 1 code |
| `src/ui/phoneGuard.js` (history trap) | middleware | event-driven | No History API usage in codebase; use RESEARCH Pitfall 6 |

## Metadata

**Analog search scope:** `src/input.js`, `src/core/`, `src/career/`, `src/game/session.js`, `src/ui/` (touch, hangar, motionIndicator, mapPicker), `src/player/`, `src/effects/effects.js`, `scripts/check.mjs`, `tests/browser-probes.mjs`, `tests/career.mjs`, `index.html`
**Files scanned:** 18
**Pattern extraction date:** 2026-10-06
