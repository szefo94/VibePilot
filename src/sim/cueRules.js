/**
 * The rules of the two games on the table of sim/billiards.js, as pure data and functions (tests/billiards.mjs). Player 0 breaks first unless
 * told otherwise; `turn` is whose shot it is.
 *
 *   newGame('pool' | 'snooker', { first, reds })   → game { kind, table, balls, turn, breaks: the first shot is still to come, hand: where the
 *                        white may be put before the shot (null, 'D' or 'any'), over: the winner or null, … }
 *       pool             groups: [null | 'full' | 'half', …]       eight-ball: 1 to 7 are full, 9 to 15 half, the 8 comes last
 *       snooker          scores: [0, 0], phase: 'red' | 'colour' | 'clear', run: points in this visit. Six reds, as in the six-red game
 *                        (`reds`: up to 15); ids: 2 to 7 are the colours by their value, 11 and on the reds
 *   legal(game)          the ids that may be hit first
 *   judge(game, log)     what the shot was, without changing anything → { foul: null | why, off: the ball it is about, points, to: who gets them,
 *                        keep: the same player goes on, spots: ids that come back, hand, over, group: just won, own, theirs: potted ids }
 *   settle(game, v)      the verdict is carried out: scores, turn, what comes back on the table
 *   left(game)           snooker: the most points still on the table
 *
 * Left out, so that a round is quick to learn (docs/toybox.md says so): in pool nobody calls the pocket; in snooker there is no free ball and
 * no "foul and a miss", the colour that is hit first counts as the one named, and the frame ends when one is too far behind to catch up.
 */
import { ball, createTable, freeAt } from './billiards.js';

export const POOL_TABLE = Object.freeze({ a: 860, b: 430, r: 24, corner: 2.35, middle: 2.45 });
export const SNOOKER_TABLE = Object.freeze({ a: 960, b: 480, r: 19, corner: 2.15, middle: 2.3 });
export const NAMES = Object.freeze({ 1: 'red', 2: 'yellow', 3: 'green', 4: 'brown', 5: 'blue', 6: 'pink', 7: 'black' });
export const HOPELESS = 12; // so many points more than are left on the table: the frame is given up
export const isRed = id => id > 10;
export const valueOf = id => (isRed(id) ? 1 : id);
export const groupOf = id => (id >= 1 && id <= 7 ? 'full' : id >= 9 && id <= 15 ? 'half' : null);

/** The D of the snooker table: where the white is put. */
export const baulk = t => ({ x: -t.a + t.a * 2 * 0.207, r: t.b * 0.33 });
export function spotOf(t, id) {
    const d = baulk(t), black = t.a - t.a * 2 * 0.0907;
    return { 2: [d.x, d.r], 3: [d.x, -d.r], 4: [d.x, 0], 5: [0, 0], 6: [t.a / 2, 0], 7: [black, 0] }[id];
}
const triangle = (x, gap, rows) => Array.from({ length: rows }, (_, i) => Array.from({ length: i + 1 }, (_, k) => [x + i * gap * Math.sqrt(3) / 2, (k - i / 2) * gap])).flat();

export function newGame(kind, { first = 0, reds = 6 } = {}) {
    const table = createTable(kind === 'pool' ? POOL_TABLE : SNOOKER_TABLE), { a, r } = table, gap = 2 * r + 0.25;
    if (kind === 'pool') {
        const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
        return { kind, table, balls: [ball(0, -a / 2, 0), ...triangle(a / 2, gap, 5).map(([x, z], i) => ball(order[i], x, z))], turn: first, breaks: true, hand: null, over: null, groups: [null, null] };
    }
    const rows = [1, 2, 3, 4, 5].find(n => n * (n + 1) / 2 >= reds), d = baulk(table);
    return { kind, table, balls: [ball(0, d.x, d.r * 0.5), ...[2, 3, 4, 5, 6, 7].map(id => ball(id, ...spotOf(table, id))), ...triangle(a / 2 + gap + 1, gap, rows).slice(0, reds).map(([x, z], i) => ball(11 + i, x, z))], turn: first, breaks: true, hand: 'D', over: null, scores: [0, 0], phase: 'red', run: 0 };
}

const up = game => game.balls.filter(o => !o.down && o.id !== 0).map(o => o.id);
export function legal(game) {
    const on = up(game);
    if (game.kind === 'pool') { const g = game.groups[game.turn]; if (!g) return on.filter(id => id !== 8); const own = on.filter(id => groupOf(id) === g); return own.length ? own : [8]; }
    if (game.phase === 'red') return on.filter(isRed);
    const colours = on.filter(id => !isRed(id)); return game.phase === 'colour' ? colours : colours.slice().sort((p, q) => p - q).slice(0, 1);
}
export const left = game => { const on = up(game), reds = on.filter(isRed).length; return on.filter(id => !isRed(id)).reduce((s, id) => s + id, 0) + reds * 8 + (game.phase === 'colour' ? 7 : 0); };

