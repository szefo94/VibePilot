/**
 * What moves on the road rug: the dominoes and what holds the gate, the music box, flags, skittles, foam blocks, and the two
 * bosses in their parts. Models only, origins on the ground with +z ahead unless said otherwise; rugPlay.js, rugCrusher.js and
 * rugNutcracker.js say what they do.
 *
 *   button, plunger     a bullseye on a stand, and the rod over it that kicks the first domino
 *   peg                 a clothes peg standing on its jaws · atlas, the gate: its origin at the foot of its north side
 *   dominoes(at)        a row of them, `at` [{ x, y, z, a }]: { mesh, fall(d) }: the wave has run d along the row
 *   musicBox            { root, drum, crank, plates }: a tin drum with pins; three steel plates that turn round it
 *   flagModel, pin, foam, remoteModel · arrow, its tip at the origin, pointing down · chalk(points, cross)   a dashed line on the floor
 *   CRUSHER, crusher    the monster truck: { root, body, wheels, pack, cover, motor, lamps, aerial }
 *   NUT, nutcracker     the Nutcracker: { root, body, head, jaw, armL, armR, legL, legR, lever, drum }
 * Baked once per kind and shared (toybox/models.js model). What can be shot is hit by the parts given here and drawn as those of rugLooks.js, so more
 * detail never changes what can be hit. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { profile } from '../../core/meshkit.js';
import { markShared } from '../../core/utils.js';
import { canvasTexture, cushion, star, tube } from '../../world/roomKit.js';
import { ball, box, cyl, model, p } from '../models.js';
import { pictures, raw, stuck } from './lookKit.js';
import * as look from './rugLooks.js';
import { LABELS, cover, domino } from './rugPaint.js';

const TAU = Math.PI * 2, STEEL = 0xb9c2cc, DARK = 0x2a2e35, RED = 0xd23c2e, YELLOW = 0xf2b41c, BLUE = 0x2f6fc0, CREAM = 0xf5ead0, OAK = 0xb98650, BRASS = 0xdcae52, RUBBER = 0x24272c;
const smooth = (key, build, look = {}) => { const m = model(`rug.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.45, metalness: 0.12, ...look }); return m; };
const still = m => { m.userData.noHit = true; return m; };
/** Hit by the parts of `hull` (null: by nothing), drawn as those of `looks`. */
const drawn = (key, hull, looks) => { const m = model(`rug.${key}`, hull ?? (() => [p(ball(1, 6), CREAM)]), looks); return hull ? m : still(m); };
/** Flat pictures on a model, all out of one sheet, which every set shares: put(stick), stick as in lookKit.js stuck. */
const sets = new Map(); let sheet = null;
function labels(key, put) {
    if (!sets.has(key)) { const list = []; put(stuck(list, 0, -groundLevel, 0)); const one = pictures(list, LABELS); sheet ??= one.material; sets.set(key, markShared(one.geometry)); if (sheet !== one.material) { one.material.map.dispose(); one.material.dispose(); } }
    return still(new THREE.Mesh(sets.get(key), sheet));
}
const lathe = (points, n = 26) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const flatDisc = (r, z, c) => p(cyl(r, r, 1, 30), c, 0, 0, z, { rx: Math.PI / 2 });

