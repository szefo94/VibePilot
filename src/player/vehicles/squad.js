/**
 * Corporal Button's squad and its catapult (toybox/rooms/birthday.js), as player/vehicle.js asks of a vehicle: what drives is the catapult, and up to
 * eight tin soldiers march round it. Nothing here can wreck it; soldiers fall over, and stand up again.
 *
 *   arrows, mouse     the ring on the table: where the catapult throws, and where the squad is sent
 *   fire              throws a lump of sugar as soon as it is wound up. The more men stand at it, the sooner that is (sim/squad.js winds)
 *   missile           "Go!": all of them to the ring, where they do what there is to do. Once more: back
 *   flares            shields up: for a moment nothing knocks over whoever is with the catapult
 *
 *   rig       what they and the place tell each other:
 *     t            where the catapult is and how it moves (farmDrive.js) · cab, reach, at: how it is aimed
 *     men          eight: { i, x, y, z, yaw, mode: 'wait' (not found yet) | 'with' | 'sent' | 'down', at (it has come to its place) }
 *     sent, post   have they been sent, and where to · shield: frames it holds up · wound: 0 … 1
 *     flying       throws in the air · ready(): will a press of the key throw now?
 *     task(m)      → { x, z, near, act: 'fight' | 'pull' | 'push' | 'lift' | 'tie' } for a man who is sent, or null: he stands round the flag (the place says)
 *     onLand(x, z) told where each lump comes down · over(x, z): how high above the table something is there
 *     hold(o, r)   keeps o { x, z } out of what is no solid (the juice) · blocks: [{ x, z, r }] what is in the way besides the solids
 *     lanes        [{ z, half }]: lines across the table with a way through in the middle, for whoever walks to the other side
 *     cargo        { mesh, y, land(x, z) }: something else to throw, once · tint: the ring's colour, or null for its own
 *     look         how much higher than the table the camera looks
 *     knock(x, z, r, all)   whoever stands there falls over → how many. all: shields do not help
 *     join(m), rouse(), shove(dx, dz), clear()
 *   aimAt({ x, z })          the co-pilot's hand on the aim (player/copilot/steer.js)
 */
import { _playEmptyClip, _playParty } from '../../audio.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { settings } from '../../core/settings.js';
import { PUFF, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { SLOTS, apart, arc, flight, place, walk, winds } from '../../sim/squad.js';
import { state } from '../../state.js';
import { SOLID, WALL, GATE } from '../../toybox/rooms/birthdayMap.js';
import { BOWL, THROW, catapult, corporal, flag, lump, trooper } from '../../toybox/rooms/birthdayModels.js';
import { lob } from '../../toybox/rooms/lobs.js';
import { solidWorld } from '../../world/solidWorld.js';
import { plane } from '../plane.js';
import { keepOut, newRide, roll } from './farmDrive.js';

const F = groundLevel, RIDE = 12, SEAT = { close: 0.8, normal: 1, far: 1.3 }, POINTS = [[0, 14, 22], [0, -14, 22]], EYE = { back: 182, up: 170, ahead: 96 };
export const GEAR = Object.freeze({ speed: 2.15, back: 1.6, ease: 0.09, brake: 0.18, round: 26, creep: 0.034 });
/** The aim: how near and far, how fast it turns by the co-pilot's hand. A man: how fast he marches, runs, how long he lies, how near the corporal wakes him. */
export const HAND = Object.freeze({ near: 74, far: 330, turn: 0.075, out: 4.6, r: 30 }), MAN = Object.freeze({ march: 3.3, runs: 2.7, lies: 700, wakes: 120, r: 15 }), SHIELD = Object.freeze({ holds: 2.6 * TARGET_FPS, back: 6 * TARGET_FPS });
const AIM = 0xffe08a, WINDING = 0xb0a8a0, DUST = [0.95, 0.9, 0.84], STARS = [1, 0.86, 0.35];
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.pow(1 - k, dt)), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turnTo = (from, to, most) => from + clamp(wrap(to - from), -most, most);
const newMan = i => ({ i, x: 0, y: 0, z: 0, vy: 0, yaw: 0, mode: 'with', at: false, lies: 0, step: i, act: null, busy: 0, up: 0, goes: false });

