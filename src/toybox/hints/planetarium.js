/** What the co-pilot knows about the planetarium (toybox/copilotHints.js): iron meteors are pushed from within, and the hole takes the shots meant for the switches. */
import { plane } from '../../player/plane.js';

const to = new THREE.Vector3(), flat = v => Math.hypot(v.x, v.z), nearest = list => list.reduce((a, b) => (a && a.group.position.distanceTo(plane.position) <= b.group.position.distanceTo(plane.position) ? a : b), null);
export default {
    meteors({ stage }) {
        const u = nearest(stage.units().filter(o => o.iron)); if (!u) return null; const g = u.group.position, p = plane.position, d = g.distanceTo(p);
        if (d < 230 && flat(p) < flat(g) - 0.6 * d) return null; // well inside of it: fire
        return { to: to.copy(g).multiplyScalar(Math.max(0.2, 1 - 130 / Math.max(1, flat(g)))).setY(g.y + 10), near: 12 };
    },
    boss: ({ stage, b }) => (stage.boss?.fight.index === 1 && stage.boss.trigger() ? { to: b.goal, near: 10 } : null),
};
