// The plush clinic without a browser (src/sim/clinic.js, src/toybox/rooms/clinicMap.js): tower defence rules, Baron Fever's
// non-combat sequences, and map clearances.
//   node tests/clinic.mjs       (part of npm run test:sim)
import { BASES, CHARGE, DEFAULT_PROTOCOL, GERMS, KINDS, MORE, STATION_ACTION, TOP, WAVES, createProtocol, createWard, drawProtocol } from '../src/sim/clinic.js';
import { createSolids } from '../src/sim/solids.js';
import { BED, CENTER, CLINIC, CLINIC_MAP, GATES, LAND, NODES, PADS, PATIENTS, PHARMACY, ROADS, STATION_LIST, TAG } from '../src/toybox/rooms/clinicMap.js';

let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };

const place = (more = {}) => createWard({ roads: ROADS, pads: PADS, gates: GATES, clinic: CLINIC, ...more });
const one = (kind, way = 'door', n = 1, every = 40) => [{ tough: 1, list: Array.from({ length: n }, (_, i) => [i * every, way, kind]) }];
/** Runs until the wave has begun and `frames` more. */
const begin = (ward, frames = 1) => { ward.wait = 0; for (let i = 0; i < frames; i++) ward.step(1); return ward; };

// --- The roads ---
{
    const ends = Object.keys(NODES).filter(n => !ROADS.out[n].length), forks = Object.keys(NODES).filter(n => ROADS.out[n].length > 1);
    check('roads: every way ends at the clinic, and four nodes fork', ends.join() === 'clinic' && forks.sort().join() === 'east,south,top,west', { ends, forks });
    check('roads: three of the forks have a gate, and it names the two ways that leave there', GATES.length === 3 && GATES.every(g => g.ways.length === 2 && g.ways.every(w => ROADS.out[g.node].some(e => e.to === w))));
    const count = n => (ROADS.out[n].length ? ROADS.out[n].reduce((k, e) => k + count(e.to), 0) : 1);
    check('roads: many different ways from the door, and more than one from each side', count('door') >= 6 && count('window') >= 3 && count('tissues') >= 3, ['door', 'window', 'tissues'].map(count));
    const e = ROADS.edges[5], p = ROADS.at(e, e.len / 2), q = ROADS.near(p.x, p.z); check('roads: the nearest point of a point on a road is that point', q.edge === e && q.d < 8, { d: q.d });
}

// --- What can be bought ---
{
    const ward = place({ start: 200 }), offers = ward.offers(0), got = ward.buy(0, 'tea');
    check('shop: an empty place offers the four kinds, and buying one costs its price', offers.join() === BASES.join() && got.ok && ward.supplies === 200 - KINDS.tea.cost && ward.towers[0].level === 1, { offers, left: ward.supplies });
    check('shop: then only the next level is offered, and it reaches farther', ward.offers(0).join() === 'more' && ward.buy(0, 'more').level === 2 && ward.reach('tea', 2) > ward.reach('tea', 1));
    ward.supplies = 300; ward.buy(0, 'more'); check('shop: after the third level nothing is offered', ward.towers[0].level === TOP && ward.offers(0).length === 0 && !ward.buy(0, 'more').ok);
    ward.supplies = 10; const poor = ward.buy(1, 'mint'); check('shop: too few supplies buy nothing', !poor.ok && poor.reason === 'funds' && ward.supplies === 10 && !ward.towers[1].level, poor);
    check('shop: every level costs more than the one before', MORE[3].cost > MORE[2].cost && MORE[2].cost > KINDS.tea.cost);
}

// --- Gates, and who minds them ---
{
    const ways = (kind, shut, way = 'window') => { const ward = place({ waves: one(kind, way, 4, 1) }), g = ward.gates.find(o => o.node === 'west'), seen = new Set(); if (g.shut !== shut) ward.flip(g.i); begin(ward); for (let i = 0; i < 1500 && !ward.done && !ward.lost; i++) { ward.step(1); for (const o of ward.germs) if (o.edge.from === 'west') seen.add(o.edge.to); } return [...seen].sort().join(); };
    check('gates: a closed branch sends everybody down the other one', ways('sneezer', 0) === 'inW' && ways('sneezer', 1) === 'outW', [ways('sneezer', 0), ways('sneezer', 1)]);
    check('gates: sniffles slip under them', ways('sniffle', 0) === 'inW,outW', ways('sniffle', 0));
}

