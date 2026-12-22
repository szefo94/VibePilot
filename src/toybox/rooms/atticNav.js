/**
 * Ways through a cluttered room for something large that flies: a grid of the places where it has room, and the shortest way
 * along them.
 *
 *   createNav(solids, { min, max, step, room })   `min`, `max` in world coordinates; `room` = the free radius it needs → nav
 *     nav.next(from, to, out)    the point to steer for now on the way from → to: `to` itself where nothing is between
 *     nav.settle(p, out)         the free place nearest to p
 *     nav.away(from, danger, out)   a free place near `from`, far from `danger`, on the side turned away from it
 *     nav.size                   how many places there are (all of them can be reached from each other)
 */
const _hit = {}, SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

export function createNav(solids, { min, max, step, room }) {
    const n = [0, 1, 2].map(k => Math.floor((max[k] - min[k]) / step) + 1), count = n[0] * n[1] * n[2];
    const id = (x, y, z) => x + n[0] * (y + n[1] * z), cell = i => [i % n[0], Math.floor(i / n[0]) % n[1], Math.floor(i / n[0] / n[1])];
    const at = Array.from({ length: count }, (_, i) => new THREE.Vector3(...cell(i).map((c, k) => min[k] + c * step)));
    const open = at.map(p => solids.hit(p.x, p.y, p.z, room, 0, _hit) === 0), clear = (a, b) => solids.segment(a.x, a.y, a.z, b.x, b.y, b.z, room * 0.9, 0, _hit) === 0;
    const links = at.map((p, i) => { if (!open[i]) return []; const c = cell(i); return SIDES.flatMap(d => { const q = c.map((v, k) => v + d[k]); if (q.some((v, k) => v < 0 || v >= n[k])) return []; const j = id(...q); return open[j] && clear(p, at[j]) ? [j] : []; }); });
    // Only the largest connected part counts: a nook nobody can fly into is no place to go
    const part = new Int32Array(count).fill(-1); let best = -1, most = 0;
    for (let i = 0; i < count; i++) { if (!open[i] || part[i] >= 0) continue; const queue = [i]; part[i] = i; for (let h = 0; h < queue.length; h++) for (const j of links[queue[h]]) if (part[j] < 0) { part[j] = i; queue.push(j); } if (queue.length > most) { most = queue.length; best = i; } }
    const places = at.map((_, i) => i).filter(i => part[i] === best);
    const nearest = p => { let found = places[0], d = Infinity; for (const i of places) { const e = at[i].distanceToSquared(p); if (e < d) { d = e; found = i; } } return found; };
    const from = new Int32Array(count);
    /** The way from place a to place b, breadth first. */
    function way(a, b) {
        from.fill(-1); from[b] = b; const queue = [b];
        for (let h = 0; h < queue.length && from[a] < 0; h++) for (const j of links[queue[h]]) if (from[j] < 0) { from[j] = queue[h]; queue.push(j); }
        const out = [a]; while (out.at(-1) !== b) out.push(from[out.at(-1)]); return out;
    }
    return {
        size: places.length, clear,
        settle: (p, out) => out.copy(at[nearest(p)]),
        next(a, b, out) {
            if (clear(a, b)) return out.copy(b);
            const path = way(nearest(a), nearest(b)); let k = 0; for (let i = Math.min(path.length - 1, 14); i > 0; i--) if (clear(a, at[path[i]])) { k = i; break; }
            return out.copy(at[path[k]]);
        },
        away(a, danger, out) {
            let top = -Infinity; const gap = a.distanceTo(danger);
            for (const i of places) { const p = at[i], d = p.distanceTo(a); if (d < step || d > 330) continue; const e = p.distanceTo(danger), s = Math.min(e, 420) - 0.25 * d - (e < gap ? 200 : 0); if (s > top && clear(a, p)) { top = s; out.copy(p); } }
            if (top === -Infinity) out.copy(at[nearest(a)]);
            return out;
        },
    };
}
