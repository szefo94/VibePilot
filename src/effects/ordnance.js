/**
 * The look of what the planes drop and launch: one geometry each, in vertex colours, so a missile or a bomb is one draw call.
 *
 *   missileGeo(accent)   nose along +Y, 7.7 long: seeker head, colour bands, canards, tail fins, nozzle (cached per accent colour)
 *   bombGeo              nose along +Z: a low-drag bomb with a fuze, yellow band and boxed tail fins
 *   canisterGeo          nose along +Z: a napalm tank; shellGeo is the half of it that peels away
 *   motorFlame()         a missile's burning motor, tip along −Y from its own origin
 *
 * Visual only: hit radii and blast sizes are in config.js and combat/projectiles.js.
 */
import { bake, part } from '../core/meshkit.js';
import { gfxRoot } from '../core/scene.js';
import { offSeed } from '../core/offSeed.js';
import { markShared } from '../core/utils.js';

const lathe = (points, seg = 18) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const STEEL = 0xd9dad4, DARK = 0x24272b, BRASS = 0xc39a34, BROWN = 0x7c4526, OLIVE = 0x59633a, OLIVE_D = 0x3f4829, YELLOW = 0xe2b21c, ALU = 0xb9bec2;

/** A fin: a thin swept plate standing out from the body axis (Y), root chord `c`, tip chord `t`, from radius r0 to r1, its foot at y. */
function fin(r0, r1, y, c, t, sweep, turn) {
    const shape = new THREE.Shape([[r0, y], [r0, y + c], [r1, y + c - sweep], [r1, y + c - sweep - t]].map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
    return g.translate(0, 0, -0.025).rotateY(turn);
}
const cross = (color, turn, ...plate) => [0, 1, 2, 3].map(k => part(fin(...plate, turn + k * Math.PI / 2), color));
const cut = y => [[0, y], [0.001, y]]; // closes a lathe with a flat face

const missiles = new Map();
/** The missile in one accent colour (bands and fin tips); the seeker stays dark. */
export function missileGeo(accent = BRASS) {
    if (!missiles.has(accent)) missiles.set(accent, offSeed(() => markShared(bake([
        part(lathe([[0.24, -2.75], [0.3, -2.6], [0.3, 3.3], [0.27, 3.75]]), STEEL),
        part(lathe([[0.27, 3.75], [0.25, 4.05], [0.19, 4.5], [0.1, 4.82], [0.001, 4.95]]), DARK),
        part(lathe([[0.31, 2.5], [0.315, 2.52], [0.315, 2.72], [0.31, 2.74]]), accent),
        part(lathe([[0.31, 0.7], [0.315, 0.72], [0.315, 0.9], [0.31, 0.92]]), accent === BRASS ? BROWN : accent),
        part(lathe([[0.302, 1.7], [0.306, 1.71], [0.306, 1.76], [0.302, 1.77]]), DARK),
        part(lathe([...cut(-2.55), [0.2, -2.55], [0.24, -2.85], [0.26, -2.85], [0.26, -2.7]]), DARK),
        ...cross(STEEL, Math.PI / 4, 0.28, 0.88, 2.85, 0.6, 0.12, 0.42),
        ...cross(ALU, Math.PI / 4, 0.28, 1.12, -2.6, 1.35, 0.6, 0.7),
        ...cross(accent, Math.PI / 4, 1.12, 1.2, -2.6, 0.6, 0.5, 0.06),
    ]))));
    return missiles.get(accent);
}

/** Lay a model built along Y down along Z, nose forward. */
const forward = g => g.rotateX(Math.PI / 2);
export const [bombGeo, canisterGeo, shellGeo] = offSeed(() => {
    const bomb = bake([
        part(lathe([[0.2, -1.95], [0.42, -1.5], [0.72, -0.5], [0.82, 0.4], [0.78, 1.3], [0.6, 2.2], [0.34, 2.95], [0.16, 3.2]], 22), OLIVE),
        part(lathe([[0.795, 1.18], [0.8, 1.2], [0.75, 1.52], [0.74, 1.54]], 22), YELLOW),
        part(lathe([[0.16, 3.18], [0.15, 3.42], [0.07, 3.5], [0.001, 3.52]]), ALU),
        part(lathe([...cut(-2.1), [0.24, -2.1], [0.24, -1.8]]), DARK),
        part(new THREE.BoxGeometry(0.12, 0.7, 0.16), DARK, { z: 0.82, y: 0.35 }), // lugs
        ...cross(OLIVE_D, Math.PI / 4, 0.2, 1.22, -2.35, 1.5, 0.75, 0.65),
        ...[0, 1, 2, 3].map(k => part(new THREE.BoxGeometry(1.66, 0.5, 0.05).translate(0, -2.05, 0.83), OLIVE_D, { ry: k * Math.PI / 2 })), // the box round the tail
    ]);
    const tank = half => {
        const arc = half ? Math.PI : Math.PI * 2, skin = points => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), half ? 12 : 22, 0, arc);
        return bake([
            part(skin([[0.001, -2.7], [0.3, -2.4], [0.62, -1.4], [0.72, 0], [0.62, 1.4], [0.3, 2.4], [0.001, 2.7]]), ALU),
            part(skin([[0.7, 0.42], [0.715, 0.44], [0.69, 0.78], [0.675, 0.8]]), 0xb5231c),
            part(skin([[0.7, -0.5], [0.71, -0.48], [0.71, -0.42], [0.7, -0.4]]), DARK),
        ]);
    };
    return [bomb, tank(false), tank(true)].map(g => markShared(forward(g)));
});

/** Satin paint for all of them. */
export const ordnanceMaterial = offSeed(() => markShared(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 })));
const shellMaterial = offSeed(() => markShared(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide })));
export const shellMesh = () => new THREE.Mesh(shellGeo, shellMaterial);

const [flameGeo, flameMaterial] = offSeed(() => [
    markShared(new THREE.ConeGeometry(0.3, 1, 14, 5, true).rotateX(Math.PI).translate(0, -0.5, 0)),
    markShared(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: 'varying float vBack; varying vec3 vN; varying vec3 vE; void main() { vBack = -position.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'varying float vBack; varying vec3 vN; varying vec3 vE; void main() { float core = pow(abs(dot(normalize(vN), normalize(vE))), 1.3); vec3 c = mix(vec3(1.0, 0.95, 0.8), vec3(1.0, 0.42, 0.08), smoothstep(0.05, 0.6, vBack)); gl_FragColor = vec4(c * core * pow(1.0 - vBack, 1.2) * (1.0 + 0.4 * sin(vBack * 30.0)), 1.0); }',
    })),
]);
export function motorFlame() { const m = new THREE.Mesh(flameGeo, flameMaterial); m.renderOrder = 2; return m; }

// Compile these shaders with the first picture, not with the first shot: one tiny copy of each is drawn once
const warm = offSeed(() => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(bombGeo, ordnanceMaterial), shellMesh(), motorFlame());
    for (const m of g.children) { m.scale.setScalar(1e-5); m.frustumCulled = false; }
    gfxRoot.add(g);
    return g;
});
let drawn = 0;
/** Per drawn frame until the warm copies have been drawn. */
export function warmOrdnance() { if (drawn < 2 && ++drawn === 2) gfxRoot.remove(warm); }
