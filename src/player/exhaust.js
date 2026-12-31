/**
 * What the plane's engines and wings show: a flame behind each jet pipe that grows with the throttle and with speed in a dive, and vapour torn
 * off the wings in a hard turn. Visual only.
 */
import { maxSpeed } from '../config.js';
import { fxRandom, offSeed } from '../core/offSeed.js';
import { smoulder, vapour } from '../effects/particles.js';
import { _gpAxes, keys } from '../input.js';
import { state } from '../state.js';
import { bake, part } from '../core/meshkit.js';
import { NOZZLES } from '../entities/fighterModel.js';
import { plane } from './plane.js';
import { mounted } from './flightMode.js';
import { nitro } from './nitro.js';

let tail = NOZZLES[0]; // a hurt engine smokes from here, in the plane's own frame
const flameMaterial = color => new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 0 }, uColor: { value: new THREE.Color(color) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vBack; varying vec3 vN; varying vec3 vE; void main() { vBack = -position.z; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uPower; uniform vec3 uColor; varying float vBack; varying vec3 vN; varying vec3 vE; void main() { float core = pow(abs(dot(vN, vE)), 1.4); float diamonds = 1.0 + 0.55 * uPower * sin(vBack * 34.0) * (1.0 - vBack); gl_FragColor = vec4(uColor * core * pow(1.0 - vBack, 1.5) * uPower * diamonds, 1.0); }',
});
// one mesh, all engines: each cone from z 0 back to −1
const cones = (nozzles, r) => bake(nozzles.map(([x, y]) => part(new THREE.ConeGeometry(r, 1, 16, 6, true).rotateX(-Math.PI / 2), 0, { x, y, z: -0.5 })));
const [outer, inner] = offSeed(() => [[0.29, 0xff7a26], [0.19, 0x9fd4ff]].map(([r, color]) => {
    const m = new THREE.Mesh(cones(NOZZLES, r), flameMaterial(color));
    m.position.z = tail[2] + 0.04; m.renderOrder = 2; m.visible = false; m.name = 'exhaust';
    plane.add(m); m.userData.color = m.material.uniforms.uColor.value.clone();
    return m;
}));

/** Another craft's engines (player/craft.js): nozzles in one plane across the tail, and [radius, colour] of the outer and the inner cone; null: it has no flames. */
export function setNozzles(nozzles) {
    burning = !!nozzles;
    if (!burning) return;
    const { at, cones: looks } = nozzles;
    tail = at[0];
    [outer, inner].forEach((m, i) => { m.geometry.dispose(); m.geometry = offSeed(() => cones(at, looks[i][0])); m.position.z = tail[2] + 0.04; m.material.uniforms.uColor.value.set(looks[i][1]); m.userData.color.set(looks[i][1]); });
}

const _at = new THREE.Vector3(), HOT = [new THREE.Color(0x2f8cff), new THREE.Color(0xe6fbff)]; // on nitro the flames burn blue, and longer
let power = 0, sooty = 0, burning = true;
/** What the engine is doing, for its sound (audio/engine.js): `power` 0…1.25, `g` how hard the plane turns 0…1, `nitro` its push 0…1. */
export const flightFeel = { power: 0, g: 0, nitro: 0 };
/** Per simulated step (player/flight.js): `g` is how hard the plane is turning, 0…1. */
export function updateExhaust(dt, g) {
    const throttle = keys.throttleUp || nitro.on ? 1 : Math.max(0, _gpAxes.throttleUp), speed = state.speed / maxSpeed;
    const want = Math.min(1.25, 0.25 + 0.45 * Math.min(1, speed) + 0.5 * throttle);
    power += (want - power) * (1 - Math.pow(0.9, dt));
    flightFeel.power = power; flightFeel.g = g;
    const push = flightFeel.nitro = nitro.power, long = 1 + 0.9 * push;
    [outer, inner].forEach((m, i) => m.material.uniforms.uColor.value.copy(m.userData.color).lerp(HOT[i], push));
    const flicker = 0.88 + 0.24 * fxRandom();
    outer.visible = inner.visible = burning;
    outer.scale.set(1, 1, (1.2 + 3.4 * power * power) * flicker * long); inner.scale.set(1, 1, (0.8 + 2 * power * power) * flicker * long);
    outer.material.uniforms.uPower.value = 0.35 + 0.8 * power; inner.material.uniforms.uPower.value = 0.4 + 0.9 * power;
    const hurt = 1 - state.planeHP / (0.35 * state.maxHP); // below 35 % HP the engine trails smoke, thicker the worse it gets
    if (hurt > 0 && (sooty -= dt) <= 0) { sooty = 4 - 2 * hurt; plane.localToWorld(_at.set(...tail)); smoulder(_at, hurt); }
    if (g > 0.55 && speed > 0.45 && !mounted()) { // condensation along both wings
        for (const s of [-1, 1]) { const at = _at.set(s * (1.6 + fxRandom() * 3.2), 0.35, -0.6 - fxRandom() * 0.8); plane.localToWorld(at); vapour(at.x, at.y, at.z, 0.32 * Math.min(1, (g - 0.55) * 2.6)); }
    }
}
