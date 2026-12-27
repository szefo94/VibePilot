/**
 * The additional tasks of the stream (pools.js POOLS.stream), all in the beaver's pool, whose water stands almost still.
 *   slalom   canoe gates: a green pair of poles is passed with the current, a red one against it. A pole that is touched does not count
 *   ferry    snails over the water, two at a time. The boat lies deeper and goes slower with each of them
 *   webs     cobwebs between the reeds, each with a dragonfly in it: the water jet washes them away
 */
import { playCritter, playUi, _playCollectGreen } from '../../audio.js';
import { shapeOf } from '../../combat/hitShapes.js';
import { TARGET_FPS } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, PUFF, RING, emit, sparkle } from '../../effects/particles.js';
import { plane } from '../../player/plane.js';
import { sea } from '../../player/vehicles/boat.js';
import { state } from '../../state.js';
import { banner } from '../hud.js';
import { makeUnit } from '../toys.js';
import { trigger } from '../triggers.js';
import { TAU, clear, nearest, near, rnd } from './spaceKit.js';
import { STREAM, at, wayAt } from './streamMap.js';
import * as M from './streamModels.js';
import { splash } from './streamPlay.js';

const GOLD = [1, 0.85, 0.4], FOAM = [0.9, 0.97, 1], GREEN = 0x2fae5a, RED = 0xe0402e, HALF = 44, SNAILS = 4, SEATS = 2;

export function slalom(stream) {
    const gates = STREAM.slalom.map(([s, c, way]) => { const [x, z] = at(s, c), yaw = wayAt(s) + (way > 0 ? 0 : Math.PI), poles = [-1, 1].map(k => { const m = M.pole(way > 0 ? GREEN : RED); m.traverse(o => { o.userData.noHit = true; }); m.position.set(x + Math.cos(yaw) * HALF * k, 0, z - Math.sin(yaw) * HALF * k); m.rotation.y = yaw; scene.add(m); return m; }); return { way, yaw, poles, at: new THREE.Vector3(x, 0, z), was: 0, hit: 0 }; });
    let n = 0, t = 0, touched = false;
    /** How far through gate `g` the boat is, and how far off its middle. */
    const through = g => { const x = plane.position.x - g.at.x, z = plane.position.z - g.at.z; return [x * Math.sin(g.yaw) + z * Math.cos(g.yaw), x * Math.cos(g.yaw) - z * Math.sin(g.yaw)]; };
    return {
        step(dt, s) {
            t += s;
            gates.forEach((g, i) => { g.hit = Math.max(0, g.hit - s); g.poles.forEach((m, k) => { m.position.y = stream.surface(m.position.x, m.position.z) + 1.2 * Math.sin(t * 2 + i + k); m.rotation.z = 0.05 * Math.sin(t * 1.7 + i) + 0.5 * g.hit * Math.sin(t * 22); m.scale.setScalar(near(m.scale.x, i < n ? 0.35 : i === n ? 1.12 : 0.85, s * 2)); }); g.at.y = g.poles[0].position.y + 14; });
            const g = gates[n]; if (!g || state._playerDown) return; const [l, c] = through(g);
            if (Math.abs(l) < 90) for (const m of g.poles) emit(GLOW, m.position.x, m.position.y + 74, m.position.z, { life: 0.07, s0: 18, s1: 18, color: GOLD, glow: 1, a: 0.8 });
            if (Math.abs(l) > 60) touched = false;
            if (!touched && g.poles.some(m => Math.hypot(m.position.x - plane.position.x, m.position.z - plane.position.z) < 13)) { touched = true; g.hit = 1; playUi('click'); banner('A pole!', 'You went through it the wrong way, so it does not count. Turn round and try again.'); }
            if (g.was < 0 && l >= 0 && Math.abs(c) < HALF && !touched) { n++; sparkle(g.at, GOLD, 24); _playCollectGreen(); emit(RING, g.at.x, g.at.y, g.at.z, { life: 0.7, s0: 20, s1: 110, color: GOLD, glow: 1 }); if (gates[n] && gates[n].way !== g.way) banner(gates[n].way > 0 ? 'Green: with the current' : 'Red: from below, against the current', ''); if (gates[n]) gates[n].was = through(gates[n])[0]; return; }
            if (g.was > 0 && l <= 0 && Math.abs(c) < HALF) banner('Wrong way round', g.way > 0 ? 'Sail through the green gates with the current.' : 'Sail through the red gates against the current.');
            g.was = l;
        },
        units: () => [], done: () => n === gates.length, count: () => `${n}/${gates.length}`, fight: () => false,
        /** Round the nearer pole to the right side of it first, then in front of it, then through the middle. */
        goal() {
            const g = gates[n]; if (!g) return null; const [l, c] = through(g), to = (f, r) => g.at.clone().add(new THREE.Vector3(Math.sin(g.yaw) * f + Math.cos(g.yaw) * r, 0, Math.cos(g.yaw) * f - Math.sin(g.yaw) * r));
            return l > -20 ? to(-110, Math.sign(c || 1) * 105) : Math.abs(c) > 14 - l ? to(-120, 0) : l < -40 ? to(0, 0) : to(50, 0);
        },
        note: () => (gates[n]?.way > 0 ? 'Steer between the two green poles, with the current.' : 'Steer between the two red poles, against the current: go round them and come back up.'),
        end() { for (const g of gates) for (const m of g.poles) scene.remove(m); },
    };
}

