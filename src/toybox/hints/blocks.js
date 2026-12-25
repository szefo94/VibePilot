/**
 * What the co-pilot knows about the block corner (toybox/copilotHints.js): from where the ball reaches a wall, how high it belongs (`arm`,
 * player/vehicles/wrecker.js), how long to hold the key and when to let go. tests/helpers/blocksDriver.mjs drives by the same head, with the keys a
 * player has. The one key is held while `ready` says so: it pulls the ball back, and as soon as the hint lets go, the ball swings.
 */
import { groundLevel } from '../../config.js';
import { BOOM, rig } from '../../player/vehicles/wrecker.js';
import { S } from '../../sim/blocks.js';
import { BRIDGE, LAND, RIVER } from '../rooms/blocksMap.js';
import { SWAY } from '../rooms/blocksScraper.js';

const _to = new THREE.Vector3(), OUT = BOOM.out, REACH = 146, far = (o, p = rig.t) => Math.hypot(o.x - p.x, o.z - p.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), nearest = list => list.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
/** What stands about: every house that still has something of itself on the ground, as [x, z, r]. */
const solids = site => site.yard.houses.filter(h => ['stand', 'topple'].includes(h.mode) && h.cells.size && !(h === site.scraper && site.boss?.mode === 'flat')).map(h => { let r = 0; for (const c of h.cells.values()) if (c.k < 3) { const o = site.yard.at(h, c); r = Math.max(r, Math.hypot(o.x - h.x, o.z - h.z)); } return [h.x, h.z, r + 10]; }).filter(o => o[2] > 10);
let stands = [];
/** Round what is in the way: the first thing on the line to there is passed on the side that is nearer. */
function round(x, z) {
    const { t } = rig, dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; let first = null, at = d;
    for (const [ox, oz, r] of stands) { const along = (ox - t.x) * ux + (oz - t.z) * uz, off = (ox - t.x) * uz - (oz - t.z) * ux; if (along > 0 && along < at && Math.abs(off) < r + 34 && Math.hypot(ox - x, oz - z) > r + 8) { at = along; first = { ox, oz, r, side: off > 0 ? -1 : 1 }; } }
    return first ? { x: first.ox + uz * (first.r + 48) * first.side, z: first.oz - ux * (first.r + 48) * first.side, by: true } : { x, z, by: false };
}
const go = (x, z, near = 10) => { const p = round(x, z); return { to: _to.set(p.x, groundLevel + 12, p.z), near: p.by ? 5 : near, straight: true, rear: true, act: 'boost', ready: true, tap: false }; };
const stay = () => ({ to: _to.set(rig.t.x, groundLevel + 12, rig.t.z), near: 40, straight: true });
/** On this side of the river, and clear of everything? */
const free = (x, z, north) => Math.abs(x) < LAND.x - 50 && (north ? z > RIVER.z1 + 44 && z < LAND.north - 50 : z > LAND.south + 50 && z < RIVER.z0 - 44) && stands.every(([ox, oz, r]) => Math.hypot(ox - x, oz - z) > r + 32);
let place = null, since = '', rests = 0;
/** To a place `by` away from o; `from` is where it has to be (an angle, seen from o), otherwise the nearest one will do. */
function reach(o, { by = REACH, y = 50, slack = 14, from = null } = {}) {
    const arm = { x: o.x, z: o.z, y }, side = from === null ? 0 : wrap(Math.atan2(rig.t.x - o.x, rig.t.z - o.z) - from), north = o.z > RIVER.z1; if (Math.abs(far(o) - by) < slack && Math.abs(side) < 0.4) { place = null; return { ...stay(), arm, there: true }; }
    if (!place || Math.abs(far(o, place) - by) > slack || !free(place.x, place.z, north)) { let best = Infinity; place = null; for (let i = 0; i < 24; i++) { const a = from === null ? i / 24 * Math.PI * 2 : from + (i % 2 ? 1 : -1) * i * 0.015, x = o.x + Math.sin(a) * by, z = o.z + Math.cos(a) * by; if (!free(x, z, north)) continue; const off = Math.abs(wrap(Math.atan2(x - rig.t.x, z - rig.t.z) - rig.t.heading)), d = far({ x, z }), v = d + 40 * Math.min(off, Math.PI - off + (d < 120 ? 0.4 : 3)); if (v < best) { best = v; place = { x, z }; } } }
    const p = place ?? o; return { ...go(p.x, p.z), arm };
}
/** The key: held until the ball is back and the boom is right, and `now` says yes; then a moment without it. */
function swings(h, now = true) {
    if (!h.there) { return h; } rests--; const { arm } = h, off = Math.abs(wrap(Math.atan2(arm.x - rig.t.x, arm.z - rig.t.z) - rig.t.heading - rig.cab)), level = Math.abs(rig.tip.y - arm.y - rig.rope) < 9; if (rests > 0) return { ...h, act: 'fire', ready: false, tap: true };
    if (rig.pull >= 0.98 && off < 0.07 && level && now) { rests = 74; return { ...h, act: 'fire', ready: false, tap: true }; } return { ...h, act: 'fire', ready: off < 0.5, tap: true };
}
/** The block of a house that is hit best: near, and low, so that what is above it comes down. */
const weak = (site, h) => { let best = null, v = Infinity; for (const c of h.cells.values()) { if (!c.kind || c.k > 3) continue; const o = site.yard.at(h, c), q = far(o) + Math.abs(c.k - 1) * 14; if (q < v) { v = q; best = { x: o.x, y: o.y, z: o.z }; } } return best; };

