/**
 * The Toybox places: maps as data. An `arena` for the collision engine and the room seam (sim/solids.js,
 * world/bedroom/index.js enterRoom), and what the mission puts in it (index.js). What a place looks like is in rooms/.
 *
 *   arena      { id, room, floor, ceiling, solids, flags: [] }; an open-air place also has `edge` { x, z, top }: past it
 *              the plane is turned back (player/flight.js), well before it meets the invisible shell
 *   solids     primitives of sim/solids.js with a `color`; `hidden` ones are solid but drawn in a better shape by rooms/
 *   sky        world/sky.js holdSky: `light` changes the day preset, `dome` leaves the sky open; without one, the Bedroom's (world/bedroom/look.js)
 *   starts     [x, y, z, heading]: the first begins the mission; after a crash the plane comes back at the nearest
 *   stages     what there is to do, in order; an entry may also be a choice, { from } or { extra } (draw.js): { kind, points, target, why, … } — the kinds and what each needs are in
 *              stages.js, points and target seconds in score.js; as many as the place wants, some 215 seconds together.
 *              `why` is said when the stage begins. Targets were set from the scripted flights of tests/toybox-browser.mjs
 *   toys       the three hidden ones
 *
 * Every y here is measured from the floor. Scale as in the Bedroom: 1 m is 330 units, the plane is fly-sized.
 */
import { groundLevel } from '../config.js';
import { BEDROOM } from '../sim/bedroom.js';
import { HARD, SOFT } from '../sim/solids.js';
import { ALT, POOLS } from './pools.js';

const F = groundLevel;
/** A box standing at (x, z): its foot at y, size w × h × d. */
const box = (id, x, y, z, w, h, d, color, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, color, ...more });
const turned = (id, x, y, z, w, h, d, yaw, color, more) => ({ k: 'ybox', id, c: [x, F + y + h / 2, z], half: [w / 2, h / 2, d / 2], yaw, m: HARD, color, ...more });
const cyl = (id, x, y, z, r, h, color, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, color, ...more });
const ball = (id, x, y, z, r, color, more) => ({ k: 'sph', id, c: [x, F + y, z], r, m: HARD, color, ...more });
const up = list => list.map(([x, y, z, ...rest]) => [x, F + y, z, ...rest]);
const soft = { m: SOFT };

