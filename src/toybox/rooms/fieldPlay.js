/**
 * What happens at Grandpa's field, apart from the order it happens in (field.js): earth that is turned, corn that is cut, and
 * the neighbours, who are dealt with without a shot.
 *
 *   createField(scene)   → field
 *     field.soil         the strip: soil.grid (fieldGrid.js); soil.plough(t) turns what is under the plough, soil.furrow(…) one
 *                        piece of furrow anywhere
 *     field.wheat, field.weeds      crops: crop.grid, crop.mow(t) → how many cells fell; crop.rustle(x, z) stirs it there
 *     field.wagon        the grain in it, 0 … 1; field.stuck: who is in the lane (field.freed: who is out of it)
 *     field.rope         rope.between(a, b, strain), rope.hide()
 *     field.step(dt, s)  everything that moves by itself: storks after the plough, those who wait by the patch
 *   spawnMole(field, x, z, i)    lives in the strip and crosses no furrow. Less than MOLE_ROOM cells round him, and he moves out
 *   spawnBoar(field, i)          hides in the wheat. Less than BOAR_ROOM, and he makes for the woods. Before the combine he digs in
 *                                his heels and charges, unless the horn is quicker
 *   createTow()                  a pull at something stuck: it gives, then it holds. Pull while it holds, and the rope slips
 *   warn(at, r, time), stepWarnings(dt), clearWarnings()    a ring that closes where something is about to come down
 */
import { _playCollectGreen, _playFarm, _playKillConfirm } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { camera, scene } from '../../core/scene.js';
import { GLOW, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { rig } from '../../player/vehicles/farm.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { wagon } from './barnModels.js';
import { createGrid } from './fieldGrid.js';
import { CART, CELL, PATCH, STRIP, STUCK, TURNIP, WAGON, WHEAT, WOODS } from './fieldMap.js';
import * as M from './fieldModels.js';
import { near, rnd } from './spaceKit.js';

const F = groundLevel, TAU = Math.PI * 2, EARTH = [0.34, 0.22, 0.13], CHAFF = [0.93, 0.78, 0.4], GOLD = [1, 0.85, 0.4], LEAF = [0.42, 0.62, 0.25], MUD = [0.36, 0.26, 0.17];
export const MOLE_ROOM = 170, BOAR_ROOM = 150, PLOUGH_AT = -44, HEADER = Object.freeze({ at: 54, half: 47, reach: 12 }), WEEDS = Object.freeze({ in: 84, out: 226 });
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from)));
const puff = (x, y, z, n, v, color, more = {}) => { for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-8, 8), y + rnd(0, 6), z + rnd(-8, 8), { vx: rnd(-v, v), vy: rnd(8, v), vz: rnd(-v, v), life: rnd(0.6, 1.2), s0: 3, s1: 12, color, a: 0.55, drag: 1, ...more }); };
export { puff };

// --- Things drawn by the thousand ----------------------------------------------------------------------------------------------------
function many(geo, n, look) {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, metalness: 0, ...look }), n);
    m.frustumCulled = false; m.receiveShadow = true; m.userData.noHit = true; return m;
}
/** Send only instance i to the graphics card. */
const touched = (mesh, i) => { const a = mesh.instanceMatrix; a.addUpdateRange(i * 16, 16); a.needsUpdate = true; };
const sway = { value: 0 };

