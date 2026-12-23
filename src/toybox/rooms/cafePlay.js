/**
 * What happens in the brick restaurant, apart from the order it happens in (cafe.js) and the boss (cafeRobot.js).
 *
 *   createCafe(scene)   → room, the state that lasts from the first stage to the last
 *     room.step(dt, s)     whatever stands, flies or falls, whatever the stage
 *     room.sugar           what the turrets are paid with
 *     room.machine         the espresso machine (cafeRobotModel.js) · room.brewing   does it spit steam at whoever hovers before it?
 *     room.seize(k)        0 … 1: how far the ants have got with it · room.launch()   it is off its counter
 *     room.castle          { built: 0 … STAGES, take(cubes), eaten, left: 0 … 1, bite(at) → true when there is nothing left to defend,
 *                            mend(), whole(): build at once whatever is missing, crumble() }
 *     room.bowls           the bowls of coffee: { at, taken }; room.clearBowls()
 *     room.shop            what is bought: { open, step(dt, s, foes), kinds: how many of each, save(), load(saved) }
 *   spawnCube(room, o)     a sugar monster of sixteen cubes: it runs for a bowl of coffee, jumps in, comes out in a rage, and dissolves
 *                          in the end. Shot before that, its cubes build the castle on
 *   spawnAnt(room, kind, lane, o)   'worker' | 'soldier' on its way to the castle, where it gnaws
 *   fire(from, at, o)      something the player's side throws: { mesh, time, height, onLand }
 * Every height is measured from the floor.
 */
import { _playKeyClick, _playKillConfirm, _playToyGun, playBossRoar, playExplosion, playGlass, playRebirth } from '../../audio.js';
import { beginHits } from '../../combat/hits.js';
import { shapeHits } from '../../combat/hitShapes.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { createExplosion } from '../../effects/effects.js';
import { GLOW, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { vehicle } from '../../player/vehicle.js';
import { heli } from '../../player/vehicles/heli.js';
import { field, tank } from '../../player/vehicles/tank.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { banner } from '../hud.js';
import { movables } from '../movables.js';
import { aimPoint, makeUnit, ownShot, sees, shoot, turnTo } from '../toys.js';
import { BOWL, BOWLS, CARTON, CASTLE, LANES, MACHINE, PADS, PLATE, machineSolid } from './cafeMap.js';
import * as M from './cafeModels.js';
import { barista } from './cafeRobotModel.js';
import { hurt, shove, stepFlying } from './rugPlay.js';
import { TAU, V, burst, clamp01, ease, near, pick, rnd } from './spaceKit.js';

export const STAGES = 6;
const F = groundLevel, POOL = 320, BODY = 14, EACH = 16, LIFE = 30; // LIFE: cubes the ants may carry off before they are in
const GOLD = [1, 0.85, 0.4], SUGAR = [1, 0.98, 0.92], STEAM = [0.95, 0.96, 0.98], BROWN = [0.36, 0.18, 0.08], FROST = [0.72, 0.9, 1];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), ONE = new THREE.Quaternion();
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
ownShot('lump', { r: 5, make: () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), new THREE.MeshStandardMaterial({ color: 0xfaf6ea, roughness: 0.6 })); return m; } });
ownShot('coffee', { r: 7, make: () => M.blob() }); ownShot('steam', { r: 8, make: () => M.puffball() });

// --- The plan of the castle: ninety-six places in six lots of sixteen --------------------------------------------------------------
const PLAN = (() => {
    const tower = (x, z) => [0, 1, 2, 3].flatMap(y => [[x, y, z], [x + 1, y, z], [x, y, z + 1], [x + 1, y, z + 1]]), run = (n, at) => Array.from({ length: n }, (_, i) => at(i));
    const right = [0, 1].flatMap(y => run(3, i => [5.5, y, 2 + i])), out = [...tower(0, 0), ...tower(5, 0), ...tower(0, 5), ...tower(5, 5)];
    out.push(...[0, 1].flatMap(y => run(3, i => [2 + i, y, 0.5])), ...[0, 1].flatMap(y => run(3, i => [0.5, y, 2 + i])), ...right.slice(0, 4));
    out.push(...right.slice(4), [2, 0, 5.5], [4, 0, 5.5], [2, 1, 5.5], [4, 1, 5.5], [3, 2, 5.5], ...[[0, 0], [5, 0], [0, 5], [5, 5]].flatMap(([x, z]) => [[x, 4, z], [x + 1, 4, z + 1]]), [3, 3, 5.5]);
    return out.map(([x, y, z]) => new THREE.Vector3(CASTLE.x + (x - 3) * CASTLE.cube, F + 3 + (y + 0.5) * CASTLE.cube, CASTLE.z + (z - 3) * CASTLE.cube));
})();

