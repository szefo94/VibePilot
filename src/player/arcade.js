/**
 * Arcade flight: a second flight model beside the one in flight.js, quicker and simpler to steer. Settings →
 * Controls and key Y choose it, for the Toybox and for the islands apart; multiplayer (?mp) always flies the classic one.
 *
 *   speed    the plane cruises by itself; throttle up is a boost while it is held, throttle down a brake that tightens the
 *            turns. Climbing costs nothing and diving gives nothing.
 *   keys     a rate follows its key within a few frames and dies as fast. A tap is a small step, a hold the full rate. The
 *            attitude stays as the pilot left it: nothing levels the plane. A banked plane turns the way it leans.
 *   mouse    moves an aim point that stands still in the world, and the plane flies to it, leaning into the turn and
 *            levelling its wings when it is there. The view turns part of the way ahead of the nose.
 *   who steers   whoever acted last: a key hands over the aim, a real movement of the mouse (not a knock) takes it back.
 */
import { settings } from '../core/settings.js';
import { state } from '../state.js';
import { _gpAxes, keys } from '../input.js';
import { ARCADE, arcade } from './flightMode.js';
import { nitro } from './nitro.js';
import { plane } from './plane.js';

const _f = new THREE.Vector3(), _u = new THREE.Vector3(), _l = new THREE.Vector3(), _w = new THREE.Vector3(), _p = new THREE.Vector3();
const _q = new THREE.Quaternion(), _turn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3(0, 0, 1), last = new THREE.Vector3(Infinity, 0, 0), camUp = new THREE.Vector3(0, 1, 0);
const held = { pitch: 0, roll: 0, yaw: 0 };
let byMouse = false, still = 0, rollKept = 0, knock = 0, turning = 0, lean = 1;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const share = (k, dt) => 1 - Math.pow(1 - k, dt);
const nose = out => out.set(0, 0, 1).applyQuaternion(plane.quaternion);

function reset() { nose(aim); byMouse = false; turning = rollKept = knock = state._mouseMove.x = state._mouseMove.y = 0; }
/** The plane has been turned by what it touched: the aim goes with the nose, or it would fly straight back into it. */
export function glancedOff() { nose(aim); state.pitchRate = state.yawRate = 0; }
export const aimAtNose = () => { nose(aim); };
/** Is the mouse steering just now, and where to? For the camera and the cursor. */
export const aiming = () => (arcade() && byMouse ? aim : null);
/** Point the aim at `dir` (a unit vector), as the mouse would: for tests. */
export function aimAt(dir) { byMouse = true; aim.copy(dir); }

/** One axis: −1 … 1 of its full rate. A key eases in, a stick is taken at its word. */
function input(axis, key, stick, dt) {
    held[axis] = key ? held[axis] + dt : 0;
    return clamp(key * (ARCADE.tap + (1 - ARCADE.tap) * smooth(0, ARCADE.tapFrames, held[axis])) + stick, -1, 1);
}
const key = (plus, minus) => (keys[plus] ? 1 : 0) - (keys[minus] ? 1 : 0);

/** The mouse's movement since the last step, turned into aim. */
function moveAim(dt, steeredByKeys) {
    const { x, y } = state._mouseMove;
    state._mouseMove.x = state._mouseMove.y = 0;
    if (!settings.mouseSteering || steeredByKeys) { byMouse = false; knock = 0; return; }
    if (!byMouse) {
        knock = knock * Math.pow(0.9, dt) + Math.hypot(x, y);
        if (knock < ARCADE.wake) return;
        byMouse = true; knock = 0; turning = 0; nose(aim);
    }
    if (x || y) { // across the screen as the pilot sees it
        _l.crossVectors(camUp, aim).normalize(); _u.crossVectors(aim, _l); // left and up, seen along the aim
        aim.addScaledVector(_l, Math.tan(clamp(-x * ARCADE.mouseSpeed, -1, 1))).addScaledVector(_u, Math.tan(clamp(-y * ARCADE.mouseSpeed * (settings.invertPitch ? -1 : 1), -1, 1))).normalize();
    }
    const off = nose(_f).angleTo(aim); // never further off the nose than the view can show
    if (off > ARCADE.aimCone) {
        _turn.identity().slerp(_q.setFromUnitVectors(_f, aim), ARCADE.aimCone / off); // (before aim is written to)
        aim.copy(_f).applyQuaternion(_turn);
    }
}

/** Turn the plane towards the aim, leaning into the turn. */
function flyToAim(dt, agility) {
    nose(_f);
    const off = _f.angleTo(aim), wanted = Math.min(off * ARCADE.aimGain, ARCADE.aimTurn * agility);
    turning = Math.min(off / dt, turning + (wanted - turning) * share(ARCADE.aimEase, dt));
    if (off > 1e-4) plane.quaternion.premultiply(_turn.identity().slerp(_q.setFromUnitVectors(_f, aim), turning * dt / off)).normalize();
    if (rollKept > 0) { rollKept -= dt; return; }
    const flat = smooth(0.2, 0.5, Math.hypot(_f.x, _f.z)); // straight up or down there is no level to lean from
    const want = Math.asin(clamp((_f.x * aim.z - _f.z * aim.x) * ARCADE.bankPerAim, -ARCADE.bankMax, ARCADE.bankMax)); // the left wing's height
    _l.set(1, 0, 0).applyQuaternion(plane.quaternion); _u.set(0, 1, 0).applyQuaternion(plane.quaternion);
    let d = want - Math.atan2(_l.y, _u.y); d = Math.atan2(Math.sin(d), Math.cos(d));
    plane.rotateZ(clamp(d * ARCADE.bankGain, -ARCADE.roll, ARCADE.roll) * flat * dt);
}

