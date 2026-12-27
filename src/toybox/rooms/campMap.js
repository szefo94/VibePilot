/**
 * The scout camp by the lake as data (see toybox/places.js for the fields). What the solids look like is in campLook.js; the fire engine
 * is 70 long.
 *
 *   middle        the glade where the Bonfiend stands, who was a campfire until nobody put him out
 *   north         five TENTS in a bow, everybody asleep; before them the empty stone circle (RING)
 *   round about   three PILES of wood, three campfires that somebody has left burning (LEFT)
 *   west          the watchtower (TOWER)
 *   east          the lake: the jetty and its pump (PUMP), where the tank is filled
 *
 *   +x is east, and lies to the left of whoever looks north, along +z. The wind blows north, to the tents.
 *   newGrass(random)   the meadow before anything has burnt (sim/grassFire.js): bare where something stands, and along the shore
 */
import { groundLevel } from '../../config.js';
import { createGrass } from '../../sim/grassFire.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const cyl = (id, x, z, r, h) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F, y1: F + h, m: HARD, hidden: true });
const at = list => Object.freeze(list.map(([x, z]) => Object.freeze({ x, z })));

export const LAND = Object.freeze({ x: 620, z: 560, h: 800 }), CELL = 16, SHORE = 500; // from SHORE on eastwards there is only sand
export const HOME = Object.freeze({ x: 0, z: 0, r: 40 });
export const TENTS = at([[-380, 350], [-190, 420], [0, 445], [190, 420], [380, 350]]), TENT = Object.freeze({ r: 46, h: 62 });
export const RING = Object.freeze({ x: 0, z: 222, r: 36 });
export const PILES = at([[310, -150], [-230, 170], [-130, -290]]), PILE = Object.freeze({ r: 34, h: 36 });
export const LEFT = at([[250, 120], [140, -300], [-330, -290]]), EMBERS = Object.freeze({ r: 20, h: 16 });
export const TOWER = Object.freeze({ x: -420, z: -40, r: 46, top: 172 });
export const PUMP = Object.freeze({ x: 530, z: 40, r: 92 });

const BARE = [{ ...HOME, r: 62 }, { ...RING, r: 66 }, { ...TOWER, r: 54 }, ...TENTS.map(o => ({ ...o, r: 50 })), ...PILES.map(o => ({ ...o, r: 46 })), ...LEFT.map(o => ({ ...o, r: 44 }))];
/** How much grass grows there, 0 … 1. */
export const grows = (x, z) => (x > SHORE + 14 * Math.sin(z * 0.021) || BARE.some(o => Math.hypot(x - o.x, z - o.z) < o.r) ? 0 : 0.86 + 0.14 * Math.sin(x * 0.031 + 1) * Math.cos(z * 0.027));
export const newGrass = (random = Math.random) => createGrass({ x0: -608, z0: -560, nx: 76, nz: 70, cell: CELL }, { fuel: grows, wind: [0, 0.35], random });

export const CAMP_MAP = {
    vehicle: 'firetruck', caps: { soft: 430, last: 650 },
    arena: {
        id: 'toybox-camp', room: { min: [-LAND.x, F, -LAND.z], max: [LAND.x, F + LAND.h, LAND.z] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [...TENTS.map((o, i) => cyl(`tent.${i}`, o.x, o.z, TENT.r, TENT.h)), cyl('ring', RING.x, RING.z, RING.r, 16), ...PILES.map((o, i) => cyl(`pile.${i}`, o.x, o.z, PILE.r, PILE.h)), ...LEFT.map((o, i) => cyl(`left.${i}`, o.x, o.z, EMBERS.r, EMBERS.h)), cyl('tower', TOWER.x, TOWER.z, TOWER.r, TOWER.top)],
    },
    sky: { dome: true, fogDensity: 0.0002, horizon: 0xe08a5a, background: 0x8a5a78, light: { fogDensity: 0.0002, zenith: 0x1c2558, horizon: 0xf09a60, haze: 0xb0607a, mountain: 0x2c3050, cloud: 0xe8907a, clouds: 0.4, stars: 0.7, disc: 0xffe0a0, glow: 0xff9a50, discSize: 0.9988, ambient: 0.3, hemi: [0xb0aef0, 0x54543c, 0.64], sun: [0xffb888, 0.86], sunDir: [0.62, 0.34, -0.5] } },
    starts: [[0, 40, -470, 0]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'embers', points: 26, target: 70, why: 'Three campfires have been left burning, and your tank is empty. Fill it at the pump and put them out; a full tank is enough for two.' },
        { kind: 'meadow', points: 32, target: 95, why: 'Sparks set the dry grass on fire, and the wind blows towards the tents. Put them out, and wet the grass so that the fire cannot pass.', starts: [[130, F + 40, -190, 0], [-130, F + 40, -150, 0]] },
        { kind: 'boss', points: 42, target: 155, why: 'Nobody put the campfire out, so it got up and went looking for wood. Wet the woodpile that it runs to, for wet wood makes it shrink.', boss: { kind: 'bonfiend', wait: { at: [HOME.x, F, HOME.z], ry: Math.PI, r: HOME.r, h: 90 } } },
    ],
    toys: [[570, 18, -470], [-560, 18, 480], [-575, 18, -500]].map(([x, y, z]) => [x, F + y, z]),
};
