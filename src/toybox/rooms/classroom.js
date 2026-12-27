/**
 * The classroom, a Toybox place in files of its own (toybox/rooms.js): two stages only, a race and what it leads to.
 *   race    the bell starts two laps through six hoops. Two piles of books change the second one: with the one between the desks
 *           shot down the way is shorter by a hoop; the other, left standing, falls on the last hoop and makes a detour
 *   boss    the Globe: the faster the race, the fewer plates has its crust; then the mantle with one slot; then into the core. Or, if drawn, the Stapler
 *           (classroomStapler.js), with a strip of staples for each plate
 * classroomLook.js draws the room, classroomModels.js has what moves in it, classroomPlay.js says how that behaves.
 */
import { groundLevel } from '../../config.js';
import { tr } from '../../core/i18n.js';
import { scene } from '../../core/scene.js';
import { sparkle } from '../../effects/particles.js';
import { banner } from '../hud.js';
import { STAGES } from '../stages.js';
import { trigger } from '../triggers.js';
import { buildClassroom } from './classroomLook.js';
import { CLASS, CLASSROOM as map } from './classroomMap.js';
import { createClass, spawnGlobe } from './classroomPlay.js';
import { spawnStapler, staplerFigure } from './classroomStapler.js';

const V = ([x, y, z]) => new THREE.Vector3(x, groundLevel + y, z), CHALK = [1, 1, 0.9];
/** A trigger as the pointer sees a target. */
const asTarget = t => ({ group: { position: t.at }, get hp() { return t.armed ? 1 : 0; }, set hp(v) { if (v <= 0) t.rest(); } });
let current = null;
const classOf = run => (current = run.room.class ??= createClass(scene));

function race(stage, { run }) {
    const room = classOf(run), [middle, corner] = room.piles, mine = run.task, stapler = run.list.at(-1).id === 'stapler'; // who the race's time arms
    /** The limits on the race time, by the clock: shorter in so far as arcade flight has flown it (toybox/score.js `quick`). */
    const limits = () => { const t = run.times[mine], k = t ? t / (t + run.quick[mine]) : 1; return CLASS.plates.map(([s, n]) => [s === Infinity ? s : Math.round(s * k), n]); };
    let lap = 0, course = [], at = 0, over = false;
    const hoops = room.gates.map((g, i) => trigger({ at: g.at, r: 50, label: `hoop ${i + 1}`, onSet: next }));
    const shots = room.piles.map((o, i) => trigger({ at: o.at, r: 46, by: 'shot', label: 'books', onSet() { o.topple(true); banner('Timber!', i ? 'It fell to the wall: the last hoop is safe' : 'The way between the desks is free: a short cut on lap two'); } })), targets = shots.map(asTarget);
    const bell = trigger({ at: V(CLASS.ring), r: 50, by: 'both', label: 'bell', onSet() { room.ring(); begin(1); for (const o of shots) o.arm(); banner('Lap one', 'Shoot down the piles of books on the way, and lap two gets shorter'); } }); bell.arm();
    function begin(n) { lap = n; at = 0; course = [0, 1, 2, 3, 4, 5]; if (n === 2) change(); hoops[course[0]].arm(); }
    /** What the books have done to the course. */
    function change() {
        for (const o of shots) o.rest();
        const free = middle.down, hit = !corner.down; if (hit) { corner.topple(); room.gates[5].drop(); room.gates[7].show(true); } if (free) { room.gates[2].show(false); room.gates[3].show(false); room.gates[6].show(true); }
        course = [0, 1, ...(free ? [6] : [2, 3]), 4, hit ? 7 : 5];
        banner('Lap two', free && !hit ? 'Between the desks: the short way all round' : free ? 'Short cut between the desks. But books have torn down the last hoop: go high' : hit ? 'Books have torn down the last hoop: go round by the ceiling' : 'The same way once more');
    }
    function next() {
        sparkle(hoops[course[at]].at, CHALK, 16); if (++at < course.length) { hoops[course[at]].arm(); return; }
        if (lap === 1) { begin(2); return; }
        room.stop(); room.plates = limits().find(([s]) => room.clock <= s)[1]; over = true; banner(tr`${Math.round(room.clock)} seconds`, stapler ? tr`The Stapler has ${room.plates} strips of staples` : tr`The globe's crust has ${room.plates} plates`);
    }
    return {
        step(dt) { bell.step(dt); for (const o of shots) o.step(dt); const h = course.length && !over && hoops[course[at]]; if (h) h.step(dt); },
        units: () => targets, fight: () => false, done: () => over, count: () => (lap ? `${(lap - 1) * 6 + at}/${lap === 1 ? 12 : 6 + course.length}` : '0/12'), goal: () => (lap ? hoops[course[Math.min(at, course.length - 1)]].at : bell.at),
        note() { if (!lap) return 'Start the race: fly into the school bell over the blackboard, or shoot at it.'; const s = Math.round(room.clock), [limit, n] = limits().find(([k]) => room.clock <= k); return tr`Lap ${lap}/2, ${s} s: ${stapler ? limit === Infinity ? tr`the Stapler will have ${n} strips of staples` : tr`${n} strips of staples if you are in by ${limit} s` : limit === Infinity ? tr`the globe will have ${n} plates` : tr`${n} plates if you are in by ${limit} s`}`; },
        end() { bell.dispose(); for (const o of [...hoops, ...shots]) o.dispose(); },
    };
}

function boss(stage, tools) {
    classOf(tools.run);
    const fight = STAGES.boss(stage, tools);
    return { ...fight, step(dt, s) { fight.step(dt, s); fight.boss.tick(dt); } };
}

export default {
    map, build: buildClassroom, stages: { race, boss },
    bosses: { globe: { name: 'THE GLOBE', title: 'hard crust, hot heart', make: () => spawnGlobe(current) }, stapler: { name: 'THE STAPLER', title: 'bites, and holds on', make: () => spawnStapler(current), figure: staplerFigure } },
    step(dt, s, run) { classOf(run).step(s); },
    downs: (p, r, run) => run.room.class?.blocks(p, r) ?? false,
};
