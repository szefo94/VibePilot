/**
 * What the co-pilot knows about the snowed-in estate (toybox/copilotHints.js): where to clear, when the blade goes down or up, and to
 * which side it is set (`side`, player/vehicles/plough.js), so that whoever plays only has to drive. tests/helpers/snowDriver.mjs drives
 * by the same head, with the keys a player has.
 */
import { groundLevel } from '../../config.js';
import { rig } from '../../player/vehicles/plough.js';
import { BENDS, GRITTER, LAMPS, SALT, runAt } from '../rooms/snowMap.js';

const _to = new THREE.Vector3(), _p = {}, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (x, z) => Math.hypot(x - rig.t.x, z - rig.t.z);
/** Drive there, the blade down or up, and set to that side. */
const go = (x, z, side = 0, down = true, near = 1) => ({ to: _to.set(x, groundLevel + 12, z), near, straight: true, act: rig.down === down ? 'boost' : 'fire', ready: true, tap: rig.down !== down, side });
const stay = (side, down = rig.down) => go(rig.t.x, rig.t.z, side, down, 60);
/** Round a point, `dir` 1: to the right of whoever stands in it. `out` 1 throws away from it, −1 onto it, 0 pushes. */
const round = (x, z, r, dir, out, down = true) => { const a = Math.atan2(rig.t.x - x, rig.t.z - z) + dir * Math.min(1, 46 / r), q = Math.max(r, far(x, z) - 24); return { ...go(x + Math.sin(a) * q, z + Math.cos(a) * q, dir * out, down), heads: true }; }; // (from farther out it winds its way in: on wheels it cannot turn off sharply at the circle)
const WAY = [[420, -480], [0, -480], [-480, -480], [-630, -390], [SALT.x, -200], [SALT.x, -20]];
let of = null, at = 0, push = null, lane = null;
/** A new stage: nothing is begun yet. */
const fresh = stage => { if (of !== stage) { of = stage; at = 0; push = lane = null; } };
/** To a point near the roundabout: along it, for in its middle somebody stands, and houses stand round it. */
const along = (x, z, side, down, men = []) => { const h = Math.atan2(x - rig.t.x, z - rig.t.z), by = men.find(m => far(m.x, m.z) < 84 && Math.abs(wrap(Math.atan2(m.x - rig.t.x, m.z - rig.t.z) - h)) < 1.1); if (by) { const q = wrap(h - Math.atan2(rig.t.x - by.x, rig.t.z - by.z)); return round(by.x, by.z, 74, q < 0 && q > -2.5 ? -1 : 1, side, down); } const a = Math.atan2(rig.t.x, rig.t.z), b = wrap(Math.atan2(x, z) - a); return Math.hypot(rig.t.x, rig.t.z) < 420 && Math.abs(b) > 0.45 ? round(0, 0, 186, Math.sign(b), side, down) : go(x, z, side, down); };

export default {
    dig({ stage }) {
        fresh(stage); const { gritter } = stage.estate;
        if (!gritter.free) { if (far(GRITTER.x, GRITTER.z) < 130) { const { snow } = stage.estate, { x, z } = GRITTER; return round(x, z, snow.mean(x, z, 80, 64) > snow.mean(x, z, 64, 34) + 1 ? 78 : 58, 1, 1); } return rig.t.z < -520 && rig.t.x < 300 ? go(70, -490, -1) : go(GRITTER.x - 60, GRITTER.z + 56, rig.t.x < 200 ? -1 : 1); }
        while (at < WAY.length && far(...WAY[at]) < 40) at++; if (at < WAY.length) return go(...WAY[at], 1); return round(SALT.x + 10, 40, 60, -1, 1);
    },
    snowballs({ stage }) {
        fresh(stage); const m = stage.close(); if (!m) return null; if (far(m.x, m.z) < 125) return round(m.x, m.z, 62, 1, -1); return along(m.x, m.z, 0, false, stage.estate.men.filter(o => o !== m));
    },
    boss({ stage }) {
        fresh(stage); const b = stage.boss, now = b?.now, { snow } = stage.estate; if (!now) return null; const mine = Math.atan2(rig.t.x, rig.t.z), d = Math.hypot(rig.t.x, rig.t.z);
        if (b.fight.index === 0) {
            const gap = wrap(mine - now.a), high = r => { let sum = 0; for (let i = 0; i < 24; i++) sum += Math.min(20, snow.height(Math.sin(i * 0.262) * r, Math.cos(i * 0.262) * r)); return sum; }; if (d > 330) return go(Math.sin(mine) * 190, Math.cos(mine) * 190, 0); // (he runs round with the angle falling)
            if (gap > 0 && gap < 0.95) return stay(-1, true); if (at === 0 && high(120) < 80) at = 1; else if (at === 1 && high(172) < 80) at = 0; return round(0, 0, at ? 160 : 108, -1, 1);
        }
        if (b.fight.index === 1) {
            if (push && push.on && (d < 96 || (push.t += 1) > 420)) push = null;
            if (!push) { let best = -1; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832, s = Math.sin(a), c = Math.cos(a); let sum = -120 * Math.abs(wrap(a - mine - 0.8)); if (LAMPS.some(([x, z]) => Math.abs(x * c - z * s) < 44 && x * s + z * c > 0 && Math.hypot(x, z) < 285)) continue; for (let r = 70; r < 215; r += 10) for (const q of [-22, 0, 22]) sum += Math.min(30, snow.height(s * r + c * q, c * r - s * q)); if (sum > best) { best = sum; push = { a, on: false, t: 0 }; } } }
            const off = wrap(push.a - mine); if (!push.on) { if (Math.abs(off) < 0.14 && d > 215 && Math.cos(mine + Math.PI - rig.t.heading) > 0.8) { push.on = true; } else return Math.abs(off) > 0.9 ? round(0, 0, 205, Math.sign(off), 0, false) : { ...go(Math.sin(push.a) * 262, Math.cos(push.a) * 262, 0, false), rear: 300 }; } // backwards out from him, so that the blade already faces him
            push.low ||= Math.cos(mine + Math.PI - rig.t.heading) > 0.94; const r = Math.max(0, d - 80); return go(Math.sin(push.a) * r, Math.cos(push.a) * r, 0, !!push.low); // (he turns up there first: a blade that is down in the bend throws the snow aside)
        }
        const open = now.mode === 'home' ? -1 : now.open; if (open === undefined || open < 0) return stay(0);
        const w = BENDS[open]; if (lane?.open !== open) lane = { open, k: 0, dir: 1, go: false }; const offset = [22, -34, 12, -20][lane.k % 4], from = w.mid - lane.dir * 150, spot = (s, o) => { runAt(s, _p); const c = -Math.cos(_p.h) * w.side, q = Math.sin(_p.h) * w.side; return [_p.x + c * o, _p.z + q * o]; };
        let near = w.mid, least = Infinity; for (let s = w.mid - 200; s <= w.mid + 200; s += 10) { runAt(s, _p); const e = far(_p.x, _p.z); if (e < least) { least = e; near = s; } }
        if (!lane.go) { const [x, z] = spot(from, offset); if (far(x, z) < 34) lane.go = true; else return go(x, z, 0, false); }
        if ((near - w.mid) * lane.dir > 120) { lane.go = false; lane.k++; lane.dir *= -1; }
        const [x, z] = spot(near + lane.dir * 60, offset); return go(x, z, w.side * lane.dir);
    },
};
