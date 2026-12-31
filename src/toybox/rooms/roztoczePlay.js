/**
 * What happens at the harvest in Roztocze, apart from the order it happens in (roztocze.js): corn that is cut, straw that lies exactly where the
 * combine has been, bales, a wagon that comes when it is called, and a storm that takes its time.
 *
 *   createSite()          → site
 *     crop                the wheat: crop.grid (fieldGrid.js), crop.mow(t) → how many cells fell, crop.rest() mows what is left
 *     straw               the rows: straw.pieces [{ x, z, a, there }], lay(x, z, a), gather(x, z, yaw) → how many were picked up, share: gathered of all
 *     wagon               { s, x, z, yaw, blocks, load, … }: call(t) sends it along the road to the point beside t, creep(along) moves it a little,
 *                         over(x, z, more) is that point above it, home() back to the yard; grain: 0 … 1
 *     bales               [{ kind: 'square' | 'round', x, z, yaw, v, up, held, on }]; add(kind, x, z, yaw), near(x, z, r), take(list), let(x, z, y) puts
 *                         down what is held: on the wagon, or on the ground, where a round one rolls downhill
 *     press               behind the tractor: chamber (pieces in it), round, full, step(dt)
 *     fork                in front of it: step(dt), at(out) its middle
 *     stand(id, on)       the machine that nobody sits in, where it was left: stands[id] = { x, z, a }
 *     storm, wet          how dark it is to become, and how hard it is to rain: 0 … 1
 *     sprung(n)           everything before stage n is as it has to be · step(dt)
 */
import { _playCollectGreen, _playFarm, playThunder } from '../../audio.js';
import { rainFalls } from '../../audio/ambience.js';
import { groundLevel } from '../../config.js';
import { camera, scene } from '../../core/scene.js';
import { GLOW, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { rig as arm } from '../../player/vehicles/cyclops.js';
import { rig as farm } from '../../player/vehicles/farm.js';
import { solidWorld } from '../../world/solidWorld.js';
import { dimSky } from '../../world/sky.js';
import { rollBale, squareBales, wagon as wagonModel, ciapek } from './barnModels.js';
import { swaying } from './fieldModels.js';
import { horse } from './kasztan.js';
import { clamp01, near, rnd } from './spaceKit.js';
import { KURGANS, LAND, PARKED, ROAD, height, hillAt, newWheat, onRoad, roadAt, rows } from './roztoczeMap.js';
import * as M from './roztoczeModels.js';
import { tufts } from './wheatModels.js';

const F = groundLevel, TAU = Math.PI * 2, CHAFF = [0.93, 0.78, 0.4], GOLD = [1, 0.85, 0.4], WISP = [0.35, 0.62, 1];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _t = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** The combine's header; how far behind it the straw falls. */
export const HEADER = Object.freeze({ at: 54, half: 47, reach: 12, straw: -50 });
/** The press: where it is hitched on, how far behind that its wheels are, how big it is drawn, what its pick-up sweeps. How many pieces of straw make a bale, and how long a round one is tied. */
export const PRESS = Object.freeze({ hitch: -26, bar: M.BAR * 0.85, size: 0.85, half: 27, reach: 11, at: 18, square: 7, round: 18, tie: 66 });
/** What a bale is worth when it is loaded, how big it is drawn, how high it is. */
export const BALE = Object.freeze({ square: Object.freeze({ worth: 1, size: 0.42, half: 7 }), round: Object.freeze({ worth: 3, size: 0.5, half: 18 }) }), FORK = Object.freeze({ at: 58, half: 21, reach: 17, most: 3 });
/** The wagon: half its size, how fast it goes, how far ahead of it the horse is, how high its floor. */
export const WAGON = Object.freeze({ size: 0.72, half: 27, long: 48, pace: 2, horse: 112, breed: 0.82, floor: 27 });

const slope = (x, z, out) => out.set(height(x - 6, z) - height(x + 6, z), 12, height(x, z - 6) - height(x, z + 6)).normalize();
/** Stands something on the slope: `yaw` round the ground's own upright. */
const settle = (x, z, yaw, q = _q) => q.setFromUnitVectors(UP, slope(x, z, _n)).multiply(_t.setFromAxisAngle(UP, yaw));
function many(geo, n, look = {}) { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, metalness: 0, ...look }), n); m.frustumCulled = false; m.receiveShadow = true; m.userData.noHit = true; scene.add(m); return m; }
const touched = (mesh, i) => { const a = mesh.instanceMatrix; a.addUpdateRange(i * 16, 16); a.needsUpdate = true; };
const puff = (x, y, z, n, v, color, more = {}) => { for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-8, 8), y + rnd(0, 6), z + rnd(-8, 8), { vx: rnd(-v, v), vy: rnd(6, v), vz: rnd(-v, v), life: rnd(0.6, 1.2), s0: 3, s1: 12, color, a: 0.5, drag: 1, ...more }); };

