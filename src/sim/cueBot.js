/**
 * The opponent's head for the games of cueRules.js: pure numbers (tests/billiards.mjs).
 *
 *   think(game, level, random)   a generator: it plays the likely shots through in its mind, one at each yield, so that the game can spread the
 *                                work over its frames → { angle, speed, spin, put: where the white goes first or null, aim: the ball it means or null,
 *                                pocket, sure: 0 … 1 }, already with the slip of its hand in it
 *   best(game)                   the same shot without the slip, all at once: the advice the player can ask for
 *   pots(game, x, z)             the straight ways to pot something legal with the white at (x, z), the easiest first
 *
 *   level                        { hand: how far it misses, in radians (one sigma), pace: the same for the strength, as a share,
 *                                looks: how many shots it thinks through, tidy: does it mind where the white stops? }
 */
import { ROLL, SPIN, STRONGEST, WEAKEST, newLog, run, sightLine, strike } from './billiards.js';
import { begin, handSpot, isRed, judge, legal, mayPut, valueOf } from './cueRules.js';

export const LEVELS = Object.freeze({
    easy: { hand: 0.03, pace: 0.16, looks: 6, tidy: false },
    fair: { hand: 0.016, pace: 0.1, looks: 9, tidy: false },
    good: { hand: 0.007, pace: 0.05, looks: 14, tidy: true },
});
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Is the way of a ball from here to there free? `but`: ids that do not count. */
function open(game, x0, z0, x1, z1, but) {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, wide = 2 * game.table.r;
    return game.balls.every(o => { if (o.down || but.includes(o.id)) return true; const px = o.x - x0, pz = o.z - z0, s = px * ux + pz * uz; return s < -wide || s > l + wide || Math.abs(px * uz - pz * ux) >= wide - 0.4 || (s < 0 ? Math.hypot(px, pz) : s > l ? Math.hypot(o.x - x1, o.z - z1) : 0) > wide; });
}
export function pots(game, x, z, ids = legal(game)) {
    const { table, balls } = game, { r } = table, out = [];
    for (const id of ids) {
        const o = balls.find(b => b.id === id); if (!o || o.down) continue;
        for (const p of table.pockets) {
            const [mx, mz] = p.mouth, dx = mx - o.x, dz = mz - o.z, d2 = Math.hypot(dx, dz) || 1, gx = o.x - dx / d2 * 2 * r, gz = o.z - dz / d2 * 2 * r, d1 = Math.hypot(gx - x, gz - z);
            const ax = p.x - mx, az = p.z - mz, slant = (dx * ax + dz * az) / d2 / Math.hypot(ax, az); if (slant < (p.x ? 0.35 : 0.6)) continue; // into the middle pockets only from in front
            const full = d1 < 1 ? 1 : ((gx - x) * dx + (gz - z) * dz) / d1 / d2; if (full < 0.26 || Math.abs(gx) > table.a - r || Math.abs(gz) > table.b - r) continue;
            if (!open(game, x, z, gx, gz, [0, id]) || !open(game, o.x, o.z, mx, mz, [0, id])) continue;
            const room = (p.wide - 1) * r * (p.x ? 1 : slant) / (d2 + r), ease = room / (0.35 + d1 / (2 * r) / full); // how large the slip may be, in radians
            const start = 1.4 * Math.sqrt(9 + 2 * ROLL * d2) / full / 0.975, speed = Math.sqrt(start * start + 2 * ROLL * d1) * 1.04;
            out.push({ id, pocket: p, angle: Math.atan2(gx - x, gz - z), ease, speed: Math.max(WEAKEST, Math.min(STRONGEST, speed)), full });
        }
    }
    return out.sort((p, q) => q.ease - p.ease);
}
const copy = game => ({ ...game, balls: game.balls.map(o => ({ ...o })) });
/** One shot in the mind: what it is worth to the one who plays it. */
function worth(game, shot, tidy) {
    const g = copy(game), log = newLog(); if (shot.put) Object.assign(g.balls[0], shot.put);
    strike(g.balls[0], shot.angle, shot.speed, shot.spin); run(g.table, g.balls, log, 1500); const v = judge(g, log), me = game.turn;
    if (v.over !== null) return v.over === me ? 1000 : -1000;
    let s = v.foul ? -40 - v.points * 4 : 0; if (v.keep) s += 40 + (g.kind === 'snooker' ? v.points * 5 : v.own.length * 6); s -= v.theirs.length * 8;
    if (tidy && !v.foul) { // where does it leave the white, and for whom?
        const w = g.balls[0], next = v.keep ? (g.kind === 'snooker' && v.next === 'colour' ? [2, 3, 4, 5, 6, 7] : undefined) : undefined; g.turn = v.keep ? me : 1 - me; if (v.group) g.groups = me ? [v.group === 'full' ? 'half' : 'full', v.group] : [v.group, v.group === 'full' ? 'half' : 'full']; if (g.kind === 'snooker') g.phase = v.next;
        const easy = Math.min(1, (pots(g, w.x, w.z, next)[0]?.ease ?? 0) / 0.03); s += (v.keep ? 26 : -26) * easy;
    }
    return s;
}
const sure = p => Math.min(1, p.ease / 0.05);