export function createCafe(scene) {
    const solids = movables(solidWorld()), mesh = M.sugar(POOL), cubes = Array.from({ length: POOL }, (_, i) => ({ i, p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 0, brown: 0, was: -1, free: true, fly: null })), tint = new THREE.Color(), WHITE = new THREE.Color(0xffffff), DARK = new THREE.Color(0x7a4420);
    scene.add(mesh); field.floorAt = field.grip = field.onBlast = field.onRam = null;
    const machine = barista(), stand = solids.add(machineSolid); machine.root.position.copy(V([MACHINE.x, MACHINE.y, MACHINE.z])); machine.root.rotation.y = Math.PI; scene.add(machine.root);
    const bowls = BOWLS.map(([x, z]) => { const b = M.bowl(); b.root.position.copy(V([x, 0, z])); scene.add(b.root); return { ...b, at: V([x, 0, z]), taken: null, there: true, solid: solids.add({ k: 'cyl', id: `bowl.${x}`, cx: x, cz: z, r: BOWL.r, y0: F, y1: F + BOWL.h, m: 2 }) }; });
    const flag = M.flag(); flag.position.copy(V([CASTLE.x, 80, CASTLE.z + 2.5 * CASTLE.cube])); flag.visible = false; scene.add(flag);
    const crew = [[-104, 152, 10], [70, 152, 20], [-20, 90, 58]].map(([x, y, z]) => { const a = M.ant('scientist'); a.root.position.set(x, y, z); a.root.visible = false; a.root.userData.home = [x, z]; machine.body.add(a.root); return a; });
    let t = 0, hiss = 4, seized = 0; const flying = [], beans = [];

    // --- Sugar cubes, all of them in one draw call: a monster's, the ones in the air, the castle's
    const take = n => { const out = []; for (const c of cubes) { if (out.length === n) break; if (c.free) { c.free = false; c.fly = null; c.brown = 0; c.s = 0; out.push(c); } } return out; };
    const give = list => { for (const c of list) { c.free = true; c.s = 0; c.fly = null; } };
    function draw() {
        for (const c of cubes) { mesh.setMatrixAt(c.i, _m.compose(c.p, c.q, _s.setScalar(Math.max(1e-4, c.s)))); const k = Math.round(c.brown * 20); if (k !== c.was) { c.was = k; mesh.setColorAt(c.i, tint.copy(WHITE).lerp(DARK, c.brown)); mesh.instanceColor.needsUpdate = true; } }
        mesh.instanceMatrix.needsUpdate = true;
    }
    /** Shot to pieces: they scatter, lie a moment, and hop off to their places. */
    const scatter = (list, slots) => list.forEach((c, k) => { const a = rnd(0, TAU), v = rnd(0.4, 1.9); c.fly = { v: new THREE.Vector3(Math.cos(a) * v, rnd(1, 2.8), Math.sin(a) * v), w: _e.set(rnd(-0.2, 0.2), rnd(-0.2, 0.2), rnd(-0.2, 0.2)).clone(), wait: 48 + k * 5 + rnd(0, 8), to: slots[k] ?? null, t: 0, from: null }; });
    function stepCube(c, dt) {
        const f = c.fly;
        if ((f.wait -= dt) > 0 || !f.to) {
            f.v.y -= 0.1 * dt; c.p.addScaledVector(f.v, dt); c.q.multiply(_q.setFromEuler(_e.set(f.w.x * dt, f.w.y * dt, f.w.z * dt))); const low = F + c.s / 2;
            if (c.p.y < low) { c.p.y = low; f.v.y = f.v.y < -0.5 ? -f.v.y * 0.4 : 0; f.v.x *= 0.8; f.v.z *= 0.8; const z = Math.pow(0.7, dt); f.w.x *= z; f.w.y *= z; f.w.z *= z; }
            if (!f.to && f.wait < -40) { c.s -= 0.25 * dt; if (c.s <= 0) give([c]); } return;
        }
        if (!f.from) { f.from = c.p.clone(); f.q = c.q.clone(); f.time = 50 + f.from.distanceTo(f.to) * 0.05; f.s = c.s; f.brown = c.brown; }
        f.t += dt; const k = Math.min(1, f.t / f.time), e = ease(k); c.p.lerpVectors(f.from, f.to, e).y += (70 + f.from.distanceTo(f.to) * 0.16) * 4 * k * (1 - k); c.q.slerpQuaternions(f.q, ONE, e); if (k < 1) c.q.multiply(_q.setFromEuler(_e.set((1 - e) * k * 9, (1 - e) * k * 7, 0))); c.s = f.s + (CASTLE.cube - f.s) * e; c.brown = f.brown * (1 - e);
        if (k < 1) return;
        c.fly = null; c.q.copy(ONE); c.p.copy(f.to); if (c.i % 3 === 0) { _playKeyClick(); emit(PUFF, c.p.x, c.p.y, c.p.z, { vy: 6, life: 0.5, s0: 3, s1: 9, color: SUGAR, a: 0.5 }); }
    }

    // --- The castle
    const slots = PLAN.map(() => null); let wall = null;
    const castle = {
        built: 0, eaten: 0, at: V([CASTLE.x, 40, CASTLE.z]),
        get left() { return clamp01(1 - castle.eaten / LIFE); },
        take(list) { // sixteen more of them, or as many as there are
            const from = castle.built * EACH, to = PLAN.slice(from, from + EACH), more = list.concat(take(Math.max(0, EACH - list.length))); more.forEach((c, k) => { slots[from + k] = c; }); castle.built++;
            wall ??= solids.add({ k: 'box', id: 'castle', min: [CASTLE.x - 70, F, CASTLE.z - 70], max: [CASTLE.x + 70, F + 80, CASTLE.z + 70], m: 1 }); return to;
        },
        whole() { while (castle.built < STAGES) { const list = take(EACH); castle.take(list).forEach((to, k) => { Object.assign(list[k], { s: CASTLE.cube, brown: 0 }); list[k].p.copy(to); list[k].q.copy(ONE); }); } flag.visible = true; },
        done: () => castle.built >= STAGES && slots.every(c => c && !c.fly),
        bite(at) {
            const near_ = slots.map((c, i) => [c, i]).filter(([c]) => c && !c.free && !c.fly && !c.lost); if (!near_.length) return true;
            near_.sort((a, b) => (b[0].p.y - a[0].p.y) || (a[0].p.distanceToSquared(at) - b[0].p.distanceToSquared(at))); const [c] = near_[Math.floor(Math.random() * Math.min(3, near_.length))];
            c.lost = true; castle.eaten++; c.fly = { v: new THREE.Vector3((at.x - c.p.x) * 0.012, 1.3, (at.z - c.p.z) * 0.012), w: { x: 0.1, y: 0.05, z: 0.1 }, wait: 30, to: null, t: 0 }; sparkle(c.p, SUGAR, 6); _playKeyClick();
            return castle.eaten >= LIFE;
        },
        mend() { slots.forEach((c, i) => { if (c && !c.lost && !c.free) return; const [n] = take(1); n.p.copy(PLAN[i]); n.q.copy(ONE); n.s = CASTLE.cube; slots[i] = n; }); for (const c of slots) if (c) { c.fly = null; c.p.copy(PLAN[slots.indexOf(c)]); c.q.copy(ONE); c.s = CASTLE.cube; c.lost = false; c.brown = 0; } castle.eaten = 0; flag.visible = true; },
        crumble() { for (const c of slots) if (c && !c.free) { const a = rnd(0, TAU); c.lost = true; c.fly = { v: new THREE.Vector3(Math.cos(a) * 2, rnd(1, 3.4), Math.sin(a) * 2), w: { x: 0.1, y: 0.1, z: 0.05 }, wait: 90, to: null, t: 0 }; } flag.visible = false; burst(castle.at, 40, { v: 110, s0: 8, s1: 30, color: SUGAR }); playExplosion(1, 60); },
    };

    const room = {
        scene, solids, machine, bowls, castle, crew, sugar: 0, brewing: true, foes: [], take, give, scatter, cube: BODY,
        get seized() { return seized; }, seize(k) { seized = k; crew.forEach((a, i) => { a.root.visible = k > i * 0.25 && machine.form === 'machine'; }); },
        launch() { solids.remove(stand); for (const a of crew) a.root.visible = false; }, land() { solids.add(stand); },
        clearBowls() { for (const b of bowls) if (b.there) { b.there = false; b.root.visible = false; solids.remove(b.solid); playGlass(0.5); burst(b.at.clone().setY(F + 16), 16, { v: 70, up: 30, s0: 3, s1: 9, color: BROWN, a: 0.7 }); } },
        fire(from, at, o) { const { mesh: m, time = 20, height = 0 } = o; m.position.copy(from); scene.add(m); flying.push({ ...o, m, from: from.clone(), at: at.clone(), t: 0, time, height }); },
        bean() { const b = beans.find(o => !o.visible) ?? (beans.push(M.bean()), beans.at(-1)); b.visible = true; b.scale.setScalar(2.6); b.castShadow = false; b.userData.kept = true; return b; },
        step(dt, s) {
            t += dt; for (const c of cubes) if (c.fly) stepCube(c, dt); draw(); stepFlying(dt, s); flag.rotation.y = Math.sin(t * 0.03) * 0.4; if (!flag.visible && castle.built >= STAGES && castle.done()) { flag.visible = true; playRebirth(); sparkle(flag.position, GOLD, 30); }
            for (let i = flying.length - 1; i >= 0; i--) { const o = flying[i]; o.t += dt; const k = Math.min(1, o.t / o.time); _v.copy(o.m.position); o.m.position.lerpVectors(o.from, o.at, k).y += o.height * 4 * k * (1 - k); o.m.rotation.x += 0.2 * dt; if (k < 1) continue; flying.splice(i, 1); if (o.m.userData.kept) o.m.visible = false; else scene.remove(o.m); o.onLand?.(o.at); }
            if (machine.form === 'machine') idle(dt, s);
        },
    };
    /** It hums on its counter: vapour from the chimneys, a hiss of the wands now and then; later there are ants at it. */
    function idle(dt, s) {
        const b = machine; if (Math.random() < 0.09 * dt) { b.at((Math.random() < 0.5 ? -1 : 1) * 128, 204, -44, _v); emit(PUFF, _v.x, _v.y, _v.z, { vx: rnd(-5, 5), vy: rnd(16, 30), vz: rnd(-5, 5), life: 2, s0: 6, s1: 30, color: STEAM, a: 0.28 }); }
        if ((hiss -= s) < 0 && (room.brewing || seized > 0.3)) {
            if (hiss < -1.3) hiss = rnd(4, 7); for (const k of [-1, 1]) if (Math.random() < 0.7 * dt) { b.at(k * 142, 18, 74, _v); emit(PUFF, _v.x, _v.y, _v.z, { vx: -k * rnd(20, 70), vy: rnd(-30, 20), vz: -rnd(110, 190), drag: 1.6, life: 1.1, s0: 5, s1: 34, color: STEAM, a: 0.45 }); }
            if (vehicle()?.id === 'heli' && !state._playerDown) { const p = plane.position, dz = MACHINE.z - 70 - p.z; if (dz > 0 && dz < 150 && Math.abs(p.x - MACHINE.x) < 190 && p.y < F + 330) { heli.vel.z -= 0.035 * dt; heli.vel.x += Math.sign(p.x - MACHINE.x || 1) * 0.012 * dt; } }
        }
        b.body.position.x = seized * Math.sin(t * 0.9) * 1.6; b.body.rotation.z = seized * Math.sin(t * 0.7) * 0.008; b.lamps(seized > 0.5 && Math.sin(t * 0.2) > 0 ? 0xff3a2a : 0xffb04a);
        crew.forEach((a, i) => { if (!a.root.visible) return; const [x] = a.root.userData.home, w = t * (0.4 + i * 0.1); a.root.position.x = x + Math.sin(w * 0.05) * 34; a.root.rotation.set(i === 2 ? -0.5 : 0, Math.cos(w * 0.05) > 0 ? 1.4 : -1.4, 0); a.step(w * 1.4); if (Math.random() < 0.16 * dt) { a.root.getWorldPosition(_v); for (let k = 0; k < 3; k++) emit(SPARK, _v.x, _v.y + 6, _v.z - 10, { vx: rnd(-50, 50), vy: rnd(20, 80), vz: rnd(-60, 10), g: 180, life: 0.6, s0: 2, s1: 0.8, color: [0.6, 0.85, 1], glow: 1 }); emit(GLOW, _v.x, _v.y + 4, _v.z - 10, { life: 0.12, s0: 10, s1: 20, color: [0.6, 0.85, 1], glow: 1 }); } });
    }
    room.shop = createShop(room); return room;
}

