/**
 * What happens on the lake, apart from the order it happens in (lake.js): the seaplane, the fleet, the thing on grandpa's line.
 *
 *   createLake(scene)     → lake
 *     lake.step(s)        `s` seconds of the mission
 *     lake.plane          { back(i): a lost part is in its place again; launch(): it goes down to its raft; fly(): it takes off }
 *     lake.raft           { at, tow(on), towed }: on its rope it follows whoever is at the helm
 *     lake.buoys          where the way out leads: { at }; lake.next(i): that one is lit
 *     lake.wash(p, r)     has the water taken this point of the plane?
 *   spawnCrayfish(lake)   three of them, each with its eye on a lost part: pebbles
 *   spawnFleet(lake, n)   n paper boats that make for the raft and throw wads; the water cannon soaks them
 *   spawnWobbler(lake)    the boss: { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js)
 *        bites    it leaps at the plane: out of the water, and only there, its three treble hooks can be shot off
 *        reel     the bell on the rod: grandpa's reel hauls it up. While it hangs there, the two rings that join its pieces are bare
 *        snap     the head is off by itself and skips over the water. Only when it opens its mouth is it soft
 * Every height is measured from the bed of the lake.
 */
import { playBossRoar, playGlass, playNote, playScreech, playWaterJet, _playKeyClick, _playToyGun } from '../../audio.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene as world } from '../../core/scene.js';
import { createExplosion } from '../../effects/effects.js';
import { GLOW, PUFF, RING, SPARK, emit, sparkle } from '../../effects/particles.js';
import { clearWreck } from '../../entities/airUnits.js';
import { sea } from '../../player/vehicles/boat.js';
import { lid } from '../../player/vehicles/sub.js';
import { plane } from '../../player/plane.js';
import { vehicle } from '../../player/vehicle.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { mount, nearest, phases, shaken } from '../phases.js';
import { aimPoint, headingToPlayer, makeUnit, ownShot, sees, shoot, turnTo } from '../toys.js';
import { trigger } from '../triggers.js';
import { LAKE } from './lakeMap.js';
import * as M from './lakeModels.js';
import { raw } from './lookKit.js';
import { TAU, V, burst, ease, near, pick, rnd } from './spaceKit.js';
import { bubbles, dress, level } from './waterKit.js';

const F = groundLevel, W = F + LAKE.water, FOAM = [0.9, 0.97, 1], GOLD = [1, 0.85, 0.4], PAPER = [0.95, 0.93, 0.86], RED = [0.85, 0.25, 0.18];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

/** Water thrown up at x, z: `k` = 1 is a big fish. */
export function splash(x, z, k = 1) {
    const y = level(x, z); playWaterJet(0.5 + 0.5 * k, Math.min(1, 0.5 * k));
    for (let i = 0; i < 16 + 24 * k; i++) { const a = rnd(0, TAU), v = rnd(20, 90) * k; emit(PUFF, x + Math.sin(a) * 12 * k, y + 2, z + Math.cos(a) * 12 * k, { vx: Math.sin(a) * v, vy: rnd(70, 210) * Math.sqrt(k), vz: Math.cos(a) * v, g: 260, life: 1.4, s0: 5, s1: 13 * k, color: FOAM, a: 0.65, glow: 0.4 }); }
    emit(RING, x, y + 3, z, { life: 1.1, s0: 14 * k, s1: 130 * k, color: FOAM, a: 0.6 });
}

