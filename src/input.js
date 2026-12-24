/**
 * Keyboard, mouse and gamepad input. Menus and session changes live in game/session.js.
 *
 * Gamepads: the pad in use is the one whose inputs changed most recently; its controller family picks the layout and
 * tuning the pilot saved for that type (Settings → Controls → Gamepad). Layouts live in controls/padLayouts.js.
 * In menus the D-pad or the left stick moves the focus (up / down) and adjusts the focused slider, select or tab
 * (left / right), and confirm / back follow the controller (controls/prompts.js): on Nintendo pads the right button
 * (A) confirms and the bottom one (B) goes back, elsewhere the reverse. Confirm clicks the focused control and back
 * sends Esc (game/session.js) — a pad can do nothing a click or Esc cannot. Where the pad also types Enter / Esc
 * for the same buttons (a Steam Deck in Desktop Mode), one press acts once: see "One press, one action" below.
 * A button press or a stick moved off centre makes the pad the input in use (controls/inputMode.js), which is what
 * button prompts follow — and what a single Joy-Con's automatic throttle waits for.
 *
 * Keyboard: a key is a physical key (KeyboardEvent.code) and drives the actions the pilot bound to it
 * (controls/keymap.js codeMap over controls().keys; Settings → Controls → Keyboard). `keys` holds one flag per held
 * action — flight.js and camera.js read those, never key names. Escape, Enter and Space-on-menus are decided by
 * e.key and never go through the bindings, so no binding can take the menus away.
 * A bound key stops at this listener (stopPropagation): it never reaches the window-level debug shortcuts
 * (debug/perf.js P). A listener that must see flight keys is registered on `document` or in the capture phase.
 */
import { tr } from './core/i18n.js';
import { state } from './state.js';
import { memDebugEl } from './ui/dom.js';
import { aimingLaser } from './player/plane.js';
import { wingTrailL, wingTrailR } from './player/wingTrails.js';
import { _toggleColorMode } from './effects/colorMode.js';
import { _deathGraphEl } from './ui/debrief.js';
import { spawnInterceptors } from './entities/airUnits.js';
import { spawnRival, toggleRivalMode } from './entities/rival.js';
import { spawnBoss } from './entities/bosses.js';
import { respawnHere } from './game/gameOver.js';
import { RULES } from './game/rules.js';
import { STEER_CURSOR_RADIUS } from './config.js';
import { CAMERA_VIEWS, RADAR_RANGES, setSetting, settings } from './core/settings.js';
import { touchAxes, updateTouchAxes } from './ui/touch.js';
import { tryDeployFlares, tryDropBomb, tryDropNapalm, tryFireMissile } from './combat/weapons.js';
import { toggleMute } from './audio.js';
import { showNotification } from './ui/notifications.js';
import { closeSettings, menuActivate, menuAdjust, menuBack, menuNavigate, menuOpen, menuStart, onInputRelease, restart, settingsOpen, startGame, togglePause } from './game/session.js';
// controls.js reads the career when it loads: keep these after entities/rival.js (which loads the career)
import { HELD_ACTIONS, PAD_FAMILIES } from './controls/schema.js';
import { codeLabel, codeMap, codeOf } from './controls/keymap.js';
import { controls, onControlsChange, setControls } from './controls/controls.js';
import { setActivePadInfo } from './ui/controlsSettings.js'; // Settings → Controls (keyboard and gamepad sections)
import { isSingleJoyCon, isSteamDeck, padFamily } from './controls/padFamily.js';
import { PAD_BUTTONS, buttonDown, padAxes, pickActivePad } from './controls/padLayouts.js';
import { menuButtons, styleFor } from './controls/prompts.js';
import { inputMode, notePadInput } from './controls/inputMode.js';
import './ui/promptHints.js'; // hints and button names that follow the input in use
import { copilot, nextCopilot } from './player/copilot/mode.js';
import { ONLINE, arcade, mounted, throttleTop, toggleArcade } from './player/flightMode.js';
import { vehicle } from './player/vehicle.js';
import { openFeedback } from './feedback/window.js';

