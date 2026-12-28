/**
 * What happens in the scout camp, apart from the order it happens in (camp.js) and the Bonfiend (campBonfiend.js).
 *
 *   createSite()        → site
 *     grass             the meadow (sim/grassFire.js); one mesh, its tufts and its flames follow it
 *     left              the three campfires somebody has left burning (makeEmbers): heat 1 … 0, out
 *     tents             the five (makeTent): burn 0 … 1, lit: burning by itself, gone
 *     piles             the wood (makePile): wet 0 … 1, `meals` eaten
 *     sparks            on two legs, through the meadow: spark(x, z), stop() · sparkEvery: who leaves some behind
 *     scouts            one for every tent (makeScout): mode 'sleep' | 'out' | 'carry' | 'sit'
 *     fiend             the model in the glade; who moves it is campBonfiend.js, from the first second on
 *     block             where he stands in Florian's way
 *     wetter            (x, z, dt, y): told of every drop, for the boss
 *     arm()             a stage begins: Florian's strings are the site's again
 *     save(), load(s)   grass and tents, for the stage that can be lost
 *     lost, saved, hits
 *     step(dt)          everything that moves by itself
 *   steam(x, y, z, n), smoke(…)
 */
import { _playCamp } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { JET, rig } from '../../player/vehicles/firetruck.js';
import { canvasTexture, noise, speckle, stream } from '../../world/roomKit.js';
import { flexTube } from '../hose.js';
import { EMBERS, HOME, LEFT, PILE, PILES, PUMP, RING, SHORE, TENT, TENTS, TOWER, newGrass } from './campMap.js';
import * as M from './campModels.js';
import { stepLobs } from './lobs.js';
import { clamp01, rnd } from './spaceKit.js';

const F = groundLevel, COOL = [0.7, 0.9, 1], STEAM = [0.9, 0.92, 0.95], SMOKE = [0.2, 0.18, 0.2], FLAMES = 640, _v = new THREE.Vector3();
/** A campfire: how many frames of water it takes, and how many it needs to come back. A pile: how soon it is wet, how long it stays so. */
export const EMBER = Object.freeze({ drinks: 245, back: 1500 }), WOOD = Object.freeze({ soaks: 84, dries: 4200, wet: 0.5 });
/** A tent: how long the grass beside it has to burn, how long it burns by itself, how long it stays wet. */
export const CLOTH = Object.freeze({ takes: 1000, burns: 1260, lit: 0.34, dries: 1500 });
/** A spark: how long it rests, how far it hops, every how many hops it sets something on fire, when it becomes two, how many there can be. */
export const SPARKS = Object.freeze({ rests: [70, 120], hop: [50, 85], flies: 30, lights: 2, splits: 840, most: 12 });
/** A bucket: how much of the tank, how fast he runs with it. */
export const BUCKET = Object.freeze({ holds: 0.1, pace: 1.9 });
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from)));
export const steam = (x, y, z, n, v = 16) => { for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-14, 14), y + rnd(0, 10), z + rnd(-14, 14), { vx: rnd(-v, v), vy: rnd(24, 52), vz: rnd(-v, v), life: rnd(0.8, 1.6), s0: 5, s1: 22, color: STEAM, a: 0.5, drag: 0.6 }); };
export const smoke = (x, y, z, s = 1) => emit(PUFF, x, y, z, { vx: rnd(-6, 6), vy: rnd(26, 44), vz: rnd(4, 16), life: rnd(1.4, 2.4), s0: 5 * s, s1: 26 * s, color: SMOKE, a: 0.32, drag: 0.3 });
/** What nobody walks or hops through: [x, z, r]. */
export const SOLID = [...TENTS.map(o => [o.x, o.z, TENT.r]), [RING.x, RING.z, RING.r], ...PILES.map(o => [o.x, o.z, PILE.r]), ...LEFT.map(o => [o.x, o.z, EMBERS.r]), [TOWER.x, TOWER.z, TOWER.r]];
/** Pushes o out of all that, r wide, and a little to one side, so that nobody walks on the spot. */
export function clearOf(o, r, skip = null) { for (const [x, z, q] of SOLID) { if (skip && x === skip.x && z === skip.z) continue; const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1, deep = q + r - d; if (deep > 0) { o.x += dx / d * deep + dz / d * deep * 0.5; o.z += dz / d * deep - dx / d * deep * 0.5; } } }

