/**
 * What happens in the burning field, apart from the order it happens in (wheat.js) and Lady Midday (wheatNoon.js).
 *
 *   createSite()          → site
 *     wheat, meadow       the two halves that can burn (sim/grassFire.js); pace: { wheat, meadow }, how fast the fire in them goes
 *     kind                the wheat's cells: STANDING, STUBBLE, PLOUGHED
 *     mow(at), plough(at, heading)     what the header or the plough passes over → how many cells
 *     mown                share of the belt that is no longer standing · openAt(): columns of the belt with a gap, [{ x, z }] · tight(): does nothing burn through?
 *     earth, water        the meadow's earth and the pond's water; plugs: [{ x, z, s, done }], where the ditch has silted up
 *     flooded(from, to)   does water stand in the ditch all the way?
 *     shade               a shadow on the wheat: { value: (x, z, how wide, how dark 0 … 1) }
 *     quails              the families in the belt (makeQuails): `away` once the horn has sent them off
 *     barn                roof spots that burn: burn 0 … 1, lit(), wets(x, z, dt, y)
 *     straw(x, z, roof)   burning straw flies there, and a ring shows where; straws: those in the air
 *     saved               share of the wheat south of the belt that has not burnt
 *     sheaf, plot         the last one, and the cells round it: plot.left(), plot.share
 *     sprung(n)           everything before stage n is as it has to be
 *     arm(rig)            a stage begins with this machine · step(dt)
 *     calm()              no more straw in the air · rain(dt): it falls, and puts out what burns · scorch(x, z, share): too close to something hot
 *   front(grass)          how far south the fire has come: the lowest z that burns, or Infinity
 */
