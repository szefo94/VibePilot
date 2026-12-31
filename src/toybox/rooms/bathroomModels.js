/**
 * The bathroom's moving pieces: water, foam, taps, shower, plug, the steam on the mirror — and its crew: the tin pirate
 * fleet and the rubber duck. Models only, about the origin with +z ahead; bathroom.js says what they do.
 *
 *   water()              { mesh, set({ y, swirl, foam, rain }), tick(seconds) }: the bath's surface; swirl 0 … 1 is the whirlpool over the drain
 *   steam()              { mesh, set(k) }: k 0 … 1, breath on the mirror with an arrow a finger drew in it
 *   tapStand, wheel(hot), jet(r, h, color)      the brass tap, one of its two wheels, a falling stream (its top at the origin)
 *   showerPipe, showerLever, plug, chain(n), cork    the shower's pipe and rose, its lever, the plug and its bead chain with the ring to shoot at
 *   foamHill(seed)       a heap of bubbles, about 60 across
 *   gunboat(i), pirate   the fleet: tin gunboats in three liveries, the flagship
 *   duckBody, duckHead, duckTurret, duckBarrel, duckValve, duckHat       the boss in its parts
 * Baked once per kind and shared (toys.js model). Nothing three.js is built when this module loads.
 */
import { profile } from '../../core/meshkit.js';
import { canvasTexture, cushion, sheet, stream, tube } from '../../world/roomKit.js';
import { ball, box, cyl, model, p } from '../models.js';
import { TUB, tubRing } from './bathroomLook.js';
import { ROOM_GLSL, roomCube, roomUniforms, shiny } from './bathroomShine.js';

const TAU = Math.PI * 2;
const BRASS = 0xd9ae5a, CHROME = 0xc4ccd4, WHITE = 0xf6f7f4, DARK = 0x2a2f38, RED = 0xd9453a, BLUE = 0x3b78c9, GOLD = 0xf0b92e;
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
/** A model that reflects the room by `shine`. One that is mostly metal (metalness 0.4 and more) is all metal where there is something to reflect. */
const smooth = (key, build, { shine = 0.4, ...look } = {}) => {
    const m = model(key, build), all = roomCube() && look.metalness >= 0.4; m.material.flatShading = false; Object.assign(m.material, { roughness: 0.3, metalness: 0.05, ...look }, all && { metalness: 1, roughness: 0.17 });
    shiny(m.material, all ? 1.25 : shine); return m;
};

