/**
 * What happens in the snowed-in estate, apart from the order it happens in (snow.js) and Mister Drift (snowDrift.js).
 *
 *   createEstate()      → estate
 *     snow              sim/snow.js; a mesh follows it, drawn anew only where it has changed
 *     grit(x, z), strew(x, z, r)     is there grit; put some where the ground is bare. Snow that comes to lie on it swallows it
 *     onRing()          how much snow lies on the roundabout, as a share of the first morning's
 *     gritter           Salty: { x, z, free, share(), wants }: buried first, then she comes along behind the plough on the way he took
 *     men               the five snowmen (makeMan)
 *     horn(t)           a roof close by loses its snow
 *     flags             [[{ on }] × 5] × 3: bank(i) says how many of bend i's five flags stand behind enough snow
 *     party()           the children come out, and the snowmen with them
 *     step(dt, s)       everything that moves by itself
 *   throwBall(from, to, o)      a snowball in an arc, `time` frames long; o.land(x, z) when it comes down
 *   warn(x, z, r, time), stepShots(dt), clearShots()        a ring that closes where one is about to come down
 *   puff(x, y, z, n, v)         snow in the air
 */
import { _playSnow } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { camera, scene } from '../../core/scene.js';
import { PUFF, emit, sparkle } from '../../effects/particles.js';
import { rig } from '../../player/vehicles/plough.js';
import { canvasTexture, speckle, stream } from '../../world/roomKit.js';
import { roofs } from './snowLook.js';
import { BANK, BENDS, GRITTER, HILL, HOUSES, MEN, PLACE, RING, SALT, hillAt, newSnow } from './snowMap.js';
import * as M from './snowModels.js';
import { clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, WHITE = [0.95, 0.97, 1], SAND = [0.72, 0.55, 0.32], GOLD = [1, 0.85, 0.4], BARE = 6;
export const TRAIL = Object.freeze({ behind: 96, step: 12, pace: 2.6, crawl: 0.7, deep: 7 }), ROOF = Object.freeze({ loads: 2, reach: 150, high: 13 }), MAN = Object.freeze({ sees: 340, buried: 42, starved: 6, inner: 30, outer: 75, every: 140, warn: 52, flies: 46, hit: 36 });
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from)));
export const puff = (x, y, z, n, v, more = {}) => { for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-8, 8), y + rnd(0, 8), z + rnd(-8, 8), { vx: rnd(-v, v), vy: rnd(8, v * 1.3), vz: rnd(-v, v), life: rnd(0.6, 1.2), s0: 3, s1: 12, color: WHITE, a: 0.75, drag: 1, g: 40, ...more }); };

