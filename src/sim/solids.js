/**
 * Solid volumes: the collision engine of an authored arena (the bedroom, src/sim/bedroom.js), shared by the
 * multiplayer server (server/world.mjs createAuthoredWorld, server/sim/roomSim.mjs) and, from Phase 8.1, the client.
 *
 *   HARD, SOFT           a primitive's material `m`: 2 hard (a crash, as terrain), 1 soft (bedding, a curtain: it forgives)
 *   GRID_CELL            the broadphase cell (world units) of the XZ grid the primitives are sorted into
 *   MIN_HARD_THICKNESS   nothing hard may be thinner than this (more than twice the fastest step, 3.6 u: no tunnelling)
 *   createSolids(def)    the engine over def = { room: { min: [x, y, z], max: [x, y, z] }, solids: [primitive], fan? }
 *                        → { hit, segment, floorAt, fanAngle, fanHit }
 *   primitiveHit(prim, x, y, z, r, out)                        one primitive against a sphere, without the grid
 *   primitiveSegment(prim, ax, ay, az, bx, by, bz, r, out)     one primitive against that sphere moved from a to b
 *                                                              (both are the tests' brute-force reference)
 *   fanAngle(tMs, fan)                   the fan's angle (radians) at epoch milliseconds tMs — a pure function (D-07)
 *   fanHit(fan, x, y, z, r, tMs, out)    the fan against a sphere at that moment
 *
 * The room is an inside-out box: `room.min` / `room.max` are the inner faces of the walls, floor (min[1]) and ceiling.
 * A primitive is plain data with an `id` and a material `m`:
 *   { k: 'box',  id, min: [x, y, z], max: [x, y, z], m }      an axis-aligned box
 *   { k: 'ybox', id, c: [x, y, z], half: [hx, hy, hz], yaw, m }  a box around c, turned by yaw about the vertical: its own
 *                                                             +z points to (sin yaw, 0, cos yaw), as a plane's heading does
 *   { k: 'cyl',  id, cx, cz, r, y0, y1, m }                   a vertical cylinder
 *   { k: 'sph',  id, c: [x, y, z], r, m }                     a sphere
 * The fan is { c: [x, y, z], hub, tip, blades, width, thick, periodMs, phase }: a horizontal disc at c[1]. Its hub is a
 * hard cylinder of radius `hub` through the blade slab (c[1] ± thick / 2), its rod a hard cylinder of radius 6 from c[1]
 * up to the ceiling, and its `blades` turn once per periodMs: a blade is `width` wide (along its arc) from the hub out to
 * `tip`. Ids: a blade is 'fan', the hub 'fan.hub', the rod 'fan.rod' — only the blades move.
 *
 * Queries (0 free · 1 soft · 2 hard); the last argument is a result record the caller may own, else one module scratch
 * object is filled — nothing is allocated per query:
 *   hit(x, y, z, r, tMs, out?)                     a sphere of radius r at a point. The room shell first: a point within r
 *                                                  of an inner face, or outside it, is a hard hit with id 'room'. Then the
 *                                                  fan at tMs, then the primitives of the point's grid cell: a hard
 *                                                  contact wins over a soft one, and among equals the one listed first
 *   segment(ax, ay, az, bx, by, bz, r, tMs, out?)  the first contact of that sphere moved from a to b, whatever its
 *                                                  material (a bullet stops on bedding too); the fan stands still at tMs
 *                                                  for the query. Equal fractions: hard before soft, then shell, fan,
 *                                                  primitives in their order — so a segment that starts in contact
 *                                                  answers what hit() answers there
 *   floorAt(x, z, yFrom)                           the highest primitive top at or below yFrom whose footprint contains
 *                                                  (x, z), else the room's floor (soft tops count: a flag rests on
 *                                                  bedding; the fan never does)
 *   fanAngle(tMs) · fanHit(x, y, z, r, tMs, out?)  the def's fan (0 without one)
 * A contact is "distance r or less": a sample exactly r from a face touches it.
 * The result record: { kind, id, nx, ny, nz, depth, t, px, py, pz } — kind as returned, the solid's id ('room' for the
 * shell; null when free), the unit normal pointing out of the solid (into the room, for the shell), how deep the sphere
 * is in (0 at a segment's first touch), the fraction along a segment (0 for a point; 1 for a free segment), and the
 * touched point on the solid's surface.
 *
 * The sweep is exact for every primitive: a slab test (boxes) or a quadratic (cylinders, spheres) against the shape
 * grown by r, and — where the grown shape's corner is entered but the rounded one is not yet — a root search on the
 * distance to the shape, which is convex along a line. Only the fan's blades are marched (1 u steps, then bisected).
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
/** The fan's rod: a hard cylinder of this radius from the blade plane up. */
const FAN_ROD_R = 6;
/** The blades are marched in steps of this (world units) along a segment, then the first contact is bisected. */
const BLADE_STEP = 1;
const EPS = 1e-9;    // a sweep's entry point is on the grown shape up to rounding
const SLACK = 1e-6;  // the radius added when the winning contact is read back at its point