// --- Turrets for sugar --------------------------------------------------------------------------------------------------------------------
export const PRICE = Object.freeze({ gun: 30, freeze: 25, bomb: 45, more: 35 });
const KINDS = ['gun', 'freeze', 'bomb'], REACH = { gun: 310, freeze: 210, bomb: 390 }, EVERY = { gun: 13, freeze: 58, bomb: 150 }, SAID = { gun: ['The grinder is up', 'It fires beans at whatever comes near'], freeze: ['The shaker is up', 'What it hits goes slow for a while'], bomb: ['The moka pot is up', 'It lobs hot coffee into the thick of them'] };
const damage = (list, n) => { const hits = beginHits('missile', { remote: true }); for (const u of list) hits.damage(u, n); hits.finish(); };
function createShop(room) {
    const { scene, solids } = room, spots = PADS.map(({ x, z, turn }) => {
        const mark = M.chalk(); mark.position.copy(V([x, 1.4, z])); scene.add(mark); const at = V([x, 0, z]);
        const tag = (kind, a) => { const m = M.plate(kind, PRICE[kind]); m.position.set(x + Math.sin(a) * PLATE.out, F + 1.8, z + Math.cos(a) * PLATE.out); m.scale.setScalar(PLATE.r); m.visible = false; scene.add(m); return { kind, mesh: m, dwell: 0 }; };
        return { at, mark, turn, tags: KINDS.map((k, i) => tag(k, turn + (i - 1) * 1.15)), more: tag('more', turn), turret: null, kind: null, level: 0, wait: 0, heat: 0, solid: { k: 'cyl', id: `turret.${x}`, cx: x, cz: z, r: 19, y0: F, y1: F + 44, m: 2 } };
    });
    function build(o, kind, level = 1) { if (o.turret) scene.remove(o.turret.root); o.kind = kind; o.level = level; o.turret = kind ? M.turret(kind) : null; if (!kind) { solids.remove(o.solid); return; } o.turret.root.position.copy(o.at); o.turret.root.scale.setScalar(level > 1 ? 1.3 : 1.08); scene.add(o.turret.root); solids.add(o.solid); }
    const best = (o, foes, reach) => { let u = null, d = reach; for (const f of foes) if (f.hp > 0 && (f.isBoss || !f.userData.decoy)) { const q = flat(f.group.position, o.at) - (f.isBoss ? 60 : 0) + (o.kind === 'freeze' && f.cold > 0 ? 120 : 0); if (q < d) { d = q; u = f; } } return u; };
    function work(o, dt, foes) {
        const { head, barrel, muzzle } = o.turret, strong = o.level > 1 ? 1.7 : 1, u = best(o, foes, REACH[o.kind] * (o.level > 1 ? 1.15 : 1)); o.wait -= dt; o.heat = Math.max(0, o.heat - 0.08 * dt); barrel.position.z = -4 * o.heat;
        if (!u) { head.rotation.y += Math.sin(o.at.x + performance.now() / 1500) * 0.006 * dt; return; }
        const g = u.group.position, y = g.y + (u.aimUp ?? 12), d = flat(g, o.at), off = wrap(Math.atan2(g.x - o.at.x, g.z - o.at.z) - head.rotation.y); head.rotation.y += Math.max(-0.09 * dt, Math.min(0.09 * dt, off)); barrel.rotation.x = o.kind === 'bomb' ? 0.55 : -Math.atan2(y - o.at.y - head.position.y, d);
        if (o.wait > 0 || Math.abs(off) > 0.2) return;
        o.wait = EVERY[o.kind] * (o.kind === 'gun' ? 1 : rnd(0.9, 1.1)); o.heat = 1; barrel.updateWorldMatrix(true, false); _v.set(...muzzle).applyMatrix4(barrel.matrixWorld);
        const part = u.part?.() ?? u, share = strong * (u.isBoss ? 0.2 : 1); // (a boss is the tank's business)
        if (o.kind === 'gun') { emit(GLOW, _v.x, _v.y, _v.z, { life: 0.08, s0: 5, s1: 9, color: GOLD, glow: 1 }); room.fire(_v, _w.set(g.x + rnd(-6, 6), y, g.z + rnd(-6, 6)), { mesh: room.bean(), time: 4 + d / 24, onLand: () => { if (part.hp > 0) damage([part], 8 * share); } }); if (Math.random() < 0.4) _playToyGun('cork'); }
        if (o.kind === 'freeze') { for (let i = 0; i < 16; i++) { const a = head.rotation.y + rnd(-0.4, 0.4), v = rnd(120, 300); emit(PUFF, _v.x, _v.y, _v.z, { vx: Math.sin(a) * v, vy: rnd(-20, 24), vz: Math.cos(a) * v, drag: 1.7, life: 0.9, s0: 3, s1: 20, color: FROST, a: 0.5 }); } const cold = foes.filter(f => f.hp > 0 && flat(f.group.position, o.at) < REACH.freeze * 1.1 && Math.abs(wrap(Math.atan2(f.group.position.x - o.at.x, f.group.position.z - o.at.z) - head.rotation.y)) < 0.55); for (const f of cold) f.cold = 170 * strong; damage(cold.filter(f => !f.isBoss), 6 * strong); }
        if (o.kind === 'bomb') { const m = M.blob(); m.scale.setScalar(7 * (o.level > 1 ? 1.25 : 1)); const time = 46 + d * 0.06, lead = u.speedNow ?? 0; _w.set(g.x + Math.sin(u.group.rotation.y) * lead * time, F + 4, g.z + Math.cos(u.group.rotation.y) * lead * time); emit(PUFF, _v.x, _v.y, _v.z, { vy: 20, life: 0.8, s0: 5, s1: 16, color: STEAM, a: 0.5 }); room.fire(_v, _w, { mesh: m, time, height: 60 + d * 0.2, onLand: at => { createExplosion(at, 1.1); burst(at, 14, { v: 90, up: 40, s0: 4, s1: 12, color: BROWN, a: 0.8 }); damage(foes.filter(f => f.hp > 0 && !f.isBoss && shapeHits(f.group, at, 58)), 75 * strong); if (u.isBoss && part.hp > 0 && flat(u.group.position, at) < 90) damage([part], 75 * share); } }); }
    }
    const shop = {
        spots, open: false, get kinds() { return spots.filter(o => o.kind).length; }, bought: null,
        step(dt, s, foes) {
            for (const o of spots) {
                o.mark.visible = !o.kind; if (o.turret) work(o, dt, foes);
                for (const tag of [...o.tags, o.more]) {
                    const forNow = tag === o.more ? !!o.kind && o.level < 2 : !o.kind, m = tag.mesh, price = PRICE[tag.kind], can = room.sugar >= price; m.visible = forNow && shop.open; if (!m.visible) { tag.dwell = 0; continue; }
                    m.material.opacity = can ? 1 : 0.38; const on = can && vehicle() === tank && !state._playerDown && Math.hypot(tank.drive.x - m.position.x, tank.drive.z - m.position.z) < PLATE.r + 5;
                    tag.dwell = on ? tag.dwell + s : 0; m.scale.setScalar(PLATE.r * (on ? 1.18 - 0.25 * tag.dwell : 1)); m.material.emissiveIntensity = on ? 0.9 : 0.35; if (tag.dwell < 0.55) continue;
                    room.sugar -= price; tag.dwell = 0; const kind = tag === o.more ? o.kind : tag.kind; build(o, kind, tag === o.more ? 2 : 1); o.wait = 20; sparkle(_v.copy(o.at).setY(F + 30), GOLD, 30); playRebirth(); banner(...(tag === o.more ? ['A stronger one', 'It reaches farther, too'] : SAID[kind])); shop.bought?.(kind); break;
                }
            }
        },
        save: () => ({ sugar: room.sugar, spots: spots.map(o => [o.kind, o.level]) }), load(k) { room.sugar = k.sugar; spots.forEach((o, i) => build(o, ...k.spots[i])); },
        build(i, kind, level) { build(spots[i], kind, level); }, near: (g, r) => spots.find(o => o.kind && flat(g, o.at) < r),
    };
    return shop;
}