// --- Input Handling ---
/** One flag per held action (pitchUp … fire): true while a key bound to it is down. Every entry is false at rest. */
export const keys = Object.fromEntries(HELD_ACTIONS.map(action => [action, false]));
const heldCodes = new Set(); // the keys that are down and drive a held action
const carried = new Set(); // keys known only by their auto-repeat: held since before this page was there, or before everything was released
/** Is a fire key, button or touch down that was pressed here? One merely still held from before does not count. */
export const firePressed = () => (keys.fire && !controls().keys.fire.some(c => carried.has(c))) || _mouseLMB || _gpAxes.shoot;
export let _mouseLMB = false; // left mouse button held — machinegun

/** Is it the mouse's movement that steers, not where the cursor is? */
const byMovement = () => arcade() || !!vehicle();
const splashActive = () => !!document.getElementById('splash-screen');
// Gameplay actions (weapons, spawns) are only accepted while actually flying
const canAct = () => !state.isGameOver && !state.isPaused && !state.awaitingStart && !splashActive() && !settingsOpen();
// Enter/Space on a focused button or form control belong to that control, not to global shortcuts
const onControl = e => !!e.target.closest?.('button, input, select, textarea');

/** Release every held input (keys, mouse gun, rotation rates). */
function clearHeldInput() {
    Object.keys(keys).forEach(k => keys[k] = false);
    heldCodes.clear();
    _mouseLMB = false;
    carried.clear();
    state.pitchRate = state.rollRate = state.yawRate = 0;
}
onInputRelease(clearHeldInput);

// --- Key bindings ---
let byCode = codeMap(controls().keys), bindingsJson = JSON.stringify(controls().keys);
// New bindings apply at once. A key held across the change would never send a keyup its new action understands, so
// every held input is released (a touch or gamepad choice leaves the keyboard alone)
onControlsChange(c => {
    const json = JSON.stringify(c.keys);
    if (json === bindingsJson) return;
    bindingsJson = json;
    byCode = codeMap(c.keys);
    clearHeldInput();
});
/** Key down: every held action bound to it is on. */
function hold(code, actions) {
    for (const action of actions) if (Object.hasOwn(keys, action)) { keys[action] = true; heldCodes.add(code); }
}
/** Key up: a held action bound to it stays on only while its other key is still down. */
function release(code) {
    carried.delete(code);
    if (!heldCodes.delete(code)) return;
    const bindings = controls().keys;
    for (const action of byCode.get(code) ?? []) if (Object.hasOwn(keys, action)) keys[action] = bindings[action].some(c => heldCodes.has(c));
}
/** The pressed key as the player knows it, for a notification: its own character, else the key's name. */
const pressedLabel = e => (e.key.length === 1 && e.key !== ' ' ? e.key.toUpperCase() : codeLabel(codeOf(e)));
/** Switch between day and night, and say so; `by` names the key that did it (a gamepad press names none). */
function toggleDayNight(by = '') {
    setSetting('timeOfDay', settings.timeOfDay === 'night' ? 'day' : 'night');
    showNotification(`${settings.timeOfDay === 'night' ? tr('☾ Night') : tr('☀ Day')}${by ? ` (${by})` : ''}`, false, { local: true });
}
const VIEW_NOTES = Object.freeze({ cameraView: v => tr`Camera: ${v}`, radarRange: v => tr`Radar: ${v}` });
/** Step a view setting (camera distance, radar range) to its next (+1) or previous (−1) value, wrapping, and say so. */
function stepView(key, steps, delta) {
    const i = steps.indexOf(settings[key]);
    setSetting(key, steps[(Math.max(0, i) + delta + steps.length) % steps.length]);
    showNotification(VIEW_NOTES[key](settings[key]), false, { local: true });
}
// One press of a key bound to a tap action (in flight only)
const tapHandlers = {
    laser: () => { if (!vehicle() && !mounted()) aimingLaser.visible = !aimingLaser.visible; },
    bomb: () => tryDropBomb(),
    missile: () => tryFireMissile(),
    flares: () => tryDeployFlares(),
    napalm: () => tryDropNapalm(),
    aceSpawn: e => { if (e.shiftKey) toggleRivalMode(); else spawnRival(); }, // with Shift: Ace Hunt on/off · alone: spawn an ace now
    bossSummon: () => { if (!spawnBoss()) showNotification('No boss can appear right now', false, { local: true }); }, // Freaky mode: summon a boss
    camera: () => stepView('cameraView', CAMERA_VIEWS, 1), // the next camera distance
    radar: () => stepView('radarRange', RADAR_RANGES, 1),  // the next radar range
    copilot: () => showNotification(ONLINE ? tr('The co-pilot is for single-player') : { normal: tr('Co-pilot: normal'), arcade: tr('Co-pilot: arcade'), off: tr('Co-pilot: off') }[nextCopilot()], false, { local: true }),
    flightModel: () => vehicle() || mounted() || (copilot() && showNotification('The co-pilot flies its own way', false, { local: true }), copilot()) || showNotification(ONLINE ? tr('Arcade flight is for single-player') : toggleArcade() ? tr('Flight: ARCADE') : tr('Flight: CLASSIC'), false, { local: true }),
    keyList: () => setSetting('showKeys', !settings.showKeys), // ui/firstFlightHint.js
    fullHud: () => { setSetting('fullHud', !settings.fullHud); showNotification(settings.fullHud ? 'All panels' : 'Clean screen', false, { local: true }); }, // ui/screenParts.js
};

