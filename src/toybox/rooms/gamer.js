/**
 * The gamer's bedroom's looks and what moves in it. Its map, tasks and bosses are with the first four places (toybox/places.js, pools.js, bosses.js):
 * nothing here can be hit or stops a shot, and what is solid is what the arena says.
 *
 *   gamerLook.js     floor, walls, window on the town, door, what hangs; the furniture is the multiplayer Bedroom's (world/bedroom/furniture.js)
 *   gamerThings.js   the shelf with its console, amplifier, guitar, skateboard, what lies about; what moves
 *   gamerPaint.js    everything painted: floor, carpet, wallpaper, posters, the game on the monitor
 */
import { MAPS } from '../places.js';
import { buildGamerRoom } from './gamerLook.js';

/** Late in the evening: the lamp's warm light from above, all the rest from the strips. */
const sky = { fogDensity: 0.0001, horizon: 0x1c1a2e, background: 0x1c1a2e, light: { ambient: 0.36, hemi: [0xc4bcff, 0x74506a, 0.66], sun: [0xffdcb4, 0.86], sunDir: [0.3, 0.85, -0.42] } };
let moving = null;

export default {
    map: { ...MAPS.gamer, sky },
    build(arena, map) { const { group, blades, step } = buildGamerRoom(arena, map); moving = step; return { group, blades }; },
    step(dt, s) { moving?.(s); },
};
