/**
 * Drives the vehicle in force (player/vehicle.js): what the pilot asks for, the step, the walls, the sight. (The camera: player/camera.js.)
 *
 *   input   { forward, turn, strafe, lift: −1…1, + is ahead, right, right, up;  mouseX, mouseY: radians the pilot has moved
 *             the aim by since the last step, + is right and up (the mouse, a finger's drag, the arrows of 'drive', and the right stick where it is free);
 *             byKeys: the arrows are moving it;
 *             fire: the trigger is held }
 *   sticks  'drive'   W S ahead and back, A D turn, the arrows aim · left stick the same, right stick aims (on a pad that is not a Deck, the lines below; a Deck: left stick W A S D, right the arrows) · phone: left stick, a drag on the right aims, or a second stick (tank)
 *           'dive'    W S ahead and back, A D or ← → turn, ↑ ↓ lift · left stick turns and lifts, right stick goes ahead and back · phone: left stick, a lever for the engine
 *           'hover'   W S ahead and back, A D turn, ← → bank (sideways), ↑ ↓ lift · left stick ahead and sideways, right stick turns and lifts · phone: left stick
 *                     ahead and turn, right stick lifts and banks (ui/touch.js touchDrive)
 */
import { settings } from '../core/settings.js';
import { state } from '../state.js';
import { camera } from '../core/scene.js';
import { pullTrigger } from '../combat/weapons.js';
import { onHook } from '../game/hooks.js';
import { _asKeys, _gpAxes, _mouseLMB, keys } from '../input.js';
import { touchAim, touchDrive } from '../ui/touch.js';
import { roomHold, solidWorld } from '../world/solidWorld.js';
import { plane, planePartBoxes } from './plane.js';
import { hideJet, sight, vehicle } from './vehicle.js';
import { copilot } from './copilot/mode.js';
import { lookOut, steer, steerTrigger } from './copilot/steer.js';

const MOUSE = 0.0028, PAD_AIM = 0.032, KEY_AIM = [0.034, 0.022], TAP = 0.3, RAMP = 14; // radians per pixel, and per frame at full stick, and at a held arrow, which starts at TAP of it for fine aiming and takes RAMP frames
const input = { forward: 0, turn: 0, strafe: 0, lift: 0, mouseX: 0, mouseY: 0, byKeys: false, fire: false };
let heldAim = 0;
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _at = new THREE.Vector3(), _hit = {};
const unit = v => Math.max(-1, Math.min(1, v)), key = (plus, minus) => (keys[plus] ? 1 : 0) - (keys[minus] ? 1 : 0);

function readInput(sticks, dt) {
    const g = _gpAxes, t = touchDrive, gas = g.throttleUp - g.throttleDown, side = key('rollRight', 'rollLeft'), nose = key('pitchUp', 'pitchDown');
    let aimX = 0, aimY = 0;
    input.strafe = t.strafe; input.lift = t.lift;
    input.forward = key('throttleUp', 'throttleDown') + t.forward; input.turn = key('yawRight', 'yawLeft') + t.turn;
    // (_asKeys, a Steam Deck: yaw and throttle are its left stick and mean A D and W S; roll and push are the right one and mean the arrows)
    if (sticks === 'dive') {
        input.forward += gas; input.turn += side + g.roll - (_asKeys ? g.yaw : 0);
        input.lift += nose * (settings.invertPitch ? -1 : 1) - g.pitch;
    } else if (sticks === 'hover') {
        input.lift += nose + (_asKeys ? g.push : gas); input.forward += _asKeys ? gas : g.push; input.strafe += side + g.roll; input.turn -= g.yaw;
    } else if (_asKeys) {
        input.forward += gas; input.turn -= g.yaw; aimX = g.roll + t.gunX; aimY = g.push + t.gunY;
    } else {
        input.forward += g.push; input.turn += g.roll; aimX = -g.yaw + t.gunX; aimY = gas + t.gunY;
    }
    input.byKeys = sticks === 'drive' && !!(side || nose);
    heldAim = input.byKeys ? heldAim + dt : 0;
    const arrow = input.byKeys ? Math.min(1, TAP + (1 - TAP) * heldAim / RAMP) * dt : 0;
    for (const k of ['forward', 'turn', 'strafe', 'lift']) input[k] = unit(input[k]);
    const m = state._mouseMove, on = settings.mouseSteering ? MOUSE : 0;
    input.mouseX = m.x * on + aimX * PAD_AIM * dt + side * KEY_AIM[0] * arrow; input.mouseY = -m.y * on * (settings.invertPitch ? -1 : 1) + aimY * PAD_AIM * dt + nose * KEY_AIM[1] * arrow;
    input.mouseX += t.aimX; input.mouseY += t.aimY;
    m.x = m.y = t.aimX = t.aimY = 0;
    input.fire = !!(keys.fire || _mouseLMB || g.shoot);
    return input;
}

/** Walls and furniture: out of them again, and what is left of the way goes along them. */
function bump(v, solids, now) {
    for (let round = 0; round < 3; round++) {
        let deep = 0;
        for (const [x, y, z, r] of v.points) {
            _p.set(x, y, z).applyQuaternion(plane.quaternion).add(plane.position);
            if (solids.hit(_p.x, _p.y, _p.z, r, now, _hit) !== 0 && _hit.depth > deep) { deep = _hit.depth; _n.set(_hit.nx, _hit.ny, _hit.nz); }
        }
        if (!deep) return;
        plane.position.addScaledVector(_n, deep + 0.05);
        const into = -v.velocity.dot(_n);
        if (into > 0) { v.velocity.addScaledVector(_n, into); v.bumped?.(into, _n); }
    }
}

/** One simulated step (player/flight.js). */
export function drive(dt) {
    const v = vehicle(), sw = solidWorld();
    readInput(v.sticks, dt);
    if (copilot()) { steer(dt, v, input); input.fire = steerTrigger(dt, input.fire); } // it presses what the pilot leaves alone
    else if (touchAim() === 'auto') lookOut(dt, v);
    v.fly(dt, input);
    if (sw && !roomHold()) {
        const { edge } = sw.arena, p = plane.position;
        if (v.contact) v.contact(sw.solids, dt, sw.now()); else bump(v, sw.solids, sw.now());
        if (edge) { p.x = Math.max(-edge.x, Math.min(edge.x, p.x)); p.z = Math.max(-edge.z, Math.min(edge.z, p.z)); if (edge.top != null) p.y = Math.min(edge.top, p.y); }
    }
    state.speed = v.velocity.length();
    plane.updateMatrixWorld(true);
    // One box round each of the first few spheres, for what is picked up by touch
    planePartBoxes.forEach((b, i) => { const [x, y, z, r] = v.points[i % v.points.length]; b.min.copy(b.max.set(x, y, z).applyMatrix4(plane.matrixWorld)); b.expandByScalar(r); });
    if (!input.fire || !v.use?.('fire')) pullTrigger(dt, input.fire);
}

// The sight: a ring where the gun points, for vehicles without a nose to look along
const ring = Object.assign(document.createElement('div'), { id: 'vehicle-sight', hidden: true });
document.body.appendChild(ring);
onHook('frame', () => {
    const v = vehicle();
    hideJet();
    ring.hidden = !v || v.sightAt === 0 || state._playerDown || state.isGameOver || state.isPaused;
    if (ring.hidden) return;
    sight(_at, _d); _at.addScaledVector(_d, v.sightAt ?? 260).project(camera);
    ring.hidden = _at.z > 1;
    ring.style.left = `${(_at.x + 1) * 50}%`; ring.style.top = `${(1 - _at.y) * 50}%`;
});