export function ferry(stream) {
    const [a, b] = [STREAM.ferry.from, STREAM.ferry.to].map(([s, c]) => { const [x, z] = at(s, c); return new THREE.Vector3(x, 0, z); }), snails = Array.from({ length: SNAILS }, (_, i) => { const m = M.snail(i); m.traverse(o => { o.userData.noHit = true; }); scene.add(m); return { i, m, mode: 'waits', k: 1, from: new THREE.Vector3(), spot: new THREE.Vector3() }; }), pads = [a, b].map((p, i) => { const m = M.lily(); m.scale.set(2.4, 2, 2.4); m.traverse(o => { o.userData.noHit = true; }); m.position.copy(p); m.rotation.y = i; scene.add(m); return m; });
    const aboard = () => snails.filter(o => o.mode === 'aboard'), waits = () => snails.filter(o => o.mode === 'waits'), over = () => snails.filter(o => o.mode === 'over').length; let t = 0;
    const move = (o, mode) => { o.mode = mode; o.k = 0; o.from.copy(o.m.position); };
    const take = trigger({ at: a, r: 62, label: 'snails', onSet() { waits().slice(0, SEATS).forEach(o => move(o, 'aboard')); _playCollectGreen(); banner('All aboard', 'Slowly does it: they are heavier than they look'); } }), land = trigger({ at: b, r: 62, label: 'the other bank', onSet() { aboard().forEach(o => move(o, 'over')); playCritter('duck', 0.5); if (waits().length) banner('Safely across', 'Now go back and fetch the others.'); } });
    return {
        step(dt, s) {
            t += s; for (const [m, trig] of [[pads[0], take], [pads[1], land]]) { m.position.y = stream.surface(m.position.x, m.position.z) + 1; trig.at.y = m.position.y + 10; }
            if (state._playerDown) for (const o of aboard()) move(o, 'waits');
            const n = aboard().length; sea.load = near(sea.load, n * 0.17, s * 0.5);
            if (n && !land.armed) land.arm(); if (!n && land.armed) land.rest(); if (!n && waits().length && !take.armed) take.arm(); if (n && take.armed) take.rest(); take.step(dt); land.step(dt);
            for (const o of snails) { o.k = Math.min(1, o.k + s / 0.7); const aboardAt = aboard().indexOf(o), pad = o.mode === 'over' ? pads[1] : pads[0]; if (aboardAt >= 0) o.spot.set(aboardAt ? 4 : -4, 21, -2).applyQuaternion(plane.quaternion).add(plane.position); else o.spot.set(Math.sin(o.i * 1.6) * 24, 3, Math.cos(o.i * 1.6) * 24).add(pad.position); o.m.position.lerpVectors(o.from, o.spot, o.k).y += Math.sin(o.k * Math.PI) * 34; o.m.scale.setScalar(near(o.m.scale.x, aboardAt >= 0 ? 0.5 : 1.1, s * 1.4)); o.m.rotation.y = aboardAt >= 0 ? Math.atan2(plane.matrixWorld.elements[8], plane.matrixWorld.elements[10]) : o.i * 1.6 + 0.2 * Math.sin(t + o.i); }
        },
        units: () => [], done: () => over() === SNAILS && snails.every(o => o.k === 1), count: () => `${over()}/${SNAILS}`, fight: () => false, goal: () => (aboard().length ? land.at : take.at), note: () => (aboard().length ? 'You have a snail aboard. Take it over to the big leaf on the other side.' : 'The snails wait on the big leaf. Steer up to it to take one.'),
        end() { take.dispose(); land.dispose(); sea.load = 0; },
    };
}

