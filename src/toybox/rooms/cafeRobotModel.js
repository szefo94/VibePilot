/**
 * The espresso machine, and what the ants make of it. One model from the first stage to the last: it stands on the counter with its
 * legs and arms folded away, gets up on them, crawls on the legs of an ant, and at last throws its housing off.
 *
 *   barista()   → { root, body, legs, arms, ant, droid, dress(form), lamps(hex), nozzle(i, out), port(out), … }; its front is +z, its
 *                 origin the middle of the drip tray's foot while it is a machine, the floor under it once it walks
 *     dress(form)    'machine' | 'robot' | 'ant' | 'droid': what is to be seen of it
 *     legs[i]        { hip, knee }: STAND high when straight · arms[i]  { root, fore }: fore points along +z at what it shoots at
 *     six            the six legs of the ant · jaws  its two mandibles
 *   capsule()   a glass dome with a scientist in it · panel(i)  a piece of the housing, to fly off
 * Measures in cafeMap.js MACHINE: 300 wide, 150 high, 116 deep. Nothing three.js is built when this module loads.
 */
import { cushion, tube } from '../../world/roomKit.js';
import { ball, box, cyl, p } from '../models.js';
import { TAU, smooth as smoothOf } from './spaceKit.js';

const smooth = smoothOf('barista');
const STEEL = 0xcdd3d7, SHADE = 0x9aa2a8, IRON = 0x33373c, BLACK = 0x17181b, COPPER = 0xc2683a, BRASS = 0xd9a94a, WHITE = 0xf8f5ee, RED = 0xd23a2a, RUST = 0x8a4a28, BEAN = 0x4a2612, CHITIN = 0x54200f, WOOD = 0x6a3c20;
const lathe = (points, n = 28) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n), ring = (r, t, n = 28, arc = TAU) => new THREE.TorusGeometry(r, t, 8, n, arc), front = { rx: Math.PI / 2 };
const METAL = { metalness: 0.42, roughness: 0.27 };
export const STAND = 146, THIGH = 74, SHIN = 66;

