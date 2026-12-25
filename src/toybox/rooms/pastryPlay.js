/**
 * What happens on Grandma's pastry board, apart from the order it happens in (pastry.js) and Zakwas (pastryZakwas.js).
 *
 *   createSite()        → site
 *     dough             sim/dough.js; a mesh follows it, drawn anew only where it has changed
 *     bubbles           the blisters that swell in it (makeBubble); every(frames) says how often a new one comes, 0: none
 *     cutters           the six of them (makeCutter): on their cloth, on the dough, used
 *     men, good()       the gingerbread men (makeMan), and those who stand and help
 *     big               the largest cutter on its string: { y, drops(), rises() } · mark(on): its shadow on the dough shines
 *     window            { open: 0 … 1, knock(frames), free: is the spoon in its handle }; while it is open the dough before it rests (dough.cold)
 *     hits              how often something has hit the roller
 *     say(key, …)       a banner, once · puffs(x, y, z, n, v, color)
 *   under(x, z, r)      does one of the roller's drums go over something r wide at (x, z) just now?
 *   beside(x, z)        where that is, seen from the roller: { u: to his right, f: ahead }
 */
import { _playPastry } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig } from '../../player/vehicles/roller.js';
import { THIN } from '../../sim/dough.js';
import { canvasTexture, speckle, stream } from '../../world/roomKit.js';
import { banner } from '../hud.js';
import { heapMesh } from './heapMesh.js';
import { clearLobs, lob, stepLobs, warn } from './lobs.js';
import { BIG, BOARD, CAKE, CUT, FROST, HEAP, PEG, PASTRY_MAP, RACK, SPOON, SPOTS, WINDOW, inCake, newDough } from './pastryMap.js';
import * as M from './pastryModels.js';
import { clamp01, ease, near, rnd } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.85, 0.4], CRUMB = [0.93, 0.82, 0.56], FLOUR = [1, 0.99, 0.95], _a = new THREE.Vector3(), _b = new THREE.Vector3(), { DRUMS } = M;
/** A blister: how wide, how long until it bursts, from when it warns, how far it pushes the dough up; how many at once. */
export const BLISTER = Object.freeze({ r: 34, bursts: 760, warns: 190, reach: 88, most: 4 });
/** From how thin a dough a man can stand; how near the middle a drum has to go over the cutter; how long a fat one runs, and how fast; how fast a good one hops, and how long he rests after he has pricked a blister. */
export const BAKE = Object.freeze({ thin: THIN + 0.6, centre: 26, runs: 720, pace: 1.35, hops: 1.9, rests: 520 });
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from))), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const puffs = (x, y, z, n, v, color = CRUMB, more = {}) => { for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-8, 8), F + y + rnd(0, 6), z + rnd(-8, 8), { vx: rnd(-v, v), vy: rnd(8, v), vz: rnd(-v, v), life: rnd(0.5, 1.1), s0: 3, s1: 10, color, a: 0.8, drag: 1, g: 50, ...more }); };
export const beside = (x, z) => { const { t } = rig, dx = x - t.x, dz = z - t.z, s = Math.sin(t.heading), c = Math.cos(t.heading); return { u: -dx * c + dz * s, f: dx * s + dz * c }; };
export const under = (x, z, r) => { const { u, f } = beside(x, z); return Math.abs(u) < DRUMS.half + r && Math.min(Math.abs(f - DRUMS.at), Math.abs(f + DRUMS.at)) < DRUMS.r * 0.6 + r; };
/** Out of everything that stands on the board. */
const SOLID = PASTRY_MAP.arena.solids.map(s => (s.k === 'cyl' ? { x: s.cx, z: s.cz, r: s.r } : { x: (s.min[0] + s.max[0]) / 2, z: (s.min[2] + s.max[2]) / 2, r: 40, long: (s.max[2] - s.min[2]) / 2 }));
export function keepOn(o, r) {
    for (const s of SOLID) { const dx = o.x - s.x, dz = s.long ? o.z - Math.max(s.z - s.long, Math.min(s.z + s.long, o.z)) : o.z - s.z, d = Math.hypot(dx, dz) || 1, deep = s.r + r - d; if (deep > 0) { o.x += dx / d * deep; o.z += dz / d * deep; } }
    o.x = Math.max(r - BOARD.x, Math.min(BOARD.x - r, o.x)); o.z = Math.max(r - BOARD.z, Math.min(BOARD.z - r, o.z)); return o;
}
/** Is (x, z) in the shape of the largest cutter? */
const SHAPE = () => { const line = M.figure(BIG.r, 60).map(([x, z]) => [BIG.x + x, BIG.z + z]); return (x, z) => { let on = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [a, b] = line[i], [c, d] = line[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) on = !on; } return on; }; };