export const button = () => drawn('button', () => [p(cushion(30, 5, 22, 2), OAK, 0, 2.5), p(cushion(6, 14, 6, 1.5), OAK, 0, 10, -3), ...[[13, 0, RED], [9.6, 0.5, CREAM], [6.4, 1, RED], [3.2, 1.5, YELLOW]].map(([r, z, c]) => { const q = flatDisc(r, z, c); q.t.y = 21; return q; })], look.button);
export const plunger = () => still(smooth('plunger', () => [p(cyl(1.6, 1.6, 74, 10), STEEL, 0, 37), p(ball(3.4), RED, 0, 75)], { metalness: 0.6 }));
export const arrow = () => { const m = still(smooth('arrow', () => [p(new THREE.ConeGeometry(13, 20, 24), RED, 0, 10, 0, { rx: Math.PI }), p(cyl(5, 5, 24, 20), YELLOW, 0, 32), p(ball(5.6), YELLOW, 0, 44)])); m.material.emissive.setHex(0x553311); m.castShadow = false; return m; };
export function chalk(points, cross) {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xfffbea, transparent: true, opacity: 0.85, depthWrite: false }), dash = (x, z, long, wide, a) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, long).rotateX(-Math.PI / 2), mat); m.position.set(x, 0, z); m.rotation.y = a; g.add(m); };
    points.slice(1).forEach(([x, z], i) => { const [u, v] = points[i], d = Math.hypot(x - u, z - v), a = Math.atan2(x - u, z - v); for (let s = 14; s < d - 6; s += 22) dash(u + (x - u) * s / d, v + (z - v) * s / d, 13, 3.4, a); });
    for (const a of [Math.PI / 4, -Math.PI / 4]) dash(...cross, 34, 5, a);
    return g;
}
export const peg = () => drawn('peg', () => [...[-1, 1].flatMap(s => [p(profile([[-4, 0], [4, 0], [5, 30], [3, 74], [-3, 74], [-4, 34]], 11, 1), 0xd9a765, 0, 0, s * 6.4, { rx: s * 0.075 })]), p(new THREE.TorusGeometry(5.4, 1.5, 8, 20), STEEL, 0, 33, 0, { ry: Math.PI / 2 }), p(cyl(2.4, 2.4, 15, 12), STEEL, 0, 33, 0, { rz: Math.PI / 2 })], look.peg);

/** The atlas: a cover with a globe on it. Its origin at the bottom edge about which it falls to +z. */
export function atlas({ w, h }) {
    const g = new THREE.Group(), T = 12, block = drawn(`atlas${w}`, null, () => look.atlas(w, h, T));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 1, h - 1), new THREE.MeshLambertMaterial({ map: cover() })), back = face.clone();
    face.position.set(0, h / 2, -T / 2 - 0.4); face.rotation.y = Math.PI; back.position.set(0, h / 2, T / 2 + 0.4); face.receiveShadow = back.receiveShadow = true; g.add(block, face, back);
    return g;
}

const DOMINO = { w: 13, h: 24, t: 4.4 }, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _v = new THREE.Vector3(), _off = new THREE.Vector3();
export function dominoes(at) {
    const mesh = new THREE.InstancedMesh(look.domino(DOMINO.w, DOMINO.h, DOMINO.t), new THREE.MeshLambertMaterial({ map: domino() }), at.length), GAP = 15; mesh.castShadow = true; mesh.frustumCulled = false;
    const colors = [0xffffff, 0xf4cfc0, 0xc4dbea, 0xf4e2b0]; at.forEach((_, i) => mesh.setColorAt(i, raw(colors[i % 4])));
    const row = { mesh, length: at.length * GAP, fall(d) {
        at.forEach((o, i) => {
            const k = Math.max(0, Math.min(1, (d - i * GAP) / 34)), last = i === at.length - 1, a = k * k * (last ? 1.45 : 1.12); // each lies on the next
            _q.setFromEuler(_e.set(a, o.a, 0, 'YXZ')); _off.set(0, DOMINO.h / 2, 0).applyQuaternion(_q); mesh.setMatrixAt(i, _m.compose(_v.set(o.x, o.y, o.z).add(_off), _q, _s));
        });
        mesh.instanceMatrix.needsUpdate = true;
    } };
    row.fall(0); return row;
}

export function musicBox() {
    const root = new THREE.Group(), drum = drawn('music.drum', null, look.boxDrum);
    const base = drawn('music.base', () => {
        const out = [p(cyl(36, 39, 12, 34), RED, 0, 6), p(cyl(33, 36, 3, 34), YELLOW, 0, 13.4), p(cyl(26, 26, 3, 34), OAK, 0, 15), p(lathe([[0, 34], [6, 30], [30, 20], [32, 16], [0, 16]]), RED, 0, 58, 0), p(ball(5), YELLOW, 0, 94)];
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; out.push(p(cyl(1.8, 1.8, 60, 10), YELLOW, Math.cos(a) * 25, 45, Math.sin(a) * 25)); }
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; out.push(p(ball(2.2, 8), i % 2 ? CREAM : 0x5fc0e8, Math.cos(a) * 37.4, 7, Math.sin(a) * 37.4)); }
        return out;
    }, look.boxBase);
    const plates = new THREE.Group(), one = () => drawn('music.plate', null, look.boxPlate);
    for (let i = 0; i < 3; i++) { const m = one(); m.rotation.y = i * TAU / 3; plates.add(m); }
    const crank = drawn('music.crank', null, look.boxCrank);
    drum.position.y = 39; crank.position.set(44, 9, 0); root.add(base, drum, plates, crank);
    return { root, drum, crank, plates };
}

