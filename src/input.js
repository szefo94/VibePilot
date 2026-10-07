/**
 * Keyboard, mouse and gamepad input. Menus and session changes live in game/session.js.
 *
 * Keyboard: a key is a physical key (KeyboardEvent.code) and drives the actions the pilot bound to it
 * (controls/keymap.js codeMap over controls().keys; Settings → Controls → Keyboard). `keys` holds one flag per held
 * action — flight.js and camera.js read those, never key names. Escape, Enter and Space-on-menus are decided by
 * e.key and never go through the bindings, so no binding can take the menus away.
 * A bound key stops at this listener (stopPropagation): it never reaches the window-level debug shortcuts
 * (debug/perf.js P). A listener that must see flight keys is registered on `document` or in the capture phase.
 */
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
import { setSetting, settings } from './core/settings.js';
import { touchAxes, updateTouchAxes } from './ui/touch.js';
import { tryDeployFlares, tryDropBomb, tryDropNapalm, tryFireMissile } from './combat/weapons.js';
import { toggleMute } from './audio.js';
import { showNotification } from './ui/notifications.js';
import { closeSettings, menuActivate, menuNavigate, menuOpen, onInputRelease, restart, settingsOpen, startGame, togglePause } from './game/session.js';
// controls.js reads the career when it loads: keep these after entities/rival.js (which loads the career)
import { HELD_ACTIONS } from './controls/schema.js';
import { codeLabel, codeMap } from './controls/keymap.js';
import { controls, onControlsChange } from './controls/controls.js';
import './ui/controlsSettings.js'; // Settings → Controls (keyboard; gamepad from 06-05)

// --- Input Handling ---
/** One flag per held action (pitchUp … fire): true while a key bound to it is down. Every entry is false at rest. */
export const keys = Object.fromEntries(HELD_ACTIONS.map(action => [action, false]));
const heldCodes = new Set(); // the keys that are down and drive a held action
export let _mouseLMB = false; // left mouse button held — machinegun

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
    if (!heldCodes.delete(code)) return;
    const bindings = controls().keys;
    for (const action of byCode.get(code) ?? []) if (Object.hasOwn(keys, action)) keys[action] = bindings[action].some(c => heldCodes.has(c));
}
/** The pressed key as the player knows it, for a notification: its own character, else the key's name. */
const pressedLabel = e => (e.key.length === 1 && e.key !== ' ' ? e.key.toUpperCase() : codeLabel(e.code));
// One press of a key bound to a tap action. The camera and radar actions are bound too (Z and O by default); their
// handlers arrive with the settings they step
const tapHandlers = {
    laser: () => { aimingLaser.visible = !aimingLaser.visible; },
    bomb: () => tryDropBomb(),
    missile: () => tryFireMissile(),
    flares: () => tryDeployFlares(),
    napalm: () => tryDropNapalm(),
    aceSpawn: e => { if (e.shiftKey) toggleRivalMode(); else spawnRival(); }, // with Shift: Ace Hunt on/off · alone: spawn an ace now
    bossSummon: () => { if (!spawnBoss()) showNotification('No boss can appear right now', false, { local: true }); }, // Freaky mode: summon a boss
};

window.addEventListener('contextmenu', e => e.preventDefault()); // suppress right-click menu
window.addEventListener('mousedown', e => {
    if (!canAct()) return;
    if (e.button === 0) _mouseLMB = true;
    if (e.button === 2) tryFireMissile();
});
window.addEventListener('mouseup', e => { if (e.button === 0) _mouseLMB = false; });
window.addEventListener('mousemove', e => {
    state._mouseNDC.x = (e.clientX / window.innerWidth)  * 2 - 1;
    state._mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
});
// Losing focus never delivers keyup/mouseup — clear held input so nothing sticks
window.addEventListener('blur', clearHeldInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearHeldInput(); });

