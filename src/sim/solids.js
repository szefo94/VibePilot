/**
 * Solid volumes: the collision engine of an authored arena (the bedroom, src/sim/bedroom.js), shared by the
 * multiplayer server (server/world.mjs createAuthoredWorld, server/sim/roomSim.mjs) and, from Phase 8.1, the client.
 *
 *   HARD, SOFT           a primitive's material `m`: 2 hard (a crash, as terrain), 1 soft (bedding, a curtain: it forgives)
 *   GRID_CELL            the broadphase cell (world units) of the XZ grid the primitives are sorted into
 *   MIN_HARD_THICKNESS   nothing hard may be thinner than this (more than twice the fastest step, 3.6 u: no tunnelling)
 *   createSolids(def)    the engine over def = { room: { min: [x, y, z], max: [x, y, z] }, solids: [primitive], fan? }
 *                        → { hit, segment, floorAt, fanAngle, fanHit }
 *   primitiveHit(prim, x, y, z, r, out)   one primitive against a sphere, without the grid (the tests' reference)
 *
 * The room is an inside-out box: `room.min` / `room.max` are the inner faces of the walls, floor (min[1]) and ceiling.
 * A primitive is plain data with an `id` and a material `m`:
 *   { k: 'box', id, min: [x, y, z], max: [x, y, z], m }      an axis-aligned box
 *
 * Queries (0 free · 1 soft · 2 hard); the last argument is a result record the caller may own, else one module scratch
 * object is filled — nothing is allocated per query:
 *   hit(x, y, z, r, tMs, out?)                     a sphere of radius r at a point. The room shell first: a point within r
 *                                                  of an inner face, or outside it, is a hard hit with id 'room'. Then the
 *                                                  primitives of the point's grid cell: a hard contact wins over a soft one,
 *                                                  and among equals the primitive listed first in def.solids
 *   segment(ax, ay, az, bx, by, bz, r, tMs, out?)  the first contact of that sphere moved from a to b
 *   floorAt(x, z, yFrom)                           the highest primitive top at or below yFrom whose footprint contains
 *                                                  (x, z), else the room's floor (soft tops count: a flag rests on bedding)
 *   fanAngle(tMs) · fanHit(x, y, z, r, tMs, out?)  the fan, a function of epoch milliseconds (0 without a fan)
 * A contact is "distance r or less": a sample exactly r from a face touches it.
 * The result record: { kind, id, nx, ny, nz, depth, t, px, py, pz } — kind as returned, the primitive's id ('room' for the
 * shell; null when free), the unit normal pointing out of the solid (into the room, for the shell), how deep the sphere
 * is in, the fraction along a segment (0 for a point), and the touched point on the solid's surface.
 *
 * Time is always an argument (tMs): this module never reads a clock.
 * src/sim is DOM-free (ESLint enforces it): no browser globals, imports only ./*.js, ../config.js and
 * ../../three.module.min.js, so plain Node can import it.
 */

export const HARD = 2;
export const SOFT = 1;
export const GRID_CELL = 64;
export const MIN_HARD_THICKNESS = 8;

/** A primitive is listed in every cell its XZ bounding box overlaps, grown by this: the largest contact radius a one-cell lookup serves. */
const GRID_PAD = 20;

const blank = () => ({ kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 });
const _out = blank(), _trial = blank(); // the default result record, and the one a candidate is tried into

function copyHit(to, from) {
    to.kind = from.kind; to.id = from.id; to.nx = from.nx; to.ny = from.ny; to.nz = from.nz;
    to.depth = from.depth; to.t = from.t; to.px = from.px; to.py = from.py; to.pz = from.pz;
    return to.kind;
}
function free(out) {
    out.kind = 0; out.id = null; out.nx = out.ny = out.nz = 0; out.depth = 0; out.t = 0; out.px = out.py = out.pz = 0;
    return 0;
}
function mark(out, kind, id, nx, ny, nz, depth, px, py, pz) {
    out.kind = kind; out.id = id; out.nx = nx; out.ny = ny; out.nz = nz; out.depth = depth; out.t = 0; out.px = px; out.py = py; out.pz = pz;
    return kind;
}

// The contact of the last boxContact call (scalars, so a box test allocates nothing)
let _nx = 0, _ny = 0, _nz = 0, _depth = 0, _px = 0, _py = 0, _pz = 0;

/**
 * A sphere of radius r at (x, y, z) against the box min..max: true on contact (distance r or less), with the normal,
 * depth and touched point in the scalars above. Outside, the normal runs from the nearest point of the box to the
 * sphere's centre; with the centre inside the box it is the nearest face's.
 */
function boxContact(x0, y0, z0, x1, y1, z1, x, y, z, r) {
    const cx = x < x0 ? x0 : x > x1 ? x1 : x, cy = y < y0 ? y0 : y > y1 ? y1 : y, cz = z < z0 ? z0 : z > z1 ? z1 : z;
    const dx = x - cx, dy = y - cy, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r * r) return false;
    if (d2 > 0) {
        const d = Math.sqrt(d2);
        _nx = dx / d; _ny = dy / d; _nz = dz / d; _depth = r - d; _px = cx; _py = cy; _pz = cz;
        return true;
    }
    // The centre is inside: out through the nearest face
    let best = x - x0; _nx = -1; _ny = 0; _nz = 0; _px = x0; _py = y; _pz = z;
    if (x1 - x < best) { best = x1 - x; _nx = 1; _px = x1; }
    if (y - y0 < best) { best = y - y0; _nx = 0; _ny = -1; _nz = 0; _px = x; _py = y0; _pz = z; }
    if (y1 - y < best) { best = y1 - y; _nx = 0; _ny = 1; _nz = 0; _px = x; _py = y1; _pz = z; }
    if (z - z0 < best) { best = z - z0; _nx = 0; _ny = 0; _nz = -1; _px = x; _py = y; _pz = z0; }
    if (z1 - z < best) { best = z1 - z; _nx = 0; _ny = 0; _nz = 1; _px = x; _py = y; _pz = z1; }
    _depth = r + best;
    return true;
}