function judgePool(game, log) {
    const { turn } = game, other = 1 - turn, g = game.groups[turn], could = game.could ?? legal(game), white = log.potted.includes(0), rest = log.potted.filter(id => id !== 0 && id !== 8);
    let foul = null, off = null;
    if (white) foul = 'white'; else if (log.first === null) foul = 'nothing'; else if (!could.includes(log.first)) { foul = log.first === 8 ? 'eight' : 'wrong'; off = log.first; } else if (!log.rail && !log.potted.length) foul = 'rail';
    const v = { foul, off, points: 0, to: null, keep: false, spots: [], hand: foul ? 'any' : null, over: null, group: null, own: [], theirs: [], why: null };
    if (log.potted.includes(8)) { if (game.breaks) v.spots.push(8); else { v.over = !foul && could[0] === 8 ? turn : other; v.why = v.over === turn ? 'eight' : could[0] === 8 ? 'eightFoul' : 'eightEarly'; return v; } }
    let mine = g; if (!g && !foul && !game.breaks && rest.length) { mine = groupOf(rest.includes(log.first) ? log.first : rest[0]); v.group = mine; }
    v.own = mine ? rest.filter(id => groupOf(id) === mine) : rest; v.theirs = mine ? rest.filter(id => groupOf(id) !== mine) : [];
    v.keep = !foul && v.own.length > 0; return v;
}
function judgeSnooker(game, log) {
    const { turn, phase } = game, could = game.could ?? legal(game), white = log.potted.includes(0), rest = log.potted.filter(id => id !== 0), worth = phase === 'red' ? 1 : phase === 'clear' ? could[0] : log.first && !isRed(log.first) ? log.first : 0;
    const good = id => (phase === 'red' ? isRed(id) : id === (phase === 'clear' ? could[0] : log.first)); let foul = null, off = null; const cost = [4, worth];
    if (log.first === null) foul = 'nothing'; else if (!could.includes(log.first)) { foul = 'wrong'; off = log.first; cost.push(valueOf(off)); }
    const bad = rest.filter(id => !good(id)); if (!foul && bad.length) { foul = 'potted'; off = bad.reduce((p, q) => (valueOf(q) > valueOf(p) ? q : p)); } cost.push(...bad.map(valueOf)); if (white) foul = 'white';
    const v = { foul, off, points: 0, to: null, keep: false, spots: [], hand: white ? 'D' : null, over: null, group: null, own: foul ? [] : rest, theirs: [], why: null };
    if (foul) { v.points = Math.max(...cost); v.to = 1 - turn; v.spots = rest.filter(id => !isRed(id)); } else if (rest.length) { v.points = rest.reduce((s, id) => s + valueOf(id), 0); v.to = turn; v.keep = true; if (phase === 'colour') v.spots = rest.slice(); }
    const scores = game.scores.slice(); if (v.to !== null) scores[v.to] += v.points;
    // The end: the black is gone, or nobody could make it up any more
    const reds = up(game).filter(isRed).length, stay = up(game).filter(id => !isRed(id)).concat(v.spots), next = v.keep && phase === 'red' ? 'colour' : reds ? 'red' : 'clear', lead = Math.abs(scores[0] - scores[1]), ahead = scores[0] > scores[1] ? 0 : 1;
    const rem = stay.reduce((s, id) => s + id, 0) + reds * 8 + (next === 'colour' ? 7 : 0); v.next = next;
    if (stay.length === 0 || (stay.length === 1 && next === 'clear' && phase === 'clear' && could[0] === 7 && foul)) { if (lead) { v.over = ahead; v.why = 'points'; } else { v.spots = [7]; v.again = true; v.keep = false; v.hand = 'D'; } } else if (lead > rem + (rem === 7 ? 0 : HOPELESS)) { v.over = ahead; v.why = 'far'; }
    return v;
}
/** `game.could`: what was legal before the balls ran, kept by begin(), since a potted ball is gone from the table by the time it is judged. */
export const begin = game => { game.could = legal(game); };
export const judge = (game, log) => (game.kind === 'pool' ? judgePool : judgeSnooker)(game, log);

function putBack(game, id) {
    const { table, balls } = game, o = balls.find(q => q.id === id), tries = [];
    if (game.kind === 'pool') tries.push([table.a / 2, 0]); else tries.push(spotOf(table, id), ...[7, 6, 5, 4, 3, 2].map(k => spotOf(table, k)));
    const [x, z] = tries[0]; for (let d = 2; d < table.a * 2; d += 4) tries.push([x + d, z], [x - d, z]);
    const at = tries.find(([p, q]) => freeAt(table, balls, p, q, o)) ?? [x, z]; Object.assign(o, { x: at[0], z: at[1], vx: 0, vz: 0, wx: 0, wz: 0, down: false, pocket: null });
}
export function settle(game, v) {
    const { turn } = game; if (v.to !== null) game.scores[v.to] += v.points;
    if (v.group) { game.groups[turn] = v.group; game.groups[1 - turn] = v.group === 'full' ? 'half' : 'full'; }
    for (const id of v.spots.slice().sort((p, q) => q - p)) putBack(game, id);
    if (game.kind === 'snooker') { game.phase = v.next; game.run = v.keep ? game.run + v.points : 0; }
    game.breaks = false; game.hand = v.hand; game.over = v.over; game.could = null; if (!v.keep) game.turn = 1 - turn;
    const white = game.balls[0]; if (white.down || v.hand) { white.down = false; white.vx = white.vz = white.wx = white.wz = 0; Object.assign(white, handSpot(game)); }
    return game;
}
/** Where the white is offered first when it may be put down. */
export function handSpot(game) { const { table, balls } = game, d = baulk(table), white = balls[0]; for (let k = 0; k < 400; k++) { const x = game.hand === 'D' ? d.x - (k % 7) * d.r / 9 : -table.a / 2 - (k % 9) * 20, z = ((k * 0.618) % 1 - 0.5) * (k ? 1 : 0) * d.r * 1.2; if (mayPut(game, x, z, white)) return { x, z }; } return { x: d.x, z: 0 }; }
export function mayPut(game, x, z) { const { table, balls } = game, d = baulk(table); return freeAt(table, balls, x, z, balls[0]) && (game.hand !== 'D' || (x <= d.x + 0.01 && Math.hypot(x - d.x, z) <= d.r + 0.01)); }
