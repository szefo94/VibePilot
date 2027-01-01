/**
 * The look kit: detailed models for everything that is not the player's own jet (entities/fighterModel.js).
 *
 * A LOOK is one geometry baked from parts — smooth skins (core/loft.js), chamfered plates, wheels, decals — and drawn
 * with one material shared by the whole game, so detail costs no extra draw calls. It is only ever what a unit LOOKS
 * like: what it collides with stays the plain model of entities/models.js, bossModels.js … (the "hull").
 *
 *   P(geo, color, finish)      a part. `color` is a hex or a function (centre, normal, k) → hex per face, or per corner when wrapped in smooth()
 *   look(parts, { tile })      bake parts into one geometry; `tile` is how many model units one repeat of the surface detail covers.
 *                              With `sheet: [u, v]` it has a uv as well, for a material with a `map`: a part whose geometry says userData.pic
 *                              keeps its own, the others get that one spot, which should be white (toybox/wareKit.js)
 *   lookMaterial()             the material: vertex colours, surface detail (rivets, scales, rock …), camouflage, sky reflection
 *   lazyLook(fn, opts)         a look built the first time it is asked for, off the seeded stream
 *   mark(name, w, h)           a decal quad (star, number, skull …) facing +Z; markOn(name, fn) one that follows a surface
 *
 * Finishes are [shine, roughness, glow, detail layer, detail strength, camouflage]. Coordinates: +Z forward, +Y up.
 */
import { offSeed } from './offSeed.js';
import { quality } from './quality.js';
import { markShared } from './utils.js';

// --- Surface detail layers: one-channel pictures, 50 % grey where they change nothing ----------------------------------------
const L = { PANEL: 0, PLATE: 1, SCALE: 2, HIDE: 3, ROCK: 4, CLOTH: 5, RIB: 6, FEATHER: 7, BRICK: 8, MARKS: 9, BLOTCH: 10, SPLINTER: 11, DAZZLE: 12 };
const LAYERS = 13;

export const PAINT = [0.24, 0.55, 0, L.PANEL, 1, 0], MATT = [0.03, 0.92, 0, L.PLATE, 0.5, 0], ARMOUR = [0.08, 0.8, 0, L.PLATE, 1, 0], METAL = [0.5, 0.35, 0, L.PLATE, 0.6, 0];
export const CHROME = [0.8, 0.2, 0, L.PLATE, 0, 0], GLASS = [0.9, 0.08, 0, L.PLATE, 0, 0], RUBBER = [0.02, 0.95, 0, L.CLOTH, 0.7, 0], CLOTH = [0.02, 0.98, 0, L.CLOTH, 1, 0];
export const LAMP = [0, 0.6, 0.9, L.PLATE, 0, 0], GLOW = [0, 0.8, 0.35, L.PLATE, 0, 0], PLAIN = [0.05, 0.85, 0, L.PLATE, 0, 0];
export const SCALES = [0.2, 0.5, 0, L.SCALE, 1, 0], HIDE = [0.14, 0.6, 0, L.HIDE, 1, 0], SLIME = [0.5, 0.25, 0, L.HIDE, 0.8, 0], CHITIN = [0.6, 0.22, 0, L.HIDE, 0.5, 0], BONE = [0.15, 0.5, 0, L.HIDE, 0.5, 0];
export const PLASTIC = [0.4, 0.3, 0, L.PLATE, 0, 0], WOOD = [0.16, 0.55, 0, L.HIDE, 0.35, 0], TIN = [0.35, 0.35, 0, L.PLATE, 0.35, 0];
export const ROCK = [0.02, 0.98, 0, L.ROCK, 1, 0], CONCRETE = [0.02, 0.95, 0, L.ROCK, 0.45, 0], CORRUGATED = [0.12, 0.7, 0, L.RIB, 1, 0], FEATHERS = [0.12, 0.6, 0, L.FEATHER, 1, 0], BRICKS = [0.02, 0.95, 0, L.BRICK, 1, 0];
const MARKING = [0.1, 0.7, 0, L.MARKS, 1, 0];
/** A finish with camouflage over it: 'blotch' | 'splinter' | 'dazzle'. */
export const camo = (finish, kind) => [...finish.slice(0, 5), { blotch: 1, splinter: 2, dazzle: 3 }[kind]];
/** The same finish, glowing by `g` (0…1). */
export const glowing = (finish, g) => finish.map((v, i) => (i === 2 ? g : v));