import { _playCamp, _playDig, _playFarm } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { camera, scene } from '../../core/scene.js';
import { PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { rig as shovel } from '../../player/vehicles/excavator.js';
import { rig as farm } from '../../player/vehicles/farm.js';
import { JET, rig as truck } from '../../player/vehicles/firetruck.js';
import { canvasTexture, noise, speckle, stream } from '../../world/roomKit.js';
import { bison, ciapek } from './barnModels.js';
import { brand, engine } from './campModels.js';
import { blaze, smoke, steam, turn } from './campPlay.js';
import { SHARE, evenLit, furrowGeo, grandpa, plough as ploughModel, swaying } from './fieldModels.js';
import { digger } from './fossilModels.js';
import { waterMesh } from './fossilPlay.js';
import { heapMesh } from './heapMesh.js';
import { clearLobs, lob, stepLobs, warn } from './lobs.js';
import { clamp01, rnd } from './spaceKit.js';
import { BARN, BASE, BELT, CELL, DITCH, LEVEL, PARKED, PLOT, PLUGS, POND, QUAILS, WHEAT, besideDitch, newEarth, newMeadow, newWater, newWheat, onDitch, roofAt } from './wheatMap.js';
import * as M from './wheatModels.js';

const F = groundLevel, CHAFF = [0.93, 0.78, 0.4], EARTH = [0.36, 0.24, 0.14], _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
export const STANDING = 0, STUBBLE = 1, PLOUGHED = 2;
/** The header and the plough: half as wide as their track, how far ahead or behind. Stubble burns so much worse than wheat. */
export const HEADER = Object.freeze({ half: 50, at: 54 }), PLOUGH = Object.freeze({ half: SHARE + 5, at: -44 }), POOR = 0.4;
/** Burning straw: how long it is in the air, how wide its ring is, how wet it has to be there. A roof spot: how long it burns the barn, how much water it takes. */
export const STRAW = Object.freeze({ flies: 170, r: 34, wet: 0.16 }), THATCH = Object.freeze({ burns: 2700, drinks: 60, dries: 1500, r: 46 });
export const front = grass => { let low = Infinity; for (const i of grass.burning) low = Math.min(low, grass.z(i)); return low; };
const inPlot = (x, z) => Math.hypot(x - PLOT.x, z - PLOT.z) < PLOT.r;

// --- The wheat as one sees it --------------------------------------------------------------------------------------------------------------
const sway = { value: 0 };
function many(geo, n, look = {}) { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, metalness: 0, ...look }), n); m.frustumCulled = false; m.receiveShadow = true; m.userData.noHit = true; scene.add(m); return m; }
/** One bunch for every cell, and the ground under it, in the colour of what has become of it. */
function crop(site) {
    const { wheat: g, kind } = site, n = g.n, { nx, nz } = WHEAT, mesh = many(M.tufts(), n, { emissive: 0x120c02 }), was = new Int8Array(n).fill(-1), tone = new Float32Array(n), yaw = new Float32Array(n); mesh.material.onBeforeCompile = M.shaded(sway, site.shade);
    for (let i = 0; i < n; i++) { tone[i] = rnd(-1, 1); yaw[i] = Math.floor(rnd(0, 4)) * Math.PI / 2 + rnd(-0.2, 0.2); }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix = [];
    for (let i = 0; i < n; i++) { const a = i % nx, b = (i - a) / nx, x = g.x(i) + (a ? 0 : -10) + (a < nx - 1 ? 0 : 10), z = g.z(i) + (b ? 0 : -10) + (b < nz - 1 ? 0 : 10); pos.set([x, F + 0.4, z], i * 3); nor[i * 3 + 1] = 1; uv.set([x / 130, z / 130], i * 2); if (a < nx - 1 && b < nz - 1) ix.push(i, i + nx, i + 1, i + 1, i + nx, i + nx + 1); }
    const map = canvasTexture(512, 512, (c, w, h) => { const r = stream(6); c.fillStyle = '#dcd6c4'; c.fillRect(0, 0, w, h); speckle(c, w, h, r, 6000, ['rgba(120,96,50,0.24)', 'rgba(255,250,224,0.45)', 'rgba(90,66,34,0.16)'], 0.6, 2.4); for (let i = 0; i < 1500; i++) { c.strokeStyle = ['rgba(110,84,40,0.35)', 'rgba(255,240,190,0.5)'][i % 2]; c.lineWidth = 1.4; const x = r(0, w), y = r(0, h), a = r(0, 6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); c.stroke(); } }, [1, 1]);
    const geo = new THREE.BufferGeometry(), C = new THREE.BufferAttribute(col, 3); C.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', C); geo.setIndex(ix);
    const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95, metalness: 0 })); land.receiveShadow = true; land.userData.noHit = true; land.frustumCulled = false; scene.add(land);
    const GROUND = [[0.56, 0.42, 0.21], [0.74, 0.58, 0.33], [0.36, 0.23, 0.14]];
    return () => {
        let moved = false;
        for (let i = 0; i < n; i++) {
            const f = g.fire[i], w = Math.min(1, g.wet[i] * 1.2), k = kind[i], state = f < 0 ? 10 + k : f > 0 ? 20 + k + (f > 200 ? 3 : 0) : k * 2 + (w > 0.25 ? 1 : 0), j = i * 3, soot = f < 0 ? 1 : Math.min(1, f / 300), q = 0.95 + 0.09 * tone[i], [r, e, b] = GROUND[k]; col[j] = q * (r * (1 - soot) + 0.13 * soot) * (1 - 0.5 * w); col[j + 1] = q * (e * (1 - soot) + 0.11 * soot) * (1 - 0.4 * w); col[j + 2] = q * (b * (1 - soot) + 0.1 * soot) * (1 - 0.15 * w);
            if (state === was[i]) continue; was[i] = state; moved = true;
            const tall = k === PLOUGHED ? 0 : f < 0 ? 0.13 : k === STUBBLE ? 0.17 : f > 200 ? 0.5 : 1; mesh.setMatrixAt(i, _m.compose(_v.set(g.x(i), F, g.z(i)), _q.setFromAxisAngle(UP, yaw[i]), _s.set(tall ? 1 : 0, tall * (1 + 0.1 * tone[i]), tall ? 1 : 0)));
            const green = k === STANDING && inPlot(g.x(i), g.z(i)); mesh.setColorAt(i, f < 0 ? _c.setHex(0x1a1512) : f > 0 ? _c.setHex(f > 200 ? 0x4a2c16 : 0xb46a24) : _c.setHSL((green ? 0.19 : 0.1) + 0.01 * tone[i], k === STUBBLE ? 0.42 : green ? 0.5 : 0.56, (k === STUBBLE ? 0.44 : (green ? 0.27 : 0.35) + 0.045 * tone[i]) * (w > 0.25 ? 0.62 : 1)));
        }
        C.needsUpdate = true; if (moved) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
    };
}
function furrows() {
    const MOST = 900, slabs = many(furrowGeo(), MOST, { color: 0xffffff }), last = { x: 1e9, z: 1e9 }; let next = 0; slabs.material.onBeforeCompile = evenLit; slabs.count = 0; for (let i = 0; i < MOST; i++) slabs.setColorAt(i, _c.setHSL(0.065, rnd(0.36, 0.44), rnd(0.17, 0.225)));
    return (x, z, yaw) => { if (Math.hypot(x - last.x, z - last.z) < 9) return; last.x = x; last.z = z; const i = next++ % MOST; slabs.count = Math.min(MOST, next); slabs.setMatrixAt(i, _m.compose(_v.set(x, F + 0.7 + (i % 7) * 0.09, z), _q.setFromAxisAngle(UP, yaw), _s.set(1, 1, 1))); slabs.instanceMatrix.needsUpdate = true; };
}