// --- The meadow ----------------------------------------------------------------------------------------------------------------------
function meadow(grass) {
    const { n, nx, nz } = grass, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix = [], own = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
        const x = grass.x(i), z = grass.z(i), k = noise(x / 90 + 7, z / 90 + 3), q = 0.9 + 0.2 * noise(x / 36 + 40, z / 36 + 9), s = clamp01((x - SHORE + 26 + 20 * noise(z / 60, 4)) / 40), bare = grass.fuel[i] ? 0 : 1 - s; pos.set([x, F + 0.4, z], i * 3); nor[i * 3 + 1] = 1; uv.set([x / 130, z / 130], i * 2);
        const g = [0.62 + 0.2 * k, 0.66 + 0.06 * k, 0.24 + 0.06 * k], e = [0.6, 0.48, 0.32], b = [0.86, 0.76, 0.55]; for (let j = 0; j < 3; j++) own[i * 3 + j] = q * ((g[j] * (1 - bare) + e[j] * bare) * (1 - s) + b[j] * s);
    }
    // Its edge reaches as far as the lawn round about, so that no gap shows
    for (let i = 0; i < n; i++) { const a = i % nx, b = (i - a) / nx; if (!a) pos[i * 3] -= 8; if (a === nx - 1) pos[i * 3] += 8; if (!b) pos[i * 3 + 2] -= 8; if (b === nz - 1) pos[i * 3 + 2] += 8; }
    for (let b = 0; b < nz - 1; b++) for (let a = 0; a < nx - 1; a++) { const i = b * nx + a; ix.push(i, i + nx, i + 1, i + 1, i + nx, i + nx + 1); }
    const map = canvasTexture(512, 512, (c, w, h) => { const r = stream(6); c.fillStyle = '#d8d8c8'; c.fillRect(0, 0, w, h); speckle(c, w, h, r, 7000, ['rgba(90,100,60,0.22)', 'rgba(255,255,240,0.4)', 'rgba(70,80,46,0.16)'], 0.6, 2.4); for (let i = 0; i < 1900; i++) { c.strokeStyle = ['rgba(80,90,50,0.35)', 'rgba(255,250,214,0.45)'][i % 2]; c.lineWidth = 1.3; const x = r(0, w), y = r(0, h); c.beginPath(); c.moveTo(x, y); c.lineTo(x + r(-4, 4), y - r(5, 12)); c.stroke(); } }, [1, 1]);
    const geo = new THREE.BufferGeometry(), C = new THREE.BufferAttribute(col, 3); C.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', C); geo.setIndex(ix);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.92, metalness: 0 })); mesh.receiveShadow = true; mesh.userData.noHit = true; mesh.frustumCulled = false; scene.add(mesh);
    // Tufts: green, dark when wet, black stubble when it has burnt
    const r = stream(17), blade = []; for (let k = 0; k < 7; k++) { const a = k * 0.9, l = 9 + (k % 3) * 4, x = Math.sin(a), z = Math.cos(a); blade.push(x * 1.6 - z, 0, z * 1.6 + x, x * 1.6 + z, 0, z * 1.6 - x, x * (4 + k % 2 * 3), l, z * (4 + k % 2 * 3)); }
    const tuft = new THREE.BufferGeometry(); tuft.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3)); tuft.computeVertexNormals(); const at = []; for (let k = 0; k < 9000 && at.length < 2100; k++) { const x = r(-600, SHORE), z = r(-550, 550), i = grass.at(x, z); if (i >= 0 && grass.fuel[i] > 0.75) at.push({ x, z, i, yaw: r(0, 6), s: r(0.7, 1.4), tone: r(-0.04, 0.04), l: r(0.3, 0.44), was: -1 }); }
    const tufts = new THREE.InstancedMesh(tuft, new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }), at.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), c = new THREE.Color(); tufts.userData.noHit = true; tufts.frustumCulled = false; tufts.receiveShadow = true; scene.add(tufts);
    return () => {
        const { wet, fire } = grass;
        for (let i = 0; i < n; i++) {
            const j = i * 3, w = Math.min(1, wet[i] * 1.3), f = fire[i]; let a = own[j], b = own[j + 1], d = own[j + 2];
            if (f < 0) { const k = 0.8 + 0.5 * ((i * 7) % 5) / 5; a = 0.15 * k; b = 0.125 * k; d = 0.115 * k; } else if (f > 0) { const k = Math.min(1, f / 240); a = a * (1 - k) + 0.42 * k; b = b * (1 - k) + 0.16 * k; d = d * (1 - k) + 0.06 * k; }
            col[j] = a * (1 - 0.72 * w); col[j + 1] = b * (1 - 0.42 * w); col[j + 2] = d * (1 - 0.3 * w) + 0.26 * w * (f < 0 ? 0.4 : 1);
        }
        C.needsUpdate = true; let moved = false, any = false;
        at.forEach((o, k) => { const f = fire[o.i], state = f < 0 ? 2 : f > 0 ? 3 : wet[o.i] > 0.3 ? 1 : 0; if (state === o.was) return; const small = state === 2; if (o.was < 0 || small !== (o.was === 2)) { tufts.setMatrixAt(k, m.compose(_v.set(o.x, F, o.z), q.setFromAxisAngle(up, o.yaw), s.set(o.s, o.s * (small ? 0.35 : 1), o.s))); moved = true; } o.was = state; any = true; tufts.setColorAt(k, state === 2 ? c.setHex(0x191512) : state === 3 ? c.setHex(0x8a4a1c) : c.setHSL(0.2 + o.tone + (state === 1 ? 0.12 : 0), 0.5, o.l * (state === 1 ? 0.55 : 1))); });
        if (moved) tufts.instanceMatrix.needsUpdate = true; if (any) tufts.instanceColor.needsUpdate = true;
    };
}
/** Every cell that burns has a flame, and a glow on the ground under it. */
export function blaze(grass, big = 1) {
    const flames = new THREE.InstancedMesh(M.flame(), M.flameLook(), FLAMES), glows = new THREE.InstancedMesh(M.glow(), M.glowLook(), FLAMES), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), none = new THREE.Quaternion(); let t = 0, crack = 0;
    for (const o of [flames, glows]) { o.frustumCulled = false; o.userData.noHit = true; o.count = 0; scene.add(o); } glows.renderOrder = 1;
    return dt => {
        t += dt; const hot = grass.burning, n = Math.min(FLAMES, hot.length);
        for (let k = 0; k < n; k++) {
            const i = hot[k], f = grass.fire[i], size = Math.min(1, f / 60) * Math.min(1, (430 - f) / 110), a = i * 2.399, x = grass.x(i) + Math.sin(a) * 4.5, z = grass.z(i) + Math.cos(a * 1.7) * 4.5, h = Math.max(0.05, size) * (27 + (i * 37) % 17) * (1 + 0.2 * Math.sin(t * 0.21 + a)), w = (15 + 9 * size) * big;
            flames.setMatrixAt(k, m.compose(_v.set(x, F, z), q.setFromAxisAngle(up, a + 0.5 * Math.sin(t * 0.07 + a)), s.set(w * 1.15, h * big, w * 1.15))); glows.setMatrixAt(k, m.compose(_v.set(x, F + 1.2, z), none, s.set(40 * size + 4, 1, 40 * size + 4)));
        }
        flames.count = glows.count = n; if (!n) return; flames.instanceMatrix.needsUpdate = glows.instanceMatrix.needsUpdate = true;
        if (Math.random() < Math.min(0.7, 0.08 + n / 160) * dt) { const i = hot[Math.floor(Math.random() * hot.length)]; smoke(grass.x(i), F + 24, grass.z(i)); } if (Math.random() < Math.min(0.4, n / 200) * dt) { const i = hot[Math.floor(Math.random() * hot.length)]; emit(SPARK, grass.x(i), F + 20, grass.z(i), { vx: rnd(-14, 14), vy: rnd(30, 60), vz: rnd(0, 30), life: 1.1, s0: 2.2, s1: 0.6, color: [1, 0.6, 0.2], a: 0.9 }); }
        if ((crack -= dt) <= 0) { crack = Math.max(9, 60 - n * 0.4) * rnd(0.6, 1.4); _playCamp('crackle'); }
    };
}