// --- The wheat and the straw -------------------------------------------------------------------------------------------------------------
const sway = { value: 0 };
function createCrop() {
    const grid = newWheat(), n = grid.nx * grid.nz, mesh = many(tufts(), n, { emissive: 0x140e03 }), pose = []; mesh.material.onBeforeCompile = swaying(sway);
    const put = (i, tall) => { const o = pose[i]; mesh.setMatrixAt(i, _m.compose(_v.set(o.x, F + o.y, o.z), settle(o.x, o.z, o.a), tall ? _s.set(o.s, o.s * tall, o.s) : _s.set(0, 0, 0))); };
    for (let i = 0; i < n; i++) { const x = grid.x(i) + rnd(-2, 2), z = grid.z(i) + rnd(-2, 2); pose.push({ x, z, y: height(x, z) - 0.5, a: rnd(0, TAU), s: rnd(0.92, 1.18) }); put(i, grid.state[i] === 0 ? 1 : 0); mesh.setColorAt(i, _c.setHSL(0.112 + rnd(-0.012, 0.012), 0.62, 0.45 + rnd(-0.05, 0.06))); }
    const cut = i => { put(i, 0.16); mesh.setColorAt(i, _c.setHex(0xc49e54)); mesh.instanceColor.needsUpdate = true; touched(mesh, i); };
    return {
        grid, mesh,
        mow(t) {
            const p = farm.spot(HEADER.at, _w); let last = -1; const fresh = grid.mark(p.x, p.z, t.heading, HEADER.half, HEADER.reach, i => { cut(i); last = i; });
            if (last >= 0) for (let k = 0; k < 2; k++) emit(SPARK, grid.x(last) + rnd(-10, 10), F + height(grid.x(last), grid.z(last)) + 12, grid.z(last) + rnd(-10, 10), { vx: rnd(-26, 26), vy: rnd(20, 60), vz: rnd(-26, 26), g: 80, drag: 1, life: 0.9, s0: 2.2, color: CHAFF }); return fresh;
        },
        rest() { for (let i = 0; i < n; i++) if (grid.open(i)) { grid.state[i] = 1; grid.done++; cut(i); } },
    };
}
function createStraw() {
    const MOST = 1100, mesh = many(M.strawGeo(), MOST, { emissive: 0x1a1204 }), pieces = []; mesh.castShadow = true; mesh.count = 0; let got = 0, last = null;
    const put = (i, k) => { const o = pieces[i]; mesh.setMatrixAt(i, _m.compose(_v.set(o.x, F + height(o.x, o.z) - 0.4, o.z), settle(o.x, o.z, o.a), _s.set(k * o.w, k, k))); };
    return {
        pieces, get got() { return got; }, get share() { return pieces.length ? got / pieces.length : 0; }, left: () => pieces.filter(o => o.there),
        lay(x, z, a) { if (pieces.length >= MOST || last && Math.hypot(x - last.x, z - last.z) < 15) return; const o = { x, z, a, w: rnd(0.9, 1.15), there: true }, i = pieces.push(o) - 1; last = o; mesh.count = pieces.length; put(i, 1); mesh.setColorAt(i, _c.setHSL(0.125 + rnd(-0.01, 0.01), 0.6, rnd(0.52, 0.62))); touched(mesh, i); mesh.instanceColor.needsUpdate = true; },
        gather(x, z, yaw) { const s = Math.sin(yaw), c = Math.cos(yaw); let n = 0; pieces.forEach((o, i) => { const dx = o.x - x, dz = o.z - z; if (!o.there || Math.abs(dx * c - dz * s) > PRESS.half || Math.abs(dx * s + dz * c) > PRESS.reach) return; o.there = false; got++; n++; put(i, 0); touched(mesh, i); }); return n; },
        clear() { pieces.forEach((o, i) => { if (o.there) { o.there = false; got++; put(i, 0); touched(mesh, i); } }); },
    };
}

