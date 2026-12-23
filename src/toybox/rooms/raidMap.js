/**
 * The raid under the World Tree as data (see toybox/places.js for the fields). What the solids look like is in raidLook.js.
 *
 * Every y is measured from the valley floor. A road climbs from an old wardrobe in the south (+z), out of which the moth-eaten toys
 * come, past three camps on three terraces, each higher than the last, to the World Tree in the north (-z).
 *   CAMPS    { id, at: [x, z], r: radius of its terrace, top: its height, way: the road the attackers take to it, the last point where they
 *            stand and strike, den: what they climb out of, horn: [x, y, z] that calls the camp to arms }
 *   ground(x, z)   how high the ground is there: the terraces and their slopes
 *   TIN, DRUMS, GROVE   what stands in the camps and has a part to play: masts, bells, fires, the dew pond, the roots, the three horns
 *   TREE     the trunk: { at, r, high: where the light is that they all want }
 */
import { groundLevel } from '../../config.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel, SLOPE = 90;
const box = (id, x, y, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true });
const cyl = (id, x, y, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true });

export const CAMPS = Object.freeze([
    { id: 'tin', at: [-330, 400], r: 165, top: 26, way: [[60, 810], [-60, 705], [-220, 625], [-316, 512]], den: [60, 880], horn: [-330, 128, 560] },
    { id: 'drums', at: [300, 60], r: 165, top: 58, way: [[-140, 305], [20, 275], [150, 195], [214, 132]], den: [-190, 318], horn: [170, 160, 190] },
    { id: 'grove', at: [0, -470], r: 250, top: 96, way: [[236, -190], [130, -206], [30, -222], [4, -296]], den: [282, -172], horn: [0, 200, -240] },
]);
const smooth = k => k * k * (3 - 2 * k);
export const ground = (x, z) => CAMPS.reduce((y, { at, r, top }) => Math.max(y, top * smooth(Math.max(0, Math.min(1, 1 - (Math.hypot(x - at[0], z - at[1]) - r) / SLOPE)))), 0);

export const TREE = Object.freeze({ at: [0, -610], r: 56, high: 470 });
export const TIN = Object.freeze({ mast: [-330, 372], mastHigh: 172, fire: [-428, 466], bell: [-222, 340], bellHigh: 74 });
export const DRUMS = Object.freeze({ tower: [326, 22], towerHigh: 62, totem: [390, 118], ring: 84, drummers: [-0.35, 0.35, -0.85, 0.85, -1.35, 1.35] });
export const GROVE = Object.freeze({
    pond: [150, -430], roots: [[-150, -520], [-108, -440], [-44, -400], [30, -396], [84, -470], [128, -548], [-176, -604]],
    horns: [{ at: [-168, -372], kind: 'bugle' }, { at: [196, -520], kind: 'drum' }, { at: [0, -304], kind: 'dew' }], mushrooms: [[-206, -470, 24, 58], [-196, -548, 18, 44], [214, -458, 20, 50], [60, -300, 15, 38], [-92, -306, 17, 42]],
});
const [A, B, C] = CAMPS;
export const TOWERS = Object.freeze([[A, -1], [A, 1], [B, -1], [B, 1]].map(([c, s]) => { const [gx, gz] = c.way.at(-1), a = Math.atan2(gx - c.at[0], gz - c.at[1]) + s * 0.42; return { x: c.at[0] + Math.sin(a) * (c.r - 14), z: c.at[1] + Math.cos(a) * (c.r - 14), y: c.top, camp: c.id, h: 74 }; }));