function createSoil() {
    const grid = createGrid(STRIP, CELL), MOST = 3200, slabs = many(M.furrowGeo(), MOST, { color: 0xffffff }), stubble = many(M.stubbleGeo(), grid.total, { color: 0xffffff }), last = { x: 1e9, z: 1e9 }; let next = 0;
    slabs.count = 0; stubble.material.onBeforeCompile = M.evenLit; for (let i = 0; i < grid.total; i++) { stubble.setMatrixAt(i, _m.compose(_v.set(grid.x(i) + rnd(-3, 3), F, grid.z(i) + rnd(-3, 3)), _q.setFromAxisAngle(UP, rnd(0, TAU)), _s.setScalar(rnd(0.8, 1.25)))); stubble.setColorAt(i, _c.setHSL(0.125, 0.52, rnd(0.4, 0.52))); }
    for (let i = 0; i < MOST; i++) slabs.setColorAt(i, _c.setHSL(0.065, rnd(0.36, 0.44), rnd(0.17, 0.225)));
    scene.add(slabs, stubble);
    const soil = {
        grid, last,
        furrow(x, z, yaw) {
            if (Math.hypot(x - last.x, z - last.z) < 9) return; last.x = x; last.z = z; const i = next++ % MOST; slabs.count = Math.min(MOST, next);
            slabs.setMatrixAt(i, _m.compose(_v.set(x, F + 0.3 + (i % 7) * 0.09, z), _q.setFromAxisAngle(UP, yaw), _s.set(1, 1, 1))); touched(slabs, i);
        },
        /** The plough goes over it → cells newly turned. */
        plough(t, dt) {
            const p = rig.spot(PLOUGH_AT, _w), x = p.x, z = p.z, here = grid.at(x, z); if (here < 0 || Math.abs(t.v) < 0.15) return 0;
            const fresh = grid.mark(x, z, t.heading, M.SHARE + 3, 11, i => { stubble.setMatrixAt(i, _m.makeScale(0, 0, 0)); touched(stubble, i); });
            soil.furrow(x, z, t.heading); if (Math.random() < 0.7 * dt) puff(x + rnd(-24, 24), F + 2, z + rnd(-24, 24), 1, 14, EARTH, { s1: 8, g: 40 }); return fresh;
        },
    };
    return soil;
}
function createCrop(plot, { geo, within = null, tint, cut, chaff }) {
    const grid = createGrid(plot, CELL, within), N = grid.nx * grid.nz, mesh = many(geo, N, { emissive: tint[3] }), pose = [], stirred = new Map(); mesh.material.onBeforeCompile = M.swaying(sway); let shaken = 0;
    const put = (i, tall, lean = 0) => { const o = pose[i]; mesh.setMatrixAt(i, _m.compose(_v.set(o.x, F, o.z), _q.setFromEuler(_e.set(lean, o.a, lean * 0.6)), tall ? _s.set(o.s, o.s * tall, o.s) : _s.set(0, 0, 0))); };
    for (let i = 0; i < N; i++) { const there = grid.state[i] === 0; pose.push({ x: grid.x(i) + rnd(-3, 3), z: grid.z(i) + rnd(-3, 3), a: rnd(0, TAU), s: rnd(0.9, 1.2) }); put(i, there ? 1 : 0); mesh.setColorAt(i, _c.setHSL(tint[0] + rnd(-0.012, 0.012), tint[1], tint[2] + rnd(-0.06, 0.06))); }
    scene.add(mesh);
    return {
        grid, mesh,
        mow(t) {
            const p = rig.spot(HEADER.at, _w), x = p.x, z = p.z; let last = -1;
            const fresh = grid.mark(x, z, t.heading, HEADER.half, HEADER.reach, i => { put(i, 0.17); mesh.setColorAt(i, _c.setHex(cut)); mesh.instanceColor.needsUpdate = true; touched(mesh, i); stirred.delete(i); last = i; });
            if (last >= 0) for (let k = 0; k < 2; k++) emit(SPARK, grid.x(last) + rnd(-10, 10), F + 12, grid.z(last) + rnd(-10, 10), { vx: rnd(-26, 26), vy: rnd(20, 60), vz: rnd(-26, 26), g: 80, drag: 1, life: 0.9, s0: 2.2, color: chaff }); return fresh;
        },
        rustle(x, z, r = 24) { const i0 = grid.at(x, z); if (i0 < 0) return; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const i = grid.at(x + a * CELL, z + b * CELL); if (grid.open(i) && Math.hypot(grid.x(i) - x, grid.z(i) - z) < r) stirred.set(i, 1); } },
        step(dt) { shaken += dt; for (const [i, k] of stirred) { const left = k - 0.03 * dt; if (left <= 0) { stirred.delete(i); put(i, 1); } else { stirred.set(i, left); put(i, 1 - 0.3 * left, Math.sin(shaken * 0.6 + i) * 0.4 * left); } touched(mesh, i); } },
    };
}
function createRope() {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1, 8).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.9 })); mesh.visible = false; mesh.castShadow = true; mesh.userData.noHit = true; scene.add(mesh);
    return { between(a, b, strain = 0) { mesh.visible = true; mesh.position.copy(a); _v.subVectors(b, a); const l = _v.length() || 1; mesh.scale.set(1, l, 1); mesh.quaternion.setFromUnitVectors(UP, _v.divideScalar(l)); mesh.material.color.setRGB(0.85, 0.72 - 0.6 * strain, 0.45 - 0.4 * strain); mesh.material.emissive.setRGB(0.5 * strain, 0, 0); }, hide() { mesh.visible = false; } };
}