// --- The snow as one sees it -----------------------------------------------------------------------------------------------------------------------
function snowMesh(snow) {
    const { nx, nz, h, shut, cell } = snow, n = nx * nz, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix = new Uint32Array((nx - 1) * (nz - 1) * 6), fixed = new Float32Array(n).fill(-1), flat = new Float32Array(n); let k = 0;
    for (let i = 0; i < n; i++) { pos[i * 3] = snow.x(i); pos[i * 3 + 2] = snow.z(i); uv[i * 2] = snow.x(i) / 120; uv[i * 2 + 1] = snow.z(i) / 120; if (shut[i] && Math.hypot(snow.x(i) - HILL.x, snow.z(i) - HILL.z) < HILL.r) fixed[i] = hillAt(snow.x(i), snow.z(i)) + 17; }
    for (let b = 0; b < nz - 1; b++) for (let a = 0; a < nx - 1; a++) { const i = b * nx + a; ix.set([i, i + nx, i + 1, i + 1, i + nx, i + nx + 1], k); k += 6; }
    const geo = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3), N = new THREE.BufferAttribute(nor, 3), C = new THREE.BufferAttribute(col, 3); for (const a of [P, N, C]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', P); geo.setAttribute('normal', N); geo.setAttribute('color', C); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(ix, 1));
    const map = canvasTexture(256, 256, (c, w, q) => { const r = stream(4); c.fillStyle = '#f7f9fd'; c.fillRect(0, 0, w, q); speckle(c, w, q, r, 1500, ['rgba(180,198,228,0.22)', 'rgba(255,255,255,0.9)', 'rgba(205,216,238,0.25)'], 0.6, 2.4); }, [1, 1]);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.92, metalness: 0, emissive: 0x0c1220 })); mesh.position.y = F; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.noHit = true;
    /** What lies against a wall is drawn up to it, and a little into it. */
    const high = i => { if (fixed[i] >= 0) return fixed[i]; if (!shut[i]) return h[i]; const a = i % nx; let most = 0; for (const j of [a ? i - 1 : -1, a < nx - 1 ? i + 1 : -1, i - nx, i + nx]) if (j >= 0 && j < n && !shut[j] && h[j] > most) most = h[j]; return most; };
    function draw(b0, b1) {
        b0 = Math.max(0, b0 - 3); b1 = Math.min(nz - 1, b1 + 3);
        for (let i = b0 * nx; i < (b1 + 1) * nx; i++) flat[i] = high(i);
        for (let i = b0 * nx; i < (b1 + 1) * nx; i++) { // (a little smoother than it is, so that no edge shows the cells)
            const a = i % nx, y = fixed[i] >= 0 ? flat[i] : flat[i] * 0.5 + 0.125 * (flat[a ? i - 1 : i] + flat[a < nx - 1 ? i + 1 : i] + flat[i >= nx ? i - nx : i] + flat[i < n - nx ? i + nx : i]); pos[i * 3 + 1] = y < 5 ? y * 2 - 5 : y;
        }
        for (let b = b0; b <= b1; b++) for (let a = 0; a < nx; a++) {
            const i = b * nx + a, l = pos[(a ? i - 1 : i) * 3 + 1], r = pos[(a < nx - 1 ? i + 1 : i) * 3 + 1], u = pos[(b ? i - nx : i) * 3 + 1], d = pos[(b < nz - 1 ? i + nx : i) * 3 + 1], y = pos[i * 3 + 1], x = l - r, z = u - d, m = 1 / Math.hypot(x, 2 * cell, z);
            nor[i * 3] = x * m; nor[i * 3 + 1] = 2 * cell * m; nor[i * 3 + 2] = z * m;
            const hollow = Math.max(-1, Math.min(1, ((l + r + u + d) / 4 - y) / 7)), thin = y < 4 ? 0.86 : 1, q = thin * (0.83 - 0.24 * Math.max(0, hollow) + 0.1 * Math.max(0, -hollow)); col[i * 3] = q * (0.955 - 0.05 * Math.max(0, hollow)); col[i * 3 + 1] = q * 0.98; col[i * 3 + 2] = q * 1.02;
        }
        for (const a of [P, N, C]) { a.addUpdateRange(b0 * nx * 3, (b1 - b0 + 1) * nx * 3); a.needsUpdate = true; }
    }
    draw(0, nz - 1); for (const a of [P, N, C]) a.clearUpdateRanges(); scene.add(mesh); return { mesh, draw };
}
/** Grit: a sheet over the ground that shows wherever there is some. */
function gritSheet(snow) {
    const { nx, nz, cell, h } = snow, on = new Uint8Array(nx * nz), data = new Uint8Array(nx * nz * 4).fill(255), alpha = new THREE.DataTexture(data, nx, nz); for (let i = 0; i < nx * nz; i++) data[i * 4 + 1] = 0; alpha.magFilter = alpha.minFilter = THREE.LinearFilter; alpha.needsUpdate = true;
    const map = canvasTexture(256, 256, (c, w, q) => { const r = stream(8); c.fillStyle = '#c4b190'; c.fillRect(0, 0, w, q); speckle(c, w, q, r, 5200, ['#9a7f58', '#dccaa6', '#ab9068', '#f4ecd8', '#85705a'], 0.7, 2.2); }, [22, 21]);
    const geo = new THREE.PlaneGeometry(nx * cell, nz * cell).rotateX(-Math.PI / 2), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); // (row 0 of the data is the south)
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, alphaMap: alpha, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false })); mesh.position.y = F + 0.4; mesh.receiveShadow = true; mesh.userData.noHit = true; scene.add(mesh); let fresh = false, wait = 0, scan = 0;
    return {
        on, has: (x, z) => { const i = snow.at(x, z); return i >= 0 && on[i] === 1; },
        strew(x, z, r) { let k = 0; snow.within(x, z, r, i => { if (h[i] < BARE) { if (!on[i]) { on[i] = 1; data[i * 4 + 1] = 190; fresh = true; k++; } if (h[i] > 0) { h[i] = 0; snow.add(snow.x(i), snow.z(i), 0, 1); } } }); return k; },
        /** A part of the cells in every step: what has been snowed under is gone. */
        step(dt) { for (let k = 0; k < 1500; k++) { scan = (scan + 1) % on.length; if (on[scan] && h[scan] > BARE) { on[scan] = 0; data[scan * 4 + 1] = 0; fresh = true; } } if ((wait -= dt) <= 0 && fresh) { wait = 8; fresh = false; alpha.needsUpdate = true; } },
    };
}
/** Snow in the air, always round the camera. */
function flakes() {
    const n = 900, W = 620, pos = new Float32Array(n * 3), seed = Array.from({ length: n }, () => [rnd(0, W), rnd(0, 320), rnd(0, W), rnd(0.5, 1.1), rnd(0, 6)]), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); let t = 0;
    const map = canvasTexture(32, 32, c => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
    const m = new THREE.Points(geo, new THREE.PointsMaterial({ map, size: 4.6, transparent: true, depthWrite: false, opacity: 0.9 })); m.frustumCulled = false; m.userData.noHit = true; scene.add(m); const mod = (a, b) => ((a % b) + b) % b;
    return dt => { t += dt; const { x, z } = camera.position; for (let i = 0; i < n; i++) { const [a, b, c, v, q] = seed[i]; pos[i * 3] = x - W / 2 + mod(a + t * 0.25 + Math.sin(t * 0.02 + q) * 9 - x, W); pos[i * 3 + 1] = F + 320 - mod(b + t * v, 320); pos[i * 3 + 2] = z - W / 2 + mod(c + Math.cos(t * 0.017 + q) * 9 - z, W); } geo.attributes.position.needsUpdate = true; };
}