// --- The dough as one sees it ----------------------------------------------------------------------------------------------------------------------
function doughMesh(dough, site, shaded) {
    const map = canvasTexture(256, 256, (c, w, h) => { const r = stream(6); c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); speckle(c, w, h, r, 420, ['rgba(214,180,120,0.3)', 'rgba(255,255,255,0.8)', 'rgba(190,150,90,0.16)'], 1, 5); speckle(c, w, h, r, 900, ['rgba(190,150,96,0.3)'], 0.4, 1.2); });
    return heapMesh(dough, { map, look: { roughness: 0.46 }, lift: (y, i) => (y < 0.7 ? (dough.flour[i] > 0.3 ? 0.8 : -2) : y + 0.6),
        color(i, y, hollow, out) {
            const thick = clamp01((y - 7) / 14), q = 0.9 - 0.3 * Math.max(0, hollow) + 0.12 * Math.max(0, -hollow), f = dough.flour[i] * 0.85, cold = site.frost && Math.hypot(dough.x(i) - FROST.x, dough.z(i) - FROST.z) < FROST.r ? 0.5 * site.frost : 0, dark = shaded[i] ? (site.marked ? 0.86 : 0.8) : 1;
            const r = q * (0.76 + 0.1 * thick), g = q * (0.55 + 0.2 * thick), b = q * (0.32 + 0.25 * thick); out[0] = (r + (0.9 - r) * f - 0.24 * cold) * dark; out[1] = (g + (0.89 - g) * f - 0.02 * cold) * dark * (shaded[i] && site.marked ? 1.12 : 1); out[2] = (b + (0.86 - b) * f + 0.34 * cold) * dark;
        } });
}

// --- Blisters ---------------------------------------------------------------------------------------------------------------------------------------
function makeBubble(site, x, z) {
    const m = M.bubble(), { dough } = site; m.position.set(x, F, z); scene.add(m); let t = 0, warned = false;
    const me = { x, z, r: 0, done: false, get late() { return t > BLISTER.bursts - BLISTER.warns; }, get age() { return t; },
        /** Rolled flat, or pricked. */
        pops(by) { me.done = true; scene.remove(m); dough.flat(x, z, BLISTER.r + 6, 7); _playPastry('pop'); puffs(x, 16, z, 7, 46, FLOUR); site.onPop?.(by, me); },
        step(dt) {
            t += dt; const k = clamp01(t / BLISTER.bursts), late = me.late; me.r = BLISTER.r * ease(Math.min(1, 0.25 + k)); const beat = late ? 1 + 0.07 * Math.sin(t * 0.5) : 1 + 0.02 * Math.sin(t * 0.09); m.position.y = F + dough.height(x, z) * 0.8; m.scale.set(me.r * beat, me.r * (0.35 + 0.6 * k) * beat, me.r * beat); m.material.color.setRGB(1, late ? 0.78 + 0.16 * Math.sin(t * 0.5) : 1, late ? 0.7 : 1);
            if (late && !warned) { warned = true; warn(x, z, BLISTER.reach, BLISTER.warns); _playPastry('creak'); }
            if (Math.abs(rig.t.v) > 0.05 && under(x, z, me.r * 0.4)) { me.pops('roller'); return; }
            if (t >= BLISTER.bursts) { me.done = true; scene.remove(m); _playPastry('burst'); addShake(0.2); dough.puff(x, z, BLISTER.reach); puffs(x, 20, z, 18, 100); site.onBurst?.(me); const d = far(rig.t, me); if (d < BLISTER.reach) { site.hits++; rig.shove((rig.t.x - x) / (d || 1) * 3, (rig.t.z - z) / (d || 1) * 3, 70); } }
        } };
    return me;
}

