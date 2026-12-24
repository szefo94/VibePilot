/**
 * A plot of land as cells: which are done (ploughed, mown) and which are not. Pure numbers (tests/field.mjs).
 *
 *   createGrid({ x0, z0, nx, nz }, cell, within)   within(x, z): does the plot have ground there? (default: everywhere)
 *     total, done          how many cells there are, and how many are done
 *     at(x, z)             the cell there, or −1 outside
 *     x(i), z(i)           the middle of cell i
 *     open(i)              is it one that is not done yet?
 *     mark(x, z, yaw, half, reach, fn)     a tool 2 × half wide and 2 × reach long passes over (x, z): what lies under it is
 *                          done from now on, and fn(i) told → how many were new
 *     region(i, limit)     how many open cells hang together with cell i, counted no further than `limit`: whoever lives in
 *                          the open ones and does not cross the others has only that much room left
 *     nearest(x, z, least) the open cell nearest to (x, z) at least that far away, or −1
 */
export function createGrid({ x0, z0, nx, nz }, cell, within = null) {
    const n = nx * nz, state = new Uint8Array(n), seen = new Uint32Array(n), queue = new Int32Array(n); let stamp = 0, total = 0; // state: 0 open, 1 done, 2 no ground
    const g = {
        nx, nz, cell, done: 0, state,
        x: i => x0 + (i % nx + 0.5) * cell, z: i => z0 + (Math.floor(i / nx) + 0.5) * cell,
        at(x, z) { const a = Math.floor((x - x0) / cell), b = Math.floor((z - z0) / cell); return a < 0 || b < 0 || a >= nx || b >= nz ? -1 : b * nx + a; },
        open: i => i >= 0 && state[i] === 0,
        mark(x, z, yaw, half, reach, fn = null) {
            const s = Math.sin(yaw), c = Math.cos(yaw), far = Math.hypot(half, reach) + cell, a0 = Math.max(0, Math.floor((x - far - x0) / cell)), a1 = Math.min(nx - 1, Math.floor((x + far - x0) / cell)), b0 = Math.max(0, Math.floor((z - far - z0) / cell)), b1 = Math.min(nz - 1, Math.floor((z + far - z0) / cell)); let fresh = 0;
            for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
                const i = b * nx + a; if (state[i]) continue;
                const dx = g.x(i) - x, dz = g.z(i) - z; if (Math.abs(dx * c - dz * s) > half || Math.abs(dx * s + dz * c) > reach) continue;
                state[i] = 1; g.done++; fresh++; fn?.(i);
            }
            return fresh;
        },
        region(from, limit = Infinity) {
            if (!g.open(from)) return 0;
            stamp++; let head = 0, tail = 0; queue[tail++] = from; seen[from] = stamp;
            while (head < tail && tail < limit) {
                const i = queue[head++], a = i % nx;
                for (const k of [a > 0 ? i - 1 : -1, a < nx - 1 ? i + 1 : -1, i - nx, i + nx]) if (k >= 0 && k < n && !state[k] && seen[k] !== stamp) { seen[k] = stamp; queue[tail++] = k; }
            }
            return Math.min(tail, limit);
        },
        nearest(x, z, least = 0) { let best = -1, low = Infinity; for (let i = 0; i < n; i++) if (!state[i]) { const d = Math.hypot(g.x(i) - x, g.z(i) - z); if (d >= least && d < low) { low = d; best = i; } } return best; },
        get total() { return total; }, get share() { return total ? g.done / total : 1; },
    };
    for (let i = 0; i < n; i++) if (within && !within(g.x(i), g.z(i))) state[i] = 2; else total++;
    return g;
}