const blank = () => ({ kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 });
const _out = blank(), _trial = blank(); // the default result record, and the one a candidate is tried into

function copyHit(to, from) {
    to.kind = from.kind; to.id = from.id; to.nx = from.nx; to.ny = from.ny; to.nz = from.nz;
    to.depth = from.depth; to.t = from.t; to.px = from.px; to.py = from.py; to.pz = from.pz;
    return to.kind;
}
function free(out, t = 0) {
    out.kind = 0; out.id = null; out.nx = out.ny = out.nz = 0; out.depth = 0; out.t = t; out.px = out.py = out.pz = 0;
    return 0;
}
function mark(out, kind, id, nx, ny, nz, depth, px, py, pz) {
    out.kind = kind; out.id = id; out.nx = nx; out.ny = ny; out.nz = nz; out.depth = depth; out.t = 0; out.px = px; out.py = py; out.pz = pz;
    return kind;
}

// --- A sphere at a point --------------------------------------------------------------------------------------------

// The contact of the last boxContact / cylContact call (scalars, so a test allocates nothing)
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

/** The same for a vertical cylinder of radius R around (cx, cz) from y0 to y1 (y1 may be Infinity). */
function cylContact(cx, cz, R, y0, y1, x, y, z, r) {
    const dx = x - cx, dz = z - cz, rho = Math.sqrt(dx * dx + dz * dz), ux = rho > 0 ? dx / rho : 1, uz = rho > 0 ? dz / rho : 0;
    const side = rho - R, cap = y < y0 ? y0 - y : y - y1; // how far outside the wall, and outside the nearer end (negative: inside)
    if (side <= 0 && cap <= 0) { // the centre is inside: out through the wall or the nearer end
        const down = y - y0, up = y1 - y;
        if (-side <= down && -side <= up) { _nx = ux; _ny = 0; _nz = uz; _depth = r - side; _px = cx + ux * R; _py = y; _pz = cz + uz * R; }
        else if (up <= down) { _nx = 0; _ny = 1; _nz = 0; _depth = r + up; _px = x; _py = y1; _pz = z; }
        else { _nx = 0; _ny = -1; _nz = 0; _depth = r + down; _px = x; _py = y0; _pz = z; }
        return true;
    }
    const a = side > 0 ? side : 0, b = cap > 0 ? cap : 0, d2 = a * a + b * b;
    if (d2 > r * r) return false;
    const d = Math.sqrt(d2), s = y < y0 ? -1 : 1;
    _nx = ux * a / d; _ny = s * b / d; _nz = uz * a / d; _depth = r - d;
    _px = side > 0 ? cx + ux * R : x; _py = cap > 0 ? (y < y0 ? y0 : y1) : y; _pz = side > 0 ? cz + uz * R : z;
    return true;
}

/**
 * One primitive against a sphere of radius r at (x, y, z): its material (1 soft, 2 hard) on contact, with `out` filled;
 * 0 otherwise, and `out` is left as it was.
 */