// --- Water ---
export function water() {
    const shape = new THREE.Shape(Array.from({ length: 72 }, (_, i) => { const [x, z] = tubRing(i / 72 * TAU, -43); return new THREE.Vector2(x - TUB.x, -(z - TUB.z)); }));
    const u = { uTime: { value: 0 }, uSwirl: { value: 0 }, uFoam: { value: 0 }, uRain: { value: 0 }, ...roomUniforms(), uHalf: { value: new THREE.Vector2(TUB.w - 43, TUB.d - 43) }, uDrain: { value: new THREE.Vector2(250, 0) } };
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        uniforms: u, transparent: true, side: THREE.DoubleSide, defines: roomCube() ? { ROOM: '' } : {},
        vertexShader: /* glsl */`varying vec2 vP; varying vec3 vW; void main() { vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */`
            uniform float uTime, uSwirl, uFoam, uRain; uniform vec2 uHalf, uDrain; varying vec2 vP; varying vec3 vW;
            #ifdef ROOM
            ${ROOM_GLSL}
            #endif
            float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
            float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y); }
            float height(vec2 p) {
                float h = noise(p * 0.035 + uTime * vec2(0.5, 0.34)) + 0.5 * noise(mat2(0.6, 0.8, -0.8, 0.6) * p * 0.09 - uTime * vec2(0.6, -0.4));
                if (uRain > 0.0) { vec2 c = floor(p / 26.0), o = vec2(hash(c), hash(c + 7.0)) * 14.0 + 6.0; float t = fract(uTime * 1.6 + hash(c + 3.0)), d = length(p - c * 26.0 - o); h += uRain * 0.7 * sin((d - t * 14.0) * 1.3) * exp(-abs(d - t * 14.0) * 0.5) * (1.0 - t); }
                return h;
            }
            void main() {
                vec2 q = vP; vec2 dr = q - uDrain; float far = length(dr), pull = uSwirl * exp(-far * 0.0055);
                float a = pull * 5.0 + uSwirl * uTime * 2.6 * exp(-far * 0.008); q = uDrain + mat2(cos(a), -sin(a), sin(a), cos(a)) * dr;
                float e = 2.5, h = height(q); vec2 slope = vec2(height(q + vec2(e, 0.0)) - h, height(q + vec2(0.0, e)) - h) / e * 3.4;
                vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y)), eye = normalize(cameraPosition - vW);
                float fres = 0.05 + 0.7 * pow(1.0 - abs(dot(eye, n)), 3.0);
                vec3 c = mix(vec3(0.10, 0.50, 0.60), vec3(0.34, 0.78, 0.80), clamp(h * 0.75, 0.0, 1.0));
                float web = abs(noise(q * 0.05 + uTime * 0.25) - noise(q * 0.05 - uTime * 0.2 + 9.0)); c += vec3(0.5, 0.62, 0.56) * smoothstep(0.07, 0.0, web) * 0.4;   // light playing on the bottom
                vec3 r = reflect(-eye, n);
                #ifdef ROOM
                    vec3 seen = roomAt(vW, reflect(-eye, normalize(vec3(n.x * 0.3, n.y, n.z * 0.3)))); // the window, the lamps and the walls, broken by the waves
                    c = mix(c, seen * 1.06, min(1.0, fres * 1.15 + 0.06));
                #else
                    c = mix(c, vec3(0.93, 0.97, 0.92), fres);
                #endif
                c += vec3(1.0, 0.95, 0.8) * pow(max(dot(r, normalize(vec3(-0.35, 0.55, 0.6))), 0.0), 60.0) * 0.8;
                // Suds along the enamel, drifting islands of them, and the spiral of the whirlpool
                vec2 rim = pow(abs(vP / uHalf), vec2(5.0)); float edge = smoothstep(0.62, 0.98, rim.x + rim.y + 0.25 * noise(vP * 0.06 + uTime * 0.1));
                float isle = smoothstep(0.60, 0.72, noise(q * 0.013 + uTime * 0.03) * 0.85 + noise(q * 0.05) * 0.16);
                float arm = uSwirl * smoothstep(0.35, 0.9, sin(atan(dr.y, dr.x) * 3.0 + log(far + 8.0) * 6.0 - uTime * 6.0)) * exp(-far * 0.007);
                float suds = clamp(max(edge, isle) * uFoam + arm * 0.8, 0.0, 1.0);
                c = mix(c, vec3(0.97, 0.99, 1.0) * (0.9 + 0.1 * noise(q * 0.22)), suds);
                c = mix(c, vec3(0.03, 0.14, 0.18), uSwirl * smoothstep(34.0, 12.0, far));
                gl_FragColor = vec4(c, mix(0.78, 1.0, max(suds, fres)));
                #include <colorspace_fragment>
            }`,
    }));
    mesh.position.set(TUB.x, 0, TUB.z); mesh.renderOrder = 1; mesh.visible = false; mesh.userData.noHit = true;
    return { mesh, tick(s) { u.uTime.value += s; }, set({ y, swirl, foam, rain }) { if (y !== undefined) mesh.position.y = y; if (swirl !== undefined) u.uSwirl.value = swirl; if (foam !== undefined) u.uFoam.value = foam; if (rain !== undefined) u.uRain.value = rain; } };
}
export function steam() {
    const map = canvasTexture(256, 290, (ctx, w, h) => {
        ctx.fillStyle = 'rgba(238,246,246,0.92)'; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(200,220,222,${0.1 + (i % 3) * 0.05})`; ctx.fillRect((i * 53) % w, 0, 2, h * (0.2 + ((i * 37) % 60) / 100)); }
        ctx.globalCompositeOperation = 'destination-out'; ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 15; // an arrow, up, and a little duck beside it
        ctx.beginPath(); ctx.moveTo(150, 240); ctx.lineTo(150, 58); ctx.moveTo(108, 104); ctx.lineTo(150, 54); ctx.lineTo(192, 104); ctx.stroke();
        ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(58, 196, 27, 0.1, Math.PI); ctx.lineTo(28, 178); ctx.moveTo(85, 198); ctx.lineTo(62, 190); ctx.arc(68, 170, 15, 1.7, 7.4); ctx.moveTo(84, 172); ctx.lineTo(97, 176); ctx.stroke();
    });
    const mesh = sheet(200, 226, new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false }), 607.5, 440, -150, { rx: 0, ry: -Math.PI / 2 });
    mesh.visible = false;
    return { mesh, set(k) { mesh.material.opacity = k; mesh.visible = k > 0.01; } };
}

