/**
 * Phone / tablet controls: an on-screen overlay, laid out by the pilot's phone preset (controls/controls.js), plus
 * optional tilt steering from the motion sensor.
 *
 *   Arcade stick the default: the left stick steers — up/down = pitch (up = nose up), left/right = roll, with a
 *                little yaw into the turn. Throttle is automatic (it holds a cruise speed); BOOST (hold), where the
 *                right wheel would be, is full throttle.
 *   Pro wheels   two wheels: by default left up/down = pitch, left/right = yaw; right up/down = throttle,
 *                left/right = roll. Settings → Touch wheels puts any axis on any wheel direction (setting
 *                touchWheels). The TILT toggle belongs to this preset.
 *   buttons      GUN (hold) beside the right wheel / BOOST · MSL · FLR · BOMB · NAP · LASER above it, on every preset
 *   indicator    between the thumbs (ui/motionIndicator.js, shared with desktop)
 *   objective    compact on phones; tap it to expand or collapse
 *   top right    ⏸ pause · TILT · ☾/☀ night/day · ⛶ fullscreen
 *
 * TILT: tilting the phone steers pitch and roll, relative to however you hold it when you switch it on (LEVEL
 * recentres). It reads the accelerometer's gravity vector (DeviceMotionEvent.accelerationIncludingGravity), turned
 * into the screen's frame and low-passed so hand shake doesn't register — the usual approach for tilt games; it has
 * no compass drift and none of the landscape gimbal problems of orientation angles. Response is soft: a wide range,
 * a dead zone and an expo curve. Wheel directions that carry pitch or roll lock (a wheel with nothing left hides);
 * yaw and throttle stay wherever they are, and a little yaw follows the roll so turns stay coordinated.
 * Phones that report no accelerometer data fall back to orientation angles (DeviceOrientationEvent).
 *
 * It switches on for touch screens (coarse pointer) or at the first touch anywhere. Values land in `touchAxes`,
 * which input.js adds to the gamepad axes, so flight.js needs no touch-specific code. Mouse steering is turned
 * off for the session (not saved), since taps would otherwise move the steering cursor.
 * Automatic throttle runs from the start on a touch-first device; on anything else (a touch-screen laptop) it waits
 * until an overlay control is touched, so a stray tap on the screen never takes the throttle away from the keyboard.
 * Fullscreen and the iPhone motion permission need a completed tap, so those buttons act on touchend/click.
 * Tilt needs a secure page (https:// or localhost).
 */
import { state } from '../state.js';
import { maxSpeed } from '../config.js';
import { onSettingChange, setSetting, settings } from '../core/settings.js';
import { onControlsChange, touchPreset, touchTune } from '../controls/controls.js';
import { autoThrottle, coordinatedYaw, stickRadial } from '../controls/assist.js';
import { _steerCursorEl } from './dom.js';
import { aimingLaser } from '../player/plane.js';
import { tryDeployFlares, tryDropBomb, tryDropNapalm, tryFireMissile } from '../combat/weapons.js';
import { togglePause } from '../game/session.js';
import { showNotification } from './notifications.js';

export const touchAxes = { pitch: 0, roll: 0, yaw: 0, throttleUp: 0, throttleDown: 0, shoot: false };

