/**
 * The planetarium's moving pieces: the orrery, plaster meteors, a comet, a bear of stars and the old star projector. Models only, about
 * the origin with +z ahead; planetariumPlay.js says what they do.
 *
 *   planet(i)            a papier-mâché ball, painted (PLANETS in planetariumMap.js), Saturn's rings on it
 *   arm(i)               its brass arm: from the shaft (the origin) out along +z, down to the planet, a counterweight behind
 *   sun                  { ball, glow }: the lamp in the middle
 *   rock(size, iron)     size 0 … 2 of a plaster meteor, radius ROCK[size]; iron: one that no shot breaks
 *   comet()              { group, core, ice }
 *   BEAR, bear()         the Great Bear: `stars` where hers are, `lines` between them; → { group, figure, rods: [[a, b, mesh] …] }; star: one of them
 *   NOVA, nova()         the projector: { body, turn, head, lids, shutter }: the body with its legs, what turns on it, the front ball by itself; dustSheet
 *   hole()               { group, disc, halo }: a black hole; ray: a beam of light, 1 long, along +z
 *   starShot, iceShot, planetShot   thrown shots (toys.js ownShot)
 * Baked once per kind and shared (toybox/models.js model), except what is painted. What can be shot is hit by the parts written here, its hull, and seen
 * as those of planetariumLooks.js, so more detail never changes what can be hit. Nothing three.js is built when this module loads.
 */
import { groundLevel } from '../../config.js';
import { profile } from '../../core/meshkit.js';
import { cushion, noise, tube as rod } from '../../world/roomKit.js';
import { ball, cyl, model, p } from '../models.js';
import { lit } from './planetariumLight.js';
import * as V from './planetariumLooks.js';
import { PLANETS, SUN } from './planetariumMap.js';
import { globe, greatBear, rings, solar, whirl } from './planetariumPaint.js';
import { hoop, n } from './planetariumShapes.js';
import { TAU } from './spaceKit.js';

const BRASS = 0xd9ab4c, STEEL = 0xb6c0c8, DARK = 0x262a33, NAVY = 0x2b3f6e, CREAM = 0xf3e8cf, RED = 0xcf4334, WHITE = 0xfbfaf4, PLASTER = 0xa79c8e, PLASTER2 = 0x8c8174, LENS = 0x9fe4ff, ROSE = 0xf2c0ac;
const front = { rx: Math.PI / 2 };
/** Hit by the parts of `hull` (null: by nothing), seen as `drawn()`; the lamps of the hall fall on it. */
function worn(key, hull, drawn, { emissive = 0, ...look } = {}) { const m = model(`planetarium.${key}`, hull ?? (() => [p(ball(1, 6), WHITE)]), drawn); Object.assign(m.material, look); if (emissive) m.material.emissive.set(emissive); lit(m.material, { key: 'look' }); if (!hull) m.userData.noHit = true; if (look.transparent) m.castShadow = false; return m; }

// --- The orrery ---
export function planet(i) {
    const o = PLANETS[i], g = new THREE.Group(), map = globe(i), m = new THREE.Mesh(new THREE.SphereGeometry(o.r, n(36 + o.r * 0.4), n(26 + o.r * 0.3)), lit(new THREE.MeshStandardMaterial({ map, color: 0xc8c8c8, roughness: 0.62, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.04 }), { key: 'planet' })); m.castShadow = true; g.add(m); g.userData.ball = m;
    if (o.ring) {
        const g2 = new THREE.RingGeometry(o.r + 6, o.ring, n(72), 1), U = g2.attributes.uv, P = g2.attributes.position; for (let k = 0; k < U.count; k++) U.setXY(k, 0.5 + P.getX(k) / (2 * o.ring), 0.5 + P.getY(k) / (2 * o.ring));
        const ring = new THREE.Mesh(g2, lit(new THREE.MeshStandardMaterial({ map: rings(), roughness: 0.7, side: THREE.DoubleSide, alphaTest: 0.4, emissive: 0x2a2010 }), { key: 'planet' })); ring.rotation.set(-Math.PI / 2 + 0.36, 0.2, 0); ring.castShadow = true; g.add(ring);
    }
    return g;
}
export const armY = i => 508 + (6 - i) * 11;
export const arm = i => { const o = PLANETS[i]; return worn(`arm${i}`, null, () => V.arm(armY(i), o.y + o.r - 3, o.orbit, o.r)); };
export function sun() {
    const map = solar(), m = new THREE.Mesh(new THREE.SphereGeometry(SUN.r, n(48), n(34)), new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.05 })); m.position.y = SUN.y + groundLevel;
    const rays = worn('sun.rays', null, () => V.rays(SUN.r), { side: THREE.DoubleSide, emissive: 0x3a2408 }); m.add(rays); return { ball: m, rays };
}

