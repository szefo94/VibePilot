/**
 * The single-player islands (landMode.js): instead of adding noise up to a hill, the land is raised and then worn down by water.
 *
 *   1. outline    signed distance to the coastline polygons (world.js), all islets of a group as one landmass, bent by
 *                 noise into coves and headlands
 *   2. uplift     where mountains grow: noise, only inland; each islet has its own ruggedness
 *   3. rivers     the stream power law, dh/dt = U − K·√A·S: every cell finds where its water runs, A is how much land
 *                 drains through it, and it is cut the deeper the more water passes. That makes branching valleys with
 *                 sharp divides between them, which layered noise cannot. Solved implicitly from the sea up (Braun &
 *                 Willett 2013), so a few big steps are enough
 *   4. pads       flat ground for bases, villages and units; the hills around are cut back to a natural slope
 *   5. detail     bicubic to the fine grid, then crags, rock ledges, sea cliffs, beaches and stream beds
 *
 * Steps 1–3 run on a coarse grid as soon as the coastlines exist (raiseLand), because placement asks for heights; 4 and 5
 * once everything has claimed its ground (finishLand). Randomness: a private stream derived from the map's seed, so a seed
 * always gives the same land and the map's own stream is not touched.
 */
import { TERRAIN_SAMPLING } from '../sim/heightField.js';

export const FINE = 4, COARSE = 8;       // grid spacing, world units
export const LAND_HALF = 2304;           // the land lattice covers ±this: every field starts on it
const MARGIN = 64;                       // grid beyond the coastline (the underwater shelf)
const PAD_LEVEL = 0.6;                   // height of flat ground above TERRAIN_SAMPLING.surface, as the old generator has it
const MAX_PEAK = 92;                     // summits above the surface; the plane's ceiling is 198 above it

// --- Noise ----------------------------------------------------------------------------------------------------------------
const seed = (window.__vpSeed ?? 1) | 0;
const hash = (x, y) => { let h = Math.imul(x ^ seed, 374761393) ^ Math.imul(y + 0x5bd1, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const turn = (x, y) => { let h = Math.imul(x ^ seed, 374761393) ^ Math.imul(y + 0x5bd1, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) & 255) << 1; };
const DIR = new Float64Array(512).map((_, i) => (i & 1 ? Math.sin : Math.cos)((i >> 1) / 256 * Math.PI * 2)); // 256 directions
/** Gradient noise, about −1…1. */
export function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
    const u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10);
    const A = turn(i, j), B = turn(i + 1, j), C = turn(i, j + 1), D = turn(i + 1, j + 1);
    const a = DIR[A] * f + DIR[A + 1] * g, b = DIR[B] * (f - 1) + DIR[B + 1] * g, c = DIR[C] * f + DIR[C + 1] * (g - 1), d = DIR[D] * (f - 1) + DIR[D + 1] * (g - 1);
    return 1.5 * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
}
export function fbm(x, y, octaves) { let s = 0, a = 1, n = 0; for (let o = 0; o < octaves; o++) { s += a * noise(x, y); n += a; a *= 0.5; const t = x * 1.6 - y * 1.2 + 17.3; y = x * 1.2 + y * 1.6 - 9.1; x = t; } return s / n; }
const clamp01 = t => (t < 0 ? 0 : t > 1 ? 1 : t);
export const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

// --- Outline ----------------------------------------------------------------------------------------------------------------
/** Islets whose grids would overlap become one landmass. */
function group(islets) {
    const box = isl => ({ x0: isl.x - isl.boundR - MARGIN, x1: isl.x + isl.boundR + MARGIN, z0: isl.z - isl.boundR - MARGIN, z1: isl.z + isl.boundR + MARGIN });
    const groups = [];
    for (const isl of islets) {
        const g = { islets: [isl], ...box(isl) };
        for (let i = groups.length - 1; i >= 0; i--) {
            const o = groups[i];
            if (o.x0 > g.x1 || o.x1 < g.x0 || o.z0 > g.z1 || o.z1 < g.z0) continue;
            groups.splice(i, 1);
            g.islets.unshift(...o.islets); g.x0 = Math.min(g.x0, o.x0); g.x1 = Math.max(g.x1, o.x1); g.z0 = Math.min(g.z0, o.z0); g.z1 = Math.max(g.z1, o.z1);
            i = groups.length; // the grown box may reach another group now
        }
        groups.push(g);
    }
    return groups;
}
/** Signed distance to the coastline of one islet, inside positive. */
function signedDistance(x, z, poly) {
    let best = Infinity, inside = false;
    for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) {
        const a = poly[i], b = poly[k], ex = b.x - a.x, ez = b.z - a.z, px = x - a.x, pz = z - a.z;
        const t = clamp01((px * ex + pz * ez) / (ex * ex + ez * ez || 1)), dx = px - ex * t, dz = pz - ez * t;
        best = Math.min(best, dx * dx + dz * dz);
        if ((a.z > z) !== (b.z > z) && x < ex * (z - a.z) / ez + a.x) inside = !inside;
    }
    return inside ? Math.sqrt(best) : -Math.sqrt(best);
}

