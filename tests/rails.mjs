// The cellar railway as numbers (src/sim/rails.js, src/toybox/rooms/railwayMap.js, src/player/vehicles/railDrive.js): the line holds
// together, trains go where the points send them, and the one key throws the right ones.  node tests/rails.mjs   (part of npm run test:sim)
import { createTrain, gap, look } from '../src/sim/rails.js';
import { DEAD_ENDS, GAP, HIGH, LOOPS, POINTS, START, STATIONS, TABLE, TRACKS, WAGONS, newRailway } from '../src/toybox/rooms/railwayMap.js';
import { TOP, choose, gas } from '../src/player/vehicles/railDrive.js';

let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const at = (id, end) => { const t = TRACKS[id], p = t.at(end ? t.length : 0, {}); return { ...p, h: end ? p.h : p.h + Math.PI }; }; // looking out of the track
const turn = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

// --- The line ---
const loose = Object.entries(POINTS).flatMap(([id, { stem, legs }]) => legs.map(l => { const a = at(...stem), b = at(...l); return [id, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), turn(a.h - b.h - Math.PI)]; })).filter(([, d, h]) => d > 0.5 || h > 0.1);
check('at every set of points the tracks meet, without a kink', !loose.length, loose);
check('the whole line lies on the table', Object.values(TRACKS).every(t => { for (let s = 0; s <= t.length; s += 10) { const p = t.at(s, {}); if (Math.abs(p.x) > TABLE.x - 20 || Math.abs(p.z) > TABLE.z - 20) return false; } return true; }));
{ const a = at('v1', 1), b = at('v2', 0); check('the old line breaks off on the viaduct, as far as three plates reach', a.y === HIGH && b.y === HIGH && a.x === GAP.x && b.x === GAP.x && Math.abs(a.z - b.z) === GAP.z0 - GAP.z1, [a, b]); }
check('stations and wagons lie on tracks that are long enough', STATIONS.every(s => s.to <= TRACKS[s.track].length && s.to - s.from > 150) && WAGONS.every(w => w.s < TRACKS[w.track].length));

// --- Trains ---
const lay = (track, s, dir = 1, length = 274) => { const net = newRailway(); return { net, train: createTrain(net, { track, s, dir, length }) }; };
const round = (net, train, d) => { const seen = []; for (let i = 0; i < d; i += 4) { if (train.move(4) < 3.9) { seen.push('stop'); break; } if (seen.at(-1) !== train.track.id) seen.push(train.track.id); } return seen; };
{ const { net, train } = lay(START.track, START.s); const way = round(net, train, 4600); check('left alone, one goes round the main ring', ['m5', 'm6', 'm8', 'm11', 'm12', 'm1', 'm2'].every(id => way.includes(id)) && way.every(id => id[0] === 'm'), way); }
{ const { net, train } = lay('o4', 100, 1, 106); const way = round(net, train, 9000); check('and the Late One the outer one', way.every(id => id[0] === 'o') && way.length > 6, way); }
{ const { net, train } = lay('m4', 10); net.points.F1.set = 1; const way = round(net, train, 3000); check('points thrown for it send a train into the siding, to its buffer', way.at(-2) === 'f1' && way.at(-1) === 'stop', way); }
{ const { net, train } = lay('f1', 300); net.points.F1.set = 0; train.move(-700); check('backing out against the blades pushes them over', net.points.F1.set === 1 && train.track.id[0] === 'm', [net.points.F1.set, train.track.id]); }
{ const { net, train } = lay('m2', 300), other = createTrain(net, { track: 'm2', s: 0, dir: 1, length: 100 }); other.put({ track: 'm1', s: 20, dir: 1 }); const g = gap(net, other, 1, train, 2000); check('the gap to the train ahead is measured along the track', Math.abs(g - (TRACKS.m1.length - 20 + 300 - 274)) < 1, g); }
{ const { net, train } = lay('m5', 20); const n = look(net, train, 1, 3000).nodes.filter(q => q.facing).map(q => q.node.id); check('it sees the points ahead in their order', n[0] === 'F1' && n.indexOf('N1') > 0 && n.indexOf('F3') > n.indexOf('N1'), n); }

// --- Gas, and the one key ---
{ let v = 0; for (let i = 0; i < 300; i++) v = gas(v, 1, 1); const top = v; let d = 0; while (v > 0) { v = gas(v, -1, 1); d += v; } check('full gas reaches the top speed, and the brake stops it within a platform', top === TOP.plain && d < 205, [top, d]); for (let i = 0; i < 200; i++) v = gas(v, -1, 1); check('from a standstill the brake goes on into reverse, slowly', v === -TOP.back, v); }
{ const { net, train } = lay('m5', 20); const p = choose(net, train, 3); check('driving on, the key is for the next points ahead', p?.node.id === 'F1' && p.why === 'ahead', p?.node.id); }
{ // whoever chases us is still before the siding, and we are past it
    const { net, train } = lay('m6', 290); const chaser = createTrain(net, { track: 'm4', s: 40, dir: 1, length: 106 }), o = { chaser, dead: DEAD_ENDS }, p = choose(net, train, 3, o);
    check('with somebody after us it is for the points between him and us', p?.node.id === 'F1' && p.why === 'chaser' && !p.armed && !p.set, p && [p.node.id, p.why]);
    train.put({ track: 'm6', s: 100, dir: 1 }); check('while we still stand on them they are only made ready', choose(net, train, 3, o)?.armed === true);
    net.points.F1.set = 1; check('and once they lie right for him a second press has nothing to spoil', choose(net, train, 3, o).set === true); net.points.F1.locked = true; check('blocked points are never offered', choose(net, train, 3, o)?.node.id !== 'F1');
}
check('each passing loop has points to go in by and points to throw against him', LOOPS.every(l => POINTS[l.into].stem && POINTS[l.out].legs.map(q => q[0]).join() === l.tracks.join()));

console.log(failures ? `\n${failures} failure(s)` : '\nAll good');
process.exit(failures ? 1 : 0);