export function primitiveHit(prim, x, y, z, r, out) {
    const k = prim.k;
    if (k === 'box') {
        const mn = prim.min, mx = prim.max;
        if (!boxContact(mn[0], mn[1], mn[2], mx[0], mx[1], mx[2], x, y, z, r)) return 0;
    } else if (k === 'ybox') { // in the box's own frame, then the answer turned back
        const c = prim.c, h = prim.half, cos = prim.cos ?? Math.cos(prim.yaw), sin = prim.sin ?? Math.sin(prim.yaw), dx = x - c[0], dz = z - c[2];
        if (!boxContact(-h[0], -h[1], -h[2], h[0], h[1], h[2], dx * cos - dz * sin, y - c[1], dx * sin + dz * cos, r)) return 0;
        const nx = _nx, nz = _nz, px = _px, pz = _pz;
        _nx = nx * cos + nz * sin; _nz = nz * cos - nx * sin;
        _px = c[0] + px * cos + pz * sin; _py += c[1]; _pz = c[2] + pz * cos - px * sin;
    } else if (k === 'cyl') {
        if (!cylContact(prim.cx, prim.cz, prim.r, prim.y0, prim.y1, x, y, z, r)) return 0;
    } else if (k === 'sph') {
        const c = prim.c, dx = x - c[0], dy = y - c[1], dz = z - c[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > prim.r + r) return 0;
        if (d > 0) { _nx = dx / d; _ny = dy / d; _nz = dz / d; } else { _nx = 0; _ny = 1; _nz = 0; }
        _depth = prim.r + r - d; _px = c[0] + _nx * prim.r; _py = c[1] + _ny * prim.r; _pz = c[2] + _nz * prim.r;
    } else return 0;
    return mark(out, prim.m, prim.id, _nx, _ny, _nz, _depth, _px, _py, _pz);
}

// --- That sphere moved along a segment ------------------------------------------------------------------------------

let _t0 = 0, _t1 = 1; // the part of the segment still inside every slab clipped so far
/** Narrow [_t0, _t1] to where a + t·d lies in [lo, hi]; false when nothing is left. */
function clip(a, d, lo, hi) {
    if (d === 0) return a >= lo && a <= hi;
    let ta = (lo - a) / d, tb = (hi - a) / d;
    if (ta > tb) { const s = ta; ta = tb; tb = s; }
    if (ta > _t0) _t0 = ta;
    if (tb < _t1) _t1 = tb;
    return _t0 <= _t1;
}
/** Narrow [_t0, _t1] to where (ox + t·dx, oz + t·dz) lies within R of the origin; false when nothing is left. */
function clipDisc(ox, oz, dx, dz, R) {
    const A = dx * dx + dz * dz, C = ox * ox + oz * oz - R * R;
    if (A === 0) return C <= 0;
    const B = ox * dx + oz * dz, disc = B * B - A * C;
    if (disc < 0) return false;
    const s = Math.sqrt(disc), ta = (-B - s) / A, tb = (-B + s) / A;
    if (ta > _t0) _t0 = ta;
    if (tb < _t1) _t1 = tb;
    return _t0 <= _t1;
}

// The shape the root search measures the distance to: a box (_sa.._sf = min, max) or a cylinder (cx, cz, R, y0, y1)
let _shape = 0, _sa = 0, _sb = 0, _sc = 0, _sd = 0, _se = 0, _sf = 0;
function shapeDist(x, y, z) {
    if (_shape === 0) {
        const dx = x < _sa ? _sa - x : x > _sd ? x - _sd : 0, dy = y < _sb ? _sb - y : y > _se ? y - _se : 0, dz = z < _sc ? _sc - z : z > _sf ? z - _sf : 0;
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }
    const ox = x - _sa, oz = z - _sb, side = Math.sqrt(ox * ox + oz * oz) - _sc, cap = y < _sd ? _sd - y : y - _se;
    const a = side > 0 ? side : 0, b = cap > 0 ? cap : 0;
    return Math.sqrt(a * a + b * b);
}
/**
 * The first t in [t0, t1] at which the point a + t·d is within `lim` of the shape, or -1: the distance to a convex shape
 * is convex along a line, so its minimum is closed in on by thirds and the crossing before it bisected. Called only
 * where the point at t0 is farther than lim. `len`: the segment's length (the distance changes by at most len per unit t).
 */