// --- Plumbing ---
export const tapStand = () => smooth('bath.tap', () => [p(cushion(40, 12, 190, 5), BRASS, 0, 6), p(cyl(16, 20, 44, 20), BRASS, 0, 30), p(tube([[0, 44, 0], [0, 84, 0], [16, 104, 0], [54, 104, 0], [74, 92, 0], [78, 76, 0]], 12, 26, 14), BRASS), p(lathe([[12, 0], [15, 3], [15, 14], [12, 17]], 18), 0xb98c3e, 78, 62), p(ball(9, 14), BRASS, 0, 112, 0), p(cyl(4, 4, 14, 10), BRASS, 0, 106),
    ...[-68, 68].flatMap(z => [p(lathe([[0, 0], [19, 0], [17, 8], [11, 16], [11, 40], [14, 46], [0, 48]], 20), BRASS, 0, 10, z)])], { metalness: 0.45, roughness: 0.25 });
export const wheel = hot => smooth(`bath.wheel${hot}`, () => { const c = hot ? RED : BLUE; return [p(new THREE.TorusGeometry(25, 5.5, 10, 32), c, 0, 0, 0, { rx: Math.PI / 2 }), p(lathe([[0, 9], [9, 8], [12, 0], [9, -8], [0, -9]], 20), BRASS), p(cyl(7, 7, 2, 18), WHITE, 0, 9.4), ...[0, 1, 2].map(i => p(cyl(3.4, 3.4, 48, 10), BRASS, 0, 0, 0, { rx: Math.PI / 2, ry: i * Math.PI / 3, order: 'YXZ' }))]; });
export function jet(r, h, color = 0xa8e4f0) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, 1, 14, 1, true).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.62, roughness: 0.08, depthWrite: false, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.18 }));
    m.scale.y = h; m.userData.noHit = true;
    return m;
}
export const showerPipe = () => smooth('bath.shower', () => { // against the north wall, its rose over the middle of the tub: the foot of the pipe at the origin, −z into the room
    const out = [p(tube([[0, 0, 0], [0, 240, 0], [0, 282, -14], [0, 296, -60], [0, 296, -190], [0, 286, -214], [0, 268, -218]], 8, 40, 12), CHROME), p(lathe([[0, 14], [14, 12], [30, 4], [66, -4], [68, -10], [0, -10]], 36), CHROME, 0, 258, -218), p(cyl(60, 60, 2, 32), 0xe9eef1, 0, 247, -218)];
    for (const y of [40, 200]) out.push(p(cyl(6, 6, 20, 12), CHROME, 0, y, 8, { rx: Math.PI / 2 }), p(cyl(16, 16, 4, 20), CHROME, 0, y, 16, { rx: Math.PI / 2 }));
    for (let k = 0; k < 3; k++) for (let i = 0; i < 6 + k * 6; i++) { const a = i / (6 + k * 6) * TAU; out.push(p(cyl(1.6, 1.6, 2, 6), DARK, Math.cos(a) * (14 + k * 17), 245.6, -218 + Math.sin(a) * (14 + k * 17))); }
    return out;
}, { metalness: 0.5, roughness: 0.2 });
/** The lever turns about its hub at the origin: down is off, up is on. */
export const showerLever = () => smooth('bath.lever', () => [p(lathe([[0, 14], [18, 12], [24, 0], [24, -6], [0, -6]], 26), CHROME, 0, 0, 0, { rx: -Math.PI / 2 }), p(tube([[0, 0, -10], [0, -24, -16], [0, -58, -18]], 6, 12, 10), CHROME), p(ball(13, 18), RED, 0, -64, -18)]);
export const plug = () => smooth('bath.plug', () => [p(lathe([[0, 12], [22, 12], [25, 8], [21, -6], [0, -6]], 28), 0x33383f), p(new THREE.TorusGeometry(6, 1.8, 8, 18), CHROME, 0, 17, 0)]);
export const cork = () => smooth('bath.ring', () => [p(new THREE.TorusGeometry(21, 4.5, 10, 30), GOLD, 0, 0, 0), p(ball(8, 14), CHROME, 0, 24, 0), p(cushion(34, 14, 14, 5), RED, 0, 38, 0)]);
/** `n` beads as one instanced mesh, to be laid along a line: lay(from, to, sag). */
export function chain(n) {
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(3.1, 8, 6), shiny(new THREE.MeshStandardMaterial({ color: CHROME, metalness: roomCube() ? 1 : 0.5, roughness: 0.2 }), 1.25), n), m = new THREE.Matrix4();
    mesh.frustumCulled = false; mesh.userData.noHit = true;
    return { mesh, lay(a, b, sag) { for (let i = 0; i < n; i++) { const t = i / (n - 1); mesh.setMatrixAt(i, m.makeTranslation(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag, a.z + (b.z - a.z) * t)); } mesh.instanceMatrix.needsUpdate = true; } };
}
export const foamHill = k => { const m = smooth(`bath.foam${k % 3}`, () => {
    const rnd = stream(90 + k % 3), out = [];
    for (let i = 0; i < 34; i++) { const a = rnd(0, TAU), d = Math.sqrt(rnd()) * 48, r = rnd(9, 22) * (1.15 - d / 80); out.push(p(ball(r, 12), new THREE.Color(0xe6ecee).lerp(new THREE.Color(i % 3 ? 0xa9d8ea : 0xe6bfe2), rnd(0, 0.6)), Math.cos(a) * d * 1.25, Math.max(2, (1 - (d / 52) ** 2) * 44 * rnd(0.6, 1)), Math.sin(a) * d)); }
    return out;
}, { roughness: 0.22, transparent: true, opacity: 0.94, shine: 0.3 }); m.material.emissive.set(0x20262a); m.userData.noHit = true; return m; };

