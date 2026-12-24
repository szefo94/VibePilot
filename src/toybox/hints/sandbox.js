/** What the co-pilot knows about the farm sandbox (toybox/copilotHints.js): turrets while nobody is near the flag. */
import { plane } from '../../player/plane.js';

const ORDER = [0, 2, 4, 3, 1], KINDS = ['gun', 'gun', 'bomb', 'freeze', 'gun'], PRICE = { gun: 30, freeze: 25, bomb: 45 };
export default {
    siege({ stage, run, map }) {
        const { shop } = stage, { pole } = map.siege, away = u => Math.hypot(u.group.position.x - pole.x, u.group.position.z - pole.z), first = stage.units().reduce((a, u) => (a && away(a) <= away(u) ? a : u), null);
        const i = ORDER.find(k => !shop.spots[k].kind), kind = KINDS[shop.kinds];
        if (i !== undefined && run.room.sandbox.shells >= PRICE[kind] && (!first || away(first) > 200)) return { to: shop.spots[i].tags.find(o => o.kind === kind).mesh.position, near: 6 };
        return first ? null : { to: new THREE.Vector3(0, plane.position.y, 100), near: 40 };
    },
};
