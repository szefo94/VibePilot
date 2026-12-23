/**
 * The co-op wave run's numbers and pure rules, shared by the server (server/sim/waves.mjs composes each wave from them,
 * server.mjs grades the run) and the browser (src/mp/waveHud.js words the announcements from the same tiers).
 * Dependency-free on purpose: src/net/protocol.js imports this module, so it must import nothing back.
 *
 *   COOP                             every tunable of the run, in one place (the balance is turned here and nowhere else)
 *   waveBudget(w, humans, rules)     wave w's strength in easy-units for `humans` present pilots
 *   composeWave(budget, w, waves)    that budget as whole pilots → { hard, medium, easy, total }
 *   objectiveWaves(waves)            the waves that also carry a ground objective
 *   gradeRun(input)                  the run's grade S / A / B / C / D and its points
 *   describeWave(tiers)              a wave's wing in words ('a wing of rookies')
 *   describeObjective(side)          a wave's ground objective in words ('base to the south — destroy it')
 *   spawnSector(n) · SECTORS         the side a wave comes from, and that side's direction on the map
 *
 * The curve (COOP-03, D-22, D-33): the budget is 2 per human + 1 easy-units at wave 1 and grows as
 * (1 + g · (w − 1)) ^ countExponent; the room's difficulty changes g and nothing else (never a separate balance), the wave
 * before the last is preBossFactor lighter (the sawtooth before the boss), and nothing here reads how the humans are doing.
 * Later waves spend more of the budget on stronger pilots at tierCost. The exponent is 1.15, not D-33's proposed 1.5:
 * measured fights follow a square law (power grows with the square of the head count), so 1.5 on the count would make
 * wave 8 about 41 times wave 1; 1.15 makes it about 13.5 times (RESEARCH Pattern 6.3, assumption A2).
 */
import { tr } from '../core/i18n.js';
export const COOP = Object.freeze({
    minWaves: 5, maxWaves: 8, defaultWaves: 6,     // the creator's choice of run length (D-23)
    poolPerHuman: 3, loneWolfPoolBonus: 1,         // the shared respawn pool: lives a human, and one more each in a lone-wolf room
    breatherMs: 20000,                             // between two waves, on the match clock (D-24)
    maxEnemies: 12,                                // alive at once; the rest of a wave waits and comes in as enemies fall
    tierCost: Object.freeze({ easy: 1, medium: 1.6, hard: 2.4 }), // budget units a pilot of each tier costs
    growth: Object.freeze([0.30, 0.38, 0.46]),     // g, by the room's difficulty 0 | 1 | 2
    countExponent: 1.15,
    preBossFactor: 0.8,                            // the wave before the last
    spawnDist: 1500,                               // how far from the wing a wave appears
    reinforceMs: 25000, reinforceCount: 2,         // a living ground objective calls for help: this often, this many
    objectiveReach: 1200, objectiveRadius: 250,    // a ground objective: the base nearest this far from the wing, its units within this of each other
    objectiveMinUnits: 2, objectiveMaxUnits: 6,    // … at least two of them standing (fewer: a plain wing), the nearest six at most
    kitRadius: 25,                                 // a medkit is taken within this
    parMsPerWave: 90000,                           // the tempo bonus runs out at this much a wave
});

/** Wave w's budget in easy-units for `humans` pilots present (none counts as one): the same base for every difficulty. */
export const waveBudget = (w, humans, { difficulty = 0, waves = COOP.defaultWaves } = {}) =>
    (2 * Math.max(1, Math.floor(+humans) || 0) + 1) * Math.pow(1 + (COOP.growth[difficulty] ?? COOP.growth[0]) * (w - 1), COOP.countExponent)
        * (w === waves - 1 ? COOP.preBossFactor : 1);

/**
 * A budget as a wing: the share spent on aces grows from 0 at wave 1 to 35 % by the wave before the last, the share spent
 * on medium pilots from 20 % to 50 %, and what is left buys weak ones. Every count is a whole number (Math.round of the
 * split); a wave is never empty.
 */