export const RAID_MAP = {
    arena: {
        id: 'toybox-raid', room: { min: [-900, F, -1060], max: [900, F + 700, 1060] }, floor: F, ceiling: F + 700, flags: [], edge: { x: 760, z: 920, top: F + 560 },
        solids: [
            ...CAMPS.flatMap(({ id, at: [x, z], r, top }) => [cyl(`${id}.terrace`, x, 0, z, r, top), cyl(`${id}.slope`, x, 0, z, r + 42, top * 0.5)]),
            cyl('tree', TREE.at[0], C.top, TREE.at[1], TREE.r, 600 - C.top), cyl('tree.roots', TREE.at[0], C.top, TREE.at[1], TREE.r + 22, 34),
            box('wardrobe', 60, 0, 935, 210, 330, 90), box('den.drums', B.den[0], 0, B.den[1], 90, 52, 60), box('den.grove', C.den[0], 0, C.den[1], 90, 52, 60),
            ...TOWERS.map(({ x, z, y, camp, h }, i) => cyl(`${camp}.tower.${i}`, x, y, z, 17, h)),
            cyl('mast', TIN.mast[0], A.top, TIN.mast[1], 5, TIN.mastHigh), cyl('bell', TIN.bell[0], A.top, TIN.bell[1], 12, TIN.bellHigh - 20),
            cyl('drum.tower', DRUMS.tower[0], B.top, DRUMS.tower[1], 26, DRUMS.towerHigh), cyl('totem', DRUMS.totem[0], B.top, DRUMS.totem[1], 9, 60),
            ...GROVE.mushrooms.map(([x, z, r, h], i) => cyl(`mushroom.${i}`, x, C.top, z, r * 0.7, h)),
        ],
    },
    // The last of the evening: gold low in the south-west, a blue night coming down on the valley, and the tree that shines by itself
    sky: { dome: true, fogDensity: 0.00058, horizon: 0x5c6f8c, background: 0x5c6f8c, light: { fogDensity: 0.00058, zenith: 0x141c3e, horizon: 0xd9a27c, haze: 0x5a6a8a, mountain: 0x2c3a56, cloud: 0x6a6684, clouds: 0.75, stars: 0.7, disc: 0xffe0b0, glow: 0xff9a5a, discSize: 0.9986, ambient: 0.42, hemi: [0x9fb6e0, 0x3f5a4a, 1.0], sun: [0xffc890, 1.35], sunDir: [-0.6, 0.4, 0.62] } },
    starts: [[-620, 170, 790, 2.73], [-600, 230, 250, 1.7], [560, 230, 380, -2.2]].map(([x, y, z, a]) => [x, F + y, z, a]),
    raid: true, // nine short stages instead of two to four: tests/toybox.mjs
    caps: { soft: 720, last: 960 },
    stages: [
        { kind: 'bears', camp: 0, horn: true, points: 10, target: 58, why: 'Moth-eaten toys want the light of the World Tree. The tin soldiers are first in their way: sound their bugle' },
        { kind: 'moths', camp: 0, points: 10, target: 45, why: 'A camp without its banner runs away. Clothes moths have smelt the wool' },
        { from: [
            { id: 'frost', kind: 'captain', camp: 0, points: 12, target: 60, step: 'Thaw Frostislav', why: 'He was forgotten at the bottom of the freezer, and he has not forgiven anybody', captain: { kind: 'frost' } },
            { id: 'nightcap', kind: 'captain', camp: 0, points: 12, target: 60, step: 'Wake Baron Nightcap', why: 'When he sings, a whole camp falls asleep. Some of them for good', captain: { kind: 'nightcap' } },
        ] },
        { kind: 'spiders', camp: 1, horn: true, points: 10, target: 58, why: 'The soldiers who are left march on with you. The wind-up monkeys hold the second camp with their cymbals: beat their drum' },
        { kind: 'giants', camp: 1, points: 10, target: 55, why: 'Three bears sewn together out of thirty. Bring them down before they lean on the gate' },
        { from: [
            { id: 'rogal', kind: 'captain', camp: 1, points: 12, target: 60, step: 'Throw the Rocking Khan', why: 'A rocking horse who has been ridden enough. Now he does the riding', captain: { kind: 'rogal' } },
            { id: 'stove', kind: 'captain', camp: 1, points: 12, target: 60, step: 'Burst Cinderbelly', why: 'The iron stove from the nursery. He remembers every toy he was fed', captain: { kind: 'stove' } },
        ] },
        { kind: 'coals', camp: 2, horn: true, points: 10, target: 58, why: 'The last camp stands on the roots themselves. They will try to burn what they cannot take' },
        { kind: 'wyrms', camp: 2, points: 10, target: 60, why: 'Dragons bent out of coat hangers carry the fireflies off in jars. Each one you free will be there at the end' },
        { kind: 'boss', camp: 2, points: 16, target: 110, why: 'He has walked behind his army all the way. A moth, and there is one light left in the world', boss: { kind: 'archimoth' } },
    ],
    fightFrom: 190,
    toys: [[60, 60, 1010], [-560, 40, -300], [0, 250, -720]].map(([x, y, z]) => [x, F + y, z]),
};
/** Where the plane comes back to at each camp. */
export const STARTS = [[[-196, 190, 730, Math.PI], [-610, 200, 420, Math.PI / 2], [-60, 200, 380, -Math.PI / 2]], [[60, 220, 420, 2.6], [620, 220, 60, -Math.PI / 2], [300, 230, -290, 0]], [[0, 280, -60, Math.PI], [-430, 280, -400, 1.75], [430, 280, -380, -1.75]]].map(list => list.map(([x, y, z, a]) => [x, F + y, z, a]));
