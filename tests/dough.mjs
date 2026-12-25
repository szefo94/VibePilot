// Yeast dough without a browser (src/sim/dough.js, src/toybox/rooms/pastryMap.js): the slower the flatter, it rises again, flour and frost keep it down.
//   node tests/dough.mjs       (part of npm run test:sim)
import { DRUM, FLAT, THIN, YEAST, createDough, pressOf } from '../src/sim/dough.js';
import { BIG, CAKE, CUT, SPOTS, inCake, newDough, warmth } from '../src/toybox/rooms/pastryMap.js';

let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const field = more => createDough({ x0: -300, z0: -300, nx: 50, nz: 50, cell: 12 }, { depth: () => 24, ...more });
/** Once across it, northwards, with two drums one behind the other. */
const pass = (d, v, heavy = false, x = 0) => { for (let z = -330; z < 330; z += v) for (const back of [0, 62]) d.roll({ x, z: z - back, heading: 0, half: 44, press: pressOf(v, heavy) }); return d.mean(x, 0, 30); };
const wait = (d, seconds) => { for (let i = 0; i < seconds * 60; i++) d.rise(1); };

const fast = pass(field(), 2.2), slow = pass(field(), 0.8), heavy = pass(field(), 1.2, true);
check('the slower, the flatter', slow < fast - 3 && pressOf(0.5) > pressOf(1) && pressOf(1) > pressOf(2), { fast, slow });
check('at full speed one pass is not enough, under full weight it is', fast > THIN && heavy < THIN && slow < THIN, { fast, heavy, slow });
check('standing still presses nothing', pressOf(0) === 0 && pressOf(0, true) === 0);
{ const d = field(); pass(d, 1.2, true); check('it stays flat for three quarters of a minute', (wait(d, 44), d.mean(0, 0, 30) < THIN), d.mean(0, 0, 30)); wait(d, 90); check('and then it has risen again', d.mean(0, 0, 30) > 20, d.mean(0, 0, 30)); }
{ const d = field(); pass(d, 1.2, true); d.dust(0, 0, 60); wait(d, 110); const under = d.mean(0, 0, 30), beside = d.mean(0, 200, 25); check('under flour it rises later', under < THIN && beside > 18, { under, beside }); check('flour can be eaten away', d.sweep(0, 0, 30, 1) && d.floured(0, 0) === 0 && !d.sweep(0, 0, 20, 1)); }
{ const d = field({ warm: x => (x > 0 ? 2 : 1) }); pass(d, 1.2, true, 100); pass(d, 1.2, true, -100); wait(d, 60); check('by the stove it rises sooner', d.mean(100, 0, 25) > d.mean(-100, 0, 25) + 4, [d.mean(100, 0, 25), d.mean(-100, 0, 25)]); }
{ const d = field(); pass(d, 1.2, true); d.cold = { x: 0, z: 0, r: 90 }; wait(d, 125); check('in the frost it does not rise', d.mean(0, 0, 30) < THIN && d.mean(0, 200, 25) > 18); }
{ const d = createDough({ x0: -300, z0: -300, nx: 50, nz: 50, cell: 12 }, { depth: (x, z) => (Math.hypot(x, z) < 120 ? 24 : 0) }), all = () => d.h.reduce((k, y) => k + (y > 0.6 ? 1 : 0), 0), before = all(); for (const x of [-60, 20, 90]) pass(d, 1.2, true, x); check('rolled out, the cake grows wider', all() > before * 1.15, [before, all()]); }
{ const d = field(); pass(d, 1.2, true); d.puff(0, 0, 60); check('a burst bubble pushes it up', d.mean(0, 0, 40) > 18); d.hole(0, 0, 30); check('what is cut out is gone, and does not grow back', d.mean(0, 0, 24) === 0 && (wait(d, 60), d.mean(0, 0, 24) === 0)); }
{ const d = newDough(), whole = d.thin(); check('at first all of the cake is thick, with room to grow', whole < 0.12 && d.mean(CAKE.x, CAKE.z, 200) > 18 && d.height(CAKE.x + CAKE.a * 0.95, CAKE.z) < 1, whole); }
check('every cutter has its place well on the dough, apart from the others', SPOTS.every((s, i) => inCake(s.x, s.z) < 0.72 && SPOTS.every((o, j) => i === j || Math.hypot(s.x - o.x, s.z - o.z) > CUT.ring * 1.8)));
check('the largest cutter hangs over the dough, the stove is felt on its side only', inCake(BIG.x, BIG.z) < 0.1 && warmth(400, 100) > 1.3 && warmth(-300, 0) === 1);
check('its numbers hang together', FLAT < THIN && DRUM.heavy > DRUM.light && YEAST.flour > 1);
console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
