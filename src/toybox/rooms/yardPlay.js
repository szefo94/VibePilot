/**
 * What happens in the yard, apart from the order it happens in (yard.js) and the Sack (yardSack.js).
 *
 *   createSite()        → site
 *     cubes             those that are not on the truck: { kind, mode, x, y, z }; mode: 'fly' | 'lie' | 'loot' (a rat has it) | 'gone'.
 *                       Paper and metal can be picked up again; a brown one turns into mush, and no rat can resist that
 *     bins              the six, and what the caretaker puts out: { kind, lock, full, x, y, z }
 *     mushes            [{ x, z, left }]
 *     rats              six of them on the wall (makeRat); fatty, the seventh, sits on a bin
 *     crews             three skateboards with two rats each (makeCrew); mode: 'wait' | 'ride' | 'hold' | 'loot' | 'hole' | 'empty' | 'back' | 'out'
 *     keeper            the caretaker: when there is none left of a kind that is needed (site.needs → [kinds]) he puts out another bin
 *     sack              the model; who moves him is yardSack.js, from the first second on · block: where he stands in the way, or null
 *     catches(c)        the boss's word on a cube that comes down: true, and it is his · overs(x, z, kind) → the height at which he would have it
 *     lifts()           what else the arm may take: a list (yardSack.js: his little bags)
 *     add(kind, x, z)   a cube on the ground · spill(n): that many fall off the truck · has(kind)
 *     arm()             a stage begins: Stefa's strings are the site's again
 *     stolen, shots, onBin(bin), onBoard(crew)
 *     step(dt)          everything that moves by itself
 */
import { _playYard } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, SPARK, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { rig, stefaTruck } from '../../player/vehicles/bintruck.js';
import { CUBES, SHAKE, arc, pull, put, shake } from '../../sim/cubes.js';
import { banner } from '../hud.js';
import { stepLobs } from './lobs.js';
import { clamp01, near, rnd } from './spaceKit.js';
import { BALCONY, BEATER, BIN, BINS, BOX, CAR, CONTAINERS, DOOR, GRATE, HOLES, LAND, SANDPIT, SHED, SKIP, SPOT, TREE, WALL } from './yardMap.js';
import * as M from './yardModels.js';

const F = groundLevel, DUST = [0.72, 0.68, 0.62], GOLD = [1, 0.8, 0.35], STINK = [0.55, 0.68, 0.25];
/** A cube on the ground: when the arm may have it again. Mush: how long it stinks, from how far a rat smells it. */
export const CUBE = Object.freeze({ rests: 55, r: 13 }), MUSH = Object.freeze({ lasts: 560, smells: 165 });
/** The gang: when each crew sets off, how fast they ride and run, how hard each crew is to shake off (less: harder), how long they pull at a cube, how long a board lies there, how long they stay in the hole. */
export const GANG = Object.freeze({ off: [30, 1000, 1700], clings: [1, 0.8, 0.65], rides: 3.35, loots: 1.95, runs: 3, pulls: 140, lies: 400, hides: 170, near: 34 });
/** The caretaker: how long he thinks about it, how fast he walks. */
export const KEEPER = Object.freeze({ thinks: 110, pace: 1.9 });
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from, to, most) => from + Math.max(-most, Math.min(most, wrap(to - from))), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const puffs = (x, z, n, v = 40, color = DUST) => { for (let i = 0; i < n; i++) emit(PUFF, x + rnd(-12, 12), F + 4, z + rnd(-12, 12), { vx: rnd(-v, v), vy: rnd(8, 30), vz: rnd(-v, v), life: rnd(0.5, 1), s0: 4, s1: 14, color, a: 0.5, drag: 1.4 }); };
export const sparks = (x, y, z, n) => { for (let i = 0; i < n; i++) emit(SPARK, x, F + y, z, { vx: rnd(-80, 80), vy: rnd(10, 90), vz: rnd(-80, 80), g: 120, life: rnd(0.3, 0.7), s0: 2.4, s1: 0.8, color: GOLD, a: 1 }); };
/** What nobody walks through: [x, z, r]. */
export const SOLID = [[SKIP.x - 38, SKIP.z, 56], [SKIP.x + 38, SKIP.z, 56], ...CONTAINERS.map(o => [o.x, o.z, BOX.r]), [TREE.x, TREE.z, TREE.r], [BEATER.x - BEATER.w / 2, BEATER.z, 9], [BEATER.x + BEATER.w / 2, BEATER.z, 9], [CAR.x, CAR.z - 30, 38], [CAR.x, CAR.z + 30, 38], [SANDPIT.x, SANDPIT.z, SANDPIT.r], [SHED.x - 64, 478, 24], [SHED.x + 64, 478, 24], [SHED.x - 64, 514, 26], [SHED.x + 64, 514, 26]];
/** Pushes o out of all that, r wide, and a little to one side, so that nobody walks on the spot. */
export function clearOf(o, r, slip = 0.5) { for (const [x, z, q] of SOLID) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1, deep = q + r - d; if (deep > 0) { o.x += dx / d * deep + dz / d * deep * slip; o.z += dz / d * deep - dx / d * deep * slip; } } const e = r + 12; o.x = Math.max(e - LAND.x, Math.min(LAND.x - e, o.x)); o.z = Math.max(e - LAND.z, Math.min(LAND.z - e, o.z)); }

