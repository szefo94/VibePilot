/**
 * What lives on the stream after the storm, apart from the order things happen in (stream.js) and the Master Beaver (streamBoss.js).
 *
 *   createStream(scene)      → stream; it also gives the boat its water: level, current and shore (player/vehicles/boat.js `sea`)
 *     stream.step(s, dt)     one step of all of it: the tide, frogs, ducklings, what drifts, the smoke over the fortress
 *     stream.tide, .want     how gate, dam and pool stand (streamMap.js TIDE), and where they are going
 *     stream.surface(x, z)   the height of the water, a world coordinate; stream.current(x, z, out)
 *     stream.whirls          whirlpools: { x, z, r, k }
 *     stream.frogs           { list, call(on), aboard, seat(): what the lever does with four of them, near(): the nearest that is still free }
 *     stream.gate            { open(), up }
 *     stream.brood           { list, call(on), home, following, near() }: the ducklings
 *     stream.dam             { props: where the marked posts stand, slump(), burst(), point(c, out) }
 *     stream.fort, .chief    the lodge and its builder: there from the first second, hammering, in sight of the whole stream
 *     stream.solids          movables.js
 *   splash(at, k)            water thrown up; k = 1 is something the size of a beaver
 *   thrower(beaver, mesh)    the arm that throws: { raise(k), hand(out), swing } — what he throws is in his hand before it flies
 *   spawnApprentices(stream, list, afloat)   beavers on stumps ([s, c]) or, `afloat`, on logs: they throw pine cones
 */
import { playCritter, playFanfare, playThunder, playWaterJet, _playKeyClick, _playToyGun } from '../../audio.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { TARGET_FPS, groundLevel } from '../../config.js';
import { scene as world } from '../../core/scene.js';
import { GLOW, PUFF, RING, emit, sparkle } from '../../effects/particles.js';
import { clearWreck } from '../../entities/airUnits.js';
import { bullets, enemyBullets } from '../../entities/registry.js';
import { plane } from '../../player/plane.js';
import { sea } from '../../player/vehicles/boat.js';
import { state } from '../../state.js';
import { solidWorld } from '../../world/solidWorld.js';
import { movables } from '../movables.js';
import { aimPoint, headingToPlayer, makeUnit, ownShot, sees, shoot, turnTo } from '../toys.js';
import { TAU, V, burst, ease, near, pick, rnd } from './spaceKit.js';
import { groundAt } from './streamLand.js';
import { DAM_S, DAM_SOLID, END_S, GATE_S, GATE_SOLID, STREAM, TIDE, at, find, flowAt, levelAt, restLevel, wayAt } from './streamMap.js';
import * as M from './streamModels.js';
import { WATERS } from './streamShade.js';

const F = groundLevel, FOAM = [0.9, 0.97, 1], GOLD = [1, 0.85, 0.4], SMOKE = [0.5, 0.5, 0.54], MUD = [0.42, 0.31, 0.2];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = {}, _c = { x: 0, z: 0 }, _m = new THREE.Matrix4(), _r = new THREE.Quaternion(), _e = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);

export function splash({ x, y, z }, k = 1) {
    playWaterJet(0.4 + 0.4 * k, Math.min(1, 0.5 * k));
    for (let i = 0; i < 10 + 20 * k; i++) { const a = rnd(0, TAU), v = rnd(20, 80) * k; emit(PUFF, x + Math.sin(a) * 10 * k, y + 2, z + Math.cos(a) * 10 * k, { vx: Math.sin(a) * v, vy: rnd(60, 180) * Math.sqrt(k), vz: Math.cos(a) * v, g: 260, life: 1.2, s0: 4, s1: 11 * k, color: FOAM, a: 0.65, glow: 0.4 }); }
    emit(RING, x, y + 3, z, { life: 1, s0: 10 * k, s1: 100 * k, color: FOAM, a: 0.6 });
}
export function thrower(b, mesh, size) {
    mesh.scale.setScalar(size); mesh.position.set(...b.hand); mesh.visible = false; mesh.userData.noHit = true; b.arms[1].add(mesh);
    let swing = 0;
    return {
        /** 0: the arm hangs; 1: drawn back over his head, with what he will throw in it. */
        raise(k) { mesh.visible = k > 0.02; b.arms[1].rotation.x = swing > 0 ? 0.5 * swing : -2.5 * ease(Math.min(1, k)); b.body.rotation.x = -0.14 * k + 0.2 * swing; },
        hand(out) { b.arms[1].updateWorldMatrix(true, false); return out.set(...b.hand).applyMatrix4(b.arms[1].matrixWorld); },
        loose() { swing = 1; mesh.visible = false; }, step(s) { swing = Math.max(0, swing - s * 2.4); },
    };
}

