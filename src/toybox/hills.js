/**
 * Hills for a Toybox room: the collision engine (sim/solids.js) knows a flat floor and simple shapes; this one also answers for a height
 * field, as movables.js does for loose pieces.
 *
 *   hills(world, height)   world: what solidWorld() answers; its `solids` are replaced by an engine that knows the ground too.
 *                          height(x, z) → world y of the ground
 */
import { HARD } from '../sim/solids.js';

const STEP = 9; // the ground is looked at this often along a segment, and the first dip under it bisected

export function hills(world, height) {
    const base = world.solids, own = { kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 1, px: 0, py: 0, pz: 0 };
    /** The contact of a sphere with the slope under it, as if the slope went on for ever. */
    const touch = (x, y, z, r, t, out) => {
        const h = height(x, z), gx = (height(x + 4, z) - height(x - 4, z)) / 8, gz = (height(x, z + 4) - height(x, z - 4)) / 8, l = Math.hypot(gx, 1, gz), d = (y - h) / l;
        if (d > r) return 0;
        out.kind = HARD; out.id = 'ground'; out.nx = -gx / l; out.ny = 1 / l; out.nz = -gz / l; out.depth = r - d; out.t = t; out.px = x + gx / l * d; out.py = y - d / l; out.pz = z + gz / l * d;
        return HARD;
    };
    const under = (x, y, z, r) => y - r <= height(x, z);
    world.solids = { ...base,
        hit(x, y, z, r, tMs, out = own) { return touch(x, y, z, r, 0, out) || base.hit(x, y, z, r, tMs, out); },
        segment(ax, ay, az, bx, by, bz, r, tMs, out = own) {
            const kind = base.segment(ax, ay, az, bx, by, bz, r, tMs, out), first = kind ? out.t : 1, dx = bx - ax, dy = by - ay, dz = bz - az, n = Math.max(1, Math.ceil(Math.hypot(dx, dz, dy) * first / STEP));
            for (let i = 0; i <= n; i++) {
                let t = first * i / n; if (!under(ax + dx * t, ay + dy * t, az + dz * t, r)) continue;
                if (i) { let a = first * (i - 1) / n; for (let k = 0; k < 8; k++) { const m = (a + t) / 2; if (under(ax + dx * m, ay + dy * m, az + dz * m, r)) t = m; else a = m; } }
                if (!touch(ax + dx * t, ay + dy * t, az + dz * t, r + 0.5, t, out)) { out.kind = HARD; out.id = 'ground'; out.nx = out.nz = 0; out.ny = 1; out.t = t; out.depth = 0; out.px = ax + dx * t; out.py = ay + dy * t; out.pz = az + dz * t; }
                if (t > 0) out.depth = 0;
                return HARD;
            }
            return kind;
        },
        floorAt(x, z, from) { const h = height(x, z), y = base.floorAt(x, z, from); return h <= from && h > y ? h : y; },
    };
}
