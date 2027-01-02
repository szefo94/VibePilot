// The chestnut fort without a browser (src/sim/siege.js, src/toybox/rooms/hillfortMap.js): the road, the places for towers, what each tower,
// the ballista and the horn do, the Great Tortoise, and that the numbers of the balance hold.
//   node tests/siege.mjs        (part of npm run test:sim)
import { ACTS, BOW, FOES, GREAT, HORN, KINDS, POT, SELL, START, TOP, TOWERS, TRAP, createSiege } from '../src/sim/siege.js';
import { createSolids } from '../src/sim/solids.js';
import { FORGE, FORT, HILLFORT_MAP, HORN_PLATE, LAND, NODES, PADS, ROADS, ROAD_EDGES, TAG, TREES } from '../src/toybox/rooms/hillfortMap.js';

let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const traps = TREES.map(o => ({ x: o.x, z: o.z, at: o.at })), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const act = (...list) => [[{ tough: 1, list }]];
const place = (list = [[0, 'gate', 'legion']], more = {}) => { const s = createSiege({ roads: ROADS, pads: PADS, traps, acts: act(...list), ...more }); s.act(0); return s; };
/** Runs: every event of `frames`. */
const run = (s, frames, f = null) => { const all = []; for (let i = 0; i < frames; i++) { f?.(s); all.push(...s.step(1).splice(0)); } return all; };
const begin = (s, frames = 3) => { s.wait = 0; return run(s, frames); };
/** Puts whoever walks on the road next to a place. */
const beside = (foe, p) => { let best = null; for (const e of ROADS.edges) if (e.from !== 'sky') for (let q = 0; q < e.len; q += 8) { const at = ROADS.at(e, q, {}), d = far(at, p); if (!best || d < best.d) best = { d, e, q }; } foe.edge = best.e; foe.s = best.q; ROADS.at(foe.edge, foe.s, foe); return best.d; };

