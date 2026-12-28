/**
 * What happens at the siege of Whitebell, apart from the order it happens in (whitebell.js): the two armies, the beacons, the ram,
 * the trebuchets, and the First King.
 *
 *   createBattle(scene)    → battle, everything on the field from the first second on
 *     battle.step(dt, s)     one simulation step
 *     battle.beacons         { at (the flames), burning, light(), out() }
 *     battle.drums           { at, awake }: wake(i); `pulled`: the ram's pace, faster to four drums
 *     battle.banners         { at, unit }: hang(i) makes a target of one; `weary`: all four are ash, the trebuchets are slow
 *     battle.help            falcon riders who have seen a beacon: one for each that burnt for HELP seconds
 *     battle.front           0 … 1: how far the host has come forward; ruin 0 … 1: how much of the city burns
 *     battle.ram             { at, hp, roll(s), swing(k) }, battle.lower(i): a chain of the drawbridge gives; bridged: it is down
 *     battle.burst()         the gate falls in, and the host pours through
 *     battle.shriek()        the Rider's cry (the flare key): whoever is near loses his nerve for FEAR seconds: scared(at)
 *     battle.lob(o)          something thrown in an arc: { from, to, sec, high, toy, r, land(at) }
 *   spawnBallista(battle, at), spawnRider(battle, path, o), spawnSling(battle, i, ram), spawnCauldron(battle, side, ram)   the city's own
 *   spawnKing(battle)      the boss: { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js)
 *        lamps    three lamps feed him with light: put them out
 *        shield   three clasps hold his shield
 *        bell     he strikes where he saw the Rider last: let that be the bell tower, twice, and it comes down on him
 *        heart    on one knee, his breastplate broken
 * Every height is measured from the plain.
 */
import { playBossRoar, playGlass, playGreatBell, playNova, playShriek, playThud, _playKeyClick } from '../../audio.js';
import { damagePlayer } from '../../combat/collision.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene as world } from '../../core/scene.js';
import { createExplosion } from '../../effects/effects.js';
import { FIRE, GLOW, PUFF, RING, SPARK, emit } from '../../effects/particles.js';
import { HARD } from '../../sim/solids.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { movables } from '../movables.js';
import { armour, mount, nearest, phases, shaken, sumHp } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, ownShot, pitchTo, sees, shoot, turnTo } from '../toys.js';
import { trigger } from '../triggers.js';
import { CITY, FIELD, GATE, KING, RUINS, round } from './whitebellMap.js';
import * as M from './whitebellModels.js';
import { TAU, V, burst, clamp01, ease, near, pick, rnd } from './spaceKit.js';

const F = groundLevel, HELP = 16, FEAR = 4, REACH = 260, BLADE = 11;
const SMOKE = [0.16, 0.15, 0.16], EMBER = [1, 0.6, 0.25], GHOST = [0.45, 1, 0.65], GOLD = [1, 0.85, 0.45], DUST = [0.72, 0.68, 0.6], STONE = [0.93, 0.9, 0.84], MUD = [0.32, 0.27, 0.22];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
const shots = () => { ownShot('light', { r: 3.4, make: M.light, straight: true }); ownShot('bolt', { r: 2.6, make: M.bolt, straight: true }); ownShot('rock', { r: 4.6, make: M.boulder }); };

const named = o => Object.assign(makeUnit(o), { name: o.name });

/** The point `s` units along an open path of [x, z] → the heading there. */
function way(path, s, out) {
    for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (s > l && i < path.length - 1) { s -= l; continue; }
        const k = Math.min(1, s / l); out.set(a[0] + (b[0] - a[0]) * k, F, a[1] + (b[1] - a[1]) * k); return Math.atan2(b[0] - a[0], b[1] - a[1]);
    }
    return 0;
}
const lengthOf = path => path.slice(1).reduce((n, b, i) => n + Math.hypot(b[0] - path[i][0], b[1] - path[i][1]), 0);
const flames = (at, k, s, wide = 5) => { if (Math.random() < s * 34 * k) emit(FIRE, at.x + rnd(-wide, wide), at.y + rnd(-2, 3), at.z + rnd(-wide, wide), { vx: rnd(-3, 3), vy: rnd(14, 34) * (0.6 + 0.4 * k), vz: rnd(-3, 3), life: rnd(0.5, 1), s0: wide * 1.2, s1: 1.5, a: 0.9 }); if (Math.random() < s * 5 * k) emit(PUFF, at.x + rnd(-wide, wide), at.y + 14, at.z, { vx: rnd(3, 9), vy: rnd(12, 22), life: rnd(2.6, 4.4), s0: wide, s1: wide * 4.4, color: SMOKE, a: 0.5 }); if (Math.random() < s * 6 * k) emit(SPARK, at.x, at.y + 4, at.z, { vx: rnd(-12, 12), vy: rnd(20, 44), vz: rnd(-12, 12), life: 1.3, s0: 0.8, s1: 0.3, color: EMBER, glow: 1 }); };

