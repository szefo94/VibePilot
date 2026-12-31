/**
 * The machines of Grandpa's field (toybox/rooms/field.js), as player/vehicle.js asks of one: old Ciapek with a plough, the
 * Bison, who has mended his ways since the barn, and a small loader. None of them has a gun, and nothing here can wreck one.
 *
 *   fire      the horn. What it does is up to who hears it (rig.onHorn)
 *   missile   the machine's tool: plough down or up · the unloading pipe out or in · the bucket down or up
 *   flares    turbo: two seconds of black smoke
 *
 *   rig       what the machines and the field tell each other:
 *     t         where the one in use is and how it moves (farmDrive.js)      id    which one it is, null for none
 *     tool      is its tool down (out)?          lock   true: the tool stays as it is
 *     load      0 … 1, what slows it down; mud: frames for which its wheels are clogged
 *     blocks    [{ x, z, r }] what it cannot drive through besides the solids
 *     onHorn(t), onTool(down)       told of it · horn: { does, says }, what the horn is for in another place than Grandpa's field
 *     spot(ahead, out)              the point on the ground so far ahead of its middle (behind: negative)
 *     spout(out)                    where the grain leaves the combine's unloading pipe
 *     shove(dx, dz, mud)            somebody pushes it, and leaves mud on it
 *     ground(x, z)                  how high the ground is there, where it is not flat (null: it is): the machine leans with it, and uphill it is slower,
 *                                   the more so with a full tank
 *     fit       { does, says, label }: the tractor has something else than its plough hitched on, and this is what the tool key does with it; the place
 *               draws it. off(): the tool back to where it was, without a sound
 */
