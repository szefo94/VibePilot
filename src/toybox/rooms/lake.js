/**
 * The lake at grandpa's jetty, a Toybox place in files of its own (toybox/rooms.js): three stages, a craft for each.
 *   salvage   the submarine: the three parts grandpa's toy seaplane has lost lie on the bed. The sonar shows where; each is brought to
 *             the landing net, and is back in its place on the seaplane at once
 *   tow       the motor boat: the seaplane goes down to its raft. Take the rope, then past the buoys with the paper fleet around
 *   boss      the plane: the Wobbler, a jointed fishing lure (lakePlay.js): in the air, on the hook, and its head by itself
 * lakeLook.js draws the lake (lakeShore.js the land, lakeBed.js the bottom, lakeWater.js the surface, lakePaint.js the textures) and lakeLife.js what
 * stirs there by itself; lakeModels.js has what is played with (lakeHulls.js: where it is hit), lakePlay.js says how that behaves, waterKit.js is the water.
 */
import { playFanfare } from '../../audio.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { GLOW, emit } from '../../effects/particles.js';
import { sonar } from '../../player/vehicles/sub.js';
import { plane } from '../../player/plane.js';
import { banner } from '../hud.js';
import { cargo, trigger } from '../triggers.js';
import { buildLife } from './lakeLife.js';
import { buildLake } from './lakeLook.js';
import { LAKE, LAKE_MAP as map } from './lakeMap.js';
import { PARTS } from './lakeModels.js';
import { createLake, spawnCrayfish, spawnFleet, spawnWobbler } from './lakePlay.js';
import { V, bossStage, clear } from './spaceKit.js';
import { dive, dress, sunk, tick } from './waterKit.js';

let current = null, life = null;
const lakeOf = run => { sonar.means = 'Sonar: shows where the lost parts lie'; return (current = run.room.lake ??= createLake(scene)); };

const NAMES = ['The propeller', 'The wind-up key', 'The float'], PINGED = [0.5, 1, 0.9];
function salvage(stage, { run }) {
    const lake = lakeOf(run), parts = LAKE.parts.map((at, i) => { const mesh = dress(PARTS[i]()); mesh.material = sunk(mesh.material.clone()); return { i, seen: 0, c: cargo(mesh, V(at)) }; }), guards = spawnCrayfish(lake); let n = 0, t = 0;
    const held = () => parts.find(o => o.c.held), net = trigger({ at: V(LAKE.net), r: 52, label: 'net', onSet() {
        const o = held(); if (!o) return; o.c.place(V(LAKE.net)); o.c.mesh.visible = false; lake.plane.back(o.i); n++; banner(tr`${tr(NAMES[o.i])} is back in its place`, n < 3 ? 'Look up at the jetty. And on to the next one' : 'The seaplane is whole again!');
    } });
    return {
        step(dt, s) {
            t += s;
            if (!held()) { if (net.armed) net.rest(); for (const o of parts) if (o.c.step(t)) { banner(NAMES[o.i], 'Take it to the landing net under the end of the jetty.'); break; } }
            else { for (const o of parts) o.c.step(t); if (held() && !net.armed) net.arm(); net.step(dt); }
            for (const o of parts) { if (o.c.placed || o.c.held) continue; if (sonar.passes(o.c.at)) o.seen = 6; if (o.seen > 0) { o.seen -= s; emit(GLOW, o.c.at.x, o.c.at.y, o.c.at.z, { life: 0.08, s0: 40 + 24 * Math.sin(t * 7), s1: 60, color: PINGED, glow: 1, a: 0.5 }); } }
        },
        units: () => guards, done: () => n === 3, count: () => `${n}/3`, fight: () => false,
        goal: () => (held() ? net.at : parts.filter(o => !o.c.placed).map(o => o.c.at).reduce((a, b) => (a && a.distanceToSquared(plane.position) <= b.distanceToSquared(plane.position) ? a : b), null)),
        note: () => (held() ? 'You have a part of the seaplane. Take it to the landing net under the end of the jetty.' : 'Find the parts that the seaplane has lost on the bottom of the lake. Press [bomb]: the sonar shows where they lie.'),
        end() { net.dispose(); clear(guards); for (const o of parts) o.c.dispose(); lake.plane.launch(); },
    };
}

const FLEET = [2, 0, 2, 2]; // paper boats that come at each buoy
function tow(stage, { run }) {
    const lake = lakeOf(run); lake.plane.launch(); let n = -1, boats = [], over = 0; const sunkOnes = [];
    const hook = trigger({ at: lake.raft.at, r: 74, label: 'raft', onSet() { lake.raft.tow(true); next(); banner('The rope is on', 'Tow it past the buoys, out to the open water. Shoot the paper boats that come near.'); } }); hook.arm();
    const marks = lake.buoys.map((b, i) => trigger({ at: b.at, r: 78, label: 'buoy', onSet() { if (FLEET[i]) { boats.push(...spawnFleet(lake, FLEET[i], i ? i : 0)); banner(i ? 'More paper!' : 'A paper fleet!', 'Water is what paper cannot stand: soak them'); } next(); } }));
    const next = () => { n++; lake.next(n); marks[n]?.arm(); if (n === marks.length) { over = 0.01; lake.raft.tow(false); lake.plane.fly(); playFanfare('small'); banner('Off it goes!', 'Now you'); } };
    return {
        step(dt, s) { if (over) over += s; hook.step(dt); for (const m of marks) m.step(dt); for (const u of boats) if (u.hp <= 0) { if (!u.over) { u.over = true; u.drop(); sunkOnes.push(u); } u.sink(s); } },
        linger(dt, s) { for (const u of sunkOnes) u.sink(s); },
        units: () => boats.filter(u => u.hp > 0), up: 20, done: () => over > 2.2, count: () => `${Math.max(0, n)}/${marks.length}`, fight: () => false,
        goal: () => (n < 0 ? lake.raft.at : marks[Math.min(n, marks.length - 1)].at), note: () => (n < 0 ? 'The seaplane stands on its raft at the jetty. Swim up to it and take the rope.' : over ? 'It flies!' : boats.some(u => u.hp > 0) ? 'Tow the raft to the buoy that is lit. The cannon on the seaplane keeps the paper boats off.' : 'Tow the raft to the buoy that is lit. Shoot the paper boats that attack it.'),
        end() { hook.dispose(); for (const m of marks) m.dispose(); for (const u of boats) if (u.hp > 0) { u.over = true; u.drop(); sunkOnes.push(u); } clear(boats); lake.next(-1); lake.raft.tow(false); lake.plane.fly(); },
    };
}

const UNDER = { color: 0x2f7f80, density: 0.00155 }, OVER = { color: map.sky.horizon, density: map.sky.fogDensity };
export default {
    map, build: arena => { const out = buildLake(arena); life = buildLife(out.group); return out; }, stages: { salvage, tow, boss: bossStage(run => { lakeOf(run).plane.fly(); }) },
    bosses: { wobbler: { name: 'THE WOBBLER', title: 'the one that got away', make: () => spawnWobbler(current) } },
    step(dt, s, run) { tick(s); dive(UNDER, OVER); life.step(s); lakeOf(run).step(s); },
    downs: (p, r, run) => run.room.lake?.wash(p, r) ?? false,
};
