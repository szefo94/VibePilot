/**
 * The Toybox places: maps as data. An `arena` for the collision engine and the room seam (sim/solids.js,
 * world/bedroom/index.js enterRoom), and what the mission puts in it (index.js). What is only looked at is in scenery.js.
 *
 *   arena      { id, room, floor, ceiling, solids, flags: [] }; an open-air place also has `edge` { x, z, top }: past it
 *              the plane is turned back (player/flight.js), well before it meets the invisible shell
 *   solids     primitives of sim/solids.js with a `color`; `hidden` ones are solid but drawn by scenery.js in a better shape
 *   sky        world/sky.js holdSky: `light` changes the day preset, `dome` leaves the sky open; without one, the Bedroom's (world/bedroom/look.js)
 *   starts     [x, y, z, heading]: the first begins the mission; after a crash the plane comes back at the nearest
 *   marbles    the trail of task 1, in flying order: it shows the way through the place; `coins`: they are arcade coins there
 *   targets    task 2, by kind (toys.js) · boss: task 3 (bosses.js) · toys: the three hidden ones
 *   tasks      { points, target }: score.js. Targets were set from the scripted flights of tests/toybox-browser.mjs
 *
 * Every y here is measured from the floor. Scale as in the Bedroom: 1 m is 330 units, the plane is fly-sized.
 */
import { groundLevel } from '../config.js';
import { BEDROOM } from '../sim/bedroom.js';
import { HARD, SOFT } from '../sim/solids.js';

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
            ...[190, 390, 590].map((z, i) => box(`shelf.side.${i}`, -390, 0, z, 120, 440, 14, WOOD_DARK)),
            ...[0, 140, 280, 426].map((y, i) => box(`shelf.board.${i}`, -390, y, 390, 120, 14, 414, WOOD)),
            box('shelf.books.0', -410, 14, 250, 70, 100, 90, GREEN), box('shelf.books.1', -410, 154, 520, 70, 96, 100, RED), box('shelf.books.2', -410, 294, 240, 70, 104, 70, BLUE),
            // Loose toys
            ball('teddy.body', -330, 52, 60, 58, 0xb07b4a, soft), ball('teddy.head', -330, 132, 60, 40, 0xb98553, soft),
            ball('ball', 330, 46, 250, 46, RED), cyl('drum', -200, 0, 560, 52, 74, RED),
            cyl('lamp.cord', 0, 500, -100, 5, 120, 0x3a3a3a), ball('lamp', 0, 470, -100, 46, 0xfff0c0),
        ],
    },
    sky: { fogDensity: 0.00012, horizon: 0x3a2a24, background: 0x3a2a24, light: { ambient: 0.34, hemi: [0xfff0dc, 0x8a6a50, 0.6], sun: [0xffe4bd, 0.9], sunDir: [0.62, 0.66, -0.25] } },
    starts: up([[0, 84, -615, 0], [-60, 330, 420, Math.PI], [250, 330, 200, -2.3]]),
    marbles: up([[0, 78, -500], [0, 66, -410], [0, 62, -330], [0, 62, -250], [0, 70, -110], [0, 74, 40], [40, 120, 170], [150, 210, 310], [200, 290, 450],
        [90, 330, 560], [-90, 330, 540], [-230, 280, 420], [-270, 230, 250], [-290, 225, -50], [-310, 195, -300], [-310, 185, -420], [-230, 200, -560], [-60, 240, -560]]),
    targets: { kind: 'soldier', at: up([[180, 218, 520, 3.1], [290, 218, 520, 3.4], [-385, 440, 390, 1.6], [350, 150, -40, -1.4], [-310, 316, -420, 0.8], [0, 142, -330, 0]]) },
    boss: { kind: 'jack', at: up([[230, 0, -330]])[0] },
    toys: up([[-385, 210, 425], [215, 90, 560], [-310, 392, -440]]),
    tasks: [{ points: 30, target: 60 }, { points: 35, target: 80 }, { points: 35, target: 75 }],
};

