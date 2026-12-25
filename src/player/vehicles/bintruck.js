/**
 * Stefa the garbage truck (toybox/rooms/yard.js), as player/vehicle.js asks of one. No gun: she presses what she collects into cubes and shoots those,
 * the last one loaded first (sim/cubes.js). Nothing here can wreck her.
 *
 *   arrows, mouse     the launcher: left and right, farther and nearer. How far a cube can fly depends on what it is made of
 *   fire              one press: the next cube
 *   missile           another cube to the front, the one that was there goes to the back
 *   flares            turbo
 *   the arm           by itself: it takes what stands beside her (rig.find)
 *
 *   rig       what she and the yard tell each other:
 *     t            where she is and how she moves (farmDrive.js)
 *     rack         the cubes on her roof (sim/cubes.js)
 *     cab, reach   how the launcher is turned on her, and how far out it aims
 *     at           { x, y, z } where the next cube would come down
 *     over(x, z, kind)     how high above the ground a cube is caught there (a balcony), given by the yard
 *     onShoot(kind, from, to)     told of every shot; from and to are places in the world
 *     find(t)      → what is there for the arm: { x, z, y, stops, keeps, held(x, y, z, tilt), tipped(), put() }, or null
 *                    stops: she stands still meanwhile; keeps: it stays on the arm until give(); else it is tipped out on top, and put back where it stood
 *     hand         what the arm holds on to (keeps), or null · give({ x, y, z }, then): puts it there
 *     busy         is the arm at work?
 *     drag         0 … 1: what hangs on at the back takes off her speed
 *     tint         the colour of the ring on the ground, or null for the cube's own
 *     blocks       [{ x, z, r }] what she cannot drive through besides the solids
 *     beside(o)    { side, along }: how far o is to her side and ahead, in her own frame
 *     shove(dx, dz), drawn(dx, dz), clear()
 *   aimAt({ x, z }), choose(kind)     the co-pilot's hand on the launcher and on the rack (player/copilot/steer.js)
 */
import { _playEmptyClip, _playKeyClick, _playYard } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { settings } from '../../core/settings.js';
import { PUFF, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { newRack, next, reachOf, shoot, swap, turns } from '../../sim/cubes.js';
import { state } from '../../state.js';
import { HUE, MOUTH, SHOULDER, TIP, truck } from '../../toybox/rooms/yardModels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { plane } from '../plane.js';
import { keepOut, newRide, roll } from './farmDrive.js';

const F = groundLevel, RIDE = 12, TURBO_FOR = 2.5 * TARGET_FPS, SEAT = { close: 0.82, normal: 1, far: 1.28 }, POINTS = [[0, 21, 17], [0, 0, 17], [0, -21, 17]], EYE = { back: 186, up: 132, ahead: 150 };
export const GEAR = Object.freeze({ speed: 2.45, back: 1.7, ease: 0.07, brake: 0.14, round: 37, creep: 0.026 });
export const HAND = Object.freeze({ turn: 0.085, out: 5, near: 56, far: 360 });
/** The arm: how far to the side and ahead it reaches, how many frames it takes for a bin and for what it keeps, how many to give it away. */
export const ARM = Object.freeze({ side: [20, 80], ahead: 40, bin: 74, keeps: 26, gives: 30 });
const DARK = [0.26, 0.26, 0.28], EMPTY = 0xb0a8a0;
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), soft = k => k * k * (3 - 2 * k);

export const rig = {
    t: newRide(), rack: newRack(), cab: 0, reach: 160, at: { x: 0, y: 0, z: 0 }, over: null, onShoot: null, find: null, hand: null, busy: false, drag: 0, tint: null, blocks: [], gives: null,
    beside(o) { const { t } = rig, dx = o.x - t.x, dz = o.z - t.z, s = Math.sin(t.heading), c = Math.cos(t.heading); return { side: dx * c - dz * s, along: dx * s + dz * c }; },
    reaches(o, r = 0) { const { side, along } = rig.beside(o); return Math.abs(side) > ARM.side[0] && Math.abs(side) < ARM.side[1] + r && Math.abs(along) < ARM.ahead + r * 0.5; },
    give(to, then) { if (rig.hand && !rig.gives) rig.gives = { ...to, then, t: 0 }; },
    shove(dx, dz) { rig.t.px += dx; rig.t.pz += dz; addShake(0.3); }, drawn(dx, dz) { rig.t.px += dx; rig.t.pz += dz; },
    clear() { rig.over = rig.onShoot = rig.find = rig.tint = null; rig.drag = 0; rig.blocks.length = 0; },
};