export function createBattle(scene) {
    shots();
    const add = (m, x, y, z, ry = 0) => { m.position.set(x, F + y, z); m.rotation.y = ry; scene.add(m); return m; }, solids = movables(solidWorld());
    // --- The host: ten companies on either side of the road, two siege towers, three catapults ---
    const block = (seed, torches) => { const g = new THREE.Group(), dark = [], lit = []; for (let i = 0; i < 13; i++) for (let j = 0; j < 12; j++) { const n = seed * 200 + i * 12 + j; (torches && n % 9 === 0 ? lit : dark).push([(i - 6) * 3.5 + (pick(n) - 0.5) * 1.5, 0, (j - 5.5) * 3.9 + (pick(n + 7) - 0.5) * 1.5, Math.PI + (pick(n + 3) - 0.5) * 0.4, 1.4 + 0.3 * pick(n + 5)]); } g.add(M.crowd('dark', dark)); if (lit.length) g.add(M.crowd('torch', lit)); return g; };
    const companies = [-380, -310, -240, -165, -100, 170, 235, 300, 365, 430].flatMap((x, i) => [0, 1].map(row => ({ g: add(block(i * 2 + row, row === 0 || i % 2), x + row * 12, 0, 440 + row * 62), z: 440 + row * 62, i: i + row * 3 })));
    const towers = RUINS.towers.map(([x, z, a]) => ({ m: add(M.siegeTower(), x, 0, z, Math.PI + a), from: new THREE.Vector3(x * 1.15, F, z + 150), to: new THREE.Vector3(...[round(a, 384)].map(([u, w]) => [u, F, w])[0]), solid: solids.add({ k: 'cyl', id: `tower.${x}`, cx: x, cz: z, r: 12, y0: F, y1: F + 66, m: HARD }) }));
    const engines = [[-300, 268], [-128, 285], [306, 262]].map(([x, z], i) => { const c = M.catapult(); add(c.root, x, 0, z, Math.PI); return { ...c, wait: 2 + i * 1.7, k: 0 }; });
    // --- The city: men on its walls, its gate, its bridge ---
    const wall = (tier, n, from, to) => Array.from({ length: n }, (_, i) => { const a = from + (to - from) * (i + 0.8 * pick(i + tier * 50)) / n, [x, z] = round(a, CITY.tiers[tier].r - 3.4); return [x, F + CITY.tiers[tier].top, z, a, 1]; });
    scene.add(M.crowd('white', [...wall(0, 130, -1.5, 1.5), ...wall(1, 80, -1.3, 1.3), ...wall(2, 40, -1.1, 1.1), ...[-1, 1].flatMap(s => Array.from({ length: 9 }, (_, i) => [s * GATE.side + Math.sin(i * 0.7) * 11, F + GATE.high, GATE.z + Math.cos(i * 0.7) * 11, i * 0.7, 1]))]));
    const leaves = M.gate(GATE.wide, GATE.tall); add(leaves.left, -GATE.wide / 2, 0, GATE.z + 4); add(leaves.right, GATE.wide / 2, 0, GATE.z + 4);
    let gateSolid = solids.add({ k: 'box', id: 'gate', min: [-GATE.wide / 2, F, GATE.z - 14], max: [GATE.wide / 2, F + GATE.tall, GATE.z + 6], m: HARD });
    const span = -23 - (GATE.z + 9), bridge = add(M.bridge(24, span), 0, 1.6, GATE.z + 9), wheels = GATE.wheels.map(at => add(M.wheel(), ...at)), chainGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6), chainMat = new THREE.MeshStandardMaterial({ color: 0x3a3a42, metalness: 0.5, roughness: 0.5 }), chains = [0, 1].map(() => { const m = new THREE.Mesh(chainGeo, chainMat); scene.add(m); return m; }), loose = [0, 0]; let down = 0;
    const slings = FIELD.slings.map(({ a, r, top }) => { const t = M.trebuchet(), [x, z] = round(a, r); add(t.root, x, top, z, a); t.arm.rotation.x = -2.2; return t; });
    const banners = FIELD.banners.map(({ a, tier }, i) => { const { r, top } = CITY.tiers[tier], [x, z] = round(a, r + 9), m = M.banner(36), g = new THREE.Group(); g.add(m); add(g, x, top + (tier ? 9 : -3), z, a); return { g, m, i, at: g.position, unit: null, burnt: false }; });
    // --- The beacons and the drums ---
    const beacons = FIELD.beacons.map(({ at: [x, z], foot }) => { const pile = add(M.pyre(), x, foot + FIELD.fire - 16, z), me = { at: V([x, foot + FIELD.fire + 6, z]), pile, burning: false, k: 0, t: 0, called: false, light() { if (me.burning) return; me.burning = true; playNova(0.4); burst(me.at, 16, { kind: FIRE, v: 40, up: 40, s0: 9, s1: 2 }); }, out() { me.burning = false; playNova(0.6); burst(me.at, 34, { color: SMOKE, v: 70, up: 40, s0: 9, s1: 34, life: 2.4 }); } }; return me; });
    const drums = FIELD.drums.map(([x, z]) => { const d = M.drum(); add(d.root, x, 0, z, Math.atan2(-x * 0.3, -1) ); return { ...d, at: V([x, 38, z]), awake: false }; });
    // --- The ram ---
    const cart = M.ram(), pair = [0, 1].map(i => { const t = M.troll(i); t.root.position.set(i ? 5.4 : -5.4, 0, 29); cart.root.add(t.root); return t; }), long = lengthOf(FIELD.road); scene.add(cart.root);
    const ram = { at: cart.root.position, hp: 100, s: 0, swinging: 0, get there() { return ram.s >= long; }, back() { ram.hp = 100; ram.s = 0; ram.pushed = 0; place(); }, pushed: 0,
        roll(s) { const was = ram.s; ram.s = Math.min(long, ram.s + s * 11.5 * battle.pulled); turn(ram.s - was); place(); },
        push(s) { ram.pushed = Math.min(1, ram.pushed + s * 0.45); turn(s * 5); place(); return ram.pushed >= 1; },
        swing(k) { cart.log.position.z = -7 * Math.sin(Math.min(1, k * 1.5) * Math.PI / 2) * (k < 0.66 ? 1 : 0) + (k >= 0.66 ? -7 + 14 * ((k - 0.66) / 0.34) ** 2 : 0); }, hurt(n) { ram.hp = Math.max(0, ram.hp - n); burst(ram.at, 10, { color: MUD, v: 50 }); } };
    let stride = 0; const turn = d => { stride += d; for (const w of cart.wheels) w.rotation.x += d / 3.4; };
    const place = () => { const a = way(FIELD.road, ram.s, ram.at); if (ram.pushed) ram.at.z += (FIELD.strike - ram.at.z) * ram.pushed; cart.root.rotation.y = ram.s > 0 && ram.s < long - 2 ? cart.root.rotation.y + Math.atan2(Math.sin(a - cart.root.rotation.y), Math.cos(a - cart.root.rotation.y)) * 0.04 : a; };
    const runners = M.crowd('dark', Array.from({ length: 150 }, () => [0, -50, 0])); runners.frustumCulled = false; runners.visible = false; scene.add(runners);
    const flying = [], fires = [[-0.5, 0, 24], [0.75, 0, 40], [-1.0, 1, 30], [0.35, 1, 24], [0.1, 0, 44], [-0.3, 2, 30], [0.9, 2, 28], [-0.75, 0, 40], [0.55, 1, 40], [-0.15, 1, 30]].map(([a, tier, off]) => { const [x, z] = round(a, CITY.tiers[tier].r - off); return V([x, CITY.tiers[tier].top + 12, z]); });
    let t = 0, storm = -1, toll = 0, fear = 0, volley = 3, alarm = 0; const cry = new THREE.Vector3();
    const battle = {
        beacons, drums, banners, slings, wheels, ram, solids, help: 0, front: 0, ruin: 0.12, weary: false, war: 0, get pulled() { return drums.every(d => d.awake) ? 1.35 : 1; }, get bridged() { return down >= 1; }, get open() { return storm >= 0; }, get stormed() { return storm; },
        wake(i) { drums[i].awake = true; playThud(1); emit(RING, drums[i].at.x, F + 20, drums[i].at.z, { life: 0.7, s0: 8, s1: 90, color: EMBER, glow: 1 }); },
        lower(i) { loose[i] = 1; _playKeyClick(); playThud(0.4); burst(wheels[i].position, 14, { kind: SPARK, color: GOLD, v: 60, glow: 1, s0: 2, s1: 1 }); },
        burst() { storm = 0; solids.remove(gateSolid); gateSolid = null; playThud(1.4); createExplosion(_v.set(0, F + 20, GATE.z + 6), 1.5); burst(_v, 50, { color: [0.5, 0.38, 0.24], v: 120, g: 160, s0: 5, s1: 3 }); battle.ruin = Math.max(battle.ruin, 0.6); alarm = 6; },
        shriek() { fear = FEAR; cry.copy(plane.position); playShriek(1); for (let i = 0; i < 3; i++) emit(RING, cry.x, cry.y, cry.z, { life: 0.9, s0: 10, s1: REACH, color: GHOST, glow: 1, a: 0.5 }, i * 0.13); },
        scared: at => fear > 0 && at.distanceTo(cry) < REACH,
        lob({ from, to, sec, high, toy = 'rock', r = 3, land = () => {} }) { const m = toy === 'fire' ? M.fireball() : M.boulder(); m.scale.setScalar(r); m.userData.noHit = true; scene.add(m); flying.push({ m, from: from.clone(), to: to.clone(), sec, high, t: 0, land, fire: toy === 'fire' }); },
        step(dt, s) {
            t += s; fear = Math.max(0, fear - s);
            for (const b of beacons) { b.k = near(b.k, b.burning ? 1 : 0, s * (b.burning ? 0.35 : 3)); if (b.k > 0.05) { flames(b.at, 0.5 + 1.6 * b.k, s, 6); emit(GLOW, b.at.x, b.at.y + 4, b.at.z, { life: 0.05, s0: 30 * b.k + 8 * Math.random(), s1: 34, color: EMBER, glow: 1, a: 0.4 }); } else if (b.t > 0 && Math.random() < s * 5) emit(PUFF, b.at.x, b.at.y, b.at.z, { vx: 6, vy: 14, life: 3, s0: 4, s1: 18, color: SMOKE, a: 0.45 }); if (b.burning && (b.t += s) > HELP && !b.called) { b.called = true; battle.help++; } }
            // The companies tread on the spot, and forward when the front moves
            for (const c of companies) { const z = c.z - 150 * battle.front, moving = Math.abs(c.g.position.z - z) > 0.5; c.g.position.z = near(c.g.position.z, z, 9 * s); c.g.position.y = F + Math.abs(Math.sin(t * (moving ? 5 : 1.4) + c.i)) * (moving ? 0.5 : 0.15); }
            for (const o of towers) { o.m.position.lerpVectors(o.from, o.to, ease(clamp01(battle.front * 0.9 + 0.04))); o.m.rotation.z = Math.sin(t * 1.3 + o.from.x) * 0.012; o.solid.cx = o.m.position.x; o.solid.cz = o.m.position.z; }
            for (const e of engines) { if ((e.wait -= s) <= 0) { e.wait = 5.5 + 4 * Math.random(); e.k = 1; const at = fires[Math.floor(Math.random() * fires.length)]; battle.lob({ from: _from.copy(e.root.position).setY(F + 18), to: at, sec: 3.4, high: 110, toy: 'fire', r: 2.6, land: q => { burst(q, 12, { kind: FIRE, v: 46, up: 30, s0: 9, s1: 2, life: 0.8 }); burst(q, 6, { color: SMOKE, v: 24, s0: 8, s1: 26 }); if (q.distanceTo(plane.position) < 300) playThud(0.25); } }); } e.k = Math.max(0, e.k - s * 0.5); e.arm.rotation.x = e.k > 0.8 ? -1.2 + 6.5 * (1 - e.k) : -1.2 + 1.3 * e.k / 0.8 * (e.k > 0 ? 1 : 0); }
            for (const [i, d] of drums.entries()) { const beat = (t * 1.6 + 0) % 1, b2 = (t * 1.6 + 0.5) % 1; if (d.awake) { d.sticks[0].rotation.x = -0.2 - 0.75 * Math.exp(-beat * 6); d.sticks[1].rotation.x = -0.2 - 0.75 * Math.exp(-b2 * 6); d.skin.position.z = 0.6 * Math.exp(-beat * 9) * Math.sin(beat * 60); if (beat < s * 1.6) emit(RING, d.at.x, F + 3, d.at.z, { life: 0.5, s0: 8, s1: 34, color: DUST, a: 0.25 }); } else { d.sticks[0].rotation.x = d.sticks[1].rotation.x = 0.55 + 0.03 * Math.sin(t + i); } }
            // The bridge on its chains
            wheels.forEach((w, i) => { if (loose[i]) w.rotation.z += s * 7 * (1 - down); }); if (loose[0] && loose[1] && down < 1) { down = Math.min(1, down + s * (0.25 + 1.6 * down)); if (down === 1) { playThud(1.2); for (let i = 0; i < 26; i++) emit(PUFF, rnd(-14, 14), F + 3, rnd(-50, -20), { vx: rnd(-24, 24), vy: rnd(4, 20), vz: rnd(-10, 24), life: 1.6, s0: 5, s1: 20, color: DUST, a: 0.5 }); } } bridge.rotation.x = 0.06 + (Math.PI / 2 - 0.06) * down + (loose[0] + loose[1] === 1 ? 0.05 : 0);
            chains.forEach((c, i) => { _v.set((i ? 1 : -1) * 10.6, span * 0.94, 1).applyEuler(bridge.rotation).add(bridge.position); _w.copy(wheels[i].position); c.position.lerpVectors(_v, _w, 0.5); c.scale.y = _v.distanceTo(_w); c.quaternion.setFromUnitVectors(UP, _w.sub(_v).normalize()); });
            for (const b of banners) if (!b.burnt) { const P = b.m.geometry.attributes.position, R = b.m.userData.rest; for (let i = 0; i < P.count; i++) P.setZ(i, (-R[i * 3 + 1] / 36) * 3.4 * (0.6 + Math.sin(t * 2.6 + R[i * 3 + 1] * 0.2 + R[i * 3] * 0.12 + b.i))); P.needsUpdate = true; }
            pair.forEach((o, i) => { const q = stride * 0.32 + i * 1.4; o.legs[0].rotation.x = Math.sin(q) * 0.6; o.legs[1].rotation.x = -Math.sin(q) * 0.6; o.arms.forEach((a, k) => { a.rotation.x = -0.5 + 0.2 * Math.sin(q + k * Math.PI); }); o.root.position.y = Math.abs(Math.sin(q)) * 0.6; o.root.rotation.z = Math.sin(q) * 0.05; });
            if (ram.pushed) { pair[0].root.position.x = near(pair[0].root.position.x, -13, 8 * s); pair[1].root.position.x = near(pair[1].root.position.x, 13, 8 * s); for (const o of pair) o.root.position.z = near(o.root.position.z, 8, 12 * s); } else pair.forEach((o, i) => { o.root.position.x = i ? 5.4 : -5.4; o.root.position.z = 29; });
            if (ram.hp < 60 && ram.hp > 0) flames(_v.copy(ram.at).setY(F + 17), (60 - ram.hp) / 60, s, 4);
            for (const o of [...flying]) { o.t += s / o.sec; const k = Math.min(1, o.t); o.m.position.lerpVectors(o.from, o.to, k); o.m.position.y += o.high * 4 * k * (1 - k); o.m.rotation.x += s * 4; if (o.fire) { emit(FIRE, o.m.position.x, o.m.position.y, o.m.position.z, { life: 0.5, s0: 5.5, s1: 1, a: 0.9 }); if (Math.random() < 0.3) emit(PUFF, o.m.position.x, o.m.position.y, o.m.position.z, { life: 1.6, s0: 3, s1: 9, color: SMOKE, a: 0.35 }); } else if (Math.random() < 0.25) emit(PUFF, o.m.position.x, o.m.position.y, o.m.position.z, { life: 0.8, s0: 2, s1: 6, color: DUST, a: 0.3 }); if (k >= 1) { flying.splice(flying.indexOf(o), 1); scene.remove(o.m); o.land(o.to); } }
            // Arrows from the walls, by the dozen
            if ((volley -= s) <= 0) { volley = 2.2 + 2 * Math.random(); const a = rnd(-0.8, 0.8); for (let i = 0; i < 16; i++) { const [x, z] = round(a + rnd(-0.12, 0.12), 332), v = rnd(70, 92); emit(SPARK, x, F + 50, z, { vx: Math.sin(a) * v, vy: rnd(34, 46), vz: Math.cos(a) * v, g: 44, life: 2.8, s0: 0.8, s1: 0.8, color: [0.95, 0.9, 0.75], a: 0.9 }, rnd(0, 0.35)); } }
            for (let i = 0; i < fires.length; i++) if (i < fires.length * battle.ruin) flames(fires[i], 0.7, s, 7);
            if (storm >= 0) { storm += s; leaves.left.rotation.y = near(leaves.left.rotation.y, 1.9, 5 * s); leaves.right.rotation.y = near(leaves.right.rotation.y, -2.2, 6 * s); leaves.left.rotation.z = near(leaves.left.rotation.z, 0.2, s); runners.visible = true; for (let i = 0; i < 150; i++) { const k = (storm * 0.085 + pick(i)) % 1, x = (pick(i + 300) - 0.5) * (13 + 70 * (1 - k)); if (storm * 0.085 < 1 - pick(i) - 0.1 && k < 0.02) continue; const z = 230 - 306 * k; runners.setMatrixAt(i, _m.makeRotationY(Math.PI + (pick(i + 9) - 0.5) * 0.3).setPosition(Math.abs(x) < 10 && z > -78 && z < 0 ? x + Math.sign(x) * 9 : x, F + (z < -18 ? 2.4 : 0) + Math.abs(Math.sin(storm * 9 + i)) * 0.7, z)); } runners.instanceMatrix.needsUpdate = true; }
            if (alarm > 0 && (toll -= s) <= 0) { toll = 1.5; alarm--; playGreatBell(0.8); }
            const war = drums.filter(d => d.awake).length; if (war && plane.position.z > -100) { const b = Math.floor(t * 1.6); if (b !== battle.war) { battle.war = b; if (b % 2 === 0) playThud(0.1 * war / 4); } }
        },
    };
    place(); return battle;
}

