// The field on fire (src/toybox/rooms/wheatMap.js) as numbers, without a browser: what stops the fire, and how far the water runs.
//   node tests/wheat.mjs       (part of npm run test:sim and npm run test:toybox-wheat)
import { BARN, BASE, BELT, CELL, DITCH, HOUSE, LEVEL, MEADOW, PLOT, PLUGS, POND, QUAILS, WHEAT, besideDitch, newEarth, newMeadow, newWater, newWheat, onDitch, roofAt } from '../src/toybox/rooms/wheatMap.js';

let failures = 0; const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const run = (g, s) => { for (let i = 0; i < s * 60 && g.burning.length; i++) g.step(1); }, south = (g, z) => { let n = 0; for (let i = 0; i < g.n; i++) if (g.fire[i] !== 0 && g.z(i) < z) n++; return n; }, seeded = () => { let r = 7; return () => (r = (r * 48271) % 2147483647) / 2147483647; };
const north = (g, o) => { for (let a = 0; a < o.nx; a += 2) g.light(o.x0 + a * CELL + 10, 590); };

{ const g = newWheat(seeded()); north(g, WHEAT); run(g, 200); check('nothing done, the fire goes through the whole field', south(g, -200) > 100, south(g, -200)); check('the green corner of the quails does not burn', g.fire[g.at(PLOT.x, PLOT.z)] === 0); }
{ const g = newWheat(seeded()); for (let i = 0; i < g.n; i++) if (g.z(i) > 140 && g.z(i) < 200) g.fuel[i] = 0; north(g, WHEAT); run(g, 200); check('one ploughed strip from end to end holds it', south(g, 140) === 0 && south(g, 300) > 50, [south(g, 140), south(g, 300)]); }
{ const g = newWheat(seeded()); for (let i = 0; i < g.n; i++) if (g.z(i) > 140 && g.z(i) < 200 && Math.abs(g.x(i)) > 40) g.fuel[i] = 0; north(g, WHEAT); run(g, 200); check('through a gap in it the fire gets by', south(g, 140) > 100, south(g, 140)); }
{ const g = newMeadow(seeded()); north(g, MEADOW); run(g, 200); check('the dry ditch does not hold it', south(g, 100) > 30, south(g, 100)); }

const depth = (w, s) => { const p = onDitch(s); return w.deep(p.x, p.z); }, dry = newEarth(), dam = newWater(dry); for (let i = 0; i < 3000; i++) dam.step();
check('the water stands in the pond, and no farther than the first place that has silted up', depth(dam, 20) > 5 && depth(dam, PLUGS[0].s + 40) < 1, [depth(dam, 20), depth(dam, PLUGS[0].s + 40)]);
{ const e = newEarth(); for (const o of PLUGS) for (const k of [-34, 0, 34]) e.scoop({ ...onDitch(o.s + k), heading: o.s > DITCH.corner ? 0 : Math.PI / 2, half: 13, long: 20, to: BASE - 20 }); const w = newWater(e); let n = 0; while (depth(w, DITCH.long - 20) < 1 && n < 6000) { w.step(); n++; } check('dug free, it runs all the way to the yard, in half a minute at most', n < 3600, n); check('and does not run over', [100, 300, 600].every(s => e.height(onDitch(s).x, onDitch(s).z) + depth(w, s) <= LEVEL + 1)); }
check('a silted place stands higher than the water can', PLUGS.every(o => dry.height(o.x, o.z) > LEVEL), PLUGS.map(o => dry.height(o.x, o.z)));
check('the ditch: from the pond, round its corner, to the yard', onDitch(0).x === POND.x && besideDitch(onDitch(DITCH.corner).x, onDitch(DITCH.corner).z).d < 0.01 && onDitch(DITCH.long).z === -250);
check('the quails sit in the belt and move to a corner that is safe', QUAILS.every(q => q.z > BELT.z0 && q.z < BELT.z1) && PLOT.z + PLOT.r < BELT.z0);
check('the thatch lies over the barn and nowhere else', roofAt(BARN.x, BARN.z) === BARN.top && roofAt(BARN.x + 90, BARN.z + 42) > BARN.wall && roofAt(HOUSE.x, HOUSE.z) === 0);
console.log(failures ? `\n${failures} failed` : 'all passed'); process.exit(failures ? 1 : 0);
