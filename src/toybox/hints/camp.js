/**
 * What the co-pilot knows about the scout camp (toybox/copilotHints.js): where to stand, where the water belongs (`arm`,
 * player/vehicles/firetruck.js), when to pour, when to raise the ladder. tests/helpers/campDriver.mjs drives by the same head, with the keys a
 * player has.
 */
import { groundLevel } from '../../config.js';
import { JET, rig } from '../../player/vehicles/firetruck.js';
import { PUMP, TENTS, TOWER } from '../rooms/campMap.js';
import { SOLID } from '../rooms/campPlay.js';

const _to = new THREE.Vector3(), far = (o, p = rig.t) => Math.hypot(o.x - p.x, o.z - p.z), STAND = 165;
/** Round what stands in the way: the first thing on the line to there is passed on the side that is nearer. */
function round(x, z) {
    const { t } = rig, dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; let first = null, at = d;
    for (const [ox, oz, r] of [...SOLID, ...rig.blocks.map(b => [b.x, b.z, b.r])]) { const along = (ox - t.x) * ux + (oz - t.z) * uz, off = (ox - t.x) * uz - (oz - t.z) * ux; if (along > 0 && along < at && Math.abs(off) < r + 30 && Math.hypot(ox - x, oz - z) > r + 8) { at = along; first = { ox, oz, r, side: off > 0 ? -1 : 1 }; } }
    return first ? { x: first.ox + uz * (first.r + 46) * first.side, z: first.oz - ux * (first.r + 46) * first.side, by: true } : { x, z, by: false };
}
function go(x, z, near = 10) { const p = round(x, z); return { to: _to.set(p.x, groundLevel + 12, p.z), near: p.by ? 4 : near, straight: true, act: 'boost', ready: true, tap: false }; }
const stay = () => ({ to: _to.set(rig.t.x, groundLevel + 12, rig.t.z), near: 40, straight: true });
/** Water on o, from as near as need be. */
function pour(o, { when = true, by = 15, reach = 205, from = STAND } = {}) {
    const d = far(o), able = d < reach && d > JET.near - 14, k = from / (d || 1), place = able ? stay() : go(o.x + (rig.t.x - o.x) * k, o.z + (rig.t.z - o.z) * k, 12);
    return { ...place, act: 'fire', ready: able && when && rig.water > 0 && Math.hypot(rig.at.x - o.x, rig.at.z - o.z) < by, tap: true, arm: { x: o.x, z: o.z } };
}
/** From where the water reaches the top of the tower. */
const POSTS = [{ x: TOWER.x + 205, z: TOWER.z - 130 }, { x: TOWER.x + 205, z: TOWER.z + 70 }];
let filling = false, stand = 0, of = null, fled = null;
/** To the pump when the tank is as low as that, and then until it is full. */
function fill(low) { if (rig.water <= low) filling = true; if (rig.water > 0.97) filling = false; return filling ? { ...go(PUMP.x - 62, PUMP.z, 14) } : null; }
const nearest = list => list.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null), fresh = key => { if (of !== key) { of = key; filling = false; stand = 0; } };

export default {
    embers({ stage }) { fresh(stage); const o = nearest(stage.left()); return fill(0.02) ?? (o && pour(o)); },
    meadow({ stage }) {
        fresh(stage); const { grass, sparks } = stage.site, tent = nearest(stage.burning()), need = fill(0.04); if (need) return need; if (tent) return pour(tent, { by: 40 });
        const spark = nearest(sparks); let fire = null, low = Infinity; for (const i of grass.burning) { const p = { x: grass.x(i), z: grass.z(i) }, home = Math.min(...TENTS.map(o => far(o, p))), v = far(p) + 0.8 * home; if (v < low) { low = v; fire = p; } }
        if (spark && (!fire || far(spark) < 215 || grass.burning.length < 14)) return pour(spark, { by: 24, reach: 230 }); if (fire) return pour(fire, { by: 26, reach: 225 }); return fill(0.9) ?? go(60, 170, 60);
    },
    boss({ stage }) {
        const b = stage.boss, now = b?.now; if (!now) return null; fresh(`${b.fight.index}`);
        if (b.fight.index === 0) {
            const o = stage.site.piles[now.pile], away = Math.atan2(rig.t.x - now.x, rig.t.z - now.z); if (far(now) < 118) return go(rig.t.x + Math.sin(away) * 90, rig.t.z + Math.cos(away) * 90, 6);
            if (o.soaked) return rig.water < 0.6 ? fill(0.6) : pour(stage.site.piles.find(p => !p.soaked && p !== o) ?? o, { when: rig.water > 0.7, by: 44, reach: 240, from: 212 }); filling = false; return rig.water < 0.03 ? fill(0.03) : pour(o, { by: 44, reach: 240, from: 212 });
        }
        if (b.fight.index === 1) {
            // A ring closes on him: over to the other place
            if (now.throw && now.throw !== fled && far(now.throw) < 80) { fled = now.throw; stand = far(POSTS[0]) < far(POSTS[1]) ? 1 : 0; } const post = POSTS[stand]; if (now.throw === fled && fled) return go(post.x, post.z, 10); if (!rig.up || rig.water < 0.03) { const need = fill(0.18); if (need) return need; }
            if (now.mode !== 'top' || far(TOWER) > 262) return go(post.x, post.z, 16); if (!rig.up) return { ...stay(), act: 'missile', ready: rig.ladder < 0.05 && !now.throw, tap: true, arm: TOWER };
            return { ...stay(), act: 'fire', ready: rig.ladder > 0.95 && rig.water > 0 && Math.hypot(rig.at.x - TOWER.x, rig.at.z - TOWER.z) < 34, tap: true, arm: TOWER };
        }
        if (now.mode === 'home') return null; return fill(0.03) ?? pour(now.mark, { when: !now.cold, by: 16, reach: 235 });
    },
};
