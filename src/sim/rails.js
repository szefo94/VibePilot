/**
 * A model railway as numbers: tracks, points and the trains on them. No three.js, no sound: tests run it in node.
 *
 *   line, arc, bend            lists of [x, z] for the pieces a track is made of; `join` strings them together
 *   curve(points, height)      → { length, at(s, out) }: out gets x, y, z and `h`, the heading (atan2(dx, dz)) of whoever runs from its start to its end
 *
 *   createNet({ tracks, points })
 *     tracks: { id: curve }    each has two ends, 0 (its start) and 1. An end that belongs to nothing is a buffer stop
 *     points: { id: { stem: [track, end], legs: [[track, end], [track, end]] } }
 *                              who comes from the stem goes where the points are set; who comes from a leg goes out by the stem,
 *                              and pushes the blades over as he does
 *     → { tracks, points: { id: { id, stem, legs, set: 0 | 1, locked } }, link(a, b): two ends joined for good, next(track, dir) }
 *
 *   createTrain(net, { track, s, dir, length })   something that long whose nose is `s` along the track, looking along it (dir 1) or against it (-1)
 *     → { length, move(d) → how far it came: less at a buffer, spot(back, out): the place so far behind its nose, with the heading it looks in,
 *         under(points) is it standing on them?, spans() → [[track, from, to]] what it covers, put({ track, s, dir }), track, s }
 *   look(net, train, way, reach)     what lies before its nose (way 1) or behind its tail (-1), as the points are set:
 *                              → { nodes: [{ node, d, facing }], free: how far to a buffer stop, at most `reach` }
 *   gap(net, train, way, other, reach)     how far it is that way to the nearest bit of another train, or null
 *   beyond(net, train, way, d, out)        the place `d` further on that way, with its heading, or null past a buffer stop
 */
const TAU = Math.PI * 2, STEP = 7;

export const line = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
/** About (cx, cz), from one angle to another, in degrees; 0 is +x, 90 is +z. */
export const arc = (cx, cz, r, from, to) => { const n = Math.max(2, Math.round(Math.abs(to - from) / 360 * TAU * r / STEP)); return Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) / 360 * TAU; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; }); };
/** From `a`, leaving it along `da`, to `b`, arriving along `db`. */
export function bend(a, da, b, db, pull = 1) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = d * pull, n = Math.max(3, Math.round(d / STEP)), u = v => { const l = Math.hypot(...v); return [v[0] / l * k, v[1] / l * k]; }, p = u(da), q = u(db);
    return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2]; return [0, 1].map(j => h[0] * a[j] + h[1] * p[j] + h[2] * b[j] + h[3] * q[j]); });
}
export const join = (...pieces) => pieces.reduce((all, piece) => all.concat(all.length ? piece.slice(1) : piece), []);

export function curve(points, height = () => 0) {
    const sum = [0]; for (let i = 1; i < points.length; i++) sum.push(sum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    const length = sum.at(-1), turn = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]; return Math.atan2(b[0] - a[0], b[1] - a[1]); });
    return {
        length,
        at(s, out = {}) {
            const d = Math.max(0, Math.min(length, s)); let lo = 0, hi = sum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sum[m] <= d) lo = m; else hi = m; }
            const k = (d - sum[lo]) / (sum[hi] - sum[lo] || 1), by = turn[hi] - turn[lo];
            out.x = points[lo][0] + (points[hi][0] - points[lo][0]) * k; out.z = points[lo][1] + (points[hi][1] - points[lo][1]) * k; out.y = height(d, length); out.h = turn[lo] + Math.atan2(Math.sin(by), Math.cos(by)) * k;
            return out;
        },
    };
}

export function createNet({ tracks, points }) {
    const net = { tracks: {}, points: {} };
    for (const [id, c] of Object.entries(tracks)) net.tracks[id] = { id, length: c.length, at: c.at, ends: [null, null] };
    for (const [id, { stem, legs }] of Object.entries(points)) {
        const node = net.points[id] = { id, stem, legs, set: 0, locked: false };
        [stem, ...legs].forEach(([track, end], i) => { net.tracks[track].ends[end] = { node, leg: i - 1 }; });
    }
    net.link = (a, b) => { net.tracks[a[0]].ends[a[1]] = { to: b }; net.tracks[b[0]].ends[b[1]] = { to: a }; };
    /** Out of a track by the end that `dir` leads to: → { track, dir, node, leg: −1 when it came from the stem }, or null at a buffer. */
    net.next = (track, dir) => {
        const end = track.ends[dir > 0 ? 1 : 0]; if (!end) return null;
        const [id, side] = end.to ?? (end.leg < 0 ? end.node.legs[end.node.set] : end.node.stem);
        return { track: net.tracks[id], dir: side === 0 ? 1 : -1, node: end.node ?? null, leg: end.leg };
    };
    return net;
}

