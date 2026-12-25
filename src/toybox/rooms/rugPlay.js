/**
 * What happens on the road rug, apart from the order it happens in (rug.js): the gate and what holds it, foam blocks that fly
 * apart, and the wind-up tanks.
 *
 *   createRug(scene)     → rug
 *     rug.solids         movables.js: what can be put in the way and taken out of it
 *     rug.step(s, dt)    `s` seconds of the mission: whatever is falling
 *     rug.let(i)         hold i of the gate is off (0 west, 1 east, 2 the peg); with all three gone the atlas falls: rug.open
 *     rug.unlock()       all of it at once · rug.scatter(at, r)   the foam blocks near `at` fly apart
 *     rug.wound          is the music box playing? A tank stopped meanwhile is wound up again after REWIND seconds
 *   spawnTank(rug, kind, node, o)    a wind-up tank at a crossing: 'scout' quick, one shell · 'brick' a steel plate in front: go
 *                                    round it, bank a shell off a wall, or drop one on it · 'howitzer' shoots over the houses
 *   drop(from, at, o)    something thrown high that lands at `at`: a ring on the floor says where, in time to leave
 *   hurt(n, from)        the player's tank takes n · shove(dx, dz)   and is pushed
 */
import { _playCollectGreen, _playKeyClick, _playKillConfirm } from '../../audio.js';
import { damagePlayer } from '../../combat/collision.js';
import { invalidateShape } from '../../combat/hitShapes.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { createExplosion } from '../../effects/effects.js';
import { GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { scene as scene0 } from '../../core/scene.js';
import { addShake } from '../../effects/shake.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { plane } from '../../player/plane.js';
import { field, struck, tank } from '../../player/vehicles/tank.js';
import { MUZZLE, bigShell, tankModel } from '../../player/vehicles/tankModel.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { movables } from '../movables.js';
import { makeUnit, sees, shoot, turnTo } from '../toys.js';
import { stepPins } from './rugPins.js';
import { GATE, HOLDS, LOOSE, STREETS, WALL, grip, rampAt } from './rugMap.js';
import * as M from './rugModels.js';

const F = groundLevel, TAU = Math.PI * 2, STEEL = [0.8, 0.88, 1], SMOKE = [0.3, 0.3, 0.32], GOLD = [1, 0.85, 0.4], REWIND = 13;
const _v = new THREE.Vector3(), _from = new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const V = ([x, y, z], up = 0) => new THREE.Vector3(x, F + y + up, z);
let rangAt = -Infinity;
export const clank = at => { if (performance.now() - rangAt > 140) { rangAt = performance.now(); sparkle(at, STEEL, 7); _playKeyClick(); } };
export const hurt = (n, from) => { if (!state._playerDown) damagePlayer(n, from); };
export function shove(dx, dz) { const t = tank.drive; t.vx += dx; t.vz += dz; }

// --- Foam blocks and whatever else tumbles ------------------------------------------------------------------------------------
const loose = []; // { mesh, v, w, life }: flies, lands, lies a while, shrinks away
export function tumble(mesh, v, { life = 3.4, floor = 6 } = {}) { loose.push({ mesh, v, w: new THREE.Vector3(rnd(-0.14, 0.14), rnd(-0.1, 0.1), rnd(-0.14, 0.14)), life, floor }); }
function stepLoose(dt, s) {
    for (let i = loose.length - 1; i >= 0; i--) {
        const o = loose[i], p = o.mesh.position; o.life -= s; o.v.y -= 0.1 * dt; p.addScaledVector(o.v, dt);
        o.mesh.rotation.x += o.w.x * dt; o.mesh.rotation.y += o.w.y * dt; o.mesh.rotation.z += o.w.z * dt;
        if (p.y < F + o.floor) { p.y = F + o.floor; o.v.y = Math.abs(o.v.y) > 0.5 ? -o.v.y * 0.42 : 0; o.v.x *= 0.72; o.v.z *= 0.72; o.w.multiplyScalar(0.6); }
        if (o.life < 0.5) o.mesh.scale.setScalar(Math.max(0.01, o.life * 2)); if (o.life <= 0) { scene0.remove(o.mesh); loose.splice(i, 1); }
    }
}

export function createRug(scene) {
    const solids = movables(solidWorld()), add = (m, at, ry = 0) => { m.position.copy(V(at)); m.rotation.y = ry; scene.add(m); return m; };
    field.floorAt = (x, z, y) => Math.max(solidWorld().solids.floorAt(x, z, y), rampAt(x, z, y)); field.grip = grip;
    const book = M.atlas(GATE); add(book, [0, 0, GATE.z]); solids.add(GATE.stands);
    // The two rows on top of the wall, from the far ends to the gate, and the rods that start them
    const row = s => Array.from({ length: 34 }, (_, i) => ({ x: s * (572 - i * 15), y: F + WALL.h + 1, z: WALL.z, a: -s * Math.PI / 2 })), rows = [-1, 1].map(s => { const r = M.dominoes(row(s)); scene.add(r.mesh); return r; });
    const rods = [HOLDS.west, HOLDS.east].map((at, i) => add(M.plunger(), [i ? 590 : -590, 24, WALL.z - WALL.d / 2 - 3]));
    const peg = add(M.peg(), HOLDS.peg, Math.PI / 2);
    const stacks = LOOSE.map(({ x, z, n }, i) => { const blocks = Array.from({ length: n }, (_, k) => add(M.foam(i + k), [x, 13 + k * 26, z], (i * 0.7 + k * 0.5) % 0.5)), solid = solids.add({ k: 'box', id: `foam.${i}`, min: [x - 15, F, z - 15], max: [x + 15, F + n * 26, z + 15], m: 2 }); return { x, z, blocks, solid, there: true }; });
    const off = [false, false, false], ran = [-1, -1]; let falling = 0, pegged = 0;
    const rug = {
        heard: null, // (at): a charge of the tank's went off there
        solids, open: false, wound: false, book, peg, off, stacks,
        let(i) { if (off[i]) return; off[i] = true; if (i < 2) { ran[i] = 0; rods[i].position.y += 26; _playKeyClick(); } else { tumble(peg, new THREE.Vector3(0.8, 2.2, 1.2), { life: 6, floor: 5 }); pegged = 1; } },
        unlock() { for (const i of [0, 1, 2]) rug.let(i); ran[0] = ran[1] = 600; falling = Math.max(falling, 0.9); },
        get ready() { return ran.every(d => d > rows[0].length + 20) && pegged > 0; },
        scatter(at, r) {
            for (const o of stacks) {
                if (!o.there || Math.hypot(o.x - at.x, o.z - at.z) > r + 18) continue;
                o.there = false; solids.remove(o.solid); _playKeyClick(); const a = Math.atan2(o.x - at.x, o.z - at.z);
                for (const m of o.blocks) tumble(m, new THREE.Vector3(Math.sin(a) * rnd(0.6, 2) + rnd(-0.5, 0.5), rnd(1.2, 2.6), Math.cos(a) * rnd(0.6, 2) + rnd(-0.5, 0.5)), { floor: 13, life: rnd(3, 4.5) });
            }
        },
        step(s, dt) {
            for (const i of [0, 1]) if (ran[i] >= 0 && ran[i] < 700) { const was = Math.floor(ran[i] / 30); ran[i] += 210 * s; rows[i].fall(ran[i]); if (Math.floor(ran[i] / 30) !== was && ran[i] < rows[i].length) _playKeyClick(); }
            if (rug.ready && falling < 1) {
                falling = Math.min(1, falling + s * (0.25 + falling * 2.6)); book.rotation.x = Math.PI / 2 * falling * falling; book.position.y = F + 6 * falling;
                if (falling >= 1) {
                    rug.open = true; solids.remove(GATE.stands); solids.add(GATE.lies); addShake(0.35); createExplosion(V([0, 8, 110]), 0.2);
                    for (let i = 0; i < 26; i++) emit(PUFF, rnd(-66, 66), F + 6, rnd(20, 150), { vx: rnd(-30, 30), vy: rnd(4, 18), vz: rnd(0, 40), life: rnd(0.8, 1.5), s0: 5, s1: 18, color: [0.8, 0.74, 0.64], a: 0.4 });
                }
            }
            stepFlying(dt, s); stepPins(dt, s);
            for (const b of tank.shells) { const p = b.position; for (const o of stacks) if (o.there && Math.abs(p.x - o.x) < 22 && Math.abs(p.z - o.z) < 22) { b.life = 0; rug.scatter(b.prevPosition, 40); break; } }
        },
    };
    field.onBlast = (at, r) => { rug.scatter(at, r); rug.heard?.(at); }; field.onRam = t => { if (t.spring > 0) rug.scatter({ x: t.x, z: t.z }, 26); };
    return rug;
}

// --- What falls from above ------------------------------------------------------------------------------------------------------
const drops = [], rings = []; let ringGeo = null;
/** A ring on the floor that closes while something is on its way: { at, r, time }. */
export function warn(at, r, time, color = 0xff4a3a) {
    ringGeo ??= new THREE.RingGeometry(0.88, 1, 44).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }), out = new THREE.Mesh(ringGeo, mat), closing = new THREE.Mesh(ringGeo, mat);
    for (const m of [out, closing]) { m.position.set(at.x, at.y + 1.6, at.z); scene0.add(m); } out.scale.setScalar(r); rings.push({ out, closing, r, t: time, time });
}
function stepRings(dt) { for (let i = rings.length - 1; i >= 0; i--) { const o = rings[i]; o.t -= dt; o.closing.scale.setScalar(o.r * (1 + 1.6 * Math.max(0, o.t / o.time))); if (o.t <= 0) { scene0.remove(o.out, o.closing); o.out.material.dispose(); rings.splice(i, 1); } } }
export function drop(from, at, { r = 44, damage = 18, time = 95, height = 190, mesh = bigShell(), spin = 0, onLand = null } = {}) { mesh.position.copy(from); scene0.add(mesh); warn(at, r, time); drops.push({ mesh, from: from.clone(), at: at.clone(), t: 0, r, damage, time, height, spin, onLand }); }
function stepDrops(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
        const o = drops[i]; o.t += dt; const k = Math.min(1, o.t / o.time); o.mesh.position.lerpVectors(o.from, o.at, k).y += 4 * o.height * k * (1 - k); if (o.spin) o.mesh.rotation.x += o.spin * dt; else o.mesh.rotation.x = Math.PI * k;
        if (k < 1) continue;
        scene0.remove(o.mesh); drops.splice(i, 1); createExplosion(o.at, o.r / 34); const d = Math.hypot(plane.position.x - o.at.x, plane.position.z - o.at.z);
        if (d < o.r + 12) { hurt(Math.round(o.damage * (d < o.r * 0.6 ? 1 : 0.6)), o.at); shove((plane.position.x - o.at.x) / Math.max(8, d) * 1.6, (plane.position.z - o.at.z) / Math.max(8, d) * 1.6); }
        o.onLand?.(o.at);
    }
}
/** Everything above moves on: once a step, by the place it is used in (the restaurant uses it too: cafePlay.js). */
export function stepFlying(dt, s) { stepLoose(dt, s); stepDrops(dt); stepRings(dt); }
export function clearDrops() { for (const o of drops.splice(0)) scene0.remove(o.mesh); for (const o of rings.splice(0)) scene0.remove(o.out, o.closing); }