// --- What flies ---------------------------------------------------------------------------------------------------------------------------------------
const rings = [], shots = [], spare = [];
export function warn(x, z, r, time, color = 0xff5a3a) {
    const make = (a, b, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, depthTest: false })); m.position.set(x, F + 3, z); m.scale.setScalar(r); m.renderOrder = 5; m.userData.noHit = true; scene.add(m); return m; };
    rings.push({ out: make(0.9, 1, 0.95), fill: make(0, 1, 0.3), t: 0, time, r });
}
export function throwBall(from, to, { time = 40, size = 1, up = 40, land = null, meets = null } = {}) { const m = spare.pop() ?? M.snowball(); m.visible = true; m.scale.setScalar(size); scene.add(m); shots.push({ m, from: from.clone(), to: to.clone(), t: 0, time, up, land, meets }); _playSnow('throw'); }
const drop = i => { const [o] = shots.splice(i, 1); o.m.visible = false; scene.remove(o.m); spare.push(o.m); };
export function stepShots(dt) {
    for (let i = rings.length - 1; i >= 0; i--) { const o = rings[i]; o.t += dt; o.fill.scale.setScalar(Math.max(0.01, o.r * Math.min(1, o.t / o.time))); if (o.t >= o.time) { scene.remove(o.out, o.fill); rings.splice(i, 1); } }
    for (let i = shots.length - 1; i >= 0; i--) { const o = shots[i]; o.t += dt; const k = Math.min(1, o.t / o.time); o.m.position.lerpVectors(o.from, o.to, k).y += o.up * 4 * k * (1 - k); o.m.rotation.x += 0.2 * dt; if (o.meets?.(o.m.position)) { drop(i); continue; } if (k >= 1) { const { x, z } = o.to; puff(x, F + 4, z, 6, 40); drop(i); o.land?.(x, z); } }
}
export function clearShots() { for (const o of rings.splice(0)) scene.remove(o.out, o.fill); while (shots.length) drop(shots.length - 1); }