// --- The attic bedroom -------------------------------------------------------------------------------------------------
const WOOD = 0xb9824f, WOOD_DARK = 0x8d5d36, RED = 0xd8413a, BLUE = 0x3b78c9, YELLOW = 0xf0b92e, GREEN = 0x4ea45a, WHITE = 0xf1ead9;
const room = {
    arena: {
        id: 'toybox-room', room: { min: [-450, F, -650], max: [450, F + 620, 650] }, floor: F, ceiling: F + 620, flags: [],
        solids: [
            // Bunk bed: between the decks there are 170 u of air, open to the east past the ladder
            ...[[-436, -636], [-184, -636], [-436, -244], [-184, -244]].map(([x, z], i) => box(`bunk.post.${i}`, x, 0, z, 18, 430, 18, WOOD_DARK)),
            box('bunk.low', -310, 50, -440, 270, 18, 400, WOOD), box('bunk.lowMattress', -310, 68, -440, 246, 26, 380, 0x6a9cc4, soft),
            box('bunk.high', -310, 270, -440, 270, 18, 400, WOOD), box('bunk.highMattress', -310, 288, -440, 246, 28, 380, 0xe58b6b, soft),
            box('bunk.rail', -181, 340, -500, 10, 26, 260, WOOD), box('bunk.pillow', -310, 316, -590, 170, 22, 70, WHITE, soft),
            box('bunk.ladder', -174, 0, -275, 14, 400, 44, WOOD_DARK, { hidden: true }),
            // A shoe box without ends, on its side: the first tunnel
            box('tunnel.west', -66, 0, -330, 12, 130, 190, 0xc96f4a), box('tunnel.east', 66, 0, -330, 12, 130, 190, 0xc96f4a), box('tunnel.top', 0, 130, -330, 144, 12, 190, 0xdb8258),
            // Building blocks: a gate, and a stair beside it
            box('gate.west', -92, 0, 40, 60, 150, 60, RED), box('gate.east', 92, 0, 40, 60, 150, 60, BLUE), box('gate.top', 0, 150, 40, 250, 44, 60, YELLOW),
            turned('gate.roof', 0, 194, 40, 70, 70, 60, 0.35, GREEN),
            box('stair.0', 210, 0, -40, 70, 50, 70, GREEN), box('stair.1', 280, 0, -40, 70, 100, 70, RED), box('stair.2', 350, 0, -40, 70, 150, 70, YELLOW),
            // Desk along the north wall, chair-height air under it
            box('desk.top', 215, 200, 560, 470, 18, 180, WOOD), box('desk.west', -10, 0, 560, 18, 200, 170, WOOD_DARK), box('desk.east', 436, 0, 560, 24, 200, 170, WOOD_DARK),
            box('desk.drawers', 340, 60, 560, 150, 140, 160, WOOD), box('desk.books', 392, 218, 600, 84, 70, 60, BLUE), box('desk.books2', 386, 288, 600, 70, 22, 56, RED),
            cyl('desk.pot', 60, 218, 610, 22, 52, GREEN),
            // Bookshelf on the west wall
            ...[190, 390, 590].map((z, i) => box(`shelf.side.${i}`, -390, 0, z, 120, 438, 14, WOOD_DARK)),
            ...[0, 140, 280, 426].map((y, i) => box(`shelf.board.${i}`, i === 3 ? -389 : -390, y, 390, i === 3 ? 122 : 118, 14, i === 3 ? 416 : 412, WOOD)),
            box('shelf.books.0', -410, 14, 250, 70, 100, 90, GREEN), box('shelf.books.1', -410, 154, 520, 70, 96, 100, RED), box('shelf.books.2', -410, 294, 240, 70, 104, 70, BLUE),
            // Loose toys
            ball('teddy.body', -330, 52, 60, 58, 0xb07b4a, soft), ball('teddy.head', -330, 132, 60, 40, 0xb98553, soft),
            ball('ball', 330, 46, 250, 46, RED), cyl('drum', -200, 0, 560, 52, 74, RED),
            cyl('lamp.cord', 0, 500, -100, 5, 120, 0x3a3a3a), ball('lamp', 0, 470, -100, 46, 0xfff0c0),
        ],
    },
    sky: { fogDensity: 0.00012, horizon: 0x3a2a24, background: 0x3a2a24, light: { ambient: 0.34, hemi: [0xfff0dc, 0x8a6a50, 0.6], sun: [0xffe4bd, 0.9], sunDir: [0.62, 0.66, -0.25] } },
    starts: up([[0, 84, -615, 0], [-60, 330, 420, Math.PI], [250, 330, 200, -2.3]]),
    caps: { soft: 330, last: 450 },
    stages: [
        { from: [{ id: 'marbles', kind: 'collect', points: 30, target: 60, why: 'Fly along the trail of marbles and collect them. It will show you round the room.', spare: 4,
            at: up([[0, 78, -500], [0, 66, -410], [0, 62, -330], [0, 62, -250], [0, 70, -110], [0, 74, 40], [40, 120, 170], [150, 210, 310], [200, 290, 450],
                [90, 330, 560], [-90, 330, 540], [-230, 280, 420], [-270, 230, 250], [-290, 225, -50], [-310, 195, -300], [-310, 185, -420], [-230, 200, -560], [-60, 240, -560]]) }, ALT.room.gate] },
        { extra: POOLS.room },
        { kind: 'fight', points: 30, target: 87, why: 'The tin soldiers guard Jack-in-the-Box. Find them all over the room and shoot them down.', targets: { kind: 'soldier', at: up([[180, 218, 520, 3.1], [290, 218, 520, 3.4], [-385, 440, 390, 1.6], [350, 150, -40, -1.4], [-310, 316, -420, 0.8], [0, 142, -330, 0]]) } },
        { from: [{ id: 'jack', kind: 'boss', points: 40, target: 103, why: 'Jack-in-the-Box is locked in, and three padlocks hold the lid. Shoot them off to open the box.', boss: { kind: 'jack', at: up([[230, 0, -330]])[0], wait: { at: up([[230, 0, -330]])[0], r: 82, h: 120 }, crank: up([[-200, 112, 560]])[0] } }, ALT.room.monkey] },
    ],
    toys: up([[-385, 210, 425], [215, 90, 560], [-310, 392, -440]]),
};

