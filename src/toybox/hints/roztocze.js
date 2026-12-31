/**
 * What the co-pilot knows about the harvest in Roztocze (toybox/copilotHints.js): the lanes over the hills, how a combine comes alongside the wagon
 * with its pipe on the right side, how rows of straw are followed, and how the Cyclops or the fork loads. It takes small square bales and the
 * Cyclops; tests/helpers/roztoczeDriver.mjs, which drives by the same head, can choose otherwise with `taste`.
 */
import { armTo, rig as arm } from '../../player/vehicles/cyclops.js';
import { rig as farm } from '../../player/vehicles/farm.js';
import { BARN, CHURCH, CROSSES, HOUSE, KURGANS, ROAD, TREES, onRoad, roadAt } from '../rooms/roztoczeMap.js';

const _to = new THREE.Vector3(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), SIDE = 66;
const SOLID = [[BARN.x, BARN.z, 150], [HOUSE.x, HOUSE.z, 125], [CHURCH.x, CHURCH.z, 110], ...CROSSES.map(o => [o.x, o.z, 14]), ...TREES.map(o => [o.x, o.z, 18]), ...KURGANS.map(k => [k.x, k.z, k.r])];
/** `round`: big bales; `fork`: loads with the tractor. For the tests. */
export const taste = { round: false, fork: false };
let rig = farm, of = null, way = [], next = 0, called = false, calls = 0, side = 0, leg = 0, last = null;

const far = o => Math.hypot(o.x - rig.t.x, o.z - rig.t.z), offOf = o => wrap(Math.atan2(o.x - rig.t.x, o.z - rig.t.z) - rig.t.heading);
const best = (list, cost) => { let a = null, least = Infinity; for (const o of list) { const c = cost(o); if (c < least) { least = c; a = o; } } return a; };
const go = (x, z, near = 10, key = null, more = {}) => ({ to: _to.set(x, rig.level(rig.t.x, rig.t.z) + 12, z), near, straight: true, act: key ?? 'boost', ready: true, tap: !!key, heads: Math.hypot(x - rig.t.x, z - rig.t.z) > 150, ...more }); // (what is far off it simply drives at, without planning a manoeuvre)
const stay = (key = null, more = {}) => go(rig.t.x, rig.t.z, 60, key, more);
/** Round the first thing that stands on the line to there, on the side that is nearer. */
let ahead = false, by = 1, dodge = null; // what it is on its way round: with a wider berth, or it would turn back as soon as the way looks clear
function round(x, z, near = 10, more = [], key = null, extra = {}) {
    const { t } = rig, dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; let first = null, at = d;
    for (const [ox, oz, r] of [...SOLID, ...more]) { const along = (ox - t.x) * ux + (oz - t.z) * uz, off = (ox - t.x) * uz - (oz - t.z) * ux; if (along > 0 && along < at && Math.abs(off) < r + (dodge === `${Math.round(ox / 40)} ${Math.round(oz / 40)}` ? 58 : 34) && Math.hypot(ox - x, oz - z) > r + 8) { at = along; first = { ox, oz, r, side: off > 0 ? -1 : 1, id: `${Math.round(ox / 40)} ${Math.round(oz / 40)}` }; } }
    if (!first) { dodge = null; return go(x, z, near, key, extra); } if (first.id === dodge) first.side = by; dodge = first.id; by = first.side; const a = first.ox + uz * (first.r + 52) * first.side, b = first.oz - ux * (first.r + 52) * first.side; const q = Math.hypot(a - t.x, b - t.z) || 1, k = Math.max(1, 140 / q); const o = { x: first.ox, z: first.oz }; ahead = Math.abs(offOf({ x: a, z: b })) < (ahead ? 2 : 1.1) && !(far(o) < first.r + 75 && Math.abs(offOf(o)) < 0.9); return go(t.x + (a - t.x) * k, t.z + (b - t.z) * k, 4, key, { ...extra, heads: ahead }); // (never a point inside its own turning circle)
}
/** The wagon and its horse, in one circle. */
const cart = ({ wagon: w }) => [[w.x + Math.sin(w.yaw) * 36, w.z + Math.cos(w.yaw) * 36, 82]], parked = site => Object.values(site.stands).filter(o => o.there).map(o => [o.x, o.z, o.r]);

/** While the wagon is on its way: off the road, for Kasztan does not drive into anybody. */
function clear(more) { const { s, d } = onRoad(rig.t.x, rig.t.z); if (d > 100) return stay(); const p = roadAt(s), w = (rig.t.x - p.x) * Math.cos(p.a) - (rig.t.z - p.z) * Math.sin(p.a) < 0 ? -1 : 1; return round(p.x + Math.cos(p.a) * 150 * w, p.z - Math.sin(p.a) * 150 * w, 20, more); }

