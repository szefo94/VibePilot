/**
 * Baked parts (core/meshkit.js) that also wear a small repeating picture, so that wood has grain and cloth a weave at the plane's scale.
 *
 *   bakeGrain(parts, size)   bake(parts) with a uv: every face laid flat on the picture, `size` units to one repeat, its v along the part's
 *                            longest side (the grain runs along a plank), each part from a place of its own
 *   woodGrain(), weave()     the pictures: nearly white, to be multiplied by the vertex colours
 *   gores(geo, pick)         a colour per face: pick(x, y, z) → hex, from the face's middle. For striped balls and lampshades
 * Nothing three.js is built when this module loads.
 */
import { bake } from '../../core/meshkit.js';
import { canvasTexture, stream } from '../../world/roomKit.js';

const AXES = [[1, 2], [0, 2], [0, 1]];
export function bakeGrain(parts, size) {
    const uv = [];
    let shift = 0;
    for (const o of parts) {
        const g = o.geo.index ? o.geo.toNonIndexed() : o.geo, p = g.attributes.position;
        if (!g.attributes.normal) g.computeVertexNormals();
        if (g !== o.geo) { o.geo.dispose(); o.geo = g; }
        g.computeBoundingBox();
        const b = g.boundingBox, long = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z], along = long.indexOf(Math.max(...long)), k = [o.t.sx ?? o.t.s ?? 1, o.t.sy ?? o.t.s ?? 1, o.t.sz ?? o.t.s ?? 1];
        shift += 0.377;
        for (let i = 0; i < p.count; i += 3) {
            const a = [0, 1, 2].map(j => [p.getX(i + j) * k[0], p.getY(i + j) * k[1], p.getZ(i + j) * k[2]]), e = [0, 1, 2].map(c => a[1][c] - a[0][c]), f = [0, 1, 2].map(c => a[2][c] - a[0][c]);
            const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]].map(Math.abs), flat = n.indexOf(Math.max(...n)); // the side the triangle faces most
            let [u, v] = AXES[flat]; if (u === along) [u, v] = [v, u];
            for (const q of a) uv.push(q[u] / size + shift, q[v] / size + shift * 1.7);
        }
    }
    const out = bake(parts);
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return out;
}

/** Lines that close on themselves top and bottom, so that the picture repeats. */
export const woodGrain = () => canvasTexture(512, 512, (c, w, h) => {
    const r = stream(77); c.fillStyle = '#f2ece4'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${i % 2 ? '150,110,70' : '255,250,240'},${r(0.03, 0.12)})`; c.fillRect(r(0, w), 0, r(8, 50), h); }
    for (let i = 0; i < 150; i++) {
        const x = r(0, w), a = r(1, 7), f = i % 3 + 1, ph = r(0, 6.28); c.strokeStyle = `rgba(110,72,38,${r(0.06, 0.28)})`; c.lineWidth = r(0.6, 2.2); c.beginPath();
        for (let y = 0; y <= h; y += 16) c.lineTo(x + Math.sin(y / h * 6.2832 * f + ph) * a, y); c.stroke();
    }
    for (const [x, y] of [[120, 150], [390, 380]]) for (let k = 9; k > 0; k--) { c.strokeStyle = `rgba(96,58,28,${0.42 - k * 0.035})`; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, k * 2.4, k * 5.4, 0.05, 0, 6.2832); c.stroke(); }
}, [1, 1]);
export const weave = () => canvasTexture(256, 256, (c, w, h) => {
    const r = stream(78); c.fillStyle = '#eeebe6'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { const up = (x + y) / 8 % 2; c.fillStyle = `rgba(${up ? '255,255,255' : '70,60,60'},${r(0.05, 0.16)})`; c.fillRect(x + 1, y + 1, up ? 7 : 6, up ? 6 : 7); }
    for (let i = 0; i < 500; i++) { c.strokeStyle = `rgba(${i % 2 ? '255,255,255' : '60,50,50'},0.16)`; c.beginPath(); const x = r(0, w), y = r(0, h); c.moveTo(x, y); c.lineTo(x + r(-9, 9), y + r(-9, 9)); c.stroke(); }
}, [1, 1]);
export function gores(geo, pick) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) { c.set(pick((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3)); for (let j = 0; j < 3; j++) c.toArray(col, (i + j) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
}
