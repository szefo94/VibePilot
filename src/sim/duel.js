/**
 * The rules of a hardmode boss fight as numbers: the blows he announces, the poise he can be robbed of, and when he is open.
 * The same for the Toybox and the islands; what is drawn and heard is in combat/duel.js, who strikes how in toybox/duels.js and entities/bossDuels.js.
 *
 *   A round    he rests, strikes a combo out of his script, and is out of breath after it: that is the time to hurt him.
 *   A blow     'warn': it follows the player · 'lock': it has flashed and stands still, and only now a dodge counts · then it strikes
 *   Poise      quick shots crack it, a heavy one (missile, bomb, mortar …) breaks along the cracks and empties them. Neither does much
 *              alone. At nothing left he staggers. A heavy hit on good cracks while a blow is locked staggers him at once: a parry
 *
 *   createPoise()                  → { left 0 … 1, cracks 0 … 1, quick(at), heavy(locked), dodged(), struck(), step(dt) }: quick and heavy → did he stagger?
 *   script('L L~ | W', rest)       a phase's combos, in order: what is between two | is one combo
 *   factor(state)                  what a hit does to him: 'hold' | 'winded' | 'stagger'
 *   reach(v, frames)               how far aside somebody at that speed gets in that time, turning into it
 *   lockFor(v), needs(r)           frames a lance stands locked for a player of that speed; how far aside is out of it
 *   lanceHits, bandHits, ballHits  is p in it?
 *   featAt(phase, nth)             which of his two feats of the place (combat/feats.js) is the nth of this phase: 0 or 1
 * Times in frames at 60 fps, angles in radians, distances in world units.
 */
export const DUEL = Object.freeze({
    first: 150, rest: [140, 115, 90], gap: 20, winded: 130, stagger: 260,
    hold: 0.5, open: 1.5, down: 2.2,               // × damage: on his guard, out of breath, staggered
    tempo: { rest: 1, blow: 0.7, feat: 0.35, winded: 0.4, stagger: 0.06 }, // how fast he goes on with everything else
    parry: 0.55,                                   // cracks a parry needs
    body: 5,                                       // the player, as a ball
});
export const POISE = Object.freeze({ fill: 150, pause: 66, single: 0.22, worn: 0.05, heavy: 0.1, along: 0.42, dodge: 0.07, struck: 0.15, calm: 420, back: 1 / 1500, heals: 240, fades: 1 / 400 });

/** The feats of the place (combat/feats.js): how long each takes, how large and how hard it is. */
export const FEATS = Object.freeze({
    after: 2, again: 60, winded: 190,              // combos between two of them; frames between two hits of the same fire; how long he is out of breath after one that took all of him
    cover: { warn: [230, 480], slack: 110, damage: 46, spots: 3 },
    sweep: { warn: 90, turn: 520, turns: 1.4, r: 8, follow: 0.22, damage: 28 },
    pull: { warn: 80, long: 420, force: 0.5, reach: 900, r: 62, damage: 34 },
    floor: { warn: 150, long: 420, every: 45, damage: 9 },
    wires: { warn: 110, long: 960, r: 6, apart: 46, damage: 22 },
    jets: { warn: 78, long: 48, every: 165, volleys: 5, r: 36, damage: 24 },
    feed: { long: [1500, 3000], slack: 700, leaves: 0.25, heals: 0.06, r: 38 },
    helpers: { n: 4, every: 55, hp: 40, speed: 0.42, heals: 0.04, shakes: 0.42 },
    lure: { tries: 4, long: 1500, r: 44 },
});
/** His first feat is learnt in the first phase, the second in the next one; after that they take turns. */
export const featAt = (phase, nth) => (phase === 0 ? 0 : (nth + 1) % 2);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createPoise() {
    let t = 0, lastQuick = -Infinity, lastHeavy = -Infinity;
    const me = {
        left: 1, cracks: 0,
        /** By the time under fire, not by the round: a cannon that fires once a second cracks him as fast as a machine gun. */
        quick() {
            const gap = t - lastQuick; lastQuick = t;
            const more = gap > POISE.pause * 1.4 ? POISE.single : Math.min(gap, POISE.pause) / POISE.fill;
            me.cracks = Math.min(1, me.cracks + more);
            return me.lose(more * POISE.worn);
        },
        heavy(locked = false) {
            if (locked && me.cracks >= DUEL.parry) { me.left = 0; me.cracks = 0; return true; }
            const n = POISE.heavy * (t - lastHeavy < 40 ? 0.3 : 1) + POISE.along * me.cracks; // (a salvo is one blow)
            lastHeavy = t; me.cracks = 0;
            return me.lose(n);
        },
        dodged: (share = 1) => me.lose(POISE.dodge * share),
        struck() { me.left = Math.min(1, me.left + POISE.struck); me.cracks *= 0.5; },
        lose(n) { me.left = Math.max(0, me.left - n); return me.left < 1e-9; },
        whole() { me.left = 1; me.cracks = 0; },
        step(dt) {
            t += dt;
            if (t - lastQuick > POISE.heals) me.cracks = Math.max(0, me.cracks - POISE.fades * dt);
            if (t - Math.max(lastQuick, lastHeavy) > POISE.calm) me.left = Math.min(1, me.left + POISE.back * dt);
        },
    };
    return me;
}

/** L lance · F fan of three · M marks, one after the other · W wave · N nova; ~ after it: he waits a little longer before he strikes. */
export const BLOWS = Object.freeze({ L: 'lance', F: 'fan', M: 'marks', W: 'wave', N: 'nova' });
export const script = text => text.split('|').map(combo => combo.trim().split(/\s+/).map(w => {
    if (!BLOWS[w[0]] || !/^.~?$/.test(w)) throw new Error(`no such blow: ${w}`);
    return { kind: BLOWS[w[0]], late: w.endsWith('~') };
}));

export const factor = state => ({ winded: DUEL.open, stagger: DUEL.down }[state] ?? DUEL.hold);

export const reach = (v, frames) => 0.5 * v * Math.min(1, 0.022 * frames) * frames;
export const lockFor = v => clamp(46 / Math.max(0.1, v), 54, 100);
export const needs = r => r + DUEL.body;

/** The line from a along the unit vector d, `len` long. */
export function lanceHits(a, d, len, r, p) {
    const x = p.x - a.x, y = p.y - a.y, z = p.z - a.z, k = clamp(x * d.x + y * d.y + z * d.z, 0, len);
    return Math.hypot(x - d.x * k, y - d.y * k, z - d.z * k) < needs(r);
}
export const ballHits = (c, r, p) => Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) < needs(r);
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** The ring that has run out from c between `from` and `to`: `h` high and low, open for `half` on either side of the direction `gap` (null: closed). */
export function bandHits(c, from, to, h, gap, half, p) {
    const d = Math.hypot(p.x - c.x, p.z - c.z);
    if (d < from - DUEL.body || d > to + DUEL.body || Math.abs(p.y - c.y) > h + DUEL.body) return false;
    return gap === null || Math.abs(wrap(Math.atan2(p.x - c.x, p.z - c.z) - gap)) > half;
}