// --- The meadow ------------------------------------------------------------------------------------------------------------------------------
function stones(site) {
    const { earth, meadow } = site, first = Float32Array.from(earth.h), mottle = new Float32Array(first.length), map = canvasTexture(256, 256, (c, w, q) => { const r = stream(6); c.fillStyle = '#e6e2da'; c.fillRect(0, 0, w, q); speckle(c, w, q, r, 3000, ['rgba(120,100,70,0.2)', 'rgba(255,255,255,0.45)', 'rgba(90,70,46,0.14)'], 0.5, 1.7); speckle(c, w, q, r, 40, ['rgba(130,122,112,0.6)', 'rgba(240,236,226,0.7)'], 1.6, 3.4); }, [1, 1]); for (let i = 0; i < first.length; i++) mottle[i] = 0.86 + 0.28 * noise(earth.x(i) / 46 + 60, earth.z(i) / 46 + 60);
    return heapMesh(earth, { base: BASE, map, look: { roughness: 0.96 }, color(i, y, hollow, out) {
        const x = earth.x(i), z = earth.z(i), j = meadow.at(x, z), f = j < 0 ? 0 : meadow.fire[j], d = first[i] - earth.h[i], low = clamp01((BASE - earth.h[i]) / 20), fresh = Math.max(clamp01((Math.abs(d) - 1.2) / 3), clamp01((low - 0.12) * 3)), soot = f < 0 ? 1 : Math.min(1, f / 300), q = mottle[i] * (1 - 0.2 * Math.max(0, hollow) + 0.1 * Math.max(0, -hollow)), s = (1 - fresh) * (1 - soot);
        out[0] = q * (0.74 * s + fresh * (0.5 - 0.2 * low) + 0.13 * soot * (1 - fresh)); out[1] = q * (0.66 * s + fresh * (0.35 - 0.14 * low) + 0.11 * soot * (1 - fresh)); out[2] = q * (0.34 * s + fresh * (0.21 - 0.08 * low) + 0.1 * soot * (1 - fresh));
    } });
}
/** Dry grass in it, and real stones between: no place for a plough. */
function dryGrass(site) {
    const { earth, meadow } = site, r = stream(23), at = []; for (let k = 0; k < 6000 && at.length < 620; k++) { const x = r(264, 696), z = r(-292, 596), i = meadow.at(x, z); if (i >= 0 && meadow.fuel[i] && besideDitch(x, z).d > 30) at.push({ x, z, i, cell: earth.at(x, z), a: r(0, 6), s: r(0.7, 1.15), was: -1 }); }
    const mesh = many(M.weeds(), at.length, { emissive: 0x120d04 }); mesh.material.onBeforeCompile = swaying(sway);
    const rocks = many(new THREE.IcosahedronGeometry(1, 1), 90, { roughness: 0.9, side: THREE.FrontSide }); rocks.castShadow = true; for (let k = 0; k < 90; k++) { let x, z; do { x = r(270, 692); z = r(-280, 590); } while (besideDitch(x, z).d < 34 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 14); const s = r(4, 11); rocks.setMatrixAt(k, _m.compose(_v.set(x, F + s * 0.2, z), _q.setFromAxisAngle(UP, r(0, 6)), _s.set(s * 1.3, s * 0.75, s))); rocks.setColorAt(k, _c.setHSL(0.1, 0.06, r(0.5, 0.68))); }
    return () => { let any = false; at.forEach((o, k) => { const f = meadow.fire[o.i], state = Math.abs(earth.h[o.cell] - BASE) > 4 ? 3 : f < 0 ? 2 : f > 0 ? 1 : 0; if (state === o.was) return; o.was = state; any = true; mesh.setMatrixAt(k, _m.compose(_v.set(o.x, F, o.z), _q.setFromAxisAngle(UP, o.a), _s.set(o.s, state === 3 ? 0 : o.s * (state === 2 ? 0.2 : 0.8), o.s))); mesh.setColorAt(k, state === 2 ? _c.setHex(0x1a1512) : state === 1 ? _c.setHex(0x8a4a1c) : _c.setHSL(0.135, 0.44, 0.42 + 0.1 * (o.s - 0.9))); }); if (any) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; } };
}

