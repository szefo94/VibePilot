/**
 * The village church fair as data (see toybox/places.js for the fields), flown by helicopter. What the solids look like is in fairLook.js.
 *
 * Every y is measured from the grass; 1 m is about 60 units, so the helicopter is a toy off one of the stalls. The church stands beyond the
 * fence at -z, the lane runs from its gate towards +z.
 *   WHEEL    the Ferris wheel: its hub, its radius (it turns in the x-y plane, about z), CARS gondolas, the GOLD ones hold it together;
 *            `box` the socket with the plug, `ring` the plug's ring for the hook
 *   MERRY    the chair-o-plane: axis, canopy [radius, underside, top], three fuse sockets on the canopy at radius `socket`, seats at `chain`
 *   STALLS   { x, z, ry: the way its front looks (quarter turns), w along the front, d, color, sign }; the first three wait for balloons
 *   BALLOONS where the runaways hang: [x, y, z, colour = number of the stall] · FUSES on the raffle's counter
 *   CANDY    the candy-floss `cart` with its bowl, the popcorn `kettle`, FLAMES on and about the stall, STANDS for finished candy floss
 *   TRUCK    the fire brigade's: `reel` where the nozzle hangs, `reach` how far the hose goes · DUCKS the shooting gallery's window
 */
import { groundLevel } from '../../config.js';
import { HARD, SOFT } from '../../sim/solids.js';

const F = groundLevel, TAU = Math.PI * 2;
const box = (id, x, y, z, w, h, d, more) => ({ k: 'box', id, min: [x - w / 2, F + y, z - d / 2], max: [x + w / 2, F + y + h, z + d / 2], m: HARD, hidden: true, ...more });
const cyl = (id, x, y, z, r, h, more) => ({ k: 'cyl', id, cx: x, cz: z, r, y0: F + y, y1: F + y + h, m: HARD, hidden: true, ...more });
const ball = (id, x, y, z, r, more) => ({ k: 'sph', id, c: [x, F + y, z], r, m: HARD, hidden: true, ...more });

export const EDGE = Object.freeze({ x: 850, z: 800, top: 620 });
export const WHEEL = Object.freeze({ x: 230, y: 262, z: -420, r: 180, legs: 112, half: 52, cars: 8, gold: [0, 2, 4, 6], hang: 34, box: [490, 0, -310], ring: [490, 122, -310] });
export const MERRY = Object.freeze({ x: -400, z: -170, canopy: [108, 205, 232], socket: 64, chain: 92, drop: 104 });
export const HOLDS = 3, SHOP_Y = 158; // balloons at a time · the top of a stall's roof
export const STALLS = Object.freeze([
    { id: 'toys', x: -580, z: 250, ry: Math.PI / 2, w: 200, d: 104, color: 0xd23a32, sign: 'ZABAWKI' },
    { id: 'hearts', x: 660, z: -110, ry: -Math.PI / 2, w: 200, d: 104, color: 0x2f72c4, sign: 'PIERNIKI' },
    { id: 'bagels', x: -210, z: 640, ry: Math.PI, w: 200, d: 104, color: 0xf0b32c, sign: 'OBWARZANKI' },
    { id: 'raffle', x: -710, z: -90, ry: Math.PI / 2, w: 180, d: 100, color: 0x3f9a58, sign: 'LOTERIA', open: true },
    { id: 'candy', x: 490, z: 140, ry: -Math.PI / 2, w: 200, d: 104, color: 0xe86aa6, sign: 'WATA CUKROWA' },
].map(Object.freeze));
export const BALLOONS = Object.freeze([[-600, 330, -390, 0], [-400, 360, -170, 1], [440, 320, 430, 0], [-60, 300, 250, 1], [700, 340, 200, 2]].map(Object.freeze));
export const FUSES = Object.freeze([[-690, 74, -140], [-690, 74, -90], [-690, 74, -40]].map(Object.freeze));
export const CANDY = Object.freeze({
    cart: [330, 0, 140], bowl: 92, kettle: [350, 0, 0], mouth: 112,
    flames: [[455, 160, 60], [530, 160, 90], [455, 160, 140], [530, 160, 190], [455, 160, 222], [330, 100, 140], [440, 70, 175]].map(Object.freeze),
    stands: [[150, 0, 250], [90, 0, 250], [30, 0, 250]].map(Object.freeze), stand: 62,
});
export const TRUCK = Object.freeze({ x: 740, z: 440, w: 104, l: 250, h: 118, reel: [664, 96, 400], reach: 480 });
export const DUCKS = Object.freeze({ x: 280, z: 670, w: 320, d: 120, front: 606, rows: [104, 140, 176], half: 128 });
export const TABLES = Object.freeze([[-90, 90], [90, 60]].map(Object.freeze));
export const TREES = Object.freeze([[-770, -520, 340, 130], [790, -600, 330, 120]].map(Object.freeze));
export const POLES = Object.freeze([[-300, 330], [130, 400], [330, -170], [-180, -190], [-560, 40], [560, 330]].map(Object.freeze));
export const ROOSTS = Object.freeze([[-40, 300, 60], [300, 310, 260], [-460, 330, 90], [180, 320, -120]].map(Object.freeze));