// --- Rivers -----------------------------------------------------------------------------------------------------------------
const NX = [1, -1, 0, 0, 1, 1, -1, -1], NZ = [0, 0, 1, -1, 1, -1, 1, -1];
/**
 * Where the water of every cell runs. A flood rising from the sea (a priority queue) visits the land from low to high and
 * fills hollows, so every cell has a way out. Returns the visiting order; `to` receives each cell's downhill neighbour.
 */
function drain(R, h, to, hinder) {
    const { nx, nz, sea } = R, n = nx * nz, seen = new Uint8Array(n), order = new Int32Array(n), key = new Float32Array(n);
    const heap = new Int32Array(n + 1);
    let size = 0, count = 0;
    const push = k => { let i = ++size; while (i > 1 && key[heap[i >> 1]] > key[k]) { heap[i] = heap[i >> 1]; i >>= 1; } heap[i] = k; };
    const pop = () => {
        const top = heap[1], last = heap[size--]; let i = 1;
        for (;;) { let c = i * 2; if (c > size) break; if (c < size && key[heap[c + 1]] < key[heap[c]]) c++; if (key[heap[c]] >= key[last]) break; heap[i] = heap[c]; i = c; }
        heap[i] = last;
        return top;
    };
    const rough = k => h[k] + (hinder ? hinder[k] : 0);
    for (let k = 0; k < n; k++) if (sea[k]) { seen[k] = 1; to[k] = k; }
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const k = j * nx + i;
        if (seen[k]) continue;
        for (let d = 0; d < 4; d++) { const m = k + NZ[d] * nx + NX[d]; if (sea[m]) { seen[k] = 1; to[k] = m; key[k] = rough(k); push(k); break; } }
    }
    while (size) {
        const k = pop();
        order[count++] = k;
        // The steepest way down among the cells already reached; the flood's own way when it stands in a filled hollow
        let steep = 0;
        for (let d = 0; d < 8; d++) {
            const m = k + NZ[d] * nx + NX[d];
            if (sea[m]) { if (steep <= 0) to[k] = m; continue; }
            if (!seen[m]) { seen[m] = 1; to[m] = k; key[m] = Math.max(rough(m), key[k] + 0.001); push(m); continue; }
            const s = (key[k] - key[m]) * (d < 4 ? 1 : 0.7071) * (0.75 + 0.5 * hash(k, d)); // a little chance, or the valleys follow the grid
            if (s > steep) { steep = s; to[k] = m; }
        }
    }
    return order.subarray(0, count);
}
/** How many cells drain through each cell. */
function gather(order, to, sea) {
    const area = new Float32Array(sea.length).fill(1);
    for (let i = order.length - 1; i >= 0; i--) { const k = order[i]; if (!sea[to[k]]) area[to[k]] += area[k]; }
    return area;
}
function wearDown(R, steps) {
    const { nx, h, sea, uplift, hard } = R, to = R.to, dt = 1, talus = 1.15 * COARSE;
    let order, area;
    for (let s = 0; s < steps; s++) {
        if (s % 2 === 0) { order = drain(R, h, to); area = gather(order, to, sea); } // the costly part; a valley keeps its course for a step
        for (let i = 0; i < order.length; i++) {
            const k = order[i], r = to[k], diagonal = Math.abs(k - r) !== 1 && Math.abs(k - r) !== nx ? 1.4142 : 1;
            const f = hard[k] * dt * Math.sqrt(area[k]) / diagonal, below = sea[r] ? 0 : h[r];
            h[k] = Math.min((h[k] + dt * uplift[k] + f * below) / (1 + f), below + talus * diagonal);
        }
        if (s % 2) for (let i = 0; i < order.length; i++) { // soil creep rounds the slopes
            const k = order[i];
            h[k] += 0.022 * (h[k - 1] + h[k + 1] + h[k - nx] + h[k + nx] - 4 * h[k]);
        }
    }
}

