/**
 * What happens at the dig behind the shed, apart from the order it happens in (fossil.js) and the Gypsosaur (fossilSaur.js).
 *
 *   createSite()        → site
 *     earth, water      sim/snow.js and sim/water.js; two meshes follow them, drawn anew only where something has changed
 *     dug(x, z)         how much lower (or, below 0, higher) the earth lies there than on the first day
 *     slabs             the eight pieces of plaster (makeSlab): water at its foot makes one soft
 *     next()            the first place along the string where the ditch is not deep enough yet: { x, z, s }, or null
 *     lions             the three in their funnels (makeLion): out once his funnel is filled
 *     bones             what they leave: { k, x, z, there: is it to be had? }
 *     saur              the model in the plaster; who moves it is fossilSaur.js, from the first minute on
 *     block             where the plaster stands in Hela's way
 *     digs              where she has dug: [{ x, z }]
 *     arm()             a stage begins: Hela's strings are the site's again
 *     free()            the plaster is gone: there is ground again where it stood
 *     hits              how often she was caught
 *     step(dt)          everything that moves by itself
 *   dust(x, y, z, n, v)             earth in the air
 */
import { _playDig } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { PUFF, emit, sparkle } from '../../effects/particles.js';
import { rig } from '../../player/vehicles/excavator.js';
import { canvasTexture, noise, speckle, stream } from '../../world/roomKit.js';
import { heapMesh } from './heapMesh.js';
import { BASE, BASIN, BLOCK, LAND, LEVEL, LINE, MOAT, PIT, PITS, SLABS, newEarth, newWater, onLine } from './fossilMap.js';
import * as M from './fossilModels.js';
import { lob, stepLobs, warn } from './lobs.js';
import { clod } from '../models.js';
import { clamp01, rnd } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.85, 0.4], EARTH = [0.45, 0.31, 0.18], _v = new THREE.Vector3(), _w = new THREE.Vector3();
/** Plaster: how deep the water has to stand at its foot, how long until it is soft, how many scrapes it takes, soft and hard. */
export const PLASTER = Object.freeze({ deep: 1.2, soaks: 230, soft: 1, hard: 3 });
/** An ant lion: how high his funnel has to be filled (in its middle, `r` wide), how strongly the sand runs, where he gets her, how he throws. */
export const LION = Object.freeze({ filled: BASE - 8, r: 36, runs: 0.95, bites: 34, sees: 300, every: 190, winds: 46, flies: 48, hit: 32, digs: 2600 });
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from)));
export const dust = (x, y, z, n, v, more = {}) => { for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-9, 9), y + rnd(0, 8), z + rnd(-9, 9), { vx: rnd(-v, v), vy: rnd(8, v * 1.3), vz: rnd(-v, v), life: rnd(0.6, 1.1), s0: 3, s1: 10, color: EARTH, a: 0.75, drag: 1, g: 60, ...more }); };
export const crumble = (x, y, z, n, v) => dust(x, y, z, n, v, { color: [0.94, 0.92, 0.86], s1: 15 });

