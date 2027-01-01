/**
 * The siege of Whitebell as data (see toybox/places.js for the fields). What the solids look like is in whitebellLook.js.
 *
 * Every y is measured from the plain. The white city is a hill of five round terraces at -z, its gate looks at +z over the
 * battlefield; the dark host has come up the road from +z. One man is about 2.4 units high, so the beast is as big beside him as
 * it should be, and the city is a city.
 *   CITY     its middle [x, z] and the terraces from the wall up: { r: radius, top: height of its walk, roofs: how high its houses reach }
 *   GATE     where the gate is, its two towers (`side` off the road), the wheels of the drawbridge's chains, the moat
 *   FIELD    `beacons` { at: [x, z], foot: height of its mound }, `rides` of the torch-bearers (the first from beacon to beacon, the second from a
 *            postern), the ram's `road`, `drums`, `banners` { a: angle on the wall, tier }, `slings`: the defenders' trebuchets, and `posterns`
 *   KING     the statue on the top terrace: `at`, `lamps` { a, r } round him and the bell `tower`
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });

export const CITY = Object.freeze({ x: 0, z: -400, tiers: [{ r: 330, top: 46, roofs: 20 }, { r: 268, top: 88, roofs: 18 }, { r: 206, top: 130, roofs: 18 }, { r: 146, top: 172, roofs: 0 }, { r: 92, top: 214, roofs: 0 }] });
/** A point of the city at angle `a` (0: over the gate, growing to +x) and radius r. */
export const round = (a, r) => [CITY.x + Math.sin(a) * r, CITY.z + Math.cos(a) * r];
export const GATE = Object.freeze({ z: -66, side: 34, tower: 15, high: 84, wide: 30, tall: 40, wheels: [[-34, 60, -44], [34, 60, -44]], moat: [338, 366] });
export const FIELD = Object.freeze({
    beacons: [{ at: [-430, 40], foot: 30 }, { at: [-560, 400], foot: 34 }, { at: [500, 270], foot: 34 }], fire: 78, // the flames above the mound's foot
    rides: [[[-404, 66], [-350, 150], [-380, 280], [-470, 370], [-524, 392]], [[262, -190], [330, -90], [360, 60], [400, 190], [464, 262]]],
    road: [[70, 330], [30, 230], [-26, 130], [0, 40], [0, -18]], strike: -44,
    drums: [[-190, 215], [-66, 240], [136, 240], [236, 205]],
    banners: [{ a: -0.62, tier: 0 }, { a: 0.62, tier: 0 }, { a: -0.3, tier: 1 }, { a: 0.3, tier: 1 }],
    slings: [{ a: -0.86, r: 344, top: 58 }, { a: 0.86, r: 344, top: 58 }, { a: 0, r: 196, top: 152 }],
    posterns: [[-190, -106], [190, -106]],
});
/** Where the city burns, more of it as the siege goes on: [angle, tier, how far in from its wall]. */
export const FIRES = Object.freeze([[-0.5, 0, 24], [0.75, 0, 40], [-1.0, 1, 30], [0.35, 1, 24], [0.1, 0, 44], [-0.3, 2, 30], [0.9, 2, 28], [-0.75, 0, 40], [0.55, 1, 40], [-0.15, 1, 30]]);
export const KING = Object.freeze({ at: [0, 214, -400], stone: 12, lamps: [{ a: -0.95, r: 120 }, { a: 0.95, r: 120 }, { a: Math.PI, r: 120 }], spire: 58, tower: { at: [-72, 214, -400], half: 11, high: 92 } });
export const RUINS = Object.freeze({ wall: [[-330, 190, 150], [-590, 215, 120], [330, 170, 120], [640, 90, 110]], mill: [400, 480], arch: [-250, 520], tree: [640, 520], towers: [[-250, 70, -0.62], [262, 64, 0.62]] });