window.addEventListener('contextmenu', e => e.preventDefault()); // suppress right-click menu
window.addEventListener('mousedown', e => {
    if (!canAct()) return;
    if (e.button === 0) _mouseLMB = true;
    if (e.button === 2) tryFireMissile();
    if (!onControl(e)) captureMouse();
});
window.addEventListener('mouseup', e => { if (e.button === 0) _mouseLMB = false; });
window.addEventListener('mousemove', e => {
    if (byMovement()) { state._mouseMove.x += e.movementX || 0; state._mouseMove.y += e.movementY || 0; }
    if (document.pointerLockElement) { // a held mouse has no place of its own: classic flight's cursor goes by its movement, inside its circle
        const c = state._mouseNDC; c.x += (e.movementX || 0) / window.innerWidth * 2; c.y -= (e.movementY || 0) / window.innerHeight * 2;
        const far = Math.hypot(c.x, c.y) / STEER_CURSOR_RADIUS; if (far > 1) { c.x /= far; c.y /= far; }
        return;
    }
    state._mouseNDC.x = (e.clientX / window.innerWidth)  * 2 - 1;
    state._mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
});
// In a window the mouse would run out over its edge. So the game holds it from the start: as play begins (a browser allows
// that only shortly after a press), else with the first key or click. A menu lets it go, and Esc, which the browser keeps
// for itself then, pauses the game. Online there are things to click on in flight: there it stays free
const holdsMouse = () => canAct() && !ONLINE && settings.mouseSteering && inputMode().kind === 'kbm';
let wasActing = false, letGoAt = -Infinity;
function captureMouse() {
    if (document.pointerLockElement || !holdsMouse()) return;
    try { document.body.requestPointerLock?.()?.catch?.(() => {}); } catch { /* refused: it steers all the same, up to the window's edge */ }
}
document.addEventListener('pointerlockchange', () => {
    const held = !!document.pointerLockElement;
    document.body.classList.toggle('mouse-held', held);
    if (!held && holdsMouse()) { letGoAt = performance.now(); togglePause(); }
});
/** Once a frame: hold the mouse as play begins, let it go when it is not wanted. */
function pollMouse() {
    const acting = canAct();
    if (document.pointerLockElement) { if (!holdsMouse()) document.exitPointerLock(); }
    else if (acting && !wasActing && navigator.userActivation?.isActive) captureMouse();
    wasActing = acting;
}
// Losing focus never delivers keyup/mouseup — clear held input so nothing sticks
window.addEventListener('blur', clearHeldInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearHeldInput(); });

