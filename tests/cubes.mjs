// The cubes of the garbage truck (src/sim/cubes.js), and the yard as numbers (toybox/rooms/yardMap.js), without a browser.
//   node tests/cubes.mjs       (part of npm run test:sim and npm run test:toybox-yard)
import { CUBES, DRAUGHT, KINDS, SHAKE, arc, draught, newRack, next, pull, put, reachOf, shake, shoot, swap, turns } from '../src/sim/cubes.js';
import { BALCONY, BINS, CONTAINERS, GRATE, LAND, SKIP, SPOT, TREE } from '../src/toybox/rooms/yardMap.js';

let failures = 0; const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const rack = (...list) => { const r = newRack(); for (const k of list) put(r, k); return r; };

{ const r = rack('paper', 'metal', 'bio'); check('the last one loaded flies first', shoot(r) === 'bio' && shoot(r) === 'metal' && shoot(r) === 'paper' && shoot(r) === null); }
{ const r = rack('paper', 'metal', 'bio'); check('at the back the oldest is pulled out', pull(r) === 'paper' && next(r) === 'bio' && pull(newRack()) === null); }
{ const r = rack('paper', 'metal', 'bio'), n = turns(r, 'paper'); for (let i = 0; i < n; i++) swap(r); check('swapped as often as it says, the wanted one lies in front, and none is lost', n === 2 && next(r) === 'paper' && r.list.length === 3 && turns(r, 'glass') === -1, r.list); }
{ const r = rack(...Array(6).fill('metal')); check('six fit on the roof, a seventh does not', !put(r, 'bio') && r.list.length === 6); }
check('paper flies farthest, metal the shortest way', CUBES.paper.far > CUBES.bio.far && CUBES.bio.far > CUBES.metal.far && KINDS.every(k => reachOf(k, 9999) === CUBES[k].far && reachOf(k, 0) === CUBES[k].near));
{ const a = { x: 0, y: 60, z: 0 }, b = { x: 200, y: 0, z: 100 }, o = {}; const ends = [0, 1].map(k => ({ ...arc('paper', a, b, k, o) })); arc('paper', a, b, 0.5, o); const high = o.y; arc('metal', a, b, 0.5, o); check('it leaves the launcher and comes down where the ring is, paper high, metal flat', ends[0].y === 60 && ends[1].x === 200 && Math.abs(ends[1].y) < 1e-9 && high > 120 && o.y < 60, [ends, high, o.y]); }
{ const frames = q => { let g = 1, n = 0; while (g > 0 && n < 2000) { g = shake(g, q, 1); n++; } return n; }, hard = 2.45 * 2.45 / 37; check('a sharp turn at full speed throws them off within a second, a gentle one never', frames(hard) < 60 && frames(SHAKE.sharp * 0.9) === 2000, [frames(hard)]); }
check('the nearer, the harder he draws, and at full speed one gets away', draught(80) > draught(200) && draught(200) > draught(400) && draught(DRAUGHT.far) === 0 && draught(62) < 2.45, [draught(62), draught(200)]);

const things = [...CONTAINERS.map(o => [o.x, o.z, 38]), [TREE.x, TREE.z, TREE.r]]; check('beside every bin there is room for the truck', BINS.filter(b => b.lock !== 'grate').every(b => things.every(([x, z, r]) => Math.hypot(x - b.x, z - b.z) > r + 14 + 60) && Math.abs(b.x) < LAND.x - 60 && Math.abs(b.z) < LAND.z - 60));
check('the arm reaches the bin behind the grate from before it', BINS.find(b => b.lock === 'grate').z - GRATE.z < 40); check('paper reaches the balcony from the yard, metal does not get that high', BALCONY.z - 300 < CUBES.paper.far && CUBES.metal.up + 60 < BALCONY.y); check('where the caretaker puts his bin the Sack does not sit', Math.hypot(SPOT.x - SKIP.x, SPOT.z - SKIP.z) > 300);
console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
