/**
 * The block corner of a nursery school as data (see toybox/places.js for the fields). What the solids look like is in blocksLook.js; the crane is 84
 * long, and his ball hangs 112 ahead of his middle. Every y is measured from the floor, every block is S (sim/blocks.js) wide.
 *
 *   south         three condemned houses (CONDEMNED) and, squeezed in between, Granny Matryoshka's cottage (COTTAGE), which is to stay
 *   RIVER         a strip of blue foil right across; the crane does not swim. On its bank two chimneys (CHIMNEYS): over the river they make the BRIDGE
 *   north         two more houses nobody has condemned (OTHERS), and the Scraper on his square (HOME): BODY is what he is built of, SQUAT what he pulls together of it for his falls, TALL what he makes of
 *                 himself in the end, out of everything that has been knocked down
 *
 *   A plan is { id, x, z, yaw, layers, legend } (sim/blocks.js). +x is east, and lies to the left of whoever looks north, along +z.
 */
import { groundLevel } from '../../config.js';
import { HARD } from '../../sim/solids.js';

const F = groundLevel;
const box = (id, x, z, w, h, d) => ({ k: 'box', id, min: [x - w / 2, F, z - d / 2], max: [x + w / 2, F + h, z + d / 2], m: HARD, hidden: true });

const RED = 0xe2493c, YELLOW = 0xf6c23a, BLUE = 0x3f84cc, GREEN = 0x58ab5a, ORANGE = 0xf08a35, TEAL = 0x3aa5a0, PINK = 0xee92ac, PLUM = 0x8a5aa6, CREAM = 0xf6e8c8, GREY = 0xaab4be, BRICK = 0xc8643c;
const cube = (color, hp) => ({ kind: 'cube', color, hp }), pane = (color, hp = 1.2) => ({ kind: 'pane', color, hp }), door = color => ({ kind: 'door', color, hp: 1.4 }), roof = color => ({ kind: 'roof', color, hp: 1.1 });
const same = (n, rows) => Array.from({ length: n }, () => rows);

export const LAND = Object.freeze({ x: 620, south: -620, north: 800, h: 820 }), RIVER = Object.freeze({ z0: 40, z1: 150 });
const TENEMENT = { layers: [['aaaa', 'a..a', 'adda'], ...same(1, ['bwwb', 'w..w', 'bwwb']), ['aaaa', 'a..a', 'awwa'], ['bwwb', 'w..w', 'bwwb'], ['aaaa', 'aaaa', 'awwa'], ['r..r', 'rrrr', 'r..r']], legend: { a: cube(ORANGE, 3.6), b: cube(CREAM, 3.2), w: pane(CREAM, 2.4), d: door(BLUE), r: roof(RED) } };
const TOWER = { layers: [['aaa', 'a.a', 'ada'], ['awa', 'w.w', 'awa'], ['bbb', 'bbb', 'bbb'], ['awa', 'w.w', 'awa'], ['bbb', 'b.b', 'bwb'], ['awa', 'www', 'awa'], ['.r.', 'rrr', '.r.']], legend: { a: cube(BLUE, 3.8), b: cube(YELLOW, 3.4), w: pane(BLUE, 2.6), d: door(RED), r: roof(PLUM) } };
const GATE = { layers: [['aa..aa', 'aa..aa'], ['ab..ba', 'aw..wa'], ['aa..aa', 'aa..aa'], ['bbbbbb', 'bwwwwb'], ['a.aa.a', 'a.aa.a']], legend: { a: cube(TEAL), b: cube(YELLOW), w: pane(TEAL) } };
export const CONDEMNED = Object.freeze([{ id: 'tenement', name: 'The tenement', x: -340, z: -190, yaw: 0.12, ...TENEMENT }, { id: 'tower', name: 'The crooked tower', x: 330, z: -170, yaw: -0.16, ...TOWER }, { id: 'gate', name: 'The old gatehouse', x: 40, z: -230, yaw: 0, ...GATE }]);
export const COTTAGE = Object.freeze({ id: 'cottage', x: -205, z: -150, yaw: 0.2, layers: [['aa', 'ad'], ['wa', 'wa'], ['rr', 'rr']], legend: { a: cube(PINK, 2.2), w: pane(PINK), d: door(GREEN), r: roof(GREEN) } });
const STACK = { layers: Array.from({ length: 9 }, (_, k) => [k % 2 ? 'a' : 'b']), legend: { a: { kind: 'drum', color: BRICK, hp: 9 }, b: { kind: 'drum', color: CREAM, hp: 9 } }, stiff: true };
export const CHIMNEYS = Object.freeze([-44, 44].map((x, i) => Object.freeze({ id: `chimney${i}`, x, z: 18, yaw: 0, ...STACK })));
/** The deck over the two chimneys: its half width, where one can drive on and off, how high it is. */
export const BRIDGE = Object.freeze({ half: 62, z0: -16, z1: 296, ramp: 44, h: 28 });
export const OTHERS = Object.freeze([
    { id: 'school', x: -380, z: 400, yaw: 0.3, layers: [['aaaa', 'a..a', 'adda'], ['awwa', 'w..w', 'awwa'], ['bbbb', 'bbbb', 'bbbb'], ['.rr.', '.rr.', '.rr.']], legend: { a: cube(GREEN), b: cube(CREAM), w: pane(GREEN), d: door(ORANGE), r: roof(RED) } },
    { id: 'flats', x: 390, z: 420, yaw: -0.25, layers: [['aaa', 'ada'], ['awa', 'awa'], ['bwb', 'bwb'], ['awa', 'awa'], ['rrr', 'rrr']], legend: { a: cube(PLUM), b: cube(PINK), w: pane(PLUM), d: door(YELLOW), r: roof(BLUE) } },
]);

