/**
 * Phone / tablet controls: an on-screen overlay, laid out by the pilot's phone preset (controls/controls.js), plus
 * optional tilt steering from the motion sensor.
 *
 *   Arcade stick the default: the left stick steers — up/down = pitch (up = nose up), left/right = roll, with a
 *                little yaw into the turn. Throttle is automatic (it holds a cruise speed); BOOST (hold), where the
 *                right wheel would be, is full throttle.
 *   Tilt         no wheels: tilting the phone steers pitch and roll, with a little yaw into the turn. Automatic
 *                throttle and BOOST as on the stick; LEVEL recentres.
 *   Pro wheels   two wheels: by default left up/down = pitch, left/right = yaw; right up/down = throttle,
 *                left/right = roll. Settings → Touch controls puts any axis on any wheel direction (setting
 *                touchWheels). The TILT toggle belongs to this preset.
 *   Hybrid       tilt steers pitch and roll; a small stick under the right thumb gives yaw (left/right) and
 *                throttle (up/down). No BOOST; LEVEL recentres.
 *   buttons      GUN (hold) beside the right wheel / BOOST · MSL · FLR · BOMB · NAP · LASER above it, on every preset
 *   tuning       Settings → Touch controls: each preset has its own sensitivity, dead zone, invert pitch, button
 *                size and opacity (the career's controls). They apply at once: size and opacity are the CSS
 *                variables --tc-scale and --tc-opacity on the overlay.
 *   indicator    between the thumbs (ui/motionIndicator.js, shared with desktop)
 *   objective    compact on phones; tap it to expand or collapse
 *   top right    ⏸ pause · TILT · LEVEL · ☾/☀ night/day · ⛶ fullscreen
 *
 * TILT: tilting the phone steers pitch and roll, relative to however you hold it when tilt starts (LEVEL
 * recentres). It reads the accelerometer's gravity vector (DeviceMotionEvent.accelerationIncludingGravity), turned
 * into the screen's frame and low-passed so hand shake doesn't register — the usual approach for tilt games; it has
 * no compass drift and none of the landscape gimbal problems of orientation angles. Response is soft: a wide range,
 * a dead zone and an expo curve. With the Pro wheels, wheel directions that carry pitch or roll lock (a wheel with
 * nothing left hides); yaw and throttle stay wherever they are, and a little yaw follows the roll so turns stay
 * coordinated. Phones that report no accelerometer data fall back to orientation angles (DeviceOrientationEvent).
 *
 * Motion access (ui/motion.js): an iPhone hands motion data out only after a tap asked for it. A saved Tilt preset
 * therefore flies the Arcade stick, with one message, until a tap that needs tilt has been allowed — Start, the
 * chooser card, LEVEL (which stays on screen while a tap can still turn tilt on). The same happens when access is
 * refused, the page isn't https://, or no motion data arrives. The saved preset is never changed by that.
 *
 * It switches on for touch screens (coarse pointer) or at the first touch anywhere. Values land in `touchAxes`,
 * which input.js adds to the gamepad axes, so flight.js needs no touch-specific code. Mouse steering is turned
 * off for the session (not saved: core/settings.js overrideForSession), since taps would otherwise move the
 * steering cursor; Settings keeps showing the player's own choice.
 * Automatic throttle runs from the start on a touch-first device; on anything else (a touch-screen laptop) it waits
 * until an overlay control is touched, so a stray tap on the screen never takes the throttle away from the keyboard.
 * Fullscreen and motion access need a completed tap, so those buttons (and LEVEL) act on touchend/click.
 */
