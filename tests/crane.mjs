// What hangs on the rope of the crane (src/sim/crane.js), and the scrapyard as numbers (toybox/rooms/scrapMap.js), without a browser.
//   node tests/crane.mjs       (part of npm run test:sim and npm run test:toybox-scrap)
import { fly, lands, newHook, swing, tilt } from '../src/sim/crane.js';
import { ENOUGH, FULL, HEAP, HOGS, HUT, KINDS, LAND, LOADS, NAP, PRESS, SCALE, TYRES } from '../src/toybox/rooms/scrapMap.js';

let failures = 0; const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const tip = { x: 0, y: 150, z: 0 }, flat = () => 0;

{ const h = newHook(tip, 90); for (let i = 0; i < 300; i++) swing(h, tip, 1); check('at rest it hangs under the tip', Math.hypot(h.x, h.z) < 0.01 && Math.abs(h.y - 60) < 0.5, h); }
{ const h = newHook(tip, 100); h.vx = 4; let most = 0, cross = [], was = 0; for (let i = 0; i < 600; i++) { swing(h, tip, 1, { calm: 0 }); most = Math.max(most, tilt(h, tip)); if (h.x < 0 && was >= 0) cross.push(i); was = h.x; } const T = cross[1] - cross[0]; check('pushed it swings, about two seconds there and back', most > 0.5 && T > 95 && T < 150, [most, T]); check('and the rope keeps its length', Math.abs(Math.hypot(h.x, h.y - 150, h.z) - 100) < 0.01); }
{ const swings = calm => { const h = newHook(tip, 100); h.vx = 4; let last = 0; for (let i = 0; i < 300; i++) { swing(h, tip, 1, { calm }); if (i > 180) last = Math.max(last, tilt(h, tip)); } return last; }; check('the calmer, the sooner it hangs still', swings(0.01) > swings(0.03) * 2, [swings(0.01), swings(0.03)]); }
{ const a = newHook(tip, 100), b = newHook(tip, 100); a.vx = b.vx = 3; for (let i = 0; i < 60; i++) swing(a, tip, 1); for (let i = 0; i < 120; i++) swing(b, tip, 0.5); check('whole and half steps agree', Math.hypot(a.x - b.x, a.y - b.y) < 4, [a.x, b.x]); }
{ const h = newHook(tip, 149); for (let i = 0; i < 200; i++) swing(h, tip, 1, { low: 40, under: flat }); check('a load that touches the ground stands on it, and the rope hangs slack', Math.abs(h.y - 40) < 0.01, h.y); }
{ const wall = x => (x > 30 ? 46 : 0), t = { ...tip }, low = newHook(t, 140), high = newHook(t, 90); for (let i = 0; i < 60; i++) { t.x += 0.8; swing(low, t, 1, { low: 5, under: wall }); swing(high, t, 1, { low: 5, under: wall }); } check('a wall stops what hangs too low, and what hangs higher goes over it', low.x <= 30.01 && high.x > 35, [low.x, high.x]); }
{ const p = { x: 0, y: 80, z: 0, vx: 3, vy: 1, vz: -1 }, q = lands(p, 0), dt = 0.05; let t = 0; while (p.y > 0) { fly(p, dt); t += dt; } check('where it will land is where it lands', Math.hypot(p.x - q.x, p.z - q.z) < 1.5 && Math.abs(t - q.t) < 0.5, [p, q]); check('let go in a swing it flies on', q.x > 50); }

const kg = LOADS.reduce((n, [k]) => n + KINDS[k].kg, 0); check('two hundred kilos lie in the yard, and he is the hundred that are missing', kg === ENOUGH && kg + KINDS.klamot.kg === FULL, kg);
const things = [[PRESS.x, PRESS.z, PRESS.r], [HEAP.x, HEAP.z, HEAP.r], [HUT.x, HUT.z, 80], [SCALE.x, SCALE.z, 90], [NAP.x, NAP.z, NAP.r], ...TYRES.map(o => [o.x, o.z, 42])], own = [...LOADS.map(([k, x, z]) => [x, z, KINDS[k].r]), ...HOGS.map(o => [o.x, o.z, KINDS.hog.r])];
check('every load lies free, and the magnet can hang over it', own.every(([x, z, r]) => things.every(([a, b, q]) => Math.hypot(a - x, b - z) > r + q + 15) && Math.abs(x) < LAND.x - 60 && Math.abs(z) < LAND.z - 60));
check('what the magnet carries fits into the press', Object.values(KINDS).every(k => k.r < PRESS.mouth)); check('what stands on the scale stands on the plate', SCALE.slots.every(o => Math.abs(o.x - SCALE.x) + 27 <= SCALE.half && Math.abs(o.z - SCALE.z) + 27 <= SCALE.half + 4));
console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
