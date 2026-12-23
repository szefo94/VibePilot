/**
 * The boss before his stage: he stands in the place from the first second, so that he does not come out of nothing. A boss has
 * a `wait` in the map for it, and his kind a `figure()` (bosses.js, rivals.js, a room's `bosses`): his model, put together but
 * without a mind. It is solid as furniture is, and gone when the boss himself is there.
 *
 *   wait: { at, ry,          where he stands, and which way he looks
 *           r, h,            how much room he takes: a cylinder, for the plane, for shots and for the enemies' ways
 *           to, turn, hop }  where the boss begins if that is somewhere else: he goes there first, `hop` high on the way
 *
 *   standBy(figure, wait)    → { group, travels, enter(s): a step of his way there → is he there?, leave() }
 */
import { scene } from '../core/scene.js';
import { HARD } from '../sim/solids.js';
import { solidWorld } from '../world/solidWorld.js';
import { movables } from './movables.js';

const WAY_S = 1.1, _to = new THREE.Vector3();

export function standBy(figure, { at, ry = 0, r, h, to = null, turn = ry, hop = 0 }) {
    const group = figure(), from = new THREE.Vector3(...at), solids = movables(solidWorld());
    group.position.copy(from); group.rotation.y = ry; scene.add(group);
    let solid = solids.add({ k: 'cyl', id: 'boss.waiting', cx: at[0], cz: at[2], r, y0: at[1], y1: at[1] + h, m: HARD }), t = 0;
    const free = () => { if (solid) solids.remove(solid); solid = null; };
    return {
        group, travels: !!to,
        enter(s) {
            free(); t = Math.min(1, t + s / WAY_S);
            const k = t * t * (3 - 2 * t), by = Math.atan2(Math.sin(turn - ry), Math.cos(turn - ry));
            group.position.lerpVectors(from, _to.set(...to), k).y += hop * 4 * t * (1 - t);
            group.rotation.y = ry + by * k;
            return t === 1;
        },
        leave() { free(); scene.remove(group); },
    };
}