export default {
    wreck({ stage }) { const { site } = stage; stands = solids(site); const o = nearest(stage.left().map(q => ({ x: q.house.x, z: q.house.z, house: q.house }))), p = o && weak(site, o.house); return p ? swings(reach(p, { y: Math.max(30, p.y) })) : stay(); },
    bridge({ stage }) {
        const { site } = stage; stands = solids(site).filter(([, z]) => z < RIVER.z0 + 10 || z > RIVER.z1); const o = nearest(stage.left().filter(q => q.house.mode === 'stand').map(q => ({ x: q.house.x, z: q.house.z }))); if (o) return swings(reach(o, { by: 152, y: 92, from: Math.PI, slack: 16 }));
        if (!site.open) return go(0, BRIDGE.z0 - 60, 20); if (Math.abs(rig.t.x) > 12 && rig.t.z < BRIDGE.z0) return go(0, BRIDGE.z0 - 60, 8); return { ...go(0, RIVER.z1 + 170, 10), to: _to.set(0, groundLevel + 12, RIVER.z1 + 170) };
    },
    boss({ stage }) {
        const b = stage.boss, now = b?.now, { site } = stage, { t } = rig; if (!now) return null; stands = solids(site); const at = `${b.fight.index}${now.mode}`; if (at !== since) { since = at; place = null; }
        /** Out of a circle, and rather to where the ball still reaches him. */ const away = (x, z, d) => { const a = Math.atan2(t.x - x, t.z - z), v = p => far(p) + 1.5 * Math.abs(far(p, now) - 164); return [0, 0.8, -0.8, 1.6, -1.6, 2.4].map(k => ({ x: x + Math.sin(a + k) * d, z: z + Math.cos(a + k) * d })).filter(p => free(p.x, p.z, true)).sort((p, q) => v(p) - v(q))[0]; };
        if (b.fight.index === 0) {
            if (now.ring && now.ring.t < 92 && far(now.ring) < 82) { const p = away(now.ring.x, now.ring.z, 112); if (p) return { ...go(p.x, p.z, 6), arm: { x: now.x, z: now.z, y: 60 } }; }
            if (!now.gold) return { ...stay(), arm: { x: now.x, z: now.z, y: 60 } }; return swings(reach({ x: now.x, z: now.z }, { by: 164, y: (now.gold.k + 0.5) * S, slack: 16 }));
        }
        if (b.fight.index === 1) {
            if (now.at) { const h = rig.hook, near = Math.hypot(h.x - now.at.x, h.z - now.at.z); return { ...reach(now.at, { by: OUT, y: 124, slack: 14 }), act: 'missile', ready: near < 20 && Math.hypot(h.vx, h.vz) < 1.6 && rig.drop < 0, tap: true }; }
            if (now.mode === 'aim' || now.mode === 'drop') { const s = Math.sin(now.yaw), c = Math.cos(now.yaw), dx = t.x - now.x, dz = t.z - now.z, along = dx * s + dz * c, across = dx * c - dz * s; if (along > -20 && along < now.length + 70 && Math.abs(across) < 108) { const p = [Math.sign(across || 1), -Math.sign(across || 1)].map(k => ({ x: now.x + s * 90 + c * k * 122, z: now.z + c * 90 - s * k * 122 })).find(p => free(p.x, p.z, true)); if (p) return { ...go(p.x, p.z, 6), arm: { x: now.x + s * 90, z: now.z + c * 90, y: 124 } }; } return { ...stay(), arm: { x: now.x + s * 60, z: now.z + c * 60, y: 124 } }; }
            if (far(now) < 130) { const p = away(now.x, now.z, 170); if (p) return go(p.x, p.z, 12); } return { ...stay(), arm: { x: now.x, z: now.z, y: 124 } };
        }
        if (now.mode === 'sway') { const soon = Math.cos(now.phase + 44 * Math.PI * 2 / SWAY.time); return swings(reach({ x: now.x, z: now.z }, { by: 158, y: 80, slack: 14 }), soon > 0.55); }
        return far(now) < 150 && now.mode === 'build' ? go(...(p => [p.x, p.z])(away(now.x, now.z, 160) ?? t), 10) : stay();
    },
};
