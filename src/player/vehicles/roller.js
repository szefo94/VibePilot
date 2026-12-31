/**
 * Walek the roller (toybox/rooms/pastry.js), as player/vehicle.js asks of one: a tin toy on two drums. No gun, and nothing here can wreck him.
 * What he rolls does not stay flat (sim/dough.js), and how flat it gets depends on how fast he goes over it: the slower, the flatter.
 *
 *   fire              held: flour out of the shaker behind him. The heap by the sack fills it quickly, by itself it fills slowly
 *   missile           full weight on or off: slow, but flat in one go. Off: fast, and what is in the way is pushed ahead
 *   flares            turbo
 *
 *   rig       what the roller and the board tell each other:
 *     t           where he is and how he moves (farmDrive.js)
 *     dough       what he drives on, or null · heavy: full weight · flour: 0 … 1 in the shaker, heap: { x, z, r } where it fills
 *     over        cells of dough under his drums in this step · slows(): does he roll now (true) or push (false) what is before him
 *     under(x, z) something else that lies under a drum there: its height (the room sets it) · load: what he pushes, 0 … 1 off his speed, for one step
 *     sticky      frames for which something sticks to his drums and slows him down
 *     blocks      [{ x, z, r }] what he cannot drive through besides the solids
 *     spot(ahead, out), shove(dx, dz, sticky), clear()     as with the other machines
 */