const at3 = ([x, z], y = 0) => [x, y, z];
export const WHITEBELL = {
    arena: {
        id: 'toybox-whitebell', room: { min: [-1010, F, -960], max: [1010, F + 700, 960] }, floor: F, ceiling: F + 700, flags: [], edge: { x: 850, z: 800, top: F + 500 },
        solids: [
            ...CITY.tiers.map(({ r, top }, i) => { const under = CITY.tiers[i - 1]?.top ?? 0; return cyl(`tier.${i}`, CITY.x, under, CITY.z, r, top - under); }),
            ...CITY.tiers.filter(t => t.roofs).map(({ r, top, roofs }, i) => cyl(`roofs.${i}`, CITY.x, top, CITY.z, r - 14, roofs)),
            ...[-1, 1].map(s => cyl(`gate.${s}`, s * GATE.side, 0, GATE.z, GATE.tower, GATE.high)), box('gate.house', 0, GATE.tall, GATE.z - 4, 2 * GATE.side, 22, 22),
            ...FIELD.slings.map(({ a, r, top }, i) => cyl(`bastion.${i}`, ...at3(round(a, r)), 26, top)),
            ...FIELD.beacons.flatMap(({ at, foot }, i) => [cyl(`mound.${i}`, ...at3(at), 54, foot * 0.5), cyl(`mound.top.${i}`, ...at3(at), 32, foot), cyl(`beacon.${i}`, ...at3(at), 11, foot + FIELD.fire - 18)]),
            ...KING.lamps.map(({ a, r }, i) => cyl(`spire.${i}`, ...at3(round(a, r), 172), 7, KING.spire)),
            ...RUINS.wall.map(([x, z, w], i) => box(`ruin.${i}`, x, 0, z, w, 24, 12)), cyl('mill', ...at3(RUINS.mill), 20, 74), cyl('tree', ...at3(RUINS.tree), 9, 80, { m: SOFT }),
            ...[-1, 1].map(s => box(`arch.${s}`, RUINS.arch[0] + s * 34, 0, RUINS.arch[1], 16, 62, 16)), box('arch.top', RUINS.arch[0], 62, RUINS.arch[1], 84, 14, 16),
        ],
    },
    // The last light under a lid of cloud: the city stands in the sun, everything else in the ash
    sky: { dome: true, fogDensity: 0.00052, horizon: 0xa07a62, background: 0xa07a62, light: { fogDensity: 0.00052, zenith: 0x20232f, horizon: 0xb98a66, haze: 0x6d5a55, mountain: 0x3c3a44, cloud: 0x4a4650, clouds: 1.15, stars: 0, disc: 0xffd9a0, glow: 0xff9a4a, discSize: 0.9984, ambient: 0.34, hemi: [0xa0a6bc, 0x6a543e, 0.85], sun: [0xffcf9a, 1.3], sunDir: [-0.62, 0.36, 0.55] } },
    starts: [[0, 150, 430, Math.PI], [-650, 210, 180, 2.2], [650, 220, -60, -1.9]].map(([x, y, z, a]) => [x, F + y, z, a]),
    caps: { soft: 360, last: 480 }, // a beast is slower than the jet
    stages: [
        { kind: 'beacons', points: 25, target: 65, why: 'The city calls for help with burning beacons. Fire does not put out fire, but the beat of your wings does: fly through the flames.' },
        { extra: [
            { id: 'drums', kind: 'drums', points: 25, target: 40, step: 'Wake the war drums', why: 'The drummers have dozed off, and the ram is pulled to their beat. Wake them: fly low over their drums, or shoot at them.' },
            { id: 'banners', kind: 'banners', points: 25, target: 55, step: 'Eat the white banners away', why: 'As long as the white banners fly, the men at the trebuchets do not tire. Shoot acid at all four.' },
        ] },
        { kind: 'ram', points: 35, target: 80, why: 'Two trolls pull the ram to the gate. Shoot whoever attacks them on the way: without the ram the assault is over.' },
        { kind: 'boss', points: 40, target: 120, why: 'The First King built the city, and his statue still stands on the top of it. The alarm bell has woken him: put out the lamps that feed him.', boss: { kind: 'king', wait: { at: [KING.at[0], F + KING.at[1], KING.at[2]], r: 26, h: 134 } } },
    ],
    fightFrom: 230,
    toys: [[-250, 40, 520], [46, 234, -356], [0, 50, -764]].map(([x, y, z]) => [x, F + y, z]),
};
