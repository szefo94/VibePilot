/**
 * What a flight of a Toybox mission is made of: a map lists more than one flight loads, and the rest is drawn.
 *
 * An entry of a map's `stages` is one of
 *   { kind, … }             a stage that is always there
 *   { from: [a, b, …] }     alternatives: one of them. All leave the place in the state the next stage needs; the first is
 *                           the classic one
 *   { extra: [a, b, …] }    a pool of additional tasks: `n` of them (default 1), in the order listed
 * Every stage that is not in all flights has an `id`, unique in the map, and a `step`: its title in the menu, on the HUD and
 * in the results. The others take theirs from the place's `steps` (catalog.js), which name the classic flight in order.
 * `needs: id` keeps a stage out of the draw unless that one has been drawn before it (a boss whom only one task wakes).
 *
 *   drawStages(map, steps, { want, last, random })   → the flight: stages with `id`, `step` and `points`, 100 in all
 *       want    'classic': the first of every alternative and nothing extra; or a list of ids: those wherever they can be
 *               had and else the classic ones; null: by lot
 *       last    the ids of the flight before: they are drawn a third as often, so that something is new every time
 *   capsOf(list, caps)      → { soft, last }: score.js SOFT_CAP and LAST_CALL, or the `caps` of a longer map, later by the target times of what is extra
 *   everyStage(map)         every stage there is, for tests and tools
 *
 * `hard`: hardmode. A boss who has no duel (duels.js) is not drawn by lot where there is another, and a fight gets more time (HARD_TIME).
 *
 * `points` are weights: 100 is shared out among what was drawn. Pure data, no game state: tests/toybox.mjs.
 */
import { DUELS } from './duels.js';
import { LAST_CALL, SOFT_CAP } from './score.js';

const AGAIN = 1 / 3, HARD_TIME = 1.6, foe = o => o.boss ?? o.captain;
const optionsOf = entry => entry.from ?? entry.extra ?? [entry];
export const everyStage = map => map.stages.flatMap(optionsOf);

function pick(options, last, random) {
    const weights = options.map(o => (last.includes(o.id) ? AGAIN : 1));
    let r = random() * weights.reduce((a, b) => a + b, 0);
    return options.find((o, i) => (r -= weights[i]) < 0) ?? options.at(-1);
}

export function drawStages(map, steps, { want = null, last = [], random = Math.random, hard = false } = {}) {
    const named = Array.isArray(want) ? want : [], list = [];
    let step = 0;
    for (const entry of map.stages) {
        const title = entry.extra ? null : steps[step++], all = optionsOf(entry).filter(o => !o.needs || list.some(s => s.id === o.needs)), duels = hard && !want ? all.filter(o => !foe(o) || DUELS[foe(o).kind]) : [], options = duels.length ? duels : all, n = entry.extra ? entry.n ?? 1 : 1, taken = [];
        const wanted = options.filter(o => named.includes(o.id));
        if (want) taken.push(...(wanted.length || entry.extra ? wanted : options).slice(0, entry.extra ? wanted.length : 1));
        else while (taken.length < n && taken.length < options.length) taken.push(pick(options.filter(o => !taken.includes(o)), last, random));
        for (const o of options) if (taken.includes(o)) list.push({ ...o, step: o.step ?? title, extra: !!entry.extra, ...(hard && foe(o) && { target: Math.round(o.target * HARD_TIME), more: Math.round(o.target * (HARD_TIME - 1)) }) });
    }
    // 100 points among them, whole ones; what rounding leaves goes to the last, the boss
    const total = list.reduce((sum, s) => sum + s.points, 0);
    let left = 100;
    list.forEach((s, i) => { s.points = i === list.length - 1 ? left : Math.round(s.points / total * 100); left -= s.points; });
    return list;
}

export function capsOf(list, { soft, last } = { soft: SOFT_CAP, last: LAST_CALL }) {
    const more = list.reduce((sum, s) => sum + (s.extra ? s.target : s.more ?? 0), 0);
    return { soft: soft + more, last: last + more };
}
