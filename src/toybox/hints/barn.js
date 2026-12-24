/** What the co-pilot knows about the barn (toybox/copilotHints.js): how to send a round bale where it is wanted. */
import { groundLevel } from '../../config.js';
import { plane } from '../../player/plane.js';
import { tank } from '../../player/vehicles/tank.js';
import { state } from '../../state.js';

const F = groundLevel, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), V = (x, y, z) => new THREE.Vector3(x, y, z);
const nearest = (list, p) => list.reduce((a, b) => (a && far(a, p) <= far(b, p) ? a : b), null), spot = u => u.group.position;
const go = (x, z, near = 12, more = {}) => ({ to: V(x, F + 14, z), near, ...more }), stay = more => ({ to: plane.position, near: 30, ...more });
const WALLS = [[0, -810], [248, -560], [0, -270]]; // the thin place of each straw wall
let side = 1, turned = 0, restless = 0;

/** Behind bale `b`, as seen from (x, z), and a shell into it. */
function cue(b, x, z, back = 84) {
    const t = tank.drive, a = Math.atan2(x - b.x, z - b.z), off = Math.abs(wrap(Math.atan2(b.x - t.x, b.z - t.z) - a)), d = far(b, t);
    if (off < 0.13 && d < 170) return stay({ face: V(b.x, F + 24, b.z), act: 'fire', ready: Math.hypot(b.vx, b.vz) < 0.4 });
    if (d < 120 && off > 0.9) { const way = Math.sign(wrap(Math.atan2(t.x - b.x, t.z - b.z) - (a + Math.PI))) || 1, q = Math.atan2(t.x - b.x, t.z - b.z) - way * 0.8; return go(b.x + Math.sin(q) * 92, b.z + Math.cos(q) * 92, 3, { straight: true }); } // round it, not through it
    return go(b.x - Math.sin(a) * back, b.z - Math.cos(a) * back, 3);
}
const box = (x, z, near) => go(Math.max(-840, Math.min(840, x)), Math.max(430, Math.min(1060, z)), near);