// --- Meteors and the comet ---
export const ROCK = Object.freeze([13, 24, 42]);
const lump = (r, seed, detail = 3) => { const g = new THREE.SphereGeometry(r, 10 + detail * 5, 8 + detail * 4), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / r, y = P.getY(i) / r, z = P.getZ(i) / r, k = 0.86 + 0.26 * noise(x * 2.2 + seed * 7 + 9, y * 2.2 + z * 1.6 + 9) + 0.06 * noise(x * 7 + 20, z * 7 + y * 5 + 20); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k * 0.92, P.getZ(i) * k); } g.computeVertexNormals(); return g; };
export const rock = (size, iron = false) => worn(`rock${size}${iron}`, () => { const r = ROCK[size], n = 5 + size * 3; return [p(lump(r, size), iron ? 0x7b8492 : PLASTER), ...Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + 0.5) / n, a = i * 2.4, q = Math.sqrt(1 - y * y), k = r * (0.14 + 0.09 * (i % 3)); return p(new THREE.TorusGeometry(k, k * 0.36, 7, 16), iron ? 0xa3aebc : PLASTER2, Math.cos(a) * q * r * 0.93, y * r * 0.87, Math.sin(a) * q * r * 0.93, { ry: Math.PI / 2 - a, rx: -Math.asin(y), order: 'YXZ' }); })]; }, () => V.rock(ROCK[size], size, iron));
export function comet() {
    const group = new THREE.Group(), core = worn('comet.core', () => [p(lump(23, 5), 0x6a5a52), ...[-1, 1].map(s => p(ball(5.4, 12), WHITE, s * 8, 6, 19)), ...[-1, 1].map(s => p(ball(2.6, 10), DARK, s * 8, 6, 24)), ...[-1, 1].map(s => p(cushion(12, 3, 4, 1.2), DARK, s * 8, 13, 20, { rz: -s * 0.4 }))], V.core);
    const ice = worn('comet.ice', () => [p(lump(37, 3), 0xbfeaff), ...Array.from({ length: 16 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 16, a = i * 2.4, q = Math.sqrt(1 - y * y); return p(new THREE.ConeGeometry(6, 22, 5), 0xe4f8ff, Math.cos(a) * q * 38, y * 36, Math.sin(a) * q * 38, { rz: -Math.PI / 2 + Math.asin(y), ry: -a, order: 'YZX' }); })], V.ice, { transparent: true, opacity: 0.74, emissive: 0x2a5a78 }); group.add(core, ice); return { group, core, ice };
}