// --- The road and the places ---
{
    const ends = Object.keys(NODES).filter(n => !ROADS.out[n].length), lane = []; for (const e of ROAD_EDGES) for (let q = 0; q < e.len; q += 6) { const at = ROADS.at(e, q, {}); lane.push({ x: at.x, z: at.z, e, q }); }
    check('the road: one end, in the fort, and nobody has to choose', ends.join() === 'fort' && Object.values(ROADS.out).every(l => l.length <= 1), ends);
    const long = ROADS.left.gate, short = ROADS.left.breach; check('the road winds: many times as long as the straight way, and the hole in the fence is a short cut', long > 5 * Math.hypot(...NODES.gate) && short < 0.65 * long && short > 900, { long, short });
    const r = TOWERS.sling.range, passes = p => { let n = 0; for (const e of ROAD_EDGES) { let was = false; for (let q = 0; q < e.len; q += 6) { const on = far(ROADS.at(e, q, {}), p) < r; if (on && !was) n++; was = on; } } return n; };
    const near = PADS.map(p => { const angles = []; for (const o of lane) if (far(o, p) < 240) { const a = Math.atan2(o.x - p.x, o.z - p.z); if (angles.every(b => Math.cos(a - b) < 0)) angles.push(a); } return angles.length; });
    check('most places lie between two lanes', near.filter(n => n >= 2).length >= 11, near); check('from most places a slinger sees the road pass more than once', PADS.filter(p => passes(p) >= 2).length >= 11, PADS.map(passes));
    const tight = PADS.filter(p => lane.some(o => far(o, p) < 105)), close = PADS.flatMap((p, i) => PADS.slice(i + 1).filter(q => far(p, q) < 2 * TAG.out - 2)); check('no tower stands on the road, and the price tags of two places do not touch', !tight.length && !close.length, { tight, close });
    const S = createSolids(HILLFORT_MAP.arena), F = HILLFORT_MAP.arena.floor, blocked = [...PADS, FORGE, HORN_PLATE].filter(p => S.hit(p.x, F + 24, p.z, 18, 0)); check('the ballista gets onto every plate', !blocked.length, blocked);
    check('everything lies inside the fence', [...PADS, ...TREES].every(p => Math.abs(p.x) < LAND.x - 60 && Math.abs(p.z) < LAND.z - 60)); check('each net hangs over the road', TREES.every(o => lane.some(q => far(q, o.at) < 10)));
    check('the stages say how long they take', HILLFORT_MAP.stages.every(s => s.target >= 120 && s.target <= 240) && FORT.r > 60);
}
// --- The shop ---
{
    const s = place(); check('five towers, and enough at the start for two or three', KINDS.length === 5 && START >= 2 * Math.max(...KINDS.map(k => TOWERS[k].cost)) && START < 4 * Math.min(...KINDS.map(k => TOWERS[k].cost)));
    const a = s.buy(0, 'sling'), left = s.acorns, again = s.buy(0, 'husk'); check('a tower costs its price, and a place holds one', a.ok && left === START - TOWERS.sling.cost && !again.ok && s.acorns === left, { a, again });
    s.acorns = 0; const poor = s.buy(0, 'more'); check('without acorns nothing is bought, and one is told how many are missing', !poor.ok && poor.need > 0 && s.towers[0].level === 1, poor);
    s.acorns = 500; s.buy(0, 'more'); s.buy(0, 'more'); check('three levels, each with a longer reach', s.towers[0].level === TOP && !s.buy(0, 'more').ok && s.reach('sling', 3) > s.reach('sling', 1));
    const paid = s.towers[0].paid, had = s.acorns; s.buy(0, 'sell'); check('selling gives most of it back', s.acorns === had + Math.floor(paid * SELL) && !s.towers[0].level);
    const bow = [s.forge(), s.forge(), s.forge()]; check('the smithy makes the ballista better twice', bow.join() === 'true,true,false' && s.bow === 3 && BOW[3].power > 2 * BOW[1].power);
}
// --- What a tower does ---
{
    const hit = (kind, foe, { level = 1, frames = 240, n = 1, more = null } = {}) => { const s = place(Array.from({ length: n }, () => [0, foe === 'eagle' ? 'sky' : 'gate', foe])); s.acorns = 9999; begin(s); s.buy(1, kind); for (let i = 1; i < level; i++) s.buy(1, 'more'); more?.(s); const hp = s.foes.reduce((a, f) => a + f.hp, 0); for (let i = 0; i < frames; i++) { for (const f of s.foes) { f.stun = 9; if (foe === 'eagle') { f.edge = ROADS.out.sky[0]; f.x = PADS[1].x; f.z = PADS[1].z + 30; } else beside(f, PADS[1]); } s.step(1).splice(0); } return hp - s.foes.reduce((a, f) => a + f.hp, 0) + 0; };
    check('a slinger and a hive reach an eagle, a husk thrower does not', hit('sling', 'eagle') > 0 && hit('hive', 'eagle') > 0 && hit('husk', 'eagle') === 0);
    check('caps stop chestnuts, and a hive does not care', hit('sling', 'tortoise') < 0.4 * hit('sling', 'onager') && hit('hive', 'tortoise') > 2 * hit('sling', 'tortoise'), [hit('sling', 'tortoise'), hit('sling', 'onager'), hit('hive', 'tortoise')]);
    check('a husk hurts a whole group', hit('husk', 'ram', { n: 5 }) > 4 * hit('husk', 'ram'));
    check('every level hits harder', hit('sling', 'onager', { level: 2, frames: 120 }) > hit('sling', 'onager', { frames: 120 })); const circle = s => { s.buy(5, 'stag'); }; check('the stag hurries the towers in its circle', hit('sling', 'ram', { more: circle }) > hit('sling', 'ram'), [hit('sling', 'ram', { more: circle }), hit('sling', 'ram')]);
    const walked = ring => { const s = place([[0, 'gate', 'ram']]); s.acorns = 999; begin(s); if (ring) s.buy(1, 'ring'); const f = s.foes[0]; beside(f, PADS[1]); const from = f.s; run(s, 100); return f.s - from; }, slow = walked(true) / walked(false); check('the stone circle slows down even a ram a little', slow < 0.95 && slow > 0.5, slow);
}
// --- The player ---
{
    const s = place([[0, 'gate', 'legion'], [0, 'gate', 'legion'], [0, 'gate', 'legion']]); begin(s); s.foes.forEach((f, i) => { f.x = 0; f.z = 100 + i * 40; }); const n = s.bolt(0, 0, 0); check('a bolt goes through two in a line', n === BOW[1].through && s.foes[0].hp < s.foes[0].maxHp && s.foes[2].hp === s.foes[2].maxHp, n); check('and misses whoever stands beside it', s.bolt(0, 0, 1.5) === 0);
    const hp = s.foes[2].hp; s.pot(0, 180); check('pitch burns whoever stands in it, for a while', s.foes[2].hp < hp && s.fires.length === 1 && s.fires[0].t === POT.burns); run(s, POT.burns + 2); check('then it goes out', !s.fires.length);
    const t = place([[0, 'gate', 'tortoise']]); begin(t); const f = t.foes[0], o = traps[0]; Object.assign(f, { x: o.at.x, z: o.at.z }); const d = Math.hypot(o.x, o.z), yaw = Math.atan2(o.x, o.z); t.bolt(o.x - Math.sin(yaw) * Math.min(d, 90), o.z - Math.cos(yaw) * Math.min(d, 90), yaw);
    check('a bolt at the red disc brings the apples down: armour does not help, and nobody walks for a while', t.trapped === 1 && f.stun > 0 && f.maxHp - f.hp >= TRAP.power * 0.99, { hp: f.hp, stun: f.stun }); t.bolt(o.x - Math.sin(yaw) * 90, o.z - Math.cos(yaw) * 90, yaw); check('the net has to fill again', t.trapped === 1 && t.traps[0].wait > 0); run(t, TRAP.grows + 2); check('and it does', t.traps[0].wait <= 0);
    const c = place([[0, 'gate', 'onager']]); c.acorns = 999; c.buy(1, 'sling'); begin(c); const g = c.foes[0]; g.hp = g.maxHp = 9999; let out = false; for (let i = 0; i < 900 && !out; i++) { beside(g, PADS[1]); out = c.step(1).splice(0).some(e => e.type === 'out'); } check('a catapult puts a tower out of work', out && c.towers[1].out > 0); c.horn(PADS[1].x + HORN.r + 20, PADS[1].z); const deaf = c.towers[1].out > 0; c.horn(PADS[1].x, PADS[1].z + 40); check('the horn wakes it, from near enough', deaf && c.towers[1].out === 0 && c.towers[1].blown > 0);
    const e = place([[0, 'gate', 'scout']]), before = e.acorns; run(e, 5); const got = e.call(); run(e, 4); check('calling a wave early pays, twenty at most', got > 10 && got <= 20 && e.acorns >= before + got && e.foes.length === 1 && e.call() === 0, { got, acorns: e.acorns, before, foes: e.foes.length });
}
// --- The fort ---
{
    const s = place([[0, 'breach', 'ram']]); begin(s); const ev = run(s, 6000); check('who gets in costs the village health, and is gone', ev.some(e => e.type === 'leak') && s.health === 100 - FOES.ram.hurt && !s.foes.length && s.done, s.health);
    const t = place(); t.acorns = 200; t.buy(2, 'hive'); const kept = t.save(); t.buy(3, 'sling'); t.health = 0; const lost = t.lost; t.load(kept); t.act(0); check('a lost stage begins with what one had', lost && !t.lost && t.health === 100 && t.towers[2].kind === 'hive' && !t.towers[3].level && t.acorns === 200 - TOWERS.hive.cost);
    const soft = place(); soft.mercy = 0.5; begin(soft); check('the legion is weaker for who has lost', soft.foes[0].maxHp === FOES.legion.hp / 2);
}
// --- The Great Tortoise ---
{
    const s = place([[0, 'gate', 'great']]); s.acorns = 9999; begin(s); const b = s.boss, strike = () => { b.x = 0; b.z = 120; s.bolt(0, 0, 0); };
    for (let i = 0; i < 3; i++) strike(); check('closed: only a reel suffers', b.hp === b.maxHp && b.reels[0] < GREAT.reel && b.mode === 'shell'); for (let i = 0; i < 40 && b.mode === 'shell'; i++) strike(); check('with two reels gone it stands, and can be hurt', b.mode === 'stands' && b.reels.filter(h => h > 0).length === GREAT.reels - GREAT.stops); strike(); check('now it is hurt', b.hp < b.maxHp);
    beside(b, PADS[1]); const at = b.s, ev = run(s, GREAT.mends - 5); check('it stays where it is, throws and calls for help', b.s === at && ev.some(e => e.type === 'cohort')); run(s, 10); check('then it rolls on, closed, on new reels', b.mode === 'shell' && b.reels.every(h => h > 0)); for (let i = 0; i < 60 && b.mode === 'shell'; i++) strike(); for (let i = 0; i < 3000 && b.mode === 'stands'; i++) strike(); check('with less than half left it runs', b.mode === 'runs' && b.hp > 0);
}
// --- The waves ---
check('four waves, four more, and the Great Tortoise', ACTS.map(a => a.length).join() === '4,4,1' && ACTS[2][0].list.some(([, , k]) => k === 'great'));
check('every kind comes, and nobody uses the hole in the fence in the first stage', Object.keys(FOES).every(k => ACTS.flat().some(w => w.list.some(([, , q]) => q === k))) && ACTS[0].every(w => w.list.every(([, way]) => way !== 'breach')));
console.log(failures ? `\n${failures} failure(s)` : '\nall passed'); process.exit(failures ? 1 : 0);
