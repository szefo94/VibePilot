// How the farm machines drive (src/player/vehicles/farmDrive.js) and what a ploughed or mown plot knows of itself
// (src/toybox/rooms/fieldGrid.js), with the measures of the place: no browser.
import { GEAR, TURBO, keepOut, newRide, roll } from '../src/player/vehicles/farmDrive.js';
import { createSolids } from '../src/sim/solids.js';
import { createGrid } from '../src/toybox/rooms/fieldGrid.js';
import { FIELD_MAP, PARKED, ROOTS, SHED, STRIP, STUCK, TURNIP, WAGON, WHEAT, CELL } from '../src/toybox/rooms/fieldMap.js';

let failed = 0;
const check = (name, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const run = (t, id, input, frames, o, dt = 1) => { for (let i = 0; i < frames / dt; i++) roll(t, GEAR[id], input, dt, o); return t; };

for (const id of Object.keys(GEAR)) {
    const a = run(newRide(), id, { forward: 1, turn: 0 }, 180), b = run(newRide(), id, { forward: 1, turn: 0 }, 180, {}, 0.5);
    check(`${id}: gets to its speed and no further, as far in half steps as in whole ones`, a.v > GEAR[id].speed * 0.97 && a.v <= GEAR[id].speed + 1e-9 && Math.abs(a.z - b.z) < 3, [a.v, a.z, b.z]);
    check(`${id}: stops within its own length`, run({ ...a }, id, { forward: 0, turn: 0 }, 90).z - a.z < 40);
    const right = f => run(newRide(), id, { forward: f, turn: 1 }, 60).heading; check(`${id}: right is right, forwards, backwards and standing`, right(1) < -0.4 && right(-1) < -0.2 && right(0) < -0.3, [right(1), right(-1), right(0)]);
    const slow = run(newRide(), id, { forward: 1, turn: 0 }, 180, { load: 0.5 }).v, fast = run(newRide(), id, { forward: 1, turn: 0 }, 180, { turbo: true }).v; check(`${id}: a load slows it, the turbo speeds it up`, Math.abs(slow / a.v - 0.5) < 0.03 && Math.abs(fast / a.v - TURBO) < 0.05, [slow, fast]);
}
const S = createSolids(FIELD_MAP.arena), F = FIELD_MAP.arena.floor, t = newRide(WAGON.x, WAGON.z + 150, Math.PI); for (let i = 0; i < 300; i++) { roll(t, GEAR.tractor, { forward: 1, turn: 0 }, 1); keepOut(t, [[0, 20, 15], [0, -14, 19]], S, [], F); }
check('it does not drive through the wagon', t.z > WAGON.z + WAGON.d / 2 + 30, t.z);
const u = newRide(0, 0, 0); for (let i = 0; i < 200; i++) { roll(u, GEAR.tractor, { forward: 1, turn: 0 }, 1); keepOut(u, [[0, 20, 15]], S, [{ x: 0, z: 120, r: 30 }], F); } check('nor through somebody', u.z < 120 - 30 - 15 - 19, u.z);

const g = createGrid({ x0: 0, z0: 0, nx: 10, nz: 10 }, 10); check('a plot begins untouched', g.total === 100 && g.share === 0 && g.region(0) === 100);
check('a tool marks what lies under it, and only once', g.mark(55, 50, 0, 6, 50) === 10 && g.mark(55, 50, 0, 6, 50) === 0 && g.done === 10, g.done);
check('a furrow divides it: what is left on either side', g.region(g.at(5, 5)) === 50 && g.region(g.at(95, 5)) === 40 && g.region(g.at(55, 5)) === 0, [g.region(g.at(5, 5)), g.region(g.at(95, 5))]);
check('it counts no further than it is asked to', g.region(g.at(5, 5), 12) === 12); check('the nearest that is left', g.nearest(55, 55) >= 0 && Math.abs(g.x(g.nearest(55, 55)) - 55) === 10); check('outside is nowhere', g.at(-1, 5) === -1 && g.at(5, 101) === -1 && !g.open(-1));
const turned = createGrid({ x0: 0, z0: 0, nx: 10, nz: 10 }, 10); turned.mark(50, 50, Math.PI / 2, 6, 50); check('turned by a right angle it marks across', turned.done >= 10 && turned.region(turned.at(5, 5)) < 60 && !turned.open(turned.at(5, 55)), turned.done);
const ring = createGrid({ x0: -50, z0: -50, nx: 10, nz: 10 }, 10, (x, z) => Math.hypot(x, z) > 20); check('ground may have a hole', ring.total < 100 && !ring.open(ring.at(0, 0)) && ring.share === 0, ring.total);

const inside = (o, x, z) => x > o.x0 && x < o.x0 + o.nx * CELL && z > o.z0 && z < o.z0 + o.nz * CELL;
check('whoever is stuck is stuck in the lane, not in a field', STUCK.every(o => !inside(STRIP, o.x, o.z) && !inside(WHEAT, o.x, o.z)) && STUCK.every(o => S.hit(o.x, F + 40, o.z, 30, 0) === 0));
check('he waits clear of the Turnip and of where the machines begin', STUCK.every(({ to: [x, z] }) => Math.hypot(x - TURNIP[0], z - TURNIP[1]) > 240 && FIELD_MAP.stages.at(-1).starts.every(s => Math.hypot(x - s[0], z - s[2]) > 100)), STUCK.map(o => o.to));
check('the machines stand under the roof', Object.values(PARKED).every(([x, z]) => Math.abs(x - SHED.x) < SHED.w / 2 - 20 && Math.abs(z - SHED.z) < SHED.d / 2)); check('no two of her roots lie side by side', ROOTS.every((a, i) => i === 0 || a - ROOTS[i - 1] > 0.9));
console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