function makeBin(site, { kind, x, z, lock = null }) {
    const m = M.bin(kind); scene.add(m.root); let hop = null, lid = 0;
    const me = { kind, lock, full: true, x, z, y: 18, root: m.root, stops: true, extra: false,
        seat(y = 0) { m.root.position.set(me.x, F + y, me.z); m.root.rotation.set(0, Math.PI, 0); },
        held(gx, gy, gz, tilt) { m.root.position.set(gx, gy - 18, gz); m.root.rotation.set(0, rig.t.heading, tilt); lid = clamp01(Math.abs(tilt)); },
        tipped() { put(rig.rack, kind); me.full = false; _playYard('press'); addShake(0.05); site.onBin?.(me); }, put() { me.seat(); _playYard('bin'); lid = 0.35; },
        /** From the balcony. */
        falls() { hop = 0; _playYard('whistle'); }, get open() { return me.full && !me.lock && hop === null; }, remove() { scene.remove(m.root); },
        step(dt) {
            if (hop !== null) { hop += dt; const k = Math.min(1, hop / 46); m.root.position.set(BALCONY.x + (me.x - BALCONY.x) * k, F + BALCONY.y * (1 - k * k) + 40 * k * (1 - k), BALCONY.z - 8 + (me.z - BALCONY.z + 8) * k); m.root.rotation.x = Math.PI * 2 * k; if (k >= 1) { hop = null; me.lock = null; me.seat(); _playYard('crash'); addShake(0.25); puffs(me.x, me.z, 12, 70); banner('There it is!', 'Now it is a bin like any other'); } }
            m.lid.rotation.x = -(me.full ? 0.04 + 0.05 * Math.max(0, Math.sin(performance.now() / 300 + x)) : 0.25 + lid);
        } };
    if (lock === 'balcony') { m.root.position.set(BALCONY.x, F + BALCONY.y, BALCONY.z - 8); m.root.rotation.y = Math.PI; } else me.seat(); return me;
}

