// Recorded flights as numbers (src/playlog/metrics.js, format.js): made-up flights with known answers. Node only; part of npm run test:sim.
import { cleanText, flightsIn } from '../src/playlog/format.js';
import { metrics, pool, quantile } from '../src/playlog/metrics.js';

let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const near = (a, b, by) => a !== null && Math.abs(a - b) <= by;
/** Samples from `a` to `b`, `every` seconds, each as `at(t)` says over a player at rest who looks along +z. */
const samples = (a, b, every, at = () => ({})) => { const out = []; for (let t = a; t < b - 1e-9; t += every) out.push({ e: 's', t: Math.round(t * 1000) / 1000, p: [0, 0, 0], f: [0, 0, 1], v: 1, hp: 100, g: null, c: [0, 0, 0, 0], m: [0, 0], n: [0, 0], ...at(t) }); return out; };
const flight = (...events) => metrics([{ e: 'start', t: 0, v: 1, place: 'x' }, ...events.flat()].sort((a, b) => a.t - b.t));
const lock = (t, hit = false) => [{ e: 'tell', t: t - 0.7, k: 'lance', st: 'warn' }, { e: 'tell', t, k: 'lance', st: 'lock' }, ...(hit ? [{ e: 'tell', t: t + 0.9, k: 'lance', st: 'hit' }] : []), { e: 'tell', t: t + 1, k: 'lance', st: 'gone' }];
const STEP = 1 / 60, end = t => ({ e: 'end', t, done: true, stars: 2 });

const text = '{"e":"start","t":0,"place":"a"}\n{"e":"s","t":2}\n{"e":"s","t":1}\nrubbish\n{"e":"start","t":0,"place":"b"}\n{"e":"s","t":';
check('format: two flights in one file, in order, without what is broken', JSON.stringify(flightsIn(text).map(f => f.map(e => e.t))) === '[[0,1,2],[0]]', flightsIn(text));
check('format: only events are kept', cleanText(`${text}\n[1]\n{"e":1,"t":0}\n${JSON.stringify({ e: 'x', t: 0, a: 'y'.repeat(3000) })}`).trim().split('\n').length === 4);
check('quantile', quantile([4, 1, 3, 2], 0.5) === 2.5 && quantile([], 0.5) === null);

const k = (t, a, d) => ({ e: 'key', t, a, d, by: 'k' });
const h = flight(k(1, 'fire', 1), k(2, 'yawLeft', 1), k(3, 'yawLeft', 0), k(5, 'fire', 0), end(60));
check('hands: presses a minute, and how many at once while any is held', h.apm === 2 && h.keysAtOnce.mean === 1.25 && h.keysAtOnce.p95 === 2, h);

const byKey = flight(lock(2, true), samples(1, 5, STEP), k(2.3, 'rollLeft', 1), end(10));
check('dodge: a key after the flash', byKey.dodge.n === 1 && byKey.dodge.hit === 1 && near(byKey.dodgeMs, 300, 1), byKey.dodge);
const held = flight(lock(2), samples(1, 5, STEP, t => ({ c: [0, t < 2.4 ? -1 : 0, 0, 0] })), end(10));
check('dodge: held from before, then let go: no answer', held.dodge.n === 1 && held.dodge.moved === 0 && held.dodge.hit === 0 && held.dodgeMs === null, held.dodge);
const stick = flight(lock(2), samples(1, 5, STEP, t => ({ c: [0, t < 2.25 ? -1 : 1, 0, 0] })), end(10));
check('dodge: a stick thrown over', near(stick.dodgeMs, 250, 20), stick.dodge);
const mouse = flight(lock(2), samples(1, 5, STEP, t => ({ m: [t < 2.35 ? 2 : 25, 0] })), end(10));
check('dodge: the mouse, quicker than before', near(mouse.dodgeMs, 350, 20), mouse.dodge);
const twitch = flight(lock(2), samples(1, 5, STEP, t => ({ m: [Math.abs(t - 2.3) < 0.005 ? 25 : 2, 0] })), end(10));
check('dodge: one jump of the mouse is none', twitch.dodge.moved === 0, twitch.dodge);
const early = flight(lock(2), samples(1, 5, STEP), k(2.05, 'pitchUp', 1), end(10));
check('dodge: too soon is a guess', early.dodge.early === 1 && early.dodgeMs === null, early.dodge);

// The goal is 90 degrees to the right; the nose waits 0.5 s and then turns 60 degrees a second
const turning = t => { const a = Math.min(90, Math.max(0, t - 1.5) * 60) * Math.PI / 180; return { g: t < 1 ? null : [500, 0, 0], f: [Math.sin(a), 0, Math.cos(a)] }; };
const f = flight({ e: 'goal', t: 1, p: [500, 0, 0], on: [2, 0], seen: false }, samples(0, 6, 0.1, turning), end(6));
check('find: when the turn begins and when it is ahead', f.find.n === 1 && near(f.turnMs, 700, 60) && near(f.findMs, 1600, 60), f.find);
const never = flight({ e: 'goal', t: 1, p: [500, 0, 0], on: [2, 0], seen: false }, samples(0, 6, 0.1, () => ({ g: [500, 0, 0] })), end(6));
check('find: never', never.find.never === 1 && never.findMs === null && never.turnMs === null, never.find);
const ahead = flight({ e: 'goal', t: 1, p: [0, 0, 500], on: [0, 0], seen: true }, samples(0, 6, 0.1, () => ({ g: [0, 0, 500] })), end(6));
check('find: what is ahead already does not count', ahead.find.n === 0);

const st = flight({ e: 'stage', t: 0, i: 0, step: 'one', phase: 0 }, { e: 'hurt', t: 5, n: 10 }, { e: 'stage', t: 10, i: 0, step: 'one', phase: 0, rest: true }, { e: 'stage', t: 13, i: 1, step: 'two', phase: 0 }, { e: 'down', t: 15 }, { e: 'stage', t: 20, i: 1, step: 'two', phase: 1 }, end(30), samples(0, 30, 0.1, () => ({ n: [2, 1] })));
check('stages: times without the breather, phases, hits and crashes', JSON.stringify(st.stages) === JSON.stringify([{ i: 0, step: 'one', seconds: 10, hits: 1, downs: 0, phases: [10] }, { i: 1, step: 'two', seconds: 17, hits: 0, downs: 1, phases: [7, 10] }]), st.stages);
check('totals', st.hits === 1 && st.hitsPerMin === 2 && st.downs === 1 && st.accuracy === 0.5 && st.done && st.stars === 2, st);
const both = pool([byKey, stick, { ...f, place: 'y' }]);
check('pool: by place', both.length === 2 && both[0].flights === 2 && near(both[0].dodgeMs, 275, 15) && both[0].blows === 2 && both[1].findMs === f.findMs, both);
check('an empty flight has no numbers, and no error', metrics([]).seconds === 0 && metrics([]).apm === 0);
console.log(failures ? `${failures} failure(s)` : 'all passed'); process.exit(failures ? 1 : 0);