// --- The six cutters ----------------------------------------------------------------------------------------------------------------------------------
function makeCutter(site, i) {
    const { dough } = site, m = M.cutter(i), rack = RACK[i], ring = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); ring.renderOrder = 4; ring.visible = false; ring.userData.noHit = true; ring.scale.setScalar(CUT.ring); m.position.set(rack.x, F + 1, rack.z); m.scale.setScalar(0.62); scene.add(m, ring); let t = 0, level = 0;
    const me = { i, x: rack.x, z: rack.z, mode: 'rack', thick: 24, get thin() { return me.thick <= BAKE.thin; },
        jumps() { if (me.mode !== 'rack') return; me.mode = 'flies'; const to = SPOTS[i]; lob(m, _a.set(rack.x, F + 6, rack.z), _b.set(to.x, F + 24, to.z), { time: 46, up: 90, land(x, z) { Object.assign(me, { x, z, mode: 'lies' }); m.rotation.set(0, 0, 0); m.scale.setScalar(1); scene.add(m); m.visible = true; _playPastry('clink'); puffs(x, 20, z, 6, 40, FLOUR); } }); },
        step(dt) {
            if (me.mode !== 'lies') { if (me.mode === 'cuts' && (t -= dt) <= 0) { me.mode = 'used'; lob(m, m.position, _b.set(rack.x, F + 1, rack.z), { time: 44, up: 110, land(x, z) { m.position.set(x, F + 1, z); m.rotation.set(0, 0, 0); m.scale.setScalar(0.62); m.visible = true; scene.add(m); _playPastry('clink'); } }); } return; }
            // As thick under it as round it: dough flows together
            me.thick = dough.mean(me.x, me.z, CUT.ring, CUT.r + 4); if ((level -= dt) <= 0) { level = 14; dough.flat(me.x, me.z, CUT.r + 2, me.thick); } m.position.set(me.x, F + me.thick * 0.9 + 1, me.z);
            ring.visible = true; ring.position.set(me.x, F + 4, me.z); ring.material.color.setHex(me.thin ? 0x5fe08a : 0xffa030); ring.material.opacity = me.thin ? 0.75 + 0.2 * Math.sin(performance.now() / 160) : 0.6;
            const q = beside(me.x, me.z), hit = Math.min(Math.abs(q.f - DRUMS.at), Math.abs(q.f + DRUMS.at)) < DRUMS.r * 0.7 + (Math.abs(q.u) < BAKE.centre ? 4 : CUT.r * 0.6); if (!hit || Math.abs(q.u) > DRUMS.half + CUT.r) return;
            if (Math.abs(q.u) < BAKE.centre) { if (Math.abs(rig.t.v) < 0.1) return; me.mode = 'cuts'; t = 22; ring.visible = false; m.position.y = F + 1; _playPastry('cut'); addShake(0.15); dough.hole(me.x, me.z, CUT.r * 0.72); const left = M.print(CUT.r, 0x6a3a1c); left.position.set(me.x, F + 0.7, me.z); left.renderOrder = -1; scene.add(left); site.onCut?.(me, site.bakes(me.x, me.z, me.thin, i)); return; }
            // Beside its middle he pushes it aside
            const side = Math.sign(q.u) * (DRUMS.half + CUT.r + 1 - Math.abs(q.u)), s = Math.sin(rig.t.heading), c = Math.cos(rig.t.heading), x = me.x - c * side, z = me.z + s * side; if (inCake(x, z) < 0.86) { me.x += (x - me.x) * Math.min(1, 0.3 * dt); me.z += (z - me.z) * Math.min(1, 0.3 * dt); }
        } };
    return me;
}

