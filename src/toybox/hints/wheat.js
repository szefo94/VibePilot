/**
 * What the co-pilot knows about the field on fire (toybox/copilotHints.js): the lanes of the belt, whom to honk at, where to stand at the old
 * ditch and where the bucket belongs, what burns first, and from which side Lady Midday is pushed into the water. The same head drives
 * tests/helpers/wheatDriver.mjs, with the keys a player has.
 */
import { groundLevel } from '../../config.js';
import { rig as shovel } from '../../player/vehicles/excavator.js';
import { rig as farm } from '../../player/vehicles/farm.js';
import { JET, rig as truck } from '../../player/vehicles/firetruck.js';
import { BARN, BELT, CROSS, DITCH, HOUSE, LEVEL, PLOT, TREES, WAGON, onDitch } from '../rooms/wheatMap.js';

const _to = new THREE.Vector3(), MIDDLE = (BELT.z0 + BELT.z1) / 2, SOLID = [[BARN.x, BARN.z, 158], [HOUSE.x, HOUSE.z, 130], [WAGON.x, WAGON.z, 56], [CROSS.x, CROSS.z, 16], ...TREES.map(([x, z]) => [x, z, 20])];
let rig = farm, of = null, way = [], next = 0, filling = false, plan = null;
const far = (o, p = rig.t) => Math.hypot(o.x - p.x, o.z - p.z), nearest = list => list.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
/** The one it gets to soonest: a machine on wheels does not turn round on the spot. */
const handy = list => { const cost = o => far(o) + 70 * Math.abs(Math.atan2(Math.sin(Math.atan2(o.x - rig.t.x, o.z - rig.t.z) - rig.t.heading), Math.cos(Math.atan2(o.x - rig.t.x, o.z - rig.t.z) - rig.t.heading))); return list.reduce((a, b) => (a && cost(a) <= cost(b) ? a : b), null); };
const begin = (key, machine, lanes = []) => { rig = machine; if (of !== key) { of = key; way = lanes; next = 0; filling = false; plan = null; } };
const go = (x, z, near = 10, key = null) => ({ to: _to.set(x, groundLevel + 12, z), near, straight: true, act: key ?? 'boost', ready: true, tap: !!key });
const stay = (key = null) => go(rig.t.x, rig.t.z, 40, key);
/** Round what stands in the way: the first thing on the line to there is passed on the side that is nearer. */
function round(x, z, near = 10, more = []) {
    const { t } = rig, dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; let first = null, at = d;
    for (const [ox, oz, r] of [...SOLID, ...more]) { const along = (ox - t.x) * ux + (oz - t.z) * uz, off = (ox - t.x) * uz - (oz - t.z) * ux; if (along > 0 && along < at && Math.abs(off) < r + 30 && Math.hypot(ox - x, oz - z) > r + 8) { at = along; first = { ox, oz, r, side: off > 0 ? -1 : 1 }; } }
    return first ? go(first.ox + uz * (first.r + 46) * first.side, first.oz - ux * (first.r + 46) * first.side, 4) : go(x, z, near);
}
/** The lanes one after the other, null when they are done. */
const lane = () => { while (next < way.length && Math.hypot(way[next][0] - rig.t.x, way[next][1] - rig.t.z) < 40) next++; return way[next] ?? null; };

/** Water on o, from as near as need be. */
function pour(o, { by = 18, reach = 215, from = 165, more = [] } = {}) {
    const d = far(o), able = d < reach && d > JET.near - 14, k = from / (d || 1), place = able ? stay() : round(o.x + (truck.t.x - o.x) * k, o.z + (truck.t.z - o.z) * k, 12, more);
    return { ...place, act: 'fire', ready: able && truck.water > 0 && Math.hypot(truck.at.x - o.x, truck.at.z - o.z) < by, tap: true, arm: { x: o.x, z: o.z } };
}
/** To the ditch when the tank is as low as that, and then until it is full. */
function fill(site, low, more) { if (truck.water <= low) filling = true; if (truck.water > 0.96) filling = false; if (!filling) return null; const p = site.spring(); return round(p.x, p.z, truck.filling ? 95 : 68, more); }