// --- The wind-up tanks --------------------------------------------------------------------------------------------------------------
const nodes = STREETS.x.flatMap(x => STREETS.z.map(z => ({ x, z }))), beside = (a, b) => (a.x === b.x && Math.abs(STREETS.z.indexOf(a.z) - STREETS.z.indexOf(b.z)) === 1) || (a.z === b.z && Math.abs(STREETS.x.indexOf(a.x) - STREETS.x.indexOf(b.x)) === 1);
for (const n of nodes) n.next = nodes.filter(m => beside(n, m));
const closest = p => nodes.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) <= Math.hypot(b.x - p.x, b.z - p.z) ? a : b));
export const KINDS = Object.freeze({
    scout: { name: 'Wind-up scout', hp: 40, speed: 1.05, turn: 0.05, every: 120, look: { id: 'scout', hull: 0xe9b52c, trim: 0x2f6fc0, dark: 0x8f6a12, small: true }, color: '#ffd23a', aim: 0.045 },
    brick: { name: 'Steel-plated tank', hp: 100, speed: 0.55, turn: 0.016, every: 150, look: { id: 'brick', hull: 0x8c3f38, trim: 0xb9c4cf, dark: 0x4a2320, plate: true }, color: '#ff6a5a', aim: 0.03 },
    howitzer: { name: 'Howitzer', hp: 100, speed: 0.4, turn: 0.02, every: 210, look: { id: 'howitzer', hull: 0x4f6f8f, trim: 0xf2b41c, dark: 0x27384a, howitzer: true }, color: '#8fd0ff', aim: 0.03 },
});

