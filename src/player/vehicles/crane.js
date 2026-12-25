/**
 * Gustaw the crane (toybox/rooms/scrap.js), as player/vehicle.js asks of one. He has no gun, and nothing here can wreck him. What hangs on his rope
 * swings (sim/crane.js), and what the magnet lets go of in the middle of a swing flies on.
 *
 *   arrows, mouse     left and right turn the boom, up and down wind the rope in and out
 *   fire              one press: the magnet on, the next one: off
 *   missile           the horn (rig.onHorn)
 *   flares            turbo
 *
 *   rig       what he and the scrapyard tell each other:
 *     t            where he is and how he moves (farmDrive.js)
 *     cab, rope    how the boom is turned, and how long the rope is · tip: where it begins
 *     hook         the underside of the magnet (sim/crane.js); its y is measured from the ground, as is every height here
 *     on           is the magnet on? off(): switch it off
 *     load         { kg, low } what hangs on it and how far below the magnet it reaches, or null
 *     cubes        how many counterweights he has on his back: each makes the load swing less
 *     land         where it would come down if he let go now: { x, z, t } · mark: 'good' | 'grab' | 'high' | null, the colour of the ring there
 *     under(x, z)  how high the magnet has to stay there
 *     onSwitch(on), onHorn(t)   told what he does
 *     blocks       [{ x, z, r }] what he cannot drive through besides the solids
 *     shove(dx, dz), clear()
 *   aimAt({ x, z, y })       the co-pilot's hand on boom and rope (player/copilot/steer.js): it also takes the swing out of the load
 */