function firstWithin(ax, ay, az, dx, dy, dz, t0, t1, lim, len) {
    let lo = t0, hi = t1, far = t0, near = -1;
    for (let i = 0; i < 60 && near < 0; i++) {
        const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3;
        const f1 = shapeDist(ax + dx * m1, ay + dy * m1, az + dz * m1);
        if (f1 <= lim) { near = m1; break; }
        const f2 = shapeDist(ax + dx * m2, ay + dy * m2, az + dz * m2);
        if (f2 <= lim) { far = m1; near = m2; break; }
        if ((f1 < f2 ? f1 : f2) - lim > len * (hi - lo)) return -1; // too far to come within lim anywhere in between
        if (f1 < f2) hi = m2; else { lo = m1; far = m1; }
    }
    if (near < 0) return -1;
    for (let i = 0; i < 48; i++) { // far is outside, near inside: close in on the crossing
        const mid = (far + near) / 2;
        if (shapeDist(ax + dx * mid, ay + dy * mid, az + dz * mid) <= lim) near = mid; else far = mid;
    }
    return near;
}

/** A sphere of radius r moved from a along d against the box min..max: the fraction of its first contact, or -1. */
function sweepBox(x0, y0, z0, x1, y1, z1, ax, ay, az, dx, dy, dz, r) {
    _t0 = 0; _t1 = 1;
    if (!clip(ax, dx, x0 - r, x1 + r) || !clip(ay, dy, y0 - r, y1 + r) || !clip(az, dz, z0 - r, z1 + r)) return -1;
    const t0 = _t0, t1 = _t1;
    _shape = 0; _sa = x0; _sb = y0; _sc = z0; _sd = x1; _se = y1; _sf = z1;
    if (shapeDist(ax + dx * t0, ay + dy * t0, az + dz * t0) <= r + EPS) return t0; // through a face of the grown box: the contact
    return r > 0 ? firstWithin(ax, ay, az, dx, dy, dz, t0, t1, r, Math.sqrt(dx * dx + dy * dy + dz * dz)) : -1; // through its corner: the rounded edge is farther in, or missed
}
/** The same against a vertical cylinder (y1 may be Infinity). */
function sweepCyl(cx, cz, R, y0, y1, ax, ay, az, dx, dy, dz, r) {
    _t0 = 0; _t1 = 1;
    if (!clip(ay, dy, y0 - r, y1 + r) || !clipDisc(ax - cx, az - cz, dx, dz, R + r)) return -1;
    const t0 = _t0, t1 = _t1;
    _shape = 1; _sa = cx; _sb = cz; _sc = R; _sd = y0; _se = y1;
    if (shapeDist(ax + dx * t0, ay + dy * t0, az + dz * t0) <= r + EPS) return t0;
    return r > 0 ? firstWithin(ax, ay, az, dx, dy, dz, t0, t1, r, Math.sqrt(dx * dx + dy * dy + dz * dz)) : -1; // past the rim's corner
}
/** The same against one primitive. */
function sweepPrim(prim, ax, ay, az, dx, dy, dz, r) {
    const k = prim.k;
    if (k === 'box') {
        const mn = prim.min, mx = prim.max;
        return sweepBox(mn[0], mn[1], mn[2], mx[0], mx[1], mx[2], ax, ay, az, dx, dy, dz, r);
    }
    if (k === 'ybox') {
        const c = prim.c, h = prim.half, cos = prim.cos ?? Math.cos(prim.yaw), sin = prim.sin ?? Math.sin(prim.yaw), ox = ax - c[0], oz = az - c[2];
        return sweepBox(-h[0], -h[1], -h[2], h[0], h[1], h[2], ox * cos - oz * sin, ay - c[1], ox * sin + oz * cos, dx * cos - dz * sin, dy, dx * sin + dz * cos, r);
    }
    if (k === 'cyl') return sweepCyl(prim.cx, prim.cz, prim.r, prim.y0, prim.y1, ax, ay, az, dx, dy, dz, r);
    if (k === 'sph') {
        const c = prim.c, ox = ax - c[0], oy = ay - c[1], oz = az - c[2], R = prim.r + r, C = ox * ox + oy * oy + oz * oz - R * R;
        if (C <= 0) return 0;
        const A = dx * dx + dy * dy + dz * dz, B = ox * dx + oy * dy + oz * dz, disc = B * B - A * C;
        if (A === 0 || B >= 0 || disc < 0) return -1;
        const t = (-B - Math.sqrt(disc)) / A;
        return t <= 1 ? t : -1;
    }
    return -1;
}

