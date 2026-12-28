/**
 * The tin motor boat (player/vehicle.js): it floats at the height the room gives it, slides a little in its turns, and carries a
 * water cannon on its bow that is aimed apart from where it goes. Astern stands a slingshot from the tree house: its acorns find
 * their target by themselves.
 *
 *   sea.level(x, z)   the height of the water there: set by the room
 *   sea.load          0 … 1: what it has on its rope slows it down by so much
 *   sea.wake(at, speed)   called every step with where it is and how fast it goes: a room's things rock in its wash
 *   sea.flow(x, z, out)   the current there, units per frame ({ x, z }), or null for still water. It carries the boat along without
 *                         turning it: rudder and engine do in it what they do anywhere
 *   sea.shore(at, r, out) how deep a sphere of radius r at `at` is in the bank, and the way out of it ({ x, z }): 0 for not at all
 */
import { smooth } from '../../toybox/rooms/spaceKit.js';
import { ball, cyl, p } from '../../toybox/models.js';
import { cushion } from '../../world/roomKit.js';
import { _playKeyClick, _playToyGun } from '../../audio.js';
import { PUFF, emit } from '../../effects/particles.js';
import { waterJet, waterSplash, waterSpray } from '../../effects/waterJet.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { profile } from '../../core/meshkit.js';
import { plane } from '../plane.js';
import { angle, helm, near, pose } from './helm.js';

const SPEED = 1.35, ASTERN = 0.5, TURN = 0.034, GRIP = 0.09, GUN = [0, 11.5, 9];
const RED = 0xd2392e, CREAM = 0xf4ead0, WOOD = 0xb7793f, BRASS = 0xd6a24a, BLUE = 0x2f6ba8, DARK = 0x2e3238, GLASS = 0xbfeaf6, OAK = 0xa87442, NUT = [0.72, 0.5, 0.24];
export const sea = { level: () => groundLevel, wake: null, load: 0, flow: null, shore: null };
const drift = { x: 0, z: 0 }, out_ = { x: 0, z: 0 }; // drift: what the current adds to its own way just now
const aim = helm({ up: 1.05, down: 0.3 });
let heading = 0, spin = 0, dip = 0, roll = 0, t = 0, gun = null, jet = null, _v = null, _w = null;

function build() {
    const g = new THREE.Group(), kit = smooth('boat'), out = [[-7.5, -17], [7.5, -17], [8.6, -6], [8, 6], [5, 15], [0, 21], [-5, 15], [-8, 6], [-8.6, -6]]; // from above, z up
    const deck = (k, h) => profile(out.map(([x, z]) => [x * k, z * k]), h, 0.4).rotateX(Math.PI / 2);
    const hull = kit('hull', () => [
        p(deck(0.8, 4), RED, 0, -2.4), p(deck(0.92, 3), RED, 0, 0.6), p(deck(1, 2.2), CREAM, 0, 3), p(deck(0.86, 0.6), WOOD, 0, 4.4),
        p(cushion(11, 7, 9, 1.6), CREAM, 0, 8, -5), p(cushion(12.4, 1.4, 10.6, 0.6), BLUE, 0, 12, -5), p(cushion(8.4, 3.6, 0.6, 0.3), GLASS, 0, 8.8, -0.3), ...[-1, 1].map(s => p(cushion(0.6, 3.4, 5, 0.3), GLASS, s * 5.6, 8.8, -5)),
        p(cyl(1.7, 2, 6.4, 16), RED, 0, 15.6, -7.4), p(cyl(1.9, 1.9, 1.5, 16), DARK, 0, 18.4, -7.4), p(new THREE.TorusGeometry(2.6, 0.75, 8, 22), CREAM, 5.9, 7.6, -8.6, { ry: Math.PI / 2 }), p(cushion(5, 4.6, 4, 1), DARK, 0, 5, -18.4), p(cyl(0.7, 0.7, 6, 10), DARK, 0, 0.6, -19.4),
        ...[-1, 1].flatMap(s => [2, 7, 12].map(z => p(cyl(0.28, 0.28, 3.4, 6), BRASS, s * (7.4 - z * 0.24), 6, z))), p(cyl(0.3, 0.3, 11, 6), WOOD, 0, 9, -16.4), p(cushion(0.3, 3.4, 5.4, 0.1), RED, 0, 13, -19), p(cyl(2.4, 2.8, 3.4, 18), BRASS, 0, 6.4, GUN[2]),
        p(cyl(0.7, 0.8, 6, 10), OAK, 0, 7.4, -12.6), ...[-1, 1].flatMap(s => [p(cyl(0.6, 0.7, 5, 10), OAK, s * 1.7, 12, -12.6, { rz: -s * 0.72 }), p(cyl(0.6, 0.6, 2.6, 10), OAK, s * 3.3, 15, -12.6), p(cyl(0.25, 0.25, 4.6, 6), RED, s * 1.8, 15.6, -14.2, { rx: Math.PI / 2, ry: -s * 0.75 })]), p(cushion(1.8, 1.4, 0.6, 0.2), 0x5a3a24, 0, 15.6, -15.8), // the slingshot
    ], { roughness: 0.3 });
    gun = kit('gun', () => [p(ball(2.3, 16), BRASS), p(cyl(0.95, 1.25, 9, 14), BRASS, 0, 0, 5, { rx: Math.PI / 2 }), p(cyl(1.5, 1.2, 1.6, 14), RED, 0, 0, 9.6, { rx: Math.PI / 2 }), p(cushion(3.2, 3.2, 4, 1), BLUE, 0, 0.6, -2.6)], { metalness: 0.35, roughness: 0.25 });
    jet = waterJet(); gun.position.set(...GUN); gun.rotation.order = 'YXZ';
    g.add(hull, gun); boat.materials.push(hull.material, gun.material);
    return g;
}