/** Sea cliffs where the coast is hard, sand where it is not: what a cliff adds to the ground `d` inland. */
const cliff = (x, z, d) => smooth(-0.06, 0.2, fbm(x / 240 + 90, z / 240, 2)) * (12 + 6 * noise(x / 48, z / 48)) * smooth(1, 9 + 4 * noise(x / 15, z / 15), d) * (1 - 0.8 * smooth(20, 120, d));

// --- Step 1–3 -----------------------------------------------------------------------------------------------------------------
/** Raise the landmasses. Returns the fields { islet, x0, z0, nx, nz, cell, h } that heightAt() samples, coarse for now. */
export function raiseLand(islets) {
    return group(islets).map(g => {
        const snap = v => Math.floor((v + LAND_HALF) / (COARSE * 4)) * COARSE * 4 - LAND_HALF;
        const x0 = Math.max(-LAND_HALF, snap(g.x0)), z0 = Math.max(-LAND_HALF, snap(g.z0));
        const nx = Math.ceil((Math.min(LAND_HALF, g.x1) - x0) / COARSE) + 1, nz = Math.ceil((Math.min(LAND_HALF, g.z1) - z0) / COARSE) + 1, n = nx * nz;
        const R = { nx, nz, x0, z0, h: new Float32Array(n), sd: new Float32Array(n).fill(-1e3), sea: new Uint8Array(n), uplift: new Float32Array(n), hard: new Float32Array(n), to: new Int32Array(n), inside: null };
        const rugged = new Float32Array(n), weight = new Float32Array(n);
        for (const isl of g.islets) {
            const own = 0.55 + 0.75 * hash(Math.round(isl.x), Math.round(isl.z)), reach = isl.boundR + MARGIN;
            for (let j = Math.max(0, Math.floor((isl.z - reach - z0) / COARSE)); j < nz && z0 + j * COARSE <= isl.z + reach; j++) for (let i = Math.max(0, Math.floor((isl.x - reach - x0) / COARSE)); i < nx && x0 + i * COARSE <= isl.x + reach; i++) {
                const k = j * nx + i, d = signedDistance(x0 + i * COARSE, z0 + j * COARSE, isl.polygon), a = R.sd[k], w = Math.max(0, d) + 0.01;
                const t = Math.max(0, 40 - Math.abs(a - d)) / 40;
                R.sd[k] = Math.max(a, d) + t * t * 10; // smooth union: islets that touch grow together
                rugged[k] += own * w; weight[k] += w;
            }
        }
        R.inside = Uint8Array.from(R.sd, d => (d > 0 ? 1 : 0));
        R.sd = blur(R.sd.map(d => Math.max(d, -80)), nx, nz, 2); // the polygons are spiky: round them off first
        let deepest = 0;
        for (let k = 0; k < n; k++) {
            const i = k % nx, j = (k - i) / nx, x = x0 + i * COARSE, z = z0 + j * COARSE;
            const sd = R.sd[k] += 17 * fbm(x / 120 + 5, z / 120, 2) + 6 * fbm(x / 34, z / 34 + 70, 2); // coves and headlands
            deepest = Math.max(deepest, sd);
            R.sea[k] = sd <= 0 || i < 2 || j < 2 || i > nx - 3 || j > nz - 3 ? 1 : 0;
            const range = fbm(x / 330 + 40, z / 330 - 11, 3), ridge = 1 - Math.abs(fbm(x / 210 - 8, z / 210 + 3, 3)) * 2.2; // broad blocks, and long backs along them
            R.uplift[k] = R.sea[k] ? 0 : smooth(8, 130, sd) * (0.10 + (weight[k] ? rugged[k] / weight[k] : 1) * (0.9 * smooth(-0.35, 0.45, range) + 0.7 * smooth(0, 0.9, ridge) * smooth(-0.5, 0.2, range)));
            R.hard[k] = 0.075 * (1 + 0.55 * fbm(x / 90, z / 90 + 31, 2)); // softer and harder rock
            R.h[k] = R.sea[k] ? 0 : 2 * hash(i, j) + 0.02 * sd;
        }
        wearDown(R, 34);
        let top = 1;
        for (let k = 0; k < n; k++) top = Math.max(top, R.h[k]);
        const peak = Math.min(MAX_PEAK, 26 + deepest * 0.36), scale = peak / top;
        for (let k = 0; k < n; k++) R.h[k] = R.sea[k] ? Math.max(-7, Math.min(0, R.sd[k]) * 0.13) : R.h[k] * scale + 2.4 * smooth(0, 30, R.sd[k]) + 1.6 * smooth(30, 120, R.sd[k]);
        // Until finishLand heightAt() answers with room for what the detail may add: things that float are placed by it
        const h = R.h.map((v, k) => (R.sea[k] ? v : v + 6 * smooth(6, 40, R.sd[k]) + cliff(x0 + (k % nx) * COARSE, z0 + Math.floor(k / nx) * COARSE, R.sd[k])));
        return { islet: g.islets[0], islets: g.islets, x0, z0, nx, nz, cell: COARSE, h, R };
    });
}

