/**
 * What happens at the church fair, apart from the order it happens in (fair.js) and its boss (fairWheel.js).
 *
 *   createFair(scene)     → fair, the state that lasts from the first stage to the last
 *     fair.step(dt, s)    the merry-go-round, the lamps, the wheel while it only turns by itself, the roosters who have taken a seat in it
 *     fair.power          0 … 3 fuses: how fast the merry-go-round turns and how many of the lamps are lit
 *     fair.wake(n)        n more of the four rooster whistles take off · fair.flock: those still about · fair.board(): they fly to the wheel's
 *                         gold gondolas and ride there. Who is not shot down in the first stages shoots from up there later on
 *     fair.wheel          the model and where it stands: { …wheel(), turn, rate, seat(i): a gondola's place }
 *     fair.pop(dt)        the popcorn kettle: it opens, and shoots corn · fair.soak(): wet, it is quiet for a while
 *   spawnBalloons(fair), spawnDucks(fair), spawnFire(fair), spawnFloss(fair)   what the stages of those names consist of
 *   tether(at, r)         the hook held fast by something that does not come: → { held, take(), pull: did the machine pull in this step?, step(dt), free() }
 * Every height is measured from the grass.
 */
import { _playCollectGreen, _playKeyClick, playNote, playRebirth, playUi, playWaterJet } from '../../audio.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { damagePlayer } from '../../combat/collision.js';
import { bulletSpeed, groundLevel } from '../../config.js';
import { camera } from '../../core/scene.js';
import { FIRE, GLOW, PUFF, emit, sparkle } from '../../effects/particles.js';
import { airUnits } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { heli, rope, setTool, stow } from '../../player/vehicles/heli.js';
import { HARD } from '../../sim/solids.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { flexTube } from '../hose.js';
import { banner } from '../hud.js';
import { movables } from '../movables.js';
import { aimPoint, headingToPlayer, makeUnit, ownShot, sees, shoot, turnTo } from '../toys.js';
import { trigger } from '../triggers.js';
import { hook as grab } from './christmasModels.js';
import { flat, load } from './christmasPlay.js';
import * as M from './fairModels.js';
import { BALLOONS, CANDY, DUCKS, FUSES, HOLDS, MERRY, POLES, ROOSTS, SHOP_Y, STALLS, TRUCK, WHEEL } from './fairMap.js';
import { TAU, V, burst, clamp01, near, rnd } from './spaceKit.js';

const F = groundLevel, GOLD = [1, 0.84, 0.4], WATER = [0.62, 0.84, 1], STEAM = [0.92, 0.93, 0.95], PINK = [0.96, 0.6, 0.78], CLAY = [0.8, 0.5, 0.3], SMOKE = [0.22, 0.2, 0.2];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _d = new THREE.Vector3();
ownShot('note', { r: 5, make: M.note }); ownShot('bagel', { r: 8.5, make: M.bagel }); ownShot('corn', { r: 4.6, make: M.popcorn });
export { GOLD as SHINE, PINK, CLAY };

