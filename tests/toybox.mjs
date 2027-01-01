// The Toybox missions without a browser (src/toybox): the maps hold together and the scoring does what it says.
//   node tests/toybox.mjs       (part of npm run test:sim)
import { pace, score, SLOWEST, SOFT_CAP, LAST_CALL, STARS, starLostIn, starsFor } from '../src/toybox/score.js';
import { MAPS as FIRST } from '../src/toybox/places.js';
import { BATHROOM } from '../src/toybox/rooms/bathroomMap.js';
import { ATTIC_MAP } from '../src/toybox/rooms/atticMap.js';
import { WORKSHOP } from '../src/toybox/rooms/workshopMap.js';
import { KITCHEN } from '../src/toybox/rooms/kitchenMap.js';
import { CLASSROOM } from '../src/toybox/rooms/classroomMap.js';
import { LIVING_ROOM } from '../src/toybox/rooms/fortMap.js';
import { NIGHT_GARDEN } from '../src/toybox/rooms/gardenMap.js';
import { DEEP_MAP } from '../src/toybox/rooms/deepMap.js';
import { LAKE_MAP } from '../src/toybox/rooms/lakeMap.js';
import { BARN_MAP } from '../src/toybox/rooms/barnMap.js';
import { TANK } from '../src/player/vehicles/tankDrive.js';
import * as desert from '../src/toybox/rooms/desertMap.js';
import { FIELD_MAP } from '../src/toybox/rooms/fieldMap.js';
import { WHEAT_MAP } from '../src/toybox/rooms/wheatMap.js';
import { ROZTOCZE_MAP } from '../src/toybox/rooms/roztoczeMap.js';
import { RAIL_MAP } from '../src/toybox/rooms/railwayMap.js';
import { CAMP_MAP } from '../src/toybox/rooms/campMap.js';
import { BILLIARDS_MAP } from '../src/toybox/rooms/billiardsMap.js';
import { SNOOKER_MAP } from '../src/toybox/rooms/snookerMap.js';
import { HOCKEY_MAP } from '../src/toybox/rooms/hockeyMap.js';
import { CLINIC_MAP } from '../src/toybox/rooms/clinicMap.js';
import { HILLFORT_MAP } from '../src/toybox/rooms/hillfortMap.js';
import { BIRTHDAY_MAP } from '../src/toybox/rooms/birthdayMap.js';
import { SCRAP_MAP } from '../src/toybox/rooms/scrapMap.js';
import { YARD_MAP } from '../src/toybox/rooms/yardMap.js';
import { PASTRY_MAP } from '../src/toybox/rooms/pastryMap.js';
import { POND_MAP } from '../src/toybox/rooms/pondMap.js';
import { BLOCKS_MAP } from '../src/toybox/rooms/blocksMap.js';
import { FOSSIL_MAP } from '../src/toybox/rooms/fossilMap.js';
import { SNOW_MAP } from '../src/toybox/rooms/snowMap.js';
import { STREAM_MAP } from '../src/toybox/rooms/streamMap.js';
import { RUG_MAP } from '../src/toybox/rooms/rugMap.js';
import { PLANETARIUM } from '../src/toybox/rooms/planetariumMap.js';
import { CHRISTMAS } from '../src/toybox/rooms/christmasMap.js';
import { BELFRY } from '../src/toybox/rooms/belfryMap.js';
import { CAFE_MAP } from '../src/toybox/rooms/cafeMap.js';
import { TOYSHOP } from '../src/toybox/rooms/toyshopMap.js';
import { AQUARIUM } from '../src/toybox/rooms/aquariumMap.js';
import { FAIR } from '../src/toybox/rooms/fairMap.js';
import { TREEHOUSE } from '../src/toybox/rooms/treehouseMap.js';
import { WHITEBELL } from '../src/toybox/rooms/whitebellMap.js';
import { RAID_MAP } from '../src/toybox/rooms/raidMap.js';
import { BRIEFS } from '../src/toybox/briefs.js';
import { bestMaps, islandBest, saveIslandBest } from '../src/game/islandBests.js';
import { PLACES, bestOf, saveResult } from '../src/toybox/catalog.js';
import { storageSet } from '../src/core/storage.js';
import { craftIcon } from '../src/ui/craftIcons.js';
import { capsOf, drawStages, everyStage } from '../src/toybox/draw.js';
import { SIZES } from '../src/toybox/pools.js';
import { MIN_HARD_THICKNESS, createSolids } from '../src/sim/solids.js';