/** How fast the wagon turns round: Kasztan has to walk that arc. */
const TURN = 0.022, DUST = [0.72, 0.58, 0.4];

// --- The wagon, and Kasztan before it ----------------------------------------------------------------------------------------------------
function createWagon() {
    const m = wagonModel(), h = horse(), top = new THREE.Group(), wreath = M.wreath(), blocks = [0, 1, 2, 3, 4].map(i => ({ x: 0, z: 0, r: i < 3 ? 27 : 13 })), at = roadAt(150); m.root.scale.setScalar(WAGON.size); h.root.scale.setScalar(WAGON.breed); m.grain(0); wreath.visible = false; wreath.scale.setScalar(0.9); m.root.add(top, wreath); scene.add(m.root, h.root);
    let to = 150, grain = 0, v = 0, waits = 0, calls = false;
    const me = {
        s: 150, x: at.x, z: at.z, yaw: at.a, blocks, top, wreath, horse: h, moves: false, calls: 0, get to() { return to; }, get grain() { return grain; }, set grain(k) { grain = clamp01(k); m.grain(grain); },
        call(t) { to = Math.max(ROAD.home + 60, Math.min(ROAD.long - 200, onRoad(t.x, t.z).s)); calls = true; me.calls++; _playFarm('neigh'); return to; }, home() { to = ROAD.home; }, get there() { return Math.abs(to - me.s) < 3; },
        /** A few steps forwards or back without turning round, `along` measured the way it looks. */
        creep(along, dt) { const dir = Math.cos(me.yaw - roadAt(me.s).a) > 0 ? 1 : -1, go = Math.max(-0.7, Math.min(0.7, along * 0.05)) * dt * dir; me.s = to = Math.max(ROAD.home, Math.min(ROAD.long - 120, me.s + go)); },
        local(x, z) { const s = Math.sin(me.yaw), c = Math.cos(me.yaw), dx = x - me.x, dz = z - me.z; return { along: dx * s + dz * c, out: dx * c - dz * s }; },
        over(x, z, more = 0) { const p = me.local(x, z); return Math.abs(p.out) < WAGON.half + more && Math.abs(p.along) < WAGON.long + more; },
        step(dt, t) {
            const left = to - me.s; me.moves = false;
            if (Math.abs(left) > 2) {
                const dir = Math.abs(left) > 34 ? Math.sign(left) : Math.cos(me.yaw - roadAt(me.s).a) > 0 ? 1 : -1, ahead = roadAt(me.s + dir * 30), here = roadAt(me.s), wish = Math.atan2(ahead.x - here.x, ahead.z - here.z), off = wrap(wish - me.yaw); me.yaw += Math.max(-TURN * dt, Math.min(TURN * dt, off));
                v = near(v, Math.min(WAGON.pace, 0.35 + Math.abs(left) * 0.03), 0.04 * dt); const l = Math.min(Math.abs(left), v * dt), next = roadAt(me.s + Math.sign(left) * l), p = roadAt(me.s + Math.sign(left) * (l + WAGON.horse)), free = !t || [[next.x, next.z, 62], [p.x, p.z, 48]].every(([x, z, r]) => Math.hypot(x - t.x, z - t.z) > r || Math.hypot(x - t.x, z - t.z) > Math.hypot(me.x - t.x, me.z - t.z)); // it never drives into the player: it waits
                if (Math.abs(off) < 0.7 && free) { me.s += Math.sign(left) * l; me.moves = true; for (const w of m.wheels) w.rotation.x += Math.sign(left) * dir * l / (18 * WAGON.size); } else { v = 0; if (!free && (waits -= dt) <= 0) { waits = 200; calls = true; _playFarm('neigh'); } }
            }
            const p = roadAt(me.s); me.x = p.x; me.z = p.z; const s = Math.sin(me.yaw), c = Math.cos(me.yaw), hx = me.x + s * WAGON.horse, hz = me.z + c * WAGON.horse;
            m.root.position.set(me.x, F + height(me.x, me.z), me.z); settle(me.x, me.z, me.yaw, m.root.quaternion); h.root.position.set(hx, F + height(hx, hz), hz); settle(hx, hz, me.yaw, h.root.quaternion);
            const down = h.step(dt, { x: hx, z: hz, yaw: me.yaw, scale: WAGON.breed, heed: t, call: calls }); calls = false;
            if (down && t) { const far = Math.hypot(hx - t.x, hz - t.z); if (far < 420) { _playFarm('hoof', 1 - far / 420); puff(hx, F + height(hx, hz), hz, 1, 10, DUST); } }
            [-34, 0, 34, WAGON.horse - 16, WAGON.horse + 14].forEach((q, i) => { blocks[i].x = me.x + s * q; blocks[i].z = me.z + c * q; });
        },
    };
    me.step(0, null); return me;
}

