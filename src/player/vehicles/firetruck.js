/**
 * Florian the fire engine (toybox/rooms/camp.js), as player/vehicle.js asks of one. No gun, only a water cannon, and nothing here can wreck him.
 *
 *   arrows, mouse     the water cannon: left and right, farther and nearer
 *   fire              held: water, for as long as there is some in the glass drum on his back
 *   missile           the ladder, up or down. While it is up he stands still, and the water comes from its top; driving folds it first
 *   flares            siren and turbo
 *
 *   rig       what he and the camp tell each other:
 *     t            where he is and how he moves (farmDrive.js)
 *     cab, reach   how the cannon is turned on him, and how far out it aims; at: the place on the ground he aims at now
 *     land         where the water comes down, a little behind `at` · wets: is any coming down now?
 *     water        0 … 1 · pump: { x, z, r }, where it fills up · filling: is it doing so? · ditch: true: it is a ditch, no pump
 *     up, ladder   is the ladder to be up? · 0 … 1, how far it is
 *     over(x, z)   how high above the ground the water is caught there (a tower, somebody standing on it), given by the camp
 *     onSpray(x, z, dt, y)     told every step where water comes down
 *     tint         the colour of the ring on the ground, or null for his own
 *     blocks       [{ x, z, r }] what he cannot drive through besides the solids
 *     spill(share), shove(dx, dz), clear()
 *   aimAt({ x, z })          the co-pilot's hand on the cannon (player/copilot/steer.js)
 */