const MAPS = { ...FIRST, raid: RAID_MAP, field: FIELD_MAP, wheat: WHEAT_MAP, roztocze: ROZTOCZE_MAP, desert: desert.DESERT_MAP, railway: RAIL_MAP, snow: SNOW_MAP, pond: POND_MAP, fossil: FOSSIL_MAP, camp: CAMP_MAP, clinic: CLINIC_MAP, hillfort: HILLFORT_MAP, billiards: BILLIARDS_MAP, snooker: SNOOKER_MAP, hockey: HOCKEY_MAP, scrap: SCRAP_MAP, yard: YARD_MAP, pastry: PASTRY_MAP, blocks: BLOCKS_MAP, birthday: BIRTHDAY_MAP, belfry: BELFRY, whitebell: WHITEBELL, bathroom: BATHROOM, attic: ATTIC_MAP, workshop: WORKSHOP, kitchen: KITCHEN, treehouse: TREEHOUSE, classroom: CLASSROOM, fort: LIVING_ROOM, garden: NIGHT_GARDEN, planetarium: PLANETARIUM, christmas: CHRISTMAS, cafe: CAFE_MAP, toyshop: TOYSHOP, fair: FAIR, lake: LAKE_MAP, deep: DEEP_MAP, rug: RUG_MAP, aquarium: AQUARIUM, barn: BARN_MAP, stream: STREAM_MAP }; // rooms in files of their own: their map is data without three.js
let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const at = p => p.slice(0, 3).map(Math.round).join(',');

check('every place in the menu has a map', PLACES.every(p => MAPS[p.id]) && Object.keys(MAPS).length === PLACES.length);
const unsaid = PLACES.filter(p => !BRIEFS[p.id]?.about || !BRIEFS[p.id].foe || !BRIEFS[p.id].rides.length || !BRIEFS[p.id].rides.every(craftIcon)).map(p => p.id);
check('every place in the menu has a brief: about, foe, rides with a picture', !unsaid.length && Object.keys(BRIEFS).every(id => MAPS[id]), unsaid);
// The brief's vehicles are those of the stages; a place that has no vehicle is flown by the jet or by a craft of its own (its room file's `craft`)
const CRAFT = { fort: 'cardboard', garden: 'firefly', planetarium: 'shuttle', toyshop: 'rocket', whitebell: 'wyvern', raid: 'gryphon' };
const misled = Object.entries(MAPS).map(([id, map]) => [id, [...new Set(everyStage(map).flatMap(s => [s.vehicle === undefined ? map.vehicle : s.vehicle, ...s.rides ?? []]).map(v => v ?? CRAFT[id] ?? 'jet'))].sort().join(), [...BRIEFS[id]?.rides ?? []].sort().join()]).filter(([, a, b]) => a !== b);
check('the briefs name the vehicles of the stages', !misled.length, misled);

