/**
 * What goes on on the cellar's railway whatever the stage: levers, glowing arrows, wagons, the mice, the clock, and a collision.
 * railLate.js has the Late One, railway.js the stages.
 *
 *   createLine()        → the room's state (run.room.rail): {
 *       net, wagons: [{ kind, m, train, v, state: 'waits' | 'hooked' | 'stolen' }], mice, late (railLate.js), cranes, plates
 *       home            the station one comes back to; bump(title, sub, after) a collision: the train starts again from a station
 *       held            is everything standing still just now, after one?
 *       runs            does the station clock run?
 *       step(dt, s) }
 *   chase(v, gap, want, lead, top, dt)      the speed of somebody who keeps `want` behind whoever runs at `lead`
 *   clear(node)         is nobody of ours on those points, nor about to be, nor only just past them? Whoever comes out of a siding waits for that
 *   toward(v, to, by), say(kind), puffAt(train, back, …)      small helpers
 */
import { _playTrain } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';
import { PUFF, SPARK, emit } from '../../effects/particles.js';
import { addShake } from '../../effects/shake.js';
import { CAR, rig, seat } from '../../player/vehicles/train.js';
import { bake, kitMaterial } from '../../core/meshkit.js';
import { beyond, createTrain, gap, look } from '../../sim/rails.js';
import { banner } from '../hud.js';
import { CLOCK } from './railLook.js';
import { DEAD_ENDS, GAP, HIGH, LOOPS, STATIONS, WAGONS } from './railwayMap.js';
import * as M from './railModels.js';
import { createLate } from './railLate.js';
import { rnd } from './spaceKit.js';

const F = groundLevel, _p = {}, _q = {}, _c = new THREE.Color(), _m = new THREE.Matrix4(), _r = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
export const toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
export const chase = (v, gap_, want, lead, top, dt) => toward(v, gap_ === null ? top : Math.max(0, Math.min(top, lead + (gap_ - want) * 0.018)), 0.075 * dt);
export const clear = (node, reach = 1600) => !rig.train.under(node) && !look(rig.net, rig.train, 1, reach).nodes.some(q => q.node === node) && !look(rig.net, rig.train, -1, 130).nodes.some(q => q.node === node);
export const steam = (at, up, n, { v = 26, s1 = 18, color = [0.95, 0.95, 0.97], a = 0.5, life = 1.5 } = {}) => { for (let i = 0; i < n; i++) emit(PUFF, at.x + rnd(-6, 6), F + at.y + up + rnd(-4, 4), at.z + rnd(-6, 6), { vx: rnd(-v, v), vy: rnd(0.4, 1.4) * v, vz: rnd(-v, v), life: life * rnd(0.7, 1.2), s0: 4, s1, drag: 1.4, color, a }); };
export const sparks = (at, n) => { for (let i = 0; i < n; i++) emit(SPARK, at.x, F + at.y + 12, at.z, { vx: rnd(-90, 90), vy: rnd(20, 110), vz: rnd(-90, 90), g: 190, life: rnd(0.3, 0.7), s0: 2.4, color: [1, 0.82, 0.4] }); };

