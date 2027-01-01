/**
 * The garage: everything the player flies or drives, and what can be changed about its looks. Looks only: nothing here
 * touches speed, health, damage or what is hit. Plain data, no three.js: the start menu, the career record and the tests
 * read it; player/dress.js puts it on the models.
 *
 *   GARAGE         one entry a machine, in the order the Hangar lists them:
 *     id           as in ui/craftIcons.js (its name and silhouette) and toybox/briefs.js `rides`
 *     group        'jet' | 'armed' | 'craft' | 'machine': the Hangar's headings
 *     body, trim   its factory colours that a paint replaces: the first is the tone the paint is mixed for, the others are its
 *                  lighter and darker shades and stay so. The jet has its own way (player/paint.js)
 *     badges       where its emblem goes: [x, y, z, radius, yaw in degrees]; yaw 90 looks to the left (+x). None: no emblem
 *     extras       three things to put on it: { id, name, prop, at, s, ry }. prop: player/props.js; `at` in the machine's own frame, as
 *                  it hangs on the plane; s: its size. The first is there from the start, the others are earned (toybox/briefs.js rideStars)
 *     on           the child of the model that carries the badges and the extras, where that is not the model itself (a turret, a
 *                  cab that turns): its index
 *     view         [height, radius] the Hangar's picture is taken at, for a machine with a long boom
 *   machine(id)    the entry, or null
 *   cleanLook(id, look, open)   { paint, decal, extra } with everything unknown, not `open(item)` or left at the factory's dropped;
 *                  null when nothing is left
 */
import { COSMETICS } from './catalog.js';

const extra = (id, name, prop, at, s, ry = 0) => Object.freeze({ id, name, prop, at, s, ry });
/** The same badge on both sides. */
const sides = (left, right, y, z, r) => [[left, y, z, r, 90], [right, y, z, r, -90]];

