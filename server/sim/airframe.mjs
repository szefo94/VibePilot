// The bots' airframe for mid-air collisions on the server (sim/roomSim.mjs collide).
//
// Single-player (entities/rival.js collide) tests an ace's centre (radius 4) and its wingtips (0.8 × wingHalfSpan out
// along its right wing, radius 2.5) against the other aircraft's baked model boxes (combat/hitShapes.js). The server
// has no meshes, so the ace model (entities/models.js aceGeo, scaled × RIVAL.scale) is written down here as five boxes
// in the aircraft's own frame (+Z nose, +X right wing, +Y up): fuselage, wing roots, swept wings, twin fins, tailplanes. A sphere
// round the whole airframe instead would make two bots collide whenever they pass within ~16 units.
//
//   airframeHit(a, b)   does aircraft `a` (centre and wingtips) touch aircraft `b`'s airframe? a, b: { position, quaternion }
import { Quaternion, Vector3 } from '../../three.module.min.js';
import { RIVAL } from '../../src/config.js';

const S = RIVAL.scale;
const box = (x0, y0, z0, x1, y1, z1) => ({ min: new Vector3(x0 * S, y0 * S, z0 * S), max: new Vector3(x1 * S, y1 * S, z1 * S) });
/** The ace model's parts, model units × RIVAL.scale. */
export const AIRFRAME_BOXES = Object.freeze([
    box(-0.85, -0.5, -3.0, 0.85, 0.62, 4.5),  // fuselage with the intakes, nozzles to nose tip
    box(-2.6, -0.25, -2.0, 2.6, 0.1, 1.5),    // delta wing roots
    box(-5.2, -0.25, -2.0, 5.2, 0.1, 0.4),    // delta wings out to the wing-tip rails (the leading edge sweeps back)
    box(-0.85, 0, -3.0, 0.85, 1.95, -1.5),    // twin canted fins
    box(-2.1, -0.15, -3.15, 2.1, 0.1, -2.2),  // tailplanes
]);
const POINTS = [[0, 4], [RIVAL.wingHalfSpan * 0.8, 2.5], [-RIVAL.wingHalfSpan * 0.8, 2.5]]; // [offset along the right wing, radius]
const BOUND = Math.max(...AIRFRAME_BOXES.flatMap(b => [b.min.length(), b.max.length()])); // farthest box corner from the centre
const BROAD = BOUND + RIVAL.wingHalfSpan * 0.8 + 4;

const _inv = new Quaternion(), _right = new Vector3(), _p = new Vector3(), _c = new Vector3();

/** Does aircraft `a` — its centre and wingtips — touch aircraft `b`'s airframe? */
export function airframeHit(a, b) {
    if (a.position.distanceToSquared(b.position) > BROAD * BROAD) return false;
    _right.set(1, 0, 0).applyQuaternion(a.quaternion);
    _inv.copy(b.quaternion).invert();
    for (const [along, r] of POINTS) {
        _p.copy(a.position).addScaledVector(_right, along).sub(b.position).applyQuaternion(_inv); // into b's frame
        for (const { min, max } of AIRFRAME_BOXES) if (_c.copy(_p).clamp(min, max).distanceToSquared(_p) < r * r) return true;
    }
    return false;
}