// --- The ground as one sees it -------------------------------------------------------------------------------------------------------------------------
/** How green it is there on the first day: not in the funnels, not where the kit was unpacked. */
const soft = (a, b, v) => clamp01((v - a) / (b - a));
function turf(x, z) { let k = soft(0.36, 0.56, noise(x / 95 + 7, z / 95 + 3)) * 0.55 + 0.5; for (const p of PITS) k *= soft(PIT.r + 6, PIT.r + 74, Math.hypot(x - p.x, z - p.z)); k *= soft(MOAT.out + 4, MOAT.out + 70, Math.hypot(x - BLOCK.x, z - BLOCK.z)) * soft(BASIN.r, BASIN.r + 40, Math.hypot(x - BASIN.x, z - BASIN.z)); const s = (x - BASIN.x) * LINE.dx + (z - BASIN.z) * LINE.dz, o = Math.abs((z - BASIN.z) * LINE.dx - (x - BASIN.x) * LINE.dz); if (s > 0 && s < LINE.long) k *= soft(20, 52, o); return Math.min(1, k); }
function earthMesh(earth, first) {
    const map = canvasTexture(256, 256, (c, w, q) => { const r = stream(6); c.fillStyle = '#e6e2da'; c.fillRect(0, 0, w, q); speckle(c, w, q, r, 3000, ['rgba(120,100,70,0.2)', 'rgba(255,255,255,0.45)', 'rgba(90,70,46,0.14)', 'rgba(230,214,180,0.5)'], 0.5, 1.7); speckle(c, w, q, r, 26, ['rgba(130,116,100,0.4)', 'rgba(250,246,236,0.7)'], 1.6, 3); }, [1, 1]), green = new Float32Array(earth.h.length), mottle = new Float32Array(earth.h.length); for (let i = 0; i < green.length; i++) { const x = earth.x(i), z = earth.z(i); green[i] = turf(x, z); mottle[i] = 0.88 + 0.24 * noise(x / 40 + 60, z / 40 + 60); }
    const drawn = heapMesh(earth, { base: BASE, map, look: { roughness: 0.96 }, color(i, y, hollow, out) {
        const d = first[i] - earth.h[i], fresh = clamp01((Math.abs(d) - 1.2) / 3), g = green[i] * (1 - fresh), low = clamp01(d / 34), q = mottle[i] * (1 - 0.2 * Math.max(0, hollow) + 0.12 * Math.max(0, -hollow)), s = 1 - fresh;
        // Sand, turf, and the brown that comes up from under them: the deeper the darker
        const r = s * (0.86 * (1 - g) + 0.4 * g) + fresh * (0.56 - 0.24 * low), e = s * (0.7 * (1 - g) + 0.56 * g) + fresh * (0.38 - 0.17 * low), b = s * (0.46 * (1 - g) + 0.2 * g) + fresh * (0.22 - 0.1 * low); out[0] = r * q; out[1] = e * q; out[2] = b * q;
    } });
    return { ...drawn, green };
}
/** Tufts of grass; one that has been dug up or buried is gone. */
function tufts(earth, first, green) {
    const r = stream(17), blade = []; for (let k = 0; k < 6; k++) { const a = k * 1.05, l = 7 + (k % 3) * 2.6, x = Math.sin(a), z = Math.cos(a); blade.push(x * 1.4 - z * 0.9, 0, z * 1.4 + x * 0.9, x * 1.4 + z * 0.9, 0, z * 1.4 - x * 0.9, x * (4 + k % 2 * 2), l, z * (4 + k % 2 * 2)); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3)); geo.computeVertexNormals(); const at = []; for (let k = 0; k < 9000 && at.length < 1500; k++) { const x = r(-LAND.x + 8, LAND.x - 8), z = r(-LAND.z + 8, LAND.z - 8), i = earth.at(x, z); if (i >= 0 && !earth.shut[i] && green[i] > r(0.35, 0.9)) at.push({ x, z, i, yaw: r(0, 6), s: r(0.7, 1.35), on: true }); }
    at.sort((a, b) => a.i - b.i); const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }), at.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), c = new THREE.Color(); mesh.receiveShadow = true; mesh.userData.noHit = true; mesh.frustumCulled = false;
    const set = (o, k) => mesh.setMatrixAt(k, m.compose(_v.set(o.x, F - BASE + earth.height(o.x, o.z) - 0.6, o.z), q.setFromAxisAngle(up, o.yaw), s.setScalar(o.on ? o.s : 0))); at.forEach((o, k) => { set(o, k); mesh.setColorAt(k, c.setHSL(0.24 + r(-0.03, 0.03), 0.5, r(0.26, 0.4))); }); scene.add(mesh);
    return (b0, b1) => { const lo = b0 * earth.nx, hi = (b1 + 1) * earth.nx; let any = false; for (let k = 0; k < at.length; k++) { const o = at[k]; if (!o.on || o.i < lo || o.i >= hi || Math.abs(first[o.i] - earth.h[o.i]) < 2) continue; o.on = false; set(o, k); any = true; } if (any) mesh.instanceMatrix.needsUpdate = true; };
}
/** The water: a sheet over the same cells, clear where there is none. */
export function waterMesh(earth, water) {
    const { nx, nz, h } = earth, { w, box } = water, n = nx * nz, pos = new Float32Array(n * 3), col = new Float32Array(n * 4), nor = new Float32Array(n * 3), ix = []; for (let i = 0; i < n; i++) { pos[i * 3] = earth.x(i); pos[i * 3 + 2] = earth.z(i); pos[i * 3 + 1] = -4; nor[i * 3 + 1] = 1; } for (let b = 0; b < nz - 1; b++) for (let a = 0; a < nx - 1; a++) { const i = b * nx + a; ix.push(i, i + nx, i + 1, i + 1, i + nx, i + nx + 1); }
    const geo = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3), C = new THREE.BufferAttribute(col, 4), N = new THREE.BufferAttribute(nor, 3); for (const a of [P, C, N]) a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', P); geo.setAttribute('normal', N); geo.setAttribute('color', C); geo.setIndex(ix);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.12, metalness: 0.1, emissive: 0x0a2a34 })); mesh.position.y = F - BASE; mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.userData.noHit = true; scene.add(mesh); let t = 0;
    const top = i => h[i] + w[i];
    return dt => {
        t += dt; const b0 = Math.max(1, box.b0 - 2), b1 = Math.min(nz - 2, box.b1 + 2), a0 = Math.max(1, box.a0 - 2), a1 = Math.min(nx - 2, box.a1 + 2); if (b1 < b0) return;
        for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
            const i = b * nx + a, q = i * 4; let y = top(i), deep = w[i]; if (deep < 0.5) { let sum = 0, k = 0; for (const j of [i - 1, i + 1, i - nx, i + nx]) if (w[j] >= 0.5) { sum += top(j); k++; } if (k) y = sum / k; deep = 0; } // (at the edge it runs level into the bank)
            pos[i * 3 + 1] = y + Math.sin(t * 0.09 + a * 0.7 + b * 0.5) * 0.35; const d = clamp01(deep / 10); col[q] = 0.36 - 0.2 * d; col[q + 1] = 0.66 - 0.2 * d; col[q + 2] = 0.78 - 0.14 * d; col[q + 3] = deep ? 0.5 + 0.38 * d : 0;
            nor[i * 3] = Math.sin(t * 0.07 + a * 0.9 + b * 0.3) * 0.12; nor[i * 3 + 2] = Math.cos(t * 0.06 + b * 0.8) * 0.12;
        }
        for (const [a, k] of [[P, 3], [N, 3], [C, 4]]) { a.addUpdateRange(b0 * nx * k, (b1 - b0 + 1) * nx * k); a.needsUpdate = true; }
    };
}

