/**
 * What the co-pilot knows about the cellar railway (toybox/copilotHints.js): how fast to run (`speed`, below 0 backwards; the engine
 * has a foot for it, player/vehicles/train.js) and when the one key throws points or pours sand. Before points that matter it slows
 * time down (`slow`). tests/helpers/railDriver.mjs drives by the same head, with the keys a player has.
 */
import { rig } from '../../player/vehicles/train.js';
import { gap, look } from '../../sim/rails.js';
import { LOOPS } from '../rooms/railwayMap.js';

const FULL = 9, _p = {};
const run = (speed, press = false, slow = false) => ({ speed, act: 'fire', ready: press, tap: true, slow: slow && press });
/** The speed from which one still stops within `d`. */
const until = (d, least = 0) => (d <= 0 ? least : Math.max(least, Math.min(FULL, Math.sqrt(2 * 0.042 * d))));
const ahead = (id, reach = 5200) => look(rig.net, rig.train, 1, reach).nodes.find(q => q.node.id === id)?.d ?? null;
const chased = speed => { const p = rig.pick; return p?.why === 'chaser' && !rig.armed && !p.set ? run(speed, true, true) : run(speed); };
let out = false;
/** Into a dead end by mistake: out of it backwards, and the points back again. */
function lost() {
    const on = rig.train.track.id, p = rig.pick; if (on[0] === 'f') { out = true; return run(-1.7); } if (!out) return null;
    if (p?.node.id[0] === 'F' && p.why !== 'chaser' && p.node.set === 1 && !rig.train.under(p.node)) return run(0, true); if (look(rig.net, rig.train, 1, 60).nodes.some(q => q.node.id[0] === 'F' && q.d < 14)) return run(-1.7); out = false; return null;
}
/** How far the train has still to go until its tail is off those points. */
function off(line, node) { const at = line.near(node); let best = 0, least = Infinity; for (let b = 0; b <= rig.train.length; b += 6) { rig.train.spot(b, _p); const d = Math.hypot(_p.x - at.x, _p.z - at.z); if (d < least) { least = d; best = b; } } return rig.train.length - best + 34; }

export default {
    shunt({ stage, run: r }) {
        const n = stage.next(), line = r.room.rail; if (!n) return null; const mine = rig.pick?.node === n.node;
        if (n.in || (rig.v <= 0 && n.node.set === 1 && rig.train.under(n.node))) { const g = gap(rig.net, rig.train, -1, n.w.train, 500); return run(g === null || g > 70 ? -1.6 : -0.85); }
        if (rig.train.under(n.node)) return run(until(off(line, n.node), 0.5));
        if (n.back !== null && n.back < 160) { if (rig.v > 0.05) return run(0); return n.node.set ? run(-1.6) : run(0, mine, true); }
        return run(until((ahead(n.node.id) ?? 900) + rig.train.length + 30, 0.5));
    },
    timetable({ stage }) {
        const n = stage.next(); if (!n) return null; const astray = lost(); if (astray) return astray; const wrong = ['S1', 'N1'].includes(rig.pick?.node.id) && rig.pick.why === 'ahead' && rig.pick.node.set === 1;
        const s = chased(stage.here() && Math.abs(rig.v) < 0.5 ? 0 : until(n.d + 55, 0.4)); return wrong ? run(s.speed, true) : s;
    },
    boss({ stage, run: r }) {
        const b = stage.boss, now = b?.now, line = r.room.rail; if (!now) return null; const { late } = line, on = rig.train.track.id, astray = lost(); if (astray) return astray;
        if (b.fight.index === 0) return chased(FULL);
        if (b.fight.index === 1) {
            const l = LOOPS.find(q => q.tracks.includes(on)); if (!l) return run(FULL);
            if (now.mode === 'done' || (line.cranes.find(c => c.l === l).full < 1 && now.mode === 'roam')) return run(FULL);
            const p = rig.pick; return run(until((ahead(l.out) ?? 0) - 120), p?.why === 'meets' && p.node.set === l.tracks.indexOf(on), true);
        }
        if (now.mode === 'laps') {
            if ('ox'.includes(on[0])) { if (now.behind) return run(FULL, rig.pick?.node.id === 'OSW' && rig.pick.node.set === 0); return run(now.gap === null ? 0.8 : Math.max(0.4, late.v - (now.gap > 260 ? 1.6 : 0.55))); }
            const p = rig.pick, se = p?.node.id === 'SE'; const d = ahead('SE') ?? 9999; return run(now.good || rig.train.under(rig.net.points.SE) ? FULL : until(d - 70), se && d < 420 && (p.node.set === 1) !== now.good, true);
        }
        if (now.mode === 'tow') { const soon = now.left < now.need + 170; return rig.sand ? run(FULL, soon && !rig.sand.on, true) : run(soon ? -1 : FULL); }
        return run(FULL);
    },
};