// --- Step 4–5 -----------------------------------------------------------------------------------------------------------------
/** Cut a pad into a grid: flat within r, a natural slope beyond it. `flat` receives how much of a pad each point is. */
function cutPads(F, pads, flat) {
    const { nx, nz, x0, z0, cell, h } = F;
    for (const p of pads) {
        const reach = p.r + 230;
        const i0 = Math.max(0, Math.ceil((p.x - reach - x0) / cell)), i1 = Math.min(nx - 1, Math.floor((p.x + reach - x0) / cell));
        const j0 = Math.max(0, Math.ceil((p.z - reach - z0) / cell)), j1 = Math.min(nz - 1, Math.floor((p.z + reach - z0) / cell));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const k = j * nx + i, x = x0 + i * cell, z = z0 + j * cell, d = Math.hypot(x - p.x, z - p.z);
            const bay = Math.min(p.r * 0.34, 46) * Math.max(0, 0.35 + 1.1 * noise(x / 75, z / 75 + 30)); // the level ground runs out into the hills here and there
            const t = Math.max(0, d - p.r - bay), steep = (0.72 + 0.5 * noise(x / 60, z / 60 + 9)) * t * t / (t + 14 + p.r * 0.22);
            const top = PAD_LEVEL + steep;
            if (h[k] > top) h[k] = top; else if (h[k] > top - 3) h[k] -= (h[k] - top + 3) ** 2 / 12 * smooth(0, 12, t); // no crease where the slope meets the hill
            if (F.solid(k) && h[k] < PAD_LEVEL - 0.14 * t) h[k] = PAD_LEVEL - 0.14 * t; // a unit's ground stands above the sea, also in a new cove
            const share = 1 - smooth(p.r * 0.86, p.r + Math.min(26, 6 + p.r * 0.16), d + 9 * noise(x / 26, z / 26) * Math.min(1, p.r / 60));
            if (share > flat[k]) flat[k] = share;
        }
    }
}
function cubic(a, b, c, d, t) { return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }
/**
 * Gullies: furrows that run down the slope (gx, gz), about −1…1. Each cell of a jittered lattice lays a short wave across
 * the slope and they blend, so the furrows fork and join as real ones do (after Clay John's "Eroded Terrain Noise").
 */
