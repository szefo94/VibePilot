/**
 * Yeast dough on a board: a field of heights like the snow's (sim/snow.js), but it does not stay flat. What has been rolled rests for a while and
 * then rises again, sooner where it is warm, later under flour, not at all in the frost. Pure numbers, no three.js: tests/dough.mjs runs it in node.
 *
 *   createDough({ x0, z0, nx, nz, cell }, { depth(x, z), room(x, z), top(x, z), warm(x, z) })
 *       depth: how high it lies at first (0: bare board); room: may dough lie there at all; top: how high it rises there; warm: how fast (1: as usual)
 *     h, shut, cell, nx, nz, x(i), z(i), at(x, z), height(x, z), dirty, clean()     as in the snow, so that rooms/heapMesh.js can draw it
 *     flour                  0 … 1, cell by cell
 *     roll(d)                one step of a drum → { over, moved, high }. d: { x, z, heading, half, press }: its middle, half its width, and how hard it presses in
 *                            this step (pressOf). over: cells of dough under it; high: how high they lay on average. A part (DRUM.runs) of what it presses out runs ahead of it, the rest was air
 *     rise(dt)               one step of time, for a part of the rows; every row gets its turn
 *     puff(x, z, r)          it swells up there at once (a bubble has burst)
 *     hole(x, z, r)          it is cut out there; flat(x, z, r, y): as thin as that, at once
 *     dust(x, z, r)          flour on it → how many cells got some; sweep(x, z, r, n): n of it is eaten away → was there any
 *     floured(x, z)          how much flour lies there
 *     mean(x, z, r, inner)   how high it lies on average in a circle or a ring, 0 where there is none
 *     thin()                 the share of all the dough that is THIN enough
 *     cold                   { x, z, r } where the frost keeps it down, or null
 *   pressOf(v, heavy)        the slower, the harder
 */
export const THIN = 8, FLAT = 4.5;
/** Frames until rolled dough begins to rise, how long it then takes, how much longer under flour; how many parts the rows are done in. */
export const YEAST = Object.freeze({ rests: 3500, takes: 4200, flour: 3.2, parts: 8 }), DRUM = Object.freeze({ reach: 11, light: 0.052, heavy: 0.13, slow: 0.9, runs: 0.65 });
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const pressOf = (v, heavy = false) => { const a = Math.abs(v); return a < 0.02 ? 0 : heavy ? DRUM.heavy : DRUM.light * clamp(1 + (DRUM.slow - a) * 1.6, 0.8, 2.4); };