// --- The plaster --------------------------------------------------------------------------------------------------------------------------------------------
function makeSlab(site, i) {
    const a = SLABS[i], m = M.slab(i, a), s = Math.sin(a), c = Math.cos(a), dry = new THREE.Color(0xffffff), wet = new THREE.Color(0xa09078); m.root.position.set(BLOCK.x, F, BLOCK.z); m.root.rotation.y = a; scene.add(m.root); const mat = m.mesh.material = m.mesh.material.clone(); let shake = 0, shown = -1, scan = i * 3;
    const me = {
        m, i, a, on: true, wet: 0, left: PLASTER.hard, x: BLOCK.x + s * 92, z: BLOCK.z + c * 92, get soft() { return me.wet >= 1; },
        /** Is there water at its foot? */
        deep: () => { let most = 0; for (const q of [-0.2, 0, 0.2]) most = Math.max(most, site.water.deep(BLOCK.x + Math.sin(a + q) * MOAT.mid, BLOCK.z + Math.cos(a + q) * MOAT.mid)); return most; },
        /** The bucket has torn at it → is it off? */
        tear() { if (!me.on) return true; me.left -= me.soft ? PLASTER.hard / PLASTER.soft : 1; shake = 12; crumble(me.x, F + 34, me.z, me.soft ? 10 : 6, 44); if (me.left > 0) { _playDig('crack'); return false; } me.off(); return true; },
        off() { me.on = false; me.left = 0; scene.remove(m.root); _playDig('slab'); crumble(BLOCK.x + s * 74, F + 40, BLOCK.z + c * 74, 16, 60); for (let k = 0; k < 4; k++) { const o = M.shard(k), q = a + rnd(-0.35, 0.35), d = rnd(120, 165); o.rotation.set(rnd(0, 3), rnd(0, 3), 0); lob(o, _v.set(BLOCK.x + Math.sin(q) * 80, F + rnd(20, 64), BLOCK.z + Math.cos(q) * 80), _w.set(BLOCK.x + Math.sin(q) * d, F + 3, BLOCK.z + Math.cos(q) * d), { time: rnd(26, 40), up: rnd(16, 34), land(x, z) { dust(x, F + 3, z, 2, 24); }, gone(q_) { q_.visible = true; q_.position.y = F - BASE + site.earth.height(q_.position.x, q_.position.z) + 2; q_.rotation.set(rnd(-0.2, 0.2), rnd(0, 6), rnd(-0.2, 0.2)); scene.add(q_); site.litter.push(q_); } }); } },
        step(dt) {
            if (!me.on) return; if ((scan -= dt) <= 0) { scan = 10; if (me.wet < 1 && me.deep() > PLASTER.deep) { me.wet = Math.min(1, me.wet + 10 / PLASTER.soaks); if (me.wet >= 1) { me.wet = 1; _playDig('soak'); sparkle(_v.set(me.x, F + 50, me.z), [0.6, 0.85, 1], 14); } } }
            mat.color.lerpColors(dry, wet, me.wet); shake = Math.max(0, shake - dt); m.root.position.x = BLOCK.x + Math.sin(shake * 2.4) * shake * 0.12; const n = me.left < PLASTER.hard ? PLASTER.hard - me.left : 0; if (n !== shown) { shown = n; m.cracks.forEach((o, k) => { o.visible = n > k; }); }
        },
    };
    return me;
}

