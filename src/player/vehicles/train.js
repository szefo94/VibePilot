/**
 * The engine of the cellar railway (toybox/rooms/railway.js), as player/vehicle.js asks of one. It runs on rails: there is gas and
 * brake, and one key that throws points. Nothing can wreck it; what a collision costs is up to the room.
 *
 *   fire      the points with the ring round them (railDrive.js choose says which), or, once `rig.sand` is there, the sand
 *   missile   the whistle. What it does is up to who hears it (rig.onWhistle)
 *
 *   rig       what the engine and the room tell each other:
 *     net, train, v     the railway, the train on it (sim/rails.js), how fast it runs: units a frame, below 0 backwards
 *     cars              [{ kind, root, wheels }] what it pulls, first to last; hook(car), unhook() → the last one
 *     chaser, meets     who is after us, who comes the other way (railDrive.js choose)
 *     pick              the points the key is for now, or null; armed: thrown as soon as we are off them
 *     gone              how far it came in this step
 *     sand              null, or { on }: the key pours sand instead
 *     hand(v, input, dt) → v      somebody else has a hand on the gas, or null
 *     view              where the camera hangs: 'near', 'back' (what follows us in sight) or 'wide'
 *     onPoints(node), onWhistle()   told of it
 */
import { _playEmptyClip, _playTrain } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { settings } from '../../core/settings.js';
import { PUFF, RING, SPARK, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { createTrain } from '../../sim/rails.js';
import { DEAD_ENDS, START, newRailway } from '../../toybox/rooms/railwayMap.js';
import * as M from '../../toybox/rooms/railModels.js';
import { plane } from '../plane.js';
import { TOP, choose, gas } from './railDrive.js';

export const ENGINE = 76, CAR = 66, RIDE = 12;
const F = groundLevel, STEAM = [0.93, 0.93, 0.95], WHISTLE = 40, REACH = { close: 0.82, normal: 1, far: 1.22 };
const VIEWS = { near: { back: 250, up: 225, ahead: 95, side: 0 }, back: { back: 500, up: 430, ahead: -130, side: 0 }, wide: { back: 330, up: 470, ahead: 170, side: 0 } };
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export const rig = {
    net: null, train: null, v: 0, gone: 0, cars: [], chaser: null, meets: null, pick: null, armed: null, sand: null, hand: null, view: 'near', onPoints: null, onWhistle: null, top: TOP.plain,
    lay() { if (rig.net) return; rig.net = newRailway(); rig.train = createTrain(rig.net, { ...START, dir: 1, length: ENGINE }); },
    /** Put the whole train down with its nose at `s` of a track. */
    put(track, s, dir = 1) { rig.lay(); rig.train.put({ track, s, dir }); rig.v = 0; rig.armed = null; me.snap(); },
    hook(car) { rig.cars.push(car); rig.train.length += CAR; rig.train.settle(); rig.top = rig.cars.some(c => c.kind === 'coal') ? TOP.coal : TOP.plain; },
    unhook() { const car = rig.cars.pop(); rig.train.length -= CAR; rig.top = rig.cars.some(c => c.kind === 'coal') ? TOP.coal : TOP.plain; return car; },
    has: kind => rig.cars.some(c => c.kind === kind),
    clear() { rig.chaser = rig.meets = rig.pick = rig.armed = rig.sand = rig.hand = rig.onPoints = rig.onWhistle = null; rig.view = 'near'; },
};

const _a = {}, _b = {};
/** Something `long` on two bogies whose front is `back` behind the train's nose: its middle and its slope, put into an Object3D. */
export function seat(root, train, back, long, lift = 0) {
    train.spot(back + long * 0.22, _a); train.spot(back + long * 0.78, _b);
    const dx = _a.x - _b.x, dy = _a.y - _b.y, dz = _a.z - _b.z;
    root.position.set((_a.x + _b.x) / 2, F + (_a.y + _b.y) / 2 + lift, (_a.z + _b.z) / 2); root.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ');
}

function engine() {
    let m = null, called = false, latch = false, whistle = 0, look = 0, idle = 0, snap = true, puffIn = 0, sway = 0, _v = null, _w = null; const at = { ...VIEWS.near };
    const pose = () => { seat(plane, rig.train, 0, ENGINE, RIDE); plane.quaternion.setFromEuler(plane.rotation); plane.updateMatrixWorld(true); };
    const it = {
        id: 'train', name: 'Zuzia the engine', sticks: 'drive', rails: true, points: [[0, 6, 20, 14], [0, 6, -20, 14]], velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() { m = M.engine(); m.root.position.y = -RIDE; return m.root; },
        board() { rig.lay(); },
        place() { rig.lay(); rig.v = 0; look = 0; snap = true; pose(); },
        snap() { snap = true; if (m) pose(); },
        /** The gas for a speed one would like to have: the co-pilot's foot (player/copilot/steer.js). */
        foot: want => { const off = want - rig.v; return want < -0.05 ? (rig.v > want + 0.05 ? -1 : 0) : off > 0.06 ? 1 : off < -0.12 ? (rig.v > 0.05 ? -1 : 0.2) : want > 0 ? Math.min(1, want / rig.top) : 0; },
        fly(dt, input) {
            if (!called) latch = false; called = false; whistle -= dt; calm -= dt;
            const was = rig.v; rig.v = rig.hand ? rig.hand(rig.v, input, dt) : gas(rig.v, input.forward, dt, { top: rig.top });
            const way = rig.v * dt, gone = rig.train.move(way); if (Math.abs(gone) < Math.abs(way) - 0.01) { if (Math.abs(rig.v) > 0.6) { addShake(0.15); _playTrain('clank'); } rig.v = 0; } rig.gone = gone; // a buffer stop
            rig.pick = rig.sand ? null : choose(rig.net, rig.train, rig.v, { chaser: rig.chaser, meets: rig.meets, dead: DEAD_ENDS });
            if (rig.armed && !rig.train.under(rig.armed)) { throwPoints(rig.armed); rig.armed = null; }
            if (input.mouseX) { look = wrap(look - input.mouseX); idle = 0; } else if ((idle += dt) > 60) look = near(look, 0, 0.05, dt);
            const k = Math.abs(rig.v) / TOP.coal; it.rev = near(it.rev, Math.min(1, k + (rig.v > was ? 0.2 : 0)), 0.1, dt);
            m.roll(rig.v * dt); sway += rig.v * dt; m.body.rotation.z = Math.sin(sway * 0.09) * 0.012 * k; m.body.position.y = Math.abs(Math.sin(sway * 0.12)) * 0.5 * k;
            if ((puffIn -= dt * (0.25 + k * 1.6)) <= 0) { puffIn = 9; _v.set(0, 62 - RIDE, 26).applyQuaternion(plane.quaternion).add(plane.position); emit(PUFF, _v.x, _v.y, _v.z, { vx: (Math.random() - 0.5) * 8, vy: 30 + 20 * k, vz: (Math.random() - 0.5) * 8, life: 1.3, s0: 3, s1: 13, color: STEAM, a: 0.45, drag: 0.6 }); }
            if (rig.v < was - 0.04 * dt && was > 1) { rig.train.spot(40, _a); for (const s of [-1, 1]) if (Math.random() < 0.4 * dt) emit(SPARK, _a.x + Math.cos(_a.h) * 13 * s, F + _a.y + 5, _a.z - Math.sin(_a.h) * 13 * s, { vx: (Math.random() - 0.5) * 60, vy: 40, vz: (Math.random() - 0.5) * 60, g: 160, life: 0.35, s0: 1.6, color: [1, 0.8, 0.4] }); }
        },
        contact() { pose(); rig.train.spot(ENGINE / 2, _a); it.velocity.set(Math.sin(_a.h) * rig.v, 0, Math.cos(_a.h) * rig.v); rig.cars.forEach((c, i) => { seat(c.root, rig.train, ENGINE + i * CAR, CAR - 6); c.roll?.(rig.v); }); },
        touch: () => true,
        camera(dt, camera) {
            const to = VIEWS[rig.view], k = REACH[settings.cameraView] ?? 1, h = plane.rotation.y; for (const key of ['back', 'up', 'ahead']) at[key] = snap ? to[key] : near(at[key], to[key], 0.03, dt);
            const a = h + look, s = Math.sin(a), c = Math.cos(a), p = plane.position;
            _v.set(p.x - s * at.back * k, p.y + at.up * k, p.z - c * at.back * k); camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.95, dt));
            _v.set(p.x + s * at.ahead, p.y, p.z + c * at.ahead); if (snap) _w.copy(_v); else _w.lerp(_v, 1 - Math.pow(0.9, dt)); snap = false; camera.lookAt(_w);
        },
        aim(origin, dir) { origin.copy(plane.position); dir.set(0, 0, 1).applyQuaternion(plane.quaternion); },
        use(action) {
            if (action === 'fire') { called = true; if (!latch) { latch = true; press(); } }
            if (action === 'missile' && whistle <= 0) { whistle = WHISTLE; _playTrain('whistle'); emit(RING, plane.position.x, F + 50, plane.position.z, { life: 0.6, s0: 16, s1: 150, color: [1, 0.95, 0.8], a: 0.45 }); rig.onWhistle?.(); }
            return true;
        },
        ammo: {}, names: {},
        get keys() {
            return [['throttleUp throttleDown', 'Gas / brake. Standing still: slowly backwards'], ['fire', rig.sand ? 'Sand on / off: the brakes bite better' : 'Throw the points with the ring round them'],
                ['missile', 'Whistle: scares off the mice on the handcar'], ['rollLeft rollRight Mouse', 'Look about']];
        },
        get touchHint() { return ['Stick up: gas · down: brake, then backwards', rig.sand ? 'POINTS: now it is the sand, on and off' : 'POINTS: throws those with the ring', 'WHISTLE: scares off the mice on the handcar']; },
        padSticks: ['Gas / brake. Standing still: slowly backwards', 'Look about'],
        labels: { shoot: 'POINTS', missile: 'WHISTLE' },
        sound: { wave: 'triangle', hz: [48, 82], cut: [260, 900], beat: [2.2, 15], depth: 0.95, gain: [0.03, 0.075] }, debris: [0xc8352a, 0x2f7f86, 0xf3e6c6, 0x26282b, 0xd2a552, 0xc8352a],
    };
    it.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3();
    return it;
}
let calm = 0;
function throwPoints(node) { if (rig.pick?.why === 'chaser') calm = 45; node.set ^= 1; _playTrain('points'); rig.net.tracks[node.stem[0]].at(node.stem[1] ? Infinity : 0, _a); emit(RING, _a.x, F + _a.y + 8, _a.z, { life: 0.5, s0: 10, s1: 70, color: [0.5, 1, 0.6], a: 0.6 }); rig.onPoints?.(node); }
function press() {
    if (rig.sand) { rig.sand.on = !rig.sand.on; _playTrain('sand'); return; }
    const p = rig.pick; if (!p || calm > 0 || p.set) { _playEmptyClip(); return; } // (nobody throws the next ones by pressing twice)
    if (p.armed) { rig.armed = rig.armed === p.node ? null : p.node; _playTrain('lever'); return; }
    throwPoints(p.node);
}
export const train = engine(), me = train;