/**
 * One primitive against a sphere of radius r at (x, y, z): its material (1 soft, 2 hard) on contact, with `out` filled;
 * 0 otherwise, and `out` is left as it was.
 */
export function primitiveHit(prim, x, y, z, r, out) {
    const mn = prim.min, mx = prim.max;
    if (!boxContact(mn[0], mn[1], mn[2], mx[0], mx[1], mx[2], x, y, z, r)) return 0;
    return mark(out, prim.m, prim.id, _nx, _ny, _nz, _depth, _px, _py, _pz);
}

/** Is (x, z) inside the primitive's footprint? */
function overFootprint(prim, x, z) {
    return x >= prim.min[0] && x <= prim.max[0] && z >= prim.min[2] && z <= prim.max[2];
}
/** The height of the primitive's top. */
const topOf = prim => prim.max[1];
/** The primitive's XZ bounding box, written into `b` as [x0, z0, x1, z1]. */
function boundsXZ(prim, b) {
    b[0] = prim.min[0]; b[1] = prim.min[2]; b[2] = prim.max[0]; b[3] = prim.max[2];
    return b;
}

/**
 * The engine over one authored def (see the module comment). The grid is built here, once; the def is read, never
 * changed.
 */
export function createSolids(def) {
    const rmin = def.room.min, rmax = def.room.max, solids = def.solids ?? [];
    const x0 = rmin[0], y0 = rmin[1], z0 = rmin[2], x1 = rmax[0], y1 = rmax[1], z1 = rmax[2];

    // The grid: cell → the indices of the primitives near it, in def.solids order
    const nx = Math.max(1, Math.ceil((x1 - x0) / GRID_CELL)), nz = Math.max(1, Math.ceil((z1 - z0) / GRID_CELL));
    const cells = Array.from({ length: nx * nz }, () => []);
    const col = x => { const i = Math.floor((x - x0) / GRID_CELL); return i < 0 ? 0 : i >= nx ? nx - 1 : i; };
    const row = z => { const j = Math.floor((z - z0) / GRID_CELL); return j < 0 ? 0 : j >= nz ? nz - 1 : j; };
    const b = [0, 0, 0, 0];
    solids.forEach((prim, i) => {
        boundsXZ(prim, b);
        const i0 = col(b[0] - GRID_PAD), i1 = col(b[2] + GRID_PAD), j0 = row(b[1] - GRID_PAD), j1 = row(b[3] + GRID_PAD);
        for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) cells[j * nx + k].push(i);
    });

    /** The room shell: the face the sphere is nearest to (or farthest past), when within r of it. */
    function shell(x, y, z, r, out) {
        let best = x - x0, nxv = 1, nyv = 0, nzv = 0, px = x0, py = y, pz = z;
        if (x1 - x < best) { best = x1 - x; nxv = -1; px = x1; }
        if (y - y0 < best) { best = y - y0; nxv = 0; nyv = 1; nzv = 0; px = x; py = y0; pz = z; }
        if (y1 - y < best) { best = y1 - y; nxv = 0; nyv = -1; nzv = 0; px = x; py = y1; pz = z; }
        if (z - z0 < best) { best = z - z0; nxv = 0; nyv = 0; nzv = 1; px = x; py = y; pz = z0; }
        if (z1 - z < best) { best = z1 - z; nxv = 0; nyv = 0; nzv = -1; px = x; py = y; pz = z1; }
        return best <= r ? mark(out, HARD, 'room', nxv, nyv, nzv, r - best, px, py, pz) : 0;
    }

    /** Try primitive i at the point: a hard contact is the answer at once; the first soft one is kept in `out`. */
    function tryAt(i, x, y, z, r, out, soft) {
        const k = primitiveHit(solids[i], x, y, z, r, _trial);
        if (k === HARD || (k === SOFT && !soft)) copyHit(out, _trial);
        return k;
    }

    function hit(x, y, z, r, tMs, out = _out) {
        if (shell(x, y, z, r, out)) return HARD;
        let soft = 0;
        if (r > GRID_PAD) { // wider than a cell's margin: every primitive
            for (let i = 0; i < solids.length; i++) {
                const k = tryAt(i, x, y, z, r, out, soft);
                if (k === HARD) return HARD;
                soft ||= k;
            }
        } else {
            const cell = cells[row(z) * nx + col(x)];
            for (let n = 0; n < cell.length; n++) {
                const k = tryAt(cell[n], x, y, z, r, out, soft);
                if (k === HARD) return HARD;
                soft ||= k;
            }
        }
        return soft || free(out);
    }

    /** The first contact from a to b. Until the swept test is written this is the end point's contact alone. */
    function segment(ax, ay, az, bx, by, bz, r, tMs, out = _out) {
        const k = hit(bx, by, bz, r, tMs, out);
        out.t = 1;
        return k;
    }

    function floorAt(x, z, yFrom) {
        let top = y0;
        const cell = cells[row(z) * nx + col(x)];
        for (let n = 0; n < cell.length; n++) {
            const prim = solids[cell[n]], y = topOf(prim);
            if (y > top && y <= yFrom && overFootprint(prim, x, z)) top = y;
        }
        return top;
    }

    return { hit, segment, floorAt, fanAngle: tMs => 0, fanHit: (x, y, z, r, tMs, out) => 0 };
}