// --- The bales ----------------------------------------------------------------------------------------------------------------------------
function createBales(site) {
    const bales = [], MOST = 130, squares = squareBales(MOST); squares.count = 0; squares.userData.noHit = true; scene.add(squares); let falls = 0;
    const machine = () => (arm.t && site.now === 'cyclops' ? arm.t : farm.t), free = b => !b.held && !b.on;
    /** Where every bale on the wagon lies: the square ones at the bottom, in layers of ten, the round ones across on top of them. In the wagon's own frame, world units. */
    const pile = () => { const on = bales.filter(b => b.on), flat = on.filter(b => b.kind === 'square'), round = on.filter(b => b.kind === 'round'), base = WAGON.floor + 14.4 * Math.ceil(flat.length / 10); flat.forEach((b, i) => { const l = Math.floor(i / 10), k = i % 10; b.on = { x: k % 2 ? 13.4 : -13.4, y: WAGON.floor + 7 + l * 14.4, z: (Math.floor(k / 2) - 2) * 18.4, turn: 0 }; }); round.forEach((b, i) => { const [row, k] = i < 3 ? [0, i - 1] : i < 5 ? [1, i - 3.5] : [2, i - 5]; b.on = { x: 0, y: base + 18 + row * 31, z: k * 36, turn: 0 }; }); site.top = flat.length || round.length ? base + (round.length ? 36 + 31 * (round.length > 5 ? 2 : round.length > 3 ? 1 : 0) : 0) : WAGON.floor; };
    const draw = (b, i) => {
        if (b.on) { const { yaw, x, z } = site.wagon; settle(x, z, yaw, _q); _v.set(b.on.x, b.on.y, b.on.z).applyQuaternion(_q); _v.x += x; _v.y += F + height(x, z); _v.z += z; }
        else { _v.set(b.x, F + height(b.x, b.z) + BALE[b.kind].half + b.up, b.z); if (b.held) { _v.y = b.y; _q.setFromAxisAngle(UP, b.yaw); } else settle(b.x, b.z, b.yaw, _q); }
        if (b.kind === 'round') { b.mesh.root.position.copy(_v); b.mesh.root.quaternion.copy(_q); b.mesh.turn.rotation.x = b.rolled; } else { squares.setMatrixAt(b.i, _m.compose(_v, _q, _s.setScalar(BALE.square.size))); squares.instanceMatrix.needsUpdate = true; }
    };
    let flat = 0;
    return Object.defineProperties(bales, Object.getOwnPropertyDescriptors({ // (getters are to stay getters)
        add(kind, x, z, yaw, v = 0, up = 0) {
            if (kind === 'square' && flat >= MOST) return null; const b = { kind, x, z, yaw, v, up, fall: 0, held: false, on: null, rolled: 0, still: 0, y: 0, went: 0 };
            if (kind === 'round') { b.mesh = rollBale(); b.mesh.root.scale.setScalar(BALE.round.size); scene.add(b.mesh.root); } else { b.i = flat++; squares.count = flat; } bales.push(b); draw(b); return b;
        },
        worth: test => bales.reduce((n, b) => n + (test(b) ? BALE[b.kind].worth : 0), 0), get loaded() { return bales.worth(b => b.on); }, get free() { return bales.filter(free); }, get held() { return bales.filter(b => b.held); },
        near: (x, z, r) => bales.filter(b => free(b) && Math.hypot(b.x - x, b.z - z) < r + (b.kind === 'round' ? 10 : 4)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)),
        /** What fits into a grab or on a fork: one round bale, or three square ones. */
        fits(list) { const held = bales.held, first = held[0] ?? list[0]; return !first ? [] : first.kind === 'round' ? held.length ? [] : [first] : list.filter(b => b.kind !== 'round').slice(0, FORK.most - held.length); },
        take(list) { let n = 0; for (const b of bales.fits(list)) { b.held = true; b.v = 0; b.y = F + height(b.x, b.z) + BALE[b.kind].half; n++; } if (n) _playFarm('grab'); return n; },
        let(x, z) {
            const held = bales.held, on = site.wagon.over(x, z, 13); if (!held.length) return null; held.forEach((b, i) => { b.held = false; if (on) b.on = { x: 0, y: 0, z: 0 }; else { b.x = x + (held.length > 1 ? Math.cos(b.yaw) * (i - (held.length - 1) / 2) * 27 : 0); b.z = z - (held.length > 1 ? Math.sin(b.yaw) * (i - (held.length - 1) / 2) * 27 : 0); b.up = Math.max(0, b.y - F - height(b.x, b.z) - BALE[b.kind].half); b.fall = 0; } });
            if (on) { pile(); _playFarm('bale'); _playCollectGreen(); puff(site.wagon.x, F + height(site.wagon.x, site.wagon.z) + site.top, site.wagon.z, 6, 22, CHAFF); } return on ? 'wagon' : 'ground';
        },
        step(dt) {
            const t = machine(), solids = solidWorld()?.solids; falls -= dt;
            bales.forEach(b => {
                if (b.on) { if (site.wagon.moves || !b.drawn) draw(b); b.drawn = !site.wagon.moves; return; } if (b.held) { draw(b); return; } let moved = false;
                if (b.up > 0) { b.fall += 0.16 * dt; b.up -= b.fall * dt; moved = true; if (b.up <= 0) { b.up = 0; _playFarm('bale'); puff(b.x, F + height(b.x, b.z), b.z, 4, 18, CHAFF); } }
                // Under the wheels it gives way
                const dx = b.x - t.x, dz = b.z - t.z, d = Math.hypot(dx, dz) || 1, wide = (b.kind === 'round' ? 14 : 9) + 22; if (!site.reaches(b) && d < wide + 14) { const s = Math.sin(t.heading), c = Math.cos(t.heading), ahead = dx * s + dz * c, out = dx * c - dz * s; if (Math.abs(ahead) < 34 && Math.abs(out) < wide) { const push = Math.min(3, wide - Math.abs(out)) * (Math.sign(out) || 1); b.x += c * push * 0.6 * dt; b.z -= s * push * 0.6 * dt; moved = true; } }
                if (b.kind === 'round' && b.up <= 0) {
                    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), down = (height(b.x - s * 8, b.z - c * 8) - height(b.x + s * 8, b.z + c * 8)) / 16; if (Math.abs(b.v) > 0.03 || Math.abs(down) > 0.075) { b.v += down * 0.06 * dt; b.v *= Math.pow(0.988, dt); b.v = Math.max(-2.6, Math.min(2.6, b.v)); } if (Math.abs(b.v) < 0.03 && Math.abs(down) < 0.075) b.v = 0;
                    if (b.v) {
                        const x = b.x + s * b.v * dt, z = b.z + c * b.v * dt, stop = KURGANS.some(k => Math.hypot(k.x - x, k.z - z) < k.r + 18) || site.wagon.blocks.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 16) || Math.hypot(t.x - x, t.z - z) < 38 && Math.hypot(t.x - x, t.z - z) < d || Math.abs(x) > LAND.x - 24 || Math.abs(z) > LAND.z - 24 || solids?.hit(x, F + height(x, z) + 20, z, 16, 0);
                        if (stop) { if (Math.abs(b.v) > 0.5 && falls <= 0) { falls = 12; _playFarm('bale'); puff(b.x, F + height(b.x, b.z) + 10, b.z, 6, 26, CHAFF); } b.v *= -0.2; } else { b.x = x; b.z = z; b.rolled += b.v / BALE.round.half * dt; b.went += Math.abs(b.v) * dt; moved = true; }
                    }
                }
                if (moved) draw(b);
            });
        },
    }));
}