import { _playEmptyClip, _playFarm, _playKeyClick } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { settings } from '../../core/settings.js';
import { PUFF, RING, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { state } from '../../state.js';
import { BISON, SPOUT, bison, ciapek } from '../../toybox/rooms/barnModels.js';
import { loader as loaderModel, plough as ploughModel } from '../../toybox/rooms/fieldModels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { plane } from '../plane.js';
import { GEAR, keepOut, newRide, roll, turnWheels } from './farmDrive.js';

/** How far the plane flies over the ground its machine stands on. */
export const RIDE = 12;
const F = groundLevel, HONK = 40, TURBO_FOR = 2 * TARGET_FPS, REACH = { close: 0.8, normal: 1, far: 1.3 };
const SMOKE = [0.22, 0.22, 0.24], DUST = [0.72, 0.62, 0.46], MUD = [0.34, 0.24, 0.15];
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export const rig = {
    t: newRide(), id: null, tool: false, lock: false, load: 0, mud: 0, blocks: [], onHorn: null, onTool: null, horn: null, ground: null, fit: null,
    level: (x, z) => F + (rig.ground?.(x, z) ?? 0), off() { rig.tool = false; },
    spot(ahead, out) { const x = rig.t.x + Math.sin(rig.t.heading) * ahead, z = rig.t.z + Math.cos(rig.t.heading) * ahead; return out.set(x, rig.level(x, z), z); },
    /** Where the grain leaves the combine's pipe when it is out. */
    spout(out) { const { x, z, heading: h } = rig.t, s = Math.sin(h), c = Math.cos(h); return out.set(x + s * SPOUT_AT.ahead - c * SPOUT_AT.right, rig.level(x, z) + SPOUT_AT.up, z + c * SPOUT_AT.ahead + s * SPOUT_AT.right); },
    shove(dx, dz, mud = 0) { rig.t.px += dx; rig.t.pz += dz; rig.mud = Math.max(rig.mud, mud); addShake(0.25); },
    clear() { rig.onHorn = rig.onTool = rig.horn = rig.fit = null; rig.load = rig.mud = 0; rig.lock = false; rig.blocks.length = 0; },
};

/** How the ground lies under a machine `t`: → out { y, pitch, roll, up }, up: how much it climbs for every unit it drives. player/vehicles/cyclops.js leans the same way. */
export function lie(t, level, out, long = 15, wide = 13) {
    const s = Math.sin(t.heading), c = Math.cos(t.heading), up = (level(t.x + s * long, t.z + c * long) - level(t.x - s * long, t.z - c * long)) / (2 * long), side = (level(t.x + c * wide, t.z - s * wide) - level(t.x - c * wide, t.z + s * wide)) / (2 * wide);
    out.y = level(t.x, t.z); out.up = up; out.pitch = -Math.atan(up); out.roll = Math.atan(side); return out;
}
/** What a slope takes off the speed (or adds), with so much on board. */
export const climb = (up, load = 0) => Math.max(-0.16, Math.min(0.5, up * (0.9 + 1.4 * load)));

/** One machine: its model is `build()` → { root, body, wheels, act(tool 0 … 1, dt, v) }. */
function machine({ id, name, size, points, eye, exhaust, build, ...more }) {
    const gear = GEAR[id]; let m = null, look = 0, idle = 0, honk = 0, turbo = 0, shake = 0, tool = 0, snap = true, _v = null, _w = null; const on = { y: F, pitch: 0, roll: 0, up: 0 }, _e = new THREE.Euler(0, 0, 0, 'YXZ');
    const down = on => { if (rig.tool === on) return; rig.tool = on; _playFarm('tool'); rig.onTool?.(on); };
    const pose = () => { const t = rig.t; lie(t, rig.level, on); plane.position.set(t.x, on.y + RIDE, t.z); plane.quaternion.setFromEuler(_e.set(on.pitch, t.heading, on.roll)); plane.updateMatrixWorld(true); };
    const me = {
        id, name, sticks: 'drive', gear, points: points.map(([x, z, r]) => [x, r - RIDE + 6, z, r]), velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() { m = build(); m.root.position.y = -RIDE; m.root.scale.setScalar(size); return m.root; },
        board() { rig.id = id; rig.tool = false; tool = 0; },
        leave() { if (rig.id === id) rig.id = null; },
        place(position, heading) { rig.t = newRide(position.x, position.z, heading); rig.mud = 0; look = 0; snap = true; turbo = 0; pose(); },
        fly(dt, input) {
            const t = rig.t; honk -= dt; turbo -= dt; rig.mud = Math.max(0, rig.mud - dt);
            roll(t, gear, input, dt, { load: Math.min(0.75, rig.load + (rig.mud > 0 ? 0.4 : 0) + (rig.ground ? climb(on.up * Math.sign(t.v || 1), rig.load) : 0)), turbo: turbo > 0 });
            // The mouse and the arrows look about; left alone, the eye comes back behind the machine
            if (input.mouseX) { look = wrap(look - input.mouseX); idle = 0; } else if ((idle += dt) > 70 && Math.abs(t.v) > 0.2) look = near(look, 0, 0.05, dt);
            const v = Math.abs(t.v) / gear.speed; me.rev = near(me.rev, Math.min(1, Math.max(v, Math.abs(input.forward) * 0.8) + (turbo > 0 ? 0.3 : 0)), 0.08, dt);
            turnWheels(m.wheels, t, gear, dt, size);
            shake += (0.5 + v) * dt; m.body.position.y = Math.sin(shake * 1.7) * 0.5; m.body.rotation.z = Math.sin(shake * 0.31) * 0.008 * (1 + 2 * v) + t.rate * 1.2 * v; m.body.rotation.x = near(m.body.rotation.x, (input.forward > 0 && v < 0.5 ? -0.03 : 0), 0.1, dt);
            tool = near(tool, rig.tool ? 1 : 0, 0.13, dt); m.act?.(tool, dt, t.v);
            const puff = turbo > 0 ? 0.9 : 0.06 + 0.16 * me.rev;
            if (Math.random() < puff * dt) { _v.set(...exhaust).multiplyScalar(size).applyQuaternion(plane.quaternion).add(plane.position); emit(PUFF, _v.x, _v.y - RIDE, _v.z, { vx: (Math.random() - 0.5) * 6, vy: 22, vz: (Math.random() - 0.5) * 6, life: 1.1, s0: 2, s1: turbo > 0 ? 13 : 8, color: SMOKE, a: turbo > 0 ? 0.55 : 0.3 }); }
            if (v > 0.4 && Math.random() < (rig.mud > 0 ? 0.8 : 0.2) * dt) { rig.spot(-20, _v); emit(PUFF, _v.x + (Math.random() - 0.5) * 34, _v.y + 3, _v.z + (Math.random() - 0.5) * 34, { vy: 8, life: 0.8, s0: 2, s1: 8, color: rig.mud > 0 ? MUD : DUST, a: 0.35 }); }
        },
        contact(solids) {
            const hard = keepOut(rig.t, points, solids, rig.blocks, rig.level(rig.t.x, rig.t.z)); if (hard > 1.1) { addShake(0.12); _playKeyClick(); }
            const { min, max } = solidWorld().arena.room, t = rig.t; t.x = Math.max(min[0] + 30, Math.min(max[0] - 30, t.x)); t.z = Math.max(min[2] + 30, Math.min(max[2] - 30, t.z));
            pose(); me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true, // toys keep their own distance here
        camera(dt, camera) {
            const t = rig.t, k = REACH[settings.cameraView] ?? 1, a = t.heading + look, s = Math.sin(a), c = Math.cos(a);
            _v.set(t.x - s * eye.back * k, 0, t.z - c * eye.back * k); _v.y = Math.max(on.y + eye.up * k, rig.level(_v.x, _v.z) + 44); camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.88, dt)); snap = false;
            camera.lookAt(_w.set(t.x + s * eye.ahead, on.y + 14 + on.up * eye.ahead * Math.cos(look) * 0.7, t.z + c * eye.ahead));
        },
        aim(origin, dir) { origin.copy(plane.position); dir.set(Math.sin(rig.t.heading), 0, Math.cos(rig.t.heading)); },
        use(action) {
            if (action === 'fire' && honk <= 0) { honk = HONK; _playFarm(`horn.${id}`); emit(RING, rig.t.x, on.y + 30, rig.t.z, { life: 0.7, s0: 20, s1: 190, color: [1, 0.9, 0.5], a: 0.5 }); rig.onHorn?.(rig.t); }
            if (action === 'missile') { if (rig.lock) _playEmptyClip(); else down(!rig.tool); }
            if (action === 'flares' && state.flareAmmo > 0) { state.flareAmmo = 0; state.flareReloadTimer = me.ammo.flare.reload; turbo = TURBO_FOR; _playFarm('turbo'); }
            return true;
        },
        ammo: { flare: { max: 1, reload: 5 * TARGET_FPS } }, names: { flare: 'TURBO' }, ...more,
        get keys() { return rows(rig.id === 'tractor' && rig.fit ? rig.fit.does : more.does[0], more.does[1]); }, get touchHint() { return ['Stick: drive and turn', ...(rig.lock ? [] : [rig.id === 'tractor' && rig.fit ? rig.fit.says : more.says[0]]), ...(rig.onHorn ? [rig.horn?.says ?? more.says[1]] : [])]; },
    };
    me.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3();
    return me;
}
/** Rows of the key list: what the machine's tool does, and who minds its horn. Out of force for now (rig.lock, nobody to hear it): no row. */
const rows = (tool, horn) => [['throttleUp yawLeft throttleDown yawRight', 'Drive and turn'], ...(rig.lock ? [] : [['missile', tool]]), ...(rig.onHorn ? [['fire', rig.horn?.does ?? horn]] : []), ['flares', 'Turbo: a short burst of speed'], ['rollLeft rollRight Mouse', 'Look about']];