import { _playEmptyClip, _playKeyClick, _playScrap } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { settings } from '../../core/settings.js';
import { PUFF, RING, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { lands, newHook, swing, tilt } from '../../sim/crane.js';
import { state } from '../../state.js';
import { TIP, crane as craneModel } from '../../toybox/rooms/scrapModels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { plane } from '../plane.js';
import { keepOut, newRide, roll } from './farmDrive.js';

const F = groundLevel, RIDE = 12, HONK = 40, TURBO_FOR = 2.5 * TARGET_FPS, SEAT = { close: 0.84, normal: 1, far: 1.26 }, POINTS = [[0, 19, 20], [0, -19, 20]], EYE = { back: 200, up: 186, ahead: 96, side: 74 };
export const GEAR = Object.freeze({ speed: 2.2, back: 1.7, ease: 0.07, brake: 0.13, round: 38, creep: 0.026 });
/** The boom: how fast it turns at most and how softly it starts; the rope: shortest, longest, how fast it is wound. */
export const BOOM = Object.freeze({ out: TIP.out, up: TIP.up, turn: 0.044, soft: 0.16 }), ROPE = Object.freeze({ min: 46, max: 147, wind: 80, most: 2.1, start: 84 });
/** What the swing loses in a frame: by itself, by every cube on his back, by the co-pilot, and for every radian beyond 0.55. What a load costs in speed, for every kilo. */
export const CALM = Object.freeze({ own: 0.02, cube: 0.011, helped: 0.075, wild: 0.16 }), HEAVY = 0.0016;
const COLOR = { good: 0x6dff9a, grab: 0xffe27a, high: 0xff5a4a }, IDLE = 0xdfe8f0, LOADED = 0xffa24a, EXHAUST = [0.25, 0.25, 0.27];
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export const rig = {
    t: newRide(), cab: 0, rope: ROPE.start, tip: { x: 0, y: TIP.up, z: 0 }, hook: newHook({ x: 0, y: TIP.up, z: 0 }, ROPE.start), on: false, load: null, cubes: 0, land: { x: 0, z: 0, t: 0 }, mark: null, under: null, onSwitch: null, onHorn: null, blocks: [],
    off() { if (rig.on) { rig.on = false; rig.onSwitch?.(false); } },
    shove(dx, dz) { rig.t.px += dx; rig.t.pz += dz; addShake(0.3); },
    clear() { rig.under = rig.onSwitch = rig.onHorn = rig.mark = null; rig.blocks.length = 0; },
};

function crane() {
    let m = null, ring = null, thread = null, latch = false, called = false, honk = 0, turbo = 0, shake = 0, snap = true, rate = 0, wish = 0, turned = 0, want = null, hum = 0, creak = 0, _v = null, _w = null, _e = null, _up = null;
    const pose = () => { const t = rig.t; plane.position.set(t.x, F + RIDE, t.z); plane.quaternion.setFromEuler(_e.set(0, t.heading, 0)); plane.updateMatrixWorld(true); };
    const point = () => { const a = rig.t.heading + rig.cab; rig.tip.x = rig.t.x + Math.sin(a) * BOOM.out; rig.tip.z = rig.t.z + Math.cos(a) * BOOM.out; };
    function flip() {
        rig.on = !rig.on; _playScrap(rig.on ? 'on' : 'off'); const h = rig.hook; if (rig.on) emit(RING, h.x, F + Math.max(3, h.y - 6), h.z, { life: 0.4, s0: 8, s1: 46, color: [0.5, 0.85, 1], a: 0.7 }); rig.onSwitch?.(rig.on);
    }
    function boom(dt, input) {
        const t = rig.t, heavy = rig.load?.kg ?? 0; let wind = -input.mouseY * ROPE.wind;
        if (want) { wish = Math.atan2(want.x - t.x, want.z - t.z) - t.heading; if (want.y !== undefined) wind = clamp(BOOM.up - want.y - rig.rope, -1.6 * dt, 1.6 * dt); } else wish -= input.mouseX * 1.3;
        const off = wrap(wish - rig.cab), most = BOOM.turn * (want ? 0.8 : 1) * (1 - 0.0022 * heavy); if (!want) { const lead = input.byKeys ? 0.09 : 0.3; wish = rig.cab + clamp(off, -lead, lead); } // (it never runs far ahead of the boom, or he would go on turning after the key)
        rate = near(rate, clamp(off * (want ? 0.2 : 0.4), -most, most), BOOM.soft, dt); rig.cab = wrap(rig.cab + rate * dt); rig.rope = clamp(rig.rope + clamp(wind, -ROPE.most * dt, ROPE.most * dt), ROPE.min, ROPE.max); if (Math.abs(wind) > 0.4 && (creak -= dt) <= 0) { creak = 9; _playScrap('winch'); }
        point(); const h = rig.hook; h.l = rig.rope; swing(h, rig.tip, dt, { calm: CALM.own + CALM.cube * rig.cubes + (want ? CALM.helped : 0) + CALM.wild * Math.max(0, tilt(h, rig.tip) - 0.55), low: rig.load?.low ?? 0, under: rig.under }); want = null;
    }
    function draw(dt) {
        const h = rig.hook, { magnet, glow } = m; _v.set(rig.tip.x, F + rig.tip.y, rig.tip.z); magnet.position.set(h.x, F + h.y, h.z); _w.copy(_v).sub(magnet.position); const far = _w.length() || 1; _w.divideScalar(far); magnet.quaternion.setFromUnitVectors(_up, _w); glow.visible = rig.on; glow.material.emissiveIntensity = 0.9 + 0.35 * Math.sin(performance.now() / 70);
        thread.position.copy(magnet.position).addScaledVector(_w, 18); thread.quaternion.copy(magnet.quaternion); thread.scale.set(1, Math.max(1, far - 18), 1);
        const low = rig.load?.low ?? 0; Object.assign(rig.land, lands({ ...h, y: h.y - low })); // where it would come down
        ring.visible = !state._playerDown; ring.position.set(rig.land.x, F + 3, rig.land.z); ring.rotation.y += 0.012 * dt; ring.material.color.setHex(COLOR[rig.mark] ?? (rig.load ? LOADED : IDLE)); ring.material.opacity = rig.mark || rig.load ? 0.95 : 0.55;
        if (rig.on && (hum -= dt) <= 0) { hum = 46; _playScrap('hum'); }
    }
    const me = {
        id: 'crane', name: 'Gustaw the crane', sticks: 'drive', points: POINTS.map(([x, z, r]) => [x, r - RIDE + 4, z, r]).concat([[0, 34, -6, 22]]), velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() {
            m = craneModel(); m.root.position.y = -RIDE; thread = m.rope; const shape = new THREE.Shape(), hole = new THREE.Path(), dot = new THREE.Shape(); shape.absarc(0, 0, 21, 0, Math.PI * 2); hole.absarc(0, 0, 17.6, 0, Math.PI * 2); shape.holes.push(hole); dot.absarc(0, 0, 3, 0, Math.PI * 2);
            ring = new THREE.Mesh(new THREE.ShapeGeometry([shape, dot], 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: IDLE, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); ring.renderOrder = 6; ring.userData.noHit = true; return m.root;
        },
        board() { rig.cab = wish = rate = 0; rig.rope = ROPE.start; rig.on = false; rig.load = null; scene.add(m.magnet, thread, ring); },
        leave() { scene.remove(m.magnet, thread, ring); },
        place(position, heading) { rig.t = newRide(position.x, position.z, heading); turbo = 0; rate = 0; wish = rig.cab; snap = true; pose(); point(); rig.hook = newHook(rig.tip, rig.rope); },
        aimAt(p) { want = p; }, aimed: (x, z) => Math.hypot(rig.hook.x - x, rig.hook.z - z),
        /** A counterweight's place on his back, in the world. */
        seat: (i, v) => m.cubes[Math.min(i, 3)].getWorldPosition(v), shows(n) { m.cubes.forEach((c, i) => { c.visible = i < n; }); },
        fly(dt, input) {
            if (!called) latch = false; called = false; honk -= dt; turbo -= dt; const t = rig.t;
            roll(t, GEAR, input, dt, { load: Math.min(0.3, HEAVY * (rig.load?.kg ?? 0)), turbo: turbo > 0 }); boom(dt, input);
            turned += wrap(rig.cab - turned); m.house.rotation.y = turned; draw(dt);
            const v = Math.abs(t.v) / GEAR.speed; me.rev = near(me.rev, Math.min(1, Math.max(v, Math.abs(rate) / BOOM.turn * 0.6) + (turbo > 0 ? 0.25 : 0)), 0.08, dt); shake += (0.5 + v) * dt; m.house.position.y = Math.sin(shake * 1.7) * 0.3;
            m.wheels.forEach((w, i) => { w.rotation.order = 'YXZ'; w.rotation.x += t.v / w.r * dt; if (i < 2) w.rotation.y = near(w.rotation.y, -input.turn * 0.42, 0.2, dt); }); m.beacon.material.emissiveIntensity = Math.sin(performance.now() / 130) > 0.2 ? 1.1 : 0.1;
            const s = Math.sin(t.heading), c = Math.cos(t.heading); if (v > 0.35 && Math.random() < 0.3 * dt) emit(PUFF, t.x - s * 30 + (Math.random() - 0.5) * 40, F + 3, t.z - c * 30 + (Math.random() - 0.5) * 40, { vy: 8, life: 0.8, s0: 2, s1: 10, color: [0.66, 0.54, 0.4], a: 0.32 });
            if (Math.random() < (turbo > 0 ? 0.8 : 0.05 + 0.1 * me.rev) * dt) emit(PUFF, t.x - s * 20, F + 60, t.z - c * 20, { vx: (Math.random() - 0.5) * 6, vy: 20, vz: (Math.random() - 0.5) * 6, life: 1, s0: 2, s1: turbo > 0 ? 12 : 7, color: EXHAUST, a: turbo > 0 ? 0.5 : 0.22 });
        },
        contact(solids) {
            const t = rig.t, hard = keepOut(t, POINTS, solids, rig.blocks, F); if (hard > 1.1) { addShake(0.12); _playKeyClick(); }
            const { min, max } = solidWorld().arena.room; t.x = clamp(t.x, min[0] + 34, max[0] - 34); t.z = clamp(t.z, min[2] + 34, max[2] - 34); pose(); me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true,
        camera(dt, camera) { // behind him and rather high, a good way round to where the magnet hangs, and to one side, so that the boom does not hide it
            const t = rig.t, k = SEAT[settings.cameraView] ?? 1, a = t.heading + rig.cab * 0.68, s = Math.sin(a), c = Math.cos(a);
            _v.set(t.x - (s * EYE.back + c * EYE.side) * k, F + EYE.up * k, t.z - (c * EYE.back - s * EYE.side) * k); camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.91, dt)); snap = false; camera.lookAt(_w.set(t.x + s * EYE.ahead, F + 30, t.z + c * EYE.ahead));
        },
        aim(origin, dir) { origin.copy(plane.position); const a = rig.t.heading + rig.cab; dir.set(Math.sin(a), 0, Math.cos(a)); },
        use(action) {
            if (action === 'fire') { called = true; if (!latch) { latch = true; flip(); } }
            if (action === 'missile' && honk <= 0) { honk = HONK; _playScrap('horn'); emit(RING, rig.t.x, F + 34, rig.t.z, { life: 0.7, s0: 20, s1: 230, color: [1, 0.85, 0.5], a: 0.5 }); if (rig.onHorn?.(rig.t) === false) _playEmptyClip(); }
            if (action === 'flares' && state.flareAmmo > 0) { state.flareAmmo = 0; state.flareReloadTimer = me.ammo.flare.reload; turbo = TURBO_FOR; _playScrap('turbo'); }
            return true;
        },
        ammo: { flare: { max: 1, reload: 5 * TARGET_FPS } }, names: { flare: 'TURBO' },
        keys: [['throttleUp throttleDown', 'Forward / backward'], ['yawLeft yawRight', 'Turn left / right'], ['rollLeft rollRight', 'Turn the boom (or the mouse)'], ['pitchUp pitchDown', 'Rope in / out (or the mouse)'], ['fire', 'Magnet on / off. Let go in a swing and it flies'], ['missile', 'Horn: it makes some people angry'], ['flares', 'Turbo']],
        touchHint: ['Stick: drive and turn', 'MAGNET: on, and off again', 'Drag on the right: boom and rope'], padHint: ['Left stick: drive and turn', 'Trigger: magnet · right stick: boom and rope'],
        labels: { shoot: 'MAGNET', missile: 'HORN', flare: 'TURBO' },
        sound: { wave: 'sawtooth', hz: [34, 62], cut: [190, 640], beat: [9, 20], depth: 0.7, gain: [0.022, 0.048] }, debris: [0xf08a24, 0x2a2e35, 0xf6c12a, 0xaeb8c2, 0xfff3dc, 0x26282b],
    };
    me.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3(); _up = new THREE.Vector3(0, 1, 0); _e = new THREE.Euler(0, 0, 0, 'YXZ'); return me;
}
export const gustawCrane = crane();