/** Something leaps: over `sec` seconds, `high` up, to where `to()` says by then. */
const leap = (o, to, sec, high, then = () => {}) => { o.hop = { from: o.at.clone(), to, k: 0, sec, high, then }; };
function hopping(o, s) {
    const h = o.hop; if (!h) return 0;
    h.k = Math.min(1, h.k + s / h.sec); const to = h.to();
    if (h.k < 0.9) o.way = Math.atan2(to.x - h.from.x, to.z - h.from.z);
    o.at.lerpVectors(h.from, to, h.k).y += Math.sin(h.k * Math.PI) * h.high;
    if (h.k < 1) return Math.sin(h.k * Math.PI);
    o.hop = null; h.then(); return 0;
}

const DECK = [[-3.6, 8, 13], [3.6, 8, 13], [-4, 21, 1], [4, 21, 1], [0, 21, -5], [0, 8, 18]], TAKE = 50;
export function createStream(scene) {
    const tide = { ...TIDE }, want = { ...TIDE }, whirls = [], solids = movables(solidWorld()), put = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
    const surface = (x, z) => F + levelAt(find(x, z, _q).s, tide), current = (x, z, out) => flowAt(x, z, tide, whirls, out), calm = m => { m.traverse(o => { o.userData.noHit = true; }); return m; };
    Object.assign(sea, { level: surface, flow: current, wake: null, load: 0, shore(p, r, out) { find(p.x, p.z, _q); out.x = _q.nx; out.z = _q.nz; return _q.e + r; } });
    let t = 0;

    // --- The frogs, and the leaves some of them sit on ---
    const pads = [], frogs = STREAM.frogs.map((seats, i) => {
        const m = M.frog(i), o = { i, m, at: new THREE.Vector3(), way: 0, mode: 'free', k: 0, wait: 1 + i * 0.4, hop: null, size: 1.2 };
        o.spots = seats.map(([s, c, h]) => { const [x, z] = at(s, c), p = new THREE.Vector3(x, F + restLevel(s) + h, z); if (h < 10) pads.push(put(calm(M.lily()), x, p.y - 3.5, z, i + s)); return p; });
        o.at.copy(o.spots[0]); scene.add(m.group); return o;
    });
    let calling = false;
    const deckOf = i => () => _w.set(...DECK[i]).applyQuaternion(plane.quaternion).add(plane.position), slot = o => frogs.filter(f => f.mode === 'aboard').indexOf(o);
    function frogStep(o, s) {
        const up = hopping(o, s); o.m.leap(up); o.m.throat.scale.setScalar(1 + 0.35 * Math.max(0, Math.sin(t * 5 + o.i * 2)) * (o.mode === 'free' ? 1 : 0.6));
        if (o.mode === 'aboard') { const down = state._playerDown; if (!o.hop && !down) { o.at.copy(deckOf(Math.max(0, slot(o)))()); o.way = o.lean + Math.atan2(_v.set(0, 0, 1).applyQuaternion(plane.quaternion).x, _v.z); } if (down) { o.mode = 'free'; o.k = 0; leap(o, () => o.spots[0], 1.6, 120); } }
        else if (o.mode === 'free' && !o.hop) {
            if (calling && !state._playerDown && _v.subVectors(plane.position, o.at).setY(0).lengthSq() < TAKE * TAKE) { o.mode = 'aboard'; o.lean = rnd(-0.5, 0.5); const n = slot(o); leap(o, deckOf(n), 0.55, 34, () => { sparkle(o.at, GOLD, 14); }); playCritter('frog'); full(n); }
            else if ((o.wait -= s) <= 0) { o.wait = rnd(1.8, 3.4); o.k = (o.k + 1) % o.spots.length; const to = o.spots[o.k]; leap(o, () => to, 0.95, 62, () => { if (o.k) emit(RING, to.x, to.y - 2, to.z, { life: 0.8, s0: 14, s1: 60, color: FOAM, a: 0.5 }); }); if (_v.subVectors(plane.position, o.at).lengthSq() < 400 ** 2) playCritter('frog', 0.5); }
        }
        const size = o.mode === 'aboard' ? 0.55 : 1.2; o.size = near(o.size, size, s * 1.4); o.m.group.position.copy(o.at); o.m.group.rotation.set(-0.3 * up, o.way, 0); o.m.group.scale.setScalar(o.size * (1 + 0.03 * Math.sin(t * 4 + o.i)));
    }
    const full = n => { if (n >= STREAM.need - 1) playFanfare('small'); };

    // --- The stick gate and its lever ---
    const [gx, gz] = at(GATE_S), way = wayAt(GATE_S), G = M.gate(STREAM.gate.half - 6), y0 = F + restLevel(GATE_S), L = M.lever();
    put(calm(G.frame), gx, y0, gz, way); put(calm(G.door), gx, y0, gz, way);
    const foot = V(STREAM.gate.lever); put(calm(L.pole), foot.x, foot.y, foot.z, way - Math.PI / 2); put(calm(L.fork), foot.x, foot.y, foot.z, way - Math.PI / 2); L.pole.rotation.order = 'YXZ';
    const rope = put(calm(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 7).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xd8c594, roughness: 1 }))), gx, y0, gz), beam = new THREE.Vector3(Math.cos(way) * 30, 104, -Math.sin(way) * 30).add(G.frame.position);
    solids.add(GATE_SOLID); let lift = 0, tilt = -0.42;
    const basket = (i, out = new THREE.Vector3()) => { L.pole.updateWorldMatrix(true, false); return out.set(-80 + (i % 2 ? 7 : -7), -12, i < 2 ? 7 : -7).applyMatrix4(L.pole.matrixWorld); };
    const gate = { at: basket(0), get up() { return lift >= 1; }, open() { if (lift) return; lift = 0.001; } };
    function gateStep(s) {
        const heavy = frogs.filter(o => o.mode === 'seat' && !o.hop).length; tilt = near(tilt, heavy >= STREAM.need ? 0.3 : -0.42 + 0.06 * heavy, s * 0.8); L.pole.rotation.z = tilt + 0.02 * Math.sin(t * 2);
        if (lift && lift < 1) { const was = lift; lift = Math.min(1, lift + s / 1.5); want.gate = 1; if (was < 0.4 && lift >= 0.4) { solids.remove(GATE_SOLID); tide.surge = 1; playWaterJet(2.4, 1); playThunder(0.4); } }
        G.door.position.y = y0 + 84 * ease(lift); G.door.rotation.z = 0.03 * Math.sin(t * 30) * (lift > 0 && lift < 1 ? 1 : 0);
        L.pole.updateWorldMatrix(true, false); _v.set(70, 0, 0).applyMatrix4(L.pole.matrixWorld); _w.subVectors(beam, _v); rope.position.copy(_v); rope.scale.set(1.4, _w.length(), 1.4); rope.quaternion.setFromUnitVectors(UP, _w.normalize());
        if (tide.gate < 1 && Math.random() < s * 14) { const c = rnd(-80, 80), [x, z] = at(GATE_S + 12, c); emit(PUFF, x, y0 - rnd(0, 8), z, { vx: Math.sin(way) * 20, vy: 2, vz: Math.cos(way) * 20, g: 90, life: 0.8, s0: 3, s1: 9, color: FOAM, a: 0.6 }); }
    }

    // --- The ducklings and their mother ---
    const nestAt = V(STREAM.nest), nest = put(calm(M.nest()), nestAt.x, nestAt.y, nestAt.z), mother = put(calm(M.duck()), nestAt.x, nestAt.y + 7, nestAt.z); mother.scale.setScalar(1.5); nest.scale.setScalar(1.35);
    const brood = STREAM.ducklings.map(([s, c], i) => { const [x, z] = at(s, c), m = put(calm(M.duckling()), x, F, z, i * 2); m.scale.setScalar(1.15); const leaf = i === 2 ? put(calm(M.leaf()), x, F, z, 1) : null; if (leaf) leaf.scale.setScalar(1.7); return { i, m, leaf, at: m.position, way: i * 2, mode: 'lost', free: 0, whirl: null, hop: null }; });
    const trail = []; let looking = false, cheep = 0;
    const flock = () => brood.filter(d => d.mode === 'follow');
    /** The point `far` behind the boat on the way it has come. */
    function behind(far, out) {
        let from = plane.position; for (let i = trail.length - 1; i >= 0; i--) { const p = trail[i], d = Math.hypot(p.x - from.x, p.z - from.z); if (far <= d) return out.copy(from).lerp(p, far / (d || 1)); far -= d; from = p; }
        return out.copy(from);
    }
    function ducklingStep(d, s, dt) {
        if (hopping(d, s)) { d.m.rotation.set(0, d.way, 0); return; }
        if (d.mode === 'home') { d.at.y = nestAt.y + 13 + Math.abs(Math.sin(t * 6 + d.i)) * 3; d.m.rotation.set(0, d.way + Math.sin(t + d.i) * 0.6, 0); return; }
        const far = _v.subVectors(plane.position, d.at).setY(0).length(); d.free = Math.max(0, d.free - s);
        if (d.mode === 'lost') {
            if (looking && !d.free && !state._playerDown && far < TAKE + 8) { d.mode = 'follow'; d.whirl = null; d.free = 5; playCritter('duckling'); _playKeyClick(); sparkle(d.at, GOLD, 14); d.leaf = null; }
            else if (d.whirl) { const w = d.whirl; d.turn = (d.turn ?? d.i) + s * 2.1; d.at.x = near(d.at.x, w.x + Math.sin(d.turn) * w.r * 0.36, 1.4 * dt); d.at.z = near(d.at.z, w.z + Math.cos(d.turn) * w.r * 0.36, 1.4 * dt); d.way = d.turn + Math.PI / 2; }
            else d.way += s * 0.5 * Math.sin(t * 0.8 + d.i);
        } else {
            behind(27 + 20 * flock().indexOf(d), _w); _v.subVectors(_w, d.at).setY(0); const gap = _v.length(); if (gap > 3) { d.at.addScaledVector(_v.divideScalar(gap), Math.min(gap, Math.min(2.4, 0.5 + gap * 0.03) * dt)); d.way = Math.atan2(_v.x, _v.z); }
            const pool = d.free ? null : whirls.find(w => Math.hypot(w.x - d.at.x, w.z - d.at.z) < w.r * 0.55);
            if (state._playerDown || far > 230 || pool) { d.mode = 'lost'; d.free = 1.2; d.whirl = pool ?? null; if (pool) { d.turn = Math.atan2(d.at.x - pool.x, d.at.z - pool.z); splash(d.at, 0.4); } playCritter('duckling'); }
            else if (d.at.distanceTo(nestAt) < 118 || (far < 130 && plane.position.distanceTo(nestAt) < 118)) { d.mode = 'home'; const a = d.i * 1.26, to = new THREE.Vector3(Math.sin(a) * 25, 13, Math.cos(a) * 25).add(nestAt); leap(d, () => to, 0.8, 46, () => { sparkle(to, GOLD, 16); playCritter('duckling'); }); playCritter('duck', 0.7); }
        }
        d.at.y = Math.max(surface(d.at.x, d.at.z), F + groundAt(d.at.x, d.at.z) + 1) + 1.2 * Math.sin(t * 3 + d.i); d.m.rotation.set(0.05 * Math.sin(t * 3), d.way, 0.1 * Math.sin(t * 7 + d.i));
        d.m.scale.setScalar(near(d.m.scale.x, d.mode === 'follow' ? 0.68 : 1.15, s)); // (else they would stand in the player's sight)
        if (d.leaf) d.leaf.position.set(d.at.x, d.at.y - 1, d.at.z);
        if (looking && d.mode === 'lost') emit(GLOW, d.at.x, d.at.y + 42 + 4 * Math.sin(t * 5), d.at.z, { life: 0.07, s0: 11, s1: 11, color: GOLD, glow: 1, a: 0.7 });
    }

    // --- The dam: logs in rows, held by three marked posts ---
    const [dx, dz] = at(DAM_S), damWay = wayAt(DAM_S) + Math.PI, dam0 = F + restLevel(DAM_S), pile = put(new THREE.Group(), dx, dam0, dz, damWay), trunks = [];
    for (let row = 0; row < 5; row++) for (let k = 0; k < 3; k++) { const m = calm(M.trunk(row * 3 + k)); m.position.set((k - 1) * 90 + (row % 2) * 16 - 8, -26 + row * 15, (row % 2 ? 7 : -7) - (pick(row * 3 + k) - 0.5) * 6); m.rotation.set(0, (pick(row + k * 5) - 0.5) * 0.12, (pick(row * 7 + k) - 0.5) * 0.06); pile.add(m); trunks.push({ m, vy: 0, go: 0 }); }
    const posts = STREAM.props.map(x => { const m = calm(M.prop()); m.position.set(x, 2, 34); pile.add(m); return m; });
    solids.add(DAM_SOLID); let sag = 0, broken = false;
    const dam = {
        group: pile, props: posts, get broken() { return broken; },
        /** On top of it, `c` along it. */
        point: (c, out) => { const [x, z] = at(DAM_S, c); return out.set(x, dam0 + 47 - sag * 4, z); },
        slump() { sag++; for (const o of trunks) o.m.rotation.z += rnd(-0.1, 0.1); burst(pile.position, 24, { color: MUD, v: 130 }); splash(_v.copy(pile.position), 1.2); },
        burst() { if (broken) return; broken = true; solids.remove(DAM_SOLID); want.dam = 1; want.rise = 0; tide.surge = 1; playThunder(1); playWaterJet(3, 1); for (const o of trunks) { world.attach(o.m); o.go = rnd(0.5, 1.6); o.vy = rnd(20, 90); o.spin = rnd(-2, 2); o.side = rnd(-20, 20); } burst(pile.position, 60, { color: FOAM, v: 260, up: 90, s1: 24 }); burst(pile.position, 30, { color: MUD, v: 200 }); },
    };
    function damStep(s, dt) {
        if (!broken) { for (let i = 0; i < sag; i++) if (Math.random() < s * 26) { const [x, z] = at(DAM_S + 26, (i - 0.5) * 80); emit(PUFF, x + rnd(-14, 14), dam0 + 14, z + rnd(-14, 14), { vx: -Math.sin(damWay) * 90, vy: 20, vz: -Math.cos(damWay) * 90, g: 170, life: 1, s0: 4, s1: 15, color: FOAM, a: 0.7 }); } return; }
        for (const o of trunks) { if (!o.go) continue; const p = o.m.position; current(p.x, p.z, _c); p.x += (_c.x * 1.5 * o.go + 0.004 * o.side) * dt; p.z += _c.z * 1.5 * o.go * dt; o.vy -= 160 * s; p.y += o.vy * s; const y = surface(p.x, p.z) - 3 - 14 * Math.max(0, (o.age ?? 0) - 8); if (p.y < y) { p.y = near(p.y, y, 60 * s + (y - p.y) * 0.1); o.vy = Math.max(o.vy, 0); } o.m.rotation.y += o.spin * s * 0.4; if (find(p.x, p.z, _q).s > END_S - 60 || (o.age = (o.age ?? 0) + s) > 13) { world.remove(o.m); o.go = 0; } }
    }

    // --- The fortress, and the chief on its roof ---
    const [fx, fz] = at(STREAM.lodge.s, STREAM.lodge.c), fort = M.fortress(), chief = M.beaver({ boss: true }); put(fort.group, fx, F, fz, wayAt(STREAM.lodge.s) + 2.6); calm(chief.group); scene.add(chief.group);
    const kegs = M.FORT.kegs.map(() => M.keg()), hammer = calm(M.trunk(1)); hammer.scale.set(0.16, 0.3, 0.3); hammer.position.set(...chief.hand); hammer.rotation.y = 0.4; chief.arms[1].add(hammer);
    Object.assign(fort, { kegs, sunk: 0, solid: solids.add({ k: 'cyl', id: 'fort', cx: fx, cz: fz, r: 38, y0: F, y1: F + 170, m: 1 }), afloat: false, idle: true });
    kegs.forEach((m, i) => { m.position.set(...M.FORT.kegs[i]); m.userData.waits = true; fort.group.add(m); });
    fort.hold = false; hammer.name = 'hammer'; let knock = 0;
    function fortStep(s) {
        const g = fort.group.position, y = surface(g.x, g.z); g.y = y - fort.sunk + 0.8 * Math.sin(t * 1.3); fort.solid.cx = g.x; fort.solid.cz = g.z; fort.solid.y1 = g.y + 44;
        fort.sail.rotation.y = 0.5 * Math.sin(t * 1.1) - fort.group.rotation.y + 2; if (fort.wheel.visible) fort.wheel.rotation.x += s * 4;
        if (fort.sunk < 40 && Math.random() < s * 9) { _v.set(-27, 78, -14).applyMatrix4(fort.group.matrixWorld); const far = fort.idle && plane.position.distanceToSquared(g) > 700 ** 2; emit(PUFF, _v.x, _v.y, _v.z, { vx: far ? 16 : 9, vy: far ? 70 : 26, vz: 5, life: far ? 7 : 3.4, s0: far ? 14 : 6, s1: far ? 80 : 30, color: SMOKE, a: far ? 0.5 : 0.36 }); } // (from afar a column over the wood: somebody lives there)
        hammer.visible = fort.idle; if (!fort.idle) return;
        // Till his stage he builds: three blows, a look round
        const beat = t % 3.2, blow = beat < 2.1 ? Math.abs(Math.sin(beat * 4.5)) : 0; chief.group.position.set(...M.FORT.seat).applyMatrix4(fort.group.matrixWorld); chief.group.position.y -= 5; chief.group.rotation.y = beat < 2.1 ? fort.group.rotation.y : near(chief.group.rotation.y, headingToPlayer(chief.group), s * 4); chief.arms[1].rotation.x = -2 * blow; chief.head.rotation.y = 0.3 * Math.sin(t * 2); chief.tail.rotation.x = 0.2 * Math.sin(t * 4);
        if (beat < 2.1 && blow < 0.12) { if (!knock) { knock = 1; const far = plane.position.distanceTo(chief.group.position); if (far < 700) _playKeyClick(); emit(GLOW, chief.group.position.x, chief.group.position.y + 6, chief.group.position.z, { life: 0.12, s0: 10, s1: 20, color: GOLD, glow: 1 }); } } else knock = 0;
    }

    // --- What drifts by, and what shows how the water runs ---
    const drift = M.leaf(), leaves = new THREE.InstancedMesh(drift.geometry, drift.material, 30), floats = Array.from({ length: 30 }, (_, i) => { const [x, z] = at(rnd(60, END_S - 60), rnd(-50, 50)); return { x, z, a: i, s: 0.5 + 0.5 * pick(i) }; }); leaves.frustumCulled = false; leaves.userData.noHit = true; scene.add(leaves);
    const washed = [];
    function driftStep(s, dt) {
        floats.forEach((o, i) => { current(o.x, o.z, _c); o.x += _c.x * dt; o.z += _c.z * dt; o.a += s * (0.2 + 2 * Math.hypot(_c.x, _c.z)) * (i % 2 ? 1 : -1); const q = find(o.x, o.z, _q); if (q.s > END_S - 40 || q.e > -4) { [o.x, o.z] = at(rnd(20, END_S - 300), rnd(-50, 50)); } leaves.setMatrixAt(i, _m.compose(_v.set(o.x, surface(o.x, o.z) + 1.5, o.z), _r.setFromEuler(_e.set(0.06 * Math.sin(t * 2 + i), o.a, 0)), _w.setScalar(o.s))); }); leaves.instanceMatrix.needsUpdate = true;
        const p = plane.position; if (!state._playerDown) for (let i = 0; i < 2; i++) if (Math.random() < 0.5 * dt) { const x = p.x + rnd(-130, 130), z = p.z + rnd(-130, 130); if (find(x, z, _q).e > -8) continue; current(x, z, _c); const v = Math.hypot(_c.x, _c.z); if (v > 0.12) emit(PUFF, x, surface(x, z) + 1.5, z, { vx: _c.x * TARGET_FPS, vz: _c.z * TARGET_FPS, life: 1.3, s0: 1.2, s1: 3 + 2 * v, color: FOAM, a: 0.55 * Math.min(1, v * 2) }); }
        for (const w of whirls) if (Math.random() < 0.6 * dt) { const a = rnd(0, TAU), r = rnd(0.2, 1) * w.r, x = w.x + Math.sin(a) * r, z = w.z + Math.cos(a) * r, v = 70; emit(PUFF, x, surface(x, z) + 1.5, z, { vx: (Math.cos(a) - Math.sin(a) * 0.45) * v, vz: (-Math.sin(a) - Math.cos(a) * 0.45) * v, life: 0.8, s0: 2, s1: 6, color: FOAM, a: 0.7 }); }
        for (const o of washed) { o.t += s; const g = o.b.group, q = g.position; current(q.x, q.z, _c); q.x += _c.x * dt; q.z += _c.z * dt; const e = find(q.x, q.z, _q); if (e.e > -16) { q.x += e.nx * 0.6 * dt; q.z += e.nz * 0.6 * dt; } q.y = surface(q.x, q.z) - 24 + 1.5 * Math.sin(o.t * 4) - Math.max(0, o.t - 9) * 16; g.rotation.y += s * 0.8; o.b.arms.forEach((m, i) => { m.rotation.x = -2.4 + 0.5 * Math.sin(o.t * 9 + i * 3); }); if (o.t > 12) { scene.remove(g); washed.splice(washed.indexOf(o), 1); } }
    }
    const discs = STREAM.whirls.map(([s, c, r]) => { const [x, z] = at(s, c); return { x, z, r, k: 0 }; });

    /** Shots end in the water and in the bank. */
    function wet(list) { for (const b of list) { const { x, y, z } = b.position; if (!(b.life > 0) || y > F + 210) continue; const g = F + groundAt(x, z); if (y < g) { b.life = 0; emit(PUFF, x, g + 2, z, { vy: 14, life: 0.7, s0: 2, s1: 7, color: MUD, a: 0.5 }); } else if (y < g + 70 && y < surface(x, z) - 1 && find(x, z, _q).e < 4) { b.life = 0; const h = surface(x, z); emit(RING, x, h + 2, z, { life: 0.5, s0: 3, s1: 26, color: FOAM, a: 0.6 }); for (let i = 0; i < 3; i++) emit(PUFF, x, h, z, { vx: rnd(-20, 20), vy: rnd(30, 70), vz: rnd(-20, 20), g: 200, life: 0.6, s0: 2, s1: 4, color: FOAM, a: 0.6 }); } } }

    const stream = {
        tide, want, whirls, discs, solids, surface, current, washed, gate, dam, fort, chief, pads, nestAt,
        basket: gate.at,
        frogs: { list: frogs, call(on) { calling = on; }, get aboard() { return frogs.filter(o => o.mode === 'aboard').length; },
            seat() { frogs.filter(o => o.mode === 'aboard').forEach((o, i) => { o.mode = 'seat'; o.size = 0.8; leap(o, () => basket(i % 4), 0.6 + 0.22 * i, 60, () => playCritter('frog')); }); }, get seated() { return frogs.filter(o => o.mode === 'seat' && !o.hop).length; },
            near: () => frogs.filter(o => o.mode === 'free').reduce((a, b) => (a && a.at.distanceToSquared(plane.position) <= b.at.distanceToSquared(plane.position) ? a : b), null) },
        brood: { list: brood, call(on) { looking = on; }, get home() { return brood.filter(d => d.mode === 'home').length; }, get following() { return flock().length; }, near: () => brood.filter(d => d.mode === 'lost').reduce((a, b) => (a && a.at.distanceToSquared(plane.position) <= b.at.distanceToSquared(plane.position) ? a : b), null) },
        /** The whirlpools: they come with the high water, and lie still when nobody needs them. */
        whirl(on) { whirls.length = 0; if (on) { whirls.push(...discs); for (const w of whirls) w.k = 1; brood[3].whirl ??= whirls[0]; brood[4].whirl ??= null; } },
        step(s, dt) {
            t += s;
            for (const k of ['gate', 'dam', 'rise']) tide[k] = near(tide[k], want[k], s * (k === 'rise' ? 0.09 : 0.6)); tide.surge = Math.max(0, tide.surge - s / 7);
            WATERS.refresh(tide); WATERS.tick(s);
            for (const p of pads) p.position.y = surface(p.position.x, p.position.z) + 1;
            gateStep(s); for (const o of frogs) { if (o.mode === 'seat' && !o.hop) { basket(frogs.filter(f => f.mode === 'seat').indexOf(o) % 4, o.at); o.way = way + o.i * 1.4; } frogStep(o, s); }
            const last = trail.at(-1); if (!last || last.distanceToSquared(plane.position) > 100) { trail.push(plane.position.clone()); if (trail.length > 60) trail.shift(); } if (state._playerDown) trail.length = 0;
            for (const d of brood) ducklingStep(d, s, dt);
            mother.rotation.y = near(mother.rotation.y, headingToPlayer(mother), s * 1.6); mother.position.y = nestAt.y + 7 + Math.abs(Math.sin(t * 5)) * (looking ? 4 : 1); if (looking && (cheep -= s) <= 0) { cheep = rnd(2.5, 4); const f = brood.find(d => d.mode === 'lost'); if (f) playCritter('duckling', Math.max(0.15, 1 - f.at.distanceTo(plane.position) / 700)); emit(RING, nestAt.x, nestAt.y + 8, nestAt.z, { life: 1.6, s0: 30, s1: 150, color: GOLD, a: 0.7, glow: 1 }); }
            damStep(s, dt); fortStep(s); driftStep(s, dt); wet(bullets); wet(enemyBullets);
        },
    };
    return stream;
}

