/**
 * What the farm sandbox's looks are made with (sandboxLook.js): painted, tiling surfaces, and a workbench that sorts parts by what they
 * are made of. Plastic, tin and plaster go to the game's look kit (core/skins.js); sand, timber and leaves need a grain that runs with the
 * piece, so they get coordinates of their own here.
 *
 *   workbench()            → { place, meshes }
 *     place(x, y, z, turn) → put(geo, color, stuff, dx, dy, dz, turn): one piece in the frame that stands at (x, y from the floor, z).
 *                            `stuff`: a finish of core/skins.js, or one of 'sand' | 'brick' | 'wood' | 'leaf' | 'print'; `color` a hex or
 *                            (x, y, z) → THREE.Color, asked for every corner. A 'print' keeps the coordinates it came with
 *     meshes(materials, { tile, dirt })   → one mesh for each stuff that was used
 *   sandPaint, brickPaint, woodPaint, leafPaint   grey pictures round 0.86, multiplied with the colours of the corners
 *   windy(material, o)     bends what it draws in the wind: `by` [x, y, z, w] how far a corner is from where it is held, `to` the way it is
 *                          blown, `wave` how the gust runs along it, `k` how far, `speed`. WIND.value is the time, in seconds
 *   grid(nu, nv, at)       a surface from at(u, v) → [x, y, z], with round normals
 * The game draws without an output encoding, so these pictures are plain numbers and no colour space. Nothing three.js is built when this
 * module loads.
 */
import { groundLevel } from '../../config.js';
import { look, lookMaterial, smooth } from '../../core/skins.js';
import { canvasTexture, noise, stream } from '../../world/roomKit.js';

const F = groundLevel, TAU = Math.PI * 2;
export const WIND = { value: 0 };

const _c = { v: null };
const matrix = (x, y, z, t = {}) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, t.order ?? 'YXZ')), new THREE.Vector3(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1));

/** How many units one repeat of each picture covers. */
const TILE = { sand: 64, brick: 90, wood: 150, leaf: 150 };
/** Coordinates from the shape itself: every face is seen from the side it looks to, the grain (v) along the longest edge. */
function ownCoordinates(g, tile, shift) {
    g.computeBoundingBox(); const size = g.boundingBox.getSize(new THREE.Vector3()).toArray(), long = size.indexOf(Math.max(...size)), p = g.attributes.position.array, uv = new Float32Array(p.length / 3 * 2);
    for (let i = 0; i < p.length; i += 9) {
        const a = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], b = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]].map(Math.abs), away = n.indexOf(Math.max(...n));
        const [q, r] = [0, 1, 2].filter(k => k !== away), [across, along] = r === long || (q !== long && r === 1) ? [q, r] : [r, q];
        for (let k = 0; k < 3; k++) { uv[(i / 3 + k) * 2] = p[i + k * 3 + across] / tile + shift; uv[(i / 3 + k) * 2 + 1] = p[i + k * 3 + along] / tile + shift * 1.7; }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
