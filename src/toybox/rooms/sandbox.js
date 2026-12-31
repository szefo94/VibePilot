/**
 * The farm sandbox's own stages (toybox/rooms.js). Its map is with the first four places (toybox/places.js), its bosses in
 * toybox/bosses.js and rivals.js; what is here is what happens in the tank before them, and how one leads to the other:
 *   convoy   the wind-up trucks (tank). They carry seashells, which lie about where a truck was stopped: drive over them
 *   siege    tin soldiers come over the frame and out of the drain pipe for the castle's flag (tank). Seashells buy turrets (turretShop.js).
 *            Whoever stands at the pole hauls the flag down; it goes up again by itself when nobody does. All the way down, the stage
 *            is lost and begins again. The pole is the aerial of the castle's radio: over it goes the call for the plane, while nobody
 *            pulls at it (`call`, 0 … 1: the bar on the display). When it is through, the plane comes, the soldiers run, and the noise
 *            brings the boss who was drawn, through the west wall
 *   boss     as before, by plane, before the hole in the wall. The turrets stand where they were built, and help a little
 * sandboxLook.js has what stands there, sandboxModels.js what moves.
 */
import { _playCollectCyan, _playCollectGreen, _playKeyClick, _playKillConfirm, playBossRoar, playExplosion, playRebirth } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, RING, emit, sparkle } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { destroyAirUnit } from '../../entities/airUnits.js';
import { airUnits } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { vehicle } from '../../player/vehicle.js';
import { tank } from '../../player/vehicles/tank.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { banner } from '../hud.js';
import { SOLDIER } from '../models.js';
import { movables } from '../movables.js';
import { MAPS } from '../places.js';
import { STAGES as KINDS, heal } from '../stages.js';
import { aimPoint, makeUnit, pitchTo, sees, shoot, turnTo } from '../toys.js';
import { PRICE, createShop, thrower } from '../turretShop.js';
import { hurt, stepFlying, tumble } from './rugPlay.js';
import { buildYard, stepYard } from './sandboxLook.js';
import * as M from './sandboxModels.js';
import { TAU, V, burst, clamp01, clear, ease, near, nearest, rnd } from './spaceKit.js';

const map = MAPS.sandbox, { siege: SIEGE, breach: BREACH } = map, F = groundLevel, GOLD = [1, 0.85, 0.4], SAND = [0.86, 0.72, 0.48], WATER = [0.6, 0.82, 1], PURSE = 70;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), living = list => list.filter(u => u.hp > 0), over = (at, up) => _w.copy(at).setY(at.y + up);

// --- What lasts from the first stage to the last --------------------------------------------------------------------------------------
const roomOf = run => (run.room.sandbox ??= createSandbox());
function createSandbox() {
    const solids = movables(solidWorld()), thrown = thrower(scene), stones = [], hung = M.flag(), { pole } = SIEGE; let t = 0;
    solids.add(BREACH); scene.add(hung.mesh);
    const stone = () => { const b = stones.find(o => !o.visible) ?? (stones.push(M.stone()), stones.at(-1)); b.visible = true; b.scale.setScalar(2.6); b.castShadow = false; b.userData.kept = true; return b; };
    const room = {
        solids, shells: 0, open: false, lies: createShells(n => { room.shells += n; }),
        flag: { up: 1, pulled: 0, at: hung.mesh.position },
        /** The west wall comes down: `quiet` when nobody is to see it. */
        breach(quiet = false) {
            if (room.open) return; room.open = true; solids.remove(BREACH); BREACH.mesh.visible = false;
            for (const z of [118, 160, 205]) { const m = M.clump(); m.scale.set(rnd(34, 46), rnd(11, 17), rnd(26, 34)); m.position.set(BREACH.min[0] + rnd(6, 34), F + 1, z); m.rotation.y = rnd(0, 3); m.userData.noHit = true; scene.add(m); } // what is left of it: too low to be in the way
            if (quiet) return;
            for (let i = 0; i < 26; i++) { const m = M.clump(); m.scale.setScalar(rnd(5, 13)); m.position.set(-190 + rnd(-16, 16), F + rnd(20, 116), 160 + rnd(-60, 60)); scene.add(m); tumble(m, new THREE.Vector3(rnd(0.2, 2.4), rnd(0.4, 2.2), rnd(-0.8, 0.8)), { life: rnd(2.4, 4.4), floor: 5 }); }
            burst(V([-190, 50, 160]), 60, { v: 120, up: 40, s0: 12, s1: 46, color: SAND, life: 1.8 }); playExplosion(1, 90); playBossRoar(); addShake(0.5);
        },
        step(dt, s) {
            t += dt; thrown.step(dt); stepFlying(dt, s); room.lies.step(dt, s); hung.wave(t);
            hung.mesh.position.set(pole.x + 5, F + pole.low + (pole.high - pole.low) * ease(room.flag.up), pole.z); hung.mesh.rotation.y = 0.35 + Math.sin(t * 0.011) * 0.25;
        },
    };
    room.shop = createShop({
        scene, solids, fire: thrown.fire, purse: { get left() { return room.shells; }, set left(n) { room.shells = n; } }, pads: SIEGE.pads, plate: SIEGE.plate, reach: { gun: 270, freeze: 185, bomb: 340 }, sight: true,
        said: { gun: ['The juice carton is up', 'It spits cherry stones at whatever comes near'], freeze: ['The watering can is up', 'Wet sand: whoever is in it hardly gets on'], bomb: ['The catapult is up', 'A spadeful of sand into the thick of them'] },
        looks: { turret: M.turret, coin: M.scallop, icons: { freeze: M.drop }, shot: stone, bomb: M.clump, splash: SAND, smoke: SAND, cold: WATER },
    });
    return room;
}