// --- Salty --------------------------------------------------------------------------------------------------------------------------------------------
function makeGritter(estate) {
    const { snow, grit } = estate, m = M.gritter(), way = [], first = snow.mean(GRITTER.x, GRITTER.z, GRITTER.clear, GRITTER.r + 4); m.root.position.set(GRITTER.x, F, GRITTER.z); m.root.rotation.y = GRITTER.yaw; scene.add(m.root); let t = 0, meep = 0, shhh = 0, v = 0, hop = 0;
    const me = {
        m, x: GRITTER.x, z: GRITTER.z, yaw: GRITTER.yaw, free: false, slow: false, block: { x: GRITTER.x, z: GRITTER.z, r: GRITTER.r },
        /** How much of what buries her is still there: 1 at first, 0 when it is all gone. */
        share: () => clamp01(snow.mean(GRITTER.x, GRITTER.z, GRITTER.clear, GRITTER.r + 4) / first),
        out() { if (me.free) return; me.free = true; me.block.r = 0; way.length = 0; hop = 40; snow.take(me.x, me.z, 40, 1); puff(me.x, F + 20, me.z, 26, 70); sparkle(new THREE.Vector3(me.x, F + 50, me.z), GOLD, 24); _playSnow('meep'); },
        step(dt) {
            t += dt; meep -= dt; shhh -= dt; hop = Math.max(0, hop - dt); const look = Math.max(-1, Math.min(1, wrap(Math.atan2(rig.t.x - me.x, rig.t.z - me.z) - me.yaw))); m.eyes.forEach(e => { e.rotation.y = look * 0.5; e.scale.y = t % 190 < 7 ? 0.1 : 1; }); m.beacon.material.emissiveIntensity = Math.sin(t * 0.14) > 0 ? 1 : 0.1;
            if (!me.free) { m.body.position.y = t % 160 < 24 ? Math.abs(Math.sin(t * 0.5)) * 1.6 : 0; if (meep <= 0 && Math.hypot(rig.t.x - me.x, rig.t.z - me.z) < 330) { meep = 330; _playSnow('meep'); } return; }
            const p = way.at(-1), far = Math.hypot(rig.t.x - (p?.x ?? me.x), rig.t.z - (p?.z ?? me.z)); if (far > TRAIL.step) way.push({ x: rig.t.x, z: rig.t.z });
            if (way.length > 60) for (let i = 0; i < way.length - 14; i++) if (Math.hypot(way[i].x - way.at(-1).x, way[i].z - way.at(-1).z) < 20) { way.splice(i + 1, way.length - i - 2); break; } // a loop he drove meanwhile: not she
            const gap = Math.hypot(rig.t.x - me.x, rig.t.z - me.z); let want = 0;
            while (way.length && Math.hypot(way[0].x - me.x, way[0].z - me.z) < 15) way.shift();
            const s = Math.sin(me.yaw), c = Math.cos(me.yaw), before = snow.height(me.x + s * 34, me.z + c * 34); me.slow = before > TRAIL.deep;
            if (way.length && way.length * TRAIL.step > TRAIL.behind && gap > 62) want = me.slow ? TRAIL.crawl : Math.min(TRAIL.pace, 1 + way.length * 0.09);
            v += (want - v) * Math.min(1, 0.08 * dt); if (me.slow && want && meep <= 0) { meep = 150; _playSnow('meep'); }
            if (way.length) { const a = Math.atan2(way[0].x - me.x, way[0].z - me.z); if (v > 0.1) me.yaw = turn(me.yaw, a, 0.075 * dt); const k = Math.max(0.15, Math.cos(wrap(a - me.yaw))); me.x += Math.sin(me.yaw) * v * k * dt; me.z += Math.cos(me.yaw) * v * k * dt; }
            if (gap < 48) { const dx = (me.x - rig.t.x) / (gap || 1), dz = (me.z - rig.t.z) / (gap || 1); me.x += dx * 1.8 * dt; me.z += dz * 1.8 * dt; } // out of his way
            for (const b of rig.blocks) if (b !== me.block) { const dx = me.x - b.x, dz = me.z - b.z, d = Math.hypot(dx, dz) || 1, deep = b.r + 20 - d; if (deep > 0) { me.x += dx / d * deep; me.z += dz / d * deep; } }
            const strewn = grit.strew(me.x - s * 30, me.z - c * 30, 36); m.disc.rotation.y += (0.05 + v * 0.2) * dt;
            if (strewn && shhh <= 0) { shhh = 14; _playSnow('grit'); } if (strewn) for (let i = 0; i < 2; i++) emit(PUFF, me.x - s * 34, F + 7, me.z - c * 34, { vx: rnd(-60, 60) - s * 30, vy: rnd(4, 20), vz: rnd(-60, 60) - c * 30, g: 80, life: 0.45, s0: 1.4, s1: 2.4, color: SAND, a: 0.9 });
            m.root.position.set(me.x, F + Math.min(16, snow.height(me.x, me.z) * 0.5) + 16 * Math.sin(hop / 40 * Math.PI), me.z); m.root.rotation.y = me.yaw; for (const w of m.wheels) w.rotation.x += v / w.r * dt; m.body.position.y = Math.sin(t * 0.9) * 0.4; m.body.rotation.z = Math.sin(t * 0.31) * 0.012 * (me.slow ? 4 : 1);
        },
    };
    return me;
}

