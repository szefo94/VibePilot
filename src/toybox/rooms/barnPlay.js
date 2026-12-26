/**
 * What happens at the barn, apart from the order it happens in (barn.js): straw that rolls, straw that bursts, the tractor with
 * the grain, and those who do not want him to arrive.
 *
 *   createBarn(scene)    → barn
 *     barn.step(dt)      everything that moves by itself
 *     barn.roll(at)      one more round bale → { x, z, vx, vz, … }; barn.unroll(b) takes it away
 *     barn.rolls         all of them. A shell, a blast, the spring or the tank's nose gives one a push (3.4, about 300 units); at
 *                        more than SMASH it goes through straw one bale thick, and through nothing that is thicker
 *                        A wheel rut before each thin place (RUTS) catches what rolls across it and lets it run on along
 *     barn.hooks         [f(b, speed) → true: it has taken the bale's push]: whoever wants to know what a bale rolls into
 *     barn.wayOut()      is there a hole in the last wall? · barn.clearWay()   all three walls are open (a stage was skipped)
 *     barn.train         the tractor and his wagon: see createTrain
 *   spawnScarecrow, spawnCock, spawnCrow      who is in the way
 *   straw(at, n, v)      a burst of stalks · pushBox(o)   the tank stays outside a turned box
 */