// --- The Great Bear ---
export const BEAR = Object.freeze({ stars: [[-182, 62], [-134, 58], [-92, 40], [-44, 28], [46, 44], [58, -22], [-30, -34]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]], mouth: [0, 24, 150] });
/** Her outline, as it is traced on the picture. */
const outline = ctx => { ctx.beginPath(); ctx.moveTo(-188, 66); ctx.quadraticCurveTo(-120, 72, -78, 52); ctx.quadraticCurveTo(-10, 74, 54, 60); ctx.quadraticCurveTo(76, 72, 84, 60); ctx.quadraticCurveTo(92, 78, 104, 66); ctx.quadraticCurveTo(106, 58, 120, 50); ctx.lineTo(152, 34); ctx.quadraticCurveTo(164, 24, 150, 16); ctx.lineTo(116, 12); ctx.quadraticCurveTo(92, 0, 84, -22); ctx.lineTo(96, -78); ctx.lineTo(112, -96); ctx.lineTo(74, -98); ctx.lineTo(60, -40); ctx.lineTo(34, -46); ctx.lineTo(30, -92); ctx.lineTo(42, -104); ctx.lineTo(4, -104); ctx.lineTo(4, -48); ctx.lineTo(-34, -48); ctx.lineTo(-30, -92); ctx.lineTo(-16, -106); ctx.lineTo(-58, -106); ctx.lineTo(-62, -50); ctx.lineTo(-80, -90); ctx.lineTo(-68, -102); ctx.lineTo(-106, -100); ctx.lineTo(-98, -30); ctx.quadraticCurveTo(-106, 10, -92, 30); ctx.quadraticCurveTo(-130, 48, -188, 56); ctx.closePath(); };
export function bear() {
    const group = new THREE.Group(), map = greatBear(outline);
    const figure = new THREE.Mesh(new THREE.PlaneGeometry(1024 / 2.5, 640 / 2.5), new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); figure.rotation.y = -Math.PI / 2; figure.position.set(0, -8, 1024 / 5 - 560 / 2.5); figure.userData.noHit = true; group.add(figure);
    const rods = BEAR.lines.map(([a, b], i) => { const [z0, y0] = BEAR.stars[a], [z1, y1] = BEAR.stars[b], l = Math.hypot(z1 - z0, y1 - y0), m = worn(`bear.line${i}`, () => [p(cyl(1.5, 1.5, l, 7), 0xdcecff)], () => V.link(l)); m.position.set(0, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.x = Math.atan2(z1 - z0, y1 - y0); m.userData.noHit = true; m.castShadow = false; group.add(m); return [a, b, m]; });
    return { group, figure, rods };
}
const point = (R, r, d, n = 5) => profile(Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * TAU + Math.PI / 2, k = i % 2 ? r : R; return [Math.cos(a) * k, Math.sin(a) * k]; }), d, 1.2);
export const star = () => worn('star', () => [p(point(19, 9, 9), 0xffe89a), p(ball(8, 14), 0xffffff)], () => V.star(20.2, 9.6, 8.4));

