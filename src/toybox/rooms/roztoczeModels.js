/**
 * What moves at the harvest in Roztocze. Models only, origins on the ground with +z ahead unless said otherwise; roztoczePlay.js says what they
 * do. The combine, the tractor and the wagon are those of the barn (barnModels.js), the bales too.
 *
 *   press       the baler behind the tractor, its origin between its wheels: { root, wheels, reel, door, lamp }; BAR: how far ahead of it the hitch is
 *   fork        the fork in front of the tractor, in the tractor's own size: { root, act(k) }, k: 0 up … 1 on the ground
 *   cyclops     the loader with the grab: { root, body, wheels, house, grab, pose({ reach, y, shut }) }; ARM: where its post stands and how far it reaches,
 *               in world units (player/vehicles/cyclops.js draws it SIZE times as big as it is made)
 *   horse       Kasztan: { root, legs, neck, tail }
 *   wreath      the harvest wreath: a crown of ears with flowers and ribbons
 *   strawGeo    a piece of the row that a combine leaves behind · rainLines(n) a box full of rain, to be moved along with the camera
 */
import { profile } from '../../core/meshkit.js';
import { cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';
import { ciapek } from './barnModels.js';

const TAU = Math.PI * 2, STEEL = 0xaeb8c0, DARK = 0x2a2e35, YELLOW = 0xf0b32a, RED = 0xc23a2c, GREEN = 0x3f7a46, CREAM = 0xf3e6c6, BLUE = 0x4f7ea8, CHESTNUT = 0x9a5228, MANE = 0x3c2418;
const smooth = (key, build, look = {}) => { const m = model(`roztocze.${key}`, build); Object.assign(m.material, { flatShading: false, roughness: 0.6, metalness: 0.06, side: THREE.DoubleSide, ...look }); m.userData.noHit = true; return m; };
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
const wheel = (key, r, w, hub) => smooth(`wheel.${key}`, () => [p(new THREE.TorusGeometry(r - w * 0.42, w * 0.5, 10, 28), 0x26282b, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(r * 0.62, r * 0.62, w * 0.6, 20), hub, 0, 0, 0, { rz: Math.PI / 2 }), ...Array.from({ length: 5 }, (_, k) => p(cyl(1, 1, w * 0.7, 6), DARK, 0, Math.sin(k / 5 * TAU) * r * 0.36, Math.cos(k / 5 * TAU) * r * 0.36, { rz: Math.PI / 2 }))], { roughness: 0.85 });

export const BAR = 46;
export function press() {
    const root = new THREE.Group();
    root.add(smooth('press', () => [
        p(cushion(40, 30, 42, 5, 1), GREEN, 0, 27, -4), p(cushion(41, 5, 43, 2), CREAM, 0, 36, -4), p(cushion(34, 9, 26, 3), GREEN, 0, 45, -6), p(cushion(46, 5, 12, 2), YELLOW, 0, 11, 20), // the box, its stripe, the guard over the pick-up
        p(cushion(5, 5, BAR - 16, 1.6), DARK, 0, 13, 34), ...[-1, 1].map(s => p(cushion(4, 4, 30, 1.4), DARK, s * 9, 13, 24, { ry: s * -0.62 })), p(cyl(2.4, 2.4, 40, 10), YELLOW, 0, 18, 32, { rx: Math.PI / 2 }), // the drawbar and the shaft that drives it
        ...[-1, 1].flatMap(s => [p(cyl(12, 12, 3, 26), STEEL, s * 21, 29, -8, { rz: Math.PI / 2 }), p(cyl(6, 6, 3.4, 20), RED, s * 21.4, 29, -8, { rz: Math.PI / 2 }), p(cyl(4.4, 4.4, 3.4, 16), STEEL, s * 21, 21, 10, { rz: Math.PI / 2 }), p(cushion(2, 3, 22, 1), DARK, s * 22.6, 33, 1, { rx: 0.42 })]), p(cushion(44, 3, 3, 1), DARK, 0, 11, -3)]));
    const reel = hung(root, smooth('press.reel', () => [p(cyl(4, 4, 42, 14), STEEL, 0, 0, 0, { rz: Math.PI / 2 }), ...Array.from({ length: 28 }, (_, i) => { const a = i % 4 / 4 * TAU + (i % 8) * 0.1; return p(cyl(0.5, 0.7, 9, 5), YELLOW, -19 + Math.floor(i / 4) * 6.3, Math.cos(a) * 6, Math.sin(a) * 6, { rx: a }); })]), 0, 8, 21);
    const door = new THREE.Group(); hung(root, door, 0, 42, -24); door.add(smooth('press.door', () => [p(cushion(38, 28, 5, 2), GREEN, 0, -15, -2), p(cushion(30, 4, 6, 1.6), CREAM, 0, -8, -2), p(cushion(30, 4, 6, 1.6), CREAM, 0, -22, -2), p(cushion(12, 3, 7, 1), RED, 0, -15, -2)]));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 8), new THREE.MeshStandardMaterial({ color: 0x9aa09a, emissive: 0x000000, roughness: 0.3 })); lamp.userData.noHit = true; hung(root, lamp, 0, 52, 4);
    const wheels = [-1, 1].map(s => Object.assign(hung(root, wheel('press', 12, 8, CREAM), s * 25, 12, -3), { r: 12 })); return { root, wheels, reel, door, lamp };
}
export function fork() {
    const root = new THREE.Group(), arms = new THREE.Group(), tines = new THREE.Group(); hung(root, arms, 0, 50, 16);
    root.add(smooth('fork.frame', () => [-1, 1].map(s => p(cushion(5, 34, 8, 1.6), YELLOW, s * 20, 40, 16))));
    arms.add(smooth('fork.arms', () => [...[-1, 1].flatMap(s => [p(cushion(5, 7, 74, 2), YELLOW, s * 20, -9, 35, { rx: 0.27 }), p(cyl(2, 2, 34, 10), STEEL, s * 20, -14, 18, { rx: Math.PI / 2 + 0.4 })]), p(cyl(2.6, 2.6, 44, 10), DARK, 0, -10, 40, { rz: Math.PI / 2 })]));
    hung(arms, tines, 0, -20, 70); tines.add(smooth('fork.tines', () => [p(cushion(54, 5, 5, 1.6), DARK, 0, -18, 0), p(cushion(54, 4, 4, 1.4), DARK, 0, 6, -1), ...[-24, 0, 24].map(x => p(cushion(4, 28, 4, 1.4), DARK, x, -6, 0)), ...[-24, -12, 0, 12, 24].map(x => p(cyl(0.6, 1.8, 44, 7), STEEL, x, -18, 22, { rx: Math.PI / 2 }))], { metalness: 0.2, roughness: 0.45 }));
    return { root, act(k) { arms.rotation.x = -0.72 * (1 - k); tines.rotation.x = 0.6 * (1 - k); } };
}