// --- The farm sandbox --------------------------------------------------------------------------------------------------
const SAND = 0xe0c593, SAND_DARK = 0xd0b17a, PLANK = 0x9b6b40;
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
            box('castle.west', -190, 0, 160, 40, 110, 290, SAND_DARK), box('castle.east', 190, 0, 160, 40, 110, 290, SAND_DARK),
            cyl('castle.keep', 95, 0, 200, 46, 250, SAND),
            // A drain pipe, half dug in
            box('pipe.west', -515, 0, 200, 14, 120, 240, 0xd2694a, { hidden: true }), box('pipe.east', -385, 0, 200, 14, 120, 240, 0xd2694a, { hidden: true }), box('pipe.top', -450, 112, 200, 144, 14, 240, 0xd2694a, { hidden: true }),
            cyl('bucket', 430, 0, -330, 88, 160, 0xe2473d, { hidden: true }),
            cyl('spade.handle', -330, 40, -360, 11, 250, WOOD, { hidden: true }), box('spade.blade', -330, 0, -360, 90, 60, 14, 0x3f86d6, { hidden: true }), box('spade.grip', -330, 284, -360, 76, 16, 18, 0x3f86d6),
            cyl('can', 420, 0, 380, 80, 130, 0x4ea45a, { hidden: true }),
            ball('mound.0', 120, -70, -400, 130, SAND, soft), ball('mound.1', -500, -90, -80, 140, SAND, soft), ball('mound.2', 470, -80, 60, 130, SAND, soft), ball('mound.3', -130, -90, 570, 140, SAND, soft),
        ],
    },
    sky: { dome: true, fogDensity: 0.00022, horizon: 0xcfe3ec, background: 0xcfe3ec, light: { fogDensity: 0.00022, horizon: 0xcfe3ec, ambient: 0.24, hemi: [0xdfeeff, 0x9a7a45, 0.62], sun: [0xfff3da, 1.05], sunDir: [0.42, 0.72, -0.4] } },
    starts: up([[0, 135, -790, 0], [-480, 240, 480, 2.4], [560, 240, 200, -2]]),
    marbles: up([[0, 120, -620], [0, 100, -480], [-20, 75, -300], [0, 62, -140], [0, 60, -30], [-30, 64, 110], [-30, 64, 240], [0, 62, 350], [-40, 90, 450], [-190, 150, 520], [-340, 130, 480],
        [-450, 75, 400], [-450, 58, 300], [-450, 56, 200], [-450, 60, 90], [-440, 110, -60], [-390, 190, -200], [-230, 230, -330]]),
    targets: { kind: 'truck', path: up([[-280, 0, -110], [0, 0, -190], [280, 0, -110], [290, 0, 160], [270, 0, 430], [0, 0, 440], [-270, 0, 430], [-280, 0, 160]]), count: 4 },
    boss: { kind: 'digger', path: up([[-285, 0, -130], [0, 0, -190], [285, 0, -130], [290, 0, 160], [285, 0, 450], [0, 0, 465], [-285, 0, 450], [-290, 0, 160]]) },
    toys: up([[-100, 60, 265], [430, 215, -330], [560, 40, 560]]),
    tasks: [{ points: 30, target: 60 }, { points: 35, target: 80 }, { points: 35, target: 75 }],
};

