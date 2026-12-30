/**
 * The plush clinic as data (see toybox/places.js for the fields). What the solids look like is in clinicLook.js; Pola the ambulance
 * is 70 long.
 *
 *   north         the Clinic Tent (CLINIC) with its bright triage mat, where rescued plushies rest and which must be guarded
 *   east          the Pharmacy Shelf (PHARMACY), where fresh bandage crates wait for the ambulance
 *   west          Baron Fever's armchair (BED), where he shivers under blankets until Stage 3
 *   middle        three toy-road corridors (LANES) lined with six First-Aid Pads (PADS) for Stage 2, and four Treatment Pads
 *                 (STATIONS) round the center square (CENTER) for Baron Fever's sequence protocol in Stage 3
 *
 *   +x is east, and lies to the left of whoever looks north, along +z.
 */
import { groundLevel } from '../../config.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: F + h, m: HARD, hidden: true });
const box = (id, x, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + h, z + d / 2], m: HARD, hidden: true });
const spot = (x, z, more = {}) => Object.freeze({ x, z, ...more });

export const LAND = Object.freeze({ x: 620, z: 560, h: 800 });
export const CLINIC = spot(0, 405, { tentZ: 488, r: 108, solidR: 48, h: 88 });
export const PHARMACY = spot(505, 20, { r: 88, shelfX: 590, shelfW: 46, shelfD: 250, h: 170 });
export const BED = spot(-470, 120, { r: 46 });
export const CENTER = spot(0, 20, { r: 44 });

/** Four sneezing plush patients waiting around the nursery in Stage 1. */
export const PATIENTS = Object.freeze([
    spot(-365, -265, { id: 'teddy', name: 'Teddy', color: 0xb67b45 }),
    spot(355, -255, { id: 'bunny', name: 'Bunny', color: 0xe6d6c8 }),
    spot(-355, 315, { id: 'giraffe', name: 'Giraffe', color: 0xf0be48 }),
    spot(355, 285, { id: 'doll', name: 'Doll', color: 0xe5849c }),
]);

/** Three toy-road corridors along which cold germs march toward the clinic in Stage 2. */
export const LANES = Object.freeze([
    Object.freeze([[-350, -420], [-255, -135], [-215, 135], [-90, 335], [0, 392]]),
    Object.freeze([[0, -435], [0, -150], [0, 120], [0, 392]]),
    Object.freeze([[350, -420], [255, -135], [215, 135], [90, 335], [0, 392]]),
]);

/** Six First-Aid Station pads alongside the three lanes (Stage 2 tower defense). */
export const PADS = Object.freeze([
    spot(-140, -130, { kind: 'mint', r: 36 }),
    spot(140, -130, { kind: 'tea', r: 36 }),
    spot(-288, 55, { kind: 'tea', r: 36 }),
    spot(288, 55, { kind: 'mint', r: 36 }),
    spot(-132, 232, { kind: 'bell', r: 36 }),
    spot(132, 232, { kind: 'bell', r: 36 }),
]);

/** Treatment pads for Baron Fever's non-combat sequences in Stage 3. */
export const STATIONS = Object.freeze({
    ice: spot(-175, 165, { id: 'ice', label: 'Ice pack', act: 'fire', color: 0x4ad69a, hz: 523.25, r: 44 }),
    ecg: spot(175, 165, { id: 'ecg', label: 'Monitor', act: 'missile', color: 0x4aa8ff, hz: 659.25, r: 44 }),
    tea: spot(175, -125, { id: 'tea', label: 'Warm tea', act: 'flares', color: 0xf4b63c, hz: 783.99, r: 44 }),
    quilt: spot(-175, -125, { id: 'quilt', label: 'Blanket', act: 'fire', color: 0xc07ef2, hz: 880.00, r: 44 }),
    heart: spot(0, -108, { id: 'heart', label: 'Tuck in', act: 'fire', color: 0xff6b84, hz: 1046.50, r: 48 }),
});
export const STATION_LIST = Object.freeze(Object.values(STATIONS));

/** Decorative edge props (solids) kept well outside the driving lanes and boss square. */
export const PROPS = Object.freeze({
    bottle: spot(-520, 425, { r: 36, h: 122 }),
    tissues: spot(500, 435, { w: 112, d: 88, h: 72 }),
    mug: spot(-515, -405, { r: 44, h: 86 }),
    blocks: spot(505, -415, { w: 110, d: 82, h: 68 }),
});

export const CLINIC_MAP = {
    vehicle: 'ambulance', caps: { soft: 420, last: 640 },
    arena: {
        id: 'toybox-clinic', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + LAND.h, LAND.z] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [
            cyl('clinic.tent', CLINIC.x, CLINIC.tentZ, CLINIC.solidR, CLINIC.h),
            box('pharmacy.shelf', PHARMACY.shelfX, PHARMACY.z, PHARMACY.shelfW, PHARMACY.h, PHARMACY.shelfD),
            cyl('prop.bottle', PROPS.bottle.x, PROPS.bottle.z, PROPS.bottle.r, PROPS.bottle.h),
            box('prop.tissues', PROPS.tissues.x, PROPS.tissues.z, PROPS.tissues.w, PROPS.tissues.h, PROPS.tissues.d),
            cyl('prop.mug', PROPS.mug.x, PROPS.mug.z, PROPS.mug.r, PROPS.mug.h),
            box('prop.blocks', PROPS.blocks.x, PROPS.blocks.z, PROPS.blocks.w, PROPS.blocks.h, PROPS.blocks.d),
        ],
    },
    sky: { dome: true, fogDensity: 0.00014, horizon: 0xebd7bc, background: 0x8ea8c2, light: { fogDensity: 0.00014, zenith: 0x5c84b0, horizon: 0xf2dec2, haze: 0xd6c4ae, mountain: 0x6a7c90, cloud: 0xfff4e4, clouds: 0.35, stars: 0.05, disc: 0xfff0c4, glow: 0xffcc80, discSize: 0.9985, ambient: 0.26, hemi: [0xf6ebd8, 0x6e6258, 0.54], sun: [0xffe0b2, 0.76], sunDir: [0.5, 0.75, -0.42] } },
    starts: [[0, F + 40, -430, 0]],
    stages: [
        { kind: 'triage', points: 26, target: 70, why: 'Four plush toys have caught a cold around the nursery. Drive up to each and press [fire] to take them to the clinic tent.' },
        { kind: 'ward', points: 34, target: 100, why: 'Sniffle germs are marching on the clinic! Drive onto the marked pads and press [fire] to set up aid stations, [missile] to recharge them, and [flares] to scatter germs.', starts: [[0, F + 40, -250, 0], [0, F + 40, 260, Math.PI]] },
        { kind: 'boss', points: 40, target: 145, why: 'Baron Fever is shivering at 41 degrees, and no fighting will help. Drive to the lit care pads in the exact sequence and use their care tool to bring his fever down.', boss: { kind: 'fever', wait: { at: [BED.x, F, BED.z], ry: Math.PI / 2, r: BED.r, h: 95 } } },
    ],
    toys: [[-555, F + 18, -220], [550, F + 18, -255], [260, F + 18, 490]],
};