const SPEED = [0, 0.005, 0.011, 0.02], TOOT = 46; // of the merry-go-round, radians a frame · frames a rooster takes to draw breath
export function createFair(scene) {
    const merry = M.merry(), wheel = M.wheel(), plug = M.plug(); merry.group.position.copy(V([MERRY.x, 0, MERRY.z])); wheel.group.position.copy(V([WHEEL.x, 0, WHEEL.z])); plug.position.copy(V(WHEEL.ring)); scene.add(merry.group, wheel.group, plug);
    // Strings of lamps from pole to pole: one more is lit with every fuse
    const chain = [...POLES.keys()].map(i => [i, (i + 1) % POLES.length]), strings = chain.map(([a, b], k) => { const [x0, z0] = POLES[a], [x1, z1] = POLES[b], n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 34); const o = M.bulbs(Array.from({ length: n - 1 }, (_, i) => { const u = (i + 1) / n; return [x0 + (x1 - x0) * u, F + 204 - 150 * u * (1 - u), z0 + (z1 - z0) * u, [0xffe08a, 0xff6a5a, 0x7ad0ff, 0x8aff9a][(i + k) % 4]]; }), 4.2); scene.add(o.mesh); return o; });
    const fuses = FUSES.map((at, i) => { const m = M.fuse(); m.rotation.y = i; scene.add(m); return load(m, V([at[0], at[1] + M.FUSE - 10, at[2]]), { tall: M.FUSE, heavy: 0.35, idle: true }); });
    const hook = grab(); let solids = null, t = 0, glow = 0, corn = 0, lid = 0, calm = 0, born = 0; const kettle = V([CANDY.kettle[0], CANDY.mouth, CANDY.kettle[2]]);
    const fair = {
        merry, wheel, plug, fuses, seated: [null, null, null], unplugged: null, power: 0, rate: 0, turn: 0, flock: [], riders: new Map(), hot: false,
        /** The middle of a socket on the merry-go-round's roof, now. */
        socket(i, out = new THREE.Vector3()) { const a = i / 3 * TAU + fair.turn; return out.set(MERRY.x + Math.sin(a) * MERRY.socket, F + MERRY.canopy[2] + 5, MERRY.z + Math.cos(a) * MERRY.socket); },
        /** Where gondola i hangs. */
        seat(i, out = new THREE.Vector3()) { const a = i / WHEEL.cars * TAU + wheel.turn; return out.set(WHEEL.x + Math.cos(a) * WHEEL.r, F + WHEEL.y + Math.sin(a) * WHEEL.r, WHEEL.z); },
        wake(n) { for (let k = 0; k < n && born < 4; k++) fair.flock.push(spawnRooster(fair, born++)); },
        board() { const free = WHEEL.gold.filter(i => !fair.riders.has(i) && !wheel.cars[i].off); for (const u of fair.flock) if (u.hp > 0 && u.ride === null && free.length) { u.ride = free.shift(); fair.riders.set(u.ride, u); } },
        /** The hook on the rope, or nothing. */
        gear(on) { setTool(on ? hook : null, 40); },
        loosen(c) { solids?.remove(c.solid); }, // (a gondola that has come off is no longer in the way)
        fliers: () => fair.flock.filter(u => u.hp > 0 && u.ride === null),
        soak() { if (calm <= 0) { burst(kettle, 14, { v: 26, up: 60, color: STEAM, a: 0.5, s0: 6, s1: 22 }); playUi('click'); } calm = 9; },
        get calm() { return calm > 0; }, get lid() { return lid; }, kettle,
        pop(dt, s) {
            calm -= s; corn -= s; const ready = calm <= 0 && corn < 0.7; lid = near(lid, ready ? 1 : 0, s * 2.4); if (lid > 0.3 && Math.random() < 0.3 * dt) emit(PUFF, kettle.x, kettle.y + 6, kettle.z, { vy: 40, life: 0.9, s0: 4, s1: 16, color: STEAM, a: 0.4 });
            if (corn > 0 || calm > 0) return; corn = 3.4; _from.copy(kettle).y += 12; if (!sees(_from, 430)) { corn = 0.9; return; }
            const at = aimPoint(_from, 0.72, 0.6); for (let i = -2; i <= 2; i++) shoot(_from, at, { speed: 0.72, damage: 4, spread: 0.05, turn: i * 0.12, toy: 'corn' }); burst(_from, 8, { v: 34, up: 40, g: 120, color: [1, 0.95, 0.8], s0: 3, s1: 2 }); _playKeyClick();
        },
        step(dt, s) {
            if (state._playerDown) stow(); if (!solids) { solids = movables(solidWorld()); for (const c of wheel.cars) c.solid = solids.add({ k: 'sph', id: `wheel.car${c.i}`, c: [0, 0, 0], r: 23, m: HARD }); }
            t += s; fair.rate = near(fair.rate, SPEED[fair.power], 0.00006 * dt); fair.turn += fair.rate * dt; merry.top.rotation.y = fair.turn;
            const out = Math.min(0.95, fair.rate * fair.rate * 2600); merry.seats.forEach((g, i) => { g.rotation.x = -out + 0.03 * Math.sin(t * 1.4 + i); });
            glow = near(glow, fair.power / 3, s * 0.5); merry.light(fair.rate ? glow * (0.8 + 0.2 * Math.sin(t * 5)) : 0); strings.forEach((o, i) => o.light(clamp01(glow * strings.length - i) * (0.9 + 0.1 * Math.sin(t * 3 + i))));
            // The seats fly wide: whoever comes between them is knocked aside
            const p = plane.position, seatY = F + MERRY.canopy[1] - MERRY.drop * Math.cos(out), seatR = MERRY.chain + MERRY.drop * Math.sin(out), d = Math.hypot(p.x - MERRY.x, p.z - MERRY.z); if (fair.rate > 0.004 && !state._playerDown && Math.abs(p.y - seatY - 5) < 20 && Math.abs(d - seatR) < 20 && (fair.knock ?? 0) < t) { fair.knock = t + 1; heli.vel.set((p.x - MERRY.x) / d * 1.3, 0.5, (p.z - MERRY.z) / d * 1.3); damagePlayer(8, _v.set(MERRY.x, p.y, MERRY.z)); }
            if (!fair.fight) { wheel.turn += (0.0008 + fair.power * 0.0005) * dt; wheel.light(glow * 0.4); wheel.jaw.position.y = -26; }
            for (const c of wheel.cars) if (!c.off) { fair.seat(c.i, c.group.position).sub(wheel.group.position); c.group.rotation.z = c.lean ?? 0.05 * Math.sin(t * 1.3 + c.i); fair.seat(c.i, _v); c.solid.c[0] = _v.x; c.solid.c[1] = _v.y - 30; c.solid.c[2] = _v.z; }
            wheel.spin.rotation.z = wheel.turn;
            for (const o of fair.fuses) if (o.idle && !o.placed) o.step(dt);
            fair.seated.forEach((o, i) => { if (o) { fair.socket(i, o.at).y += M.FUSE - 20; o.mesh.rotation.y = fair.turn; } });
            const u = fair.unplugged; if (u) { const floor = F + 40; u.v.y -= 0.05 * dt; plug.position.addScaledVector(u.v, dt); plug.rotation.z += 0.05 * dt; if (plug.position.y < floor) { plug.position.y = floor; plug.rotation.z = 0; fair.unplugged = null; } } // out it flies
        },
    };
    wheel.turn = Math.PI / 2; return fair;
}