// --- One press, one action ---
// A Steam Deck in Desktop Mode types Enter for A and Esc for B while its pad reaches the page as well, so one press
// would confirm (or go back) twice. Whichever of the two arrives second within DOUBLE_MS is dropped: a real Enter /
// Esc that follows the pad's confirm / back is swallowed here, before any other listener; a pad confirm / back that
// follows a real Enter / Esc is skipped in pollGamepad. Only real key presses count: a made-up event (isTrusted
// false — session.js menuBack's own Escape is one) is never timed and never swallowed. No flight key is touched.
const DOUBLE_MS = 150;
const padMenuAt = { Enter: -Infinity, Escape: -Infinity }; // when the pad last confirmed (Enter) / went back (Escape) in a menu
const keyMenuAt = { Enter: -Infinity, Escape: -Infinity }; // when a real Enter / Esc was last pressed
const swallowing = { Enter: false, Escape: false };        // that key's press was swallowed: so are its auto-repeats
/** When a key was pressed, on performance.now()'s clock: the event's own time (a busy frame delays only its handling), else now. */
const pressTime = e => { const now = performance.now(), t = e.timeStamp; return t > 0 && t <= now ? t : now; };
document.addEventListener('keydown', e => {
    if (!e.isTrusted || !Object.hasOwn(padMenuAt, e.key)) return;
    const at = pressTime(e);
    if (e.repeat ? swallowing[e.key] : (swallowing[e.key] = Math.abs(at - padMenuAt[e.key]) < DOUBLE_MS)) {
        e.preventDefault();
        e.stopImmediatePropagation();
    } else if (!e.repeat) keyMenuAt[e.key] = at;
}, true);

document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && performance.now() - letGoAt < DOUBLE_MS) return; // the same Esc that let go of the mouse, which has paused the game
    const code = codeOf(e); // e.code, or — on a keyboard that sends none — the code of the printed key
    const actions = byCode.get(code) ?? null; // what the pilot bound to this physical key
    if (actions && !e.repeat) captureMouse();
    if (actions) e.stopPropagation(); // a bound key is the game's: it never reaches the window-level debug shortcuts (debug/perf.js P)
    if (settingsOpen()) { if (e.key === 'Escape' && !e.repeat) closeSettings(); return; }
    // What should change? Any time: in flight, in a menu, over the results. The letter itself must not land in the field that opens
    if (actions?.includes('feedback') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.target.closest?.('input, textarea, select')) { e.preventDefault(); openFeedback(); return; }
    if (e.key === ' ' && menuOpen() && !onControl(e)) e.preventDefault(); // no page scroll behind menus
    if (state.awaitingStart) {
        if (e.key === 'Enter' && !e.repeat && !onControl(e)) startGame();
        return;
    }
    if (state.isGameOver) {
        if (actions) hold(code, actions); // orbit controls during game-over free-look
        if (code === 'KeyG' && !e.repeat) _deathGraphEl.style.display = _deathGraphEl.style.display === 'none' ? 'block' : 'none';
        if (e.key === 'Enter' && !e.repeat && !onControl(e)) restart();
        if (code === 'KeyR' && !e.repeat) respawnHere(); // carry on in this session (single-player) — a fixed key here, whatever it is bound to in flight
        return;
    }
    if (splashActive()) return;
    if (e.key === 'Escape') { if (!e.repeat) togglePause(); return; }
    // Display toggles work any time; ignore auto-repeat so holding a key doesn't flicker
    if (!e.repeat) {
        if (actions) {
            if (actions.includes('mute')) showNotification(`${toggleMute() ? 'Sound off' : 'Sound on'} (${pressedLabel(e)})`, false, { local: true });
            if (actions.includes('dayNight')) toggleDayNight(pressedLabel(e));
        }
        // The debug toggles keep their fixed keys, and stay quiet while the pilot has that key bound to an action
        else if (code === 'KeyB') { state.debugCollision = !state.debugCollision; showNotification(state.debugCollision ? 'Hitboxes shown (B)' : 'Hitboxes hidden (B)', false, { local: true }); }
        else if (code === 'KeyM') { memDebugEl.classList.toggle('active'); state._memDebugTimer = 0; }
        else if (code === 'KeyN') { wingTrailL.pts.visible = !wingTrailL.pts.visible; wingTrailR.pts.visible = !wingTrailR.pts.visible; }
        else if (code === 'KeyC') _toggleColorMode();
    }
    if (state.isPaused) return;
    if (!actions) {
        if (code === 'KeyI' && !e.repeat && RULES.interceptors) spawnInterceptors(); // debug: instant interceptor wave
        return;
    }
    if (!e.repeat) carried.delete(code); else if (!heldCodes.has(code)) carried.add(code);
    hold(code, actions);
    if (e.repeat) return;
    for (const action of actions) tapHandlers[action]?.(e); // a key bound to several actions runs them all
});
document.addEventListener('keyup', e => release(codeOf(e)));