import { tr } from '../core/i18n.js';
import { state } from '../state.js';
import { throttleTop } from '../player/flightMode.js';
import { onBoard, vehicle } from '../player/vehicle.js';
import { onSettingChange, overrideForSession, setSetting, settings } from '../core/settings.js';
import { controls, onControlsChange, setControls, touchPreset, touchTune } from '../controls/controls.js';
import { TOUCH_LIMITS, TOUCH_PRESETS } from '../controls/schema.js';
import { autoThrottle, axis, coordinatedYaw, fitTouchSize, stickRadial } from '../controls/assist.js';
import { askMotion, motionNeedsTap, motionPermission, onMotionPermission } from './motion.js';
import { maybeOfferChooser } from './presetChooser.js';
import { _steerCursorEl } from './dom.js';
import { aimingLaser } from '../player/plane.js';
import { tryDeployFlares, tryDropBomb, tryDropNapalm, tryFireMissile } from '../combat/weapons.js';
import { togglePause } from '../game/session.js';
import { showNotification } from './notifications.js';
import { openFeedback } from '../feedback/window.js';

export const touchAxes = { push: 0, pitch: 0, roll: 0, yaw: 0, throttleUp: 0, throttleDown: 0, shoot: false };

const WHEEL_TRAVEL = 56;      // px — knob travel from the centre, at button size 1
const SMALL_STICK = 110 / 150; // Hybrid's small stick against a full wheel (style.css .tc-small)
const TILT = Object.freeze({
    max: 40,          // degrees away from the reference for full deflection
    deadzone: 5,      // degrees ignored around the reference
    expo: 1.7,        // response curve: gentle near centre, full at the edge
    lowPass: 0.15,    // per sensor event: gravity-vector low-pass (hand shake and bumps don't register)
    calibration: 8,   // readings averaged into the reference when tilt starts or LEVEL is tapped
    yawMix: 0.2,      // roll also yaws a little, so turns stay coordinated
    silence: 3000,    // ms without a single reading before a tilt preset gives the stick back
});
// What the player is told, once per page, when a saved Tilt preset has to fly the stick (by motion.js state)
const TILT_NOTICE = Object.freeze({
    unknown: 'Tap Start or LEVEL to turn tilt on',
    denied: 'Tilt needs motion access (iPhone: Settings → Safari → Motion & Orientation Access) — flying with the stick',
    insecure: 'Tilt needs https:// — flying with the stick',
    unavailable: 'No motion sensor — flying with the stick',
});
// tilt: { g, ref, samples, pitch, roll, source, by, deadzone, since, silent } while the motion sensor is read
let enabled = false, tilt = null, laserButton = null;
let root = null, boost = false, sink = false, autoThrottleOn = false; // the overlay element · BOOST held · automatic throttle may run
let overlay = 'arcade', settled = false;                // the preset being flown · the page has finished loading its modules
const noticed = new Set();                              // TILT_NOTICE reasons already shown on this page
const _stick = [0, 0], _throttle = { up: 0, down: 0 };  // scratch for the shaping helpers (no per-frame garbage)
const wheels = {};         // name → { id, x, y, release, lockX, lockY, travel, el }
// Wheel directions, in the order of settings.touchWheels
const SLOTS = [['left', 'y', 'Left wheel ↕'], ['left', 'x', 'Left wheel ↔'], ['right', 'y', 'Right wheel ↕'], ['right', 'x', 'Right wheel ↔']];
const AXES = { pitch: 'Pitch', yaw: 'Yaw', roll: 'Roll', throttle: 'Throttle' };
const layout = () => settings.touchWheels.split(',');
// Settings → Touch controls: the preset names, and the sliders as [data-control name, label, step]. The names are
// what the probes and the settings audit select on; the part after 'touch.' is the tune key (limits: schema.js TOUCH_LIMITS)
const PRESET_NAMES = { arcade: 'Arcade stick', tilt: 'Tilt', pro: 'Pro dual-wheels', hybrid: 'Hybrid' };
const TUNE_SLIDERS = [['touch.sensitivity', 'Sensitivity', 0.05], ['touch.deadzone', 'Dead zone', 0.01], ['touch.size', 'Button size', 0.05], ['touch.opacity', 'Opacity', 0.05]];
const tuneKey = name => name.slice('touch.'.length);

