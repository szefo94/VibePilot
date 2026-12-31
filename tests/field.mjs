// How the farm machines drive (src/player/vehicles/farmDrive.js) and what a ploughed or mown plot knows of itself
// (src/toybox/rooms/fieldGrid.js), with the measures of the place: no browser.
import { GEAR, TURBO, keepOut, newRide, roll, steerFor, turnWheels } from '../src/player/vehicles/farmDrive.js';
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
    const way = f => run(newRide(), id, { forward: f, turn: 1 }, 60).heading; check(`${id}: right is right forwards, the other way backwards, and standing it does not turn`, way(1) < -0.4 && way(-1) > 0.2 && way(0) === 0, [way(1), way(-1), way(0)]);
    const c = run(newRide(), id, { forward: 1, turn: 1 }, 200), h = run({ ...c }, id, { forward: 0, turn: 1 }, 120); run(h, id, { forward: 0, turn: 1 }, 1); const was = h.heading; run(h, id, { forward: 0, turn: 1 }, 120); check(`${id}: once it has stopped it turns no more`, Math.abs(h.heading - was) < 1e-3, h.heading - was);
    let far = 0; for (let q = 0; q < 12; q++) for (const at of [14, 30, 60, 150]) for (const rear of [false, true]) { const t = newRide(), x = Math.sin(q * 0.5236) * at, z = Math.cos(q * 0.5236) * at; let n = 0, d; while ((d = Math.hypot(x - t.x, z - t.z)) > 8 && n++ < 900) roll(t, GEAR[id], steerFor(t, GEAR[id], Math.atan2(Math.sin(Math.atan2(x - t.x, z - t.z) - t.heading), Math.cos(Math.atan2(x - t.x, z - t.z) - t.heading)), d, { rear }), 1); far = Math.max(far, n); }
    check(`${id}: the co-pilot gets to any place round it, within its circle too`, far < 420, far);
    // The way of the wheels is the way of the machine: on full lock its fixed axle runs on the circle that the wheels are set to, and no wheel slips sideways
    { const G = GEAR[id], t = run(newRide(), id, { forward: 1, turn: 1 }, 200), axle = z => [t.x + Math.sin(t.heading) * z, t.z + Math.cos(t.heading) * z], w = [G.steers, G.fixed].flatMap(z => [-14, 14].map(x => ({ position: { x, z }, rotation: {}, r: 9 }))); turnWheels(w, t, G, 1); const at = ({ position: q }) => [t.x + Math.cos(t.heading) * q.x + Math.sin(t.heading) * q.z, t.z - Math.sin(t.heading) * q.x + Math.cos(t.heading) * q.z];
      const was = w.map(at), yaw = w.map(q => t.heading + q.rotation.y), a = axle(G.fixed), h = t.heading; roll(t, G, { forward: 1, turn: 1 }, 0.01); const slips = w.map(at).map(([x, z], i) => Math.abs((x - was[i][0]) * Math.cos(yaw[i]) - (z - was[i][1]) * Math.sin(yaw[i])) / 0.01), b = axle(G.fixed), round = Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.abs(t.heading - h);
      check(`${id}: its circle follows from its wheels, none of which slips sideways`, Math.abs(round - Math.abs(G.steers - G.fixed) / Math.tan(G.lock)) < 0.3 && Math.max(...slips) < 0.02, [round, slips]); }
    const slow = run(newRide(), id, { forward: 1, turn: 0 }, 180, { load: 0.5 }).v, fast = run(newRide(), id, { forward: 1, turn: 0 }, 180, { turbo: true }).v; check(`${id}: a load slows it, the turbo speeds it up`, Math.abs(slow / a.v - 0.5) < 0.03 && Math.abs(fast / a.v - TURBO) < 0.05, [slow, fast]);
}
{ const gear = { ...GEAR.loader, pivot: 0.03 }, way = f => { const t = newRide(); for (let i = 0; i < 60; i++) roll(t, gear, { forward: f, turn: 1 }, 1); return t.heading; }; check('on tracks: right is right, forwards, backwards and standing', way(1) < -0.4 && way(-1) < -0.4 && way(0) < -0.4, [way(1), way(-1), way(0)]); }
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