// --- Sugar monsters --------------------------------------------------------------------------------------------------------------------------
/** Where each of the sixteen sits on the monster, in cubes: [x, y, z, limb]; limbs swing about their upper end. */
const LIMBS = [null, [0, 2, 0], [0, 2, 0], [0, 4.6, 0], [0, 4.6, 0]], BUILD = [[-0.62, 0.5, 0, 1], [-0.62, 1.5, 0, 1], [0.62, 0.5, 0, 2], [0.62, 1.5, 0, 2], ...[2.5, 3.5, 4.5].flatMap(y => [[-0.52, y, 0, 0], [0.52, y, 0, 0]]), [-1.62, 4.2, 0, 3], [-1.7, 3.15, 0.1, 3], [1.62, 4.2, 0, 4], [1.7, 3.15, 0.1, 4], [-0.52, 5.6, 0.05, 0], [0.52, 5.6, 0.05, 0]];
const RAGE = 13, HOLD = 3.2;
export function spawnCube(room, { bowl, onKill, onDissolve, i = 0 }) {
    const group = new THREE.Group(), look = M.face(), skin = new THREE.Mesh(new THREE.BoxGeometry(44, 86, 20), new THREE.MeshBasicMaterial({ visible: false })); skin.position.y = 44; look.position.set(0, 80, 9); group.add(skin, look);
    const c = Math.cos(CARTON.yaw), sn = Math.sin(CARTON.yaw), out = 96; group.position.copy(V([CARTON.x - sn * out + rnd(-20, 20), 0, CARTON.z - c * out])); group.rotation.y = Math.PI;
    const own = room.take(EACH), g = group.position; let mode = 'rise', clock = 0, way = 0, wait = 130 + rnd(0, 80), size = 1, brown = 0, jump = null, hitAt = -99, t = 0, whole = true; own.forEach((k, n) => { k.p.set(g.x + rnd(-40, 40), F + 7, g.z + rnd(-30, 30)); k.q.setFromEuler(_e.set(0, rnd(0, 3), 0)); k.s = BODY; k.home = k.p.clone(); k.n = n; }); bowl.taken = group;
    const u = makeUnit({ group, name: 'Sugar monster', hp: 120, color: '#fff3d0', labelY: 104, radius: 40, resist: n => (mode === 'rise' || mode === 'soak' ? 0 : n), think(au, dt) {
        const s = dt / TARGET_FPS, p = plane.position; clock += s; t += dt; let speed = 0, heading = group.rotation.y;
        if (mode === 'rise' && clock > 1.1) { mode = 'run'; clock = 0; }
        else if (mode === 'run') {
            const d = flat(g, bowl.at); heading = Math.atan2(bowl.at.x - g.x, bowl.at.z - g.z); speed = u.cold > 0 ? 0.42 : 0.74; if (d < 74) { mode = 'leap'; clock = 0; jump = g.clone(); }
            if ((wait -= dt) < 0) { wait = 150 + rnd(0, 90); _v.copy(g).y += 62; if (sees(_v, 320)) shoot(_v, aimPoint(_v, 1.5), { speed: 1.5, damage: 6, spread: 0.06, toy: 'lump' }); }
        } else if (mode === 'leap') { const k = Math.min(1, clock / 0.75); g.x = jump.x + (bowl.at.x - jump.x) * k; g.z = jump.z + (bowl.at.z - jump.z) * k; g.y = F + 95 * 4 * k * (1 - k) + 10 * k; if (k >= 1) { mode = 'soak'; clock = 0; playGlass(0.25); burst(_v.copy(bowl.at).setY(F + 34), 26, { v: 80, up: 70, s0: 3, s1: 8, color: BROWN, a: 0.85 }); } }
        else if (mode === 'soak') { brown = Math.min(1, clock / 1.2); g.y = F + 10 - 26 * Math.sin(Math.min(1, clock / 1.4) * Math.PI); if (clock > 1.5) { mode = 'rage'; clock = 0; u.hp = u.maxHp = 160; u.label.sprite.visible = true; bowl.taken = null; bowl.coffee.position.y = -4; banner('CAFFEINE!', 'It is in a rage, but not for long: coffee dissolves sugar'); playBossRoar(); const a = Math.atan2(p.x - g.x, p.z - g.z); jump = { x: g.x, z: g.z, a }; } }
        else if (mode === 'rage') {
            if (clock < 0.6) { const k = clock / 0.6; g.x = jump.x + Math.sin(jump.a) * 72 * k; g.z = jump.z + Math.cos(jump.a) * 72 * k; g.y = F + 60 * 4 * k * (1 - k); } else { g.y = F; const d = Math.hypot(p.x - g.x, p.z - g.z); heading = Math.atan2(p.x - g.x, p.z - g.z); speed = state._playerDown ? 0 : d > 36 ? 1.4 : 0; if (d < 48 && t - hitAt > 48) { hitAt = t; hurt(11, g); shove((p.x - g.x) / Math.max(8, d) * 3.2, (p.z - g.z) / Math.max(8, d) * 3.2); _playKeyClick(); } }
            size = near(size, 1.28, 0.02 * dt); if (Math.random() < 0.3 * dt) emit(PUFF, g.x + rnd(-16, 16), g.y + rnd(40, 100), g.z + rnd(-10, 10), { vy: 30, life: 0.8, s0: 4, s1: 15, color: STEAM, a: 0.4 });
            if (clock > RAGE) { mode = 'melt'; clock = 0; u.userData.decoy = true; } else if (clock > RAGE - HOLD && Math.random() < 0.4 * dt) emit(PUFF, g.x + rnd(-14, 14), g.y + rnd(10, 60), g.z, { vy: -20, life: 0.6, s0: 3, s1: 6, color: BROWN, a: 0.8 });
        } else if (mode === 'melt') { size = 1.28 * (1 - ease(Math.min(1, clock / 1.6))); if (clock > 1.6) { for (let k = 0; k < 14; k++) emit(PUFF, g.x + rnd(-24, 24), F + 3, g.z + rnd(-24, 24), { vy: 5, life: 1.2, s0: 5, s1: 14, color: BROWN, a: 0.7 }); u.drop(); u.hp = 0; destroyAirUnit(u, { reward: false }); group.visible = false; onDissolve?.(u); return; } }
        if (u.cold > 0) u.cold -= dt; turnTo(group, heading, 0.07 * dt);
        if (speed) { const x = g.x + Math.sin(group.rotation.y) * speed * dt, z = g.z + Math.cos(group.rotation.y) * speed * dt, S = solidWorld().solids; if (mode === 'run' || !S.hit(x, F + 50, z, 16, 0)) { g.x = x; g.z = z; } else if (!S.hit(x, F + 50, g.z, 16, 0)) g.x = x; else if (!S.hit(g.x, F + 50, z, 16, 0)) g.z = z; way += speed * dt; }
        seat(speed);
    } });
    u.aimUp = 48; u.kind = 'cube'; u.userData.girth = 18; u.cold = 0; Object.defineProperty(u, 'mode', { get: () => mode });
    /** The sixteen on their places: legs stride, arms are up in the air for joy, or for murder. */
    function seat(speed) {
        const k = mode === 'rise' ? ease(clamp01(clock / 1.1)) : 1, hop = mode === 'run' || mode === 'rage' ? Math.abs(Math.sin(way * 0.11)) * 5 : 0, swing = speed ? Math.sin(way * 0.11) * 0.75 : 0, arms = mode === 'rage' ? -2.7 + Math.sin(t * 0.5) * 0.3 : mode === 'leap' ? -3 : -0.4;
        for (const o of own) {
            const [x, y, z, limb] = BUILD[o.n], pivot = LIMBS[limb]; _v.set(x, y, z); let a = 0;
            if (pivot) { a = limb < 3 ? (limb === 1 ? swing : -swing) : arms + (limb === 3 ? -swing : swing) * 0.5; const dy = y - pivot[1], cy = Math.cos(a), sy = Math.sin(a); _v.y = pivot[1] + dy * cy - z * sy; _v.z = dy * sy + z * cy; }
            _v.multiplyScalar(BODY * 1.02 * size); _v.y += hop + (pick(o.n) - 0.5) * 0.8; _v.applyAxisAngle(UP, group.rotation.y).add(g); _q.setFromEuler(_e.set(a, group.rotation.y + (pick(o.n + 3) - 0.5) * 0.14, 0, 'YXZ'));
            if (k < 1) { o.p.lerpVectors(o.home, _v, k).y += 30 * 4 * k * (1 - k); o.q.slerp(_q, k); } else { o.p.copy(_v); o.q.copy(_q); } o.s = BODY * size; o.brown = brown * (0.75 + 0.25 * pick(o.n + 9));
        }
        look.visible = k > 0.95; look.scale.setScalar(size); look.position.set(0, 79 * size + hop, 8.6 * size); skin.scale.setScalar(size); skin.position.y = 44 * size;
    }
    u.cheatDeath = () => { const raged = mode === 'rage'; if (bowl.taken === group) bowl.taken = null; u.hp = 0; whole = false; for (const o of own) o.brown = brown; onKill(u, own, raged); destroyAirUnit(u, { reward: false }); group.visible = false; _playKillConfirm(); state._killMarkerTimer = 20; sparkle(_v.copy(g).setY(g.y + 50), SUGAR, 24); return true; };
    u.drop = () => { if (whole) room.give(own); whole = false; if (bowl.taken === group) bowl.taken = null; }; return u;
}
const UP = new THREE.Vector3(0, 1, 0);