// --- Germs and stations ---
{
    const hit = (kind, tower, frames = 1500) => { const ward = place({ waves: one(kind), start: 300 }); ward.buy(0, tower); begin(ward); let hits = 0; for (let i = 0; i < frames && !ward.done && !ward.lost; i++) for (const e of ward.step(1)) if (e.type === 'shot') hits++; return { ward, hits }; };
    const bubble = place({ waves: one('bubble'), start: 300 }); bubble.buy(0, 'bell'); begin(bubble); let popped = null, before = null; for (let i = 0; i < 1500 && !popped; i++) for (const e of bubble.step(1)) { if (e.type === 'wobble') before = e.germ.hp === e.germ.maxHp; if (e.type === 'pop') popped = e; }
    check('germs: a bubble keeps the germ in it whole until it pops', before === true && !!popped && popped.germ.hp === popped.germ.maxHp);
    const cold = place({ waves: one('sneezer'), start: 300 }); cold.buy(0, 'mint'); begin(cold); let slow = 0; for (let i = 0; i < 900; i++) { cold.step(1); if (cold.germs[0]?.slow > 0) slow++; } check('stations: mint slows down what is in its circle', slow > 120, slow);
    const line = place({ waves: one('sneezer', 'door', 3, 24), start: 300 }); line.buy(0, 'plaster'); begin(line); let most = 0; for (let i = 0; i < 900; i++) { const was = line.germs.map(g => g.hp); if (line.step(1).some(e => e.type === 'shot')) most = Math.max(most, was.reduce((a, b) => a + b, 0) - line.germs.reduce((a, g) => a + g.hp, 0)); } check('stations: one plaster goes through several in a line', most > KINDS.plaster.power * 1.5, most);
    const tea = hit('fever', 'tea', 700).ward.germs[0], mint = hit('fever', 'mint', 700).ward; check('germs: a fever hardly minds tea, and mint cools it', GERMS.fever.weak.tea < 1 && GERMS.fever.weak.mint > 1 && !!tea && mint.t > 0);
    const cough = place({ waves: one('cougher'), start: 300 }); cough.buy(0, 'bell'); begin(cough); let quiet = false; for (let i = 0; i < 900 && !quiet; i++) quiet = cough.step(1).some(e => e.type === 'cough') && cough.towers[0].hushed > 0; check('germs: a cough silences a station, and PULSE wakes it up', quiet && cough.pulseAt(PADS[0].x, PADS[0].z) === 1 && cough.towers[0].hushed === 0 && cough.towers[0].charge === CHARGE && cough.towers[0].boost > 0);
    const king = place({ waves: one('flu') }); begin(king, 60); const g = king.germs[0]; g.hp = 1; king.careAt(g.x, g.z); check('germs: four sniffles come out of the King of Flu', king.germs.length === 4 && king.germs.every(o => o.kind === 'sniffle'), king.germs.map(o => o.kind));
    const tube = place({ waves: one('sneezer', 'window') }); tube.flip(1); begin(tube); let hid = false; for (let i = 0; i < 1500 && !hid; i++) { tube.step(1); hid = !!tube.germs[0]?.hidden; } check('germs: nobody reaches one in the cardboard tube', hid && tube.careAt(tube.germs[0].x, tube.germs[0].z).hit === 1 && tube.germs[0].hp === tube.germs[0].maxHp);
    const pushed = place({ waves: one('sneezer') }); begin(pushed, 120); const p = pushed.germs[0], s = p.s, n = pushed.sirenAt(p.x, p.z); check('Pola: the siren stops them and sends them back', n === 1 && p.stun > 50 && p.s < s);
}