function gather(parts, foot) {
    const count = parts.reduce((n, { geo }) => n + geo.attributes.position.count, 0), out = new THREE.BufferGeometry(), all = { position: 3, normal: 3, uv: 2 }, col = new Float32Array(count * 3); _c.v ??= new THREE.Color();
    for (const [name, n] of Object.entries(all)) { const a = new Float32Array(count * n); let o = 0; for (const { geo } of parts) { a.set(geo.attributes[name].array, o); o += geo.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, n)); }
    let o = 0;
    for (const { geo, color } of parts) {
        const p = geo.attributes.position; if (typeof color !== 'function') _c.v.set(color);
        for (let i = 0; i < p.count; i++, o += 3) { const y = p.getY(i) - F, c = typeof color === 'function' ? color(p.getX(i), y, p.getZ(i)) : _c.v, k = foot ? 0.7 + 0.3 * Math.min(1, Math.max(0, y / foot)) : 1; col[o] = c.r * k; col[o + 1] = c.g * k; col[o + 2] = c.b * k; }
        geo.dispose();
    }
    out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.computeBoundingSphere(); return out;
}
export function workbench() {
    const bins = {}; let n = 0;
    const place = (x, y, z, turn) => {
        const frame = matrix(x, F + y, z, turn);
        return (geo, color, stuff, dx = 0, dy = 0, dz = 0, t) => {
            const own = typeof stuff === 'string'; let g = geo;
            if (own) { g = geo.index ? geo.toNonIndexed() : geo; if (!g.attributes.normal) g.computeVertexNormals(); if (stuff !== 'print') ownCoordinates(g, TILE[stuff], (n++ * 0.618) % 1); }
            g.applyMatrix4(matrix(dx, dy, dz, t).premultiply(frame)); (bins[own ? stuff : 'look'] ??= []).push(own ? { geo: g, color } : { geo: g, color: typeof color === 'function' ? smooth(([a, b, c]) => color(a, b - F, c)) : color, finish: stuff });
        };
    };
    return { place, meshes: (materials, { tile = 90, dirt = null, foot = 50 } = {}) => Object.entries(bins).map(([stuff, parts]) => {
        const m = stuff === 'look' ? new THREE.Mesh(look(parts, { tile, dirt }), lookMaterial()) : new THREE.Mesh(gather(parts, stuff === 'print' || stuff === 'sand' ? 0 : foot), materials[stuff]);
        m.castShadow = m.receiveShadow = true; m.name = `sandbox.${stuff}`; return m;
    }) };
}

export function grid(nu, nv, at) {
    const pos = [], index = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; index.push(a, c, a + 1, a + 1, c, c + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}

// --- Painted surfaces ---
const picture = (w, h, paint) => { const t = canvasTexture(w, h, paint, [1, 1]); t.colorSpace = THREE.NoColorSpace; return t; };
export const plain = (w, h, paint) => { const t = canvasTexture(w, h, paint); t.colorSpace = THREE.NoColorSpace; return t; };
/** The same dot at every place it shows in a picture that repeats. */
const wrapped = (w, h, x, y, r, draw) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) if (x + dx > -r && x + dx < w + r && y + dy > -r && y + dy < h + r) draw(x + dx, y + dy); };
function grains(c, w, h, r, n) {
    for (let i = 0; i < 60; i++) { const q = r(20, 60), x = r(0, w), y = r(0, h), tone = i % 2 ? '255,255,255' : '90,70,40'; wrapped(w, h, x, y, q, (X, Y) => { const g = c.createRadialGradient(X, Y, 0, X, Y, q); g.addColorStop(0, `rgba(${tone},0.10)`); g.addColorStop(1, `rgba(${tone},0)`); c.fillStyle = g; c.fillRect(X - q, Y - q, 2 * q, 2 * q); }); }
    for (let i = 0; i < n; i++) { const k = r(); c.fillStyle = k < 0.45 ? `rgba(80,56,24,${r(0.08, 0.28)})` : k < 0.92 ? `rgba(255,250,235,${r(0.15, 0.5)})` : 'rgba(120,70,46,0.3)'; const s = r(0.7, 1.7); c.fillRect(r(0, w), r(0, h), s, s); }
}
export const sandPaint = () => picture(256, 256, (c, w, h) => { c.fillStyle = '#dcdcdc'; c.fillRect(0, 0, w, h); grains(c, w, h, stream(5), 7000); });
/** Sand out of a mould that has bricks in it. */
export const brickPaint = () => picture(512, 512, (c, w, h) => {
    const r = stream(6), rows = 10, cols = 6, H = h / rows, W = w / cols; c.fillStyle = '#8f8a80'; c.fillRect(0, 0, w, h);
    for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) { const x = (i + (j % 2) * 0.5) * W, tone = 200 + ((i + cols) % cols * 37 + j * 53) % 40, y = j * H; c.fillStyle = `rgb(${tone},${tone},${tone})`; c.beginPath(); c.roundRect(x + 4, y + 4, W - 8, H - 8, 9); c.fill(); if (i < 0) { c.beginPath(); c.roundRect(x + w + 4, y + 4, W - 8, H - 8, 9); c.fill(); } c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(x + 10, y + 6, W - 20, 3); }
    grains(c, w, h, r, 16000);
});
/** Boards: the grain runs up and down the picture. */
export const woodPaint = () => picture(256, 512, (c, w, h) => {
    const r = stream(7); c.fillStyle = '#dadada'; c.fillRect(0, 0, w, h); const knots = Array.from({ length: 4 }, (_, i) => [w * (i + 0.5) / 4 + r(-14, 14), r(60, h - 60), r(5, 10)]);
    for (let i = 0; i < 90; i++) { // the lines give way to the knots
        const x0 = (i + r()) * w / 90; c.strokeStyle = i % 3 ? `rgba(70,40,16,${r(0.08, 0.3)})` : `rgba(255,250,240,${r(0.1, 0.3)})`; c.lineWidth = r(0.6, 2.4); c.beginPath();
        for (let y = 0; y <= h; y += 8) { let x = x0 + Math.sin(y / h * TAU + i * 0.3) * 1.6; for (const [kx, ky, q] of knots) { const d = Math.exp(-(((y - ky) / (q * 2.6)) ** 2) - ((x0 - kx) / (q * 2.4)) ** 2); x += (x0 < kx ? -1 : 1) * d * q * 1.2; } c.lineTo(x, y); } c.stroke();
    }
    for (const [x, y, q] of knots) for (let k = 3; k > 0; k--) { c.fillStyle = `rgba(74,42,18,${0.2 + 0.1 * (3 - k)})`; c.beginPath(); c.ellipse(x, y, q * k / 4, q * k / 3, 0, 0, TAU); c.fill(); }
    for (let i = 0; i < 20; i++) { c.strokeStyle = 'rgba(40,22,8,0.45)'; c.lineWidth = r(0.7, 1.5); const x = r(0, w), y = r(0, h); c.beginPath(); c.moveTo(x, y); c.lineTo(x + r(-2, 2), y + r(20, 90)); c.stroke(); }
});
export const leafPaint = () => picture(256, 256, (c, w, h) => {
    const r = stream(8); c.fillStyle = '#a8a8a8'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 620; i++) { const x = r(0, w), y = r(0, h), a = r(0, TAU), q = r(9, 17), tone = Math.round(130 + 125 * i / 620 + r(-18, 0)); wrapped(w, h, x, y, q * 1.2, (X, Y) => { c.save(); c.translate(X, Y); c.rotate(a); c.fillStyle = 'rgba(20,36,8,0.32)'; c.beginPath(); c.ellipse(1.5, 2.5, q, q * 0.46, 0, 0, TAU); c.fill(); c.fillStyle = `rgb(${tone},${tone},${tone * 0.94 | 0})`; c.beginPath(); c.ellipse(0, 0, q, q * 0.44, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-q, 0); c.lineTo(q, 0); c.stroke(); c.restore(); }); }
});

