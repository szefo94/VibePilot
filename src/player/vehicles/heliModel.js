/**
 * The toy rescue helicopter, red and white, as a child would unwrap it: moulded plastic, rivets, a sticker with its number.
 *
 *   heliModel()   { group, rotor, tail, chin }: the machine about its middle with its nose at +z; rotor turns about y, the tail
 *                 rotor about x, the chin gun by itself. Skids at −BELLY − 1
 *   ropeModel()   the winch's line, 1 long, from the origin down
 *   BELLY, ROTOR  its size, as heli.js collides with it
 * Nothing three.js is built when this module loads.
 */
import { bake, kitMaterial, part, profile } from '../../core/meshkit.js';
import { cushion, tube } from '../../world/roomKit.js';

const RED = 0xd62f2a, WHITE = 0xf5f2ea, BLUE = 0x1f3f78, DARK = 0x24262c, STEEL = 0xb8c0c8, YELLOW = 0xf3bd2b, GLASS = 0x8fd0ea, TAU = Math.PI * 2;
export const BELLY = 6, ROTOR = Object.freeze({ r: 11, y: 5.6 });
const cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, n = 18) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
const p = (geo, color, x = 0, y = 0, z = 0, t = {}) => part(geo, color, { x, y, z, ...t });

/** A body of rings along z: [z, half width, half height, middle height] each. */
function fuselage(rings, n = 24) {
    const pos = [], index = [];
    for (const [z, w, h, y] of rings) for (let i = 0; i < n; i++) { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), f = 0.82; pos.push(Math.sign(c) * Math.abs(c) ** f * w, y + Math.sign(s) * Math.abs(s) ** f * h, z); }
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; index.push(a, b, a + n, b, b + n, a + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
const mesh = (parts, look = {}) => { const m = new THREE.Mesh(bake(parts), kitMaterial({ flatShading: false, roughness: 0.34, metalness: 0.06, ...look })); m.castShadow = true; return m; };

export function heliModel() {
    const group = new THREE.Group();
    const RINGS = [[7.6, 0.2, 0.2, -1.4], [7.1, 1.3, 1.1, -1.4], [5.8, 2.3, 2.1, -1.0], [3.6, 3.0, 3.1, -0.3], [0.6, 3.2, 3.5, 0], [-2.4, 2.9, 3.2, 0.2], [-4.6, 1.9, 2.1, 0.9], [-6, 1.05, 1.15, 1.5], [-13.4, 0.55, 0.6, 2.1], [-13.8, 0.1, 0.1, 2.1]];
    const hull = fuselage(RINGS), pos = hull.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), z = pos.getZ(i); c.set(z < -11.6 ? WHITE : y < -1.1 ? WHITE : y < -0.55 && z > -5 ? BLUE : RED); col.push(c.r, c.g, c.b); }
    hull.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const parts = [part(hull, null)];
    // Gearbox and engine on its back, intakes and exhausts, the mast
    parts.push(p(cushion(3.4, 2.4, 7.4, 1, 0.3), RED, 0, 3.6, -0.6), p(cushion(2.2, 1.2, 3, 0.5), WHITE, 0, 4.9, -0.4), p(cyl(0.42, 0.6, 1.6, 12), STEEL, 0, 5.2, 0));
    for (const s of [-1, 1]) parts.push(p(cyl(0.7, 0.7, 0.6), DARK, s * 1.05, 3.7, 3.2, { rx: Math.PI / 2 }), p(cyl(0.5, 0.62, 1.6), STEEL, s * 1.5, 3.9, -4.2, { rx: Math.PI / 2, rz: 0 }));
    // Tail: fin, stabiliser with end plates, gearbox
    parts.push(p(profile([[0, 0], [2.6, 0], [1.1, 5], [-0.7, 5]], 0.4, 0.1), RED, 0, 2.2, -13.6, { ry: -Math.PI / 2 + Math.PI, order: 'YXZ' }), p(cushion(7.2, 0.35, 1.7, 0.15), WHITE, 0, 2.2, -10.6), p(cyl(0.55, 0.55, 1.2, 12), DARK, 0.55, 4.8, -13.6, { rz: Math.PI / 2 }));
    for (const s of [-1, 1]) parts.push(p(cushion(0.35, 1.9, 1.9, 0.15), RED, s * 3.6, 2.4, -10.6));
    // Doors with rails, rivets along the seams, the winch on its arm over the right door
    for (const s of [-1, 1]) {
        parts.push(p(cushion(0.3, 3.4, 3.2, 0.14), WHITE, s * 3.1, -0.4, 0.2), p(cushion(0.24, 0.22, 7, 0.1), STEEL, s * 3.24, 1.5, -0.9), p(cushion(0.3, 0.3, 0.9, 0.1), DARK, s * 3.3, -0.6, 1.3));
        for (let i = 0; i < 9; i++) parts.push(p(ball(0.12, 6), STEEL, s * 3.12, -2.05 + (i % 2) * 0.02, 4 - i * 0.85));
        // Skids: two struts each and a rail bent up at the front
        parts.push(p(tube([[s * 3.9, -6.6, -4.4], [s * 3.9, -6.6, 0], [s * 3.9, -6.6, 4], [s * 3.9, -6.2, 5.6], [s * 3.9, -5.1, 6.6]], 0.34, 22, 8), DARK));
        for (const z of [-2.6, 2.8]) parts.push(p(tube([[s * 1.6, -2.8, z], [s * 2.8, -4, z], [s * 3.9, -6.5, z]], 0.26, 8, 7), STEEL));
    }
    parts.push(p(cyl(0.62, 0.62, 1.7, 14), YELLOW, 0, -3.7, 0, { rz: Math.PI / 2 }), p(cyl(0.3, 0.3, 2.4, 10), DARK, 0, -3.7, 0, { rz: Math.PI / 2 }));
    group.add(mesh(parts));
    // The canopy: two panes over the nose, a white frame between them
    const glass = fuselage([[7.0, 1.0, 0.8, -0.75], [5.9, 2.2, 1.6, -0.2], [3.8, 2.98, 2.5, 0.42], [2.2, 3.18, 2.7, 0.75]].map(([z, w, h, y]) => [z + 0.08, w, h, y]));
    const pane = mesh([p(glass, GLASS)], { roughness: 0.06, metalness: 0.25, emissive: 0x12303c }); group.add(pane);
    group.add(mesh([p(tube([[0, 0.2, 7.1], [0, 1.6, 5.8], [0, 3.05, 3.6], [0, 3.55, 2.2]], 0.2, 14, 6), WHITE), ...[-1, 1].map(s => p(ball(0.42, 10), YELLOW, s * 1.1, -2.3, 6.3))]));
    // The chin gun
    const chin = new THREE.Group(); chin.position.set(0, -3, 5.2); chin.add(mesh([p(ball(0.95, 14), DARK), p(cyl(0.24, 0.28, 3.6, 10), STEEL, 0.3, -0.1, 1.9, { rx: Math.PI / 2 }), p(cyl(0.24, 0.28, 3.6, 10), STEEL, -0.3, -0.1, 1.9, { rx: Math.PI / 2 }), p(cyl(0.6, 0.6, 0.4, 12), DARK, 0, -0.1, 3.5, { rx: Math.PI / 2 })])); group.add(chin);
    // Rotors: three blades with yellow tips, and the pale disc a turning rotor leaves in the eye
    const rotor = new THREE.Group(); rotor.position.y = ROTOR.y + 0.6;
    rotor.add(mesh([p(cyl(0.9, 1.1, 0.8, 14), DARK), ...[0, 1, 2].flatMap(i => { const a = i * TAU / 3, at = r => [Math.sin(a) * r, 0.1, Math.cos(a) * r, { ry: a }]; return [p(cushion(1.15, 0.2, 9.2, 0.1), 0x3a3d45, ...at(5.8)), p(cushion(1.17, 0.22, 1.1, 0.1), YELLOW, ...at(ROTOR.r - 1))]; })]));
    const blur = r => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), new THREE.MeshBasicMaterial({ color: 0xdfe6ee, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide })); m.userData.noHit = true; return m; };
    const disc = blur(ROTOR.r); disc.rotation.x = -Math.PI / 2; rotor.add(disc); group.add(rotor);
    const tail = new THREE.Group(); tail.position.set(1.25, 4.8, -13.6); tail.add(mesh([p(cushion(0.14, 4.6, 0.5, 0.06), 0x3a3d45), p(cushion(0.14, 0.5, 4.6, 0.06), 0x3a3d45)])); const td = blur(2.4); td.rotation.y = Math.PI / 2; tail.add(td); group.add(tail);
    group.scale.setScalar(1.05);
    return { group, rotor, tail, chin };
}

export function ropeModel() {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1, 5).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0xd8c08a, roughness: 0.9 }));
    m.userData.noHit = true; m.visible = false; m.frustumCulled = false; return m;
}
