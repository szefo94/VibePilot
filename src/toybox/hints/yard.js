/**
 * What the co-pilot knows about the yard (toybox/copilotHints.js): how to come up beside something so that the arm reaches it, which cube is the one now,
 * where it belongs (`arm`: the launcher), and when to turn sharply. tests/helpers/yardDriver.mjs drives by the same head, with the keys a player has.
 */
import { groundLevel } from '../../config.js';
import { rig } from '../../player/vehicles/bintruck.js';
import { CUBES, KINDS, next, reachOf } from '../../sim/cubes.js';
import { BALCONY, GRATE, LAND } from '../rooms/yardMap.js';
import { SOLID } from '../rooms/yardPlay.js';

const _to = new THREE.Vector3(), far = (o, p = rig.t) => Math.hypot(o.x - p.x, o.z - p.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), nearest = list => list.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null), clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const solids = () => [...SOLID, ...rig.blocks.map(b => [b.x, b.z, b.r])], X = LAND.x - 46, Z = LAND.z - 46;
/** Round what stands in the way: the first thing on the line to there is passed on the side that is nearer. */
function round(x, z) {
    const { t } = rig, dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; let first = null, at = d;
    for (const [ox, oz, r] of solids()) { const along = (ox - t.x) * ux + (oz - t.z) * uz, off = (ox - t.x) * uz - (oz - t.z) * ux; if (along > 0 && along < at && Math.abs(off) < r + 27 && Math.hypot(ox - x, oz - z) > r + 8) { at = along; first = { ox, oz, r, side: off > 0 ? -1 : 1 }; } }
    if (!first) return { x, z, by: false }; const way = s => ({ x: first.ox + uz * (first.r + 42) * s, z: first.oz - ux * (first.r + 42) * s, by: true }), inside = p => Math.abs(p.x) < X && Math.abs(p.z) < Z, a = way(first.side); return inside(a) ? a : way(-first.side);
}
const go = (x, z, near = 10) => { const p = round(clamp(x, -X, X), clamp(z, -Z, Z)); return { to: _to.set(p.x, groundLevel + 12, p.z), near: p.by ? 6 : near, straight: true, rear: true, act: 'boost', ready: true, tap: false }; };
const stay = () => ({ to: _to.set(rig.t.x, groundLevel + 12, rig.t.z), near: 40, straight: true });
/** Room for the truck there? (what is to be taken does not count) */
const free = (x, z, o) => Math.abs(x) < X && Math.abs(z) < Z && solids().every(([ox, oz, r]) => Math.hypot(ox - x, oz - z) > r + 25 || Math.hypot(ox - o.x, oz - o.z) < 6);
let place = null, of = null;
/** Up beside it: a place BY to one side of it, which one passes on the way there. */
const BY = 50;
function beside(o) {
    if (rig.busy) return stay(); if (rig.reaches(o, 0)) return stay();
    if (!place || !of || of.o !== o || far(of, o) > 16 || far(place) < 9) { of = { o, x: o.x, z: o.z }; place = null; let best = Infinity; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, x = o.x + Math.sin(a) * BY, z = o.z + Math.cos(a) * BY; if (!free(x, z, o) || far({ x, z }) < 9) continue; const h = Math.atan2(x - rig.t.x, z - rig.t.z), along = Math.abs(Math.cos(wrap(h - a))), v = far({ x, z }) + 60 * along + 30 * Math.abs(wrap(h - rig.t.heading)); if (v < best) { best = v; place = { x, z }; } } }
    const p = place ?? o; return go(p.x, p.z, 5);
}
/** A cube of that kind to there: near enough first, then the launcher, then the key. */
function shoot(kind, o, { when = true, near = 12, from = 0 } = {}) {
    const d = far(o), { near: lo, far: hi } = CUBES[kind], arm = { x: o.x, z: o.z }, is = next(rig.rack) === kind, there = Math.hypot(rig.at.x - o.x, rig.at.z - o.z) < near, h = { arm, cube: kind }, able = d > lo + 4 && d < hi - 6;
    if (able && d > from) return { ...stay(), ...h, act: 'fire', tap: true, ready: is && there && when };
    const want = Math.max(from + 8, Math.min(hi - 30, Math.max(lo + 24, (lo + hi) / 2))); let best = Infinity, p = null; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, x = o.x + Math.sin(a) * want, z = o.z + Math.cos(a) * want; if (!free(x, z, {})) continue; const v = far({ x, z }) + 40 * Math.abs(wrap(Math.atan2(x - rig.t.x, z - rig.t.z) - rig.t.heading)); if (v < best) { best = v; p = { x, z }; } } return { ...go(p?.x ?? 0, p?.z ?? 0, 8), ...h };
}
/** Whatever gives a cube of that kind: one that lies there, a bin, or the place where the caretaker will put one. */
function fetch(site, kind) { const o = nearest([...site.cubes.filter(c => c.mode === 'lie' && c.kind === kind), ...site.bins.filter(b => b.open && b.kind === kind)]); return o ? beside(o) : go(210, -330, 40); }
const has = kind => rig.rack.list.includes(kind), KEY = { balcony: 'paper', grate: 'metal', rat: 'bio' };
/** When the rack is full, one is dropped that nobody will miss. */
const room = h => (rig.rack.list.length < rig.rack.max || rig.busy ? h : { ...stay(), act: 'fire', tap: true, ready: true, arm: { x: rig.t.x, z: rig.t.z + 80 } });
let swing = 0, dir = 1;