const most = (id, map) => (map.raid ? 9 : id === 'workshop' ? 5 : 4); // the workshop's chain is longer: with three it was over too soon
for (const [id, map] of Object.entries(MAPS)) {
    const { versus = false, calm = false } = PLACES.find(p => p.id === id), fewest = versus ? 1 : 2, ends = list => versus || calm ? list.every(s => s.kind !== 'boss') : list.at(-1).kind === 'boss'; // a game against somebody is one stage without a boss, and a calm place has a day's work and none
    const { arena } = map, steps = PLACES.find(p => p.id === id).steps, classic = drawStages(map, steps, { want: 'classic' }), all = everyStage(map), S = createSolids(arena), free = (p, r) => S.hit(p[0], p[1], p[2], r, 0) === 0;
    const ids = arena.solids.map(s => s.id);
    check(`${id}: solid ids are unique`, new Set(ids).size === ids.length);
    const thin = arena.solids.filter(s => (s.k === 'box' ? Math.min(...s.max.map((v, i) => v - s.min[i])) : s.k === 'ybox' ? Math.min(...s.half) * 2 : 2 * s.r) < MIN_HARD_THICKNESS);
    check(`${id}: nothing is thin enough to fly through unseen`, !thin.length, thin.map(s => s.id));
    const { min, max } = arena.room;
    const outside = arena.solids.filter(s => s.k === 'box' && (s.min[0] < min[0] - 0.01 || s.max[0] > max[0] + 0.01 || s.min[2] < min[2] - 0.01 || s.max[2] > max[2] + 0.01 || s.max[1] > max[1]));
    check(`${id}: everything stands inside the place`, !outside.length, outside.map(s => s.id));

    check(`${id}: a line in the menu for every stage of the classic flight, two to four of them (five in the workshop, nine in a raid), the boss last`, classic.length === steps.length && classic.length >= fewest && classic.length <= most(id, map) && ends(classic) && all.every(s => s.why) && classic.every(s => s.step));
    // The boss who waits in the place from the start stands on something, in nothing, and in nobody's way
    for (const { kind, wait: w } of all.map(s => s.boss).filter(b => b?.wait)) {
        const waiting = createSolids({ ...arena, solids: [{ k: 'cyl', id: 'waiting', cx: w.at[0], cz: w.at[2], r: w.r, y0: w.at[1], y1: w.at[1] + w.h, m: 2 }] }), meets = (a, b) => waiting.segment(...a.slice(0, 3), ...b.slice(0, 3), 14, 0) !== 0;
        const core = Math.min(w.r * 0.6, 40), under = w.at[1] < arena.floor + 40 || S.hit(w.at[0], w.at[1] - 3, w.at[2], 4, 0) !== 0;
        check(`${id}: ${kind}: there is a place for the boss to wait`, under && free([w.at[0], w.at[1] + core + 2, w.at[2]], core), [at(w.at), S.hit(w.at[0], w.at[1] + core + 2, w.at[2], core, 0)]);
        const crossed = all.flatMap(s => (['collect', 'rings'].includes(s.kind) ? s.at.slice(1).map((p, i) => [s.kind, at(p), meets(s.at[i], p)]) : [])).concat(map.starts.map(p => ['start', at(p), meets(p, [p[0] + Math.sin(p[3]) * 130, p[1], p[2] + Math.cos(p[3]) * 130])])).filter(c => c[2]);
        check(`${id}: ${kind}: waiting, the boss is in nobody's way`, !crossed.length, crossed);
    }
    // What is flown along can be flown: no marble or hoop in anything, and nothing solid between one and the next
    for (const { kind, at: line, r } of all.filter(s => ['collect', 'rings'].includes(s.kind))) {
        const trail = [map.starts[0], ...line], blocked = [];
        for (let i = kind === 'collect' ? 1 : 2; i < trail.length; i++) {
            const [a, b] = [trail[i - 1], trail[i]], out = {};
            if (S.segment(a[0], a[1], a[2], b[0], b[1], b[2], 10, 0, out) !== 0) blocked.push([i, at(a), at(b), out.id]);
        }
        check(`${id}: the way from ${kind === 'collect' ? 'marble to marble' : 'hoop to hoop'} is clear for the plane`, !blocked.length, blocked);
        const near = line.slice(1).filter((m, i) => Math.hypot(...m.map((v, k) => v - line[i][k])) < 60);
        check(`${id}: ${kind}: they stand apart`, !near.length, near.map(at));
        if (kind === 'rings') check(`${id}: every hoop has air round its middle`, line.every(p => free(p, r * 0.6)), line.filter(p => !free(p, r * 0.6)).map(at));
    }
    // What is fetched, popped or switched on hangs where the plane can reach it
    const { boss = {} } = classic.at(-1), spots = all.flatMap(s => [...(s.kind === 'pop' ? s.at : []), ...(s.items ?? []), ...(s.to ? [s.to.at] : [])]).concat([boss.crank, boss.tap?.ring, boss.socket?.ring].filter(Boolean), (map.movers ?? []).map(m => m.ring).filter(Boolean));
    check(`${id}: everything to fetch, pop or switch on hangs free`, spots.every(p => free(p, 22)), spots.filter(p => !free(p, 22)).map(p => [at(p), S.hit(p[0], p[1], p[2], 22, 0)]));
    check(`${id}: starts are in the open`, map.starts.every(p => free(['tank', 'ram'].includes(map.vehicle) ? [p[0], p[1] + 12, p[2]] : p, ['tank', 'ram'].includes(map.vehicle) ? 18 : 25) && S.segment(p[0], p[1], p[2], p[0] + Math.sin(p[3]) * 130, p[1], p[2] + Math.cos(p[3]) * 130, 10, 0) === 0),
        map.starts.map(p => [at(p), S.segment(p[0], p[1], p[2], p[0] + Math.sin(p[3]) * 130, p[1], p[2] + Math.cos(p[3]) * 130, 10, 0)]));
    if (map.siege) { // the siege of the sandbox: room to build, room for the tank at every price tag, and no soldier through a wall
        const { pads, plate, lanes } = map.siege, F0 = arena.floor, on = (x, z, r) => S.hit(x, F0 + 30, z, r, 0) === 0, tags = pads.flatMap(({ x, z, turn }) => [-1, 0, 1].map(k => [x + Math.sin(turn + k * 1.15) * plate.out, z + Math.cos(turn + k * 1.15) * plate.out])), stops = [...pads.filter(p => !on(p.x, p.z, 19)), ...tags.filter(t => !on(t[0], t[1], 17))], blocked = [];
        for (const [n, lane] of lanes.entries()) for (let i = 1; i < lane.length; i++) { const [a, b] = [lane[i - 1], lane[i]], end = i === lane.length - 1 ? 0.75 : 1; for (let k = 0; k <= end; k += 0.05) { const q = a.map((v, j) => v + (b[j] - v) * k); if (Math.abs(q[2]) < 560 && Math.abs(q[0]) < 560 && S.hit(q[0], F0 + q[1] + 40, q[2], 20, 0) !== 0) blocked.push([n, i, ...at(q)]); } }
        check(`${id}: turrets and price tags stand free, and the soldiers' ways are clear`, !stops.length && !blocked.length, { stops, blocked });
    }
    check(`${id}: three hidden toys, all within reach`, map.toys.length === 3 && map.toys.every(p => free(p, 12)), map.toys.map(p => [at(p), S.hit(p[0], p[1], p[2], 12, 0)]));
    for (const { targets } of all.filter(s => s.kind === 'fight')) {
        const { path, march, at: line } = targets, out = {};
        if (path) {
            const hits = path.map((p, i) => { const q = path[(i + 1) % path.length]; return S.segment(p[0], p[1] + 45, p[2], q[0], q[1] + 45, q[2], 22, 0, out) ? [at(p), at(q), out.id] : null; }).filter(Boolean);
            check(`${id}: the road is clear`, !hits.length, hits);
        } else if (march) check(`${id}: the squad has room to march`, line.every(([x, y, z]) => S.segment(x - march, y, z, x + march, y, z, 26, 0, out) === 0), out.id);
        else check(`${id}: every target stands free`, line.every(p => free([p[0], p[1] + 27, p[2]], 22)), line.map(p => [at(p), S.hit(p[0], p[1] + 27, p[2], 22, 0)]));
    }
    if (boss.path) {
        const [h, r] = boss.kind === 'vacuum' ? [73, 72] : [60, 38];
        const big = boss.path.map((p, i, l) => { const q = l[(i + 1) % l.length], out = {}; return S.segment(p[0], p[1] + h, p[2], q[0], q[1] + h, q[2], r, 0, out) ? [at(p), at(q), out.id] : null; }).filter(Boolean);
        check(`${id}: the boss's road is clear`, !big.length, big);
    }
    if (arena.edge) check(`${id}: the edge turn has room`, max[0] - arena.edge.x >= 110 && max[2] - arena.edge.z >= 110);
    check(`${id}: stages are worth 100 points, and take about as long as on the other maps`, classic.reduce((n, t) => n + t.points, 0) === 100 && classic.reduce((n, t) => n + t.target, 0) <= (map.caps?.soft ?? SOFT_CAP) * 0.8 && classic.reduce((n, t) => n + t.target, 0) >= (map.caps?.soft ?? SOFT_CAP) * 0.68, classic.map(t => t.target));
    // The draw: whatever comes out is a mission
    const choice = map.stages.filter(e => e.from || e.extra).flatMap(e => e.from ?? e.extra), ids2 = choice.map(s => s.id), seen = new Set(), bad = [];
    let r = 1; const random = () => (r = (r * 48271) % 2147483647) / 2147483647;
    for (let i = 0, last = []; i < 200; i++) {
        const list = drawStages(map, steps, { last, random }), sum = list.reduce((n, t) => n + t.target, 0), caps = capsOf(list, map.caps); last = list.map(s => s.id); last.forEach(k => seen.add(k));
        if (list.reduce((n, t) => n + t.points, 0) !== 100 || list.length < fewest || list.length > most(id, map) || !ends(list) || !list.every(s => s.step && s.points > 0) || sum > caps.soft * 0.85 || score(list, list.map(s => s.target), { caps }).stars !== 3) bad.push([list.map(s => s.id ?? s.kind), sum, caps.soft]);
    }
    check(`${id}: every draw is a mission: 100 points, at most so many stages, the boss last, three stars on target`, !bad.length, bad.slice(0, 3));
    check(`${id}: what can be drawn has an id and a title of its own, and comes up`, ids2.every(Boolean) && new Set(ids2).size === ids2.length && map.stages.every(e => !e.extra || e.extra.every(s => s.step)) && map.stages.every(e => !e.from || e.from.slice(1).every(s => s.step)) && ids2.every(k => seen.has(k)), ids2.filter(k => !seen.has(k)));
    // The additional tasks: their things stand on something, and the plane gets at them
    const tall = (p, h, r) => { for (let y = r + 2; y < h; y += r) if (!free([p[0], p[1] + y, p[2]], r)) return false; return true; }, solid = p => p[1] < arena.floor + 0.5 || S.hit(p[0], p[1] - 3, p[2], 4, 0) !== 0;
    for (const s of all.filter(s => s.id)) {
        const { h } = s.kind === 'water' ? { h: 110 } : s.what && SIZES[s.what] || {}, wrong = [], look = (ok, what, p) => { if (!ok) wrong.push([what, at(p)]); };
        const clear = (a, b, r) => S.segment(a[0], a[1], a[2], b[0], b[1], b[2], r, 0) === 0, lift = (p, y) => [p[0], p[1] + y, p[2]];
        if (s.kind === 'knock') for (const { at: p, rows, ry } of s.stacks) for (let k = 0; k < rows; k++) { const off = (k - (rows - 1) / 2) * (SIZES[s.what ?? 'can'].w + 2), q = [p[0] + Math.cos(ry) * off, p[1], p[2] - Math.sin(ry) * off]; look(solid(q), 'nothing under it', q); look(free(lift(q, 16), 11), 'in something', q); look(tall(p, rows * SIZES[s.what ?? 'can'].h + 30, 14), 'no air over it', p); }
        if (s.kind === 'chase') s.path.forEach((p, i) => { const q = s.path[(i + 1) % s.path.length]; look(clear(lift(p, h + 22), lift(q, h + 22), 22) && clear(lift(p, 22), lift(q, 22), 18), 'the way is blocked', p); });
        if (['bombs', 'candles', 'light', 'water'].includes(s.kind)) for (const p of s.at) { look(solid(p), 'nothing under it', p); look(tall(p, h + (s.kind === 'bombs' ? 150 : 50), 16), 'no air over it', p); }
        if (s.kind === 'catch') for (const p of s.at) look(clear(p, [p[0], arena.floor + 40, p[2]], 34), 'it falls on something', p);
        if (s.kind === 'seek') for (const p of s.at) { look(s.vehicle === 'boat' || solid(lift(p, -6)), 'nothing under it', p); look(free(lift(p, 24), 14), 'out of reach', p); }
        if (s.kind === 'guard') { look(tall(s.at, 120, 16), 'no air over it', s.at); for (const p of s.from) look(clear(lift(p, 26), lift(s.at, 26), 18), 'the way is blocked', p); }
        check(`${id}: ${s.id}: everything stands where it can`, !wrong.length, wrong);
    }
}

