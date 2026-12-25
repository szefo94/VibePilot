/**
 * What the co-pilot knows about the frozen pond (toybox/copilotHints.js): how to stop something that glides, how to stand with one's back to a thing, and when to
 * blow. It steers the hovercraft itself (`helm`, player/copilot/steer.js). tests/helpers/pondDriver.mjs drives by the same head, with the keys a player has.
 */
import { groundLevel } from '../../config.js';
import { GEAR, rig } from '../../player/vehicles/hovercraft.js';
import { FLOAT, GOAL, HOLE, POST, onIce } from '../rooms/pondMap.js';

const _to = new THREE.Vector3(), F = groundLevel, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (x, z) => Math.hypot(x - rig.t.x, z - rig.t.z);
/** To (x, z) and stop there, his nose to `face` once he is near (null: where he goes); `blow`: the blower on; `top`: no faster than that; `flow`: go through, do not stop. */
function go(x, z, { face = null, blow = false, top = 3, flow = false } = {}) {
    const { t } = rig, dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 1, v = flow ? top : Math.min(top, Math.sqrt(0.075 * d) * Math.min(1, d / 14)), ax = (dx / d * v - t.vx) * 0.09 + t.vx * GEAR.drag, az = (dz / d * v - t.vz) * 0.09 + t.vz * GEAR.drag, s = Math.sin(t.heading), c = Math.cos(t.heading);
    const nose = face !== null && d < 150 ? face : d > 30 ? Math.atan2(dx, dz) : t.heading, off = wrap(nose - t.heading), steady = clamp((off - t.rate * 10) * 2.4, -1, 1);
    return { to: _to.set(x, F + 12, z), near: 4, straight: true, act: blow ? 'fire' : 'boost', ready: true, tap: blow, helm: { forward: clamp((ax * s + az * c) / GEAR.push, -1, 1), strafe: clamp((-ax * c + az * s) / GEAR.side, -1, 1), turn: -steady }, off: Math.abs(off) };
}
/** With his back to (x, z), `gap` from it on the side of (bx, bz), blowing as soon as he stands right. */
function behind(x, z, bx, bz, gap, { blows = true, loose = 0.4, close = 46 } = {}) {
    const dx = bx - x, dz = bz - z, d = Math.hypot(dx, dz) || 1, sx = x + dx / d * gap, sz = z + dz / d * gap, face = Math.atan2(dx, dz), { t } = rig, on = far(sx, sz) < close && Math.abs(wrap(face - t.heading)) < loose;
    return round(sx, sz, x, z, gap * 0.72, { face, blow: blows && on });
}
/** To (gx, gz), but not through (x, z): past it on the shorter side. */
function round(gx, gz, x, z, r, more) {
    const { t } = rig, dx = gx - t.x, dz = gz - t.z, d = Math.hypot(dx, dz) || 1, k = ((x - t.x) * dx + (z - t.z) * dz) / d; if (k > 0 && k < d) { const u = ((x - t.x) * dz - (z - t.z) * dx) / d; if (Math.abs(u) < r) { const s = u > 0 ? -1 : 1, px = x + dz / d * s * (r + 40), pz = z - dx / d * s * (r + 40); return go(px, pz, { flow: true, top: 2.2 }); } }
    return go(gx, gz, more);
}

export default {
    lanterns({ stage }) {
        const l = stage.next(); if (!l) return null; let bx = rig.t.x, bz = rig.t.z; if (far(l.x, l.z) < 40 || onIce(l.x + (bx - l.x) / far(l.x, l.z) * 120, l.z + (bz - l.z) / far(l.x, l.z) * 120) > 0.86) { bx = 0; bz = 0; } return behind(l.x, l.z, bx, bz, 92);
    },
    match({ stage }) {
        const { puck } = stage.site; if (!puck.on) return go(-60, 0, { face: -Math.PI / 2 }); const px = puck.x + puck.vx * 14, pz = puck.z + puck.vz * 14; if (px > GOAL.x + 4) return behind(px, pz, px + 60, pz * 1.4, 88); // (beside or behind the goal: out from there first)
        const gx = GOAL.x + 20 - px, gz = -pz, d = Math.hypot(gx, gz) || 1; return behind(px, pz, px - gx / d * 100, pz - gz / d * 100, 84, { close: 60, loose: 0.45 });
    },
    boss({ stage }) {
        const b = stage.boss, now = b?.now; if (!now) return null; const { t } = rig, a = t.heading;
        if (b.fight.index === 0) {
            const r = now.ring, stone = now.stone(); if (now.mode === 'stays' && far(r.x, r.z) < 100) { const out = Math.hypot(t.vx, t.vz) > 0.8 ? Math.atan2(t.vx, t.vz) : a; const x = r.x + Math.sin(out) * 170, z = r.z + Math.cos(out) * 170; return onIce(x, z) < 0.9 ? go(x, z, { flow: true }) : go(0, 0, { flow: true }); } return stone ? go(stone.x, stone.z) : null;
        }
        if (b.fight.index === 1) {
            const q = Math.atan2(t.x - HOLE.x, t.z - HOLE.z), l = now.leap, c = l && (now.mode === 'warns' || now.mode === 'flies') ? (Math.cos(q - l.a - Math.PI / 2) > 0 ? l.a + Math.PI / 2 : l.a - Math.PI / 2) : q; return go(HOLE.x + Math.sin(c) * 126, HOLE.z + Math.cos(c) * 126, { face: wrap(c), blow: now.mode === 'flies' && l.k > 0.12, top: 2.4 });
        }
        if (now.mode === 'waits') return go(FLOAT.x, FLOAT.z); if (now.mode === 'winds') { const at = Math.atan2(t.x - POST.x, t.z - POST.z), s = t.x > POST.x + 40 && now.turns < 0.1 ? -1 : rigSide(now), q = at + s * 0.62; return go(POST.x + Math.sin(q) * 104, POST.z + Math.cos(q) * 104, { flow: true, top: 1.9 }); }
        const { x, z } = now.fish, dx = x - HOLE.x, dz = z - HOLE.z; if (now.mode === 'pulls') return behind(x, z, x + dx, z + dz, 150, { blows: false }); if (now.mode === 'free') return behind(x, z, x + dx, z + dz, 96, { close: 80, loose: 0.6 }); return go(t.x, t.z);
    },
};
/** Which way round he goes already. */
let last = -1; const rigSide = now => { const v = rig.t, m = (v.x - POST.x) * v.vz - (v.z - POST.z) * v.vx; if (now.turns < 0.1) last = -1; else if (Math.abs(m) > 40) last = m < 0 ? 1 : -1; return last; };
