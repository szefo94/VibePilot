/**
 * Bruno the snow plough (toybox/rooms/snow.js), as player/vehicle.js asks of one. He has no gun, and nothing here can wreck him. What his
 * blade meets is not gone but lies where it was pushed (sim/snow.js).
 *
 *   fire              the blade down or up: one press
 *   arrows, mouse     how it is set: all to the left, straight ahead as a wall, all to the right. It clicks into the nearest of the three
 *   missile           the horn: brings down what lies on a roof close by (rig.onHorn)
 *   flares            turbo
 *
 *   rig       what the plough and the estate tell each other:
 *     t           where he is and how he moves (farmDrive.js)
 *     snow        the snow he drives through, or null
 *     down, side  the blade: is it down; −1 left … 1 right
 *     front       how high the wall before the blade stands, 0 with the blade up; moved: how much it moved in this step
 *     caked       frames for which snow on his windscreen slows him down
 *     blocks      [{ x, z, r }] what he cannot drive through besides the solids
 *     spot(ahead, out), shove(dx, dz, caked), clear()     as with the farm machines
 *   set(side)       the co-pilot's hand on the blade (player/copilot/steer.js)
 */
import { _playKeyClick, _playSnow } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { settings } from '../../core/settings.js';
import { PUFF, RING, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { state } from '../../state.js';
import { BLADE, truck } from '../../toybox/rooms/snowModels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { plane } from '../plane.js';
import { keepOut, newRide, roll } from './farmDrive.js';

const F = groundLevel, RIDE = 12, HONK = 40, TURBO_FOR = 2.5 * TARGET_FPS, REACH = { close: 0.8, normal: 1, far: 1.3 }, POINTS = [[0, 36, 15], [0, 6, 17], [0, -20, 17]], EYE = { back: 150, up: 138, ahead: 78 };
/** What he can do; what takes off his speed: the bare blade, a full wall before it, deep snow under the wheels, snow on the windscreen. Whatever comes together, `least` of it is left. */
export const GEAR = Object.freeze({ speed: 2.35, back: 1.6, ease: 0.07, brake: 0.13, round: 35, creep: 0.02 }), DRAG = Object.freeze({ blade: 0.08, wall: 0.38, full: 32, deep: 0.45, caked: 0.25, least: 0.4 });
const WHITE = [0.96, 0.98, 1], SMOKE = [0.25, 0.25, 0.27];
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const rig = {
    t: newRide(), snow: null, down: false, side: 1, front: 0, moved: 0, caked: 0, blocks: [], onHorn: null,
    spot: (ahead, out) => out.set(rig.t.x + Math.sin(rig.t.heading) * ahead, F, rig.t.z + Math.cos(rig.t.heading) * ahead),
    shove(dx, dz, caked = 0) { rig.t.px += dx; rig.t.pz += dz; rig.caked = Math.max(rig.caked, caked); addShake(0.25); },
    clear() { rig.onHorn = null; rig.blocks.length = 0; },
};

function plough() {
    let m = null, latch = false, called = false, honk = 0, turbo = 0, shake = 0, arm = 0, shown = 1, still = 99, snap = true, lift = 0, scrape = 0, want = null, _v = null, _w = null;
    const pose = () => { const t = rig.t; plane.position.set(t.x, F + RIDE + lift, t.z); plane.quaternion.setFromEuler(new THREE.Euler(0, t.heading, 0)); plane.updateMatrixWorld(true); };
    const toggle = () => { rig.down = !rig.down; if (!rig.down) { rig.snow?.lift(); rig.front = 0; } _playSnow('blade'); };
    /** The blade through the snow: what it moves flies off to its side. */
    function work(dt) {
        rig.moved = 0; if (!rig.snow) return; const t = rig.t; if (!rig.down) return;
        if (t.v <= 0.05) { rig.snow.lift(); return; } const b = rig.spot(BLADE.ahead, _v), side = Math.abs(rig.side) < 0.12 ? 0 : rig.side, r = rig.snow.blade({ x: b.x, z: b.z, heading: t.heading, side, half: BLADE.clears, firm: BLADE.firm });
        rig.moved = r.moved; rig.front = near(rig.front, r.front, 0.2, dt); if (r.moved < 700) return;
        if ((scrape -= dt) <= 0) { scrape = 11; _playSnow('scrape'); } const s = Math.sin(t.heading), c = Math.cos(t.heading);
        for (let i = 0; i < 2; i++) if (Math.random() < Math.min(1, r.moved / 5000) * dt) { const q = side ? Math.sign(side) * (BLADE.half - 4) : (Math.random() - 0.5) * 60, out = side * (50 + 50 * Math.random()); emit(PUFF, b.x - c * q, F + 14 + Math.random() * 10, b.z + s * q, { vx: -c * out + s * 40, vz: s * out + c * 40, vy: 26 + Math.random() * 30, g: 70, life: 0.7, s0: 3, s1: 10, color: WHITE, a: 0.75 }); }
    }
    const me = {
        id: 'plough', name: 'Bruno the snow plough', sticks: 'drive', points: POINTS.map(([x, z, r]) => [x, r - RIDE + 6, z, r]), velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() { m = truck(); m.root.position.y = -RIDE; return m.root; },
        board() { rig.down = false; rig.side = shown = 1; arm = 0; },
        place(position, heading) { rig.t = newRide(position.x, position.z, heading); rig.caked = 0; turbo = 0; snap = true; pose(); },
        set(side) { want = side; },
        fly(dt, input) {
            if (!called) latch = false; called = false; honk -= dt; turbo -= dt; rig.caked = Math.max(0, rig.caked - dt); const t = rig.t;
            if (input.mouseX) { rig.side = clamp(rig.side + input.mouseX * 2.6, -1, 1); still = 0; } else if (want !== null) rig.side = near(rig.side, want, 0.2, dt); else if ((still += dt) > 14) rig.side = near(rig.side, Math.round(rig.side), 0.2, dt);
            want = null; shown = near(shown, rig.side, 0.3, dt); arm = near(arm, rig.down ? 1 : 0, 0.18, dt);
            const deep = rig.snow ? Math.max(0, rig.snow.height(t.x + Math.sin(t.heading) * 20, t.z + Math.cos(t.heading) * 20) - 4) : 0, wall = rig.down && t.v > 0 ? DRAG.blade + DRAG.wall * Math.min(1, rig.front / DRAG.full) : 0;
            roll(t, GEAR, input, dt, { load: Math.min(1 - DRAG.least, wall + DRAG.deep * Math.min(1, deep / 26) + (rig.caked > 0 ? DRAG.caked : 0)), turbo: turbo > 0 });
            lift = near(lift, Math.min(9, deep * 0.3), 0.08, dt); work(dt);
            const v = Math.abs(t.v) / GEAR.speed; me.rev = near(me.rev, Math.min(1, Math.max(v, Math.abs(input.forward) * (0.7 + 0.3 * Math.min(1, rig.front / 20))) + (turbo > 0 ? 0.25 : 0)), 0.08, dt);
            for (const w of m.wheels) w.rotation.x += t.v / w.r * dt; m.act(arm, shown); m.beacon.material.emissiveIntensity = Math.sin(performance.now() / 130) > 0.2 ? 1.1 : 0.1;
            shake += (0.5 + v) * dt; m.body.position.y = Math.sin(shake * 1.7) * 0.35; m.body.rotation.z = t.rate * 1.3 * v + Math.sin(shake * 0.9) * 0.02 * Math.min(1, deep / 14) * v; m.body.rotation.x = near(m.body.rotation.x, rig.front > 16 ? 0.025 : input.forward > 0 && v < 0.5 ? -0.03 : 0, 0.1, dt);
            if (Math.random() < (turbo > 0 ? 0.8 : 0.06 + 0.12 * me.rev) * dt) { _v.set(13, 62, -5).applyQuaternion(plane.quaternion).add(plane.position); emit(PUFF, _v.x, _v.y - RIDE, _v.z, { vx: (Math.random() - 0.5) * 6, vy: 20, vz: (Math.random() - 0.5) * 6, life: 1, s0: 2, s1: turbo > 0 ? 12 : 7, color: SMOKE, a: turbo > 0 ? 0.5 : 0.25 }); }
            if (rig.caked > 0 && Math.random() < 0.3 * dt) emit(PUFF, t.x + (Math.random() - 0.5) * 30, F + 44, t.z + (Math.random() - 0.5) * 30, { vy: -6, g: 40, life: 0.7, s0: 3, s1: 6, color: WHITE, a: 0.7 });
        },
        contact(solids) {
            const hard = keepOut(rig.t, POINTS, solids, rig.blocks, F); if (hard > 1.1) { addShake(0.12); _playKeyClick(); }
            const { min, max } = solidWorld().arena.room, t = rig.t; t.x = Math.max(min[0] + 40, Math.min(max[0] - 40, t.x)); t.z = Math.max(min[2] + 40, Math.min(max[2] - 40, t.z)); pose(); me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true,
        camera(dt, camera) {
            const t = rig.t, k = REACH[settings.cameraView] ?? 1, s = Math.sin(t.heading), c = Math.cos(t.heading);
            _v.set(t.x - s * EYE.back * k, F + EYE.up * k, t.z - c * EYE.back * k); camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.9, dt)); snap = false; camera.lookAt(_w.set(t.x + s * EYE.ahead, F + 12, t.z + c * EYE.ahead));
        },
        aim(origin, dir) { origin.copy(plane.position); dir.set(Math.sin(rig.t.heading), 0, Math.cos(rig.t.heading)); },
        use(action) {
            if (action === 'fire') { called = true; if (!latch) { latch = true; toggle(); } }
            if (action === 'missile' && honk <= 0) { honk = HONK; _playSnow('horn'); emit(RING, rig.t.x, F + 34, rig.t.z, { life: 0.7, s0: 20, s1: 210, color: [1, 0.9, 0.6], a: 0.5 }); rig.onHorn?.(rig.t); }
            if (action === 'flares' && state.flareAmmo > 0) { state.flareAmmo = 0; state.flareReloadTimer = me.ammo.flare.reload; turbo = TURBO_FOR; _playSnow('turbo'); }
            return true;
        },
        ammo: { flare: { max: 1, reload: 5 * TARGET_FPS } }, names: { flare: 'TURBO' },
        keys: [['throttleUp throttleDown', 'Forward / backward'], ['yawLeft yawRight', 'Turn left / right'], ['fire', 'Blade down / up'], ['rollLeft rollRight', 'Set the blade: snow goes left, ahead or right (or the mouse)'], ['missile', 'Horn: brings snow down from a roof'], ['flares', 'Turbo']],
        touchHint: ['Stick: drive and turn', 'BLADE: down and up', 'Drag on the right: where the snow goes'], padHint: ['Left stick: drive and turn', 'Trigger: blade · right stick: where the snow goes'],
        labels: { shoot: 'BLADE', missile: 'HORN', flare: 'TURBO' },
        sound: { wave: 'sawtooth', hz: [30, 64], cut: [170, 640], beat: [8, 21], depth: 0.7, gain: [0.026, 0.055] }, debris: [0xf28a1e, 0x2a2e35, 0xf28a1e, 0xb9c2cc, 0xfff3e0, 0x26282b],
    };
    me.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3(); return me;
}
export const snowPlough = plough();