// --- The desert: a quarter of a minute at full speed from every fight to the next, on a road with dunes on both sides ---
{
    const { AMBUSHES, DRIVE, LAMPS, ROAD, STOPS, ground, outside } = desert, speed = TANK.speed * 60, last = desert.WAITING.map(list => Math.max(...list.map(w => w[2]))), from = [...AMBUSHES.map((a, i) => a + last[i]), STOPS.well + 350, STOPS.raid + 250], to = [AMBUSHES[1], AMBUSHES[2], STOPS.well - STOPS.near, STOPS.raid - STOPS.near, STOPS.den - STOPS.near];
    const drives = to.map((s, i) => Math.round((s - from[i]) / speed * 10) / 10), high = [], low = [];
    check(`desert: ${DRIVE} seconds or more from fight to fight`, drives.every(s => s >= DRIVE), drives);
    for (let s = 100; s < STOPS.den - 500; s += 50) for (const side of [-1, 1]) { let d = 90; while (d < 460 && outside(...ROAD.at(s, side * d)) < 0) d += 10; if (d >= 460) continue; high.push(Math.max(...[60, 90, 120].map(o => ground(...ROAD.at(s, side * (d + o)))))); } for (const { at: [x, z] } of LAMPS) if (outside(x, z) > -20) low.push([x, z]);
    check('desert: dunes on both sides all the way, some low and some high, and every lamp post on the road', high.length > 300 && Math.min(...high) > 30 && Math.min(...high) < 70 && Math.max(...high) > 150 && !low.length, [high.length, Math.min(...high), Math.max(...high), low]);
}