export default {
    round({ stage }) {
        const { site } = stage, o = stage.next(); if (rig.busy) return stay(); if (!o) return stay(); if (o.open || o.mode === 'lie') return room(beside(o)); const kind = KEY[o.lock]; if (!kind) return stay(); if (site.cubes.some(c => c.mode === 'fly')) return stay(); if (!has(kind)) return fetch(site, kind);
        return o.lock === 'balcony' ? shoot('paper', { x: BALCONY.x, z: BALCONY.z - 6 }) : o.lock === 'grate' ? shoot('metal', { x: GRATE.x, z: GRATE.z + 6 }) : shoot('bio', { x: o.x - 40, z: o.z - 40 }, { near: 26 });
    },
    gang({ stage }) {
        const { site } = stage, of = m => site.crews.filter(o => o.mode === m), { t } = rig, empty = nearest(of('empty')); if (rig.busy) return stay();
        if (of('hold').length) { // round and round, in the middle of the yard
            if (Math.abs(t.v) < 1.6 || Math.hypot(t.x + 60, t.z + 40) > 330 && Math.cos(Math.atan2(-60 - t.x, -40 - t.z) - t.heading) < 0.3) return { ...go(-60, -40, 20), rear: false }; if ((swing += 1) > 240) { swing = 0; dir = -dir; } const a = t.heading + dir * 1.5; return { to: _to.set(t.x + Math.sin(a) * 90, groundLevel + 12, t.z + Math.cos(a) * 90), near: 4, straight: true, act: 'boost', ready: true };
        }
        if (empty) return beside(empty); const thief = nearest(of('loot')); if (thief) return go(thief.x, thief.z, 4);
        const lies = nearest(site.cubes.filter(c => c.mode === 'lie')); if (lies && rig.rack.list.length < rig.rack.max) return beside(lies); const a = Math.atan2(t.x + 60, t.z + 40) + 0.6; return go(-60 + Math.sin(a) * 190, -40 + Math.cos(a) * 190, 6);
    },
    boss({ stage }) {
        const b = stage.boss, now = b?.now, { site } = stage, { t } = rig; if (!now) return null; if (rig.busy) return stay();
        if (now.foe && now.foe.t < 70 && far(now.foe) < 76) { const a = Math.atan2(t.x - now.foe.x, t.z - now.foe.z), v = [0, 0.8, -0.8, 1.6, -1.6].map(k => ({ x: now.foe.x + Math.sin(a + k) * 105, z: now.foe.z + Math.cos(a + k) * 105 })).find(p => free(p.x, p.z, {})); if (v) return { ...go(v.x, v.z, 6), arm: now.knot }; }
        const away = (r, h = {}) => { if (far(now) > r) return { ...stay(), ...h }; const a = Math.atan2(t.x - now.x, t.z - now.z), v = [0, 0.5, -0.5, 1, -1, 1.6, -1.6].map(k => ({ x: now.x + Math.sin(a + k) * (r + 30), z: now.z + Math.cos(a + k) * (r + 30) })).find(p => free(p.x, p.z, {})) ?? { x: 0, z: -400 }; return { ...go(v.x, v.z, 8), ...h }; };
        if (b.fight.index === 0) { if (now.mode === 'gnawed') return has('bio') ? away(120, { cube: 'bio' }) : fetch(site, 'bio'); if (site.cubes.some(c => c.mode === 'fly' && c.aimed)) return stay(); return has('bio') ? shoot('bio', now.knot, { near: 24, from: 96 }) : fetch(site, 'bio'); }
        if (b.fight.index === 1) {
            if (!has('metal')) { if (now.mode === 'draws' && far(now) < 300) return away(320); return fetch(site, 'metal'); } const h = { arm: now.maw, cube: 'metal' }; if (now.mode !== 'draws') return far(now) > 168 ? { ...go(now.x + (t.x - now.x) / far(now) * 150, now.z + (t.z - now.z) / far(now) * 150, 12), ...h } : away(125, h);
            const d = far(now.maw), ready = now.open && d > 60 && d < reachOf('metal', 999) + 20 && next(rig.rack) === 'metal' && Math.hypot(rig.at.x - now.maw.x, rig.at.z - now.maw.z) < 34; return { ...(far(now) < 150 ? away(190, h) : far(now) > 210 ? go(now.x, now.z, 190) : stay()), ...h, act: 'fire', tap: true, ready };
        }
        if (now.mode === 'home') return stay(); if (rig.gives) return stay(); if (rig.hand) { const c = site.boxes[rig.hand.kind]; return go(c.x + 84, c.z, 8); } if (now.bags.some(o => o.mode === 'flies') && !now.bags.some(o => o.mode === 'free')) return stay();
        const o = nearest(now.bags.filter(q => q.mode === 'free')); if (!o) return stay(); if (o.dazed) return beside(o); const d = far(o); if (d > 100 && d < 300) { const kind = [...KINDS].find(k => has(k) && CUBES[k].near < d && CUBES[k].far > d); if (kind) return { ...go(o.x, o.z, 5), arm: { x: o.x, z: o.z }, cube: kind, act: 'fire', tap: true, ready: next(rig.rack) === kind && Math.hypot(rig.at.x - o.x, rig.at.z - o.z) < 20 }; } return go(o.x, o.z, 5);
    },
};