// --- The village playground --------------------------------------------------------------------------------------------
const STEEL = 0x8fa0ad;
/** The chute as steps for the collision engine, which has no sloping box; scenery.js draws the slope they follow. */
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
            box('bench.seat', 660, 44, -60, 60, 10, 220, WOOD), box('bench.back', 688, 70, -60, 10, 56, 220, WOOD), box('bench.leg.0', 660, 0, -150, 50, 44, 14, STEEL), box('bench.leg.1', 660, 0, 30, 50, 44, 14, STEEL),
        ],
    },
    slide: SLIDE, tyres: TYRES,
    movers: [
        { kind: 'swing', x: 330, z: 270, top: 292, length: 215, swing: 0.75, period: 4.6, phase: 0 },
        { kind: 'swing', x: 490, z: 270, top: 292, length: 215, swing: 0.6, period: 5.4, phase: 2 },
        { kind: 'round', x: 330, z: -300, r: 105, n: 4, y: 62, period: 14 },
    ],
    sky: { dome: true, fogDensity: 0.00024, horizon: 0xf2c79a, background: 0xf2c79a, light: { fogDensity: 0.00024, zenith: 0x5c7fb8, horizon: 0xf2c79a, haze: 0xd9a27c, mountain: 0x8a7a86, cloud: 0xffe3c4, glow: 0xffb469, disc: 0xffe2b0, ambient: 0.24, hemi: [0xffe0c0, 0x5d6b3c, 0.6], sun: [0xffcf92, 1.05], sunDir: [-0.7, 0.42, -0.35] } },
    starts: up([[560, 190, -640, -0.9], [-600, 260, 480, 2.5], [120, 330, 600, 3.1]]),
    marbles: up([[330, 130, -540], [230, 85, -505], [120, 62, -470], [0, 62, -430], [-120, 62, -390], [-250, 100, -340], [-400, 160, -290], [-540, 200, -150], [-560, 220, 40], [-540, 260, 200], [-430, 268, 290],
        [-300, 230, 380], [-200, 190, 385], [-95, 190, 385], [15, 190, 385], [130, 210, 400], [260, 270, 460], [410, 360, 400], [470, 370, 230]]),
    targets: { kind: 'wasp', at: up([[-430, 250, -60], [-40, 330, 330], [410, 180, 90], [330, 270, -300], [-120, 170, -120], [120, 230, 120], [-500, 160, -430]]) },
    boss: { kind: 'queen', at: up([[-40, 250, -20]])[0] },
    toys: up([[-430, 262, 155], [375, 130, -300], [15, 60, 275]]),
    tasks: [{ points: 30, target: 60 }, { points: 35, target: 80 }, { points: 35, target: 75 }],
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
            box('shelf.board', -377, 330, 60, 70, 12, 300, 0xa87a50), box('shelf.books.0', -384, 342, 170, 52, 74, 60, 0xd23b46), box('shelf.books.1', -384, 342, 108, 52, 62, 44, 0x3fb6c9), box('shelf.console', -380, 342, 0, 60, 18, 90, 0x2a2c38),
            ball('shelf.globe', -378, 372, -66, 24, 0x5fa8e8),
            box('amp', 366, 0, 350, 76, 120, 110, 0x2a2c38), turned('guitar', 372, 0, 470, 34, 250, 80, 0, 0xd8412f, { hidden: true }),
            box('speaker.w', -160, 297, 786, 44, 84, 40, 0x2a2c38), box('speaker.e', 160, 297, 786, 44, 84, 40, 0x2a2c38),
            cyl('bin', -355, 0, 470, 38, 74, 0x4b5068), turned('skateboard', 330, 6, -90, 44, 14, 170, 0.25, 0xf0862e),
            cyl('can.0', -300, 0, 560, 13, 66, 0x9dff5a, { hidden: true }), cyl('can.1', -262, 0, 548, 13, 66, 0xff3d9a, { hidden: true }),
        ],
    },
    coins: true,
    starts: up([[330, 120, -720, 0], [-240, 420, 520, 2.8], [250, 480, -300, -0.6]]),
    marbles: up([[330, 116, -590], [330, 108, -470], [322, 100, -340], [262, 98, -200], [160, 92, -70], [48, 96, 70], [-10, 96, 210], [-40, 84, 350], [-44, 66, 480], [-66, 46, 610], [-150, 45, 700], [-275, 45, 712],
        [-330, 110, 610], [-335, 220, 450], [-280, 350, 290], [-230, 470, 130], [-200, 580, -40], [-120, 600, -220], [-20, 500, -390], [90, 360, -530]]),
    targets: { kind: 'invader', march: 95, at: up([[-150, 480, 430], [-50, 480, 430], [50, 480, 430], [150, 480, 430], [-150, 400, 430], [-50, 400, 430], [50, 400, 430], [150, 400, 430]]) },
    boss: { kind: 'vacuum', path: up([[-320, 0, -290], [0, 0, -285], [-20, 0, -115], [-180, 0, 0], [-180, 0, 275], [-312, 0, 300], [-335, 0, 0]]) },
    toys: up([[0, 370, 810], [-330, 40, -700], [120, 775, 0]]),
    tasks: [{ points: 30, target: 60 }, { points: 35, target: 80 }, { points: 35, target: 75 }],
};

export const MAPS = Object.freeze({ room, sandbox, playground, gamer });