// --- Rooster whistles -----------------------------------------------------------------------------------------------------------------
function spawnRooster(fair, i) {
    const group = new THREE.Group(), { body, wings } = M.rooster(i), home = V(ROOSTS[i]); group.add(body, ...wings); group.position.copy(V([STALLS[0].x, 180, STALLS[0].z])); shapeOf(group); let t = i * 50, wait = 170 + i * 40, breath = -1; const v = new THREE.Vector3();
    const u = makeUnit({ group, name: 'Rooster whistle', hp: 30, color: '#ff8a3a', labelY: 44, radius: 22, think(au, dt) {
        t += dt; const riding = u.ride !== null, flap = riding ? 0.1 : 1; wings.forEach((w, k) => { w.rotation.z = (0.15 + 0.6 * flap * Math.sin(t * 0.42)); });
        if (riding) { fair.seat(u.ride, _v); _v.y -= 14; _v.z += 40; const d = _v.distanceTo(group.position); if (d > 14) group.position.addScaledVector(_v.sub(group.position), Math.min(1, 1.9 * dt / d)); else group.position.copy(_v); if (d > 14) return; }
        else {
            _v.set(home.x + Math.sin(t * 0.008 + i * 2) * 130, home.y + Math.sin(t * 0.021) * 34, home.z + Math.cos(t * 0.008 + i * 2) * 130).sub(group.position); const d = _v.length(); v.lerp(_v.multiplyScalar(Math.min(0.75, d * 0.02) / Math.max(1, d)), Math.min(1, 0.05 * dt)); group.position.addScaledVector(v, dt);
            const S = solidWorld()?.solids, hit = {}; if (S?.hit(group.position.x, group.position.y, group.position.z, 20, 0, hit)) group.position.addScaledVector(_w.set(hit.nx, hit.ny, hit.nz), hit.depth);
        }
        turnTo(group, headingToPlayer(group), 0.06 * dt);
        if (riding && !fair.fight) return;
        if (breath >= 0) { // he leans back, swells, and toots
            breath += dt; const k = Math.min(1, breath / TOOT); group.rotation.x = -0.45 * Math.sin(k * Math.PI * 0.5); body.scale.setScalar(1 + 0.22 * k); if (breath < TOOT) return;
            breath = -1; group.rotation.x = 0.2; body.scale.setScalar(1); _from.set(...M.BEAK).applyQuaternion(group.quaternion).add(group.position); shoot(_from, aimPoint(_from, 0.78), { speed: 0.78, damage: 7, spread: 0.05, toy: 'note' }); playNote(84 + i * 3, 0.5); emit(GLOW, _from.x, _from.y, _from.z, { life: 0.2, s0: 5, s1: 12, color: GOLD, glow: 1 }); wait = 190 + Math.random() * 90; return;
        }
        group.rotation.x = near(group.rotation.x, 0, 0.01 * dt); if ((wait -= dt) > 0) return; _from.copy(group.position); if (sees(_from, 440)) breath = 0; else wait = 30;
    } });
    u.ride = null; return u;
}
/** The roosters who are gone have to fall to pieces, too: once a step from the stages. */
export function shards(fair) { for (const u of fair.flock) if (u.hp <= 0 && !u.broken) { u.broken = true; if (u.ride !== null) fair.riders.delete(u.ride); burst(u.group.position, 22, { v: 100, up: 20, g: 130, s0: 4, s1: 2, color: CLAY, a: 1 }); } }

