/**
 * The model railway in the cellar, a Toybox place in files of its own (toybox/rooms.js): Zuzia the engine (player/vehicles/train.js),
 * a line with sixteen sets of points, and one key for them. No gun; nothing here can be wrecked, a collision costs time:
 *   shunt       three wagons, backed up to slowly. The last one hooked on is the last of the train
 *   timetable   stop at three stations, in the order of the timetable (it is not the order of the line, so one of them is run through). Two mice on a handcar unhook the last wagon, unless the points behind us send them to the cheese
 *   boss        the Late One (railLate.js), who has been going round outside since the first second
 * What is done early is felt late: with coal one runs faster, with the sleeping car he comes on more drowsily, with sand one stops in half the way.
 * railwayMap.js has the line, railLook.js draws the cellar, railModels.js has what moves in it, railPlay.js says how that behaves.
 */
import { _playKillConfirm, _playTrain } from '../../audio.js';
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { rig } from '../../player/vehicles/train.js';
import { gap, look } from '../../sim/rails.js';
import { addShake } from '../../effects/shake.js';
import { banner } from '../hud.js';
import { heal } from '../stages.js';
import { spawnLate } from './railLate.js';
import { buildRailway } from './railLook.js';
import { STATIONS, RAIL_MAP as map } from './railwayMap.js';
import { createPlan } from './railPlan.js';
import { createLine, sparks, steam } from './railPlay.js';
import { bossStage } from './spaceKit.js';

const F = groundLevel, _v = new THREE.Vector3(), _p = {};
/** How fast one may touch a wagon; how slow is standing at a platform, and for how long. */
export const SOFT = 1.05, STANDS = 0.12, STOP = 66;
let current = null, plan = null;
const lineOf = run => (run.room.rail ??= current = createLine());
const POINTS_OF = { w1: 'W1', w2: 'W2', w3: 'W3' }, NAMES = { coal: 'The coal is on', sand: 'The sand is on', sleeper: 'The sleeping car is on' }, GOOD = { coal: 'Zuzia runs faster with it', sand: 'With sand on the rails you stop in half the way', sleeper: 'Whoever is behind you will yawn' };

function shunt(stage, { run }) {
    const line = lineOf(run), { net, wagons } = line, left = () => wagons.filter(w => w.state === 'waits'); let told = false;
    /** The wagon in hand: the one whose siding we are in or just past, else the next one on the way. */
    const next = () => {
        const list = left().map(w => { const node = net.points[POINTS_OF[w.train.track.id]], back = look(net, rig.train, -1, 420).nodes.find(q => q.node === node), front = look(net, rig.train, 1, 4600).nodes.find(q => q.node === node); return { w, node, d: rig.train.spans()[0][0] === w.train.track || rig.train.under(node) ? 0 : back && back.d < 420 ? back.d : 420 + (front?.d ?? 5000), back: back?.d ?? null, in: rig.train.spans()[0][0] === w.train.track }; });
        return list.sort((a, b) => a.d - b.d)[0] ?? null;
    };
    return {
        step() {
            for (const w of left()) {
                const g = gap(net, rig.train, -1, w.train, 300); if (g === null || g > 2.5 || rig.v >= 0) continue;
                rig.train.spot(rig.train.length, _p);
                if (-rig.v <= SOFT) { w.state = 'hooked'; rig.hook({ kind: w.kind, root: w.m.root, roll: w.m.roll, w }); rig.v = 0; _playTrain('couple'); _playKillConfirm(); heal(5); steam(_p, 14, 5); banner(NAMES[w.kind], GOOD[w.kind]); }
                else { w.v = rig.v * 0.8; rig.v *= -0.35; addShake(0.2); _playTrain('bounce'); sparks(_p, 8); if (!told) { told = true; banner('It has bounced off', 'You were too fast. Let go of the brake just before you touch the wagon.'); } }
            }
        },
        next, done: () => !left().length, count: () => `${3 - left().length}/3`, goal: () => { const n = next(); if (!n) return null; n.w.train.spot(33, _p); return _v.set(_p.x, F + 70, _p.z); },
        note: () => { const n = next(); if (!n) return ''; if (n.in) return -rig.v > SOFT ? 'You are too fast, and the wagon will bounce off. Slow down.' : 'Go on slowly backwards, until the coupling clicks.'; if (n.back !== null && n.back < 160 && !rig.train.under(n.node)) return n.node.set ? 'The points are right. Now drive slowly backwards to the wagon.' : 'Stop here and press [fire], to throw the points at the ring.'; return 'Drive past the points where the wagon stands, stop, and then back up to it.'; },
        end() {}, linger() {},
    };
}