export function webs(stream) {
    const free = [], units = STREAM.webs.map(([s, c], i) => {
        const [x, z] = at(s, c), group = new THREE.Group(), fly = M.dragonfly(i); group.add(M.web()); fly.group.position.set(0, 26, 4); fly.group.scale.setScalar(1.3); group.add(fly.group); group.position.set(x, stream.surface(x, z) + 8, z); const [mx, mz] = at(s, 0); group.rotation.y = Math.atan2(mx - x, mz - z); shapeOf(group); let t = i;
        const u = makeUnit({ group, name: 'Cobweb', hp: 50, color: '#dff2ff', radius: 44, labelY: 92, think(au, dt) { const k = dt / TARGET_FPS; t += k; fly.wings.forEach((m, n) => { m.rotation.z = (n ? 1 : -1) * 0.5 * Math.sin(t * (t % 2 < 0.7 ? 60 : 6)); }); fly.group.rotation.z = 0.2 * Math.sin(t * 9) * (t % 2 < 0.7 ? 1 : 0); group.position.y = stream.surface(group.position.x, group.position.z) + 8; } });
        u.fly = fly; return u;
    });
    /** Off it goes, once round the boat and away. */
    function release(u) { const g = u.fly.group; g.getWorldPosition(g.position); scene.add(g); g.rotation.set(0, rnd(0, TAU), 0); free.push({ ...u.fly, t: 0 }); splash(g.position, 0.6); sparkle(g.position, GOLD, 20); playCritter('duckling', 0.5); for (let i = 0; i < 20; i++) emit(PUFF, g.position.x + rnd(-36, 36), g.position.y + rnd(-34, 34), g.position.z + rnd(-36, 36), { vy: -20, g: 90, life: 1, s0: 2, s1: 6, color: FOAM, a: 0.7 }); }
    const away = s => { for (const o of free) { o.t += s; const g = o.group, a = o.t * 1.9, p = plane.position, r = 46 + o.t * 26; g.position.lerp({ x: p.x + Math.sin(a) * r, y: p.y + 40 + o.t * 22, z: p.z + Math.cos(a) * r }, Math.min(1, s * 2)); g.rotation.y = a + Math.PI / 2; o.wings.forEach((m, n) => { m.rotation.z = (n ? 1 : -1) * 0.7 * Math.sin(o.t * 70); }); if (o.t > 9) { scene.remove(g); free.splice(free.indexOf(o), 1); } } };
    return {
        step(dt, s) { for (const u of units) if (u.hp <= 0 && !u.over) { u.over = true; release(u); } away(s); }, linger(dt, s) { away(s); },
        units: () => units.filter(u => u.hp > 0), done: () => units.every(u => u.over), count: () => tr`${units.filter(u => u.over).length}/${units.length}`, fight: () => true, goal: () => nearest(units.filter(u => u.hp > 0)), note: () => 'Hold [fire] and wash the webs away with the jet of water.', end() { clear(units); },
    };
}