import { _playKeyClick, _playPastry } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { settings } from '../../core/settings.js';
import { PUFF, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { pressOf } from '../../sim/dough.js';
import { state } from '../../state.js';
import { DRUMS, roller as model } from '../../toybox/rooms/pastryModels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { plane } from '../plane.js';
import { keepOut, newRide, roll, turnWheels, wheeled } from './farmDrive.js';

const F = groundLevel, RIDE = 12, TURBO_FOR = 2.5 * TARGET_FPS, REACH = { close: 0.8, normal: 1, far: 1.3 }, POINTS = [[-24, 37, 18], [24, 37, 18], [-24, -37, 18], [24, -37, 18]], EYE = { back: 158, up: 150, ahead: 74 };
/** What he can do, and what takes off his speed: thick dough, dough on his drums. Under full weight he goes `heavy` times as fast. Slower than `rolls` he rolls, faster he pushes. */
/** Both drums are steered, the one behind the other way, so he turns about his middle. */
export const GEAR = wheeled({ speed: 2.3, back: 1.7, ease: 0.07, brake: 0.14, steers: DRUMS.at, fixed: 0, lock: 0.66 }), DRAG = Object.freeze({ thick: 0.28, from: 8, full: 26, sticky: 0.4, heavy: 0.55, rolls: 1.4 });
/** Flour: how long a full shaker lasts, how long it takes to fill at the heap and by itself; how wide it falls. */
export const SHAKER = Object.freeze({ lasts: 8 * TARGET_FPS, fills: 1.6 * TARGET_FPS, seeps: 45 * TARGET_FPS, r: 27, behind: 62 });
const WHITE = [1, 0.99, 0.95];
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const rig = {
    t: newRide(), dough: null, heavy: false, flour: 1, heap: null, over: 0, load: 0, sticky: 0, blocks: [], under: null, onDust: null,
    slows: () => rig.heavy || Math.abs(rig.t.v) < DRAG.rolls,
    spot: (ahead, out) => out.set(rig.t.x + Math.sin(rig.t.heading) * ahead, F, rig.t.z + Math.cos(rig.t.heading) * ahead),
    shove(dx, dz, sticky = 0) { rig.t.px += dx; rig.t.pz += dz; rig.sticky = Math.max(rig.sticky, sticky); addShake(0.2); },
    clear() { rig.under = null; rig.load = 0; rig.blocks.length = 0; },
};

function roller() {
    let m = null, latch = 0, dusts = false, turbo = 0, shake = 0, snap = true, squelch = 0, hiss = 0, full = true, weight = 0, tremble = 0, _v = null, _w = null; const lift = [0, 0];
    const pose = () => { const t = rig.t, y = (lift[0] + lift[1]) / 2; plane.position.set(t.x, F + RIDE + y, t.z); plane.quaternion.setFromEuler(new THREE.Euler(Math.atan2(lift[1] - lift[0], DRUMS.at * 2), t.heading, 0, 'YXZ')); plane.updateMatrixWorld(true); };
    /** Both drums over the dough. */
    function work(dt) {
        rig.over = 0; const t = rig.t, press = pressOf(t.v, rig.heavy) * dt; let moved = 0;
        [DRUMS.at, -DRUMS.at].forEach((ahead, k) => {
            const b = rig.spot(ahead, _v); let y = rig.under?.(b.x, b.z) ?? 0;
            if (rig.dough) { const r = press > 0 ? rig.dough.roll({ x: b.x, z: b.z, heading: t.heading + m.drums[k].rotation.y, half: DRUMS.half, press }) : null; if (r) { rig.over += r.over; moved += r.moved; } y = Math.max(y, rig.dough.mean(b.x, b.z, 22) * 0.75); }
            lift[k] = near(lift[k], y, 0.16, dt);
        });
        if (moved > 9 && (squelch -= dt) <= 0) { squelch = 17; _playPastry(rig.heavy ? 'knead' : 'squish'); }
    }
    function dust(dt) {
        const t = rig.t, { heap } = rig; const at = heap && Math.hypot(t.x - heap.x, t.z - heap.z) < heap.r;
        if (!dusts) { rig.flour = Math.min(1, rig.flour + dt / (at ? SHAKER.fills : SHAKER.seeps)); if (at && rig.flour < 1 && Math.random() < 0.5 * dt) emit(PUFF, t.x + (Math.random() - 0.5) * 70, F + 20, t.z + (Math.random() - 0.5) * 70, { vy: 20, life: 0.8, s0: 4, s1: 14, color: WHITE, a: 0.5 }); if (rig.flour >= 1 && !full) { full = true; _playPastry('full'); } }
        else if (rig.flour > 0) {
            rig.flour = Math.max(0, rig.flour - dt / SHAKER.lasts); full = false; const b = rig.spot(-SHAKER.behind, _v); rig.dough?.dust(b.x, b.z, SHAKER.r); rig.onDust?.(b.x, b.z);
            if ((hiss -= dt) <= 0) { hiss = 13; _playPastry('dust'); } for (let i = 0; i < 2; i++) if (Math.random() < 0.8 * dt) emit(PUFF, b.x + (Math.random() - 0.5) * 50, F + 26, b.z + (Math.random() - 0.5) * 50, { vx: (Math.random() - 0.5) * 20, vy: -14, vz: (Math.random() - 0.5) * 20, life: 0.8, s0: 3, s1: 13, color: WHITE, a: 0.55 });
        } else if ((hiss -= dt) <= 0) { hiss = 30; _playPastry('empty'); }
        m.level(rig.flour); m.shaker.rotation.z = dusts && rig.flour > 0 ? 0.16 * Math.sin(shake * 2.6 + performance.now() / 28) : 0; dusts = false;
    }
    const me = {
        id: 'roller', name: 'Walek the roller', sticks: 'drive', gear: GEAR, points: POINTS.map(([x, z, r]) => [x, r - RIDE + 4, z, r]), velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() { m = model(); m.root.position.y = -RIDE; return m.root; },
        board() { rig.heavy = false; rig.flour = 1; rig.sticky = 0; weight = 0; },
        place(position, heading) { rig.t = newRide(position.x, position.z, heading); rig.sticky = 0; turbo = 0; snap = true; lift[0] = lift[1] = 0; pose(); },
        fly(dt, input) {
            latch -= dt; turbo -= dt; rig.sticky = Math.max(0, rig.sticky - dt); const t = rig.t, high = rig.dough ? rig.dough.mean(t.x + Math.sin(t.heading) * DRUMS.at * Math.sign(t.v || 1), t.z + Math.cos(t.heading) * DRUMS.at * Math.sign(t.v || 1), 30) : 0;
            const load = Math.min(0.72, DRAG.thick * clamp((high - DRAG.from) / (DRAG.full - DRAG.from), 0, 1) + (rig.sticky > 0 ? DRAG.sticky : 0) + rig.load); rig.load = 0;
            roll(t, GEAR, { forward: input.forward * (rig.heavy ? DRAG.heavy : 1), turn: input.turn }, dt, { load, turbo: turbo > 0 }); work(dt); dust(dt);
            const v = Math.abs(t.v) / GEAR.speed; me.rev = near(me.rev, Math.min(1, Math.max(v, Math.abs(input.forward) * (rig.heavy ? 0.85 : 0.6)) + (turbo > 0 ? 0.25 : 0)), 0.08, dt); weight = near(weight, rig.heavy ? 1 : 0, 0.14, dt);
            turnWheels(m.drums, t, GEAR, dt); m.yokes.forEach((y, k) => { y.rotation.y = m.drums[k].rotation.y; }); m.weight(weight); shake += (0.4 + v) * dt; tremble = rig.heavy ? Math.sin(performance.now() / 16) * 0.5 : 0; m.body.position.y = Math.sin(shake * 1.4) * 0.35 + tremble - 1.6 * weight; m.body.rotation.z = near(m.body.rotation.z, t.rate * 1.2 * v, 0.1, dt);
            m.beacon.material.emissiveIntensity = Math.sin(performance.now() / (rig.heavy ? 70 : 150)) > 0.1 ? 1.4 : 0.1; m.sticks(Math.min(1, rig.sticky / 40));
            if (Math.random() < (turbo > 0 ? 0.8 : 0.05 + 0.1 * me.rev) * dt) { _v.set(-13, 66 - RIDE, 14).applyQuaternion(plane.quaternion).add(plane.position); emit(PUFF, _v.x, _v.y, _v.z, { vx: (Math.random() - 0.5) * 6, vy: 22, vz: (Math.random() - 0.5) * 6, life: 1.1, s0: 2, s1: turbo > 0 ? 13 : 8, color: [0.93, 0.93, 0.95], a: turbo > 0 ? 0.6 : 0.35 }); }
        },
        contact(solids) {
            const hard = keepOut(rig.t, POINTS, solids, rig.blocks, F); if (hard > 1.1) { addShake(0.12); _playKeyClick(); }
            const { deck } = solidWorld().arena, { t } = rig; if (deck) { t.x = clamp(t.x, 44 - deck.x, deck.x - 44); t.z = clamp(t.z, 44 - deck.z, deck.z - 44); } pose(); me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true,
        camera(dt, camera) {
            const t = rig.t, k = REACH[settings.cameraView] ?? 1, s = Math.sin(t.heading), c = Math.cos(t.heading);
            _v.set(t.x - s * EYE.back * k, F + EYE.up * k, t.z - c * EYE.back * k); camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.9, dt)); snap = false; camera.lookAt(_w.set(t.x + s * EYE.ahead, F + 10, t.z + c * EYE.ahead));
        },
        aim(origin, dir) { origin.copy(plane.position); dir.set(Math.sin(rig.t.heading), 0, Math.cos(rig.t.heading)); },
        use(action) {
            if (action === 'fire') dusts = true;
            if (action === 'missile' && latch <= 0) { latch = 14; rig.heavy = !rig.heavy; _playPastry(rig.heavy ? 'down' : 'up'); addShake(0.12); }
            if (action === 'flares' && state.flareAmmo > 0) { state.flareAmmo = 0; state.flareReloadTimer = me.ammo.flare.reload; turbo = TURBO_FOR; _playPastry('turbo'); }
            return true;
        },
        ammo: { flare: { max: 1, reload: 5 * TARGET_FPS } }, names: { flare: 'TURBO' },
        keys: [['throttleUp yawLeft throttleDown yawRight', 'Drive and turn. The slower, the flatter'], ['missile', 'Full weight on / off: slow and flat, or fast and pushing'], ['fire', 'Hold: flour behind you, and the dough rises later. The sack fills it up'], ['flares', 'Turbo: a short burst of speed']],
        touchHint: ['Stick: drive and turn. The slower, the flatter', 'WEIGHT: slow and flat, or fast and pushing', 'FLOUR: hold it down, and the dough rises later'],
        labels: { shoot: 'FLOUR', missile: 'WEIGHT', flare: 'TURBO' },
        sound: { wave: 'sawtooth', hz: [26, 54], cut: [150, 520], beat: [7, 17], depth: 0.75, gain: [0.026, 0.052] }, debris: [0x3f9a7a, 0x2a2e35, 0xfff3e0, 0xb9c2cc, 0xd9ae5a, 0x26282b],
    };
    me.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3(); return me;
}
export const walekRoller = roller();