// --- Balloons -------------------------------------------------------------------------------------------------------------------------
const LIFT = 0.0085; // what one balloon adds to the machine's climb, per frame and frame
export function spawnBalloons() {
    let t = 0, tie = 0; const list = BALLOONS.map(([x, y, z, c], i) => { const mesh = M.balloon(c), home = V([x, y, z]); mesh.userData.noHit = true; mesh.position.copy(home); plane.parent.add(mesh); return { mesh, c, home, i, at: mesh.position, state: 'free', v: new THREE.Vector3() }; });
    const marks = STALLS.slice(0, 3).map((s, c) => ({ c, at: V([s.x, SHOP_Y + 34, s.z]) })), held = () => list.filter(o => o.state === 'held'), free = () => list.filter(o => o.state === 'free'), close = l => l.reduce((a, b) => (a && a.at.distanceTo(plane.position) <= b.at.distanceTo(plane.position) ? a : b), null);
    const rings = marks.map(m => { const r = new THREE.Mesh(new THREE.TorusGeometry(40, 2.4, 8, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: M.COLORS[m.c], transparent: true, opacity: 0.85 })); r.position.copy(m.at); r.userData.noHit = true; plane.parent.add(r); return r; });
    /** Tied to a corner of the stall, out of the way of who brings the next one; and none is drawn right before the camera. */
    const tiedAt = o => { const q = STALLS[o.c], side = (list.some(b => b.c === o.c && b.i < o.i) ? 1 : -1) * (q.w / 2 + 14); return _v.set(q.x + Math.cos(q.ry) * side, F + SHOP_Y + 34 + 3 * Math.sin(t + o.i), q.z - Math.sin(q.ry) * side); }, show = o => { o.mesh.visible = camera.position.distanceTo(_w.copy(o.at).setY(o.at.y + 26)) > 46; };
    return {
        list, held, tied: () => list.filter(o => o.state === 'tied').length, marks, onTie: null,
        next: () => (held().length < HOLDS ? close(free()) : null), shop: () => close(marks.filter(m => held().some(o => o.c === m.c))),
        step(dt, s) {
            t += s; tie -= s; const p = plane.position, h = held(), sn = Math.sin(heli.heading), cs = Math.cos(heli.heading);
            if (state._playerDown) for (const o of h) { o.state = 'free'; o.at.copy(o.home); }
            if (h.length && !state._playerDown && !heli.landed) heli.vel.y += LIFT * h.length * dt; // (they want up, and the machine with them)
            for (const o of list) {
                if (o.state === 'free') { o.at.set(o.home.x + Math.sin(t * 0.7 + o.i) * 14, o.home.y + Math.sin(t * 1.1 + o.i * 2) * 8, o.home.z + Math.cos(t * 0.6 + o.i) * 14); if (h.length < HOLDS && !state._playerDown && Math.hypot(p.x - o.at.x, p.z - o.at.z) < 30 && p.y > o.at.y - 74 && p.y < o.at.y + 54) { o.state = 'held'; h.push(o); _playCollectGreen(); sparkle(o.at, GOLD, 12); if (h.length === HOLDS) banner('Three balloons', 'You cannot hold more. Fly down to the stalls and take each to its colour.'); } }
                else if (o.state === 'held') { const k = h.indexOf(o); _v.set(p.x - sn * 4 * k + cs * (k - 1) * 20, p.y + 44 + 5 * k, p.z - cs * 4 * k - sn * (k - 1) * 20); o.at.lerp(_v, Math.min(1, 0.16 * dt)); }
                else { o.at.lerp(tiedAt(o), Math.min(1, 0.07 * dt)); }
                show(o); o.mesh.rotation.z = 0.12 * Math.sin(t * 1.7 + o.i); o.mesh.rotation.x = o.state === 'held' ? -0.5 * clamp01(heli.vel.length()) * cs : 0;
            }
            rings.forEach((r, c) => { r.visible = list.some(o => o.c === c && o.state !== 'tied'); r.scale.setScalar(h.some(o => o.c === c) ? 1.1 + 0.1 * Math.sin(t * 7) : 0.8); });
            if (tie > 0 || state._playerDown) return; const m = marks.find(q => flat(p, q.at) < 46 && Math.abs(p.y - q.at.y) < 42 && h.some(o => o.c === q.c)); if (!m) return;
            const o = h.find(q => q.c === m.c); o.state = 'tied'; tie = 0.4; playRebirth(); sparkle(m.at, GOLD, 22); this.onTie?.(o);
        },
        end() { for (const r of rings) { plane.parent.remove(r); r.geometry.dispose(); r.material.dispose(); } for (const o of list) o.state = 'tied'; }, linger(dt, s) { t += s; for (const o of list) { o.at.lerp(tiedAt(o), Math.min(1, 0.07 * dt)); show(o); o.mesh.rotation.set(0, 0, 0.1 * Math.sin(t + o.i)); } },
    };
}

