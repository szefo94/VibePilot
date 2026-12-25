// The earth and the water of the dig behind the shed (src/sim/snow.js, src/sim/water.js, toybox/rooms/fossilMap.js), without a browser.
//   node tests/fossil.mjs       (part of npm run test:sim and npm run test:toybox-fossil)
import { createSnow } from '../src/sim/snow.js';
import { createWater } from '../src/sim/water.js';
import { BASE, BASIN, BLOCK, LEVEL, LINE, MOAT, SLABS, newEarth, newWater, onLine } from '../src/toybox/rooms/fossilMap.js';

let failures = 0; const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const near = (a, b, by) => Math.abs(a - b) <= by, field = (o = {}) => createSnow({ x0: -200, z0: -200, nx: 50, nz: 50, cell: 8 }, { depth: () => 46, slope: 1.5, ...o });

{ const e = field(), was = e.volume(), got = e.scoop({ x: 0, z: 0, heading: 0.6, half: 22, long: 27, to: 28 }); check('a bucket cuts down to its level, and no deeper', near(e.height(0, 0), 28, 1.5) && e.height(60, 60) === 46, e.height(0, 0)); check('what it holds is what the ground has lost', got > 20000 && near(e.volume() + got, was, 30), [got, was - e.volume()]);
    e.add(90, 0, got, 27); for (let i = 0; i < 200; i++) e.settle(2); check('tipped out it lies there, in a heap', e.height(90, 0) > 56 && near(e.volume(), was, 60), e.height(90, 0)); const more = e.scoop({ x: 90, z: 0, heading: 0, half: 22, long: 27, to: 0, most: 9000 }); check('and it holds no more than it can', more <= 9000.5 && more > 8900, more); }
{ const e = field({ shut: x => Math.abs(x) < 20 }); e.open(0, 0, 60, 40); check('where something stood there is ground again', e.at(0, 0) >= 0 && near(e.height(0, 0), 40, 0.1)); }
{ const e = field({ depth: (x, z) => (Math.hypot(x, z) < 60 ? 20 : 46) }), w = createWater(e, { x: 0, z: 0, r: 30, level: 38, rate: 0.3 }); for (let i = 0; i < 1500; i++) w.step(); let least = 99, most = 0; e.within(0, 0, 40, i => { const top = e.h[i] + w.w[i]; least = Math.min(least, top); most = Math.max(most, top); });
    check('a pond fills up to the height of its spring, stands level, and rests', near(least, 38, 0.6) && near(most, 38, 0.6) && w.moving < 1, [least, most, w.moving]); check('uphill it does not go', w.deep(90, 0) < 0.01 && w.nearest(150, 0).d > 70, w.deep(90, 0)); }

/** The ditch as she digs it: along the string, so many cuts in each place. */
const dig = (e, s, times = 1) => { const p = onLine(s); for (let i = 0; i < times; i++) e.scoop({ x: p.x, z: p.z, heading: LINE.heading, half: 22, long: 27, to: Math.max(0, e.mean(p.x, p.z, 16) - 18), most: 36000 }); while (e.settle(1)); }, foot = (w, i) => w.deep(BLOCK.x + Math.sin(SLABS[i]) * MOAT.mid, BLOCK.z + Math.cos(SLABS[i]) * MOAT.mid);
{ const e = newEarth(), w = newWater(e); check('on the first morning the water stays in its puddle', w.deep(BASIN.x, BASIN.z) > 8 && SLABS.every((_, i) => foot(w, i) < 0.1) && LEVEL < BASE);
    for (let s = LINE.from; s <= LINE.to + 10; s += 46) dig(e, s); const t = performance.now(); for (let i = 0; i < 1200; i++) w.step(); const ms = (performance.now() - t) / 1200; check('one cut all along is not enough: at a hump the water stops', SLABS.every((_, i) => foot(w, i) < 0.1), SLABS.map((_, i) => foot(w, i)));
    for (const s of LINE.humps) for (const d of [-14, 0, 14]) dig(e, s + d); for (let i = 0; i < 1500; i++) w.step(); const wet = SLABS.map((_, i) => foot(w, i) > 1.2); check('dig there once more and it runs, to five of the eight slabs and no farther', wet.slice(0, 5).every(Boolean) && !wet.slice(5).some(Boolean), SLABS.map((_, i) => +foot(w, i).toFixed(1))); check('a step of the water costs far less than a frame', ms < 1, ms); }
console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