// --- What stands in it -------------------------------------------------------------------------------------------------------------------
function makeEmbers(i) {
    const { x, z } = LEFT[i], m = M.embers(); m.root.position.set(x, F, z); m.root.rotation.y = i * 1.3; scene.add(m.root); let t = i * 40, puff = 0;
    const me = {
        i, x, z, heat: 1, out: false, at: new THREE.Vector3(x, F + 60, z),
        wets(wx, wz, dt) { if (me.out || Math.hypot(wx - x, wz - z) > JET.r + 12) return; me.heat -= dt / EMBER.drinks; me.cool = 90; if ((puff -= dt) <= 0) { puff = 5; steam(x, F + 14, z, 1); } if (me.heat > 0) return; me.heat = 0; me.out = true; m.fire.visible = false; steam(x, F + 8, z, 18, 40); _playCamp('hiss'); sparkle(_v.set(x, F + 30, z), COOL, 14); },
        step(dt) { t += dt; if (me.out) { if (Math.random() < 0.02 * dt) smoke(x, F + 12, z, 0.6); return; } me.cool = Math.max(0, (me.cool ?? 0) - dt); if (!me.cool) me.heat = Math.min(1, me.heat + dt / EMBER.back); const k = 0.35 + 0.75 * me.heat; m.fire.children.forEach((f, j) => { f.scale.set(k, k * (1 + 0.16 * Math.sin(t * 0.17 + j * 1.9) + 0.07 * Math.sin(t * 0.41 + j)), k); f.rotation.y = 0.4 * Math.sin(t * 0.05 + j); }); if (Math.random() < 0.05 * dt) smoke(x, F + 44, z, 0.7); },
    };
    return me;
}
function makeTent(site, i) {
    const { x, z } = TENTS[i], m = M.tent(i), blazes = M.embers().fire; m.root.position.set(x, F, z); m.root.rotation.y = Math.atan2(-x, 60 - z); blazes.position.set(0, 26, 0); blazes.visible = false; m.root.add(blazes); scene.add(m.root); const cloth = m.canvas.material, char = new THREE.Color(0x3a2a22), dry = new THREE.Color(0xffffff), damp = new THREE.Color(0x9aa8b8); let t = i * 31;
    const me = {
        i, x, z, burn: 0, wet: 0, gone: false, at: new THREE.Vector3(x, F + 76, z), get lit() { return !me.gone && me.burn >= CLOTH.lit; }, safe: false,
        wets(wx, wz, dt) { if (me.gone || Math.hypot(wx - x, wz - z) > JET.r + TENT.r) return; const was = me.lit; me.wet = Math.min(1, me.wet + dt / 26); me.burn = Math.max(0, me.burn - dt / 60); if (was && !me.lit) { steam(x, F + 40, z, 14, 34); _playCamp('hiss'); } },
        set(burn, gone) { me.burn = burn; me.gone = gone; m.canvas.visible = !gone; m.lamp.visible = !gone; m.poles.material.color.setHex(gone ? 0x2c2422 : 0xffffff); blazes.visible = false; },
        step(dt) {
            t += dt; if (me.gone) { if (Math.random() < 0.03 * dt) smoke(x + rnd(-20, 20), F + 10, z + rnd(-20, 20), 0.8); return; } me.wet = Math.max(0, me.wet - dt / CLOTH.dries);
            if (!me.safe && me.wet < 0.2) { const k = site.grass.near(x, z, TENT.r + 34); me.burn += k ? Math.min(1, 0.4 + k / 8) * dt / CLOTH.takes : 0; if (me.lit) me.burn += dt / CLOTH.burns; else if (!k) me.burn = Math.max(0, me.burn - dt / 900); }
            if (me.lit && !me.told) { me.told = true; _playCamp('alarm'); site.scouts[i].wakes(); } if (me.burn >= 1) { me.set(1, true); steam(x, F + 20, z, 8); for (let k = 0; k < 14; k++) smoke(x + rnd(-30, 30), F + rnd(10, 50), z + rnd(-30, 30), 1.4); _playCamp('collapse'); return; }
            const b = clamp01(me.burn / 1.1); cloth.color.lerpColors(dry, damp, me.wet).lerp(char, b); blazes.visible = me.burn > 0.08; if (blazes.visible) { const s = 0.6 + 1.6 * b; blazes.children.forEach((f, j) => { f.scale.set(s, s * (1 + 0.2 * Math.sin(t * 0.19 + j * 2)), s); f.position.x = (j - 1.5) * 13; }); if (Math.random() < 0.3 * b * dt) smoke(x, F + 70, z, 1.3); } m.lamp.material.color.setHex(Math.sin(t * 0.11) > -0.9 ? 0xffd88a : 0xf0c070);
        },
    };
    return me;
}
function makePile(i) {
    const { x, z } = PILES[i], m = M.pile(); m.root.position.set(x, F, z); m.root.rotation.y = i * 1.1 + 0.4; scene.add(m.root); const dry = new THREE.Color(0xffffff), damp = new THREE.Color(0x55708c); let shown = -1;
    const me = {
        i, x, z, wet: 0, meals: 0, at: new THREE.Vector3(x, F + 66, z), get soaked() { return me.wet >= WOOD.wet; },
        wets(wx, wz, dt) { if (Math.hypot(wx - x, wz - z) > JET.r + PILE.r) return; const was = me.soaked; me.wet = Math.min(1, me.wet + dt / WOOD.soaks); if (!was && me.soaked) { me.wet = 1; _playCamp('soak'); sparkle(_v.set(x, F + 50, z), COOL, 12); } },
        eaten() { me.meals++; m.logs.forEach((o, k) => { o.visible = k < 10 - Math.min(3, me.meals) * 2; }); },
        step(dt) { me.wet = Math.max(0, me.wet - dt / WOOD.dries); const k = me.wet < 0.02 ? 0 : Math.round(me.wet * 20) / 20; if (k !== shown) { shown = k; for (const o of m.logs) { o.material.color.lerpColors(dry, damp, k); o.material.roughness = 0.9 - 0.6 * k; } } if (me.soaked && Math.random() < 0.05 * dt) emit(PUFF, x + rnd(-24, 24), F + rnd(10, 36), z + rnd(-24, 24), { vy: -14, g: 40, life: 0.6, s0: 1.8, s1: 1.2, color: COOL, a: 0.7 }); },
    };
    return me;
}
function makeSpark(site, x, z, from = null) {
    const m = M.spark(); scene.add(m.root); let hop = null, rest = rnd(20, 60), t = rnd(0, 90), hops = 0, age = rnd(-120, 120), yaw = rnd(0, 6), y = 0; const me = { x, z, dead: false, at: new THREE.Vector3() }; const { grass } = site;
    const leap = (tx, tz, up = 34, time = SPARKS.flies) => { hop = { x: me.x, z: me.z, tx, tz, up, y, t: 0, time }; yaw = Math.atan2(tx - me.x, tz - me.z); }; if (from) { me.x = from.x; me.z = from.z; y = from.y; leap(x, z, 60, 44); }
    /** On towards the nearest tent that still stands, but not straight. */
    function next() {
        const goal = site.tents.filter(o => !o.gone).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0] ?? { x: 0, z: 400 }, a = Math.atan2(goal.x - me.x, goal.z - me.z); let p = null;
        for (let k = 0; k < 6; k++) { const q = a + rnd(-1.25, 1.25) * (1 + k * 0.4), d = rnd(...SPARKS.hop); p = { x: Math.max(-560, Math.min(SHORE - 30, me.x + Math.sin(q) * d)), z: Math.max(-520, Math.min(510, me.z + Math.cos(q) * d)) }; if (SOLID.every(([ox, oz, r]) => Math.hypot(ox - p.x, oz - p.z) > r + 12) && Math.hypot(p.x - HOME.x, p.z - HOME.z) > 60) break; }
        leap(p.x, p.z); if (Math.hypot(me.x - rig.t.x, me.z - rig.t.z) < 400) _playCamp('hop');
    }
    me.dies = why => { if (me.dead) return; me.dead = true; scene.remove(m.root); steam(me.x, F + y + 6, me.z, 7, 26); _playCamp('fizz'); if (why === 'wet') site.fizzled++; };
    me.wets = (wx, wz) => { if (!me.dead && !(from && hop && hops === 0) && Math.hypot(wx - me.x, wz - me.z) < JET.r + 6) me.dies('jet'); };
    me.step = dt => {
        t += dt; age += dt; if (hop) {
            hop.t += dt; const k = Math.min(1, hop.t / hop.time); me.x = hop.x + (hop.tx - hop.x) * k; me.z = hop.z + (hop.tz - hop.z) * k; y = hop.y * (1 - k) + hop.up * 4 * k * (1 - k);
            if (k >= 1) { hop = null; y = 0; rest = rnd(...SPARKS.rests); if (grass.damp(me.x, me.z) > 0.16) { me.dies('wet'); return; } if (hops++ % SPARKS.lights === 0) grass.light(me.x, me.z); if (age > SPARKS.splits && site.sparks.length < SPARKS.most) { age = 0; const q = rnd(0, 6.28); site.spark(me.x + Math.sin(q) * 60, me.z + Math.cos(q) * 60, { x: me.x, z: me.z, y: 4 }); } }
        } else if ((rest -= dt) <= 0) next();
        m.root.position.set(me.x, F + y, me.z); m.root.rotation.y = yaw; const crouch = !hop && rest < 18 ? 0.7 : 1; m.root.scale.set(1.25, 1.25 * crouch, 1.25); m.tail.scale.set(1, 1 + 0.25 * Math.sin(t * 0.3), 1); m.eyes.forEach(e => { e.scale.y = t % 130 < 6 ? 0.1 : 1; }); me.at.set(me.x, F + 40, me.z); if (Math.random() < 0.12 * dt) emit(GLOW, me.x, F + y + 20, me.z, { vy: 20, life: 0.6, s0: 3, s1: 1, color: [1, 0.6, 0.2], a: 0.7 });
    };
    me.remove = () => { me.dead = true; scene.remove(m.root); }; return me;
}
/** He sleeps in his tent until something is the matter. */
function makeScout(site, i) {
    const m = M.scout(i), home = TENTS[i], a = Math.atan2(-home.x, 60 - home.z), door = { x: home.x + Math.sin(a) * 74, z: home.z + Math.cos(a) * 74 }, seat = { a: (i - 2) * 0.62 + (i > 1 ? 0.3 : -0.3) }; m.root.visible = false; scene.add(m.root); let yaw = a, walk = 0, full = false, t = i * 23, cheer = 0, wait = 0;
    const me = {
        i, x: door.x, z: door.z, mode: 'sleep', carried: 0, get full() { return full; }, seated: false,
        wakes() { if (me.mode !== 'sleep') return; me.mode = 'out'; me.x = home.x + Math.sin(a) * 40; me.z = home.z + Math.cos(a) * 40; m.root.visible = true; m.bucket.visible = false; },
        carry() { if (site.tents[i].gone) { me.wakes(); return; } me.wakes(); me.mode = 'carry'; m.bucket.visible = true; }, sleep() { me.mode = 'sleep'; m.root.visible = false; me.x = door.x; me.z = door.z; }, cheer() { cheer = 90; },
        sit() { me.wakes(); me.mode = 'sit'; me.seated = full = false; wait = 0; m.bucket.visible = false; },
        step(dt) {
            t += dt; cheer = Math.max(0, cheer - dt); if (me.mode === 'sleep') { if (!site.tents[i].gone && Math.random() < 0.006 * dt) emit(GLOW, home.x, F + 66, home.z, { vx: 5, vy: 14, life: 2.4, s0: 3, s1: 8, color: [0.8, 0.88, 1], a: 0.6 }); return; }
            let to = door, close = 6, pace = BUCKET.pace * (me.mode === 'sit' ? 1.8 : 1); const truck = rig.t;
            if (me.mode === 'carry') { if (full) { to = truck; close = 54; } else { to = { x: 566, z: PUMP.z - 40 + i * 20 }; close = 10; } } else if (me.mode === 'sit') { const r = 78; to = { x: RING.x + Math.sin(seat.a + Math.PI) * r, z: RING.z + Math.cos(seat.a + Math.PI) * r }; close = 5; }
            const dx = to.x - me.x, dz = to.z - me.z, d = Math.hypot(dx, dz), goes = d > close && wait <= 0; wait -= dt; if (goes) { const k = Math.min(d, pace * dt) / d; me.x += dx * k; me.z += dz * k; clearOf(me, 14); yaw = turn(yaw, Math.atan2(dx, dz), 0.2 * dt); walk += 0.34 * dt; }
            else if (me.mode === 'carry' && wait <= 0) { if (!full) { full = true; wait = 34; _playCamp('scoop'); } else if (rig.water < 0.93) { full = false; me.carried++; rig.water = Math.min(1, rig.water + BUCKET.holds); wait = 24; _playCamp('pour'); for (let k = 0; k < 8; k++) emit(PUFF, truck.x + rnd(-10, 10), F + 50, truck.z + rnd(-10, 10), { vy: 20, g: 80, life: 0.6, s0: 2, s1: 6, color: COOL, a: 0.7 }); } }
            else if (me.mode === 'sit') yaw = turn(yaw, Math.atan2(RING.x - me.x, RING.z - me.z), 0.1 * dt); else yaw = turn(yaw, Math.atan2(truck.x - me.x, truck.z - me.z), 0.06 * dt);
            const sits = me.seated = me.mode === 'sit' && !goes, s = goes ? Math.sin(walk) : 0; m.root.position.set(me.x, F + (goes ? Math.abs(Math.cos(walk)) * 2.4 : cheer ? Math.abs(Math.sin(t * 0.2)) * 9 : 0) - (sits ? 5 : 0), me.z); m.root.rotation.y = yaw; m.legs.forEach((g, k) => { g.rotation.x = sits ? -1.35 : (k ? -1 : 1) * 0.8 * s; }); m.water.visible = full; m.potato.visible = sits;
            m.arms[0].rotation.x = sits ? -1.25 : cheer || me.mode === 'out' && Math.sin(t * 0.02 + i) > 0.2 ? -2.7 + 0.3 * Math.sin(t * 0.25) : -0.8 * s; m.arms[1].rotation.x = me.mode === 'carry' ? -0.25 + 0.1 * s : cheer ? -2.7 : sits ? -0.7 : 0.8 * s;
        },
    };
    return me;
}
/** The pump's hose finds its way by itself. */
function pumpHose() {
    const N = 16, points = Array.from({ length: N }, () => new THREE.Vector3(606, F + 40, PUMP.z - 40)), tube = flexTube(points, () => 3, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), [0xd8402f, 0xf4ead6]); tube.mesh.castShadow = true; scene.add(tube.mesh); let out = 0;
    return dt => { out = clamp01(out + (rig.filling ? 0.07 : -0.05) * dt); tube.mesh.visible = out > 0.01; if (!tube.mesh.visible) return; const t = rig.t, s = Math.sin(t.heading), c = Math.cos(t.heading), ex = t.x - s * 40, ez = t.z - c * 40, sx = 604, sz = PUMP.z - 62; points.forEach((p, i) => { const k = i / (N - 1), u = k * out, bow = Math.sin(k * Math.PI) * 26; p.set(sx + (ex - sx) * u, F + 3 + 35 * (1 - k) ** 5 + 24 * (k * out) ** 7, sz + (ez - sz) * u - bow); }); tube.draw(); };
}