// --- The shooting gallery ---------------------------------------------------------------------------------------------------------------
/** Rounds of [row, how many, speed]; the last is the golden duck, along the top and back. */
export const ROUNDS = [[[0, 4, 0.32]], [[0, 3, 0.45], [1, 3, -0.45]], [[2, 1, 0.9, true]]];
const LAP = DUCKS.half * 2.7; // along the window, and back behind the scenes
export function spawnDucks() {
    let round = -1, pause = 0.6, t = 0; const all = [], up = () => all.filter(o => !o.down);
    const send = () => { round++; for (const [row, n, speed, gold] of ROUNDS[round]) for (let k = 0; k < n; k++) { const group = new THREE.Group(), mesh = M.duck(gold); if (speed < 0) mesh.rotation.y = Math.PI; group.add(mesh); const o = { group, row, speed, gold, s: k / n * LAP, down: false, tip: 0, shot: false, mark: new THREE.Vector3() }; group.userData.duck = true; group.position.set(DUCKS.x, F + DUCKS.rows[row], DUCKS.z - 6 + row * 14); o.unit = makeUnit({ group, name: gold ? 'Golden duck' : 'Tin duck', hp: gold ? 60 : 10, color: '#ffd23a', radius: 20, think() {}, resist: gold ? null : () => { o.shot = true; return 0; } }); all.push(o); } if (round) banner(round === 1 ? 'Both ways now' : 'The golden duck!', round === 1 ? 'The owner turns the crank faster' : 'It is quick, and it takes more than one shot'); };
    const drop = o => { o.down = true; o.unit.hp = 0; const i = airUnits.indexOf(o.unit); if (i >= 0) airUnits.splice(i, 1); playNote(o.gold ? 96 : 79 + o.row * 5, 0.8); sparkle(o.group.position, GOLD, o.gold ? 30 : 10); };
    return {
        all, up, total: ROUNDS.flat().reduce((n, r) => n + r[1], 0), done: () => round === ROUNDS.length - 1 && !up().length, get round() { return round; },
        step(dt, s) {
            t += s; for (const o of all) {
                if (!o.down && (o.shot || o.unit.hp <= 0)) drop(o); if (o.down) { o.tip = Math.min(1, o.tip + 0.05 * dt); o.group.rotation.x = 1.5 * o.tip; o.group.visible = o.tip < 1; continue; }
                o.s += Math.abs(o.speed) * dt; const u = o.s % LAP, x = o.gold ? DUCKS.half * Math.sin(o.s / DUCKS.half) : u < 2 * DUCKS.half ? u - DUCKS.half : null, side = Math.sign(o.speed);
                o.group.visible = x !== null; o.unit.isHostile = x !== null; if (x !== null) o.group.position.x = DUCKS.x + x * side; o.group.position.y = F + DUCKS.rows[o.row] + Math.abs(Math.sin(t * 5 + o.s * 0.05)) * 3; if (x === null) o.group.position.x = DUCKS.x + side * DUCKS.half; if (o.gold) o.group.rotation.y = Math.cos(o.s / DUCKS.half) < 0 ? Math.PI : 0; else if (x !== null) o.group.rotation.z = Math.abs(x) > DUCKS.half - 16 ? 0.4 * Math.sign(-x) * side : 0;
            }
            // The gun looks a little ahead of whoever moves; the roosters are still in its list
            heli.marks = [...airUnits.filter(u => u.hp > 0 && u.isHostile && !u.group.userData.duck).map(u => u.group.position), ...up().filter(o => o.group.visible).map(o => { const g = o.group.position, far = g.distanceTo(plane.position) / bulletSpeed; return o.mark.copy(g).setX(o.gold ? DUCKS.x + DUCKS.half * Math.sin((o.s + o.speed * far) / DUCKS.half) : g.x + o.speed * far).setY(g.y + 10); })];
            if (!up().length && round < ROUNDS.length - 1 && (pause -= s) <= 0) { pause = 0.9; send(); }
        },
        end() { heli.marks = null; for (const o of all) { if (!o.down) drop(o); plane.parent.remove(o.group); } },
    };
}