// --- Points and arrows ----------------------------------------------------------------------------------------------------------------------------
const ARROWS = 15, WHITE = new THREE.Color(0xfff2c0), GREEN = new THREE.Color(0x58e07a), GREY = new THREE.Color(0x39404a);
function createSigns(net) {
    const levers = Object.values(net.points).map(node => {
        const m = M.lever(), [id, end] = node.stem, t = net.tracks[id]; t.at(end ? t.length : 0, _p); const legs = node.legs.map(([track, e]) => { const q = net.tracks[track]; q.at(e ? q.length - 46 : 46, _q); return Math.atan2(_q.x - _p.x, _q.z - _p.z); });
        const off = Math.sign(Math.sin(legs[1] - legs[0])) || 1, x = _p.x - Math.cos(legs[0]) * 27 * off, z = _p.z + Math.sin(legs[0]) * 27 * off; m.root.position.set(x, F, z); scene.add(m.root);
        return { node, m, legs, at: { x: _p.x, y: _p.y, z: _p.z }, yaw: legs[0] };
    });
    const mesh = new THREE.InstancedMesh(M.chevronGeo(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }), ARROWS); mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh); for (let i = 0; i < ARROWS; i++) mesh.setColorAt(i, WHITE);
    const ring = M.ring(); ring.renderOrder = 2; scene.add(ring); let t = 0;
    return {
        levers, at: node => levers.find(l => l.node === node).at,
        step(dt) {
            t += dt; const pick = rig.pick;
            for (const l of levers) {
                const to = l.legs[l.node.set], d = Math.atan2(Math.sin(to - l.yaw), Math.cos(to - l.yaw)); l.yaw += d * Math.min(1, 0.25 * dt); const mine = pick?.node === l.node;
                l.m.disc.rotation.set(Math.PI / 2, l.yaw, 0); l.m.disc.position.y = 27 + (mine ? Math.sin(t * 0.15) * 2 : 0); l.m.disc.scale.setScalar(mine ? 1.5 : 1); l.m.disc.material.emissive.copy(l.node.locked ? GREY : l.node.set ? GREEN : WHITE);
            }
            ring.visible = !!pick; if (pick) { const { x, y, z } = this.at(pick.node), wait = pick.armed || rig.armed; ring.position.set(x, F + y + 7, z); ring.scale.setScalar(1 + 0.1 * Math.sin(t * 0.2)); ring.material.color.set(rig.armed ? 0xfff27a : pick.why === 'chaser' || pick.why === 'meets' ? 0xff9a3c : wait ? 0xfff27a : 0x7dffa0); }
            // Where we are going: ahead, or backwards once the brake is on again
            const back = rig.v < -0.05 || (rig.v < 0.05 && pick?.why === 'behind'), sign = back ? -1 : 1; let n = 0;
            for (let i = 0; i < ARROWS; i++) { const d = 26 + i * 32 + (t * 0.7) % 32, at = beyond(net, rig.train, sign, d, _p); if (!at) break; const k = 1 - i / ARROWS * 0.55; mesh.setMatrixAt(n, _m.compose(_v.set(at.x, F + at.y + 5.5, at.z), _r.setFromEuler(_e.set(0, at.h, 0)), _s.setScalar(k))); n++; }
            const dead = n < ARROWS; for (let i = 0; i < n; i++) mesh.setColorAt(i, _c.set(dead ? 0xff6a4a : back ? 0x8ad0ff : 0xffe27a)); mesh.count = n; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
        },
        hide(on) { mesh.visible = !on; },
    };
}