// --- The five -----------------------------------------------------------------------------------------------------------------------------------------
/** One snowman behind his fence: he winds up, a ring closes where it will come down, he throws. Out once he is buried, or once there is nothing left to throw. */
function makeMan(estate, i) {
    const { snow } = estate, { x, z, to } = MEN[i], m = M.snowman(i), hand = new THREE.Vector3(), at = new THREE.Vector3(); m.root.position.set(x, F + 6, z); m.root.rotation.y = Math.atan2(to[0], to[1]); scene.add(m.root); let t = i * 37, wait = 60 + i * 40, wind = 0, yaw = m.root.rotation.y, sink = 0, slump = 0, jump = 0; const [left, right] = m.arms;
    const me = {
        m, x, z, i, out: null, awake: false, block: { x, z, r: 20 }, at: new THREE.Vector3(x, F + 90, z),
        high: () => snow.mean(x, z, 24), round: () => snow.mean(x, z, MAN.outer, MAN.inner),
        /** 0 … 1: how nearly he is done for, whichever way is the shorter. */
        nearly: () => (me.out ? 1 : Math.max(clamp01((me.high() - 20) / (MAN.buried - 20)), clamp01((20 - me.round()) / (20 - MAN.starved)))),
        yields(how) { if (me.out) return; me.out = how; wind = 0; jump = 24; _playSnow(how === 'buried' ? 'crunch' : 'oh'); _playSnow('giggle'); puff(x, F + 50, z, 14, 50); sparkle(at.set(x, F + 80, z), GOLD, 16); },
        get winding() { return wind > 0; },
        step(dt) {
            t += dt; jump = Math.max(0, jump - dt); const dx = rig.t.x - x, dz = rig.t.z - z, d = Math.hypot(dx, dz), ground = me.out === 'party' ? 0 : snow.height(x, z);
            if (!me.out && me.awake) {
                if (me.high() >= MAN.buried) me.yields('buried'); else if (me.round() <= MAN.starved) me.yields('starved');
                else if (wind > 0) {
                    if ((wind -= dt) <= 0) { m.arms[1].children[1].getWorldPosition(hand); m.ball.visible = false; const lump = snow.take(x, z, MAN.outer, 0.012); throwBall(hand, at.clone(), { time: MAN.flies, up: 46, land(px, pz) { snow.add(px, pz, lump, 26); const ex = rig.t.x - px, ez = rig.t.z - pz, e = Math.hypot(ex, ez) || 1; if (e < MAN.hit) { rig.shove(ex / e * 1.6, ez / e * 1.6, 95); _playSnow('splat'); estate.hits++; puff(rig.t.x, F + 40, rig.t.z, 12, 50); } } }); }
                } else if (d < MAN.sees && (wait -= dt) <= 0 && estate.men.filter(o => o.winding).length < 2) {
                    wait = MAN.every * rnd(0.85, 1.2); wind = MAN.warn; m.ball.visible = true; const lead = (MAN.warn + MAN.flies) * 0.72; at.set(x + dx + rig.t.vx * lead, F + 6, z + dz + rig.t.vz * lead); warn(at.x, at.z, MAN.hit, MAN.warn + MAN.flies);
                }
            }
            if (d < MAN.sees || me.out === 'party') yaw = turn(yaw, Math.atan2(dx, dz), 0.05 * dt);
            sink = near(sink, me.out === 'buried' ? Math.max(0, ground - 50) : Math.min(16, ground * 0.35), 0.5 * dt); slump = near(slump, me.out === 'starved' ? 1 : 0, 0.03 * dt);
            m.root.position.set(me.x, F + sink + 22 * Math.sin(jump / 24 * Math.PI), me.z); m.root.rotation.y = yaw; const up = wind > 0 ? clamp01((MAN.warn - wind) / 16) : 0, fling = m.ball.visible ? 0 : 0.8;
            m.body.scale.y = 1 - 0.18 * slump + 0.012 * Math.sin(t * 0.08); m.body.rotation.x = -0.14 * up + (wind <= 0 && wait > MAN.every - 26 && me.awake && !me.out ? 0.2 : 0); m.head.rotation.set(0.3 * slump, 0.1 * Math.sin(t * 0.03), 0.06 * Math.sin(t * 0.05));
            const glad = me.out === 'party' || me.out === 'buried'; right.rotation.set(up ? -2.2 * up - 0.3 : glad ? -1.9 + 0.3 * Math.sin(t * 0.25) : -0.5 + slump * 1.2 + (wait > MAN.every - 30 ? fling : 0), 0.5, 0); left.rotation.set(glad ? -1.9 - 0.3 * Math.sin(t * 0.25) : -0.4 + slump * 1.2, 0.6, 0); if (!me.awake || (wait < MAN.every * 0.6 && !me.out)) m.ball.visible = true; if (me.out) m.ball.visible = false;
        },
        /** At the end he stands with the others before the school. */
        party(px, pz) { me.out = 'party'; me.x = px; me.z = pz; jump = 24; m.root.scale.setScalar(0.92); puff(px, F + 20, pz, 14, 50); },
    };
    return me;
}