function gauge(x, y, z, r = 11) { return [p(cyl(r + 2.4, r + 2.4, 5, 28), BRASS, x, y, z, front), p(cyl(r, r, 6, 28), WHITE, x, y, z, front), ...Array.from({ length: 9 }, (_, i) => p(cushion(1, 2.6, 0.8, 0.2), i > 6 ? RED : BLACK, x + Math.sin((i - 4) * 0.55) * (r - 2.6), y + Math.cos((i - 4) * 0.55) * (r - 2.6), z + 3.2, { rz: -(i - 4) * 0.55 })), p(cushion(1.2, r - 2, 1, 0.3), RED, x - 2, y + 2.4, z + 3.6, { rz: 0.6 }), p(ball(1.6, 8), BLACK, x, y, z + 3.4)]; }
const group = (x, handle) => [p(cyl(17, 15, 17, 26), STEEL, x, 72, 34), p(ring(16, 2, 26), SHADE, x, 64, 34, front), p(cyl(14, 13, 9, 24), IRON, x, 58, 34), p(cyl(4, 3, 9, 12), STEEL, x, 50, 34), ...(handle ? [p(cyl(3, 4.4, 38, 12), BLACK, x, 57, 66, { rx: Math.PI / 2 - 0.12 }), p(ball(4.8, 12), BLACK, x, 55, 85), p(cyl(3.4, 3.4, 5, 12), BRASS, x, 58, 49, front)] : [])];
function housing() {
    const out = [p(cushion(300, 74, 112, 9), STEEL, 0, 112, 0), p(cushion(306, 7, 118, 3), SHADE, 0, 77, 0), p(cushion(306, 6, 118, 3), SHADE, 0, 149, 0), p(cushion(286, 76, 34, 4), SHADE, 0, 42, -38), p(cushion(304, 15, 116, 5), STEEL, 0, 7.5, 0), p(box(280, 2, 76), BLACK, 0, 15.6, 14)];
    for (let i = 0; i < 27; i++) out.push(p(cushion(4, 2.4, 76, 0.8), STEEL, -135 + i * 10.4, 16.6, 14));
    for (const s of [-1, 1]) { out.push(p(cushion(9, 62, 104, 3), STEEL, s * 146, 45, -2), p(cushion(12, 78, 60, 5), WOOD, s * 151, 112, 0)); for (const y of [90, 134]) for (const z of [-44, 44]) out.push(p(ball(2, 8), BRASS, s * 151, y, z)); for (const y of [30, 62]) out.push(p(ball(1.6, 6), SHADE, s * 151, y, 40)); }
    out.push(...group(-92, true), ...group(92, true), p(cyl(26, 24, 15, 30), STEEL, 0, 70, 34), ...gauge(0, 114, 56, 15), ...gauge(-58, 122, 56), ...gauge(58, 122, 56));
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) out.push(p(cyl(4.4, 4.4, 5, 16), BRASS, s * (84 + i * 12), 98, 56, front), p(cyl(3.5, 3.5, 7, 16), RED, s * (84 + i * 12), 98, 56, front)); out.push(p(cyl(9, 9, 9, 18), BLACK, s * 134, 124, 58, front), p(cushion(3, 15, 3, 1), WHITE, s * 134, 124, 63)); // knobs of the steam
        out.push(p(tube([[s * 132, 80, 52], [s * 134, 66, 62], [s * 140, 30, 66], [s * 142, 18, 72]], 2.6, 18, 8), STEEL), p(ball(3.4, 10), STEEL, s * 142, 18, 72), p(tube([[s * 60, 80, -30], [s * 60, 60, -16], [s * 30, 52, -14], [s * 30, 30, -18]], 3, 16, 8), COPPER)); }
    return out;
}
const CUPS = [[0, 0], [7, 0], [11, 9], [11.4, 13], [10, 13], [6, 2], [0, 2]];
/** What stands on it: rows of cups, the bean hopper, two chimneys. */
const load = () => {
    const out = [p(tube([[-144, 164, 50], [144, 164, 50]], 1.6, 4, 8), BRASS), p(tube([[-144, 164, -50], [144, 164, -50]], 1.6, 4, 8), BRASS)]; for (const x of [-144, 0, 144]) for (const z of [-50, 50]) out.push(p(cyl(1.6, 1.6, 13, 8), BRASS, x, 158, z));
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { if (i > 2 && i < 6) continue; const stack = (i * 7 + j * 3) % 3 ? 2 : 1; for (let k = 0; k < stack; k++) out.push(p(lathe(CUPS, 18), WHITE, -124 + i * 31, 152 + 13 + k * 9, -30 + j * 29, { rx: Math.PI })); }
    out.push(p(cyl(21, 24, 14, 26), IRON, 0, 158), p(lathe([[14, 0], [20, 0], [42, 44], [44, 66], [41, 66], [39, 45], [16, 3]], 34), 0xb7a48c, 0, 164), p(lathe([[0, 0], [16, 2], [37, 44], [30, 52], [0, 57]], 28), BEAN, 0, 165), p(ring(43, 2.6, 36), IRON, 0, 230, 0, front)); for (let i = 0; i < 26; i++) out.push(p(ball(4.4, 8), i % 3 ? 0x5c3018 : BEAN, Math.cos(i * 2.4) * (4 + i * 1.1), 221 - i * 0.18, Math.sin(i * 2.4) * (4 + i * 1.1), { sx: 1.4, sy: 0.7, ry: i }));
    for (const s of [-1, 1]) out.push(p(cyl(8, 10, 40, 16), COPPER, s * 128, 170, -44), p(ring(9, 2, 18), BRASS, s * 128, 186, -44, front), p(cyl(11, 8, 9, 16), IRON, s * 128, 194, -44)); return out;
};
const thigh = () => [p(ball(19, 18), IRON, 0, 0), p(ring(15, 4, 22), BRASS, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(11, 14, THIGH - 16, 16), STEEL, 0, -THIGH / 2), p(cushion(26, 42, 26, 6), SHADE, 0, -34), p(cyl(4, 4, THIGH - 14, 10), IRON, 0, -THIGH / 2, 17), p(cyl(6, 6, 28, 12), BRASS, 0, -28, 17), p(tube([[11, -4, -12], [17, -30, -18], [9, -66, -12]], 3.4, 16, 8), COPPER)];
const shin = () => [p(cyl(8, 11, SHIN - 14, 16), SHADE, 0, -SHIN / 2), p(cushion(20, 36, 22, 5), STEEL, 0, -30, 2), p(tube([[-9, 0, -12], [-14, -26, -16], [-5, -56, -9]], 3, 14, 8), COPPER), p(ball(10, 14), IRON, 0, -SHIN + 4), p(cushion(42, 11, 34, 4), IRON, 0, -SHIN - 1, 0), ...[-1, 0, 1].map(k => p(cushion(12, 9, 34, 4), STEEL, k * 14, -SHIN - 2, 28, { ry: k * 0.3 })), p(cushion(14, 9, 24, 4), STEEL, 0, -SHIN - 2, -24)];
const upper = s => [p(ball(18, 18), IRON), p(ring(17, 4, 24), BRASS, 0, 0, 0, { ry: Math.PI / 2 }), p(cyl(10, 13, 56, 16), STEEL, s * 22, -18, 6, { rz: s * 0.9 }), p(cushion(24, 34, 26, 6), SHADE, s * 20, -14, 6, { rz: s * 0.9 }), p(tube([[0, 14, 6], [s * 24, 14, 14], [s * 46, -20, 12]], 3.4, 18, 8), COPPER), p(tube([[0, -14, -8], [s * 22, -40, -14], [s * 44, -44, -6]], 2.8, 18, 8), RUST)];
const fore = () => [p(ball(15, 16), IRON), p(cyl(12, 10, 44, 18), STEEL, 0, 0, 26, front), p(cyl(19, 19, 30, 24), SHADE, 0, 0, 56, front), p(ring(19, 2.6, 28), BRASS, 0, 0, 44), p(ring(19, 2.6, 28), BRASS, 0, 0, 70), ...[0, 1, 2, 3].flatMap(i => { const a = i * TAU / 4 + 0.78, x = Math.cos(a) * 10, y = Math.sin(a) * 10; return [p(cyl(4.6, 5.6, 26, 14), STEEL, x, y, 82, front), p(ring(4.8, 1.2, 16), IRON, x, y, 95)]; }), p(cyl(4, 4, 20, 12), COPPER, 0, 0, 78, front), p(tube([[13, 4, 4], [24, 8, 30], [18, 4, 56]], 3, 16, 8), COPPER), p(tube([[-13, 0, 4], [-23, -6, 28], [-18, -4, 54]], 2.6, 16, 8), RUST)];
const antLeg = s => [p(ball(12, 14), CHITIN), p(tube([[0, 0, 0], [s * 40, 46, 0], [s * 66, 52, 0]], 7.4, 18, 10), CHITIN), p(ball(9.6, 14), COPPER, s * 66, 52), p(tube([[s * 66, 52, 0], [s * 92, 10, 0], [s * 104, -66, 0]], 5.4, 18, 10), 0x3a150a), p(tube([[s * 14, 24, 7], [s * 44, 58, 9], [s * 70, 44, 8]], 2.4, 16, 6), COPPER), ...[14, -6, -28].map(y => p(new THREE.ConeGeometry(2, 11, 6), CHITIN, s * (89 + (14 - y) * 0.24), y, 0, { rz: -s * 1.2 }))];
const jaw = s => [p(ball(11, 14), IRON, s * 22, 0), p(tube([[s * 22, 0, 0], [s * 44, -4, 30], [s * 34, -6, 62], [s * 6, -8, 78]], 7, 22, 10), CHITIN), ...[0.4, 0.62, 0.8].map((k, i) => p(new THREE.ConeGeometry(4, 13, 7), STEEL, s * (38 - i * 8), -6, 34 + i * 15, { rz: s * 1.5 }))];