/** The Scraper: G is what holds a storey of him together, the lit windows show where it is; x is his head, which is no block at all. */
export const HOME = Object.freeze({ x: 0, z: 520, r: 60 }), HEAD = 2;
const FLOORS = [{ a: cube(RED, 4) }, { a: cube(YELLOW, 4) }, { a: cube(BLUE, 4) }];
const HERO = { ...FLOORS[0], b: FLOORS[1].a, c: FLOORS[2].a, w: { kind: 'lit', color: 0xffffff, hp: 2.6 }, G: { kind: 'gold', color: 0xffffff, hp: 9 }, t: { kind: 'cube', color: GREY, hp: 9 }, x: { kind: null, color: 0, hp: Infinity } };
export const BODY = Object.freeze({ legend: HERO, layers: [['ttt', 'ttt', 'ttt'], ['awa', 'wGw', 'awa'], ['bcb', 'cbc', 'bcb'], ['cwc', 'wGw', 'cwc'], ['bab', 'aba', 'bab'], ...same(HEAD, ['xxx', 'xxx', 'xxx'])] });
export const SQUAT = Object.freeze({ legend: HERO, without: 'gold', layers: [['ttt', 'ttt', 'ttt'], ['aba', 'bab', 'aba'], ['bcb', 'cbc', 'bcb'], ['cac', 'aca', 'cac'], ...same(HEAD, ['xxx', 'xxx', 'xxx'])] });
export const TALL = Object.freeze({ legend: HERO, without: 'gold', layers: [...same(8, ['aa', 'aa']), ...same(HEAD, ['xx', 'xx'])] });

export const BLOCKS_MAP = {
    vehicle: 'wrecker', caps: { soft: 330, last: 520 },
    arena: {
        id: 'toybox-blocks', room: { min: [-LAND.x, F, LAND.south], max: [LAND.x, F + LAND.h, LAND.north] }, floor: F, ceiling: F + LAND.h, flags: [],
        solids: [box('chest', -470, 730, 210, 96, 110), box('drum', 545, -545, 100, 60, 100)],
    },
    sky: { dome: true, fogDensity: 0.00016, horizon: 0xf6dcb0, background: 0xf6dcb0, light: { fogDensity: 0.00016, zenith: 0x9fc4dc, horizon: 0xf8dfb4, haze: 0xf0d8b0, mountain: 0xe0c8a0, cloud: 0xffffff, clouds: 0, stars: 0, disc: 0xfff0c8, glow: 0xffd890, discSize: 0.9999, ambient: 0.34, hemi: [0xfff6e6, 0x9a8468, 0.72], sun: [0xffe6bc, 1.2], sunDir: [-0.62, 0.62, -0.34] } },
    starts: [[0, 40, -520, 0]].map(([x, y, z, a]) => [x, F + y, z, a]),
    stages: [
        { kind: 'wreck', points: 30, target: 80, why: 'Three crooked houses are marked with a red cross. Knock them down with the wrecking ball, but do not touch Granny\'s cottage.' },
        { kind: 'bridge', points: 28, target: 50, why: 'The crane cannot swim across the river. Knock two chimneys down so that they fall across it and make a bridge.' },
        { kind: 'boss', points: 42, target: 130, why: 'The Scraper cannot sleep for fear that somebody might be taller. Break the gold keystones behind his lit windows to make him shorter.', boss: { kind: 'scraper', wait: { at: [HOME.x, F, HOME.z], ry: Math.PI, r: HOME.r, h: 168 } } },
    ],
    toys: [[-560, 18, -560], [575, 18, 100], [565, 18, 740]].map(([x, y, z]) => [x, F + y, z]),
};