/**
 * One primitive against a sphere of radius r moved from a to b: its material on contact, with `out` filled (out.t: the
 * fraction of the first contact; the normal and the touched point there); 0 otherwise, and `out` is left as it was.
 */
export function primitiveSegment(prim, ax, ay, az, bx, by, bz, r, out) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, t = sweepPrim(prim, ax, ay, az, dx, dy, dz, r);
    if (t < 0) return 0;
    const x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
    if (!primitiveHit(prim, x, y, z, r + SLACK, out)) mark(out, prim.m, prim.id, 0, 0, 0, 0, x, y, z);
    out.depth = t > 0 || out.depth < SLACK ? 0 : out.depth - SLACK; // deep only when it starts inside
    out.t = t;
    return prim.m;
}

// --- The fan --------------------------------------------------------------------------------------------------------

/** The fan's angle (radians) at epoch milliseconds tMs: one turn per fan.periodMs, from fan.phase. */
export function fanAngle(tMs, fan) {
    return ((tMs % fan.periodMs) / fan.periodMs) * Math.PI * 2 + fan.phase;
}

/**
 * Is a sphere of radius r at (x, y, z) on a blade, the fan standing at `angle`? Exact in the hub-to-tip annulus and the
 * blade slab: the point's angle about the hub (0 along +z, towards +x) less the fan's, wrapped to one blade pitch,
 * against the blade's half-width as an angle at that radius.
 */
function onBlade(fan, angle, x, y, z, r) {
    const c = fan.c, dy = y - c[1], half = fan.thick / 2;
    if (dy > half + r || dy < -half - r) return false;
    const dx = x - c[0], dz = z - c[2], rho = Math.sqrt(dx * dx + dz * dz);
    if (rho <= fan.hub || rho > fan.tip + r) return false;
    const pitch = Math.PI * 2 / fan.blades;
    let a = Math.atan2(dx, dz) - angle;
    a -= Math.round(a / pitch) * pitch;
    return (a < 0 ? -a : a) * rho <= fan.width / 2 + r;
}

/**
 * The fan against a sphere of radius r at (x, y, z) at epoch ms tMs: 2 (hard) on contact with `out` filled — id 'fan.hub',
 * 'fan.rod' or, for a blade, 'fan' — else 0, and `out` is left as it was. The rod runs up to fan.top (createSolids sets
 * the ceiling), or without end.
 */
export function fanHit(fan, x, y, z, r, tMs, out = _out) {
    const c = fan.c, half = fan.thick / 2;
    if (y < c[1] - half - r) return 0; // under the whole fan
    if (cylContact(c[0], c[2], fan.hub, c[1] - half, c[1] + half, x, y, z, r)) return mark(out, HARD, 'fan.hub', _nx, _ny, _nz, _depth, _px, _py, _pz);
    if (cylContact(c[0], c[2], FAN_ROD_R, c[1], fan.top ?? Infinity, x, y, z, r)) return mark(out, HARD, 'fan.rod', _nx, _ny, _nz, _depth, _px, _py, _pz);
    if (!onBlade(fan, fanAngle(tMs, fan), x, y, z, r)) return 0;
    const up = y >= c[1] ? 1 : -1; // a blade is a thin level slab: out through its nearer face
    return mark(out, HARD, 'fan', 0, up, 0, half + r - up * (y - c[1]), x, c[1] + up * half, z);
}