// --- Gingerbread men -------------------------------------------------------------------------------------------------------------------------------------
function makeMan(site, x, z, good, i) {
    const m = M.man(i), a = i / 6 * 6.283 + 0.5, home = { x: CAKE.x + Math.sin(a) * CAKE.a * 1.13, z: CAKE.z + Math.cos(a) * CAKE.b * 1.13 }; m.root.position.set(x, F, z); scene.add(m.root); m.root.rotation.order = 'YXZ'; m.fat(good ? 0 : 1); let t = i * 31, clock = 0, yaw = 0, hop = 0, rest = 0, cheer = 0, fat = good ? 0 : 1, squash = 0, dizzy = 0;
    const me = { m, i, x, z, good, mode: 'rises', post: null, at: new THREE.Vector3(), get ready() { return dizzy <= 0; },
        /** Hop towards (gx, gz) → is he there? */
        goes(gx, gz, v, dt, close = 8) { const dx = gx - me.x, dz = gz - me.z, d = Math.hypot(dx, dz); if (d < close) return true; yaw = turn(yaw, Math.atan2(dx, dz), 0.16 * dt); me.x += dx / d * Math.min(d, v * dt); me.z += dz / d * Math.min(d, v * dt); hop += 0.16 * v * dt; return false; },
        /** A blow with his stick, and he sits down for `frames`. */
        whacks(frames) { dizzy = frames; hop += 1.5; _playPastry('whack'); sparkle(_a.set(me.x, F + 40, me.z), GOLD, 9); }, cheers(frames) { cheer = frames; },
        step(dt) {
            t += dt; clock += dt; dizzy = Math.max(0, dizzy - dt); cheer = Math.max(0, cheer - dt); squash = near(squash, 0, 0.03 * dt); let lie = 0;
            if (me.mode === 'rises') { lie = 1 - ease(clamp01((clock - 16) / 26)); if (clock > 46) { me.mode = me.good ? 'helps' : 'runs'; clock = 0; if (me.good) { cheer = 60; _playPastry('giggle'); } else _playPastry('oh'); } }
            else if (me.mode === 'runs') { // too fat to stand still: away from the roller, until he is out of breath and jumps off the board
                const d = far(rig.t, me), away = Math.atan2(me.x - rig.t.x, me.z - rig.t.z), mid = Math.atan2(CAKE.x - me.x, CAKE.z - me.z), k = clamp01((inCake(me.x, me.z) - 0.75) * 3), to = away + wrap(mid - away) * k * 0.7; me.goes(me.x + Math.sin(to) * 60, me.z + Math.cos(to) * 60, d < 260 ? BAKE.pace : BAKE.pace * 0.45, dt); keepOn(me, 16);
                if (clock > 50 && under(me.x, me.z, 10) && Math.abs(rig.t.v) > 0.05) { // (not by the hind drum of the same pass)
                    me.good = true; me.mode = 'rises'; clock = 0; squash = 1; fat = 0; _playPastry('squish'); puffs(me.x, 10, me.z, 10, 60); site.onMended?.(me); } else if (clock > BAKE.runs) { me.mode = 'off'; clock = 0; _playPastry('giggle'); const s = me.z < 0 ? -1 : 1; me.hop = { x: me.x, z: me.z, to: s }; site.onFled?.(me); }
            } else if (me.mode === 'off') { const k = clock / 50; m.root.position.set(me.x, F + 70 * Math.sin(Math.min(1, k) * Math.PI) - 260 * Math.max(0, k - 0.6), me.z + me.hop.to * 260 * k); m.root.rotation.x = k * 5; if (k > 1.6) { m.root.visible = false; me.mode = 'gone'; } return; }
            else if (me.mode === 'gone') return;
            else if (me.mode === 'helps') {
                rest -= dt; const foe = rest <= 0 && !me.post ? site.bubbles.filter(b => b.age > 170 && !b.done && !site.men.some(o => o !== me && o.prey === b)).sort((p, q) => far(p, me) - far(q, me))[0] : null; me.prey = foe ?? null;
                if (foe) { if (me.goes(foe.x, foe.z, BAKE.hops, dt, foe.r + 14)) { rest = BAKE.rests; me.prey = null; _playPastry('prick'); foe.pops('man'); cheer = 50; } } else { const p = me.post ?? home; if (me.goes(p.x, p.z, me.post ? 2.6 : BAKE.hops * 0.8, dt)) yaw = turn(yaw, Math.atan2(rig.t.x - me.x, rig.t.z - me.z), 0.08 * dt); }
                // Out of the way of the drums
                if (!me.post) { const d = far(rig.t, me); if (d < 74) { me.x += (me.x - rig.t.x) / (d || 1) * 2.4 * dt; me.z += (me.z - rig.t.z) / (d || 1) * 2.4 * dt; hop += 0.3 * dt; } keepOn(me, 14); }
            }
            const y = site.dough.height(me.x, me.z) * 0.85, up = (cheer > 0 ? Math.abs(Math.sin(t * 0.22)) * 15 : Math.abs(Math.sin(hop)) * 9) * (1 - lie); m.arm.visible = me.good && lie < 0.2 && !!me.post; m.fat(fat = near(fat, me.good ? 0 : 1, 0.05 * dt)); m.root.position.set(me.x, F + y + up + 3 * lie, me.z); m.root.rotation.set(-Math.PI / 2 * lie, lie ? 0 : yaw, dizzy > 0 ? 0.3 * Math.sin(t * 0.16) : 0.1 * Math.sin(hop)); m.arm.rotation.x = dizzy > 0 ? 1.4 : -0.1 + 0.1 * Math.sin(t * 0.08); m.body.scale.set(1 + 0.5 * squash, 1 - 0.8 * squash, 1 + 0.5 * squash); me.at.set(me.x, F + 60, me.z);
        } };
    return me;
}