// --- The three ---------------------------------------------------------------------------------------------------------------------------------------------------
function makeLion(site, i) {
    const { earth } = site, { x, z } = PITS[i], m = M.lion(i), len = Math.hypot(x - BLOCK.x, z - BLOCK.z), seat = { x: x + (x - BLOCK.x) / len * 122, z: z + (z - BLOCK.z) / len * 122 }, spare = []; scene.add(m.root); let t = i * 50, wait = 70 + i * 60, wind = 0, yaw = Math.atan2(BLOCK.x - x, BLOCK.z - z), snap = 0, hop = 0, walk = 0, goal = null, grump = 0; const at = new THREE.Vector3();
    const me = {
        m, i, x, z, px: x, pz: z, out: false, awake: false, glad: false, at: new THREE.Vector3(x, F + 70, z), get winding() { return wind > 0; },
        fill: () => earth.mean(x, z, LION.r), first: 0,
        /** 0 … 1: how nearly his funnel is full. */
        nearly: () => (me.out ? 1 : clamp01((me.fill() - me.first) / (LION.filled - me.first))),
        leaves() { if (me.out) return; me.out = true; wind = 0; hop = 34; goal = seat; _playDig('huff'); dust(x, F, z, 20, 60); sparkle(_v.set(x, F + 40, z), GOLD, 18); const b = site.bones[i]; b.there = true; b.m.visible = true; },
        goes(gx, gz) { goal = { x: gx, z: gz }; me.glad = true; },
        step(dt) {
            t += dt; snap = Math.max(0, snap - dt); hop = Math.max(0, hop - dt); const dx = rig.t.x - me.px, dz = rig.t.z - me.pz, d = Math.hypot(dx, dz) || 1; let y = earth.height(me.px, me.pz) - BASE;
            if (!me.out) {
                y -= 11; if (d < PIT.r + 16 && !rig.air) { // the sand runs
                    const k = clamp01(1 - d / (PIT.r + 16)); rig.t.x -= dx / d * LION.runs * (0.4 + 0.6 * k) * dt; rig.t.z -= dz / d * LION.runs * (0.4 + 0.6 * k) * dt; if (Math.random() < 0.6 * dt) dust(rig.t.x + rnd(-24, 24), F - 6, rig.t.z + rnd(-24, 24), 1, 14, { color: [0.86, 0.7, 0.46] });
                    if (d < LION.bites) { const a = Math.atan2(BLOCK.x - x, BLOCK.z - z) + rnd(-0.4, 0.4); snap = 20; site.hits++; _playDig('snap'); rig.spill(); rig.toss(x + Math.sin(a) * (PIT.r + 74), z + Math.cos(a) * (PIT.r + 74)); }
                }
                if (me.awake && wind > 0) {
                    if ((wind -= dt) <= 0) { const o = spare.pop() ?? clod(); o.scale.setScalar(9); const got = earth.take(x, z, LION.r, clamp01(LION.digs / (Math.PI * LION.r * LION.r * Math.max(4, me.fill())))); snap = 14; _playDig('throw'); lob(o, _v.set(x, F - 4, z), at, { time: LION.flies, up: 58, gone: q => spare.push(q), land(ax, az) { earth.add(ax, az, got, 26); dust(ax, F + 4, az, 8, 44); _playDig('tip'); const ex = rig.t.x - ax, ez = rig.t.z - az, e = Math.hypot(ex, ez) || 1; if (e < LION.hit && !rig.air) { rig.shove(ex / e * 2.6, ez / e * 2.6); rig.spill(); site.hits++; _playDig('thud'); } } }); }
                } else if (me.awake && d < LION.sees && (wait -= dt) <= 0 && !site.lions.some(o => o.winding)) { wait = LION.every * rnd(0.85, 1.2); wind = LION.winds; const lead = (LION.winds + LION.flies) * 0.7; at.set(rig.t.x + rig.t.vx * lead, F + 4, rig.t.z + rig.t.vz * lead); warn(at.x, at.z, LION.hit, LION.winds + LION.flies); }
                yaw = turn(yaw, Math.atan2(dx, dz), 0.05 * dt);
            } else if (goal) { const gx = goal.x - me.px, gz = goal.z - me.pz, g = Math.hypot(gx, gz); if (g < 4) goal = null; else { const a = Math.atan2(gx, gz); yaw = turn(yaw, a, 0.12 * dt); const v = me.glad ? 1.9 : 1.15; if (hop <= 0) { me.px += gx / g * Math.min(g, v * dt); me.pz += gz / g * Math.min(g, v * dt); walk += 0.4 * dt; } } }
            else { yaw = turn(yaw, me.glad ? Math.atan2(site.now.x - me.px, site.now.z - me.pz) : Math.atan2(seat.x - BLOCK.x, seat.z - BLOCK.z) + 0.4 * Math.sin(t * 0.008), 0.05 * dt); if (!me.glad && (grump -= dt) <= 0) { grump = rnd(300, 600); if (d < 260) _playDig('huff'); } } // with his back to all of them
            m.root.position.set(me.px, F + y + 40 * Math.sin(hop / 34 * Math.PI), me.pz); m.root.rotation.y = yaw; const up = wind > 0 ? clamp01((LION.winds - wind) / 20) : 0; m.body.rotation.x = -0.35 * up + (me.out ? 0 : -0.28); m.body.position.y = goal ? Math.abs(Math.sin(walk)) * 3 : Math.sin(t * 0.05) * 0.8;
            const open = snap > 0 ? 0.1 : 0.35 + 0.18 * Math.sin(t * (me.out ? 0.03 : 0.12)) + 0.35 * up; m.jaws.forEach((g, k) => { g.rotation.y = (k ? -1 : 1) * open; }); m.eyes.forEach(e => { e.scale.y = t % 210 < 7 ? 0.1 : 1; }); m.legs.forEach((g, k) => { g.rotation.y = goal ? 0.5 * Math.sin(walk * 2 + k * 2.1) : 0.1 * Math.sin(t * 0.03 + k); }); me.at.set(me.px, F + 62, me.pz);
        },
    };
    me.first = me.fill(); return me;
}

