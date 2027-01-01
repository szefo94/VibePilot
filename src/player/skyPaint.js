/**
 * A paint with a sky in it (career/catalog.js, `sky`): whatever the paint's accent colour covers is a window into another dimension
 * (toybox/beyond.js), the rest is plain paint, so that the machine stays easy to read.
 *   skyPaint(mesh, paint)   after the mesh has got the paint's geometry: lay the sky over its accents, or take it off again
 */
import { offSeed } from '../core/offSeed.js';
import { markShared } from '../core/utils.js';
import { skyOver } from '../toybox/beyond.js';

const cut = new WeakMap(); // painted geometry → the triangles in the accent colour, or null
/** An accent in any shade: darker parts of a machine come out darker by as much (player/dress.js). */
function accents(geo, hex) {
    if (cut.has(geo)) return cut.get(geo);
    const c = new THREE.Color(hex), top = Math.max(c.r, c.g, c.b), { position: P, normal: N, color: C } = geo.attributes, index = geo.index, n = index ? index.count : P.count, pos = [], nor = [];
    const is = i => { const r = C.getX(i), g = C.getY(i), b = C.getZ(i), m = Math.max(r, g, b); return m > 0.05 && Math.abs(r / m - c.r / top) < 0.05 && Math.abs(g / m - c.g / top) < 0.05 && Math.abs(b / m - c.b / top) < 0.05; };
    for (let i = 0; i < n; i += 3) {
        const t = [0, 1, 2].map(k => (index ? index.getX(i + k) : i + k));
        if (t.every(is)) for (const q of t) { pos.push(P.getX(q), P.getY(q), P.getZ(q)); nor.push(N.getX(q), N.getY(q), N.getZ(q)); }
    }
    const out = pos.length ? offSeed(() => markShared(new THREE.BufferGeometry())) : null;
    out?.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out?.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    cut.set(geo, out); return out;
}
export function skyPaint(mesh, paint) {
    const old = mesh.children.find(o => o.name === 'sky');
    if (old) { old.removeFromParent(); old.material.dispose(); }
    if (!paint?.sky || !mesh.geometry.attributes.color) return;
    const geometry = accents(mesh.geometry, paint.palette[2]);
    if (geometry) skyOver(mesh, paint.sky, { geometry, flash: true, rim: 0.7 });
}