// --- The fleet: wind-up tin boats ---
const SECTION = [[0, -0.5, 0], [0.45, -0.46, 0], [0.8, -0.26, 0], [0.93, 0.02, 0], [0.93, 0.02, 1], [0.96, 0.24, 1], [0.96, 0.24, 2], [1, 0.86, 2], [1, 0.86, 1], [1.04, 1, 1], [0.9, 1, 1]]; // half a frame from the keel up: breadth, height, paint
const hull = (l, w, h, color, belt) => { // a lofted hull: sheer rising to the bow, a red bottom
    const rows = 16, frame = [...SECTION.map(([k, y, c]) => [-k, y, c]).reverse(), ...SECTION], cols = frame.length, pos = [], col = [], index = [], paint = [0xa8322b, belt, color].map(c => new THREE.Color(c));
    for (let i = 0; i <= rows; i++) {
        const t = i / rows, half = w / 2 * Math.sin(Math.min(1, (1 - t) * 1.9) * Math.PI / 2) ** 0.8 * (0.82 + 0.18 * Math.min(1, t * 5)), top = 1 + 0.6 * Math.max(0, t - 0.45) ** 1.4 + 0.3 * Math.max(0, 0.25 - t);
        for (const [k, y, c] of frame) { pos.push(k * half, y * h * (y > 0.1 ? top : 1), (t - 0.5) * l * (y < 0 ? 1 + y * 0.24 : 1)); col.push(paint[c].r, paint[c].g, paint[c].b); }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + 1, d = a + cols; index.push(a, b, d, b, d + 1, d); }
    const stern = pos.length / 3; for (let j = 0; j < cols; j++) { pos.push(...pos.slice(j * 3, j * 3 + 3)); col.push(...col.slice(j * 3, j * 3 + 3)); } // the transom
    for (let j = 1; j < cols - 1; j++) index.push(stern, stern + j + 1, stern + j);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals();
    return p(g, null);
};
const key = (z, y) => [p(cyl(2, 2, 12, 8), CHROME, 0, y, z, { rx: Math.PI / 2 }), ...[-1, 1].map(s => p(new THREE.TorusGeometry(6, 2, 6, 16), GOLD, s * 6, y, z - 8))];
const LIVERY = [[0x3f9db2, WHITE], [0xe8a13a, 0x7a3b22], [0x5aa95f, 0xf4efe0]];
export const gunboat = i => smooth(`bath.boat${i % 3}`, () => {
    const [c, trim] = LIVERY[i % 3], out = [hull(92, 34, 15, c, trim), p(cushion(27, 4, 74, 2), 0xc99a5e, 0, 14, -4)];
    out.push(p(cushion(22, 16, 26, 4), WHITE, 0, 23, -6), p(cushion(18, 11, 16, 3), WHITE, 0, 36, -4), p(cushion(21, 3, 20, 1.5), c, 0, 43, -4)); // wheelhouse
    for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) out.push(p(cyl(3, 3, 1, 14), DARK, s * 11.2, 24, -14 + k * 8, { rz: Math.PI / 2 }), p(new THREE.TorusGeometry(3.2, 0.7, 6, 14), GOLD, s * 11.4, 24, -14 + k * 8, { ry: Math.PI / 2 })); out.push(p(box(1, 6, 6), 0x9fd3e6, s * 9.2, 37, -4), p(tube([[s * 13, 20, -40], [s * 15.5, 21, -10], [s * 14, 22, 20], [s * 4, 26, 40]], 0.8, 14, 5), GOLD)); for (let k = 0; k < 6; k++) out.push(p(cyl(0.6, 0.6, 7, 5), GOLD, s * (15.5 - Math.max(0, k - 3) * 2.6), 18.5, -36 + k * 14)); }
    out.push(p(box(13, 6, 1), 0x9fd3e6, 0, 37, 4.6), p(lathe([[0, 0], [6, 0], [5.4, 20], [6.6, 21], [6.6, 24], [4.6, 24], [4.6, 12]], 18), RED, 0, 32, -20, { rx: -0.12 }), p(cyl(6, 6, 4, 18), DARK, 0, 50, -22, { rx: -0.12 }));
    out.push(p(cyl(8, 9, 5, 18), 0x5d6a75, 0, 19, 23), p(ball(7, 14), 0x5d6a75, 0, 22, 23, { sy: 0.8 }), p(cyl(2.4, 2.9, 24, 12), DARK, 0, 26, 35, { rx: Math.PI / 2 - 0.2 }), p(cyl(3.4, 3.4, 4, 12), DARK, 0, 28.4, 46, { rx: Math.PI / 2 - 0.2 }), p(cyl(0.7, 0.7, 24, 5), 0x7a5138, 0, 54, 0), p(profile([[0, 0], [13, 4], [0, 8]], 0.8), RED, 0, 56, 0, { ry: Math.PI / 2 }), ...key(-46, 14));
    return out;
}, { roughness: 0.28, metalness: 0.25, side: THREE.DoubleSide });
export const pirate = () => smooth('bath.pirate', () => {
    const WOOD = 0x8a5a36, SAIL = 0xf4ead2, out = [hull(150, 52, 26, 0x6b4128, GOLD), p(cushion(42, 5, 112, 2), 0xc99a5e, 0, 25, -4), p(cushion(46, 22, 38, 4), WOOD, 0, 36, -54), p(cushion(50, 4, 42, 2), GOLD, 0, 48, -54), p(cushion(34, 12, 24, 3), WOOD, 0, 34, 48)];
    for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) out.push(p(cyl(3.6, 3.6, 13, 12), DARK, s * 27, 15, -34 + k * 20, { rz: Math.PI / 2 }), p(box(1.6, 11, 11), RED, s * 24.6, 15, -34 + k * 20)); out.push(p(box(10, 9, 1.4), 0xffe08a, s * 11, 38, -73.4), p(ball(4, 12), 0xffd23a, s * 21, 56, -72)); }
    for (const [z, h, w] of [[26, 104, 58], [-22, 122, 68]]) {
        out.push(p(cyl(2, 3, h, 10), WOOD, 0, 24 + h / 2, z), p(cyl(7, 5, 7, 14), WOOD, 0, 20 + h, z));
        for (const [y, k] of [[0.36, 1], [0.68, 0.74]]) { const sw = w * k, sh = h * 0.29, g = new THREE.PlaneGeometry(sw, sh, 10, 6), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const u = a.getX(i) / sw * 2, v = a.getY(i) / sh * 2; a.setZ(i, 11 * (1 - u * u) * (1 - v * v * 0.6)); } g.computeVertexNormals(); const back = g.clone(); back.scale(-1, 1, 1); back.computeVertexNormals(); out.push(p(g, SAIL, 0, 24 + h * (y + 0.12), z + 2), p(back, 0xd9cba8, 0, 24 + h * (y + 0.12), z + 1.4), p(cyl(1.6, 1.6, sw + 8, 8), WOOD, 0, 24 + h * (y + 0.27), z + 1, { rz: Math.PI / 2 })); }
    }
    // A rubber duck for a skull, over crossed brushes
    out.push(p(cyl(13, 13, 1, 24), DARK, 0, 78, -9, { rx: Math.PI / 2 }), p(ball(6, 14), GOLD, 0, 80, -8, { sz: 0.4 }), p(cushion(6, 3, 2, 1), 0xf07a2e, 0, 78, -5), ...[-1, 1].map(s => p(cushion(3, 22, 2, 1), WHITE, 0, 73, -8, { rz: s * 0.9 })));
    out.push(p(profile([[0, 0], [24, 3], [24, 15], [0, 18]], 0.8), DARK, 0, 142, -22, { ry: Math.PI / 2 }), p(tube([[0, 36, 60], [0, 50, 88], [0, 58, 104]], 2.4, 8, 8), WOOD), ...key(-78, 24));
    return out;
}, { roughness: 0.5, side: THREE.DoubleSide });