// --- The field --------------------------------------------------------------------------------------------------------------------------
export function createField() {
    const soil = createSoil(), wheat = createCrop(WHEAT, { geo: M.wheatGeo(), tint: [0.112, 0.62, 0.43, 0x1c1404], cut: 0xb8934a, chaff: CHAFF });
    const weeds = createCrop(PATCH, { geo: M.weedGeo(), tint: [0.25, 0.42, 0.3, 0x0a1004], cut: 0x6f7c40, chaff: LEAF, within: (x, z) => { const d = Math.hypot(x - TURNIP[0], z - TURNIP[1]); return d > WEEDS.in && d < WEEDS.out; } });
    const wagons = [[WAGON, Math.PI / 2], [CART, 0]].map(([o, yaw]) => { const m = wagon(); m.root.scale.setScalar(0.72); m.root.position.set(o.x, F, o.z); m.root.rotation.y = yaw; m.grain(0); scene.add(m.root); return m; }); let grain = 0;
    const stuck = STUCK.map(o => { const m = M[o.who](); m.root.position.set(o.x, F - 9, o.z); m.root.rotation.y = 2.6; scene.add(m.root); return { ...o, ...m, x: o.x, z: o.z, x0: o.x, z0: o.z, yaw: 2.6, free: false, there: false, hop: rnd(0, 9), glad: 0, slot: null }; });
    const storks = [0, 1, 2].map(i => { const m = M.stork(); m.root.position.set(-500 + i * 70, F, -120 + i * 60); scene.add(m.root); return { ...m, to: m.root.position.clone(), up: 0, calm: rnd(60, 200), seed: i * 2 }; });
    let t = 0;
    /** One of those who are out: a step towards (x, z) → is he there? */
    const walk = (o, x, z, pace, dt) => {
        const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), v = Math.min(d, pace * dt); if (d > 1) { o.x += dx / d * v; o.z += dz / d * v; o.yaw = turn(o.yaw, Math.atan2(dx, dz), 0.14 * dt); }
        o.hop += v * 0.2; o.legs?.forEach((l, i) => { l.rotation.x = d > 2 ? Math.sin(o.hop + (i % 3 ? Math.PI : 0)) * 0.6 : 0; }); o.wheels?.forEach(w => { w.rotation.x += v / w.r; });
        o.root.position.set(o.x, F + (d > 2 ? Math.abs(Math.sin(o.hop)) * 2.4 : 0) + Math.max(0, Math.sin(o.glad * 0.3)) * 7 * Math.min(1, o.glad / 20), o.z); o.root.rotation.y = o.yaw; return d < 3;
    };
    return {
        soil, wheat, weeds, stuck, walk, rope: createRope(), ropes: STUCK.map(createRope), cart: wagons[1],
        get wagon() { return grain; }, set wagon(k) { grain = Math.min(1, k); wagons[0].grain(grain); },
        get freed() { return stuck.filter(o => o.free); },
        release(o) { o.free = true; o.glad = 90; _playCollectGreen(); heal(10); sparkle(_v.set(o.x, F + 50, o.z), GOLD, 18); },
        step(dt) {
            t += dt; sway.value = t * 0.03; wheat.step(dt); weeds.step(dt);
            for (const o of stuck) {
                o.glad = Math.max(0, o.glad - dt);
                if (!o.free) { o.root.position.set(o.x, F - 9 + Math.sin(t * 0.05 + o.hop) * 0.8, o.z); o.root.rotation.set(0.05, o.yaw, Math.sin(t * 0.09 + o.hop) * 0.05); if (Math.random() < 0.02 * dt) puff(o.x, F, o.z, 1, 12, MUD); continue; }
                o.root.rotation.x = o.root.rotation.z = 0; if (o.slot) continue;
                if (walk(o, ...o.to, 1.5, dt) && !o.there) o.there = true; if (o.there) o.yaw = turn(o.yaw, Math.atan2(rig.t.x - o.x, rig.t.z - o.z), 0.05 * dt);
            }
            for (const [i, k] of storks.entries()) { // they come for what the plough turns up
                const g = k.root.position, d = Math.hypot(k.to.x - g.x, k.to.z - g.z), far = Math.hypot(g.x - soil.last.x, g.z - soil.last.z); k.calm -= dt;
                if (rig.id && Math.hypot(rig.t.x - g.x, rig.t.z - g.z) < 74 && k.up < 0.1) { const a = Math.atan2(g.x - rig.t.x, g.z - rig.t.z) + rnd(-0.6, 0.6); k.to.set(g.x + Math.sin(a) * 170, F, g.z + Math.cos(a) * 170); k.calm = 120; }
                else if (k.calm < 0) { k.calm = rnd(90, 240); if (soil.last.x < 1e8 && far > 190) k.to.set(soil.last.x + rnd(-40, 40), F, soil.last.z + rnd(-40, 40)); else k.to.set(g.x + rnd(-40, 40), F, g.z + rnd(-40, 40)); }
                const fly = d > 90 || (k.up > 0.05 && d > 24); k.up = near(k.up, fly ? 1 : 0, 0.02 * dt); const v = Math.min(d, (0.3 + 1.9 * k.up) * dt);
                if (d > 2) { g.x += (k.to.x - g.x) / d * v; g.z += (k.to.z - g.z) / d * v; k.root.rotation.y = turn(k.root.rotation.y, Math.atan2(k.to.x - g.x, k.to.z - g.z), 0.08 * dt); }
                g.y = F + 74 * k.up * k.up; k.root.visible = g.distanceToSquared(camera.position) > 8100; // never in the player's face
                k.wings.forEach((w, s) => { w.rotation.z = (s ? 1 : -1) * (k.up > 0.05 ? 0.2 + 0.7 * Math.sin(t * 0.22 + i) : -1.25); w.rotation.y = (s ? 1 : -1) * (k.up > 0.05 ? 0 : 1.2); }); k.root.rotation.x = d < 2 && k.up < 0.05 ? Math.max(0, Math.sin(t * 0.05 + k.seed)) * 0.5 : 0;
            }
        },
    };
}

