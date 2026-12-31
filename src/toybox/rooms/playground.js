/**
 * How the village playground looks, in files of its own (toybox/rooms.js). Its map, its solids and its stages are with the first four places
 * (toybox/places.js), and what collides is what always did: nothing here is hit by anything.
 *   playgroundKit.js   the slide, the swings, the merry-go-round and the rest, over their solids
 *   playgroundYard.js  the ground, grass, trees, fence and village round them
 *   playgroundLife.js  what moves by itself: wind, washing, leaves, sparrows, a cat's tail
 */
import { MAPS } from '../places.js';
import { contactShadows } from '../../world/roomKit.js';
import { buildKit } from './playgroundKit.js';
import { buildLife } from './playgroundLife.js';
import { buildYard } from './playgroundYard.js';

let life = null;
function build(arena, map) {
    const group = new THREE.Group(); group.name = 'toybox:playground';
    buildYard(group); group.add(contactShadows(arena.solids)); buildKit(group, map); life = buildLife(group, map);
    return { group, blades: null };
}

export default { map: MAPS.playground, build, step(dt, s, run) { life?.step(dt, s, run.t); } };
