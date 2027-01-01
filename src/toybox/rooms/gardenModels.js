/**
 * The night garden's moving pieces: bottles, cows, gnomes, the sprinkler, and the tea set from space. Models only, about the
 * origin with +z ahead; gardenPlay.js says what they do.
 *
 *   TUNES                the bottles' colours, as hex and as rgb of a particle
 *   bottle(i)            { glass, water }: it hangs by its neck, the origin
 *   cow(i)               { body, head }: a plastic cow, her feet at the origin
 *   gnome(i)             of concrete, his feet at the origin
 *   saucer(i)            { body, alien }: an upturned teacup on its saucer; cover: the glass cheese cover of the shielded ones
 *   teapot               { body, flame }: the harvester; POT: its spout's end
 *   beam(r0, r1, h)      a cone of light that hangs from the origin
 *   MOTHER               the mother ship's measures; mother() → { group, spin, bowl, dome, alien, belly }; lamp: one of those on her rim
 *   sugar, drop          thrown shots (toys.js ownShot)
 * Baked once per kind and shared (toybox/models.js model). The parts written here are the hull: what each is hit by. What is seen instead is in
 * gardenVisitors.js, with china, glass and beams from gardenChina.js. Nothing three.js is built when this module loads.
 */
import { cushion, tube as rod } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';
import { look, newLookMaterial } from '../../core/skins.js';
import { markShared } from '../../core/utils.js';
import { skyOver } from '../beyond.js';
import { beam as light, chinaware, glass as clear, glazed } from './gardenChina.js';
import { lit } from './gardenLight.js';
import { CELL, pictures } from './gardenPaint.js';
import { TAU } from './spaceKit.js';
import * as V from './gardenVisitors.js';

const WHITE = 0xfbf8f0, CHINA = 0xf4f6fa, COBALT = 0x2a4fb0, GOLD = 0xe2b34a, PINK = 0xf29ab0, BLACK = 0x26262c, RED = 0xd8413a, LIME = 0x8fe04a, STEEL = 0xc3ccd4, DARK = 0x33363d, TEA = 0x8a4a1e, BRASS = 0xe0b04a;
export const TUNES = Object.freeze([[0xff5a4a, [1, 0.35, 0.28]], [0xffb02e, [1, 0.7, 0.2]], [0x6fe05a, [0.45, 0.95, 0.4]], [0x4ab8ff, [0.3, 0.75, 1]], [0xc07aff, [0.78, 0.5, 1]]]);
const lathe = (pts, n = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const kept = new Map(), once = (key, make) => { if (!kept.has(key)) kept.set(key, markShared(make())); return kept.get(key); };
/** A hull of `build()` seen as `drawn()`, parts or a geometry; the garden's lamps fall on it, or it wears `material`. */
function worn(key, build, drawn, material = null) { const m = model(`garden.${key}`, build, drawn); m.material = material ?? lit(m.material, 'look'); if (material?.transparent) m.castShadow = false; m.receiveShadow = !material?.transparent; return m; }
/** Something seen only: nothing hits it. */
function seen(parent, key, make, material, shadow = true) { const m = new THREE.Mesh(once(key, make), material); m.userData.noHit = true; m.castShadow = m.receiveShadow = shadow; parent.add(m); return m; }
let common = null; const skin = () => (common ??= markShared(lit(newLookMaterial(), 'look')));
const INKS = [0x1d3f9c, 0xb8325e, 0x1f7a4c];
let printed = null; const paper = () => { const map = pictures(); if (printed?.map !== map) printed = markShared(lit(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }), 'paper')); return printed; };
/** A picture of the sheet on a strip bent round Y with radius r, `w` wide, from y to y + h, seen from +z. */
function label(name, r, w, y, h) { const [u, v, uw, vh] = CELL[name], g = new THREE.CylinderGeometry(r, r, h, 14, 1, true, -w / r / 2, w / r).translate(0, y + h / 2, 0), q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, u + q.getX(i) * uw, 1 - v - (1 - q.getY(i)) * vh); return g; }