// --- All of it ------------------------------------------------------------------------------------------------------------------------------
export function createSite() {
    const grass = newGrass(), paint = meadow(grass), burns = blaze(grass), hose = pumpHose(), site = { grass, hits: 0, fizzled: 0, sparks: [], wetter: null, block: { x: HOME.x, z: HOME.z, r: HOME.r + 4 }, shoved: 0 };
    site.left = LEFT.map((_, i) => makeEmbers(i)); site.piles = PILES.map((_, i) => makePile(i)); site.tents = TENTS.map((_, i) => makeTent(site, i)); site.scouts = TENTS.map((_, i) => makeScout(site, i)); site.fiend = M.bonfiend(); scene.add(site.fiend.root);
    site.spark = (x, z, from) => { const o = makeSpark(site, x, z, from); site.sparks.push(o); return o; }; site.stop = () => { for (const o of site.sparks.splice(0)) o.remove(); };
    Object.defineProperties(site, { saved: { get: () => site.tents.filter(o => !o.gone).length }, lost: { get: () => site.tents.filter(o => o.gone).length } });
    const spray = (x, z, dt, y) => { if (y < 20) { grass.water(x, z, JET.r, dt / 22); for (const list of [site.left, site.tents, site.piles, site.sparks]) for (const o of list) o.wets(x, z, dt); } site.wetter?.(x, z, dt, y); };
    site.arm = () => { rig.clear(); rig.pump = PUMP; rig.blocks.push(site.block); rig.onSpray = spray; };
    site.save = () => ({ grass: grass.save(), tents: site.tents.map(o => [o.burn, o.gone]) });
    site.load = s => { site.stop(); grass.load(s.grass); site.tents.forEach((o, i) => { o.told = false; o.wet = 0; o.set(...s.tents[i]); }); for (const o of site.scouts) o.sleep(); paint(); };
    /** Florian has come too close to something hot. */
    site.scorch = (x, z, share) => { if (site.shoved > 0) return false; const dx = rig.t.x - x, dz = rig.t.z - z, d = Math.hypot(dx, dz) || 1; site.shoved = 60; site.hits++; rig.shove(dx / d * 3.4, dz / d * 3.4); rig.spill(share); rig.up = false; steam(rig.t.x, F + 40, rig.t.z, 14, 40); _playCamp('ouch'); return true; };
    let odd = 0; paint();
    site.step = dt => {
        site.shoved -= dt; grass.step(dt); if (++odd % 8 === 0) paint(); burns(dt); hose(dt); for (const list of [site.left, site.tents, site.piles, site.scouts]) for (const o of list) o.step(dt);
        for (const o of site.sparks.slice()) o.step(dt); if (site.sparks.some(o => o.dead)) site.sparks = site.sparks.filter(o => !o.dead); stepLobs(dt);
    };
    return site;
}
