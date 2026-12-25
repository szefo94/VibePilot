// The fire in the grass of the scout camp (src/sim/grassFire.js, toybox/rooms/campMap.js), without a browser.
//   node tests/camp.mjs       (part of npm run test:sim and npm run test:toybox-camp)
import { GRASS, createGrass } from '../src/sim/grassFire.js';
import { HOME, LEFT, PILES, RING, SHORE, TENTS, newGrass } from '../src/toybox/rooms/campMap.js';

let failures = 0; const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const field = (o = {}) => createGrass({ x0: -320, z0: -320, nx: 40, nz: 40, cell: 16 }, { random: () => 0.5, ...o }), run = (g, s) => { for (let i = 0; i < s * 60; i++) g.step(1); };
const burnt = (g, f) => { let n = 0; for (let i = 0; i < g.n; i++) if (g.fire[i] !== 0 && f(g.x(i), g.z(i))) n++; return n; };

{ const g = field(); check('dry grass catches, and the fire spreads', g.light(0, 0) && (run(g, 20), burnt(g, () => true)) > 12, burnt(g, () => true)); run(g, 100); check('where it has burnt nothing is left to burn', g.fire[g.at(0, 0)] === -1 && !g.light(0, 0)); }
{ const g = field({ wind: [0, 0.35] }); g.light(0, 0); run(g, 30); check('it runs faster down the wind', burnt(g, (x, z) => z > 20) > burnt(g, (x, z) => z < -20), [burnt(g, (x, z) => z > 20), burnt(g, (x, z) => z < -20)]); }
{ const g = field(); for (let x = -320; x <= 320; x += 16) for (let k = 0; k < 4; k++) g.water(x, 60, 18, 0.3); for (let x = -300; x < 300; x += 32) g.light(x, 0); run(g, 50); check('it does not cross a wet strip', burnt(g, (x, z) => z > 90) === 0 && burnt(g, (x, z) => z < 30) > 200, burnt(g, (x, z) => z > 90)); const d = field(); for (let x = -300; x < 300; x += 32) d.light(x, 0); run(d, 50); check('a dry one it does', burnt(d, (x, z) => z > 90) > 60); }
{ const g = field(); g.water(0, 0, 40, 1); check('wet grass does not catch', !g.light(0, 0)); run(g, 1 / GRASS.dries / 60); check('after a while it is dry again', g.light(0, 0), g.damp(0, 0)); }
{ const g = field(); g.light(0, 0); run(g, 6.5); const was = g.burning.length; let out = 0; for (let k = 0; k < 40; k++) out += g.water(0, 0, 80, 0.05); check('water puts it out, and what is put out has not burnt down', was > 4 && out === was && !g.burning.length && g.fire[g.at(0, 0)] === 0, [was, out]); }
{ const g = field(); g.light(0, 0); run(g, 5); const s = g.save(), n = g.burning.length; run(g, 20); g.load(s); check('it can be set back', g.burning.length === n && g.fire[g.at(0, 0)] > 0); g.tame = true; run(g, 12); check('a tame fire burns down where it is', burnt(g, () => true) === n, [burnt(g, () => true), n]); }
{ const g = newGrass(() => 0.5), bare = o => !g.fuel[g.at(o.x, o.z)]; check('nothing grows under tents, wood, stones, campfires, nor on the shore', [HOME, RING, ...TENTS, ...PILES, ...LEFT, { x: SHORE + 40, z: 0 }].every(bare)); for (const [x, z] of [[-90, 60], [90, 60], [0, 90]]) g.light(x, z); let at = 0, worst = 0;
    for (let s = 1; s <= 100 && !at; s++) { const t = performance.now(); run(g, 1); worst = Math.max(worst, (performance.now() - t) / 60); if (TENTS.some(o => g.near(o.x, o.z, 80))) at = s; } check('three fires in the glade need most of a minute to the tents, if nobody comes', at > 35 && at < 95, at); check('a step costs far less than a frame', worst < 1, worst); }
console.log(failures ? `\n${failures} failure(s)` : '\nAll good'); process.exit(failures ? 1 : 0);