// --- String and pegs along where the ditch is to be ------------------------------------------------------------------------------------------------------------------
function string(site) {
    const list = []; for (let s = LINE.from + 14; s < LINE.to; s += 34) for (const side of [-1, 1]) { const p = onLine(s, side * 40), g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1, 26, 8), new THREE.MeshStandardMaterial({ color: 0xe8c890 })), flag = new THREE.Mesh(new THREE.PlaneGeometry(13, 9).translate(6.5, 0, 0), new THREE.MeshStandardMaterial({ color: 0xe8402f, side: THREE.DoubleSide })); pole.position.y = 9; flag.position.y = 18; pole.castShadow = true; g.add(pole, flag); g.position.set(p.x, F, p.z); g.rotation.y = LINE.heading; pole.userData.noHit = flag.userData.noHit = true; scene.add(g); list.push({ g, flag, s, p, on: null }); }
    let turnOf = 0; return dt => { turnOf = (turnOf + 1) % list.length; const o = list[turnOf], ok = site.deepAt(o.s); if (ok !== o.on) { o.on = ok; o.flag.material.color.setHex(ok ? 0x39b85a : 0xe8402f); } o.g.position.y = F - BASE + site.earth.height(o.p.x, o.p.z); for (const q of list) q.flag.rotation.y = 0.35 * Math.sin(performance.now() / 430 + q.s); void dt; };
}