const wish = { up: 0, down: 0, pitch: 0, roll: 0, yaw: 0, aim: null, moved: false };
/**
 * What the pilot asks for in this step, from the keys, the sticks and the mouse, for this model and for a beast's (mount.js): `up` and `down`
 * 0…1, `pitch` (+ nose down), `roll` (+ right), `yaw` (+ left) −1…1, `aim` where the mouse points, or null; `moved`: the plane was placed somewhere else.
 */
export function readPilot(dt) {
    wish.moved = last.distanceToSquared(plane.position) > 400;
    if (wish.moved) reset(); // placed somewhere else (a respawn), or back from classic flight
    if (state._edgeTurn) nose(aim); // the edge's autopilot has the plane
    last.copy(plane.position);
    wish.up = keys.throttleUp || nitro.on ? 1 : _gpAxes.throttleUp; wish.down = wish.up > 0 ? 0 : keys.throttleDown ? 1 : _gpAxes.throttleDown;
    wish.pitch = input('pitch', key('pitchDown', 'pitchUp') * (settings.invertPitch ? -1 : 1), _gpAxes.pitch, dt);
    wish.roll = input('roll', key('rollRight', 'rollLeft'), _gpAxes.roll, dt); wish.yaw = input('yaw', key('yawLeft', 'yawRight'), _gpAxes.yaw, dt);
    still = state._mouseMove.x || state._mouseMove.y ? 0 : still + dt;
    moveAim(dt, !!(wish.pitch || wish.yaw || (wish.roll && still > ARCADE.mouseRest)));
    wish.aim = byMouse ? aim : null;
    return wish;
}

/**
 * Speed and attitude for one simulation step (flight.js moves the plane). `pilot`: the co-pilot's hand on it (copilot/fly.js), each
 * part where it is given: { dir: where to fly, whatever the keys say, speed: in place of the throttle's, turn: × its agility }.
 */
export function flyArcade(dt, pilot = null) {
    const { up, down, pitch, roll, yaw } = readPilot(dt);
    const speed = pilot?.speed ?? ARCADE.cruise + (ARCADE.boost - ARCADE.cruise) * up - (ARCADE.cruise - ARCADE.brake) * down;
    state.speed += (speed - state.speed) * share(ARCADE.throttleEase, dt);
    const agility = (1 + ARCADE.brakeTurn * down) * (pilot?.turn ?? 1);
    if (pilot?.dir) {
        state._mouseMove.x = state._mouseMove.y = 0; byMouse = true; rollKept = 0; aim.copy(pilot.dir);
        state.pitchRate = state.rollRate = state.yawRate = 0; flyToAim(dt, agility); plane.quaternion.normalize(); return;
    }

    if (roll) rollKept = ARCADE.rollKeep;
    const k = share(ARCADE.respond, dt);
    state.pitchRate += (pitch * ARCADE.pitch * agility - state.pitchRate) * k;
    state.rollRate += (roll * ARCADE.roll - state.rollRate) * k;
    state.yawRate += (yaw * ARCADE.yaw * agility - state.yawRate) * k;
    if (byMouse) flyToAim(dt, agility);
    else {
        nose(_f); _l.set(1, 0, 0).applyQuaternion(plane.quaternion);
        plane.quaternion.premultiply(_q.setFromAxisAngle(UP, -_l.y * Math.hypot(_f.x, _f.z) * ARCADE.bankTurn * agility * dt));
    }
    plane.rotateX(state.pitchRate * dt); plane.rotateZ(state.rollRate * dt); plane.rotateY(state.yawRate * dt);
    plane.quaternion.normalize();
}

/**
 * Which way is up for the chase camera. Under the keys it leans with the plane, a moment late, so up stays up on the screen
 * through loops and rolls; under the mouse, or with reduced motion, it keeps the horizon level except in a steep climb or dive.
 */
export function cameraUp(dt, still) {
    nose(_f); _u.set(0, 1, 0).applyQuaternion(plane.quaternion);
    lean += ((byMouse || still ? 0.2 + 0.8 * smooth(0.6, 0.92, Math.abs(_f.y)) : 1) - lean) * share(0.08, dt);
    _w.copy(UP).lerp(_u, lean);
    if (_w.lengthSq() > 0.01) camUp.lerp(_w.normalize(), share(0.12, dt));
    if (camUp.lengthSq() < 0.01) camUp.copy(_u);
    return camUp.normalize();
}

/** The mouse's aim on the screen; out of sight while the keys steer. */
export function drawAim(el, camera) {
    el.style.opacity = byMouse ? '' : '0';
    if (!byMouse) return;
    _p.copy(plane.position).addScaledVector(aim, 260).project(camera);
    el.style.left = `${(_p.x + 1) * 0.5 * window.innerWidth}px`; el.style.top = `${(1 - _p.y) * 0.5 * window.innerHeight}px`;
}