export const rig = {
    t: newRide(), cab: 0, reach: 170, at: { x: 0, z: 0 }, men: SLOTS.map((_, i) => newMan(i)), sent: false, post: { x: 0, z: 0 }, shield: 0, wound: 1, flying: 0, thrown: 0, downs: 0, task: null, onLand: null, over: null, hold: null, cargo: null, tint: null, blocks: [], lanes: [], whistle: 0, look: 0,
    with: () => rig.men.filter(m => m.mode === 'with'), away: () => rig.men.filter(m => m.mode === 'sent'), standing: () => rig.men.filter(m => m.mode === 'with' || m.mode === 'sent'), found: () => rig.men.filter(m => m.mode !== 'wait'), ready: () => rig.wound >= 1,
    knock(x, z, r, all = false) {
        let n = 0, held = 0; for (const m of rig.men) { if (m.mode !== 'with' && m.mode !== 'sent' || Math.hypot(m.x - x, m.z - z) > r) continue; if (!all && m.mode === 'with' && rig.shield > 0) { held++; continue; } m.mode = 'down'; m.lies = MAN.lies; m.vy = 2.4; m.at = false; const d = Math.hypot(m.x - x, m.z - z) || 1; m.px = (m.x - x) / d * 1.6; m.pz = (m.z - z) / d * 1.6; m.roll = m.i % 2 ? 1 : -1; n++; }
        if (n) { rig.downs += n; _playParty('down'); } if (held) _playParty('ping'); if (rig.sent && !rig.away().length) rig.sent = false; return n;
    },
    join(m) { m.mode = 'with'; m.at = false; }, rouse() { for (const m of rig.men) if (m.mode === 'down') { m.mode = 'with'; m.y = 0; m.up = 20; } }, recall() { rig.sent = false; for (const m of rig.men) if (m.mode === 'sent') { m.mode = 'with'; m.at = false; } },
    shove(dx, dz) { rig.t.px += dx; rig.t.pz += dz; addShake(0.3); },
    clear() { rig.task = rig.over = rig.hold = rig.tint = rig.onLand = rig.cargo = null; rig.look = 0; rig.blocks.length = rig.lanes.length = 0; },
};
const WALLS = [-1, 1].map(s => [s * GATE.half, s * 560]);
/** Pushes a man out of what stands about, and a little to one side, so that nobody walks on the spot. */
function clearOf(o, r) {
    for (const [x, z, q] of SOLID) aside(o, x, z, q + r); for (const b of rig.blocks) aside(o, b.x, b.z, b.r + r * 0.6);
    if (Math.abs(o.z - WALL.z) < WALL.thick / 2 + r && WALLS.some(([a, b]) => o.x > Math.min(a, b) - r * 0.5 && o.x < Math.max(a, b) + r * 0.5)) o.z = WALL.z + Math.sign(o.z - WALL.z || -1) * (WALL.thick / 2 + r);
}
/** The way from o to there: through the lane, if there is one between them. */
function via(o, to) {
    const s = Math.sign(to.z - o.z), l = rig.lanes.filter(q => (o.z - q.z) * (to.z - q.z) < 0).sort((a, b) => (a.z - b.z) * s)[0]; if (!l) return to; const x = clamp(o.x, -l.half * 0.5, l.half * 0.5);
    return Math.abs(o.x) > l.half * 0.7 ? { x, z: l.z - s * 62 } : { x, z: l.z + s * 70 };
}
function aside(o, x, z, q) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1, deep = q - d; if (deep > 0) { o.x += dx / d * deep + dz / d * deep * 0.6; o.z += dz / d * deep - dx / d * deep * 0.6; } }