// --- Professor Nova ---
export const NOVA = Object.freeze({ y: 150, reach: 78, r: 42, neck: 34 });
export function nova() {
    const body = new THREE.Group(), turn = new THREE.Group(), head = new THREE.Group(), { y: Y, reach: L, r: R } = NOVA, holes = (k, z) => Array.from({ length: 34 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 34, a = i * 2.4, q = Math.sqrt(1 - y * y); return z && Math.cos(a) * q > 0.62 ? null : p(cyl(3.4, 4.6, 5, 10), i % 4 ? LENS : BRASS, Math.sin(a) * q * k, y * k, Math.cos(a) * q * k, { rx: Math.acos(y), ry: a, order: 'YXZ' }); }).filter(Boolean);
    body.add(worn('nova.legs', () => [p(cyl(76, 82, 14, 40), DARK, 0, 7), p(cyl(58, 58, 70, 36), STEEL, 0, -35), ...[-14, -34, -54].map(y => p(new THREE.TorusGeometry(58, 2, 6, 40), BRASS, 0, y, 0, front)), p(cyl(70, 70, 3, 40), BRASS, 0, 15), ...[-1, 1].flatMap(s => [p(rod([[s * 62, 14, -34], [s * 52, 80, -16], [s * 38, Y, 0]], 6.4, 12, 10), NAVY), p(rod([[s * 62, 14, 34], [s * 52, 80, 16], [s * 38, Y, 0]], 6.4, 12, 10), NAVY), p(cushion(9, 12, 60, 3), BRASS, s * 53, 78, 0), p(cyl(17, 17, 12, 24), BRASS, s * 38, Y, 0, { rz: Math.PI / 2 }), p(ball(6, 12), RED, s * 47, Y, 0)]), p(cyl(9, 12, 60, 18), DARK, 0, 44), p(cushion(34, 24, 22, 4), CREAM, 0, 30, 58), p(cyl(4, 4, 4, 12), RED, -8, 33, 70, front), p(cyl(4, 4, 4, 12), 0x5fc060, 8, 33, 70, front)], () => V.stand(NOVA)), turn);
    turn.position.y = Y; turn.add(worn('nova.cage', () => [p(cyl(27, 27, 40, 28), NAVY, 0, 0, 0, front), p(cyl(29, 29, 6, 28), BRASS, 0, 0, 18, front), p(cyl(29, 29, 6, 28), BRASS, 0, 0, -18, front), ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return p(cyl(2.2, 2.2, 2 * L - 30, 8), STEEL, Math.sin(a) * 23, Math.cos(a) * 23, 0, front); }), p(ball(R, 30), DARK, 0, 0, -L), p(new THREE.TorusGeometry(R, 3, 8, 40), BRASS, 0, 0, -L), ...holes(R).map(q => ({ ...q, t: { ...q.t, z: q.t.z - L } })), ...[-1, 1].flatMap(s => [p(cyl(11, 13, 26, 20), STEEL, s * 30, 0, 0, { rz: Math.PI / 2 })]), ...[-1, 1].map(s => p(profile([[0, 0], [20, 12], [20, -12]], 7, 2), RED, 0, -26, 38, { rz: s > 0 ? 0 : Math.PI })), p(ball(6, 12), BRASS, 0, -26, 42)], () => V.barrel(NOVA)));
    // The front ball: two big lenses for eyes, brass spectacles, a moustache of brush, and the hat of his office
    head.add(worn('nova.head', () => [p(ball(R, 32), NAVY), p(new THREE.TorusGeometry(R, 2.6, 8, 40), BRASS, 0, 0, 0, { ry: Math.PI / 2 }), ...holes(R, true), ...[-1, 1].flatMap(s => [p(cyl(14, 15, 12, 26), BRASS, s * 16, 7, 35, front), p(ball(12, 22), WHITE, s * 16, 7, 38, { sz: 0.6 }), p(ball(6.4, 16), 0x3a8fd0, s * 15, 7, 43.4, { sz: 0.5 }), p(ball(3.4, 12), DARK, s * 14.6, 7, 46), p(profile([[0, 0], [10, 6], [24, 4], [30, 12], [26, -4], [12, -8]], 7, 2), WHITE, s * 2, -14, 41, { ry: s > 0 ? 0 : Math.PI, rz: 0.05 }), p(ball(4.4, 10), ROSE, s * 27, -6, 31)]), p(cushion(9, 3, 4, 1), BRASS, 0, 9, 44), p(ball(6, 14), ROSE, 0, -4, 43), p(cyl(27, 30, 16, 30), DARK, 0, 40, -2), p(cushion(74, 5, 74, 2), DARK, 0, 50, -2, { ry: 0.5 }), p(ball(4, 10), BRASS, 0, 54, -2), p(rod([[0, 54, -2], [28, 54, 18], [40, 40, 26], [41, 26, 26]], 1.3, 14, 6), BRASS), p(cyl(2, 5, 14, 10), BRASS, 41, 20, 26)], () => V.face(NOVA)));
    const lids = worn('nova.lids', () => [-1, 1].map(s => p(new THREE.SphereGeometry(13.4, 20, 10, 0, TAU, 0, Math.PI * 0.42), BRASS, s * 16, 7, 38, { rx: 0.5, sz: 0.7 })), V.lids, { side: THREE.DoubleSide }); head.add(lids);
    const shutter = worn('nova.shutter', null, () => V.shutter(R), { side: THREE.DoubleSide }); head.add(shutter);
    return { body, turn, head, lids, shutter };
}
/** An old sheet over him, against the dust; its hem on the floor. */
export const dustSheet = () => worn('sheet', null, V.sheet, { side: THREE.DoubleSide });

