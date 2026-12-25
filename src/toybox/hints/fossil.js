/**
 * What the co-pilot knows about the dig behind the shed (toybox/copilotHints.js): where to stand, where the bucket belongs (`arm`,
 * player/vehicles/excavator.js) and when to press, so that whoever plays only has to drive. tests/helpers/fossilDriver.mjs drives by
 * the same head, with the keys a player has.
 */
import { groundLevel } from '../../config.js';
import { rig } from '../../player/vehicles/excavator.js';
import { BLOCK, LINE, PIT, onLine } from '../rooms/fossilMap.js';

const _to = new THREE.Vector3(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (x, z) => Math.hypot(x - rig.t.x, z - rig.t.z), holds = () => rig.load > 0 || rig.bone !== null;
/** Stand there, the bucket over `arm`; the key is ready as soon as both are so (and `when`). */
function work(x, z, arm, { near = 13, when = true, act = 'fire' } = {}) {
    const there = far(x, z) < near + 5, set = there && !rig.busy && !rig.air && Math.hypot(rig.at.x - arm.x, rig.at.z - arm.z) < 9;
    return { to: _to.set(x, groundLevel + 12, z), near, straight: true, act, ready: act === 'fire' ? set && when : there && when, tap: true, arm };
}
const go = (x, z, near = 6) => ({ to: _to.set(x, groundLevel + 12, z), near, straight: true, act: 'boost', ready: true, tap: false });
/** Round the middle, for there the plaster stands. */
function round(x, z, r) { const a = Math.atan2(rig.t.x - BLOCK.x, rig.t.z - BLOCK.z), b = wrap(Math.atan2(x - BLOCK.x, z - BLOCK.z) - a); if (Math.abs(b) < 0.5) return null; const q = a + Math.sign(b) * 0.45; return go(BLOCK.x + Math.sin(q) * r, BLOCK.z + Math.cos(q) * r); }
let of = null, plan = null, count = 0;
const fresh = key => { if (of !== key) { of = key; plan = null; count = 0; } };

export default {
    ditch({ stage }) {
        fresh(stage); const next = stage.site.next(); if (!holds()) { if (!next) return { act: 'boost', ready: false, tap: true, to: _to.set(rig.t.x, groundLevel + 12, rig.t.z), near: 40 }; plan = { s: Math.max(LINE.from + 8, Math.min(LINE.to - 6, next.s + 14)) }; }
        if (!plan) return null; const stand = onLine(plan.s, -86), dig = onLine(plan.s), tip = onLine(plan.s - 24, -166); return work(stand.x, stand.z, holds() ? tip : dig);
    },
    funnels({ stage }) {
        fresh(stage); if (!plan || plan.o.out) { const o = stage.close(); if (!o) return null; plan = { o, a: Math.atan2(rig.t.x - o.x, rig.t.z - o.z), had: false }; } const { o } = plan, r = PIT.r + 21; if (holds() !== plan.had) { plan.had = holds(); if (!plan.had) count++; }
        const s = Math.sin(plan.a), c = Math.cos(plan.a), side = [0, 0.5, -0.5][count % 3], x = o.x + s * r, z = o.z + c * r; return work(x, z, holds() ? { x: o.x + s * 2, z: o.z + c * 2 } : { x: x + Math.sin(plan.a + side) * 88, z: z + Math.cos(plan.a + side) * 88 }, { near: 5 });
    },
    boss({ stage }) {
        const b = stage.boss, now = b?.now; if (!now) return null; fresh(`${b.fight.index}`);
        if (b.fight.index === 0) {
            const o = now.target(), hit = now.strike; if (!o) return null; if (hit && !hit.stuck && far(hit.x, hit.z) < 62) { const a = Math.atan2(rig.t.x - BLOCK.x, rig.t.z - BLOCK.z); return go(BLOCK.x + Math.sin(a) * 262, BLOCK.z + Math.cos(a) * 262); }
            const s = Math.sin(o.a), c = Math.cos(o.a), x = BLOCK.x + s * 176, z = BLOCK.z + c * 176; if (holds()) return work(rig.t.x, rig.t.z, { x: rig.t.x + s * 90, z: rig.t.z + c * 90 }, { near: 30 }); return round(x, z, 190) ?? work(x, z, o);
        }
        if (b.fight.index === 1) {
            if (!plan) { const a = Math.atan2(rig.t.x - BLOCK.x, rig.t.z - BLOCK.z), s = Math.sin(a), c = Math.cos(a); plan = { hx: BLOCK.x + s * 52, hz: BLOCK.z + c * 52, x: BLOCK.x + s * 138, z: BLOCK.z + c * 138, tx: BLOCK.x + s * 138 + c * 92, tz: BLOCK.z + c * 138 - s * 92 }; }
            const p = now.holes.find(o => Math.hypot(o.x - plan.hx, o.z - plan.hz) < 40); if (holds()) return work(plan.x, plan.z, { x: plan.tx, z: plan.tz }); if (!p) return work(plan.x, plan.z, { x: plan.hx, z: plan.hz });
            const off = Math.abs(wrap(Math.atan2(p.x - now.x, p.z - now.z) - Math.atan2(rig.t.x - now.x, rig.t.z - now.z))); return work(plan.x, plan.z, p, { near: 8, act: 'missile', when: now.mode === 'lap' && off < 0.05 && Math.hypot(p.x - now.x, p.z - now.z) > 110 });
        }
        if (now.put === 3) return null; const s = { x: now.x, z: now.z };
        if (rig.load > 0) return work(rig.t.x, rig.t.z, { x: rig.t.x + 60, z: rig.t.z + 60 }, { near: 40 });
        if (rig.bone === null) { const o = now.wants(); if (!o || o.flying) return null; const d = far(o.x, o.z) || 1; if (d < 100 && d > 52) return work(rig.t.x, rig.t.z, o, { near: 30 }); const k = 84 / d; return go(o.x + (rig.t.x - o.x) * k, o.z + (rig.t.z - o.z) * k, 8); }
        const d = far(s.x, s.z) || 1; if (d < 106 && d > 70) return work(rig.t.x, rig.t.z, s, { near: 30, when: now.still }); return go(s.x + (rig.t.x - s.x) * 92 / d, s.z + (rig.t.z - s.z) * 92 / d, 8);
    },
};