// --- Moles ----------------------------------------------------------------------------------------------------------------------------------
let mounds = null, heaps = 0; const HEAPS = 150;
function heap(x, z, s) { if (!mounds) { mounds = many(M.moundGeo(), HEAPS, { color: 0x5a3a24 }); mounds.castShadow = true; mounds.count = 0; scene.add(mounds); } const i = heaps++ % HEAPS; mounds.count = Math.min(HEAPS, heaps); mounds.setMatrixAt(i, _m.compose(_v.set(x, F - 0.5, z), _q.setFromAxisAngle(UP, rnd(0, TAU)), _s.setScalar(s))); touched(mounds, i); }
export function spawnMole(field, x, z, i) {
    const m = M.mole(i), g = m.root.position, { grid } = field.soil; let way = rnd(0, TAU), mode = 'dig', clock = rnd(120, 220), up = 0, laid = 0, room = Infinity, check = i * 5, deaf = 0, t = 0; g.set(x, F - 40, z); scene.add(m.root); for (let k = 0; k < 4; k++) heap(x + rnd(-26, 26), z + rnd(-26, 26), rnd(9, 14));
    const me = {
        at: g, get x() { return g.x; }, get z() { return g.z; }, get out() { return mode === 'leave' || mode === 'gone'; }, get gone() { return mode === 'gone'; }, get mode() { return mode; }, get room() { return room; },
        /** The horn: he holds his ears for a moment. He gets used to it. */
        startle() { if (me.out || deaf > 0) return; mode = 'ears'; clock = 170; deaf = 420; _playFarm('squeak'); },
        catch() { if (me.out) return; mode = 'leave'; clock = 0; m.bag.visible = true; _playKillConfirm(); _playFarm('pop'); heal(8); puff(g.x, F, g.z, 10, 40, EARTH); sparkle(_v.set(g.x, F + 40, g.z), GOLD, 16); },
        step(dt) {
            if (mode === 'gone') return; t += dt; deaf -= dt; clock -= dt; const dx = g.x - rig.t.x, dz = g.z - rig.t.z, d = Math.hypot(dx, dz) || 1;
            if (mode === 'leave') { // with his suitcase, over the fields and away
                up = 1; if (clock > -50) { g.y = F + Math.abs(Math.sin(t * 0.25)) * 14; m.root.rotation.y += 0.12 * dt; return; }
                const a = Math.atan2(-900 - g.x, 60); m.root.rotation.y = turn(m.root.rotation.y, a, 0.2 * dt); g.x += Math.sin(a) * 1.9 * dt; g.z += Math.cos(a) * 1.9 * dt; g.y = F + Math.abs(Math.sin(t * 0.3)) * 7; if (g.x < -885) { mode = 'gone'; scene.remove(m.root); } return;
            }
            if (mode === 'dig') {
                if (d < 150) way = turn(way, Math.atan2(dx, dz), 0.05 * dt); const v = d < 150 ? 0.85 : 0.5, nx = g.x + Math.sin(way) * v * dt, nz = g.z + Math.cos(way) * v * dt;
                if (grid.open(grid.at(nx + Math.sin(way) * 8, nz + Math.cos(way) * 8))) { g.x = nx; g.z = nz; if ((laid += v * dt) > 15) { laid = 0; heap(g.x, g.z, rnd(6, 9)); puff(g.x, F, g.z, 1, 12, EARTH); } } else way = wrap(way + rnd(1.6, 3.6)); // a furrow: too loose to dig through
                if (clock <= 0 && d > 90) { mode = 'peek'; clock = 130; heap(g.x, g.z, 15); puff(g.x, F, g.z, 6, 30, EARTH); }
            } else if (clock <= 0) { mode = 'dig'; clock = rnd(200, 340); way = rnd(0, TAU); }
            up = near(up, mode === 'dig' ? 0 : 1, 0.08 * dt); g.y = F - 40 + 38 * up; if (mode !== 'dig') m.root.rotation.y = turn(m.root.rotation.y, Math.atan2(-dx, -dz), 0.12 * dt);
            m.paws.forEach((p, s) => { const k = s ? 1 : -1; p.rotation.x = mode === 'ears' ? -2.2 : -0.5 - Math.max(0, Math.sin(t * 0.22 + s * 2)) * (mode === 'peek' ? 1.4 : 0); p.rotation.z = mode === 'ears' ? k * -0.5 : 0; });
            if ((check -= dt) > 0) return; check = 14; let here = grid.at(g.x, g.z);
            if (!grid.open(here)) { here = grid.nearest(g.x, g.z); if (here < 0 || Math.hypot(grid.x(here) - g.x, grid.z(here) - g.z) > 90) { room = 0; me.catch(); return; } g.x = grid.x(here); g.z = grid.z(here); } // ploughed over his head: he moves up a little
            room = grid.region(here, MOLE_ROOM + 1); if (room <= MOLE_ROOM) me.catch();
        },
        end() { scene.remove(m.root); },
    };
    return me;
}

