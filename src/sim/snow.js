/**
 * Loose stuff that lies where it was pushed: snow here, but earth or sand would do as well (`slope` says how steep a heap of it can be).
 * A field of heights, one for each square cell; nothing is ever lost, only moved. Pure numbers, no three.js: tests/snow.mjs runs it in node.
 *
 *   createSnow({ x0, z0, nx, nz, cell }, { depth(x, z), shut(x, z), slope })     depth: how high it lies at first; shut: nothing can lie there (a house)
 *     h                      the heights, cell by cell (row by row along z); shut: 1 where nothing can lie
 *     at(x, z), x(i), z(i)   the cell there, or −1 outside; the middle of cell i
 *     height(x, z)           how high it lies there, smooth from cell to cell
 *     add(x, z, amount, r)   so much volume more, spread over a circle → how much of it found room
 *     take(x, z, r, share)   a share (0 … 1) of what lies in a circle taken up → its volume
 *     scoop(b)               a bucket drawn through it, down to a level → the volume it holds. b: { x, z, heading, half, long, to, most }:
 *                            half as wide and half as long as its cut, the height it cuts down to, and as much as it can hold
 *     mean(x, z, r, inner)   how high it lies on average in a circle, or in a ring from `inner` to r
 *     open(x, z, r, height)  what stood in that circle is gone, and it lies there so high
 *     volume()               all there is
 *     blade(b)               one step of a blade over the ground → { moved, front }: see below
 *     settle(times)          heaps that are too steep slide. Only where something has changed, so it costs nothing while all is quiet
 *     dirty                  { a0, a1, b0, b1 } columns and rows changed since clean(), or null
 *
 *   A blade is { x, z, heading, side, half, reach, lift, fling, firm }: its middle, the way it looks, how it is set: −1 throws all to the left,
 *   1 to the right, 0 pushes a wall of it ahead; between them both. half: half its width; lift: how high a wall it holds before
 *   it runs over at the ends; fling: how far past its end it throws;
 *   firm: how steep the walls beside its lane may stand (the blade has pressed them), until something is thrown into the lane. `front` is how high the wall before it stands, on average.
 *   Right is right for whoever looks along the heading; a heading is atan2(dx, dz).
 */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const AROUND = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