function makeRat(site, i, scale = 1) {
    const m = M.rat(i), home = i < 6 ? { x: WALL.x - 1, z: WALL.z + (i - 2.5) * 46 + (i % 2 ? -6 : 6), y: WALL.h } : { x: 520, z: 330, y: 0 }; m.root.scale.setScalar(scale); scene.add(m.root); let walk = 0, hop = null, t = i * 31, squeal = 0;
    const me = { i, m, x: home.x, y: home.y, z: home.z, yaw: -Math.PI / 2, mode: 'sit', home, runs: false,
        /** One step to there; is it there? */
        goes(x, z, v, dt, close = 8) { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz); if (hop) return false; me.y = near(me.y, 0, 3 * dt); if (d < close) return true; const k = Math.min(1, v * dt / d); me.x += dx * k; me.z += dz * k; if (Math.abs(me.x) < WALL.x - 20) clearOf(me, 9); me.yaw = turn(me.yaw, Math.atan2(dx, dz), 0.25 * dt); walk += 0.32 * v * dt; me.runs = true; return false; },
        jump(x, y, z, time = 26, then = null) { hop = { x: me.x, y: me.y, z: me.z, to: { x, y, z }, t: 0, time, then }; }, get hops() { return !!hop; },
        squeals() { if (squeal <= 0) { squeal = 40; _playYard('squeak'); } },
        /** Back to where it sits. */
        homeward(dt) { if (hop || me.y === home.y && me.x === home.x) return true; if (home.y && me.goes(home.x - 28, home.z, GANG.runs, dt, 10)) me.jump(home.x, home.y, home.z, 24); else if (!home.y && me.goes(home.x, home.z, GANG.runs, dt)) { me.x = home.x; me.y = 0; } return false; },
        step(dt) {
            t += dt; squeal -= dt; if (hop) { hop.t += dt; const k = Math.min(1, hop.t / hop.time); me.x = hop.x + (hop.to.x - hop.x) * k; me.z = hop.z + (hop.to.z - hop.z) * k; me.y = hop.y + (hop.to.y - hop.y) * k + 26 * 4 * k * (1 - k); if (k >= 1) { const { then } = hop; hop = null; then?.(); } }
            const s = me.runs ? Math.sin(walk) : 0, sits = me.mode === 'sit' && !me.runs, eats = me.mode === 'eat' && !me.runs; m.root.position.set(me.x, F + me.y + (me.runs ? Math.abs(s) * 1.6 : 0), me.z); m.root.rotation.y = me.yaw; m.body.rotation.x = sits ? -0.75 : eats ? 0.12 + 0.12 * Math.sin(t * 0.5) : 0.06 * s; m.body.position.y = sits ? 8 : 6; m.legs.forEach((g, k) => { g.rotation.x = sits ? (k < 2 ? 0.6 + 0.2 * Math.sin(t * 0.07 + k) : 0.8) : (k % 3 ? -1 : 1) * 0.9 * s; });
            m.head.rotation.set(sits ? 0.65 : 0, sits ? 0.5 * Math.sin(t * 0.021 + i) : 0, 0); m.tail.rotation.y = 0.6 * Math.sin(t * 0.08 + i); if (sits) me.yaw = turn(me.yaw, Math.atan2(rig.t.x - me.x, rig.t.z - me.z), 0.05 * dt); me.runs = false;
        } };
    return me;
}

