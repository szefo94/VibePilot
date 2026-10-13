/**
 * The player's plane against the solid volumes of an authored arena (src/sim/solids.js): the contact shape a human
 * flies, tested on the page every simulated frame (src/player/flight.js) and in plain Node (tests/solids.mjs).
 *
 *   HARD, SOFT   the engine's two materials, passed on: what contactAt returns besides 0 (free)
 *   HUMAN        the shape: a sphere of radius r at the plane's centre and one of radius wingR at each wingtip, wingOut
 *                out along the plane's own x axis (the tips the wing trails are drawn from). 16 u across — a server bot's
 *                shape is 5 / 12 / 3 (server/sim/roomSim.mjs), 30 u across, so a human clears every passage a bot is
 *                routed through (D-05). The server re-checks a human's accepted pose at the centre only, radius 1: a
 *                plane that did not crash here is never downed there
 *   contactAt(S, px, py, pz, qx, qy, qz, qw, tMs, out?)
 *                the worst contact of that shape at position p with orientation q (a unit quaternion), the fan standing
 *                at epoch milliseconds tMs: 0 free · 1 soft · 2 hard. S is the engine (createSolids). Hard beats soft;
 *                among equals the centre is the answer, then the left tip, then the right. `out` is the engine's result
 *                record ({ kind, id, nx, ny, nz, depth, t, px, py, pz }) of the contact that won — the caller's own, else
 *                one module scratch record. Nothing is allocated per call.
 *                A number that is not finite is a hard contact with id 'nan', and the engine is never asked: its grid
 *                lookup throws on a NaN coordinate, and a throw inside the frame loop would stop the game (T-08.1-01).
 *
 *   SOFT_CONTACT what touching something soft costs a human (D-06): hp off, at most once per cdFrames simulated frames;
 *                speed × slow on every touching frame; pushed out until `clear` u clear. The bots' own numbers
 *                (server/sim/roomSim.mjs SOFT_HP, SOFT_CD, SOFT_SLOW and its 0.5 u push), repeated here so that players
 *                and bots feel the same — tests/solids.mjs holds the two sets equal; neither module imports the other
 *   resolveContact(S, contact, px, py, pz, fx, fy, fz, qx, qy, qz, qw, tMs, res)
 *                the answer to a SOFT contact: `contact` is the record contactAt filled for the plane at p with unit
 *                forward f and orientation q. Written into `res`:
 *                  x, y, z      p moved along the contact's normal by its depth + SOFT_CONTACT.clear — and never by more
 *                               than depth + PUSH_MAX, whatever `clear` is tuned to (Pitfall 8)
 *                  fx, fy, fz   f with the part that points into the solid taken away, a unit vector again (the nose
 *                               slides along the surface). A forward that points away is left alone; one that points
 *                               straight in has nothing left along the surface and is kept
 *                  hard         is the shape, at the pushed point with the same q, in something HARD? One re-test and
 *                               no second push: a plane pushed out of bedding into a bed frame crashes, it is not
 *                               passed back and forth (T-08.1-08). The caller crashes on it
 *                The HP cost, its cooldown and the slow-down are the caller's (they are state; this module has none).
 *   cameraBoom(S, px, py, pz, cx, cy, cz, tMs, res)
 *                the chase camera's boom: a sphere of radius BOOM_R swept from the plane p to the wanted camera point c.
 *                Free: res.x, y, z = c and false. Blocked: the camera is put on that line, BOOM_R short of the first
 *                contact but never closer to the plane than BOOM_MIN (nor beyond c), and true. So the camera stays in
 *                the room and out of the furniture. A number that is not finite: c, false, and the engine is not asked.
 *   losFrom(S, px, py, pz, fx, fy, fz, tx, ty, tz, tMs)
 *                can the plane at p, nose along the unit vector f, see the point t? True when a sphere of radius LOS_R
 *                swept from p + f × LOS_AHEAD to t touches nothing, hard or soft (bedding hides a target as a desk
 *                does). The line starts ahead of the nose so that it never starts inside the probe's reach of the
 *                surface the plane is pulling away from (Pitfall 9); a target within LOS_AHEAD of that start is seen.
 *                A number that is not finite is "not seen", and the engine is not asked.
 *
 * What a contact costs is the caller's business: src/player/flight.js crashes on a hard one and answers a soft one
 * with resolveContact; src/player/camera.js shortens its offset with cameraBoom.
 * Time is always an argument (tMs): this module never reads a clock.
 * src/sim is DOM-free (ESLint enforces it): no browser globals, imports only ./*.js, ../config.js and
 * ../../three.module.min.js, so plain Node can import it.
 */
import { HARD, SOFT } from './solids.js';

export { HARD, SOFT };
export const HUMAN = Object.freeze({ r: 3, wingOut: 6, wingR: 2 });
export const SOFT_CONTACT = Object.freeze({ hp: 8, cdFrames: 30, slow: 0.6, clear: 0.5 });