export function flagModel() {
    const root = new THREE.Group(), cloth = canvasTexture(128, 80, (c, W, H) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.fillStyle = '#d8552b'; c.fillRect(0, H / 2, W, H / 2); c.fillStyle = '#5f7a3a'; star(c, W * 0.5, H * 0.5, 26); }), flag = new THREE.Mesh(new THREE.PlaneGeometry(46, 28, 10, 1).translate(23, 0, 0), new THREE.MeshStandardMaterial({ map: cloth, side: THREE.DoubleSide, roughness: 0.9 }));
    root.add(drawn('flag.pole', null, look.flagPole)); flag.castShadow = true; flag.userData.noHit = true; root.add(flag);
    return { root, flag };
}
export const pin = () => drawn('pin', () => [p(lathe([[0, 0], [7.4, 0], [8.6, 3], [11, 14], [10.4, 23], [6, 34], [4.4, 41], [5.6, 47], [6, 52], [4, 57], [0, 58.4]]), CREAM), p(cyl(5.3, 4.9, 2.6, 24), RED, 0, 38), p(cyl(4.9, 5.2, 2.2, 24), RED, 0, 43.6)], look.pin);
/** A foam block with a letter on each of its four sides. */
export const foam = i => { const k = i % 4, m = drawn(`foam${k}`, null, () => look.foam(k)); m.add(labels(`foam${k}`, stick => { for (let e = 0; e < 4; e++) { const a = e * Math.PI / 2; stick(`foam${(k + e) % 4}`, 20, 20, Math.sin(a) * 15.5, 0, Math.cos(a) * 15.5, { ry: a }); } })); return m; };
/** The remote control, lying on its back, its aerial out: along z, the red key in the middle. */
export function remoteModel() {
    const root = new THREE.Group(), key = drawn('remote.key', null, look.remoteKey);
    root.add(drawn('remote', null, look.remote), key);
    key.position.y = 15; return { root, key };
}