const quarter = s => Math.abs(Math.sin(s.ry)) > 0.5;
const stall = s => {
    const q = quarter(s), size = (w, d) => (q ? [d, w] : [w, d]), fx = Math.round(Math.sin(s.ry)), fz = Math.round(Math.cos(s.ry)), at = (out, along) => [s.x + fx * out + fz * along, s.z + fz * out - fx * along], [cx, cz] = at(s.d / 2 - 22, 0), [cw, cd] = size(s.w - 10, 40), [rw, rd] = size(s.w + 16, s.d + 16);
    return [box(`${s.id}.counter`, cx, 0, cz, cw, 62, cd), ...(s.open ? [] : [box(`${s.id}.roof`, s.x, 138, s.z, rw, 20, rd)]), ...[-1, 1].flatMap(a => [-1, 1].filter(b => !s.open || b < 0).map(b => { const [x, z] = at(b * (s.d / 2 - 5), a * (s.w / 2 - 5)); return cyl(`${s.id}.post${a}${b}`, x, 0, z, 5, s.open ? 120 : 138); }))];
};
const rim = (n, r, k, name) => Array.from({ length: n }, (_, i) => ball(`wheel.${name}${i}`, WHEEL.x + Math.cos(i / n * TAU) * r, WHEEL.y + Math.sin(i / n * TAU) * r, WHEEL.z, k));
const legs = [-1, 1].flatMap(f => [-1, 1].flatMap(s => Array.from({ length: 7 }, (_, i) => box(`wheel.leg${f}${s}${i}`, WHEEL.x + s * WHEEL.legs * (1 - (i + 0.5) / 7), i * WHEEL.y / 7, WHEEL.z + f * WHEEL.half, 26, WHEEL.y / 7, 14))));

