/**
 * What moves at the two tables of straw (cuePlay.js): balls pressed out of straw, square-shouldered like bales, and what is drawn on the
 * cloth round them. Models only.
 *
 *   pressedBall(kind, id, r)     a ball: { mesh, roll(wx, wz, dt), show(x, z, y) }. It is a cube with its corners pressed in: it rolls as
 *                                a ball does, stands as high as the corner or the face it is on, and comes to rest on a face
 *       DYES[kind][id]           [hue, saturation, lightness] of the straw; in 'pool' 9 to 15 are plain straw with a dyed belt
 *   chalk(n)                     { set(i, x, z, angle, length, width), end(n) }: n strokes on the cloth, one mesh
 *   hoops(n)                     { set(i, x, z, r), end(n) }: n rings on it
 *   stilts()                     the four legs a tank stands on to look over a cushion: { mesh, set(height) }
 *   KOSTEK                       the look of the opponent's tank (player/vehicles/tankModel.js), pressed out of straw himself
 *   crate()                      where the balls lie that have been potted
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { bake, kitMaterial, part } from '../../core/meshkit.js';
import { canvasTexture, cushion, cyl, stream } from '../../world/roomKit.js';

const F = groundLevel, TAU = Math.PI * 2, POWER = 3.6, DUAL = POWER / (POWER - 1), FACE = 0.88;
const POOL = { 1: [47, 92, 54], 2: [214, 78, 44], 3: [2, 78, 46], 4: [276, 48, 42], 5: [24, 90, 52], 6: [140, 58, 34], 7: [345, 62, 30], 8: [30, 8, 13] };
export const DYES = Object.freeze({
    pool: { 0: [48, 40, 88], ...POOL, ...Object.fromEntries(Object.entries(POOL).filter(([id]) => id < 8).map(([id, c]) => [+id + 8, c])) },
    snooker: { 0: [48, 40, 88], 1: [2, 78, 42], 2: [49, 94, 54], 3: [145, 62, 32], 4: [26, 52, 27], 5: [214, 80, 46], 6: [338, 76, 70], 7: [30, 8, 12] },
});
export const dyeOf = (kind, id) => DYES[kind][kind === 'snooker' && id > 10 ? 1 : id];
export const css = ([h, s, l], a = 1) => `hsla(${h}, ${s}%, ${l}%, ${a})`;
const NATURAL = [43, 58, 66];
export const KOSTEK = Object.freeze({ id: 'kostek', hull: 0xd9b45c, trim: 0x3f74b0, dark: 0x9a7432, number: '8' });

/** One picture for a whole ball: on the left a side, with the two strings round it, on the right an end, where the stalks are cut. */
function picture(kind, id) {
    const S = 256, dye = dyeOf(kind, id), belt = kind === 'pool' && id > 8, number = kind === 'snooker' && id > 10 ? 1 : id;
    return canvasTexture(S * 2, S, c => {
        const r = stream(91 + id * 13), pick = x => (belt && Math.abs(x - S / 2) > S * 0.27 ? NATURAL : dye), light = dye[2] < 25;
        c.lineCap = 'round';
        c.fillStyle = css([dye[0], dye[1], dye[2] * 0.8]); c.fillRect(0, 0, 2 * S, S);
        if (belt) { c.fillStyle = css([NATURAL[0], NATURAL[1], 52]); c.fillRect(0, 0, S * 0.23, S); c.fillRect(S * 0.77, 0, S * 1.23, S); }
        for (let i = 0; i < 1500; i++) { // stalks, lying the way they were pressed
            const x = r(-12, S), y = r(0, S), l = r(14, 52), [h, s, q] = pick(x + l / 2), a = r(-0.13, 0.13), up = r(-0.32, 0.36);
            c.strokeStyle = css([h + r(-5, 5), s * r(0.75, 1), Math.max(3, Math.min(94, q + (light ? 20 : 34) * up))], r(0.55, 0.95)); c.lineWidth = r(1.2, 3.6);
            c.beginPath(); c.moveTo(Math.min(x, S - 3), y); c.lineTo(Math.min(S - 2, x + Math.cos(a) * l), y + Math.sin(a) * l); c.stroke();
            if (i % 14 === 0) { c.fillStyle = 'rgba(30,18,4,0.4)'; c.fillRect(x, y, r(6, 20), r(1.5, 3)); }
        }
        const [eh, es, el] = belt ? NATURAL : dye; for (let i = 0; i < 1300; i++) { // the ends: cut stalks, seen from the front
            const x = S + r(3, S - 3), y = r(3, S - 3), q = r(1.6, 4.2); c.fillStyle = css([eh, es, Math.max(3, Math.min(94, el + (light ? 16 : 24) * r(-0.6, 0.8)))]); c.beginPath(); c.arc(x, y, q, 0, TAU); c.fill(); c.fillStyle = 'rgba(30,16,4,0.45)'; c.beginPath(); c.arc(x, y, q * 0.42, 0, TAU); c.fill();
        }
        for (const x of [0.3, 0.7]) for (const [w, color, off] of [[15, 'rgba(24,14,2,0.42)', 2], [6.5, '#e8dcb8', 0], [2, 'rgba(110,80,40,0.7)', 1.5]]) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(x * S + off, 0); c.lineTo(x * S + off, S); c.stroke(); }
        for (const x0 of [0, S]) { const g = c.createRadialGradient(x0 + S / 2, S / 2, S * 0.42, x0 + S / 2, S / 2, S * 0.76); g.addColorStop(0, 'rgba(20,10,0,0)'); g.addColorStop(1, 'rgba(20,10,0,0.5)'); c.fillStyle = g; c.fillRect(x0, 0, S, S); } // the worn edges are darker
        for (const x of [S / 2, S * 1.5]) if (id) { // a label of linen with the number on it: the value in snooker
            c.fillStyle = 'rgba(20,10,0,0.4)'; c.beginPath(); c.arc(x + 2, S / 2 + 4, 57, 0, TAU); c.fill(); c.fillStyle = '#f7efd9'; c.beginPath(); c.arc(x, S / 2, 55, 0, TAU); c.fill(); c.strokeStyle = css(dye); c.lineWidth = 6; c.setLineDash([11, 7]); c.beginPath(); c.arc(x, S / 2, 47, 0, TAU); c.stroke(); c.setLineDash([]);
            c.fillStyle = '#2a2016'; c.font = `900 ${number > 9 ? 60 : 74}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(number), x, S / 2 + 5); if (number === 6 || number === 9) c.fillRect(x - 17, S / 2 + 32, 34, 5);
        } else { c.fillStyle = '#d23a2c'; c.beginPath(); c.arc(x, S / 2, 17, 0, TAU); c.fill(); }
    });
}
let shape = null;
/** The cube whose corners are pressed in, one across from face to face; stalks stick out of its edges. */
function pressed() {
    if (shape) return shape;
    const g = new THREE.BoxGeometry(2, 2, 2, 12, 12, 12).toNonIndexed(), P = [], N = [], U = [], p = g.attributes.position, u = g.attributes.uv, w = v => Math.tan(v * Math.PI / 4), n = new THREE.Vector3();
    const put = (x, y, z, a, b) => { const l = (Math.abs(x) ** POWER + Math.abs(y) ** POWER + Math.abs(z) ** POWER) ** (1 / POWER), side = x / l, neck = 1 - 0.022 * Math.exp(-(((Math.abs(side) - 0.4) / 0.07) ** 2)); P.push(x / l, y / l * neck, z / l * neck); n.set(Math.sign(x) * Math.abs(x) ** (POWER - 1), Math.sign(y) * Math.abs(y) ** (POWER - 1), Math.sign(z) * Math.abs(z) ** (POWER - 1)).normalize(); N.push(n.x, n.y, n.z); U.push(a, b); };
    for (let i = 0; i < p.count; i++) { const end = i < p.count / 3; put(w(p.getX(i)), w(p.getY(i)), w(p.getZ(i)), (end ? 0.5 : 0) + u.getX(i) * 0.496 + 0.002, u.getY(i)); }
    const r = stream(5); for (let k = 0; k < 90; k++) { // stalks that got away
        const v = new THREE.Vector3(r(-1, 1), r(-1, 1), r(-1, 1)), m = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)); v.divideScalar(m); if (k % 3) v.setComponent(k % 3, Math.sign(v.getComponent(k % 3)) * 0.94);
        const l = (Math.abs(v.x) ** POWER + Math.abs(v.y) ** POWER + Math.abs(v.z) ** POWER) ** (1 / POWER); v.divideScalar(l); const t = new THREE.Vector3(r(-1, 1), r(-1, 1), r(-1, 1)).cross(v).normalize(), tip = v.clone().multiplyScalar(1 + r(0.04, 0.1)).addScaledVector(t, r(0.1, 0.26)), s = v.clone().cross(t).multiplyScalar(0.02);
        for (const q of [v.clone().add(s), v.clone().sub(s), tip]) { P.push(q.x, q.y, q.z); N.push(v.x, v.y, v.z); U.push(0.25 + r(-0.03, 0.03), r()); }
    }
    shape = new THREE.BufferGeometry(); for (const [name, list, size] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) shape.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    return shape;
}
const looks = new Map(), _q = new THREE.Quaternion(), _axis = new THREE.Vector3(), _up = new THREE.Vector3();
export function pressedBall(kind, id, r) {
    const face = kind === 'snooker' && id > 10 ? 11 : id, key = `${kind}.${face}`; if (!looks.has(key)) looks.set(key, new THREE.MeshStandardMaterial({ map: picture(kind, face), roughness: 0.92, metalness: 0, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(pressed(), looks.get(key)), s = r * FACE, m = mesh.matrixWorld.elements; mesh.scale.setScalar(s); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.noHit = true;
    mesh.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2 * (id % 3 ? 0 : 1), id * 1.3, 0));
    const rows = new THREE.Matrix4();
    /** How high its middle is over what it stands on, turned as it is now. */
    const stand = () => { const e = rows.makeRotationFromQuaternion(mesh.quaternion).elements; return s * (Math.abs(e[1]) ** DUAL + Math.abs(e[5]) ** DUAL + Math.abs(e[9]) ** DUAL) ** (1 / DUAL); };
    return { mesh, id, stand, m,
        roll(wx, wz, dt) {
            const w = Math.hypot(wx, wz); if (w > 0.001) mesh.quaternion.premultiply(_q.setFromAxisAngle(_axis.set(wz / w, 0, -wx / w), w * dt / r));
            if (w > 4) return; // slow: over onto the nearest face
            const e = rows.makeRotationFromQuaternion(mesh.quaternion).elements; let best = 0; for (const k of [1, 2]) if (Math.abs(e[1 + 4 * k]) > Math.abs(e[1 + 4 * best])) best = k;
            _up.set(e[4 * best], e[4 * best + 1], e[4 * best + 2]).multiplyScalar(Math.sign(e[4 * best + 1])); const a = Math.acos(Math.min(1, _up.y)); if (a < 0.002) return;
            _axis.crossVectors(_up, THREE.Object3D.DEFAULT_UP).normalize(); mesh.quaternion.premultiply(_q.setFromAxisAngle(_axis, a * (1 - 0.82 ** (dt * (1 - w / 4)))));
        },
        show(x, z, y = 0) { mesh.position.set(x, F + y + stand(), z); },
    };
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
function many(geo, n, color, opacity) {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false, fog: false, side: THREE.DoubleSide }), n); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.userData.noHit = true;
    const c = new THREE.Color(); for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, HIDE); mesh.setColorAt(i, c.set(color)); }
    return { mesh, put(i, x, z, a, sx, sz, hex) { if (i >= n) return; mesh.setMatrixAt(i, _m.compose(_p.set(x, F + 1.6, z), _q.setFromAxisAngle(Y, a), _s.set(sx, 1, sz))); if (hex !== undefined) { mesh.setColorAt(i, c.set(hex)); mesh.instanceColor.needsUpdate = true; } mesh.instanceMatrix.needsUpdate = true; }, end(k) { for (let i = k; i < n; i++) mesh.setMatrixAt(i, HIDE); mesh.instanceMatrix.needsUpdate = true; } };
}
export function chalk(n, color = 0xffffff, opacity = 0.85) { const o = many(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), n, color, opacity); return { mesh: o.mesh, set: (i, x, z, angle, length, width = 2.6, hex) => o.put(i, x, z, angle, width, length, hex), end: o.end }; }
export function hoops(n, color = 0xffffff, opacity = 0.9) { const o = many(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), n, color, opacity); return { mesh: o.mesh, set: (i, x, z, r, hex) => o.put(i, x, z, 0, r, r, hex), end: o.end }; }

export function stilts() {
    const mesh = new THREE.Group(), leg = bake([part(cyl(2.1, 1.7, 1, 10), 0xaab4bd, { y: -0.5 })]), foot = bake([part(cushion(9, 3, 9, 1.4), 0x24272c, { y: 1.5 }), part(cyl(3, 3.6, 5, 12), 0xe0b356, { y: 4 })]), mat = kitMaterial({ flatShading: false, roughness: 0.4, metalness: 0.35 }), legs = [], feet = [];
    for (const x of [-11, 11]) for (const z of [-13, 13]) { const l = new THREE.Mesh(leg, mat), f = new THREE.Mesh(foot, mat); l.position.set(x, 4, z); f.position.set(x, 0, z); l.castShadow = f.castShadow = l.userData.noHit = f.userData.noHit = true; mesh.add(l, f); legs.push(l); feet.push(f); }
    mesh.visible = false; return { mesh, set(h) { mesh.visible = h > 3; for (const l of legs) l.scale.y = h + 2; for (const f of feet) f.position.y = -h; } };
}

/** A flat box of boards, open above, along x. */
export function crate(w, d = 52) {
    const wood = [0xa67c4c, 0x94693c], out = []; for (const s of [-1, 1]) { out.push(part(cushion(w, 9, 3, 1), wood[0], { y: 10, z: s * d / 2 }), part(cushion(3, 14, d, 1), wood[1], { x: s * w / 2, y: 8 })); } for (let i = 0; i < 4; i++) out.push(part(cushion(w, 2.4, d / 4 - 1.5, 0.8), wood[i % 2], { y: 3, z: (i - 1.5) * d / 4 }));
    const m = new THREE.Mesh(bake(out), kitMaterial({ flatShading: false, roughness: 0.9 })); m.castShadow = m.receiveShadow = true; return m;
}