export function spawnTank(rug, kind, at, { hunt = null, wait = 90 } = {}) {
    const K = KINDS[kind], m = tankModel(K.look), group = m.root; let here = closest(at), goal = here, before = null, s = 0, gun = 0, load = wait, look = 0, seen = false, warned = 0, asleep = 0, bounceBack = 0, t = Math.random() * 90;
    group.position.set(here.x, F, here.z); group.rotation.y = Math.atan2(-here.x, 60 - here.z);
    const steel = kind === 'brick';
    /** Does a shell flying along v ring off the plate? 1: right on it, −1: from behind. */
    const facing = v => -(v.x * Math.sin(group.rotation.y) + v.z * Math.cos(group.rotation.y)) / (Math.hypot(v.x, v.z) || 1), PLATE = 0.55;
    const au = makeUnit({ group, name: K.name, hp: K.hp, color: K.color, labelY: 52, radius: 26,
        resist(amount, weapon) {
            if (asleep > 0) return 0;
            const v = steel && weapon === 'bullet' ? struck(group) : null; if (!v) return amount;
            const f = facing(v); if (f > PLATE) { clank(_v.set(Math.sin(group.rotation.y) * 24, 14, Math.cos(group.rotation.y) * 24).add(group.position)); return 0; }
            return f < -0.5 ? amount * 2 : amount;
        },
        think(self, dt) {
            const sec = dt / TARGET_FPS; t += dt; m.key.rotation.z += (asleep > 0 ? 0 : 0.09) * dt;
            if (asleep > 0) { // run down: it smokes, and while the music plays its key begins to turn again
                if (Math.random() < 0.12 * dt) emit(PUFF, group.position.x + rnd(-6, 6), F + 24, group.position.z + rnd(-6, 6), { vy: 14, life: 1.1, s0: 4, s1: 13, color: SMOKE, a: 0.4 });
                m.turret.rotation.x += (0.2 - m.turret.rotation.x) * 0.1; if (!rug.wound) { self.die(); return; }
                asleep -= sec; if (asleep < 2.5) { m.key.rotation.z += 0.3 * dt; group.position.y = F + Math.abs(Math.sin(t * 0.5)) * 1.4; }
                if (asleep <= 0) { asleep = 0; self.userData.decoy = false; self.hp = K.hp; group.position.y = F; m.turret.rotation.x = 0; _playCollectGreen(); sparkle(_v.copy(group.position).setY(F + 40), GOLD, 16); }
                return;
            }
            // Where to: along the streets, to a crossing near what it hunts, not back at once
            const p = plane.position, want = hunt?.() ?? p, dx = goal.x - group.position.x, dz = goal.z - group.position.z, d = Math.hypot(dx, dz), far = Math.hypot(p.x - group.position.x, p.z - group.position.z);
            if ((look -= dt) <= 0) { look = 10; seen = sees(_from.set(0, 26, 0).add(group.position), 460); }
            const halt = kind === 'howitzer' ? far < 520 && far > 130 : seen && far < (kind === 'scout' ? 150 : 260) && far > 60, still = kind === 'howitzer' && warned > 0;
            if (d < 14) { const from = here; here = goal; const list = here.next.filter(n => n !== before || here.next.length === 1); before = from; goal = list.reduce((a, b) => (Math.hypot(a.x - want.x, a.z - want.z) + a.salt <= Math.hypot(b.x - want.x, b.z - want.z) + b.salt ? a : b), Object.assign(list[0], { salt: rnd(0, 200) })); for (const n of list) n.salt = rnd(0, 220); }
            const face = halt && steel ? Math.atan2(p.x - group.position.x, p.z - group.position.z) : Math.atan2(dx, dz), off = Math.abs(wrap(face - group.rotation.y));
            turnTo(group, face, K.turn * dt);
            const go = halt || still || off > 0.7 ? 0 : K.speed; gun += (go - gun) * Math.min(1, 0.06 * dt); s += gun * dt; const was = [group.position.x, group.position.z];
            group.position.x += Math.sin(group.rotation.y) * gun * dt; group.position.z += Math.cos(group.rotation.y) * gun * dt; m.run(s, s);
            if (gun > 0.2) rug.scatter(group.position, 14);
            for (const o of rug.tanks ?? []) if (o !== self && o.hp > 0) { const ox = group.position.x - o.group.position.x, oz = group.position.z - o.group.position.z, od = Math.hypot(ox, oz); if (od < 46 && od > 0.1) { group.position.x += ox / od * 0.6 * dt; group.position.z += oz / od * 0.6 * dt; } }
            if (solidWorld().solids.hit(group.position.x, F + 30, group.position.z, 14, 0)) [group.position.x, group.position.z] = was;
            // The turret: after the player when it sees him, else along the street. It takes a breath with a lit muzzle before it fires
            const lead = far / 2.1, tx = p.x + tank.drive.vx * lead * 0.6, tz = p.z + tank.drive.vz * lead * 0.6, aims = seen || kind === 'howitzer', way = aims ? Math.atan2(tx - group.position.x, tz - group.position.z) : group.rotation.y;
            const swing = wrap(way - group.rotation.y - m.turret.rotation.y); m.turret.rotation.y += Math.max(-K.aim * dt, Math.min(K.aim * dt, swing)); bounceBack = Math.max(0, bounceBack - 0.08 * dt); m.barrel.position.z = 11 - 5 * bounceBack; m.barrel.rotation.x = kind === 'howitzer' ? -0.75 : 0;
            if (state._playerDown) return; load -= dt;
            if (warned > 0) { warned -= dt; group.updateWorldMatrix(true, true); _from.set(...MUZZLE).applyMatrix4(m.barrel.matrixWorld); emit(GLOW, _from.x, _from.y, _from.z, { life: 0.09, s0: 3, s1: 6, color: [1, 0.45, 0.2], glow: 1 }); if (warned > 0) return;
                load = K.every * rnd(0.85, 1.25); bounceBack = 1; emit(GLOW, _from.x, _from.y, _from.z, { life: 0.13, s0: 8, s1: 14, color: GOLD, glow: 1 }); for (let i = 0; i < 4; i++) emit(PUFF, _from.x, _from.y, _from.z, { vx: rnd(-14, 14), vy: rnd(4, 16), vz: rnd(-14, 14), life: 0.7, s0: 3, s1: 9, a: 0.4 });
                if (kind === 'howitzer') { const a = _v.set(p.x + tank.drive.vx * 45 + rnd(-24, 24), F, p.z + tank.drive.vz * 45 + rnd(-24, 24)).clone(); drop(_from, a); return; }
                const a = group.rotation.y + m.turret.rotation.y; shoot(_from, _v.set(_from.x + Math.sin(a) * 100, _from.y - 100 * Math.min(0.12, 10 / Math.max(60, far)), _from.z + Math.cos(a) * 100), { speed: 2.1, damage: kind === 'scout' ? 7 : 12, spread: 0.025, toy: 'ball', tint: kind === 'scout' ? 2 : 0 }); return; }
            if (load <= 0) { if (kind === 'howitzer' ? far < 620 && Math.abs(swing) < 0.2 : seen && Math.abs(swing) < 0.09) warned = kind === 'howitzer' ? 34 : 24; else load = 8; }
        } });
    au.userData.girth = 20; au.aimUp = 15; au.kind = kind; au.sealed = v => asleep > 0 || (steel && facing(v) > PLATE);
    au.cheatDeath = () => { if (!rug.wound) return false; asleep = REWIND; warned = 0; au.hp = 1; au.userData.decoy = true; createExplosion(group.position, 0.5); _playKillConfirm(); state._killMarkerTimer = 20; return true; };
    au.die = () => { au.hp = 0; destroyAirUnit(au, { reward: false }); createExplosion(group.position, 0.7); };
    Object.defineProperty(au, 'asleep', { get: () => asleep > 0 });
    invalidateShape(group);
    return au;
}
export const spiral = (n, r) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r]);
