/**
 * Everything that flies as a streak of light — the player's cannon, enemy rounds, other pilots' tracers, burning
 * napalm gel — in one draw call.
 *
 * The game keeps its shots in lists of its own; streaks(list, style) says once how a list looks and drawShots() reads
 * them all per drawn frame. A shot needs `position` and `velocity`; optional: `under` (inside the ground) or `thrown` (a thing of its own, toybox/toys.js): not drawn,
 * `life` with style.life (its age: a young streak is still short), `muzzle` (where it left the gun, relative to its
 * path: the picture starts there and slides onto the path).
 */
import { offSeed } from '../core/offSeed.js';
import { gfxRoot } from '../core/scene.js';
import { warmOrdnance } from './ordnance.js';

const MAX = 640, SLIDE = 14; // streaks drawn at once · frames a round takes from the gun port to its path
export const STREAK = Object.freeze({
    cannon: Object.freeze({ color: [1, 0.62, 0.16], width: 0.36, length: 9 }),
    enemy: Object.freeze({ color: [1, 0.2, 0.03], width: 1.05, length: 7 }),
    gel: Object.freeze({ color: [1, 0.4, 0.05], width: 0.8, length: 2.6 }),
});
const sources = [];
/** Draw every shot of `list` in `style` from now on. `life`: what a new shot's `life` starts at. */
export function streaks(list, style, life = 0) { sources.push({ list, style, life }); return list; }
/** Another style for a list already drawn. */
export function restyle(list, style) { for (const s of sources) if (s.list === list) s.style = style; }

/** Where a shot of that age is drawn: off its path at first, at the gun it left (for whoever hangs something on it). */
export function drawnAt(s, age, out) { out.copy(s.position); return s.muzzle ? out.addScaledVector(s.muzzle, Math.max(0, 1 - age / SLIDE)) : out; }

const mesh = offSeed(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, -1, 0.5, 0], 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    // instanceMatrix: x axis = half width, y axis = the streak from tail to head, last column = its middle. The colour
    // mode's wireframe (effects/colorMode.js) reads it as an ordinary instance; this shader turns it to the eye
    const m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
        vertexShader: /* glsl */`
            varying vec2 vAt; varying float vHalf; varying vec3 vColor;
            void main() {
                vec4 mid = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
                vec3 along = (viewMatrix * vec4(instanceMatrix[1].xyz, 0.0)).xyz;
                float w = max(length(instanceMatrix[0].xyz), -mid.z * 0.0022);           // far rounds stay a pixel or two wide
                vec2 flat2 = along.xy - mid.xy * (along.z / min(mid.z, -0.5)); float l = length(flat2); // its length across the line of sight
                vec2 d = l > 0.001 ? flat2 / l : vec2(0.0, 1.0);
                float side = position.y * 2.0;
                vHalf = 0.5 * l / w; vAt = vec2(position.x, side * (vHalf + 1.0)); vColor = instanceColor;
                vec4 mv = mid; mv.xyz += along * position.y;
                mv.xy += d * side * w + vec2(-d.y, d.x) * position.x * w;
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: /* glsl */`
            varying vec2 vAt; varying float vHalf; varying vec3 vColor;
            void main() {
                float d = length(vec2(vAt.x, max(abs(vAt.y) - vHalf, 0.0)));
                if (d > 1.0) discard;
                float t = (vAt.y + vHalf + 1.0) / (2.0 * vHalf + 2.0);                     // 0 at the tail, 1 at the head
                float core = smoothstep(0.5, 0.15, d), sheath = pow(1.0 - d, 1.5);
                float a = mix(0.15, 1.0, t * t) * max(core, sheath);
                vec3 c = mix(vColor, vec3(1.0, 0.95, 0.8), core * smoothstep(0.35, 0.9, t) * 0.85);
                gl_FragColor = vec4(c * a * 1.15, a * 0.55);
            }`,
    }), MAX);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 3; m.count = 0; m.name = 'shots';
    gfxRoot.add(m);
    return m;
});

let first = true;
/** Per drawn frame: place every streak. */
export function drawShots() {
    warmOrdnance();
    const at = mesh.instanceMatrix.array, color = mesh.instanceColor.array;
    let n = 0;
    for (const { list, style, life } of sources) for (const s of list) {
        if (s.under || s.thrown || n >= MAX) continue;
        const v = s.velocity, speed = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z), p = s.position, o = n * 16;
        if (speed < 1e-5) continue;
        const age = life ? life - s.life : 1e3, length = Math.min(style.length, 1 + age * speed), k = length / speed;
        const slide = s.muzzle ? Math.max(0, 1 - age / SLIDE) : 0, back = length / 2 / speed;
        at[o] = style.width; at[o + 1] = at[o + 2] = at[o + 3] = 0;
        at[o + 4] = v.x * k; at[o + 5] = v.y * k; at[o + 6] = v.z * k; at[o + 7] = 0;
        at[o + 8] = at[o + 9] = at[o + 11] = 0; at[o + 10] = 1;
        at[o + 12] = p.x - v.x * back; at[o + 13] = p.y - v.y * back; at[o + 14] = p.z - v.z * back; at[o + 15] = 1;
        if (slide) { at[o + 12] += s.muzzle.x * slide; at[o + 13] += s.muzzle.y * slide; at[o + 14] += s.muzzle.z * slide; }
        color.set(style.color, n * 3);
        n++;
    }
    mesh.count = n;
    mesh.visible = n > 0 || first; // the first picture compiles the shader, before anyone shoots
    first = false;
    if (!n) return;
    for (const [a, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * size); a.needsUpdate = true; }
}
/** For the profiler and tests. */
export const shotStats = () => ({ drawn: mesh.count, lists: sources.length });
