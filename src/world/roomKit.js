/**
 * What the indoor and toy-scale places are drawn with (world/bedroom/look.js, toybox/scenery.js): shapes, painted
 * surfaces, soft shadows and glow, all with y measured from the floor (groundLevel).
 *
 *   block, cyl, ball, put, solidPart   parts for core/meshkit.js bake: a chamfered box, a cylinder, a sphere; a part placed
 *                                      from the floor up; a primitive of the collision engine in its `color`
 *   cushion, tube, inside              a rounded, padded box; a bent rod; a placer for the parts of one turned piece
 *   cloth(nu, nv, at, color)           a sheet of fabric in any shape, darker in its folds, with both its faces drawn
 *   noise(x, y)                        smooth repeatable noise, 0 … 1
 *   groundShade(geo)                   darken a baked mesh towards the floor
 *   canvasTexture, surface, sheet      a painted canvas, its material, a flat rectangle wearing it
 *   contactShadows(solids)             one mesh of soft dark patches under what stands on the floor
 *   glows(list)                        one mesh of soft patches of light, added to what is behind them
 *   stream(seed), star, speckle, mix   small helpers of the painters
 * Nothing three.js is built when this module loads.
 */
import { part, profile } from '../core/meshkit.js';
import { groundLevel } from '../config.js';

const F = groundLevel, TAU = Math.PI * 2;
export const mix = (a, b, t) => a + (b - a) * t;
/** A repeatable random stream: the same flowers in the same places on every visit. */
export function stream(seed) { let s = seed >>> 0; return (lo = 0, hi = 1) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return lo + (hi - lo) * s / 4294967296; }; }

// --- Shapes ---
/** A box with chamfered edges, centred: they catch the light and read as painted wood. */
export function block(w, h, d) {
    const b = Math.min(4, Math.min(w, h, d) * 0.18);
    return profile([[-w / 2 + b, -h / 2 + b], [w / 2 - b, -h / 2 + b], [w / 2 - b, h / 2 - b], [-w / 2 + b, h / 2 - b]], d - 2 * b, b);
}
export const cyl = (r0, r1, h, n = 16) => new THREE.CylinderGeometry(r0, r1, h, n);
export const ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
/**
 * A box with round edges of radius r, its top and bottom swollen by `puff` in the middle: upholstery, pillows, moulded
 * plastic. Its normals are the true ones, so it reads as round under a smooth material.
 */
export function cushion(w, h, d, r = 6, puff = 0) {
    const long = Math.max(w, h, d), fine = v => (v < 7 || long < 26 ? 2 : v < 34 || !puff ? 4 : 8), half = [w / 2, h / 2, d / 2], g = new THREE.BoxGeometry(2, 2, 2, fine(w), fine(h), fine(d)), p = g.attributes.position, m = g.attributes.normal, v = [0, 0, 0], c = [0, 0, 0];
    r = Math.min(r, ...half);
    for (let i = 0; i < p.count; i++) {
        for (let k = 0; k < 3; k++) { // half of the vertices are in the round edges, the rest between them
            const t = p.getComponent(i, k), a = Math.abs(t), f = 0.5, flat = half[k] - r;
            v[k] = Math.sign(t) * (a > f ? flat + r * (a - f) / (1 - f) : flat * a / f);
            c[k] = Math.max(-flat, Math.min(flat, v[k]));
        }
        let x = v[0] - c[0], y = v[1] - c[1], z = v[2] - c[2]; const l = Math.hypot(x, y, z) || 1;
        x /= l; y /= l; z /= l;
        const a = v[0] / half[0], b = v[2] / half[2], swell = puff * Math.max(0, 1 - a * a) * Math.max(0, 1 - b * b);
        p.setXYZ(i, c[0] + x * r, c[1] + y * r + Math.sign(y) * swell * Math.min(1, Math.abs(y) * 2), c[2] + z * r);
        if (puff && Math.abs(y) > 0.5) { x += 2 * puff * a / half[0] * (1 - b * b); z += 2 * puff * b / half[2] * (1 - a * a); }
        const q = Math.hypot(x, y, z); m.setXYZ(i, x / q, y / q, z / q);
    }
    return g;
}
/** A round rod of radius r through `points` ([x, y, z] each). */
export const tube = (points, r, n = 14, sides = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(q => new THREE.Vector3(...q))), n, r, sides);
/**
 * A placer for the parts of one piece that stands at (x, y, z) turned by rx, ry, rz ('YXZ'): (geo, color, dx, dy, dz, turn) pushes
 * the part at that offset in the piece's own frame.
 */
export function inside(out, x, y, z, { rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
    const frame = new THREE.Matrix4().compose(new THREE.Vector3(x, F + y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
    return (geo, color, dx = 0, dy = 0, dz = 0, t = {}) => {
        const own = new THREE.Matrix4().compose(new THREE.Vector3(dx, dy, dz), new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, t.order ?? 'XYZ')), new THREE.Vector3(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1));
        geo.applyMatrix4(own.premultiply(frame));
        out.push(part(geo, color));
    };
}
const dot = (i, j) => { const n = Math.imul(i * 374761393 + j * 668265263 | 0, 1274126177); return ((n ^ (n >>> 13)) >>> 0) % 4096 / 4095; };
export function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), e = t => t * t * (3 - 2 * t), u = e(x - i), v = e(y - j);
    return mix(mix(dot(i, j), dot(i + 1, j), u), mix(dot(i, j + 1), dot(i + 1, j + 1), u), v);
}
/**
 * Fabric: a grid of nu × nv cells, at(u, v) → [x, y from the floor, z], color(u, v) → [r, g, b] (linear). A part for `bake`,
 * to be drawn with a double-sided material.
 */