import { _playCamp, _playEmptyClip, _playKeyClick, playWaterJet } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { settings } from '../../core/settings.js';
import { PUFF, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { state } from '../../state.js';
import { flexTube } from '../../toybox/hose.js';
import { GUN, engine } from '../../toybox/rooms/campModels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { plane } from '../plane.js';
import { keepOut, newRide, roll } from './farmDrive.js';

const F = groundLevel, RIDE = 12, TURBO_FOR = 2.5 * TARGET_FPS, SEAT = { close: 0.82, normal: 1, far: 1.28 }, POINTS = [[0, 20, 16], [0, 0, 16], [0, -20, 16]], EYE = { back: 178, up: 158, ahead: 84 };
export const GEAR = Object.freeze({ speed: 2.5, back: 1.7, ease: 0.07, brake: 0.14, round: 38 });
/** The tank: how many frames of water it holds, how many it takes to fill. The cannon: how near and far, how wide it wets; from the ladder a little farther. */
export const TANK = Object.freeze({ lasts: 600, fills: 190 }), JET = Object.freeze({ near: 66, far: 250, ladder: 285, r: 32, drops: 16 }), HAND = Object.freeze({ turn: 0.08, out: 4.2 });
const RAISE = 52, WATER = [0.68, 0.88, 1], AIM = 0x7fd4ff, DRY = 0xb0a8a0;
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export const rig = {
    t: newRide(), cab: 0, reach: 130, at: { x: 0, z: 0 }, land: { x: 0, z: 0, y: 0 }, wets: false, water: 0, pump: null, filling: false, up: false, ladder: 0, over: null, onSpray: null, tint: null, blocks: [], ditch: false,
    spill(share) { rig.water = Math.max(0, rig.water - share); },
    shove(dx, dz) { rig.t.px += dx; rig.t.pz += dz; addShake(0.3); },
    clear() { rig.over = rig.onSpray = rig.tint = null; rig.blocks.length = 0; rig.ditch = false; },
};

function firetruck() {
    let m = null, jet = null, drops = null, ring = null, pressed = false, turbo = 0, snap = true, turned = 0, kick = 0, sound = 0, glug = 0, want = null, released = true, flash = 0, lift = 0, lean = 0, wail = 0, flow = 0, _v = null, _w = null, _e = null, _tip = null;
    const pose = () => { const t = rig.t; plane.position.set(t.x, F + RIDE, t.z); plane.quaternion.setFromEuler(_e.set(0, t.heading, 0)); plane.updateMatrixWorld(true); };
    const far = () => (rig.ladder > 0.9 ? JET.ladder : JET.far), aim = () => { const a = rig.t.heading + rig.cab; rig.at.x = rig.t.x + Math.sin(a) * rig.reach; rig.at.z = rig.t.z + Math.cos(a) * rig.reach; };
    /** Water in the air: from the nozzle or the top of the ladder in an arc down to `land`. */
    function spray(dt) {
        const on = pressed && rig.water > 0 && (rig.ladder < 0.05 || rig.ladder > 0.95), { land } = rig; rig.wets = false;
        land.x = near(land.x, rig.at.x, 0.2, dt); land.z = near(land.z, rig.at.z, 0.2, dt); land.y = rig.over?.(land.x, land.z) ?? 0; flow = Math.max(0, Math.min(1, flow + (on ? 0.09 : -0.14) * dt)); jet.mesh.visible = flow > 0.02;
        if (pressed && rig.water <= 0 && (flash -= dt) <= 0) { flash = 26; _playEmptyClip(); }
        if (flow <= 0.02) return;
        if (rig.ladder > 0.5) m.tip.localToWorld(_tip.set(0, 10, 16)); else m.gun.localToWorld(_tip.set(0, 0, GUN.long + 2));
        const d = Math.hypot(land.x - _tip.x, land.z - _tip.z), y = F + land.y, high = rig.ladder > 0.5 ? 10 : 14 + d * 0.13, t = performance.now() / 90;
        for (let i = 0; i < JET.drops; i++) { const k = i / (JET.drops - 1) * flow; drops[i].set(_tip.x + (land.x - _tip.x) * k + Math.sin(t - i * 0.8) * k * 1.6, _tip.y + (y - _tip.y) * k + high * 4 * k * (1 - k), _tip.z + (land.z - _tip.z) * k + Math.cos(t * 1.1 - i * 0.7) * k * 1.6); }
        jet.draw(); if (!on) return; rig.water = Math.max(0, rig.water - dt / TANK.lasts); if (flow < 0.95) return;
        rig.wets = true; rig.onSpray?.(land.x, land.z, dt, land.y); kick = 1;
        for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = Math.random() * JET.r * 0.7; emit(PUFF, land.x + Math.sin(a) * r, y + 3, land.z + Math.cos(a) * r, { vx: Math.sin(a) * 34, vy: 22 + Math.random() * 24, vz: Math.cos(a) * 34, g: 90, life: 0.5, s0: 2.4, s1: 8, color: WATER, a: 0.55 }); }
        if ((sound -= dt) <= 0) { sound = 40; playWaterJet(0.85, 0.32); }
    }
    function mark() {
        ring.visible = !state._playerDown; ring.position.set(rig.at.x, F + 3 + (rig.over?.(rig.at.x, rig.at.z) ?? 0), rig.at.z); ring.material.color.setHex(rig.tint ?? (rig.water > 0 ? AIM : DRY)); ring.material.opacity = rig.water > 0 ? 0.9 : 0.5; ring.rotation.y += 0.01;
    }
    function toggle() { if (rig.up) rig.up = false; else { rig.up = true; released = false; rig.t.v = 0; } _playCamp('ladder'); }
    const me = {
        id: 'firetruck', name: 'Florian the fire engine', sticks: 'drive', gear: GEAR, points: POINTS.map(([x, z, r]) => [x, r - RIDE + 4, z, r]).concat([[0, 30, 20, 16]]), velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() {
            m = engine(); m.root.position.y = -RIDE; drops = Array.from({ length: JET.drops }, () => new THREE.Vector3());
            jet = flexTube(drops, i => 1.5 + 5.2 * (i / JET.drops) ** 1.6, new THREE.MeshStandardMaterial({ color: 0xa8dcff, transparent: true, opacity: 0.66, roughness: 0.08, emissive: 0x2a6690, depthWrite: false })); jet.mesh.visible = false; jet.mesh.renderOrder = 4;
            const shape = new THREE.Shape(), hole = new THREE.Path(); shape.absarc(0, 0, JET.r, 0, Math.PI * 2); hole.absarc(0, 0, JET.r - 3, 0, Math.PI * 2); shape.holes.push(hole); const dot = new THREE.Shape(); dot.absarc(0, 0, 4, 0, Math.PI * 2);
            ring = new THREE.Mesh(new THREE.ShapeGeometry([shape, dot], 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: AIM, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); ring.renderOrder = 6; ring.userData.noHit = true; return m.root;
        },
        board() { rig.cab = 0; rig.reach = 130; rig.up = false; rig.ladder = 0; scene.add(jet.mesh, ring); },
        leave() { scene.remove(jet.mesh, ring); },
        place(position, heading) { rig.t = newRide(position.x, position.z, heading); rig.up = false; rig.ladder = 0; turbo = 0; flow = 0; snap = true; pose(); aim(); rig.land.x = rig.at.x; rig.land.z = rig.at.z; },
        aimAt(p) { want = p; }, aimed: (x, z) => Math.hypot(rig.at.x - x, rig.at.z - z),
        fly(dt, input) {
            const t = rig.t, asks = Math.abs(input.forward) > 0.3; // (turning alone moves nothing)
            turbo -= dt; if (!asks) released = true;
            if (rig.up && asks && released) { rig.up = false; _playCamp('ladder'); }
            rig.ladder = clamp(rig.ladder + (rig.up ? 1 : -1.6) * dt / RAISE, 0, 1); const stands = rig.up || rig.ladder > 0.02;
            roll(t, GEAR, stands ? { forward: 0, turn: 0 } : input, dt, { load: 0.08 * rig.water + (pressed && rig.water > 0 ? 0.16 : 0), turbo: turbo > 0 });
            if (want) { const dx = want.x - t.x, dz = want.z - t.z; rig.cab = wrap(rig.cab + clamp(wrap(Math.atan2(dx, dz) - t.heading - rig.cab), -HAND.turn * dt, HAND.turn * dt)); rig.reach += clamp(clamp(Math.hypot(dx, dz), JET.near, far()) - rig.reach, -HAND.out * dt, HAND.out * dt); }
            else { rig.cab = wrap(rig.cab - input.mouseX * 1.35); rig.reach = clamp(rig.reach + input.mouseY * 130, JET.near, far()); }
            want = null; aim(); turned += wrap(rig.cab - turned) * (1 - Math.pow(0.5, dt)); m.gun.rotation.set(-0.5 - 0.35 * clamp((rig.reach - 60) / 200, 0, 1), turned, 0); kick = near(kick, 0, 0.12, dt); m.gun.position.z = GUN.ahead - Math.cos(turned) * kick * 1.6; m.gun.position.x = -Math.sin(turned) * kick * 1.6;
            m.ladder(rig.ladder, turned); const pump = rig.pump; rig.filling = !!pump && rig.water < 1 && Math.hypot(t.x - pump.x, t.z - pump.z) < pump.r; if (rig.filling) { rig.water = Math.min(1, rig.water + dt / TANK.fills); if ((glug -= dt) <= 0) { glug = 20; _playCamp(rig.water >= 0.99 ? 'full' : 'glug'); } if (rig.water >= 1) _playCamp('full'); } m.tank(rig.water);
            plane.position.set(t.x, F + RIDE, t.z); spray(dt); pressed = false; mark();
            const v = Math.abs(t.v) / GEAR.speed, now = performance.now(); me.rev = near(me.rev, Math.min(1, v + (turbo > 0 ? 0.25 : 0) + (kick > 0.5 ? 0.3 : 0)), 0.08, dt); lift += (0.4 + v) * dt; lean = near(lean, clamp(-t.rate * t.v * 1.1, -0.09, 0.09), 0.12, dt); m.body.position.y = Math.sin(lift * 1.3) * 0.35; m.body.rotation.z = lean; m.body.rotation.x = near(m.body.rotation.x, -0.012 * v, 0.1, dt);
            m.wheels.forEach((w, i) => { w.rotation.order = 'YXZ'; w.rotation.x += t.v / w.r * dt; if (i < 2) w.rotation.y = near(w.rotation.y, stands ? 0 : -input.turn * 0.42, 0.2, dt); }); m.beacons.forEach((b, i) => { b.material.emissiveIntensity = Math.sin(now / (turbo > 0 ? 45 : 130) + i * Math.PI) > 0 ? 1.8 : 0.15; });
            if (turbo > 0 && (wail -= dt) <= 0) { wail = 48; _playCamp('siren'); }
            const s = Math.sin(t.heading), c = Math.cos(t.heading); if (v > 0.4 && Math.random() < 0.25 * dt) emit(PUFF, t.x - s * 32 + (Math.random() - 0.5) * 34, F + 3, t.z - c * 32 + (Math.random() - 0.5) * 34, { vy: 8, life: 0.8, s0: 2, s1: 9, color: [0.52, 0.48, 0.36], a: 0.28 });
        },
        contact(solids) {
            const t = rig.t, hard = keepOut(t, POINTS, solids, rig.blocks, F); if (hard > 1.1) { addShake(0.12); _playKeyClick(); }
            const { min, max } = solidWorld().arena.room; t.x = clamp(t.x, min[0] + 34, max[0] - 34); t.z = clamp(t.z, min[2] + 34, max[2] - 34); pose(); me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true,
        camera(dt, camera) { // behind him, a little round to where the water goes; with the ladder up it climbs, too
            const t = rig.t, k = SEAT[settings.cameraView] ?? 1, up = rig.ladder * rig.ladder, a = t.heading + clamp(turned, -2.2, 2.2) * (0.3 + 0.55 * up), s = Math.sin(a), c = Math.cos(a), ahead = EYE.ahead + up * 60;
            _v.set(t.x - s * EYE.back * k, F + (EYE.up + 92 * up) * k, t.z - c * EYE.back * k); camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.91, dt)); snap = false; camera.lookAt(_w.set(t.x + s * ahead, F + 8 + 124 * up, t.z + c * ahead));
        },
        aim(origin, dir) { origin.copy(plane.position); const a = rig.t.heading + rig.cab; dir.set(Math.sin(a), 0, Math.cos(a)); },
        use(action) {
            if (action === 'fire') pressed = true;
            if (action === 'missile') toggle();
            if (action === 'flares' && state.flareAmmo > 0) { state.flareAmmo = 0; state.flareReloadTimer = me.ammo.flare.reload; turbo = TURBO_FOR; wail = 0; }
            return true;
        },
        ammo: { flare: { max: 1, reload: 5 * TARGET_FPS } }, names: { flare: 'TURBO' },
        get keys() { return [['throttleUp yawLeft throttleDown yawRight', 'Drive and turn'], ['rollLeft rollRight pitchUp pitchDown Mouse', 'Turn the water cannon, farther and nearer'], ['fire', rig.ditch ? 'Hold: water. The tank fills up beside the ditch' : 'Hold: water. The tank fills up at the pump'], ['missile', 'Ladder: water reaches farther from up there. Driving off folds it'], ['flares', 'Siren and turbo: a short burst of speed']]; },
        get touchHint() { return ['Stick: drive and turn', rig.ditch ? 'WATER: hold it down. The tank fills up beside the ditch' : 'WATER: hold it down. The tank fills up at the pump', 'LADDER: water reaches farther from up there', 'Drag on the right: where the water goes']; },
        labels: { shoot: 'WATER', missile: 'LADDER', flare: 'TURBO' },
        sound: { wave: 'sawtooth', hz: [36, 70], cut: [200, 720], beat: [10, 22], depth: 0.6, gain: [0.022, 0.048] }, debris: [0xd8322a, 0x2a2e35, 0xfdf6ea, 0xb9c2cc, 0xf7c02c, 0x26282b],
    };
    me.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3(); _tip = new THREE.Vector3(); _e = new THREE.Euler(0, 0, 0, 'YXZ'); return me;
}
export const florianFiretruck = firetruck();
