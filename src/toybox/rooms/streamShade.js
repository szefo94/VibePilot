/**
 * What the materials of the stream share: the time the wind and the water run on, the sky they reflect, the waves.
 *
 *   uTime               the seconds all of it runs on, a uniform; WATERS.tick(s) moves it on
 *   WATERS              { refresh(tide), tick(s) }: where the water stands (streamMap.js levelAt), set by streamWater.js
 *   sway(material, key, glsl, fragment)   a material whose vertices run `glsl` first: `transformed` is the vertex, `foot` where its plant stands in the world
 *   rippled()           the slope and height of small waves (lakePaint.js ripples), a uniform
 *   SKY, sunGlsl()      GLSL: the sky's colour along `dir`; the way to the sun
 *   EYE, SHORE          the height over the floor of the eye that saw the shore for the reflection; how far off the woods stand
 * Nothing three.js is built when this module loads.
 */
import { ripples } from './lakePaint.js';
import { STREAM_MAP } from './streamMap.js';

const light = STREAM_MAP.sky.light;
const f = (x, n = 4) => x.toFixed(n);
const rgb = hex => `vec3(${[16, 8, 0].map(b => f((hex >> b & 255) / 255, 3)).join()})`;
export const EYE = 170, SHORE = 1700;
export const uTime = { value: 0 }, WATERS = { refresh() {}, tick(s) { uTime.value = (uTime.value + s) % 1000; } };
let waves = null;
export const rippled = () => (waves ??= { value: ripples() });
export const sunGlsl = () => { const v = new THREE.Vector3(...light.sunDir).normalize(); return `vec3(${f(v.x)}, ${f(v.y)}, ${f(v.z)})`; };
/** The sky as water and puddles show it. */
export const SKY = `mix(${rgb(light.horizon)}, ${rgb(light.zenith)}, pow(clamp(dir.y, 0.0, 1.0), 0.55))`;

export function sway(material, key, glsl = '', fragment = null) {
    material.onBeforeCompile = s => {
        s.uniforms.uTime = uTime;
        if (glsl) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\nmat4 plant = modelMatrix;\n#ifdef USE_INSTANCING\nplant = modelMatrix * instanceMatrix;\n#endif\nvec3 foot = plant[3].xyz;\n${glsl}`);
        fragment?.(s);
    };
    material.customProgramCacheKey = () => `stream-${key}`;
    return material;
}