// --- A whole defence. The driver is a crude one: it buys by a plan, drives at two thirds of Pola's speed and helps a little ---
function play(plan, flips = []) {
    const w = place(), me = { x: 0, z: -200 }; let k = 0, busy = 0, tin = 0, siren = 0; for (const i of flips) w.flip(i);
    const go = (x, z, near) => { const d = Math.hypot(x - me.x, z - me.z); if (d <= near) return true; const v = Math.min(2, d); me.x += (x - me.x) / d * v; me.z += (z - me.z) / d * v; return false; };
    for (let f = 0; f < 60 * 420 && !w.done && !w.lost; f++) {
        w.step(1); siren++; const front = w.germs.filter(g => !g.hidden).sort((a, b) => a.left - b.left)[0], aim = plan[k], low = w.towers.find(t => t.level && (t.charge < 40 || t.hushed > 60));
        if (front && front.left < 260) { if (go(front.x, front.z, 60)) { if (f % 18 === 0) w.careAt(me.x, me.z); if (siren > 800) { w.sirenAt(me.x, me.z); siren = 0; } } }
        else if (aim && w.supplies >= w.price(aim[1], aim[0])) { if (go(PADS[aim[0]].x, PADS[aim[0]].z, 55) && ++busy > 34) { w.buy(...aim); k++; busy = 0; } }
        else if (low) { if (go(low.x, low.z, 150)) w.pulseAt(me.x, me.z); } else if (f > tin && go(PHARMACY.x, PHARMACY.z, 60)) { w.supplies += 25; tin = f + 60 * 14; }
    }
    return { won: w.done, wave: w.wave, health: Math.round(w.health), seconds: Math.round(w.t / 60) };
}
{
    const more = 'more', plans = { // [place, what]
        good: [[9, 'bell'], [0, 'plaster'], [1, 'bell'], [2, 'bell'], [9, more], [3, 'mint'], [0, more], [1, more], [2, more], [4, 'tea'], [9, more], [1, more]],
        forks: [[0, 'bell'], [9, 'plaster'], [2, 'tea'], [1, 'tea'], [9, more], [3, 'bell'], [0, more], [2, more], [1, more], [3, more], [9, more]],
        nothing: [], one: [[9, 'bell'], [9, more], [9, more]], doors: [[7, 'tea'], [8, 'tea'], [5, 'bell'], [6, 'bell'], [7, more], [8, more], [5, more], [6, more], [7, more], [8, more]], onlyTea: [9, 2, 1, 0, 3, 4].map(i => [i, 'tea']).concat([9, 2, 1, 0, 9, 2].map(i => [i, more])),
    }, r = Object.fromEntries(Object.entries(plans).map(([k, p]) => [k, play(p)]));
    check('defence: two sensible plans hold the clinic', r.good.won && r.forks.won, r);
    check('defence: nothing at all, or stations only at the entrances, do not', !r.nothing.won && !r.doors.won, r);
    check('defence: a single strong station, or only one kind, comes out far worse', r.one.health < r.good.health - 25 && r.onlyTea.health < r.good.health - 25, r);
    check('defence: nobody loses in the first two waves', Object.values(r).every(o => o.won || o.wave >= 3), r);
    check('defence: it lasts between two and a half and five minutes', r.good.seconds > 150 && r.good.seconds < 300, r.good);
    const ward = place(), kept = ward.save(); for (let i = 0; i < 60 * 200 && !ward.lost; i++) ward.step(1); const fell = ward.lost; ward.load(kept);
    check('defence: a lost ward starts again as it was', fell && !ward.lost && ward.health === 100 && !ward.germs.length && ward.wave === 0 && ward.supplies === kept.supplies);
    check('waves: no two come from the same entrances with the same germs', new Set(WAVES.map(w => [...new Set(w.list.map(([, way, kind]) => way + kind))].sort().join())).size === WAVES.length);
}

// --- Sequence Boss Protocol (createProtocol) ---
{
    const p = createProtocol(DEFAULT_PROTOCOL);
    check('protocol: starts at 41.0°C in guided Phase 0', p.phase === 0 && p.mode === 'play' && p.temp === 41.0 && p.expected === 'ice', { phase: p.phase, mode: p.mode, temp: p.temp, expected: p.expected });

    // Wrong station in Phase 0 warns without resetting progress
    const ok1 = p.trigger('ice', STATION_ACTION.ice);
    const bad0 = p.trigger('tea', STATION_ACTION.tea);
    check('protocol: Phase 0 accepts right step and warns gently on wrong step without resetting', ok1.ok && !bad0.ok && !bad0.reset && p.stepIndex === 1 && p.mistakes === 1, { ok1, bad0, step: p.stepIndex });

    // Finish Phase 0 -> enters clear -> Phase 1 demo
    p.trigger('ecg', STATION_ACTION.ecg);
    const fin0 = p.trigger('tea', STATION_ACTION.tea);
    check('protocol: finishing Phase 0 drops temperature and enters clear pause', fin0.ok && fin0.phaseDone && p.mode === 'clear' && p.temp < 40.5, { fin0, mode: p.mode, temp: p.temp });

    const cues = [];
    for (let i = 0; i < 400 && p.mode !== 'play'; i++) for (const ev of p.step(1)) if (ev.type === 'cue') cues.push(ev.station);
    check('protocol: Phase 1 plays all 4 demo cues then enters play mode', p.phase === 1 && p.mode === 'play' && cues.join() === DEFAULT_PROTOCOL[1].steps.join(), { phase: p.phase, mode: p.mode, cues });

    // Wrong action in Phase 1 resets the phase sequence
    p.trigger('quilt', STATION_ACTION.quilt);
    const bad1 = p.trigger('ice', 'missile'); // wrong tool on right pad!
    check('protocol: wrong tool in Phase 1 resets sequence to step 0', !bad1.ok && bad1.reset && p.stepIndex === 0, { bad1, step: p.stepIndex });

    // Complete Phase 1 and Phase 2 cleanly
    for (const id of DEFAULT_PROTOCOL[1].steps) check(`protocol: phase 1 step ${id}`, p.trigger(id, STATION_ACTION[id]).ok);
    for (let i = 0; i < 500 && p.mode !== 'play'; i++) p.step(1);
    check('protocol: Phase 2 ready after demo', p.phase === 2 && p.mode === 'play', { phase: p.phase, mode: p.mode });
    let last = null;
    for (const id of DEFAULT_PROTOCOL[2].steps) last = p.trigger(id, STATION_ACTION[id]);
    check('protocol: completing Phase 2 cures Baron Fever to 36.6°C', last.ok && last.allDone && p.done && p.temp === 36.6, { last, done: p.done, temp: p.temp });
}

