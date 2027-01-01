/**
 * What the new looks of the Toybox rooms have in common (workshopLook.js, classroomLook.js): lists of parts by what they are made of, and the few
 * meshes they become.
 *
 *   lists()                      { wood, matt, paint, metal, glass, lamp, flat }: empty lists for parts and flat pictures
 *   piece(L, x, y, z, turn)      the placers of one turned piece in every material: w, m, p, s (metal), g, l, c (`cloth`, a list a room may add) and `stick` for pictures
 *   halves(parts, material, size, shadow)   a list as two meshes, the west and the east half of the room, so that the half behind the plane is not drawn
 *   tex(w, h, paint, repeat)     a painted texture whose size follows the graphics level
 *   stuck(list, x, y, z, turn)   a placer for flat pictures on one turned piece: (name, w, h, dx, dy, dz, turn). A picture faces +z before it is turned
 *   pictures(list, pics)         one mesh of all of them out of one sheet, which packs itself
 *   raw(hex)                     a colour as it is named: core/scene.js writes linear colours out unchanged, so the textures are NoColorSpace too
 * Every y is measured from the floor. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { quality } from '../../core/quality.js';
import { canvasTexture, groundShade, inside } from '../../world/roomKit.js';
import { bakeGrain } from './grainKit.js';

const SCALE = { high: 1, medium: 0.72 };
export const raw = hex => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
export const lists = () => ({ wood: [], matt: [], paint: [], metal: [], glass: [], lamp: [], flat: [] });
export const piece = (L, x, y, z, turn) => ({ w: inside(L.wood, x, y, z, turn), m: inside(L.matt, x, y, z, turn), p: inside(L.paint, x, y, z, turn), s: inside(L.metal, x, y, z, turn), g: inside(L.glass, x, y, z, turn), l: inside(L.lamp, x, y, z, turn), c: L.cloth && inside(L.cloth, x, y, z, turn), stick: stuck(L.flat, x, y, z, turn) });
export const tex = (w, h, paint, repeat) => { const k = SCALE[quality().name] ?? 0.5, t = canvasTexture(Math.round(w * k), Math.round(h * k), c => { c.scale(k, k); paint(c, w, h); }, repeat); t.colorSpace = THREE.NoColorSpace; return t; };

/** The colours as they are named (the renderer writes linear colours out unchanged), and numbers kept as small as they can be: a third less memory. */
export function slim(g) {
    const n = g.attributes.normal.array, c = g.attributes.color.array, count = g.attributes.position.count, nor = new Int8Array(count * 4), col = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) { for (let k = 0; k < 3; k++) { nor[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, n[i * 3 + k] || 0)) * 127); col[i * 4 + k] = Math.round(Math.max(0, Math.min(1, c[i * 3 + k])) * 255); } if (!nor[i * 4] && !nor[i * 4 + 1] && !nor[i * 4 + 2]) nor[i * 4 + 1] = 127; col[i * 4 + 3] = 255; }
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.userData = {}; return g;
}
export const plainly = parts => { for (const o of parts) if (typeof o.color === 'number') o.color = raw(o.color); return parts; };
/** One mesh for each half of the room. */
export function halves(parts, material, size, shadow = true) {
    const half = [[], []], box = new THREE.Box3(), c = new THREE.Vector3();
    for (const o of plainly(parts)) { box.setFromBufferAttribute(o.geo.attributes.position).getCenter(c); half[c.x + (o.t.x ?? 0) < 0 ? 0 : 1].push(o); }
    return half.filter(q => q.length).map(q => { const g = groundShade(bakeGrain(q, size), 60, 0.66); if (!material.map) g.deleteAttribute('uv'); const m = new THREE.Mesh(slim(g), material); m.receiveShadow = true; m.castShadow = shadow; return m; });
}

// --- Flat pictures ---
const sheets = new Map();
/** Rows of pictures, the tallest first. */
function layout(pics) {
    if (sheets.has(pics)) return sheets.get(pics);
    const W = 1024, at = {}; let x = 0, y = 0, row = 0;
    for (const [name, [w, h]] of Object.entries(pics).sort((a, b) => b[1][1] - a[1][1])) { if (x + w + 4 > W) { x = 0; y += row + 4; row = 0; } at[name] = [x + 2, y + 2, w, h]; x += w + 4; row = Math.max(row, h); }
    const sheet = { at, W, H: Math.ceil((y + row + 4) / 64) * 64 };
    sheets.set(pics, sheet); return sheet;
}
export function stuck(list, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) {
    const one = new THREE.Vector3(1, 1, 1), frame = new THREE.Matrix4().compose(new THREE.Vector3(x, groundLevel + y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), one);
    return (name, w, h, dx = 0, dy = 0, dz = 0, t = {}) => list.push({ name, w, h, bend: t.bend ?? 0, m: new THREE.Matrix4().compose(new THREE.Vector3(dx, dy, dz), new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, 'YXZ')), one).premultiply(frame) });
}
/** `pics`: { name: [w, h, paint(ctx, w, h)] }. `bend`: the radius of the tin a label is wrapped round, its axis upright behind the picture. */
export function pictures(list, pics) {
    const { at, W, H } = layout(pics), map = tex(W, H, c => { for (const [name, [w, h, paint]] of Object.entries(pics)) { const [x, y] = at[name]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); paint(c, w, h); c.restore(); } });
    const pos = [], nor = [], uv = [], v = new THREE.Vector3(), n = new THREE.Vector3();
    for (const { name, w, h, m, bend } of list) {
        const [sx, sy, sw, sh] = at[name], cols = bend ? 8 : 1;
        const corner = (a, b) => { const q = bend ? (a - 0.5) * w / bend : 0; v.set(bend ? Math.sin(q) * bend : (a - 0.5) * w, (b - 0.5) * h, bend ? (Math.cos(q) - 1) * bend : 0).applyMatrix4(m); n.set(Math.sin(q), 0, Math.cos(q)).transformDirection(m); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push((sx + 0.5 + a * (sw - 1)) / W, 1 - (sy + 0.5 + (1 - b) * (sh - 1)) / H); };
        for (let i = 0; i < cols; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) corner((i + a) / cols, b);
    }
    const geo = new THREE.BufferGeometry(); for (const [k, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(data, size));
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); mesh.receiveShadow = true;
    return mesh;
}
