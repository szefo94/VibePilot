/**
 * What moves in the burning field (rooms/wheat*.js), put together in code.
 *
 *   lady()       Lady Midday: { root, body, arms, sickle, hair, eyes, brows, mouth, skirt, shadow, glow(k) }. 118 high, her feet do not touch the ground
 *   whirl()      the whirlwind she can be: { root, spin(t, wet) }: wet 0 fire … 1 water
 *   quail(i)     { root, legs }: i 0 is grown up, the others are chicks
 *   sheaf()      the last one, 1 … : { root, ribbon }
 *   tufts()      the wheat of one cell (CELL × CELL) · weeds()   a bunch of the meadow's dry grass
 *   flag()       a stake with a small flag: { root, cloth }
 * Nothing three.js is built when this module loads.
 */
import { canvasTexture, cushion, tube } from '../../world/roomKit.js';
import { ball, cyl, p } from '../models.js';
import { swaying, weedGeo, wheatGeo } from './fieldModels.js';
import { smooth as kit } from './spaceKit.js';

const smooth = kit('wheat'), TAU = Math.PI * 2, LINEN = 0xfbf6e6, STRAW = 0xe9c04e, SKIN = 0xf3cfa4, RED = 0xd8342c, BLUE = 0x3f6fd0, DARK = 0x2a1c14, STEEL = 0xc6d0d8;
const lathe = (points, n = 36) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const hung = (parent, mesh, x = 0, y = 0, z = 0) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };

export function lady() {
    const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), hair = new THREE.Group(); root.add(body);
    const skirt = hung(body, smooth('lady.skirt', () => [
        p(lathe(Array.from({ length: 15 }, (_, k) => { const u = k / 14; return [7.4 + 27 * (1 - u) ** 1.7, 6 + 50 * u]; })), LINEN),
        ...[[31.5, 7, 1.5, RED], [27.8, 11.5, 1, BLUE], [26, 14, 1, STRAW]].map(([r, y, w, c]) => p(new THREE.TorusGeometry(r, w, 8, 44), c, 0, y, 0, { rx: Math.PI / 2 })), // embroidery round the hem
        ...Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU; return p(ball(1.7, 8), i % 2 ? RED : BLUE, Math.sin(a) * 22.8, 19, Math.cos(a) * 22.8); }),
    ], { roughness: 0.85 }));
    body.add(smooth('lady.top', () => [p(cushion(18, 25, 12, 5), 0xc23b34, 0, 67), p(cushion(12, 24, 12.6, 4), LINEN, 0, 68), p(new THREE.TorusGeometry(7.8, 1.8, 8, 26), STRAW, 0, 56, 0, { rx: Math.PI / 2 }), ...[-1, 1].map(s => p(ball(6.4, 16), LINEN, s * 11, 77, 0, { sy: 0.9 })), p(cyl(3, 3.6, 9, 14), SKIN, 0, 83), ...[0, 1, 2].map(k => p(new THREE.TorusGeometry(4.4 + k * 0.9, 1, 7, 22), RED, 0, 81.4 - k * 1.7, 0.6, { rx: Math.PI / 2 }))], { roughness: 0.75 }));
    head.position.set(0, 94, 0); body.add(head); head.add(hair);
    head.add(smooth('lady.head', () => [p(ball(10, 22), SKIN, 0, 0, 0, { sy: 1.12 }), p(ball(1.7, 10), 0xe8b48a, 0, -1.4, 10), ...[-1, 1].map(s => p(ball(2.6, 10), 0xf0a888, s * 5.6, -3.4, 7.4, { sz: 0.4 })),
        // The wreath: ears of wheat, poppies and cornflowers
        ...Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return p(new THREE.ConeGeometry(1.7, 11, 6), [STRAW, 0xf3d271, 0xd6a93a][i % 3], Math.sin(a) * 11.4, 9.6, Math.cos(a) * 11.4, { rx: 0.55 * Math.cos(a), rz: -0.55 * Math.sin(a) }); }), ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU + 0.2; return p(ball(i % 2 ? 2.9 : 2.3, 10), i % 2 ? RED : BLUE, Math.sin(a) * 11.6, 6.6, Math.cos(a) * 11.6); })]));
    hair.add(smooth('lady.hair', () => [p(ball(11.2, 20), STRAW, 0, 1.4, -2.2, { sy: 1.08 }), ...Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * 3.3 + Math.PI, x = Math.sin(a), z = Math.cos(a); return p(tube([[x * 9, 3, z * 9], [x * 13, -14, z * 12], [x * 13 + Math.sin(i * 2) * 3, -34, z * 15], [x * 17, -52 - i % 3 * 5, z * 19]], 2.5 - i % 2 * 0.5, 14, 7), [STRAW, 0xf2cf66, 0xdaab38][i % 3]); })], { roughness: 0.55 }));
    const eyes = [-1, 1].map(s => hung(head, smooth('lady.eye', () => [p(ball(2.7, 14), 0xffffff, 0, 0, 0, { sz: 0.5 }), p(ball(1.7, 12), 0xf08a1c, 0, -0.1, 0.9, { sz: 0.5 }), p(ball(0.8, 8), DARK, 0, -0.1, 1.6, { sz: 0.5 })]), s * 3.9, 1.4, 8.6)), brows = [-1, 1].map(s => hung(head, smooth('lady.brow', () => [p(cushion(6, 1.3, 1.6, 0.6), 0xa87420)]), s * 4, 5.2, 9.3)), mouth = hung(head, smooth('lady.mouth', () => [p(ball(2.4, 12), 0x8a2a24, 0, 0, 0, { sz: 0.4 })]), 0, -5.2, 8.7);
    const arms = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 12, 77, 0); g.add(smooth('lady.arm', () => [p(cyl(3.2, 5.6, 25, 14), LINEN, 0, -13), p(new THREE.TorusGeometry(5, 1, 7, 20), RED, 0, -24, 0, { rx: Math.PI / 2 }), p(cyl(2.1, 2.1, 9, 10), SKIN, 0, -28), p(ball(3, 12), SKIN, 0, -33)])); body.add(g); return g; });
    const sickle = hung(arms[0], smooth('lady.sickle', () => [p(cyl(1.5, 1.7, 13, 10), 0x7a4c2a, 0, 0, 0), p(new THREE.TorusGeometry(15, 1.5, 7, 34, 3.9).scale(1, 1, 0.45), STEEL, 0, 21, 0, { rz: -1.9, ry: Math.PI / 2 })], { metalness: 0.35, roughness: 0.3 }), 0, -34, 2); sickle.rotation.x = Math.PI / 2;
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(38, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a1006, transparent: true, opacity: 0.62, depthWrite: false })); shadow.position.y = 1.6; shadow.renderOrder = 3; shadow.userData.noHit = true; root.add(shadow);
    const mats = []; root.traverse(o => { if (!o.isMesh || o === shadow) return; o.material = o.material.clone(); o.material.emissive.setHex(0xffb040); o.userData.noHit = true; mats.push(o.material); });
    /** 0 as she is … 1 white-hot; `see` 1 solid … 0 gone. */
    const glow = (k, see = 1) => { root.visible = see > 0.02; for (const m of mats) { m.emissiveIntensity = 0.55 * k; const through = see < 0.99; if (m.transparent !== through) { m.transparent = through; m.needsUpdate = true; } m.opacity = see; } }; glow(0);
    return { root, body, head, arms, sickle, hair, eyes, brows, mouth, skirt, shadow, glow };
}

