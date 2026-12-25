/**
 * Water in a field of heights (sim/snow.js): it runs downhill, stands level, and goes no farther than the ground lets it. Pure numbers, no
 * three.js: tests/fossil.mjs runs it in node.
 *
 *   createWater(field, { x, z, r, level, rate })     a spring: it fills its circle up to `level`, by `rate` a step in every cell, never higher
 *     w                how deep it stands, cell by cell of the field
 *     step()           one simulation step
 *     deep(x, z)       how deep it stands there
 *     nearest(x, z)    the wet place nearest to that point → { x, z, d }, or null
 *     box              { a0, a1, b0, b1 } columns and rows with water in them
 *     moving           how much is on its way just now
 *
 * Between two cells runs a stream that has a momentum of its own, so that the water rushes into a new ditch instead of creeping into it.
 */
const PULL = 0.1, KEEP = 0.97, FILM = 0.35; // FILM: so much clings to the ground and does not run

export function createWater(field, { x, z, r, level, rate }) {
    const { nx, nz, h, shut } = field, n = nx * nz, w = new Float32Array(n), fx = new Float32Array(n), fz = new Float32Array(n), spring = [], box = { a0: nx, a1: 0, b0: nz, b1: 0 };
    field.within(x, z, r, i => spring.push(i));
    const wet = i => { const a = i % nx, b = (i - a) / nx; if (a < box.a0) box.a0 = a; if (a > box.a1) box.a1 = a; if (b < box.b0) box.b0 = b; if (b > box.b1) box.b1 = b; };
    /** What runs from i to j in this step, given what ran in the last. */
    function run(f, i, j) {
        if (shut[i] || shut[j]) return 0; const from = f > 0 || (f === 0 && h[i] + w[i] > h[j] + w[j]) ? i : j;
        f = (f + PULL * (h[i] + w[i] - h[j] - w[j])) * KEEP; const has = Math.max(0, w[f > 0 ? i : j] - FILM) * 0.22; if (f > 0 && from === i || f < 0 && from === j) return Math.max(-has, Math.min(has, f)); return 0;
    }
    const me = {
        w, box, moving: 0,
        step() {
            for (const i of spring) { const lack = level - h[i] - w[i]; if (lack > 0) { w[i] += Math.min(rate, lack); wet(i); } }
            const a0 = Math.max(0, box.a0 - 1), a1 = Math.min(nx - 2, box.a1 + 1), b0 = Math.max(0, box.b0 - 1), b1 = Math.min(nz - 2, box.b1 + 1); let all = 0;
            for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const i = b * nx + a; fx[i] = w[i] || w[i + 1] ? run(fx[i], i, i + 1) : 0; fz[i] = w[i] || w[i + nx] ? run(fz[i], i, i + nx) : 0; }
            for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const i = b * nx + a, p = fx[i], q = fz[i]; if (p) { w[i] -= p; w[i + 1] += p; wet(p > 0 ? i + 1 : i); all += Math.abs(p); } if (q) { w[i] -= q; w[i + nx] += q; wet(q > 0 ? i + nx : i); all += Math.abs(q); } }
            me.moving = all;
        },
        deep: (px, pz) => { const i = field.at(px, pz); return i < 0 ? 0 : w[i]; },
        nearest(px, pz) { let best = null, least = Infinity; for (let b = box.b0; b <= box.b1; b++) for (let a = box.a0; a <= box.a1; a++) { const i = b * nx + a; if (w[i] < 1) continue; const d = Math.hypot(field.x(i) - px, field.z(i) - pz); if (d < least) { least = d; best = i; } } return best === null ? null : { x: field.x(best), z: field.z(best), d: least }; },
    };
    return me;
}