// --- What is hitched to the tractor ------------------------------------------------------------------------------------------------------
function createPress(site) {
    const m = M.press(), at = { x: 0, z: 0, h: 0 }; m.root.scale.setScalar(PRESS.size); let still = 0, thump = 0, open = 0, rest = 0, reel = 0;
    const me = {
        at, chamber: 0, made: 0, get round() { return farm.tool; }, get full() { return farm.tool && me.chamber >= PRESS.round; }, get tied() { return clamp01(still / PRESS.tie); },
        on() { scene.add(m.root); const { x, z, heading: h } = farm.t, l = PRESS.bar - PRESS.hitch; at.h = h; at.x = x - Math.sin(h) * l; at.z = z - Math.cos(h) * l; }, off() { scene.remove(m.root); },
        drop(kind) { const s = Math.sin(at.h), c = Math.cos(at.h), back = kind === 'round' ? 42 : 34; me.made++; open = 40; site.bales.add(kind, at.x - s * back, at.z - c * back, at.h, kind === 'round' ? -0.35 : 0, kind === 'round' ? 6 : 9); _playFarm(kind === 'round' ? 'bale' : 'knot'); },
        step(dt) {
            const { t } = farm, h = farm.spot(PRESS.hitch, _w), dx = h.x - at.x, dz = h.z - at.z; at.h = t.heading + Math.max(-1.25, Math.min(1.25, wrap(Math.atan2(dx, dz) - t.heading))); at.x = h.x - Math.sin(at.h) * PRESS.bar; at.z = h.z - Math.cos(at.h) * PRESS.bar;
            const s = Math.sin(at.h), c = Math.cos(at.h); let fresh = 0; rest -= dt; open -= dt; if (!me.full) fresh = site.straw.gather(at.x + s * PRESS.at, at.z + c * PRESS.at, at.h); me.chamber += fresh;
            if (me.full) { still = Math.abs(t.v) < 0.16 ? still + dt : 0; if (still >= PRESS.tie) { still = 0; me.chamber -= PRESS.round; me.drop('round'); } } else { still = 0; if (!me.round && me.chamber >= PRESS.square && rest <= 0) { rest = 14; me.chamber -= PRESS.square; me.drop('square'); } }
            const busy = fresh || Math.abs(t.v) > 0.3; reel += (busy ? 0.2 : 0.05) * dt; if ((thump -= dt) <= 0) { thump = 22; if (busy && !me.full) _playFarm('press'); }
            const y = F + height(at.x, at.z); m.root.position.set(at.x, y, at.z); settle(at.x, at.z, at.h, m.root.quaternion); m.reel.rotation.x = -reel; m.door.rotation.x = near(m.door.rotation.x, open > 0 ? -1.3 : 0, 0.09 * dt); for (const w of m.wheels) w.rotation.x += t.v / (12 * PRESS.size) * dt;
            const lit = me.full ? (Math.sin(performance.now() / 90) > 0 ? 1 : 0.2) : 0.12 + 0.3 * me.chamber / (me.round ? PRESS.round : PRESS.square); m.lamp.material.emissive.setRGB(me.full ? lit : 0, me.full ? lit * 0.25 : lit, 0);
            if (fresh) for (let i = 0; i < 2; i++) emit(SPARK, at.x + s * 20 + rnd(-14, 14), y + 8, at.z + c * 20 + rnd(-14, 14), { vx: rnd(-20, 20), vy: rnd(10, 40), vz: rnd(-20, 20), g: 80, drag: 1, life: 0.7, s0: 2, color: CHAFF });
        },
    };
    return me;
}
function createFork(site) {
    const m = M.fork(), frame = new THREE.Group(); frame.add(m.root); m.root.scale.setScalar(M.SIZE); let k = 0;
    const me = {
        at: out => farm.spot(FORK.at, out), on() { scene.add(frame); }, off() { scene.remove(frame); },
        under(b) { const p = me.at(_w), s = Math.sin(farm.t.heading), c = Math.cos(farm.t.heading), dx = b.x - p.x, dz = b.z - p.z, more = b.kind === 'round' ? 6 : 0; return Math.abs(dx * c - dz * s) < FORK.half + more && Math.abs(dx * s + dz * c) < FORK.reach + more; },
        step(dt, plane) {
            k = near(k, farm.tool ? 1 : 0, 0.05 * dt); m.act(k); frame.position.copy(plane.position); frame.quaternion.copy(plane.quaternion); frame.translateY(-12);
            const held = site.bales.held, p = me.at(_v), y = p.y + 4 + 54 * (1 - k), c = Math.cos(farm.t.heading), s = Math.sin(farm.t.heading); held.forEach((b, i) => { const out = (i - (held.length - 1) / 2) * 19; b.x = p.x + c * out; b.z = p.z - s * out; b.y = y + BALE[b.kind].half; b.yaw = farm.t.heading + (b.kind === 'round' ? 0 : Math.PI / 2); });
        },
    };
    return me;
}