export const SIZE = 0.62, ARM = Object.freeze({ back: -34, near: 50, far: 142, up: 62 }); // world units: where its post is, how far it reaches from there, how high the arm begins
const POST = ARM.back / SIZE, LIFT = ARM.up / SIZE, BOOM = 128, STICK = 124, HANG = 40;
export function cyclops() {
    const root = new THREE.Group(), body = new THREE.Group(), house = new THREE.Group(), boom = new THREE.Group(), stick = new THREE.Group(), grab = new THREE.Group(); root.add(body);
    body.add(smooth('cyclops', () => [p(cushion(25, 23, 58, 6, 1), BLUE, 0, 45, 28), p(cushion(27, 4, 60, 2), CREAM, 0, 57, 26), p(cushion(20, 14, 78, 4), 0x4a5058, 0, 30, 10), p(cushion(22, 19, 5, 3), DARK, 0, 45, 57), ...[-6, -2, 2, 6].map(x => p(cushion(1.4, 15, 2, 0.5), STEEL, x, 45, 60)), ...[-1, 1].flatMap(s => [p(cyl(5.6, 5.6, 3, 18), 0xfff3c8, s * 9, 53, 60, { rx: Math.PI / 2 }), p(cushion(18, 5, 46, 2.4), BLUE, s * 32, 60, -25), p(cushion(6, 5, 46, 2), DARK, s * 16, 24, -52), p(cushion(5, 30, 5, 1.6), YELLOW, s * 38, 20, -66, { rz: s * 0.5 }), p(cushion(15, 4, 15, 1.4), DARK, s * 46, 5, -66)]),
        p(cyl(2.4, 2.4, 28, 12), DARK, 8, 70, 40), p(cyl(3.4, 3.4, 12, 12), 0x5a5f66, 8, 70, 40), p(cushion(18, 4, 16, 2), 0x5a3a26, 0, 54, -16), p(new THREE.TorusGeometry(8.4, 1.2, 8, 22), DARK, 0, 70, -4, { rx: 0.95 }), p(cyl(1.3, 1.3, 22, 8), DARK, 0, 61, 1, { rx: -0.6 }), p(cyl(17, 20, 24, 26), YELLOW, 0, 36, POST), p(cyl(18, 18, 4, 28), DARK, 0, 50, POST)]));
    hung(body, house, 0, 50, POST);
    house.add(smooth('cyclops.house', () => [p(cyl(16, 16, 5, 26), YELLOW, 0, 3, 0), ...[-1, 1].map(s => p(cushion(5, 52, 18, 2), YELLOW, s * 9, 27, 0)), p(cushion(24, 16, 16, 3), YELLOW, 0, 12, -14), p(cushion(26, 9, 11, 3), DARK, 0, 12, -26), p(cushion(15, 4, 15, 2), 0x5a3a26, 22, 20, 2), p(cushion(15, 16, 4, 2), 0x5a3a26, 22, 29, -6), p(cushion(17, 3, 24, 1), DARK, 22, 3, 6), ...[-4, 4].map(x => p(cyl(0.9, 0.9, 20, 7), STEEL, 22 + x, 24, 16)), ...[-4, 4].map(x => p(ball(2, 8), RED, 22 + x, 35, 16)), p(cushion(12, 7, 1, 0.4), CREAM, 0, 15, -32.4)]));
    // One big eye on a lamp, for that is what he is called after
    const eye = hung(house, smooth('cyclops.eye', () => [p(ball(8, 20), 0xffffff, 0, 0, 0, { sz: 0.7 }), p(ball(4, 16), 0x2f6aa0, 0, 0, 4, { sz: 0.6 }), p(ball(1.9, 12), 0x14181c, 0, 0, 6, { sz: 0.6 }), p(new THREE.TorusGeometry(8, 1.6, 8, 24), YELLOW, 0, 0, 0)], { roughness: 0.3 }), 0, 60, 10); eye.rotation.x = 0.35;
    hung(house, boom, 0, LIFT - 50, 0); boom.add(smooth('cyclops.boom', () => [p(cushion(9, 13, BOOM + 8, 3), YELLOW, 0, 0, BOOM / 2), p(cyl(3, 3, 74, 10), STEEL, 0, -13, 42, { rx: Math.PI / 2 - 0.1 }), p(cyl(4.4, 4.4, 42, 12), DARK, 0, -15, 22, { rx: Math.PI / 2 - 0.1 }), p(cyl(4, 4, 15, 12), DARK, 0, 0, 0, { rz: Math.PI / 2 }), p(cyl(4, 4, 15, 12), DARK, 0, 0, BOOM, { rz: Math.PI / 2 })]));
    hung(boom, stick, 0, 0, BOOM); stick.add(smooth('cyclops.stick', () => [p(cushion(7, 9, STICK + 6, 2.4), YELLOW, 0, 0, STICK / 2), p(cyl(2.4, 2.4, 60, 9), STEEL, 0, 9, 30, { rx: Math.PI / 2 + 0.05 }), p(cyl(3, 3, 12, 10), DARK, 0, 0, STICK, { rz: Math.PI / 2 })]));
    house.add(grab); grab.add(smooth('cyclops.head', () => [p(cyl(1.8, 1.8, 14, 8), DARK, 0, HANG - 7, 0), p(cushion(17, 11, 17, 4), YELLOW, 0, HANG - 17, 0), p(cyl(9, 9, 4, 20), DARK, 0, HANG - 24, 0)]));
    const jaws = Array.from({ length: 5 }, (_, i) => { const a = new THREE.Group(), j = new THREE.Group(); a.rotation.y = i / 5 * TAU; j.position.set(0, HANG - 24, 6); a.add(j); j.add(smooth('cyclops.jaw', () => [p(tube([[0, 0, 0], [0, -10, 15], [0, -28, 17], [0, -41, 5]], 2.3, 14, 8), STEEL), p(cushion(6, 9, 4, 1.4), YELLOW, 0, -5, 9, { rx: -0.8 })], { metalness: 0.3, roughness: 0.4 })); grab.add(a); return j; });
    const wheels = ciapek().wheels; for (const w of wheels) root.add(w);
    /** The arm by two sides and an angle: `reach` from the post, the grab's fingertips `y` above the ground, both in world units; shut: 0 … 1. */
    const pose = ({ reach, y, shut }) => {
        const r = reach / SIZE, h = y / SIZE + HANG - LIFT, d = Math.min(BOOM + STICK - 1, Math.max(12, Math.hypot(r, h))), a = Math.atan2(h, r) + Math.acos(Math.max(-1, Math.min(1, (BOOM * BOOM + d * d - STICK * STICK) / (2 * BOOM * d)))), b = Math.PI - Math.acos(Math.max(-1, Math.min(1, (BOOM * BOOM + STICK * STICK - d * d) / (2 * BOOM * STICK))));
        boom.rotation.x = -a; stick.rotation.x = b; grab.position.set(0, h + LIFT - 50 - HANG, r); for (const j of jaws) j.rotation.x = -0.75 * (1 - shut) + 0.08;
    };
    pose({ reach: 90, y: 50, shut: 0 }); return { root, body, wheels, house, grab, eye, pose };
}

