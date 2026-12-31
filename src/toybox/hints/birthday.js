/**
 * What the co-pilot knows about the birthday table (toybox/copilotHints.js): where the catapult belongs, where the ring belongs (`arm`,
 * player/vehicles/squad.js), when to throw, when to send the squad and when to call it back, when to put the shields up.
 * tests/helpers/birthdayDriver.mjs drives by the same head, with the keys a player has.
 */
import { groundLevel } from '../../config.js';
import { HAND, rig } from '../../player/vehicles/squad.js';
import { flight } from '../../sim/squad.js';
import { state } from '../../state.js';
import { BAR, BED, BISCUITS, BOLT, CAKE, GATE, GLASS, RIVER, ROPE, SOLID, WALL } from '../rooms/birthdayMap.js';
import { NEED } from '../rooms/birthdayPlay.js';

const _to = new THREE.Vector3(), far = (o, p = rig.t) => Math.hypot(o.x - p.x, o.z - p.z), nearest = list => list.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
/** Over the bridge, through the gate, and round what stands in the way: the first thing on the line to there is passed on the nearer side. */
function round(x, z) {
    const { t } = rig, mid = (RIVER.z0 + RIVER.z1) / 2, lane = (at, lead, half) => { if ((t.z - at) * (z - at) >= 0 && Math.abs(t.z - at) > lead * 0.55) return null; const s = Math.sign(z - at) || 1, off = Math.abs(t.x) > half; if (off && Math.abs(t.z - at) < lead * 0.8) return { x: t.x * 0.4, z: at - s * lead, by: true }; return off ? { x: 0, z: at - s * lead, by: true } : { x: 0, z: at + s * lead, by: true }; };
    const pass = lane(mid, 96, 24) ?? lane(WALL.z, 78, GATE.half - 28); if (pass && Math.hypot(pass.x - t.x, pass.z - t.z) > 8) { x = pass.x; z = pass.z; }
    const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; let first = null, at = d; for (const [ox, oz, r] of [...SOLID, ...rig.blocks.map(b => [b.x, b.z, b.r])]) { const along = (ox - t.x) * ux + (oz - t.z) * uz, off = (ox - t.x) * uz - (oz - t.z) * ux; if (along > 0 && along < at && Math.abs(off) < r + 26 && Math.hypot(ox - x, oz - z) > r + 6) { at = along; first = { ox, oz, r, side: off > 0 ? -1 : 1 }; } }
    return first ? { x: first.ox + uz * (first.r + 44) * first.side, z: first.oz - ux * (first.r + 44) * first.side, by: true } : { x, z, by: !!pass };
}
const go = (x, z, near = 14) => { const p = round(x, z); return { to: _to.set(p.x, groundLevel + 12, p.z), near: p.by ? 6 : near, straight: true, rear: true, act: 'boost', ready: true, tap: false }; };
const stay = () => ({ to: _to.set(rig.t.x, groundLevel + 12, rig.t.z), near: 40, straight: true }), press = (h, act, ready) => ({ ...h, act, ready, tap: true }), on = (o, by) => Math.hypot(rig.at.x - o.x, rig.at.z - o.z) < by;
/** Near enough to o for the ring, from a place on its south side if there is a choice. */
const reach = (o, d = 230) => { const q = far(o); if (q < HAND.far - 14 && q > HAND.near + 6) return stay(); const k = d / (q || 1); return go(o.x + (rig.t.x - o.x) * k, o.z + (rig.t.z - o.z) * k); };
const hurl = (o, by = 14, when = true, from = reach(o)) => press({ ...from, arm: { x: o.x, z: o.z } }, 'fire', when && rig.ready() && on(o, by));
const send = (o, by = 24, from = reach(o, 170)) => press({ ...from, arm: { x: o.x, z: o.z } }, 'missile', !rig.sent && on(o, by) && rig.with().length > 0), back = (arm = null) => press({ ...stay(), ...(arm && { arm }) }, 'missile', rig.sent);
const shields = () => press(stay(), 'flares', state.flareAmmo > 0);
/** Out of a ring at o. */
function flee(o, r) { const a = Math.atan2(rig.t.x - o.x, rig.t.z - o.z), able = (x, z) => Math.abs(x) < 500 && Math.abs(z) < 640 && (rig.t.z > WALL.z ? z > WALL.z + 56 : z < WALL.z - 56) && (z > RIVER.z1 + 26) === (rig.t.z > RIVER.z1) && SOLID.every(([ox, oz, q]) => Math.hypot(ox - x, oz - z) > q + 30), p = [0, 0.7, -0.7, 1.4, -1.4].map(k => ({ x: o.x + Math.sin(a + k) * r, z: o.z + Math.cos(a + k) * r })).find(q => able(q.x, q.z)); return p ? go(p.x, p.z, 6) : stay(); }