export function createLake(scene) {
    sea.level = level; lid(W); sea.wake = null; sea.load = 0;
    const add = (m, at, ry = 0) => { m.position.copy(at); m.rotation.y = ry; scene.add(m); return m; };
    const toy = M.seaplane(), raft = add(M.raft(), V([LAKE.raft[0], LAKE.water, LAKE.raft[1]])), slip = V(LAKE.slip); add(toy.group, slip, 0.5);
    add(dress(M.landingNet()), V(LAKE.net)); const lure = add(M.fishFloat(), V([-150, LAKE.water, 120])), reel = add(M.reel(), V([LAKE.rod.foot[0], LAKE.rod.foot[1] + 42, LAKE.rod.foot[2] + 10])), bell = add(M.bell(), V([LAKE.rod.bell[0], LAKE.rod.bell[1] - 24, LAKE.rod.bell[2]]));
    const buoys = LAKE.buoys.map(([x, z], i) => ({ m: add(M.buoy(i), V([x, LAKE.water, z])), at: V([x, LAKE.water + 6, z]), lit: false }));
    for (const m of [raft, reel, toy.group]) m.userData.noHit = true;
    const rope = add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 7).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xd8c594, roughness: 1 })), slip); rope.visible = false;
    const line = add(new THREE.Mesh(rope.geometry, new THREE.MeshBasicMaterial({ color: 0xf4f8fa, transparent: true, opacity: 0.6 })), slip);
    /** A rope or line drawn from a to b. */
    const stretch = (m, a, b, r) => { _v.subVectors(b, a); m.position.copy(a); m.scale.set(r, _v.length(), r); m.quaternion.setFromUnitVectors(UP, _v.normalize()); };
    // Perch: they keep together, and out of the submarine's way
    const shape = M.perch(), scales = dress(new THREE.Mesh(undefined, new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.25, vertexColors: true, side: THREE.DoubleSide }))).material, fish = new THREE.InstancedMesh(shape.body, scales, 45), fins = new THREE.InstancedMesh(shape.fins, scales, 45);
    const school = Array.from({ length: 45 }, (_, i) => { const k = i % 3; fish.setColorAt(i, raw([0x8a9a48, 0xb4bec0, 0x7a8e52][k])); fins.setColorAt(i, raw(0xd4683a)); return { k, a: pick(i) * TAU, r: 130 + 150 * pick(i + 50), y: 70 + 170 * pick(i + 90), p: new THREE.Vector3(), away: 0, s: 4 + 3 * pick(i + 7) }; }); fish.frustumCulled = fins.frustumCulled = false; scene.add(fish, fins);
    const shoals = [[-250, 330], [380, 250], [-420, -120]]; let t = 0, rigged = 0, launched = 0, aloft = 0, towed = false, ring = 0, turn = 0; const v = new THREE.Vector3();
    const lake = {
        toy, rodTip: V(LAKE.rod.tip), lineTo: null, buoys, raft: { at: raft.position, get towed() { return towed; }, tow(on) { towed = on; sea.load = on ? 0.38 : 0; rope.visible = on; if (on) playNote(64); } },
        plane: {
            back(i) { const m = toy.lost[i]; m.visible = true; rigged = 1; sparkle(toy.group.position, GOLD, 30); playNote([67, 71, 76][i]); },
            launch() { launched = launched || 0.001; }, fly() { aloft = aloft || 0.001; }, get aloft() { return aloft > 0; },
        },
        next(i) { buoys.forEach((b, k) => { b.lit = k === i; }); }, rang() { ring = 1; playNote(88); playNote(93, 0.6); }, reel(k) { turn = k; },
        wash: (p, r) => !vehicle() && p.y - r < level(p.x, p.z) - 3,
        step(s) {
            t += s; const dt = s * TARGET_FPS;
            ring = Math.max(0, ring - s * 0.6); bell.rotation.z = Math.sin(t * 24) * 0.7 * ring; reel.rotation.x += s * turn * 9;
            const tip = lake.rodTip, end = lake.lineTo ?? lure.position; stretch(line, tip, end, lake.lineTo ? 1.1 : 0.6);
            lure.visible = !lake.lineTo; lure.position.y = level(lure.position.x, lure.position.z) + Math.sin(t * 1.7) * 1.4; lure.rotation.z = Math.sin(t * 1.1) * 0.12;
            for (const b of buoys) { b.m.position.y = level(b.at.x, b.at.z); b.m.rotation.set(Math.sin(t * 1.3 + b.at.x) * 0.1, 0, Math.cos(t * 1.1 + b.at.z) * 0.1); if (b.lit) emit(GLOW, b.at.x, b.m.position.y + 78, b.at.z, { life: 0.08, s0: 30 + 14 * Math.sin(t * 6), s1: 36, color: GOLD, glow: 1, a: 0.8 }); }
            // The raft: it drifts after the rope, never past it
            if (towed && !state._playerDown) { _v.subVectors(plane.position, raft.position).setY(0); const d = _v.length(); if (d > 118) { _v.divideScalar(d); v.addScaledVector(_v, Math.min(1.6, (d - 118) * 0.02) * dt * 0.12); raft.rotation.y = turnBy(raft.rotation.y, Math.atan2(_v.x, _v.z), 0.03 * dt); } }
            v.multiplyScalar(Math.pow(0.965, dt)); raft.position.addScaledVector(v, dt); raft.position.x = Math.max(-780, Math.min(780, raft.position.x)); raft.position.z = Math.max(-345, Math.min(720, raft.position.z));
            const sway = [Math.sin(t * 1.2) * 0.025, Math.cos(t * 0.9) * 0.03]; raft.position.y = level(raft.position.x, raft.position.z) + 1; raft.rotation.x = sway[0]; raft.rotation.z = sway[1];
            if (rope.visible) { _w.set(0, 6, 76).applyEuler(raft.rotation).add(raft.position); _from.set(0, 5, -17).applyQuaternion(plane.quaternion).add(plane.position); stretch(rope, _w, _from, 1.3); rope.visible = towed && !state._playerDown; } else if (towed && !state._playerDown) rope.visible = true;
            // The seaplane: on the slip, on its raft, in the air
            rigged = Math.max(0, rigged - s); const g = toy.group; if (toy.lost[0].visible) toy.lost[0].rotation.z += s * (aloft ? 32 : 1.4 + 20 * rigged); if (toy.lost[1].visible) toy.lost[1].rotation.y += s * (aloft ? 3 : 0.8);
            if (!launched) g.position.y = slip.y + Math.abs(Math.sin(rigged * 9)) * 9 * rigged;
            else if (!aloft) { launched = Math.min(1, launched + s / 1.6); const k = ease(launched); g.position.lerpVectors(slip, _w.copy(raft.position).setY(raft.position.y + 13), k); g.position.y += Math.sin(k * Math.PI) * 70; g.rotation.set(raft.rotation.x * k, 0.5 + (raft.rotation.y - 0.5) * k, raft.rotation.z * k); }
            else { aloft = Math.min(60, aloft + s); const a = aloft * 0.32, r = 560 * Math.min(1, aloft / 5), k = Math.min(1, aloft / 4); _w.set(Math.sin(a) * r * 1.1, W + 380 + 40 * Math.sin(aloft * 0.7), Math.cos(a) * r * 0.9); _v.copy(g.position); g.position.lerp(_w, Math.min(1, s * (0.25 + k))); _v.subVectors(g.position, _v); if (_v.lengthSq() > 1e-4) { g.rotation.y = turnBy(g.rotation.y, Math.atan2(_v.x, _v.z), 2.4 * s); g.rotation.x = -0.2 * (1 - k); g.rotation.z = -0.32 * k; } }
            // Fish; dragonflies; rings where something came up for a fly
            const p = plane.position; school.forEach((f, i) => { const [cx, cz] = shoals[f.k]; f.a += s * (0.22 + 0.5 * f.away) * (f.k === 1 ? -1 : 1); f.away = Math.max(0, f.away - s * 0.5); _w.set(cx + Math.sin(f.a) * f.r, F + f.y + 12 * Math.sin(t * 0.6 + i), cz + Math.cos(f.a) * f.r * 0.7); if (_w.distanceToSquared(p) < 90 ** 2) f.away = 1; if (f.away > 0) { _v.subVectors(_w, p).setLength(50 * f.away); _w.add(_v); _w.y = Math.min(W - 12, Math.max(F + 14, _w.y)); }
                _v.subVectors(_w, f.p); f.p.lerp(_w, Math.min(1, s * 3)); const way = Math.atan2(_v.x, _v.z) + Math.sin(t * 9 + i) * 0.14; _q.setFromEuler(_e.set(0, way, 0)); fish.setMatrixAt(i, _m.compose(f.p, _q, _w.set(f.s * 0.35, f.s * 0.75, f.s * 1.9))); _from.set(0, 0, -f.s * 2).applyQuaternion(_q).add(f.p); _q.setFromEuler(_e.set(0, way + Math.sin(t * 9 + i) * 0.5, 0)); fins.setMatrixAt(i, _m.compose(_from, _q, _w.set(f.s * 0.12, f.s * 0.7, f.s * 0.6))); }); fish.instanceMatrix.needsUpdate = fins.instanceMatrix.needsUpdate = true;
            if (Math.random() < s * 0.7) { const x = rnd(-700, 700), z = rnd(-300, 650); emit(RING, x, level(x, z) + 2, z, { life: 1.6, s0: 3, s1: 44, color: FOAM, a: 0.4 }); }
            if (Math.random() < s * 2) { const x = rnd(-700, 700), z = rnd(-700, 700); emit(GLOW, x, W + rnd(20, 120), z, { vx: rnd(-30, 30), vy: rnd(-6, 12), vz: rnd(-30, 30), life: 2.2, s0: 2, s1: 3, color: [1, 0.98, 0.8], glow: 1, a: 0.7 }); }
            if (Math.random() < s * 1.6) bubbles({ x: rnd(-600, 600), y: F + 6, z: rnd(-600, 600) }, 4, { life: 4 });
        },
    };
    return lake;
}
const UP = new THREE.Vector3(0, 1, 0);
const turnBy = (a, b, k) => { const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + Math.max(-k, Math.min(k, d)); };

