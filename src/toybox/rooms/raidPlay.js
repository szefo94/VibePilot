/**
 * What happens in the raid under the World Tree, apart from the order it happens in (raid.js) and the captains (raidBosses.js).
 *
 *   createRaid(scene, list)   → raid, everything in the valley from the first second on (`list`: the stages of this flight)
 *     raid.step(dt, s)          one simulation step
 *     raid.march(i)             the defenders go to camp i, what is behind them burns, and the lord of the moths comes a camp nearer
 *     raid.hold, raid.hurt(n)   0 … 100: how long the camp in hand still stands; raid.stand() sets it up again
 *     raid.foes                 () → the units the defenders fire at
 *     raid.eager                seconds in which they fire faster: the horn has been blown
 *     raid.banner               { at, eaten }; raid.players: the drummers { at, wrap() }; raid.beat(): the great drum
 *     raid.nova(o)              a ring that runs over the ground from `at` to `max`: whoever flies lower than `high` is hit
 *     raid.fires                burning roots: { at, lit }; raid.kindle(i), raid.douse(at, r)
 *     raid.glow(n)              n jars' worth of fireflies about the crown; raid.swarm(at) sends them somewhere
 *     raid.figure(kind)         a captain, or the lord, as he stands there before his fight; raid.meet(kind) → where from, gone
 *   spawnTeddy, spawnMender, spawnMoth, spawnSpider, spawnCoal, spawnScuttle, spawnWyrm   the moth-eaten
 *   horn(raid, i, onSet)      the horn of camp i: { trigger, dispose }
 * Every height is measured from the valley floor.
 */
import { playGlass, playNova, playThunder, _playKeyClick, _playToyGun } from '../../audio.js';
import { damagePlayer } from '../../combat/collision.js';
import { beginHits } from '../../combat/hits.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { FIRE, GLOW, PUFF, RING, SPARK, emit } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { state } from '../../state.js';
import { scene as world } from '../../core/scene.js';
import { SOLDIER, soldierModel } from '../models.js';
import { mount } from '../phases.js';
import { aimPoint, makeUnit, ownShot, pitchTo, sees, shoot, turnTo } from '../toys.js';
import { trigger } from '../triggers.js';
import { gnome } from './gardenModels.js';
import * as B from './raidBossModels.js';
import { CAMPS, DRUMS, GROVE, TIN, TREE, ground } from './raidMap.js';
import * as M from './raidModels.js';
import { TAU, V, burst, clamp01, ease, near, pick, rnd } from './spaceKit.js';

const F = groundLevel, SMOKE = [0.2, 0.18, 0.2], EMBER = [1, 0.6, 0.25], STUFF = [0.92, 0.88, 0.78], DUST = [0.66, 0.58, 0.44], DEW = [0.5, 0.9, 1], FLY = [1, 0.95, 0.5], THREAD = [1, 0.3, 0.42];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _m = new THREE.Matrix4();
export const shots = () => { ownShot('fluff', { r: 3.6, make: M.fluff }); ownShot('needle', { r: 2.8, make: M.needle, straight: true }); ownShot('disc', { r: 5.4, make: M.disc }); ownShot('hook', { r: 5, make: M.hook }); ownShot('icicle', { r: 3.6, make: B.icicle, straight: true }); ownShot('spark', { r: 4, make: B.spark }); ownShot('moonshard', { r: 3.6, make: B.moonshard, straight: true }); };
const named = o => Object.assign(makeUnit(o), { name: o.name });
export const flames = (at, k, s, wide = 5) => { if (Math.random() < s * 34 * k) emit(FIRE, at.x + rnd(-wide, wide), at.y + rnd(-2, 3), at.z + rnd(-wide, wide), { vx: rnd(-3, 3), vy: rnd(12, 30) * (0.6 + 0.4 * k), vz: rnd(-3, 3), life: rnd(0.5, 1), s0: wide * 1.2, s1: 1.5, a: 0.9 }); if (Math.random() < s * 4 * k) emit(PUFF, at.x, at.y + 14, at.z, { vx: rnd(2, 8), vy: rnd(12, 22), life: rnd(2, 3.6), s0: wide, s1: wide * 4, color: SMOKE, a: 0.45 }); };

/** The point `s` units along an open path of [x, z], `side` units beside it, on the ground → the heading there. */
export function way(path, s, out, side = 0) {
    for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (s > l && i < path.length - 1) { s -= l; continue; }
        const k = clamp01(s / l), h = Math.atan2(b[0] - a[0], b[1] - a[1]), x = a[0] + (b[0] - a[0]) * k + Math.cos(h) * side, z = a[1] + (b[1] - a[1]) * k - Math.sin(h) * side;
        out.set(x, F + ground(x, z), z); return h;
    }
    return 0;
}
export const lengthOf = path => path.slice(1).reduce((n, b, i) => n + Math.hypot(b[0] - path[i][0], b[1] - path[i][1]), 0);
const gateOf = i => { const { at, way: w } = CAMPS[i], [x, z] = w.at(-1), a = Math.atan2(x - at[0], z - at[1]); return { x, z, a, on: (off, out) => { const px = x + Math.cos(a) * off - Math.sin(a) * out, pz = z - Math.sin(a) * off - Math.cos(a) * out; return [px, F + ground(px, pz), pz]; } }; };
export const GATES = [0, 1, 2].map(gateOf);
const LORD = [[[215, 800], -2.7], [[-80, 640], 2.7], [[176, -70], -2.8]]; // where the lord of the moths watches each camp from