export function bottle(i) {
    const c = TUNES[i][0], h = 34 - i * 6;
    const glass = worn(`bottle${i}`, () => [p(lathe([[0, -92], [20, -92], [24, -88], [24, -40], [20, -28], [9, -16], [8, 0], [10, 0], [10, 4], [7, 4]], 30), c), p(cyl(9, 9, 5, 16), WHITE, 0, -6)], V.bottleGlass, clear(c, 0.16, 0.5));
    const water = worn(`water${i}`, () => [p(cyl(21, 19, 2 * h, 26), c, 0, -90 + h)], () => V.bottleWater(c, h));
    water.material.emissive.set(c); water.material.emissiveIntensity = 0.12;
    seen(glass, 'bottle.rope', () => look(V.bottleRope(), { tile: 40 }), skin()); seen(glass, 'bottle.tag', () => { const g = label('tag', 60, 15, -36, 15); return g.translate(0, 19, -60).rotateX(-0.2).translate(0, -19, 23); }, paper(), false); return { glass, water };
}
export function cow(i) {
    const spots = [[10, 26, 8, 12], [-12, 30, 9, 9], [9, 32, -14, 11], [-9, 24, -18, 10], [0, 35, 0, 8]];
    const body = worn(`cow${i % 3}`, () => [p(cushion(28, 26, 52, 12, 2), WHITE, 0, 29), ...spots.filter((_, k) => (k + i) % 4).map(([x, y, z, r]) => p(ball(r, 12), i % 3 === 1 ? 0x9a5a34 : BLACK, x, y, z, { sx: 0.62, sy: 0.7 })), ...[-1, 1].flatMap(a => [-1, 1].flatMap(b => [p(cyl(4.4, 4, 20, 10), WHITE, a * 9, 10, b * 17), p(cyl(4.4, 4.6, 5, 10), BLACK, a * 9, 2.5, b * 17)])), p(ball(8, 12), PINK, 0, 17, -12, { sy: 0.8 }), p(rod([[0, 36, -26], [0, 34, -33], [2, 18, -35]], 1.5, 8), WHITE), p(ball(3.6, 8), BLACK, 2, 15, -35)], () => V.cow(i));
    const head = worn(`cow.head${i % 3}`, () => [p(cushion(19, 19, 24, 8), WHITE, 0, 0, 8), p(cushion(17, 12, 10, 5), PINK, 0, -5, 19), ...[-1, 1].flatMap(s => [p(ball(1.7, 8), BLACK, s * 4, -5, 24), p(ball(3, 10), BLACK, s * 8.4, 4, 13), p(ball(6, 10), i % 3 === 1 ? 0x9a5a34 : BLACK, s * 14, 4, 2, { sy: 0.5, sz: 0.7, rz: s * 0.4 }), p(new THREE.ConeGeometry(2.4, 9, 8), GOLD, s * 6, 12, 4, { rz: -s * 0.4 })]), p(cyl(8, 10, 5, 14), RED, 0, -6, -4, { rx: 1.2 }), p(ball(4.4, 10), BRASS, 0, -14, 1)], () => V.cowHead(i));
    head.position.set(0, 41, 27); return { body, head };
}
/** `here`: it stands in this garden, where the lamps are (the raid's gnomes do not). */
export const gnome = (i, here = false) => (here ? worn : model)(`${here ? '' : 'garden.'}gnome${i % 3}`, () => [p(cyl(24, 26, 8, 20), 0x9a9a94, 0, 4), ...[-1, 1].map(s => p(cushion(15, 11, 25, 5), 0x5a3a24, s * 10, 13, 6)), p(lathe([[0, 14], [20, 15], [25, 30], [21, 48], [12, 58], [0, 60]], 26), [0x2f6fc0, 0x3f8f5a, 0x8a4fae][i % 3]), p(cushion(46, 6, 43, 3), 0x4a2f1e, 0, 32), p(cushion(10, 9, 4, 1.4), BRASS, 0, 32, 22), p(ball(16, 18), 0xf0b890, 0, 66), p(ball(4.6, 12), 0xf08a70, 0, 65, 16), ...[-1, 1].map(s => p(ball(2, 8), BLACK, s * 6, 70, 14)), p(lathe([[0, 34], [7, 38], [15, 54], [16, 64], [0, 64]], 20), WHITE, 0, 0, 5, { sz: 1.05 }), p(new THREE.ConeGeometry(19, 48, 24), RED, 0, 96, -2, { rx: -0.08 }), p(new THREE.TorusGeometry(17.6, 3.6, 8, 26), RED, 0, 73, 0, { rx: Math.PI / 2 }), ...[-1, 1].map(s => p(rod([[s * 19, 52, 0], [s * 30, 42, 8], [s * 20, 34, 20]], 6, 10, 10), [0x2f6fc0, 0x3f8f5a, 0x8a4fae][i % 3])), ...(i % 3 === 0 ? [p(cyl(2, 2, 84, 8), 0x8a5a34, 24, 42, 20), p(cushion(20, 24, 3, 1.4), STEEL, 24, 8, 20)] : i % 3 === 1 ? [p(cushion(12, 20, 12, 3), 0xffd36a, -22, 26, 24), p(new THREE.TorusGeometry(7, 1.4, 6, 16), DARK, -22, 39, 24)] : [p(cyl(2.4, 2.4, 30, 8), 0x8a5a34, 0, 40, 30, { rx: 1.2 }), p(cyl(6, 5, 9, 12), 0x5a3a24, 0, 34, 43)])], () => V.gnome(i));
export const sprinkler = () => worn('sprinkler', () => [p(cushion(40, 6, 40, 3), COBALT, 0, 3), p(cyl(4, 5, 24, 12), STEEL, 0, 16), p(cyl(4, 4, 56, 12), GOLD, 0, 29, 0, { rz: Math.PI / 2 }), ...[-1, 1].map(s => p(cyl(3, 4.6, 12, 12), COBALT, s * 28, 32, s * 3, { rx: s * 0.9 })), p(ball(6, 14), COBALT, 0, 31)], V.sprinkler);