// --- Window, string, and all of it ------------------------------------------------------------------------------------------------------------------------
function makeWindow(site) {
    const sashes = [-1, 1].map(s => { const g = M.sash(s); g.position.set(WINDOW.x + s * (WINDOW.w / 2 - 2), F + WINDOW.y + 12, WINDOW.z + 8); scene.add(g); return g; }), spoon = M.spoon(); scene.add(spoon); let t = 0, left = 0, howl = 0, kick = 0;
    const me = { open: 0, stays: 0, get free() { return left <= 0 && kick < 0.05; }, get left() { return left; },
        knock(frames) { if (!me.free) return false; left = frames; _playPastry('sash'); _playPastry('wind'); addShake(0.3); puffs(SPOON.x, 40, SPOON.z, 8, 70, FLOUR); return true; },
        step(dt) {
            t += dt; const was = left; left = Math.max(0, left - dt); if (was > 0 && left <= 0) _playPastry('shut'); me.open = near(me.open, left > 0 ? 1 : me.stays, (left > 0 ? 0.05 : 0.09) * dt); kick = near(kick, left > 0 ? 1 : 0, 0.07 * dt); sashes.forEach((g, i) => { g.rotation.y = (i ? 1 : -1) * me.open * (1.25 + 0.06 * Math.sin(t * 0.09 + i)); }); spoon.position.set(SPOON.x - 60 * kick, F + 34 * Math.sin(kick * Math.PI), SPOON.z + 4 * kick); spoon.rotation.set(0.2 * kick, 0.5 * kick, 1.32 * kick);
            const cold = me.open > 0.3; site.dough.cold = cold ? FROST : null; const f = Math.round(me.open * 10) / 10; if (f !== site.frost) { site.frost = f; site.repaint(); }
            if (cold) { if ((howl -= dt) <= 0) { howl = 70; _playPastry('wind'); } for (let i = 0; i < 3; i++) if (Math.random() < 0.9 * me.open * dt) emit(PUFF, WINDOW.x + rnd(-230, 230), F + rnd(80, 420), WINDOW.z - 6, { vx: rnd(-40, 40), vy: rnd(-90, -40), vz: rnd(-330, -160), life: rnd(1, 1.7), s0: 2.4, s1: 3, color: [0.92, 0.96, 1], a: 0.95 }); }
        } };
    return me;
}
function makeBig() {
    const m = M.bigCutter(), lampY = 540, line = M.string('up', [[0, 88, 0], [0, 150, 0], [0, 210, 0]]), down = M.string('down', [[BIG.x, lampY, BIG.z], [BIG.x + 100, 392, BIG.z - 120], [BIG.x + 230, 212, BIG.z - 262], [PEG.x, 34, PEG.z]]), peg = M.peg(), hook = M.hook(); m.add(line); down.position.y = F; hook.position.set(BIG.x, F + lampY, BIG.z); peg.position.set(PEG.x, F, PEG.z); scene.add(m, down, hook, peg); let t = 0, v = 0, mode = 'hangs', slack = 0;
    const me = { y: BIG.y, low: BIG.y, get down() { return mode === 'down'; }, drops() { mode = 'falls'; v = 0; down.visible = false; _playPastry('twang'); }, rises() { mode = 'rises'; },
        step(dt) {
            t += dt; if (mode === 'falls') { v += 0.32 * dt; me.y -= v * dt; if (me.y <= 1) { me.y = 1; mode = 'down'; } slack = near(slack, 1, 0.12 * dt); } else if (mode === 'rises') { me.y = near(me.y, BIG.y, 3.4 * dt); if (me.y >= BIG.y) mode = 'hangs'; } else if (mode === 'hangs') me.y = near(me.y, me.low, 1.1 * dt);
            const sway = mode === 'hangs' ? 1 : 0; m.position.set(BIG.x + Math.sin(t * 0.011) * 5 * sway, F + me.y, BIG.z + Math.cos(t * 0.009) * 5 * sway); m.rotation.y = 0.07 * Math.sin(t * 0.007) * sway; line.scale.y = 1; peg.rotation.z = 1.4 * slack; peg.position.x = PEG.x + 26 * slack;
        } };
    return me;
}