document.addEventListener('keydown', e => {
    const actions = byCode.get(e.code) ?? null; // what the pilot bound to this physical key
    if (actions) e.stopPropagation(); // a bound key is the game's: it never reaches the window-level debug shortcuts (debug/perf.js P)
    if (settingsOpen()) { if (e.key === 'Escape' && !e.repeat) closeSettings(); return; }
    if (e.key === ' ' && menuOpen() && !onControl(e)) e.preventDefault(); // no page scroll behind menus
    if (state.awaitingStart) {
        if (e.key === 'Enter' && !e.repeat && !onControl(e)) startGame();
        return;
    }
    if (state.isGameOver) {
        if (actions) hold(e.code, actions); // orbit controls during game-over free-look
        if (e.code === 'KeyG' && !e.repeat) _deathGraphEl.style.display = _deathGraphEl.style.display === 'none' ? 'block' : 'none';
        if (e.key === 'Enter' && !e.repeat && !onControl(e)) restart();
        if (e.code === 'KeyR' && !e.repeat) respawnHere(); // carry on in this session (single-player) — a fixed key here, whatever it is bound to in flight
        return;
    }
    if (splashActive()) return;
    if (e.key === 'Escape') { if (!e.repeat) togglePause(); return; }
    // Display toggles work any time; ignore auto-repeat so holding a key doesn't flicker
    if (!e.repeat) {
        if (actions) {
            if (actions.includes('mute')) showNotification(`${toggleMute() ? 'Sound off' : 'Sound on'} (${pressedLabel(e)})`, false, { local: true });
            if (actions.includes('dayNight')) { setSetting('timeOfDay', settings.timeOfDay === 'night' ? 'day' : 'night'); showNotification(`${settings.timeOfDay === 'night' ? '☾ Night' : '☀ Day'} (${pressedLabel(e)})`, false, { local: true }); }
        }
        // The debug toggles keep their fixed keys, and stay quiet while the pilot has that key bound to an action
        else if (e.code === 'KeyB') { state.debugCollision = !state.debugCollision; showNotification(state.debugCollision ? 'Hitboxes shown (B)' : 'Hitboxes hidden (B)', false, { local: true }); }
        else if (e.code === 'KeyM') { memDebugEl.classList.toggle('active'); state._memDebugTimer = 0; }
        else if (e.code === 'KeyN') { wingTrailL.pts.visible = !wingTrailL.pts.visible; wingTrailR.pts.visible = !wingTrailR.pts.visible; }
        else if (e.code === 'KeyC') _toggleColorMode();
    }
    if (state.isPaused) return;
    if (!actions) {
        if (e.code === 'KeyI' && !e.repeat && RULES.interceptors) spawnInterceptors(); // debug: instant interceptor wave
        return;
    }
    hold(e.code, actions);
    if (e.repeat) return;
    for (const action of actions) tapHandlers[action]?.(e); // a key bound to several actions runs them all
});
document.addEventListener('keyup', e => release(e.code));

// --- Gamepad (Xbox controller) support ---
const GP_DEADZONE = 0.15;
// Continuous analog state read each frame
// Left stick: X = yaw, Y = throttle  |  Right stick: X = roll, Y = pitch  |  RT = shoot
export const _gpAxes = { pitch: 0, roll: 0, yaw: 0, throttleUp: 0, throttleDown: 0, shoot: false };
/** Phone / tablet overlay (ui/touch.js) adds to the gamepad axes, so flight.js reads one set of analog inputs. */
function addTouch() {
    updateTouchAxes();
    const c = v => Math.max(-1, Math.min(1, v));
    _gpAxes.pitch = c(_gpAxes.pitch + touchAxes.pitch); _gpAxes.roll = c(_gpAxes.roll + touchAxes.roll); _gpAxes.yaw = c(_gpAxes.yaw + touchAxes.yaw);
    _gpAxes.throttleUp = Math.max(_gpAxes.throttleUp, touchAxes.throttleUp); _gpAxes.throttleDown = Math.max(_gpAxes.throttleDown, touchAxes.throttleDown);
    _gpAxes.shoot = _gpAxes.shoot || touchAxes.shoot;
}
// Previous button states for one-shot edge detection
const _gpPrev = [];
export function pollGamepad() {
    const gp = navigator.getGamepads ? navigator.getGamepads()[0] : null;
    if (!gp) { _gpAxes.pitch = _gpAxes.roll = _gpAxes.yaw = _gpAxes.throttleUp = _gpAxes.throttleDown = 0; _gpAxes.shoot = false; addTouch(); return; }
    const dz = v => Math.abs(v) > GP_DEADZONE ? v : 0;
    // Left stick X = yaw; left stick Y = throttle (up = accelerate, down = brake)
    _gpAxes.yaw         = -dz(gp.axes[0]); // lx right = yaw right (negate to match keys.d)
    const ly             =  dz(gp.axes[1]);
    _gpAxes.throttleUp   = ly < 0 ? -ly : 0; // stick up  → accelerate
    _gpAxes.throttleDown = ly > 0 ?  ly : 0; // stick down → decelerate
    // Right stick X = roll, Y = pitch
    _gpAxes.roll  =  dz(gp.axes[2]); // rx right = roll right
    _gpAxes.pitch =  dz(gp.axes[3]); // ry down  = pitch down
    // RT (button 7) → shoot (continuous while held)
    _gpAxes.shoot = (gp.buttons[7]?.value ?? 0) > 0.1;
    addTouch();
    // One-shot actions — fire only on button press (not while held)
    const pressed = b => !!gp.buttons[b]?.pressed && !_gpPrev[b];
    if (!splashActive()) {
        // Start → begin / pause / resume / restart after game over
        if (pressed(9)) { if (state.awaitingStart) startGame(); else if (state.isGameOver) restart(); else if (!settingsOpen()) togglePause(); }
        if (menuOpen()) {
            if (pressed(12)) menuNavigate(-1);                        // D-pad up
            if (pressed(13)) menuNavigate(1);                         // D-pad down
            if (pressed(0)) menuActivate();                           // A → select
            if (pressed(1) && settingsOpen()) closeSettings();        // B → back
        } else if (canAct()) {
            if (pressed(0) || pressed(1)) tryDropBomb();              // A / B → bomb
            if (pressed(2)) tryFireMissile();                         // X → missile
            if (pressed(3)) tryDeployFlares();                        // Y → flares
            if (pressed(4)) tryDropNapalm();                          // LB → napalm
            if (pressed(5)) aimingLaser.visible = !aimingLaser.visible; // RB → laser
        }
    }
    // Save button states for next frame edge detection
    for (let i = 0; i < gp.buttons.length; i++) _gpPrev[i] = !!gp.buttons[i]?.pressed;
}