// --- Quails ----------------------------------------------------------------------------------------------------------------------------------------
function makeQuails(site, i) {
    const birds = [0, 1, 2, 3].map(k => { const m = M.quail(k); scene.add(m.root); return { ...m, x: QUAILS[i].x + (k % 2 ? 11 : -9) * (k ? 1.2 : 0), z: QUAILS[i].z + (k > 1 ? 13 : -8) * (k ? 1 : 0), yaw: k, hop: k }; }), home = { x: PLOT.x + (i - 1) * 24, z: PLOT.z + 40 - i * 22 }; let t = i * 40, alarm = 0;
    const me = {
        i, x: QUAILS[i].x, z: QUAILS[i].z, away: false, there: false, block: { x: QUAILS[i].x, z: QUAILS[i].z, r: 24 },
        /** The horn sends them off, to the green corner. */
        goes() { if (me.away) return; me.away = true; me.block.x = 1e6; _playFarm('squeak'); for (let k = 0; k < 8; k++) emit(PUFF, me.x + rnd(-14, 14), F + 16, me.z + rnd(-14, 14), { vx: rnd(-30, 30), vy: rnd(20, 40), vz: rnd(-30, 30), life: 0.8, s0: 3, s1: 8, color: CHAFF, a: 0.6 }); },
        settle() { me.away = me.there = true; me.block.x = 1e6; birds.forEach((b, k) => { b.x = home.x + (k % 2 ? 10 : -8); b.z = home.z + (k > 1 ? 11 : -8); }); },
        step(dt) {
            t += dt; alarm = Math.max(0, alarm - dt); if (me.away && !me.there) { const d = Math.hypot(home.x - me.x, home.z - me.z) || 1, v = Math.min(d, 2.3 * dt); me.x += (home.x - me.x) / d * v; me.z += (home.z - me.z) / d * v; if (d < 4) me.there = true; }
            birds.forEach((b, k) => {
                const a = me.away && !me.there ? Math.atan2(home.x - me.x, home.z - me.z) : 0, tx = me.away ? me.x - Math.sin(a) * k * 17 + (me.there ? (k % 2 ? 10 : -8) : 0) : b.x, tz = me.away ? me.z - Math.cos(a) * k * 17 + (me.there ? (k > 1 ? 11 : -8) : 0) : b.z, dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz), v = Math.min(d, 3 * dt), runs = d > 2; if (runs) { b.x += dx / d * v; b.z += dz / d * v; b.yaw = turn(b.yaw, Math.atan2(dx, dz), 0.25 * dt); } else b.yaw += 0.01 * Math.sin(t * 0.03 + k * 2) * dt; b.hop += v * 0.3;
                b.root.position.set(b.x, F + (runs ? Math.abs(Math.sin(b.hop)) * 4 : Math.max(0, Math.sin(t * 0.06 + k * 1.7) - 0.8) * 8) + (me.away ? 0 : k ? 5 : 9), b.z); b.root.rotation.y = b.yaw; b.legs.forEach((l, s) => { l.rotation.x = runs ? Math.sin(b.hop * 2 + s * Math.PI) * 0.7 : 0; });
            });
        },
    };
    return me;
}

// --- The barn's roof ----------------------------------------------------------------------------------------------------------------------------------
function makeRoof() {
    const spots = [-96, -34, 34, 96].map(x => { const z = BARN.z + 42, y = roofAt(BARN.x + x, z), fire = new THREE.Group(), scorch = new THREE.Mesh(new THREE.CircleGeometry(30, 22).rotateX(-Math.PI / 2 + Math.atan2(BARN.top - BARN.wall, BARN.d / 2 + 16)), new THREE.MeshBasicMaterial({ color: 0x140c08, transparent: true, opacity: 0, depthWrite: false })); scorch.position.set(BARN.x + x, F + y + 5, z); scorch.renderOrder = 2; scorch.userData.noHit = true; scene.add(scorch, fire); fire.position.set(BARN.x + x, F + y, z); fire.visible = false; return { x: BARN.x + x, z, y, heat: 0, wet: 0, fire, scorch, at: new THREE.Vector3(BARN.x + x, F + y + 24, z) }; });
    let t = 0, puff = 0; const me = {
        spots, burn: 0, told: false, lit: () => spots.filter(o => o.heat > 0), damp: (x, z) => Math.max(0, ...spots.filter(o => Math.hypot(o.x - x, o.z - z) < THATCH.r).map(o => o.wet)),
        light(x, z) { const o = spots.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) <= Math.hypot(b.x - x, b.z - z) ? a : b)); if (o.wet > STRAW.wet) return false; if (!o.fire.children.length) { const m = brandFire(); o.fire.add(m); } o.heat = Math.max(o.heat, 0.4); _playCamp('alarm'); return true; },
        wets(x, z, dt) { for (const o of spots) if (Math.hypot(o.x - x, o.z - z) < JET.r + 22) { o.wet = Math.min(1, o.wet + dt / 40); if (o.heat > 0) { o.heat -= dt / THATCH.drinks; if ((puff -= dt) <= 0) { puff = 6; steam(o.x, F + o.y, o.z, 1); } if (o.heat <= 0) { o.heat = 0; steam(o.x, F + o.y, o.z, 12, 30); _playCamp('hiss'); } } } },
        clear() { me.burn = 0; for (const o of spots) o.heat = o.wet = 0; },
        step(dt) { t += dt; for (const o of spots) { o.wet = Math.max(0, o.wet - dt / THATCH.dries); if (o.heat > 0) { o.heat = Math.min(1, o.heat + dt / 700); me.burn = Math.min(1, me.burn + o.heat * dt / THATCH.burns); if (Math.random() < 0.3 * o.heat * dt) smoke(o.x, F + o.y + 40, o.z, 1.5); } o.fire.visible = o.heat > 0; if (o.fire.visible) o.fire.children[0].children.forEach((f, k) => { const s = 0.5 + 1.3 * o.heat; f.scale.set(s, s * (1 + 0.2 * Math.sin(t * 0.19 + k * 2)), s); }); o.scorch.material.opacity = Math.max(o.scorch.material.opacity, 0.75 * o.heat); } },
    }; return me;
}
/** Four flames side by side. */
function brandFire() { const g = new THREE.Group(); for (let k = 0; k < 4; k++) { const b = brand(), f = b.children.at(-1); f.position.set((k - 1.5) * 13, 0, k % 2 ? 7 : -5); f.rotation.set(0, k, 0); f.scale.setScalar(1.6); g.add(f); } return g; }

