/**
 * Solids that come and go in a Toybox room: a book that falls over, a stack of blocks that is shot to pieces. The room's own
 * collision engine (sim/solids.js) is fixed once it is built; this one answers for it and for a short list of loose primitives.
 *
 *   movables(world)   world: what solidWorld() answers. Its `solids` are replaced by an engine that knows both → { add(prim), remove(prim), list }
 */
import { primitiveHit, primitiveSegment } from '../sim/solids.js';

const blank = () => ({ kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 1, px: 0, py: 0, pz: 0 });
function topAt(s, x, z) {
    if (s.k === 'box') return x >= s.min[0] && x <= s.max[0] && z >= s.min[2] && z <= s.max[2] ? s.max[1] : null;
    if (s.k === 'cyl') return Math.hypot(x - s.cx, z - s.cz) <= s.r ? s.y1 : null;
    if (s.k !== 'ybox') return null;
    const dx = x - s.c[0], dz = z - s.c[2], c = Math.cos(s.yaw), n = Math.sin(s.yaw);
    return Math.abs(dx * c - dz * n) <= s.half[0] && Math.abs(dx * n + dz * c) <= s.half[2] ? s.c[1] + s.half[1] : null;
}

export function movables(world) {
    const base = world.solids, list = [], trial = blank(), own = blank();
    world.solids = { ...base,
        hit(x, y, z, r, tMs, out = own) {
            let kind = base.hit(x, y, z, r, tMs, out); if (kind === 2) return kind;
            for (const s of list) { const k = primitiveHit(s, x, y, z, r, trial); if (k > kind) { Object.assign(out, trial); kind = k; if (k === 2) break; } }
            return kind;
        },
        segment(ax, ay, az, bx, by, bz, r, tMs, out = own) {
            let kind = base.segment(ax, ay, az, bx, by, bz, r, tMs, out), first = kind ? out.t : Infinity;
            for (const s of list) { const k = primitiveSegment(s, ax, ay, az, bx, by, bz, r, trial); if (k && trial.t < first) { Object.assign(out, trial); kind = k; first = trial.t; } }
            return kind;
        },
        floorAt(x, z, from) { let y = base.floorAt(x, z, from); for (const s of list) { const top = topAt(s, x, z); if (top !== null && top <= from && top > y) y = top; } return y; },
    };
    return { list, add(s) { if (!list.includes(s)) list.push(s); return s; }, remove(s) { const i = list.indexOf(s); if (i >= 0) list.splice(i, 1); } };
}