const WHEEL_TRAVEL = 56;   // px — knob travel from the centre
const WHEEL_DEADZONE = 0.12;
const TILT = Object.freeze({
    max: 40,          // degrees away from the reference for full deflection
    deadzone: 5,      // degrees ignored around the reference
    expo: 1.7,        // response curve: gentle near centre, full at the edge
    lowPass: 0.15,    // per sensor event: gravity-vector low-pass (hand shake and bumps don't register)
    calibration: 8,   // readings averaged into the reference when tilt starts or LEVEL is tapped
    yawMix: 0.2,      // roll also yaws a little, so turns stay coordinated
});
let enabled = false, tilt = null, laserButton = null; // tilt: { g, ref, samples, pitch, roll, source } while tilt steering is on
let root = null, boost = false, autoThrottleOn = false; // the overlay element · BOOST held · automatic throttle may run
const _stick = [0, 0], _throttle = { up: 0, down: 0 };  // scratch for the shaping helpers (no per-frame garbage)
const wheels = {};         // name → { id, x, y, release, lockX, lockY, el }
// Wheel directions, in the order of settings.touchWheels
const SLOTS = [['left', 'y', 'Left wheel ↕'], ['left', 'x', 'Left wheel ↔'], ['right', 'y', 'Right wheel ↕'], ['right', 'x', 'Right wheel ↔']];
const AXES = { pitch: 'Pitch', yaw: 'Yaw', roll: 'Roll', throttle: 'Throttle' };
const layout = () => settings.touchWheels.split(',');

const flying = () => !state.awaitingStart && !state.isPaused && !state.isGameOver && !document.getElementById('splash-screen');
const clamp1 = v => Math.max(-1, Math.min(1, v));
const dead = v => (Math.abs(v) < WHEEL_DEADZONE ? 0 : Math.sign(v) * (Math.abs(v) - WHEEL_DEADZONE) / (1 - WHEEL_DEADZONE));
const local = text => showNotification(text, false, { local: true }); // device messages are never shared

/** A wheel follows one finger: x, y in -1…1 (y down = +1), back to 0 when released. lockX: only up/down; lockY: only left/right. */
function makeWheel(name, el) {
    const knob = el.querySelector('.tc-knob'), w = { id: null, x: 0, y: 0, lockX: false, lockY: false, el };
    const move = t => {
        const r = el.getBoundingClientRect();
        let dx = w.lockX ? 0 : t.clientX - (r.left + r.width / 2), dy = w.lockY ? 0 : t.clientY - (r.top + r.height / 2);
        const len = Math.hypot(dx, dy);
        if (len > WHEEL_TRAVEL) { dx *= WHEEL_TRAVEL / len; dy *= WHEEL_TRAVEL / len; }
        w.x = dx / WHEEL_TRAVEL; w.y = dy / WHEEL_TRAVEL;
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    w.release = () => { w.id = null; w.x = w.y = 0; knob.style.transform = ''; };
    el.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; w.id = t.identifier; move(t); }, { passive: false });
    el.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === w.id) move(t); }, { passive: false });
    const end = e => { for (const t of e.changedTouches) if (t.identifier === w.id) w.release(); };
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    wheels[name] = w;
}

