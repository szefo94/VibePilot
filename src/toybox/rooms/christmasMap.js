/**
 * The living room on Christmas Eve as data (see toybox/places.js for the fields), flown by helicopter. What the solids look like is in
 * christmasLook.js.
 *
 * Every y is measured from the floor; 1 m is 330 units, the helicopter as long as a finger.
 *   HALL    half the width and depth, and the height       TREE   where it stands, its tiers [radius, from, to], its tip
 *   ROOM    what is used and where: the pad on the table, the tub with the carp, the wreath, where the star lies, the open floor (`rug`: middle
 *           and radius), the cat's armchair and basket, the nutcracker's place, the golden nuts, the yarn, the music box and its key
 *   PERCH   where the gingerbread people have got stuck (their feet); PERCHED of them are, each flight others
 *   GIFTS   where the small presents lie, HOMES where they belong · CANDLES the ones that burn where they should not
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });

export const HALL = Object.freeze({ x: 680, z: 600, h: 770 });
export const TREE = Object.freeze({ x: 440, z: 340, tiers: [[185, 80, 215], [145, 215, 345], [100, 345, 465], [55, 465, 560]], tip: 610 });
export const TABLE = Object.freeze({ x: -230, z: 130, w: 460, d: 260, top: 250 });
export const CHAIRS = Object.freeze([[-340, 335, Math.PI], [-130, 335, Math.PI], [-230, -60, 0]]);
export const WINDOW = Object.freeze({ x: -150, y: 370, w: 330, h: 300, rod: 570 });
export const ROOM = Object.freeze({
    pad: [-230, TABLE.top + 5, 130], tub: [-20, 0, -330], tubR: 88, water: 82, wreath: [270, 214, -527], wreathR: 60, star: [150, 10, 60], rug: [120, 30, 270],
    chair: [470, 95, -150], basket: [-560, 0, 330], basketR: 74, nut: [215, 0, 470], golden: [[400, 14, 30], [-90, 14, 470], [140, 14, -405]], yarn: [330, 20, -330], fish: [-80, TABLE.top, 150], lamp: [600, 0, -440], clock: [645, 0, 60], box: [130, 0, -190], key: [-130, 14, -470], chandelier: [40, 548, 30],
});
export const PERCH = Object.freeze([[-470, 460, -556], [-622, 317, -190], [-335, 577, 570], [116, 564, 30], [640, 422, 60], [600, 502, -440], [535, 327, -150], [-622, 317, 110]].map(Object.freeze));
export const PERCHED = 3;
export const GIFTS = Object.freeze([[-560, 0, -430], [560, 0, -330], [-430, 0, 480]].map(Object.freeze));
export const HOMES = Object.freeze([[-596, 317, -40], [300, 62, 180], [-20, 251, 90]].map(Object.freeze)); // mantelpiece, on the big box under the tree, the end of the table
export const CANDLES = Object.freeze([[-20, 196, 575], [-280, 196, 575], [-622, 317, 60], [120, 200, -530], [420, 200, -530], [-400, 250, 60]].map(Object.freeze));

export const CHRISTMAS = {
    vehicle: 'heli',
    arena: {
        id: 'toybox-christmas', room: { min: [-HALL.x, F, -HALL.z], max: [HALL.x, F + HALL.h, HALL.z] }, floor: F, ceiling: F + HALL.h, flags: [],
        solids: [
            box('table', TABLE.x, TABLE.top - 16, TABLE.z, TABLE.w, 16, TABLE.d), ...[-1, 1].flatMap(a => [-1, 1].map(b => box(`table.leg${a}${b}`, TABLE.x + a * 200, 0, TABLE.z + b * 105, 24, TABLE.top - 16, 24))),
            ...CHAIRS.flatMap(([x, z, a], i) => [box(`chair${i}`, x, 100, z, 110, 30, 100), box(`chair${i}.back`, x, 130, z - Math.cos(a) * 46, 104, 200, 12), ...[-1, 1].flatMap(s => [-1, 1].map(q => box(`chair${i}.leg${s}${q}`, x + s * 46, 0, z + q * 42, 12, 100, 12)))]),
            cyl('tree.pot', TREE.x, 0, TREE.z, 62, 80), ...TREE.tiers.map(([r, a, b], i) => cyl(`tree${i}`, TREE.x, a, TREE.z, r, b - a, { m: SOFT })), cyl('tree.top', TREE.x, 560, TREE.z, 10, 44, { m: SOFT }),
            box('mantel', -632, 300, -40, 96, 16, 440), box('hearth.l', -640, 0, -190, 80, 300, 120), box('hearth.r', -640, 0, 110, 80, 300, 120), box('hearth.back', -668, 0, -40, 24, 300, 180), box('chimney', -650, 316, -40, 60, HALL.h - 316, 260),
            box('sideboard', 270, 0, -535, 440, 200, 120), box('shelf', -470, 0, -560, 300, 460, 80), box('clock', 645, 0, 60, 70, 420, 110), box('sill', WINDOW.x, 180, 580, 420, 16, 40), box('rod', WINDOW.x, 563, 568, 470, 14, 14),
            box('curtain.l', WINDOW.x - 205, 20, 578, 60, 543, 26, { m: SOFT }), box('curtain.r', WINDOW.x + 205, 20, 578, 60, 543, 26, { m: SOFT }),
            cyl('tub', ROOM.tub[0], 0, ROOM.tub[2], ROOM.tubR, 62), cyl('lamp.pole', ROOM.lamp[0], 0, ROOM.lamp[2], 8, 400), cyl('lamp.shade', ROOM.lamp[0], 400, ROOM.lamp[2], 62, 100),
            box('armchair', 470, 0, -150, 210, 94, 190, { m: SOFT }), box('armchair.back', 548, 94, -150, 54, 232, 190, { m: SOFT }), ...[-1, 1].map(s => box(`armchair.arm${s}`, 455, 94, -150 + s * 84, 170, 52, 26, { m: SOFT })),
            cyl('chandelier', ROOM.chandelier[0], ROOM.chandelier[1], ROOM.chandelier[2], 100, 14), cyl('chandelier.rod', ROOM.chandelier[0], 562, ROOM.chandelier[2], 9, HALL.h - 562),
            box('gift.big', 300, 0, 180, 96, 60, 84), box('gift.tall', 585, 0, 215, 74, 120, 74), box('gift.flat', 330, 0, 270, 70, 44, 60),
            cyl('basket', ROOM.basket[0], 0, ROOM.basket[2], ROOM.basketR, 34, { m: SOFT }), box('logs', -632, 0, 215, 90, 80, 60), box('musicbox', ROOM.box[0], 0, ROOM.box[2], 138, 56, 108),
        ],
    },
    sky: { fogDensity: 0.00012, horizon: 0x2a1c1a, background: 0x140f1c, light: { ambient: 0.3, hemi: [0xffe6c4, 0x6a4a3c, 0.85], sun: [0xffd8a0, 1.0], sunDir: [-0.25, 0.9, 0.3] } },
    starts: [[-230, 330, -330, 0.35], [110, 330, 300, Math.PI], [-430, 380, -60, 1.2]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { from: [
            { id: 'rescue', step: 'Rescue the gingerbread people', kind: 'rescue', points: 28, target: 70, why: 'The gingerbread people have climbed up for sweets and cannot get down. Hover right over each, and take them to the table.' },
            { id: 'presents', step: 'Deliver the presents', kind: 'presents', points: 28, target: 72, why: 'Three small presents lie in the wrong places. Pick each up with the hook and put it down where the marker shows.' },
        ] },
        { from: [
            { id: 'fire', step: 'Put out the wreath', kind: 'fire', points: 22, target: 50, why: 'A candle has fallen over, and the wreath is burning. Dip the bucket in the carp\'s tub and pour the water over the flames.' },
            { id: 'candles', step: 'Blow the candles out', kind: 'snuff', points: 22, target: 54, why: 'Six candles burn where they should not. Hover low over each until the wind of the rotor blows it out.' },
        ] },
        { kind: 'star', step: 'Hang up the first star', points: 15, target: 30, why: 'Christmas Eve supper begins with the first star. Pick the star up with the hook and set it on the top of the tree.' },
        { from: [
            { id: 'general', step: 'Crack General Nut', kind: 'boss', points: 35, target: 80, why: 'The lights have woken General Nut, the nutcracker, and he attacks you. First shoot off his arm with the sabre.', boss: { kind: 'general' } },
            { id: 'cat', step: 'Put the cat to bed', kind: 'boss', points: 35, target: 80, why: 'The lights have woken the cat, and he wants the fish. Pick up the ball of wool with the hook and tire him out with it.', boss: { kind: 'cat' } },
            { id: 'dancer', step: 'Dance with the dancer', kind: 'boss', points: 35, target: 80, why: 'The lights have woken the dancer in the music box. She is made of porcelain, so shoot at the mirrors round her and not at her.', boss: { kind: 'dancer' } },
        ] },
    ],
    toys: [[-630, 60, -40], [-230, 110, 130], [440, 40, -400]].map(([x, y, z]) => [x, F + y, z]), // in the cold hearth, under the table, behind the armchair
};
