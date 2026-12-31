/**
 * What happens in the classroom, apart from the order it happens in (classroom.js): the bell, the hoops, the piles of books, and
 * the Globe.
 *
 *   createClass(scene)     → room
 *     room.step(s)         `s` seconds of the mission
 *     room.ring()          the school bell, and the clock starts
 *     room.gates[i]        { at, show(on), drop() }: the six hoops, then the two for a changed course (6: short cut, 7: detour)
 *     room.piles[i]        { down, at, topple(away) }: standing it is as hard as a wall (room.blocks(p, r)); it falls once, for good
 *     room.plates          of how many plates the globe's crust will be: what the race decides
 *     room.settle()        the race is over: hoops away, piles down, and the globe on the desk makes way for the real one (unless `keep`)
 *   spawnGlobe(room)       the boss: { unit, fight, tick(dt), … } as bosses.js asks of one (fight: phases.js)
 *        crust    plates with HP of their own: as many as the race left it
 *        mantle   turns by jerks, and has one slot: only through that can it be hurt
 *        core     the mantle gapes and closes again: while it is open, fly into the core
 * Every height is measured from the floor.
 */
import { playBossRoar, playGlass, playScreech, _playKeyClick } from '../../audio.js';
import { beginHits } from '../../combat/hits.js';
import { invalidateShape, shapeOf } from '../../combat/hitShapes.js';
import { groundLevel, TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { FIRE, PUFF, SPARK, emit, sparkle } from '../../effects/particles.js';
import { createExplosion } from '../../effects/effects.js';
import { plane } from '../../player/plane.js';
import { between } from '../../sim/bossPace.js';
import { state } from '../../state.js';
import { mount, nearest, phases, shaken } from '../phases.js';
import { aimPoint, makeUnit, sees, shoot } from '../toys.js';
import { trigger } from '../triggers.js';
import { CLASS, COURSE, PILES } from './classroomMap.js';
import * as M from './classroomModels.js';
import { classroomThings } from './classroomThings.js';

const F = groundLevel, TAU = Math.PI * 2, V = ([x, y, z]) => new THREE.Vector3(x, F + y, z);
const DUST = [0.93, 0.92, 0.86], LAVA = [1, 0.55, 0.15], ROCK = [0.45, 0.32, 0.24], PALE = [1, 0.95, 0.7];
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _from = new THREE.Vector3(), _q = new THREE.Quaternion();
const near = (a, b, rate) => a + Math.max(-rate, Math.min(rate, b - a)), rnd = (a, b) => a + Math.random() * (b - a), ease = k => k * k * (3 - 2 * k), scatter = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

export function createClass(scene) {
    const add = (m, at, ry = 0) => { m.position.copy(V(at)); m.rotation.y = ry; scene.add(m); return m; };
    add(M.bell(), CLASS.bell); const clapper = add(M.clapper(), [CLASS.bell[0] + 48, CLASS.bell[1] - 30, CLASS.bell[2] + 10]), [cx, cy, cz] = CLASS.clock, hands = [add(M.hand(0), [cx, cy, cz + 8]), add(M.hand(1), [cx, cy, cz + 11])];
    const globe = new THREE.Group(), balls = new THREE.Group(); globe.add(balls); balls.add(M.caps(), ...[0, 1, 2, 3].map(i => { const o = M.plate(4, i); o.mesh.position.set(...o.at); return o.mesh; })); globe.rotation.z = 0.41; globe.position.copy(V(CLASS.globe)); scene.add(globe); // (until it wakes)
    const spots = [...COURSE.gates, COURSE.short, COURSE.high], G = COURSE.gates, way = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]);
    const heads = [...G.map((g, i) => way(G[(i + 5) % 6], G[(i + 1) % 6])), way(G[1], G[4]), way(G[4], G[0])];
    const gates = spots.map((at, i) => { const m = add(M.gate(i, at[1]), at, heads[i]); m.visible = i < 6; let v = -1; return { m, at: V(at), show(on) { m.visible = on; }, drop() { if (v < 0) v = 0; }, step(s) { if (v < 0 || !m.visible) return; v += 700 * s; m.position.y -= v * s; m.rotation.z += s * 1.6; if (m.position.y < F + 40) { m.visible = false; for (let k = 0; k < 14; k++) emit(PUFF, m.position.x + rnd(-40, 40), F + 14, m.position.z + rnd(-40, 40), { vx: rnd(-40, 40), vy: rnd(5, 40), vz: rnd(-40, 40), life: 1, s0: 5, s1: 18, color: DUST, a: 0.5 }); } } }; });
    const piles = PILES.map((o, n) => {
        const [x, z] = o.at, { h } = M.BOOK, books = Array.from({ length: o.books }, (_, j) => { const m = add(M.book(j + n * 2), [x + (scatter(j + n * 40) - 0.5) * 16, h / 2 + j * h, z + (scatter(j + 9 + n * 40) - 0.5) * 14], (scatter(j + 5 + n * 40) - 0.5) * 0.6); return { m, from: m.position.clone(), ry: m.rotation.y, to: null, spin: 0 }; });
        let k = -1; const top = h * o.books;
        return {
            at: V([x, top * 0.72, z]), top, get down() { return k >= 0; },
            topple(away = false) {
                if (k >= 0) return; k = 0; const side = away && !!o.away, len = Math.hypot(...o.fall), fx = o.fall[0] / len, fz = o.fall[1] / len;
                books.forEach((b, j) => { // over the floor in rows of three with a few on top; or in a heap by the wall
                    const top = j >= 9, u = 60 + 118 * (top ? Math.floor((j - 9) / 2) + 0.5 : Math.floor(j / 3)), v = top ? (j % 2 - 0.5) * 122 : (j % 3 - 1) * 116, layer = side ? Math.floor(j / 3) : +top;
                    b.to = side ? new THREE.Vector3(x + o.away[0] + (j % 3 - 1) * 112 + (scatter(j) - 0.5) * 24, 0, z + o.away[1] + (scatter(j + 4) - 0.5) * 26) : new THREE.Vector3(x + fx * u - fz * v, 0, z + fz * u + fx * v);
                    b.to.y = F + h / 2 + 1 + layer * (h + 0.6) + (j % 3) * 0.2; b.spin = (scatter(j + 7) - 0.5) * 0.36 - b.ry + Math.atan2(fx, fz) * +!side; b.roll = Math.round(rnd(1, 2)) * TAU / 2;
                });
                playBossRoar();
            },
            step(s) {
                if (k < 0 || k >= 1) return; k = Math.min(1, k + s / 1.3);
                books.forEach((b, j) => { const t = Math.max(0, Math.min(1, (k * 1.5 - (1 - j / books.length) * 0.5))), e = t * t; b.m.position.lerpVectors(b.from, b.to, t); b.m.position.y = b.from.y + (b.to.y - b.from.y) * e; b.m.rotation.set(b.roll * ease(t), b.ry + b.spin * t, 0); });
                if (k >= 1) { playGlass(0.2); for (let i = 0; i < 40; i++) { const b = books[i % books.length].to; emit(PUFF, b.x + rnd(-40, 40), F + rnd(5, 30), b.z + rnd(-40, 40), { vx: rnd(-50, 50), vy: rnd(8, 50), vz: rnd(-50, 50), drag: 1.2, life: 1.7, s0: 8, s1: 34, color: DUST, a: 0.45 }); } }
            },
        };
    });
    const things = classroomThings(scene); let ringing = 0, tick = 0, t = 0, clock = 0, timing = false;
    const room = {
        gates, piles, plates: 6, get clock() { return clock; },
        ring() { ringing = 1.6; tick = 0; timing = true; clock = 0; }, stop() { timing = false; ringing = 0.8; },
        settle(keep = false) { timing = false; globe.visible = keep; for (const g of gates) g.show(false); for (const o of piles) o.topple(true); },
        blocks: (q, r) => piles.some((o, i) => !o.down && q.y - r < F + o.top && Math.hypot(q.x - PILES[i].at[0], q.z - PILES[i].at[1]) < 56 + r),
        step(s) {
            t += s; if (timing) clock += s; hands[1].rotation.z = -clock / 60 * TAU; hands[0].rotation.z = -clock / 720 * TAU;
            if (ringing > 0) { ringing -= s; if ((tick -= s) <= 0) { tick = 0.11; playGlass(0.16); _playKeyClick(); } } things.step(s, ringing > 0); clapper.rotation.z = ringing > 0 ? 0.25 + 0.2 * Math.sin(t * 60) : 0.05;
            balls.rotation.y += s * (timing ? 0.8 : 0.15); for (const g of gates) g.step(s); gates.forEach((g, i) => { if (i !== 2 && g.m.position.y > g.at.y - 1) g.m.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.03; }); for (const o of piles) o.step(s);
        },
    };
    return room;
}