export function composeWave(budget, w, waves) {
    const t = (w - 1) / Math.max(1, waves - 2), b = Math.max(0, +budget || 0);
    const hardShare = Math.min(0.35, 0.35 * t), mediumShare = Math.min(0.5, 0.2 + 0.3 * t);
    const hard = Math.round(b * hardShare / COOP.tierCost.hard), medium = Math.round(b * mediumShare / COOP.tierCost.medium);
    let easy = Math.max(w === 1 ? 1 : 0, Math.round(b - hard * COOP.tierCost.hard - medium * COOP.tierCost.medium));
    if (hard + medium + easy === 0) easy = 1;
    return { hard, medium, easy, total: hard + medium + easy };
}

/** The waves of a run that also carry a ground objective: the third and the sixth, never the last. */
export const objectiveWaves = waves => [3, 6].filter(w => w < waves);

const num = v => (Number.isFinite(+v) ? +v : 0);
/**
 * The run's grade (COOP-03, D-27). `cleared` counts the normal waves only (0 … waves − 1); the last wave is `bossCleared`
 * and is worth most. Points: 100 a wave, 200 for the last, up to 100 for tempo (a finished run only: the whole 100 at no
 * time at all, none at parMsPerWave a wave), minus 40 for every pool life used. The grade is the share of the maximum —
 * never above 1, whatever is passed in — at 0.9 / 0.75 / 0.55 / 0.35 (a share exactly on a line takes the higher grade);
 * S also needs a run without a lost life. A retried run (D-26) is capped at B. Points are whole and may be negative; the
 * grade stops at D. An empty input is D with 0 points.
 */
export function gradeRun({ waves, cleared, bossCleared, livesUsed, elapsedMs, retried } = {}) {
    const n = Math.max(0, Math.round(num(waves))), boss = bossCleared === true, lives = Math.max(0, Math.round(num(livesUsed)));
    const done = Math.min(Math.max(0, n - 1), Math.max(0, Math.round(num(cleared))));
    const max = 100 * (n - 1) + 200 + 100, par = COOP.parMsPerWave * n;
    const tempo = boss && par > 0 ? 100 * Math.max(0, Math.min(1, (par - num(elapsedMs)) / par)) : 0;
    const pts = 100 * done + (boss ? 200 : 0) + tempo - 40 * lives;
    const r = max > 0 ? Math.min(1, pts / max) : 0;
    let grade = r >= 0.9 && lives === 0 ? 'S' : r >= 0.75 ? 'A' : r >= 0.55 ? 'B' : r >= 0.35 ? 'C' : 'D';
    if (retried && (grade === 'S' || grade === 'A')) grade = 'B';
    return { grade, points: Math.round(pts) };
}

/** A wave's wing in words (D-32), from its tiers { hard, medium, easy }: named after what there is most of. */
export function describeWave(tiers) {
    const hard = num(tiers?.hard), medium = num(tiers?.medium), easy = num(tiers?.easy);
    if (hard > 0 && hard >= medium + easy) return 'a wing of aces';
    if (medium > 0 && medium >= easy && medium >= hard) return 'a wing of fighters';
    return 'a wing of rookies';
}

/** The four sides a wave can come from, as [x, z] on the map: north is +z (where Blue starts in the team modes), east +x. */
export const SECTORS = Object.freeze({ north: Object.freeze([0, 1]), east: Object.freeze([1, 0]), south: Object.freeze([0, -1]), west: Object.freeze([-1, 0]) });
/** Side n (any whole number, taken modulo 4) by name. */
export const spawnSector = n => ['north', 'east', 'south', 'west'][n & 3];
/** A wave's ground objective in words (D-32), by the side of the wing it lies on: 'base to the south — destroy it'. */
export const describeObjective = side => (Object.hasOwn(SECTORS, side) ? tr`base to the ${side} — destroy it` : 'an enemy base — destroy it');