export const tractor = machine({
    id: 'tractor', name: 'Ciapek the tractor', size: 0.62, points: [[0, 20, 15], [0, -14, 19]], eye: { back: 128, up: 104, ahead: 46 }, exhaust: [8, 88, 38],
    build() { const m = ciapek(), p = ploughModel(); p.root.position.set(0, 20, -52); m.root.add(p.root); return { ...m, act(k) { p.root.visible = !rig.fit; p.root.position.y = 20 - 14 * k; p.root.rotation.x = 0.22 * (1 - k); } }; },
    does: ['Plough down / up', 'Horn: startles a mole, calls helpers to the rope'], says: ['PLOUGH: down and up', 'HORN: startles a mole, calls helpers to the rope'], labels: { shoot: 'HORN', get missile() { return rig.fit?.label ?? 'PLOUGH'; }, flare: 'TURBO' },
    sound: { wave: 'square', hz: [32, 62], cut: [170, 560], beat: [7, 19], depth: 0.9, gain: [0.022, 0.05] }, debris: [0xc8352a, 0xf3e6c6, 0x3a3f46, 0x26282b, 0xb9c2cc, 0xc8352a],
});
/** How the unloading pipe is turned: 0 folded, straight back · 1 out, away from the machine on the side it is hinged on (its right), never across its own body. */
export const pipeAt = k => Math.PI + Math.PI / 2 * k;
/** Where the grain leaves the pipe when it is out, beside and ahead of the middle of the combine, and how high: (right, ahead, up), in world units. */
export const SPOUT_AT = Object.freeze({ right: 0.34 * (-BISON.pipe[0] + SPOUT[2]), ahead: 0.34 * BISON.pipe[2], up: 0.34 * (BISON.pipe[1] + SPOUT[1]) });
export const combine = machine({
    id: 'combine', name: 'The Bison, at your service', size: 0.34, points: [[0, 40, 26], [0, 0, 27], [0, -36, 24]], eye: { back: 168, up: 138, ahead: 62 }, exhaust: [40, 206, -110],
    build() { const m = bison(); let reel = 0; return { ...m, act(k, dt, v) { reel += (0.05 + Math.abs(v) * 0.06) * dt; m.reel.rotation.x = reel; m.pipe.rotation.y = pipeAt(k); m.header.position.y = 30; const b = Math.sin(performance.now() / 260) > 0.2 ? 1 : 0.25; m.beacon.material.color.setRGB(b, 0.55 * b, 0.06); } }; },
    does: ['Unloading pipe out / in: beside the wagon', 'Horn: drives boars out of the wheat'], says: ['UNLOAD: the pipe, beside the wagon', 'HORN: drives boars out of the wheat'], labels: { shoot: 'HORN', missile: 'UNLOAD', flare: 'TURBO' },
    sound: { wave: 'sawtooth', hz: [30, 58], cut: [200, 700], beat: [12, 26], depth: 0.6, gain: [0.03, 0.06] }, debris: [0x2f64a8, 0x21406e, 0xf0b429, 0xc8352a, 0xf3e6c6, 0x2a2e35],
});
export const loader = machine({
    id: 'loader', name: 'The loader', size: 0.6, points: [[0, 16, 17], [0, -16, 19]], eye: { back: 124, up: 92, ahead: 60 }, exhaust: [14, 74, -30],
    build: loaderModel, does: ['Bucket down / up', 'Horn: stops the Turnip for a moment'], says: ['BUCKET: down and up', 'HORN: stops the Turnip for a moment'], labels: { shoot: 'HORN', missile: 'BUCKET', flare: 'TURBO' },
    sound: { wave: 'sawtooth', hz: [44, 96], cut: [240, 820], beat: [10, 24], depth: 0.6, gain: [0.022, 0.05] }, debris: [0xf2b01e, 0x2a2e35, 0xf2b01e, 0xb9c2cc, 0x26282b, 0xc98a12],
});