function timetable(stage, { run }) {
    const line = lineOf(run), { net, mice } = line, left = [...STATIONS]; let stood = 0; line.next = left[0].id;
    const at = s => rig.train.track.id === s.track && rig.train.s >= s.from && rig.train.s <= s.to, here = () => (left[0] && at(left[0]) ? left[0] : null), next = () => { const s = left[0]; return s ? { s, d: rig.train.track.id === s.track && rig.train.s <= s.to ? s.from - rig.train.s : way(s.track) + s.from } : null; };
    const way = id => { let { track, dir, left: d } = rig.train.end(1); for (let i = 0; i < 40; i++) { const n = net.next(track, dir) ?? null; if (!n) return 9000; ({ track, dir } = n); if (track.id === id || (id === 'm2' && track.id === 's') || (id === 'm8' && track.id === 'n')) return d; d += track.length; } return 9000; };
    for (const w of line.wagons) if (w.state === 'waits') { w.state = 'hooked'; rig.hook({ kind: w.kind, root: w.m.root, roll: w.m.roll, w }); } // (a stage that was skipped)
    return {
        step(dt) {
            const s = here(); stood = s && Math.abs(rig.v) < STANDS ? stood + dt : 0;
            if (stood > STOP) { stood = 0; left.shift(); line.next = left[0]?.id ?? null; line.home = s.id; _playTrain('bell'); _playKillConfirm(); heal(5); if (!mice.awake) mice.start(); banner(tr`${s.name}: on time`, left.length ? (left.length === 2 ? 'Two mice have woken up. Watch your last wagon!' : tr`Last stop: ${left[0].name}`) : 'The timetable is done'); }
            rig.chaser = mice.after ? mice.train : null; const g = rig.chaser ? gap(net, mice.train, 1, rig.train, 900) : null; now.gap = g; if (g === null) rig.chaser = null; rig.view = g !== null && g < 640 ? 'back' : 'near';
        },
        mice, here, next, left, get stood() { return stood; }, done: () => !left.length, count: () => `${3 - left.length}/3`, goal: () => { const n = next(); return n ? _v.set(n.s.at[0], F + 110, n.s.at[1]) : null; },
        note: unlessLost(() => (rig.pick?.why === 'chaser' ? (rig.armed ? 'You have thrown the points. They will change as soon as you are past them.' : 'NOW press [fire] to throw the points behind you, and the mice will drive off to the cheese!') : here() ? (Math.abs(rig.v) < STANDS ? 'The passengers are getting on. Stand still for a moment.' : 'Brake now: the engine has to stop at the platform.') : mice.mode === 'unhook' ? 'The mice are unhooking your last wagon! Drive past the entry to a siding, and throw its points with [fire].' : now.gap !== null && now.gap < 640 ? 'The mice are after you on their handcar. Drive past the entry to a siding, and then throw its points behind you with [fire].' : tr`The next stop is ${left[0]?.name ?? ''}. Drive in on the track beside the platform and stop there.`)),
        end() { line.next = null; rig.chaser = null; rig.view = 'near'; },
    };
}
const now = { gap: null }, ASTRAY = 'A dead end. Out of it backwards, then throw the points back';
/** What the display says, unless we have thrown the points for ourselves. */
const unlessLost = note => () => (rig.train.track.id[0] === 'f' ? ASTRAY : note());

const fight = bossStage(run => { const line = lineOf(run); for (const w of line.wagons) if (w.state === 'waits') { w.state = 'hooked'; rig.hook({ kind: w.kind, root: w.m.root, roll: w.m.roll, w }); } });

export default {
    map, build: buildRailway, stages: { shunt, timetable, boss: (stage, tools) => { const f = fight(stage, tools); return { ...f, fight: () => false, note: unlessLost(f.note) }; } },
    bosses: { late: { name: 'THE LATE ONE', title: 'the same delay for years', make: () => spawnLate(current) } },
    step(dt, s, run) { const line = lineOf(run); if (line.held > 0) rig.v = 0; line.step(dt, s); (plan ??= createPlan()).draw(line); },
};
