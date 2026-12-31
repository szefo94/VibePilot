/**
 * Tryk the ram, the cue of the games on straw (toybox/rooms/cuePlay.js), as player/vehicle.js asks of a vehicle. Left alone he walks about and
 * butts nobody; while it is his turn at the table the game moves him.
 *
 *   field.game   set before he is boarded, or null: { fly(t, dt, input) → true: he has been moved, camera(dt, camera, t) → true: it has been
 *                turned, use(action), pose: as ramModel.js step, held: walls do not touch him, ammo, names, keys, touchHint, labels }
 *   t            { x, y (over the ground), z, heading, v, rate, vx, vz }: where he is
 */
import { _playCue } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { PUFF, emit } from '../../effects/particles.js';
import { plane } from '../plane.js';
import { keepOut, newRide } from './farmDrive.js';
import { ramModel } from './ramModel.js';

const F = groundLevel, RIDE = 18, WALK = Object.freeze({ speed: 4.2, back: 1.8, turn: 0.062 }), POINTS = [[0, 9, 12], [0, -9, 12]], EYE = Object.freeze({ back: 118, up: 78, ahead: 90 }), DUST = [0.72, 0.62, 0.42];
const ease = (k, dt) => 1 - (1 - k) ** dt;
export const field = { game: null };
export const t = newRide();
let model = null, snap = true, step = 0;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), was = { x: 0, z: 0 };

/** Hooves on the ground: heard, and seen in the dust. `beat`: ramModel.js; `last`: what this returned before. */
export function hooves(beat, last, x, y, z, v) {
    const now = Math.floor(beat / (Math.PI / 2)); if (now === last || v < 0.8) return now;
    _playCue('hoof', Math.min(1, v / 10)); if (v > 2.5) emit(PUFF, x + (Math.random() - 0.5) * 12, F + y + 2, z + (Math.random() - 0.5) * 12, { vy: 8, life: 0.6, s0: 3, s1: 9, color: DUST, a: 0.3 });
    return now;
}
function pose(dt, v) {
    const g = field.game, moved = Math.hypot(t.x - was.x, t.z - was.z), ahead = (t.x - was.x) * Math.sin(t.heading) + (t.z - was.z) * Math.cos(t.heading); was.x = t.x; was.z = t.z;
    plane.position.set(t.x, F + t.y + RIDE, t.z); plane.quaternion.setFromEuler(_e.set(0, t.heading, 0)); plane.updateMatrixWorld(true);
    const p = g?.held ? g.pose : { head: 0.12 * Math.min(1, Math.abs(t.v)) }; if (!dt) return; const turned = v ? 0 : Math.abs(t.rate) * 12 * dt;
    model.step(dt, (moved < 60 ? Math.sign(ahead || 1) * moved : 0) * (p.air ? 0 : 1) + turned, p); if (!p.air) step = hooves(model.beat, step, t.x, t.y, t.z, moved / dt);
}

export const ram = {
    id: 'ram', name: 'Tryk the ram', sticks: 'drive', points: [[0, 4, 9, 14], [0, 4, -9, 14]], velocity: new THREE.Vector3(), rev: 0, materials: [], sightAt: 0,
    mesh() { model ??= ramModel(); model.root.position.y = -RIDE; return model.root; },
    get drive() { return t; },
    place(position, heading) { Object.assign(t, newRide(position.x, position.z, heading), { y: 0 }); was.x = t.x; was.z = t.z; snap = true; ram.velocity.set(0, 0, 0); pose(0); },
    fly(dt, input) {
        if (field.game?.fly?.(t, dt, input)) { t.v = t.rate = t.vx = t.vz = 0; pose(dt); return; }
        const k = ease(0.14, dt); t.y = 0; t.rate += (-input.turn * WALK.turn - t.rate) * ease(0.25, dt); t.heading = Math.atan2(Math.sin(t.heading + t.rate * dt), Math.cos(t.heading + t.rate * dt));
        t.v += (input.forward * (input.forward > 0 ? WALK.speed : WALK.back) - t.v) * k; t.vx = Math.sin(t.heading) * t.v; t.vz = Math.cos(t.heading) * t.v; t.x += t.vx * dt; t.z += t.vz * dt; pose(dt, Math.abs(t.v) > 0.3);
    },
    contact(solids) {
        if (!field.game?.held) keepOut(t, POINTS, solids, [], F);
        plane.position.set(t.x, F + t.y + RIDE, t.z); ram.velocity.set(t.vx, 0, t.vz);
    },
    touch: () => true,
    camera(dt, camera) {
        if (field.game?.camera?.(dt, camera, t)) return;
        const s = Math.sin(t.heading), c = Math.cos(t.heading), k = snap ? 1 : ease(0.12, dt); snap = false;
        camera.position.lerp(_v.set(t.x - s * EYE.back, F + EYE.up, t.z - c * EYE.back), k); camera.lookAt(_w.set(t.x + s * EYE.ahead, F + 16, t.z + c * EYE.ahead));
    },
    aim(origin, dir) { origin.copy(plane.position); dir.set(Math.sin(t.heading), 0, Math.cos(t.heading)); },
    use(action) { field.game?.use(action); return true; },
    get ammo() { return field.game?.ammo ?? {}; }, get names() { return field.game?.names ?? {}; }, get labels() { return field.game?.labels ?? {}; },
    get keys() { return field.game?.keys ?? [['throttleUp yawLeft throttleDown yawRight', 'Walk and turn']]; }, get touchHint() { return field.game?.touchHint ?? []; },
    debris: [0xf3ead6, 0xe4d7ba, 0xd2c19c, 0xc79a55, 0x4a3a30, 0xc8352a],
};
export default ram;