// --- Ants --------------------------------------------------------------------------------------------------------------------------------------
export const ANT = Object.freeze({ worker: { name: 'Ant', hp: 40, speed: 0.8, bite: 1.5, pays: 4, color: '#ff8a4a', tall: 40 }, soldier: { name: 'Soldier ant', hp: 170, speed: 0.52, bite: 0.9, pays: 10, color: '#ff4a3a', tall: 58 } });
export function spawnAnt(room, kind, lane, { from = null, onLost = null } = {}) {
    const A = ANT[kind], m = M.ant(kind), group = m.root, g = group.position, path = LANES[lane].map(([x, z]) => [x, z]), slip = rnd(-15, 15); let i = 1, way = rnd(0, 9), gnaw = 0, nip = 0, seat = null, tinted = 0;
    if (from) { path[0] = [from.x, from.z]; while (path.length > 2 && path[1][1] > from.z - 20) path.splice(1, 1); } g.copy(V([path[0][0], 0, path[0][1]])); group.rotation.y = Math.atan2(path[1][0] - g.x, path[1][1] - g.z);
    const u = makeUnit({ group, name: A.name, hp: A.hp, color: A.color, labelY: A.tall / (kind === 'soldier' ? 1.45 : 1), radius: 26, think(au, dt) {
        const s = dt / TARGET_FPS, p = plane.position, cold = u.cold > 0; if (cold) u.cold -= dt; if (tinted !== +cold) { tinted = +cold; group.traverse(o => { if (o.isMesh && o.material.emissive) o.material.emissive.setHex(cold ? 0x2a6a9a : 0); }); }
        const last = i >= path.length - 1; if (last && !seat) { const a = Math.atan2(path.at(-1)[0] - CASTLE.x, path.at(-1)[1] - CASTLE.z) + rnd(-0.9, 0.9); seat = [CASTLE.x + Math.max(-100, Math.min(100, Math.sin(a) * 145)), CASTLE.z + Math.max(-100, Math.min(100, Math.cos(a) * 145))]; }
        const [x, z] = last ? seat : path[i], tx = x + (last ? 0 : slip), tz = z + (last ? 0 : slip), d = Math.hypot(tx - g.x, tz - g.z), speed = A.speed * (cold ? 0.35 : 1);
        if (last && d < 9) { u.speedNow = 0; turnTo(group, Math.atan2(CASTLE.x - g.x, CASTLE.z - g.z), 0.08 * dt); m.body.rotation.x = Math.sin(way * 0.9) * 0.12; way += 0.2 * dt; m.step(way * 0.1); if ((gnaw += s * (cold ? 0.4 : 1)) > A.bite) { gnaw = 0; if (room.castle.bite(g)) onLost?.(); } return; }
        if (!last && d < 10) { i++; return; }
        turnTo(group, Math.atan2(tx - g.x, tz - g.z), (d < 40 ? 0.3 : 0.09) * dt); g.x += Math.sin(group.rotation.y) * speed * dt; g.z += Math.cos(group.rotation.y) * speed * dt; way += speed * dt; m.step(way); u.speedNow = speed;
        const S = room.shop.near(g, 30); if (S) { const a = Math.atan2(g.x - S.at.x, g.z - S.at.z); g.x += Math.sin(a) * 0.8 * dt; g.z += Math.cos(a) * 0.8 * dt; }
        if (vehicle() === tank && !state._playerDown && (nip -= dt) < 0 && Math.hypot(p.x - g.x, p.z - g.z) < 34) { nip = 60; hurt(kind === 'soldier' ? 9 : 4, g); }
    } });
    u.aimUp = 13; u.kind = kind; u.cold = 0; u.userData.girth = kind === 'soldier' ? 16 : 8; u.pays = A.pays; Object.defineProperty(u, 'gnaws', { get: () => !!seat }); return u;
}