// --- The city's own ----------------------------------------------------------------------------------------------------------
const wreck = at => { createExplosion(at, 0.9); burst(at, 18, { color: [0.6, 0.45, 0.28], v: 90, g: 140, s0: 3, s1: 2 }); };
export function spawnBallista(battle, [x, y, z], hp = 50) {
    const { root, bow } = M.ballista(); root.position.set(x, F + y, z); let wait = 120 + Math.random() * 80, load = 0;
    const unit = named({ group: root, name: 'Ballista', hp, color: '#8fc4ff', labelY: 22, radius: 12, xp: 30, think(au, dt) {
        _from.copy(root.position).y += 9; const scared = battle.scared(root.position), at = aimPoint(_from, 1.15); if (!scared) { turnTo(root, Math.atan2(at.x - _from.x, at.z - _from.z), 0.03 * dt); bow.rotation.x = near(bow.rotation.x, Math.max(-1.3, Math.min(0.4, pitchTo(_from, at))), 0.03 * dt); } load = Math.max(0, load - 0.04 * dt); bow.position.z = -2 * load;
        if (scared || (wait -= dt) > 0) return; if (!sees(_from, 420)) { wait = 20; return; } root.updateWorldMatrix(true, true); _from.set(...M.MUZZLE).applyMatrix4(bow.matrixWorld); shoot(_from, at, { toy: 'bolt', speed: 1.15, damage: 9, spread: 0.025 }); load = 1; _playKeyClick(); wait = 170 + Math.random() * 70;
    } });
    return unit;
}
/** A white rider along `path`; `arrive()` when he is there. With a torch he rides for a beacon, else he couches his lance. */
export function spawnRider(battle, path, { torch = false, speed = 22, hp = 40, arrive = () => {} }) {
    const { root, legs, arm } = M.horseman(torch), total = lengthOf(path); let s = 0, t = 0, rear = 0; root.rotation.y = way(path, 0, root.position);
    const unit = named({ group: root, name: torch ? 'Torch-bearer' : 'Knight', hp, color: torch ? '#ffb04a' : '#d8e6ff', labelY: 18, radius: 11, xp: 30, think(au, dt) {
        const k = dt / TARGET_FPS; t += k; const scared = battle.scared(root.position); rear = near(rear, scared ? 1 : 0, 3 * k); if (!scared) s += speed * k; const y = Math.abs(Math.sin(t * 9)) * 1.1; turnTo(root, way(path, s, _v), 0.09 * dt); root.position.set(_v.x, F + y * (1 - rear) + 1.5 * rear, _v.z); root.rotation.x = -0.75 * rear - 0.08 * Math.sin(t * 9); legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 11 + (i < 2 ? 0 : 2) + (i % 2) * 0.7) * 0.9 * (1 - rear) - (i < 2 ? 1 : 0) * rear; });
        if (torch) { arm.getWorldPosition(_w); emit(FIRE, _w.x, _w.y + 5.6, _w.z, { vy: 12, life: 0.4, s0: 3, s1: 0.6, a: 0.9 }); } if (Math.random() < 0.3 * (1 - rear)) emit(PUFF, root.position.x, F + 1, root.position.z, { vy: 4, life: 0.9, s0: 2, s1: 8, color: DUST, a: 0.35 });
        if (s >= total && !au.over) { au.over = true; arrive(au); }
    } });
    return unit;
}
/** A trebuchet of the city: it throws at the ram for as long as there is one. */
export function spawnSling(battle, i, live) {
    const { root, arm } = battle.slings[i]; let k = 0, wait = 3 + i * 2.2, thrown = false; const hand = new THREE.Vector3(), aim = new THREE.Vector3();
    const unit = named({ group: root, name: 'Trebuchet', hp: 130, color: '#8fc4ff', labelY: 58, radius: 24, think(au, dt) {
        const s = dt / TARGET_FPS; if (battle.scared(root.position)) return; if (k > 0) { k = Math.min(1, k + s / 0.9); arm.rotation.x = -2.2 + 2.5 * ease(k); if (k > 0.72 && !thrown) { thrown = true; root.updateWorldMatrix(true, true); hand.set(0, M.ARM.long, 0).applyMatrix4(arm.matrixWorld); const miss = Math.random() < 0.4, sec = 3; aim.copy(battle.ram.at); if (!battle.ram.there) { aim.z -= 9 * sec; aim.x += (battle.ram.at.x > 0 ? -2 : 2) * sec; } if (miss) { aim.x += (Math.random() < 0.5 ? -1 : 1) * rnd(18, 32); aim.z += rnd(-14, 20); }
            battle.lob({ from: hand, to: aim, sec, high: 60, r: 3.4, land: at => { burst(at, 16, { color: MUD, v: 60, up: 40, s0: 5, s1: 16 }); if (at.distanceTo(plane.position) < 320) playThud(0.5); if (!miss && live()) battle.ram.hurt(8); } }); playThud(0.2); } if (k >= 1) { k = 0; thrown = false; wait = battle.weary ? 9.5 : 6; } } else { arm.rotation.x = near(arm.rotation.x, -2.2, 0.9 * s); if (live() && (wait -= s) <= 0) k = 0.001; }
    } });
    shapeOf(root); return unit;
}
/** Boiling pitch over the gate: when the ram stands under it, it tips. */
export function spawnCauldron(battle, side, live) {
    const pot = M.cauldron(); pot.position.set(side * 13, F + 71, GATE.z + 10); let wait = 3 + side, tip = 0, poured = false;
    return named({ group: pot, name: 'Cauldron', hp: 50, color: '#ffb04a', labelY: 14, radius: 10, think(au, dt) {
        const s = dt / TARGET_FPS; if (Math.random() < s * 8) emit(PUFF, pot.position.x, pot.position.y + 5, pot.position.z, { vy: 12, life: 1.2, s0: 3, s1: 10, color: SMOKE, a: 0.4 }); if (battle.scared(pot.position)) return;
        if (live() && tip === 0 && (wait -= s) <= 0) { tip = 0.001; poured = false; } if (tip > 0) { tip = Math.min(1, tip + s * 0.6); pot.rotation.x = 1.9 * Math.sin(tip * Math.PI); if (tip > 0.3 && tip < 0.7) for (let i = 0; i < 3; i++) emit(FIRE, pot.position.x + rnd(-3, 3), pot.position.y - 3, pot.position.z + 6, { vx: rnd(-3, 3), vy: -20, vz: rnd(4, 14), g: 90, life: 1, s0: 4, s1: 2.4, a: 0.95 }); if (tip > 0.6 && !poured) { poured = true; battle.ram.hurt(6); burst(battle.ram.at, 14, { kind: FIRE, v: 34, up: 30, s0: 8, s1: 2 }); } if (tip >= 1) { tip = 0; wait = 6.5; } }
    } });
}
export { wreck };