export function createSite() {
    const dough = newDough(), told = {}, shape = SHAPE(), shaded = new Uint8Array(dough.nx * dough.nz); for (let i = 0; i < shaded.length; i++) shaded[i] = shape(dough.x(i), dough.z(i)) ? 1 : 0;
    const site = { dough, bubbles: [], cutters: [], men: [], hits: 0, frost: 0, marked: false, every: 0, shape, good: () => site.men.filter(o => o.good && o.mode !== 'gone' && o.mode !== 'off'),
        say(key, ...line) { if (!told[key]) { told[key] = true; banner(...line); } }, repaint() { all = true; }, mark(on) { if (site.marked !== on) { site.marked = on; all = true; } },
        bakes(x, z, good, i) { const o = makeMan(site, x, z, good, i); site.men.push(o); return o; },
        /** A place for the next blister: on the dough, away from the roller and from what is there. */
        blister() { for (let k = 0; k < 24; k++) { const a = rnd(0, 6.283), q = Math.sqrt(rnd(0, 0.62)), x = CAKE.x + Math.sin(a) * q * CAKE.a, z = CAKE.z + Math.cos(a) * q * CAKE.b; if (dough.height(x, z) < 2 || far(rig.t, { x, z }) < 150 || site.bubbles.some(b => far(b, { x, z }) < 130) || site.cutters.some(c => c.mode === 'lies' && far(c, { x, z }) < 74)) continue; const b = makeBubble(site, x, z); site.bubbles.push(b); return b; } return null; },
        calm() { site.every = 0; for (const b of site.bubbles.splice(0)) if (!b.done) b.pops('calm'); },
    };
    let all = true, next = 120, odd = 0; rig.dough = dough; rig.heap = HEAP; const drawn = doughMesh(dough, site, shaded); dough.clean();
    site.cutters = RACK.map((_, i) => makeCutter(site, i)); site.window = makeWindow(site); site.big = makeBig();
    site.step = dt => {
        dough.rise(dt); stepLobs(dt); site.window.step(dt); site.big.step(dt); for (const c of site.cutters) c.step(dt); for (const o of site.men) o.step(dt); for (let i = site.bubbles.length - 1; i >= 0; i--) { site.bubbles[i].step(dt); if (site.bubbles[i].done) site.bubbles.splice(i, 1); }
        if (site.every && (next -= dt) <= 0) { next = site.every * rnd(0.8, 1.2); if (site.bubbles.length < BLISTER.most) site.blister(); }
        if (Math.random() < 0.05 * dt) emit(GLOW, 640 + rnd(-10, 10), F + rnd(60, 150), rnd(90, 210), { vx: rnd(-40, -10), vy: rnd(10, 40), life: 0.9, s0: 2, s1: 0.6, color: [1, 0.6, 0.2], a: 0.9 });
        if ((odd = !odd)) { const d = dough.dirty; if (all || d) { drawn.draw(all ? 0 : d.b0, all ? dough.nz - 1 : d.b1); dough.clean(); all = false; } }
    };
    site.end = () => clearLobs(); return site;
}