/** The android under the housing: a rib cage of pipes round a boiler, a head with one long red eye. Its origin is its waist. */
function droidParts() {
    const out = [p(lathe([[0, -34], [6, -34], [15, -14], [13, 0], [22, 14], [0, 16]], 26), IRON), ...[-22, -10, 2].map((y, i) => p(ring(12 + i * 3, 3, 24), COPPER, 0, y, 0, front)), p(cushion(120, 34, 66, 14), STEEL, 0, 118, -4), p(cushion(92, 30, 58, 12), SHADE, 0, 26, -4), p(cyl(12, 12, 100, 16), IRON, 0, 72, -26)];
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) out.push(p(tube([[0, 38 + i * 16, -30], [s * (46 + i * 3), 40 + i * 16, -12], [s * (42 + i * 3), 38 + i * 16, 24], [s * 30, 36 + i * 16, 36]], 4, 24, 8), i % 2 ? COPPER : STEEL));
    out.push(p(ring(31, 5, 34), BRASS, 0, 74, 34), p(cyl(34, 30, 20, 30), IRON, 0, 74, 20, front)); for (const s of [-1, 1]) out.push(p(ball(25, 20), STEEL, s * 82, 122), p(ring(24, 4, 26), BRASS, s * 82, 122, 0, { ry: Math.PI / 2 }), ...gauge(s * 36, 118, 31, 9), p(cyl(7, 9, 46, 14), COPPER, s * 40, 152, -30), p(cyl(10, 7, 8, 14), IRON, s * 40, 178, -30));
    out.push(p(cyl(13, 16, 24, 18), IRON, 0, 144), p(cushion(66, 50, 58, 17), STEEL, 0, 178, 2), p(cushion(56, 15, 10, 5), BLACK, 0, 182, 28), p(cushion(34, 14, 14, 5), SHADE, 0, 160, 28), ...[-1, 0, 1].map(k => p(cushion(3, 10, 3, 1), BLACK, k * 8, 160, 35)), ...[-1, 1].flatMap(s => [p(cyl(12, 12, 10, 20), BRASS, s * 36, 178, 0, { rz: Math.PI / 2 }), p(tube([[s * 24, 200, 0], [s * 34, 226, -4], [s * 52, 236, 10]], 2.2, 14, 8), CHITIN), p(ball(4, 10), RED, s * 52, 236, 10)])); return out;
}