/** Six lanes over the hills, every other one first, so that there is room to turn; then whatever is left. */
const LANES = [0, 2, 4, 1, 3, 5].flatMap((k, i) => { const z = -200 + 80 * k, a = [-520, z], b = [520, z]; return i % 2 ? [b, a] : [a, b]; });
/** Beside the wagon, which is on the right: on its east side going north, on its west side going south. → a point to steer for, or null when it stands right. */
function alongside(site) {
    const { wagon } = site, t = rig.t, a = roadAt(wagon.s).a, s = Math.sin(a), c = Math.cos(a), dx = t.x - wagon.x, dz = t.z - wagon.z, spot = (q, w = side) => ({ x: wagon.x + c * SIDE * w + s * q * w, z: wagon.z - s * SIDE * w + c * q * w });
    if (!side) { const cost = w => { const p = spot(-400, w); return far(p) + (Math.abs(p.z) > 760 ? 2000 : 0) + 60 * Math.abs(offOf(p)); }; side = cost(1) < cost(-1) ? 1 : -1; leg = 0; }
    const along = (dx * s + dz * c) * side, out = (dx * c - dz * s) * side - SIDE, off = Math.abs(wrap(t.heading - a - (side > 0 ? 0 : Math.PI)));
    if (leg === 2) {
        if (Math.abs(out) < 17 && Math.abs(along - 7) < 26 && off < 0.35) return null; if (along > 40 || Math.abs(out) > 90 || off > 1.4) { side = 0; return alongside(site); }
        return along < -58 ? { ...spot(along + 66), near: 1, heads: true } : { ...spot(8), near: 7, last: true }; // along the line, then up to the place itself
    }
    if (off < 0.7 && Math.abs(out) < 50 && along < -90 && along > -330) leg = 2; else if (leg === 0 && far(spot(-400)) < 50) leg = 1; else if (leg === 1 && far(spot(-190)) < 40) { if (off < 1.2) leg = 2; else { side = -side; leg = 0; } }
    return leg === 2 ? { ...spot(along + 66), near: 1, heads: true } : { ...spot(leg ? -190 : -400), near: 30 };
}