export function createRaid(scene, list) {
    shots();
    const add = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
    let t = 0, camp = 0, drumAt = 0, shake = 0, eatenAt = -1;
    // --- The gates: two leaves of what each camp is built of ---
    const gates = GATES.map(g => [-1, 1].map(s => { const m = M.gateLeaf(), [x, y, z] = g.on(s * 21, 14); return add(m, x, y, z, g.a + (s > 0 ? Math.PI : 0)); }));
    // --- The defenders: six tin soldiers who march on from camp to camp; two monkeys and four gnomes join them ---
    const men = Array.from({ length: 6 }, (_, i) => { const m = soldierModel(), g = new THREE.Group(), s = i % 2 ? 1 : -1, k = Math.floor(i / 2); g.add(m.body); const homes = GATES.map((q, c) => q.on(s * (c === 2 ? 58 + 34 * k : 46 + 26 * k), (c === 2 ? 20 : 4) + 14 * k)); add(g, ...homes[0], GATES[0].a); return { ...m, g, homes, i, wait: 1 + i * 0.4, kick: 0, tip: 0.75, gone: false, from: null, k: 1 }; });
    const drummers = DRUMS.drummers.map((off, i) => { const m = M.cymbals(), a = GATES[1].a + off, [cx, cz] = CAMPS[1].at, x = cx + Math.sin(a) * DRUMS.ring, z = cz + Math.cos(a) * DRUMS.ring; add(m.root, x, F + CAMPS[1].top, z, a); const net = M.cocoon(); net.visible = false; m.root.add(net); return { ...m, i, net, wrapped: false, k: 0, at: new THREE.Vector3(x, F + CAMPS[1].top + 34, z) }; });
    const gnomes = [-96, -64, 64, 96].map((off, i) => { const m = gnome(i), [x, y, z] = GATES[2].on(off, 58); m.scale.setScalar(0.62); return add(m, x, y, z, GATES[2].a); });
    // --- What the camps live by: the banner on its mast, the great drum, the bell, the roots ---
    const flag = M.banner(), flagAt = V([TIN.mast[0], CAMPS[0].top + TIN.mastHigh - 12, TIN.mast[1]]); scene.add(flag.mesh); flag.mesh.position.copy(flagAt); flag.mesh.rotation.y = 0.5;
    const drum = M.drum(); add(drum.root, DRUMS.tower[0], F + CAMPS[1].top + DRUMS.towerHigh + 21, DRUMS.tower[1]);
    const bell = M.bell(); add(bell, TIN.bell[0], F + CAMPS[0].top + TIN.bellHigh - 6, TIN.bell[1]);
    const fires = GROVE.roots.map(([x, z]) => ({ at: V([x, CAMPS[2].top + 10, z]), lit: false, k: 0 })), coal = M.smoulder(TIN.fire, F + CAMPS[0].top); scene.add(coal);
    // --- Fireflies: about the crown, or wherever they are sent ---
    const crown = V([0, 520, TREE.at[1]]), heart = crown.clone(), goal = { at: null, r: 210 }, flies = new THREE.InstancedMesh(new THREE.SphereGeometry(1.7, 6, 5), new THREE.MeshBasicMaterial({ color: 0xfff29a }), 96); flies.count = 0; flies.frustumCulled = false; flies.userData.noHit = true; scene.add(flies); let wide = 210;
    // --- Who waits for his hour ---
    const figures = {}; const stands = [[330, 740, -2.4], [-300, 262, 1.9]];
    list.forEach(({ captain, camp: c }) => { if (!captain) return; const g = raidFigure(captain.kind), [x, z, a] = stands[c]; add(g, x, F + ground(x, z), z, a); figures[captain.kind] = g; });
    const lord = B.archimoth(); add(lord.root, LORD[0][0][0], F, LORD[0][0][1], LORD[0][1]); figures.archimoth = lord.root;
    const rings = [], burnt = [];
    const raid = {
        hold: 100, foes: () => [], eager: 0, fires, players: drummers, drum, bell, scene, flies: 0, get camp() { return camp; }, get heart() { return heart; },
        stand() { raid.hold = 100; for (const d of drummers) { d.wrapped = false; d.k = 0; d.net.visible = false; } for (const f of fires) f.lit = false; },
        hurt(n) { raid.hold = Math.max(0, raid.hold - n); shake = 1; },
        march(i) {
            if (i <= camp) return; burnt.push(camp); camp = i; raid.hold = 100;
            for (const m of men) { m.from = m.g.position.clone(); m.k = 0; }
            drummers.slice(0, 2).forEach((d, n) => { if (i === 2) d.go = { from: d.root.position.clone(), to: new THREE.Vector3(...GATES[2].on(n ? 34 : -34, 40)), k: 0 }; });
        },
        banner: { at: flagAt.clone().add(new THREE.Vector3(30, -28, 8)) },
        beat() { drumAt = 1; playThunder(0.8); emit(RING, drum.root.position.x, drum.root.position.y, drum.root.position.z, { life: 1, s0: 20, s1: 420, color: EMBER, glow: 1, a: 0.8 }); burst(drum.root.position, 14, { color: DUST, v: 60 }); },
        nova({ at, max = 260, high = 64, damage = 14, color = DEW, speed = 150 }) { rings.push({ at: at.clone(), r: 10, max, high, damage, color, speed, hit: false }); playNova(0.7); emit(RING, at.x, at.y + 6, at.z, { life: max / speed, s0: 10, s1: max, color, glow: 1, a: 0.8 }); },
        kindle(i) { const f = fires[i]; if (!f.lit) { f.lit = true; f.k = 0.2; } burst(f.at, 14, { kind: FIRE, v: 40, up: 40, s0: 9, s1: 2 }); },
        douse(at, r) { let n = 0; for (const f of fires) if (f.lit && Math.hypot(f.at.x - at.x, f.at.z - at.z) < r) { f.lit = false; n++; burst(f.at, 24, { color: [0.85, 0.92, 1], v: 46, up: 46, s0: 8, s1: 30, life: 2 }); } return n; },
        glow(n) { raid.flies = n; flies.count = Math.min(96, n * 16); }, swarm(at, r = 210) { goal.at = at; goal.r = r; },
        figure: kind => figures[kind], meet(kind) { const g = figures[kind], from = { at: g.position.clone(), ry: g.rotation.y }; scene.remove(g); g.visible = false; return from; },
        step(dt, s) {
            t += s; raid.eager = Math.max(0, raid.eager - s); shake = Math.max(0, shake - s * 2.5); drumAt = Math.max(0, drumAt - s * 1.2);
            gates.forEach((pair, i) => pair.forEach((m, k) => { m.rotation.x = i === camp ? 0.12 * shake * Math.sin(t * 40) : 0; if (i < camp) m.rotation.y = near(m.rotation.y, GATES[i].a + (k ? Math.PI + 1.4 : -1.4), s); }));
            if (raid.hold < 60 && Math.random() < s * 14 * (1 - raid.hold / 60)) { const [x, y, z] = GATES[camp].on(rnd(-60, 60), 24); emit(PUFF, x, y + 20, z, { vy: 18, life: 2, s0: 5, s1: 22, color: SMOKE, a: 0.5 }); }
            for (const i of burnt) { const [x, z] = CAMPS[i].at; for (let k = 0; k < 4; k++) if (Math.random() < s * 3) emit(PUFF, x + 60 * Math.sin(k * 1.7), F + CAMPS[i].top + 30, z + 60 * Math.cos(k * 1.7), { vx: rnd(4, 10), vy: rnd(16, 26), life: 4.5, s0: 9, s1: 44, color: SMOKE, a: 0.4 }); }
            stepMen(s);
            drummers.forEach((d, i) => { const calm = d.wrapped ? 0 : 1, q = Math.max(0, Math.sin(t * 5.2 + (i % 2) * Math.PI)); d.arms.forEach((a, k) => { a.rotation.y = (k ? -1 : 1) * (0.55 * q) * calm; }); d.head.rotation.y = 0.3 * Math.sin(t * 1.3 + i) * calm; d.net.visible = d.k > 0.02; d.net.scale.setScalar(Math.max(0.02, d.k)); if (d.go && d.go.k < 1) { d.go.k = Math.min(1, d.go.k + s / 9); d.root.position.lerpVectors(d.go.from, d.go.to, d.go.k); d.root.position.y = F + ground(d.root.position.x, d.root.position.z) + Math.abs(Math.sin(t * 8)) * 4; d.at.copy(d.root.position).y += 34; d.root.rotation.y = d.go.k < 1 ? Math.atan2(d.go.to.x - d.go.from.x, d.go.to.z - d.go.from.z) : GATES[2].a; } });
            gnomes.forEach((g, i) => { g.rotation.z = 0.05 * Math.sin(t * 2 + i * 2); });
            if (eatenAt !== Math.ceil(raid.hold / 4) && camp === 0) { eatenAt = Math.ceil(raid.hold / 4); flag.eat(1 - raid.hold / 100); } flag.wave(t);
            drum.skin.position.y = 20 - 3 * drumAt * Math.abs(Math.sin(drumAt * 30)); bell.rotation.z *= 1 - 0.8 * s; flames(_v.set(TIN.fire[0], F + CAMPS[0].top + 22, TIN.fire[1]), 1, s, 7);
            for (const f of fires) { f.k = near(f.k, f.lit ? 1 : 0, s * (f.lit ? 0.4 : 3)); if (f.k > 0.05) { flames(f.at, 0.4 + f.k, s, 9); emit(GLOW, f.at.x, f.at.y + 10, f.at.z, { life: 0.05, s0: 26 * f.k + 8 * Math.random(), s1: 26, color: EMBER, glow: 1, a: 0.35 }); } }
            stepRings(s); stepFlies(s); lordWalks(s);
        },
    };
    function stepMen(s) {
        const foes = raid.foes().filter(u => u.hp > 0);
        for (const m of men) {
            const home = m.homes[camp], p = m.g.position; m.kick = Math.max(0, m.kick - 4 * s);
            if (m.k < 1) { m.k = Math.min(1, m.k + s / 11); _v.set(...home); const k = m.k; p.lerpVectors(m.from, _v, k); p.y = F + ground(p.x, p.z) + Math.abs(Math.sin(t * 7 + m.i)) * 4; m.g.rotation.y = k < 1 ? Math.atan2(home[0] - m.from.x, home[2] - m.from.z) : GATES[camp].a; m.arms.rotation.x = 0.75; continue; }
            let best = null, d = 330; for (const u of foes) { const q = u.group.position.distanceTo(p); if (q < d) { d = q; best = u; } }
            const at = best && _w.copy(best.group.position).setY(best.group.position.y + (best.aimUp ?? 26)); if (at) turnTo(m.g, Math.atan2(at.x - p.x, at.z - p.z), 3 * s);
            _from.copy(p).y += SOLDIER.shoulder + 7; m.tip = near(m.tip, at ? Math.max(-1.3, Math.min(0.6, pitchTo(_from, at))) : 0.75, 2 * s); m.arms.rotation.x = m.tip - 0.14 * m.kick; m.arms.position.z = -3 * m.kick;
            if (!at || (m.wait -= s * (raid.eager > 0 ? 1.8 : 1)) > 0) continue;
            m.wait = 2 + 0.9 * Math.random(); m.kick = 1; m.g.updateWorldMatrix(true, true); _from.set(...SOLDIER.muzzle).applyMatrix4(m.arms.matrixWorld); _v.subVectors(at, _from); const l = _v.length(), fly = Math.min(0.5, l / 520); _v.divideScalar(fly);
            emit(SPARK, _from.x, _from.y, _from.z, { vx: _v.x, vy: _v.y, vz: _v.z, life: fly, s0: 2.6, s1: 2.6, color: [1, 0.9, 0.6], glow: 1 }); emit(PUFF, _from.x, _from.y, _from.z, { vy: 6, life: 0.7, s0: 2.5, s1: 9, a: 0.45 }); if (p.distanceTo(plane.position) < 260) _playToyGun('cork');
            const h = beginHits('missile', { remote: true }); h.damage(best, 2); h.finish(); // (they help, but without a pilot the camp falls)
        }
    }
    function stepRings(s) {
        for (const o of [...rings]) {
            o.r += o.speed * s; for (let i = 0; i < 5; i++) { const a = rnd(0, TAU), x = o.at.x + Math.sin(a) * o.r, z = o.at.z + Math.cos(a) * o.r; emit(PUFF, x, F + ground(x, z) + rnd(2, o.high * 0.7), z, { vy: 14, life: 0.7, s0: 6, s1: 16, color: o.color, a: 0.5, glow: 0.5 }); }
            const p = plane.position; if (!o.hit && !state._playerDown && Math.abs(Math.hypot(p.x - o.at.x, p.z - o.at.z) - o.r) < 16 && p.y - F - ground(p.x, p.z) < o.high) { o.hit = true; damagePlayer(o.damage, o.at); }
            if (o.r > o.max) rings.splice(rings.indexOf(o), 1);
        }
    }
    function stepFlies(s) {
        const to = goal.at ?? crown; heart.lerp(to, Math.min(1, s * (goal.at ? 2.6 : 0.8))); wide = near(wide, goal.at ? goal.r : 210, 260 * s);
        for (let i = 0; i < flies.count; i++) { const a = t * (0.5 + 0.5 * pick(i)) * (i % 2 ? 1 : -1) * (goal.at ? 3 : 1) + i, r = wide * (0.5 + 0.5 * pick(i + 40)), k = 0.7 + 0.6 * Math.abs(Math.sin(t * 3 + i)); flies.setMatrixAt(i, _m.makeScale(k, k, k).setPosition(heart.x + Math.sin(a) * r, heart.y + Math.sin(t * 0.9 + i * 1.7) * wide * 0.42, heart.z + Math.cos(a) * r)); }
        if (flies.count) { flies.instanceMatrix.needsUpdate = true; const i = Math.floor(Math.random() * flies.count); flies.getMatrixAt(i, _m); _v.setFromMatrixPosition(_m); emit(GLOW, _v.x, _v.y, _v.z, { life: 0.4, s0: 11, s1: 3, color: FLY, glow: 1, a: 0.6 }); }
    }
    let pace = 0; function lordWalks(s) {
        const g = lord.root; if (!g.visible) return; const [[x, z], a] = LORD[camp], d = Math.hypot(x - g.position.x, z - g.position.z), going = d > 3;
        if (going) { pace += s; const v = Math.min(d, 46 * s); turnTo(g, Math.atan2(x - g.position.x, z - g.position.z), 1.2 * s); g.position.x += (x - g.position.x) / d * v; g.position.z += (z - g.position.z) / d * v; } else turnTo(g, a, s);
        g.position.y = F + ground(g.position.x, g.position.z) + (going ? Math.abs(Math.sin(pace * 3)) * 5 : 0); lord.wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.75 + 0.12 * Math.sin(t * 1.1)); }); lord.head.rotation.x = 0.08 * Math.sin(t * 0.9); lord.arms.forEach((m, i) => { m.rotation.x = 0.1 * Math.sin(t * 0.8 + i * 2); });
        if (Math.random() < s * 3) emit(PUFF, g.position.x + rnd(-60, 60), g.position.y + rnd(60, 200), g.position.z, { vy: -9, life: 3, s0: 2, s1: 6, color: STUFF, a: 0.4 });
    }
    return raid;
}
/** A captain's model, put together but without a mind. */
export function raidFigure(kind) {
    if (kind === 'frost') { const o = B.frost(); [0, 1, 2].forEach(i => { const l = B.lolly(i); l.position.set(Math.sin(i * TAU / 3) * 62, 70, Math.cos(i * TAU / 3) * 62); o.root.add(l); }); return o.root; }
    if (kind === 'nightcap') { const o = B.nightcap(); o.body.position.y = 62; o.wings.forEach((w, i) => { w.rotation.y = i ? -1.1 : 1.1; }); return o.root; }
    if (kind === 'rogal') { const o = B.rogal(); for (const s of [-1, 1]) { const r = B.rocker(s); r.position.x = s * 24; o.sway.add(r); } return o.root; }
    const o = B.stove(); [-34, 0, 34].forEach((x, i) => { const d = B.damper(); d.position.set(x, i === 1 ? 196 : 172, -26); o.root.add(d); }); return o.root;
}
/** The horn of a camp: on its pole beside the road, a gold ring over it. */
export function horn(i, onSet) {
    const at = V(CAMPS[i].horn), m = i === 1 ? M.drum().root : i === 2 ? M.dewBell() : M.bugle(), high = CAMPS[i].horn[1] - ground(at.x, at.z) - 40, pole = M.pole(high); m.position.copy(at).y -= i === 1 ? 46 : 58; if (i === 1) m.scale.setScalar(0.5); pole.position.set(at.x, F + ground(at.x, at.z), at.z); m.userData.noHit = true; m.traverse(o => { o.userData.noHit = true; }); world.add(m, pole);
    const t = trigger({ at, r: 38, label: 'horn', onSet }); t.arm(); return { trigger: t, dispose() { t.dispose(); world.remove(m, pole); } };
}