/** The fan, standing at tMs, against a sphere of radius r moved from a along d: the fraction of the first contact, or -1. */
function sweepFan(fan, ax, ay, az, dx, dy, dz, r, tMs) {
    const c = fan.c, half = fan.thick / 2;
    let best = sweepCyl(c[0], c[2], fan.hub, c[1] - half, c[1] + half, ax, ay, az, dx, dy, dz, r);
    const rod = sweepCyl(c[0], c[2], FAN_ROD_R, c[1], fan.top ?? Infinity, ax, ay, az, dx, dy, dz, r);
    if (rod >= 0 && (best < 0 || rod < best)) best = rod;
    // The blades: only the part of the segment inside the disc's slab and reach can touch one
    _t0 = 0; _t1 = 1;
    if (!clip(ay, dy, c[1] - half - r, c[1] + half + r) || !clipDisc(ax - c[0], az - c[2], dx, dz, fan.tip + r)) return best;
    const t0 = _t0, t1 = best >= 0 && best < _t1 ? best : _t1, angle = fanAngle(tMs, fan);
    if (t0 > t1) return best;
    const n = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy + dz * dz) * (t1 - t0) / BLADE_STEP));
    let before = t0;
    for (let i = 0; i <= n; i++) {
        const t = t0 + (t1 - t0) * i / n;
        if (!onBlade(fan, angle, ax + dx * t, ay + dy * t, az + dz * t, r)) { before = t; continue; }
        let at = t;
        if (i > 0) for (let k = 0; k < 30; k++) { // between the last free sample and this one
            const mid = (before + at) / 2;
            if (onBlade(fan, angle, ax + dx * mid, ay + dy * mid, az + dz * mid, r)) at = mid; else before = mid;
        }
        return best >= 0 && best < at ? best : at;
    }
    return best;
}

// --- Footprints, tops and bounds ------------------------------------------------------------------------------------

/** Is (x, z) inside the primitive's footprint? */
function overFootprint(prim, x, z) {
    const k = prim.k;
    if (k === 'box') return x >= prim.min[0] && x <= prim.max[0] && z >= prim.min[2] && z <= prim.max[2];
    if (k === 'ybox') {
        const cos = prim.cos ?? Math.cos(prim.yaw), sin = prim.sin ?? Math.sin(prim.yaw), dx = x - prim.c[0], dz = z - prim.c[2];
        const lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
        return lx >= -prim.half[0] && lx <= prim.half[0] && lz >= -prim.half[2] && lz <= prim.half[2];
    }
    if (k === 'cyl') return (x - prim.cx) * (x - prim.cx) + (z - prim.cz) * (z - prim.cz) <= prim.r * prim.r;
    if (k === 'sph') return (x - prim.c[0]) * (x - prim.c[0]) + (z - prim.c[2]) * (z - prim.c[2]) <= prim.r * prim.r;
    return false;
}
/** The height of the primitive's top (a sphere's: its highest point, over its whole footprint). */
function topOf(prim) {
    const k = prim.k;
    return k === 'box' ? prim.max[1] : k === 'ybox' ? prim.c[1] + prim.half[1] : k === 'cyl' ? prim.y1 : prim.c[1] + prim.r;
}
/** The primitive's XZ bounding box, written into `b` as [x0, z0, x1, z1]. */
function boundsXZ(prim, b) {
    const k = prim.k;
    if (k === 'box') { b[0] = prim.min[0]; b[1] = prim.min[2]; b[2] = prim.max[0]; b[3] = prim.max[2]; return b; }
    let cx, cz, ex, ez;
    if (k === 'ybox') {
        const cos = Math.abs(Math.cos(prim.yaw)), sin = Math.abs(Math.sin(prim.yaw));
        cx = prim.c[0]; cz = prim.c[2]; ex = prim.half[0] * cos + prim.half[2] * sin; ez = prim.half[0] * sin + prim.half[2] * cos;
    } else if (k === 'cyl') { cx = prim.cx; cz = prim.cz; ex = ez = prim.r; }
    else { cx = prim.c[0]; cz = prim.c[2]; ex = ez = prim.r; }
    b[0] = cx - ex; b[1] = cz - ez; b[2] = cx + ex; b[3] = cz + ez;
    return b;
}