// --- The farm sandbox --------------------------------------------------------------------------------------------------
const SAND = 0xe0c593, SAND_DARK = 0xd0b17a, PLANK = 0x9b6b40;
/** The garden tap beside the sandpit, facing it; `ring` is where its hose hangs, to be fetched by flying there (hose.js). */
const TAP_AT = { at: [700, F, 250], ry: -Math.PI / 2, ring: [632, F + 160, 250] };
/** The road round the castle. Both bosses begin at its first point, before the wall they have just brought down (BREACH). */
const ROAD = up([[-290, 0, 160], [-285, 0, -130], [0, 0, -190], [285, 0, -130], [290, 0, 160], [285, 0, 450], [0, 0, 465], [-285, 0, 450]]);
const mole = { ...ALT.sandbox.mole, boss: { ...ALT.sandbox.mole.boss, tap: TAP_AT, path: ROAD, hills: [ROAD[0], ...ALT.sandbox.mole.boss.hills.slice(1)] } };
/** The piece of the castle's west wall that falls when the siege is over: not one of the solids, for it goes (rooms/sandbox.js). */
const BREACH = box('castle.breach', -190, 0, 160, 40, 110, 130, SAND_DARK);
/**
 * The siege (rooms/sandbox.js): `pole` the castle's flagpole { x, z, low, high }: how far down and up the flag goes · `pads` where a turret can be
 * built, its price tags round it at `plate` · `tins` the biscuit tins the soldiers live in, `planks` how they get over the frame { x, z, s }: s the
 * side they come from · `lanes` their ways to the pole, [x, y, z]
 */