// --- All of it -----------------------------------------------------------------------------------------------------------------------------------------------
export function createSite() {
    const wheat = newWheat(), meadow = newMeadow(), earth = newEarth(), water = newWater(earth), kind = new Uint8Array(wheat.n), belt = [], plot = [], south = [];
    for (let i = 0; i < wheat.n; i++) { const x = wheat.x(i), z = wheat.z(i); if (z > BELT.z0 && z < BELT.z1) belt.push(i); if (z < BELT.z0 && !inPlot(x, z)) south.push(i); if (inPlot(x, z) && Math.hypot(x - PLOT.x, z - PLOT.z) > PLOT.keep) plot.push(i); }
    const site = { wheat, meadow, earth, water, kind, hits: 0, shoved: 0, straws: [], pace: { wheat: 1, meadow: 0.03 }, shade: { value: new THREE.Vector4(0, 0, 60, 0) }, wetter: null }, looks = crop(site), furrow = furrows(), ground = stones(site), grass = dryGrass(site), wets = waterMesh(earth, water), flames = [blaze(wheat, 1.3), blaze(meadow, 1.2)]; earth.clean();
    shovel.field = earth; shovel.base = BASE;

    // --- The belt
    const cutTo = (i, k) => { if (kind[i] >= k) return false; kind[i] = k; wheat.fuel[i] = k === PLOUGHED ? 0 : Math.min(wheat.fuel[i], POOR); return true; };
    function under(x, z, yaw, half, reach, fn) { const s = Math.sin(yaw), c = Math.cos(yaw), far = Math.hypot(half, reach) + CELL; let n = 0; for (let a = -Math.ceil(far / CELL); a <= Math.ceil(far / CELL); a++) for (let b = -Math.ceil(far / CELL); b <= Math.ceil(far / CELL); b++) { const i = wheat.at(x + a * CELL, z + b * CELL); if (i < 0) continue; const dx = wheat.x(i) - x, dz = wheat.z(i) - z; if (Math.abs(dx * c - dz * s) <= half && Math.abs(dx * s + dz * c) <= reach && fn(i)) n++; } return n; }
    site.mow = t => { const x = t.x + Math.sin(t.heading) * HEADER.at, z = t.z + Math.cos(t.heading) * HEADER.at, n = under(x, z, t.heading, HEADER.half, 13, i => wheat.fire[i] <= 0 && cutTo(i, STUBBLE)); if (n) for (let k = 0; k < 4; k++) emit(SPARK, x + rnd(-40, 40), F + 14, z + rnd(-12, 12), { vx: rnd(-26, 26), vy: rnd(20, 60), vz: rnd(-26, 26), g: 80, drag: 1, life: 0.9, s0: 2.2, color: CHAFF }); return n; };
    site.plough = (t, dt) => { const x = t.x + Math.sin(t.heading) * PLOUGH.at, z = t.z + Math.cos(t.heading) * PLOUGH.at, here = wheat.at(x, z); if (here < 0 || kind[here] === STANDING || Math.abs(t.v) < 0.15) return 0; const n = under(x, z, t.heading, PLOUGH.half, 13, i => kind[i] === STUBBLE && cutTo(i, PLOUGHED)); furrow(x, z, t.heading); if (Math.random() < 0.7 * dt) emit(PUFF, x + rnd(-24, 24), F + 4, z + rnd(-24, 24), { vx: rnd(-12, 12), vy: rnd(10, 22), vz: rnd(-12, 12), g: 40, life: 0.8, s0: 3, s1: 8, color: EARTH, a: 0.6 }); return n; };
    /** Everything that is left of the belt is mown. */
    site.mowRest = () => { for (const i of belt) cutTo(i, STUBBLE); };
    /** Where the fire could still come through, if it had all the time in the world: from the belt's northern edge through whatever burns. */
    const { nx } = WHEAT, seen = new Uint8Array(wheat.n), rows = [Math.round((BELT.z0 - WHEAT.z0) / CELL), Math.round((BELT.z1 - WHEAT.z0) / CELL) - 1], burns = i => wheat.fuel[i] > 0 && wheat.fire[i] >= 0;
    site.tight = () => { seen.fill(0); const list = []; for (let a = 0; a < nx; a++) { const i = rows[1] * nx + a; if (burns(i)) { seen[i] = 1; list.push(i); } } for (let k = 0; k < list.length; k++) { const i = list[k], a = i % nx, b = (i - a) / nx; if (b === rows[0]) return false; for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) { const c = a + p, d = b + q, j = d * nx + c; if (c >= 0 && c < nx && d >= rows[0] && d <= rows[1] && !seen[j] && burns(j)) { seen[j] = 1; list.push(j); } } } return true; };
    /** Columns without bare earth, or that do not hang together with the one before. */
    site.openAt = () => { const out = []; let last = null; for (let a = 0; a < nx; a++) { const bare = []; for (let b = rows[0]; b <= rows[1]; b++) if (!burns(b * nx + a)) bare.push(b); if (!bare.length || (last?.length && !bare.some(b => last.includes(b)))) { const b = bare[0] ?? last?.[Math.floor(last.length / 2)] ?? Math.round((rows[0] + rows[1]) / 2); out.push({ a, x: wheat.x(a), z: wheat.z(b * nx) }); } last = bare.length ? bare : last; } return out; };
    Object.defineProperties(site, { mown: { get: () => belt.filter(i => kind[i] > STANDING || wheat.fire[i] < 0).length / belt.length }, saved: { get: () => south.filter(i => wheat.fire[i] >= 0).length / south.length } });
    site.standing = () => belt.filter(i => kind[i] === STANDING && wheat.fire[i] >= 0);
    const flags = []; for (let a = 2; a < nx; a += 4) { const m = M.flag(); m.root.position.set(wheat.x(a), F, BELT.z0 - 12); scene.add(m.root); flags.push({ ...m, a }); }
    let flagged = 0; const flagsStep = () => { flagged = (flagged + 1) % 20; if (!flagged) { const open = new Set(site.openAt().map(o => o.a)); for (const o of flags) o.cloth.material.color.setHex([0, 1, 2, 3].some(k => open.has(o.a - 2 + k)) ? 0xe8402f : 0x39b85a); } const t = performance.now() / 430; for (const o of flags) o.cloth.rotation.y = 0.35 * Math.sin(t + o.a); };

    // --- The ditch
    const deepAt = s => { const p = onDitch(s); return earth.mean(p.x, p.z, 11) < LEVEL - 6; }, stakes = [];
    /** What is left of a plug once it is dug through: the water washes it away. */
    const wash = o => { o.done = true; for (const k of [-34, 0, 34]) { const p = onDitch(o.s + k); earth.scoop({ ...p, heading: o.s > DITCH.corner ? 0 : Math.PI / 2, half: 13, long: 20, to: BASE - 20 }); } };
    site.plugs = PLUGS.map(o => ({ ...o, done: false, at: new THREE.Vector3(o.x, F + 50, o.z) }));
    site.plugs.forEach((o, i) => { for (const side of [-1, 1]) { const m = M.flag(), z = i < 4; m.root.position.set(o.x + (z ? 0 : side * 48), F, o.z + (z ? side * 48 : 0)); scene.add(m.root); stakes.push({ ...m, o }); } });
    site.flooded = (from, to) => { for (let s = from; s <= to; s += 16) { const p = onDitch(s); if (water.deep(p.x, p.z) < 1) return false; } return true; };
    /** The nearest place where one can fill up. */
    const spring = { x: POND.x, z: POND.z, r: 100 }; site.spring = () => { let best = null, low = Infinity; for (let s = DITCH.from; s <= DITCH.long; s += 20) { const p = onDitch(s), d = Math.hypot(p.x - truck.t.x, p.z - truck.t.z); if (d < low && water.deep(p.x, p.z) > 1) { low = d; best = p; } } if (best) { spring.x = best.x; spring.z = best.z; } return spring; };
    const damp = () => { for (let i = 0; i < meadow.n; i++) { const x = meadow.x(i), z = meadow.z(i); if (meadow.fuel[i] && besideDitch(x, z).d < CELL * 0.75 && water.deep(x, z) > 1) { if (meadow.fire[i] > 0) steam(x, F + 6, z, 4); meadow.water(x, z, 4, 1); } } };
    /** What was tipped out beside the ditch is raked flat, so that nobody drives through it. */
    site.rake = () => { let any = false; for (let i = 0; i < earth.h.length; i++) if (earth.h[i] > BASE + 1) { earth.h[i] = BASE; any = true; } if (any) ground.draw(0, earth.nz - 1); };
    const blocks = Array.from({ length: Math.floor((DITCH.long - 40) / 26) }, (_, k) => ({ ...onDitch(52 + k * 26), r: 25 }));

    // --- The yard
    site.quails = QUAILS.map((_, i) => makeQuails(site, i)); const roof = site.barn = makeRoof(), hands = grandpa(); hands.root.position.set(110, F + 8, -470); hands.root.rotation.y = 0.2; hands.root.scale.setScalar(0.8); scene.add(hands.root);
    const park = (id, m, size) => { m.root.scale.setScalar(size); m.root.position.set(PARKED[id][0], F, PARKED[id][1]); m.root.rotation.y = 0.3; scene.add(m.root); return m.root; }, tractor = ciapek(), blade = ploughModel(); blade.root.position.set(0, 20, -52); blade.root.rotation.x = 0.22; tractor.root.add(blade.root);
    const parked = { combine: park('combine', bison(), 0.34), tractor: park('tractor', tractor, 0.62), excavator: park('excavator', digger(), 1), firetruck: park('firetruck', engine(), 1) }; site.rides = null;
    site.sheaf = M.sheaf(); site.sheaf.root.position.set(PLOT.x, F, PLOT.z); scene.add(site.sheaf.root);
    site.plot = { left: () => plot.filter(i => kind[i] === STANDING), get share() { return 1 - site.plot.left().length / plot.length; } };

    // --- Burning straw
    const spare = []; site.straw = (x, z, onRoof = false) => {
        const o = { x, z, roof: onRoof, t: STRAW.flies, at: new THREE.Vector3(x, F + (onRoof ? roofAt(x, z) + 20 : 40), z) }, m = spare.pop() ?? brand(); m.scale.setScalar(1.5); site.straws.push(o); warn(x, z, STRAW.r, STRAW.flies, undefined, onRoof ? roofAt(x, z) + 9 : 0, onRoof ? Math.atan2(BARN.top - BARN.wall, BARN.d / 2 + 16) : 0); if (site.straws.length % 2) _playCamp('fling');
        lob(m, _v.set(x + rnd(-120, 120), F + 60, 330), _w.set(x, F + (onRoof ? roofAt(x, z) : 4), z), { time: STRAW.flies, up: 190, gone: q => spare.push(q), land() {
            site.straws.splice(site.straws.indexOf(o), 1); const wet = onRoof ? roof.damp(x, z) : wheat.damp(x, z); if (wet > STRAW.wet) { steam(x, F + 8 + (onRoof ? roofAt(x, z) : 0), z, 7, 24); _playCamp('fizz'); site.fizzled = (site.fizzled ?? 0) + 1; return; }
            _playCamp('thump'); if (onRoof) roof.light(x, z); else for (const [a, b] of [[0, 0], [CELL, 0], [0, -CELL]]) wheat.light(x + a, z + b);
        } });
    };

    site.calm = () => { clearLobs(); site.straws.length = 0; };

    // --- Stages
    const light = (g, list) => { for (const [x, z] of list) g.light(x, z); };
    /** The fire as it is at first: a line of it at the far end of the field. */
    site.kindle = () => { wheat.fire.fill(0); wheat.burning = []; wheat.version++; light(wheat, Array.from({ length: 23 }, (_, k) => [-690 + k * 40, 590 - 18 * Math.abs(Math.sin(k * 1.3))])); };
    site.kindleMeadow = () => { meadow.fire.fill(0); meadow.burning = []; meadow.version++; light(meadow, Array.from({ length: 11 }, (_, k) => [290 + k * 40, 590 - 18 * Math.abs(Math.sin(k * 1.3 + 1))])); };
    const burnt = (g, over) => { for (let i = 0; i < g.n; i++) if (g.fuel[i] && g.z(i) > over && g.fire[i] >= 0) g.fire[i] = -1; g.burning = g.burning.filter(i => g.fire[i] > 0); g.version++; };
    site.sprung = n => {
        if (n > 0) { for (const o of site.quails) o.settle(); if (!site.tight()) { site.mowRest(); for (let a = 0; a < nx; a++) for (let b = 0; b < 3; b++) cutTo((rows[0] + 3 + b) * nx + a, PLOUGHED); } }
        if (n > 1) { burnt(wheat, BELT.z1 - 60); for (const o of site.plugs) if (!o.done) wash(o); for (let k = 0; k < 900 && !site.flooded(DITCH.from, DITCH.long - 20); k++) water.step(); site.rake(); damp(); burnt(meadow, POND.z + 14); }
        if (n > 2) { site.pace.wheat = 1; wheat.burning.length = 0; for (let i = 0; i < wheat.n; i++) if (wheat.fire[i] > 0) wheat.fire[i] = -1; roof.clear(); }
    };
    const spray = (x, z, dt, y) => { if (y < 20) wheat.water(x, z, JET.r + 6, dt / 16); else roof.wets(x, z, dt); site.wetter?.(x, z, dt, y); };
    site.arm = rig => { rig.clear(); if (rig !== shovel) rig.blocks.push(...blocks, { x: POND.x, z: POND.z, r: POND.r }); if (rig === shovel) rig.quiet = true; if (rig === truck) { rig.ditch = true; rig.over = roofAt; rig.onSpray = spray; rig.pump = spring; } if (rig === farm) for (const o of site.quails) rig.blocks.push(o.block); };
    /** Florian has come too close to something hot. */
    site.scorch = (x, z, share) => { if (site.shoved > 0) return false; const dx = truck.t.x - x, dz = truck.t.z - z, d = Math.hypot(dx, dz) || 1; site.shoved = 60; site.hits++; truck.shove(dx / d * 3.4, dz / d * 3.4); truck.spill(share); truck.up = false; steam(truck.t.x, F + 40, truck.t.z, 10, 40); _playCamp('ouch'); return true; };
    site.kindle(); site.kindleMeadow(); looks(); grass();
    let odd = 0, t = 0, trickle = 0, calm = 0, shown = -1;
    site.step = dt => {
        t += dt; sway.value = t * 0.03; site.shoved -= dt; wheat.step(dt * site.pace.wheat); meadow.step(dt * site.pace.meadow); odd = (odd + 1) % 24; for (const f of flames) f(dt); if (odd % 6 === 0) looks(); if (odd === 9 && site.rides === 'excavator') for (const o of site.plugs) if (!o.done && [-22, -11, 0, 11, 22].every(k => deepAt(o.s + k))) wash(o); if (odd === 3) { damp(); grass(); site.spring(); if (meadow.version !== shown || meadow.burning.length) { shown = meadow.version; ground.draw(0, earth.nz - 1); } }
        earth.settle(2); const d = earth.dirty; if (d) { ground.draw(d.b0, d.b1); calm = 0; earth.clean(); } calm = water.moving < 1.5 ? calm + 1 : 0; if (calm < 240 || odd % 4 === 0) { water.step(); if (calm < 240) water.step(); } if (odd % (calm < 240 ? 2 : 4) === 0) wets(dt * (calm < 240 ? 2 : 4)); if (water.moving > 14 && (trickle -= dt) <= 0) { trickle = 26; _playDig('trickle'); }
        for (const o of site.quails) o.step(dt); roof.step(dt); flagsStep(); if (odd === 7) for (const o of stakes) o.cloth.material.color.setHex(o.o.done ? 0x39b85a : 0xe8402f); stepLobs(dt);
        for (const [id, root] of Object.entries(parked)) root.visible = site.rides !== id; hands.root.position.y = F + 12 + Math.abs(Math.sin(t * 0.06)) * (roof.lit().length ? 7 : 1); hands.root.rotation.y = 0.2 + 0.3 * Math.sin(t * 0.01);
    };
    /** Rain at last: it falls where the player looks, and puts out whatever still burns. */
    let drops = null; site.rain = dt => {
        if (!drops) { const P = []; for (let k = 0; k < 700; k++) { const x = rnd(-420, 420), y = rnd(0, 400), z = rnd(-420, 420); P.push(x, y, z, x - 2, y + 17, z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); drops = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xc4e2f4, transparent: true, opacity: 0.6, depthWrite: false })); drops.frustumCulled = false; drops.userData.noHit = true; scene.add(drops); }
        const P = drops.geometry.attributes.position; for (let k = 0; k < P.count; k += 2) { let y = P.getY(k) - 11 * dt; if (y < 0) y += 400; P.setY(k, y); P.setY(k + 1, y + 17); } P.needsUpdate = true; drops.position.set(camera.position.x, F, camera.position.z); for (const i of wheat.burning.slice()) if (Math.random() < 0.03 * dt) wheat.water(wheat.x(i), wheat.z(i), CELL, 1);
    };
    site.glint = (x, y, z, color = [1, 0.85, 0.4], n = 18) => sparkle(_v.set(x, y, z), color, n);
    return site;
}