// --- Gamepads ---
// Continuous analog state read each frame: the active pad's layout (controls/padLayouts.js) plus the touch overlay
// `push`: the stick that pitches, up = 1, whatever is inverted: for what drives and does not fly (player/drive.js)
export const _gpAxes = { push: 0, pitch: 0, roll: 0, yaw: 0, throttleUp: 0, throttleDown: 0, shoot: false };
/** Phone / tablet overlay (ui/touch.js) adds to the gamepad axes, so flight.js reads one set of analog inputs. */
function addTouch() {
    updateTouchAxes();
    const c = v => Math.max(-1, Math.min(1, v));
    _gpAxes.push = c(_gpAxes.push + touchAxes.push);
    _gpAxes.pitch = c(_gpAxes.pitch + touchAxes.pitch); _gpAxes.roll = c(_gpAxes.roll + touchAxes.roll); _gpAxes.yaw = c(_gpAxes.yaw + touchAxes.yaw);
    _gpAxes.throttleUp = Math.max(_gpAxes.throttleUp, touchAxes.throttleUp); _gpAxes.throttleDown = Math.max(_gpAxes.throttleDown, touchAxes.throttleDown);
    _gpAxes.shoot = _gpAxes.shoot || touchAxes.shoot;
}

// The pad in use is the one whose buttons or sticks changed most recently (pickActivePad), not slot 0. Its family
// (controls/padFamily.js, from Gamepad.id) picks the pilot's tuning for that controller type; the id is never stored
const NO_PADS = Object.freeze([]);
const padMemo = { sig: new Map(), active: -1 };
const padKinds = new Map(); // slot → { id, family, single, deck }: the id is parsed once, not every frame
const _gpPrev = [];         // the active pad's button states last frame, for one-shot presses
let active = null;          // { index, id, family, layout } of the pad in use, or null
/** Every gamepad slot; an empty list when the browser has no Gamepad API or refuses the call. */
function readPads() {
    try { return navigator.getGamepads?.() ?? NO_PADS; } catch { return NO_PADS; }
}
function padKind(gp) {
    let kind = padKinds.get(gp.index);
    if (!kind || kind.id !== gp.id) {
        const family = padFamily(gp.id);
        // deck: a Steam Input pad on what looks like a Steam Deck (a guess, for button names only)
        const deck = isSteamDeck({ family, ua: navigator.userAgent, screenW: screen.width, screenH: screen.height });
        padKinds.set(gp.index, kind = { id: gp.id, family, single: isSingleJoyCon(gp.id), deck });
    }
    return kind;
}
// Menus: the left stick moves the focus like the D-pad — the only direction control a single Joy-Con has
const STICK_STEP = 0.6, STICK_REARM = 0.3;
const stickLatch = [0, 0, 0, 0]; // per axis: the direction it last stepped in, until the stick has come back to rest
/**
 * A stick axis as menu steps: −1 or +1 once when it is pushed past STICK_STEP, then nothing while it is held. It
 * steps again only after falling back under STICK_REARM, or when thrown straight to the other side.
 */