/** Build the overlay once. */
function enable() {
    if (enabled) return;
    enabled = true;
    document.body.classList.add('touch');
    settings.mouseSteering = false; // session only — taps must not steer
    _steerCursorEl.style.display = 'none';

    root = document.createElement('div');
    root.id = 'touch-controls';
    root.innerHTML = `
        <div class="tc-wheel tc-left"><span class="tc-hint tc-up"></span><span class="tc-hint tc-down"></span><span class="tc-hint tc-left-hint"></span><div class="tc-knob"></div></div>
        <div class="tc-wheel tc-right"><span class="tc-hint tc-up"></span><span class="tc-hint tc-down"></span><span class="tc-hint tc-left-hint"></span><div class="tc-knob"></div></div>
        <button type="button" class="tc-boost" data-hold="boost">BOOST</button>
        <div class="tc-weapons">
            <button type="button" class="tc-gun" data-hold="shoot">GUN</button>
            <button type="button" data-tap="missile">MSL</button>
            <button type="button" data-tap="flare">FLR</button>
            <button type="button" data-tap="bomb">BOMB</button>
            <button type="button" data-tap="napalm">NAP</button>
            <button type="button" data-tap="laser" aria-pressed="true">LASER</button>
        </div>
        <div class="tc-system">
            <button type="button" data-tap="pause" aria-label="Pause">⏸</button>
            <button type="button" data-activate="tilt" aria-pressed="false">TILT</button>
            <button type="button" data-tap="level" class="tc-level" aria-label="Recentre tilt">LEVEL</button>
            <button type="button" data-tap="daynight" aria-label="Day or night">☾</button>
            <button type="button" data-activate="fullscreen" aria-label="Fullscreen">⛶</button>
        </div>
        <div class="tc-rotate">Turn your phone sideways ⟲</div>`;
    document.body.appendChild(root);
    makeWheel('left', root.querySelector('.tc-left'));
    makeWheel('right', root.querySelector('.tc-right'));
    laserButton = root.querySelector('[data-tap="laser"]');
    buildLayoutPicker();
    applyPreset();
    onControlsChange(applyPreset);
    // Touch-first devices fly with automatic throttle at once; elsewhere it starts with the first touch on a control
    autoThrottleOn = matchMedia('(pointer: coarse)').matches;
    root.addEventListener('touchstart', () => { autoThrottleOn = true; }, { capture: true, passive: true });
    // Objective panel: one compact line on phones; tap to expand or collapse
    const objective = document.getElementById('objective');
    objective?.classList.add('compact');
    objective?.addEventListener('click', () => objective.classList.toggle('compact'));

    // Hold buttons (gun, boost)
    for (const b of root.querySelectorAll('[data-hold]')) {
        const set = on => { if (b.dataset.hold === 'boost') boost = on; else touchAxes.shoot = on; b.classList.toggle('held', on); };
        b.addEventListener('touchstart', e => { e.preventDefault(); set(true); }, { passive: false });
        b.addEventListener('touchend', e => { e.preventDefault(); set(false); }, { passive: false });
        b.addEventListener('touchcancel', () => set(false));
    }
    // Tap buttons fire on touch-down (fast); a click from a mouse or keyboard works too
    for (const b of root.querySelectorAll('[data-tap]')) {
        b.addEventListener('touchstart', e => { e.preventDefault(); tap(b.dataset.tap, b); }, { passive: false });
        b.addEventListener('click', () => tap(b.dataset.tap, b));
    }
    // Fullscreen and motion permission need a user activation, which browsers grant on touchend/click, not touchstart
    for (const b of root.querySelectorAll('[data-activate]')) {
        b.addEventListener('touchend', e => { e.preventDefault(); activate(b.dataset.activate, b); }, { passive: false });
        b.addEventListener('click', () => activate(b.dataset.activate, b));
    }
    // Losing the page (call, app switch) must not leave the gun firing, the boost on or a wheel held
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) return;
        for (const w of Object.values(wheels)) w.release();
        touchAxes.shoot = false; boost = false;
        for (const b of root.querySelectorAll('[data-hold]')) b.classList.remove('held');
    });
    document.addEventListener('fullscreenchange', () => root.querySelector('[data-activate="fullscreen"]').setAttribute('aria-pressed', String(!!document.fullscreenElement)));
}

function tap(action, button) {
    if (action === 'pause') { togglePause(); return; }
    if (action === 'level') { if (tilt) { recalibrate(); local('Tilt recentred — this is level now'); } return; }
    if (action === 'daynight') { setSetting('timeOfDay', settings.timeOfDay === 'night' ? 'day' : 'night'); button.textContent = settings.timeOfDay === 'night' ? '☀' : '☾'; return; }
    if (action === 'laser') { aimingLaser.visible = !aimingLaser.visible; button.setAttribute('aria-pressed', String(aimingLaser.visible)); return; }
    if (!flying()) return;
    if (action === 'missile') tryFireMissile();
    else if (action === 'flare') tryDeployFlares();
    else if (action === 'bomb') tryDropBomb();
    else if (action === 'napalm') tryDropNapalm();
}
function activate(action, button) {
    if (action === 'fullscreen') toggleFullscreen();
    else if (action === 'tilt') toggleTilt(button);
}