/** Seashells on the sand: they fall where they are spilt, lie there, and come to the tank when it is near. */
function createShells(pay) {
    const MOST = 160, mesh = M.shells(MOST), all = Array.from({ length: MOST }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), a: 0, s: 0, on: false, life: 0 })); let sound = 0; scene.add(mesh);
    const draw = () => { all.forEach((o, i) => mesh.setMatrixAt(i, _m.compose(o.p, _q.setFromEuler(_e.set(0.15, o.a, 0)), _s.setScalar(Math.max(1e-4, o.s))))); mesh.instanceMatrix.needsUpdate = true; }; draw();
    const take = o => { o.on = false; o.s = 0; pay(1); };
    return {
        get left() { return all.filter(o => o.on).length; },
        spill(at, n, life = Infinity) { for (const o of all) { if (!n) break; if (o.on) continue; n--; const a = rnd(0, TAU), v = rnd(0.25, 1.1); Object.assign(o, { on: true, life, s: 6.5, a: rnd(0, TAU) }); o.p.copy(at).y += 14; o.v.set(Math.cos(a) * v, rnd(1, 2.3), Math.sin(a) * v); } pay(n); }, // (no room for more: paid at once)
        sweep() { for (const o of all) if (o.on) take(o); draw(); }, drop() { for (const o of all) { o.on = false; o.s = 0; } draw(); },
        step(dt, s) {
            const mine = vehicle() === tank && !state._playerDown, q = plane.position; sound -= dt; let any = false;
            for (const o of all) {
                if (!o.on) continue; any = true; const d = mine ? flat(o.p, q) : Infinity; o.life -= s;
                if (d < 78 && o.v.y <= 0) { const k = (1.6 + (78 - d) * 0.05) * dt / Math.max(1, d); o.p.x += (q.x - o.p.x) * Math.min(1, k); o.p.z += (q.z - o.p.z) * Math.min(1, k); o.a += 0.2 * dt; }
                if (d < 19) { take(o); heal(1); if (sound <= 0) { sound = 5; _playCollectGreen(); } continue; }
                if (o.p.y > F + 2 || o.v.y > 0) { o.v.y -= 0.09 * dt; o.p.addScaledVector(o.v, dt); o.a += 0.1 * dt; if (o.p.y <= F + 2) { o.p.y = F + 2; o.v.set(0, 0, 0); } }
                if (o.life < 1) o.s = 6.5 * Math.max(0, o.life); if (o.life <= 0) { o.on = false; o.s = 0; }
            }
            if (any || sound > -2) draw();
        },
    };
}