// --- The engine -----------------------------------------------------------------------------------------------------

/**
 * The engine over one authored def (see the module comment). The grid is built here, once; the def is read, never
 * changed (a yaw box and the fan get a private copy carrying what is worked out once: cos and sin, the rod's top).
 */
export function createSolids(def) {
    const rmin = def.room.min, rmax = def.room.max;
    const x0 = rmin[0], y0 = rmin[1], z0 = rmin[2], x1 = rmax[0], y1 = rmax[1], z1 = rmax[2];
    const solids = (def.solids ?? []).map(p => (p.k === 'ybox' ? { ...p, cos: Math.cos(p.yaw), sin: Math.sin(p.yaw) } : p));
    const fan = def.fan ? { ...def.fan, top: y1 } : null;

    // The grid: cell → the indices of the primitives near it, in def.solids order
    const nx = Math.max(1, Math.ceil((x1 - x0) / GRID_CELL)), nz = Math.max(1, Math.ceil((z1 - z0) / GRID_CELL));
    const cells = Array.from({ length: nx * nz }, () => []);
    const col = x => { const i = Math.floor((x - x0) / GRID_CELL); return i < 0 ? 0 : i >= nx ? nx - 1 : i; };
    const row = z => { const j = Math.floor((z - z0) / GRID_CELL); return j < 0 ? 0 : j >= nz ? nz - 1 : j; };
    const b = [0, 0, 0, 0], pad = GRID_PAD + SLACK;
    solids.forEach((prim, i) => {
        boundsXZ(prim, b);
        const i0 = col(b[0] - pad), i1 = col(b[2] + pad), j0 = row(b[1] - pad), j1 = row(b[3] + pad);
        for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) cells[j * nx + k].push(i);
    });
    const seen = new Uint32Array(solids.length); // segment(): the query that last tried each primitive
    let query = 0;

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
    /** The fraction at which the sphere, moved from a along d, first comes within r of the shell (0: it starts there), or -1. */
    function sweepShell(ax, ay, az, dx, dy, dz, r) {
        if (ax - x0 <= r || x1 - ax <= r || ay - y0 <= r || y1 - ay <= r || az - z0 <= r || z1 - az <= r) return 0;
        let t = Infinity, s;
        if (dx < 0) { s = (x0 + r - ax) / dx; if (s < t) t = s; } else if (dx > 0) { s = (x1 - r - ax) / dx; if (s < t) t = s; }
        if (dy < 0) { s = (y0 + r - ay) / dy; if (s < t) t = s; } else if (dy > 0) { s = (y1 - r - ay) / dy; if (s < t) t = s; }
        if (dz < 0) { s = (z0 + r - az) / dz; if (s < t) t = s; } else if (dz > 0) { s = (z1 - r - az) / dz; if (s < t) t = s; }
        return t <= 1 ? t : -1;
    }

    /** Try primitive i at the point: a hard contact is the answer at once; the first soft one is kept in `out`. */
    function tryAt(i, x, y, z, r, out, soft) {
        const k = primitiveHit(solids[i], x, y, z, r, _trial);
        if (k === HARD || (k === SOFT && !soft)) copyHit(out, _trial);
        return k;
    }

    function hit(x, y, z, r, tMs, out = _out) {
        if (shell(x, y, z, r, out)) return HARD;
        if (fan && fanHit(fan, x, y, z, r, tMs, out)) return HARD;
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

    // segment(): the best contact so far — its fraction, material and place in the order shell (-2), fan (-1), primitive i
    let bestT = 0, bestKind = 0, bestAt = 0;
    function offer(t, kind, at) {
        if (t < bestT || (t === bestT && (kind > bestKind || (kind === bestKind && at < bestAt)))) { bestT = t; bestKind = kind; bestAt = at; }
    }
    function sweepCell(cell, ax, ay, az, dx, dy, dz, r) {
        for (let n = 0; n < cell.length; n++) {
            const i = cell[n];
            if (seen[i] === query) continue;
            seen[i] = query;
            const t = sweepPrim(solids[i], ax, ay, az, dx, dy, dz, r);
            if (t >= 0) offer(t, solids[i].m, i);
        }
    }

    function segment(ax, ay, az, bx, by, bz, r, tMs, out = _out) {
        const dx = bx - ax, dy = by - ay, dz = bz - az;
        bestT = Infinity; bestKind = 0; bestAt = 0;
        const ts = sweepShell(ax, ay, az, dx, dy, dz, r);
        if (ts >= 0) offer(ts, HARD, -2);
        if (fan) { const tf = sweepFan(fan, ax, ay, az, dx, dy, dz, r, tMs); if (tf >= 0) offer(tf, HARD, -1); }
        if (r > GRID_PAD) {
            for (let i = 0; i < solids.length; i++) { const t = sweepPrim(solids[i], ax, ay, az, dx, dy, dz, r); if (t >= 0) offer(t, solids[i].m, i); }
        } else {
            // The cells under the path, as far as the shell lets it go: column by column, the rows the path crosses there
            if (++query === 0xffffffff) { seen.fill(0); query = 1; }
            const end = ts >= 0 ? ts : 1, ex = ax + dx * end, ez = az + dz * end;
            const i0 = col(ax < ex ? ax : ex), i1 = col(ax < ex ? ex : ax);
            for (let i = i0; i <= i1; i++) {
                let za = az, zb = ez;
                if (dx !== 0 && i0 !== i1) { // the part of the path inside this column
                    let ta = (x0 + i * GRID_CELL - ax) / dx, tb = (x0 + (i + 1) * GRID_CELL - ax) / dx;
                    if (ta > tb) { const s = ta; ta = tb; tb = s; }
                    if (ta < 0) ta = 0;
                    if (tb > end) tb = end;
                    za = az + dz * ta; zb = az + dz * tb;
                }
                const j0 = row(za < zb ? za : zb), j1 = row(za < zb ? zb : za);
                for (let j = j0; j <= j1; j++) sweepCell(cells[j * nx + i], ax, ay, az, dx, dy, dz, r);
            }
        }
        if (!bestKind) return free(out, 1);
        // Read the winner back at its point: the normal, the touched point, and how deep (a start already inside)
        const t = bestT, x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
        const slack = bestAt === -1 ? 1e-3 : SLACK; // a blade's contact is bisected, not solved
        let ok;
        if (bestAt === -2) ok = shell(x, y, z, r + slack, out);
        else if (bestAt === -1) ok = fanHit(fan, x, y, z, r + slack, tMs, out);
        else ok = primitiveHit(solids[bestAt], x, y, z, r + slack, out);
        if (!ok) mark(out, bestKind, bestAt === -2 ? 'room' : bestAt === -1 ? 'fan' : solids[bestAt].id, 0, 0, 0, 0, x, y, z);
        out.depth = t > 0 || out.depth < slack ? 0 : out.depth - slack; // deep only when it starts inside
        out.kind = bestKind;
        out.t = t;
        return bestKind;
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

    return {
        hit, segment, floorAt,
        fanAngle: tMs => (fan ? fanAngle(tMs, fan) : 0),
        fanHit: (x, y, z, r, tMs, out = _out) => (fan && fanHit(fan, x, y, z, r, tMs, out) ? HARD : free(out)),
    };
}