import { _playBombDrop, _playCollectGreen, _playKeyClick, playScreech } from '../../audio.js';
import { beginHits } from '../../combat/hits.js';
import { groundLevel } from '../../config.js';
import { GLOW, PUFF, SPARK, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { airUnits } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { field, tank } from '../../player/vehicles/tank.js';
import { HARD, primitiveSegment } from '../../sim/solids.js';
import { state } from '../../state.js';
import { destroyLabel } from '../../ui/labels.js';
import { solidWorld } from '../../world/solidWorld.js';
import { movables } from '../movables.js';
import { aimPoint, makeUnit, ownShot, sees, shoot, turnTo } from '../toys.js';
import { BALE, CROWS, GRANARY, PEN, ROAD, ROLL, ROUND, RUTS, STUBS, TRACTOR, WALLS } from './barnMap.js';
import * as M from './barnModels.js';
import { drop, hurt, shove, stepFlying, tumble } from './rugPlay.js';
import { near, rnd } from './spaceKit.js';

const F = groundLevel, TAU = Math.PI * 2, GOLD = [0.93, 0.74, 0.36], CHAFF = [0.86, 0.72, 0.42], SMOKE = [0.4, 0.4, 0.42], BLACK = [0.1, 0.1, 0.13];
export const SMASH = 1.6, PUSH = 3.4, FRICTION = 0.01;
const _v = new THREE.Vector3(), _from = new THREE.Vector3(), _hit = {}, _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function straw(at, n = 18, v = 60, up = 60) {
    for (let i = 0; i < n; i++) emit(SPARK, at.x + rnd(-20, 20), at.y + rnd(-14, 18), at.z + rnd(-20, 20), { vx: rnd(-v, v), vy: rnd(10, up), vz: rnd(-v, v), g: 70, drag: 1.1, life: rnd(0.7, 1.4), s0: 2.6, s1: 1.6, color: GOLD });
    for (let i = 0; i < n / 3; i++) emit(PUFF, at.x + rnd(-24, 24), at.y + rnd(-10, 14), at.z + rnd(-24, 24), { vx: rnd(-v, v) * 0.5, vy: rnd(4, 22), vz: rnd(-v, v) * 0.5, life: rnd(0.8, 1.6), s0: 8, s1: 26, color: CHAFF, a: 0.42 });
}
/** Out of a box that stands at (x, z) turned by yaw, `half` wide to each side, from z0 behind to z1 ahead → was the tank in it? */
export function pushBox({ x, z, yaw }, half, z0, z1) {
    const t = tank.drive, s = Math.sin(yaw), c = Math.cos(yaw), dx = t.x - x, dz = t.z - z, u = dx * c - dz * s, w = dx * s + dz * c, R = 18, a = half + R - Math.abs(u), b = w > (z0 + z1) / 2 ? z1 + R - w : w - z0 + R;
    if (a <= 0 || b <= 0) return false;
    let nx, nz; if (a < b) { const k = Math.sign(u) || 1; nx = c * k; nz = -s * k; } else { const k = w > (z0 + z1) / 2 ? 1 : -1; nx = s * k; nz = c * k; }
    const by = Math.min(a, b), into = -(t.vx * nx + t.vz * nz); t.x += nx * by; t.z += nz * by; if (into > 0) { t.vx += nx * into; t.vz += nz * into; } return true;
}

// --- The walls of square bales ---------------------------------------------------------------------------------------------------
function createWalls(scene, solids) {
    const columns = [], at = []; // `at`: every bale { x, y, z, yaw }, by its number in the mesh
    const stack = (x, z, rows, yaw, wall) => {
        const o = { x, z, thick: rows.length, wall, there: true, high: 2, bales: [] }, across = yaw ? [BALE.d / 2, BALE.w / 2] : [BALE.w / 2, BALE.d / 2], zs = rows.map(r => z + r);
        for (const bz of zs) for (const k of [0, 1]) { o.bales.push(at.length); at.push({ x: x + rnd(-1.2, 1.2), y: BALE.h * (k + 0.5), z: bz + rnd(-1.5, 1.5), yaw: yaw + (k ? rnd(-0.05, 0.05) : rnd(-0.02, 0.02)), k }); }
        o.solid = solids.add({ k: 'box', id: `straw.${columns.length}`, m: HARD, min: [x - across[0], F, Math.min(...zs) - across[1]], max: [x + across[0], F + 2 * BALE.h, Math.max(...zs) + across[1]] }); columns.push(o);
    };
    WALLS.forEach(({ z, rows, thin }, w) => { for (let i = 0; i < 14; i++) { const x = -PEN.x + BALE.w * (i + 0.5), one = rows === 1 || (thin && x > thin[0] && x < thin[1]); stack(x, z, one ? [rows === 1 ? 0 : 20] : [-20, 20], 0, w); } });
    STUBS.forEach(({ x, z0, z1 }, i) => { const n = Math.max(1, Math.round((z1 - z0) / BALE.w)); for (let k = 0; k < n; k++) stack(x, z1 - BALE.w * (k + 0.5), [0], Math.PI / 2, `stub${i}`); });
    const flags = WALLS.flatMap(({ z, thin }, w) => { if (!thin) return []; const x = (thin[0] + thin[1]) / 2, f = M.pennant(); f.root.position.set(x, F + 2 * BALE.h, z + 20); scene.add(f.root); for (const o of columns) if (o.wall === w && Math.abs(o.x - x) < 40) o.flag = f; return [f]; });
    const mesh = M.squareBales(at.length); scene.add(mesh);
    const set = (i, there = true) => { const o = at[i]; mesh.setMatrixAt(i, _m.compose(_v.set(o.x, F + o.y, o.z), _q.setFromEuler(_e.set(0, o.yaw, 0)), _s.setScalar(there ? 1 : 0.0001))); mesh.instanceMatrix.needsUpdate = true; };
    at.forEach((_, i) => set(i));
    const fling = (i, vx, vz, k = 1) => { const o = at[i], m = M.squareBale(); set(i, false); m.position.set(o.x, F + o.y, o.z); m.rotation.y = o.yaw; scene.add(m); tumble(m, new THREE.Vector3(vx * rnd(0.4, 0.9) + rnd(-0.8, 0.8), rnd(1, 2.3) * k, vz * rnd(0.4, 0.9) + rnd(-0.6, 0.6)), { life: rnd(3, 4.6), floor: 17 }); };
    /** This stack of bales flies apart, and its neighbour with it. */
    function smash(o, vx = 0, vz = 0) {
        if (!o.there) return; o.there = false; solids.remove(o.solid); if (o.flag) scene.remove(o.flag.root); o.bales.forEach(i => { if (at[i].k < o.high) fling(i, vx, vz); }); straw(_v.set(o.x, F + 34, o.z), 26, 80, 90);
    }
    return {
        columns, smash, wave(t) { flags.forEach((f, i) => { f.cloth.rotation.y = 0.5 + 0.3 * Math.sin(t * 0.07 + i); f.cloth.rotation.z = 0.06 * Math.sin(t * 0.11 + i); }); }, of: id => (id?.startsWith?.('straw.') ? columns[Number(id.slice(6))] : null),
        beside: (o, x) => columns.filter(q => q !== o && q.wall === o.wall && q.there && q.thick === 1 && Math.abs(q.x - o.x) < 63 && Math.abs(q.z - o.z) < 63).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0],
        /** A blast takes the upper bales off: what is left is still too high for a tank. */
        blow(p, r) { for (const o of columns) if (o.there && o.high === 2 && Math.hypot(o.x - p.x, o.z - p.z) < r + 14) { o.high = 1; o.solid.max[1] = F + BALE.h; for (const i of o.bales) if (at[i].k) fling(i, (o.x - p.x) * 0.03, (o.z - p.z) * 0.03, 1.2); straw(_v.set(o.x, F + 50, o.z), 12); } },
        open: w => columns.some(o => o.wall === w && !o.there),
    };
}