// --- All of it -------------------------------------------------------------------------------------------------------------------------------------------
export function createEstate() {
    const snow = newSnow(), drawn = snowMesh(snow), grit = gritSheet(snow), first = snow.mean(0, 0, RING.out, RING.in), falls = flakes(), estate = { snow, grit, hits: 0, falling: [], kids: [], loads: HOUSES.map(() => ROOF.loads) }; rig.snow = snow; snow.clean();
    estate.gritter = makeGritter(estate); estate.men = MEN.map((_, i) => makeMan(estate, i)); estate.first = first;
    estate.onRing = () => snow.mean(0, 0, RING.out, RING.in) / first;
    const broom = estate.broom = M.broom(); broom.position.set(PLACE.x, F + 2, PLACE.z); broom.rotation.z = 0.12; scene.add(broom);
    const sledges = [[HILL.x - 176, HILL.z - 60, 0.5], [HILL.x - 160, HILL.z + 96, 2.2], [PLACE.x + 150, PLACE.z + 74, 1]].map(([x, z, a], i) => { const g = M.sledge(); g.position.set(x, F + snow.height(x, z) + 1, z); g.rotation.set(0, a, i === 1 ? 0.9 : 0); scene.add(g); return { g, x, z }; });
    estate.flags = BENDS.map(b => b.flags.map(f => { const m = M.flag(), x = f.x + f.ox * 106, z = f.z + f.oz * 106; m.root.position.set(x, F + 4, z); m.root.rotation.y = Math.atan2(-f.ox, -f.oz); scene.add(m.root); return { m, f, x, z, on: false }; }));
    /** How high the bank stands at one flag: its highest place between the run and the flag. */
    const high = f => { let most = 0; for (let d = BANK.from; d <= BANK.to; d += 10) most = Math.max(most, snow.height(f.x + f.ox * d, f.z + f.oz * d)); return most; };
    estate.bank = i => estate.flags[i].filter(o => high(o.f) >= BANK.high).length;
    /** Round the corner of a house is no roof: only what is close, and has some left. */
    estate.roofNear = (x, z) => HOUSES.findIndex((o, i) => estate.loads[i] > 0 && Math.hypot(Math.max(0, Math.abs(x - o.x) - o.w / 2), Math.max(0, Math.abs(z - o.z) - o.d / 2)) < ROOF.reach);
    estate.horn = t => {
        const i = estate.roofNear(t.x, t.z); if (i < 0) return false; const o = HOUSES[i], side = Math.sign(t.z - o.z) || 1, z = o.z + side * (o.d / 2 + 22); estate.loads[i]--; _playSnow('slide');
        for (let k = 0; k < 7; k++) { const x = o.x + (k - 3) * o.w / 7; for (let q = 0; q < 4; q++) emit(PUFF, x + rnd(-12, 12), F + o.h + 8, o.z + side * o.d / 2, { vz: side * rnd(20, 50), vy: rnd(0, 16), g: 120, life: 1.1, s0: 8, s1: 18, color: WHITE, a: 0.9 }); estate.falling.push({ x, z, t: 46 + k * 2, amount: ROOF.high * o.w / 7 * 44 }); } return true;
    };
    estate.party = () => {
        if (estate.kids.length) return; _playSnow('cheer'); estate.men.forEach((man, i) => man.party(PLACE.x - 150 + i * 34 + (i > 1 ? 150 : 0), PLACE.z + 66 + (i % 2) * 14));
        for (let i = 0; i < 7; i++) { const k = M.kid(i), a = (i - 3) * 0.5 + Math.PI, x = PLACE.x + Math.sin(a) * 96, z = PLACE.z + Math.cos(a) * 96 + 26; k.root.position.set(x, F, z); k.root.rotation.y = Math.atan2(PLACE.x - x, PLACE.z - z); k.root.scale.setScalar(0.9 + (i % 3) * 0.08); scene.add(k.root); estate.kids.push({ ...k, x, z, t: i * 9 }); }
        snow.take(PLACE.x, PLACE.z, 112, 0.94);
    };
    let looks = 0; // (one row of flags in every eighth step)
    estate.step = dt => {
        for (let i = estate.falling.length - 1; i >= 0; i--) { const o = estate.falling[i]; if ((o.t -= dt) > 0) continue; estate.falling.splice(i, 1); snow.add(o.x, o.z, o.amount, 26); puff(o.x, F + 16, o.z, 5, 44); if (Math.hypot(rig.t.x - o.x, rig.t.z - o.z) < 34) rig.shove(0, 0, 80); }
        snow.settle(2); const d = snow.dirty; if (d) { drawn.draw(d.b0, d.b1); snow.clean(); } grit.step(dt); estate.gritter.step(dt); for (const man of estate.men) man.step(dt); falls(dt); stepShots(dt);
        roofs.forEach((r, i) => { const want = 0.12 + 0.88 * estate.loads[i] / ROOF.loads; r.scale.y += (want - r.scale.y) * Math.min(1, 0.08 * dt); }); for (const s of sledges) s.g.position.y = F + snow.height(s.x, s.z) + 1;
        for (const k of estate.kids) { k.t += dt; const j = Math.abs(Math.sin(k.t * 0.11)); k.root.position.y = F + 9 * j; k.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (2.3 + 0.4 * Math.sin(k.t * 0.3)); }); }
        looks = (looks + 1) % 24; if (looks % 8 === 0) for (const o of estate.flags[looks / 8]) { const on = high(o.f) >= BANK.high; if (on !== o.on) { o.on = on; o.m.cloth.material.color.setHex(on ? 0x39b85a : 0xe8402f); o.m.cloth.material.emissive.setHex(on ? 0x0c4018 : 0x501008); } }
        for (const row of estate.flags) for (const o of row) o.m.cloth.rotation.y = 0.35 * Math.sin(performance.now() / 420 + o.x);
    };
    estate.atSalt = () => Math.hypot(estate.gritter.x - SALT.x, estate.gritter.z - SALT.z) < SALT.r;
    return estate;
}