// --- The Crusher ---------------------------------------------------------------------------------------------------------
export const CRUSHER = Object.freeze({ wheel: 21, track: 38, base: 37, deck: 30, height: 78 });
const tyre = () => drawn('crusher.tyre', () => { const out = [p(new THREE.TorusGeometry(14.6, 7.4, 12, 28), RUBBER, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(11.4, 11.4, 15, 22), YELLOW, 0, 0, 0, { rz: Math.PI / 2 }), p(cyl(4.4, 4.4, 18, 14), STEEL, 0, 0, 0, { rz: Math.PI / 2 })]; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; for (const s of [-1, 1]) out.push(p(box(8, 4, 4.4), 0x32363d, s * 3.6, Math.cos(a) * 20.4, Math.sin(a) * 20.4, { rx: a, rz: 0, ry: 0 })); } for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; out.push(p(ball(1.7, 8), STEEL, 8.4, Math.cos(a) * 7.4, Math.sin(a) * 7.4), p(ball(1.7, 8), STEEL, -8.4, Math.cos(a) * 7.4, Math.sin(a) * 7.4)); } return out; }, look.tyre);
export function crusher() {
    const root = new THREE.Group(), body = new THREE.Group(), PURPLE = 0x6a35a8, FLAME = 0xff8a2a;
    body.add(drawn('crusher.body', () => {
        const out = [p(profile([[-50, 6], [48, 6], [54, 14], [52, 24], [22, 28], [-54, 28], [-56, 12]], 46, 2), PURPLE, 0, 24, 0, { ry: -Math.PI / 2 }), p(profile([[-14, 0], [22, 0], [10, 22], [-12, 22]], 40, 2), PURPLE, 0, 52, 4, { ry: -Math.PI / 2 }), p(profile([[-9, 2], [17, 2], [8, 18], [-8, 18]], 42.6), 0x152231, 0, 52, 4, { ry: -Math.PI / 2 }), p(box(34, 15, 1), 0x1c3044, 0, 63, 20.6, { rx: -0.5 })];
        out.push(p(box(40, 4, 92), DARK, 0, 26, 0), p(cushion(56, 9, 8, 3), STEEL, 0, 33, 55), p(cushion(54, 8, 7, 3), STEEL, 0, 33, -57)); // frame, bumpers
        for (const s of [-1, 1]) { // flames down the side, exhaust stacks, roll bar, springs, the teeth of the grille
            for (let i = 0; i < 4; i++) out.push(p(profile([[0, -4], [26 - i * 3, 0], [0, 4]], 0.8), i % 2 ? YELLOW : FLAME, s * 25.4, 38 + i * 3.6, 22 - i * 4, { ry: Math.PI / 2 }));
            out.push(p(cyl(3, 3, 40, 14), STEEL, s * 15, 66, -20), p(cyl(4, 3, 5, 14), DARK, s * 15, 87, -20), p(cyl(2.2, 2.2, 32, 10), DARK, s * 19, 64, -12, { rx: 0.3 }));
            for (const z of [-CRUSHER.base, CRUSHER.base]) out.push(p(cyl(3.4, 3.4, 26, 12), RED, s * 25, 30, z, { rz: s * 0.6 }), p(cyl(5, 5, 14, 14), YELLOW, s * 25, 30, z, { rz: s * 0.6 }), p(cyl(4, 4, 30, 10), DARK, s * 22, 21, z, { rz: Math.PI / 2 }));
            out.push(p(cyl(6, 6, 3, 20), CREAM, s * 17, 46, 52, { rx: Math.PI / 2 }), p(cushion(14, 3, 5, 1), DARK, s * 17, 53, 53, { rz: s * 0.4 })); // angry lamps
        }
        for (let i = 0; i < 6; i++) out.push(p(new THREE.ConeGeometry(3, 8, 4), CREAM, -12.5 + i * 5, 38, 54.5, { rx: Math.PI }));
        for (let i = 0; i < 4; i++) out.push(p(ball(3.4, 10), YELLOW, -12 + i * 8, 82, 4)); // roof lamps
        // Armour, bolted on over the paint: whoever sees it knows that a shell will only ring on it
        const IRON = 0x6d7680, EDGE = 0x8e98a3, rivet = (x, y, z) => out.push(p(ball(1.3, 8), 0xc3ccd4, x, y, z));
        for (const s of [-1, 1]) {
            for (const [z, l] of [[-30, 34], [6, 34], [38, 26]]) { out.push(p(cushion(3.4, 20, l, 1), IRON, s * 27.4, 41, z)); for (const y of [34, 48]) for (const e of [-1, 1]) rivet(s * 29.4, y, z + e * (l / 2 - 4)); } // three plates a side, with a gap between them
            out.push(p(cushion(3.2, 18, 30, 1), IRON, s * 22.4, 64, 7, { rz: s * 0.12 }), p(cushion(3.6, 3.2, 20, 0.6), 0x0e1318, s * 23, 66, 8, { rz: s * 0.12 })); for (const z of [-5, 19]) for (const y of [58, 70]) rivet(s * (24.8 - (y - 58) * 0.1), y, z); // the cabin's side, a slit to see through
            for (const z of [-CRUSHER.base, CRUSHER.base]) { out.push(p(cushion(20, 3.4, 40, 1.2), EDGE, s * 38, 45.5, z), p(cushion(20, 12, 3.4, 1), IRON, s * 38, 40, z + Math.sign(z) * 19.5, { rx: Math.sign(z) * -0.35 })); for (const e of [-14, 0, 14]) rivet(s * 38, 47.6, z + e); } // a lid over each wheel
            for (const y of [57, 63]) out.push(p(cushion(17, 2.6, 2.6, 0.8), EDGE, s * 9, y, 23.4 - (y - 57) * 0.5, { rx: -0.5 })); // bars before the windscreen
        }
        out.push(p(cushion(42, 3.4, 27, 1), IRON, 0, 76, 3)); for (const x of [-17, 17]) for (const z of [-7, 13]) rivet(x, 78, z); // a plate on the roof
        out.push(p(cushion(48, 3.4, 26, 1), IRON, 0, 53.4, 38, { rx: 0.06 })); for (const x of [-20, 0, 20]) rivet(x, 55.4, 46); // and on the bonnet
        out.push(p(cushion(66, 17, 4.5, 1.4), IRON, 0, 24, 62, { rx: 0.22 }), p(cushion(66, 3, 5.4, 1), EDGE, 0, 33, 60.4)); // a ram in front, with teeth
        for (let i = 0; i < 5; i++) out.push(p(new THREE.ConeGeometry(3.6, 13, 8), EDGE, -26 + i * 13, 24, 70, { rx: Math.PI / 2 }));
        return out;
    }, () => look.truck(CRUSHER)));
    body.add(labels('crusher', stick => { stick('name', 42, 11, 0, 55.6, 38, { rx: 0.06 - Math.PI / 2 }); stick('plate', 20, 6, 0, 32.6, -60.7, { ry: Math.PI }); for (const s of [-1, 1]) stick('skull', 13, 13, s * 29.3, 41, 6, { ry: s * Math.PI / 2 }); stick('skull', 20, 20, 0, 77.9, 3, { rx: -Math.PI / 2 }); }));
    const lamps = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.SphereGeometry(5.6, 14, 10).scale(1, 1, 0.4), new THREE.MeshBasicMaterial({ color: 0xfff1b0 })); m.position.set(s * 17, 46, 54); m.userData.noHit = true; body.add(m); return m; });
    const wheels = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => { const m = tyre(); m.position.set(x * CRUSHER.track, CRUSHER.wheel, z * CRUSHER.base); root.add(m); return m; });
    const cover = drawn('crusher.cover', null, look.hatch); cover.position.set(0, 53, -56); body.add(cover);
    const aerial = drawn('crusher.aerial', null, look.aerial); aerial.position.set(16, 70, -6); body.add(aerial);
    root.add(body);
    return { root, body, wheels, cover, aerial, lamps };
}
/** Its battery (origin in its middle, showing to −z) and, under its belly, the motor (origin in its middle, showing to −y). */
export const crusherPack = () => drawn('crusher.pack', () => [p(cushion(34, 22, 10, 2), YELLOW), p(box(35, 6, 10.6), DARK, 0, 0, 0), ...[-1, 1].map(s => p(cyl(2.2, 2.2, 4, 10), BRASS, s * 10, 7, -6, { rx: Math.PI / 2 }))], look.battery);
export const crusherMotor = () => drawn('crusher.motor', () => { const out = [p(cyl(15, 15, 44, 24), 0xd9743a, 0, 0, 0, { rx: Math.PI / 2 }), p(cyl(17, 17, 8, 24), STEEL, 0, 0, 20, { rx: Math.PI / 2 }), p(cyl(17, 17, 8, 24), STEEL, 0, 0, -20, { rx: Math.PI / 2 }), p(cyl(3.4, 3.4, 62, 12), STEEL, 0, 0, 0, { rx: Math.PI / 2 })]; for (let i = 0; i < 7; i++) out.push(p(new THREE.TorusGeometry(15, 1.3, 6, 22), 0xf2a25a, 0, 0, -13 + i * 4.4)); return out; }, look.motor);