// --- Scoring ---
const T = drawStages(MAPS.room, PLACES[0].steps, { want: 'classic' }), times = k => T.map(t => t.target * k);
check('on target pays in full, twice the target the least', pace(50, 60) === 1 && pace(60, 60) === 1 && Math.abs(pace(120, 60) - SLOWEST) < 1e-9 && pace(900, 60) === SLOWEST);
check('a clean flight on target earns three stars', score(T, times(1)).points === 100 && score(T, times(1)).stars === 3);
check('half as long again earns two', score(T, times(1.5)).stars === 2, score(T, times(1.5)));
check('a very slow flight still earns one', score(T, times(5), { crashes: 20 }).stars === 1);
check('crashes cost and hidden toys pay', score(T, times(1.2), { crashes: 2 }).points < score(T, times(1.2)).points && score(T, times(1.2), { toys: 3 }).points > score(T, times(1.2)).points);
check('a stage lost and begun again costs more than a crash', score(T, times(1.2), { losses: 1 }).points < score(T, times(1.2), { crashes: 1 }).points);
check('nothing begun yet: everything is still possible', score(T, []).points === 100);
check('the soft cap takes stars, never the mission', starsFor(100, SOFT_CAP) === 3 && starsFor(100, SOFT_CAP + 1) === 2 && starsFor(100, LAST_CALL + 1) === 1 && starsFor(0, 9999) === 1);
// The bar that says how long the stars last: a moment before its end they are all there, a moment after one is gone
const lost = (times, i, extra) => { const left = starLostIn(T, times, i, extra), at = more => score(T, times.map((t, k) => t + (k === i ? more : 0)), extra).stars, now = at(0); return left !== null && at(Math.max(0, left - 0.5)) === now && at(left + 0.5) === now - 1; };
check('the star bar runs out exactly when a star goes', lost([0, 0, 0], 0) && lost([90, 0, 0], 0) && lost([70, 30, 0], 1, { crashes: 2 }) && lost([55, 80, 10], 2, { toys: 1 }) && lost([200, 90, 5], 2), [starLostIn(T, [0, 0, 0], 0), starLostIn(T, [90, 0, 0], 0)]);
check('on target time no star is lost yet, however full the clock', starLostIn(T, [T[0].target, 0, 0], 0) > 5);
check('the last star cannot be lost', starLostIn(T, [500, 0, 0], 0) === null);
check('star thresholds', starsFor(STARS.two, 100) === 2 && starsFor(STARS.two - 1, 100) === 1 && starsFor(STARS.three, 100) === 3);

