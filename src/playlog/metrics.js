/**
 * How somebody plays, out of a recorded flight (format.js): the same numbers for a person and for the bots. PURE.
 *
 *   metrics(events) → { place, hard, input, who, done, stars, points, seconds,
 *       apm             presses a minute, of keys, buttons, sticks and fingers
 *       keysAtOnce      { mean, p95 } over the time in which anything is held
 *       dodge           { n, hit, moved, early, ms: [...] }: the blows that flashed; those that struck; those answered with a new
 *                       movement, or with one too soon to be an answer (EARLY); and how long each answer took
 *       find            { n, never, turn: [...], ms: [...] }: goals that were not ahead; those never turned to; how long until the turn began, and until they were ahead
 *       dodgeMs, turnMs, findMs   the medians of those, or null
 *       accuracy        hits a round, or null · hurt, hits, hitsPerMin, downs, lost
 *       stages          [{ i, step, seconds, hits, downs, phases: [seconds, …] }] }
 *   pool(list)      several of them as one, by place and mode: what a player's profile is made of
 */
const STEER = new Set(['pitchUp', 'pitchDown', 'rollLeft', 'rollRight', 'yawLeft', 'yawRight', 'throttleUp', 'throttleDown']);
export const EARLY = 0.1;     // seconds: nobody answers a flash that fast, he had guessed
const ANSWER = 1.5;           // … and after this it is no answer any more
const PUSH = 0.4;             // a stick or key asks for something new by this much
const MOUSE = 400;            // pixels a second more than twice what the mouse did before
const AHEAD = 25, TURNED = 10; // degrees off the goal: it is ahead; so much nearer: the turn has begun
const LOOK = 30;              // seconds to find a goal

const round = (v, d = 1) => Math.round(v * d) / d;
export function quantile(list, q) {
    if (!list.length) return null;
    const s = [...list].sort((a, b) => a - b), k = (s.length - 1) * q, i = Math.floor(k);
    return s[i] + (s[Math.min(s.length - 1, i + 1)] - s[i]) * (k - i);
}
const middle = list => { const m = quantile(list, 0.5); return m === null ? null : Math.round(m); };

function hands(events, seconds) {
    const down = new Set(), spans = []; let presses = 0, since = 0;
    const until = t => { if (down.size && t > since) spans.push([down.size, t - since]); since = t; };
    for (const ev of events) {
        if (ev.e !== 'key') continue;
        const id = `${ev.by ?? ''}${ev.a}`;
        until(ev.t);
        if (ev.d) { presses++; down.add(id); } else down.delete(id);
    }
    until(seconds);
    const all = spans.reduce((n, [, s]) => n + s, 0); let left = all * 0.95, p95 = 0;
    for (const [n, s] of spans.sort((a, b) => a[0] - b[0])) { p95 = n; if ((left -= s) <= 0) break; }
    return { apm: seconds > 0 ? round(presses * 60 / seconds) : 0, keysAtOnce: { mean: all ? round(spans.reduce((n, [k, s]) => n + k * s, 0) / all, 100) : 0, p95 } };
}

/** When a new movement begins after `from`, or null. */
function answer(events, samples, from) {
    const key = events.find(ev => ev.e === 'key' && ev.d && ev.t > from && ev.t <= from + ANSWER && STEER.has(ev.a))?.t ?? Infinity;
    let first = samples.findIndex(s => s.t > from), base = null, moved = 0, time = 0, fast = 0, other = Infinity;
    if (first < 0) first = samples.length;
    for (let i = first - 1; i > 0 && samples[i].t > from - 0.5; i--) { moved += Math.hypot(...samples[i].m ?? [0, 0]); time += samples[i].t - samples[i - 1].t; }
    base = samples[first - 1]?.c ?? null;
    const calm = time > 0 ? moved / time : 0;
    for (let i = first; i < samples.length && samples[i].t <= from + ANSWER; i++) {
        const { c, m, t } = samples[i], dt = t - (samples[i - 1]?.t ?? t);
        if (base && c?.some((v, k) => Math.abs(v - base[k]) >= PUSH && Math.abs(v) >= PUSH)) { other = t; break; } // (letting go is no movement)
        fast = m && dt > 0 && Math.hypot(...m) / dt > 2 * calm + MOUSE ? fast + 1 : 0;
        if (fast === 2) { other = samples[i - 1].t; break; } // (one jump alone is a twitch of the hand)
    }
    const t = Math.min(key, other); return t === Infinity ? null : t - from;
}
function dodges(events, samples) {
    const out = { n: 0, hit: 0, moved: 0, early: 0, ms: [] };
    events.forEach((ev, i) => {
        if (ev.e !== 'tell' || ev.st !== 'lock') return;
        out.n++;
        for (let k = i + 1; k < events.length && !(events[k].e === 'tell' && events[k].k === ev.k && events[k].st === 'gone'); k++) if (events[k].e === 'tell' && events[k].k === ev.k && events[k].st === 'hit') { out.hit++; break; }
        const after = answer(events, samples, ev.t); if (after === null) return;
        out.moved++; if (after < EARLY) out.early++; else out.ms.push(Math.round(after * 1000));
    });
    return out;
}

