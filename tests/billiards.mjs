// Billiards and snooker as pure numbers (src/sim/billiards.js, cueRules.js, cueBot.js): the balls, the rules, the opponent's head.
//   node tests/billiards.mjs       (part of npm run test:sim)
import { SPIN, STRONGEST, advance, ball, createTable, freeAt, newLog, run, sightLine, stacked, strike } from '../src/sim/billiards.js';
import { LEVELS, best, think } from '../src/sim/cueBot.js';
import { POOL_TABLE, SNOOKER_TABLE, begin, handSpot, judge, left, legal, mayPut, newGame, settle, spotOf } from '../src/sim/cueRules.js';

let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const shot = (table, balls, angle, speed, spin) => { const log = newLog(); strike(balls[0], angle, speed, spin); log.frames = run(table, balls, log); return log; };
const E = Math.PI / 2; // along +x

// --- The balls ---------------------------------------------------------------------------------------------------------------------
const T = createTable(POOL_TABLE);
{
    const at = spin => { const balls = [ball(0, -300, 0), ball(1, 0, 0)], log = shot(T, balls, E, 14, spin); return { white: balls[0].x, other: balls[1].x, log }; }, plain = at(SPIN.plain), follow = at(SPIN.follow), draw = at(SPIN.draw);
    check('a full hit sends the other ball on; top spin carries the white after it, back spin brings it back', plain.other > 200 && follow.white > plain.white + 20 && draw.white < plain.white - 20 && plain.log.first === 1, { plain: plain.white, follow: follow.white, draw: draw.white });
    const straight = [ball(0, 0, 0)], log = shot(T, straight, 0.4, STRONGEST); check('a ball comes to rest, on the table, after some cushions', !straight[0].down && log.rails >= 2 && log.frames < 1500 && Math.abs(straight[0].z) < T.b, { ...log });
    const [p] = T.pockets.filter(q => q.x > 0 && q.z > 0), one = [ball(0, 300, 0), ball(1, 600, 220)], aim = Math.atan2(p.mouth[0] - 600, p.mouth[1] - 220), ghost = [600 - Math.sin(aim) * 2 * T.r, 220 - Math.cos(aim) * 2 * T.r], pot = shot(T, one, Math.atan2(ghost[0] - 300, ghost[1]), 13);
    check('a ball aimed at a pocket goes down it', pot.potted.includes(1) && one[1].down && one[1].pocket === p, pot);
    const see = sightLine(T, [ball(0, 300, 0), ball(1, 600, 220)], 300, 0, Math.atan2(ghost[0] - 300, ghost[1])); check('the sight says which ball is met and which way it goes', see.hit?.id === 1 && Math.abs(see.dir - aim) < 1e-6, see);
    // Hard into the triangle, many times over: nobody leaves the table or sinks into a neighbour, and it is the same every time
    const wrong = [], ends = []; for (let i = 0; i < 24; i++) { const g = newGame('pool'); strike(g.balls[0], E + (i % 12 - 6) * 0.012, STRONGEST); const l = newLog(); let n = 0; while (advance(g.table, g.balls, l) && n++ < 2400) { /* roll */ } const up = g.balls.filter(o => !o.down); for (const o of up) if (Math.abs(o.x) > T.a || Math.abs(o.z) > T.b || !Number.isFinite(o.x)) wrong.push([i, o.id]); for (const a of up) for (const b of up) if (a.id < b.id && Math.hypot(a.x - b.x, a.z - b.z) < 2 * T.r - 0.05) wrong.push([i, a.id, b.id]); ends.push(up.map(o => o.x.toFixed(4)).join()); }
    check('the break: every ball stays on the table and out of the others', !wrong.length, wrong.slice(0, 4)); check('the same shot runs the same way', ends.slice(0, 12).join() === ends.slice(12).join());
}