/** A colour that is not the same all over: `spread` of it comes and goes over some `size` units, and it is lighter towards the top. */
export function mottled(hex, { spread = 0.12, size = 40, damp = 0, dry = 0 } = {}) {
    const base = new THREE.Color(hex), out = new THREE.Color();
    return (x, y, z) => out.copy(base).multiplyScalar(1 + spread * (2 * noise((x + y * 0.7) / size + 40, (z - y * 0.6) / size + 40) - 1) - (damp ? damp * Math.max(0, 1 - y / 26) : 0) + dry * Math.min(1, y / 200));
}

export function windy(m, { by, to = [1, 0, 0.6], wave = [0, 0, 0], k = 0.1, speed = 1.6 }) {
    m.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, { uWind: WIND, uBy: { value: new THREE.Vector4(...by) }, uTo: { value: new THREE.Vector3(...to) }, uWave: { value: new THREE.Vector3(...wave) }, uBend: { value: new THREE.Vector2(k, speed) } });
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind; uniform vec4 uBy; uniform vec3 uTo, uWave; uniform vec2 uBend;').replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
            {
                float held = max(0.0, dot(transformed, uBy.xyz) + uBy.w), at = dot(transformed, uWave) + uWind * uBend.y;
                #ifdef USE_INSTANCING
                    at += instanceMatrix[3].x * 0.011 + instanceMatrix[3].z * 0.007;
                #endif
                transformed += uTo * uBend.x * held * (0.6 * sin(at) + 0.3 * sin(at * 2.3 + 1.0) + 0.25);
            }`);
    };
    return m;
}