const SIEGE = {
    pole: { x: -45, z: 160, low: 34, high: 158 }, plate: { out: 44, r: 16 },
    pads: [{ x: -95, z: -100, turn: Math.PI }, { x: 95, z: -100, turn: Math.PI }, { x: -98, z: 398, turn: 0 }, { x: 98, z: 398, turn: 0 }, { x: 75, z: 74, turn: Math.PI }],
    tins: [[-60, -880, 0], [190, 880, Math.PI]], planks: [{ x: -60, z: -620, s: -1 }, { x: 190, z: 620, s: 1 }],
    lanes: [
        [[-60, 0, -860], [-60, 0, -780], [-60, 62, -645], [-60, 62, -600], [-60, 0, -490], [-30, 0, -300], [0, 0, -190], [0, 0, -20], [-45, 0, 160]],
        [[190, 0, 860], [190, 0, 780], [190, 62, 645], [190, 62, 600], [175, 0, 500], [60, 0, 450], [0, 0, 395], [0, 0, 330], [-45, 0, 160]],
        [[-450, 0, 180], [-450, 0, 350], [-330, 0, 430], [-60, 0, 442], [0, 0, 395], [0, 0, 330], [-45, 0, 160]],
    ],
};
const TOWERS = [[-190, -30], [190, -30], [-190, 350], [190, 350]];
const sandbox = {
    arena: {
        id: 'toybox-sandbox', room: { min: [-960, F, -960], max: [960, F + 700, 960] }, floor: F, ceiling: F + 700, flags: [], edge: { x: 800, z: 800, top: F + 430 },
        solids: [
            box('frame.south', 0, 0, -620, 1300, 56, 40, PLANK), box('frame.north', 0, 0, 620, 1300, 56, 40, PLANK),
            box('frame.west', -630, 0, 0, 40, 56, 1200, PLANK), box('frame.east', 630, 0, 0, 40, 56, 1200, PLANK),
            // The castle: four towers, walls with a gate in the south and the north, a keep in the yard
            ...TOWERS.map(([x, z], i) => cyl(`castle.tower.${i}`, x, 0, z, 52, 190, SAND)),
            ...[-30, 350].flatMap(z => [box(`castle.wall.${z}.w`, -113, 0, z, 120, 110, 40, SAND_DARK), box(`castle.wall.${z}.e`, 113, 0, z, 120, 110, 40, SAND_DARK), box(`castle.arch.${z}`, 0, 110, z, 150, 34, 44, SAND)]),
            box('castle.west.s', -190, 0, 55, 40, 110, 80, SAND_DARK), box('castle.west.n', -190, 0, 265, 40, 110, 80, SAND_DARK), box('castle.east', 190, 0, 160, 40, 110, 290, SAND_DARK),
            cyl('castle.keep', 95, 0, 200, 46, 250, SAND), cyl('castle.pole', SIEGE.pole.x, 0, SIEGE.pole.z, 5, 190, WOOD),
            ...SIEGE.planks.map(({ x, z, s }) => box(`plank.${s}`, x, 0, z - s * 48, 60, 34, 50, PLANK, { hidden: true })), // (the steep end of it: no tank gets up there)
            // A drain pipe, half dug in
            box('pipe.west', -515, 0, 200, 14, 120, 240, 0xd2694a, { hidden: true }), box('pipe.east', -385, 0, 200, 14, 120, 240, 0xd2694a, { hidden: true }), box('pipe.top', -450, 112, 200, 144, 14, 240, 0xd2694a, { hidden: true }),
            cyl('bucket', 430, 0, -330, 88, 160, 0xe2473d, { hidden: true }),
            cyl('spade.handle', -330, 40, -360, 11, 250, WOOD, { hidden: true }), box('spade.blade', -330, 0, -360, 90, 60, 14, 0x3f86d6, { hidden: true }), box('spade.grip', -330, 284, -360, 76, 16, 18, 0x3f86d6),
            box('tap', 714, 0, 250, 22, 184, 26, PLANK, { hidden: true }),
            cyl('can', 420, 0, 380, 80, 130, 0x4ea45a, { hidden: true }),
            ball('mound.0', 120, -70, -400, 130, SAND, soft), ball('mound.1', -500, -90, -80, 140, SAND, soft), ball('mound.2', 470, -80, 60, 130, SAND, soft), ball('mound.3', -130, -90, 570, 140, SAND, soft),
        ],
    },
    sky: { dome: true, fogDensity: 0.00022, horizon: 0xcfe3ec, background: 0xcfe3ec, light: { fogDensity: 0.00022, horizon: 0xcfe3ec, ambient: 0.24, hemi: [0xdfeeff, 0x9a7a45, 0.62], sun: [0xfff3da, 1.05], sunDir: [0.42, 0.72, -0.4] } },
    starts: up([[0, 135, -790, 0], [-480, 240, 480, 2.4], [560, 240, 200, -2]]),
    tap: TAP_AT, breach: BREACH, siege: SIEGE, caps: { soft: 360, last: 480 }, // a stage more than there was
    stages: [
        { extra: POOLS.sandbox },
        { kind: 'convoy', vehicle: 'tank', starts: up([[-60, 20, -440, 0], [540, 20, 225, -2.2], [-560, 20, 480, 2.3], [560, 20, -520, -0.8]]), points: 28, target: 60, why: 'The convoy is carrying off your seashells and the digger\'s fuel. Follow the trucks by tank and destroy them all.', tip: 'Destroy all the trucks. Shells do nothing to the steel one, so fire at it with the mortar: [missile].', targets: { kind: 'truck', count: 5, plated: [2], path: up([[-280, 0, -110], [0, 0, -190], [280, 0, -110], [290, 0, 160], [270, 0, 430], [0, 0, 440], [-270, 0, 430], [-280, 0, 160]]) } },
        { kind: 'siege', vehicle: 'tank', starts: up([[0, 20, 40, Math.PI], [-60, 20, -400, 0], [60, 20, 540, Math.PI]]), points: 32, target: 90, why: 'You are calling your plane from the castle, and the flagpole is the aerial. The tin soldiers want to pull it down. Shoot them and build turrets, until the plane is here.' },
        { from: [{ id: 'digger', kind: 'boss', points: 55, target: 125, why: 'The digger wants its fuel back, and it has broken through the castle wall. You have your plane now: fly up to it and shoot its tracks off.', boss: { kind: 'digger', tap: TAP_AT, path: ROAD, wait: { at: up([[-480, 0, -250]])[0], ry: 0.9, r: 60, h: 110, to: ROAD[0], turn: Math.atan2(ROAD[1][0] - ROAD[0][0], ROAD[1][2] - ROAD[0][2]) } } }, mole] },
    ],
    toys: up([[-100, 60, 265], [430, 215, -330], [560, 40, 560]]),
};