function bintruck() {
    let m = null, ring = null, dot = null, latch = false, called = false, turbo = 0, snap = true, turned = 0, kick = 0, lift = 0, lean = 0, want = null, wish = null, wait = 0, job = null, hiss = 0, _v = null, _w = null, _e = null, _g = null;
    const pose = () => { const t = rig.t; plane.position.set(t.x, F + RIDE, t.z); plane.quaternion.setFromEuler(_e.set(0, t.heading, 0)); plane.updateMatrixWorld(true); };
    const aim = () => { const a = rig.t.heading + rig.cab, kind = next(rig.rack), d = reachOf(kind, rig.reach), { at } = rig, { min, max } = solidWorld().arena.room; at.x = clamp(rig.t.x + Math.sin(a) * d, min[0] + 14, max[0] - 14); at.z = clamp(rig.t.z + Math.cos(a) * d, min[2] + 14, max[2] - 14); at.y = F + (rig.over?.(at.x, at.z, kind) ?? 0); };
    function fire() {
        const kind = next(rig.rack); if (!kind) { _playEmptyClip(); return; } if (kick > 0.4) return;
        shoot(rig.rack); m.launcher.localToWorld(_v.set(0, 4, TIP)); kick = 1; _playYard(`shoot_${kind}`); addShake(0.08); for (let i = 0; i < 6; i++) emit(PUFF, _v.x, _v.y, _v.z, { vx: Math.random() * 30 - 15, vy: 10 + Math.random() * 20, vz: Math.random() * 30 - 15, life: 0.5, s0: 3, s1: 10, color: [0.9, 0.9, 0.92], a: 0.5 });
        rig.onShoot?.(kind, { x: _v.x, y: _v.y, z: _v.z }, { ...rig.at }); m.shows(rig.rack.list);
    }
    /** A place on her, in the world. */
    const spot = (x, y, z, out) => { const t = rig.t, s = Math.sin(t.heading), c = Math.cos(t.heading); return out.set(t.x + x * c + z * s, F + y, t.z - x * s + z * c); };
    /** The arm: out to it, up with it, and over the hopper; or it holds on to it. */
    function arm(dt) {
        if (!job && !rig.hand) { const o = rig.find?.(rig.t); if (o) { job = { o, t: 0, side: Math.sign(rig.beside(o).side) || 1, x: o.x, y: o.y ?? 0, z: o.z, done: false }; _playYard('arm'); } }
        rig.busy = !!job && !rig.hand; if (!job) { m.reach(null); return; }
        const { o, side } = job; job.t += dt; let tilt;
        const hold = (k, out) => { spot(side * 36, 34, -4, _w); out.set(job.x + (_w.x - job.x) * k, F + job.y + (_w.y - F - job.y) * k, job.z + (_w.z - job.z) * k); };
        if (o.keeps) {
            if (rig.gives) { // over to there
                const q = rig.gives, k = Math.min(1, (q.t += dt) / ARM.gives); spot(side * 36, 34, -4, _w); _g.set(_w.x + (q.x - _w.x) * k, _w.y + (F + q.y - _w.y) * k + 70 * k * (1 - k), _w.z + (q.z - _w.z) * k); o.held(_g.x, _g.y, _g.z, 0);
                if (k >= 1) { rig.gives = rig.hand = job = null; q.then?.(); m.reach(null); return; }
            } else { hold(soft(Math.min(1, job.t / ARM.keeps)), _g); o.held(_g.x, _g.y, _g.z, 0); rig.hand = o; }
        } else {
            const T = o.stops ? ARM.bin : ARM.bin * 0.62, k = job.t / T, up = k < 0.45 ? soft(clamp(k / 0.45, 0, 1)) : k < 0.62 ? 1 : soft(clamp((1 - k) / 0.38, 0, 1));
            spot(side * MOUTH.x, MOUTH.y, MOUTH.z, _w); _g.set(job.x + (_w.x - job.x) * up, F + job.y + (_w.y - F - job.y) * Math.pow(up, 0.7), job.z + (_w.z - job.z) * up); tilt = clamp((up - 0.75) * 4, 0, 1);
            if (k >= 0.5 && !job.done) { job.done = true; o.tipped(); m.shows(rig.rack.list); } if (o.stops || !job.done) o.held(_g.x, _g.y, _g.z, tilt * side * 2.1);
            if (k >= (o.stops ? 1 : 0.62)) { o.put?.(); job = null; m.reach(null); return; }
        }
        spot(side * SHOULDER.x, SHOULDER.y, SHOULDER.z, _w); m.reach(_g, _w, side);
    }
    const me = {
        id: 'bintruck', name: 'Stefa the garbage truck', sticks: 'drive', points: POINTS.map(([x, z, r]) => [x, r - RIDE + 4, z, r]).concat([[0, 32, -8, 20]]), velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() {
            m = truck(); m.root.position.y = -RIDE; const flat = (shape, o) => { const g = new THREE.Mesh(new THREE.ShapeGeometry(shape, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: EMPTY, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); g.renderOrder = 6; g.userData.noHit = true; return g; };
            const a = new THREE.Shape(), hole = new THREE.Path(), b = new THREE.Shape(); a.absarc(0, 0, 25, 0, Math.PI * 2); hole.absarc(0, 0, 21, 0, Math.PI * 2); a.holes.push(hole); b.moveTo(-8, -8); b.lineTo(8, -8); b.lineTo(8, 8); b.lineTo(-8, 8); ring = flat(a, 0.95); dot = flat(b, 0.7); return m.root;
        },
        board() { rig.cab = 0; rig.reach = 160; rig.rack = newRack(); rig.hand = rig.gives = job = null; m.shows([]); scene.add(ring, dot, m.arm); },
        leave() { scene.remove(ring, dot, m.arm); },
        place(position, heading) { rig.t = newRide(position.x, position.z, heading); turbo = 0; snap = true; pose(); aim(); },
        aimAt(p) { want = p; }, aimed: (x, z) => Math.hypot(rig.at.x - x, rig.at.z - z), choose(kind) { wish = kind; },
        /** The rack has changed by somebody else's hand. */
        recount() { m.shows(rig.rack.list); },
        fly(dt, input) {
            if (!called) latch = false; called = false; turbo -= dt; wait -= dt; const t = rig.t, stands = !!job?.o.stops;
            roll(t, GEAR, stands ? { forward: 0, turn: 0 } : input, dt, { load: Math.min(0.5, rig.drag), turbo: turbo > 0 });
            if (wish && next(rig.rack) !== wish && turns(rig.rack, wish) > 0 && wait <= 0) { wait = 16; me.next(); } wish = null;
            if (want) { const dx = want.x - t.x, dz = want.z - t.z; rig.cab = wrap(rig.cab + clamp(wrap(Math.atan2(dx, dz) - t.heading - rig.cab), -HAND.turn * dt, HAND.turn * dt)); rig.reach += clamp(clamp(Math.hypot(dx, dz), HAND.near, HAND.far) - rig.reach, -HAND.out * dt, HAND.out * dt); }
            else { rig.cab = wrap(rig.cab - input.mouseX * 1.35); if (input.mouseY) rig.reach = clamp(reachOf(next(rig.rack), rig.reach) + input.mouseY * 150, HAND.near, HAND.far); }
            want = null; plane.position.set(t.x, F + RIDE, t.z); aim(); arm(dt);
            turned += wrap(rig.cab - turned) * (1 - Math.pow(0.5, dt)); kick = near(kick, 0, 0.09, dt); m.launcher.rotation.set(-0.42 - 0.25 * clamp((rig.reach - 60) / 300, 0, 1), turned, 0); m.launcher.position.y = m.high - kick * 3;
            const kind = next(rig.rack), color = rig.tint ?? (kind ? HUE[kind] : EMPTY), now = performance.now(); for (const g of [ring, dot]) { g.visible = !state._playerDown; g.position.set(rig.at.x, rig.at.y + 3, rig.at.z); g.material.color.setHex(color); } ring.rotation.y += 0.012 * dt; dot.rotation.y = -ring.rotation.y; ring.material.opacity = kind ? 0.95 : 0.5; dot.visible &&= !!kind;
            const v = Math.abs(t.v) / GEAR.speed; me.rev = near(me.rev, Math.min(1, v + (turbo > 0 ? 0.25 : 0) + (rig.busy ? 0.4 : 0)), 0.08, dt); lift += (0.45 + v + (rig.busy ? 0.6 : 0)) * dt; lean = near(lean, clamp(-t.rate * t.v * 1.1, -0.1, 0.1), 0.12, dt); m.body.position.y = Math.sin(lift * 1.4) * 0.4; m.body.rotation.z = lean; m.body.rotation.x = near(m.body.rotation.x, -0.012 * v + 0.03 * kick, 0.1, dt);
            m.wheels.forEach((w, i) => { w.rotation.order = 'YXZ'; w.rotation.x += t.v / w.r * dt; if (i < 2) w.rotation.y = near(w.rotation.y, stands ? 0 : -input.turn * 0.42, 0.2, dt); }); m.beacons.forEach((b, i) => { b.material.emissiveIntensity = Math.sin(now / 130 + i * Math.PI) > 0 ? 1.8 : 0.15; });
            if (rig.busy && (hiss -= dt) <= 0) { hiss = 22; _playYard('hum'); }
            const s = Math.sin(t.heading), c = Math.cos(t.heading); if (Math.random() < (turbo > 0 ? 0.8 : 0.05 + 0.1 * me.rev) * dt) emit(PUFF, t.x + c * 17 + s * 8, F + 58, t.z - s * 17 + c * 8, { vx: Math.random() * 6 - 3, vy: 20, vz: Math.random() * 6 - 3, life: 1, s0: 2, s1: turbo > 0 ? 12 : 7, color: DARK, a: turbo > 0 ? 0.5 : 0.24 });
        },
        contact(solids) {
            const t = rig.t, hard = keepOut(t, POINTS, solids, rig.blocks, F); if (hard > 1.1) { addShake(0.12); _playKeyClick(); }
            const { min, max } = solidWorld().arena.room; t.x = clamp(t.x, min[0] + 36, max[0] - 36); t.z = clamp(t.z, min[2] + 36, max[2] - 36); pose(); me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true,
        camera(dt, camera) { // behind her and a little round to where the cube goes; never through the walls of the house
            const t = rig.t, k = SEAT[settings.cameraView] ?? 1, a = t.heading + clamp(turned, -2.2, 2.2) * 0.34, s = Math.sin(a), c = Math.cos(a), { min, max } = solidWorld().arena.room;
            _v.set(clamp(t.x - s * EYE.back * k, min[0] + 12, max[0] - 12), F + EYE.up * k, clamp(t.z - c * EYE.back * k, min[2] + 12, max[2] - 12)); const short = Math.hypot(_v.x - t.x, _v.z - t.z) / (EYE.back * k); _v.y += (1 - short) * 60;
            camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.91, dt)); snap = false; camera.lookAt(_w.set(t.x + s * EYE.ahead * short, F + 18, t.z + c * EYE.ahead * short));
        },
        aim(origin, dir) { origin.copy(plane.position); const a = rig.t.heading + rig.cab; dir.set(Math.sin(a), 0, Math.cos(a)); },
        next() { if (rig.rack.list.length < 2) { _playEmptyClip(); return; } swap(rig.rack); m.shows(rig.rack.list); _playYard('swap'); },
        use(action) {
            if (action === 'fire') { called = true; if (!latch) { latch = true; fire(); } }
            if (action === 'missile') me.next();
            if (action === 'flares' && state.flareAmmo > 0) { state.flareAmmo = 0; state.flareReloadTimer = me.ammo.flare.reload; turbo = TURBO_FOR; _playYard('turbo'); }
            return true;
        },
        ammo: { flare: { max: 1, reload: 5 * TARGET_FPS } }, names: { flare: 'TURBO' },
        keys: [['throttleUp throttleDown', 'Forward / backward'], ['yawLeft yawRight', 'Turn left / right'], ['rollLeft rollRight', 'Turn the launcher (or the mouse)'], ['pitchUp pitchDown', 'Cube farther / nearer (or the mouse)'], ['fire', 'Shoot the cube: the last one loaded flies first'], ['missile', 'Another cube to the front'], ['flares', 'Turbo']],
        touchHint: ['Stick: drive and turn', 'CUBE: shoot · SWAP: another cube to the front', 'Drag on the right: where the cube goes'], padHint: ['Left stick: drive and turn', 'Trigger: cube · right stick: where it goes'],
        labels: { shoot: 'CUBE', missile: 'SWAP', flare: 'TURBO' },
        sound: { wave: 'sawtooth', hz: [31, 62], cut: [180, 660], beat: [9, 20], depth: 0.7, gain: [0.024, 0.05] }, debris: [0xf27a1e, 0x2a2e35, 0xfdf6ea, 0xb9c2cc, 0x4aa04a, 0x26282b],
    };
    me.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3(); _g = new THREE.Vector3(); _e = new THREE.Euler(0, 0, 0, 'YXZ'); return me;
}
export const stefaTruck = bintruck();
