// The squad and its catapult as numbers (src/sim/squad.js), and the birthday table (toybox/rooms/birthdayMap.js), without a browser.
//   node tests/squad.mjs       (part of npm run test:sim and npm run test:toybox-birthday)
import { SLOTS, apart, arc, flight, onPlate, place, walk, winds } from '../src/sim/squad.js';
import { BAR, BED, BISCUITS, BOLT, CAKE, CANDLES, GATE, GLASS, LAND, RIVER, ROPE, SOLID, TOWERS, WALL, dry, wet } from '../src/toybox/rooms/birthdayMap.js';

let failures = 0; const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const near = (a, b, by = 1e-6) => Math.hypot(a.x - b.x, a.z - b.z) < by;

check('+z of a slot is ahead of the catapult, whichever way she looks', near(place({ x: 10, z: 20, heading: 0 }, [0, 30]), { x: 10, z: 50 }) && near(place({ x: 0, z: 0, heading: Math.PI / 2 }, [0, 30]), { x: 30, z: 0 }));
check('eight places, none in another', SLOTS.length === 8 && SLOTS.every((a, i) => SLOTS.every((b, j) => i === j || Math.hypot(a[0] - b[0], a[1] - b[1]) > 20)));
{ const m = { x: 0, z: 0 }; let left = 1, n = 0; while (left > 0 && n++ < 100) left = walk(m, 30, 40, 3, 1); check('a man walks at his pace, and stops where he was sent', near(m, { x: 30, z: 40 }) && n === 17, [m, n]); }
{ const a = { x: 0, z: 0 }, b = { x: 0, z: 0 }; walk(a, 100, 0, 3, 1); for (let i = 0; i < 2; i++) walk(b, 100, 0, 3, 0.5); check('whole and half steps agree', near(a, b)); }
{ const men = Array.from({ length: 8 }, () => ({ x: 5, z: 5 })); for (let i = 0; i < 120; i++) apart(men, 15); let least = Infinity; men.forEach((a, i) => men.forEach((b, j) => { if (i < j) least = Math.min(least, Math.hypot(a.x - b.x, a.z - b.z)); })); check('eight men on one spot make room for one another', least > 11, least); }
check('the more men, the sooner the catapult is wound up, but one can do it alone', winds(0) < 200 && winds(8) < winds(3) && winds(3) < winds(0) && winds(20) === winds(8) && winds(8) > 30, [winds(0), winds(3), winds(8)]);
check('a longer throw takes longer and goes higher', flight(300) > flight(100) && arc(300) > arc(100));
{ const plate = { x: 5, z: 9, angle: 0.4, spin: 0.01 }, p = onPlate(plate, 88, 1, 50), later = onPlate({ ...plate, angle: plate.angle + 0.5 }, 88, 1); check('where a candle will be is where it is when the cake has turned so far', near(p, later) && Math.abs(Math.hypot(p.x - 5, p.z - 9) - 88) < 1e-9); }

{ const o = { x: 300, z: -100 }; check('nobody stands in the juice', dry(o, 10, false) && !wet(o.x, o.z, false), o); const q = { x: 0, z: -110 }; check('before there is a bridge not in the middle either', dry(q, 10, false)); const b = { x: 48, z: -110 }; check('on the bridge one keeps off its edges, and gets across', !dry(b, 10, true) && b.x < BAR.half && b.z === -110 && !wet(b.x, b.z, true), b); }
check('the bar reaches over the juice when it falls', BAR.z < RIVER.z0 && BAR.z + BAR.h > RIVER.z1 + 10);
check('the squad fits over the bridge and through the gate', Math.max(...SLOTS.map(([x]) => Math.abs(x))) + 7 < GATE.half && Math.max(...SLOTS.map(([x]) => Math.abs(x))) + 7 < BAR.half);
check('what has to be done lies free', [ROPE, GLASS, BISCUITS, { x: BOLT.x, z: BOLT.z - 16 }].every(p => SOLID.every(([x, z, r]) => Math.hypot(p.x - x, p.z - z) > r + 60) && Math.abs(p.x) < LAND.x - 60 && Math.abs(p.z) < LAND.z - 60));
check('from behind the gate the far candles are in reach, and from the south side both towers', Math.hypot(CAKE.x, CAKE.z + CANDLES.r - WALL.z - 60) < 330 && TOWERS.every(o => Math.hypot(o.x, o.z - 0) < 330)); check('and the bed from beside the cake', Math.hypot(BED.x, BED.z - WALL.z - 60) < 330);
console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