// --- The tea set from space ---
const little = (s = 1) => [p(ball(11 * s, 18), LIME, 0, 9 * s, 0, { sy: 1.15 }), p(ball(6 * s, 14), LIME, 0, -2 * s), ...[-1, 1].flatMap(k => [p(ball(4.2 * s, 12), 0x101014, k * 4.6 * s, 11 * s, 8.4 * s, { sy: 1.35, rz: k * 0.4 }), p(ball(1.2 * s, 8), WHITE, k * 4.2 * s, 13 * s, 12.2 * s), p(rod([[k * 4 * s, 19 * s, 0], [k * 7 * s, 26 * s, 0], [k * 9 * s, 28 * s, 0]], 1 * s, 6), LIME), p(ball(2.4 * s, 8), PINK, k * 9 * s, 28 * s, 0)])];
export function saucer(i) {
    const rim = [COBALT, 0xd8557a, 0x3f9a6a][i % 3];
    const body = worn(`saucer${i % 3}`, () => [p(lathe([[0, -7], [18, -8], [20, -11], [23, -11], [25, -7], [46, 1], [47, 3], [44, 4], [24, -2], [0, -1]], 40), CHINA), p(new THREE.TorusGeometry(45.5, 1.5, 6, 44), GOLD, 0, 2.6, 0, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(35, 1.2, 5, 40), rim, 0, 1.4, 0, { rx: Math.PI / 2 }),
        p(lathe([[27, 0], [28, 1], [27, 10], [22, 24], [15, 31], [0, 32]], 34), CHINA), p(cyl(11, 12, 4, 24), CHINA, 0, 33), p(new THREE.TorusGeometry(27.6, 1.4, 6, 36), GOLD, 0, 1.4, 0, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(9, 2.8, 8, 20), CHINA, 30, 14, 0, { rz: 0.3 }), ...Array.from({ length: 7 }, (_, k) => { const a = k / 7 * TAU; return p(ball(3.8, 10), rim, Math.sin(a) * 24.6, 16, Math.cos(a) * 24.6, { sy: 0.9 }); }), ...Array.from({ length: 12 }, (_, k) => p(ball(2.6, 8), k % 2 ? 0xffe07a : LIME, Math.sin(k / 12 * TAU) * 41, -2.4, Math.cos(k / 12 * TAU) * 41))], () => V.saucerTrim(i));
    seen(body, 'saucer.china', () => glazed(V.saucerChina()), chinaware(INKS[i % 3]));
    const alien = worn('saucer.alien', () => little(0.95), V.saucerPilot); alien.position.set(0, 36, 0); return { body, alien };
}
/** Under the glass lies a piece of the sky they come from (toybox/beyond.js): while it is there, nothing hurts them. */
export function cover() { const m = cheese(); skyOver(m, 'tea', { size: 0.985, clear: 1, rim: 0.6 }); return m; }
const cheese = () => worn('cover', () => [p(lathe([[52, -14], [52, 16], [44, 40], [28, 56], [0, 62]], 36), 0xbfe6ff), p(ball(6, 14), 0xbfe6ff, 0, 66)], V.cover, clear(0xa8dcff, 0.17, 0.9));
export const POT = Object.freeze({ spout: [0, 56, 96], flame: [0, -34, 0] });
export function teapot() {
    const body = worn('teapot', () => [p(lathe([[0, -22], [34, -22], [36, -16], [58, 2], [68, 26], [62, 50], [44, 66], [26, 70], [0, 70]], 44), CHINA), p(lathe([[28, 70], [27, 74], [16, 82], [0, 84]], 32), CHINA), p(ball(8, 16), GOLD, 0, 90), p(rod([[0, 14, 56], [0, 22, 78], [0, 44, 84], [0, 58, 98]], 9.5, 18, 14), CHINA), p(new THREE.TorusGeometry(9.6, 2, 8, 18), GOLD, 0, 58, 97, { rx: -0.6 }), p(rod([[0, 54, -52], [0, 62, -84], [0, 34, -96], [0, 8, -62]], 6.4, 20, 12), CHINA), ...[0, 60].map(y => p(new THREE.TorusGeometry(y ? 53 : 57.6, 1.8, 6, 44), y ? GOLD : COBALT, 0, y + 1, 0, { rx: Math.PI / 2 })),
        ...Array.from({ length: 9 }, (_, k) => { const a = k / 9 * TAU + 0.35; return [p(ball(8, 12), COBALT, Math.sin(a) * 63, 27, Math.cos(a) * 63, { sx: 0.8, sz: 0.8 }), p(ball(3.6, 10), GOLD, Math.sin(a) * 69, 27, Math.cos(a) * 69)]; }).flat(), p(cyl(30, 36, 8, 28), BRASS, 0, -25), ...[0, 1, 2].map(k => p(cyl(2, 2, 22, 8), BRASS, Math.sin(k / 3 * TAU) * 28, -38, Math.cos(k / 3 * TAU) * 28))], V.potTrim);
    seen(body, 'teapot.china', () => glazed(V.potChina()), chinaware(INKS[0])); return body;
}
export const burner = () => worn('burner', () => [p(cyl(16, 20, 12, 22), BRASS, 0, -6), p(ball(10, 14), 0xff8a2a, 0, 6, 0, { sy: 1.5 }), p(ball(6, 12), 0xfff0a0, 0, 5, 0, { sy: 1.4 })], V.burner);
export const beam = light;
export const sugar = () => worn('sugar', () => [p(cushion(1.5, 1.5, 1.5, 0.25), WHITE), p(cushion(1.52, 0.2, 0.7, 0.08), 0xffd0dc)], V.sugar);
export const drop = () => worn('drop', () => [p(ball(0.9, 12), TEA, 0, -0.1), p(new THREE.ConeGeometry(0.66, 1.4, 12), TEA, 0, 0.9)], V.drop);