// --- Crayfish -------------------------------------------------------------------------------------------------------------
export function spawnCrayfish(lake) {
    ownShot('pebble', { r: 4.2, make: M.pebble });
    return LAKE.crayfish.map(([x, z], i) => {
        const { group, claws, tail } = M.crayfish(); dress(group); group.scale.setScalar(1.25); group.position.copy(V([x, 1, z])); shapeOf(group); let t = i * 2, wait = 90 + i * 40, load = 0; const home = group.position.clone();
        return makeUnit({ group, name: 'Crayfish', hp: 60, color: '#ff8a5a', radius: 26, labelY: 40, think(au, dt) {
            const s = dt / TARGET_FPS; t += s; _w.set(home.x + Math.sin(t * 0.5) * 46, home.y, home.z + Math.sin(t * 0.8) * 34); const d = _w.distanceTo(group.position); group.position.lerp(_w, Math.min(1, 1.4 * s)); if (d > 1 && Math.random() < s * 7) emit(PUFF, group.position.x, F + 5, group.position.z, { vy: 9, life: 1.4, s0: 4, s1: 15, color: [0.72, 0.66, 0.5], a: 0.35 });
            turnTo(group, headingToPlayer(group), 0.045 * dt); tail.rotation.x = 0.15 + 0.15 * Math.sin(t * 3); claws.forEach((c, k) => { c.rotation.y = (k ? 1 : -1) * (0.1 + 0.12 * Math.sin(t * 2 + k)); c.rotation.x = -(load && k === 1 ? 1.1 * load : 0.1); });
            if (load) { load = Math.min(1, load + 0.035 * dt); if (load < 1) return; load = 0; _from.set(16, 44, 40).applyEuler(group.rotation).add(group.position); const at = aimPoint(_from, 0.72); shoot(_from, at, { toy: 'pebble', speed: 0.72, damage: 7, spread: 0.03 }); bubbles(_from, 6); _playKeyClick(); wait = 150 + rnd(0, 60); return; }
            if ((wait -= dt) > 0) return; _from.copy(group.position).y += 46; if (vehicle() && sees(_from, 380)) load = 0.01; else wait = 25;
        } });
    });
}