/** The most a soft contact may move the plane beyond the contact's own depth (Pitfall 8). */
const PUSH_MAX = 0.5;
/** The camera boom: its sphere's radius, and the nearest the camera is ever put to the plane. */
const BOOM_R = 1.5, BOOM_MIN = 2;
/** The line of sight: how far ahead of the plane's centre it starts, and its sphere's radius. */
const LOS_AHEAD = 4, LOS_R = 1;

const blank = () => ({ kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 });
const _out = blank(), _tip = blank(); // the default result record, and the one a wingtip is tried into
const _again = blank(), _ray = blank(); // resolveContact's re-test, and the boom's and the line of sight's segment

function copyHit(to, from) {
    to.kind = from.kind; to.id = from.id; to.nx = from.nx; to.ny = from.ny; to.nz = from.nz;
    to.depth = from.depth; to.t = from.t; to.px = from.px; to.py = from.py; to.pz = from.pz;
}

export function contactAt(S, px, py, pz, qx, qy, qz, qw, tMs, out = _out) {
    if (!(Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz) && Number.isFinite(qx) && Number.isFinite(qy)
        && Number.isFinite(qz) && Number.isFinite(qw) && Number.isFinite(tMs))) {
        out.kind = HARD; out.id = 'nan'; out.nx = out.ny = out.nz = 0; out.depth = 0; out.t = 0; out.px = out.py = out.pz = 0;
        return HARD;
    }
    let worst = S.hit(px, py, pz, HUMAN.r, tMs, out);
    if (worst === HARD) return HARD;
    // The plane's own x axis in the world: (1, 0, 0) turned by q — the first column of q's rotation matrix
    const ax = 1 - 2 * (qy * qy + qz * qz), ay = 2 * (qx * qy + qz * qw), az = 2 * (qx * qz - qy * qw);
    for (let side = -1; side <= 1; side += 2) { // the left tip (−x), then the right
        const d = side * HUMAN.wingOut, kind = S.hit(px + ax * d, py + ay * d, pz + az * d, HUMAN.wingR, tMs, _tip);
        if (kind > worst) { copyHit(out, _tip); worst = kind; }
        if (worst === HARD) return HARD;
    }
    return worst;
}

export function resolveContact(S, contact, px, py, pz, fx, fy, fz, qx, qy, qz, qw, tMs, res) {
    const nx = contact.nx, ny = contact.ny, nz = contact.nz;
    const push = Math.min(contact.depth + SOFT_CONTACT.clear, contact.depth + PUSH_MAX);
    res.x = px + nx * push; res.y = py + ny * push; res.z = pz + nz * push;
    // The forward less its part into the solid (the normal points out of it)
    const dot = fx * nx + fy * ny + fz * nz, into = dot < 0 ? dot : 0;
    const rx = fx - nx * into, ry = fy - ny * into, rz = fz - nz * into, len = Math.sqrt(rx * rx + ry * ry + rz * rz);
    if (len > 1e-6) { res.fx = rx / len; res.fy = ry / len; res.fz = rz / len; }
    else { res.fx = fx; res.fy = fy; res.fz = fz; } // straight in: nothing is left along the surface
    res.hard = contactAt(S, res.x, res.y, res.z, qx, qy, qz, qw, tMs, _again) === HARD; // a pose that is not finite is hard too
    return res;
}

export function cameraBoom(S, px, py, pz, cx, cy, cz, tMs, res) {
    res.x = cx; res.y = cy; res.z = cz;
    if (!(Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz) && Number.isFinite(cx) && Number.isFinite(cy)
        && Number.isFinite(cz) && Number.isFinite(tMs))) return false;
    if (S.segment(px, py, pz, cx, cy, cz, BOOM_R, tMs, _ray) === 0) return false;
    const dx = cx - px, dy = cy - py, dz = cz - pz, len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (!(len > 0)) return false;
    const d = Math.min(len, Math.max(BOOM_MIN, _ray.t * len - BOOM_R)), k = d / len;
    res.x = px + dx * k; res.y = py + dy * k; res.z = pz + dz * k;
    return true;
}

export function losFrom(S, px, py, pz, fx, fy, fz, tx, ty, tz, tMs) {
    const ax = px + fx * LOS_AHEAD, ay = py + fy * LOS_AHEAD, az = pz + fz * LOS_AHEAD;
    if (!(Number.isFinite(ax) && Number.isFinite(ay) && Number.isFinite(az) && Number.isFinite(tx) && Number.isFinite(ty)
        && Number.isFinite(tz) && Number.isFinite(tMs))) return false;
    const dx = tx - ax, dy = ty - ay, dz = tz - az;
    if (dx * dx + dy * dy + dz * dz <= LOS_AHEAD * LOS_AHEAD) return true;
    return S.segment(ax, ay, az, tx, ty, tz, LOS_R, tMs, _ray) === 0;
}
