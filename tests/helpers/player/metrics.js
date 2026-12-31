/**
 * What a log of a flight says about whoever flew it. The log is a list of events, `t` in seconds of the simulation:
 *   start { place, hard, who } · stage { i, step, phase } · goal { id, seen } · key { a, d: 1 | 0 } · s { p, f, v, hp, g } ten times a second, and every step for 1.5 s after a lock ·
 *   tell { k, st: 'warn' | 'lock' | 'gone' } · hurt { n } · down · end { done, stars, points, times, crashes, losses }
 * The same for a bot and for a real player, so that the one can be set by the other.
 */
const middle = list => { if (!list.length) return null; const s = [...list].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
const unit = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };

export function metrics(log) {
    const last = log.at(-1)?.t ?? 0, first = log[0]?.t ?? 0, minutes = Math.max(1e-6, (last - first) / 60), s = log.filter(e => e.e === 's'), of = e => log.filter(x => x.e === e);
    const held = new Set(), counts = []; let presses = 0;
    for (const e of log) { if (e.e === 'key') { if (e.d) { held.add(e.a); presses++; } else held.delete(e.a); } else if (e.e === 's') counts.push(held.size); }
    // From a new goal to a nose that points at it, where it did not already
    const find = [];
    for (const g of of('goal')) {
        const after = s.filter(x => x.t >= g.t && x.g), end = of('goal').find(x => x.t > g.t)?.t ?? Infinity, off = x => angle(x.f, unit(x.g.map((v, i) => v - x.p[i])));
        if (!after.length || off(after[0]) < 0.6) continue;
        const hit = after.find(x => x.t < end && off(x) < 0.44); if (hit) find.push(hit.t - g.t);
    }
    // From the flash to a clear change in how the nose turns
    const dodge = [];
    for (const b of of('tell').filter(x => x.st === 'lock')) {
        const i = s.findIndex(x => x.t >= b.t), back = s.findIndex(x => x.t >= b.t - 0.2); if (i < 2 || back === i) continue;
        const turn = (x, y) => [0, 1, 2].map(c => (y.f[c] - x.f[c]) / Math.max(0.01, y.t - x.t)), before = turn(s[back], s[i]);
        for (let k = i + 1, j = i; k < s.length && s[k].t < b.t + 1.5; k++) { while (s[k].t - s[j + 1].t > 0.06) j++; if (s[k].t - s[j].t > 0.04 && Math.hypot(...turn(s[j], s[k]).map((v, c) => v - before[c])) > 0.9) { dodge.push(s[k].t - b.t); break; } }
    }
    const hurt = of('hurt');
    return { seconds: +(last - first).toFixed(1), apm: Math.round(presses / minutes), keysAtOnce: +(counts.reduce((a, b) => a + b, 0) / (counts.length || 1)).toFixed(2), findMs: find.length ? Math.round(middle(find) * 1000) : null, dodgeMs: dodge.length ? Math.round(middle(dodge) * 1000) : null,
        hurtPerMin: +(hurt.reduce((n, e) => n + e.n, 0) / minutes).toFixed(1), hits: hurt.length, downs: of('down').length };
}