// --- The fire ---------------------------------------------------------------------------------------------------------------------------
const JET = 4.4, FALL = 0.034, NODES = 26; // the water's speed and its pull downwards, per frame
export function spawnFire(fair) {
    const [rx, ry, rz] = TRUCK.reel, reel = V(TRUCK.reel), end = reel.clone(), points = Array.from({ length: NODES }, () => reel.clone()), line = flexTube(points, i => Math.min(2, 0.5 + 0.007 * points[i].distanceTo(end)), new THREE.MeshStandardMaterial({ color: 0xc9b98a, roughness: 0.9 })), nozzle = M.nozzle(); line.mesh.castShadow = true; nozzle.userData.noHit = true; nozzle.scale.setScalar(1.6); plane.parent.add(line.mesh, nozzle);
    const flames = CANDY.flames.map((at, i) => ({ at: V(at), k: i < 5 ? 0.9 : 0, wet: 0, mark: new THREE.Vector3() })); let held = false, spread = 9, sound = 0, hurt = 0, hiss = 0, fanned = false, on = 0; const muzzle = new THREE.Vector3(), way = new THREE.Vector3(), q = new THREE.Vector3();
    const lit = () => flames.filter(f => f.k > 0), take = trigger({ at: reel, r: 40, label: 'hose', onSet() { held = true; heli.trigger = spray; setTool(null); banner('Water on!', 'Hold [fire] to pour water. Stay a little way off, for your rotor fans the flames.'); } }); take.arm();
    /** One step of the jet: along its way, whatever burns goes out bit by bit. */
    function spray() {
        on = 5; heli.muzzleOf(muzzle, way); const dt = 1; if ((sound -= dt) <= 0) { sound = 55; playWaterJet(1.1, 0.5); }
        for (let i = 0; i < 3; i++) emit(PUFF, muzzle.x, muzzle.y, muzzle.z, { vx: (way.x * JET + rnd(-0.1, 0.1)) * 60, vy: (way.y * JET + rnd(-0.1, 0.1)) * 60, vz: (way.z * JET + rnd(-0.1, 0.1)) * 60, g: FALL * 3600, life: 1.1, s0: 1.6, s1: 6, color: WATER, a: 0.75 });
        const S = solidWorld().solids; for (let u = 4; u < 90; u += 3) {
            q.copy(muzzle).addScaledVector(way, JET * u); q.y -= FALL * u * u / 2; if (flat(q, fair.kettle) < 34 && Math.abs(q.y - fair.kettle.y) < 26) { fair.soak(); return true; }
            const f = flames.find(o => o.k > 0 && o.at.distanceTo(q) < 27); if (f) { f.k -= 0.014 * dt; f.wet = 10; if (Math.random() < 0.4) emit(PUFF, f.at.x, f.at.y + 8, f.at.z, { vx: rnd(-14, 14), vy: rnd(30, 60), vz: rnd(-14, 14), life: 1.2, s0: 6, s1: 20, color: STEAM, a: 0.5 }); if (f.k <= 0) { f.k = 0; _playCollectGreen(); sparkle(f.at, WATER, 12); } return true; }
            if (q.y < F || S.hit(q.x, q.y, q.z, 1, 0)) { emit(PUFF, q.x, q.y + 2, q.z, { vx: rnd(-20, 20), vy: rnd(10, 36), vz: rnd(-20, 20), g: 90, life: 0.5, s0: 2, s1: 5, color: WATER, a: 0.6 }); break; }
        }
        return true;
    }
    const drop = () => { held = false; heli.trigger = heli.marks = null; take.arm(); };
    return {
        flames, lit, take, spray, get held() { return held; }, get fanned() { return fanned; }, get jet() { return on > 0; },
        next: () => lit().reduce((a, b) => (a && a.at.distanceTo(plane.position) <= b.at.distanceTo(plane.position) ? a : b), null),
        step(dt, s) {
            on -= dt; fanned = false; hurt -= s; if (held && state._playerDown) drop(); take.step(dt); const p = plane.position;
            if (held) { // no farther than the hose is long
                end.set(p.x, p.y - 7, p.z); _d.subVectors(p, reel); const d = _d.length(); if (d > TRUCK.reach) { _d.divideScalar(d); p.addScaledVector(_d, TRUCK.reach - d); const o = heli.vel.dot(_d); if (o > 0) heli.vel.addScaledVector(_d, -o); }
                heli.marks = lit().map(f => { const far = f.at.distanceTo(p); return f.mark.copy(f.at).setY(f.at.y + FALL * (far / JET) ** 2 / 2); });
            } else end.lerp(_v.copy(reel), Math.min(1, 0.12 * dt));
            const sag = 20 + 130 * clamp01(1 - end.distanceTo(reel) / TRUCK.reach); points.forEach((o, i) => { const u = i / (NODES - 1), S = solidWorld().solids; o.lerpVectors(reel, end, u).y -= sag * 4 * u * (1 - u); o.y = Math.max(o.y, S.floorAt(o.x, o.z, o.y + 60) + 2.4); }); line.draw();
            nozzle.position.copy(end); nozzle.rotation.set(-0.6, Math.PI, 0); nozzle.visible = !held; // (held, it is the machine's own chin)
            for (const f of flames) { f.wet -= s; if (!f.k) continue; const w = heli.wash(f.at); if (w > 0.4) { fanned = true; f.k = Math.min(1.5, f.k + s * w * 0.7); } else if (f.wet < 9.5) f.k = Math.min(1, f.k + s * 0.05); const a = f.at; if (Math.random() < 0.4 * dt * (0.5 + f.k)) emit(FIRE, a.x + rnd(-14, 14), a.y + rnd(0, 6), a.z + rnd(-14, 14), { vx: rnd(-6, 6), vy: rnd(40, 80) * (0.6 + 0.5 * f.k), vz: rnd(-6, 6), life: rnd(0.45, 0.8), s0: 17 * (0.6 + 0.5 * f.k), s1: 4, a: 0.95 }); if (Math.random() < 0.05 * dt) emit(PUFF, a.x, a.y + 50, a.z, { vy: 46, life: 2.2, s0: 10, s1: 36, color: SMOKE, a: 0.32 }); }
            if ((spread -= s) <= 0 && lit().length) { spread = 9; const f = flames.find(o => !o.k && o.wet <= 0); if (f) { f.k = 0.4; if ((hiss -= 1) < 0) { hiss = 2; banner('It is spreading!', 'Sugar burns well'); } } }
            if (hurt <= 0 && !state._playerDown && lit().some(f => flat(f.at, p) < 26 && p.y > f.at.y - 10 && p.y < f.at.y + 56 * f.k)) { hurt = 0.7; damagePlayer(7, p); }
        },
        end() { heli.trigger = heli.marks = null; take.dispose(); held = false; for (const f of flames) f.k = 0; plane.parent.remove(line.mesh); nozzle.visible = true; nozzle.position.set(rx, F + ry, rz); nozzle.rotation.set(-0.6, Math.PI, 0); },
    };
}

