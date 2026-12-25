/**
 * Loose stuff (sim/snow.js) as one sees it: one mesh over the whole field, of which only the rows that have changed are drawn anew. Snow on
 * the estate, earth behind the shed; dough or sand would do as well.
 *
 *   heapMesh(field, { base, map, look, color, lift, fixed })   → { mesh, draw(b0, b1) }: rows b0 … b1 of the field have changed
 *     base     how far under the ground its height 0 lies (0: on it)
 *     map      its texture, one tile for every 120 units · look: more for the material
 *     color    (i, y, hollow, out) → out[0 … 2]: the colour of cell i, drawn y high; hollow: −1 on a ridge … 1 in a dip
 *     lift     (y, i) → y: the height cell i is drawn at (the thinnest snow sinks into the ground)
 *     fixed    (x, z) → its height where nothing can lie but something of the same stuff stands (a hill), −1 for nothing
 * Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { scene } from '../../core/scene.js';

export function heapMesh(field, { base = 0, map = null, look = {}, color, lift = y => y, fixed: fixedAt = () => -1 }) {
    const { nx, nz, h, shut, cell } = field, n = nx * nz, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), ix = new Uint32Array((nx - 1) * (nz - 1) * 6), fixed = new Float32Array(n).fill(-1), flat = new Float32Array(n), out = [1, 1, 1]; let k = 0;
    for (let i = 0; i < n; i++) { const x = field.x(i), z = field.z(i); pos[i * 3] = x; pos[i * 3 + 2] = z; uv[i * 2] = x / 120; uv[i * 2 + 1] = z / 120; if (shut[i]) fixed[i] = fixedAt(x, z); }
    for (let b = 0; b < nz - 1; b++) for (let a = 0; a < nx - 1; a++) { const i = b * nx + a; ix.set([i, i + nx, i + 1, i + 1, i + nx, i + nx + 1], k); k += 6; }
    const geo = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3), N = new THREE.BufferAttribute(nor, 3), C = new THREE.BufferAttribute(col, 3); for (const a of [P, N, C]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', P); geo.setAttribute('normal', N); geo.setAttribute('color', C); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(ix, 1));
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, vertexColors: true, metalness: 0, ...look })); mesh.position.y = groundLevel - base; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.noHit = true;
    /** What lies against a wall is drawn up to it, and a little into it. */
    const high = i => { if (fixed[i] >= 0) return fixed[i]; if (!shut[i]) return h[i]; const a = i % nx; let most = 0; for (const j of [a ? i - 1 : -1, a < nx - 1 ? i + 1 : -1, i - nx, i + nx]) if (j >= 0 && j < n && !shut[j] && h[j] > most) most = h[j]; return most; };
    function draw(b0, b1) {
        b0 = Math.max(0, b0 - 3); b1 = Math.min(nz - 1, b1 + 3);
        for (let i = b0 * nx; i < (b1 + 1) * nx; i++) flat[i] = high(i);
        for (let i = b0 * nx; i < (b1 + 1) * nx; i++) { // (a little smoother than it is, so that no edge shows the cells)
            const a = i % nx, y = fixed[i] >= 0 ? flat[i] : flat[i] * 0.5 + 0.125 * (flat[a ? i - 1 : i] + flat[a < nx - 1 ? i + 1 : i] + flat[i >= nx ? i - nx : i] + flat[i < n - nx ? i + nx : i]); pos[i * 3 + 1] = lift(y, i);
        }
        for (let b = b0; b <= b1; b++) for (let a = 0; a < nx; a++) {
            const i = b * nx + a, l = pos[(a ? i - 1 : i) * 3 + 1], r = pos[(a < nx - 1 ? i + 1 : i) * 3 + 1], u = pos[(b ? i - nx : i) * 3 + 1], d = pos[(b < nz - 1 ? i + nx : i) * 3 + 1], y = pos[i * 3 + 1], x = l - r, z = u - d, m = 1 / Math.hypot(x, 2 * cell, z);
            nor[i * 3] = x * m; nor[i * 3 + 1] = 2 * cell * m; nor[i * 3 + 2] = z * m;
            color(i, y, Math.max(-1, Math.min(1, ((l + r + u + d) / 4 - y) / 7)), out); col[i * 3] = out[0]; col[i * 3 + 1] = out[1]; col[i * 3 + 2] = out[2];
        }
        for (const a of [P, N, C]) { a.addUpdateRange(b0 * nx * 3, (b1 - b0 + 1) * nx * 3); a.needsUpdate = true; }
    }
    draw(0, nz - 1); for (const a of [P, N, C]) a.clearUpdateRanges(); scene.add(mesh); return { mesh, draw };
}
