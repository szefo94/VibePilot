/**
 * What the plane's engine and wings show: a flame that grows with the throttle and with speed in a dive, and vapour torn
 * off the wings in a hard turn. Visual only.
 */
import { maxSpeed } from '../config.js';
import { fxRandom, offSeed } from '../core/offSeed.js';
import { smoulder, vapour } from '../effects/particles.js';
import { _gpAxes, keys } from '../input.js';
import { state } from '../state.js';
import { plane } from './plane.js';

const TAIL = Object.freeze([0, 0.15, -4.2]); // the nozzle, in the plane's own frame
const flameMaterial = color => new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 0 }, uColor: { value: new THREE.Color(color) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vBack; varying vec3 vN; varying vec3 vE; void main() { vBack = -position.z; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uPower; uniform vec3 uColor; varying float vBack; varying vec3 vN; varying vec3 vE; void main() { float core = pow(abs(dot(vN, vE)), 1.4); gl_FragColor = vec4(uColor * core * pow(1.0 - vBack, 1.5) * uPower, 1.0); }',
});
const [outer, inner] = offSeed(() => [[0.62, 0xff7a26], [0.34, 0x9fd4ff]].map(([r, color]) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, 1, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5), flameMaterial(color)); // from z 0 back to −1
    m.position.set(...TAIL); m.renderOrder = 2; m.visible = false; m.name = 'exhaust';
    plane.add(m);
    return m;
}));

const _at = new THREE.Vector3();
let power = 0, sooty = 0;
/** Per simulated step (player/flight.js): `g` is how hard the plane is turning, 0…1. */
export function updateExhaust(dt, g) {
    const throttle = keys.throttleUp ? 1 : Math.max(0, _gpAxes.throttleUp), speed = state.speed / maxSpeed;
    const want = Math.min(1.25, 0.25 + 0.45 * Math.min(1, speed) + 0.5 * throttle);
    power += (want - power) * (1 - Math.pow(0.9, dt));
    const flicker = 0.88 + 0.24 * fxRandom();
    outer.visible = inner.visible = true;
    outer.scale.set(1, 1, (1.2 + 3.4 * power * power) * flicker); inner.scale.set(1, 1, (0.8 + 2 * power * power) * flicker);
    outer.material.uniforms.uPower.value = 0.35 + 0.8 * power; inner.material.uniforms.uPower.value = 0.4 + 0.9 * power;
    const hurt = 1 - state.planeHP / (0.35 * state.maxHP); // below 35 % HP the engine trails smoke, thicker the worse it gets
    if (hurt > 0 && (sooty -= dt) <= 0) { sooty = 4 - 2 * hurt; plane.localToWorld(_at.set(...TAIL)); smoulder(_at, hurt); }
    if (g > 0.55 && speed > 0.45) { // condensation along both wings
        for (const s of [-1, 1]) { const at = _at.set(s * (2.5 + fxRandom() * 3.4), 0.25, -0.8 - fxRandom() * 0.6); plane.localToWorld(at); vapour(at.x, at.y, at.z, 0.32 * Math.min(1, (g - 0.55) * 2.6)); }
    }
}
