/**
 * What the co-pilot knows about Grandpa's field (toybox/copilotHints.js): the lanes up and down a plot, when a tool goes down or
 * out, whom to honk at, and how a rope is pulled: easing off while it is red. Machines without a gun: the key is the tool, the horn or the gas.
 */
import { groundLevel } from '../../config.js';
import { rig } from '../../player/vehicles/farm.js';
import { CART, CELL, STRIP, TURNIP, WAGON, WHEAT } from '../rooms/fieldMap.js';

const [X, Z] = TURNIP, _to = new THREE.Vector3(), _h = new THREE.Vector3(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (x, z) => Math.hypot(x - rig.t.x, z - rig.t.z);
let plot = null, way = [], next = 0, pours = false;

const go = (x, z, near = 1, key = null) => ({ to: _to.set(x, groundLevel + 12, z), near, straight: true, act: key ?? 'boost', ready: true, tap: !!key });
/** There already: it stands still (easing off a rope, pouring grain). */
const stay = (key = null) => go(rig.t.x, rig.t.z, 60, key);
const tool = on => (rig.tool === on ? null : 'missile');
/** Up and down a plot, `wide` apart. */
function lanes(o, wide, from) {
    if (plot !== o) {
        plot = o; way = []; next = 0; const x0 = o.x0, w = o.nx * CELL, z0 = o.z0 + 10, z1 = o.z0 + o.nz * CELL - 10, n = Math.ceil(w / wide);
        for (let k = 0; k < n; k++) { const q = (k + 0.5) / n, x = from > 0 ? x0 + w * q : x0 + w * (1 - q); way.push(...(k % 2 ? [[x, z1], [x, z0]] : [[x, z0], [x, z1]])); }
    }
    if (far(...way[next % way.length]) < 34) next++;
    return way[next % way.length];
}
const round = (r, key = null) => { const a = Math.atan2(rig.t.x - X, rig.t.z - Z) + 0.55; return { ...go(X + Math.sin(a) * r, Z + Math.cos(a) * r, 8, key), heads: far(X, Z) < 300 }; };
/** Pulls whatever hangs on the rope away from (x, z). */
const pull = (tow, x, z, key = null) => { if (tow.holds && tow.strain > 0.2) return stay(key); const a = Math.atan2(rig.t.x - x, rig.t.z - z); return go(x + Math.sin(a) * 400, z + Math.cos(a) * 400, 1, key); };

export default {
    plough: () => go(...lanes(STRIP, 62, -1), 1, tool(true)),
    harvest({ stage }) {
        if (stage.full() || (stage.enough() && stage.tank() > 0)) pours = true; else if (stage.tank() < 1) pours = false;
        if (pours) { const x = WAGON.x - 60, z = WAGON.z + 62; return far(x, z) < 34 ? stay(tool(true)) : go(x, z); }
        return go(...lanes(WHEAT, 84, 1), 1, stage.boars.some(b => b.mode === 'snort') ? 'fire' : tool(false));
    },
    mud({ stage }) {
        const on = stage.on(), o = on ?? stage.left()[0]; if (!o) return null;
        return on ? pull(stage.tow, on.x, on.z) : go(o.x, o.z, 74);
    },
    boss({ stage, run }) {
        const boss = stage.boss, now = boss?.now, phase = boss?.fight?.index, a = Math.atan2(rig.t.x - X, rig.t.z - Z); if (!now) return null;
        if (phase === 0) { // round her twice, then whatever is left standing
            const g = run.room.field.weeds.grid; if (g.share < 0.62) return round(g.share < 0.42 ? 192 : 122);
let inner = 0, outer = 0; for (let i = 0; i < g.nx * g.nz; i++) { if (!g.open(i)) continue; const x = g.x(i) - X, z = g.z(i) - Z, on = wrap(Math.atan2(x, z) - a); if (on > 0.3 && on < 2.4) { if (Math.hypot(x, z) < 157) inner++; else outer++; } }
            return round(inner > outer ? 122 : 192); // (on wheels it cannot cut across to one tuft: it goes round where more of them stand ahead)
        }
        if (phase === 1) return round(145, tool(true));
        if (phase === 2) return now.hitched ? pull(now.tow, X, Z, now.stalled ? 'fire' : null) : go(X, Z, 60);
        if (now.mode === 'held') { const h = rig.spot(56, _h); return go(CART.x - 30, CART.z, 30, Math.hypot(h.x - CART.x, h.z - CART.z) < 85 ? tool(true) : null); }
        if (now.mode !== 'run') return stay();
        return go(now.at.x, now.at.z, 4, tool(true) ?? (far(now.at.x, now.at.z) < 170 && !now.deaf ? 'fire' : null));
    },
};