export function createDough({ x0, z0, nx, nz, cell }, { depth = () => 0, room = () => true, top = () => 24, warm = () => 1 } = {}) {
    const n = nx * nz, h = new Float32Array(n), high = new Float32Array(n), heat = new Float32Array(n), age = new Float32Array(n), flour = new Float32Array(n), shut = new Uint8Array(n), box = { b0: nz, b1: -1 }; let part = 0;
    const X = i => x0 + (i % nx + 0.5) * cell, Z = i => z0 + (Math.floor(i / nx) + 0.5) * cell, at = (x, z) => { const a = Math.floor((x - x0) / cell), b = Math.floor((z - z0) / cell); return a < 0 || b < 0 || a >= nx || b >= nz ? -1 : b * nx + a; };
    for (let i = 0; i < n; i++) { const x = X(i), z = Z(i); shut[i] = room(x, z) ? 0 : 1; high[i] = top(x, z); heat[i] = warm(x, z); h[i] = shut[i] ? 0 : Math.max(0, depth(x, z)); age[i] = YEAST.rests * 0.6; }
    const touch = i => { const b = Math.floor(i / nx); if (b < box.b0) box.b0 = b; if (b > box.b1) box.b1 = b; };
    function within(x, z, r, fn) {
        const a0 = Math.max(0, Math.floor((x - r - x0) / cell)), a1 = Math.min(nx - 1, Math.floor((x + r - x0) / cell)), b0 = Math.max(0, Math.floor((z - r - z0) / cell)), b1 = Math.min(nz - 1, Math.floor((z + r - z0) / cell));
        for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const i = b * nx + a, d = Math.hypot(X(i) - x, Z(i) - z); if (d < r && !shut[i]) fn(i, d); }
    }
    const on = i => h[i] > 0.6;
    const dough = {
        nx, nz, cell, h, shut, flour, x: X, z: Z, at, within, cold: null,
        height(x, z) {
            const u = clamp((x - x0) / cell - 0.5, 0, nx - 1.001), v = clamp((z - z0) / cell - 0.5, 0, nz - 1.001), a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, i = b * nx + a;
            return (h[i] * (1 - p) + h[i + 1] * p) * (1 - q) + (h[i + nx] * (1 - p) + h[i + nx + 1] * p) * q;
        },
        roll({ x, z, heading, half, press }) {
            const s = Math.sin(heading), c = Math.cos(heading), out = { over: 0, moved: 0, high: 0 }; let sum = 0;
            within(x, z, half + DRUM.reach, i => {
                const dx = X(i) - x, dz = Z(i) - z, u = -dx * c + dz * s, f = dx * s + dz * c; if (Math.abs(u) > half || Math.abs(f) > DRUM.reach || !on(i)) return;
                out.over++; sum += h[i]; const m = (h[i] - FLAT) * press; if (m <= 0) { age[i] = 0; return; }
                h[i] -= m; age[i] = Math.min(age[i], h[i] <= THIN ? 0 : YEAST.rests * 0.7); out.moved += m; touch(i);
                // What is pressed out runs ahead, and a little to the nearer side
                const far = DRUM.reach + cell * 0.8 - f, j = at(X(i) + s * far - c * u * 0.12, Z(i) + c * far + s * u * 0.12); if (j >= 0 && !shut[j]) { if (!on(j)) age[j] = YEAST.rests * 0.5; h[j] = Math.min(high[j] * 1.25, h[j] + m * DRUM.runs); touch(j); }
            });
            out.high = out.over ? sum / out.over : 0; return out;
        },
        rise(dt) {
            const t = dt * YEAST.parts, { cold } = dough; part = (part + 1) % YEAST.parts;
            for (let b = part; b < nz; b += YEAST.parts) for (let a = 0; a < nx; a++) {
                const i = b * nx + a; if (!on(i)) continue; if (cold && Math.hypot(X(i) - cold.x, Z(i) - cold.z) < cold.r) continue;
                const k = heat[i] / (1 + (YEAST.flour - 1) * flour[i]); if (h[i] > high[i]) { h[i] = Math.max(high[i], h[i] - 0.03 * t); touch(i); continue; }
                age[i] += k * t; if (age[i] < YEAST.rests || h[i] >= high[i] - 0.05) continue; h[i] = Math.min(high[i], h[i] + (high[i] - FLAT) / YEAST.takes * k * t); touch(i);
            }
        },
        puff(x, z, r) { within(x, z, r, (i, d) => { if (!on(i)) return; const y = high[i] * (1.15 - 0.35 * d / r); if (h[i] < y) { h[i] = y; touch(i); } age[i] = YEAST.rests; }); },
        hole(x, z, r) { within(x, z, r, i => { h[i] = 0; touch(i); }); },
        flat(x, z, r, y) { within(x, z, r, i => { if (on(i)) { h[i] = y; touch(i); } }); },
        dust(x, z, r) { let k = 0; within(x, z, r, (i, d) => { const f = d < r * 0.7 ? 1 : 0.6; if (flour[i] < f) { if (flour[i] < 0.5) k++; flour[i] = f; touch(i); } }); return k; },
        sweep(x, z, r, m) { let some = false; within(x, z, r, i => { if (flour[i] > 0) { some = true; flour[i] = Math.max(0, flour[i] - m); touch(i); } }); return some; },
        floured: (x, z) => { const i = at(x, z); return i < 0 ? 0 : flour[i]; },
        mean(x, z, r, inner = 0) { let sum = 0, k = 0; within(x, z, r, (i, d) => { if (d >= inner && on(i)) { sum += h[i]; k++; } }); return k ? sum / k : 0; },
        thin() { let all = 0, k = 0; for (let i = 0; i < n; i++) if (on(i)) { all++; if (h[i] <= THIN) k++; } return all ? k / all : 0; },
        get dirty() { return box.b1 < 0 ? null : box; }, clean() { box.b0 = nz; box.b1 = -1; },
    };
    return dough;
}