function gullies(x, z, gx, gz) {
    const i = Math.floor(x), j = Math.floor(z), l = Math.hypot(gx, gz) || 1, dx = -gz / l * 6.283185, dz = gx / l * 6.283185;
    let sum = 0, weight = 0;
    for (let b = j - 1; b <= j + 2; b++) for (let a = i - 1; a <= i + 2; a++) {
        const t = turn(a, b), px = x - a + 0.35 * DIR[t], pz = z - b + 0.35 * DIR[t + 1], w = Math.exp(-2.2 * (px * px + pz * pz));
        sum += w * Math.cos(px * dx + pz * dz); weight += w;
    }
    return sum / weight;
}
/** One channel of the coarse grid at the fine grid's points. */
function refine(src, R, nx, nz) {
    const out = new Float32Array(nx * nz), q = COARSE / FINE, row = new Float32Array(R.nz * nx), at = (v, m) => (v < 0 ? 0 : v > m ? m : v);
    for (let j = 0; j < R.nz; j++) for (let i = 0; i < nx; i++) { const u = i / q, a = Math.floor(u), o = j * R.nx, m = R.nx - 1; row[j * nx + i] = cubic(src[o + at(a - 1, m)], src[o + at(a, m)], src[o + at(a + 1, m)], src[o + at(a + 2, m)], u - a); }
    for (let j = 0; j < nz; j++) { const v = j / q, b = Math.floor(v), m = R.nz - 1, r0 = at(b - 1, m) * nx, r1 = at(b, m) * nx, r2 = at(b + 1, m) * nx, r3 = at(b + 2, m) * nx, t = v - b; for (let i = 0; i < nx; i++) out[j * nx + i] = cubic(row[r0 + i], row[r1 + i], row[r2 + i], row[r3 + i], t); }
    return out;
}
/** The streams as smooth lines: { x, z, tx, tz, w } from each channel cell to the next, w half the width. */
function streams(R, order, area, flat) {
    const { nx, x0, z0, to, sea } = R, from = 95, least = 9; // cells of catchment before a stream shows · cells it must run, or it is only a puddle
    const px = new Float32Array(sea.length), pz = new Float32Array(sea.length), wet = k => area[k] > from && !sea[k];
    for (const k of order) { px[k] = x0 + (k % nx) * COARSE; pz[k] = z0 + Math.floor(k / nx) * COARSE; }
    for (const k of order) if (sea[to[k]]) { const s = to[k]; px[s] = x0 + (s % nx) * COARSE; pz[s] = z0 + Math.floor(s / nx) * COARSE; }
    for (let pass = 0; pass < 6; pass++) for (let i = order.length - 1; i >= 0; i--) { // each point towards the middle of its way: the grid's corners round off
        const k = order[i], r = to[k];
        if (!wet(k) || !wet(r)) continue;
        const q = to[r], mx = (px[k] + px[q]) / 2, mz = (pz[k] + pz[q]) / 2;
        px[r] += (mx - px[r]) * 0.5; pz[r] += (mz - pz[r]) * 0.5;
    }
    const seen = k => wet(k) && flat[k] < 0.3, run = new Uint16Array(sea.length);
    for (let i = order.length - 1; i >= 0; i--) { const k = order[i], r = to[k]; if (seen(k) && seen(r)) run[r] = Math.max(run[r], run[k] + 1); }
    for (const k of order) if (seen(k) && seen(to[k])) run[k] = run[to[k]]; // the whole stream's length, from its mouth up
    const out = [];
    for (const k of order) if (seen(k) && run[k] >= least) out.push({ x: px[k], z: pz[k], tx: px[to[k]], tz: pz[to[k]], w: Math.min(5.5, 0.9 + 0.11 * Math.sqrt(area[k])) });
    return out;
}
const blur = (src, nx, nz, r) => { // box blur, twice in each direction
    let a = src, b = new Float32Array(src.length);
    for (let pass = 0; pass < 2; pass++) {
        for (let j = 0; j < nz; j++) { const o = j * nx; let s = a[o] * (r + 1); for (let i = 0; i < r; i++) s += a[o + Math.min(nx - 1, i)]; for (let i = 0; i < nx; i++) { s += a[o + Math.min(nx - 1, i + r)] - a[o + Math.max(0, i - r - 1)]; b[o + i] = s / (2 * r + 1); } }
        const c = new Float32Array(src.length);
        for (let i = 0; i < nx; i++) { let s = b[i] * (r + 1); for (let j = 0; j < r; j++) s += b[Math.min(nz - 1, j) * nx + i]; for (let j = 0; j < nz; j++) { s += b[Math.min(nz - 1, j + r) * nx + i] - b[Math.max(0, j - r - 1) * nx + i]; c[j * nx + i] = s / (2 * r + 1); } }
        a = c; b = new Float32Array(src.length);
    }
    return a;
};

/**
 * Finish the landmasses in place: each field moves to the fine grid and gains what the ground shader and the woods read:
 *   sd      distance inland from the waterline's outline   flat    0…1 pad           river   0…1 stream water
 *   damp    0…1 how much water the ground gets             open    0…1 sky seen from here (hollows are darker)
 */