// --- The draw ---
const steps0 = ['a', 'b', 'c'], pool = { stages: [{ from: [{ id: 'x', points: 30, target: 60, kind: 'p' }, { id: 'y', step: 'Y', points: 30, target: 60, kind: 'p' }] }, { extra: [{ id: 'e', step: 'E', points: 25, target: 40, kind: 'p' }, { id: 'f', step: 'F', points: 25, target: 40, kind: 'p' }] }, { kind: 'q', points: 30, target: 60 }, { from: [{ id: 'b1', kind: 'boss', points: 40, target: 90 }, { id: 'b2', step: 'B2', needs: 'y', kind: 'boss', points: 40, target: 90 }] }] };
const say = o => drawStages(pool, steps0, o).map(s => s.step).join();
check('draw: classic is the first of every choice and nothing extra; named ones come where they can', say({ want: 'classic' }) === 'a,b,c' && say({ want: ['y', 'f', 'b2'] }) === 'Y,F,b,B2' && say({ want: ['b2'] }) === 'a,b,c', [say({ want: 'classic' }), say({ want: ['y', 'f', 'b2'] }), say({ want: ['b2'] })]);
let again = 0, rr = 5; for (let i = 0, last = []; i < 3000; i++) { const now = drawStages(pool, steps0, { last, random: () => (rr = (rr * 48271) % 2147483647) / 2147483647 }).map(s => s.id); again += last.includes(now[1]); last = now; }
check('draw: the same task comes twice running once in four with a pool of two', Math.abs(again / 3000 - 0.25) < 0.04, again / 3000);
check('draw: what is extra has its own time on top', capsOf(drawStages(pool, steps0, { want: ['e'] })).soft === SOFT_CAP + 40 && starsFor(100, SOFT_CAP + 30, { soft: SOFT_CAP + 40, last: 999 }) === 3);