// --- Boars ------------------------------------------------------------------------------------------------------------------------------------
export function spawnBoar(field, i) {
    const { grid } = field.wheat, spots = [[330, -190], [610, -60], [400, 110]], [x0, z0] = spots[i], m = M.boar(), young = [0, 1].map(() => ({ ...M.piglet(), x: x0, z: z0 })), g = m.root.position; let way = rnd(0, TAU), mode = 'hide', clock = 0, rest = 200, t = i * 40, check = i * 7, room = Infinity, hit = false; g.set(x0, F, z0); scene.add(m.root, ...young.map(y => y.root));
    const run = (o, v, k) => o.legs.forEach((l, n) => { l.rotation.x = v > 0.05 ? Math.sin(t * (0.2 + v * 0.16) + n * 2 + k) * 0.8 : 0; });
    const go = (a, v, dt) => { way = turn(way, a, 0.09 * dt); g.x += Math.sin(way) * v * dt; g.z += Math.cos(way) * v * dt; };
    const bolt = () => { if (me.out) return; mode = 'leave'; clock = 0; _playFarm('snort'); _playKillConfirm(); heal(8); sparkle(_v.set(g.x, F + 50, g.z), GOLD, 16); };
    const wood = WOODS.slice(1), me = {
        at: g, get x() { return g.x; }, get z() { return g.z; }, get out() { return mode === 'leave' || mode === 'gone'; }, get gone() { return mode === 'gone'; }, get mode() { return mode; }, get room() { return room; }, bolt,
        /** The horn turns a boar who is about to charge, and gives him something to think about. */
        startle(d) { if (me.out || d > 260) return; if (mode === 'snort' || mode === 'charge') { mode = 'flee'; clock = 110; rest = 520; _playFarm('squeak'); puff(g.x, F + 10, g.z, 6, 30, CHAFF); banner('That did it!', 'He would rather not after all'); } else if (mode === 'hide') { mode = 'flee'; clock = 60; } },
        step(dt) {
            if (mode === 'gone') return; t += dt; clock -= dt; rest -= dt; const dx = g.x - rig.t.x, dz = g.z - rig.t.z, d = Math.hypot(dx, dz) || 1, off = Math.abs(wrap(Math.atan2(dx, dz) - rig.t.heading)); let v = 0;
            if (mode === 'leave') { const [wx, wz] = wood.reduce((a, b) => (Math.hypot(a[0] - g.x, a[1] - g.z) < Math.hypot(b[0] - g.x, b[1] - g.z) ? a : b)); v = 2.7; go(Math.atan2(wx - g.x, wz - g.z), v, dt); if (g.x > 885) { mode = 'gone'; scene.remove(m.root, ...young.map(y => y.root)); return; } }
            else if (mode === 'snort') { way = turn(way, Math.atan2(-dx, -dz), 0.12 * dt); if (Math.random() < 0.4 * dt) puff(g.x + Math.sin(way) * 34, F + 14, g.z + Math.cos(way) * 34, 1, 16, [0.95, 0.95, 0.95]); m.root.rotation.x = 0.12 * Math.sin(t * 0.5); if (clock <= 0) { mode = 'charge'; clock = 80; hit = false; } }
            else if (mode === 'charge') { v = 2.5; go(clock > 45 ? Math.atan2(-dx, -dz) : way, v, dt); if (d < 60 && !hit) { hit = true; rig.shove(-dx / d * 3.4, -dz / d * 3.4, 80); _playFarm('snap'); puff((g.x + rig.t.x) / 2, F + 20, (g.z + rig.t.z) / 2, 8, 50, CHAFF); clock = 0; } if (clock <= 0) { mode = 'flee'; clock = 90; rest = 420; } }
            else { // in the wheat, away from the noise
                const home = grid.open(grid.at(g.x, g.z)); v = mode === 'flee' || d < 170 ? 1.25 : 0.42; if (mode === 'flee' && clock <= 0) mode = 'hide';
                if (!home) { const k = grid.nearest(g.x, g.z); if (k < 0) { bolt(); return; } v = 1.6; go(Math.atan2(grid.x(k) - g.x, grid.z(k) - g.z), v, dt); }
                else { let a = d < 230 ? Math.atan2(dx, dz) : way + Math.sin(t * 0.02) * 0.05; for (let k = 0; k < 7 && !grid.open(grid.at(g.x + Math.sin(a) * 26, g.z + Math.cos(a) * 26)); k++) a += (k % 2 ? 1 : -1) * 0.5 * (k + 1); go(a, v, dt); }
                if (mode === 'hide' && rest <= 0 && rig.id === 'combine' && d < 210 && off < 0.7 && !field.calm) { mode = 'snort'; clock = 62; _playFarm('snort'); }
                if ((check -= dt) <= 0 && home) { check = 16; room = grid.region(grid.at(g.x, g.z), BOAR_ROOM + 1); if (room <= BOAR_ROOM) { bolt(); return; } }
            }
            if (mode !== 'snort') m.root.rotation.x = 0; m.root.rotation.y = way; g.y = F + Math.abs(Math.sin(t * 0.2)) * v * 1.6; run(m, v, 0); field.wheat.rustle(g.x, g.z);
            young.forEach((y, k) => { const tx = g.x - Math.sin(way + (k - 0.5) * 0.5) * (36 + k * 17), tz = g.z - Math.cos(way + (k - 0.5) * 0.5) * (36 + k * 17), ex = tx - y.x, ez = tz - y.z, e = Math.hypot(ex, ez), w = Math.min(e, 3 * dt) * (e > 3 ? 1 : 0); if (w) { y.x += ex / e * w; y.z += ez / e * w; y.root.rotation.y = Math.atan2(ex, ez); } y.root.position.set(y.x, F + Math.abs(Math.sin(t * 0.33 + k)) * Math.min(4, w * 3), y.z); run(y, w, k * 2); });
        },
        end() { scene.remove(m.root, ...young.map(y => y.root)); },
    };
    return me;
}