/** A falcon rider: comes in over the mountains, circles the city and stoops at the plane. */
function spawnFalcon(battle, i) {
    const { root, wings } = M.falcon(); root.position.copy(V([(i - 1) * 260, 420, -900])); let t = i * 2.1, wait = 130 + i * 40; const v = new THREE.Vector3();
    return named({ group: root, name: 'Falcon rider', hp: 50, color: '#ffffff', labelY: 16, radius: 14, think(au, dt) {
        const s = dt / TARGET_FPS, scared = battle.scared(root.position); t += s; const a = t * 0.32 + i * 2.1, r = 215 + 30 * Math.sin(t * 0.5 + i); _w.set(CITY.x + Math.sin(a) * r, F + 320 + 34 * Math.sin(t * 0.7 + i * 2), CITY.z + Math.cos(a) * r); _v.subVectors(_w, root.position); const d = _v.length(); _v.multiplyScalar(Math.min(1.15, d * 0.03) / Math.max(1, d)); if (scared) _v.set(v.x, -0.6, v.z); v.lerp(_v, Math.min(1, 0.05 * dt)); root.position.addScaledVector(v, dt); if (v.lengthSq() > 0.01) { turnTo(root, Math.atan2(v.x, v.z), 0.06 * dt); root.rotation.z = near(root.rotation.z, scared ? 1.2 : -0.35, 0.03 * dt); } const f = Math.sin(t * (scared ? 16 : 6.5)); wings[0].rotation.z = -f * 0.6; wings[1].rotation.z = f * 0.6;
        if (scared || (wait -= dt) > 0) return; _from.copy(root.position); if (!sees(_from, 380)) { wait = 20; return; } shoot(_from, aimPoint(_from, 1), { toy: 'bolt', speed: 1, damage: 7, spread: 0.04 }); wait = 190 + Math.random() * 60;
    } });
}