function squad() {
    let m = null, dolls = null, chief = null, ring = null, fill = null, dot = null, banner = null, pressed = false, want = null, snap = true, turned = 0, swing = 0, sway = 0, creak = 0, tap = 0, dry = 0, lift = 0, high = 0, _v = null, _w = null, _e = null; const spare = [];
    const pose = () => { const t = rig.t; plane.position.set(t.x, F + RIDE, t.z); plane.quaternion.setFromEuler(_e.set(0, t.heading, 0)); plane.updateMatrixWorld(true); };
    const aim = () => { const a = rig.t.heading + rig.cab; rig.at.x = rig.t.x + Math.sin(a) * rig.reach; rig.at.z = rig.t.z + Math.cos(a) * rig.reach; };

    // --- Orders ------------------------------------------------------------------------------------------------------------------------
    function throws() {
        const { x, z } = rig.at, y = rig.over?.(x, z) ?? 0, d = rig.reach, load = rig.cargo; swing = 1; rig.wound = 0; rig.thrown++; rig.flying++; rig.cargo = null; addShake(0.06); _playParty('twang'); m.arm.localToWorld(_v.set(...BOWL)); _v.y += 20;
        const mesh = load?.mesh ?? spare.pop() ?? lump(); if (!load) mesh.scale.setScalar(1);
        lob(mesh, _v, _w.set(x, F + y + (load?.y ?? 5), z), { time: flight(d) * (load ? 1.5 : 1), up: arc(d) * (load ? 1.4 : 1), gone: q => { rig.flying--; if (!load) spare.push(q); }, land(ax, az) { if (load) { load.land(ax, az); return; } _playParty('sugar'); for (let i = 0; i < 9; i++) emit(PUFF, ax, F + y + 6, az, { vx: (Math.random() - 0.5) * 90, vy: 20 + Math.random() * 50, vz: (Math.random() - 0.5) * 90, g: 120, life: 0.6, s0: 3, s1: 7, color: [1, 1, 1], a: 0.7 }); rig.onLand?.(ax, az); } });
    }
    function order() {
        if (rig.sent) { rig.recall(); _playParty('back'); rig.whistle = 30; return; } const able = rig.with(); if (!able.length) { _playEmptyClip(); return; }
        rig.sent = true; rig.post.x = rig.at.x; rig.post.z = rig.at.z; for (const o of able) { o.mode = 'sent'; o.at = false; } _playParty('go'); rig.whistle = 30;
    }

    // --- The men ------------------------------------------------------------------------------------------------------------------------------
    function men(dt) {
        const { t } = rig, able = []; let steps = 0;
        for (const o of rig.men) {
            o.act = null; if (o.mode === 'wait') continue;
            if (o.mode === 'down') {
                o.vy -= 0.13 * dt; o.y = Math.max(0, o.y + o.vy * dt); if (o.y > 0 || o.vy > 0) { o.x += o.px * dt; o.z += o.pz * dt; clearOf(o, MAN.r); } else o.vy = 0; o.goes = false; rig.hold?.(o, 8);
                o.lies -= dt * (Math.hypot(o.x - t.x, o.z - t.z) < MAN.wakes ? 4 : 1); if (Math.random() < 0.03 * dt) emit(PUFF, o.x, F + 14, o.z, { vy: 14, life: 0.9, s0: 2, s1: 3, color: STARS, a: 0.9 }); if (o.lies <= 0) { o.mode = 'with'; o.up = 24; o.y = 0; _playParty('up'); } continue;
            }
            let to, close = 2.5, pace = MAN.march; if (o.mode === 'sent') { const job = rig.task?.(o) ?? null, a = o.i * 0.785 + 0.4; to = job ?? { x: rig.post.x + Math.sin(a) * 26, z: rig.post.z + Math.cos(a) * 26 }; close = job?.near ?? 5; pace = MAN.runs; o.job = job; } else { to = place(t, SLOTS[o.i]); o.job = null; if (rig.shield > 0) pace *= 0.8; }
            const end = to; to = via(o, to); if (to !== end) close = 2.5; const d = Math.hypot(to.x - o.x, to.z - o.z), far = d > (o.goes ? close : close + 3); o.goes = far && o.up <= 0; o.up = Math.max(0, o.up - dt); o.at = to === end && d < close + 9;
            if (o.goes) { const x = o.x, z = o.z; walk(o, to.x, to.z, Math.min(pace, 0.6 + d * 0.16), dt); clearOf(o, MAN.r * 0.7); rig.hold?.(o, 8); const v = Math.hypot(o.x - x, o.z - z) / dt; o.step += 0.15 * v * dt; if (v > 0.25) o.yaw = turnTo(o.yaw, Math.atan2(o.x - x, o.z - z), 0.22 * dt); steps++; } else { const face = o.job?.face ?? (o.mode === 'with' ? { x: t.x + Math.sin(t.heading + rig.cab) * 900, z: t.z + Math.cos(t.heading + rig.cab) * 900 } : to); o.yaw = turnTo(o.yaw, Math.atan2(face.x - o.x, face.z - o.z), 0.14 * dt); if (o.job) o.act = o.job.act; }
            able.push(o);
        }
        apart(able, MAN.r); if (steps && (tap -= dt) <= 0) { tap = 11; _playParty('step'); }
    }
    function drawMan(o, d, dt) {
        const s = o.goes ? Math.sin(o.step * 1.7) : 0, now = performance.now() / 1000, cover = o.mode === 'with' && rig.shield > 0, lies = o.mode === 'down', waits = o.mode === 'wait'; d.root.position.set(o.x, F + o.y + (o.goes ? Math.abs(Math.cos(o.step * 1.7)) * 1.8 : 0), o.z);
        o.tip = near(o.tip ?? 0, lies ? 1 : 0, 0.14, dt); d.root.rotation.set(-1.45 * o.tip, o.yaw, 0, 'YXZ'); if (lies && o.y <= 0) d.root.position.y += 5; d.root.position.y -= cover ? 4 : 0;
        const busy = o.act ? Math.sin(now * (o.act === 'fight' ? 17 : 8) + o.i) : 0; d.legs[0].rotation.x = 0.85 * s - (cover ? 0.5 : 0); d.legs[1].rotation.x = -0.85 * s + (cover ? 0.4 : 0); d.body.rotation.x = o.goes ? 0.12 : o.act === 'pull' ? -0.4 + 0.1 * busy : o.act === 'push' ? 0.45 + 0.06 * busy : 0;
        const up = cover ? -2.9 : o.act === 'pull' || o.act === 'push' ? -1.5 : o.act === 'lift' ? -2.4 + 0.2 * busy : waits ? -2.6 + 0.5 * Math.sin(now * 9 + o.i) : null; d.arms[0].rotation.x = up ?? (o.act === 'fight' ? -1.2 + busy : -0.8 * s); d.arms[1].rotation.x = up ?? (o.act ? -1.2 - busy : lies ? -1.4 : 0.8 * s);
        d.shield.position.set(0, near(d.shield.position.y, cover ? 28 : 6, 0.3, dt), near(d.shield.position.z, cover ? 0 : o.act === 'fight' ? 9 : -6.4, 0.3, dt)); d.shield.rotation.x = near(d.shield.rotation.x, cover ? -Math.PI / 2 : 0, 0.3, dt); d.head.rotation.x = waits ? -0.3 : 0; d.head.rotation.z = lies ? 0.3 * Math.sin(now * 3) : 0;
    }
    function drawChief(dt) { // he walks ahead of the catapult, on the side where nothing is thrown
        const t = rig.t, c = chief, to = via(c, place(t, [-9, 50])); const d = Math.hypot(to.x - c.x, to.z - c.z); if (d > 320) { c.x = to.x; c.z = to.z; } const goes = d > 5; if (goes) { const x = c.x, z = c.z; walk(c, to.x, to.z, Math.min(3.8, 0.5 + d * 0.16), dt); clearOf(c, 10); rig.hold?.(c, 8); c.yaw = turnTo(c.yaw, Math.atan2(c.x - x, c.z - z), 0.2 * dt); c.step += 0.32 * dt * Math.min(1, d / 20 + 0.4); } else c.yaw = turnTo(c.yaw, t.heading + rig.cab, 0.1 * dt);
        rig.whistle = Math.max(0, rig.whistle - dt); const s = goes ? Math.sin(c.step) : 0, k = c.m; k.root.position.set(c.x, F + (goes ? Math.abs(Math.cos(c.step)) * 1.8 : 0), c.z); k.root.rotation.y = c.yaw; k.legs[0].rotation.x = 0.85 * s; k.legs[1].rotation.x = -0.85 * s; k.arms[0].rotation.x = rig.sent ? -1.6 : -0.7 * s; k.arms[1].rotation.x = rig.whistle > 0 ? -2.5 : 0.7 * s;
    }
    function marks(dt) {
        const y = F + 3 + (rig.over?.(rig.at.x, rig.at.z) ?? 0), ready = rig.wound >= 1, color = rig.tint ?? (ready ? AIM : WINDING); ring.visible = fill.visible = dot.visible = !state._playerDown; for (const o of [ring, fill, dot]) { o.position.set(rig.at.x, y, rig.at.z); o.material.color.setHex(color); } ring.material.opacity = ready ? 0.95 : 0.6; fill.scale.setScalar(Math.max(0.01, rig.wound)); fill.material.opacity = ready ? 0 : 0.34; ring.rotation.y += 0.01 * dt;
        banner.visible = rig.sent; if (rig.sent) { banner.position.set(rig.post.x, F, rig.post.z); banner.rotation.y = 0.3 * Math.sin(performance.now() / 400); }
    }
    const me = {
        id: 'squad', name: 'Corporal Button\'s squad', sticks: 'drive', points: POINTS.map(([x, z, r]) => [x, r - RIDE + 4, z, r]).concat([[0, 26, 0, 18]]), velocity: null, rev: 0, materials: [], sightAt: 0,
        mesh() {
            m = catapult(); m.root.position.y = -RIDE; dolls = rig.men.map((_, i) => trooper(i)); chief = { x: 0, z: 0, yaw: 0, step: 0, m: corporal() }; banner = flag(); banner.visible = false;
            const mat = o => new THREE.MeshBasicMaterial({ color: AIM, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide }), make = (a, b, o) => { const g = new THREE.Mesh(new THREE.RingGeometry(a, b, 44).rotateX(-Math.PI / 2), mat(o)); g.renderOrder = 6; g.userData.noHit = true; return g; };
            ring = make(HAND.r - 3, HAND.r, 0.95); fill = make(0, HAND.r - 4, 0.3); dot = make(0, 3.4, 0.95); return m.root;
        },
        board() { rig.men.forEach((o, i) => Object.assign(o, newMan(i))); rig.cab = 0; rig.reach = 170; rig.sent = false; rig.shield = rig.flying = rig.thrown = rig.downs = 0; rig.wound = 1; scene.add(ring, fill, dot, banner, chief.m.root, ...dolls.map(d => d.root)); },
        leave() { scene.remove(ring, fill, dot, banner, chief.m.root, ...dolls.map(d => d.root)); },
        place(position, heading) { rig.t = newRide(position.x, position.z, heading); snap = true; swing = 0; rig.recall(); rig.rouse(); for (const o of rig.men) if (o.mode === 'with') { Object.assign(o, place(rig.t, SLOTS[o.i])); o.yaw = heading; o.y = 0; } Object.assign(chief, place(rig.t, [-9, 50])); chief.yaw = heading; pose(); aim(); },
        aimAt(p) { want = p; },
        fly(dt, input) {
            const t = rig.t; roll(t, GEAR, input, dt, { load: rig.shield > 0 ? 0.45 : 0 });
            if (want) { const dx = want.x - t.x, dz = want.z - t.z; rig.cab = wrap(rig.cab + clamp(wrap(Math.atan2(dx, dz) - t.heading - rig.cab), -HAND.turn * dt, HAND.turn * dt)); rig.reach += clamp(clamp(Math.hypot(dx, dz), HAND.near, HAND.far) - rig.reach, -HAND.out * dt, HAND.out * dt); }
            else { rig.cab = wrap(rig.cab - input.mouseX * 1.3); rig.reach = clamp(rig.reach + input.mouseY * 150, HAND.near, HAND.far); } want = null; aim();
            // Winding it up: with something to throw already in the spoon it is done
            const was = rig.wound, crew = rig.with().filter(o => Math.hypot(o.x - t.x, o.z - t.z) < 90).length; swing = Math.max(0, swing - dt / 26); if (swing <= 0) rig.wound = rig.cargo ? 1 : Math.min(1, rig.wound + dt / winds(crew)); if (was < 1 && rig.wound >= 1) _playParty('ready'); else if (rig.wound < 1 && (creak -= dt) <= 0) { creak = 15; _playParty('creak'); }
            dry -= dt; if (pressed) { if (rig.wound >= 1 && swing <= 0) throws(); else if (dry <= 0) dry = 30; } pressed = false; rig.shield = Math.max(0, rig.shield - dt);
            plane.position.set(t.x, F + RIDE, t.z); men(dt); rig.men.forEach((o, i) => drawMan(o, dolls[i], dt)); drawChief(dt); marks(dt);
            turned += wrap(rig.cab - turned) * (1 - Math.pow(0.6, dt)); m.frame.rotation.y = turned; const thrown = swing > 0 ? Math.min(1, (1 - swing) * 5) : 1 - rig.wound; m.arm.rotation.x = -THROW * thrown + 0.12; m.sugar.visible = !rig.cargo && swing <= 0 && rig.wound > 0.5; if (rig.cargo) { m.arm.localToWorld(_v.set(...BOWL)); rig.cargo.mesh.position.set(_v.x, _v.y + (rig.cargo.sits ?? 0), _v.z); rig.cargo.mesh.rotation.y = t.heading + turned; }
            const v = Math.abs(t.v) / GEAR.speed; me.rev = near(me.rev, v, 0.08, dt); lift += v * dt; sway = near(sway, clamp(-t.rate * t.v, -0.08, 0.08), 0.12, dt); m.root.rotation.z = sway; m.root.position.y = -RIDE + Math.sin(lift * 0.7) * 0.5; m.wheels.forEach(w => { w.rotation.x += t.v / w.r * dt; }); if (v > 0.4 && Math.random() < 0.12 * dt) emit(PUFF, t.x + (Math.random() - 0.5) * 34, F + 3, t.z, { vy: 7, life: 0.7, s0: 2, s1: 7, color: DUST, a: 0.3 });
        },
        contact(solids) {
            const t = rig.t, hard = keepOut(t, POINTS, solids, rig.blocks, F); if (hard > 1.1) addShake(0.08); if (rig.hold?.(t, 24)) t.v *= 0.6;
            const { min, max } = solidWorld().arena.room; t.x = clamp(t.x, min[0] + 34, max[0] - 34); t.z = clamp(t.z, min[2] + 34, max[2] - 34); pose(); me.velocity.set(t.vx, 0, t.vz);
        },
        touch: () => true,
        camera(dt, camera) { // from above and behind, a little round to where it is aimed
            const t = rig.t, k = SEAT[settings.cameraView] ?? 1, a = t.heading + clamp(turned, -2.4, 2.4) * 0.45, s = Math.sin(a), c = Math.cos(a), ahead = EYE.ahead + (rig.reach - 170) * 0.25; _v.set(t.x - s * EYE.back * k, F + EYE.up * k, t.z - c * EYE.back * k); camera.position.lerp(_v, snap ? 1 : 1 - Math.pow(0.91, dt)); snap = false; high = near(high, rig.look, 0.03, dt); camera.lookAt(_w.set(t.x + s * ahead, F + 14 + high, t.z + c * ahead));
        },
        aim(origin, dir) { origin.copy(plane.position); const a = rig.t.heading + rig.cab; dir.set(Math.sin(a), 0, Math.cos(a)); },
        use(action) {
            if (action === 'fire') pressed = true; if (action === 'missile') order();
            if (action === 'flares' && state.flareAmmo > 0) { state.flareAmmo = 0; state.flareReloadTimer = me.ammo.flare.reload; rig.shield = SHIELD.holds; _playParty('shield'); }
            return true;
        },
        ammo: { flare: { max: 1, reload: SHIELD.back } }, names: { flare: 'SHIELDS' },
        keys: [['throttleUp throttleDown', 'Forward / backward'], ['yawLeft yawRight', 'Turn left / right'], ['rollLeft rollRight', 'Move the ring left / right (or the mouse)'], ['pitchUp pitchDown', 'Ring farther / nearer (or the mouse)'], ['fire', 'Catapult: throws at the ring'], ['missile', 'Send the squad to the ring / call it back'], ['flares', 'Shields up']],
        touchHint: ['Stick: march and turn', 'THROW: the catapult · SQUAD: to the ring and back', 'Drag on the right: move the ring'], padHint: ['Left stick: march and turn', 'Trigger: catapult · right stick: move the ring'],
        labels: { shoot: 'THROW', missile: 'SQUAD', flare: 'SHIELDS' },
        sound: { wave: 'triangle', hz: [40, 62], cut: [160, 420], beat: [5, 11], depth: 0.8, gain: [0.0, 0.03] }, debris: [0xd2a468, 0xd23f3a, 0xe2e7ec, 0x3a6fc0, 0xe8b440, 0xe8893a],
    };
    me.velocity = new THREE.Vector3(); _v = new THREE.Vector3(); _w = new THREE.Vector3(); _e = new THREE.Euler(0, 0, 0, 'YXZ'); return me;
}
export const buttonSquad = squad();
