// The frozen pond without a browser (src/sim/ice.js, src/toybox/rooms/pondMap.js): what glides and hardly brakes, the jet of air, powder snow, the line round the post.
//   node tests/ice.mjs       (part of npm run test:sim)
import { POWDER, away, createPowder, glide, inJet, keepIn, newLine, slide, turnsOf, wind } from '../src/sim/ice.js';
import { BOULDERS, FACE_OFF, FLOAT, GOAL, HEAP, LANTERNS, LIE, POND, POST, inHole, newPowder, onIce } from '../src/toybox/rooms/pondMap.js';
import { newSnow } from '../src/toybox/rooms/snowMap.js';
import { ROUTE } from '../src/toybox/story/route.js';

let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const GEAR = { push: 0.046, back: 0.046, side: 0.034, drag: 0.0135, grip: 0.021, turn: 0.043, spin: 0.09 }, still = () => ({ x: 0, z: 0, heading: 0, rate: 0, v: 0, vx: 0, vz: 0 });
const run = (t, input, n, dt = 1) => { for (let i = 0; i < n / dt; i++) glide(t, GEAR, { forward: 0, turn: 0, strafe: 0, ...input }, dt); return t; };

{ const t = run(still(), { forward: 1 }, 240), v = t.v, z = t.z; run(t, {}, 60); check('let go, he glides on for a long way', v > 2.5 && t.z - z > 80 && t.v > v * 0.3, { v, on: t.z - z, left: t.v }); }
{ const a = run(still(), { forward: 1 }, 240), b = { ...a }, z = a.z; run(a, {}, 60); run(b, { forward: -1 }, 60); check('braking with the fan stops him sooner', b.z - z < (a.z - z) * 0.8 && b.v < 0.8, [a.z - z, b.z - z, b.v]); }
{ const t = run(still(), { forward: 1 }, 240), was = t.vz; run(t, { turn: 1 }, 36); check('a turn turns his nose, he himself drifts on', t.heading < -0.9 && t.vz > was * 0.35, { heading: t.heading, vz: t.vz }); }
{ const t = run(still(), { strafe: 1 }, 60); check('leaning over to the right he slips to the right (−x, looking along +z)', t.x < -20 && Math.abs(t.z) < 0.01, t); }
{ const a = run(still(), { forward: 1, turn: 0.3 }, 200), b = run(still(), { forward: 1, turn: 0.3 }, 200, 0.5); check('half steps lead to about the same place', Math.hypot(a.x - b.x, a.z - b.z) < 12, [a, b]); }

const jet = { x: 0, z: 0, dx: 0, dz: 1, reach: 200, near: 20, wide: 0.3 };
check('the jet is felt before it, less far away and beside it, and not behind', inJet(jet, 0, 20) > inJet(jet, 0, 150) && inJet(jet, 0, 20) > inJet(jet, 15, 20) && inJet(jet, 0, -10) === 0 && inJet(jet, 0, 201) === 0 && inJet(jet, 60, 20) === 0);
check('it is wider farther away', inJet(jet, 50, 150) > 0 && inJet(jet, 50, 40) === 0);
{ const d = createPowder({ x0: -300, z0: -300, nx: 50, nz: 50, cell: 12 }, { depth: () => 10, shut: x => x > 200 }), sum = () => d.h.reduce((k, y) => k + y, 0), before = sum(), beside = d.mean(-150, 100, 30); d.clean(); let moved = 0; for (let i = 0; i < 400; i++) moved += d.blow(jet, 1);
    check('the jet carries the snow off, and what lies beside it stays', d.mean(0, 80, 20) < 2 && d.mean(-150, 100, 30) === beside && moved > 100, d.mean(0, 80, 20)); check('some of it is blown away, none is made', sum() < before && Math.max(...d.h) <= POWDER.most + 0.01, [before, sum()]); check('only rows that changed are drawn again', d.dirty.b0 > 20 && d.dirty.b1 < 50, d.dirty); check('nothing lies where nothing can lie', d.height(250, 0) === 0);
    d.melt(-150, -150, 60, 1); check('melted snow is gone, but only there', d.mean(-150, -150, 40) === 0 && d.mean(-150, -260, 20) === 10); }
{ const o = { x: 730, z: 0, vx: 3, vz: 1 }, hard = keepIn(o, POND, 40, 0.45); check('the shore sends him back', hard > 2 && o.vx < 0 && o.x <= 700 && o.vz > 0.9, o); const p = { x: 5, z: 0, vx: -2, vz: 0 }; away(p, 0, 0, 20, 0.5); check('so does a round thing', p.x === 20 && p.vx === 1, p); const q = slide({ x: 0, z: 0, vx: 2, vz: 0 }, 0.99, 1); check('what slides loses a little', q.vx === 1.98 && q.x === 1.98); }

const line = (n, back = 0) => { const at = a => [POST.x + Math.sin(a) * 100, POST.z + Math.cos(a) * 100], a0 = Math.PI / 2, w = newLine(POST, ...at(a0)); for (let i = 0; i <= n * 60; i++) wind(w, POST, ...at(a0 + i / 60 * Math.PI * 2)); for (let i = 0; i <= back * 60; i++) wind(w, POST, ...at(a0 + (n - i / 60) * Math.PI * 2)); return turnsOf(w); };
check('the line only passes the post: no turn yet', line(0.4) === 0); check('two and a half times round make two turns, either way', Math.abs(line(2.5) - 2) < 0.05 && Math.abs(line(1, 3.5) - 2) < 0.05, [line(2.5), line(1, 3.5)]); check('back again it comes off', line(2.5, 1) < 1.1, line(2.5, 1));

{ const d = newPowder(); check('a heap of snow lies on every lantern', LANTERNS.every(l => d.mean(l.x, l.z, HEAP.bare) > HEAP.thin * 3)); check('the rink before the goal is nearly bare', d.mean(300, 0, 80) < 1.5, d.mean(300, 0, 80)); }
check('everything stands on the ice, away from the shore', [...LANTERNS, ...BOULDERS, FACE_OFF, FLOAT, LIE, POST, GOAL].every(o => onIce(o.x, o.z) < 0.85), [...LANTERNS, ...BOULDERS, FACE_OFF, FLOAT, LIE, POST, GOAL].map(o => +onIce(o.x, o.z).toFixed(2)));
check('the hole leaves the lanterns, the goal, the post, his bed and the float on the ice', [...LANTERNS, GOAL, POST, LIE, FLOAT].every(o => !inHole(o.x, o.z, 1.15)));
{ const fields = { pond: newPowder(), snow: newSnow() }, buried = Object.entries(fields).flatMap(([id, f]) => Object.values(ROUTE[id].exits).filter(e => e.door).filter(({ door: { at: [x, , z] } }) => [[0, 0], [28, 0], [-28, 0], [0, 28], [0, -28]].some(([a, b]) => f.height(x + a, z + b) > 0)).map(() => id)); check('no hidden way out lies under the snow, here or on the estate', !buried.length, buried); }
console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
