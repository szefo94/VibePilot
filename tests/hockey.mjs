// Hockey on hovercraft as pure numbers (src/sim/hockey.js, hockeyBot.js): the rink, the puck, the rules, and both sides the same.
//   node tests/hockey.mjs       (part of npm run test:sim)
import { BODY, IDLE, PUCK, RINK, WAIT, advance, inCrease, keepInRink, newMatch, placeOf, teamOf } from '../src/sim/hockey.js';
import { LEVELS, createBot, helm } from '../src/sim/hockeyBot.js';

let failures = 0;
const check = (name, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass || detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); };
const input = o => ({ ...IDLE, ...o }), kinds = m => m.events.map(e => e.kind);
/** A match in play: `mine` and `his` say where the crafts stand, `puck` where the puck lies. */
function set({ mine = {}, his = { x: 0, z: 280 }, puck = {}, to } = {}) { const m = newMatch({ to }); m.mode = 'play'; m.puck.high = 0; Object.assign(m.crafts[0].t, mine); Object.assign(m.crafts[1].t, his); Object.assign(m.puck, puck); return m; }
const run = (m, n, a = IDLE, b = IDLE, each = null) => { const seen = []; for (let i = 0; i < n; i++) { advance(m, [typeof a === 'function' ? a(m, i) : a, typeof b === 'function' ? b(m, i) : b], 1); seen.push(...m.events.map(e => ({ ...e }))); each?.(m); } return seen; };
const E = Math.PI / 2;