// --- Pulling ------------------------------------------------------------------------------------------------------------------------------------
export const ROPE = 96, GIVES = 150, HOLDS = 78;
/**
 * One pull: step(dt, pulling, taut) → 1 while what hangs on the rope comes along, 0 while it does not, −1 in the step in which
 * the rope slips off. `holds`: it digs in just now, so ease off; `strain` 0 … 1: how long the rope will stand it.
 */
export function createTow() {
    let clock = GIVES * 0.7; const me = {
        holds: false, strain: 0,
        step(dt, pulling) {
            if (!pulling && !me.holds) { me.strain = Math.max(0, me.strain - dt / 50); return 0; }
            if ((clock -= dt) <= 0) { me.holds = !me.holds; clock = me.holds ? HOLDS : GIVES; _playFarm(me.holds ? 'creak' : 'slurp'); }
            me.strain = me.holds && pulling ? me.strain + dt / 62 : Math.max(0, me.strain - dt / 50);
            if (me.strain >= 1) { me.strain = 0; me.holds = false; clock = GIVES; _playFarm('snap'); return -1; }
            return pulling && !me.holds ? 1 : 0;
        },
    };
    return me;
}
/** The rope holds the tractor back: no farther than `long` from (x, z) → is it taut? */
export function leash(x, z, long) {
    const t = rig.t, h = rig.spot(-36, _w), dx = h.x - x, dz = h.z - z, d = Math.hypot(dx, dz); if (d < long) return false;
    const k = d - long; t.x -= dx / d * k; t.z -= dz / d * k; return true;
}
export const wheelspin = dt => { if (Math.random() < 0.8 * dt) { rig.spot(-12, _w); puff(_w.x + rnd(-18, 18), F + 2, _w.z + rnd(-18, 18), 1, 40, MUD, { g: 60 }); } };

// --- Warnings ------------------------------------------------------------------------------------------------------------------------------------
const rings = [];
export function warn(at, r, time, color = 0xff5a3a) {
    const make = (a, b, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, depthTest: false })); m.position.set(at.x, F + 2, at.z); m.scale.setScalar(r); m.renderOrder = 5; scene.add(m); return m; };
    rings.push({ out: make(0.92, 1, 0.95), fill: make(0, 1, 0.3), t: 0, time, r });
}
export function stepWarnings(dt) { for (let i = rings.length - 1; i >= 0; i--) { const o = rings[i]; o.t += dt; o.fill.scale.setScalar(Math.max(0.01, o.r * Math.min(1, o.t / o.time))); if (o.t >= o.time) { scene.remove(o.out, o.fill); rings.splice(i, 1); } } }
export function clearWarnings() { for (const o of rings.splice(0)) scene.remove(o.out, o.fill); }
export const glint = (x, y, z) => emit(GLOW, x, y, z, { life: 0.3, s0: 6, s1: 2, color: GOLD, glow: 1 });
