/**
 * What the co-pilot knows about the scrapyard (toybox/copilotHints.js): where to stand so that the boom reaches, where the magnet belongs and how high
 * (`arm`, player/vehicles/crane.js: it also takes the swing out of the load), when to switch it. tests/helpers/scrapDriver.mjs drives by the same head,
 * with the keys a player has.
 */
import { groundLevel } from '../../config.js';
import { BOOM, rig } from '../../player/vehicles/crane.js';
import { PRESS, SCALE, TYRES } from '../rooms/scrapMap.js';
import { SOLID } from '../rooms/scrapPlay.js';

const _to = new THREE.Vector3(), OUT = BOOM.out, far = (o, p = rig.t) => Math.hypot(o.x - p.x, o.z - p.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), nearest = list => list.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
const solids = () => [...SOLID, ...rig.blocks.map(b => [b.x, b.z, b.r])];
/** Round what stands in the way: the first thing on the line to there is passed on the side that is nearer. */
function round(x, z) {
    const { t } = rig, dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; let first = null, at = d;
    for (const [ox, oz, r] of solids()) { const along = (ox - t.x) * ux + (oz - t.z) * uz, off = (ox - t.x) * uz - (oz - t.z) * ux; if (along > 0 && along < at && Math.abs(off) < r + 36 && Math.hypot(ox - x, oz - z) > r + 8) { at = along; first = { ox, oz, r, side: off > 0 ? -1 : 1 }; } }
    return first ? { x: first.ox + uz * (first.r + 50) * first.side, z: first.oz - ux * (first.r + 50) * first.side, by: true } : { x, z, by: false };
}
const go = (x, z, near = 9) => { const p = round(x, z); return { to: _to.set(p.x, groundLevel + 12, p.z), near: p.by ? 5 : near, straight: true, rear: true, act: 'boost', ready: true, tap: false }; };
const stay = () => ({ to: _to.set(rig.t.x, groundLevel + 12, rig.t.z), near: 40, straight: true });
/** Room for the crane there? */
const free = (x, z) => Math.abs(x) < 545 && Math.abs(z) < 465 && solids().every(([ox, oz, r]) => Math.hypot(ox - x, oz - z) > r + 37);
let place = null, tyres = null, since = '';
/** To a place from which the boom reaches o; it stays the same until o has moved away from it. */
function reach(o, { by = 12, y = 60 } = {}) {
    const arm = { x: o.x, z: o.z, y }; if (Math.abs(far(o) - OUT) < by) { place = null; return { ...stay(), arm }; }
    if (!place || Math.abs(far(o, place) - OUT) > by || !free(place.x, place.z)) { let best = Infinity; place = null; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, x = o.x + Math.sin(a) * OUT, z = o.z + Math.cos(a) * OUT; if (!free(x, z)) continue; const off = Math.abs(wrap(Math.atan2(x - rig.t.x, z - rig.t.z) - rig.t.heading)), d = far({ x, z }), v = d + 40 * Math.min(off, Math.PI - off + (d < 120 ? 0.4 : 3)); if (v < best) { best = v; place = { x, z }; } } }
    const p = place ?? o; return { ...go(p.x, p.z), arm };
}
const swap = (h, ready) => ({ ...h, act: 'fire', ready, tap: true });
/** The magnet to o, and on as soon as it is over it. */
const fetch = (o, near = 24, y = o.y + o.h + 18) => swap(reach(o, { y }), !rig.on && Math.hypot(rig.hook.x - o.x, rig.hook.z - o.z) < near);
/** What hangs there over the scale or the press, and off. */
const bring = (site, to, y) => swap(reach(to, { y, by: 10 }), rig.on && site.aims());
const toScale = site => bring(site, SCALE, rig.load.low + 22), toPress = site => bring(site, PRESS, 105), letGo = () => swap(stay(), rig.on);

export default {
    weigh({ stage }) { const { site } = stage; if (site.held.length) return toScale(site); if (rig.on) return letGo(); const o = nearest(stage.left().filter(q => q.mode === 'lie')); return o && fetch(o); },
    hogs({ stage }) {
        const { site } = stage; if (site.held.length) return toPress(site); const o = nearest(stage.left().filter(q => q.mode === 'lie')); if (!o) return null;
        return swap(reach(o, { by: 30, y: 44 }), !rig.on && Math.hypot(rig.hook.x - o.x, rig.hook.z - o.z) < 130);
    },
    boss({ stage }) {
        const b = stage.boss, now = b?.now, { site } = stage, { t } = rig; if (!now) return null; const at = `${b.fight.index}${now.mode}`; if (at !== since) { since = at; place = null; }
        if (b.fight.index === 0) {
            if (now.mode === 'stuck') return rig.load ? letGo() : swap(reach(now, { by: 26, y: 84 }), !rig.on && Math.hypot(rig.hook.x - now.x, rig.hook.z - now.z) < 56); if (rig.on) return letGo();
            // Behind a stack of tyres, as he sees it
            const behind = o => { const a = Math.atan2(o.x - now.x, o.z - now.z); return { x: o.x + Math.sin(a) * 104, z: o.z + Math.cos(a) * 104 }; }, able = o => { const p = behind(o); return far(o, now) > 120 && free(p.x, p.z); };
            if (!tyres || !able(tyres)) tyres = TYRES.filter(able).sort((p, q) => far(behind(p)) - far(behind(q)))[0] ?? null; if (!tyres) return go(0, 0, 40); const p = behind(tyres); return go(p.x, p.z, 16);
        }
        if (b.fight.index === 1) {
            if (now.throw && now.throw.t < 74 && far(now.throw) < 74) { const a = Math.atan2(t.x - now.throw.x, t.z - now.throw.z), v = [0, 0.8, -0.8, 1.6, -1.6].map(k => ({ x: now.throw.x + Math.sin(a + k) * 105, z: now.throw.z + Math.cos(a + k) * 105 })).find(p => free(p.x, p.z)); if (v) return { ...go(v.x, v.z, 6), arm: { x: now.x, z: now.z, y: 80 } }; }
            const o = now.arm; if (o) return o.mode === 'held' ? toPress(site) : o.mode === 'lie' ? fetch(o, 26) : null; if (rig.load) return letGo(); if (now.mode === 'grief') return rig.on ? letGo() : reach(now, { by: 26, y: 80 });
            const side = Math.cos(now.yaw), other = Math.sin(now.yaw), [l, r] = [-1, 1].map(s => ({ x: now.x + side * 26 * s, z: now.z - other * 26 * s })), h = rig.hook, q = !now.have[0] ? r : !now.have[1] ? l : far(l, h) < far(r, h) ? l : r;
            return swap(reach(q, { by: 24, y: 78 }), !rig.on && far(q, h) < 60);
        }
        if (now.mode === 'cube') { const c = now.cube; if (c.mode === 'held') return toScale(site); return c.mode === 'lie' ? fetch(c, 26) : null; } if (['pressed', 'home', 'tumble'].includes(now.mode)) return rig.on ? letGo() : null;
        if (rig.load) return letGo(); if (now.linked) { const d = far(now) || 1, k = 160 / d, held = d < 138 ? go(now.x + (t.x - now.x) * k, now.z + (t.z - now.z) * k, 6) : stay(); return swap({ ...held, arm: { ...now.front, y: 62 } }, now.window); } if (now.mode !== 'pulls') return rig.on ? letGo() : { ...stay(), arm: { ...now.front, y: 70 } };
        return swap(reach(now.front, { by: 26, y: 66 }), !rig.on && far(now.front, rig.hook) < 80);
    },
};
