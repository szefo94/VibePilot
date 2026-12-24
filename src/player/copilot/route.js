/**
 * The co-pilot's way through a place: straight on where it is clear, else round the walls and the furniture.
 *
 *   way(from, to, out, o)     the next point to steer for → out. `o`: { flat, at, hazards }
 *       flat      a vehicle on the ground or on the water: at(x, z) → the height its middle has there, or null where it cannot be
 *       hazards   cylinders to keep out of (brief.js)
 *   clear(a, b, r, hazards)   can a ball of radius r go straight from a to b?
 *   seen(a, b)                would a shot get there?
 *   forget()                  another place, or the walls have moved
 *
 * The room is a grid of cells asked for one by one, only as far as the search gets (A*, a little greedy). The path is kept
 * until its goal moves, and only its farthest point in plain sight is steered for, so nobody sees the grid. Without a room (the
 * islands) the way goes over the hills.
 */
import { heightAt } from '../../world/terrain.js';
import { solidWorld } from '../../world/solidWorld.js';
import { losFrom } from '../../sim/planeContact.js';

const GRIDS = Object.freeze({ air: { cell: 32, r: 15, most: 14000 }, tight: { cell: 20, r: 8.5, most: 22000 }, ground: { cell: 20, r: 16, most: 9000 } });
const SLICE = 260; // cells looked at in one simulated step: the search goes on over several, so no frame waits for it
const KEEP = 150, OLD = 900; // simulated steps a path is kept; and what is known of the walls
const _hit = {}, _d = new THREE.Vector3(), _p = new THREE.Vector3();
let now = 0;

const inHazard = (x, y, z, r, hazards) => { for (const h of hazards) if (y < h.top + r && y > (h.foot ?? -Infinity) - r && Math.hypot(x - h.x, z - h.z) < h.r + r) return true; return false; };
export function clear(a, b, r, hazards = []) {
    const S = solidWorld()?.solids;
    if (S && S.segment(a.x, a.y, a.z, b.x, b.y, b.z, r, 0, _hit) !== 0) return false;
    if (hazards.length) {
        const n = Math.ceil(a.distanceTo(b) / 24);
        for (let i = 1; i <= n; i++) { _p.lerpVectors(a, b, i / n); if (inHazard(_p.x, _p.y, _p.z, r * 0.6, hazards)) return false; }
    }
    return true;
}
export function seen(a, b) {
    const S = solidWorld()?.solids; if (!S) return true;
    _d.subVectors(b, a).normalize();
    return losFrom(S, a.x, a.y, a.z, _d.x, _d.y, _d.z, b.x, b.y, b.z, 0);
}

/** One grid over the room in force, its cells looked at when they are first asked for. */
function grid({ cell, r, most }, flat) {
    const { arena, solids } = solidWorld(), { min, max } = arena.room, e = arena.edge, lo = [Math.max(min[0], e ? -e.x : -Infinity), min[1], Math.max(min[2], e ? -e.z : -Infinity)], hi = [Math.min(max[0], e ? e.x : Infinity), Math.min(max[1], e?.top ?? Infinity), Math.min(max[2], e ? e.z : Infinity)];
    const n = [0, 1, 2].map(i => (flat && i === 1 ? 1 : Math.max(1, Math.floor((hi[i] - lo[i]) / cell)))), N = n[0] * n[1] * n[2];
    const known = new Uint8Array(N), cost = new Float32Array(N), from = new Int32Array(N), mark = new Uint16Array(N); let run = 0;
    const x = i => lo[0] + (i + 0.5) * cell, y = i => lo[1] + (i + 0.5) * cell, z = i => lo[2] + (i + 0.5) * cell;
    const index = p => { const c = [p.x, p.y, p.z].map((v, i) => Math.max(0, Math.min(n[i] - 1, Math.floor((v - lo[i]) / cell)))); if (flat) c[1] = 0; return (c[1] * n[2] + c[2]) * n[0] + c[0]; };
    const place = (k, out) => { const i = k % n[0], j = Math.floor(k / n[0]) % n[2]; return out.set(x(i), flat ? flat(x(i), z(j)) ?? 0 : y(Math.floor(k / (n[0] * n[2]))), z(j)); };
    const free = k => {
        if (!known[k]) { place(k, _p); known[k] = (!flat || flat(_p.x, _p.z) !== null) && solids.hit(_p.x, _p.y, _p.z, r, 0) === 0 ? 1 : 2; }
        return known[k] === 1;
    };
    const squeeze = (k, a) => { place(k, _p); return Math.hypot(_p.x - a.x, _p.y - a.y, _p.z - a.z) < cell * 3.6 && (!flat || flat(_p.x, _p.z) !== null) && solids.hit(_p.x, _p.y, _p.z, r * 0.6, 0) === 0; }; // out of a tight corner it is in already
    const steps = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = flat ? 0 : -1; c <= (flat ? 0 : 1); c++) if (a || b || c) steps.push([a, c, b, Math.hypot(a, b, c) * cell]);
    const born = now, _q = new THREE.Vector3();
    /** The search for the way from a to b → step(n): n cells more; undefined while it goes on, then the points of the way, the last of them b itself, or null. */
    function search(a, b, hazards) {
        run++; const start = index(a), end = index(b), heap = [[0, start]]; cost[start] = 0; mark[start] = run; from[start] = -1; place(end, _q); let left = most, best = start, least = Infinity; const goal = b.clone(), a0 = place(start, new THREE.Vector3());
        const push = v => { let i = heap.push(v) - 1; while (i) { const up = (i - 1) >> 1; if (heap[up][0] <= v[0]) break; heap[i] = heap[up]; i = up; } heap[i] = v; };
        const pop = () => { const top = heap[0], v = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= v[0]) break; heap[i] = heap[c]; i = c; } heap[i] = v; } return top[1]; };
        return more => {
            while (heap.length && left > 0) {
                if (more-- <= 0) return undefined; left--;
                const k = pop(); place(k, _p); const d = _p.distanceTo(_q); if (d < least) { least = d; best = k; }
                if (k === end || d < cell * 1.1) { best = k; least = 0; break; }
                const i = k % n[0], j = Math.floor(k / n[0]) % n[2], h = Math.floor(k / (n[0] * n[2]));
                for (const [a_, c_, b_, len] of steps) {
                    const u = i + a_, v = j + b_, w = h + c_; if (u < 0 || v < 0 || w < 0 || u >= n[0] || v >= n[2] || w >= n[1]) continue;
                    const q = (w * n[2] + v) * n[0] + u, open = q === end || free(q), g = cost[k] + (open ? len : len * 3); if (mark[q] === run && cost[q] <= g) continue;
                    if (!open && !squeeze(q, a0)) continue;
                    place(q, _p); if (q !== end && hazards.length && inHazard(_p.x, _p.y, _p.z, r * 0.6, hazards)) continue;
                    mark[q] = run; cost[q] = g; from[q] = k; push([g + 1.35 * _p.distanceTo(_q), q]);
                }
            }
            if (least > 0 && best === start) return null;
            const path = least === 0 ? [goal] : []; for (let k = best; k !== start && k >= 0; k = from[k]) path.push(place(k, new THREE.Vector3()));
            return path.length ? Object.assign(path.reverse(), { whole: least === 0 }) : null;
        };
    }
    return { search, r, old: () => now - born > OLD };
}