const flying = () => !state.awaitingStart && !state.isPaused && !state.isGameOver && !document.getElementById('splash-screen');
const clamp1 = v => Math.max(-1, Math.min(1, v));
const local = text => showNotification(text, false, { local: true }); // device messages are never shared
const needsTilt = preset => preset === 'tilt' || preset === 'hybrid';

/**
 * A wheel follows one finger: x, y in -1…1 (y down = +1), back to 0 when released. lockX: only up/down; lockY: only
 * left/right. `travel` is the knob's reach in px; it grows with the button size, so full deflection stays at the edge.
 */
function makeWheel(name, el) {
    const knob = el.querySelector('.tc-knob'), w = { id: null, x: 0, y: 0, lockX: false, lockY: false, travel: WHEEL_TRAVEL, el };
    const move = t => {
        const r = el.getBoundingClientRect();
        let dx = w.lockX ? 0 : t.clientX - (r.left + r.width / 2), dy = w.lockY ? 0 : t.clientY - (r.top + r.height / 2);
        const len = Math.hypot(dx, dy);
        if (len > w.travel) { dx *= w.travel / len; dy *= w.travel / len; }
        w.x = dx / w.travel; w.y = dy / w.travel;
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
    overrideForSession('mouseSteering', false); // this page only — taps must not steer; the saved choice is untouched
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
            <button type="button" data-activate="level" class="tc-level" aria-label="Recentre tilt">LEVEL</button>
            <button type="button" data-tap="daynight" aria-label="Day or night">☾</button>
            <button type="button" data-activate="feedback" aria-label="Give feedback">✎</button>
            <button type="button" data-activate="fullscreen" aria-label="Fullscreen">⛶</button>
        </div>`;
    document.body.appendChild(root);
    makeWheel('left', root.querySelector('.tc-left'));
    makeWheel('right', root.querySelector('.tc-right'));
    laserButton = root.querySelector('[data-tap="laser"]');
    // ☾ / ☀ shows what a tap switches to, whoever changed the time of day: this button, the T key or Settings
    const dayNight = root.querySelector('[data-tap="daynight"]');
    const syncDayNight = () => { dayNight.textContent = settings.timeOfDay === 'night' ? '☀' : '☾'; };
    onSettingChange(key => { if (key === 'timeOfDay') syncDayNight(); });
    syncDayNight();
    buildTouchSettings();
    applyPreset();
    onBoard(labelButtons); labelButtons(vehicle());
    window.addEventListener('resize', applyScale); // a turned or resized phone: the size that fits changes (nothing is let go)
    window.addEventListener('orientationchange', applyScale);
    onControlsChange(applyPreset);
    onMotionPermission(applyPreset);
    // Touch-first devices fly with automatic throttle at once; elsewhere it starts with the first touch on a control
    const touchFirst = matchMedia('(pointer: coarse)').matches;
    autoThrottleOn = touchFirst;
    root.addEventListener('touchstart', () => { autoThrottleOn = true; }, { capture: true, passive: true });
    // Once every module has loaded and the start menu is up: the tilt message if one is due, and the first-launch
    // chooser — on touch-first devices only, so the tap that woke the overlay on a laptop can't land on a card
    requestAnimationFrame(() => { settled = true; tiltNotice(); if (touchFirst) maybeOfferChooser(); });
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
    // A vehicle that hovers sinks while this one is held, as it climbs on BOOST (player/vehicle.js)
    const down = root.querySelector('[data-tap="flare"]'), sinks = on => { sink = on && vehicle()?.sticks === 'hover'; down.classList.toggle('held', sink); };
    down.addEventListener('touchstart', () => sinks(true), { passive: true });
    for (const end of ['touchend', 'touchcancel']) down.addEventListener(end, () => sinks(false));
    // Fullscreen and motion access need a user activation, which browsers grant on touchend/click, not touchstart
    for (const b of root.querySelectorAll('[data-activate]')) {
        b.addEventListener('touchend', e => { e.preventDefault(); activate(b.dataset.activate, b); }, { passive: false });
        b.addEventListener('click', () => activate(b.dataset.activate, b));
    }
    // Losing the page (call, app switch) must not leave the gun firing, the boost on or a wheel held
    document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
    document.addEventListener('fullscreenchange', () => root.querySelector('[data-activate="fullscreen"]').setAttribute('aria-pressed', String(!!document.fullscreenElement)));
}

const JET_LABELS = { shoot: 'GUN', missile: 'MSL', flare: 'FLR', bomb: 'BOMB', napalm: 'NAP', laser: 'LASER', boost: 'BOOST' };
/** The buttons of what is driven (player/vehicle.js `labels`): one without a label is hidden. */
function labelButtons(v) {
    const labels = v ? v.labels ?? {} : JET_LABELS;
    root.toggleAttribute('data-vehicle', !!v);
    for (const b of root.querySelectorAll('.tc-weapons button, .tc-boost')) { const text = labels[b.dataset.hold ?? b.dataset.tap]; b.hidden = !text; if (text) b.textContent = tr(text); }
}

/** Let go of everything held: both wheels (or the stick), BOOST and GUN. */
function releaseAll() {
    for (const w of Object.values(wheels)) w.release();
    touchAxes.shoot = boost = sink = false;
    for (const b of root.querySelectorAll('[data-hold]')) b.classList.remove('held');
}

function tap(action, button) {
    if (action === 'pause') { togglePause(); return; }
    if (action === 'daynight') { setSetting('timeOfDay', settings.timeOfDay === 'night' ? 'day' : 'night'); return; } // the glyph follows the setting (syncDayNight)
    if (action === 'laser' && !vehicle()) { aimingLaser.visible = !aimingLaser.visible; button.setAttribute('aria-pressed', String(aimingLaser.visible)); return; }
    if (!flying()) return;
    if (action === 'missile') tryFireMissile();
    else if (action === 'flare') tryDeployFlares();
    else if (action === 'bomb') tryDropBomb();
    else if (action === 'napalm') tryDropNapalm();
}
function activate(action, button) {
    if (action === 'fullscreen') toggleFullscreen();
    else if (action === 'feedback') openFeedback();
    else if (action === 'tilt') toggleTilt(button);
    else if (action === 'level') level();
}
/** LEVEL: recentre while tilt is on. While a saved tilt preset still waits for motion access, this tap asks for it. */
function level() {
    if (tilt) { recalibrate(); local('Tilt recentred — this is level now'); return; }
    if (root.hasAttribute('data-tilt-wanted')) askMotion(); // inside this tap; the answer arrives through onMotionPermission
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
    const deg = (rad * 180) / Math.PI, a = Math.abs(deg), dz = tilt.deadzone;
    if (a < dz) return 0;
    return Math.sign(deg) * Math.pow(Math.min(1, (a - dz) / (TILT.max - dz)), TILT.expo);
}
function recalibrate() { tilt.ref = null; tilt.samples = []; tilt.pitch = tilt.roll = 0; }
/** One gravity reading (screen frame): calibrate first, then steer by the change from the reference. */
function onGravity(raw) {
    if (!tilt) return;
    if (tilt.silent) { tilt.silent = false; applyPreset(); } // the sensor woke up after all: back from the stick to tilt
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
    tilt.source = 'orientation';
    const b = (e.beta * Math.PI) / 180, g = (e.gamma * Math.PI) / 180;
    onGravity(toScreen(-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)));
}
/**
 * Tilt steering on: the sensors are read and the current hold becomes level. `by` says who wanted it — 'preset'
 * (a saved Tilt or Hybrid preset) or 'toggle' (the Pro wheels' TILT button). The caller lays the overlay out.
 */
function startTilt(by) {
    if (tilt) { tilt.by = by; return; }
    tilt = { g: null, ref: null, samples: [], sign: 1, pitch: 0, roll: 0, source: null, by, deadzone: TILT.deadzone, since: performance.now(), silent: false };
    window.addEventListener('devicemotion', onMotion);
    window.addEventListener('deviceorientation', onOrientation);
    document.body.classList.add('tilt-on');
}
/** Tilt steering off: sensors released, the toggle and the LEVEL button back to rest (the caller lays the overlay out). */
function stopTilt() {
    tilt = null; window.removeEventListener('devicemotion', onMotion); window.removeEventListener('deviceorientation', onOrientation);
    root.querySelector('[data-activate="tilt"]').setAttribute('aria-pressed', 'false');
    document.body.classList.remove('tilt-on');
}

// --- Presets (controls/controls.js touchPreset) ---------------------------------------------------------------
/** The message that goes with flying the stick in place of a saved tilt preset — once per page for each reason. */
function tiltNotice() {
    if (!settled || !needsTilt(touchPreset()) || overlay !== 'arcade') return;
    const reason = motionPermission() === 'granted' ? 'unavailable' : motionPermission(); // allowed, but no data arrives
    if (noticed.has(reason)) return;
    noticed.add(reason);
    local(TILT_NOTICE[reason]);
}
/** One wheel's look: hidden, or free in both directions with these hints. */
function setWheel(w, { off = false, label = '', up = '', down = '', side = '' } = {}) {
    w.lockX = w.lockY = false;
    w.el.classList.toggle('tc-off', off); w.el.classList.remove('tc-narrow');
    w.el.setAttribute('aria-label', tr(label));
    w.el.querySelector('.tc-up').textContent = tr(up);
    w.el.querySelector('.tc-down').textContent = tr(down);
    w.el.querySelector('.tc-left-hint').textContent = tr(side);
}

/**
 * Lay the overlay out for the preset in use: at start, and whenever the control choices or the motion permission
 * change. Whatever was held is let go first, so a switch in mid-touch leaves every axis at rest.
 */
/** The size the flown preset is drawn at on this screen (WR-07): its chosen size, held at what the screen can fit. */
const drawnSize = () => fitTouchSize(touchTune(overlay).size, window.innerWidth, window.innerHeight);
/** Button size to the overlay and the wheels' reach; also on a turned or resized screen, where nothing is let go. */
function applyScale() {
    if (!root) return;
    const size = drawnSize();
    root.style.setProperty('--tc-scale', String(size));
    for (const w of Object.values(wheels)) w.travel = WHEEL_TRAVEL * size;
    for (const fn of scaleListeners) fn(size);
}
const scaleListeners = [];
/** fn(size) whenever the drawn button size is set (the first-flight hint keeps clear of the weapons at it). */
export function onTouchScale(fn) { scaleListeners.push(fn); }
function applyPreset() {
    if (!root) return;
    const saved = touchPreset(), allowed = motionPermission() === 'granted';
    // The sensors follow the saved preset: read for Tilt and Hybrid once motion is allowed, released for the stick.
    // The Pro wheels keep their own TILT toggle, but not a sensor that a tilt preset switched on.
    if (needsTilt(saved)) { if (allowed) startTilt('preset'); else if (tilt) stopTilt(); }
    else if (tilt && (saved !== 'pro' || tilt.by === 'preset')) stopTilt();
    if (tilt) tilt.deadzone = needsTilt(saved) ? touchTune(saved).deadzone * TILT.max : TILT.deadzone;
    // A tilt preset flies the Arcade stick until tilt is live on this page (allowed, and the sensor reports)
    overlay = needsTilt(saved) && !(tilt && !tilt.silent) ? 'arcade' : saved;
    root.dataset.preset = overlay;
    root.toggleAttribute('data-tilt-wanted', needsTilt(saved) && motionNeedsTap()); // LEVEL stays up: its tap asks
    releaseAll();
    tiltNotice();
    // Button size and opacity belong to the preset being flown; a bigger wheel gives its knob more room
    const tune = touchTune(overlay);
    root.style.setProperty('--tc-opacity', String(tune.opacity));
    applyScale();
    for (const w of Object.values(wheels)) w.el.classList.remove('tc-small');
    if (overlay === 'pro') { applyLayout(); return; }
    // Arcade: the left wheel is the stick, the right wheel makes room for BOOST. Tilt: the phone steers, no wheels.
    // Hybrid: the phone steers, and the right wheel shrinks to a small stick for yaw and throttle.
    if (overlay === 'arcade') setWheel(wheels.left, { label: 'Stick: pitch up/down, roll left/right', up: 'PITCH', side: 'ROLL' });
    else setWheel(wheels.left, { off: true });
    if (overlay === 'hybrid') {
        setWheel(wheels.right, { label: 'Small stick: throttle up/down, yaw left/right', up: 'THR', side: 'YAW' });
        wheels.right.el.classList.add('tc-small');
        wheels.right.travel *= SMALL_STICK;
    } else setWheel(wheels.right, { off: true });
}

// --- Wheel layout (Pro wheels; Settings → Touch controls) -----------------------------------------------------
/** Hints and locks for the current layout; while tilting, pitch and roll directions lock (the phone does them). */
function applyLayout() {
    const map = layout(), phone = a => !!tilt && (a === 'pitch' || a === 'roll');
    for (const name of ['left', 'right']) {
        const w = wheels[name], v = map[name === 'left' ? 0 : 2], h = map[name === 'left' ? 1 : 3];
        w.lockY = phone(v); w.lockX = phone(h);
        w.el.classList.toggle('tc-off', w.lockX && w.lockY);
        w.el.classList.toggle('tc-narrow', w.lockX && !w.lockY);
        w.el.setAttribute('aria-label', tr`${AXES[v]} up/down, ${AXES[h]} left/right`);
        const [up, down, side] = ['.tc-up', '.tc-down', '.tc-left-hint'].map(s => w.el.querySelector(s));
        up.textContent = w.lockY ? '' : tr(v === 'throttle' ? 'FWD' : v.toUpperCase());
        down.textContent = !w.lockY && v === 'throttle' ? tr('BACK') : '';
        side.textContent = w.lockX ? '' : tr(h.toUpperCase());
        w.release();
    }
}
/**
 * Settings → Touch controls (touch devices only): the preset, the saved preset's sensitivity, dead zone, invert
 * pitch, button size and opacity, and — for the Pro wheels — four pickers that put an axis on a wheel direction
 * (picking one swaps it with the direction that had it). Every change is stored at once (controls/controls.js;
 * the wheel directions stay a device setting) and the overlay follows on the next frame. Fixed text only, set
 * with textContent.
 */
function buildTouchSettings() {
    const dialog = document.getElementById('settings-dialog');
    if (!dialog) return;
    const make = (tag, props, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
    const row = (text, control) => make('label', {}, `${text} `, control);
    const control = (node, name) => { node.dataset.control = name; return node; };
    const options = entries => entries.map(([value, text]) => make('option', { value, textContent: text }));

    const presetSelect = control(make('select', {}, ...options(TOUCH_PRESETS.map(p => [p, PRESET_NAMES[p]]))), 'touch.preset');
    const sliders = Object.fromEntries(TUNE_SLIDERS.map(([name, label, step]) => {
        const [min, max] = TOUCH_LIMITS[tuneKey(name)];
        return [tuneKey(name), row(label, control(make('input', { type: 'range', min, max, step }), name))];
    }));
    const invert = row('Invert pitch', control(make('input', { type: 'checkbox' }), 'touch.invert'));
    const wheelPickers = make('div', { className: 'tc-wheel-slots' }, ...SLOTS.map(([, , label], i) => {
        const select = make('select', {}, ...options(Object.entries(AXES)));
        select.dataset.wheelSlot = String(i);
        return row(label, select);
    }));
    // Says so when this screen cannot hold the chosen size (fitTouchSize): the slider keeps the choice, the overlay draws less
    const sizeNote = make('p', { className: 'menu-hint', hidden: true });
    onTouchScale(size => {
        const chosen = touchTune(touchPreset()).size, drawn = fitTouchSize(chosen, window.innerWidth, window.innerHeight);
        sizeNote.hidden = drawn >= chosen;
        sizeNote.textContent = drawn < chosen ? tr`Button size ${chosen} is drawn at ${drawn} on this screen — it is the most that fits beside the other controls` : '';
    });
    const box = make('fieldset', { className: 'tc-layout' }, make('legend', { textContent: 'Touch controls' }),
        row('Preset', presetSelect), sliders.sensitivity, sliders.deadzone, invert, sliders.size, sizeNote, sliders.opacity, wheelPickers);
    // First in the Controls group, which starts open on a touch device (it is what a phone player comes here for)
    const group = dialog.querySelector('#settings-controls');
    if (group) { group.querySelector('summary')?.after(box); group.open = true; } else dialog.querySelector('.menu-buttons')?.before(box);

    /** The fields show the saved preset (the Arcade stick while none is chosen) and its tuning. */
    const sync = () => {
        const preset = touchPreset(), tune = touchTune(preset), map = layout();
        presetSelect.value = preset;
        for (const input of box.querySelectorAll('input[data-control]')) {
            const key = tuneKey(input.dataset.control);
            if (input.type === 'checkbox') input.checked = tune[key]; else input.value = String(tune[key]);
        }
        wheelPickers.hidden = preset !== 'pro';
        wheelPickers.querySelectorAll('select').forEach((s, i) => { s.value = map[i]; });
    };
    // Sliders report on 'input' while they move; a select may only report 'change'. A value that is already stored is skipped.
    const store = e => {
        const name = e.target.dataset?.control;
        if (!name) return;
        const key = tuneKey(name);
        if (key === 'preset') {
            const preset = e.target.value;
            if (preset === controls().touch.preset) return;
            if (needsTilt(preset) && motionNeedsTap()) askMotion(); // first, inside this gesture (ui/motion.js)
            setControls({ touch: { preset } });
            return;
        }
        const preset = touchPreset(), value = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value);
        if (touchTune(preset)[key] !== value) setControls({ touch: { tune: { [preset]: { [key]: value } } } });
    };
    box.addEventListener('input', store);
    box.addEventListener('change', store);
    box.addEventListener('change', e => {
        if (!('wheelSlot' in e.target.dataset)) return;
        const i = Number(e.target.dataset.wheelSlot), map = layout(), j = map.indexOf(e.target.value);
        [map[i], map[j]] = [map[j], map[i]];
        setSetting('touchWheels', map.join());
    });
    onSettingChange(key => { if (key === 'touchWheels') { sync(); applyPreset(); } });
    onControlsChange(sync);
    sync();
}
/** The Pro wheels' TILT button. Turning it on asks for motion access first, inside the tap (ui/motion.js). */
function toggleTilt(button) {
    if (tilt) { stopTilt(); applyPreset(); local('Tilt steering off'); return; }
    askMotion().then(answer => {
        if (answer !== 'granted') {
            local(answer === 'insecure' ? 'Tilt needs https:// — use the wheels' : answer === 'unavailable' ? 'No motion sensor on this device' : 'Motion sensor permission denied');
            return;
        }
        if (tilt || touchPreset() !== 'pro') return; // the preset changed while the question was open
        startTilt('toggle');
        button.setAttribute('aria-pressed', 'true');
        applyPreset();
        local('Tilt steering on — your current hold is level (LEVEL recentres)');
    });
}

/** Automatic throttle (Arcade stick, Tilt): hold the cruise speed; BOOST is full throttle. A vehicle stands still without it. */
function cruiseThrottle() {
    if (boost || vehicle()) { _throttle.up = boost ? 1 : 0; _throttle.down = sink ? 1 : 0; }
    else if (autoThrottleOn) autoThrottle(state.speed, throttleTop(), _throttle);
    else _throttle.up = _throttle.down = 0;
    touchAxes.throttleUp = _throttle.up; touchAxes.throttleDown = _throttle.down;
}

/** Once per frame from input.js, before the axes are read: fold the stick or the wheels, and tilt, into touchAxes. */
export function updateTouchAxes() {
    if (!enabled) return;
    if (laserButton && laserButton.getAttribute('aria-pressed') !== String(aimingLaser.visible)) laserButton.setAttribute('aria-pressed', String(aimingLaser.visible)); // F key / gamepad too
    // A tilt preset whose sensor never reports (no accelerometer, or blocked for this site) gives the stick back
    if (tilt && tilt.by === 'preset' && !tilt.source && !tilt.silent && performance.now() - tilt.since > TILT.silence) { tilt.silent = true; applyPreset(); }
    // Axes follow flight.js: +pitch = nose down, +roll = right, +yaw = left. Stick or wheel up = nose up, like the
    // ↑ key; tilting the top edge away = nose down, like pushing a flight stick.
    if (overlay === 'arcade') {
        // One stick: up = nose up, right = roll right with a little yaw into the turn; the throttle looks after itself
        const tune = touchTune('arcade'), stick = wheels.left;
        stickRadial(stick.x, stick.y, tune.deadzone, tune.sensitivity, _stick);
        touchAxes.pitch = _stick[1] * (tune.invert ? -1 : 1);
        touchAxes.roll = _stick[0]; touchAxes.push = -_stick[1];
        touchAxes.yaw = coordinatedYaw(touchAxes.roll);
        cruiseThrottle();
        return;
    }
    if (overlay === 'tilt' || overlay === 'hybrid') {
        // The phone is the stick: its tilt away from the reference steers pitch and roll
        const tune = touchTune(overlay);
        touchAxes.pitch = clamp1(tilt.pitch * tune.sensitivity) * (tune.invert ? -1 : 1);
        touchAxes.roll = clamp1(tilt.roll * tune.sensitivity); touchAxes.push = clamp1(tilt.pitch * tune.sensitivity);
        if (overlay === 'tilt') { touchAxes.yaw = coordinatedYaw(touchAxes.roll); cruiseThrottle(); return; } // the throttle looks after itself
        // Hybrid: the small stick under the right thumb — right = yaw right, up = more throttle
        const stick = wheels.right, throttle = axis(-stick.y, tune.deadzone, tune.sensitivity);
        touchAxes.yaw = -axis(stick.x, tune.deadzone, tune.sensitivity);
        touchAxes.throttleUp = Math.max(0, throttle);
        touchAxes.throttleDown = Math.max(0, -throttle);
        return;
    }
    // Pro wheels. Each wheel direction reads "up or right" as +1: up = nose up, roll right, yaw right, more throttle
    const tune = touchTune('pro'), invert = tune.invert ? -1 : 1, v = {};
    layout().forEach((name, i) => { const [wheel, dir] = SLOTS[i], w = wheels[wheel]; v[name] = axis(dir === 'y' ? -w.y : w.x, tune.deadzone, tune.sensitivity); });
    touchAxes.pitch = (tilt ? clamp1(tilt.pitch) : -v.pitch) * invert;
    touchAxes.roll = tilt ? clamp1(tilt.roll) : v.roll; touchAxes.push = tilt ? clamp1(tilt.pitch) : v.pitch;
    touchAxes.yaw = clamp1(-v.yaw - (tilt ? touchAxes.roll * TILT.yawMix : 0));
    touchAxes.throttleUp = Math.max(0, v.throttle);
    touchAxes.throttleDown = Math.max(0, -v.throttle);
}

// Switch on for touch-first devices, or at the first touch on anything else (e.g. a touch-screen laptop)
if (matchMedia('(pointer: coarse)').matches) enable();
else window.addEventListener('touchstart', enable, { once: true, passive: true });