// --- The pile ----------------------------------------------------------------------------------------------------------------------
for (const kind of ['pool', 'snooker']) {
    const g = newGame(kind), { r } = g.table, high = g.balls.filter(o => o.up), base = g.balls.filter(o => o.base);
    check(`${kind}: fifteen balls in three storeys, each on one below`, base.length === 9 && high.length === 6 && high.every(o => g.balls.some(p => Math.hypot(p.x - o.x, p.z - o.z) < 1 && Math.abs((p.h ?? 0) + 2 * r - o.h) < 0.01)) && g.balls.every(o => o.h || freeAt(g.table, g.balls.filter(q => !q.h), o.x, o.z, o)), g.balls);
    if (kind === 'pool') check('pool: the 8 lies on top', high.at(-1).id === 8 && high.at(-1).h === 4 * r);
    const miss = newGame(kind); begin(miss); const l = shot(miss.table, miss.balls, -E, 6); settle(miss, judge(miss, l)); check(`${kind}: whoever misses the pile leaves it standing, and the break is still to come`, stacked(miss.balls) && miss.breaks && l.first === null);
    const wrong = [], air = []; for (const v of [8, 11, 15, 22, STRONGEST]) for (let i = -5; i <= 5; i++) { // hard and soft, from many sides
        const q = newGame(kind), [white] = q.balls; white.x = q.table.a / 2 - 150; white.z = i * 40; strike(white, Math.atan2(q.table.a / 2 + 60 - white.x, -white.z), v); const m = newLog(); let n = 0, up = 0; while (advance(q.table, q.balls, m) && n++ < 2400) if (q.balls.some(o => o.up && !o.set && !o.down)) up++;
        air.push(up); if (stacked(q.balls) || up > 150 || n > 1500) wrong.push([v, i, 'stands', up, n]); const on = q.balls.filter(o => !o.down); for (const o of on) if (o.up || o.h > 0 || Math.abs(o.x) > q.table.a || Math.abs(o.z) > q.table.b || !Number.isFinite(o.x)) wrong.push([v, i, o.id]); for (const o of on) for (const p of on) if (o.id < p.id && Math.hypot(o.x - p.x, o.z - p.z) < 2 * r - 0.05) wrong.push([v, i, o.id, p.id]);
    }
    check(`${kind}: touched, the whole pile comes down within a moment, and every ball ends flat on the table beside the others`, !wrong.length && Math.min(...air) > 10, { wrong: wrong.slice(0, 6), most: Math.max(...air) });
}

// --- Eight-ball ---------------------------------------------------------------------------------------------------------------------
const log = o => ({ ...newLog(), rail: true, ...o }), down = (g, ...ids) => { for (const o of g.balls) if (ids.includes(o.id)) o.down = true; };
const flat = g => { for (const o of g.balls) Object.assign(o, { h: 0, set: false, up: false, base: false }); g.breaks = false; }; // the pile is down
const play = (g, o) => { begin(g); const still = g.breaks; flat(g); g.breaks = still; down(g, ...(o.potted ?? [])); const v = judge(g, log(o)); settle(g, v); return v; };
{
    let g = newGame('pool'), v = play(g, { first: 1, potted: [3] }); check('pool: a ball on the break keeps the turn and leaves the groups open', v.keep && !v.group && g.turn === 0 && !g.groups[0]);
    v = play(g, { first: 9, potted: [9] }); check('pool: the first ball potted after it decides the groups', v.group === 'half' && g.groups.join() === 'half,full' && g.turn === 0 && legal(g).every(id => id > 8));
    v = play(g, { first: 2 }); check('pool: the other one\'s ball first is a foul, and the white is in his hand', v.foul === 'wrong' && g.turn === 1 && g.hand === 'any' && legal(g).every(id => id < 8));
    v = play(g, { first: 1, rail: false }); check('pool: nothing to a cushion is a foul', v.foul === 'rail' && g.turn === 0);
    v = play(g, { first: 10, potted: [0] }); check('pool: the white down is a foul, and it comes back where it is free', v.foul === 'white' && !g.balls[0].down && freeAt(g.table, g.balls, g.balls[0].x, g.balls[0].z, g.balls[0]));
    v = play(g, { first: 8 }); check('pool: the 8 may not be touched first while others are up', v.foul === 'eight');
    g.turn = 1; v = play(g, { first: 1, potted: [8] }); check('pool: the 8 too early loses', v.over === 0 && v.why === 'eightEarly');
    g = newGame('pool'); g.breaks = false; g.groups = ['full', 'half']; down(g, 1, 2, 3, 4, 5, 6, 7); check('pool: with the group down the 8 is on', legal(g).join() === '8'); v = play(g, { first: 8, potted: [8] }); check('pool: the 8 at last wins', v.over === 0 && v.why === 'eight');
    g = newGame('pool'); g.breaks = false; g.groups = ['full', 'half']; down(g, 1, 2, 3, 4, 5, 6, 7); v = play(g, { first: 8, potted: [8, 0] }); check('pool: the 8 with the white loses', v.over === 1 && v.why === 'eightFoul');
    g = newGame('pool'); v = play(g, { first: 1, potted: [8] }); check('pool: the 8 on the break comes back', v.over === null && !g.balls.find(o => o.id === 8).down);
}