function stickStep(gp, i) {
    const raw = gp.axes?.[i], v = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
    const dir = v > STICK_STEP ? 1 : v < -STICK_STEP ? -1 : 0;
    if (dir === 0) { if (Math.abs(v) < STICK_REARM) stickLatch[i] = 0; return 0; }
    if (dir === stickLatch[i]) return 0;
    stickLatch[i] = dir;
    return dir;
}
const STICK_MOVED = 0.2; // stick travel that counts as moving it: more than a worn stick's jitter
const padSeen = { buttons: 0, axes: [] }; // the buttons that were down, and where each stick was when it last counted
/**
 * The pad was used on this poll: a button (or a trigger) went down, or a stick moved to a place past the pilot's
 * dead zone. A button that stays held, a stick that rests off centre or trembles, and a stick let go are not "use" —
 * so a pad lying on the desk never takes the prompts (or the keyboard's throttle) away.
 */
function padUsed(gp, deadzone) {
    let down = 0, used = false;
    for (let i = 0, n = Math.min(gp.buttons?.length ?? 0, 31); i < n; i++) { const b = gp.buttons[i]; if (b && (b.pressed || b.value > 0.1)) down |= 1 << i; }
    if (down & ~padSeen.buttons) used = true;
    padSeen.buttons = down;
    for (let i = 0, n = gp.axes?.length ?? 0; i < n; i++) {
        const raw = gp.axes[i], v = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
        if (Math.abs(v - (padSeen.axes[i] ?? 0)) <= STICK_MOVED) continue;
        padSeen.axes[i] = v;
        if (Math.abs(v) > deadzone) used = true;
    }
    return used;
}
/** A press of any of `buttons` on this frame (down now, up on the frame before). */
function pressedAny(gp, buttons) {
    if (buttons) for (const b of buttons) if (buttonDown(gp, b) && !_gpPrev[b]) return true;
    return false;
}
// One press of a pad button bound to an action by the layout in use (PAD_BUTTONS)
const padTaps = Object.freeze({
    missile: tapHandlers.missile, flares: tapHandlers.flares, bomb: tapHandlers.bomb, napalm: tapHandlers.napalm, laser: tapHandlers.laser,
    dayNight: () => toggleDayNight(),
});
const PAD_TAPS = Object.freeze(Object.keys(padTaps));
const PAD_VIEW = Object.freeze([[12, 'cameraView', CAMERA_VIEWS, 1], [13, 'cameraView', CAMERA_VIEWS, -1], [15, 'radarRange', RADAR_RANGES, 1], [14, 'radarRange', RADAR_RANGES, -1]]);
// One-time carry-over: Settings → Invert pitch used to flip the gamepad as well. A pilot who had it on keeps an
// inverted pad — every controller type starts with its own invert on — and can change each type from there
if (!settings.padInvertSeeded) {
    if (settings.invertPitch) setControls({ pad: Object.fromEntries(PAD_FAMILIES.map(family => [family, { invertPitch: true }])) });
    setSetting('padInvertSeeded', true);
}
// A pad that was unplugged (Steam re-creates its virtual pad on every launch) is forgotten at once
window.addEventListener('gamepaddisconnected', e => {
    const slot = e.gamepad?.index;
    padMemo.sig.delete(slot); padKinds.delete(slot);
    if (padMemo.active === slot) padMemo.active = -1;
});
/** The pad in use, for probes: { index, id, family, layout }, or null when no pad is connected. */
export function _activePad() { return active; }