// --- The mice --------------------------------------------------------------------------------------------------------------------------------------
const CART = 40, FEAST = 60 * 15, UNHOOK = 60 * 2.8;
/** Two mice on a handcar. They come up from behind and unhook the last wagon; points thrown behind us send them to the cheese. */
function createMice(room) {
    const { net } = room, m = M.handcar(), train = createTrain(net, { track: 'f1', s: 455, dir: 1, length: CART }); scene.add(m.root); let pump = 0, wait = 0, squeak = 0;
    const me = {
        m, train, v: 0, mode: 'feast', load: null, fooled: 0, held: 0,
        /** They have smelt the wagons. */
        start() { if (me.mode === 'feast') { wait = 0; me.awake = true; } }, awake: false,
        /** They take fright, for good. */
        flee() { if (me.mode === 'gone' || me.mode === 'party') return; train.spot(20, _p); steam(_p, 20, 14, { color: [0.8, 0.76, 0.7] }); me.mode = 'gone'; m.root.visible = false; me.awake = false; },
        startle() { train.spot(0, _p); rig.train.spot(0, _q); if (me.mode === 'chase' && Math.hypot(_p.x - _q.x, _p.z - _q.z) < 520) { me.held = 50; _playTrain('squeak'); } },
        get after() { return me.awake && (me.mode === 'chase' || me.mode === 'unhook'); }, unhooked: 0,
        step(dt) {
            if (me.mode === 'gone') return; squeak -= dt; const f = train.track.id; let want = 0;
            if (me.mode === 'feast') { if (me.awake && (wait -= dt) <= 0 && clear(net.points[f.toUpperCase()])) me.mode = 'back'; }
            else if (me.mode === 'back') { want = -2.6; const node = look(net, train, 1, 400).nodes.find(q => q.facing && DEAD_ENDS.includes(q.node.id)); if (f[0] !== 'f' && node && node.d > 40) { node.node.set = 0; me.mode = 'chase'; } }
            else if (me.mode === 'chase') {
                const g = gap(net, train, 1, rig.train, 2600); if ((me.held -= dt) > 0) want = 0; else if (f[0] === 'f') want = 3.4; else want = g === null ? 4.6 : g > 520 ? 5 : Math.min(5, Math.max(1.4, rig.v + 0.62));
                if (g !== null && g < 300 && squeak <= 0) { squeak = 90; _playTrain('squeak'); }
                if (g !== null && g < 5 && f[0] !== 'f' && rig.cars.length) { me.mode = 'unhook'; me.unhooked = 0; banner('The mice have hold of your last wagon!', 'Throw the points behind you with [fire], while they are busy with the wagon.'); }
            } else if (me.mode === 'unhook') { // they hang on to it and work the hook
                want = rig.v; if (f[0] === 'f') { me.mode = 'chase'; } else if ((me.unhooked += dt) > UNHOOK) steal();
            } else if (me.mode === 'away') {
                want = -2.4; if (f[0] === 'w' && look(net, train, -1, 90).free < 40) { me.mode = 'party'; me.v = 0; _playTrain('bounce'); }
            }
            me.v = me.mode === 'unhook' ? want : toward(me.v, want, 0.08 * dt);
            const way = me.v * dt, gone = train.move(way);
            if (me.mode === 'chase' && train.track.id[0] === 'f' && gone < way - 0.01) { me.mode = 'feast'; wait = FEAST; me.v = 0; me.fooled++; _playTrain('bounce'); train.spot(0, _p); steam(_p, 14, 8, { color: [1, 0.86, 0.4] }); banner('Cheese! The mice have forgotten about you', ''); }
            const k = Math.abs(me.v); pump += (me.mode === 'party' || me.mode === 'feast' ? 0.05 : 0.09 + k * 0.05) * dt; const a = Math.sin(pump * 1.6) * (k > 0.05 || me.mode === 'unhook' ? 0.42 : 0.05);
            m.beam.rotation.x = a; m.mice.forEach((q, i) => { q.position.y = 15 + (i ? -1 : 1) * a * 8 + (me.mode === 'party' ? Math.abs(Math.sin(pump * 3 + i)) * 4 : 0); q.rotation.x = me.mode === 'feast' ? 0.25 + Math.sin(pump * 6 + i) * 0.12 : 0; }); m.roll(me.v * dt);
            seat(m.root, train, me.load ? CAR : 0, CART); if (me.load) { seat(me.load.root, train, 0, CAR - 6); me.load.roll?.(me.v * dt); }
        },
    };
    function steal() {
        const car = rig.unhook(); if (!car) { me.mode = 'chase'; return; }
        me.load = car; car.w.state = 'stolen'; train.length += CAR; train.settle(); train.move(CAR); me.mode = 'away'; me.v = 0; rig.v += 0.5; _playTrain('couple');
        const to = look(net, train, -1, 5000).nodes.find(q => q.facing && q.node.id[0] === 'W' && !q.node.locked && !room.wagons.some(w => w.state === 'waits' && w.train.track.id === q.node.id.toLowerCase())); if (to) to.node.set = 1;
        banner(...{ coal: ['There goes the coal!', 'Without it Zuzia is slower'], sand: ['There goes the sand!', 'Remember: from now on you brake twice as far'], sleeper: ['There goes the sleeping car!', 'Somebody will miss it tonight'] }[car.kind]);
    }
    return me;
}