// --- The place ----------------------------------------------------------------------------------------------------------------------------
export function createSite() {
    const site = { crop: createCrop(), straw: createStraw(), wagon: createWagon(), now: 'combine', storm: 0, wet: 0, dark: 0, top: WAGON.floor, wisps: false, stands: {} }, rain = M.rainLines(); scene.add(rain.mesh);
    site.bales = createBales(site); site.press = createPress(site); site.fork = createFork(site); let t = 0, clap = 300, flash = 0, wet = 0, sprung = 0;
    // The machines that nobody sits in
    const loader = M.cyclops(), old = ciapek(), tines = M.fork(); old.root.add(tines.root); loader.pose({ reach: 74, y: 26, shut: 0.7 }); loader.house.rotation.y = Math.PI; const models = { cyclops: loader.root, tractor: old.root };
    for (const [id, m] of Object.entries(models)) { const [x, z, a] = PARKED[id]; m.scale.setScalar(M.SIZE); m.userData.noHit = true; site.stands[id] = { x, z, a, r: 34, there: false }; }
    /** Nothing on the ground gives way to the wheels while it lies where the fork or the grab is to take it. */
    site.reaches = b => site.now === 'forks' && farm.tool && site.fork.under(b);
    Object.assign(site, {
        stand(id, on) { const o = site.stands[id], m = models[id]; o.there = on; if (on) { scene.add(m); m.position.set(o.x, F + height(o.x, o.z), o.z); settle(o.x, o.z, o.a, m.quaternion); } else scene.remove(m); },
        blocks: () => [...KURGANS, ...site.wagon.blocks, ...Object.values(site.stands).filter(o => o.there)],
        /** Everything before stage n as it has to be, if somebody has skipped it. */
        sprung(n) {
            for (; sprung < n; sprung++) {
                if (sprung === 0) { if (site.straw.pieces.length < 120) for (const o of rows(site.crop.grid)) site.straw.lay(o.x, o.z, o.a); site.crop.rest(); }
                if (sprung === 1) { const lines = rows(site.crop.grid); site.straw.clear(); for (let i = 4; i < lines.length && site.bales.worth(() => true) < 26; i += 9) site.bales.add('square', lines[i].x, lines[i].z + rnd(-6, 6), lines[i].a + rnd(-0.2, 0.2)); }
            }
        },
        step(dt) {
            t += dt; sway.value = t * (0.03 + 0.05 * site.dark); const player = site.now === 'cyclops' ? arm.t : farm.t; site.wagon.step(dt, player); site.bales.step(dt);
            const was = site.dark; site.dark = near(site.dark, site.storm, 0.0009 * dt); flash -= dt; if (site.dark > 0.3 && (clap -= dt) <= 0) { clap = rnd(420, 900); playThunder(0.25 + 0.5 * site.dark); flash = 8; }
            if (site.dark !== was || flash > -dt) dimSky(Math.max(0, site.dark * 0.8 - (flash > 0 ? 0.4 : 0)));
            wet = near(wet, site.wet, 0.008 * dt); rainFalls(wet); rain.step(dt, camera, wet);
            if (site.wisps) for (const k of KURGANS) if (Math.random() < 0.3 * dt) { const a = rnd(0, TAU), q = rnd(0, k.r * 0.6), x = k.x + Math.sin(a) * q, z = k.z + Math.cos(a) * q; emit(GLOW, x, F + height(x, z) + 4, z, { vy: rnd(8, 20), life: rnd(0.8, 1.6), s0: 6, s1: 2, color: WISP, a: 0.85, glow: 1 }); }
        },
        cheer(x, z) { sparkle(_v.set(x, F + hillAt(x, z) + 60, z), GOLD, 18); },
    });
    return site;
}