export default {
    belt({ stage }) {
        const { site, ploughs } = stage;
        if (!ploughs) { begin(site.belt0 ??= {}, farm, [[-655, 122], [-655, 198], [240, 198]]); const horn = stage.waiting() ? 'fire' : null, p = lane(); if (p) return go(...p, 1, horn); const o = handy(site.standing().map(i => ({ x: site.wheat.x(i), z: site.wheat.z(i) })).filter(q => far(q) > 60)); return o && go(o.x, o.z, 1, horn); }
        begin(site.belt1 ??= {}, farm, farm.t.x > -240 ? [[240, MIDDLE], [-735, MIDDLE]] : [[-725, MIDDLE], [250, MIDDLE]]); const p = lane(), key = farm.tool ? null : 'missile'; if (p) return go(...p, 1, key); const o = nearest(stage.open()); if (!o) return null;
        way = [[Math.max(-725, o.x - 150), o.z], [Math.min(245, o.x + 150), o.z]]; next = 0; return go(...way[0], 1, key); // (over the gap from one side to the other)
    },
    ditch({ stage }) {
        const { site } = stage; begin(site.dug0 ??= {}, shovel); if (!plan || (!shovel.load && plan.o.done)) { const o = nearest(stage.left()); if (!o) return { ...stay(), ready: false }; plan = { o }; }
        const { o } = plan, flat = o.s < DITCH.corner, stand = flat ? { x: o.x, z: o.z - 88 } : { x: o.x + 88, z: o.z }, high = [-22, -11, 0, 11, 22].map(k => onDitch(o.s + k)).filter(p => site.earth.mean(p.x, p.z, 11) > LEVEL - 9).sort((a, b) => site.earth.mean(b.x, b.z, 11) - site.earth.mean(a.x, a.z, 11))[0] ?? o;
        const arm = shovel.load > 0 ? (flat ? { x: stand.x + 30, z: stand.z - 86 } : { x: stand.x + 86, z: stand.z + 30 }) : high, there = far(stand) < 16, set = there && !shovel.busy && Math.hypot(shovel.at.x - arm.x, shovel.at.z - arm.z) < 9;
        return { to: _to.set(stand.x, groundLevel + 12, stand.z), near: 11, straight: true, act: 'fire', ready: set, tap: true, arm };
    },
    barn({ stage }) {
        const { site } = stage, { wheat, barn } = site; begin(stage, truck); const need = fill(site, 0.04); if (need) return need;
        const lit = nearest(barn.lit()); if (lit) return pour(lit, { by: 36, reach: 235 }); const roof = site.straws.find(o => o.roof && barn.damp(o.x, o.z) < 0.5); if (roof) return pour(roof, { by: 36, reach: 235 });
        const straw = nearest(site.straws.filter(o => !o.roof && wheat.damp(o.x, o.z) < 0.4)), i = wheat.nearest(truck.t.x, truck.t.z), fire = i < 0 ? null : { x: wheat.x(i), z: wheat.z(i) }; if (straw && (!fire || far(straw) < 230)) return pour(straw, { by: 26 }); if (fire) return pour(fire, { by: 26 }); return fill(site, 0.9) ?? round(60, -300, 60);
    },
    boss({ stage }) {
        const { site, boss } = stage, now = boss?.now; if (!now) return null; const p = boss.fight.index;
        if (p === 2) {
            begin(site.last ??= {}, farm); if (now.mode === 'glad') return stay(); const a = Math.atan2(farm.t.x - PLOT.x, farm.t.z - PLOT.z), r = far(PLOT); if (r > 190) return go(PLOT.x + Math.sin(a) * 90, PLOT.z + Math.cos(a) * 90, 1);
            return { ...go(PLOT.x + Math.sin(a + 0.8) * (site.plot.share < 0.55 ? 100 : 84), PLOT.z + Math.cos(a + 0.8) * (site.plot.share < 0.55 ? 100 : 84), 1), heads: true };
        }
        begin(site[`lady${p}`] ??= {}, truck); const her = [now.x, now.z, 60], need = fill(site, 0.04, p ? [] : [her]); if (need) return need;
        if (now.throw && far(now.throw) < 78) { const a = Math.atan2(truck.t.x - now.throw.x, truck.t.z - now.throw.z); return go(now.throw.x + Math.sin(a) * 130, now.throw.z + Math.cos(a) * 130, 6); }
        if (p === 1) { const o = now.figures.find(q => q.real); return o && pour(o, { by: 20 }); }
        const d = far(now), behind = now.x - truck.t.x > 0.75 * d; if (behind && d < 235 && d > 84) return { ...go(now.x - 118, now.z, 24), act: 'fire', ready: truck.water > 0 && Math.hypot(truck.at.x - now.x, truck.at.z - now.z) < 30, tap: true, arm: { x: now.x, z: now.z } }; return round(now.x - 140, now.z, 14, [her]);
    },
};