export function capsule() {
    const g = new THREE.Group(), glass = new THREE.Mesh(new THREE.SphereGeometry(27, 24, 14, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xbfe9d0, transparent: true, opacity: 0.3, roughness: 0.04, metalness: 0.1, depthWrite: false }));
    const in_ = smooth('capsule', () => [p(cyl(31, 31, 13, 30), BRASS, 0, 0, -6, front), p(ring(28, 3.4, 30), IRON, 0, 0, 1), ...Array.from({ length: 8 }, (_, i) => p(ball(2.4, 8), STEEL, Math.cos(i * TAU / 8) * 28, Math.sin(i * TAU / 8) * 28, 4)), p(ball(13, 18), 0x7d9c30, 0, -2, 8, { sy: 0.9 }), p(cushion(24, 9, 12, 4), WHITE, 0, -16, 7), ...[-1, 1].flatMap(s => [p(ring(5.4, 1.7, 18), BRASS, s * 6.4, 1, 18, { ry: s * 0.3 }), p(ball(4.4, 12), 0xffef9a, s * 6.4, 1, 16), p(ball(1.9, 8), BLACK, s * 6.4, 1, 20.4), p(tube([[s * 4, 9, 9], [s * 9, 18, 10], [s * 15, 17, 13]], 0.9, 10, 5), CHITIN), p(tube([[s * 4, -8, 17], [s * 7, -11, 22], [s * 1, -13, 24]], 1.4, 10, 6), CHITIN)])], { metalness: 0.1, roughness: 0.35, emissive: 0x141a06 });
    g.add(in_, glass); glass.userData.noHit = true; return g;
}
export const panel = i => smooth(`panel${i}`, () => [[p(cushion(150, 72, 8, 4), STEEL), ...gauge(0, 8, 5)], [p(cushion(150, 72, 8, 4), STEEL), p(cushion(60, 14, 10, 3), BLACK, 20, 0, 3)], [p(cushion(120, 12, 100, 5), SHADE)], [p(cushion(12, 78, 60, 5), WOOD)], [p(cushion(150, 10, 60, 4), IRON)]][i % 5], METAL);