let world = null, grids = {}, path = null, goal = new THREE.Vector3(), planned = -Infinity, kind = '', job = null, part = null, rest = [], failed = 0;
export function forget() { grids = {}; path = job = null; planned = -Infinity; }
const gridOf = (name, flat) => { if (!grids[name] || grids[name].old()) grids[name] = grid(GRIDS[name], flat); return grids[name]; };

/** The islands: over whatever hill is ahead. */
function overHills(from, to, out) {
    out.copy(to); let need = -Infinity; const d = Math.hypot(to.x - from.x, to.z - from.z), far = Math.min(420, d), ux = d ? (to.x - from.x) / d : 0, uz = d ? (to.z - from.z) / d : 0;
    for (let s = 0; s <= far; s += 35) { const h = heightAt(from.x + ux * s, from.z + uz * s) + 42; need = Math.max(need, from.y + (h - from.y) * 140 / Math.max(140, s)); }
    const line = from.y + (to.y - from.y) * Math.min(1, 140 / Math.max(1, d));
    if (d > 150 || need > line) out.set(from.x + ux * 140, Math.max(line, need), from.z + uz * 140);
    return out;
}

export function way(from, to, out, { flat = null, hazards = [] } = {}) {
    now++;
    const sw = solidWorld(); if (!sw) return overHills(from, to, out);
    if (sw !== world) { world = sw; forget(); }
    const names = flat ? ['ground'] : ['air', 'tight'], wide = GRIDS[names[0]].r;
    if (kind !== names[0]) { kind = names[0]; forget(); }
    if (clear(from, to, wide - 2, hazards)) { path = job = null; failed = 0; return out.copy(to); }
    if (!path || goal.distanceToSquared(to) > 40 * 40 || now - planned > KEEP) {
        if (!job && now - planned > (failed ? 240 : 12)) { // (never every step, however restless the goal; and seldom where there is no way)
            planned = now; goal.copy(to); part = null; rest = [...names]; job = gridOf(rest.shift(), flat).search(from, to, hazards);
        }
    }
    if (job) {
        const found = job(SLICE);
        if (found !== undefined) { part = found?.whole ? found : part ?? found; job = !found?.whole && rest.length ? gridOf(rest.shift(), flat).search(from, to, hazards) : null; if (!job) { path = part; failed = part?.whole ? 0 : 1; } }
    }
    if (!path) return out.copy(job ? from : to); // (it waits a moment for the answer)
    let k = 0; // the farthest point of it in plain sight
    for (let i = 0, miss = 0; i < path.length && miss < 3; i++) if (clear(from, path[i], i === path.length - 1 ? 8 : 10, hazards)) { k = i; miss = 0; } else miss++;
    if (k > 0) path.splice(0, k); else if (path.length > 1 && from.distanceTo(path[0]) < 14) path.shift();
    return out.copy(path[0]);
}
