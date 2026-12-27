/**
 * The desert in a sandstorm as data (see toybox/places.js for the fields): one long valley of sand from south to north, driven through in
 * a toy tank with three others. What stands in it is drawn in desertLook.js. Every y is measured from the lowest sand; the tank is 44 long.
 *
 *   mid(z), half(z)   the valley winds: where its middle is, and how wide it is to each side. Three times it opens into a hollow (HOLLOWS)
 *   ground(x, z)      the height of the sand: low dunes, which a level shell clears, and steep banks on both sides
 *   LAMPS             the lamp posts of the old road, one after the other (stage 1)
 *   WELL              the well in the first hollow (stage 2) · GATES: where they come from, as { name, at }
 *   DUMPS, TOWERS     fuel and searchlights in the second (stage 3)
 *   DEN               the third: where the Fennec waits, the rocks that give shelter from the wind, the switch, the fan
 */
import { groundLevel } from '../../config.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const soft = k => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };

export const TRAY = Object.freeze({ x: 800, z: 1620, h: 1000 }); // the sand lies in this
export const HOLLOWS = Object.freeze([{ z: -330, wide: 170 }, { z: 420, wide: 170 }, { z: 1120, wide: 200 }].map(Object.freeze));
export const mid = z => 110 * Math.sin(z / 330);
export const half = z => 220 + HOLLOWS.reduce((n, h) => n + h.wide * soft(1.6 - Math.abs(z - h.z) / 190), 0);
/** How far outside the valley (x, z) is; below 0: inside. The ends are closed as its sides are. */
export const outside = (x, z) => Math.max(Math.abs(x - mid(z)) - half(z), Math.abs(z) - 1470);
export function ground(x, z) {
    const o = outside(x, z), dunes = 4 + 2.6 * Math.sin(x / 83 + 1.4 * Math.sin(z / 140)) + 1.4 * Math.sin(z / 61 + x / 150);
    return dunes + (o > 0 ? 130 * soft(o / 190) + 14 * soft(o / 60) * Math.sin(x / 47 + z / 71) : 0);
}
/** A point beside the middle of the valley: [x, z]. */
const by = (dx, z) => [Math.round(mid(z) + dx), z];

export const LAMPS = Object.freeze([by(-70, -1230), by(80, -1060), by(-80, -890), by(90, -730), by(-60, -590)]);
export const WELL = Object.freeze({ x: by(0, -330)[0], z: -330, r: 40 });
export const GATES = Object.freeze([
    { name: 'north', at: by(0, 20) }, { name: 'west', at: [WELL.x + 370, -290] }, { name: 'east', at: [WELL.x - 370, -370] }, // (north is ahead, along +z: then +x is to the left)
].map(Object.freeze));
export const DUMPS = Object.freeze([by(-250, 330), by(230, 370), by(-190, 540), by(170, 580)]);
export const TOWERS = Object.freeze([by(-40, 300), by(40, 520)]);
export const DEN = Object.freeze({
    x: Math.round(mid(1120)), z: 1120, r: 330, lair: by(0, 1190), guard: by(110, 1395), knob: by(-20, 1400), fan: by(0, 1545),
    rocks: [by(-190, 890), by(110, 950), by(-40, 1050), by(230, 1120), by(-250, 1160), by(150, 1240), by(-90, 1300)],
});
export const PALMS = Object.freeze([by(-250, -250), by(230, -180), by(-120, -160), by(270, -440), by(-300, -410), by(150, -1350), by(-170, -960), by(-190, 120), by(180, 760)]);
export const ROCKS = Object.freeze([[...by(150, -1180), 30], [...by(-160, -1090), 34], [...by(10, -960), 26], [...by(170, -850), 32], [...by(-10, -790), 30], [...by(-170, -680), 28], [...by(-120, -20), 34], [...by(100, 60), 30], [...by(0, 180), 32], [...by(-30, 690), 34], [...by(110, 640), 26]].map(Object.freeze));
export const CRATES = Object.freeze([by(110, 320), by(-120, 420), by(90, 450), by(-60, 610), by(250, 480)]);

const at = ([x, z], heading) => [x, F + 20, z, heading], N = 0;
export const DESERT_MAP = {
    vehicle: 'tank',
    arena: {
        id: 'toybox-desert', room: { min: [-TRAY.x, F, -TRAY.z], max: [TRAY.x, F + TRAY.h, TRAY.z] }, floor: F, ceiling: F + TRAY.h, flags: [],
        solids: [
            cyl('well', WELL.x, 0, WELL.z, WELL.r, 50),
            ...ROCKS.map(([x, z, r], i) => cyl(`rock.${i}`, x, 0, z, r, r * 2.2)),
            ...PALMS.map(([x, z], i) => cyl(`palm.${i}`, x, 0, z, 9, 130)),
            ...CRATES.map(([x, z], i) => box(`crates.${i}`, x, 0, z, 54, 52, 40)),
            ...TOWERS.map(([x, z], i) => box(`tower.${i}`, x, 0, z, 34, 96, 34)),
            ...DEN.rocks.map(([x, z], i) => cyl(`shelter.${i}`, x, 0, z, 36, 84)),
            cyl('fan', DEN.fan[0], 0, DEN.fan[1], 70, 190),
        ],
    },
    sky: { fogDensity: 0.0052, horizon: 0xc9975a, background: 0xc9975a, light: { ambient: 0.26, hemi: [0xf4e2c4, 0x8a6a48, 0.56], sun: [0xffdcb0, 0.55], sunDir: [-0.5, 0.62, -0.3] } },
    starts: [at(by(0, -1420), N), at(by(-60, -700), N), at(by(120, -500), N), at(by(-20, 90), N), at(by(0, 800), N)],
    stages: [
        { kind: 'march', points: 22, target: 45, why: 'You can hardly see anything in this storm. Drive from lamp post to lamp post so that your three tanks do not lose the way, and shoot the tanks that wait in ambush with [fire].' },
        { kind: 'well', points: 24, target: 60, why: 'The whole column drinks from this well. Drive round it and shoot the enemy tanks with [fire] before they shoot the well to pieces. A flare shows the side they come from.', starts: [at(by(120, -500), N), at(by(90, -210), Math.PI)] },
        { kind: 'raid', points: 24, target: 50, why: 'The enemy tanks get their fuel here, and the guards are asleep. Keep out of the searchlights, drive up close and shoot all four stacks of barrels with [fire]. They blow up, so keep your distance. Then deal with the tanks that are left.', starts: [at(by(-20, 90), N)] },
        { kind: 'boss', points: 30, target: 75, why: 'The Fennec sees no more than you do, but he hears every shot and fires at the place it came from. Shoot at one of his big ears with [fire], and drive on at once.', starts: [at(by(0, 800), N), at(by(-230, 1000), N)], boss: { kind: 'fennec' } },
    ],
    toys: [by(190, -1390), by(-290, -520), by(300, 1000)].map(([x, z]) => [x, F + 22, z]),
};
