// What a plane tows on a line (src/sim/tow.js). Run with `node tests/tow.mjs`.
import { newTow, trail, trailing } from '../src/sim/tow.js';

let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const L = 12, far = (o, t) => Math.hypot(o.x - t.x, o.y - t.y, o.z - t.z), angle = (o, t) => Math.atan2(Math.hypot(o.x - t.x, o.z - t.z), t.y - o.y);
const fly = (o, tip, n, v, dt = 1) => { let long = 0; for (let i = 0; i < n; i++) { tip.x += v.x * dt; tip.y += v.y * dt; tip.z += v.z * dt; trail(o, tip, L, dt); long = Math.max(long, far(o, tip)); } return long; };

{ const tip = { x: 0, y: 100, z: 0 }, o = newTow(tip, L); fly(o, tip, 200, { x: 0, y: 0, z: 0 }); check('it hangs straight down when the plane stands', angle(o, tip) < 0.01 && Math.abs(far(o, tip) - L) < 0.01, o); }
{ const tip = { x: 0, y: 100, z: 0 }, o = newTow(tip, L), long = fly(o, tip, 400, { x: 0, y: 0, z: 0.6 }), a = angle(o, tip);
    check('in flight it trails behind, on a line that never stretches', o.z < tip.z - 4 && long < L + 1e-6 && Math.abs(a - trailing(0.6)) < 0.05, { a, want: trailing(0.6), long }); }
{ const tip = { x: 0, y: 100, z: 0 }, o = newTow(tip, L); fly(o, tip, 200, { x: 0, y: 0, z: 0.6 }); fly(o, tip, 12, { x: 0.6, y: 0, z: 0 }); check('in a turn it swings out to the far side', o.z > tip.z - 12 && o.x < tip.x - 2, { x: o.x - tip.x, z: o.z - tip.z }); }
{ const run = dt => { const tip = { x: 0, y: 100, z: 0 }, o = newTow(tip, L); fly(o, tip, 60 / dt, { x: 0, y: 0, z: 0.6 }, dt); return angle(o, tip); }, a = run(1), b = run(0.25); check('short steps come to the same', Math.abs(a - b) < 0.06, { a, b }); }
{ const tip = { x: 0, y: 5, z: 0 }, o = newTow(tip, L); for (let i = 0; i < 100; i++) trail(o, tip, L, 1, 1); check('it lies on the floor, not in it', o.y >= 1 - 1e-6, o); }
{ const tip = { x: 0, y: 100, z: 0 }, o = newTow(tip, L); trail(o, { x: 500, y: 100, z: 0 }, L, 1); check('a plane that is set down elsewhere has it under its belly at once', o.x === 500 && o.y === 100 - L && o.vx === 0, o); }
process.exit(failures ? 1 : 0);