export function whirl() {
    const root = new THREE.Group(), map = canvasTexture(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 30; i++) { const y = (i * 61) % h, x = (i * 97) % w, l = 90 + (i * 37) % 120; for (const o of [0, -w]) { const g = c.createLinearGradient(x + o, 0, x + o + l, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.6, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = g; c.lineWidth = 5 + i % 4 * 4; c.beginPath(); c.moveTo(x + o, y); c.lineTo(x + o + l, y - 26); c.stroke(); } } }, [2, 1]);
    const HOT = [0xffd25a, 0xff8a2a, 0xf04a1a], COLD = [0xe8fbff, 0x7fd0f4, 0x3a8fd0], a = new THREE.Color(), b = new THREE.Color();
    const cones = [0, 1, 2].map(k => { const m = new THREE.Mesh(new THREE.CylinderGeometry(30 + k * 13, 7 + k * 5, 128 - k * 14, 30, 8, true).translate(0, 64 - k * 7, 0), new THREE.MeshBasicMaterial({ map: map.clone(), color: HOT[k], transparent: true, opacity: 0.85 - k * 0.16, depthWrite: false, side: THREE.DoubleSide })); m.material.map.needsUpdate = true; m.userData.noHit = true; m.renderOrder = 3 + k; root.add(m); return m; });
    return { root, spin(t, wet) { cones.forEach((m, k) => { m.material.map.offset.x = -t * (0.014 + 0.005 * k); m.rotation.z = 0.06 * Math.sin(t * 0.05 + k); m.rotation.x = 0.06 * Math.cos(t * 0.043 + k); m.position.x = Math.sin(t * 0.09 + k * 2) * 3; m.material.color.copy(a.setHex(HOT[k])).lerp(b.setHex(COLD[k]), wet); }); } };
}