export default {
    maze({ run }) {
        const { barn } = run.room, t = tank.drive, w = WALLS.findIndex((_, i) => !barn.walls.open(i)); if (w < 0 || t.z > WALLS[w][1]) return null;
        const [gx, gz] = WALLS[w], z0 = w ? WALLS[w - 1][1] : -1080; if (t.z < z0) { const hole = barn.walls.columns.filter(c => c.wall === w - 1 && !c.there); return go(hole.reduce((s, c) => s + c.x, 0) / hole.length, z0 + 60, 8); }
        const odd = o => Math.abs(o.x - gx) + (o.z - z0 < 130 ? 700 : 0); // (no room behind it for the tank: rather another one)
        const b = barn.rolls.filter(o => o.z > z0 && o.z < gz).sort((p, q) => odd(p) - odd(q))[0]; if (!b) return null;
        if (Math.hypot(b.vx, b.vz) > 0.3) return stay({});
        if (b.z - z0 < 130) return b.cornered ? go(b.x > gx ? gx - 250 : gx + 250, gz - 100, 20) : cue(b, b.x + (b.x > gx ? 90 : -90), b.z, 72); // along the wall into a corner; left alone there it is back where it came from
        if (Math.abs(b.x - gx) <= 28) return cue(b, b.x, gz, 74);
        const s = Math.sign(b.x - gx); return Math.abs(b.x + s * 70) < 415 ? cue(b, gx, b.z, 72) : cue(b, b.x - s * 60, b.z - 60, 72);
    },
    hens({ stage }) {
        const m = { x: 700, z: 250 }, t = tank.drive, h = stage.flock().sort((p, q) => far(p, m) - far(q, m))[0]; if (!h) return null; const a = Math.atan2(h.x - m.x, h.z - m.z), me = Math.atan2(t.x - h.x, t.z - h.z), off = Math.abs(wrap(me - a));
        if (off < 0.5 || far(h, t) > 190) { const r = off < 0.5 ? 40 : 110; return go(h.x + Math.sin(a) * r, h.z + Math.cos(a) * r, 4); }
        const q = me - Math.sign(wrap(me - a)) * 0.7; return go(h.x + Math.sin(q) * 165, h.z + Math.cos(q) * 165, 4);
    },
    billiards({ stage, run }) {
        const r = stage.rings()[0]; if (!r) return stay({});
        const near = stage.loose(), all = (near.length ? near : run.room.barn.rolls.filter(o => !o.held)).sort((p, q) => far(p, r) - far(q, r)), b = all.find(o => Math.hypot(o.vx, o.vz) < 0.5) ?? (++restless > 240 ? all[0] : null); if (!b) return stay({}); // (one that is wedged in never quite comes to rest)
        if (Math.hypot(b.vx, b.vz) < 0.5) restless = 0; const c = cue(b, r.x, r.z); if (restless > 240) c.ready = true; return c;
    },
    grain({ stage, run }) {
        const t = tank.drive, { barn } = run.room, { train } = barn, units = stage.units(), hatch = units.find(u => u.kind === 'hatch');
        if (t.z < -196 && t.x > -130 && t.x < 90 && (stage.going() || !hatch)) return t.z < -300 ? go(0, -290, 4) : Math.abs(t.x) > 30 && t.z < -225 ? go(0, t.z, 4) : go(t.x < -30 ? t.x + 14 : 10, -150, 4); // out of the gap in the straw
        if (!stage.going()) {
            if (!hatch) return t.x > -200 ? go(-230, -190, 20) : go(-280, 20, 20);
            const at = spot(hatch), there = Math.hypot(t.x - at.x, t.z + 190) < 16; return go(at.x, -190, 12, there ? { face: at, unit: hatch, act: 'missile', ready: state.missileAmmo > 0 } : {});
        }
        const e = train.engine, sits = units.filter(u => u.sits && u.hp > 0), b = train.stopped ?? barn.rolls.find(o => far(o, e) < 420 && Math.abs(wrap(Math.atan2(o.x - e.x, o.z - e.z) - e.yaw)) < 0.3 && far(o, e) > 60);
        if (train.waits) { const q = e.yaw + 0.5, s = Math.sign(wrap(Math.atan2(t.x - e.x, t.z - e.z) - e.yaw)) || 1; return go(e.x + Math.sin(q) * 260 + Math.cos(e.yaw) * s * 60, e.z + Math.cos(q) * 260 - Math.sin(e.yaw) * s * 60, 4); }
        if (sits.length) return null;
        if (b) { if (run.t - turned > 10) { turned = run.t; side = -side; } const q = Math.atan2(b.x - e.x, b.z - e.z) + side * 0.9; return cue(b, b.x + Math.sin(q) * 90, b.z + Math.cos(q) * 90, 78); }
        return go(e.x + Math.sin(e.yaw + 0.9) * 120, e.z + Math.cos(e.yaw + 0.9) * 120, 30);
    },
    boss({ stage, run }) {
        const { boss } = stage; if (!boss) return null; const t = tank.drive, g = boss.body.group.position, yaw = boss.yaw(), d = far(g, t), a = Math.atan2(t.x - g.x, t.z - g.z), off = wrap(a - yaw), mode = boss.mode();
        if (boss.fight.index === 0) { // before him, a little to the side; from his header, away
            const l = nearest(boss.lamps.filter(o => o.alive).map(o => ({ x: o.at.x, z: o.at.z, o })), t)?.o; if (!l) return null; const s = Math.sign(off) || 1, aim = { face: l.at, unit: l.unit, act: 'fire' };
            if (Math.abs(off) < 1.25) return d > 235 && d < 460 ? stay(aim) : d <= 235 ? { ...box(g.x + Math.sin(yaw + s * 1.5) * 330, g.z + Math.cos(yaw + s * 1.5) * 330, 2), ...aim } : { ...box(g.x + Math.sin(yaw + s * 0.7) * 330, g.z + Math.cos(yaw + s * 0.7) * 330, 14), ...aim };
            return box(g.x + Math.sin(yaw + s * 0.7) * 330, g.z + Math.cos(yaw + s * 0.7) * 330, 14);
        }
        if (boss.fight.index === 1) { // a bale between the two of them, and the shell when he comes for it
            const line = o => Math.abs(wrap(Math.atan2(o.x - t.x, o.z - t.z) - Math.atan2(g.x - t.x, g.z - t.z))), r = run.room.barn.rolls.filter(o => o.z > 420 && Math.abs(o.x) < 800 && far(o, g) > 190).sort((p, q) => far(p, t) + line(p) * 90 - far(q, t) - line(q) * 90)[0];
            if (r && far(r, t) < 170 && line(r) < 0.16 && mode !== 'choke') { const now = Math.abs(off) < 0.6 && far(r, g) < 520; if (now || d > 260) return stay({ face: V(r.x, F + 24, r.z), act: 'fire', ready: now }); }
            if ((mode === 'charge' || mode === 'aim' || d < 230) && Math.abs(off) < 0.7 && d < 420) { const s = Math.sign(off) || 1; return { ...box(t.x + Math.cos(yaw) * s * 110, t.z - Math.sin(yaw) * s * 110, 2), ...(d < 230 && mode === 'charge' ? { act: 'flares' } : {}) }; }
            if (r) { const q = Math.atan2(r.x - g.x, r.z - g.z); return box(r.x + Math.sin(q) * 95, r.z + Math.cos(q) * 95, 6); }
            return box(g.x + Math.sin(a + 0.4) * 330, g.z + Math.cos(a + 0.4) * 330, 20);
        }
        const p = boss.unit.group.getWorldPosition(V(0, 0, 0)), q = a + Math.max(-0.6, Math.min(0.6, wrap(yaw + Math.PI - a))), behind = Math.cos(off) < -0.2;
        const r = behind ? 290 : 228; // (he turns, too: close by it is quicker to be round him)
        return { ...box(g.x + Math.sin(q) * r, g.z + Math.cos(q) * r, 12), ...(Math.cos(off) < 0 ? { face: p, unit: boss.unit, act: behind && state.missileAmmo <= 0 ? 'fire' : 'missile' } : {}) };
    },
};