export function* think(game, level = LEVELS.fair, random = Math.random) {
    begin(game); const white = game.balls[0], ids = legal(game); let put = null, x = white.x, z = white.z;
    if (game.hand) { // the white in hand: where is something easy to be had?
        let top = -1; const { table } = game, tries = [];
        if (game.hand === 'any') for (const o of game.balls) { if (!ids.includes(o.id) || o.down) continue; for (const p of table.pockets) { const dx = o.x - p.mouth[0], dz = o.z - p.mouth[1], l = Math.hypot(dx, dz) || 1; for (const k of [7, 11]) tries.push([o.x + dx / l * k * table.r, o.z + dz / l * k * table.r]); } }
        for (let i = 0; i < 24; i++) { const h = handSpot(game), r = 0.33 * table.b; tries.push(i ? [h.x - (i % 5) * r / 5, ((i * 0.618) % 1 - 0.5) * 1.8 * r] : [h.x, h.z]); }
        for (const [px, pz] of tries) { if (!mayPut(game, px, pz)) continue; const e = pots(game, px, pz, ids)[0]?.ease ?? 0; if (e > top) { top = e; put = { x: px, z: pz }; } }
        if (put) ({ x, z } = put); yield;
    }
    const seen = put ? { ...game, balls: game.balls.map(o => (o.id === 0 ? { ...o, x, z } : o)) } : game, list = [], { looks, tidy } = level;
    if (game.breaks) list.push(...(game.kind === 'pool' ? [0, 0.012, -0.012] : [0.055, -0.055, 0.075]).map(d => ({ angle: Math.atan2((game.kind === 'pool' ? game.table.a / 2 : game.balls.find(o => isRed(o.id)).x) - x, -z) + d, speed: game.kind === 'pool' ? STRONGEST * 0.94 : 13, spin: SPIN.plain, id: null, was: 0.1 })), ...seen.balls.filter(o => o.base).map(o => ({ o, angle: Math.atan2(o.x - x, o.z - z) })).filter(({ o, angle }) => sightLine(seen.table, seen.balls, x, z, angle).hit === o && ids.includes(o.id)).slice(0, 3).map(({ angle }) => ({ angle, speed: 15, spin: SPIN.plain, id: null, was: 0.05 }))); // (the pile may still stand after a miss from anywhere)
    else {
        const good = pots(seen, x, z, ids).map(p => ({ ...p, rank: p.ease * (game.kind === 'snooker' && game.phase === 'colour' ? 1 + valueOf(p.id) * 0.12 : 1) })).sort((p, q) => q.rank - p.rank);
        for (const p of good.slice(0, Math.max(2, Math.ceil(looks / 3)))) for (const [k, spin] of [[1, SPIN.plain], [1.25, SPIN.draw], [1.15, SPIN.follow]].slice(0, tidy ? 3 : 1)) list.push({ angle: p.angle, speed: Math.min(STRONGEST, p.speed * k), spin, id: p.id, pocket: p.pocket, was: sure(p) });
        if ((good[0]?.ease ?? 0) < 0.012) { // nothing to pot: at least touch what must be touched, straight or off a cushion
            for (const id of ids) { const o = game.balls.find(b => b.id === id), a = Math.atan2(o.x - x, o.z - z), d = Math.hypot(o.x - x, o.z - z); for (const off of [0, 1.2, -1.2]) { const q = a + off * seen.table.r / d; if (sightLine(seen.table, seen.balls, x, z, q).hit?.id === id) list.push({ angle: q, speed: Math.sqrt(120 + 2 * ROLL * (d + 500)), spin: SPIN.plain, id, was: 0.05 }); } }
            if (!list.length) for (let i = 0; i < 90; i++) list.push({ angle: i / 90 * Math.PI * 2, speed: i % 2 ? 13 : 19, spin: SPIN.plain, id: null, was: 0.02 });
        }
    }
    let top = -Infinity, pick = null, n = 0; const most = list.length === 90 ? 90 : looks * 2;
    for (const s of list) { if (n++ >= most) break; const w = worth(seen, s, tidy) * (s.was > 0.3 ? 1 : 0.5 + s.was) + s.was * 30; if (w > top) { top = w; pick = s; } yield; }
    const slip = () => { let s = 0; for (let i = 0; i < 6; i++) s += random() - 0.5; return s * Math.SQRT2; }; // (as good as a bell curve)
    return { angle: wrap(pick.angle + slip() * level.hand * (game.breaks ? 0.4 : 1)), speed: Math.max(WEAKEST, Math.min(STRONGEST, pick.speed * (1 + slip() * level.pace))), spin: pick.spin, put, aim: pick.id, pocket: pick.pocket ?? null, sure: pick.was };
}
const STEADY = Object.freeze({ hand: 0, pace: 0, looks: 8, tidy: false });
export function best(game, level = STEADY) { const t = think(game, level); let s; do s = t.next(); while (!s.done); return s.value; }