// --- The best results (storage falls back to memory here) ---
const flight = (points, seconds, stars = 2) => ({ points, seconds, stars, toys: 0 });
const first = saveResult('room', flight(70, 200)), worse = saveResult('room', flight(60, 100)), quicker = saveResult('room', flight(70, 180));
check('best: a first flight is a record, a worse one is not, the same points in less time are', first.record && first.before === null && !worse.record && worse.before.points === 70 && quicker.record && quicker.before.seconds === 200 && bestOf('room').seconds === 180 && bestOf('sandbox') === null, [first, worse, quicker]);
const a = saveIslandBest(7, 'conquest', 500), b = saveIslandBest(7, 'conquest', 400), c = saveIslandBest(7, 'plot', 300), none = saveIslandBest(8, 'plot', 0);
check('islands: every map has a best for each mode; nothing scored is no record', a.record && !b.record && b.before === 500 && c.record && !none.record && islandBest(7, 'conquest') === 500 && islandBest(7, 'plot') === 300 && islandBest(8, 'plot') === 0, [a, b, c, none]);
saveIslandBest(4294967295, 'plot', 900);
check('islands: the best maps come in order', JSON.stringify(bestMaps(3)) === '[{"seed":4294967295,"score":900},{"seed":7,"score":500}]', bestMaps(3));
for (let s = 100; s < 299; s++) saveIslandBest(s, 'conquest', 1);
check('islands: the maps flown last are kept, the oldest go', islandBest(7, 'conquest') === 0 && islandBest(4294967295, 'plot') === 900 && islandBest(100, 'conquest') === 1);
storageSet('vibepilot_island_bests', '[null,["x",3],[5,-2,"9"],{"a":1}]');
check('islands: a damaged record reads as no result', islandBest(5, 'conquest') === 0 && saveIslandBest(5, 'conquest', 10).record && bestMaps(1)[0].score === 10);

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