export function quail(i) {
    const root = new THREE.Group(), chick = i > 0, tone = chick ? 0xd9a95c : 0x9a6a3c;
    root.add(smooth(`quail${chick}`, () => [p(ball(8, 16), tone, 0, 11, 0, { sz: 1.3, sy: 0.95 }), p(ball(4.8, 14), chick ? 0xe6bf78 : 0x7c5230, 0, 19, 8), p(new THREE.ConeGeometry(1.2, 4, 7), 0x5a4630, 0, 18.6, 13.6, { rx: Math.PI / 2 }), p(ball(5, 12), 0xe9d2a4, 0, 9, 5.4), ...[-1, 1].flatMap(s => [p(ball(5.6, 12), chick ? 0xc08c44 : 0x80552e, s * 5, 12, -1, { sx: 0.42, sz: 1.35 }), p(ball(1, 7), 0x15100c, s * 3.7, 20.4, 10.6), p(cushion(1, 1.2, 6, 0.4), 0xf6e8c6, s * 3.6, 22.6, 8.6)]), ...[-1, 0, 1].map(k => p(cushion(1.1, 1, 14, 0.4), 0xf0dcae, k * 3, 18.2 - Math.abs(k) * 0.8, -3, { rx: 0.12 })), p(cushion(6, 2, 7, 1), 0x6e4828, 0, 11, -11, { rx: -0.3 })], { roughness: 0.9 }));
    const legs = [-1, 1].map(s => hung(root, smooth('quail.leg', () => [p(cyl(0.7, 0.7, 6, 6), 0xd89a50, 0, -3), p(cushion(3, 0.8, 4.4, 0.3), 0xd89a50, 0, -6, 1)]), s * 3, 6.4, 0)); root.scale.setScalar(chick ? 0.62 : 1.15); return { root, legs };
}

export function sheaf() {
    const root = new THREE.Group(), stalks = smooth('sheaf', () => { const out = []; for (let i = 0; i < 74; i++) { const a = i * 2.4, q = 15 * Math.sqrt(i / 74), x = Math.sin(a) * q, z = Math.cos(a) * q, k = 0.62, w = 1.55, h = 44 + (i * 7) % 9; out.push(p(tube([[x * 1.25, 0, z * 1.25], [x * k, 25, z * k], [x * w, h, z * w]], 0.75, 8, 5), [STRAW, 0xdcb044, 0xf0cc62][i % 3]), p(new THREE.ConeGeometry(1.9, 11, 6), [0xf0c850, 0xd9a838][i % 2], x * w * 1.06, h + 5, z * w * 1.06, { rx: z * 0.02, rz: -x * 0.02 })); } return out; }, { roughness: 0.8 }); root.add(stalks);
    const ribbon = new THREE.Group(); ribbon.position.y = 25; ribbon.add(smooth('sheaf.ribbon', () => [p(new THREE.TorusGeometry(11, 2.1, 9, 34), RED, 0, 0, 0, { rx: Math.PI / 2 }), ...[-1, 1].flatMap(s => [p(new THREE.TorusGeometry(5, 1.7, 8, 22), RED, s * 5.6, 2, 12.4, { ry: s * 0.4 }), p(cushion(3, 17, 1.2, 0.5), 0xb8241e, s * 4, -8, 12.8, { rz: s * 0.24 })]), p(ball(3, 12), 0xf0503c, 0, 1, 13)])); ribbon.visible = false; root.add(ribbon);
    root.traverse(o => { o.userData.noHit = true; }); return { root, stalks, ribbon };
}

/** Some geometries as one, each moved by [x, z]. */
function together(list) {
    const P = [], N = []; for (const [geo, x, z] of list) { const a = geo.attributes.position, b = geo.attributes.normal; for (let i = 0; i < a.count; i++) { P.push(a.getX(i) + x, a.getY(i), a.getZ(i) + z); N.push(b.getX(i), b.getY(i), b.getZ(i)); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
export const tufts = () => together([[wheatGeo(), -5, -5], [wheatGeo(), 5, 5], [wheatGeo(), 6, -6]]), weeds = () => weedGeo();
export function flag() {
    const root = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 46, 8).translate(0, 23, 0), new THREE.MeshStandardMaterial({ color: 0xe8d8b0 })), cloth = new THREE.Mesh(new THREE.PlaneGeometry(20, 13).translate(10, 0, 0), new THREE.MeshStandardMaterial({ color: 0xe8402f, side: THREE.DoubleSide })); cloth.position.y = 38; pole.castShadow = true; root.add(pole, cloth); pole.userData.noHit = cloth.userData.noHit = true; return { root, cloth };
}
/** Wheat that sways, and is dark where somebody's shadow falls on it: `shade` holds x, z, how wide, how dark. */
export const shaded = (sway, shade) => { const sways = swaying(sway); return s => {
    sways(s); s.uniforms.uShade = shade; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uShade;\nvarying float vShade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShade = 1.0 - uShade.w * (1.0 - smoothstep(uShade.z * 0.7, uShade.z, distance(uShade.xy, instanceMatrix[3].xz + position.xz)));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShade;').replace('#include <opaque_fragment>', 'outgoingLight *= vShade;\n#include <opaque_fragment>');
}; };