function toggleFullscreen() {
    const doc = document, el = doc.documentElement;
    const isFull = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (isFull) { (doc.exitFullscreen || doc.webkitExitFullscreen)?.call(doc); return; }
    const request = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!request) { local('Fullscreen isn’t available here — on iPhone use Share → Add to Home Screen'); return; }
    try {
        const p = request.call(el, { navigationUI: 'hide' });
        const lock = () => screen.orientation?.lock?.('landscape').catch(() => {});
        if (p?.then) p.then(lock).catch(() => local('Fullscreen was blocked by the browser'));
        else lock();
    } catch { local('Fullscreen was blocked by the browser'); }
}

// --- Tilt steering ---------------------------------------------------------------------------------
// Gravity (the accelerometer's reaction vector, "up" in the device frame) turned into the screen's frame:
// sx = screen right, sy = screen up, sz = out of the screen. Pitch and roll are angles of that vector, measured
// against the reference captured when tilt starts.

/** Device-frame vector → screen frame for the current screen rotation (0, 90, 180, 270). */
function toScreen(x, y, z) {
    const a = ((screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    return { sx: x * c - y * s, sy: x * s + y * c, sz: z };
}
const pitchOf = v => Math.atan2(v.sy, v.sz);                    // leaning the top edge away lowers it
const rollOf = v => Math.atan2(v.sx, Math.hypot(v.sy, v.sz));   // dipping the right edge lowers it
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Radians away from the reference → -1…1: dead zone, then an expo curve for fine control near the centre. */
function tiltAxis(rad) {
    const deg = (rad * 180) / Math.PI, a = Math.abs(deg);
    if (a < TILT.deadzone) return 0;
    return Math.sign(deg) * Math.pow(Math.min(1, (a - TILT.deadzone) / (TILT.max - TILT.deadzone)), TILT.expo);
}
function recalibrate() { tilt.ref = null; tilt.samples = []; tilt.pitch = tilt.roll = 0; }
/** One gravity reading (screen frame): calibrate first, then steer by the change from the reference. */
function onGravity(raw) {
    if (!tilt) return;
    const g = tilt.g ? { sx: tilt.g.sx + (raw.sx - tilt.g.sx) * TILT.lowPass, sy: tilt.g.sy + (raw.sy - tilt.g.sy) * TILT.lowPass, sz: tilt.g.sz + (raw.sz - tilt.g.sz) * TILT.lowPass } : raw;
    tilt.g = g;
    if (!tilt.ref) {
        tilt.samples.push(raw);
        if (tilt.samples.length < TILT.calibration) return;
        const n = tilt.samples.length, avg = k => tilt.samples.reduce((t, v) => t + v[k], 0) / n;
        tilt.ref = { sx: avg('sx'), sy: avg('sy'), sz: avg('sz') };
        // Some browsers report the vector with the opposite sign: hold posture always has "up" towards the screen's
        // top and face, so flip everything if the reference points the other way
        tilt.sign = tilt.ref.sy + tilt.ref.sz < 0 ? -1 : 1;
        tilt.g = { ...tilt.ref };
        return;
    }
    const s = tilt.sign, cur = { sx: g.sx * s, sy: g.sy * s, sz: g.sz * s }, ref = { sx: tilt.ref.sx * s, sy: tilt.ref.sy * s, sz: tilt.ref.sz * s };
    tilt.pitch = -tiltAxis(wrap(pitchOf(cur) - pitchOf(ref))); // +pitch = nose down: top edge tipped away
    tilt.roll = -tiltAxis(rollOf(cur) - rollOf(ref));          // +roll = right: right edge dipped
}
function onMotion(e) {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x === null) return;
    tilt.source = 'motion';
    onGravity(toScreen(a.x, a.y, a.z));
}
/** Fallback for phones without accelerometer data: gravity rebuilt from orientation angles. */
function onOrientation(e) {
    if (!tilt || tilt.source === 'motion' || e.beta === null) return;
    const b = (e.beta * Math.PI) / 180, g = (e.gamma * Math.PI) / 180;
    onGravity(toScreen(-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)));
}
function setTiltMode(on) {
    document.body.classList.toggle('tilt-on', on);
    applyPreset();
}
/** Tilt steering off: sensors released, the toggle and the LEVEL button back to rest (the caller lays the overlay out). */
function stopTilt() {
    tilt = null; window.removeEventListener('devicemotion', onMotion); window.removeEventListener('deviceorientation', onOrientation);
    root.querySelector('[data-activate="tilt"]').setAttribute('aria-pressed', 'false');
    document.body.classList.remove('tilt-on');
}