export const GARAGE = Object.freeze([
    { id: 'jet', group: 'jet', extras: [extra('pennant', 'Pennant', 'flag', [0, 0.36, -2.6], 0.13), extra('duck', 'Rubber duck', 'duck', [0, 0.55, -0.4], 0.1), extra('star', 'Golden star', 'star', [0, 0.38, -2.4], 0.14)] },

    { id: 'tank', group: 'armed', on: 3, body: [0x5f7a3a, 0x3d5127], trim: [0xd8552b], badges: [[0, 7, -16.8, 3.3, 180]],
        extras: [extra('cat', 'Sleeping cat', 'cat', [4, 13.1, -3], 0.75, 200), extra('teddy', 'Teddy bear', 'teddy', [4, 13.1, -4], 0.75), extra('crown', 'Golden crown', 'crown', [-3.6, 15.6, -3], 0.75)] },
    { id: 'ram', group: 'craft', body: [0xf3ead6, 0xe4d7ba, 0xd2c19c], trim: [0xc8352a],
        extras: [extra('sunflower', 'Sunflower', 'sunflower', [0, 17, -3], 0.8), extra('beanie', 'Propeller cap', 'beanie', [0, 17, -3], 1), extra('crown', 'Golden crown', 'crown', [0, 17, -3], 1)] },
    { id: 'heli', group: 'armed', body: [0xd62f2a], trim: [0x1f3f78], badges: sides(3, -3, -1.4, -2.6, 0.95),
        extras: [extra('wreath', 'Fir wreath', 'wreath', [0, -1.5, 8.1], 0.2), extra('luggage', 'Suitcases', 'luggage', [0, 2.85, -6.4], 0.26, 90), extra('star', 'Golden star', 'star', [0, 7.4, -14.6], 0.22)] },
    { id: 'sub', group: 'armed', body: [0xf4bd2a], trim: [0xd8412f], badges: sides(2.75, -2.75, 8.2, 0.6, 1.5),
        extras: [extra('duck', 'Rubber duck', 'duck', [0, 11.6, -2], 0.36), extra('jolly', 'Pirate flag', 'jolly', [0, 11.4, -3.2], 0.42), extra('captain', 'Captain\'s cap', 'captain', [0, 11.6, -1.6], 0.42)] },
    { id: 'boat', group: 'armed', body: [0xd2392e], trim: [0x2f6ba8], badges: sides(8.75, -8.75, 0.6, -8, 1.5),
        extras: [extra('gull', 'Seagull', 'gull', [3, 12.55, -2.6], 0.5), extra('lantern', 'Lantern', 'lantern', [-3.4, 12.55, -3], 0.5), extra('anchor', 'Golden anchor', 'anchor', [0, 12.55, -1.6], 0.5)] },
    { id: 'wyvern', group: 'armed', body: [0x4a4650, 0x2c2a33, 0x24222b, 0x3a3842], trim: [0x7e4d45, 0x6a3f3c, 0x54312f, 0x3c2529],
        extras: [extra('banner', 'War banner', 'banner', [0, 0.5, -1.1], 0.16), extra('lantern', 'Lantern', 'lantern', [0, 0.44, -2.2], 0.17), extra('raven', 'Raven', 'raven', [0, 0.42, -2.1], 0.2)] },
    { id: 'gryphon', group: 'armed', body: [0xb9823f, 0x8f5f2c, 0xdcb67c, 0xd9c39a, 0xc8a878, 0x8a6038, 0x7a5230, 0x5c3d26, 0x80552f], trim: [0xb5382c, 0x35608f],
        extras: [extra('banner', 'War banner', 'banner', [0, 0.6, -1.1], 0.16), extra('mug', 'Mug of root beer', 'mug', [0, 0.54, -1.35], 0.15), extra('bell', 'Golden bell', 'bell', [0, 0.54, -1.3], 0.12)] },

    { id: 'cardboard', group: 'craft', body: [0xc6965c, 0xd8ae74, 0x9c6e3c], trim: [0x2c62c9], badges: sides(1.16, -1.16, 0.35, -3, 0.36),
        extras: [extra('pennant', 'Pennant', 'flag', [0, 0.95, -1], 0.13), extra('balloons', 'Balloons', 'balloons', [0, 0.95, -1.2], 0.12), extra('star', 'Golden star', 'star', [0, 2.42, -4], 0.11)] },
    { id: 'firefly', group: 'craft', body: [0xd6dfb4, 0xbfca9b], trim: [0xc4472a], badges: sides(1.74, -1.74, 0.08, 0.95, 0.22),
        extras: [extra('sunflower', 'Sunflower', 'sunflower', [0, 0.64, 0.6], 0.09), extra('beanie', 'Propeller cap', 'beanie', [0, 0.78, 0.5], 0.1), extra('planet', 'Planet on a spring', 'planet', [0, 0.75, 0.5], 0.11)] },
    { id: 'shuttle', group: 'craft', body: [0xf2f1ec, 0xf4f4f0], trim: [0x2456b8], badges: sides(1.14, -1.14, 0.55, -1, 0.42),
        extras: [extra('dish', 'Satellite dish', 'dish', [0, 1.4, 2.1], 0.09), extra('planet', 'Planet on a spring', 'planet', [0, 1.4, 2.1], 0.11), extra('star', 'Golden star', 'star', [0, 2.74, -4.2], 0.11)] },
    { id: 'rocket', group: 'craft', body: [0xd8382c], trim: [0x2d62b4], badges: sides(1.02, -1.02, 0.1, 2.65, 0.32),
        extras: [extra('bow', 'Gift bow', 'bow', [0, 1.16, 0.4], 0.13), extra('robot', 'Tin robot', 'robot', [0, 1.15, 0.35], 0.12), extra('crown', 'Golden crown', 'crown', [0, 1.16, 0.4], 0.13)] },

    { id: 'tractor', group: 'machine', body: [0xc8352a], trim: [0x2f64a8], badges: sides(8.1, -8.1, 18.5, 20, 3.6),
        extras: [extra('flowers', 'Pot of flowers', 'flowers', [0, 24.55, 27], 0.85), extra('pumpkin', 'Pumpkin', 'pumpkin', [0, 24.55, 14], 0.9), extra('rooster', 'Golden rooster', 'rooster', [0, 24.55, 22], 1)] },
    { id: 'combine', group: 'machine', on: 0, body: [0x2f64a8, 0x21406e, 0x3a74bd], trim: [0xc8352a], badges: sides(16.6, -16.6, 26, -44, 4),
        extras: [extra('cowbell', 'Cowbell', 'cowbell', [0, 43, 41], 0.8), extra('sunflower', 'Sunflower', 'sunflower', [-9, 54.4, 24], 1), extra('crown', 'Golden crown', 'crown', [0, 54.6, 34], 1.1)] },
    { id: 'loader', group: 'machine', on: 0, body: [0xf2b01e, 0xc98a12], trim: [0x2a2e35], badges: [[0, 15, -36, 3.6, 180]],
        extras: [extra('cone', 'Traffic cone', 'cone', [5, 46, -4], 0.9), extra('hardhat', 'Hard hat', 'hardhat', [0, 46.1, -4], 1.2), extra('cup', 'Golden cup', 'cup', [0, 46.1, -4], 1)] },
    { id: 'cyclops', group: 'machine', view: [34, 58], body: [0x4f7ea8], trim: [0xf0b32a], badges: [[0, 20, 40, 3, 0]],
        extras: [extra('flowers', 'Pot of flowers', 'flowers', [0, 40, 24], 1), extra('gnome', 'Garden gnome', 'gnome', [0, 40, 24], 1), extra('rooster', 'Golden rooster', 'rooster', [0, 40, 24], 1)] },
    { id: 'plough', group: 'machine', on: 0, body: [0xf28a1e, 0xc86a10, 0xd97410], trim: [0xd23a32], badges: sides(17.2, -17.2, 16, 6, 3.2),
        extras: [extra('snowman', 'Snowman', 'snowman', [0, 26.3, -22], 1.2), extra('tree', 'Christmas tree', 'tree', [0, 26.3, -24], 1.3), extra('bear', 'Polar bear', 'bear', [0, 26.3, -22], 1.3)] },
    { id: 'hovercraft', group: 'machine', on: 0, body: [0xe8542f, 0xb83a1c], trim: [0xf0b832], badges: sides(28.1, -28.1, 8, -18, 2.4),
        extras: [extra('penguin', 'Plush penguin', 'penguin', [7, 35, 14], 1), extra('bobble', 'Bobble hat', 'bobble', [0, 35, 17], 1.5), extra('cup', 'Golden cup', 'cup', [0, 35, 17], 1.1)] },
    { id: 'firetruck', group: 'machine', body: [0xd8322a, 0xa82420], trim: [0xf7c02c, 0xe2b04a], badges: sides(16.4, -16.4, 17, 24, 3.2),
        extras: [extra('dog', 'Dalmatian', 'dog', [-13, 39.7, 9], 1.1), extra('teddy', 'Teddy bear', 'teddy', [13, 39.7, 9], 1.1), extra('bell', 'Golden bell', 'bell', [-14, 39.8, 12], 0.9)] },
    { id: 'ambulance', group: 'machine', body: [0xf7f5ef, 0xe4e0d6], trim: [0xd8322a, 0xb82620], badges: sides(16.6, -16.6, 23, 2, 3.4),
        extras: [extra('teddy', 'Teddy bear', 'teddy', [0, 38.2, -12], 1.05), extra('flowers', 'Pot of flowers', 'flowers', [-7, 38.2, -14], 0.95), extra('cup', 'Golden cup', 'cup', [0, 38.2, -12], 0.95)] },
    { id: 'ballista', group: 'machine', view: [34, 58], body: [0x3f6fb0], trim: [0xe2b048], badges: [[14.4, 16, -2, 3.6, 90], [-14.4, 16, -2, 3.6, -90]],
        extras: [extra('pumpkin', 'Pumpkin', 'pumpkin', [0, 27, -36], 0.8), extra('pennant', 'Pennant', 'flag', [14, 26.6, -36], 1.1), extra('rooster', 'Golden rooster', 'rooster', [0, 27, -36], 0.9)] },
    { id: 'crane', group: 'machine', on: 0, view: [34, 58], body: [0xf08a24, 0xc4641a], trim: [0xf6c12a, 0xd23f30], badges: sides(-2.4, -18.3, 28, -14, 3.6),
        extras: [extra('hardhat', 'Hard hat', 'hardhat', [-10, 41.5, -12], 1.4), extra('cat', 'Sleeping cat', 'cat', [-10, 41.5, -12], 1.4, 60), extra('nut', 'Golden nut', 'nut', [-10, 41.5, -12], 1.4)] },
    { id: 'squad', group: 'machine', body: [0xd2a468, 0xb98a52], trim: [0xd23f3a], badges: sides(13, -13, 17.5, 4, 3),
        extras: [extra('pennant', 'Pennant', 'flag', [11.5, 8.5, -11], 1.1), extra('balloons', 'Balloons', 'balloons', [-11.5, 8.5, -11], 1.1), extra('cupcake', 'Cupcake', 'cupcake', [9, 9, -8], 0.9)] },
    { id: 'bintruck', group: 'machine', body: [0xf27a1e, 0xc85a12], trim: [0x4aa04a], badges: sides(16.8, -16.8, 16, 29, 3),
        extras: [extra('teddy', 'Teddy bear', 'teddy', [0, 11, 40], 0.9), extra('gnome', 'Garden gnome', 'gnome', [13, 38.2, 20], 0.9), extra('cup', 'Golden cup', 'cup', [13, 38.2, 20], 0.8)] },
    { id: 'roller', group: 'machine', body: [0x3f9a7a, 0x2c7560], trim: [0xd23a32, 0xb02c26], badges: sides(20.1, -20.1, 44, 24, 4),
        extras: [extra('gingerbread', 'Gingerbread man', 'gingerbread', [0, 78, 4], 1.4), extra('chef', 'Chef\'s hat', 'chef', [0, 78, 6], 1.7), extra('pin', 'Golden rolling pin', 'pin', [0, 78, 6], 1.7)] },
    { id: 'wrecker', group: 'machine', on: 0, view: [36, 62], body: [0xd8402f, 0xa82c22], trim: [0xf6c12a], badges: sides(0.1, -20.7, 28, -14, 3.6),
        extras: [extra('hardhat', 'Hard hat', 'hardhat', [-10, 45.7, -10], 1.4), extra('jolly', 'Pirate flag', 'jolly', [-10, 45.7, -10], 1.4), extra('crown', 'Golden crown', 'crown', [-10, 45.7, -10], 1.4)] },
    { id: 'excavator', group: 'machine', on: 0, view: [26, 52], body: [0x1f9c98, 0x157270], trim: [0xf6b52a], badges: sides(19.1, -19.1, 27, -18, 3.6),
        extras: [extra('cactus', 'Cactus', 'cactus', [-9, 37.2, -18], 1.3), extra('bone', 'Bone', 'bone', [-9, 37.2, -16], 1.3), extra('dino', 'Golden dinosaur', 'dino', [-9, 37.2, -16], 1.3)] },
    { id: 'train', group: 'machine', on: 0, body: [0x23797d, 0x2f7f86], trim: [0xc8352a, 0x8a2a22], badges: sides(15.2, -15.2, 16, -21, 4),
        extras: [extra('conductor', 'Conductor\'s cap', 'conductor', [0, 47.6, -12], 1.4), extra('luggage', 'Suitcases', 'luggage', [0, 47.6, -24], 1.5), extra('bell', 'Golden bell', 'bell', [0, 47.7, -14], 1.1)] },
].map(m => Object.freeze({ body: [], trim: [], badges: [], view: null, ...m })));

export const machine = id => GARAGE.find(m => m.id === id) ?? null;

export function cleanLook(id, look, open = () => true) {
    const m = machine(id), out = {};
    if (!m || !look || typeof look !== 'object') return null;
    for (const kind of ['paint', 'decal']) { // the jet's own are the career's cosmetics
        const list = id === 'jet' || (kind === 'decal' && !m.badges.length) ? [] : COSMETICS[kind], i = list.findIndex(o => o.id === look[kind]);
        if (i > 0 && open(list[i])) out[kind] = list[i].id;
    }
    if (m.extras.some(e => e.id === look.extra)) out.extra = look.extra;
    return Object.keys(out).length ? out : null;
}
