// The harvest in Roztocze (src/toybox/rooms/roztoczeMap.js) as numbers, without a browser: the hills, the road, the field.
//   node tests/roztocze.mjs       (part of npm run test:sim and npm run test:toybox-roztocze)
import { groundLevel } from '../src/config.js';
import { BARN, CHURCH, CROSSES, HILLS, HOUSE, KURGANS, LAND, PARKED, ROAD, ROZTOCZE_MAP, TREES, WHEAT, height, newWheat, onRoad, roadAt, rows } from '../src/toybox/rooms/roztoczeMap.js';

let failures = 0; const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const slope = (x, z) => Math.hypot(height(x + 6, z) - height(x - 6, z), height(x, z + 6) - height(x, z - 6)) / 12, gone = (o, x, z, more = 0) => Math.hypot(o.x - x, o.z - z) > o.r + more;

{ let most = 0, top = 0; for (let x = -LAND.x; x <= LAND.x; x += 10) for (let z = -LAND.z; z <= LAND.z; z += 10) { top = Math.max(top, height(x, z)); if (KURGANS.every(k => gone(k, x, z, 14)) && (x < 480 || z < 260)) most = Math.max(most, slope(x, z)); } check('hills that are hills, and nowhere too steep for a full combine', top > 80 && most < 0.36, { top, most }); }
check('the yard is flat, for the barn, the cottage and the machines', [BARN, HOUSE, ...Object.values(PARKED).map(([x, z]) => ({ x, z }))].every(o => Math.abs(height(o.x, o.z)) < 3));
check('every kurgan stands out from its hill', KURGANS.every(k => height(k.x, k.z) - Math.max(...[0, 1, 2, 3].map(i => height(k.x + Math.sin(i * 1.57) * k.r * 1.4, k.z + Math.cos(i * 1.57) * k.r * 1.4))) > 25));
{ let bend = 0, steep = 0; for (let s = 0; s < ROAD.long - 20; s += 10) { const a = roadAt(s), b = roadAt(s + 20); bend = Math.max(bend, Math.abs(Math.atan2(Math.sin(b.a - a.a), Math.cos(b.a - a.a)))); steep = Math.max(steep, Math.abs(height(b.x, b.z) - height(a.x, a.z)) / 20); } check('the road is one a horse can pull a wagon along', ROAD.long > 900 && bend < 0.35 && steep < 0.25, { long: ROAD.long, bend, steep }); }
check('and a point of it is found again', [100, 400, 800].every(s => { const p = roadAt(s), q = onRoad(p.x, p.z); return Math.abs(q.s - s) < 4 && q.d < 1; }));
{ const near = [...CROSSES.map(o => [o, 13]), ...TREES.map(o => [o, 30 * o.s]), [CHURCH, 100]].filter(([o, r]) => { const { s, d } = onRoad(o.x, o.z); return s > 100 && s < ROAD.long - 200 && d - r < 66 + 48; }); check('beside the road there is room for the combine next to the wagon', !near.length, near); }
{
    const grid = newWheat(), list = []; for (let i = 0; i < grid.nx * grid.nz; i++) if (grid.open(i)) list.push([grid.x(i), grid.z(i)]);
    check('the wheat grows on the hills, not on the road and not on the kurgans', list.length === grid.total && grid.total > 800 && list.every(([x, z]) => onRoad(x, z).d > ROAD.half && KURGANS.every(k => gone(k, x, z, 8))) && HILLS.slice(0, 2).every(h => Math.abs(h.x) < -WHEAT.x0), grid.total);
    const straw = rows(grid); check('its straw is enough for more bales than the wagon needs', straw.length * 0.85 / 7 > 30, straw.length);
}
check('everybody starts on the ground, not in it', ROZTOCZE_MAP.stages.flatMap(s => s.starts).every(([x, y, z]) => Math.abs(y - 40 - groundLevel - height(x, z)) < 1));
console.log(failures ? `\n${failures} failed` : 'all passed'); process.exit(failures ? 1 : 0);