// --- Parts -----------------------------------------------------------------------------------------------------------------
export const P = (geo, color, finish = PAINT) => ({ geo, color, finish });
/** Turn a geometry's faces round (after mirroring it, or to see it from inside). */
export function turnOut(g) {
    if (g.index) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } }
    else for (const a of Object.values(g.attributes)) for (let k = 0; k < a.count; k += 3) for (let c = 0; c < a.itemSize; c++) { const x = a.array, p = k * a.itemSize + c, t = x[p]; x[p] = x[p + a.itemSize]; x[p + a.itemSize] = t; }
    return g;
}
/** To the other side (x → −x), faces turned back the right way round. */
export function mirror(g) {
    g.scale(-1, 1, 1); // BufferGeometry.scale turns the normals as directions of a scaled surface: right for a mirror too
    return turnOut(g);
}
export const side = (s, g) => (s < 0 ? mirror(g) : g);
export const at = (g, x, y, z) => g.translate(x, y, z);
/** A cylinder along Z: radius r0 at the front, r1 at the back. */
export const tubeZ = (r0, r1, len, seg = 14, open = false) => new THREE.CylinderGeometry(r0, r1, len, seg, 1, open).rotateX(Math.PI / 2);
/** … along X, and along Y. */
export const tubeX = (r0, r1, len, seg = 14) => new THREE.CylinderGeometry(r0, r1, len, seg).rotateZ(-Math.PI / 2);
export const tubeY = (r0, r1, len, seg = 14, open = false) => new THREE.CylinderGeometry(r0, r1, len, seg, 1, open);
export const boxAt = (w, h, d, x, y, z) => at(new THREE.BoxGeometry(w, h, d), x, y, z);
export const ball = (r, sx = 1, sy = 1, sz = 1, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b).scale(sx, sy, sz);
/** A profile [[z, y]…] (anticlockwise with z to the right) `width` wide across X, its edges chamfered by `bevel`. */
export function slabX(points, width, bevel = 0) {
    const g = extrude(points, width, bevel).rotateY(-Math.PI / 2); // shape x → z, depth → −x
    return g;
}
/** A plan [[x, z]…] `height` tall, chamfered. */
export const slabY = (points, height, bevel = 0) => extrude(points.map(([x, z]) => [x, -z]), height, bevel).rotateX(-Math.PI / 2);
/** An outline [[x, y]…] `depth` deep along Z, chamfered. */
export const slabZ = (points, depth, bevel = 0) => extrude(points, depth, bevel);
function extrude(points, depth, bevel) {
    const b = Math.min(bevel, depth / 2 - 1e-4);
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(p => new THREE.Vector2(...p))), { depth: depth - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 1, steps: 1 });
    return g.translate(0, 0, -(depth - 2 * b) / 2);
}
/** A box with chamfered edges, centred on x, y, z. */
export function brick(w, h, d, x = 0, y = 0, z = 0, bevel = Math.min(w, h, d) * 0.18) {
    return at(slabZ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], d, bevel), x, y, z);
}
/** A round bar from a to b, radius r0 → r1. */
export function bar(a, b, r0, r1 = r0, seg = 8) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), len = d.length();
    return new THREE.CylinderGeometry(r1, r0, len, seg).translate(0, len / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a);
}
/** A pipe (hose, horn, tentacle) through points; `r` a number or a function of 0…1 along it. */
export function pipe(points, r, seg = 10, steps = points.length * 4, closedEnds = true) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), frames = path.computeFrenetFrames(steps), radius = typeof r === 'function' ? r : () => r;
    const pos = [], index = [], v = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) {
        const c = path.getPointAt(i / steps), q = Math.max(radius(i / steps), 1e-4);
        for (let k = 0; k < seg; k++) { const a = (k / seg) * Math.PI * 2; v.copy(c).addScaledVector(frames.normals[i], Math.cos(a) * q).addScaledVector(frames.binormals[i], Math.sin(a) * q); pos.push(v.x, v.y, v.z); }
    }
    for (let i = 0; i < steps; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg; index.push(a, b, a + seg, b, b + seg, a + seg); }
    if (closedEnds) for (const [i, flip] of [[0, true], [steps, false]]) {
        const c = pos.length / 3, p = path.getPointAt(i / steps); pos.push(p.x, p.y, p.z);
        for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg; if (flip) index.push(c, b, a); else index.push(c, a, b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals();
    g.userData.around = seg;
    return g;
}
/** A shape turned about Y from [[radius, y]…], bottom to top. */
export function turned(points, seg = 20) {
    const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg);
    g.userData.around = points.length - 1; // its faces come in quads, bottom to top
    return g;
}
/** A thin sheet (wing skin, frill, sail) seen from both sides: fn(u, v) → [x, y, z]. */
export function sheet(fn, nu, nv) {
    const g = grid(fn, nu, nv), back = turnOut(g.clone());
    back.attributes.normal.array.forEach((v, i, a) => { a[i] = -v; });
    return [g, back];
}
function grid(fn, nu, nv) {
    const pos = [], uv = [], index = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...fn(i / nu, j / nv)); uv.push(i / nu, j / nv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1; index.push(a, b, c, b, c + 1, c); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
    return g;
}
/** n parts round the Y axis (or 'z'): fn(angle, i) → a geometry already in place at angle 0 is turned by it. */
export const around = (n, fn, axis = 'Y', from = 0) => Array.from({ length: n }, (_, i) => { const a = from + (i / n) * Math.PI * 2; return fn(a, i)[`rotate${axis}`](a); });

