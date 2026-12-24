/** What the co-pilot knows about the road rug (toybox/copilotHints.js): the run-up to the rulers. */
import { groundLevel } from '../../config.js';
import { tank } from '../../player/vehicles/tank.js';

const F = groundLevel, RULERS = [[-270, -190, -1, 104], [250, -330, 1, 96], [440, -150, -1, 96]]; // [x, z of the foot, up which way along x, how long]
let up = false;
export default {
    jumps({ b }) {
        if (!b.goal) return null; const t = tank.drive, far = r => Math.hypot(r[0] - b.goal.x, r[1] - b.goal.z), [x, z, s, long] = RULERS.reduce((a, r) => (far(a) < far(r) ? a : r)), u = (t.x - x) * s, v = t.z - z;
        if (u < -20 && u > -100 && Math.abs(v) < 12) up = true; else if ((u > 16 && t.y < F + 2) || u < -110) up = false;
        const to = new THREE.Vector3(up ? x + s * 400 : x - s * 75, F + 14, z); return up ? { to, near: 1, straight: true, act: u > long - 22 && u < long ? 'flares' : undefined } : { to, near: 9 };
    },
};