{
    const m = newMatch(), seen = run(m, 400, input({ forward: 1 })); check('a face-off: both wait in their places, then the puck drops once', seen.filter(e => e.kind === 'drop').length === 1 && m.mode === 'play' && m.clock > 200);
    const o = { x: 5000, z: 5000, vx: 3, vz: 3 }; keepInRink(o, 13, 0.7); check('the boards are round in the corners, and give some of the speed back', Math.abs(o.x) < RINK.a - 13 && Math.abs(o.z) < RINK.b - 13 && o.vx < 0 && o.vz < 0, o);
}
{ // the bumper and the shot
    const m = set({ mine: { x: -200, z: 0, heading: E }, puck: { x: -120, z: 6 } }); run(m, 90, input({ forward: 0.6 })); check('the puck clings to the bumper and is taken along', m.crafts[0].has && m.puck.x > -80 && Math.abs(m.puck.z) < 12, m.puck);
    run(m, 25, input({ forward: 0.5, turn: 0.35 })); check('and through a gentle turn', m.crafts[0].has, { u: m.puck, t: m.crafts[0].t }); const heading = m.crafts[0].t.heading, seen = run(m, 1, input({ shoot: true })), a = Math.atan2(m.puck.vx, m.puck.vz); check('a shot goes where the nose points', seen.some(e => e.kind === 'shot') && Math.abs(a - heading) < 0.25 && Math.hypot(m.puck.vx, m.puck.vz) > 8, { a, heading });
    check('and the next one takes a while', m.crafts[0].wait.shot > WAIT.shot - 2 && !run(m, 20, input({ shoot: true })).some(e => ['shot', 'miss'].includes(e.kind)));
    const w = set({ mine: { x: -200, z: 0, heading: E }, puck: { x: 100, z: 200 } }); check('a shot at nothing is only a swing', run(w, 3, input({ shoot: true })).map(e => e.kind).join() === 'miss' && !w.puck.vx);
}
{ // the gust and the other craft
    const m = set({ mine: { x: 0, z: 0, heading: -E }, puck: { x: 110, z: 0 } }); run(m, 60, (q, i) => input({ blow: i === 0 })); check('a gust blows the puck away behind him', m.puck.x > 200 && m.puck.vx > 1, m.puck);
    const g = set({ mine: { x: 0, z: 0, heading: -E }, his: { x: 130, z: 0, heading: -E }, puck: { x: 0, z: -250 } }); run(g, 50, (q, i) => input({ blow: i === 0 })); check('and the other hovercraft too', g.crafts[1].t.vx > 0.5, g.crafts[1].t.vx);
    const c = set({ mine: { x: -150, z: 0, heading: E }, his: { x: 60, z: 8, heading: -E }, puck: { x: 0, z: -250 } }); let least = Infinity; const seen = run(c, 200, input({ forward: 1 }), input({ forward: 1 }), q => { least = Math.min(least, Math.hypot(q.crafts[0].t.x - q.crafts[1].t.x, q.crafts[0].t.z - q.crafts[1].t.z)); }); check('two crafts bump, and never sit in one another', seen.some(e => e.kind === 'crash') && least > 1.6 * BODY.r, least);
}
{ // goals
    const m = set({ to: 2, puck: { x: 560, z: 30, vx: 6 } }), seen = run(m, 20); check('over the line is a goal for whoever shoots that way', seen.filter(e => e.kind === 'goal').length === 1 && m.score.join() === '1,0' && m.mode === 'goal'); run(m, 200); check('then there is a face-off, both back in their places', m.mode === 'face' && Math.abs(m.crafts[0].t.x - placeOf(0).x) < 1 && m.puck.x === 0);
    run(m, 200); Object.assign(m.puck, { x: 560, z: -20, vx: 6, vz: 0 }); run(m, 30); check('so many goals, and it is over', m.mode === 'over' && m.winner === 0 && m.score[0] === 2); run(m, 300); check('and stays over', m.mode === 'over' && m.score[0] === 2);
    const p = set({ puck: { x: 540, z: RINK.goal + 4, vx: 7 } }), hit = run(p, 20); check('off the post it comes back', hit.some(e => e.kind === 'post') && p.score.join() === '0,0' && p.puck.x < RINK.a, p.puck);
    const own = set({ puck: { x: -560, z: 0, vx: -6 } }); run(own, 20); check('at the other end it is his goal', own.score.join() === '0,1');
}
{ // nobody parks before a goal, no puck lies for ever
    const m = set({ mine: { x: -RINK.a + 60, z: 0, heading: E }, puck: { x: 200, z: 0 } }); run(m, 300); check('the half circle pushes out whoever parks there', !inCrease(m.crafts[0].t.x, m.crafts[0].t.z), m.crafts[0].t); let inside = 0; const q = set({ mine: { x: -RINK.a + 60, z: 0, heading: -E }, puck: { x: 200, z: 0 } }); run(q, 380, input({ forward: 1 }), IDLE, k => { inside += inCrease(k.crafts[0].t.x, k.crafts[0].t.z) ? 1 : 0; }); check('even one who pushes back', inside < 330, inside);
    const s = set({ puck: { x: 300, z: 200 } }); check('a puck nobody can get at is dropped in the middle again', run(s, 430).some(e => e.kind === 'whistle') && s.mode === 'face');
}
{ // both sides are the same: a match and its mirror image run alike
    const mirror = m => [m.crafts[1].t.x + m.crafts[0].t.x, m.crafts[1].t.z + m.crafts[0].t.z], m = newMatch(); let off = 0; for (let i = 0; i < 900; i++) { const o = input({ forward: Math.sin(i / 40), turn: Math.cos(i / 55) * 0.6, strafe: Math.sin(i / 70) * 0.5 }); Object.assign(m.puck, { x: 0, z: 0, vx: 0, vz: 0 }); if (Math.hypot(m.crafts[0].t.x, m.crafts[0].t.z) < 120) break; advance(m, [o, o], 1); off = Math.max(off, ...mirror(m).map(Math.abs)); } check('both sides are the same: like inputs, mirrored ways', off < 1e-6, off);
}
{ // a puck changes hands: off a bumper, out of a pass, never between partners
    const m = set({ mine: { x: -60, z: 0, heading: E }, his: { x: 72, z: 0, heading: -E }, puck: { x: 2, z: 0 } }); m.crafts[1].t.x = 200; run(m, 3); const mine = m.holder === 0; m.crafts[1].t.x = 66; const seen = run(m, 40, IDLE, input({ forward: 0.3 })); check('a rival who keeps his bumper to the puck takes it away', mine && seen.some(e => e.kind === 'steal' && e.who === 1) && m.holder !== 0, { mine, holder: m.holder });
    const c = set({ mine: { x: -300, z: 0, heading: E }, his: { x: 100, z: 0, heading: -E }, puck: { x: -238, z: 0 } }), cut = run(c, 90, (q, i) => input({ shoot: i === 2 })); check('and catches a shot that comes his way', cut.some(e => e.kind === 'cut' && e.who === 1), cut.map(e => e.kind));
    const four = () => { const q = newMatch({ side: 2 }); q.mode = 'play'; q.puck.high = 0; [[-60, 0, E], [300, 280, -E], [66, 0, -E], [300, -280, -E]].forEach(([x, z, heading], i) => Object.assign(q.crafts[i].t, { x, z, heading })); return q; }, p = four(); p.crafts[2].t.x = 200; run(p, 3); p.crafts[2].t.x = 66; const got = run(p, 60); check('a partner does not', p.crafts.length === 4 && !got.some(e => e.kind === 'steal'), got.map(e => e.kind));
    const g = four(); Object.assign(g.crafts[2].t, { x: -190 }); Object.assign(g.puck, { x: 0, z: -200 }); run(g, 50, (q, i) => input({ blow: i === 0 })); check('nor is he blown away', Math.abs(g.crafts[2].t.vx) < 0.2, g.crafts[2].t.vx);
}
let seed = 11; const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
{ // whole matches
    const wrong = [], duel = (a, b, n) => { let won = 0, secs = 0; for (let i = 0; i < n; i++) { const swap = i % 2, m = newMatch(), bots = [createBot(0, swap ? b : a, random), createBot(1, swap ? a : b, random)]; let k = 0; while (m.winner === null && k++ < 60 * 900) { advance(m, bots.map(o => o.think(m, 1)), 1); const { puck } = m; if (![puck.x, puck.z, m.crafts[0].t.x, m.crafts[1].t.z].every(Number.isFinite) || Math.abs(puck.x) > RINK.a + RINK.deep || Math.abs(puck.z) > RINK.b || Math.hypot(puck.vx, puck.vz) > PUCK.most * 2 || m.crafts.some(({ t }) => Math.abs(t.x) > RINK.a || Math.abs(t.z) > RINK.b)) wrong.push([i, k, puck, kinds(m)]); } if (m.winner === (swap ? 1 : 0)) won++; if (m.winner === null) wrong.push('endless'); secs += m.clock / 60; } return { won, n, secs: Math.round(secs / n) }; };
    const top = duel(LEVELS.good, LEVELS.easy, 16), mid = duel(LEVELS.fair, LEVELS.easy, 16), best = duel(LEVELS.good, LEVELS.fair, 24); check('the bot plays whole matches, and the better one wins most of them', top.won >= 14 && mid.won >= 12 && best.won >= 14, { top, mid, best }); check('nobody and nothing ever leaves the rink', !wrong.length, wrong.slice(0, 2)); check('a match lasts a few minutes at most', [top, mid, best].every(r => r.secs > 30 && r.secs < 240), { top, mid, best });
    const pair = (a, b, n) => { let won = 0, secs = 0; const seen = { steal: [0, 0], cut: [0, 0] }; for (let i = 0; i < n; i++) { const m = newMatch({ side: 2 }), bots = m.crafts.map((c, who) => createBot(who, teamOf(who) === i % 2 ? a : b, random)); let k = 0; while (m.winner === null && k++ < 60 * 900) { advance(m, bots.map(o => o.think(m, 1)), 1); for (const e of m.events) if (seen[e.kind]) seen[e.kind][teamOf(e.who)]++; if (m.crafts.some(({ t }) => !Number.isFinite(t.x) || Math.abs(t.x) > RINK.a || Math.abs(t.z) > RINK.b)) wrong.push([i, k]); } won += m.winner === i % 2; secs += m.clock / 60; if (m.winner === null) wrong.push('endless'); } return { won, secs: Math.round(secs / n), seen }; };
    const two = pair(LEVELS.fair, LEVELS.easy, 8), even = pair(LEVELS.good, LEVELS.good, 6); check('two against two: whole matches, and the better pair wins', two.won >= 7 && !wrong.length && even.secs > 60 && even.secs < 480, { two, even, wrong: wrong.slice(0, 2) }); check('both pairs catch passes and take pucks away', [...even.seen.steal, ...even.seen.cut].every(q => q >= 6), even.seen);
    const t = { ...newMatch().crafts[0].t }; check('the bot answers with a player\'s input, no more', Object.values(helm(t, 100, 100)).every(v => Math.abs(v) <= 1));
}
console.log(failures ? `\n${failures} failed` : '\nall passed'); process.exit(failures ? 1 : 0);