// --- The round bales ----------------------------------------------------------------------------------------------------------------
export function createBarn(scene) {
    const solids = movables(solidWorld()), walls = createWalls(scene, solids), rolls = [], ground = { ...solidWorld().solids }, trial = {}, own = {}, met = new WeakSet(); let clock = 0;
    const prim = b => { const p = b.prim; p.cx = b.x; p.cz = b.z; return p; };
    // To a shell a bale is a wall that gives way; the tank and the bales themselves see to each other below
    solidWorld().solids = { ...ground, segment(ax, ay, az, bx, by, bz, r, tMs, out = own) {
        let kind = ground.segment(ax, ay, az, bx, by, bz, r, tMs, out), first = kind ? out.t : Infinity;
        for (const b of rolls) { if (Math.abs(b.x - ax) > 700 || Math.abs(b.z - az) > 700) continue; const k = primitiveSegment(prim(b), ax, ay, az, bx, by, bz, r, trial); if (k && trial.t < first) { Object.assign(out, trial); kind = k; first = trial.t; } }
        return kind;
    } };
    const push = (b, vx, vz, by = 'shell') => { b.vx += vx; b.vz += vz; b.by = by; b.rest = 0; const v = Math.hypot(b.vx, b.vz), k = Math.min(1, 4.6 / v); b.vx *= k; b.vz *= k; };
    const barn = {
        solids, walls, rolls, hooks: [], blocks: [], train: null, scene,
        roll([x, z], home = true) { const { root, turn } = M.rollBale(); root.position.set(x, F + ROLL.r, z); root.rotation.y = rnd(0, TAU); scene.add(root); const b = { x, z, vx: 0, vz: 0, yaw: root.rotation.y, root, turn, home: home ? [x, z] : null, rest: 0, by: null, cornered: false, held: false, prim: { k: 'cyl', id: 'roll', cx: x, cz: z, r: ROLL.r, y0: F, y1: F + 2 * ROLL.r, m: HARD } }; rolls.push(b); return b; },
        unroll(b, burst = false) { const i = rolls.indexOf(b); if (i < 0) return; rolls.splice(i, 1); scene.remove(b.root); if (burst) straw(b.root.position, 40, 90, 100); },
        push, wayOut: () => walls.open(2), clearWay() { WALLS.forEach(({ thin }, w) => { if (!walls.open(w)) for (const o of walls.columns) if (o.wall === w && Math.abs(o.x - (thin ? (thin[0] + thin[1]) / 2 : 0)) < 60) walls.smash(o); }); },
        step(dt, s) { for (let i = 0, n = Math.max(1, Math.ceil(dt)); i < n; i++) stepRolls(dt / n); shells(); barn.train?.step(dt); walls.wave(clock += dt); stepFlying(dt, s); },
    };
    field.onBounce = b => { // a shell has just come back off something: was it a bale?
        for (const o of rolls) { const dx = o.x - b.position.x, dz = o.z - b.position.z, d = Math.hypot(dx, dz); if (d > ROLL.r + 6 || b.position.y > F + 2 * ROLL.r + 4) continue; const nx = dx / d, nz = dz / d, v = b.velocity, k = v.x * nx + v.z * nz, ix = v.x - 2 * k * nx, iz = v.z - 2 * k * nz, l = Math.hypot(ix, iz) || 1, mx = ix / l + nx * 0.6, mz = iz / l + nz * 0.6, q = Math.hypot(mx, mz); push(o, mx / q * PUSH, mz / q * PUSH); b.life = Math.min(b.life, 1); straw(b.position, 9, 40); _playBombDrop(); return; }
        if (walls.columns.some(o => o.there && Math.abs(o.x - b.position.x) < 36 && Math.abs(o.z - b.position.z) < 46)) { b.life = Math.min(b.life, 1); straw(b.position, 8, 30); } // straw swallows it
    };
    function shells() { for (const b of tank.shells) if (b.bounced && b.life > 1 && !met.has(b)) for (const o of rolls) if (Math.hypot(o.x - b.position.x, o.z - b.position.z) < ROLL.r + 14 && b.position.y < F + 76) { const l = Math.hypot(b.velocity.x, b.velocity.z) || 1; met.add(b); push(o, b.velocity.x / l * PUSH, b.velocity.z / l * PUSH); b.life = 0; straw(b.position, 9, 40); break; } }
    field.onBlast = (at, r) => { walls.blow(at, r); for (const b of rolls) { const dx = b.x - at.x, dz = b.z - at.z, d = Math.hypot(dx, dz) || 1; if (d < r + ROLL.r) push(b, dx / d * 3.6, dz / d * 3.6, 'blast'); } };

    function stepRolls(dt) {
        const t = tank.drive;
        for (const b of rolls) {
            const drag = Math.pow(1 - (b.held ? 0.08 : FRICTION), dt); b.vx *= drag; b.vz *= drag; for (const [x, z0, z1] of RUTS) if (b.z > z0 && b.z < z1 && Math.abs(b.x - x) < 48) { b.vx = b.vx * Math.pow(0.86, dt) + Math.max(-0.05, Math.min(0.05, (x - b.x) * 0.006)) * dt; if (Math.abs(b.vx) < 0.07 && Math.abs(x - b.x) < 5) b.vx = 0; } let v = Math.hypot(b.vx, b.vz); if (v < 0.06) b.vx = b.vz = v = 0;
            b.x += b.vx * dt; b.z += b.vz * dt; b.rest = v ? 0 : b.rest + dt;
            for (let k = 0; k < 2; k++) { // what stands still
                if (ground.hit(b.x, F + ROLL.r + 2, b.z, ROLL.r - 2, 0, _hit) === 0) break;
                const flat = Math.hypot(_hit.nx, _hit.nz); if (flat < 0.3) break; const nx = _hit.nx / flat, nz = _hit.nz / flat, into = -(b.vx * nx + b.vz * nz), o = walls.of(_hit.id);
                if (o && o.thick === 1 && into > SMASH) { const next = walls.beside(o, b.x); walls.smash(o, b.vx, b.vz); if (next) walls.smash(next, b.vx, b.vz); b.vx *= 0.7; b.vz *= 0.7; addShake(0.18); _playBombDrop(); break; }
                b.x += nx * _hit.depth; b.z += nz * _hit.depth; b.cornered = true;
                if (into > 0) { b.vx += nx * into * 1.45; b.vz += nz * into * 1.45; if (into > 0.8) { straw(_v.set(b.x - nx * ROLL.r, F + 30, b.z - nz * ROLL.r), 7, 30); _playBombDrop(); } }
            }
            for (const o of barn.blocks) { const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz) || 1, by = o.r + ROLL.r - d; if (by <= 0) continue; b.x += dx / d * by; b.z += dz / d * by; const into = -(b.vx * dx + b.vz * dz) / d; if (into > 0) { b.vx += dx / d * into * 1.4; b.vz += dz / d * into * 1.4; } }
            for (const o of rolls) { // each other: billiards
                if (o === b) continue; const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz) || 1, by = 2 * ROLL.r - d; if (by <= 0) continue; const nx = dx / d, nz = dz / d, into = (b.vx - o.vx) * nx + (b.vz - o.vz) * nz; b.x -= nx * by / 2; b.z -= nz * by / 2; o.x += nx * by / 2; o.z += nz * by / 2;
                if (into > 0) { const j = into * 0.93; b.vx -= nx * j; b.vz -= nz * j; o.vx += nx * j; o.vz += nz * j; o.by = b.by; o.rest = 0; if (into > 0.7) _playBombDrop(); }
            }
            if (!state._playerDown && Math.abs(t.y - F) < 40) for (const f of [12, -12]) { // the tank's nose, and its tail
                const px = t.x + Math.sin(t.heading) * f, pz = t.z + Math.cos(t.heading) * f, dx = b.x - px, dz = b.z - pz, d = Math.hypot(dx, dz) || 1, by = ROLL.r + 14 - d; if (by <= 0) continue; const nx = dx / d, nz = dz / d, into = (t.vx - b.vx) * nx + (t.vz - b.vz) * nz;
                b.x += nx * by; b.z += nz * by; b.rest = 0; if (into > 0) { b.vx += nx * into * 1.04; b.vz += nz * into * 1.04; b.by = 'tank'; if (t.spring > 0) { t.vx *= 0.5; t.vz *= 0.5; t.spring = 0; addShake(0.12); _playBombDrop(); } }
                if (ground.hit(b.x, F + ROLL.r + 2, b.z, ROLL.r - 2, 0, _hit) !== 0) { const l = Math.hypot(_hit.nx, _hit.nz); if (l > 0.3) { const ox = _hit.nx / l * _hit.depth, oz = _hit.nz / l * _hit.depth; b.x += ox; b.z += oz; t.x += ox; t.z += oz; const w = -(t.vx * _hit.nx + t.vz * _hit.nz) / l; if (w > 0) { t.vx += _hit.nx / l * w; t.vz += _hit.nz / l * w; } } } // jammed between the tank and a wall
            }
            v = Math.hypot(b.vx, b.vz); if (v > 0.05) for (const f of barn.hooks) if (f(b, v)) break;
            if (v > 0.25) { b.cornered = false; const way = Math.atan2(b.vx, b.vz), off = wrap(way - b.yaw), back = Math.abs(off) > Math.PI / 2; b.yaw += wrap(off - (back ? Math.PI : 0)) * Math.min(1, 0.16 * dt); b.turn.rotation.x += (back ? -1 : 1) * v / ROLL.r * dt; if (Math.random() < 0.1 * dt * v) emit(PUFF, b.x + rnd(-14, 14), F + 4, b.z + rnd(-14, 14), { vy: 6, life: 0.8, s0: 3, s1: 11, color: CHAFF, a: 0.35 }); }
            if (b.home && b.cornered && b.rest > 540 && Math.hypot(t.x - b.x, t.z - b.z) > 130 && Math.hypot(b.home[0] - b.x, b.home[1] - b.z) > 70 && Math.hypot(b.home[0] - t.x, b.home[1] - t.z) > 80) { straw(b.root.position, 16); [b.x, b.z] = b.home; b.rest = 0; b.cornered = false; straw(_v.set(b.x, F + 40, b.z), 16); } // nobody gets it out of a corner: there is another where it came from
            b.root.position.set(b.x, F + ROLL.r + (v > 1 ? Math.abs(Math.sin(b.turn.rotation.x * 3)) * 0.8 : 0), b.z); b.root.rotation.y = b.yaw;
        }
    }
    for (const at of [...ROUND.pen, ...ROUND.road, ...ROUND.field]) barn.roll(at);
    barn.train = createTrain(barn);
    ownShot('vane', { r: 1, make: M.vane, straight: true });
    return barn;
}