// --- The rubber duck, dreadnought class ---
const YELLOW = 0xffce2e, ORANGE = 0xf27a24;
/** Rubber: a sphere pulled into shape, `at(x, y, z)` moving each point of the unit ball. */
function rubber(n, at, color) {
    const g = new THREE.SphereGeometry(1, n, Math.round(n * 0.7)), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) a.setXYZ(i, ...at(a.getX(i), a.getY(i), a.getZ(i)));
    g.computeVertexNormals();
    // The seam of the sphere has its normals split: join them
    const nor = g.attributes.normal, w = n + 1; for (let j = 0; j < a.count / w; j++) { const i = j * w, k = i + n, v = new THREE.Vector3(nor.getX(i) + nor.getX(k), nor.getY(i) + nor.getY(k), nor.getZ(i) + nor.getZ(k)).normalize(); nor.setXYZ(i, v.x, v.y, v.z); nor.setXYZ(k, v.x, v.y, v.z); }
    return p(g, color);
}
const RUBBER = { roughness: 0.2, metalness: 0, shine: 0.36 };
export const duckBody = () => smooth('duck.body', () => {
    const out = [rubber(44, (x, y, z) => { const tail = Math.max(0, -z - 0.35), flat = y < 0 ? 0.62 : 1; return [x * 66 * (1 - 0.28 * tail), y * 50 * flat + tail ** 1.5 * 84 + 30, z * 92 - tail * 14]; }, YELLOW)];
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) out.push(rubber(18, (x, y, z) => [s * (57 - k * 1.5) + x * 11, y * (25 - k * 6) + 40 + Math.max(0, -z) ** 2 * 18, z * (46 - k * 9) - 12 - k * 9], k % 2 ? 0xffc21a : YELLOW)); // wings in three folds
    // Riveted armour belt, rivets
    out.push(p(new THREE.TorusGeometry(1, 0.05, 8, 48), 0x5d6a75, 0, 22, 2, { rx: Math.PI / 2, sx: 69, sy: 92, sz: 90 }));
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; out.push(p(ball(2.2, 6), 0xc4ccd4, Math.cos(a) * 71.5, 22, 2 + Math.sin(a) * 95)); }
    out.push(p(cushion(62, 9, 74, 4), 0x5d6a75, 0, 76, -14), p(cushion(54, 4, 66, 2), 0x76848f, 0, 82, -14)); // the deck its guns stand on
    return out;
}, RUBBER);
export const duckHead = () => smooth('duck.head', () => { // about the neck
    const out = [rubber(36, (x, y, z) => [x * 40, y * 40 + 34, z * 41], YELLOW), rubber(24, (x, y, z) => [x * 34, y * 18 + 2, z * 34 - 4], YELLOW)];
    out.push(rubber(24, (x, y, z) => [x * 23 * (1 - 0.25 * Math.max(0, z)), y * 7 + 30 + Math.max(0, z) ** 2 * 7, 34 + z * 25], ORANGE), rubber(22, (x, y, z) => [x * 18, y * 5 + 22 - Math.max(0, z) * 1, 32 + z * 19], 0xd9611a));
    for (const s of [-1, 1]) out.push(p(ball(9.5, 18), WHITE, s * 17, 46, 30, { sz: 0.7, sy: 1.15 }), p(ball(5.4, 14), 0x14181f, s * 16, 46, 36, { sz: 0.6 }), p(ball(1.8, 8), WHITE, s * 14, 49, 39.5), p(cushion(24, 6, 8, 3), 0x9a6a12, s * 18, 59, 32, { rz: s * 0.42, ry: s * 0.35 }), p(cyl(1.4, 1.4, 1, 10), 0xa84a12, s * 6, 36, 55));
    return out;
}, RUBBER);
export const duckHat = () => smooth('duck.hat', () => { // an admiral's bicorne
    const brim = profile([[-46, 4], [-30, -4], [0, -8], [30, -4], [46, 4], [34, 26], [14, 38], [0, 41], [-14, 38], [-34, 26]], 14, 4);
    return [p(brim, 0x22314f, 0, 0, 0), p(tube([[-46, 5, 9], [-33, 27, 9], [0, 42, 9], [33, 27, 9], [46, 5, 9]], 2.6, 28, 8), GOLD), p(cyl(10, 10, 3, 20), RED, 0, 20, 12, { rx: Math.PI / 2 }), p(cyl(6, 6, 4, 20), WHITE, 0, 20, 12.6, { rx: Math.PI / 2 }), p(ball(3, 10), GOLD, 0, 20, 15), ...[-1, 1].map(s => p(ball(5, 12), GOLD, s * 47, 3, 0))];
});
/** A gun house about its ring; the pair of barrels apart, to recoil. */
export const duckTurret = () => { const m = smooth('duck.turret', () => [p(cyl(17, 19, 7, 26), 0x4b5661, 0, 3.5), p(cyl(18, 18, 2, 26), GOLD, 0, 7), p(cushion(30, 17, 34, 6, 1), 0x8c3340, 0, 16, -1), p(cushion(26, 3, 26, 1.5), 0xb2475a, 0, 25.5, -3), p(cyl(5, 5, 4, 16), DARK, -7, 28, -6), p(box(18, 4, 1), 0xffe08a, 0, 19, 16.6), ...[-12, -4, 4, 12].flatMap(z => [-1, 1].map(s => p(ball(1.5, 6), CHROME, s * 15.4, 13, z)))], { metalness: 0.3 }); m.material.emissive.set(0x2a0a10); return m; };
export const duckBarrel = () => smooth('duck.barrel', () => [-6, 6].flatMap(x => [p(lathe([[4, 0], [4, 14], [3, 16], [2.8, 34], [4, 35], [4, 41], [2.2, 41], [2.2, 36]], 14), DARK, x, 14, 12, { rx: Math.PI / 2 - 0.14 })]), { metalness: 0.4 });
/** The squeaker's valve in its belly: looks along +z. */
export const duckValve = () => { const m = smooth('duck.valve', () => [p(new THREE.TorusGeometry(19, 5, 10, 32), 0xd9a512), p(cyl(17, 17, 4, 28), RED, 0, 0, 0, { rx: Math.PI / 2 }), p(lathe([[10, 0], [9, 12], [11, 14], [11, 20], [6, 20], [6, 4]], 20), CHROME, 0, 0, 0, { rx: Math.PI / 2 }), p(cyl(6, 6, 1, 14), DARK, 0, 0, 19, { rx: Math.PI / 2 })]); m.material.emissive.set(0x5a0c06); return m; };