{
    let seed = 7; const draws = Array.from({ length: 20 }, () => drawProtocol(() => (seed = seed * 16807 % 2147483647) / 2147483647));
    check('protocol: the orders are drawn, always of all four remedies, and the tuck-in is last', new Set(draws.map(d => d[1].steps.join())).size > 6 && draws.every(d => [...d[1].steps].sort().join() === 'ecg,ice,quilt,tea' && d[2].steps.length === 5 && d[2].steps[4] === 'heart'));
    const ward = place(); ward.rest(); ward.spit(100, 100); for (let i = 0; i < 900; i++) ward.step(1); const [g] = ward.germs;
    check('boss: no wave comes, and a sneezed germ stays where it fell until it is soothed', ward.wave === 0 && ward.germs.length === 1 && g.x === 100 && (ward.careAt(100, 100), ward.careAt(100, 100), ward.careAt(100, 100), ward.germs.length === 0), ward.germs.length);
}

// --- Map Clearances ---
{
    const S = createSolids(CLINIC_MAP.arena), F = CLINIC_MAP.arena.floor, free = (x, z, r = 20) => S.hit(x, F + r + 4, z, r, 0) === 0, bad = [];
    for (const [name, list, r] of [['patient', PATIENTS, 22], ['pad', PADS, 26], ['station', STATION_LIST, 26], ['gate', GATES, 26], ['spot', [CLINIC, PHARMACY, CENTER, BED], 28]]) for (const o of list) if (!free(o.x, o.z, r)) bad.push([name, o.x, o.z]);
    check('map: patients, places, care pads, levers, the clinic and the pharmacy stand free', !bad.length, bad);
    const tags = PADS.flatMap((p, i) => Array.from({ length: 4 }, (_, n) => { const a = Math.PI / 4 + n * Math.PI / 2; return { i, x: p.x + Math.sin(a) * TAG.out, z: p.z + Math.cos(a) * TAG.out }; }));
    check('map: Pola fits on every price tag', tags.every(o => free(o.x, o.z, 17) && Math.abs(o.x) < LAND.x - 34 + TAG.r && Math.abs(o.z) < LAND.z - 34 + TAG.r), tags.filter(o => !free(o.x, o.z, 17)));
    const near = []; for (const a of [...tags, ...GATES.map((g, i) => ({ i: `gate${i}`, ...g }))]) for (const b of [...tags, ...GATES.map((g, i) => ({ i: `gate${i}`, ...g }))]) if (a.i !== b.i && Math.hypot(a.x - b.x, a.z - b.z) < TAG.r * 2) near.push([a.i, b.i]);
    check('map: no tag or lever lies on another', !near.length, near);
    const blocked = []; for (const e of ROADS.edges) for (let s = 0; s < e.len; s += 12) { const p = ROADS.at(e, s), inTube = e.hide && s > (e.hide[0] - 0.12) * e.len && s < (e.hide[1] + 0.12) * e.len; if (!inTube && Math.abs(p.x) < LAND.x - 16 && Math.abs(p.z) < LAND.z - 16 && !free(p.x, p.z, 14)) blocked.push([e.from, e.to, Math.round(s)]); }
    check('map: nothing stands on the roads but the cardboard tube', !blocked.length, blocked);
    check('map: no station would stand on a road', PADS.every(p => ROADS.near(p.x, p.z).d > 27 + 18), PADS.map(p => Math.round(ROADS.near(p.x, p.z).d)));
}

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
