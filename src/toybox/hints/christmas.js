/** What the co-pilot knows about Christmas Eve (toybox/copilotHints.js): the table to land on, the bucket, and how to get at the General and at the cat. */
import { groundLevel } from '../../config.js';
import { plane } from '../../player/plane.js';
import { rope } from '../../player/vehicles/heli.js';

const F = groundLevel, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), over = (at, up) => V(at.x, at.y + up, at.z);
const drop = on => (on ? { act: 'bomb', ready: true } : {});
export default {
    rescue({ stage, b }) { const { pad } = stage.people; return b.goal && flat(b.goal, pad) < 1 ? { to: over(pad, -6), near: 1 } : null; },
    fire({ stage, run, b }) {
        const room = run.room.parlour, p = plane.position; if (!b.goal) return null;
        if (room.fill < 0.95 && flat(p, room.tub) < 90) return { to: room.tub.clone(), near: 2 };
        return { to: b.goal, near: 2, ...drop(room.fill > 0.6 && stage.blaze.lit().some(f => flat(f.at, rope.end) < 24) && Math.abs(p.y - b.goal.y) < 30) };
    },
    boss({ stage, run, b }) {
        const { boss } = stage, room = run.room.parlour, p = plane.position; if (!boss) return null; const g = boss.unit.group.position, i = boss.fight.index, yaw = boss.unit.group.rotation.y;
        if (boss.arm) { // the General
            if (i === 0) { const off = V().subVectors(p, g).setY(0).normalize().add(V(-20 - g.x, 0, -150 - g.z).normalize()).normalize(); return { to: V().copy(g).addScaledVector(off, 260).setY(F + 230), near: 20, face: boss.arm.at, unit: boss.arm.unit, act: 'fire' }; }
            if (i === 1 && !room.golden.some(o => o.held)) return { to: over(b.goal, 40), near: 2 };
            const m = boss.mouth(V()); if (i === 1) { const d = boss.now.open > 0.5 ? 12 : 80; return { to: V(m.x + Math.sin(yaw) * d, m.y + 42, m.z + Math.cos(yaw) * d), near: 2 }; }
            return { to: V(g.x + Math.sin(yaw) * 200, F + 215, g.z + Math.cos(yaw) * 200), near: 15, face: m, unit: boss.unit, act: 'fire' };
        }
        if (i === 1) { // the cat on the table
            const { tub } = room; if (room.fill < 0.25 || (room.fill < 0.95 && flat(p, tub) < 90)) return { to: tub.clone(), near: 2 };
            return { to: over(g, 165), near: 2, ...drop(flat(rope.end, g) < 40) };
        }
        const { lured } = boss.now, { yarn } = room; if (!yarn.held) return { to: over(yarn.at, 48), near: 2 };
        if (i && lured && flat(p, g) > 190) return { to: V(p.x, F + 125, p.z), near: 10 };
        if (!lured) return { to: (i ? (g.z < -120 ? V(-525, 0, -90) : boss.basket.clone()) : V(150, 0, 60)).sub(g).setY(0).setLength(150).add(g).setY(g.y + 150), near: 4 };
        if (i === 0) { const a = Math.atan2(p.x - 150, p.z - 60) + 0.9; return { to: V(150 + Math.sin(a) * 210, F + 125, 60 + Math.cos(a) * 190), near: 4 }; }
        return { to: p.z < 0 && p.x > -490 ? V(-525, F + 125, -90) : V(-535, F + 125, boss.basket.z), near: 4 };
    },
};