/** An acorn as the slingshot throws it, nose along +y. */
function acorn() {
    const m = smooth('boat')('acorn', () => [p(ball(2.7, 14), 0xb8803c, 0, 1, 0, { sy: 1.35 }), p(ball(3.1, 14), 0x6d4a2a, 0, -1.4, 0, { sy: 0.62 }), p(cyl(0.5, 0.5, 2.6, 6), 0x6d4a2a, 0, -4)]);
    const g = new THREE.Group(); g.add(m); g.userData.flame = new THREE.Object3D(); return g;
}
/** It cracks: bits of shell, a puff of meal. */
function crack(at) {
    _playToyGun('cork'); emit(PUFF, at.x, at.y, at.z, { life: 0.5, s0: 5, s1: 22, color: [0.9, 0.78, 0.55], a: 0.55 });
    for (let i = 0; i < 9; i++) emit(PUFF, at.x, at.y, at.z, { vx: Math.random() * 130 - 65, vy: 20 + Math.random() * 80, vz: Math.random() * 130 - 65, g: 170, life: 0.7, s0: 2.6, s1: 1.6, color: NUT, a: 0.95 });
}

const boat = {
    id: 'boat', name: 'Motor boat', sticks: 'drive', points: [[0, 4, 12, 6.4], [0, 4, 0, 8], [0, 4, -12, 7.6]],
    velocity: null, rev: 0, materials: [], mesh: build,
    /** How high its middle is there, or null where it cannot be (player/copilot/steer.js). */
    rideAt: (x, z) => (sea.shore && sea.shore(_w.set(x, 0, z), 13, { x: 0, z: 0 }) > 0 ? null : sea.level(x, z) + 17),
    place(position, way) { heading = way; aim.yaw = aim.pitch = 0; spin = dip = roll = drift.x = drift.z = 0; position.y = sea.level(position.x, position.z); },
    fly(dt, input) {
        const v = boat.velocity, q = plane.position; t += dt;
        v.x -= drift.x; v.z -= drift.z; // from here on its way through the water
        _v.set(Math.sin(heading), 0, Math.cos(heading));
        const along = v.dot(_v), go = input.forward * (input.forward > 0 ? SPEED : ASTERN) * (1 - sea.load);
        const way = near(along, go, input.forward ? 0.035 : 0.022, dt);
        spin = near(spin, input.turn * TURN * (0.35 + 0.65 * Math.min(1, Math.abs(along) / SPEED)) * (along < -0.05 ? -1 : 1), 0.14, dt);
        heading = angle(heading - spin * dt);
        // What goes sideways is what is left of the old way: the water takes it off little by little
        _w.copy(v).addScaledVector(_v, -along); _w.y = 0; _w.multiplyScalar(Math.pow(1 - GRIP, dt));
        v.set(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(way).add(_w);
        if (sea.flow) { sea.flow(q.x, q.z, out_); drift.x = near(drift.x, out_.x, 0.12, dt); drift.z = near(drift.z, out_.z, 0.12, dt); v.x += drift.x; v.z += drift.z; }
        q.x += v.x * dt; q.z += v.z * dt;
        if (sea.shore) for (const [, , z, r] of boat.points) { // along the bank, not into it
            const deep = sea.shore(_w.set(q.x + _v.x * z, 0, q.z + _v.z * z), r, out_); if (!(deep > 0)) continue;
            q.x += out_.x * deep; q.z += out_.z * deep; const into = -(v.x * out_.x + v.z * out_.z); if (into > 0) { v.x += out_.x * into; v.z += out_.z * into; }
        }
        const at = z => sea.level(q.x + _v.x * z, q.z + _v.z * z), fore = at(14), aft = at(-14), quick = Math.min(1, Math.abs(along) / SPEED);
        q.y = near(q.y, (fore + aft) / 2 + quick * 1.2, 0.3, dt);
        dip = near(dip, Math.atan2(fore - aft, 28) + quick * 0.1 + (go > along ? 0.05 : 0), 0.12, dt); roll = near(roll, spin * 9 * quick + Math.sin(t * 0.045) * 0.03, 0.1, dt);
        pose(plane, dip, heading, roll);
        aim.turn(input.mouseX, input.mouseY);
        aim.seek(q, dt, heading);
        gun.rotation.set(-aim.pitch, aim.yaw, 0, 'YXZ');
        boat.rev = near(boat.rev, Math.max(quick, Math.abs(input.forward) * 0.8), 0.07, dt);
        if (quick > 0.15) for (const s of [-1, 1]) if (Math.random() < quick * dt * 0.8) emit(PUFF, q.x - _v.x * 15 + _v.z * s * 6, q.y + 1.5, q.z - _v.z * 15 - _v.x * s * 6, { vx: _v.z * s * 16 * quick, vy: 6 + 14 * quick, vz: -_v.x * s * 16 * quick, g: 40, life: 0.9, s0: 2, s1: 7, color: [0.93, 0.98, 1], a: 0.6 });
        jet.draw(dt);
        sea.wake?.(q, Math.abs(along));
    },
    aim(origin, dir) { aim.dir(dir, heading); origin.set(...GUN).applyQuaternion(plane.quaternion).add(plane.position); },
    muzzle(out) { aim.dir(_w, heading); out.set(...GUN).applyQuaternion(plane.quaternion).add(plane.position).addScaledVector(_w, 11); },
    chase: { back: 74, up: 32, ahead: 70, ease: 0.1 }, sightAt: 230,
    use: action => action === 'flares' || action === 'napalm' || action === 'bomb',
    ammo: { gun: { max: 70, reload: 1.5 * TARGET_FPS }, missile: { max: 3, reload: 6 * TARGET_FPS } },
    arms: {
        shot: { own: true, light: 0, sound: 'water', leaves: waterSpray },
        missile: acorn, thrown: { trail(at) { if (Math.random() < 0.35) emit(PUFF, at.x, at.y, at.z, { life: 0.35, s0: 1.2, s1: 3, color: NUT, a: 0.3 }); } }, sounds: { missile() { _playKeyClick(); _playToyGun('bolt'); } },
        hits: { gun: waterSplash, missile: crack },
    },
    names: { gun: 'WATER', missile: 'ACORN' },
    keys: [['throttleUp yawLeft throttleDown yawRight', 'Steer the boat'], ['rollLeft rollRight pitchUp pitchDown Mouse', 'Aim the water cannon. Left alone, it aims by itself'], ['fire', 'Hold: water cannon'], ['missile', 'Acorn from the slingshot: finds its target by itself']],
    touchHint: ['Stick: steer the boat', 'The cannon aims by itself, or drag on the right', 'WATER: hold to fire, drag to aim', 'ACORN: finds its target by itself'],
    labels: { shoot: 'WATER', missile: 'ACORN' },
    sound: { wave: 'sawtooth', hz: [38, 92], cut: [260, 900], beat: [11, 34], depth: 0.75, gain: [0.045, 0.1] },
    leave() { jet.clear(); },
    debris: [RED, CREAM, WOOD, BLUE, BRASS, CREAM],
};
boat.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3();
export default boat;