// --- The room -----------------------------------------------------------------------------------------------------------------------------------------
export const HOMES = Object.freeze({ central: ['m2', 265], jam: ['m8', 560], potato: ['m11', 220] });
const FROZEN = 62;
export function createLine() {
    rig.lay(); const { net } = rig, curtain = document.getElementById('toybox-fade');
    const room = {
        net, home: 'central', runs: false, wagons: [], held: 0, plates: [], bumps: 0,
        /** Who runs into whom starts again from a station, the one farthest from the Late One. */
        bump(title, sub, after = null) {
            if (room.held > 0) return; room.held = FROZEN; room.after = after; room.bumps++; rig.v = 0; rig.train.spot(0, _p); sparks(_p, 26); steam(_p, 20, 10); addShake(0.8); _playTrain('crash'); banner(title, sub);
        },
        /** The station farthest away from a train. */
        haven(from) { from.spot(40, _p); const far = id => { const s = STATIONS.find(q => q.id === id); return Math.hypot(s.at[0] - _p.x, s.at[1] - _p.z); }; return Object.keys(HOMES).reduce((a, b) => (far(b) > far(a) ? b : a)); },
        near: node => signs.at(node),
        step(dt, s) {
            if (room.held > 0 && (room.held -= dt) <= 0) { room.held = 0; curtain?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], 1000); rig.put(...HOMES[room.home]); room.after?.(); room.after = null; }
            for (const node of Object.values(net.points)) if (node.locked && node.set !== (node.rest ?? 0) && ![rig.train, room.late.train, room.mice.train].some(q => q.under(node))) node.set = node.rest ?? 0;
            for (const w of room.wagons) if (w.state === 'waits') { if (w.v) { w.train.move(w.v * dt); w.v = toward(w.v, 0, 0.02 * dt); w.m.roll(w.v * dt); } seat(w.m.root, w.train, 0, CAR - 6); }
            if (room.held <= 0) { room.mice.step(dt); room.late.step(dt); }
            for (const c of room.cranes) c.step(dt);
            time += room.runs ? s * 60 : 0; const m = 11 * 60 + 52 + Math.min(8, time / 45); hour.rotation.z = -m / 720 * Math.PI * 2; minute.rotation.z = -m / 60 * Math.PI * 2;
            signs.step(dt);
        },
    };
    for (const id of ['SW', 'SE', 'OSW', 'OLD', 'MEND', 'OSE']) net.points[id].locked = true;
    for (const { kind, track, s } of WAGONS) { const m = M.wagon(kind); scene.add(m.root); room.wagons.push({ kind, m, v: 0, state: 'waits', train: createTrain(net, { track, s, dir: 1, length: CAR }) }); }
    // At the end of every siding: cheese before a heap of cushions
    room.ends = Object.fromEntries(['f1', 'f2', 'f3'].map((id, i) => { const t = net.tracks[id]; t.at(t.length, _p); const soft = M.cushions(i), cheese = M.cheese(); soft.position.set(_p.x + Math.sin(_p.h) * 22, F, _p.z + Math.cos(_p.h) * 22); soft.rotation.y = _p.h; cheese.position.set(_p.x + Math.cos(_p.h) * 34, F, _p.z - Math.sin(_p.h) * 34); cheese.rotation.y = _p.h + 0.6; scene.add(soft, cheese); return [id, { soft, cheese, hit: 0 }]; }));
    room.cranes = LOOPS.map(l => {
        const m = M.crane(); m.root.position.set(0, F, l.z); scene.add(m.root); let sway = 0; const node = net.points[l.out], c = { l, m, full: 1, x: 0, z: l.z, step(dt) { sway += dt; if (c.full < 1) c.full = Math.min(1, c.full + dt / (60 * 22)); const main = l.id === 'south' ? Math.PI : 0, to = node.set ? main + Math.PI : main, d = Math.atan2(Math.sin(to - m.arm.rotation.y), Math.cos(to - m.arm.rotation.y)); m.arm.rotation.y += d * 0.08 * dt; m.drop.visible = c.full >= 1; m.drop.position.y = 22 + Math.sin(sway * 0.06) * 2.5; } }; return c;
    });
    const [hour, minute] = M.hands(); for (const h of [hour, minute]) { h.position.set(CLOCK[0], F + CLOCK[1], CLOCK[2]); scene.add(h); } minute.position.z += 0.8; let time = 0;
    const signs = createSigns(net); room.signs = signs; room.mice = createMice(room); room.late = createLate(room);
    rig.onWhistle = () => room.mice.startle();
    return room;
}

/** The three plates become a span: they fly from `from` to the gap. → step(dt) → done? */
export function mend(room, from) {
    const plates = [0, 1, 2].map(i => { const m = M.plate(); m.position.copy(from).add(_v.set(0, 60 + i * 14, 0)); scene.add(m); return { m, a: m.position.clone(), b: new THREE.Vector3(GAP.x, F + HIGH - 10.5, GAP.z0 - 13.5 - i * 26.5), t: -i * 0.35 }; }), rails = [];
    for (const s of [-1, 1]) rails.push({ geo: new THREE.CylinderGeometry(1.3, 1.3, 84, 6), color: 0xc2c9d0, t: { x: GAP.x + s * 13, y: F + HIGH + 3, z: (GAP.z0 + GAP.z1) / 2, rx: Math.PI / 2 } }); for (let i = 0; i < 6; i++) rails.push({ geo: new THREE.BoxGeometry(36, 3, 6), color: 0x7a5232, t: { x: GAP.x, y: F + HIGH + 0.9, z: GAP.z0 - 6 - i * 13.6 } });
    const top = new THREE.Mesh(bake(rails), kitMaterial({ flatShading: false })); top.visible = false; scene.add(top); let done = false;
    return dt => {
        if (done) return true; let all = true;
        for (const p of plates) { p.t += dt / 55; const k = Math.max(0, Math.min(1, p.t)), e = k * k * (3 - 2 * k); p.m.position.lerpVectors(p.a, p.b, e).y += Math.sin(e * Math.PI) * 70; p.m.rotation.x = (1 - e) * 5; if (k < 1) all = false; else if (!p.down) { p.down = true; _playTrain('clank'); addShake(0.15); } }
        if (all) { done = true; top.visible = true; const { net } = room; net.link(['v1', 1], ['v0', 0]); net.link(['v0', 1], ['v2', 0]); _playTrain('couple'); }
        return done;
    };
}
export const isTrack = (train, ...first) => first.includes(train.track.id[0]);