// --- The builder's apprentices ---
export function spawnApprentices(stream, list, afloat = false) {
    ownShot('cone', { r: 5, make: M.pineCone });
    return list.map((where, i) => {
        const [s0, c0] = [where].flat(), [x, z] = at(s0, c0 ?? 0), b = M.beaver({ i }), group = new THREE.Group(), base = afloat ? M.log() : M.stump(); let t = i * 2, wait = 110 + 40 * i, wind = 0, s = s0;
        base.userData.noHit = !afloat; group.add(b.group); if (afloat) { base.rotation.y = Math.PI / 2; base.scale.setScalar(1.1); group.add(base); b.group.position.y = 9; } else { base.position.set(x, F + restLevel(s0) + 4, z); world.add(base); }
        group.position.set(x, F + restLevel(s0) + (afloat ? 4 : 13), z); shapeOf(group); const arm = thrower(b, M.pineCone(), 6), from = new THREE.Vector3();
        const unit = makeUnit({ group, name: 'Beaver apprentice', hp: 40, color: '#ff9a4a', radius: 30, labelY: 66, think(au, dt) {
            const k = dt / TARGET_FPS; t += k; arm.step(k); b.tail.rotation.x = 0.25 * Math.sin(t * 5); b.head.rotation.z = 0.1 * Math.sin(t * 1.7);
            if (afloat) { s = s0 + 110 * Math.sin(t * 0.35); const [px, pz] = at(s, 34 * Math.sin(t * 0.8 + i)); group.position.x = near(group.position.x, px, 0.9 * dt); group.position.z = near(group.position.z, pz, 0.9 * dt); group.position.y = stream.surface(group.position.x, group.position.z) + 4 + Math.sin(t * 2); group.rotation.z = 0.06 * Math.sin(t * 2.3); }
            turnTo(group, headingToPlayer(group), 0.05 * dt); from.copy(group.position).y += 50;
            if (wind > 0) { wind = Math.min(1, wind + 0.024 * dt); arm.raise(wind); if (wind < 1) return; arm.hand(from); shoot(from, aimPoint(from, 0.8), { toy: 'cone', speed: 0.8, damage: 7, spread: 0.035 }); _playToyGun('cork'); arm.loose(); wind = 0; wait = 140 + rnd(0, 60); return; }
            arm.raise(0); if ((wait -= dt) > 0) return; if (sees(from, 380)) wind = 0.01; else wait = 25;
        } });
        /** He is in the water: his cap goes down the stream, and he after it. */
        unit.drop = () => { const w = M.beaver({ i }), p = at(find(group.position.x, group.position.z, _q).s, _q.c * 0.6); w.group.position.set(p[0], group.position.y, p[1]); calmly(w.group); world.add(w.group); stream.washed.push({ b: w, t: 0 }); splash(w.group.position, 0.9); playCritter('beaver'); clearWreck(unit); };
        return unit;
    });
}
const calmly = m => m.traverse(o => { o.userData.noHit = true; });
/** Those that have just gone overboard. */
export function overboard(units) { for (const u of units) if (u.hp <= 0 && !u.over) { u.over = true; u.drop(); } }