// --- The village playground --------------------------------------------------------------------------------------------
const STEEL = 0x8fa0ad;
/** The chute as steps for the collision engine, which has no sloping box; rooms/playgroundKit.js draws the slope they follow. */
const SLIDE = { x: -430, z0: 90, z1: -190, y0: 196, y1: 14, w: 80 };
const chute = Array.from({ length: 10 }, (_, i) => { const t = (i + 0.5) / 10; return box(`slide.step.${i}`, SLIDE.x, SLIDE.y0 + (SLIDE.y1 - SLIDE.y0) * t - 10, SLIDE.z0 + (SLIDE.z1 - SLIDE.z0) * t, SLIDE.w, 20, 28, RED, { hidden: true }); });
/** Three tyres standing upright in a row, their holes along the row: balls round each ring. */
const TYRES = { at: [[120, -470], [0, -430], [-120, -390]], r: 62, thick: 17, heading: Math.atan2(-120, 40) };
const tyre = ([x, z], k) => Array.from({ length: 12 }, (_, i) => {
    const a = i / 12 * Math.PI * 2, out = Math.cos(a) * TYRES.r;
    return ball(`tyre.${k}.${i}`, x + Math.cos(TYRES.heading) * out, 62 + Math.sin(a) * TYRES.r, z - Math.sin(TYRES.heading) * out, TYRES.thick, 0x2c2f33, { hidden: true });
});
const FRAME = [-110, 0, 110];
const playground = {
    arena: {
        id: 'toybox-playground', room: { min: [-1010, F, -960], max: [1010, F + 700, 960] }, floor: F, ceiling: F + 700, flags: [], edge: { x: 850, z: 800, top: F + 430 },
        solids: [
            // Slide: a tower on four legs with a roof, the chute running south
            ...[[-475, 105], [-385, 105], [-475, 205], [-385, 205]].map(([x, z], i) => cyl(`slide.leg.${i}`, x, 0, z, 9, 330, BLUE)),
            box('slide.deck', -430, 196, 155, 110, 14, 120, YELLOW), box('slide.roof', -430, 322, 155, 130, 14, 140, RED), ...chute,
            // Swings: two posts at either end, a beam, seats that move (movers)
            ...[[230, 210], [230, 330], [590, 210], [590, 330]].map(([x, z], i) => cyl(`swing.post.${i}`, x, 0, z, 11, 300, GREEN)),
            box('swing.beam', 410, 292, 270, 400, 18, 18, GREEN), box('swing.end.0', 230, 292, 270, 18, 18, 140, GREEN), box('swing.end.1', 590, 292, 270, 18, 18, 140, GREEN),
            // Merry-go-round: the platform stands still for the engine, its riders move (movers)
            cyl('round.base', 330, 0, -300, 150, 20, YELLOW), cyl('round.pole', 330, 20, -300, 14, 190, STEEL), cyl('round.roof', 330, 200, -300, 160, 14, RED, { hidden: true }),
            // Climbing frame: a three-by-three grid of posts with bars at two heights
            ...FRAME.flatMap(x => FRAME.map(z => cyl(`frame.${x}.${z}`, x - 40, 0, z + 330, 8, 260, x === 0 && z === 0 ? RED : BLUE))),
            ...[125, 250].flatMap(y => FRAME.flatMap(k => [box(`frame.x.${y}.${k}`, -40, y, k + 330, 220, 12, 12, YELLOW), box(`frame.z.${y}.${k}`, k - 40, y, 330, 12, 12, 220, YELLOW)])),
            ...TYRES.at.flatMap(tyre),
            turned('seesaw', -560, 34, -430, 250, 12, 34, 0.5, RED), cyl('seesaw.foot', -560, 0, -430, 16, 34, STEEL),
            box('bench.seat', 660, 44, -60, 60, 10, 220, WOOD), box('bench.back', 688, 70, -60, 10, 56, 220, WOOD), box('bench.leg.0', 660, 0, -150, 50, 44, 14, STEEL), box('bench.leg.1', 660, 0, 30, 50, 44, 14, STEEL), box('bench.post.0', 696, 0, -150, 8, 118, 14, STEEL), box('bench.post.1', 696, 0, 30, 8, 118, 14, STEEL),
        ],
    },
    slide: SLIDE, tyres: TYRES,
    movers: [
        { kind: 'swing', x: 330, z: 270, top: 292, length: 215, swing: 0.75, period: 4.6, phase: 0 },
        { kind: 'swing', x: 490, z: 270, top: 292, length: 215, swing: 0.6, period: 5.4, phase: 2 },
        { kind: 'round', x: 330, z: -300, r: 105, n: 4, y: 62, period: 14, ring: [330, F + 312, -300] },
    ],
    sky: { dome: true, fogDensity: 0.00024, horizon: 0xf2c79a, background: 0xf2c79a, light: { fogDensity: 0.00024, zenith: 0x5c7fb8, horizon: 0xf2c79a, haze: 0xd9a27c, mountain: 0x8a7a86, cloud: 0xffe3c4, glow: 0xffb469, disc: 0xffe2b0, ambient: 0.24, hemi: [0xffe0c0, 0x5d6b3c, 0.6], sun: [0xffcf92, 1.05], sunDir: [-0.7, 0.42, -0.35] } },
    starts: up([[560, 190, -640, -0.9], [-600, 260, 480, 2.5], [120, 330, 600, 3.1]]),
    stages: [
        { from: [{ id: 'rings', kind: 'rings', points: 20, target: 50, why: 'Fly through all the hoops in order. The last one lets the jam balloons go.', r: 40,
            at: up([[230, 85, -505], [0, 62, -430], [-250, 100, -340], [-540, 200, -150], [-540, 260, 200], [-300, 230, 380], [-40, 190, 385], [130, 210, 400], [410, 360, 400]]) }, ALT.playground.pup] },
        { kind: 'pop', points: 20, target: 40, why: 'Pop the balloons with the jars of jam: shoot them or fly into them. The spilt jam will lure the wasps out.', need: 7,
            at: up([[410, 230, 60], [240, 280, -60], [60, 240, 120], [-120, 290, -40], [-280, 220, 160], [-40, 340, 330], [-260, 260, -220], [80, 220, -240], [540, 260, -160]]) },
        { from: [{ id: 'wasps', kind: 'fight', points: 25, target: 50, why: 'The wasps have smelt the jam and are flying in. Shoot them all down.', targets: { kind: 'wasp', at: up([[-280, 220, -60], [-40, 330, 330], [410, 180, 90], [330, 290, -300], [-120, 170, -120], [120, 230, 120]]) } }, ALT.playground.picnic] },
        { from: [{ id: 'queen', kind: 'boss', points: 35, target: 85, why: 'The wasp queen has come for the jam, and her guards protect her. Shoot the guards down first, then the queen.', boss: { kind: 'queen', at: up([[-40, 250, -20]])[0] } }, ALT.playground.kite] },
    ],
    toys: up([[-430, 262, 155], [375, 130, -300], [15, 60, 275]]),
};