/** Two rats and a skateboard. They want what is on the truck. */
function makeCrew(site, i) {
    const rats = [site.rats[i * 2], site.rats[i * 2 + 1]], board = M.board(i), home = { x: WALL.x - 42, z: WALL.z + (i - 1) * 92 }; scene.add(board); let yaw = 0, t = 0, clock = 0, spin = 0, vx = 0, vz = 0, tap = 0, tip = 0;
    const me = { i, rats, x: home.x, z: home.z, mode: 'wait', on: 2, grip: 1, pulls: 0, cube: null, awake: false, r: 12, y: 4, at: new THREE.Vector3(), keeps: false, stops: false,
        wakes() { if (!me.awake) { me.awake = true; clock = 0; } },
        held(gx, gy, gz, tilt) { board.position.set(gx, gy, gz); board.rotation.set(tilt, rig.t.heading, 1.2); },
        tipped() { if (!put(rig.rack, 'metal')) { site.spill(1); put(rig.rack, 'metal'); } me.mode = 'out'; board.visible = false; _playYard('crunch'); site.onBoard?.(me); },
        /** A sharp turn throws the rear one off first, the other one holds on. */
        sheds() { if (me.on === 1) { me.spills('turn'); return; } me.on = 1; me.grip = 1; me.pulls = 0; const o = rats[1]; o.mode = 'flee'; o.squeals(); _playYard('spill'); puffs(o.x, o.z, 5, 50); site.onShed?.(me); },
        /** Off the board with them: it stays behind. */
        spills(why) { if (me.cube) { site.falls(me.cube, me.x, me.z); me.cube = null; } const was = me.mode; me.mode = 'empty'; me.on = 2; clock = 0; spin = 0.3; vx = rig.t.vx * 0.5 + rnd(-1, 1); vz = rig.t.vz * 0.5 + rnd(-1, 1); for (const o of rats) if (o.mode === 'on') { o.mode = 'flee'; o.x = me.x + rnd(-8, 8); o.z = me.z + rnd(-8, 8); o.squeals(); } _playYard('spill'); puffs(me.x, me.z, 8, 60); site.onSpill?.(me, why, was); } };
    const goes = (x, z, v, dt, sharp = 0.09) => { yaw = turn(yaw, Math.atan2(x - me.x, z - me.z), sharp * dt); const off = Math.abs(wrap(Math.atan2(x - me.x, z - me.z) - yaw)), s = v * (off > 1 ? 0.55 : 1) * dt; me.x += Math.sin(yaw) * s; me.z += Math.cos(yaw) * s; clearOf(me, 13); if ((tap -= dt) <= 0) { tap = 24; if (far(me, rig.t) < 380) _playYard('roll'); } return Math.hypot(x - me.x, z - me.z); };
    const back = (n = 0) => { const { t } = rig, s = Math.sin(t.heading), c = Math.cos(t.heading), side = n * 17, lag = Math.max(-26, Math.min(26, t.rate * t.v * 150)); return { x: t.x - s * 58 + c * (side + lag), z: t.z - c * 58 - s * (side + lag) }; };
    const smell = () => site.mushes.find(o => o.left > 60 && far(o, me) < MUSH.smells);
    const seats = () => rats.forEach((o, k) => { if (o.hops || k >= me.on) return; const z = k ? -7 : 7; o.x = me.x + Math.sin(yaw) * z; o.z = me.z + Math.cos(yaw) * z; o.y = 6 + tip * (k ? 0 : 6); o.yaw = yaw; o.mode = 'on'; });
    me.step = dt => {
        t += dt; clock += dt; if (me.on === 1 && rats[1].mode === 'flee' && rats[1].homeward(dt)) rats[1].mode = 'sit'; if (me.mode === 'out') { for (const o of rats) if (o.mode === 'flee' && o.homeward(dt)) o.mode = 'sit'; return; }
        if (me.mode === 'wait') { if (me.awake && clock > (site.hurry && site.crews.find(o => o.mode === 'wait') === me ? 0 : GANG.off[i])) { me.mode = 'mount'; site.hurry = false; clock = 0; rats.forEach((o, k) => { o.mode = 'on'; o.jump(me.x, 6, me.z + (k ? -7 : 7), 26); }); _playYard('whistle'); } }
        else if (me.mode === 'mount') { if (clock > 30) me.mode = 'ride'; }
        else if (me.mode === 'ride') { const n = site.crews.some(o => o !== me && o.mode === 'hold' && !o.slot) ? 1 : 0, q = back(n), d = goes(q.x, q.z, GANG.rides, dt); seats(); if (smell()) me.spills('bio'); else if (d < 20) { me.mode = 'hold'; me.slot = n; me.grip = 1; me.pulls = 0; clock = 0; _playYard('grab'); rats[0].squeals(); site.onGrab?.(me); } }
        else if (me.mode === 'hold') {
            const q = back(me.slot); me.x = near(me.x, q.x, 5 * dt); me.z = near(me.z, q.z, 5 * dt); yaw = turn(yaw, rig.t.heading, 0.2 * dt); const hard = Math.abs(rig.t.rate * rig.t.v); me.grip = shake(me.grip, SHAKE.sharp + (hard - SHAKE.sharp) * (hard > SHAKE.sharp ? GANG.clings[i] : 1), dt); tip = near(tip, 1, 0.1 * dt); seats(); if (hard > SHAKE.sharp && Math.random() < 0.6 * dt) sparks(me.x, 3, me.z, 1);
            if (me.grip <= 0) me.sheds(); else if (smell()) me.spills('bio'); else if (far(me, q) > 40) me.mode = 'ride';
            else if (rig.rack.list.length && hard < 0.06) { if ((me.pulls += dt) > GANG.pulls) { const kind = pull(rig.rack); stefaTruck.recount(); me.cube = site.add(kind, me.x, me.z); me.cube.mode = 'loot'; me.mode = 'loot'; _playYard('steal'); rats[1].squeals(); site.onLoot?.(me); } }
        }
        else if (me.mode === 'loot') { const hole = HOLES.reduce((a, b) => (far(a, me) < far(b, me) ? a : b)), d = goes(hole.x, hole.z, GANG.loots, dt); tip = near(tip, 0, 0.1 * dt); seats(); const c = me.cube; c.x = me.x; c.z = me.z; c.y = 17; c.root.position.set(c.x, F + 19 + Math.sin(t * 0.4), c.z); c.root.rotation.set(0, yaw, 0.1 * Math.sin(t * 0.3)); if (far(me, rig.t) < 50 && clock > 40) me.spills('caught'); else if (smell()) me.spills('bio'); else if (d < 16) { c.mode = 'gone'; scene.remove(c.root); me.cube = null; me.mode = 'hole'; clock = 0; site.stolen++; _playYard('grab'); site.onStolen?.(me); } }
        else if (me.mode === 'hole') { for (const o of rats.slice(0, me.on)) o.m.root.visible = clock > GANG.hides; board.visible = clock > GANG.hides; if (clock > GANG.hides) me.mode = 'ride'; }
        else if (me.mode === 'empty') {
            const k = Math.pow(0.93, dt); vx *= k; vz *= k; spin *= k; me.x += vx * dt; me.z += vz * dt; yaw += spin * dt; clearOf(me, 14); tip = near(tip, 0, 0.1 * dt); const m = smell(); for (const o of rats) { if (m) { o.mode = 'eat'; o.goes(m.x + (o.i % 2 ? 16 : -16), m.z + 6, GANG.runs, dt, 6); } else { o.mode = 'flee'; o.homeward(dt); } }
            if (clock > GANG.lies && !m && !(rig.busy && far(me, rig.t) < 100)) me.mode = 'back';
        }
        else if (me.mode === 'back') { let n = 0; for (const o of rats) { o.mode = 'run'; if (o.goes(me.x, me.z, GANG.runs, dt, 14)) n++; } if (n === 2) me.mode = 'ride'; }
        me.y = 4; if (me.mode === 'hold') me.grip < 0.99 && Math.random() < 0.2 * dt && rats[0].squeals(); me.at.set(me.x, F + 40, me.z); if (me.mode === 'empty' && Math.random() < 0.1 * dt) emit(GLOW, me.x + rnd(-10, 10), F + 10, me.z + rnd(-10, 10), { vy: 26, life: 0.9, s0: 3, s1: 1, color: GOLD, a: 0.9 });
        if (!(rig.busy && me.taken)) { board.position.set(me.x, F, me.z); board.rotation.set(-0.22 * tip, yaw, 0); }
    };
    yaw = -Math.PI / 2; board.position.set(me.x, F, me.z); board.rotation.y = yaw; return me;
}