// --- The moth-eaten -----------------------------------------------------------------------------------------------------------
const walk = (o, s, t) => { const q = Math.sin(t * 6.4) * 0.6; o.legs[0].rotation.x = q; o.legs[1].rotation.x = -q; o.root.rotation.z = Math.sin(t * 6.4) * 0.06; };
/** A teddy on the road; at the gate it beats on it. `giant`: thirty in one, who also throws buttons. `s`: how far along it begins. */
export function spawnTeddy(raid, i, { path, s = 0, side = 0, giant = false, hp = giant ? 330 : 50, speed = giant ? 17 : 24, fall = null }) {
    const o = M.teddy(i, giant), { root, arms } = o, total = lengthOf(path) - (giant ? 34 : Math.abs(side) % 14); let t = i, hit = 0, wait = 150 + i * 30, drop = fall ? 1 : 0, back = 0; root.rotation.y = way(path, s, root.position, side); if (fall) root.position.copy(fall);
    const unit = named({ group: root, name: giant ? 'Patchwork giant' : 'Moth-eaten teddy', hp, color: giant ? '#ff8a4a' : '#e0a070', labelY: giant ? 74 : 72, radius: giant ? 56 : 20, xp: giant ? 120 : 30, think(au, dt) {
        const k = dt / TARGET_FPS; t += k * (giant ? 0.55 : 1);
        if (drop > 0) { drop = Math.max(0, drop - 1.3 * k); way(path, s, _v, side); root.position.lerpVectors(_v, fall, drop); root.position.y += 60 * Math.sin(drop * Math.PI); root.rotation.x = drop * 6; return; }
        if (back > 0) { const n = Math.min(back, 130 * k); back -= n; s = Math.max(0, s - n); root.rotation.x = -0.3 * clamp01(back / 30); if (Math.random() < 0.5) emit(PUFF, root.position.x, root.position.y + 4, root.position.z, { vy: 8, life: 1, s0: 4, s1: 16, color: DUST, a: 0.5 }); } else { root.rotation.x = 0; s = Math.min(total, s + speed * k); }
        turnTo(root, way(path, s, _v, side), 0.06 * dt); root.position.copy(_v).y += Math.abs(Math.sin(t * 6.4)) * (giant ? 5 : 2); walk(o, k, t); au.s = s; au.there = s >= total;
        if (au.there) { hit += k / (giant ? 2.2 : 1.5); const q = hit % 1; arms.forEach((a, n) => { a.rotation.x = -1.9 * Math.sin(Math.min(1, q * 1.4) * Math.PI) - 0.2 * n; }); if (hit >= 1) { hit = 0; raid.hurt(giant ? 9 : 2.6); emit(PUFF, root.position.x + Math.sin(root.rotation.y) * 20, root.position.y + 26, root.position.z + Math.cos(root.rotation.y) * 20, { vy: 10, life: 0.9, s0: 5, s1: 20, color: DUST, a: 0.6 }); if (root.position.distanceTo(plane.position) < 320) _playKeyClick(); } } else arms.forEach((a, n) => { a.rotation.x = Math.sin(t * 6.4 + n * Math.PI) * 0.4; });
        if (!giant || (wait -= dt) > 0 || state._playerDown) { if (giant && wait < 34) arms[1].rotation.x = -2.6 * (1 - wait / 34); return; } _from.set(18, 40, 12).applyMatrix4(root.matrixWorld); if (!sees(_from, 460)) { wait = 40; return; } shoot(_from, aimPoint(_from, 0.8), { toy: 'disc', speed: 0.8, damage: 9, spread: 0.03 }); _playToyGun('cork'); wait = 135 + 60 * Math.random();
    } });
    unit.aimUp = giant ? 80 : 28; unit.push = n => { back = n; }; return unit;
}
/** The seamstress behind them: she sews up again whoever lies near her road. `heaps`: [{ at, k, back() }] */
export function spawnMender(raid, i, { path, side = 0, heaps }) {
    const { root, arm, tip } = M.mender(), total = lengthOf(path) - 150; let s = 0, t = 0, wait = 120, on = null; root.rotation.y = way(path, 0, root.position, side); const end = new THREE.Vector3();
    return Object.assign(named({ group: root, name: 'Mender', hp: 70, color: '#d07aff', labelY: 96, radius: 22, think(au, dt) {
        const k = dt / TARGET_FPS; t += k; on = heaps.find(h => !h.done && h.at.distanceTo(root.position) < 190) ?? null; if (!on) s = Math.min(total, s + 21 * k);
        turnTo(root, on ? Math.atan2(on.at.x - root.position.x, on.at.z - root.position.z) : way(path, s, _v, side), 0.05 * dt); way(path, s, root.position, side); root.position.y += Math.abs(Math.sin(t * 5)) * 1.5; arm.rotation.x = on ? 1.1 + 0.5 * Math.sin(t * 13) : 0.2 + 0.1 * Math.sin(t * 5); root.updateMatrixWorld(true); end.set(...tip).applyMatrix4(arm.matrixWorld);
        if (on) { on.k += k / 3; for (let n = 0; n < 3; n++) { const q = Math.random(); emit(GLOW, end.x + (on.at.x - end.x) * q, end.y + (on.at.y + 6 - end.y) * q + 10 * Math.sin(q * Math.PI), end.z + (on.at.z - end.z) * q, { life: 0.14, s0: 3.4, s1: 1, color: THREAD, glow: 1 }); } if (on.k >= 1) { on.done = true; on.back(); } return; }
        if ((wait -= dt) > 0 || !sees(end, 380)) return; shoot(end, aimPoint(end, 1), { toy: 'needle', speed: 1, damage: 7, spread: 0.03 }); wait = 150 + 60 * Math.random();
    } }), { aimUp: 40 });
}
/** A clothes moth: comes down on the banner and eats. Whoever flies close by blows it off. */
export function spawnMoth(raid, i, { hp = 30 } = {}) {
    const { root, wings } = M.moth(i), at = raid.banner.at, a0 = i * 2.4; let t = i, sat = false, blown = 0, wait = 150 + i * 25; root.position.set(60 + rnd(-40, 40), F + 250 + rnd(-40, 60), 850 + rnd(-30, 20)); const seat = new THREE.Vector3(), v = new THREE.Vector3();
    return Object.assign(named({ group: root, name: 'Clothes moth', hp, color: '#d8b878', labelY: 22, radius: 20, xp: 20, think(au, dt) {
        const k = dt / TARGET_FPS; t += k; blown = Math.max(0, blown - k); const near0 = root.position.distanceTo(plane.position) < 52 && !state._playerDown;
        if (sat && near0) { sat = false; blown = 5; v.subVectors(root.position, plane.position).setLength(1.7); burst(root.position, 6, { color: STUFF, v: 40, s0: 3, s1: 9 }); }
        seat.set(at.x + Math.sin(a0) * 26, at.y + Math.cos(a0 * 1.7) * 26, at.z + (i % 2 ? 9 : -9)); if (blown > 0 && blown < 3.6) seat.add(_w.set(Math.sin(t + i) * 130, 60, Math.cos(t + i) * 130));
        const d = _v.subVectors(seat, root.position).length(); if (blown < 3.6 && !sat) v.lerp(_v.multiplyScalar(Math.min(1.05, d * 0.05) / Math.max(1, d)), Math.min(1, 0.06 * dt)); else v.multiplyScalar(0.985);
        if (!sat) { root.position.addScaledVector(v, dt); root.position.y += Math.sin(t * 7 + i) * 0.35 * dt; if (v.lengthSq() > 0.01) turnTo(root, Math.atan2(v.x, v.z), 0.1 * dt); if (d < 7 && blown === 0) sat = true; } else { raid.hurt(0.62 * k); if (Math.random() < 4 * k) emit(PUFF, root.position.x, root.position.y, root.position.z, { vy: -14, life: 1.6, s0: 2, s1: 5, color: [0.85, 0.3, 0.25], a: 0.8 }); }
        const f = Math.sin(t * (sat ? 3 : 24)); wings[0].rotation.z = -(sat ? 0.9 + 0.1 * f : f * 0.8); wings[1].rotation.z = sat ? 0.9 + 0.1 * f : f * 0.8; au.sat = sat;
        if (sat || blown > 0 || (wait -= dt) > 0) return; if (sees(root.position, 300)) shoot(root.position, aimPoint(root.position, 0.8), { toy: 'fluff', speed: 0.8, damage: 5, spread: 0.06 }); wait = 200 + 80 * Math.random();
    } }), { aimUp: 0 });
}
/** A spider of yarn on her way to a drummer of her own: she winds him in. */
export function spawnSpider(raid, i, { path, side = 0 }) {
    const { root, legs } = M.spider(i), total = lengthOf(path); let s = 0, t = i, stun = 0, prey = null, wait = 160 + 30 * i; root.rotation.y = way(path, 0, root.position, side);
    return Object.assign(named({ group: root, name: 'Yarn spider', hp: 60, color: '#ff6a8a', labelY: 50, radius: 24, think(au, dt) {
        const k = dt / TARGET_FPS; stun = Math.max(0, stun - k); if (stun > 0) { root.rotation.z = 0.2 * Math.sin(t * 40); t += k; if (Math.random() < 6 * k) emit(SPARK, root.position.x + rnd(-14, 14), root.position.y + 46, root.position.z + rnd(-14, 14), { vy: 8, life: 0.6, s0: 3, s1: 1, color: FLY, glow: 1 }); return; } t += k; root.rotation.z = 0; let run = 1;
        if (s < total) { s += 30 * k; turnTo(root, way(path, s, _v, side), 0.08 * dt); root.position.copy(_v); } else {
            if (!prey || prey.wrapped) prey = raid.players.filter(d => !d.wrapped && !d.go).sort((a, b) => a.at.distanceTo(root.position) + 90 * (a.i % 3 === i % 3 ? 0 : 1) - b.at.distanceTo(root.position) - 90 * (b.i % 3 === i % 3 ? 0 : 1))[0] ?? null;
            if (prey) { _v.set(prey.at.x - root.position.x, 0, prey.at.z - root.position.z); const d = _v.length(); turnTo(root, Math.atan2(_v.x, _v.z), 0.08 * dt); if (d > 44) root.position.addScaledVector(_v, 30 * k / d); else { run = 0.4; prey.k = Math.min(1, prey.k + k / 4.5); emit(GLOW, prey.at.x + rnd(-14, 14), prey.at.y + rnd(-20, 20), prey.at.z + rnd(-14, 14), { life: 0.2, s0: 4, s1: 1, color: THREAD, glow: 1 }); if (prey.k >= 1) prey.wrapped = true; } } root.position.y = F + ground(root.position.x, root.position.z);
        }
        legs.forEach((l, n) => { l.rotation.z = 0.24 * Math.sin(t * 13 * run + n * 1.9); }); if ((wait -= dt) > 0) return; _from.copy(root.position).y += 26; if (sees(_from, 330)) shoot(_from, aimPoint(_from, 0.85), { toy: 'fluff', speed: 0.85, damage: 6, spread: 0.05 }); wait = 190 + 80 * Math.random();
    } }), { aimUp: 24, stun(n) { stun = n; } });
}
/** What a wrapped drummer wears: a unit to be shot open. */
export function spawnCocoon(raid, d) {
    const g = new THREE.Group(); g.position.copy(d.root.position); g.rotation.y = d.root.rotation.y; g.add(M.cocoon()); g.scale.setScalar(1.02); return Object.assign(named({ group: g, name: 'Cocoon', hp: 40, color: '#ff9ab0', labelY: 84, radius: 26, xp: 20, think() {} }), { of: d });
}
/** A burning coal in an arc: it can be shot out of the air. */
export function spawnCoal(raid, from, to, { sec = 4.6, high = 190, land = () => {} } = {}) {
    const g = M.coal(); g.scale.setScalar(1.5); g.position.copy(from); let k = 0; const a = from.clone(), b = to.clone();
    return Object.assign(named({ group: g, name: 'Coal', hp: 10, color: '#ff7a30', radius: 20, xp: 10, think(au, dt) {
        const s = dt / TARGET_FPS; k = Math.min(1, k + s / sec); g.position.lerpVectors(a, b, k); g.position.y += high * 4 * k * (1 - k); g.rotation.x += 3 * s; emit(FIRE, g.position.x, g.position.y, g.position.z, { life: 0.6, s0: 11, s1: 1, a: 0.9 }); if (Math.random() < 0.3) emit(PUFF, g.position.x, g.position.y, g.position.z, { life: 1.8, s0: 4, s1: 14, color: SMOKE, a: 0.4 });
        if (k >= 1 && !au.over) { au.over = true; land(b); if (b.distanceTo(plane.position) < 42) damagePlayer(12, b); burst(b, 12, { kind: FIRE, v: 44, up: 36, s0: 8, s1: 2 }); au.spent = true; }
    } }), { aimUp: 0 });
}
/** The coal scuttle on wheels that throws them. `fire(from)` is called at the top of its swing. */
export function spawnScuttle(raid, [x, z], fire) {
    const { root, pan } = M.scuttle(); root.position.set(x, F + ground(x, z), z); let k = 0, wait = 2, thrown = false; root.rotation.y = Math.atan2(-x, -470 - z);
    return Object.assign(named({ group: root, name: 'Coal scuttle', hp: 260, color: '#ff8a4a', labelY: 74, radius: 34, think(au, dt) {
        const s = dt / TARGET_FPS; _from.copy(root.position).y += 40; flames(_from, 0.6, s, 8); if (k > 0) { k = Math.min(1, k + s); pan.rotation.x = -0.9 + 2.2 * ease(clamp01(k * 1.6)); if (k > 0.45 && !thrown) { thrown = true; fire(_from.clone().setY(_from.y + 26)); playNova(0.3); } if (k >= 1) { k = 0; thrown = false; wait = 3.1; } } else { pan.rotation.x = near(pan.rotation.x, -0.9, s); if ((wait -= s) <= 0) k = 0.001; }
    } }), { aimUp: 30 });
}
/** A dragon of coat hangers, three jars of fireflies on it: while it has them its wire lets every shot through. */
export function spawnWyrm(raid, i, onJar) {
    const o = M.wyrm(), root = new THREE.Group(), c = V([0, 330, TREE.at[1] + 30]); root.add(o.head); const beads = o.links.map(l => { const g = new THREE.Group(); g.add(l); root.add(g); return g; }); let t = i * 9, wait = 170 + i * 80; const p = new THREE.Vector3(), q = new THREE.Vector3(), head = new THREE.Vector3();
    const spot = (u, out) => { const a = u * 0.21 * (i ? -1 : 1) + i * Math.PI, r = 225 + 55 * Math.sin(u * 0.5 + i); return out.set(c.x + Math.sin(a) * r, c.y + 70 * Math.sin(u * 0.62 + i * 2), c.z + 96 + Math.cos(a) * r * 0.78); };
    root.position.copy(spot(t, p)); const jars = [1, 2, 3].map(k => mount({ parent: beads[k], mesh: M.jar(), at: [0, -26, 0], scale: 1.5, name: 'Jar of fireflies', hp: 30, color: '#fff08a', radius: 18, labelY: 20 })); const left = () => jars.filter(j => j.alive).length;
    const unit = Object.assign(named({ group: root, name: 'Coat-hanger wyrm', hp: 220, color: '#b0c4d8', labelY: 34, radius: 40, xp: 120, resist: n => (left() ? 0 : n), think(au, dt) {
        const s = dt / TARGET_FPS; t += s; spot(t, head); root.position.copy(head); const lay = (g, u) => { spot(u, p); spot(u + 0.1, q); g.position.subVectors(p, head); g.rotation.set(-Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)), Math.atan2(q.x - p.x, q.z - p.z), 0.16 * Math.sin(u * 2), 'YXZ'); }; lay(o.head, t); beads.forEach((g, k) => lay(g, t - 0.42 * (k + 1))); const f = Math.sin(t * 5) * 0.55; o.wings[0].rotation.z = -f; o.wings[1].rotation.z = f; root.updateMatrixWorld(true);
        jars.forEach((j, k) => { if (j.alive) j.seat(); else if (!j.over) { j.over = true; playGlass(0.8); burst(j.at, 20, { kind: SPARK, color: FLY, v: 80, glow: 1, s0: 4, s1: 1, up: 60 }); onJar(j.at, k); } });
        if ((wait -= dt) > 0) return; _from.copy(head); if (!sees(_from, 420)) { wait = 30; return; } const at = aimPoint(_from, 0.85); for (const a of [-0.09, 0.09]) shoot(_from, at, { toy: 'hook', speed: 0.85, damage: 8, spread: 0.02, turn: a }); wait = 160 + 60 * Math.random();
    } }), { aimUp: 0, jars, left }); return unit;
}