export function finishLand(fields, pads) {
    for (const f of fields) {
        const R = f.R, flatC = new Float32Array(R.h.length);
        cutPads({ ...R, cell: COARSE, solid: k => R.inside[k] }, pads, flatC);
        for (let k = 0; k < R.h.length; k++) if (R.h[k] > 0.3 && R.sea[k] && R.inside[k] && flatC[k] > 0) { R.sea[k] = 0; R.sd[k] = Math.max(R.sd[k], 8); } // land won back from a cove
        const order = drain(R, R.h, R.to, flatC.map(v => v * 5)), area = gather(order, R.to, R.sea); // streams go round the bases
        const nx = (R.nx - 1) * 2 + 1, nz = (R.nz - 1) * 2 + 1, n = nx * nz, { x0, z0 } = R;
        const sd = refine(R.sd, R, nx, nz), h = refine(R.h, R, nx, nz), flat = new Float32Array(n), river = new Float32Array(n);
        const dampC = new Float32Array(R.h.length);
        for (let k = 0; k < dampC.length; k++) dampC[k] = Math.min(1, Math.log2(area[k]) / 9);
        const damp = refine(blur(dampC, R.nx, R.nz, 2), R, nx, nz);
        // Gullies, crags, ledges and cliffs
        const base = h.slice();
        for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
            const k = j * nx + i, d = sd[k];
            if (d <= -12) continue;
            const x = x0 + i * FINE, z = z0 + j * FINE, ci = Math.min(R.nx - 2, i >> 1), ck = Math.min(R.nz - 2, j >> 1) * R.nx + ci;
            const slope = Math.hypot(R.h[ck + 1] - R.h[ck], R.h[ck + R.nx] - R.h[ck]) / COARSE, rock = smooth(0.42, 0.95, slope), calm = 1 - flatC[ck];
            let v = h[k];
            if (d > 0) {
                const inland = smooth(4, 26, d) * calm;
                v += inland * (0.5 + 3.2 * rock) * fbm(x / 30, z / 30 + 12, 3) + inland * rock * 2.2 * (0.5 - Math.abs(noise(x / 13, z / 13)));
                const a = 3 * nx, gx = i > 2 && i < nx - 3 ? (base[k + 3] - base[k - 3]) / (6 * FINE) : 0, gz = j > 2 && j < nz - 3 ? (base[k + a] - base[k - a]) / (6 * FINE) : 0, fall = Math.hypot(gx, gz);
                if (fall > 0.12) {
                    const cut = smooth(0.12, 0.6, fall) * inland;
                    v += cut * (4.6 * gullies(x / 44, z / 44, gx, gz) + 2.1 * gullies(x / 19 + 40, z / 19, gx, gz));
                }
                if (rock > 0 && v > 6) { // ledges of harder rock, warped so they never run level for long
                    const step = 8.5, u = (v + 5 * noise(x / 70, z / 70)) / step, s = u - Math.floor(u);
                    v += (smooth(0.25, 0.75, s) - s) * step * 0.5 * rock * inland;
                }
                v += cliff(x, z, d) * calm * (1 - smooth(0.62, 0.85, damp[k])); // a stream always reaches the sea on a beach
            } else if (R.sea[ck]) v = Math.max(-7, d * 0.13);
            h[k] = v;
        }
        // Stream beds
        const water = streams(R, order, area, flatC);
        for (const s of water) {
            const w = s.w + 7, dx = s.tx - s.x, dz = s.tz - s.z, l2 = dx * dx + dz * dz || 1;
            for (let j = Math.max(0, Math.ceil((Math.min(s.z, s.tz) - w - z0) / FINE)); j < nz && z0 + j * FINE <= Math.max(s.z, s.tz) + w; j++) for (let i = Math.max(0, Math.ceil((Math.min(s.x, s.tx) - w - x0) / FINE)); i < nx && x0 + i * FINE <= Math.max(s.x, s.tx) + w; i++) {
                const x = x0 + i * FINE - s.x, z = z0 + j * FINE - s.z, t = clamp01((x * dx + z * dz) / l2), d = Math.hypot(x - dx * t, z - dz * t), k = j * nx + i;
                river[k] = Math.max(river[k], clamp01(0.5 + (s.w - d) / 8)); // 0.5 on the bank: the shader finds the edge between grid points
            }
        }
        const banks = river.map(v => smooth(0.05, 0.9, v));
        for (let k = 0; k < n; k++) if (h[k] > 0.5) h[k] = Math.max(0.3, h[k] - banks[k] * 1.6);
        cutPads({ nx, nz, x0, z0, cell: FINE, h, solid: k => { const i = k % nx, j = (k - i) / nx; return R.inside[Math.min(R.nz - 1, (j + 1) >> 1) * R.nx + Math.min(R.nx - 1, (i + 1) >> 1)] === 1; } }, pads, flat);
        for (let k = 0; k < n; k++) if (flat[k] > 0.2) river[k] = 0;
        // Sky seen: lower than the ground around means darker
        const near = blur(h, nx, nz, 3), wide = blur(h, nx, nz, 11), open = new Float32Array(n);
        for (let k = 0; k < n; k++) open[k] = clamp01(0.86 - 0.075 * (near[k] - h[k]) - 0.021 * (wide[k] - h[k]));
        Object.assign(f, { cell: FINE, nx, nz, h, sd, flat, river, damp, open, water });
        f.R = null;
    }
    return fields;
}
export const SURFACE = TERRAIN_SAMPLING.surface;