// --- The Globe ----------------------------------------------------------------------------------------------------------------
const PLATE_HP = 55, HP = 240, LEFT = 100, SEE = Math.cos(1.05);
export function spawnGlobe(room) {
    room.settle(); const n = room.plates;
    const group = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group(), caps = M.caps(), halves = [1, -1].map(s => { const g = new THREE.Group(); g.position.z = -M.GLOBE.mantle; g.add(M.mantle(s)); spin.add(g); return g; }), { group: heart, halo, face } = M.core();
    group.add(tilt); tilt.add(spin, heart); spin.add(caps); tilt.rotation.z = 0.41; group.position.copy(V(CLASS.globe)); shapeOf(group);
    const home = V([0, 345, 70]), from = group.position.clone(); let t = 0, rise = 0, a = 0, wait = 170, gape = 0, beat = 0, struck = false, turn = 0.3, rest = 0, aimAt = 0;
    const plates = Array.from({ length: n }, (_, i) => { const o = M.plate(n, i); return mount({ parent: spin, mesh: o.mesh, at: o.at, name: 'Crust', hp: PLATE_HP, color: '#8fd06a', radius: 60, labelY: 0 }); }), share = shaken(plates, 0.3), left = () => plates.filter(o => o.alive).length;
    const slotDir = out => out.set(0, 0, 1).applyQuaternion(spin.getWorldQuaternion(_q)), faces = () => slotDir(_v).dot(_w.subVectors(plane.position, group.position).normalize()) > SEE;
    const target = trigger({ at: group.position.clone(), r: 46, label: 'core', onSet() { struck = true; } });
    const unit = makeUnit({ group, name: 'Globe', hp: HP, color: '#6fc0ff', xp: 400, boss: true, radius: 95, resist: amount => { if (fight.index === 0) share.add(amount); return fight.take(amount); },
        think(au, dt) {
            const s = dt / TARGET_FPS, i = fight.index; t += s; rise = Math.min(1, rise + s * 0.45);
            a += s * (0.2 + 0.05 * i); const e = ease(rise); _v.set(Math.sin(a) * 80, Math.sin(t * 0.9) * 20, Math.cos(a) * 70).add(home); group.position.lerpVectors(from, _v, e); if (rise < 1) group.position.y += Math.sin(rise * Math.PI) * 60;
            // The mantle turns by jerks: to somewhere near the plane, then it stands
            turn = near(turn, [0.35 + 0.1 * (n - left()), 0.95, 0.5][i], s); if (i === 1) { if ((rest -= s) <= 0) { rest = 4.4; aimAt = Math.atan2(plane.position.x - group.position.x, plane.position.z - group.position.z) + rnd(-1.6, 1.6); } const d = Math.atan2(Math.sin(aimAt - spin.rotation.y), Math.cos(aimAt - spin.rotation.y)); spin.rotation.y += near(0, d, 1.9 * s); } else spin.rotation.y += turn * s; heart.scale.setScalar(1 + 0.1 * Math.sin(t * (6 + 5 * i))); halo.scale.setScalar(1.1 + 0.2 * Math.sin(t * 9)); face.lookAt(plane.position);
            if (i === 2) { beat += s; const cycle = beat % 9.5, open = cycle > 1.2 && cycle < 7.2; gape = near(gape, open ? 1 : 0, s * 1.8); if (open && gape > 0.8 && !target.armed && !struck) { target.arm(); playScreech('gull'); } if (!open && target.armed) target.rest(); }
            halves.forEach((h, k) => { h.rotation.y = (k ? -1 : 1) * (1.25 * ease(gape) + 0.05 * (i === 1 ? Math.sin(t * 7) : 0)); }); target.at.copy(group.position);
            group.updateMatrixWorld(true); for (const o of plates) o.seat();
            if (i && Math.random() < s * 22) { slotDir(_v); emit(FIRE, group.position.x + _v.x * 60 + rnd(-14, 14), group.position.y + _v.y * 60 + rnd(-30, 30), group.position.z + _v.z * 60 + rnd(-14, 14), { vx: _v.x * 60, vy: 20, vz: _v.z * 60, life: 0.6, s0: 6, s1: 2, a: 0.9 }); }
            if (rise < 1 || state._playerDown || (wait -= dt) > 0) return;
            const ring = (m, speed) => { const at = aimPoint(group.position, speed, 0.3); for (let k = 0; k < m; k++) shoot(group.position, at, { speed, damage: 7, spread: 0.01, turn: (k + 0.5) / m * TAU }); };
            if (i === 0) { const o = nearest(plates); if (o && sees(o.at, 600)) { const at = aimPoint(o.at, 0.8); for (const k of [-1, 0, 1]) shoot(o.at, at, { speed: 0.8, damage: 7, spread: 0.03, turn: k * 0.14 }); for (let k = 0; k < 8; k++) emit(PUFF, o.at.x, o.at.y, o.at.z, { vx: rnd(-30, 30), vy: rnd(10, 60), vz: rnd(-30, 30), life: 0.9, s0: 5, s1: 16, color: ROCK, a: 0.6 }); } wait = 150; }
            else if (i === 1) { if (faces()) { _from.copy(group.position).addScaledVector(slotDir(_v), 86); shoot(_from, aimPoint(_from, 0.9), { speed: 0.9, damage: 7, spread: 0.05 }); wait = between(34); } else { wait = 20; if ((beat += 20) > 260) { beat = 0; ring(8, 0.7); } } }
            else { if (gape < 0.2) ring(9, 0.75); wait = between(120); }
        } });
    const lost = plates.map(() => false);
    const fight = phases(() => unit.hp, [
        { note: () => tr`Shoot at the crust of the Globe until all its plates are gone (${left()} of ${n} left).`, done: () => !left(), aim: () => (nearest(plates)?.at ?? group.position) },
        { title: 'The mantle', sub: 'There is only one slot in the mantle of the Globe. It turns, then stands still for a while: shoot into it then.', floor: LEFT, open: faces, enter() { createExplosion(group.position, 1.1); caps.visible = false; caps.userData.noHit = true; invalidateShape(group); beat = 0; wait = 90; playBossRoar(); }, note: () => (faces() ? 'THE SLOT — FIRE!' : 'The slot is on the other side. Wait until it comes round, or fly round to it.'), aim: () => group.position },
        { title: 'It gapes!', sub: 'Shots do nothing to the core. Fly into it yourself while it is open.', floor: 0, open: () => struck, enter() { beat = 0; group.userData.through = true; group.traverse(o => { o.userData.noHit = true; }); invalidateShape(group); playBossRoar(); }, note: () => (target.armed ? 'FLY INTO THE CORE!' : 'The core is closed. Turn round and fly at it again when it opens.'), trigger: () => (target.armed ? target : null), aim: () => group.position },
    ]);
    return { unit, fight, body: unit, plates, open: () => target.armed, faces,
        tick(dt) {
            if (unit.hp <= 0) return; share.step(); plates.forEach((o, i) => { if (lost[i] || o.alive) return; lost[i] = true; for (let k = 0; k < 18; k++) emit(PUFF, o.at.x + rnd(-24, 24), o.at.y + rnd(-50, 50), o.at.z + rnd(-24, 24), { vx: rnd(-90, 90), vy: rnd(-10, 90), vz: rnd(-90, 90), g: 160, life: 1.1, s0: 7, s1: 5, color: ROCK, a: 0.95 }); });
            fight.step(dt); if (target.armed) target.step(dt);
            if (struck) { const h = beginHits('missile', { echo: true }); h.damage(unit, 9999); h.finish(); }
        },
        end() { target.dispose(); for (let k = 0; k < 60; k++) emit(k % 2 ? SPARK : PUFF, group.position.x, group.position.y, group.position.z, { vx: rnd(-190, 190), vy: rnd(-60, 190), vz: rnd(-190, 190), drag: 1.1, g: 60, life: 2.2, s0: 8, s1: 14, color: [LAVA, PALE, ROCK][k % 3], glow: k % 2, a: 0.9 }); sparkle(group.position, PALE, 40); },
        maxHp: HP + n * PLATE_HP, hp: () => Math.max(0, unit.hp) + plates.reduce((m, o) => m + Math.max(0, o.unit.hp), 0), angry: () => fight.index > 0 };
}