export function cloth(nu, nv, at, color) {
    const pos = [], col = [], index = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, y, z] = at(i / nu, j / nv); pos.push(x, F + y, z); col.push(...color(i / nu, j / nv)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1; index.push(a, c, b, b, c, c + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index);
    g.computeVertexNormals();
    return part(g, null);
}
/** Parts placed with y measured from the floor. */
export const put = (geo, color, x, y, z, t) => part(geo, color, { x, y: F + y, z, ...t });

export function solidPart(s) {
    if (s.k === 'box') { const [a, b] = [s.min, s.max]; return part(block(b[0] - a[0], b[1] - a[1], b[2] - a[2]), s.color, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2 }); }
    if (s.k === 'ybox') return part(block(s.half[0] * 2, s.half[1] * 2, s.half[2] * 2), s.color, { x: s.c[0], y: s.c[1], z: s.c[2], ry: s.yaw });
    if (s.k === 'cyl') return part(cyl(s.r, s.r, s.y1 - s.y0, s.r > 30 ? 24 : 10), s.color, { x: s.cx, y: (s.y0 + s.y1) / 2, z: s.cz });
    return part(ball(s.r, s.r > 60 ? 24 : 16), s.color, { x: s.c[0], y: s.c[1], z: s.c[2] });
}

/** Darken a baked geometry's colours towards the floor. */
export function groundShade(geo, reach = 70, least = 0.62) {
    const p = geo.attributes.position, c = geo.attributes.color;
    for (let i = 0; i < p.count; i++) {
        const k = mix(least, 1, Math.min(1, Math.max(0, (p.getY(i) - F) / reach)));
        c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
    }
    return geo;
}

// --- Painted surfaces ---
export function canvasTexture(w, h, paint, repeat = null) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    paint(canvas.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    return t;
}
export const surface = (map, roughness = 0.9) => new THREE.MeshStandardMaterial({ map, roughness, metalness: 0 });
/** A flat rectangle lying at height y, or standing (`rx: 0`) and turned by `ry`. */
export function sheet(w, h, material, x, y, z, { rx = -Math.PI / 2, ry = 0 } = {}) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.position.set(x, F + y, z); m.rotation.set(rx, ry, 0, 'YXZ');
    m.receiveShadow = true;
    return m;
}
export function speckle(ctx, w, h, rnd, n, colors, r0, r1) {
    for (let i = 0; i < n; i++) { ctx.fillStyle = colors[i % colors.length]; ctx.beginPath(); ctx.arc(rnd(0, w), rnd(0, h), rnd(r0, r1), 0, TAU); ctx.fill(); }
}

/** Soft dark patches under what stands on the floor: one mesh of quads. */
export function contactShadows(solids) {
    const pos = [], uv = [], quad = [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]];
    for (const s of solids) {
        let x, z, w, d, low, yaw = 0;
        if (s.k === 'box') { low = s.min[1]; x = (s.min[0] + s.max[0]) / 2; z = (s.min[2] + s.max[2]) / 2; w = (s.max[0] - s.min[0]) / 2; d = (s.max[2] - s.min[2]) / 2; }
        else if (s.k === 'ybox') { low = s.c[1] - s.half[1]; [x, , z] = s.c; [w, , d] = s.half; yaw = s.yaw; }
        else if (s.k === 'cyl') { low = s.y0; x = s.cx; z = s.cz; w = d = s.r; }
        else { low = s.c[1] - s.r; [x, , z] = s.c; w = d = s.r * 0.8; }
        if (low - F > 60) continue; // too high up to darken the floor
        const grow = 14 + Math.min(w, d) * 0.25, cos = Math.cos(yaw), sin = Math.sin(yaw);
        for (const [a, b] of quad) {
            const u = a * (w + grow), v = b * (d + grow);
            pos.push(x + u * cos + v * sin, F + 0.5, z - u * sin + v * cos); uv.push((a + 1) / 2, (b + 1) / 2);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const map = canvasTexture(64, 64, (ctx, w, h) => {
        const img = ctx.createImageData(w, h), edge = t => { const k = Math.min(1, Math.min(t, 1 - t) / 0.22); return k * k * (3 - 2 * k); };
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) img.data[(j * w + i) * 4 + 3] = 135 * edge((i + 0.5) / w) * edge((j + 0.5) / h);
        ctx.putImageData(img, 0, 0);
    });
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    mesh.renderOrder = -1;
    return mesh;
}

/**
 * Patches of light: { at: [x, y, z], w, h, color, k, rx, ry } — a rectangle w × h facing +z, laid down by rx and turned by
 * ry, brightest in the middle (`k` of the colour) and gone at its edge. They stand in for the light a lamp or an LED strip
 * throws on a wall: no real light is added, so the shader's light count never changes.
 */
export function glows(list) {
    const pos = [], uv = [], col = [], v = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color();
    for (const g of list) {
        e.set(g.rx ?? 0, g.ry ?? 0, 0, 'YXZ'); c.set(g.color).multiplyScalar(g.k ?? 0.5);
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
            v.set(a * g.w / 2, b * g.h / 2, 0).applyEuler(e);
            pos.push(g.at[0] + v.x, F + g.at[1] + v.y, g.at[2] + v.z); uv.push((a + 1) / 2, (b + 1) / 2); col.push(c.r, c.g, c.b);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const map = canvasTexture(64, 64, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        for (let i = 0; i <= 8; i++) { const k = Math.round(255 * (1 - i / 8) ** 2); g.addColorStop(i / 8, `rgb(${k},${k},${k})`); }
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });
    map.colorSpace = THREE.NoColorSpace; // brightness, not a colour: its fall-off is to stay as wide as it is painted
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    mesh.renderOrder = 1;
    return mesh;
}

export function star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, k = i % 2 ? r * 0.42 : r; ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
    ctx.fill();
}