export function horse() {
    const root = new THREE.Group(), neck = new THREE.Group();
    root.add(smooth('horse', () => [p(ball(13, 22), CHESTNUT, 0, 40, 0, { sz: 1.75, sy: 1.05 }), p(ball(12.4, 18), CHESTNUT, 0, 42, -15, { sy: 1.08 }), p(ball(11.6, 18), CHESTNUT, 0, 42, 15, { sy: 1.1 }), p(new THREE.TorusGeometry(12.6, 2.6, 8, 24), 0x4a2c1a, 0, 44, 18, { rx: 0.35 }), ...[-1, 1].flatMap(s => [p(cushion(2, 3, 62, 0.8), 0x4a2c1a, s * 13.4, 38, -12), p(cushion(2.4, 2.4, 74, 1), 0xb08a56, s * 16.4, 34, -20)]), p(cushion(26, 3, 5, 1), 0x4a2c1a, 0, 53, -2)]));
    hung(root, neck, 0, 48, 20); neck.add(smooth('horse.neck', () => [p(cyl(5.6, 9.6, 30, 16), CHESTNUT, 0, 11, 7, { rx: 0.6 }), p(ball(7, 18), CHESTNUT, 0, 25, 17, { sz: 1.3 }), p(cyl(4.6, 6, 16, 14), CHESTNUT, 0, 20, 26, { rx: 1.95 }), p(ball(5, 14), 0xc89878, 0, 17, 33), p(cushion(3, 17, 1.6, 0.6), 0xfaf2e4, 0, 25.6, 26.6, { rx: -1.15 }), ...[-1, 1].flatMap(s => [p(ball(1.7, 10), 0x17120f, s * 6, 27, 20), p(new THREE.ConeGeometry(2.2, 8, 8), CHESTNUT, s * 3.6, 34, 13, { rz: s * -0.15 }), p(ball(0.9, 6), 0x3a201a, s * 2, 17, 37.4)]), ...Array.from({ length: 8 }, (_, i) => p(ball(3.6, 9), MANE, i % 2 ? 1.4 : -1.4, 32 - i * 3.9, 9 - i * 2.2, { sy: 1.3 })), p(tube([[-6.4, 20, 27], [-9, 26, 8], [-10, 22, -8]], 0.7, 10, 5), 0x4a2c1a), p(tube([[6.4, 20, 27], [9, 26, 8], [10, 22, -8]], 0.7, 10, 5), 0x4a2c1a), p(ball(2.6, 10), 0xd8413a, 6.4, 32, 11), p(ball(2.6, 10), 0xd8413a, -6.4, 32, 11)]));
    const legs = [[-7, 16], [7, 16], [-7, -17], [7, -17]].map(([x, z]) => { const g = new THREE.Group(); g.add(smooth('horse.leg', () => [p(cyl(4.4, 3, 18, 12), CHESTNUT, 0, -8), p(cyl(2.7, 2.7, 13, 10), CHESTNUT, 0, -21), p(ball(4.6, 12), 0xf1e6d2, 0, -27, 0, { sy: 0.8 }), p(cyl(3.4, 4.4, 5, 14), 0x2e2622, 0, -31.5)])); return hung(root, g, x, 34, z); });
    const tail = hung(root, smooth('horse.tail', () => [p(tube([[0, 0, 0], [0, -4, -8], [0, -20, -11], [0, -32, -9]], 3.4, 14, 8), MANE)]), 0, 50, -26); return { root, legs, neck, tail };
}
export const wreath = () => smooth('wreath', () => { const out = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; out.push(p(ball(4.4, 9), [0xe0b04a, 0xf0c860, 0xcf9a36][i % 3], Math.sin(a) * 19, 3 + i % 2 * 3, Math.cos(a) * 19, { sy: 1.5 })); if (i % 3 === 0) out.push(p(ball(3.4, 9), [0xe03a2a, 0x4a72d8, 0xffffff][i / 3 % 3], Math.sin(a) * 22, 8, Math.cos(a) * 22)); } for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; out.push(p(tube([[Math.sin(a) * 19, 6, Math.cos(a) * 19], [Math.sin(a) * 15, 26, Math.cos(a) * 15], [0, 38, 0]], 3, 12, 8), 0xe0b04a)); } out.push(p(ball(6, 12), 0xf0c860, 0, 40), p(cushion(2, 13, 2, 0.6), YELLOW, 0, 50), p(cushion(9, 2, 2, 0.6), YELLOW, 0, 52)); for (const [x, c] of [[-6, 0xe03a2a], [0, 0xffffff], [6, 0x4a72d8]]) out.push(p(profile([[-2.4, 0], [2.4, 0], [3, -24], [0, -20], [-3, -24]], 0.8), c, x, 3, 21)); return out; });