// --- The convoy --------------------------------------------------------------------------------------------------------------------------
const LOAD = 14, STEEL_LOAD = 20;
function convoy(stage, tools) {
    const room = roomOf(tools.run), fight = KINDS.fight(stage, tools), units = fight.units(); let said = false;
    for (const u of units) { u.aimUp = 24; u.userData.girth = 17; const h = M.heap(); h.position.set(0, 39, -17); u.group.add(h); }
    return {
        ...fight, step(dt, s) {
            fight.step(dt, s);
            for (const u of units) if (u.hp <= 0 && !u.spilt) { u.spilt = true; room.lies.spill(u.group.position, u.name === 'Armoured truck' ? STEEL_LOAD : LOAD); if (!said) { said = true; banner('Your seashells!', 'Drive over the shells to collect them: you will need every one.'); } }
        },
        count: () => `${fight.count()}  🐚 ${room.shells}`,
        end() { room.lies.sweep(); room.shells = Math.max(room.shells, PURSE); },
    };
}

// --- The siege ---------------------------------------------------------------------------------------------------------------------------
export const TROOPS = Object.freeze({
    soldier: { name: 'Tin soldier', hp: 60, speed: 0.82, pull: 1, pays: 3, color: '#ff5a4a', tall: 76 },
    drummer: { name: 'Drummer', hp: 80, speed: 0.86, pull: 0, pays: 6, color: '#ffd23a', tall: 76 },
    grenadier: { name: 'Grenadier', hp: 260, speed: 0.55, pull: 3, pays: 9, color: '#c06aff', tall: 96 },
});
const BEAT = 150, HAUL_S = 24, HOIST_S = 20, POLE_R = 34; // how far a drum is heard; seconds one soldier takes to haul the flag down; and for it to go up again
let recruits = 0;
/** One of them, on his way along `lane` to the pole. `room.beat(at)`: does a drum drive him on? */
function spawnTrooper(room, kind, lane) {
    const T = TROOPS[kind], look = M.trooper(kind), group = new THREE.Group(), g = group.position, path = SIEGE.lanes[lane], slip = [rnd(-15, 15), rnd(-12, 12)], n = recruits++; group.add(look.root);
    const at = i => { const [x, y, z] = path[i], last = i === path.length - 1, a = n * 2.4; return last ? [x + Math.sin(a) * POLE_R, 0, z + Math.cos(a) * POLE_R] : [x + slip[0], y, z + slip[1]]; };
    g.set(at(0)[0], F + path[0][1], at(0)[2]); let i = 1, from = at(0), t = rnd(0, 60), aim = 0, wait = rnd(120, 260), kick = 0, wet = null; group.rotation.y = Math.atan2(at(1)[0] - g.x, at(1)[2] - g.z);
    const u = makeUnit({ group, name: T.name, hp: T.hp, color: T.color, labelY: T.tall, radius: 26, think(au, dt) {
        const cold = u.cold > 0, drummed = kind !== 'drummer' && room.beat?.(g), here = i >= path.length; if (cold) u.cold -= dt; t += dt * (drummed ? 1.4 : 1); u.pulls = false; u.speedNow = 0;
        if (wet !== cold) { wet = cold; group.traverse(o => { if (o.isMesh && o.material.emissive) o.material.emissive.setHex(cold ? 0x123a5a : 0); }); }
        if (look.sticks) { const beat = Math.sin(t * 0.32); look.sticks[0].rotation.x = 0.25 * beat; look.sticks[1].rotation.x = -0.25 * beat; if (Math.floor(t / 20) !== Math.floor((t - dt) / 20)) { if (g.distanceTo(plane.position) < 320) _playKeyClick(); emit(PUFF, g.x, g.y + 34, g.z, { vy: 12, life: 0.6, s0: 6, s1: 34, color: GOLD, a: 0.22 }); } }
        // At the pole: hand over hand, down it comes
        if (here) { turnTo(group, Math.atan2(SIEGE.pole.x - g.x, SIEGE.pole.z - g.z), 0.1 * dt); const heave = Math.sin(t * 0.17); look.body.rotation.set(-0.16 + 0.16 * heave, 0, 0); if (look.arms.visible) look.arms.rotation.x = -1.1 + 0.5 * heave; u.pulls = T.pull > 0; return; }
        // A shot now and then: he stands still for it and brings the rifle up, so one sees it coming
        const p = plane.position; if (aim > 0) {
            aim -= dt; _v.copy(g).y += SOLDIER.shoulder + 7; const tip = pitchTo(_v, p); turnTo(group, Math.atan2(p.x - g.x, p.z - g.z), 0.12 * dt); look.arms.rotation.x = near(look.arms.rotation.x, Math.max(-0.9, Math.min(0.6, tip)), 0.05 * dt); look.body.rotation.set(0, 0, 0);
            if (aim <= 0) { look.arms.updateWorldMatrix(true, false); _v.set(...SOLDIER.muzzle).applyMatrix4(look.arms.matrixWorld); if (sees(_v, 330)) { shoot(_v, aimPoint(_v, 0.95, 0.5), { speed: 0.95, damage: kind === 'grenadier' ? 9 : 5, spread: 0.05 }); emit(GLOW, _v.x, _v.y, _v.z, { life: 0.12, s0: 5, s1: 9, color: GOLD, glow: 1 }); emit(PUFF, _v.x, _v.y, _v.z, { vy: 6, life: 0.7, s0: 2.5, s1: 8, a: 0.45 }); kick = 1; } wait = rnd(230, 380); }
            return;
        }
        if (kind !== 'drummer' && (wait -= dt) <= 0) { _v.copy(g).y += SOLDIER.shoulder + 7; if (sees(_v, 260)) { aim = 46; return; } wait = 30; }
        kick = Math.max(0, kick - 0.07 * dt); look.arms.rotation.x = near(look.arms.rotation.x, 0.75, 0.05 * dt); look.arms.position.z = -3 * kick;
        const [x, y, z] = at(i), d = Math.hypot(x - g.x, z - g.z), whole = Math.hypot(x - from[0], z - from[2]) || 1, pace = T.speed * (cold ? 0.35 : 1) * (drummed ? 1.35 : 1), step = Math.min(d, pace * dt);
        if (d < 3) { from = at(i++); return; }
        u.speedNow = pace; g.x += (x - g.x) / d * step; g.z += (z - g.z) / d * step; g.y = F + y + (from[1] - y) * clamp01((d - step) / whole); turnTo(group, Math.atan2(x - g.x, z - g.z), 0.12 * dt);
        const S = room.shop.near(g, 30); if (S) { const a = Math.atan2(g.x - S.at.x, g.z - S.at.z); g.x += Math.sin(a) * dt; g.z += Math.cos(a) * dt; }
        look.root.position.y = Math.abs(Math.sin(t * 0.16)) * 3; look.body.rotation.set(0, 0, Math.sin(t * 0.16) * 0.09); // stiff-legged, from one edge of his stand to the other
        // Under the tracks: a tin soldier goes over, and scratches the paint. Not so a grenadier
        if (kind !== 'grenadier' && vehicle() === tank && !state._playerDown && Math.abs(g.y - F) < 12 && Math.hypot(tank.drive.vx, tank.drive.vz) > 0.8 && Math.hypot(p.x - g.x, p.z - g.z) < 25) { hurt(3, g); u.hp = 0; u.cheatDeath(); }
    } });
    /** He keels over, stand and all, and what he had in his pack rolls out. */
    u.cheatDeath = () => {
        u.hp = 0; group.updateWorldMatrix(true, true); const { root } = look, away = Math.atan2(g.x - plane.position.x, g.z - plane.position.z); root.getWorldPosition(_v); group.remove(root); root.position.copy(_v); root.rotation.y = group.rotation.y; scene.add(root);
        tumble(root, new THREE.Vector3(Math.sin(away) * rnd(0.6, 1.5), rnd(1.2, 2.2), Math.cos(away) * rnd(0.6, 1.5)), { life: 2.6, floor: 9 }); room.lies.spill(g, T.pays, 24); _playKillConfirm(); state._killMarkerTimer = 20;
        destroyAirUnit(u, { reward: false }); group.visible = false; return true;
    };
    Object.assign(u, { kind, cold: 0, pull: T.pull, pulls: false, aimUp: kind === 'grenadier' ? 38 : 28 }); if (kind === 'grenadier') u.userData.girth = 16; return u;
}