// --- All of it -----------------------------------------------------------------------------------------------------------------------------------------------------------------
export function createSite() {
    const earth = newEarth(), first = Float32Array.from(earth.h), water = newWater(earth), drawn = earthMesh(earth, first), grass = tufts(earth, first, drawn.green), wet = waterMesh(earth, water); earth.clean(); rig.field = earth; rig.base = BASE;
    const site = { earth, water, hits: 0, litter: [], digs: [], block: { x: BLOCK.x, z: BLOCK.z, r: BLOCK.r + 6 }, now: { x: BLOCK.x, z: BLOCK.z }, dug: (x, z) => { const i = earth.at(x, z); return i < 0 ? 0 : first[i] - earth.h[i]; } };
    site.saur = M.saur(); scene.add(site.saur.root);
    site.bones = PITS.map((p, k) => { const m = M.bone(k); m.visible = false; scene.add(m); return { k, x: p.x, z: p.z, there: false, m }; });
    site.slabs = SLABS.map((_, i) => makeSlab(site, i)); site.lions = []; for (let i = 0; i < 3; i++) site.lions.push(makeLion(site, i));
    site.softs = () => site.slabs.filter(o => o.soft).length; site.outs = () => site.lions.filter(o => o.out).length;
    site.deepAt = s => { const p = onLine(s); return earth.mean(p.x, p.z, 11) < LEVEL - 4; };
    site.next = () => { for (let s = LINE.from; s <= LINE.to; s += 6) if (!site.deepAt(s)) return { ...onLine(s), s }; return null; };
    site.free = () => { earth.open(BLOCK.x, BLOCK.z, BLOCK.r + 8, BASE); site.block.r = 0; site.block.x = 1e6; };
    site.arm = () => { rig.clear(); rig.blocks.push(site.block); rig.onDig = (x, z) => { site.digs.push({ x, z }); if (site.digs.length > 80) site.digs.shift(); }; };
    const pegs = string(site); let odd = 0, trickle = 0, calm = 0;
    site.step = dt => {
        earth.settle(2); const d = earth.dirty; if (d) { drawn.draw(d.b0, d.b1); grass(d.b0, d.b1); calm = 0; for (const o of site.litter) if (earth.height(o.position.x, o.position.z) + F - BASE > o.position.y + 6) o.visible = false; earth.clean(); }
        odd = (odd + 1) % 4; calm = water.moving < 1.5 ? calm + 1 : 0; if (calm < 240 || odd === 0) water.step(); if (calm < 240 ? odd % 2 === 0 : odd === 0) wet(dt * (calm < 240 ? 2 : 4)); if (water.moving > 14 && (trickle -= dt) <= 0) { trickle = 26; _playDig('trickle'); }
        for (const o of site.slabs) o.step(dt); for (const o of site.lions) o.step(dt); pegs(dt); stepLobs(dt); const t = performance.now() / 1000;
        for (const b of site.bones) if (b.there && !b.flying) { b.m.position.set(b.x, F - BASE + earth.height(b.x, b.z) + 7 + Math.sin(t * 2.4 + b.k) * 2, b.z); b.m.rotation.y = t * 0.7; }
    };
    return site;
}