// Decals: cells of the MARKS layer. The base colour shows where the cell is grey; the marks themselves are black or white.
const CELLS = ['star', 'skull', 'seven', 'thirteen', 'fortyseven', 'roundel', 'teeth', 'eye', 'bolt', 'helipad', 'hazard', 'grille', 'windows', 'tread', 'face', 'ninetynine'];
/** A decal, w × h, facing +Z at the origin; its part's colour is what shows round the marks. */
export function mark(name, w, h) { const g = new THREE.PlaneGeometry(w, h); g.userData.cell = CELLS.indexOf(name); return g; }
/** A decal laid over a surface: fn(u, v) → [x, y, z], u to the right, v up as you look at it. */
export function markOn(name, fn, nu = 8, nv = 4) { const g = grid(fn, nu, nv); g.userData.cell = CELLS.indexOf(name); return g; }
export const Pm = (geo, color, finish = MARKING) => ({ geo, color, finish: [...finish.slice(0, 3), L.MARKS, 1, 0] });

/** Marks a colour function whose colours run into each other (asked per corner, not per face). */
export const smooth = fn => Object.assign(fn, { smooth: true });

// --- Baking ------------------------------------------------------------------------------------------------------------------
const _c = new THREE.Color();
/** Parts (nested lists are fine) → one geometry. `dirt: [y0, y1, color]` muddies the parts near the ground: full at y0, none at y1. */
export function look(parts, { tile = 2, dirt = null, sheet = null } = {}) {
    const list = parts.flat(Infinity), geos = list.map(({ geo }) => { const g = geo.index ? geo.toNonIndexed() : geo; if (!g.attributes.normal) g.computeVertexNormals(); g.userData = geo.userData; if (g !== geo) geo.dispose(); return g; });
    const count = geos.reduce((n, g) => n + g.attributes.position.count, 0);
    const pos = new Float32Array(count * 3), nor = new Int16Array(count * 4), rgb = new Uint8Array(count * 4), fin = new Uint8Array(count * 4), det = new Int16Array(count * 4), map = sheet && new Float32Array(count * 2);
    const mud = dirt && new THREE.Color(dirt[2]);
    let o = 0;
    list.forEach(({ color, finish }, gi) => {
        const g = geos[gi], p = g.attributes.position.array, q = g.attributes.normal.array, uv = g.attributes.uv?.array, n = g.attributes.position.count;
        const { around, cell, pic } = g.userData, [shine, rough, glow, layer, strength, pattern] = finish;
        const paint = typeof color === 'function' ? color : null, blend = paint?.smooth;
        let painted = -1;
        if (!paint) _c.set(color);
        for (let v = 0; v < n; v += 3) {
            const i = v * 3;
            const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
            let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
            const len = Math.hypot(nx, ny, nz);
            if (len < 1e-9) continue; // a sliver at a tip
            nx /= len; ny /= len; nz /= len;
            const quad = around ? Math.floor(v / 6) : -1;
            if (paint && !blend && (quad < 0 || quad !== painted)) { // a skin is coloured by the quad, so no colour edge runs in teeth
                const from = around ? quad * 18 : i, corners = around ? 6 : 3;
                const m = [0, 1, 2].map(k => { let sum = 0; for (let e = 0; e < corners; e++) sum += p[from + e * 3 + k]; return sum / corners; });
                _c.set(paint(m, [nx, ny, nz], around ? quad % around : -1));
                painted = quad;
            }
            const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
            for (let k = 0; k < 3; k++, o++) {
                const s = i + k * 3, x = p[s], y = p[s + 1], z = p[s + 2];
                pos[o * 3] = x; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z;
                for (let e = 0; e < 3; e++) nor[o * 4 + e] = Math.round(Math.max(-1, Math.min(1, q[s + e])) * 32767);
                if (blend) _c.set(paint([x, y, z], [q[s], q[s + 1], q[s + 2]], -1));
                let { r, g: gr, b } = _c;
                if (mud) { const f = Math.min(1, Math.max(0, (dirt[1] - y) / (dirt[1] - dirt[0]))) * 0.75 * (1 - glow); r += (mud.r - r) * f; gr += (mud.g - gr) * f; b += (mud.b - b) * f; }
                rgb[o * 4] = r * 255; rgb[o * 4 + 1] = gr * 255; rgb[o * 4 + 2] = b * 255; rgb[o * 4 + 3] = 255;
                fin[o * 4] = shine * 255; fin[o * 4 + 1] = rough * 255; fin[o * 4 + 2] = glow * 255; fin[o * 4 + 3] = pattern;
                if (map) { map[o * 2] = pic ? uv[(v + k) * 2] : sheet[0]; map[o * 2 + 1] = pic ? uv[(v + k) * 2 + 1] : sheet[1]; }
                let tu, tv;
                if (cell >= 0) { const a = uv[(v + k) * 2], c = uv[(v + k) * 2 + 1]; tu = ((cell % 4) + 0.02 + a * 0.96) / 4; tv = (Math.floor(cell / 4) + 0.98 - c * 0.96) / 4; }
                else if (ax >= ay && ax >= az) { tu = z / tile; tv = y / tile; } else if (ay >= az) { tu = x / tile; tv = z / tile; } else { tu = x / tile; tv = y / tile; }
                det[o * 4] = Math.round(tu * 1024); det[o * 4 + 1] = Math.round(tv * 1024); det[o * 4 + 2] = layer; det[o * 4 + 3] = Math.round(strength * 100);
            }
        }
        g.dispose();
    });
    const out = new THREE.BufferGeometry(), cut = (a, n) => (o === count ? a : a.slice(0, o * n));
    out.setAttribute('position', new THREE.BufferAttribute(cut(pos, 3), 3));
    out.setAttribute('normal', new THREE.BufferAttribute(cut(nor, 4), 4, true));
    out.setAttribute('color', new THREE.BufferAttribute(cut(rgb, 4), 4, true));
    out.setAttribute('finish', new THREE.BufferAttribute(cut(fin, 4), 4, true));
    out.setAttribute('detail', new THREE.BufferAttribute(cut(det, 4), 4, false));
    if (map) out.setAttribute('uv', new THREE.BufferAttribute(cut(map, 2), 2));
    out.computeBoundingBox(); out.computeBoundingSphere();
    return out;
}
/** Looks standing at matrices → one geometry in the space the matrices lead to. */
export function placeLooks(placed) {
    const total = placed.reduce((n, { geometry }) => n + geometry.attributes.position.count, 0), out = new THREE.BufferGeometry(), normalMatrix = new THREE.Matrix3();
    for (const [name, { itemSize, normalized, array }] of Object.entries(placed[0].geometry.attributes)) {
        const all = new array.constructor(total * itemSize);
        let from = 0;
        for (const { geometry, matrix } of placed) {
            const a = geometry.attributes[name], view = all.subarray(from, from += a.array.length);
            view.set(a.array);
            const part = new THREE.BufferAttribute(view, itemSize, normalized);
            if (name === 'position') part.applyMatrix4(matrix); else if (name === 'normal') part.applyNormalMatrix(normalMatrix.getNormalMatrix(matrix));
        }
        out.setAttribute(name, new THREE.BufferAttribute(all, itemSize, normalized));
    }
    return out;
}
/** A look built when it is first needed, and kept. */
export function lazyLook(fn, opts) { let g = null; return () => (g ??= offSeed(() => markShared(look(fn(), opts)))); }