/** [seconds, kind, lane, how many, seconds between them]; lanes: 0 the south plank, 1 the north plank, 2 the drain pipe */
const RAIDS = [
    [5, 'soldier', 0, 4, 1.4], [14, 'soldier', 1, 5, 1.2], [22, 'soldier', 2, 5, 1.1], [30, 'drummer', 0, 1, 1], [30.6, 'soldier', 0, 6, 0.8], [36, 'grenadier', 1, 1, 1], [37, 'soldier', 1, 4, 1], [42, 'soldier', 2, 6, 0.9],
    [50, 'drummer', 1, 1, 1], [50.6, 'soldier', 1, 7, 0.8], [52, 'soldier', 0, 6, 0.8], [56, 'grenadier', 0, 1, 1], [58, 'grenadier', 2, 1, 1], [59, 'soldier', 2, 7, 0.8], [62, 'soldier', 0, 5, 0.8],
];
const CALL_S = 76, FLYBY = 2.6, RUMBLE = FLYBY + 1.9, GAPES = 1.1; // seconds of undisturbed calling · the end of it: the plane is over the castle, the wall shakes, falls, and there is the hole
const bar = k => '▰'.repeat(Math.round(k * 8)).padEnd(8, '▱');
function siege(stage, { run, lose }) {
    const room = roomOf(run), { shop, flag } = room, digger = run.list.at(-1).boss.kind === 'digger'; room.shells = Math.max(room.shells, PURSE); shop.open = true; const kept = shop.save();
    let t = 0, out = [], queue = [], said = 0, held = 0, alarm = 0, call = 0, wave = 0, plane2 = null;
    const start = () => { t = said = held = alarm = call = wave = 0; clear(out); out = []; room.lies.drop(); flag.up = 1; queue = RAIDS.flatMap(([at, kind, lane, n, gap]) => Array.from({ length: n }, (_, i) => ({ at: at + i * gap, kind, lane }))).sort((a, b) => a.at - b.at); }; start();
    room.beat = at => out.some(u => u.kind === 'drummer' && u.hp > 0 && flat(u.group.position, at) < BEAT);
    const up = () => living(out), pulling = () => up().filter(u => u.pulls), rush = () => room.shells >= PRICE.freeze && shop.kinds < SIEGE.pads.length && !pulling().length && !up().some(u => flat(u.group.position, SIEGE.pole) < 260);
    const lost = () => { _playKeyClick(); playBossRoar(); lose('The flag is down!', 'The tin soldiers have the castle', () => { shop.load(kept); start(); }); };
    return {
        shop, flag, step(dt, s) {
            t += s; while (queue.length && queue[0].at <= t) { const { kind, lane } = queue.shift(); out.push(spawnTrooper(room, kind, lane)); }
            shop.step(dt, s, up());
            const news = [[0.4, 'Calling the plane…', 'The flagpole is the aerial of your radio. Hold the castle until your plane is here.'], [5, 'Here they come!', 'Over the plank in the south'], [14, 'And in the north!', 'Two gates, one tank: that is what turrets are for'], [22, 'Out of the drain pipe, too', 'They are heading for the north gate'], [30, 'A drummer!', 'They march faster to his drum: get him first'], [36, 'A grenadier', 'He pulls like three']][said]; if (news && t >= news[0]) { said++; banner(news[1], news[2]); }
            // The flag: down as fast as there are hands on the line, and up again when there are none
            const hands = pulling().reduce((n, u) => n + u.pull * (u.cold > 0 ? 0.4 : 1), 0), was = flag.up; flag.pulled = hands; flag.up = clamp01(flag.up + (hands ? -hands * s / HAUL_S : s / HOIST_S)); alarm -= s;
            if (hands && was > 0.98 && alarm < 0) { alarm = 12; banner('They are at the flag!', 'Drive to the pole and shoot them.'); } if (flag.up >= 1 && was < 1) { playRebirth(); sparkle(flag.at, GOLD, 20); } if (flag.up <= 0) { lost(); return; }
            // The call goes out in rings from the top of the pole; not while somebody shakes it. With nobody left it is soon through
            if (!held && !hands) { const was2 = call; call = Math.min(1, call + s / CALL_S * (queue.length || up().length ? 1 : 6)); if (was2 < 0.5 && call >= 0.5) banner('Your plane has answered', 'It has taken off. Hold out until it is here.'); if ((wave -= s) <= 0) { wave = 1.1; emit(RING, SIEGE.pole.x, F + SIEGE.pole.high + 22, SIEGE.pole.z, { life: 1.1, s0: 6, s1: 90, color: WATER, a: 0.7 }); } }
            if (call < 1 || queue.length) return;
            if (!held) { plane2 = M.relief(); scene.add(plane2); banner('Your plane is here!', 'The tin soldiers run for it'); playRebirth(); }
            // It comes in low from the south, over the castle and away: whoever is still about goes over in its wind
            if (held < FLYBY) { const k = held / FLYBY; plane2.position.set(SIEGE.pole.x + 40 * Math.sin(k * 3), F + 190 + 220 * (2 * k - 1) ** 2, SIEGE.pole.z - 760 + 1520 * k); plane2.rotation.set(0.5 * (1 - 2 * k), 0, Math.sin(k * Math.PI) * 0.5, 'YXZ'); for (const u of up()) if (u.group.position.z < plane2.position.z + 60) { u.cheatDeath(); } } else if (plane2) { scene.remove(plane2); plane2 = null; for (const u of up()) u.cheatDeath(); }
            if (held < FLYBY && held + s >= FLYBY) { banner(...(digger ? ['What is that rumbling?', 'It comes from the west wall'] : ['Is the ground moving?', 'Something digs under the west wall'])); _playCollectCyan(); } const before = held; held += s;
            if (held < FLYBY) return; if (held < RUMBLE) { if (Math.random() < 0.6 * dt) emit(PUFF, -190 + rnd(-24, 24), F + rnd(20, 112), 160 + rnd(-62, 62), { vy: -14, life: 0.9, s0: 4, s1: 16, color: SAND, a: 0.7 }); BREACH.mesh.position.x = Math.sin(held * 60) * 1.6 * (held - FLYBY); addShake(0.012 * dt); } else if (before < RUMBLE) room.breach();
        },
        units: up, up: 28, fight: () => !held, done: () => held > RUMBLE + GAPES, get call() { return call; }, count: () => `📻 ${bar(call)} ${Math.floor(call * 100)}%  🚩 ${Math.round(flag.up * 100)}%  🐚 ${room.shells}`,
        goal() {
            if (held) return held < FLYBY ? null : V([-190, 60, 160]); const bad = pulling(); if (bad.length) return over(nearest(bad), 28);
            if (rush()) { const o = shop.spots.filter(q => !q.kind).sort((a, b) => flat(a.at, plane.position) - flat(b.at, plane.position))[0]; return over(o.at, 20); } const at = nearest(up()); return at && over(at, 28);
        },
        note: () => (held && held < FLYBY ? 'Your plane is here!' : held ? 'Look at the west wall: they are coming from there…' : pulling().length ? 'THEY ARE HAULING YOUR FLAG DOWN, and the call is cut off! Drive to the pole and shoot them.' : rush() ? 'Drive onto a price tag to build a turret for shells: a juice carton, a watering can or a catapult.' : room.shells >= PRICE.more && shop.spots.some(o => o.kind && o.level < 2) ? 'You have enough shells to make a turret stronger. Drive onto the green tag beside it.' : 'Hold the castle until your plane is here, and keep them away from the flagpole. The ones you hit leave seashells: drive over them.'),
        end() { clear(out); if (plane2) scene.remove(plane2); plane2 = null; room.lies.sweep(); room.beat = null; flag.up = 1; shop.open = false; room.breach(true); },
    };
}

// --- The boss, by plane --------------------------------------------------------------------------------------------------------------------
const HELP = 0.15; // the turrets' share of the work
function boss(stage, tools) {
    const room = roomOf(tools.run); room.breach(true); const fight = KINDS.boss(stage, tools), { unit, fight: phase } = fight.boss;
    /** What there is to shoot at just now: not what only rings. */
    const foes = () => airUnits.filter(u => (u === unit ? phase.now.floor !== undefined && (phase.now.open?.() ?? true) : u.hp > 0 && !u.friendly && (!u.resist || u.resist(1, 'missile') > 0)));
    for (const u of airUnits) if (u !== unit) u.tough = HELP;
    return { ...fight, step(dt, s) { fight.step(dt, s); room.shop.step(dt, s, foes()); } };
}

export default { map, build: buildYard, stages: { convoy, siege, boss }, step(dt, s, run) { roomOf(run).step(dt, s); stepYard(s); } };
