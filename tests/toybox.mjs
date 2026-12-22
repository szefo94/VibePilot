// The Toybox missions without a browser (src/toybox): the maps hold together and the scoring does what it says.
//   node tests/toybox.mjs       (part of npm run test:sim)
import { pace, score, SLOWEST, SOFT_CAP, LAST_CALL, STARS, starsFor } from '../src/toybox/score.js';
import { MAPS } from '../src/toybox/places.js';
import { PLACES } from '../src/toybox/catalog.js';
import { MIN_HARD_THICKNESS, createSolids } from '../src/sim/solids.js';

let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const at = p => p.slice(0, 3).map(Math.round).join(',');

check('every place in the menu has a map', PLACES.every(p => MAPS[p.id]) && Object.keys(MAPS).length === PLACES.length);

for (const [id, map] of Object.entries(MAPS)) {
    const { arena } = map, S = createSolids(arena), free = (p, r) => S.hit(p[0], p[1], p[2], r, 0) === 0;
    const ids = arena.solids.map(s => s.id);
    check(`${id}: solid ids are unique`, new Set(ids).size === ids.length);
    const thin = arena.solids.filter(s => (s.k === 'box' ? Math.min(...s.max.map((v, i) => v - s.min[i])) : s.k === 'ybox' ? Math.min(...s.half) * 2 : 2 * s.r) < MIN_HARD_THICKNESS);
    check(`${id}: nothing is thin enough to fly through unseen`, !thin.length, thin.map(s => s.id));
    const { min, max } = arena.room;
    const outside = arena.solids.filter(s => s.k === 'box' && (s.min[0] < min[0] - 0.01 || s.max[0] > max[0] + 0.01 || s.min[2] < min[2] - 0.01 || s.max[2] > max[2] + 0.01 || s.max[1] > max[1]));
    check(`${id}: everything stands inside the place`, !outside.length, outside.map(s => s.id));

    // The trail can be flown: no marble in anything, and nothing solid between one and the next
    const trail = [map.starts[0], ...map.marbles], blocked = [];
    for (let i = 1; i < trail.length; i++) {
        const [a, b] = [trail[i - 1], trail[i]], out = {};
        if (S.segment(a[0], a[1], a[2], b[0], b[1], b[2], 10, 0, out) !== 0) blocked.push([i, at(a), at(b), out.id]);
    }
    check(`${id}: the marble trail is clear for the plane`, !blocked.length, blocked);
    const near = map.marbles.slice(1).filter((m, i) => Math.hypot(...m.map((v, k) => v - map.marbles[i][k])) < 60);
    check(`${id}: marbles stand apart`, !near.length, near.map(at));
    check(`${id}: starts are in the open`, map.starts.every(p => free(p, 25) && S.segment(p[0], p[1], p[2], p[0] + Math.sin(p[3]) * 130, p[1], p[2] + Math.cos(p[3]) * 130, 10, 0) === 0),
        map.starts.map(p => [at(p), S.segment(p[0], p[1], p[2], p[0] + Math.sin(p[3]) * 130, p[1], p[2] + Math.cos(p[3]) * 130, 10, 0)]));
    check(`${id}: three hidden toys, all within reach`, map.toys.length === 3 && map.toys.every(p => free(p, 12)), map.toys.map(p => [at(p), S.hit(p[0], p[1], p[2], 12, 0)]));
    const path = map.targets.path;
    if (path) {
        const hits = path.map((p, i) => { const q = path[(i + 1) % path.length], out = {}; return S.segment(p[0], p[1] + 45, p[2], q[0], q[1] + 45, q[2], 22, 0, out) ? [at(p), at(q), out.id] : null; }).filter(Boolean);
        check(`${id}: the road is clear`, !hits.length, hits);
    } else if (map.targets.march) {
        const { at: line, march } = map.targets, out = {};
        check(`${id}: the squad has room to march`, line.every(([x, y, z]) => S.segment(x - march, y, z, x + march, y, z, 26, 0, out) === 0), out.id);
    } else check(`${id}: every target stands free`, map.targets.at.every(p => free([p[0], p[1] + 27, p[2]], 22)), map.targets.at.map(p => [at(p), S.hit(p[0], p[1] + 27, p[2], 22, 0)]));
    if (map.boss.path) {
        const [h, r] = map.boss.kind === 'vacuum' ? [73, 72] : [60, 38];
        const big = map.boss.path.map((p, i, l) => { const q = l[(i + 1) % l.length], out = {}; return S.segment(p[0], p[1] + h, p[2], q[0], q[1] + h, q[2], r, 0, out) ? [at(p), at(q), out.id] : null; }).filter(Boolean);
        check(`${id}: the boss's road is clear`, !big.length, big);
    }
    if (arena.edge) check(`${id}: the edge turn has room`, max[0] - arena.edge.x >= 110 && max[2] - arena.edge.z >= 110);
    check(`${id}: tasks are worth 100 points, on target well inside the soft cap`, map.tasks.reduce((n, t) => n + t.points, 0) === 100 && map.tasks.reduce((n, t) => n + t.target, 0) <= SOFT_CAP * 0.8);
}

// --- Scoring ---
const T = MAPS.room.tasks, times = k => T.map(t => t.target * k);
check('on target pays in full, twice the target the least', pace(50, 60) === 1 && pace(60, 60) === 1 && Math.abs(pace(120, 60) - SLOWEST) < 1e-9 && pace(900, 60) === SLOWEST);
check('a clean flight on target earns three stars', score(T, times(1)).points === 100 && score(T, times(1)).stars === 3);
check('half as long again earns two', score(T, times(1.5)).stars === 2, score(T, times(1.5)));
check('a very slow flight still earns one', score(T, times(5), { crashes: 20 }).stars === 1);
check('crashes cost and hidden toys pay', score(T, times(1.2), { crashes: 2 }).points < score(T, times(1.2)).points && score(T, times(1.2), { toys: 3 }).points > score(T, times(1.2)).points);
check('nothing begun yet: everything is still possible', score(T, []).points === 100);
check('the soft cap takes stars, never the mission', starsFor(100, SOFT_CAP) === 3 && starsFor(100, SOFT_CAP + 1) === 2 && starsFor(100, LAST_CALL + 1) === 1 && starsFor(0, 9999) === 1);
check('star thresholds', starsFor(STARS.two, 100) === 2 && starsFor(STARS.two - 1, 100) === 1 && starsFor(STARS.three, 100) === 3);

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
