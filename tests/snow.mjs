// Loose snow as numbers (src/sim/snow.js), without a browser: nothing is lost, it lies where it was pushed, and heaps slide.
//   node tests/snow.mjs       (part of npm run test:sim and npm run test:toybox-snow)
import { createSnow } from '../src/sim/snow.js';

let failures = 0; const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const field = (o = {}) => createSnow({ x0: -400, z0: -400, nx: 80, nz: 80, cell: 10 }, { depth: () => 16, ...o }), near = (a, b, by) => Math.abs(a - b) <= by;
/** A blade 68 wide along +z through the middle, or along another heading. */
const drive = (s, { side = 0, from = -300, to = 200, x = 0, heading = 0, step = 2, ...o } = {}) => { let last = null; for (let q = from; q < to; q += step) { last = s.blade({ x: x + Math.sin(heading) * q, z: Math.cos(heading) * q, heading, side, half: 34, ...o }); s.settle(2); } return last; };

{ const s = field(), was = s.volume(); drive(s); check('a blade that is straight clears its way and pushes a wall ahead', s.height(0, 0) < 1 && s.height(0, 214) > 24, [s.height(0, 0), s.height(0, 214)]); check('nothing is lost', near(s.volume(), was, was * 1e-4), [was, s.volume()]);
    check('the wall runs over at both ends alike', near(s.mean(60, 0, 25), s.mean(-60, 0, 25), 4) && s.mean(60, 0, 25) > 17, [s.mean(60, 0, 25), s.mean(-60, 0, 25)]); }
{ const s = field(), was = s.volume(); const last = drive(s, { side: 1 }); // looking along +z, right is −x
    check('set to the right it throws to the right', s.mean(-62, 0, 20) > 26 && near(s.height(80, 0), 16, 1), [s.mean(-62, 0, 20), s.height(80, 0)]); check('and hardly pushes anything ahead', last.front < 18 && near(s.volume(), was, was * 1e-4), last); }
{ const s = field(); drive(s, { side: -1, heading: Math.PI / 2 }); check('left is left whichever way it looks', s.mean(0, -62, 20) > s.mean(0, 62, 20) + 6, [s.mean(0, 62, 20), s.mean(0, -62, 20)]); }
{ const s = field({ depth: () => 0 }); s.add(0, 0, 300000, 20); while (s.settle(1)); let steep = 0; for (let x = -200; x < 200; x += 10) steep = Math.max(steep, Math.abs(s.h[s.at(x + 10, 5)] - s.h[s.at(x, 5)])); check('a heap slides until it is no steeper than it can be, and then rests', steep < 9.5 && near(s.volume(), 300000, 30), steep); }
{ const s = field({ shut: x => x < -40 && x > -90 }), was = s.volume(); drive(s, { side: 1 }); check('against a house it goes where there is room', s.height(0, 0) < 4 && near(s.volume(), was, was * 1e-4) && [...s.h].every((v, i) => !s.shut[i] || v === 0), s.height(0, 0)); }
{ const s = field(), was = s.volume(), got = s.take(0, 0, 60, 0.5); check('what is taken up is gone from the ground, and can be put down again', got > 0 && near(s.mean(0, 0, 50), 8, 0.5) && near(s.volume() + got, was, 20) && s.add(0, 0, got, 50) === got && near(s.volume(), was, was * 1e-4)); }
for (const [side, heading] of [[1, 0], [0, 0], [-1, 0.6], [0, 0.6]]) { // as the plough sets it (toybox/rooms/snowModels.js, BLADE)
    const s = field({ depth: () => 28 }), was = s.volume(), S = Math.sin(heading), C = Math.cos(heading); drive(s, { side, heading, half: 48, firm: 5 }); while (s.settle(1)); let least = Infinity;
    for (let q = -200; q < 100; q += 10) { let wide = 0; for (const t of [1, -1]) for (let u = 0; u < 90 && s.height(S * q - t * C * u, C * q + t * S * u) < 2.5; u++) wide++; least = Math.min(least, wide); }
    check(`deep snow stays out of the lane, all of the blade wide (side ${side}, heading ${heading})`, least >= 68 && near(s.volume(), was, was * 1e-4), least); }
{ const s = field(); s.clean(); check('what has not changed is not drawn again', s.dirty === null && s.settle(3) === 0); drive(s, { from: 0, to: 20 }); const d = s.dirty; check('and what has, only there', d.a1 - d.a0 < 24 && d.b1 - d.b0 < 16, d); }
{ const s = field(), t = performance.now(); for (let i = 0; i < 4; i++) drive(s, { x: i * 60 - 90, side: i % 2 ? 1 : 0 }); const ms = (performance.now() - t) / 1000; check('a step costs far less than a frame', ms < 1.5, ms); }
console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