// --- Presets (controls/controls.js touchPreset) ---------------------------------------------------------------
// Tilt and Hybrid get their own overlays next; until then a saved 'tilt' or 'hybrid' flies the Arcade stick, so
// every stored preset flies.
const overlayPreset = () => (touchPreset() === 'pro' ? 'pro' : 'arcade');

/** Lay the overlay out for the preset in use: at start, and whenever the control choices change. */
function applyPreset() {
    if (!root) return;
    const preset = overlayPreset();
    root.dataset.preset = preset;
    boost = false; root.querySelector('.tc-boost').classList.remove('held');
    if (preset === 'pro') { applyLayout(); return; }
    // Arcade: the left wheel is the stick (both directions free), the right wheel makes room for BOOST
    if (tilt) stopTilt();
    const stick = wheels.left, spare = wheels.right;
    stick.lockX = stick.lockY = false;
    stick.el.classList.remove('tc-off', 'tc-narrow');
    stick.el.setAttribute('aria-label', 'Stick: pitch up/down, roll left/right');
    stick.el.querySelector('.tc-up').textContent = 'PITCH';
    stick.el.querySelector('.tc-down').textContent = '';
    stick.el.querySelector('.tc-left-hint').textContent = 'ROLL';
    stick.release();
    spare.el.classList.add('tc-off'); spare.el.classList.remove('tc-narrow');
    spare.release();
}

// --- Wheel layout (Pro wheels; Settings → Touch wheels) -------------------------------------------------------
/** Hints and locks for the current layout; while tilting, pitch and roll directions lock (the phone does them). */
function applyLayout() {
    const map = layout(), phone = a => !!tilt && (a === 'pitch' || a === 'roll');
    for (const name of ['left', 'right']) {
        const w = wheels[name], v = map[name === 'left' ? 0 : 2], h = map[name === 'left' ? 1 : 3];
        w.lockY = phone(v); w.lockX = phone(h);
        w.el.classList.toggle('tc-off', w.lockX && w.lockY);
        w.el.classList.toggle('tc-narrow', w.lockX && !w.lockY);
        w.el.setAttribute('aria-label', `${AXES[v]} up/down, ${AXES[h]} left/right`);
        const [up, down, side] = ['.tc-up', '.tc-down', '.tc-left-hint'].map(s => w.el.querySelector(s));
        up.textContent = w.lockY ? '' : v === 'throttle' ? 'FWD' : v.toUpperCase();
        down.textContent = !w.lockY && v === 'throttle' ? 'BACK' : '';
        side.textContent = w.lockX ? '' : h.toUpperCase();
        w.release();
    }
}
/** Four pickers in the Settings dialog (touch devices only); picking an axis swaps it with the direction that had it. */
function buildLayoutPicker() {
    const dialog = document.getElementById('settings-dialog');
    if (!dialog) return;
    const box = document.createElement('fieldset');
    box.className = 'tc-layout';
    box.innerHTML = '<legend>Touch wheels</legend>' + SLOTS.map(([, , label], i) =>
        `<label>${label} <select data-wheel-slot="${i}">${Object.entries(AXES).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>`).join('');
    dialog.querySelector('.menu-buttons')?.before(box);
    const sync = () => { const map = layout(); box.querySelectorAll('select').forEach((s, i) => { s.value = map[i]; }); };
    box.addEventListener('change', e => {
        const i = Number(e.target.dataset.wheelSlot), map = layout(), j = map.indexOf(e.target.value);
        [map[i], map[j]] = [map[j], map[i]];
        setSetting('touchWheels', map.join());
    });
    onSettingChange(key => { if (key === 'touchWheels') { sync(); applyPreset(); } });
    sync();
}
async function toggleTilt(button) {
    if (tilt) { stopTilt(); applyPreset(); local('Tilt steering off'); return; }
    if (!('DeviceMotionEvent' in window) || !window.isSecureContext) {
        local(window.isSecureContext ? 'No motion sensor on this device' : 'Tilt needs https:// — use the wheels');
        return;
    }
    try { // iPhone: both sensors need the player's permission, asked from this tap
        for (const Ev of [window.DeviceMotionEvent, window.DeviceOrientationEvent]) {
            if (typeof Ev?.requestPermission === 'function' && await Ev.requestPermission() !== 'granted') { local('Motion sensor permission denied'); return; }
        }
    } catch { local('Motion sensor permission denied'); return; }
    tilt = { g: null, ref: null, samples: [], sign: 1, pitch: 0, roll: 0, source: null };
    window.addEventListener('devicemotion', onMotion);
    window.addEventListener('deviceorientation', onOrientation);
    button.setAttribute('aria-pressed', 'true'); setTiltMode(true);
    local('Tilt steering on — your current hold is level (LEVEL recentres)');
}