export function hole() {
    const group = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(34, n(36), n(26)), new THREE.MeshBasicMaterial({ color: 0x000002, fog: false })), glow = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false };
    const disc = new THREE.Mesh(new THREE.RingGeometry(32, 150, n(72)), new THREE.MeshBasicMaterial({ map: whirl(), ...glow })), U = disc.geometry.attributes.uv, P = disc.geometry.attributes.position; for (let i = 0; i < U.count; i++) U.setXY(i, 0.5 + P.getX(i) / 300, 0.5 + P.getY(i) / 300); disc.rotation.x = -Math.PI / 2 + 0.3;
    // The light that bends round it: a thin bright ring and the glow outside it, always turned to the eye
    const halo = new THREE.Mesh(hoop(35.4, 1.1, 6, 72), new THREE.MeshBasicMaterial({ color: 0xffe6bc, fog: false })), soft = new THREE.RingGeometry(35, 62, n(60), 3), S = soft.attributes.position, col = []; for (let i = 0; i < S.count; i++) { const k = Math.max(0, 1 - (Math.hypot(S.getX(i), S.getY(i)) - 35) / 27) ** 2.4; col.push(0.95 * k, 0.55 * k, 0.5 * k); } soft.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); halo.add(new THREE.Mesh(soft, new THREE.MeshBasicMaterial({ vertexColors: true, ...glow })));
    group.add(core, disc, halo); return { group, disc, halo };
}
/** A beam with a bright heart and soft sides; planetariumPlay.js sets its `opacity`. */
export const ray = i => {
    const opacity = { value: 0.5 }, m = new THREE.Mesh(new THREE.CylinderGeometry(9, 3, 1, n(16), 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
        uniforms: { uOpacity: opacity, uColor: { value: new THREE.Color([0xff7ad0, 0x7ae0ff, 0xffe07a][i % 3]) } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'varying vec3 vN, vAt; varying float vK; void main() { vec3 q = normal; q.z = 0.0; vN = normalMatrix * q; vec4 mv = modelViewMatrix * vec4(position, 1.0); vAt = -mv.xyz; vK = position.z; gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform float uOpacity; uniform vec3 uColor; varying vec3 vN, vAt; varying float vK; void main() { float k = abs(dot(normalize(vN), normalize(vAt))); gl_FragColor = vec4(mix(uColor, vec3(1.0), k * k * 0.5) * (0.3 + 0.9 * k), uOpacity * (1.15 - 0.4 * vK)); }',
    })); m.onBeforeRender = () => { opacity.value = m.material.opacity; m.material.uniformsNeedUpdate = true; }; m.userData.noHit = true; return m;
};
export const starShot = () => worn('shot.star', () => [p(point(1.3, 0.55, 0.6), 0xffe070)], () => V.star(1.4, 0.62, 0.6));
export const iceShot = () => worn('shot.ice', () => [p(new THREE.ConeGeometry(0.6, 1.8, 5), 0xd4f4ff, 0, 0.5), p(new THREE.ConeGeometry(0.6, 0.9, 5), 0xa8e4ff, 0, -0.8, 0, { rx: Math.PI })], V.icicle);
export const planetShot = i => { const o = PLANETS[i % PLANETS.length]; return worn(`shot.planet${i % PLANETS.length}`, () => [p(ball(1, 16), o.color), p(new THREE.TorusGeometry(0.97, 0.12, 6, 24), o.color, 0, 0, 0, front), ...(o.ring ? [p(new THREE.TorusGeometry(1.6, 0.16, 6, 28), 0xcdb27a, 0, 0, 0, { rx: 1.3 })] : [])], () => V.thrown(o)); };