// --- Ciapek and his wagon ---------------------------------------------------------------------------------------------------------------
/**
 *   train.mode    'parked' where he is found · 'backing' to the wagon · 'hitched' under the chute · 'going' · 'there'
 *   train.grain   0 … 100, what is in the wagon · s: how far along the road · stopped: the bale in his way, which he only creeps along with; blocked: the same a second longer, for the words on the screen, since he bumps it along step by step · waits: the tank is
 */
function createTrain(barn) {
    const { scene } = barn, eng = M.ciapek(), cart = M.wagon(), heap = M.heap(); scene.add(eng.root, cart.root, heap); heap.visible = false;
    const lens = ROAD.slice(1).map((q, i) => Math.hypot(q[0] - ROAD[i][0], q[1] - ROAD[i][1])), total = lens.reduce((a, b) => a + b, 0), HITCH = 46, BAR = 94, START = 142;
    const point = s => { let k = Math.max(0, s); for (let i = 0; i < lens.length; i++) { if (k <= lens[i] || i === lens.length - 1) { const f = k / lens[i]; return [ROAD[i][0] + (ROAD[i + 1][0] - ROAD[i][0]) * f, ROAD[i][1] + (ROAD[i + 1][1] - ROAD[i][1]) * f]; } k -= lens[i]; } return ROAD.at(-1); };
    const first = point(START), yaw0 = Math.atan2(first[0] - ROAD[0][0], first[1] - ROAD[0][1]), T = { x: TRACTOR.from[0], z: TRACTOR.from[1], yaw: TRACTOR.from[2] }, W = { x: ROAD[0][0], z: ROAD[0][1], yaw: yaw0 };
    const discs = [{ x: 0, z: 0, r: 34 }, { x: 0, z: 0, r: 34 }, { x: 0, z: 0, r: 38 }, { x: 0, z: 0, r: 38 }]; barn.blocks.push(...discs); let shown = 0, t = 0, honk = 0, since = 0;
    const me = {
        mode: 'parked', grain: 0, s: START, stopped: null, blocked: null, waits: false, total, engine: T, cart: W, at: new THREE.Vector3(), wagonAt: new THREE.Vector3(),
        call() { if (me.mode === 'parked') { me.mode = 'backing'; _playCollectGreen(); } },
        go() { me.mode = 'going'; }, left: () => Math.max(0, total - me.s),
        reset() { me.mode = 'hitched'; me.s = START; [T.x, T.z] = first; T.yaw = yaw0; [W.x, W.z] = ROAD[0]; W.yaw = yaw0; heap.visible = false; pose(1); },
        finish() { me.reset(); for (let i = 0; i < 700; i++) { me.s = Math.min(total, me.s + 2); follow(); } me.mode = 'there'; pose(1); },
        /** Out with it: the bait. `k` of the wagon's load is left, 0 … 1. */
        tip(k) { shown = 0; heap.visible = k > 0.02; heap.position.set(W.x - Math.sin(W.yaw) * 112, F, W.z - Math.cos(W.yaw) * 112); heap.scale.set(74 * Math.sqrt(k) + 6, 44 * Math.sqrt(k) + 2, 74 * Math.sqrt(k) + 6); }, heap,
        step(dt) {
            t += dt; me.stopped = null; me.waits = false; let v = 0;
            if (me.mode === 'backing') { const d = Math.hypot(first[0] - T.x, first[1] - T.z); v = -0.8; if (d < 1.4) me.reset(); else { const k = Math.min(1, 0.8 * dt / d); T.x += (first[0] - T.x) * k; T.z += (first[1] - T.z) * k; T.yaw += wrap(yaw0 - T.yaw) * 0.05 * dt; } }
            else if (me.mode === 'going') {
                const [ax, az] = point(me.s + 104), gap = (x, z, r) => { const dx = x - T.x, dz = z - T.z, s = Math.sin(T.yaw), c = Math.cos(T.yaw), u = dx * s + dz * c; return u > 20 && u < 62 + r && Math.abs(dx * c - dz * s) < 27 + r * 0.8; };
                me.stopped = barn.rolls.find(b => gap(b.x, b.z, ROLL.r) || Math.hypot(b.x - ax, b.z - az) < 40) ?? null; const inWay = me.waits = gap(tank.drive.x, tank.drive.z, 10);
                if (me.stopped || inWay) { if ((honk -= dt) <= 0) { honk = 170; playScreech('squid'); } }
                if (me.stopped) { me.blocked = me.stopped; since = 0; } else if ((since += dt) > 60) me.blocked = null;
                if (me.stopped && !inWay) { // he shoves it along and aside himself, but at a snail's pace
                    const b = me.stopped, s = Math.sin(T.yaw), c = Math.cos(T.yaw), side = Math.sign((b.x - T.x) * c - (b.z - T.z) * s) || 1, x = s * 0.24 + c * side * 0.2, z = c * 0.24 - s * side * 0.2; if (b.vx * x + b.vz * z < x * x + z * z) { b.vx = x; b.vz = z; }
                }
                if (!inWay) { v = me.stopped ? 0.16 : 0.72; me.s = Math.min(total, me.s + v * dt); follow(); if (me.s >= total) me.mode = 'there'; }
            }
            for (const w of eng.wheels) w.rotation.x += v / w.r * dt; for (const w of cart.wheels) w.rotation.x += (me.mode === 'backing' ? 0 : v) / w.r * dt; pose(dt); eng.body.position.y = me.mode === 'parked' ? 0 : Math.abs(Math.sin(t * 0.55)) * 0.7;
            if (me.mode !== 'parked' && Math.random() < 0.12 * dt) emit(PUFF, T.x + Math.sin(T.yaw) * 38 + Math.cos(T.yaw) * 8, F + 92, T.z + Math.cos(T.yaw) * 38 - Math.sin(T.yaw) * 8, { vy: 26, life: 1, s0: 3, s1: 12, color: SMOKE, a: 0.45 });
            pushBox(T, 26, -52, 58); pushBox(W, 38, -68, 68);
        },
    };
    function follow() { const [x, z] = point(me.s), [ax, az] = point(Math.min(total + 1, me.s + 26)); T.yaw += wrap(Math.atan2(ax - x || Math.sin(T.yaw), az - z || Math.cos(T.yaw)) - T.yaw) * 0.09; T.x = x; T.z = z; const hx = x - Math.sin(T.yaw) * HITCH, hz = z - Math.cos(T.yaw) * HITCH, d = Math.hypot(hx - W.x, hz - W.z) || 1; W.yaw = Math.atan2(hx - W.x, hz - W.z); W.x = hx - (hx - W.x) / d * BAR; W.z = hz - (hz - W.z) / d * BAR; }
    function pose(dt) {
        eng.root.position.set(T.x, F, T.z); eng.root.rotation.y = T.yaw; cart.root.position.set(W.x, F, W.z); cart.root.rotation.y = W.yaw; shown = near(shown, me.mode === 'there' && heap.visible ? 0 : me.grain, 0.5 * dt); cart.grain(shown / 100); me.at.copy(eng.root.position).y += 60; me.wagonAt.copy(cart.root.position).y += 80;
        [[T, 34], [T, -30], [W, 32], [W, -32]].forEach(([o, f], i) => { discs[i].x = o.x + Math.sin(o.yaw) * f; discs[i].z = o.z + Math.cos(o.yaw) * f; });
    }
    pose(1); return me;
}