export const MOTHER = Object.freeze({ r: 150, rim: 128, lamp: 12, dome: 62, height: 330 });
export function mother() {
    const group = new THREE.Group(), spin = new THREE.Group(); group.add(spin);
    const plate = worn('mother.plate', () => [p(lathe([[0, -20], [60, -22], [64, -28], [70, -28], [74, -21], [112, -10], [148, 4], [151, 8], [146, 10], [110, 0], [72, -8], [0, -8]], 64), CHINA), p(new THREE.TorusGeometry(148.5, 2.6, 8, 72), GOLD, 0, 8, 0, { rx: Math.PI / 2 }), p(new THREE.TorusGeometry(104, 2, 6, 60), COBALT, 0, 0.4, 0, { rx: Math.PI / 2 }), ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU, x = Math.sin(a), z = Math.cos(a); return [p(ball(9, 12), COBALT, x * 118, 3, z * 118, { sy: 0.3 }), ...[0, 1, 2, 3].map(k => p(ball(5.4, 8), 0x6f8fe0, x * 118 + Math.sin(k * 1.57 + a) * 9.6, 3, z * 118 + Math.cos(k * 1.57 + a) * 9.6, { sy: 0.3 })), p(ball(8, 8), 0x3f9a6a, x * 92, -3.4, z * 92, { sy: 0.2, sx: 0.5, ry: a })]; }).flat()], V.motherTrim); spin.add(plate); seen(plate, 'mother.top', () => glazed(V.motherTop()), chinaware(INKS[0], 'plate')); seen(plate, 'mother.under', () => glazed(V.motherUnder()), chinaware(INKS[0], 'stamp'));
    // The colander: steel with its holes lit from within
    const bowl = worn('mother.colander', () => [p(lathe([[86, -6], [88, -4], [84, 14], [70, 40], [48, 56], [34, 60], [34, 57], [47, 53], [68, 38], [81, 14], [84, -6]], 48), STEEL), p(new THREE.TorusGeometry(87, 3, 8, 52), STEEL, 0, -4, 0, { rx: Math.PI / 2 }), ...[-1, 1].map(s => p(rod([[s * 86, 0, -20], [s * 108, 6, -14], [s * 108, 6, 14], [s * 86, 0, 20]], 4, 16, 10), STEEL)), p(new THREE.TorusGeometry(34, 3.4, 8, 36), GOLD, 0, 59, 0, { rx: Math.PI / 2 })], V.colander); spin.add(bowl);
    const holes = worn('mother.holes', () => Array.from({ length: 4 }, (_, k) => { const n = 24 - k * 4, y = [12, 26, 39, 50][k], r = [84.4, 77.6, 69.4, 56][k]; return Array.from({ length: n }, (_, i) => p(ball(3.4, 8), 0xaaff70, Math.sin((i + k / 2) / n * TAU) * r, y, Math.cos((i + k / 2) / n * TAU) * r)); }).flat(), V.holes); holes.castShadow = false; holes.material.emissive.set(0x55c81e); holes.userData.noHit = true; spin.add(holes);
    const belly = worn('mother.belly', () => [p(cyl(52, 40, 12, 36), DARK, 0, -30), p(cyl(36, 36, 3, 30), LIME, 0, -36), p(new THREE.TorusGeometry(46, 3.4, 8, 40), GOLD, 0, -34, 0, { rx: Math.PI / 2 })], V.belly); group.add(belly);
    return { group, spin, bowl, holes, belly };
}
/** Her pilot in a jam jar: the last of her that flies. */
export function pod() {
    const body = worn('pod', () => [p(cyl(27, 30, 9, 30), BRASS, 0, -6), p(cyl(22, 25, 5, 26), DARK, 0, -12), ...Array.from({ length: 6 }, (_, i) => p(ball(3, 8), [RED, 0xffe07a][i % 2], Math.sin(i / 6 * TAU) * 28.4, -6, Math.cos(i / 6 * TAU) * 28.4)), ...little(1.35)], V.podBody);
    const jar = worn('pod.jar', () => [p(lathe([[27, -2], [28, 2], [28, 34], [22, 44], [19, 46], [19, 52], [0, 52]], 34), 0xcff2ff), p(cyl(21, 21, 8, 28), RED, 0, 54)], V.podGlass, clear(0xcfeeff, 0.12)); seen(jar, 'pod.lid', () => look(V.podLid(), { tile: 40 }), skin()); seen(jar, 'pod.label', () => label('label', 28.7, 24, 7, 21), paper(), false).rotation.y = Math.PI; return { body, jar };
}
export const lamp = () => worn('mother.lamp', () => [p(cyl(12, 14, 9, 22), GOLD, 0, -3), p(ball(13, 20), 0xa8ff6a, 0, 7), p(new THREE.TorusGeometry(12.6, 2, 8, 24), GOLD, 0, 2, 0, { rx: Math.PI / 2 })], V.lamp);
