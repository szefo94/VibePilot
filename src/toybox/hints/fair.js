/** What the co-pilot knows about the church fair (toybox/copilotHints.js): how low the hook hangs, and where to wait for a socket. */
import { groundLevel } from '../../config.js';
import { plane } from '../../player/plane.js';
import { heli } from '../../player/vehicles/heli.js';
import { DUCKS, MERRY, WHEEL } from '../rooms/fairMap.js';

const F = groundLevel, HANG = 46, V = (x, y, z) => new THREE.Vector3(x, y, z), over = (at, up) => V(at.x, at.y + up, at.z), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export default {
    gallery({ stage, b }) { const up = !b.units.some(u => u.hp > 0 && !u.group.userData.duck && flat(u.group.position, plane.position) < 380) && stage.ducks.up().find(o => o.group.visible); return { to: V(DUCKS.x, F + 150, DUCKS.front - 190), near: 14, ...(up ? { face: up.group.position, unit: up.unit, act: 'fire' } : {}) }; },
    merry({ run, b }) { const { fair } = run.room; if (!b.goal) return null; if (!fair.fuses.some(o => o.held)) return { to: over(b.goal, HANG - 36), near: 1 }; return fair.power ? { to: V(MERRY.x + MERRY.socket, b.goal.y, MERRY.z), near: 1 } : { to: b.goal, near: 1 }; },
    fire({ stage }) { const f = stage.blaze.next(); return stage.blaze.held && f ? { to: over(f.at, 70).add(V(-90, 0, 120)), near: 16, face: f.at, act: 'fire' } : null; },
    floss({ stage }) {
        const { pink } = stage, { bowl } = pink, p = plane.position; if (pink.full()) return { to: over(pink.stand(), HANG), near: 1 }; if (flat(p, bowl) >= 110) return { to: over(bowl, HANG + 14).add(V(-60, 0, 0)), near: 4 };
        const a = Math.atan2(p.x - bowl.x, p.z - bowl.z) + 0.8; return { to: V(bowl.x + Math.sin(a) * 58, bowl.y + HANG + 14, bowl.z + Math.cos(a) * 58), near: 1, straight: true };
    },
    boss({ stage, b }) {
        const { boss } = stage; if (!boss || !b.goal) return null; const i = boss.fight.index, { now } = boss, p = plane.position;
        if (i === 1) return { to: V(b.goal.x, F + WHEEL.y + 178, b.goal.z), near: 2 };
        if (heli.carrying) return { to: V(60, F + 470, -230), near: 4, ...(p.z > WHEEL.z + 60 ? { act: 'bomb', ready: true } : {}) };
        if (now.held) return { to: over(p, 120), near: 1, straight: true, ...(i === 2 && now.warn ? { act: 'bomb', ready: true } : {}) };
        return { to: over(b.goal, HANG + (i === 2 && now.warn ? 60 : 0)), near: 1 };
    },
};