/** Degrees between where it aims and where the goal is. */
function off({ p, f, g }) {
    const x = g[0] - p[0], y = g[1] - p[1], z = g[2] - p[2], len = Math.hypot(x, y, z) * Math.hypot(...f);
    return len < 1e-6 ? 0 : Math.acos(Math.max(-1, Math.min(1, (x * f[0] + y * f[1] + z * f[2]) / len))) * 180 / Math.PI;
}
function finds(events, samples) {
    const out = { n: 0, never: 0, turn: [], ms: [] }, goals = events.filter(ev => ev.e === 'goal' || ev.e === 'down' || ev.e === 'end');
    goals.forEach((goal, i) => {
        if (goal.e !== 'goal') return;
        const end = Math.min(goal.t + LOOK, goals[i + 1]?.t ?? Infinity), seen = samples.filter(s => s.g && s.t >= goal.t && s.t < end);
        if (!seen.length || off(seen[0]) < AHEAD) return;
        out.n++;
        let most = 0, turned = false, found = false;
        for (const s of seen) {
            const a = off(s); most = Math.max(most, a);
            if (!turned && a < most - TURNED) { turned = true; out.turn.push(Math.round((s.t - goal.t) * 1000)); }
            if (a < AHEAD) { found = true; out.ms.push(Math.round((s.t - goal.t) * 1000)); break; }
        }
        if (!found) out.never++;
    });
    return out;
}

function stages(events, seconds) {
    const byI = new Map(); let now = null, phase = 0, since = 0;
    const until = t => { if (now) { now.seconds += t - since; now.phases[phase] = (now.phases[phase] ?? 0) + t - since; } since = t; };
    for (const ev of events) {
        if (ev.e === 'stage') {
            until(ev.t); phase = ev.phase ?? 0;
            if (ev.rest) { now = null; continue; }
            if (!byI.has(ev.i)) byI.set(ev.i, { i: ev.i, step: ev.step ?? '', seconds: 0, hits: 0, downs: 0, phases: [] });
            now = byI.get(ev.i);
        } else if (now && ev.e === 'hurt') now.hits++; else if (now && ev.e === 'down') now.downs++;
    }
    until(seconds);
    return [...byI.values()].map(s => ({ ...s, seconds: round(s.seconds, 10), phases: Array.from(s.phases, v => round(v ?? 0, 10)) }));
}

export function metrics(events) {
    const start = events.find(ev => ev.e === 'start') ?? {}, end = events.findLast(ev => ev.e === 'end') ?? {}, samples = events.filter(ev => ev.e === 's'), count = name => events.filter(ev => ev.e === name).length;
    const seconds = events.at(-1)?.t ?? 0, dodge = dodges(events, samples), find = finds(events, samples), hits = count('hurt');
    const fired = samples.reduce((n, s) => n + (s.n?.[0] ?? 0), 0), struck = samples.reduce((n, s) => n + (s.n?.[1] ?? 0), 0);
    return {
        place: start.place ?? '', hard: !!start.hard, input: start.input ?? '', who: start.who ?? '', done: !!end.done, stars: end.stars ?? null, points: end.points ?? null, seconds: round(seconds, 10),
        ...hands(events, seconds), dodge, find, dodgeMs: middle(dodge.ms), turnMs: middle(find.turn), findMs: middle(find.ms),
        accuracy: fired ? round(struck / fired, 1000) : null, hurt: round(events.reduce((n, ev) => n + (ev.e === 'hurt' ? ev.n : 0), 0)), hits, hitsPerMin: seconds > 0 ? round(hits * 60 / seconds, 100) : 0,
        downs: count('down'), lost: count('lost'), stages: stages(events, seconds),
    };
}

/** Metrics of several flights as one line for each place, mode, input and player. */
export function pool(list) {
    const groups = Map.groupBy(list, m => [m.who, m.place, m.hard ? 'hard' : 'normal', m.input].join('|'));
    return [...groups.values()].map(ms => {
        const seconds = ms.reduce((n, m) => n + m.seconds, 0), sum = f => ms.reduce((n, m) => n + f(m), 0), mean = f => (seconds ? sum(m => f(m) * m.seconds) / seconds : 0), shots = ms.filter(m => m.accuracy !== null);
        const dodge = ms.flatMap(m => m.dodge.ms), turn = ms.flatMap(m => m.find.turn), find = ms.flatMap(m => m.find.ms), { who, place, hard, input } = ms[0];
        return {
            who, place, hard, input, flights: ms.length, done: sum(m => +m.done), stars: Math.max(...ms.map(m => m.stars ?? 0)), seconds: round(seconds / ms.length), apm: round(mean(m => m.apm)), keys: round(mean(m => m.keysAtOnce.mean), 10),
            blows: sum(m => m.dodge.n), struck: sum(m => m.dodge.hit), dodgeMs: middle(dodge), dodgeSpread: dodge.length ? [quantile(dodge, 0.25), quantile(dodge, 0.75)].map(v => round(v)) : null,
            turnMs: middle(turn), findMs: middle(find), accuracy: shots.length ? round(shots.reduce((n, m) => n + m.accuracy, 0) / shots.length, 100) : null, hitsPerMin: round(mean(m => m.hitsPerMin), 10), downs: sum(m => m.downs), lost: sum(m => m.lost),
        };
    });
}