// --- The gamer's bedroom -----------------------------------------------------------------------------------------------
/**
 * The multiplayer Bedroom's own room and furniture (sim/bedroom.js), with a few more things to fly round. That room's solids
 * are the bots' and stay as they are; here nothing but the pilot has to fit, so the chair's arms and base, what stands on the
 * desk and the bedding have the measures of what is drawn (world/bedroom/furniture.js), and a lamp hangs under the fan
 * instead of the chandelier.
 */
const RESHAPED = /^(chair\.(arm|armrest|armpost)\.|keyboard|mouse|monitor|chandelier\.)/;
const CHAIR = [80, 150];
/** The robot vacuum's charging dock by the west wall and the switch of its socket across the room (bosses.js vacuum). */
const DOCK = { at: [-398, F, 150], ry: Math.PI / 2, stop: [-324, F, 150] }, SOCKET = { at: [407, F + 215, 20], ry: -Math.PI / 2, ring: [362, F + 215, 20] };
/** The games console on the shelf (rooms/gamerLook.js draws it): the z of its three cartridge slots, and their lamps, which the delivery lights. */
const CONSOLE = { z: 8, slots: [-26, 8, 42], lamps: [] };
const gamer = {
    arena: {
        id: 'toybox-gamer', room: BEDROOM.room, floor: F, ceiling: BEDROOM.ceiling, fan: { ...BEDROOM.fan, width: 34, periodMs: 3600 }, flags: [],
        solids: [
            ...BEDROOM.solids.filter(s => !RESHAPED.test(s.id)),
            ...Array.from({ length: 5 }, (_, k) => { const a = k * 2 * Math.PI / 5; return turned(`chair.arm.${k}`, CHAIR[0] + Math.sin(a) * 80, 31, CHAIR[1] + Math.cos(a) * 80, 22, 14, 160, a); }),
            ...[['w', -1], ['e', 1]].flatMap(([side, s]) => [box(`chair.armrest.${side}`, CHAIR[0] + s * 114, 294, CHAIR[1] - 4, 32, 14, 112), box(`chair.armpost.${side}`, CHAIR[0] + s * 112, 214, CHAIR[1] - 8, 16, 80, 34)]),
            box('keyboard', 28, 297, 719, 172, 11, 56), box('mouse', -104, 297, 714, 28, 15, 46), box('monitor', 0, 341, 780, 232, 134, 14), box('monitor.stand', 0, 297, 790, 20, 90, 9),
            cyl('desk.lamp', -212, 297, 792, 9, 128), cyl('headphones', 203, 297, 732, 22, 104),
            box('bed.duvet', 60, 165, -582, 370, 24, 420, undefined, { ...soft, hidden: true }), box('bed.pillow', -326, 165, -600, 160, 34, 380, undefined, { ...soft, hidden: true }),
            ball('fan.lamp', 0, 682, 0, 26),
            box('shelf.board', -377, 330, 60, 70, 12, 300, 0xa87a50), box('shelf.books.0', -384, 342, 170, 52, 74, 60, 0xd23b46), box('shelf.books.1', -384, 342, 108, 52, 62, 44, 0x3fb6c9), box('shelf.console', -380, 342, CONSOLE.z, 60, 18, 106, 0x2a2c38, { hidden: true }),
            ball('shelf.globe', -378, 372, -66, 24, 0x5fa8e8),
            box('amp', 366, 0, 350, 76, 120, 110, 0x2a2c38), turned('guitar', 372, 0, 470, 34, 250, 80, 0, 0xd8412f, { hidden: true }),
            box('speaker.w', -160, 297, 786, 44, 84, 40, 0x2a2c38), box('speaker.e', 160, 297, 786, 44, 84, 40, 0x2a2c38),
            cyl('bin', -355, 0, 470, 38, 74, 0x4b5068), turned('skateboard', 330, 6, -90, 44, 14, 170, 0.25, 0xf0862e),
            cyl('can.0', -300, 0, 560, 13, 66, 0x9dff5a, { hidden: true }), cyl('can.1', -262, 0, 548, 13, 66, 0xff3d9a, { hidden: true }),
        ],
    },
    dock: DOCK, socket: SOCKET, console: CONSOLE,
    starts: up([[330, 120, -720, 0], [-240, 420, 520, 2.8], [250, 480, -300, -0.6]]),
    stages: [
        { extra: POOLS.gamer },
        { kind: 'deliver', points: 30, target: 60, why: 'Three game cartridges lie about the room. Fly to them one by one and take each to the console on the shelf.', items: up([[-60, 60, -150], [80, 275, 130], [-150, 240, -480]]),
            to: { at: [-300, F + 392, CONSOLE.z], r: 44, ry: Math.PI / 2, slots: CONSOLE.slots.map(z => [-380, F + 380, z]), lamps: CONSOLE.lamps }, screen: { at: [0, F + 409, 771], w: 214, h: 116 } },
        { kind: 'fight', points: 30, target: 65, why: 'The game has started, and its pixel invaders have come out of the screen. Shoot them all down.', targets: { kind: 'invader', march: 95, from: [0, F + 409, 750], at: up([[-150, 480, 430], [-50, 480, 430], [50, 480, 430], [150, 480, 430], [-150, 400, 430], [-50, 400, 430], [50, 400, 430], [150, 400, 430]]) } },
        { from: [{ id: 'vacuum', kind: 'boss', points: 40, target: 95, why: 'The noise has woken the robot vacuum, and it attacks you. Shoot at the batteries on its back to switch its shield off.', boss: { kind: 'vacuum', wait: { at: DOCK.stop, ry: Math.atan2(-23, -300), r: 82, h: 98 }, dock: DOCK, socket: SOCKET, path: up([[-320, 0, -290], [0, 0, -285], [-20, 0, -115], [-180, 0, 0], [-180, 0, 275], [-312, 0, 300], [-335, 0, 0]]) } }, ALT.gamer.drone] },
    ],
    toys: up([[0, 370, 810], [-330, 40, -700], [120, 775, 0]]),
};

export const MAPS = Object.freeze({ room, sandbox, playground, gamer });