export default {
    muster({ stage }) { const { biscuits, glass, bar } = stage.site; if (!biscuits.down) return hurl(BISCUITS); if (!glass.up) return rig.sent ? stay() : send(GLASS); if (bar.down) return stay(); if (rig.sent && Math.hypot(rig.post.x - BAR.x, rig.post.z - BAR.z) > 90) return back(); return rig.sent ? stay() : send({ x: BAR.x, z: BAR.z - 40 }, 9, rig.with().length < 8 ? stay() : reach({ x: BAR.x, z: BAR.z - 40 }, 150)); },
    siege({ stage }) {
        const { bears, gate } = stage.site, left = stage.left(); if (rig.t.z < RIVER.z1 + 34) return { ...go(0, -10), arm: { x: rig.t.x * 0.5, z: rig.t.z + 200 } }; if (!left.length) /* too few sent to the bolt, the others got up later: call back and send again */ return gate.open ? stay() : rig.sent && (Math.hypot(rig.post.x - BOLT.x, rig.post.z - BOLT.z) > 80 || rig.away().length < NEED.bolt[0] && rig.with().length) ? back() : rig.sent ? stay() : send({ x: BOLT.x, z: BOLT.z - 16 }, 20);
        const wet = stage.site.splashes.find(o => far(o) < 74), near = bears.filter(b => !b.dead && !b.home && far(b) < 95); if (state.flareAmmo > 0 && !rig.shield && (near.some(b => b.wind > 8) || wet)) return shields(); if (wet && !rig.shield) return flee(wet, 100);
        if (rig.sent && !bears.some(b => !b.home && Math.hypot(b.x - rig.post.x, b.z - rig.post.z) < 170)) return back(); if (!rig.sent && bears.filter(b => !b.home).length > 1 && nearest(bears) && far(nearest(bears)) > HAND.near) { const b = nearest(bears); if (far(b) < 200) return send(b, 40, stay()); }
        const o = left.sort((a, b) => far(a) - far(b))[0]; return hurl(o, 16, true, far(o) < 300 && far(o) > 120 ? stay() : go(o.x * 0.55, WALL.z - 215));
    },
    boss({ stage }) {
        const b = stage.boss, now = b?.now, { site } = stage; if (!now) return null; const { t } = rig; if (t.z < WALL.z + 34) return { ...go(0, WALL.z + 72, 10), arm: { x: 0, z: CAKE.z - 60 } }; const post = { x: 0, z: WALL.z + 66 }, home = Math.hypot(t.x - post.x, t.z - post.z) < 50 ? stay() : go(post.x, post.z);
        if (now.throw && !rig.shield && far(now.throw) < 70) { if (state.flareAmmo > 0) return shields(); return flee(now.throw, 96); }
        if (b.fight.index === 0) {
            const { cake } = site; let best = null; for (let i = 0; i < 5; i++) { if (!cake.lit[i]) continue; let p = cake.at(i, 40); p = cake.at(i, flight(far(p)) + 2); if (!best || far(p) < far(best)) best = p; } if (!best) return stay(); if (rig.sent) return back(best); return hurl(best, 9, true, home);
        }
        if (b.fight.index === 1) {
            if (now.throw && rig.sent && Math.hypot(now.throw.x - ROPE.x, now.throw.z - ROPE.z) < 110) return back({ x: CAKE.x, z: CAKE.z }); if (!rig.sent) return now.throw && Math.hypot(now.throw.x - ROPE.x, now.throw.z - ROPE.z) < 110 || rig.with().length < 5 ? { ...home, arm: ROPE } : send(ROPE, 24, home); return hurl(CAKE, 10, now.open && now.mode === 'under', home);
        }
        if (now.mode === 'spoon') return hurl(BED, 12, true, far(BED) < 315 && far(BED) > 90 ? stay() : go(BED.x - 130, BED.z - 60)); if (now.mode === 'bound' || now.mode === 'stuck') { if (rig.sent) return Math.hypot(rig.post.x - now.x, rig.post.z - now.z) > 78 ? back() : stay(); return send(now, 30, far(now) < HAND.near ? flee(now, 120) : reach(now, 170)); } if (['carried', 'thrown', 'asleep'].includes(now.mode)) return stay(); if (rig.sent) return back();
        if (now.mode === 'aim' || now.mode === 'charge') { const s = Math.sin(now.yaw), c = Math.cos(now.yaw), off = (t.x - now.x) * c - (t.z - now.z) * s; if (Math.abs(off) < 74 && (t.x - now.x) * s + (t.z - now.z) * c > -20) { if (now.mode === 'charge' && state.flareAmmo > 0 && !rig.shield) return shields(); const k = [Math.sign(off) || 1, -(Math.sign(off) || 1)].map(q => ({ x: t.x + c * 110 * q, z: t.z - s * 110 * q })).find(p => Math.abs(p.x) < 480 && p.z > WALL.z + 40 && p.z < 640 && SOLID.every(([x, z, r]) => Math.hypot(p.x - x, p.z - z) > r + 30)); if (k) return go(k.x, k.z, 6); } return { ...stay(), arm: { x: now.x, z: now.z } }; }
        return { ...stay(), arm: { x: now.x, z: now.z } };
    },
};