/** A hump of loose straw, 1 long, 1 wide, with ends that stick out of it. */
export function strawGeo() {
    const P = [], N = [], tri = (a, b, c, n) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) N.push(...n); }, wave = i => Math.sin(i * 12.9898) * 43758.5453 % 1;
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI, b = (i + 1) / 5 * Math.PI, at = (q, z) => [Math.cos(q) * 11, Math.sin(q) * 6, z]; tri(at(a, -11), at(b, -11), at(a, 11), [Math.cos(a) * 0.5, 0.9, 0]); tri(at(b, -11), at(b, 11), at(a, 11), [Math.cos(b) * 0.5, 0.9, 0]); }
    for (let i = 0; i < 46; i++) { const x = wave(i) * 13, z = wave(i + 71) * 12, y = Math.max(0.6, 6.4 * Math.sqrt(Math.max(0, 1 - (x / 12) ** 2))), a = wave(i + 9) * 3.2, l = 7 + Math.abs(wave(i + 33)) * 7, dx = Math.sin(a) * l, dz = Math.cos(a) * l; tri([x - dx * 0.5, y - 1, z - dz * 0.5], [x + dz * 0.07, y, z - dx * 0.07], [x + dx * 0.6, y + 2 + wave(i + 5) * 2.4, z + dz * 0.6], [0, 1, 0]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
const DROP = 420;
export function rainLines(n = 1500) {
    const P = new Float32Array(n * 6), at = Array.from({ length: n }, () => [Math.random() * 2 - 1, Math.random(), Math.random() * 2 - 1]); at.forEach(([x, y, z], i) => P.set([x * 380, y * DROP, z * 380, x * 380 + 2, y * DROP + 17, z * 380], i * 6));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xc4d4e6, transparent: true, opacity: 0, depthWrite: false })); m.frustumCulled = false; m.userData.noHit = true;
    return { mesh: m, step(dt, camera, k) { m.visible = k > 0.01; if (!m.visible) return; m.material.opacity = 0.5 * k; m.position.set(camera.position.x, 0, camera.position.z); for (let i = 0; i < n; i++) { let y = P[i * 6 + 1] - 9 * dt; const low = camera.position.y - 190; if (y < low || y > low + DROP + 20) y = low + Math.random() * DROP; P[i * 6 + 1] = y; P[i * 6 + 4] = y + 17; } g.attributes.position.needsUpdate = true; } };
}