export const FAIR = {
    vehicle: 'heli',
    arena: {
        id: 'toybox-fair', room: { min: [-1000, F, -950], max: [1000, F + 780, 950] }, floor: F, ceiling: F + 780, flags: [], edge: EDGE,
        solids: [
            ...STALLS.flatMap(stall), ...rim(26, WHEEL.r, 13, 'rim'), ...rim(10, 100, 12, 'spoke'), ball('wheel.hub', WHEEL.x, WHEEL.y, WHEEL.z, 46), ...legs, box('wheel.deck', WHEEL.x, 0, WHEEL.z, 320, 24, 170), box('wheel.box', WHEEL.box[0], 0, WHEEL.box[2], 70, 92, 54),
            cyl('merry.deck', MERRY.x, 0, MERRY.z, 128, 14), cyl('merry.pole', MERRY.x, 14, MERRY.z, 24, 192), cyl('merry.canopy', MERRY.x, MERRY.canopy[1], MERRY.z, MERRY.canopy[0], MERRY.canopy[2] - MERRY.canopy[1]), cyl('merry.cupola', MERRY.x, MERRY.canopy[2], MERRY.z, 28, 44),
            cyl('floss.cart', CANDY.cart[0], 0, CANDY.cart[2], 34, CANDY.bowl - 6), box('kettle', CANDY.kettle[0], 0, CANDY.kettle[2], 70, 106, 56), ...CANDY.stands.map(([x, , z], i) => cyl(`stand${i}`, x, 0, z, 8, CANDY.stand)),
            box('truck', TRUCK.x, 0, TRUCK.z, TRUCK.w, TRUCK.h, TRUCK.l),
            box('gallery.back', DUCKS.x, 0, DUCKS.z + DUCKS.d / 2 - 8, DUCKS.w, 214, 16), box('gallery.counter', DUCKS.x, 0, DUCKS.front + 4, DUCKS.w, 82, 20), box('gallery.roof', DUCKS.x, 214, DUCKS.z - 4, DUCKS.w + 20, 18, DUCKS.d + 26), ...[-1, 1].map(s => box(`gallery.side${s}`, DUCKS.x + s * (DUCKS.w / 2 - 6), 0, DUCKS.z, 12, 214, DUCKS.d)),
            ...TABLES.flatMap(([x, z], i) => [box(`table${i}`, x, 40, z, 130, 9, 46), box(`table${i}.foot`, x, 0, z, 90, 40, 12), ...[-1, 1].map(s => box(`bench${i}${s}`, x, 0, z + s * 44, 130, 26, 18))]),
            ...TREES.flatMap(([x, z, h, r], i) => [cyl(`tree${i}`, x, 0, z, 24, h - 60), ball(`crown${i}`, x, h, z, r, { m: SOFT })]), ...POLES.map(([x, z], i) => cyl(`pole${i}`, x, 0, z, 6, 214)),
            cyl('kvass', -60, 0, -300, 44, 104), cyl('balloon.cart', 60, 0, -90, 22, 60),
        ],
    },
    sky: { dome: true, fogDensity: 0.00016, horizon: 0xf3c99a, background: 0xf3c99a, light: { fogDensity: 0.00016, zenith: 0x4f86c4, horizon: 0xf3cda0, haze: 0xe9b98a, mountain: 0x8a9a7c, cloud: 0xfff0dc, clouds: 0.42, disc: 0xfff0c8, glow: 0xffc27a, ambient: 0.32, hemi: [0xffeed6, 0x6a7a4a, 0.6], sun: [0xffdca8, 1.3], sunDir: [-0.62, 0.52, 0.5] } },
    starts: [[0, 280, 470, Math.PI], [-640, 300, 60, 1.9], [560, 320, 20, -1.9], [120, 380, -200, 0]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { from: [
            { id: 'balloons', step: 'Catch the runaway balloons', kind: 'balloons', points: 24, target: 65, why: 'Mass ends soon, and the balloons have got away! Catch them by their strings and take each to the stall of its own colour. Mind that they pull you up.' },
            { id: 'gallery', step: 'Win at the shooting gallery', kind: 'gallery', points: 24, target: 45, why: 'First prize in the shooting gallery: three fuses for the merry-go-round. Shoot the tin ducks, which do not stand still.' },
        ] },
        { kind: 'merry', step: 'Start the merry-go-round', points: 24, target: 55, why: 'Three fuses lie on the counter of the raffle. Carry them on the rope to the merry-go-round and lower each onto a gold ring on its roof. With each it turns faster.' },
        { from: [
            { id: 'fire', step: 'Save the candy floss stall', kind: 'fire', points: 22, target: 40, why: 'The merry-go-round draws too much power, and the candy floss stall is on fire! Fetch the hose from the fire engine and put the flames out.' },
            { id: 'floss', step: 'Wind up the candy floss', kind: 'floss', points: 22, target: 55, why: 'With so much power the machine spins like mad. Hang the stick beside the bowl and circle round it, until the floss is wound up. Then put it on the stand.' },
        ] },
        { kind: 'boss', step: 'Tame the Devil\'s Wheel', points: 35, target: 70, why: 'All that power has woken the big wheel, and it will not stop. Hook its golden gondolas by the red rings, pull them off, and drop them anywhere.', boss: { kind: 'wheel' } },
    ],
    toys: [[WHEEL.x, 60, WHEEL.z], [-560, 100, 250], [-770, 60, -640]].map(([x, y, z]) => [x, F + y, z]), // under the wheel, in the toy stall, behind the lime tree
};
