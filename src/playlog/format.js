/**
 * A recorded flight as text: JSON lines, one event each (record.js writes them, metrics.js reads them, the bots of tests/ write the
 * same). PURE: no DOM, no three.js, because Node and the local server (scripts/playlog.mjs) load it too.
 *
 *   Every event has `e`, its name, and `t`, the seconds simulated since the flight began: a pause counts nothing.
 *   start  { v, id, at, place, draw, seed, hard, story, craft, input, screen, build, who, settings }     input: 'kbm' | 'pad' | 'touch'
 *   stage  { i, step, phase, rest }   a stage began, a phase of its boss, or (rest) the breather between two
 *   goal   { p, on: [x, y], seen }    the pointer moved on to something else; `on`: where that is on the screen, −1 … 1; seen: is it on it?
 *   key    { a, d, by }               pressed (d 1) or let go (0). a: an action of controls/schema.js; 'b3', 's0+' a pad's button, stick; 'touch1'.  by: k m p t
 *   s      { p, f, v, hp, g, c, m, n, held }   a sample, ten a second, and every step for a while after a blow has locked:
 *             p place · f where it aims · v speed · g the goal or null · c [pitch, roll, yaw, throttle] asked for, −1 … 1
 *             m pixels the mouse moved, n [rounds fired, hits] since the last sample
 *   tell   { k, st }                  a boss in hardmode (combat/duel.js): k 'lance' … 'nova' | 'feat:<kind>'; st 'warn' | 'lock' (it flashed) | 'hit' | 'gone'
 *   hurt   { n } · down · lost        health lost, the plane, the stage
 *   end    { done, stars, points, times, crashes, losses, toys, score }
 */
export const VERSION = 1;
export const ID = /^[a-z0-9]{8,24}$/;
const LINE_MAX = 2000;

/** One line back as an event, or null: rubbish, or cut off when the page was closed. */
export function eventOf(line) {
    if (!line || line.length > LINE_MAX) return null;
    try { const ev = JSON.parse(line); return ev && typeof ev.e === 'string' && Number.isFinite(ev.t) ? ev : null; } catch { return null; }
}
/** The lines of `text` that are events, written anew: what a stranger sends is never kept as it came. */
export const cleanText = text => text.split('\n').map(eventOf).filter(Boolean).map(ev => `${JSON.stringify(ev)}\n`).join('');

/** The flights in a file: it may hold several, each from its `start` on. @returns {object[][]} events in order of time */
export function flightsIn(text) {
    const flights = [];
    for (const line of text.split('\n')) {
        const ev = eventOf(line); if (!ev) continue;
        if (ev.e === 'start') flights.push([]);
        flights.at(-1)?.push(ev);
    }
    return flights.map(list => list.sort((a, b) => a.t - b.t)); // (the last piece, sent as the page closes, can overtake the one before)
}