export function pollGamepad() {
    pollMouse();
    const gp = pickActivePad(readPads(), padMemo);
    if (!gp) {
        _gpAxes.push = _gpAxes.pitch = _gpAxes.roll = _gpAxes.yaw = _gpAxes.throttleUp = _gpAxes.throttleDown = 0; _gpAxes.shoot = false;
        addTouch();
        if (active) { active = null; _gpPrev.length = 0; setActivePadInfo(null); }
        return;
    }
    const kind = padKind(gp), tune = controls().pad[kind.family]; // the cached controls: a tuning change applies on the next frame
    const layout = kind.single ? 'joycon' : tune.layout;
    if (!active || active.index !== gp.index || active.id !== gp.id || active.layout !== layout) {
        if (active?.index !== gp.index) { _gpPrev.length = 0; stickLatch.fill(0); } // another pad took over: its held buttons count as fresh presses
        active = { index: gp.index, id: gp.id, family: kind.family, layout };
        setActivePadInfo(active); // Settings → Controls → Gamepad shows it (only when it changes)
    }
    if (padUsed(gp, tune.deadzone)) notePadInput(kind.family, kind.deck, kind.single); // prompts follow the input in use
    // One Joy-Con holds a cruise speed by itself — but only while it is what the pilot flies with: connected and
    // put down, it would take the throttle from the keyboard (no speed → no automatic throttle)
    padAxes(gp, layout, tune, (kind.single && inputMode().kind !== 'pad') || vehicle() ? NaN : state.speed, throttleTop(), _gpAxes);
    _gpAxes.push = _gpAxes.pitch * (tune.invertPitch ? 1 : -1) || 0;
    addTouch();
    // One-shot actions — fire only on button press (not while held)
    const buttons = PAD_BUTTONS[layout];
    const stepX = stickStep(gp, 0), stepY = stickStep(gp, 1); // read on every poll: a stick held on the way into a menu has already stepped
    // Confirm and back by the controller's family — or by Settings → Button prompts, when the player set one
    const { confirm, back } = menuButtons(styleFor(kind, settings.promptStyle));
    // One press, one action: a real Enter / Esc a moment ago has already done this press's job
    const now = performance.now();
    if (now - keyMenuAt.Enter < DOUBLE_MS && buttonDown(gp, confirm)) _gpPrev[confirm] = true;
    if (now - keyMenuAt.Escape < DOUBLE_MS && buttonDown(gp, back)) _gpPrev[back] = true;
    if (!splashActive()) {
        // Start → begin / pause / resume / restart after game over (never underneath an open dialog)
        if (pressedAny(gp, buttons.pause)) menuStart();
        if (menuOpen()) {
            const pressed = b => buttonDown(gp, b) && !_gpPrev[b];
            if (pressed(12) || stepY < 0) menuNavigate(-1);           // D-pad or left stick up
            if (pressed(13) || stepY > 0) menuNavigate(1);            // D-pad or left stick down
            if (pressed(14) || stepX < 0) menuAdjust(-1);             // D-pad or left stick left: a slider, a select, a tab
            if (pressed(15) || stepX > 0) menuAdjust(1);              // D-pad or left stick right
            if (pressed(confirm)) { padMenuAt.Enter = now; menuActivate(); }   // confirm → click the focused control
            else if (pressed(back)) { padMenuAt.Escape = now; menuBack(); }    // back → what Esc does
        } else if (canAct()) {
            for (const action of PAD_TAPS) if (pressedAny(gp, buttons[action])) padTaps[action]();
            // The D-pad changes the view in every layout: up / down the camera distance, left / right the radar range
            for (const [button, key, steps, delta] of PAD_VIEW) if (buttonDown(gp, button) && !_gpPrev[button]) stepView(key, steps, delta);
        }
    }
    // Save button states for next frame edge detection
    const n = gp.buttons?.length ?? 0;
    for (let i = 0; i < n; i++) _gpPrev[i] = buttonDown(gp, i);
    _gpPrev.length = n;
}