// --- Candy floss ------------------------------------------------------------------------------------------------------------------------
const TURNS = 1.6, PORTIONS = 3;
export function spawnFloss(fair) {
    const bowl = V([CANDY.cart[0], CANDY.bowl + 18, CANDY.cart[2]]), stands = CANDY.stands.map(([x, , z]) => V([x, CANDY.stand + 46, z])), ball = M.floss(), pole = M.stick(), tool = new THREE.Group(); ball.position.y = -34; tool.add(pole, ball); tool.traverse(o => { o.userData.noHit = true; }); setTool(tool, 40);
    let wound = 0, was = null, n = 0, t = 0, winding = false, blown = false; const mist = [];
    return {
        bowl, stands, get wound() { return wound / TURNS; }, get winding() { return winding; }, get blown() { return blown; }, full: () => wound >= TURNS, n: () => n, stand: () => stands[Math.min(n, PORTIONS - 1)], done: () => n >= PORTIONS,
        step(dt) {
            t += dt; const e = rope.end, d = flat(e, bowl), a = Math.atan2(e.x - bowl.x, e.z - bowl.z); winding = false; if (state._playerDown) { wound = Math.max(0, wound - 0.01 * dt); was = null; }
            blown = !state._playerDown && heli.wash(bowl) > 0.55; const ok = !state._playerDown && !blown && wound < TURNS && d < 92 && d > 14 && e.y - 34 < bowl.y + 60 && e.y > bowl.y - 40;
            if (ok && was !== null) { const by = Math.atan2(Math.sin(a - was), Math.cos(a - was)); wound = Math.min(TURNS, wound + Math.min(0.03 * dt, Math.abs(by)) / TAU); winding = Math.abs(by) > 0.004 * dt; if (wound >= TURNS) { _playCollectGreen(); sparkle(e, GOLD, 22); banner('A fine big one', 'Now lower it onto a stand by the tables.'); } } was = ok ? a : null;
            const k = Math.sqrt(wound / TURNS); ball.visible = k > 0.05; ball.scale.setScalar(3 + 17 * k); rope.heavy = 0.35 * k;
            for (let i = 0; i < 2; i++) if (Math.random() < 0.5 * dt) { const b = t * 0.3 + i * Math.PI, r = 16 + 24 * Math.random(); emit(PUFF, bowl.x + Math.sin(b) * r, bowl.y - 8, bowl.z + Math.cos(b) * r, { vx: Math.cos(b) * 60, vy: rnd(14, 34), vz: -Math.sin(b) * 60, life: 1.1, s0: 4, s1: 12, color: PINK, a: 0.4 }); }
            if (winding) { _v.set(e.x, e.y - 34, e.z); emit(PUFF, bowl.x, bowl.y, bowl.z, { vx: (_v.x - bowl.x) * 2.4, vy: (_v.y - bowl.y) * 2.4, vz: (_v.z - bowl.z) * 2.4, life: 0.42, s0: 3, s1: 7, color: PINK, a: 0.7 }); }
            if (wound < TURNS || n >= PORTIONS || state._playerDown) return; const s = stands[n]; if (flat(e, s) > 22 || Math.abs(e.y - s.y) > 24 || rope.vel.length() > 1) return;
            const done = new THREE.Group(), b = M.floss(); b.scale.setScalar(20); b.position.y = -34 + 24; const st = M.stick(); done.add(st, b); done.position.copy(s); plane.parent.add(done); mist.push(done); wound = 0; n++; playRebirth(); sparkle(s, PINK, 30);
        },
        end() { setTool(null); fair.sweet = true; },
    };
}

// --- The hook held fast ------------------------------------------------------------------------------------------------------------------
export function tether(r = 18) {
    const me = {
        held: false, pull: false,
        take(at) { if (me.held || state._playerDown || !rope.tool || rope.len < 12 || heli.carrying || rope.end.distanceTo(at) > r) return false; me.held = true; _playCollectGreen(); sparkle(at, GOLD, 12); return true; },
        free() { me.held = me.pull = false; },
        /** After the machine has moved: the hook stays where it is caught, and the machine gets no farther than the rope lets it. */
        step(at) {
            me.pull = false; if (!me.held) return; if (state._playerDown) { me.free(); return; }
            const p = plane.position; _d.set(p.x - at.x, p.y - 6 - at.y, p.z - at.z); const d = _d.length(); rope.end.copy(at); rope.vel.set(0, 0, 0); if (d <= rope.len) return;
            _d.divideScalar(d); me.pull = d > rope.len + 0.12; p.addScaledVector(_d, rope.len - d); const o = heli.vel.dot(_d); if (o > 0.4) heli.vel.addScaledVector(_d, 0.4 - o);
        },
    };
    return me;
}