// --- Those in the way ----------------------------------------------------------------------------------------------------------------------
/** A scarecrow with nothing left to guard: hops about on his pole and throws beets, high, with a ring where they come down. */
export function spawnScarecrow(barn, [x, z], i) {
    const m = M.scarecrow(i), g = m.root.position; g.set(x, F, z); let t = rnd(0, 60), to = [x, z], wait = 110 + i * 50, wind = 0, look = 0, seen = false;
    const au = makeUnit({ group: m.root, name: 'Scarecrow', hp: 80, color: '#ffb03a', labelY: 134, radius: 26, think(self, dt) {
        t += dt; const p = plane.position, dx = to[0] - g.x, dz = to[1] - g.z, d = Math.hypot(dx, dz), hop = Math.abs(Math.sin(t * 0.075)); if ((look -= dt) <= 0) { look = 14; seen = sees(_from.set(0, 84, 0).add(g), 430); }
        if (d > 5 && wind <= 0) { const v = 0.95 * hop * dt; g.x += dx / d * v; g.z += dz / d * v; } else if (wind <= 0 && Math.random() < 0.02 * dt) { const nx = x + rnd(-80, 80), nz = z + rnd(-34, 34); if (ground(nx, nz)) to = [nx, nz]; }
        g.y = F + (wind > 0 ? 0 : hop * 9); m.body.rotation.z = Math.sin(t * 0.075) * 0.09; turnTo(m.root, Math.atan2(p.x - g.x, p.z - g.z), 0.05 * dt);
        m.arms.rotation.z = wind > 0 ? Math.min(1.25, (46 - wind) * 0.04) : near(m.arms.rotation.z, Math.sin(t * 0.075) * 0.18, 0.12 * dt); m.beet.visible = wind > 0 || wait < 60; if (state._playerDown) return;
        if (wind > 0) { if ((wind -= dt) > 0) return; wait = rnd(170, 240); m.arms.rotation.z = -0.7; _from.set(g.x, F + 128, g.z); drop(_from, new THREE.Vector3(p.x + tank.drive.vx * 42 + rnd(-16, 16), F, p.z + tank.drive.vz * 42 + rnd(-16, 16)), { r: 34, damage: 10, time: 78, height: 110, mesh: M.beet(), spin: 0.2 }); _playKeyClick(); return; }
        if ((wait -= dt) <= 0) { if (seen) wind = 46; else wait = 20; }
    } });
    const ground = (a, b) => solidWorld().solids.hit(a, F + 40, b, 26, 0) === 0; au.userData.girth = 9; au.aimUp = 60; au.kind = 'scarecrow'; au.rolls = 30;
    au.cheatDeath = () => { straw(_v.copy(g).setY(F + 70), 40, 90, 120); return false; }; return au;
}
/** What a rolling bale does to whoever stands in its way. */
export const mow = units => (b, v) => { if (v < 1.1) return false; for (const u of units()) if (u.rolls && u.hp > 0 && Math.hypot(u.group.position.x - b.x, u.group.position.z - b.z) < u.rolls + ROLL.r && !(u.mown > 0 && state._gameElapsed - u.mown < 30)) { u.mown = state._gameElapsed; const hits = beginHits('missile'); hits.damage(u, 80); hits.finish(); b.vx *= 0.8; b.vz *= 0.8; } return false; };