/** Several looks made together: fn() → { name: parts }; the result has a geometry under every name. */
export function lazyLooks(fn, opts) { let all = null; return () => (all ??= offSeed(() => Object.fromEntries(Object.entries(fn()).map(([name, parts]) => [name, markShared(look(parts, opts))])))); }

// --- The detail pictures --------------------------------------------------------------------------------------------------------
function detailPictures(size) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(size * size * LAYERS), S = 256;
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const dark = a => `rgba(0,0,0,${a})`, light = a => `rgba(255,255,255,${a})`;
    /** Draw something at x, y so that it wraps round the edges of the tile. */
    const wrap = (x, y, r, fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -r && x + dx < S + r && y + dy > -r && y + dy < S + r) { ctx.save(); ctx.translate(x + dx, y + dy); fn(); ctx.restore(); } };
    const patches = (n, r0, r1, a) => { for (let i = 0; i < n; i++) { const r = r0 + rnd() * (r1 - r0), c = rnd() < 0.55 ? dark : light; wrap(rnd() * S, rnd() * S, r, () => { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, c(a)); g.addColorStop(1, c(0)); ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); }); } };
    const grain = (n, a, s = 1.4) => { for (let i = 0; i < n; i++) { ctx.fillStyle = rnd() < 0.5 ? dark(a) : light(a); ctx.fillRect(rnd() * S, rnd() * S, s, s); } };
    const groove = (x0, y0, x1, y1, w = 1.6, a = 0.45) => { ctx.lineWidth = w; ctx.strokeStyle = light(a * 0.5); ctx.beginPath(); ctx.moveTo(x0 + 1.3, y0 + 1.3); ctx.lineTo(x1 + 1.3, y1 + 1.3); ctx.stroke(); ctx.strokeStyle = dark(a); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
    const dots = (x0, y0, x1, y1, step, r, a) => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / step); for (let i = 0; i < n; i++) { const x = x0 + ((x1 - x0) * (i + 0.5)) / n, y = y0 + ((y1 - y0) * (i + 0.5)) / n; ctx.fillStyle = dark(a); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = light(a * 0.8); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.5, 0, 7); ctx.fill(); } };
    const blobs = (n, r0, r1, style) => { for (let i = 0; i < n; i++) { const r = r0 + rnd() * (r1 - r0), k = 7, wob = Array.from({ length: k }, () => 0.6 + rnd() * 0.7), t = rnd() * 7; wrap(rnd() * S, rnd() * S, r * 1.5, () => { ctx.fillStyle = style; ctx.beginPath(); for (let j = 0; j <= k; j++) { const a = t + (j / k) * Math.PI * 2, b = a - Math.PI / k, q = r * wob[j % k]; if (!j) ctx.moveTo(q * Math.cos(a), q * Math.sin(a)); else ctx.quadraticCurveTo(r * 1.15 * Math.cos(b), r * 1.15 * Math.sin(b), q * Math.cos(a), q * Math.sin(a)); } ctx.fill(); }); } };

    const draw = {
        [L.PANEL]() { // aircraft skin: panels, rivets, a hatch, faint stains
            patches(70, 15, 60, 0.07);
            for (const [y, xs] of [[0, [40, 170]], [88, [110, 220]], [170, [20, 150]]]) { groove(-4, y + 1, S + 4, y + 1); dots(0, y + 6, S, y + 6, 8, 1, 0.3); for (const x of xs) { const h = y === 170 ? 86 : 88; groove(x, y, x, y + h); dots(x + 5, y, x + 5, y + h, 8, 1, 0.3); } }
            ctx.strokeStyle = dark(0.4); ctx.lineWidth = 1.4; ctx.strokeRect(52, 26, 38, 26); ctx.strokeRect(168, 112, 26, 34); ctx.beginPath(); ctx.arc(70, 210, 11, 0, 7); ctx.stroke();
        },
        [L.PLATE]() { // rolled armour: weld seams, bolts, chips, rain streaks
            patches(90, 10, 50, 0.09); grain(2600, 0.07);
            groove(-4, 2, S + 4, 2, 2.4, 0.4); groove(3, 0, 3, S, 2.4, 0.4); dots(0, 13, S, 13, 32, 3, 0.35); dots(14, 0, 14, S, 32, 3, 0.35);
            for (let i = 0; i < 26; i++) { const x = rnd() * S, y = rnd() * S, h = 20 + rnd() * 50, g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, dark(0.16)); g.addColorStop(1, dark(0)); ctx.fillStyle = g; ctx.fillRect(x, y, 1.5 + rnd() * 3, h); }
            for (let i = 0; i < 40; i++) { ctx.fillStyle = light(0.28); ctx.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 5, 1 + rnd() * 2); }
        },
        [L.SCALE]() { // overlapping reptile scales, 8 × 10 to a tile
            const w = S / 8, h = S / 10;
            for (let r = 11; r >= -1; r--) for (let c = -1; c <= 8; c++) {
                const x = (c + (((r % 2) + 2) % 2 ? 0.5 : 0)) * w + w / 2, y = r * h, g = ctx.createLinearGradient(0, y - h * 0.2, 0, y + h * 1.25);
                const v = ((c + 8) % 8) * 13 + ((r + 10) % 10) * 7, tone = ((v * 31) % 17) - 8;
                g.addColorStop(0, `rgb(${70 + tone},${70 + tone},${70 + tone})`); g.addColorStop(0.75, `rgb(${148 + tone},${148 + tone},${148 + tone})`); g.addColorStop(1, `rgb(${178 + tone},${178 + tone},${178 + tone})`);
                ctx.fillStyle = g; ctx.strokeStyle = dark(0.55); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x - w / 2, y - h * 0.3); ctx.quadraticCurveTo(x - w / 2, y + h * 0.75, x, y + h * 1.25); ctx.quadraticCurveTo(x + w / 2, y + h * 0.75, x + w / 2, y - h * 0.3); ctx.fill(); ctx.stroke();
            }
        },
        [L.HIDE]() { // wet hide: folds and mottling
            patches(160, 6, 40, 0.13);
            for (let i = 0; i < 60; i++) { const x = rnd() * S, y = rnd() * S, l = 14 + rnd() * 44, b = (rnd() - 0.5) * 16; wrap(x, y, 70, () => { for (const [d, s] of [[1.6, light(0.12)], [0, dark(0.2)]]) { ctx.strokeStyle = s; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(-l / 2, d); ctx.quadraticCurveTo(0, b + d, l / 2, d + b * 0.3); ctx.stroke(); } }); }
            for (let i = 0; i < 90; i++) wrap(rnd() * S, rnd() * S, 8, () => { ctx.fillStyle = light(0.11); ctx.beginPath(); ctx.arc(0, 0, 1 + rnd() * 3, 0, 7); ctx.fill(); });
        },
        [L.ROCK]() { // broken stone: facets and cracks
            patches(130, 8, 46, 0.16); grain(5200, 0.12, 1.6);
            for (let i = 0; i < 16; i++) { let x = 0, y = 0, a = rnd() * 7; const pts = [[0, 0]]; for (let k = 0; k < 6; k++) { a += (rnd() - 0.5) * 1.5; x += Math.cos(a) * 14; y += Math.sin(a) * 14; pts.push([x, y]); } wrap(rnd() * S, rnd() * S, 90, () => { for (const [d, s, w] of [[1.8, light(0.2), 1.4], [0, dark(0.5), 1.8]]) { ctx.strokeStyle = s; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([px, py], j) => ctx[j ? 'lineTo' : 'moveTo'](px + d, py + d)); ctx.stroke(); } }); }
        },
        [L.CLOTH]() { // canvas: weave and soft folds
            patches(60, 20, 60, 0.12);
            for (let i = 0; i < S; i += 4) { ctx.fillStyle = dark(0.09); ctx.fillRect(i, 0, 1.6, S); ctx.fillRect(0, i, S, 1.6); ctx.fillStyle = light(0.06); ctx.fillRect(i + 2, 0, 1.4, S); }
            for (let i = 0; i < 9; i++) { const x = rnd() * S, g = ctx.createLinearGradient(x, 0, x + 26, 0); g.addColorStop(0, dark(0)); g.addColorStop(0.45, dark(0.16)); g.addColorStop(0.6, light(0.12)); g.addColorStop(1, light(0)); ctx.fillStyle = g; ctx.fillRect(x, 0, 26, S); }
        },
        [L.RIB]() { // corrugated sheet, ribs up and down, sheets joined and streaked with rust
            for (let i = 0; i < 16; i++) { const g = ctx.createLinearGradient(i * 16, 0, i * 16 + 16, 0); g.addColorStop(0, dark(0.34)); g.addColorStop(0.35, light(0.14)); g.addColorStop(0.65, light(0.05)); g.addColorStop(1, dark(0.3)); ctx.fillStyle = g; ctx.fillRect(i * 16, 0, 16, S); }
            groove(-4, 128, S + 4, 128, 2.4, 0.4); dots(0, 136, S, 136, 16, 1.6, 0.4); patches(50, 10, 40, 0.1);
            for (let i = 0; i < 18; i++) { const x = rnd() * S, y = rnd() * S * 0.6, h = 50 + rnd() * 60, g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, dark(0.22)); g.addColorStop(1, dark(0)); ctx.fillStyle = g; ctx.fillRect(x, y, 3 + rnd() * 5, h); }
        },
        [L.FEATHER]() { // long overlapping vanes
            const w = S / 8, h = S / 4;
            for (let r = 5; r >= -1; r--) for (let c = -1; c <= 8; c++) {
                const x = (c + (((r % 2) + 2) % 2 ? 0.5 : 0)) * w + w / 2, y = r * h, g = ctx.createLinearGradient(0, y, 0, y + h * 1.35);
                g.addColorStop(0, 'rgb(84,84,84)'); g.addColorStop(0.7, 'rgb(140,140,140)'); g.addColorStop(1, 'rgb(186,186,186)');
                ctx.fillStyle = g; ctx.strokeStyle = dark(0.42); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - w / 2, y - h * 0.2); ctx.quadraticCurveTo(x - w / 2, y + h * 1.1, x, y + h * 1.35); ctx.quadraticCurveTo(x + w / 2, y + h * 1.1, x + w / 2, y - h * 0.2); ctx.fill(); ctx.stroke();
                ctx.strokeStyle = dark(0.25); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h * 1.3); for (let k = 1; k < 9; k++) { const q = y + k * h * 0.14; ctx.moveTo(x, q); ctx.lineTo(x - w * 0.38, q + 7); ctx.moveTo(x, q); ctx.lineTo(x + w * 0.38, q + 7); } ctx.lineWidth = 0.8; ctx.stroke();
            }
        },
        [L.BRICK]() { // courses of stone or roof tiles
            for (let r = 0; r < 12; r++) for (let c = -1; c < 7; c++) { const w = S / 6, h = S / 12, x = (c + (r % 2) * 0.5) * w, t = (((c + 6) % 6) * 37 + r * 53) % 40 - 20; ctx.fillStyle = `rgb(${128 + t},${128 + t},${128 + t})`; ctx.fillRect(x, r * h, w, h); ctx.fillStyle = light(0.16); ctx.fillRect(x, r * h + 2, w, 2); ctx.fillStyle = dark(0.42); ctx.fillRect(x, r * h, w, 2.4); ctx.fillRect(x, r * h, 2.2, h); }
            patches(50, 10, 40, 0.1); grain(2000, 0.1);
        },
        [L.BLOTCH]() { blobs(11, 26, 50, dark(0.5)); blobs(8, 14, 32, light(0.2)); blobs(5, 12, 24, dark(0.35)); },
        [L.SPLINTER]() { for (let i = 0; i < 22; i++) { const r = 30 + rnd() * 40, a = rnd() * 7, k = [0, 1.7 + rnd(), 3.4 + rnd()]; const s = i % 3 === 0 ? light(0.2) : dark(0.42); wrap(rnd() * S, rnd() * S, 80, () => { ctx.fillStyle = s; ctx.beginPath(); k.forEach((q, j) => ctx[j ? 'lineTo' : 'moveTo'](r * Math.cos(a + q), r * Math.sin(a + q))); ctx.fill(); }); } },
        [L.DAZZLE]() { ctx.fillStyle = light(0.5); ctx.fillRect(0, 0, S, S); for (const [x, w, lean] of [[0, 34, 90], [70, 22, 90], [120, 44, -70], [190, 26, -70]]) for (const d of [-S, 0, S]) { ctx.fillStyle = dark(0.85); ctx.beginPath(); ctx.moveTo(x + d, 0); ctx.lineTo(x + w + d, 0); ctx.lineTo(x + w + lean + d, S); ctx.lineTo(x + lean + d, S); ctx.fill(); } },
        [L.MARKS]() { marks(ctx, S / 4); },
    };
    for (let i = 0; i < LAYERS; i++) {
        ctx.setTransform(size / S, 0, 0, size / S, 0, 0);
        ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, S, S);
        draw[i]();
        const rgba = ctx.getImageData(0, 0, size, size).data;
        for (let k = 0, to = i * size * size; k < size * size; k++) out[to + k] = rgba[k * 4];
    }
    canvas.width = canvas.height = 0; // give the picture's memory back now
    return out;
}
/** The decal cells, each `c` wide, in the order of CELLS. */
function marks(ctx, c) {
    const u = c / 100, white = '#fff', black = '#000';
    const cell = {
        star() { ctx.fillStyle = white; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 17 : 44; ctx.lineTo(50 + q * Math.cos(a), 52 + q * Math.sin(a)); } ctx.fill(); },
        skull() { ctx.fillStyle = white; ctx.beginPath(); ctx.arc(50, 40, 27, 0, 7); ctx.fill(); ctx.fillRect(36, 58, 28, 20); ctx.lineWidth = 8; ctx.strokeStyle = white; ctx.beginPath(); ctx.moveTo(12, 66); ctx.lineTo(88, 94); ctx.moveTo(88, 66); ctx.lineTo(12, 94); ctx.stroke(); ctx.fillStyle = black; for (const x of [39, 61]) { ctx.beginPath(); ctx.arc(x, 42, 7.5, 0, 7); ctx.fill(); } ctx.beginPath(); ctx.moveTo(50, 50); ctx.lineTo(45, 58); ctx.lineTo(55, 58); ctx.fill(); for (const x of [43, 50, 57]) ctx.fillRect(x - 1, 66, 2, 11); },
        seven: () => number('7'), thirteen: () => number('13'), fortyseven: () => number('47'), ninetynine: () => number('99'),
        roundel() { for (const [r, style] of [[44, white], [31, black], [15, white]]) { ctx.fillStyle = style; ctx.beginPath(); ctx.arc(50, 50, r, 0, 7); ctx.fill(); } },
        teeth() { ctx.fillStyle = black; ctx.beginPath(); ctx.moveTo(0, 30); ctx.quadraticCurveTo(50, 44, 100, 12); ctx.lineTo(100, 78); ctx.quadraticCurveTo(50, 92, 0, 56); ctx.fill(); ctx.fillStyle = white; for (let i = 0; i < 8; i++) { const x = 4 + i * 12, up = 31 + 8 * Math.sin((x / 100) * 2.4) - (x / 100) ** 2 * 16, lo = 58 + (x / 100) * 24; ctx.beginPath(); ctx.moveTo(x, up); ctx.lineTo(x + 12, up - 2); ctx.lineTo(x + 6, up + 22); ctx.fill(); ctx.beginPath(); ctx.moveTo(x, lo + 1); ctx.lineTo(x + 12, lo + 3); ctx.lineTo(x + 6, lo - 18); ctx.fill(); } },
        eye() { ctx.fillStyle = white; ctx.beginPath(); ctx.ellipse(50, 50, 42, 26, 0, 0, 7); ctx.fill(); ctx.fillStyle = black; ctx.beginPath(); ctx.arc(58, 50, 17, 0, 7); ctx.fill(); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(4, 22); ctx.lineTo(96, 40); ctx.stroke(); ctx.fillStyle = white; ctx.beginPath(); ctx.arc(63, 44, 5, 0, 7); ctx.fill(); },
        bolt() { ctx.fillStyle = white; ctx.beginPath(); for (const [x, y] of [[60, 4], [22, 56], [46, 56], [34, 96], [78, 40], [52, 40]]) ctx.lineTo(x, y); ctx.fill(); },
        helipad() { ctx.strokeStyle = white; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(50, 50, 42, 0, 7); ctx.stroke(); ctx.fillStyle = white; ctx.fillRect(30, 24, 10, 52); ctx.fillRect(60, 24, 10, 52); ctx.fillRect(36, 45, 28, 10); },
        hazard() { ctx.fillStyle = black; for (let i = -2; i < 6; i++) { ctx.beginPath(); ctx.moveTo(i * 25, 0); ctx.lineTo(i * 25 + 12.5, 0); ctx.lineTo(i * 25 - 37.5, 100); ctx.lineTo(i * 25 - 50, 100); ctx.fill(); } },
        grille() { for (let i = 0; i < 10; i++) { ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(4, i * 10 + 1, 92, 5); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(4, i * 10 + 6.5, 92, 1.5); } },
        windows() { ctx.fillStyle = 'rgba(0,0,0,0.75)'; for (const x of [4, 29, 54, 79]) for (const y of [8, 56]) ctx.fillRect(x, y, 17, 34); ctx.fillStyle = 'rgba(255,255,255,0.3)'; for (const x of [4, 29, 54, 79]) for (const y of [8, 56]) ctx.fillRect(x, y, 17, 4); },
        tread() { for (let i = 0; i < 5; i++) { ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, i * 20, 100, 6); ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(0, i * 20 + 6, 100, 3); } },
        face() { ctx.fillStyle = black; for (const x of [28, 72]) { ctx.beginPath(); ctx.arc(x, 34, 11, 0, 7); ctx.fill(); } ctx.beginPath(); ctx.moveTo(10, 54); ctx.quadraticCurveTo(50, 112, 90, 54); ctx.quadraticCurveTo(50, 74, 10, 54); ctx.fill(); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(40, 24); ctx.moveTo(90, 10); ctx.lineTo(60, 24); ctx.stroke(); ctx.fillStyle = white; for (let i = 0; i < 6; i++) { const x = 21 + i * 10; ctx.beginPath(); ctx.moveTo(x, 62 + (i < 3 ? i : 5 - i) * 2.4); ctx.lineTo(x + 9, 62 + (i < 3 ? i : 5 - i) * 2.4); ctx.lineTo(x + 4.5, 75 + (i < 3 ? i : 5 - i) * 2.4); ctx.fill(); } },
    };
    const number = str => { ctx.fillStyle = white; ctx.font = `900 ${str.length > 1 ? 74 : 96}px Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, 50, 54, 94); };
    CELLS.forEach((name, i) => { ctx.save(); ctx.translate((i % 4) * c, Math.floor(i / 4) * c); ctx.beginPath(); ctx.rect(0, 0, c, c); ctx.clip(); ctx.scale(u, u); cell[name](); ctx.restore(); });
}
let pictures = null;
function detailTexture() {
    if (pictures) return pictures;
    const size = quality().name === 'high' ? 512 : 256;
    pictures = new THREE.DataArrayTexture(detailPictures(size), size, size, LAYERS);
    pictures.format = THREE.RedFormat; pictures.wrapS = pictures.wrapT = THREE.RepeatWrapping;
    pictures.minFilter = THREE.LinearMipmapLinearFilter; pictures.magFilter = THREE.LinearFilter; pictures.generateMipmaps = true; pictures.anisotropy = 4;
    pictures.needsUpdate = true;
    return pictures;
}

// --- The material -------------------------------------------------------------------------------------------------------------------
/**
 * GLSL: mix the sky into outgoingLight by `amount` (a float expression). The sky is not a picture: its colours are the
 * fog's (the horizon, set by world/sky.js), so it is right by day and by night and costs a few instructions.
 */
export const skyReflection = (amount, after = '') => /* glsl */`
    {
        vec3 toEye = normalize(vViewPosition), up = inverseTransformDirection(reflect(-toEye, normal), viewMatrix);
        #ifdef USE_FOG
            vec3 horizon = fogColor;
        #else
            vec3 horizon = vec3(0.73, 0.83, 0.9);
        #endif
        vec3 ground = horizon * vec3(0.3, 0.36, 0.38);
        vec3 sky = up.y > 0.0 ? mix(horizon, horizon * vec3(0.32, 0.55, 0.88), sqrt(up.y)) : mix(horizon, ground, min(1.0, -up.y * 5.0));
        float shine = (${amount}) * (0.22 + 0.78 * pow(1.0 - clamp(dot(normal, toEye), 0.0, 1.0), 3.5));
        outgoingLight = mix(outgoingLight, sky, shine);
        ${after}
    }
    #include <opaque_fragment>`;

function addDetail(shader) {
    shader.uniforms.uDetail = { value: detailTexture() };
    shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 finish; attribute vec4 detail; varying vec4 vFinish; varying vec4 vDetail;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish; vDetail = vec4(detail.xy / 1024.0, detail.z, detail.w / 100.0);');
    shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', /* glsl */`#include <common>
            uniform mediump sampler2DArray uDetail; varying vec4 vFinish; varying vec4 vDetail;
            float relief;
            vec3 toned(vec3 c, float t) { return t < 0.5 ? c * t * 2.0 : mix(c, vec3(1.0), t * 2.0 - 1.0); }`)
        .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
            float pattern = floor(vFinish.w * 255.0 + 0.5);
            float blot = texture(uDetail, vec3(vDetail.xy * 0.21, 9.0 + max(pattern, 1.0))).r;
            if (pattern > 0.5) diffuseColor.rgb = toned(diffuseColor.rgb, blot);
            relief = texture(uDetail, vec3(vDetail.xy, floor(vDetail.z + 0.5))).r;
            diffuseColor.rgb = toned(diffuseColor.rgb, mix(0.502, relief, vDetail.w));`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = max(vFinish.y, 0.05);')
        .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
            #ifdef RELIEF
            {
                vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition);
                vec2 tx = dFdx(vDetail.xy), ty = dFdy(vDetail.xy);
                float perTile = sqrt((dot(px, px) + dot(py, py)) / max(dot(tx, tx) + dot(ty, ty), 1e-9)); // view units one repeat covers
                float k = vDetail.z > 8.5 ? 0.0 : vDetail.w * perTile * 0.022;
                vec3 r1 = cross(py, normal), r2 = cross(normal, px);
                float det = dot(px, r1);
                vec3 slope = sign(det) * (dFdx(relief) * k * r1 + dFdy(relief) * k * r2);
                normal = normalize(abs(det) * normal + slope);
            }
            #endif`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = totalEmissiveRadiance * vColor.rgb * (0.4 + 1.2 * relief) + diffuseColor.rgb * vFinish.z;')
        .replace('#include <opaque_fragment>', skyReflection('vFinish.x'));
}
/** A look material of one's own, for a unit whose colour or glow is its own. */
export function newLookMaterial(opts = {}) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.7, ...opts });
    if (quality().detail) m.defines.RELIEF = '';
    m.onBeforeCompile = addDetail;
    return m;
}
let material = null;
/** The material every look shares. Never tint it: batches colour their instances (core/batches.js). */
export const lookMaterial = () => (material ??= offSeed(() => markShared(newLookMaterial())));