/** He sweeps before his door, and has an eye on what the truck still needs. */
function makeKeeper(site) {
    const m = M.caretaker(), door = { x: DOOR.x - 70, z: DOOR.z + 40 }; scene.add(m.root); let yaw = 0, walk = 0, t = 0, wait = 0, bin = null, to = null, old = null;
    const me = { x: door.x, z: door.z, mode: 'sweep', brought: 0, cheer: 0,
        step(dt) {
            t += dt; me.cheer = Math.max(0, me.cheer - dt); let s = 0; const goes = (x, z) => { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), k = Math.min(1, KEEPER.pace * dt / (d || 1)); me.x += dx * k; me.z += dz * k; if (d > 2) { yaw = turn(yaw, Math.atan2(dx, dz), 0.15 * dt); walk += 0.2 * KEEPER.pace * dt; s = Math.sin(walk); } return d < 5; };
            if (me.mode === 'sweep') { const lack = site.needs?.().find(k => !site.has(k)) ?? null; wait = lack ? wait + dt : 0; yaw = turn(yaw, 0.3 + 0.4 * Math.sin(t * 0.01), 0.05 * dt); if (lack && wait > KEEPER.thinks) { me.mode = 'fetch'; me.kind = lack; _playYard('door'); } }
            else if (me.mode === 'fetch') { if (goes(DOOR.x, DOOR.z + 16)) { m.root.visible = false; me.mode = 'inside'; wait = 40; } }
            else if (me.mode === 'inside') { if ((wait -= dt) <= 0) { m.root.visible = true; me.mode = 'bring'; to = [SPOT, { x: SPOT.x - 130, z: SPOT.z }, { x: SPOT.x + 130, z: SPOT.z }].find(o => far(o, rig.t) > 84 && !site.bins.some(b => b.full && far(b, o) < 40)) ?? SPOT; bin = makeBin(site, { kind: me.kind, ...to }); bin.extra = true; bin.lock = 'carried'; site.bins.push(bin); _playYard('door'); } }
            else if (me.mode === 'bring') { if (far(me, rig.t) < 62 && far(to, rig.t) < 70) to = { x: to.x > 0 && to.x < 400 ? to.x + 110 : SPOT.x, z: to.z }; const there = goes(to.x, to.z - 26); bin.x = me.x + Math.sin(yaw) * 24; bin.z = me.z + Math.cos(yaw) * 24; bin.seat(3 + Math.abs(s)); if (there) { bin.x = to.x; bin.z = to.z; bin.seat(); bin.lock = null; if (old && !old.full && old.x !== undefined) { old.remove(); site.bins.splice(site.bins.indexOf(old), 1); } old = bin; me.brought++; _playYard('bin'); me.cheer = 50; me.mode = 'home'; site.onBrought?.(bin); } }
            else if (me.mode === 'home') { if (goes(door.x, door.z)) { me.mode = 'sweep'; wait = 0; } }
            const carries = me.mode === 'bring'; m.root.position.set(me.x, F + (me.cheer ? Math.abs(Math.sin(t * 0.2)) * 7 : Math.abs(s) * 1.5), me.z); m.root.rotation.y = yaw; m.legs.forEach((g, k) => { g.rotation.x = (k ? -1 : 1) * 0.6 * s; }); m.broom.visible = !carries; const sweeps = me.mode === 'sweep' && !me.cheer;
            m.arms[0].rotation.x = carries ? -1.3 : me.cheer ? -2.7 + 0.3 * Math.sin(t * 0.3) : sweeps ? -0.7 : -0.6 * s; m.arms[1].rotation.x = carries ? -1.3 : sweeps ? -0.8 + 0.3 * Math.sin(t * 0.09) : 0.4 * s;
        } };
    return me;
}