export default {
    mow({ stage }) {
        const { site } = stage, { wagon, crop } = site; rig = farm; if (of !== site) { of = site; way = LANES; next = 0; called = false; side = 0; }
        if (stage.wants() || called && stage.tank() > 0) {
            if (!called) { called = true; calls = wagon.calls; side = 0; } if (wagon.calls === calls) return stay('fire'); const p = alongside(site); if (!wagon.there && far(wagon) < 330) return p ? round(p.x, p.z, p.near, cart(site)) : stay();
            if (p) return p.heads || p.last ? go(p.x, p.z, p.near, null, { heads: p.heads }) : round(p.x, p.z, p.near, cart(site)); return stay(!farm.tool && Math.abs(farm.t.v) < 0.3 ? 'missile' : null);
        }
        called = false; const key = farm.tool ? 'missile' : null; if (farm.tool) return stay(key);
        while (next < way.length && Math.hypot(way[next][0] - farm.t.x, way[next][1] - farm.t.z) < 60) next++;
        if (next < way.length) { // along the lane itself, not straight to its end
            const [x, z] = way[next], from = next % 2 ? way[next - 1] : null, onIt = from && Math.abs(farm.t.z - z) < 90, dir = Math.sign(x - farm.t.x); let ahead = 110; while (ahead < 330 && [...SOLID, ...cart(site)].some(([a, b, r]) => Math.hypot(farm.t.x + dir * ahead - a, z - b) < r + 44)) ahead += 30; ahead *= dir; return onIt && Math.abs(x - farm.t.x) > 120 ? round(farm.t.x + ahead, z, 1, cart(site), key, { heads: Math.abs(offOf({ x: farm.t.x + ahead, z })) < 1.2 }) : round(x, z, 40, cart(site), key);
        }
        const { grid } = crop, list = []; for (let i = 0; i < grid.nx * grid.nz; i++) if (grid.open(i)) list.push({ x: grid.x(i), z: grid.z(i) });
        const cost = o => far(o) + 70 * Math.abs(offOf(o)) - (last && Math.hypot(o.x - last.x, o.z - last.z) < 30 ? 60 : 0); last = best(list.filter(o => far(o) > 70), cost) ?? best(list, cost); return last && round(last.x, last.z, 30, cart(site), key);
    },
    press({ stage }) {
        const { site, machine } = stage; rig = farm; if (machine.full) return stay(); const key = farm.tool !== taste.round && machine.chamber < 2 ? 'missile' : null;
        const o = last?.there && far(last) > 45 && Math.abs(offOf(last)) < 1.4 ? last : best(site.straw.left(), p => { const d = far(p), off = Math.abs(offOf(p)); return (d < 45 || d < 130 && off > 1.7 ? 900 : 0) + d + 85 * off; }); last = o; return o && round(o.x, o.z, 1, cart(site).concat(parked(site)), key, { heads: Math.abs(offOf(o)) < 1 });
    },
    load({ stage }) {
        const { site } = stage, { bales, wagon } = site, iron = site.now === 'cyclops'; rig = iron ? arm : farm; if (stage.over) return stay(); const held = bales.held, more = parked(site), all = cart(site).concat(more), behind = b => cart(site).some(([x, z, r]) => Math.hypot(b.x - x, b.z - z) < r + 50); // (so near the wagon that it is hard to get at: later, when the wagon has moved on)
        if (!iron && !taste.fork && !held.length) { const o = site.stands.cyclops; if (stage.beside) return stay('fire'); return round(o.x - 80, o.z, 30, cart(site)); }
        const here = onRoad(rig.t.x, rig.t.z).s, comes = Math.abs(wagon.to - Math.max(ROAD.home + 60, Math.min(ROAD.long - 200, here))) > 130, full = held.length === 3 || held[0]?.kind === 'round';
        /** Too near for the arm: on, to where it reaches, or back when something stands ahead. */
        const reach = (x, z, near, list) => { const { t } = arm; if (armTo(t, x, z).reach > 56) return round(x, z, near, list, 'fire'); const s = Math.sin(t.heading), c = Math.cos(t.heading), shut = all.concat(SOLID).some(([a, b, r]) => { const q = (a - t.x) * s + (b - t.z) * c; return q > 0 && q < r + 90 && Math.abs((a - t.x) * c - (b - t.z) * s) < r + 20; }), w = shut ? -160 : 160; return go(t.x + s * w, t.z + c * w, 1, 'fire', { heads: !shut }); };
        if (iron) {
            const list = bales.fits(bales.free).length ? bales.free.filter(b => !held.length || b.kind === held[0].kind) : [], o = full ? null : best(list, b => far(b) + 25 * Math.abs(offOf(b)) - (b.kind === 'round' ? 60 : 0) + (far(b) > 130 && behind(b) ? 500 : 0));
            if (o && (!held.length || far(o) < far(wagon) + 60)) { const set = !arm.busy && Math.hypot(arm.at.x - o.x, arm.at.z - o.z) < 13; return { ...reach(o.x, o.z, 100, all), ready: set, arm: { x: o.x, z: o.z } }; }
            if (!held.length) return stay(); if (comes) return { ...round(wagon.x, wagon.z, 100, more, 'missile'), arm: null }; const over = !arm.busy && !wagon.moves && wagon.over(arm.at.x, arm.at.z, 6);
            return { ...reach(wagon.x, wagon.z, 104, more), ready: over, arm: { x: wagon.x, z: wagon.z } };
        }
        if (!held.length) leg = 0;
        // With the fork: down before a bale, straight at it, up; then square on to the wagon's side
        const p = farm.spot(58, _to), at = { x: p.x, z: p.z };
        if (held.length && (farm.tool ? full || !bales.free.some(b => far(b) < 190 && b.kind === 'square' && held[0].kind === 'square' && Math.abs(offOf(b)) < 0.7) : false)) return stay('missile');
        if (held.length && !farm.tool) {
            if (comes) return round(wagon.x, wagon.z, 150, all, 'fire'); if (!wagon.there) return clear(all); if (wagon.over(at.x, at.z, 9)) return stay(Math.abs(farm.t.v) < 1.2 ? 'missile' : null);
            const q = wagon.local(farm.t.x, farm.t.z), s = Math.sin(wagon.yaw), c = Math.cos(wagon.yaw), w = Math.sign(q.out) || 1, x = wagon.x + c * w * 230, z = wagon.z - s * w * 230;
            if (leg !== 2 && (Math.hypot(farm.t.x - x, farm.t.z - z) < 50 || Math.abs(offOf(wagon)) < 0.5 && Math.abs(q.out) > 90 && Math.abs(q.along) < Math.abs(q.out) * 0.5)) leg = 2; if (leg === 2 && Math.abs(q.out) < 82) leg = 0;
            return leg === 2 ? go(wagon.x, wagon.z, 50, null, { heads: Math.abs(offOf(wagon)) < 0.6 }) : round(x, z, 40, all);
        }
        const o = best(bales.free.filter(b => !held.length || b.kind === held[0].kind), b => far(b) + 90 * Math.abs(offOf(b)) + (far(b) < 75 && !site.fork.under(b) ? 300 : 0) + (behind(b) ? 500 : 0)); return o && round(o.x, o.z, 20, all, farm.tool ? null : 'missile', { heads: Math.abs(offOf(o)) < 0.8 && far(o) > 60 });
    },
};
