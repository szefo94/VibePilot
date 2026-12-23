// How the toy tank drives (src/player/vehicles/tankDrive.js) and the measures of its place (toybox/rooms/rugMap.js): no browser.
import { GATE, PILE, RAMPS, RUG_MAP, grip, rampAt } from '../src/toybox/rooms/rugMap.js';
import { TANK, ahead, bounce, bump, drive, lob, newDrive, springOff } from '../src/player/vehicles/tankDrive.js';
import { createSolids } from '../src/sim/solids.js';

let failed = 0;
const check = (name, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const flat = (g = 1) => ({ floorAt: () => 0, grip: () => g }), run = (t, input, frames, world = flat(), dt = 1) => { for (let i = 0; i < frames / dt; i++) drive(t, input, dt, world); return t; };

const a = run(newDrive(), { forward: 1, turn: 0 }, 120), b = run(newDrive(), { forward: 1, turn: 0 }, 120, flat(), 0.5);
check('it gets to its speed and no further', ahead(a) > TANK.speed * 0.97 && ahead(a) <= TANK.speed + 1e-9, ahead(a));
check('and as far in half steps as in whole ones', Math.abs(a.z - b.z) < 2, [a.z, b.z]);
check('it stops within its own length on a carpet', run({ ...a }, { forward: 0, turn: 0 }, 60).z - a.z < 24);
const turnBy = f => run(run(newDrive(), { forward: f, turn: 0 }, 90), { forward: f, turn: 1 }, 30).heading;
check('a fast tank turns wider than a standing one', turnBy(0) > turnBy(1) * 1.2, [turnBy(0), turnBy(1)]);
const slip = g => { const t = run(run(newDrive(), { forward: 1, turn: 0 }, 90), { forward: 1, turn: 1 }, 30, flat(g)); return Math.abs(t.vx * Math.cos(t.heading) - t.vz * Math.sin(t.heading)); };
check('it slides on a polished floor and holds on the rug', slip(0.12) > slip(1) * 3, [slip(0.12), slip(1)]);
const j = run(newDrive(), { forward: 1, turn: 0 }, 90), z0 = j.z; springOff(j); let top = 0; for (let i = 0; i < 60; i++) { drive(j, { forward: 1, turn: 0 }, 1, flat()); top = Math.max(top, j.y); }
check('the spring carries it well ahead, and off the ground', j.z - z0 > 200 && top > 18 && top < 30 && !j.air, [j.z - z0, top]);
const out = bounce({ x: 1, y: 0, z: 1 }, { x: -1, y: 0, z: 0 }); check('a shell comes off a wall as it came', out.x === -1 && out.z === 1 && out.y === 0, out);
check('the mortar clears the atlas from the edge of the mat', (() => { const { height } = lob(250), k = (GATE.z + 185) / 250; return 4 * height * k * (1 - k) > GATE.h; })());

const S = createSolids(RUG_MAP.arena), F = RUG_MAP.arena.floor, world = { floorAt: (x, z, y) => Math.max(S.floorAt(x, z, y), rampAt(x, z, y)), grip };
const wall = { ...newDrive(300, F, -90, 0), vz: 1.5 }; for (let i = 0; i < 90; i++) { drive(wall, { forward: 1, turn: 0 }, 1, world); bump(wall, S); }
check('the books hold it', wall.z < -40 - TANK.half - TANK.r + 1, wall.z);
const r = RAMPS[0], go = leap => { const s = Math.sin(r.yaw), t = newDrive(r.x - s * 70, F, r.z, r.yaw); for (let i = 0, left = false; i < 200; i++) { drive(t, { forward: 1, turn: 0 }, 1, world); bump(t, S); if (leap && !left && (t.x - r.x) * s > r.l - 24) { left = true; springOff(t); } if (Math.abs(t.x - PILE.x) < 30) break; } return t; };
check('over the gap to the comics it takes the spring', go(true).y > F + PILE.h - 2 && go(false).y < F + PILE.h - 2, [go(true).y - F, go(false).y - F]);
console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