// --- The paper fleet --------------------------------------------------------------------------------------------------------
export function spawnFleet(lake, n, from = 0) {
    ownShot('wad', { r: 5, make: M.wad });
    return Array.from({ length: n }, (_, i) => {
        const [x, z] = LAKE.paper[(i + from) % LAKE.paper.length], { body, soaked } = M.paperBoat(i), group = new THREE.Group(); group.add(body); group.scale.setScalar(1.15); group.position.set(x, W, z); shapeOf(group); let t = i * 1.7, wait = 140 + i * 35, hold = 0;
        const unit = makeUnit({ group, name: 'Paper boat', hp: 40, color: '#f4eeda', radius: 34, labelY: 62, think(au, dt) {
            const s = dt / TARGET_FPS, to = state._playerDown ? lake.raft.at : plane.position; t += s; const a = t * 0.3 + i / n * TAU; _w.set(to.x + Math.sin(a) * 190, 0, to.z + Math.cos(a) * 190); _v.subVectors(_w, group.position).setY(0); const d = _v.length(); turnTo(group, Math.atan2(_v.x, _v.z), 0.022 * dt); const go = Math.min(0.62, d * 0.01) * dt; group.position.x += Math.sin(group.rotation.y) * go; group.position.z += Math.cos(group.rotation.y) * go;
            for (const [rx, rz, r] of LAKE.islets) { const ex = group.position.x - rx, ez = group.position.z - rz, q = Math.hypot(ex, ez); if (q < r + 40) { group.position.x = rx + ex / q * (r + 40); group.position.z = rz + ez / q * (r + 40); } }
            group.position.z = Math.max(-310, group.position.z); group.position.y = level(group.position.x, group.position.z) + 3; group.rotation.x = Math.sin(t * 1.5) * 0.06; group.rotation.z = Math.cos(t * 1.2) * 0.09;
            // The wad stands on the deck before it flies
            if (hold > 0) { emit(GLOW, group.position.x, group.position.y + 52, group.position.z, { life: 0.07, s0: 8 + 14 * (1 - hold), s1: 20, color: PAPER, a: 0.9 }); if ((hold -= 0.03 * dt) > 0) return; _from.copy(group.position).y += 52; const at = aimPoint(_from, 0.78); shoot(_from, at, { toy: 'wad', speed: 0.78, damage: 7, spread: 0.04 }); _playToyGun('cork'); wait = 170 + rnd(0, 60); return; }
            if ((wait -= dt) > 0) return; _from.copy(group.position).y += 52; if (sees(_from, 400)) hold = 1; else wait = 25;
        } });
        unit.drop = () => { const m = soaked; m.position.copy(group.position); m.rotation.y = group.rotation.y; m.scale.setScalar(1.15); world.add(m); clearWreck(unit); burst(group.position, 16, { color: PAPER, v: 60 }); splash(group.position.x, group.position.z, 0.5); let k = 0; unit.sink = s => { if (k > 7) return; k += s; m.position.y = level(m.position.x, m.position.z) - k * k * 0.9; if (k > 7) world.remove(m); }; };
        return unit;
    });
}