// --- The Nutcracker ----------------------------------------------------------------------------------------------------------
export const NUT = Object.freeze({ hip: 46, shoulder: 104, neck: 112, mouth: 128, height: 196 });
export function nutcracker() {
    const root = new THREE.Group(), legs = [1, -1].map(s => { const m = drawn('nut.leg', () => [p(cyl(9.5, 9, 34, 22), CREAM, 0, -16), p(cyl(10.6, 11.6, 18, 22), DARK, 0, -36), p(cushion(20, 8, 30, 3.4), DARK, 0, -42, 5), p(cyl(10.9, 10.9, 2, 22), BRASS, 0, -27)], look.nutLeg); m.position.set(s * 13, NUT.hip, 0); root.add(m); return m; });
    const body = new THREE.Group(); body.position.y = NUT.hip; root.add(body);
    body.add(drawn('nut.body', () => {
        const out = [p(lathe([[0, 0], [24, 0], [25, 6], [21, 28], [25, 52], [22, 62], [0, 66]], 30), RED), p(cyl(24.6, 25.4, 7, 30), DARK, 0, 12), p(box(11, 9, 3), BRASS, 0, 12, 24.6), p(cyl(27, 22, 5, 30), BLUE, 0, 2)];
        for (let i = 0; i < 4; i++) for (const s of [-1, 1]) out.push(p(ball(2, 8), BRASS, s * 6, 24 + i * 9, 21.8 + i * 0.8), p(box(9, 1.6, 1.4), BRASS, s * 6, 24 + i * 9, 21 + i * 0.8));
        for (const s of [-1, 1]) { out.push(p(cushion(16, 5, 17, 2), BRASS, s * 24, 60, 0)); for (let i = 0; i < 7; i++) out.push(p(cyl(1.1, 1.1, 7, 6), YELLOW, s * (24 + Math.cos(i / 6 * Math.PI) * 7), 55, -7 + i * 2.4)); }
        return out;
    }, look.nutBody));
    const head = new THREE.Group(); head.position.y = NUT.neck - NUT.hip; body.add(head);
    head.add(drawn('nut.head', () => {
        const SKIN = 0xf2c596, out = [p(cyl(17, 16, 15, 26), SKIN, 0, 26, 0), p(cyl(16.4, 16.4, 5, 26), SKIN, 0, 2, -1), p(box(26, 17, 8), SKIN, 0, 11, -11), p(cyl(18, 17, 8, 26), DARK, 0, 36), p(cyl(17, 18.4, 34, 26), 0x20409a, 0, 54), p(cyl(18.6, 18.6, 4, 26), BRASS, 0, 70), p(cyl(18.8, 18.8, 3, 26), BRASS, 0, 41), p(cushion(26, 2.4, 14, 1), DARK, 0, 37, 15, { rx: 0.2 })];
        for (const s of [-1, 1]) out.push(p(ball(4.4), 0xffffff, s * 6.6, 28, 14.2), p(ball(2.1, 8), 0x14202c, s * 6.3, 27.6, 18), p(cushion(10, 2.6, 3, 1), 0xf4f1ea, s * 7, 33.6, 16.2, { rz: s * 0.35 }), p(tube([[s * 1, 20, 17], [s * 7, 18, 19], [s * 13, 22, 16]], 2.4, 10), 0xf4f1ea), p(cushion(6, 18, 9, 3), 0xf4f1ea, s * 15.6, 20, 0));
        out.push(p(ball(3.6), 0xe58c62, 0, 23.6, 18), p(cushion(22, 4, 3, 1), 0xffffff, 0, 17, 14), p(profile([[-6, -8], [6, -8], [0, 8]], 2), BRASS, 0, 55, 18), p(ball(5), RED, 0, 76), p(cushion(4, 20, 4, 1.6), CREAM, 0, 84, 0));
        return out;
    }, look.nutHead));
    const jaw = drawn('nut.jaw', () => [p(cushion(20, 13, 13, 2.4), 0xf2c596, 0, -5, 8), p(cushion(20, 3.6, 3, 1), 0xffffff, 0, 2, 13), p(cushion(15, 22, 5, 3), 0xf4f1ea, 0, -15, 15), p(box(14, 3, 9), 0x7a2020, 0, 1.4, 6)], look.nutJaw); jaw.position.set(0, 14, 1); head.add(jaw);
    const arms = [1, -1].map(s => { const g = new THREE.Group(); g.position.set(s * 28, NUT.shoulder - NUT.hip, 0); g.add(drawn('nut.arm', () => [p(cyl(7, 6.4, 42, 18), RED, 0, -20), p(cyl(7.4, 7.4, 5, 18), BRASS, 0, -40), p(ball(6.8), 0xf2c596, 0, -46)], look.nutArm)); body.add(g); return g; });
    const lever = drawn('nut.lever', null, look.nutLever); lever.position.set(0, 12, -19); head.add(lever);
    return { root, body, head, jaw, arms, legs, lever };
}
/** The drum he holds before him, and the back plate that is wound up: both parts that are shot at by themselves. */
export const nutDrum = () => drawn('nut.drum', () => { const out = [p(cyl(31, 31, 32, 30), BLUE), p(cyl(32.6, 32.6, 5, 30), YELLOW, 0, 15), p(cyl(32.6, 32.6, 5, 30), YELLOW, 0, -15), p(cyl(30, 30, 1.6, 30), CREAM, 0, 17)]; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; out.push(p(cyl(0.9, 0.9, 30, 6), CREAM, Math.cos(a) * 31.6, 0, Math.sin(a) * 31.6, { rx: 0.25 * Math.sin(a) * (i % 2 ? 1 : -1), rz: 0.25 * Math.cos(a) * (i % 2 ? 1 : -1) })); } return out; }, look.drum);
export const nutKey = () => drawn('nut.key', () => [p(cyl(12, 13, 6, 24), BRASS, 0, 0, 0, { rx: Math.PI / 2 }), p(cyl(3, 3, 18, 12), BRASS, 0, 0, -10, { rx: Math.PI / 2 }), ...[-1, 1].map(s => p(new THREE.TorusGeometry(8, 3, 10, 22), BRASS, s * 10, 0, -20))], look.key);
export const walnut = () => drawn('walnut', null, look.walnut);