/** The grate before the shed: a padlock that only metal impresses. */
function makeGrate(site) {
    const m = M.grate(); m.root.position.set(GRATE.x, F, GRATE.z); scene.add(m.root); let t = 0;
    const me = { broken: false, breaks() { me.broken = true; for (const b of site.bins) if (b.lock === 'grate') b.lock = null; _playYard('smash'); addShake(0.35); sparks(GRATE.x, 34, GRATE.z, 30); puffs(GRATE.x, GRATE.z, 8, 60); banner('The padlock is no more', 'Now drive to the bin behind it.'); }, step(dt) { if (me.broken && t < 1) { t = Math.min(1, t + 0.03 * dt); m.bars.rotation.x = 1.52 * t * t; m.bars.position.z = 22 * t; if (t >= 1) { _playYard('crash'); puffs(GRATE.x, GRATE.z + 40, 8); } } } };
    return me;
}

export function createSite() {
    const site = { cubes: [], bins: [], mushes: [], stolen: 0, shots: 0, block: null, catches: null, overs: null, lifts: null, needs: null, hurry: false, sack: M.sack(), onBin: null, onBoard: null, told: {} }; scene.add(site.sack.root);
    site.bins = BINS.map(o => makeBin(site, o)); site.rats = Array.from({ length: 6 }, (_, i) => makeRat(site, i)); site.crews = [0, 1, 2].map(i => makeCrew(site, i)); site.keeper = makeKeeper(site); site.grate = makeGrate(site);
    const fatty = site.fatty = makeRat(site, 6, 1.55), throne = site.bins.find(b => b.lock === 'rat'); Object.assign(fatty, { x: throne.x, y: 38, z: throne.z, meal: null });
    site.boxes = Object.fromEntries(CONTAINERS.map(({ kind, x, z }) => { const m = M.container(kind); m.root.position.set(x, F, z); m.root.rotation.y = Math.PI / 2; scene.add(m.root); return [kind, { ...m, x, z, kind, open: 0, wants: 0 }]; }));
    site.say = (key, ...line) => { if (!site.told[key]) { site.told[key] = true; banner(...line); } };
    site.add = (kind, x, z) => { const root = new THREE.Group(); root.add(M.cube(kind)); scene.add(root); const c = { kind, x, y: 0, z, mode: 'lie', root, t: 0, y0: 0, keeps: false, stops: false, r: CUBE.r, held(gx, gy, gz, tilt) { root.position.set(gx, gy - 7, gz); root.rotation.set(0, rig.t.heading, tilt); }, tipped() { put(rig.rack, kind); c.mode = 'gone'; scene.remove(root); _playYard('bin'); } }; site.cubes.push(c); root.position.set(x, F, z); return c; };
    const fly = (c, from, to, time, up = null) => { Object.assign(c, { mode: 'fly', t: 0, time, from: { ...from }, to: { ...to }, up }); };
    /** It comes down beside where it was. */
    site.falls = (c, x, z, r = 34) => { const a = rnd(0, 6.28), to = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, y: F }; clearOf(to, CUBE.r + 24, 0); fly(c, { x, y: F + 30, z }, to, 26, 26); c.dropped = true; };
    /** That many of the oldest fall off the truck. */
    site.spill = n => { let k = 0; for (; k < n && rig.rack.list.length; k++) { const c = site.add(pull(rig.rack), rig.t.x, rig.t.z); site.falls(c, rig.t.x, rig.t.z, 78); } stefaTruck.recount(); return k; };
    site.has = kind => rig.rack.list.includes(kind) || site.cubes.some(c => c.kind === kind && c.mode !== 'gone') || site.bins.some(b => b.kind === kind && b.full && (!b.lock || b.lock === 'carried'));
    const upstairs = (x, z) => Math.abs(x - BALCONY.x) < BALCONY.w / 2 + 4 && z > BALCONY.z - BALCONY.d / 2 - 4;
    function shot(kind, from, to) { const c = site.add(kind, from.x, from.z); site.shots++; c.aimed = true; fly(c, from, to, CUBES[kind].time * (0.55 + 0.45 * Math.min(1, Math.hypot(to.x - from.x, to.z - from.z) / CUBES[kind].far))); site.onShot?.(c); }
    function lands(c) {
        c.x = c.to.x; c.z = c.to.z; const high = c.to.y - F; if (c.aimed && site.catches?.(c)) return;
        if (high > 60 && upstairs(c.x, c.z)) { const b = site.bins.find(o => o.lock === 'balcony'); if (c.kind === 'paper' && b && Math.abs(c.x - BALCONY.x) < 46) { b.lock = 'falls'; b.falls(); } else _playYard('thud'); c.aimed = false; fly(c, { x: c.x, y: F + high, z: c.z }, { x: c.x + 46, y: F, z: BALCONY.z - 100 }, 40, 24); return; }
        for (const o of site.crews) if (c.aimed && ['ride', 'hold', 'loot'].includes(o.mode) && far(o, c) < GANG.near) { o.spills('hit'); break; }
        if (c.kind === 'bio') { c.mode = 'gone'; scene.remove(c.root); const root = M.mush(); root.rotation.y = rnd(0, 6); clearOf(c, 16, 0); root.position.set(c.x, F, c.z); scene.add(root); site.mushes.push({ x: c.x, z: c.z, left: MUSH.lasts, root }); _playYard('splat'); puffs(c.x, c.z, 10, 50, STINK); return; }
        c.mode = 'lie'; c.t = 0; c.y = 0; clearOf(c, CUBE.r + 5, 0); _playYard(c.kind === 'metal' ? 'clang' : 'thud'); puffs(c.x, c.z, c.kind === 'metal' ? 9 : 4); if (c.kind === 'metal') addShake(0.12);
    }
    site.arm = () => {
        rig.clear(); rig.onShoot = shot; rig.over = (x, z, kind) => site.overs?.(x, z, kind) ?? (upstairs(x, z) ? BALCONY.y + 2 : 0); site.onBin = site.onBoard = site.onSpill = site.onShed = site.onLoot = site.onStolen = site.onGrab = site.onBrought = site.lifts = site.needs = null;
        rig.find = () => {
            const room = rig.rack.list.length < rig.rack.max, lacks = site.needs?.() ?? [], urgent = o => lacks.includes(o.kind) && !rig.rack.list.includes(o.kind); for (const o of site.lifts?.() ?? []) if (rig.reaches(o, o.r)) return o;
            for (const o of site.crews) if (o.mode === 'empty' && rig.reaches(o, 8)) { o.taken = true; return o; }
            const b = site.bins.find(o => o.open && rig.reaches(o, BIN.r)); if (b) { if (room) return b; if (urgent(b)) { site.spill(1); return b; } /* (a full roof never stands in the way of the cube that is needed) */ site.say('full', 'Six cubes: the roof is full', 'Shoot one, then she can take another'); }
            const c = site.cubes.find(q => q.mode === 'lie' && q.t > CUBE.rests && rig.reaches(q, 6) && (room || urgent(q))) ?? null; if (c && !room) site.spill(1); return c;
        };
    };
    function fat(dt) { // he moves for one thing only
        if (fatty.mode === 'sit' && throne.lock === 'rat') { const m = site.mushes.find(o => far(o, throne) < 130); if (m) { fatty.meal = m; fatty.mode = 'eat'; throne.lock = null; fatty.jump(throne.x + 26, 0, throne.z + 20, 24); _playYard('squeak'); banner('He has smelled it', 'The bin is free'); } return; }
        if (fatty.meal) { fatty.goes(fatty.meal.x + 18, fatty.meal.z, 2.2, dt, 6); if (fatty.meal.left < 60) fatty.meal = null; } else if (fatty.mode === 'eat') { if (fatty.goes(fatty.home.x, fatty.home.z, 1.6, dt)) fatty.mode = 'sit'; }
    }
    site.step = dt => {
        rig.blocks.length = 0; for (const b of site.bins) if (b.lock !== 'balcony' && b.lock !== 'falls') rig.blocks.push({ x: b.x, z: b.z, r: BIN.r - 2 }); if (!site.grate.broken) for (const s of [-36, -12, 12, 36]) rig.blocks.push({ x: GRATE.x + s, z: GRATE.z, r: 12 }); if (site.block) rig.blocks.push(site.block); rig.blocks.push({ x: site.keeper.x, z: site.keeper.z, r: 8 });
        for (const c of site.cubes) { c.t += dt; if (c.mode === 'fly') {
            const k = Math.min(1, c.t / c.time); if (c.up === null) arc(c.kind, c.from, c.to, k, c); else { c.x = c.from.x + (c.to.x - c.from.x) * k; c.z = c.from.z + (c.to.z - c.from.z) * k; c.y = c.from.y + (c.to.y - c.from.y) * k + c.up * 4 * k * (1 - k); } c.root.position.set(c.x, c.y, c.z); c.root.rotation.x += 0.13 * dt; c.root.rotation.z += 0.07 * dt;
            if (!site.grate.broken && c.aimed && c.z > GRATE.z - 16 && Math.abs(c.x - GRATE.x) < GRATE.w / 2 && c.y < F + GRATE.h + 14) { if (c.kind === 'metal') site.grate.breaks(); else { _playYard('thud'); site.say('lock', 'It only rattles', 'Yellow cubes are the heavy ones'); } c.aimed = false; fly(c, { x: c.x, y: c.y, z: GRATE.z - 14 }, { x: c.x + rnd(-14, 14), y: F, z: GRATE.z - 74 }, 24, 14); if (c.kind === 'bio') { c.to.y = F; } }
            else if (k >= 1) lands(c); else if (c.kind === 'bio' && Math.random() < 0.4 * dt) emit(PUFF, c.x, c.y, c.z, { life: 0.7, s0: 3, s1: 9, color: STINK, a: 0.4 });
        } else if (c.mode === 'lie' && !(rig.busy && rig.reaches(c, 30) && c.root.position.y > F + 4)) { c.root.position.set(c.x, F + near(c.root.position.y - F, 0, 3 * dt), c.z); c.root.rotation.x = c.root.rotation.z = 0; if (Math.random() < 0.04 * dt) emit(GLOW, c.x + rnd(-8, 8), F + 14, c.z + rnd(-8, 8), { vy: 20, life: 0.9, s0: 3, s1: 1, color: GOLD, a: 0.8 }); } }
        if (site.cubes.some(c => c.mode === 'gone')) site.cubes = site.cubes.filter(c => c.mode !== 'gone');
        for (const o of site.mushes) { o.left -= dt; if (Math.random() < 0.12 * dt) emit(PUFF, o.x + rnd(-12, 12), F + 8, o.z + rnd(-12, 12), { vx: rnd(-6, 6), vy: 18, life: 1.6, s0: 4, s1: 14, color: STINK, a: 0.34 }); o.root.scale.set(1, clamp01(o.left / 120) * 0.9 + 0.1, 1); } site.mushes = site.mushes.filter(o => o.left > 0 || (scene.remove(o.root), false));
        for (const b of site.bins) b.step(dt); for (const o of site.crews) o.step(dt); fat(dt); for (const o of [...site.rats, fatty]) o.step(dt); site.keeper.step(dt); site.grate.step(dt); stepLobs(dt);
        for (const k in site.boxes) { const o = site.boxes[k]; o.open = near(o.open, o.wants, 0.05 * dt); o.lid.rotation.x = -1.3 * o.open; }
        rig.drag = Math.min(0.3, 0.12 * site.crews.filter(o => o.mode === 'hold').length);
    };
    return site;
}