// --- The Wobbler --------------------------------------------------------------------------------------------------------------
const HEAD = 420, HOOK = 75, RING_HP = 110, HANG = 11;
export function spawnWobbler(lake) {
    ownShot('lead', { r: 5.6, make: M.shotLead, straight: true });
    const { group, pieces, jaw, throat } = M.wobbler(), D = M.WOBBLER, [head, middle, tail] = pieces; dress(group); shapeOf(group); group.position.set(-420, W - 90, 300); group.rotation.order = 'YXZ';
    let t = 0, rise = 0, mode = 'swim', a = 2, k = 0, wait = 60, hung = 0, volley = 0, bites = 0, gone = 0, gape = 0, hops = 0; const from = new THREE.Vector3(), to = new THREE.Vector3(), was = new THREE.Vector3(), up = () => mode === 'leap' && group.position.y > level(group.position.x, group.position.z) - 10;
    const hooks = pieces.map((m, i) => mount({ parent: m, mesh: M.treble(), at: D.hooks[i], scale: 1.25, name: 'Treble hook', hp: HOOK, color: '#dfe8ee', radius: 32, labelY: -60, open: () => up() })), rings = [0, 1].map(i => mount({ parent: pieces[i], mesh: M.ring(), at: i ? [0, 0, -41] : [0, 0, -61], scale: 1.1, name: 'Ring', hp: RING_HP, color: '#ffd27a', radius: 34, labelY: 34, open: () => mode === 'hang' })), share = shaken(hooks, 0.3), pull = shaken(rings, 0.3);
    const left = list => list.filter(o => o.alive).length, clang = () => { for (let i = 0; i < 2; i++) emit(SPARK, group.position.x + rnd(-30, 30), group.position.y + rnd(-30, 30), group.position.z + rnd(-60, 60), { vx: rnd(-50, 50), vy: rnd(10, 60), vz: rnd(-50, 50), life: 0.35, s0: 3, s1: 1, color: GOLD, glow: 1 }); };
    const bellAt = V(LAKE.rod.bell), pulls = trigger({ at: bellAt, r: 46, by: 'both', label: 'bell', onSet() { lake.rang(); lake.reel(1); mode = 'haul'; k = 0; from.copy(group.position); splash(from.x, from.z, 1.6); banner('It bites!', 'Grandpa\'s reel hauls it in. Shoot the two rings that hold its pieces together.') ; } });
    const swimY = () => level(group.position.x, group.position.z) - 46;
    /** What hangs from the rod is bent, what swims bends from side to side. */
    const bend = () => { const w = Math.sin(t * (mode === 'hang' ? 5 : 7)) * (mode === 'hang' ? 0.1 : 0.2); if (fight.index < 2) { head.rotation.y = w; middle.rotation.y = -w * 0.7; tail.rotation.y = -w * 2.4; middle.position.x = -Math.sin(w) * 20; tail.position.x = Math.sin(w) * 44; } };
    const seat = () => { group.updateMatrixWorld(true); for (const o of hooks) o.seat(); for (const o of rings) o.seat(); };
    const spit = (n, fan) => { _from.set(0, -6, 70).applyMatrix4(head.matrixWorld); const at = aimPoint(_from, 0.85, 0.7); for (let i = 0; i < n; i++) shoot(_from, at, { toy: 'lead', speed: 0.85, damage: 8, spread: 0.025, turn: (i - (n - 1) / 2) * fan }); _playToyGun('cork'); emit(GLOW, _from.x, _from.y, _from.z, { life: 0.2, s0: 14, s1: 34, color: [1, 0.7, 0.4], glow: 1 }); };
    const face = (dt, rate = 0.05) => { _v.subVectors(group.position, was); if (_v.lengthSq() > 0.001) { group.rotation.y = turnBy(group.rotation.y, Math.atan2(_v.x, _v.z), rate * dt); return Math.atan2(_v.y, Math.hypot(_v.x, _v.z)); } return 0; };
    /** Round and round below the surface, the red fin just out of it; then a leap that passes where the plane is. */
    function swim(s, dt) {
        a += s * 0.5; _w.set(plane.position.x * 0.55 + Math.sin(a) * 230, 0, plane.position.z * 0.55 + 60 + Math.cos(a) * 200); _w.z = Math.max(-240, _w.z); group.position.x += Math.max(-1.7, Math.min(1.7, (_w.x - group.position.x) * 0.03)) * dt; group.position.z += Math.max(-1.7, Math.min(1.7, (_w.z - group.position.z) * 0.03)) * dt; group.position.y = near(group.position.y, swimY(), 1.6 * dt); face(dt); group.rotation.x = near(group.rotation.x, 0, 0.04 * dt); group.rotation.z = 0;
        if (Math.random() < s * 26) { const y = level(group.position.x, group.position.z) + 2; emit(PUFF, group.position.x + rnd(-10, 10), y, group.position.z + rnd(-10, 10), { vx: rnd(-20, 20), vy: 14, vz: rnd(-20, 20), g: 40, life: 1.1, s0: 5, s1: 14, color: FOAM, a: 0.6 }); }
    }
    /** The water tells where it will come up. */
    function boil(dt) { for (let i = 0; i < 2 * dt; i++) { const b = rnd(0, TAU), q = rnd(0, 46), x = group.position.x + Math.sin(b) * q, z = group.position.z + Math.cos(b) * q; emit(PUFF, x, level(x, z) + 2, z, { vy: rnd(30, 80), g: 120, life: 0.9, s0: 4, s1: 13, color: FOAM, a: 0.7, glow: 0.4 }); } }
    function leapFrom() { const y = level(group.position.x, group.position.z); from.copy(group.position).setY(y - 50); _v.copy(plane.position).sub(group.position).setY(0); const d = Math.min(300, Math.max(160, _v.length() * 1.5)); if (_v.lengthSq() < 1) _v.set(0, 0, 1); to.copy(from).addScaledVector(_v.normalize(), d); to.x = Math.max(-520, Math.min(520, to.x)); to.z = Math.max(-240, Math.min(560, to.z)); mode = 'leap'; k = 0; bites++; splash(from.x, from.z, 1.5); playScreech('gull'); }
    const unit = makeUnit({ group, name: 'The Wobbler', hp: HEAD, color: '#ffb84a', xp: 400, boss: true, radius: 60, resist: n => { if (fight.index === 0) share.add(n); else if (fight.index === 1) pull.add(n); const got = fight.take(n); if (!got) clang(); return got; },
        think(au, dt) {
            const s = dt / TARGET_FPS; t += s; was.copy(group.position);
            if (rise < 1) { rise = Math.min(1, rise + s / 2.2); swim(s, dt); if (rise >= 1) { leapFrom(); playBossRoar(); } }
            else if (fight.index === 2) skip(s, dt);
            else if (mode === 'swim') { swim(s, dt); if (state._playerDown) wait = Math.max(wait, 60); if (fight.index === 0 && wait < 50) boil(dt); if ((wait -= dt) <= 0 && fight.index === 0) { leapFrom(); wait = 120; } else if (fight.index === 1 && wait <= 0 && !state._playerDown) { spitUp(); wait = between(130); } }
            else if (mode === 'leap') { const before = k; k = Math.min(1, k + s / 3.1); group.position.lerpVectors(from, to, k); group.position.y += Math.sin(k * Math.PI) * 300; const tilt = face(dt, 0.09); group.rotation.x = near(group.rotation.x, -tilt * 0.8, 0.06 * dt); group.rotation.z = Math.sin(t * 3) * 0.25; if (before < 0.42 && k >= 0.42 && !state._playerDown) spit(3, 0.13); if (Math.random() < s * 40) emit(PUFF, group.position.x + rnd(-20, 20), group.position.y - 20, group.position.z + rnd(-20, 20), { vy: -30, g: 200, life: 0.9, s0: 3, s1: 7, color: FOAM, a: 0.6 }); if (k >= 1) { splash(group.position.x, group.position.z, 1.7); mode = 'swim'; } }
            else if (mode === 'haul' || mode === 'hang') hang(s, dt);
            bend(); lake.lineTo = fight.index < 2 && (mode === 'haul' || mode === 'hang') ? _hook.set(...D.line).applyMatrix4(head.matrixWorld) : null; seat();
        } });
    /** From below, through the surface: the shots come from a boil on the water. */
    function spitUp() { _from.set(group.position.x, level(group.position.x, group.position.z) + 6, group.position.z); splash(_from.x, _from.z, 0.6); const at = aimPoint(_from, 0.8); for (const q of [-0.1, 0.1]) shoot(_from, at, { toy: 'lead', speed: 0.8, damage: 7, spread: 0.03, turn: q }); }
    /** Up out of the water nose first, to the tip of the rod; there it struggles until the drag gives. */
    function hang(s, dt) {
        const top = _w.copy(lake.rodTip).setY(lake.rodTip.y - 128);
        if (mode === 'haul') { k = Math.min(1, k + s / 1.7); const e = ease(k); group.position.lerpVectors(from, top, e); group.rotation.x = -Math.PI / 2 * e; if (Math.random() < s * 60) emit(PUFF, group.position.x + rnd(-24, 24), group.position.y - 90 * e, group.position.z + rnd(-24, 24), { vy: -20, g: 230, life: 1, s0: 3, s1: 8, color: FOAM, a: 0.7 }); if (k >= 1) { mode = 'hang'; hung = HANG; lake.reel(0); wait = 60; } return; }
        hung -= s; group.position.set(top.x + Math.sin(t * 2) * 14, top.y + Math.sin(t * 3.1) * 6, top.z + Math.cos(t * 1.7) * 12); group.rotation.set(-Math.PI / 2 + Math.sin(t * 2.6) * 0.12, group.rotation.y + s * 0.5, 0);
        if ((wait -= dt) <= 0 && !state._playerDown) { _from.copy(group.position).y += 70; const at = aimPoint(_from, 0.75, 0.5), n = ++volley % 3 ? 2 : 7; for (let i = 0; i < n; i++) shoot(_from, at, { toy: 'lead', speed: 0.75, damage: 7, spread: 0.04, turn: (i - (n - 1) / 2) * 0.16 }); _playToyGun('cork'); wait = between(85); }
        if (hung > 0) return; mode = 'swim'; wait = 70; group.rotation.x = 0; splash(group.position.x, group.position.z, 1.6); group.position.y = W - 60; banner('It has torn itself loose', 'Ring the bell on the rod again.');
    }
    /** The head by itself: long hops after the plane, and at the top of each its mouth is open. */
    function skip(s, dt) {
        k += s / 1.9; if (k >= 1 || !hops) { k = 0; hops++; splash(group.position.x, group.position.z, 0.9); from.copy(group.position).setY(W); _v.copy(plane.position).sub(from).setY(0); if (state._playerDown || _v.length() < 60) _v.set(Math.sin(hops * 2), 0, Math.cos(hops * 2)).multiplyScalar(200); to.copy(from).addScaledVector(_v.normalize(), 210).setY(W); to.x = Math.max(-560, Math.min(560, to.x)); to.z = Math.max(-250, Math.min(600, to.z)); gone = 0; }
        group.position.lerpVectors(from, to, k); group.position.y = W + 6 + Math.sin(k * Math.PI) * 135; _v.copy(plane.position).sub(group.position); group.rotation.y = turnBy(group.rotation.y, Math.atan2(_v.x, _v.z), 0.07 * dt); group.rotation.x = near(group.rotation.x, -Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) * 0.8, 0.05 * dt); group.rotation.z = Math.sin(t * 9) * 0.12;
        gape = near(gape, k > 0.12 && k < 0.86 ? 1 : 0, 0.08 * dt); jaw.rotation.x = 0.95 * gape; throat.visible = gape > 0.1; if (k > 0.45 && !gone && !state._playerDown) { gone = 1; spit(hops % 3 ? 2 : 5, 0.14); }
    }
    const hurt = shaken([{ at: group.position, get alive() { return unit.hp > 0 && fight.index === 2; }, get unit() { return unit; } }], 0.5), leave = m => { m.getWorldPosition(_v); world.attach(m); burst(_v, 14, { color: RED, v: 80 }); drift.push({ m, k: 0 }); }, drift = [];
    const fight = phases(() => unit.hp, [
        { note: () => (up() ? tr`It is in the air. Shoot off its hooks now! Hooks left: ${left(hooks)}.` : tr`Under water nothing reaches it. Wait until it leaps, and then shoot off its hooks. Hooks left: ${left(hooks)}.`), done: () => rise >= 1 && !left(hooks), aim: () => (up() ? nearest(hooks)?.at ?? group.position : _w.copy(group.position).setY(W + 90)) },
        { title: 'It has nothing left to bite with', sub: 'It is still on the line. Ring the bell on the tip of grandpa\'s rod, and the reel will pull it out of the water.', enter() { wait = 140; if (mode === 'swim') pulls.arm(); }, step(dt) { if (mode === 'swim' && !pulls.armed) pulls.arm(); pulls.step(dt); }, done: () => !left(rings), trigger: () => (pulls.armed ? { at: pulls.at, by: 'fly' } : null), note: () => (mode === 'hang' ? tr`It hangs on the line. Shoot the rings between its pieces, before it gets loose. You have ${Math.ceil(Math.max(0, hung))} s.` : mode === 'haul' ? 'Up it comes…' : 'Ring THE BELL on the tip of grandpa\'s rod: fly through it or shoot it.'), aim: () => (pulls.armed ? pulls.at : nearest(rings)?.at ?? group.position) },
        { title: 'The line has snapped!', sub: 'Only its head is left, and it skips over the water. Wait until it opens its mouth, and fire into it.', floor: 0, open: () => gape > 0.35, enter() { pulls.rest(); lake.reel(0); lake.lineTo = null; _v.set(0, 0, 84).applyMatrix4(group.matrixWorld); const at = _v.clone(); leave(middle); leave(tail); group.position.copy(at); head.position.set(0, 0, 0); head.rotation.set(0, 0, 0); group.rotation.x = 0; shapeOf(group); createExplosion(at, 1); playGlass(0.8); playBossRoar(); mode = 'skip'; k = 0; hops = 0; }, note: () => (gape > 0.35 ? 'Its mouth is open: FIRE!' : 'It is wood all round, and shots do nothing. Wait until it opens its mouth.'), aim: () => group.position },
    ]);
    seat();
    return { unit, fight, hooks, rings, bites: () => bites, bell: pulls, mode: () => mode, up, gape: () => gape,
        tick(dt) { const s = dt / TARGET_FPS; if (unit.hp > 0) { share.step(); pull.step(); if (fight.index === 2) hurt.step(); fight.step(dt); } for (const o of drift) { o.k += s; o.m.position.y = near(o.m.position.y, level(o.m.position.x, o.m.position.z) - 8, (1 + 5 * o.k) * dt); o.m.rotation.z += (1.4 - o.m.rotation.z) * Math.min(1, s); } },
        end() { pulls.dispose(); lake.lineTo = null; lake.reel(0); splash(group.position.x, group.position.z, 1.5); burst(group.position, 40, { kind: SPARK, color: GOLD, v: 190, glow: 1, s0: 6, s1: 2 }); emit(RING, group.position.x, group.position.y, group.position.z, { life: 0.8, s0: 20, s1: 190, color: GOLD, glow: 1 }); },
        maxHp: HEAD + 3 * HOOK + 2 * RING_HP, hp: () => Math.max(0, unit.hp) + [...hooks, ...rings].reduce((n, o) => n + Math.max(0, o.unit.hp), 0), angry: () => fight.index > 0 };
}
const _hook = new THREE.Vector3();
