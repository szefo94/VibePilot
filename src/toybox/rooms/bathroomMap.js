/**
 * The bathroom's map as data (see toybox/places.js for the fields). What the solids look like is in bathroomLook.js.
 *
 * Every y is measured from the floor; 1 m is 330 units, the plane is fly-sized.
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';
import { POOLS } from '../pools.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const soft = { m: SOFT };

export const BATHROOM = {
    arena: {
        id: 'toybox-bathroom', room: { min: [-620, F, -620], max: [620, F + 760, 620] }, floor: F, ceiling: F + 760, flags: [],
        solids: [
            box('tub.bottom', 0, 0, 355, 900, 40, 450), box('tub.south', 0, 40, 130, 900, 200, 40), box('tub.north', 0, 40, 580, 900, 200, 40), box('tub.west', -450, 40, 355, 40, 200, 410), box('tub.east', 450, 40, 355, 40, 200, 410),
            box('tap.stand', -448, 240, 355, 36, 100, 30), box('tap.spout', -400, 322, 355, 100, 34, 26),
            cyl('shower.pipe', 60, 300, 600, 8, 290), box('shower.arm', 60, 586, 500, 18, 20, 190), cyl('shower.rose', 60, 545, 382, 68, 24),
            cyl('basin.foot', 565, 0, -150, 40, 200), box('basin.bowl', 545, 205, -150, 150, 17, 250), box('basin.rim.w', 480, 222, -150, 20, 45, 250), box('basin.rim.e', 610, 222, -150, 20, 55, 250), ...[-1, 1].map(s => box(`basin.rim.${s}`, 545, 222, -150 + s * 105, 110, 45, 40)), box('basin.tap', 560, 276, -150, 80, 68, 20),
            box('mirror', 611, 316, -150, 18, 248, 234),
            box('wc.foot', -486, 0, -330, 160, 90, 90), box('wc.bowl', -486, 90, -330, 180, 60, 136), box('wc.tank', -588, 138, -330, 64, 130, 156), box('wc.roll', -592, 160, -198, 56, 60, 60),
            box('washer.west', 162, 0, -520, 24, 250, 180), box('washer.east', 338, 0, -520, 24, 250, 180), box('washer.top', 250, 196, -520, 200, 54, 180), box('washer.foot', 250, 0, -520, 200, 50, 180), box('washer.back', 250, 50, -600, 200, 150, 20), box('washer.door', 152, 50, -370, 40, 144, 116),
            box('washer.pile', 206, 250, -516, 90, 56, 70, soft), box('washer.powder', 308, 250, -540, 58, 74, 32), cyl('basket', -90, 0, -540, 66, 160),
            box('towel', -596, 270, -4, 38, 214, 112, soft), box('ladder', -604, 140, 0, 18, 390, 150),
            cyl('stool', 470, 0, 60, 50, 150), cyl('stool.bottle', 452, 150, 48, 18, 84), cyl('stool.pump', 492, 150, 72, 14, 78),
            box('shelf', 420, 415, 588, 210, 12, 60), cyl('shelf.0', 350, 427, 590, 19, 100), cyl('shelf.1', 398, 427, 586, 21, 88), cyl('shelf.2', 442, 427, 592, 16, 108),
            box('scales', -330, 0, -480, 112, 18, 100), cyl('pot', -545, 0, -110, 44, 74), { k: 'sph', id: 'fern', c: [-545, F + 130, -110], r: 60, m: SOFT, hidden: true },
        ],
    },
    sky: { fogDensity: 0.0001, horizon: 0xd9ece6, background: 0xd9ece6, light: { ambient: 0.24, hemi: [0xfdf6e4, 0x8ab0ae, 0.52], sun: [0xffeccb, 0.85], sunDir: [-0.38, 0.7, 0.42] } },
    starts: [[0, 330, -480, 0], [-420, 380, -120, 1.2], [430, 420, -330, -0.7]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { extra: POOLS.bathroom },
        { kind: 'taps', points: 20, target: 45, why: 'The toy pirates are stranded in the dry tub, and only fight when they float. Shoot at the wheels of the taps to let water in.' },
        { kind: 'fleet', points: 40, target: 70, why: 'Sink the whole pirate fleet. When the ships hide in the foam, shoot at the shower lever to rinse it off.' },
        { kind: 'boss', points: 40, target: 100, why: 'Admiral Quack is a rubber duck, and rubber throws bullets back. Shoot at the guns on the deck first.', boss: { kind: 'duck' } },
    ],
    fightFrom: 330, // the scripted pilot of the tests keeps above the tub's rim: from lower down it hides what is in it
    toys: [[250, 124, -452], [590, 604, -150], [520, 110, -228]].map(([x, y, z]) => [x, F + y, z]),
};