export function barista() {
    const root = new THREE.Group(), body = new THREE.Group(), shell = smooth('housing', housing, METAL), top = smooth('load', load, { metalness: 0.1, roughness: 0.3 });
    const plug = smooth('plug', () => [p(cyl(23, 21, 12, 28), IRON, 0, 58, 34), p(cyl(5, 4, 9, 12), STEEL, 0, 49, 34), p(cyl(3.4, 5, 42, 12), BLACK, 0, 57, 74, { rx: Math.PI / 2 - 0.12 }), p(ball(5.4, 12), BLACK, 0, 55, 95)], { roughness: 0.3 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffb04a, fog: false }), lampMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), lampMat), lamps = new THREE.Group(); lampMesh.userData.noHit = true;
    for (const [x, y, w, h] of [[-104, 122, 36, 12], [104, 122, 36, 12], [-30, 96, 9, 5], [30, 96, 9, 5], [-16, 96, 9, 5], [16, 96, 9, 5]]) { const m = lampMesh.clone(); m.scale.set(w, h, 4); m.position.set(x, y, 56); lamps.add(m); }
    const water = new THREE.MeshBasicMaterial({ color: 0x4ab8ff, fog: false }); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 50, 10), water); m.position.set(s * 122, 44, -16); m.userData.noHit = true; lamps.add(m); }
    // The open brew port: a throat with coffee in it
    const port = smooth('port', () => [p(ring(24, 5, 30), STEEL, 0, 52, 56), p(ring(17, 3, 26), IRON, 0, 52, 60), p(cyl(24, 24, 34, 28), IRON, 0, 52, 38, front), p(cyl(16, 16, 3, 24), 0x2a1207, 0, 52, 56, front), ...[0, 1, 2, 3, 4, 5].map(i => p(ball(2.4, 8), BRASS, Math.cos(i * TAU / 6) * 24, 52 + Math.sin(i * TAU / 6) * 24, 61))], METAL);
    body.add(shell, top, plug, lamps, port); root.add(body);
    const legs = [-1, 1].map(s => { const hip = smooth('thigh', thigh, METAL), knee = smooth('shin', shin, METAL); hip.position.set(s * 84, 6, -8); knee.position.y = -THIGH; hip.add(knee); body.add(hip); return { hip, knee }; });
    const arms = [-1, 1].map(s => { const a = new THREE.Group(), up = smooth(`upper${s}`, () => upper(s), METAL), f = smooth('fore', fore, METAL); a.position.set(s * 166, 108, 0); f.position.set(s * 46, -36, 12); a.add(up, f); body.add(a); return { root: a, fore: f }; });
    const ant = new THREE.Group(), six = [-1, 1].flatMap(s => [-46, 0, 46].map((z, i) => { const m = smooth(`antleg${s}`, () => antLeg(s), { roughness: 0.35 }); m.position.set(s * 140, 16, z); m.rotation.y = -s * (i - 1) * 0.42; ant.add(m); return m; })), jaws = [-1, 1].map(s => { const m = smooth(`jaw${s}`, () => jaw(s), { roughness: 0.3 }); m.position.set(0, 34, 60); ant.add(m); return m; }), feelers = smooth('feelers', () => [-1, 1].flatMap(s => [p(tube([[s * 50, 150, 40], [s * 76, 214, 60], [s * 110, 226, 110]], 4, 22, 8), CHITIN), p(ball(8, 12), COPPER, s * 110, 226, 110)]), { roughness: 0.35 }); ant.add(feelers); body.add(ant);
    const droid = new THREE.Group(), frame = smooth('droid', droidParts, METAL), eye = new THREE.Mesh(new THREE.BoxGeometry(44, 6, 3), new THREE.MeshBasicMaterial({ color: 0xff2a1a, fog: false })), core = new THREE.Mesh(new THREE.SphereGeometry(25, 24, 16), new THREE.MeshStandardMaterial({ color: 0x6a3212, emissive: 0xff6a1a, emissiveIntensity: 0.7, roughness: 0.2 })); eye.position.set(0, 182, 34); core.position.set(0, 74, 30); core.scale.z = 0.7; droid.add(frame, eye, core); root.add(droid);
    const _v = new THREE.Vector3(), me = {
        root, body, legs, arms, ant, six, jaws, droid, core, eye, form: 'machine', shell, top,
        dress(form) {
            me.form = form; const robot = form === 'robot', bug = form === 'ant', man = form === 'droid';
            for (const l of legs) l.hip.visible = robot; for (const a of arms) a.root.visible = robot || man; plug.visible = form === 'machine'; port.visible = !plug.visible; ant.visible = bug; droid.visible = man; for (const m of [shell, top, lamps]) m.visible = !man; port.visible = robot || bug;
            arms.forEach((a, i) => { (man ? droid : body).add(a.root); a.root.position.set((i ? 1 : -1) * (man ? 92 : 166), man ? 122 : 108, 0); });
            root.traverse(o => { if (o.isMesh) o.userData.noHit = !shown(o) || o === eye || o.material === lampMat || o.material === water; });
        },
        lamps(hex) { lampMat.color.setHex(hex); },
        nozzle(i, out) { arms[i].fore.updateWorldMatrix(true, false); return out.set(0, 0, 100).applyMatrix4(arms[i].fore.matrixWorld); },
        port(out) { body.updateWorldMatrix(true, false); return out.set(0, 52, 66).applyMatrix4(body.matrixWorld); }, at(x, y, z, out = _v) { body.updateWorldMatrix(true, false); return out.set(x, y, z).applyMatrix4(body.matrixWorld); },
    };
    function shown(o) { for (let q = o; q && q !== root.parent; q = q.parent) if (!q.visible) return false; return true; }
    me.dress('machine'); return me;
}