export function createTrain(net, start) {
    // The way it stands on, tail to nose: [{ track, dir, from }], `from` in its own miles; `head` is where its nose is in them
    let way, head;
    const me = {
        length: start.length,
        put({ track, s, dir = 1 }) { const t = net.tracks[track]; way = [{ track: t, dir, from: 0 }]; head = dir > 0 ? s : t.length - s; settle(); },
        move(d) {
            const was = head; head += d;
            for (let last = way.at(-1); head > last.from + last.track.length; last = way.at(-1)) if (!grow(1)) { head = last.from + last.track.length; break; }
            for (let first = way[0]; head - me.length < first.from; first = way[0]) if (!grow(-1)) { if (d < 0) head = first.from + me.length; break; }
            trim(); return head - was;
        },
        spot(back, out = {}) {
            const at = head - back; let w = way[0]; for (const q of way) if (q.from <= at) w = q;
            const s = at - w.from; w.track.at(w.dir > 0 ? s : w.track.length - s, out); if (w.dir < 0) out.h += Math.PI;
            return out;
        },
        under: node => way.some((w, i) => i && w.node === node && w.from > head - me.length - 14 && w.from < head + 14),
        spans: () => way.map(({ track, dir, from }) => { const a = Math.max(0, head - me.length - from), b = Math.min(track.length, head - from); return dir > 0 ? [track, a, b] : [track, track.length - b, track.length - a]; }),
        get track() { return way.at(-1).track; },
        get s() { const w = way.at(-1); return w.dir > 0 ? head - w.from : w.track.length - (head - w.from); },
        get dir() { return way.at(-1).dir; },
        end: sign => { const w = sign > 0 ? way.at(-1) : way[0], at = sign > 0 ? head : head - me.length; return { track: w.track, dir: w.dir * sign, left: sign > 0 ? w.from + w.track.length - at : at - w.from }; },
    };
    function grow(sign) {
        const edge = sign > 0 ? way.at(-1) : way[0], n = net.next(edge.track, edge.dir * sign); if (!n) return false;
        if (n.node && n.leg >= 0) n.node.set = n.leg; // from a leg: the blades give way
        if (sign > 0) way.push({ track: n.track, dir: n.dir, from: edge.from + edge.track.length, node: n.node });
        else { edge.node = n.node; way.unshift({ track: n.track, dir: -n.dir, from: edge.from - n.track.length }); }
        return true;
    }
    function trim() {
        while (way.length > 1 && head <= way.at(-1).from) way.pop();
        while (way.length > 1 && head - me.length >= way[1].from) way.shift();
    }
    function settle() { while (head - me.length < way[0].from) if (!grow(-1)) { head = way[0].from + me.length; break; } trim(); }
    me.put(start); me.settle = settle;
    return me;
}

export function look(net, train, sign, reach) {
    let { track, dir, left } = train.end(sign), d = left; const nodes = [];
    while (d < reach) {
        const n = net.next(track, dir); if (!n) return { nodes, free: d };
        if (n.node) nodes.push({ node: n.node, d, facing: n.leg < 0 });
        ({ track, dir } = n); d += track.length;
    }
    return { nodes, free: reach };
}

export function gap(net, train, sign, other, reach) {
    let { track, dir, left } = train.end(sign), d = 0, at = dir > 0 ? track.length - left : left; const theirs = other.spans();
    for (;;) {
        let best = null;
        for (const [t, a, b] of theirs) if (t === track) { const near = dir > 0 ? a : b, far = dir > 0 ? b : a; if ((far - at) * dir > 0) { const q = Math.max(0, (near - at) * dir); if (best === null || q < best) best = q; } }
        if (best !== null) return d + best < reach ? d + best : null;
        d += dir > 0 ? track.length - at : at; if (d > reach) return null;
        const n = net.next(track, dir); if (!n) return null;
        ({ track, dir } = n); at = dir > 0 ? 0 : track.length;
    }
}

export function beyond(net, train, sign, d, out = {}) {
    let { track, dir, left } = train.end(sign), s = dir > 0 ? track.length - left : left;
    for (;;) {
        const rest = dir > 0 ? track.length - s : s; if (d <= rest) break;
        const n = net.next(track, dir); if (!n) return null;
        d -= rest; ({ track, dir } = n); s = dir > 0 ? 0 : track.length;
    }
    track.at(s + d * dir, out); if (dir < 0) out.h += Math.PI; return out;
}