/** The weathercock over the chute: he turns to whoever comes near, his eyes light up, and off goes the arrow he stood on. */
export function spawnCock() {
    const m = M.cock(), g = m.root.position; g.set(GRANARY.cock[0], F + GRANARY.cock[1], GRANARY.cock[2]); let t = 0, wind = 0, wait = 150, look = 0, seen = false, gone = 0;
    const au = makeUnit({ group: m.root, name: 'Weathercock', hp: 160, color: '#ff8a3a', labelY: 116, radius: 34, think(self, dt) {
        t += dt; _from.set(0, 76, 0).add(g); if ((look -= dt) <= 0) { look = 12; seen = sees(_from, 640); } const want = Math.atan2(plane.position.x - g.x, plane.position.z - g.z), off = wrap(want - m.body.rotation.y);
        m.body.rotation.y += seen ? Math.max(-0.035 * dt, Math.min(0.035 * dt, off)) : Math.sin(t * 0.013) * 0.012 * dt; m.body.rotation.x = wind > 0 ? Math.sin(t * 0.9) * 0.04 : 0; m.arrow.visible = (gone = Math.max(0, gone - dt)) <= 0; const lit = wind > 0 ? 1 : 0.18; m.eye.color.setRGB(lit, lit * 0.35, 0.05);
        if (state._playerDown) return; if (wind > 0) { emit(GLOW, g.x + Math.sin(m.body.rotation.y) * 50, g.y + 44, g.z + Math.cos(m.body.rotation.y) * 50, { life: 0.1, s0: 4, s1: 8, color: [1, 0.6, 0.2], glow: 1 }); if ((wind -= dt) > 0) return; wait = rnd(150, 210); gone = 60; _from.set(g.x + Math.sin(m.body.rotation.y) * 46, g.y + 44, g.z + Math.cos(m.body.rotation.y) * 46); shoot(_from, aimPoint(_from, 2.3, 0.6), { speed: 2.3, damage: 9, spread: 0.02, toy: 'vane' }); playScreech(); return; }
        if ((wait -= dt) <= 0) { if (seen && Math.abs(off) < 0.12) wind = 44; else wait = 8; }
    } });
    au.aimUp = 66; au.kind = 'cock'; return au;
}

