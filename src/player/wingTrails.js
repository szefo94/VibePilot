/**
 * Wing-tip trails: two thin ribbons that hang in the air behind the plane and fade out.
 *
 * Each is one triangle strip. The tips' last positions are stored; the vertex shader widens the line into a ribbon that
 * faces the camera and fades it by age, so a frame only shifts the positions along.
 */
import { scene } from '../core/scene.js';
import { plane } from './plane.js';

// --- Wing Trails ---
const TRAIL_LENGTH = 70;
const _trailTip = new THREE.Vector3();
export const _wingTipL = new THREE.Vector3(-6, 0.1, -0.75);
export const _wingTipR = new THREE.Vector3(6, 0.1, -0.75); // wings spread (other players' planes); the own plane's move: player/surfaces.js
export const _rotFwd = new THREE.Vector3();
const CONTRAIL = [0.80, 0.93, 1.0]; // the default white-blue

const ribbonShader = {
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
        attribute vec3 along; attribute vec2 side; // the line's direction here; which edge (−1, 1) and age (0 new … 1 old)
        varying float vAge; varying float vEdge;
        void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vec3 dir = (modelViewMatrix * vec4(along, 0.0)).xyz, across = cross(dir, mv.xyz);
            float l = length(across);
            mv.xyz += (l > 1e-5 ? across / l : vec3(0.0)) * side.x * (0.16 + 0.42 * side.y);
            vAge = side.y; vEdge = side.x;
            gl_Position = projectionMatrix * mv;
        }`,
    fragmentShader: /* glsl */`
        uniform vec3 uColor;
        varying float vAge; varying float vEdge;
        void main() { gl_FragColor = vec4(uColor, pow(1.0 - vAge, 1.6) * (1.0 - vEdge * vEdge) * 0.75); }`,
};
/** A ribbon: `pts` is its mesh (the name the input, the paint and the tests know it by). */
export function createRibbon(color = CONTRAIL) {
    const n = TRAIL_LENGTH, positions = new Float32Array(n * 6), along = new Float32Array(n * 6), side = new Float32Array(n * 4), index = [];
    for (let i = 0; i < n; i++) {
        side.set([-1, i / (n - 1), 1, i / (n - 1)], i * 4);
        if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('along', new THREE.BufferAttribute(along, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('side', new THREE.BufferAttribute(side, 2));
    geo.setIndex(index);
    geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({ ...ribbonShader, uniforms: { uColor: { value: new THREE.Color(...color) } } });
    const pts = new THREE.Mesh(geo, mat);
    pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 2;
    scene.add(pts);
    return { pts, positions, along, count: 0 };
}
/** Add the newest point; the others move one place back. */
export function feedRibbon(ribbon, { x, y, z }) {
    const p = ribbon.positions, a = ribbon.along;
    p.copyWithin(6, 0, (TRAIL_LENGTH - 1) * 6); a.copyWithin(6, 0, (TRAIL_LENGTH - 1) * 6);
    p[0] = p[3] = x; p[1] = p[4] = y; p[2] = p[5] = z;
    if (ribbon.count) for (const k of [0, 3]) { a[k] = x - p[6]; a[k + 1] = y - p[7]; a[k + 2] = z - p[8]; }
    ribbon.count = Math.min(ribbon.count + 1, TRAIL_LENGTH);
    const g = ribbon.pts.geometry;
    g.attributes.position.needsUpdate = g.attributes.along.needsUpdate = true;
    g.setDrawRange(0, Math.max(0, ribbon.count - 1) * 6);
}
export function updateWingTrail(trail, tipLocal) {
    _trailTip.copy(tipLocal);
    feedRibbon(trail, plane.localToWorld(_trailTip));
}
export const wingTrailL = createRibbon();
export const wingTrailR = createRibbon();
/** The trail's colour (a career cosmetic, player/paint.js): [r, g, b] 0..1; null = the default. */
export function setTrailColor(rgb) {
    const c = Array.isArray(rgb) && rgb.length === 3 ? rgb.map(Number) : CONTRAIL;
    for (const t of [wingTrailL, wingTrailR]) t.pts.material.uniforms.uColor.value.setRGB(...c);
}