/** Once per frame from input.js, before the axes are read: fold the stick or the wheels, and tilt, into touchAxes. */
export function updateTouchAxes() {
    if (!enabled) return;
    if (laserButton && laserButton.getAttribute('aria-pressed') !== String(aimingLaser.visible)) laserButton.setAttribute('aria-pressed', String(aimingLaser.visible)); // F key / gamepad too
    // Axes follow flight.js: +pitch = nose down, +roll = right, +yaw = left. Stick or wheel up = nose up, like the
    // ↑ key; tilting the top edge away = nose down, like pushing a flight stick.
    if (overlayPreset() === 'arcade') {
        // One stick: up = nose up, right = roll right with a little yaw into the turn; the throttle looks after itself
        const tune = touchTune('arcade'), stick = wheels.left;
        stickRadial(stick.x, stick.y, tune.deadzone, tune.sensitivity, _stick);
        touchAxes.pitch = _stick[1] * (tune.invert ? -1 : 1);
        touchAxes.roll = _stick[0];
        touchAxes.yaw = coordinatedYaw(touchAxes.roll);
        if (boost) { _throttle.up = 1; _throttle.down = 0; }
        else if (autoThrottleOn) autoThrottle(state.speed, maxSpeed, _throttle);
        else _throttle.up = _throttle.down = 0;
        touchAxes.throttleUp = _throttle.up; touchAxes.throttleDown = _throttle.down;
        return;
    }
    // Each wheel direction reads "up or right" as +1: up = nose up, roll right, yaw right, more throttle
    const v = {};
    layout().forEach((axis, i) => { const [name, dir] = SLOTS[i], w = wheels[name]; v[axis] = dir === 'y' ? -dead(w.y) : dead(w.x); });
    touchAxes.pitch = tilt ? clamp1(tilt.pitch) : -v.pitch;
    touchAxes.roll = tilt ? clamp1(tilt.roll) : v.roll;
    touchAxes.yaw = clamp1(-v.yaw - (tilt ? touchAxes.roll * TILT.yawMix : 0));
    touchAxes.throttleUp = Math.max(0, v.throttle);
    touchAxes.throttleDown = Math.max(0, -v.throttle);
}

// Switch on for touch-first devices, or at the first touch on anything else (e.g. a touch-screen laptop)
if (matchMedia('(pointer: coarse)').matches) enable();
else window.addEventListener('touchstart', enable, { once: true, passive: true });