/** A crow: from the poplars to the wagon, and at the grain. She is off when she has had her fill. */
export function spawnCrow(barn, i, eat) {
    const m = M.crow(), g = m.root.position, [x, y, z] = CROWS[i % CROWS.length]; g.set(x + rnd(-40, 40), F + y, z + rnd(-40, 40)); let t = rnd(0, 50), mode = 'come', beat = 0, full = 0; const seat = [rnd(-22, 22), rnd(-46, 46)], speed = rnd(2.7, 3.2);
    const au = makeUnit({ group: m.root, name: 'Crow', hp: 10, color: '#8f7bff', labelY: 40, radius: 20, think(self, dt) {
        t += dt; const W = barn.train.cart, s = Math.sin(W.yaw), c = Math.cos(W.yaw), tx = W.x + seat[0] * c + seat[1] * s, tz = W.z - seat[0] * s + seat[1] * c, ty = F + 80;
        if (mode === 'sit') { g.set(tx, ty, tz); m.root.rotation.y = W.yaw + seat[0]; m.root.rotation.x = 0.55 * Math.max(0, Math.sin(t * 0.2)); m.wingL.rotation.z = -1.25; m.wingR.rotation.z = 1.25; eat(dt); if (Math.random() < 0.12 * dt) emit(SPARK, g.x, g.y + 4, g.z, { vx: rnd(-20, 20), vy: 24, vz: rnd(-20, 20), g: 90, life: 0.6, s0: 1.6, color: GOLD }); if ((full += dt) > 600 || tank.shells.some(b => b.position.distanceTo(g) < 46)) { mode = 'off'; playScreech('squid'); } // full, or a shell went past her ears
            return; }
        if (mode === 'come' && t > 200 && tank.shells.some(b => b.position.distanceTo(g) < 34)) mode = 'off';
        const out = mode === 'off', ex = out ? x : tx, ey = out ? F + y : ty, ez = out ? z : tz, dx = ex - g.x, dy = ey - g.y, dz = ez - g.z, d = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz) || 1, v = Math.min(speed, 0.8 + d * 0.02) * dt; if (d < 9) { if (out) { au.hp = 0; airUnits.splice(airUnits.indexOf(au), 1); destroyLabel(au.label); barn.scene.remove(m.root); } else mode = 'sit'; return; }
        const drop1 = flat > 120 ? Math.min(0, dy) * 0.25 : dy; g.x += dx / flat * v; g.z += dz / flat * v; g.y += Math.max(-1.4 * dt, Math.min(1.4 * dt, drop1 * 0.05 * dt)); m.root.rotation.y = Math.atan2(dx, dz); m.root.rotation.x = 0; beat = Math.sin(t * 0.42) * 0.8; m.wingL.rotation.z = -beat; m.wingR.rotation.z = beat;
    } });
    au.aimUp = 12; au.kind = 'crow'; Object.defineProperty(au, 'sits', { get: () => mode === 'sit' });
    au.cheatDeath = () => { for (let k = 0; k < 12; k++) emit(PUFF, g.x, g.y + 12, g.z, { vx: rnd(-50, 50), vy: rnd(0, 40), vz: rnd(-50, 50), life: 1.2, s0: 3, s1: 5, color: BLACK, a: 0.8, g: 20 }); return false; }; return au;
}
export { hurt, shove };