// --- Snooker ----------------------------------------------------------------------------------------------------------------------------
{
    let g = newGame('snooker'), v; check('snooker: fifteen reds and six colours are worth 147', left(g) === 147 && legal(g).every(id => id > 10) && g.hand === 'D');
    play(g, { first: 11, potted: [11] }); check('snooker: a red is a point, then a colour is on', g.scores[0] === 1 && g.phase === 'colour' && g.turn === 0 && legal(g).join() === '2,3,4,5,6,7');
    play(g, { first: 7, potted: [7] }); const black = g.balls.find(o => o.id === 7), spot = spotOf(g.table, 7); check('snooker: the colour counts and comes back to its spot', g.scores[0] === 8 && g.run === 8 && !black.down && Math.hypot(black.x - spot[0], black.z - spot[1]) < 1 && g.phase === 'red');
    v = play(g, { first: 5 }); check('snooker: a colour hit instead of a red gives its points away, 4 at least', v.foul === 'wrong' && v.points === 5 && g.scores[1] === 5 && g.turn === 1); v = play(g, { first: 12, potted: [0] }); check('snooker: the white down costs 4, and goes into the D', v.points === 4 && g.hand === 'D' && mayPut(g, g.balls[0].x, g.balls[0].z) && !mayPut(g, 100, 0));
    g = newGame('snooker', { reds: 6 }); g.breaks = false; g.hand = null; down(g, 11, 12, 13, 14, 15); play(g, { first: 16, potted: [16] }); check('snooker: after the last red a colour may still be chosen', g.phase === 'colour' && legal(g).length === 6); play(g, { first: 6, potted: [6] }); check('snooker: it comes back, and then they go in order', !g.balls.find(o => o.id === 6).down && legal(g).join() === '2');
    g.scores = [1, 18]; for (const id of [2, 3, 4, 5, 6]) v = play(g, { first: id, potted: [id] }); check('snooker: they stay down now', legal(g).join() === '7' && v.over === null, [legal(g), v.over]); v = play(g, { first: 7, potted: [7] }); check('snooker: the last black ends the frame', v.over === 0 && ['points', 'far'].includes(v.why));
    g = newGame('snooker', { reds: 6 }); g.breaks = false; g.phase = 'clear'; g.scores = [40, 2]; down(g, 11, 12, 13, 14, 15, 16, 2, 3, 4); v = play(g, { first: 5 }); check('snooker: too far behind, it is given up', v.over === 0 && v.why === 'far');
}

// --- Kostek -----------------------------------------------------------------------------------------------------------------------------
let seed = 11; const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const game = (kind, levels, first) => { const g = newGame(kind, { first }); let n = 0; while (g.over === null && n++ < 300) { const t = think(g, levels[g.turn], random); let s; do s = t.next(); while (!s.done); s = s.value; begin(g); if (s.put) Object.assign(g.balls[0], s.put); const l = shot(g.table, g.balls, s.angle, s.speed, s.spin); settle(g, judge(g, l)); } return { over: g.over, n }; };
for (const kind of ['pool', 'snooker']) {
    const N = 6, fine = [], shots = []; for (let i = 0; i < N; i++) { const r = game(kind, [LEVELS.good, LEVELS.easy], i % 2); fine.push(r.over); shots.push(r.n); }
    check(`${kind}: Kostek plays whole games against himself, and the better one wins most of them`, fine.every(w => w !== null) && fine.filter(w => w === 0).length >= N - 2, { fine, shots });
    const g = newGame(kind), h = handSpot(g), a = best(g); check(`${kind}: the advice is a shot that can be played`, mayPut(g, a.put?.x ?? g.balls[0].x, a.put?.z ?? g.balls[0].z) && Number.isFinite(a.angle) && a.speed <= STRONGEST && !!h, a);
}
check('the tables hold their balls', [POOL_TABLE, SNOOKER_TABLE].every(t => createTable(t).pockets.length === 6));
console.log(failures ? `\n${failures} failed` : '\nall passed'); process.exit(failures ? 1 : 0);
