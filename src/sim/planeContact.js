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
 * What a contact costs is the caller's business: src/player/flight.js crashes on a hard one.
 * src/sim is DOM-free (ESLint enforces it): no browser globals, imports only ./*.js, ../config.js and
 * ../../three.module.min.js, so plain Node can import it.
 */
import { HARD, SOFT } from './solids.js';

export { HARD, SOFT };
export const HUMAN = Object.freeze({ r: 3, wingOut: 6, wingR: 2 });

const blank = () => ({ kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 });
const _out = blank(), _tip = blank(); // the default result record, and the one a wingtip is tried into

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
