/**
 * How a Toybox mission is scored: time to finish each stage against its target time, loosely.
 *
 * Every task is worth `points` (100 over the mission). Done within its `target` seconds it pays in full; after that it
 * pays less, down to SLOWEST of it at twice the target and beyond — a task done late still counts. A crash costs a few
 * points, so does a stage that was lost and had to be begun again (LOSS), a hidden toy adds a few, so a perfect flight is not needed for three stars and a detour can save one.
 *
 *   stars      1  mission finished, however long it took
 *              2  STARS.two points      3  STARS.three points
 *   quick      with a quicker plane (arcade flight) a second counts for more against the target: quick[i] is what is to be
 *              added to times[i] for that, quickRate how much of it each further second adds. The caps go by the clock
 *   soft cap   past SOFT_CAP seconds at most two stars, past LAST_CALL one: the mission goes on, it never fails. A flight with
 *              tasks added to it has its own `caps`, later by their targets (draw.js capsOf)
 *
 * Pure numbers, no game state: tests/toybox.mjs.
 */
export const STARS = Object.freeze({ two: 60, three: 85 });
export const SLOWEST = 0.3, CRASH = 4, TOY = 4, LOSS = 6;
export const SOFT_CAP = 300, LAST_CALL = 420;

/** The share of a task's points that `seconds` earns against `target`: 1 … SLOWEST. */
export const pace = (seconds, target) => Math.max(SLOWEST, Math.min(1, 1 - (1 - SLOWEST) * (seconds - target) / target));

const CAPS = Object.freeze({ soft: SOFT_CAP, last: LAST_CALL });
export function starsFor(points, seconds, caps = CAPS) {
    const cap = seconds > caps.last ? 1 : seconds > caps.soft ? 2 : 3;
    return Math.min(cap, points >= STARS.three ? 3 : points >= STARS.two ? 2 : 1);
}

/**
 * @param {{ points: number, target: number }[]} tasks
 * @param {number[]} times  seconds spent on each task so far; a task not begun counts as done on target, so in mid-flight
 *                          this is the best result still possible
 */
export function score(tasks, times, { crashes = 0, losses = 0, toys = 0, quick = [], caps = CAPS } = {}) {
    const parts = tasks.map((t, i) => t.points * pace((times[i] ?? 0) + (quick[i] ?? 0), t.target));
    const points = Math.max(0, Math.min(100, Math.round(parts.reduce((a, b) => a + b, 0) - crashes * CRASH - losses * LOSS + toys * TOY)));
    const seconds = times.reduce((a, b) => a + b, 0);
    return { points, parts: parts.map(Math.round), seconds, stars: starsFor(points, seconds, caps) };
}

/**
 * Seconds until the next star is lost if stage `i` goes on that long and all goes well after it (the stages to come on
 * target, no more crashes, no more toys), or null when there is none to lose: finishing earns the last one.
 */
export function starLostIn(tasks, times, i, extra) {
    const { quick = [], quickRate = 0 } = extra ?? {}, plus = (list, more) => tasks.map((_, k) => (list[k] ?? 0) + (k === i ? more : 0));
    const at = more => score(tasks, plus(times, more), { ...extra, quick: plus(quick, more * quickRate) }).stars, now = at(0);
    if (now === 1) return null;
    let low = 0, high = (extra?.caps ?? CAPS).last + 1; // past the last call there is one star left at most
    while (high - low > 0.2) { const mid = (low + high) / 2; if (at(mid) < now) high = mid; else low = mid; }
    return high;
}
