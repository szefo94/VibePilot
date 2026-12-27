/**
 * The deep as data (see toybox/places.js for the fields). What the solids look like is in deepLook.js.
 *
 * Every y is measured from the bottom. Nobody has ever seen the surface from down here; the submarine cannot go above DEEP.lid.
 *   DEEP   `bell` the diving bell all go home to, and `door`, where what was lost is handed over; `lost` the places where the three
 *          lost toys sit; `posts` the old street lamps, one lit by each of them; `wreck` the swan pedal boat with its `wheel`, the
 *          `knots` round it, its searchlight `eye` and its `switch`; `scares` what looks frightful in the dark; `shy`, `bottles`,
 *          `clam`, `pearl` belong to the additional tasks
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const ball = (id, x, y, z, r, more) => ({ k: 'sph', id, c: [x, F + y, z], r, m: HARD, hidden: true, ...more });
const up = list => list.map(([x, y, z, ...rest]) => [x, F + y, z, ...rest]);

export const DEEP = Object.freeze({
    lid: 640, bell: [0, 600], door: [0, 120, 505],
    lost: [[-610, 58, -420], [640, 66, 170], [-440, 52, 270]], posts: [[-330, -150], [340, 210], [-300, 330]],
    wreck: [430, -400], wheel: [300, 96, -330], knots: [[300, 170, -330], [262, 60, -300], [330, 44, -286]], eye: [352, 300, -470], switch: [500, 210, -262], beam: [-90, 40, 90],
    scares: [[-150, 34, -500, 'coat'], [610, 30, -90, 'gloves'], [-700, 34, 60, 'teddy'], [180, 30, 380, 'boots'], [-60, 30, -180, 'mask'], [300, 30, 610, 'umbrella']],
    pillars: [[-480, -240, 58, 520], [560, 20, 52, 430], [-660, 180, 64, 560], [150, -640, 60, 480], [-190, 480, 46, 300], [-250, -640, 66, 600], [700, 420, 60, 500]],
    boulders: [[-560, 90, -560, 118], [500, 60, 330, 96], [-90, 40, -330, 78], [-420, 50, 520, 90], [250, 44, 60, 70], [640, 70, -160, 100], [330, 50, 500, 82]],
    shy: [[-420, 150, -60], [140, 210, -480], [540, 200, 60], [-120, 130, 250]], bottles: [[-300, 0, -420], [420, 0, 80], [-640, 0, -120], [120, 0, -230], [-40, 0, 330], [610, 0, 560]], clam: [-60, -60], pearl: [610, 40, -560],
    fleet: 3,
});
const [wx, wz] = DEEP.wreck;

const shy = { id: 'shy', kind: 'shy', points: 25, target: 60, step: 'Light up the shy fish', why: 'The fish have forgotten how to glow. Turn your lamp on each of them and hold it there for a moment.' };
const pearl = { id: 'pearl', kind: 'pearl', points: 25, target: 50, step: 'Give the clam its pearl back', why: 'The clam snaps at everybody because it has lost its pearl. Find the pearl by the wreck and put it back into the clam.' };
const post = { id: 'post', kind: 'seek', what: 'bottle', points: 25, target: 60, step: 'Collect the bottle post', why: 'Three lost letters lie on the bottom. Look for them: "warmer" means that you are getting nearer.', at: up(DEEP.bottles) };
export const DEEP_MAP = {
    vehicle: 'sub',
    arena: {
        id: 'toybox-deep', room: { min: [-1000, F, -940], max: [1000, F + 1100, 940] }, floor: F, ceiling: F + 1100, flags: [], edge: { x: 780, z: 730, top: F + 640 },
        solids: [
            cyl('bell', DEEP.bell[0], 90, DEEP.bell[1], 74, 150), ...[0, 1, 2].map(i => cyl(`bell.leg.${i}`, DEEP.bell[0] + Math.sin(i / 3 * 6.283 + 1.05) * 66, 0, DEEP.bell[1] + Math.cos(i / 3 * 6.283 + 1.05) * 66, 9, 92)),
            ...DEEP.pillars.map(([x, z, r, h], i) => cyl(`pillar.${i}`, x, 0, z, r, h)), ...DEEP.boulders.map(([x, y, z, r], i) => ball(`boulder.${i}`, x, y - r * 0.35, z, r)), ...DEEP.posts.map(([x, z], i) => cyl(`post.${i}`, x, 0, z, 9, 200)),
            box('hull', wx + 10, 0, wz - 20, 210, 92, 150), box('swan', wx - 78, 90, wz - 70, 44, 220, 44), cyl('clam', DEEP.clam[0], 0, DEEP.clam[1], 40, 26, { m: SOFT }),
        ],
    },
    sky: { fogDensity: 0.0052, horizon: 0x05202b, background: 0x05202b, light: { ambient: 0.3, hemi: [0x5f9fb8, 0x1a3a48, 0.8], sun: [0x8fd0e0, 0.35], sunDir: [0.1, 0.95, 0.2] } },
    starts: up([[0, 190, 380, Math.PI], [-330, 210, 60, -2.2], [330, 220, -60, -0.6], [-60, 260, -120, 0]]),
    stages: [
        { kind: 'home', points: 35, target: 110, why: 'Three frightened toys have sunk to the bottom. Find them with the sonar and bring each to the diving bell.' },
        { extra: [shy, pearl, post] },
        { kind: 'wreck', points: 25, target: 45, why: 'The old swan has a searchlight, but weed is blocking it. Shoot the weed off the paddle wheel, then swim through the wheel to turn it.' },
        { from: [{ id: 'lantern', kind: 'boss', points: 40, target: 80, why: 'Madame Lantern lures her prey with little lights. Use the sonar to see which light is hers, and shoot at it.', boss: { kind: 'lantern' } },
            { id: 'glove', step: 'Untie Professor Glove', kind: 'boss', points: 40, target: 80, why: 'Professor Glove has come for your light. Shoot at his glowing fingertips.', boss: { kind: 'glove' } }] },
    ],
    fightFrom: 200,
    toys: up([[-250, 40, -560], [700, 50, -330], [0, 330, 600]]),
};