// --- The First King ----------------------------------------------------------------------------------------------------------
const LAMP_HP = 90, CLASP_HP = 80, HEART = 620, SPRING = Math.PI * 0.86;
/** As he has stood for four hundred years: the sword held up over the city. */
export function statue() {
    const group = new THREE.Group(), king = M.king(); king.root.position.y = KING.stone; group.add(king.root); king.sword.rotation.set(-SPRING, 0, -0.12); king.shield.rotation.set(-0.35, 0, 0.12); king.guard.rotation.x = 0.35; group.userData.king = king; return group;
}
/** The bell tower beside him, from the start; `strike()` cracks it, the second one brings it down. */
export function bellTower(battle) {
    const { at: [x, y, z], half, high } = KING.tower, o = M.bellTower(KING.tower); o.root.position.set(x, F + y, z); world.add(o.root); const solid = battle.solids.add({ k: 'box', id: 'belltower', min: [x - half - 1, F + y, z - half - 1], max: [x + half + 1, F + y + high, z + half + 1], m: HARD });
    let hits = 0, fall = 0, ring = 0; const me = { hits: () => hits, down: () => fall >= 1, at: V([x, y + high * 0.72, z]), step(s) { ring = Math.max(0, ring - s * 0.3); o.bell.rotation.z = Math.sin(performance.now() / 260) * 0.7 * ring; if (hits > 1 && fall < 1) { fall = Math.min(1, fall + s * (0.35 + 1.5 * fall)); o.top.rotation.z = -1.5 * fall * fall; o.top.position.x = 42 * fall * fall; o.top.position.y = high * 0.4 + 26 * Math.sin(fall * Math.PI) - 8 * fall; if (Math.random() < 0.6) emit(PUFF, x + rnd(-10, 40), F + y + high * 0.5, z + rnd(-14, 14), { vx: 20, vy: rnd(0, 30), life: 1.6, s0: 7, s1: 24, color: STONE, a: 0.6 }); if (fall === 1) { o.top.visible = false; playGreatBell(1.4, 82); playThud(1.4); createExplosion(_v.set(x + 48, F + y + 60, z), 1.6); burst(_v, 60, { color: STONE, v: 170, g: 170, s0: 9, s1: 6 }); burst(_v, 20, { kind: SPARK, color: GOLD, v: 160, glow: 1, s0: 4, s1: 1 }); } } },
        strike() { hits++; ring = 1; playGreatBell(1.1); playThud(1); o.top.rotation.x = 0.05 * hits; burst(me.at, 34, { color: STONE, v: 110, g: 140, s0: 6, s1: 4 }); if (hits === 2) battle.solids.remove(solid); } };
    return me;
}
export function spawnKing(battle, tower) {
    shots(); const group = statue(), king = group.userData.king, H = M.KING_H, stand = new THREE.Group(); world.add(stand); group.position.set(KING.at[0], F + KING.at[1], KING.at[2]); shapeOf(group);
    let t = 0, wake = 0, wait = 150, volley = 0, blow = -1, struck = false, at = null, kneel = 0, bash = 0, guard = 0, stung = false; const blade = [new THREE.Vector3(), new THREE.Vector3()], heart = new THREE.Vector3();
    const lamps = KING.lamps.map(({ a, r }) => { const [x, z] = round(a, r); return Object.assign(mount({ parent: stand, mesh: M.lamp(), at: [x, F + 172 + KING.spire + 13, z], name: 'Lamp of the kings', hp: LAMP_HP, color: '#ffe08a', radius: 15, labelY: 20 }), { charge: 0 }); }), share = shaken(lamps, 0.12);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), beams = lamps.map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(6, 2.2, 1, 14, 1, true), beamMat); m.userData.noHit = true; world.add(m); return m; });
    const clasps = [[-11, 13, 5], [11, 13, 5], [0, -17, 5]].map(q => mount({ parent: king.guard, mesh: M.clasp(), at: q, name: 'Clasp', hp: CLASP_HP, color: '#ffcf6a', radius: 9, labelY: 12, open: () => fight.index === 1 })), dent = shaken(clasps, 0.3), falcons = [];
    const lure = trigger({ at: V([KING.tower.at[0] - 52, 214 + 62, KING.tower.at[2]]), r: 40, by: 'fly', label: 'bell tower', onSet() { at = tower.at; blow = 0; struck = false; } });
    const lit = () => lamps.filter(o => o.alive).length, held = () => clasps.filter(o => o.alive).length;
    const unit = named({ group, name: 'The First King', hp: HEART, color: '#ffe6a0', xp: 400, boss: true, radius: 70, resist: armour(() => fight, () => heart, { add(n) { (fight.index === 0 ? share : dent).add(n); } }), think(au, dt) {
        const s = dt / TARGET_FPS, i = fight.index; t += s; wake = Math.min(1, wake + s * 0.45); lure.step(dt); tower.step(s);
        if (wake < 1) { king.eyes.visible = king.seams.visible = true; king.seams.material.emissiveIntensity = wake * (0.6 + 0.4 * Math.sin(t * 30)); if (Math.random() < 0.7) emit(PUFF, group.position.x + rnd(-24, 24), F + 226 + rnd(0, 120), group.position.z + rnd(-14, 18), { vy: -18, life: 1.8, s0: 3, s1: 14, color: STONE, a: 0.6 }); king.head.rotation.x = 0.3 * ease(wake); king.sword.rotation.x = -SPRING + 0.7 * ease(wake); if (wake >= 1) playBossRoar(); seat(); return; }
        king.seams.material.emissiveIntensity = 0.55 + 0.3 * Math.sin(t * 2.4) + (i === 3 ? 0.5 : 0); king.eyes.material.emissiveIntensity = 0.8 + (blow >= 0 ? 1.4 : 0);
        // He turns on his plinth, stone on stone
        const face = blow >= 0 && at ? Math.atan2(at.x - group.position.x, at.z - group.position.z) : headingToPlayer(group), was = group.rotation.y; if (!state._playerDown || at) turnTo(group, face, (blow >= 0 ? 0.06 : i === 3 ? 0.03 : 0.018) * dt); if (Math.abs(group.rotation.y - was) > 0.012 * dt && Math.random() < 0.25) { const a = rnd(0, TAU); emit(PUFF, group.position.x + Math.sin(a) * 24, F + 227, group.position.z + Math.cos(a) * 24, { vy: 5, life: 1.1, s0: 3, s1: 11, color: STONE, a: 0.4 }); }
        kneel = near(kneel, i === 3 ? 1 : 0, 0.7 * s); king.hips.position.y = -20 * ease(kneel); king.hips.rotation.x = 0.12 * kneel; king.torso.rotation.x = 0.16 * kneel + bash * 0.1; const g = king.head.position; king.head.rotation.x = Math.max(-0.6, Math.min(0.5, pitchTo(_v.copy(group.position).setY(F + 226 + H.head), plane.position))) * 0.7 + g.x;
        guard = near(guard, i <= 1 && held() ? (blow >= 0 ? 0.55 : 1) : 0, 1.6 * s); king.shield.rotation.set(-0.35 - 0.85 * guard, -0.45 * guard, 0.12); king.guard.rotation.set(0.35 + 0.85 * guard, 0.45 * guard, 0); king.shield.position.y = H.shoulder - H.hips + Math.sin(t * 1.1) * 0.6;
        swing(s, i); if (i === 0) shine(dt); if (i === 3) hail(dt); if (i < 3 && i > 0 && blow < 0 && (wait -= dt) <= 0 && !state._playerDown) { if (group.position.distanceTo(plane.position) < 420) { blow = 0; struck = false; at = null; } wait = i === 1 ? 190 : 230; }
        seat();
    } });
    /** One blow: up and back (that is the warning), down, and up again. A crescent of light leaves the blade. */
    function swing(s, i) {
        if (blow < 0) { king.sword.rotation.x = near(king.sword.rotation.x, i === 3 ? -0.5 : -1.75 + 0.05 * Math.sin(t), 1.4 * s); king.sword.rotation.z = near(king.sword.rotation.z, -0.12, s); stung = false; return; }
        const before = blow; blow += s; const up = 0.95, down = 1.2; if (before === 0) { playNova(0.6); }
        if (blow < up) { king.sword.rotation.x = near(king.sword.rotation.x, -3.3, 3.4 * s); king.sword.rotation.z = near(king.sword.rotation.z, 0.12, s); if (Math.random() < 0.8) { const k = Math.random(); emit(GLOW, blade[0].x + (blade[1].x - blade[0].x) * k, blade[0].y + (blade[1].y - blade[0].y) * k, blade[0].z + (blade[1].z - blade[0].z) * k, { life: 0.25, s0: 8, s1: 2, color: GOLD, glow: 1, a: 0.6 }); } } else if (blow < down) king.sword.rotation.x = -3.3 + 2.2 * ease((blow - up) / (down - up));
        if (blow >= up && blow < down + 0.15 && !stung && !state._playerDown) { _v.subVectors(blade[1], blade[0]); const k = clamp01(_w.subVectors(plane.position, blade[0]).dot(_v) / _v.lengthSq()); if (_w.copy(blade[0]).addScaledVector(_v, k).distanceTo(plane.position) < BLADE) { stung = true; damagePlayer(26, blade[1]); } }
        if (blow >= down - 0.06 && !struck) { struck = true; if (at) { tower.strike(); at = null; } else { _from.copy(blade[1]).lerp(blade[0], 0.35); const q = aimPoint(_from, 1, 0.8), n = i === 1 ? 7 : 5; for (let k = 0; k < n; k++) shoot(_from, q, { toy: 'light', speed: 1, damage: 8, spread: 0.01, turn: (k - (n - 1) / 2) * 0.1 }); playNova(0.8); } }
        if (blow > down + 0.7) { blow = -1; wait = Math.max(wait, 90); }
    }
    /** The lamps shoot: each glows up first. */
    function shine(dt) {
        for (const o of lamps) if (o.alive && o.charge > 0) { o.charge -= dt; emit(GLOW, o.at.x, o.at.y, o.at.z, { life: 0.07, s0: 40 - o.charge * 0.7, s1: 30, color: GOLD, glow: 1, a: 0.6 }); if (o.charge <= 0) { const q = aimPoint(_from.copy(o.at), 1, 0.8); for (let k = -1; k <= 1; k++) shoot(_from, q, { toy: 'light', speed: 1, damage: 7, spread: 0.02, turn: k * 0.07 }); _playKeyClick(); } }
        if ((wait -= dt) <= 0 && !state._playerDown) { const o = lamps[++volley % 3]; if (o.alive && sees(o.at, 460)) o.charge = 40; wait = between(45 + 15 * lit()); }
    }
    /** On his knee he tears stones out of the court. */
    function hail(dt) {
        bash = Math.max(0, bash - 0.03 * dt); if (kneel < 1 || (wait -= dt) > 0 || state._playerDown) return; if (group.position.distanceTo(plane.position) > 480) { wait = 20; return; } bash = 1; const many = ++volley % 3 === 0; _from.copy(heart).y += 26; const q = aimPoint(_from, 0.85, 0.6), n = many ? 12 : 4; for (let k = 0; k < n; k++) shoot(_from, q, { toy: 'rock', speed: 0.85, damage: 8, spread: many ? 0.02 : 0.07, turn: many ? k / n * TAU : (k - 1.5) * 0.1 }); playThud(0.6); burst(_v.set(group.position.x, F + 218, group.position.z), 12, { color: STONE, v: 60, s0: 5, s1: 16 }); wait = between(many ? 110 : 78);
    }
    function seat() {
        group.updateMatrixWorld(true); for (const o of lamps) o.seat(); for (const o of clasps) o.seat(); heart.set(...H.heart).sub(_v.set(0, H.hips, 0)).applyMatrix4(king.torso.matrixWorld); blade[0].set(0, -50, 3).applyMatrix4(king.sword.matrixWorld); blade[1].set(0, -110, 3).applyMatrix4(king.sword.matrixWorld);
        beams.forEach((m, i) => { const o = lamps[i]; m.visible = o.alive && fight.index === 0; if (!m.visible) return; m.position.lerpVectors(o.at, heart, 0.5); m.scale.set(1, o.at.distanceTo(heart), 1); m.quaternion.setFromUnitVectors(UP, _v.subVectors(heart, o.at).normalize()); }); beamMat.opacity = 0.2 + 0.08 * Math.sin(t * 5);
    }
    const fight = phases(() => unit.hp, [
        { note: () => tr`The lamps on the spires feed him with light, and shots do nothing. Shoot them out. Lamps left: ${lit()}.`, done: () => wake >= 1 && !lit(), aim: () => nearest(lamps)?.at ?? heart },
        { title: 'He has lowered his sword', sub: 'His shield turns every shot, but three golden clasps hold it together. Shoot them out.', enter() { playBossRoar(); wait = 90; for (let i = 0; i < Math.min(3, battle.help); i++) falcons.push(spawnFalcon(battle, i)); }, done: () => !held(), note: () => tr`Shoot the three golden CLASPS out of his shield (${held()} left). When he lifts his sword, get out of the way.`, aim: () => nearest(clasps)?.at ?? heart },
        { title: 'His shield is in pieces', sub: 'The shield is gone, but his armour still turns your shots. He strikes wherever he sees you: fly past the bell tower, and he will hit it.', enter() { king.guard.visible = false; playGlass(1); playThud(1); burst(king.guard.getWorldPosition(_v), 44, { color: STONE, v: 150, g: 150, s0: 7, s1: 4 }); at = null; blow = -1; wait = 200; }, step() { if (!lure.armed && blow < 0 && tower.hits() < 2) lure.arm(); }, done: () => tower.down(), trigger: () => (lure.armed ? lure : null), aim: () => (lure.armed ? lure.at : heart), note: () => (tower.hits() > 1 ? 'It is coming down on him!' : blow >= 0 && at ? 'He lifts his sword and strikes at this place: AWAY from here!' : tr`Fly close past the BELL TOWER. He strikes at you and hits the tower instead: ${tower.hits()} of 2.`) },
        { title: 'The bell has struck', sub: 'The bell has broken his breastplate, and he is on his knee. Fire at his stone heart.', floor: 0, open: () => kneel > 0.6, enter() { lure.rest(); king.plate.visible = false; king.heart.visible = true; at = null; blow = -1; wait = 120; battle.ruin = 0.9; playBossRoar(); }, note: () => 'His stone heart lies open: FIRE!', aim: () => heart },
    ]);
    seat();
    return { unit, fight, lamps, clasps, lure, tower, falcons, heart, aloft: () => blow >= 0 && blow < 1.2, tick(dt) { if (unit.hp > 0) { share.step(); dent.step(); fight.step(dt); } },
        end() { for (const m of beams) world.remove(m); lure.dispose(); world.remove(group); for (let k = 0; k < 5; k++) burst(_v.copy(group.position).setY(F + 236 + k * 22), 26, { color: STONE, v: 120, g: 150, s0: 9, s1: 6, life: 2 }); burst(heart, 30, { kind: SPARK, color: GOLD, v: 190, glow: 1, s0: 5, s1: 1 }); emit(RING, heart.x, heart.y, heart.z, { life: 1, s0: 20, s1: 240, color: GOLD, glow: 1 }); playGreatBell(1.2, 73); battle.ruin = 1; },
        maxHp: HEART + 3 * (LAMP_HP + CLASP_HP), hp: () => Math.max(0, unit.hp) + sumHp(lamps) + sumHp(clasps), angry: () => fight.index > 1 };
}