export function createSnow({ x0, z0, nx, nz, cell }, { depth = () => 0, shut = () => false, slope = 0.85 } = {}) {
    const n = nx * nz, h = new Float32Array(n), closed = new Uint8Array(n), held = new Uint8Array(n), waits = new Uint8Array(n), lane = new Float32Array(n); let queue = [], next = [], holding = [], turn = 0;
    const box = { a0: nx, a1: -1, b0: nz, b1: -1 };
    const at = (x, z) => { const a = Math.floor((x - x0) / cell), b = Math.floor((z - z0) / cell); return a < 0 || b < 0 || a >= nx || b >= nz ? -1 : b * nx + a; };
    const X = i => x0 + (i % nx + 0.5) * cell, Z = i => z0 + (Math.floor(i / nx) + 0.5) * cell;
    /** Cell i has changed: it has to be drawn again, and it and those round it may slide. */
    function touch(i) {
        const a = i % nx, b = (i - a) / nx; if (a < box.a0) box.a0 = a; if (a > box.a1) box.a1 = a; if (b < box.b0) box.b0 = b; if (b > box.b1) box.b1 = b;
        if (!waits[i]) { waits[i] = 1; next.push(i); }
        for (const [p, q] of AROUND) { const c = a + p, d = b + q, j = d * nx + c; if (c >= 0 && d >= 0 && c < nx && d < nz && !waits[j]) { waits[j] = 1; next.push(j); } }
    }
    const give = (i, height) => { h[i] += height; lane[i] = 0; touch(i); };
    const open = i => i >= 0 && !closed[i];
    /** Calls fn(i, d) for every open cell whose middle is less than r from (x, z). */
    function within(x, z, r, fn) {
        const a0 = Math.max(0, Math.floor((x - r - x0) / cell)), a1 = Math.min(nx - 1, Math.floor((x + r - x0) / cell)), b0 = Math.max(0, Math.floor((z - r - z0) / cell)), b1 = Math.min(nz - 1, Math.floor((z + r - z0) / cell));
        for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const i = b * nx + a; if (closed[i]) continue; const d = Math.hypot(X(i) - x, Z(i) - z); if (d < r) fn(i, d); }
    }
    for (let i = 0; i < n; i++) if (shut(X(i), Z(i))) closed[i] = 1; else h[i] = Math.max(0, depth(X(i), Z(i)));

    const snow = {
        nx, nz, cell, h, shut: closed, at, x: X, z: Z, within,
        height(x, z) {
            const u = clamp((x - x0) / cell - 0.5, 0, nx - 1.001), v = clamp((z - z0) / cell - 0.5, 0, nz - 1.001), a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, i = b * nx + a;
            return (h[i] * (1 - p) + h[i + 1] * p) * (1 - q) + (h[i + nx] * (1 - p) + h[i + nx + 1] * p) * q;
        },
        add(x, z, amount, r = cell) {
            let sum = 0; const list = []; within(x, z, r, (i, d) => { const k = 1 - d / r * 0.8; list.push([i, k]); sum += k; });
            if (!sum) { const i = at(x, z); if (!open(i)) return 0; list.push([i, 1]); sum = 1; }
            for (const [i, k] of list) give(i, amount * k / sum / (cell * cell)); return amount;
        },
        take(x, z, r, share) { let sum = 0; within(x, z, r, i => { if (h[i] <= 0) return; const m = h[i] * share; h[i] -= m; if (h[i] < 0.05) h[i] = Math.max(0, h[i]); sum += m; touch(i); }); return sum * cell * cell; },
        scoop({ x, z, heading, half, long, to, most = Infinity }) {
            const s = Math.sin(heading), c = Math.cos(heading), cut = []; let sum = 0;
            within(x, z, Math.hypot(half, long), i => { // (its corners are round, and the cut is a little shallower along its edge)
                const dx = X(i) - x, dz = Z(i) - z, u = Math.abs(dz * s - dx * c) / half, f = Math.abs(dx * s + dz * c) / long; if (u > 1 || f > 1 || u + f > 1.7) return;
                const m = h[i] - Math.max(0, to + 10 * Math.max(0, Math.max(u, f) - 0.8)); if (m > 0) { cut.push([i, m]); sum += m; }
            });
            const volume = sum * cell * cell, share = volume > most ? most / volume : 1; for (const [i, m] of cut) { h[i] -= m * share; touch(i); } return volume * share;
        },
        /** Nothing stands there any more: it can lie there again, so high. */
        open(x, z, r, height) { for (let i = 0; i < n; i++) if (closed[i] && Math.hypot(X(i) - x, Z(i) - z) < r) { closed[i] = 0; h[i] = height; touch(i); } },
        mean(x, z, r, inner = 0) { let sum = 0, k = 0; within(x, z, r, (i, d) => { if (d >= inner) { sum += h[i]; k++; } }); return k ? sum / k : 0; },
        volume() { let sum = 0; for (let i = 0; i < n; i++) sum += h[i]; return sum * cell * cell; },

        blade({ x, z, heading, side = 0, half, reach = cell * 0.9, lift = 34, fling = 20, firm = slope }) {
            const s = Math.sin(heading), c = Math.cos(heading), rx = -c, rz = s, far = Math.hypot(half, reach) + cell; let moved = 0, front = 0, cells = 0; // (rx, rz): to the right
            for (const i of holding) held[i] = 0; holding = [];
            const under = []; within(x, z, far, i => { const dx = X(i) - x, dz = Z(i) - z, u = dx * rx + dz * rz, f = dx * s + dz * c; if (Math.abs(u) <= half && Math.abs(f) <= reach) under.push([i, u, f]); });
            for (const [i] of under) { held[i] = 1; holding.push(i); lane[i] = firm; }
            const spot = (u, f) => at(x + rx * u + s * f, z + rz * u + c * f), good = i => open(i) && !held[i];
            /** Past the end on that side, the farther the harder it is flung; no room there: the other end. */
            const aside = (m, to, k) => { for (const q of [to, -to]) for (const out of [cell * 0.7 + fling * k, cell * 0.7]) { const j = spot(q * (half + out), cell * 0.3); if (good(j)) { give(j, m); return true; } } return false; };
            const aways = Math.abs(side), to = side < 0 ? -1 : 1;
            for (const [i, u] of under) {
                const m = h[i]; if (m < 0.02) continue; h[i] = 0; turn = (turn * 5 + 3) % 16; const k = turn / 15; let left = m * (1 - aways); // (thrown here and there, but the same way every time)
                if (aways > 0.02 && !aside(m * aways, to, k)) left += m * aways;
                if (left > 0) { const j = spot(u, reach + cell * 0.75); if (!(good(j) && h[j] < lift && (give(j, left), true)) && !aside(left, u < 0 ? -1 : 1, k * 0.4)) h[i] = left; }
                moved += m; touch(i);
            }
            for (let f = reach + cell * 0.6; f < reach + cell * 3.6; f += cell) for (let u = -half + cell / 2; u < half; u += cell) { const j = spot(u, f); cells++; front += open(j) ? h[j] : lift * 0.5; }
            return { moved: moved * cell * cell, front: cells ? front / cells : 0 };
        },
        /** The blade is up again: what lay against it may slide. */
        lift() { for (const i of holding) held[i] = 0; holding = []; },
        settle(times = 1) {
            for (let round = 0; round < times && next.length; round++) {
                [queue, next] = [next, queue]; next.length = 0; for (const i of queue) waits[i] = 0;
                for (const i of queue) {
                    if (closed[i] || held[i] || h[i] < 0.5) continue; const a = i % nx, b = (i - a) / nx;
                    for (const [p, q, l] of AROUND) {
                        const c = a + p, d = b + q; if (c < 0 || d < 0 || c >= nx || d >= nz) continue; const j = d * nx + c; if (closed[j] || held[j]) continue;
                        const over = h[i] - h[j] - Math.max(slope, lane[j]) * cell * l; if (over > 0.25) { const m = Math.min(h[i], over * 0.22); h[i] -= m; h[j] += m; touch(i); touch(j); }
                    }
                }
            }
            return next.length;
        },
        get dirty() { return box.a1 < 0 ? null : box; },
        clean() { box.a0 = nx; box.b0 = nz; box.a1 = box.b1 = -1; },
    };
    return snow;
}
