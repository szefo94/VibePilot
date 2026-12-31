/**
 * The two tables of pressed straw as data: what billiardsMap.js and snookerMap.js have in common (toybox/places.js has the fields).
 * The table lies on the ground, its long side along x, its middle at 0, 0; the measures of the game are those of sim/cueRules.js.
 *
 *   RAIL        the cushions: how wide and how high   PARK  where each ram waits while the other plays: [player, opponent], [x, z, heading]
 *   troughAt    where the balls lie that each of the two has potted: [x, z, width]
 *   cueMap({ id, kind, sky, target, caps, why, toys })
 * Every y is measured from the ground; a ram is 44 long.
 */
import { groundLevel } from '../../config.js';
import { POOL_TABLE, SNOOKER_TABLE } from '../../sim/cueRules.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
export const RAIL = Object.freeze({ w: 74, h: 38 });
export const tableOf = kind => (kind === 'pool' ? POOL_TABLE : SNOOKER_TABLE);
export const yardOf = kind => { const { a, b } = tableOf(kind); return { x: a + 560, z: b + 560 }; };
export const parkOf = kind => { const { b } = tableOf(kind); return [[-120, -b - 236, 0], [120, b + 236, Math.PI]]; };
export const troughAt = (kind, who) => { const { a, b } = tableOf(kind); return [who ? -a * 0.42 : a * 0.42, (who ? 1 : -1) * (b + 134), kind === 'pool' ? 420 : 340]; };

export function cueMap({ id, kind, sky, target, caps, why, toys }) {
    const { a, b } = tableOf(kind), { x: X, z: Z } = yardOf(kind), { w, h } = RAIL, box = (name, x, z, bw, bd, bh = h) => ({ k: 'box', id: name, min: [x - bw / 2, F, z - bd / 2], max: [x + bw / 2, F + bh, z + bd / 2], m: HARD, hidden: true });
    return {
        vehicle: 'ram', table: kind,
        arena: { id, room: { min: [-X, F, -Z], max: [X, F + 900, Z] }, floor: F, ceiling: F + 900, flags: [], solids: [
            ...[-1, 1].flatMap(s => [box(`rail.x.${s}`, 0, s * (b + w / 2), 2 * (a + w), w), box(`rail.z.${s}`, s * (a + w / 2), 0, w, 2 * (b + w))]),
            ...[0, 1].map(i => { const [x, z, cw] = troughAt(kind, i); return box(`trough.${i}`, x, z, cw, 54, 40); }),
        ] },
        sky,
        starts: [parkOf(kind)[0]].map(([x, z, yaw]) => [x, F + 20, z, yaw]),
        stages: [{ kind: 'frame', points: 100, target, why }],
        caps, toys: toys.map(([x, y, z]) => [x, F + y, z]),
    };
}
