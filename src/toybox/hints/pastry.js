/**
 * What the co-pilot knows about the pastry board (toybox/copilotHints.js): where the dough is thick, when the full weight goes on or off, how to get behind Zakwas,
 * and where the flour goes. tests/helpers/pastryDriver.mjs drives by the same head, with the keys a player has.
 */
import { groundLevel } from '../../config.js';
import { rig } from '../../player/vehicles/roller.js';
import { BIG, BOWL, CAKE, CUT, FROST, HEAP, PEG, SPOON } from '../rooms/pastryMap.js';

const _to = new THREE.Vector3(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (x, z) => Math.hypot(x - rig.t.x, z - rig.t.z), F = groundLevel;
/** Drive there, with the full weight on or off; `dust`: strew flour on the way. */
const go = (x, z, heavy = false, { near = 6, dust = false, heads = false } = {}) => { const wrong = rig.heavy !== heavy; return { to: _to.set(x, F + 12, z), near, heads, straight: true, act: wrong ? 'missile' : dust ? 'fire' : 'boost', ready: true, tap: wrong || dust, dust: dust && !wrong }; };
/** Whoever has shuttled about in one place for a while goes round the other side of things. */
const jam = { x: 0, z: 0, n: 0, flip: 1 };
const jams = () => { if (far(jam.x, jam.z) > 75) { jam.x = rig.t.x; jam.z = rig.t.z; jam.n = 0; jam.flip = 1; } else if (++jam.n > 200) { jam.n = 0; jam.flip *= -1; } return jam.flip; };
/** Round the bowl and round (x, z), if that is in the way to (gx, gz). */
function round(gx, gz, heavy, more, things = []) {
    const flip = jams();
    for (const o of [{ x: BOWL.x, z: BOWL.z, r: BOWL.r + 48 }, ...things]) {
        const dx = gx - rig.t.x, dz = gz - rig.t.z, d = Math.hypot(dx, dz) || 1, k = ((o.x - rig.t.x) * dx + (o.z - rig.t.z) * dz) / d; if (k < 0 || k > d) continue; const u = ((o.x - rig.t.x) * dz - (o.z - rig.t.z) * dx) / d; if (Math.abs(u) > o.r) continue;
        const s = flip * (o.x > 380 || o.x < -480 ? Math.sign((CAKE.x - o.x) * dz - (CAKE.z - o.z) * dx) || 1 : u > 0 ? -1 : 1); return go(o.x + dz / d * s * (o.r + 20), o.z - dx / d * s * (o.r + 20), heavy, more);
    }
    return go(gx, gz, heavy, more);
}
let of = null, lane = null, aim = null;
const fresh = stage => { if (of !== stage) { of = stage; lane = aim = null; } };
/** Behind p, on the line from him to the goal: a run-up from far back, along the line, and then ahead as fast as it goes. That pushes him there. */
function push(p, gx, gz) {
    const dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, rx = rig.t.x - p.x, rz = rig.t.z - p.z, along = rx * ux + rz * uz, off = rx * uz - rz * ux, head = Math.abs(wrap(Math.atan2(ux, uz) - rig.t.heading)), r = 47 * p.s, back = r + 205;
    if (aim?.p !== p) aim = { p, does: 'comes' }; const line = lead => go(rig.t.x + ux * lead - uz * off * 1.5, rig.t.z + uz * lead + ux * off * 1.5, false, { near: 1, heads: true });
    if (aim.does === 'pushes') { if (along < 0 && Math.abs(off) < 60 && head < 1.1) return line(80); aim.does = 'comes'; }
    if (aim.does === 'lines') { if (along < -r * 0.6 && Math.abs(off) < 30 && head < 0.55) aim.does = 'pushes'; else if (along > -r - 34) aim.does = 'comes'; else return line(70); }
    // It comes to the line beside it, as far as its turn is wide, and so the turn ends on the line
    const lies = (x, z) => Math.abs(x) <= 540 && Math.abs(z) <= 410 && Math.hypot(x - BOWL.x, z - BOWL.z) > BOWL.r + 50, turn = head < 1 ? 0 : 118, own = off < 0 ? -1 : 1, side = [own, -own].find(q => lies(p.x - ux * back + uz * turn * q, p.z - uz * back - ux * turn * q)) ?? 0;
    const bx = Math.max(-540, Math.min(540, p.x - ux * back + uz * turn * side)), bz = Math.max(-410, Math.min(410, p.z - uz * back - ux * turn * side)); if (far(bx, bz) < 40 || along < -back + 50 && Math.abs(off) < 40) { aim.does = 'lines'; return line(70); }
    return round(bx, bz, false, { near: 8 }, [{ x: p.x, z: p.z, r: r + 62 }]);
}
/** Slowly over him, to and fro. */
const over = (p, avoid = []) => { const d = far(p.x, p.z), a = rig.t.heading; if (d < 60) return go(rig.t.x + Math.sin(a) * 90, rig.t.z + Math.cos(a) * 90, true, { near: 1, heads: true }); return round(p.x, p.z, true, { near: 4 }, avoid); };

export default {
    rollout({ stage }) { // in rows from side to side, and a late blister first
        fresh(stage); const { site } = stage, late = site.bubbles.filter(b => b.late).sort((a, b) => far(a.x, a.z) - far(b.x, b.z))[0]; if (late && far(late.x, late.z) < 260) return go(late.x, late.z, false, { near: 1 });
        lane ??= { k: 0, dir: 1, rows: [-232, -76, 80, 236, 2, -154, 158], sweep: 0 }; const l = lane, z = CAKE.z + 10 + l.rows[l.k], half = CAKE.a * Math.sqrt(Math.max(0.1, 1 - (l.rows[l.k] / CAKE.b) ** 2)) - 22;
        if (l.sweep) { if (!aim || far(aim.x, aim.z) < 30 || site.dough.mean(aim.x, aim.z, 40) < 8) { const g = stage.goal(); aim = g ? { x: g.x, z: g.z } : null; } return aim ? go(aim.x, aim.z, true, { near: 1 }) : null; }
        const x = CAKE.x + l.dir * half; if (Math.abs(rig.t.x - x) < 26 && Math.abs(rig.t.z - z) < 40) { l.dir *= -1; if (++l.k >= l.rows.length) { l.k = 0; l.sweep = 1; } return go(rig.t.x, rig.t.z, true, { near: 60 }); }
        const away = z - rig.t.z, ahead = Math.abs(away) > 30 && l.dir * (x - rig.t.x) < half * 0.4 ? rig.t.x - l.dir * 30 : rig.t.x + l.dir * 90; return go(Math.max(-CAKE.a - 40, Math.min(CAKE.a, ahead)), Math.abs(away) > 30 ? rig.t.z + Math.sign(away) * 60 : z, true, { near: 1, heads: true });
    },
    cutters({ stage }) {
        fresh(stage); const { site } = stage, fat = stage.fat()[0]; if (fat) return go(fat.x, fat.z, false, { near: 1 }); const late = site.bubbles.find(b => b.late && far(b.x, b.z) < 170); if (late) return go(late.x, late.z, false, { near: 1 });
        const c = stage.left().sort((a, b) => far(a.x, a.z) - far(b.x, b.z))[0]; if (!c) return null; if (lane?.c && lane.c.mode === 'lies') return beside(lane.c); lane = { c, a: Math.atan2(rig.t.x - c.x, rig.t.z - c.z), k: 0, on: false }; return beside(c);
    },
    boss({ stage }) {
        fresh(stage); const b = stage.boss, now = b?.now, { site } = stage; if (!now) return null; const [p, q] = now.parts, foe = now.foe;
        if (foe && far(foe.x, foe.z) < 34 && foe.t < 40) { const a = rig.t.heading; return go(rig.t.x + Math.sin(a) * 120, rig.t.z + Math.cos(a) * 120, rig.heavy, { near: 1 }); }
        if (b.fight.index === 0) {
            if (now.mode !== 'sits') return go(120, 60, false, { near: 40 }); if (now.frost && !site.window.left) { if (now.far < (lane?.spoon ? 160 : 125)) { lane = { spoon: true }; return round(SPOON.x, SPOON.z - 30, false, { near: 10 }, [{ x: p.x, z: p.z, r: 47 * p.s + 50 }]); } }
            if (now.frost && site.window.left) return go(rig.t.x, rig.t.z, false, { near: 60 }); if (p.s > 1.42 && !lane?.thin || lane?.thin && p.s > 1.12) { lane = { thin: true }; return over(p); } lane = null; return push(p, FROST.x, FROST.z + 20);
        }
        if (b.fight.index === 1) {
            if (now.mode === 'one') { lane = null; return over(p); } if (now.mode !== 'two' || !q) return null; const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, a = Math.atan2(q.x - p.x, q.z - p.z) + Math.PI / 2, s = Math.sin(a), c = Math.cos(a);
            if (rig.flour < 0.06 || lane?.fill && rig.flour < 0.98) { lane = { fill: true }; return round(HEAP.x + 40, HEAP.z + 40, false, { near: 30 }, [p, q].map(o => ({ x: o.x, z: o.z, r: 95 }))); }
            const along = (rig.t.x - mx) * s + (rig.t.z - mz) * c, off = (rig.t.x - mx) * c - (rig.t.z - mz) * s, there = [-24, 0, 24].every(k => site.dough.floured(mx + s * k, mz + c * k) > 0.5);
            if (!lane?.dir) lane = { dir: Math.cos(rig.t.heading - a) > 0 ? 1 : -1 }; if (along * lane.dir > (there ? 110 : 150)) { if (there && Math.abs(off) < 40) return go(rig.t.x, rig.t.z, false, { near: 60 }); lane.dir *= -1; } // (enough flour: he waits at the end of the strip)
            const at = along + 80 * lane.dir; return go(mx + s * at + c * off * 0.2, mz + c * at - s * off * 0.2, false, { near: 1, heads: true, dust: Math.abs(off) < 45 && along * lane.dir > 10 && along * lane.dir < 130 });
        }
        if (now.mode !== 'press') return go(rig.t.x, rig.t.z, false, { near: 60 }); if (now.fitted === 2) return go(PEG.x, PEG.z, false, { near: 8 });
        const o = lane?.p && !lane.p.fits ? lane.p : now.loose(); if (lane?.p !== o) lane = { p: o }; const other = o === p ? q : p; if (o.inside && (Math.hypot(o.x - BIG.x, o.z - BIG.z) < 52 || lane.rolls)) { lane.rolls = true; return over(o); } lane.rolls = false; if (o.flat > 0.45) return go(rig.t.x, rig.t.z, false, { near: 60 }); return push(o, BIG.x + (other?.fits ? Math.sign(BIG.x - other.x || 1) * 26 : 0), BIG.z);
    },
};
/** Past the cutter on both sides until the dough round it is thin, then over its middle. */
function beside(c) {
    if (c.thin) return go(c.x, c.z, true, { near: 1 });
    const l = lane, s = Math.sin(l.a), k = Math.cos(l.a), side = (l.k % 2 ? -1 : 1) * (CUT.r + 48), along = (rig.t.x - c.x) * s + (rig.t.z - c.z) * k, wx = c.x + k * side, wz = c.z - s * side; // (comes from +a, goes to −a, and back; then the next two sides)
    l.dir ??= -1; if (along * l.dir > 86) { l.dir *= -1; l.on = false; if (++l.k % 2 === 0) l.a += 1.1; } const start = { x: wx - s * l.dir * 96, z: wz - k * l.dir * 96 }; if (!l.on) { if (far(start.x, start.z) < 30) l.on = true; else return go(start.x, start.z, far(start.x, start.z) < 60, { near: 1 }); }
    const off = (rig.t.x - wx) * k - (rig.t.z - wz) * s; return go(rig.t.x + s * l.dir * 70 - k * off, rig.t.z + k * l.dir * 70 + s * off, true, { near: 1, heads: true });
}
