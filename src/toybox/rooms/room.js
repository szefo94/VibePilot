/**
 * The attic bedroom's looks and what moves in it. Its map, tasks and bosses are with the first four places (toybox/places.js, pools.js, bosses.js):
 * nothing here can be hit or stops a shot, and what is solid is what the arena says.
 *
 *   roomLook.js     walls, floor, window and furniture, each piece filling the solid it stands for
 *   roomThings.js   what lies about, and what moves: train, mobile, cuckoo clock, curtains, clouds, dust in the sun
 *   roomPaint.js    everything painted: floor, wallpaper, rug, posters, letters on the blocks
 */
import { MAPS } from '../places.js';
import { buildRoom } from './roomLook.js';

/** Late in the afternoon: a low sun through the window, the shadows a little blue. */
const sky = { fogDensity: 0.00008, horizon: 0x4a3428, background: 0x4a3428, light: { ambient: 0.3, hemi: [0xffeedd, 0x9a7458, 0.62], sun: [0xffdcae, 1], sunDir: [0.62, 0.66, -0.25] } };
let moving = null;

export default {
    map: { ...MAPS.room, sky },
    build(arena) { const { group, step } = buildRoom(arena); moving = step; return { group, blades: null }; },
    step(dt, s) { moving?.(s); },
};
