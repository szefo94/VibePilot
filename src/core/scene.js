/** WebGL availability check, Three.js scene, camera, renderer and global lights. */
import './settings.js'; // the player's language, before the message below
import { localize } from './i18n.js';
import { offSeed } from './offSeed.js';
import { onQualityChange, onResolutionChange, pixelRatio, quality } from './quality.js';
// --- Core Three.js Setup ---
// WebGL check — on Linux/Debian with missing GPU drivers, WebGL may be unavailable.
// Try Chrome flags: --enable-unsafe-swiftshader  OR use Firefox as a fallback.
(function() {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) {
        document.body.innerHTML = '<div style="position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0a0a0a;color:#00ff88;font-family:monospace;text-align:center;padding:2em">'
            + '<div style="font-size:2em;margin-bottom:0.5em">WebGL not available</div>'
            + '<div style="color:#aaa;max-width:480px;line-height:1.7">'
            + 'Your browser or GPU driver does not support WebGL.<br><br>'
            + '<b>Try:</b><br>'
            + '• Firefox (usually works out of the box on Linux)<br>'
            + '• Chrome with <code>--enable-unsafe-swiftshader</code> flag<br>'
            + '• Enable hardware acceleration in browser settings<br>'
            + '• Install/update GPU drivers (mesa: <code>sudo apt install mesa-utils</code>)'
            + '</div></div>';
        localize(document.body);
        window.__vpUp?.(); // (core/startGuard.js: loading it again would not help)
        throw new Error('WebGL not available');
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // browsers allow only a few live contexts
})();
export const scene = new THREE.Scene();
// Background and fog colours come from world/sky.js (time of day)
scene.background = new THREE.Color(0xbad3e6);
scene.fog = new THREE.FogExp2(0xbad3e6, 0.00085);
export const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.5, 4000); // near 0.5: depth precision far out (no z-fighting)
camera.position.set(0, 0, 25);
camera.lookAt(0, 0, 0);
// Antialiasing is fixed when the context is made: another level (Settings → Graphics) changes it on the next load
export const renderer = new THREE.WebGLRenderer({ antialias: quality().antialias, powerPreference: 'low-power' });
renderer.setPixelRatio(pixelRatio());
onResolutionChange(() => renderer.setPixelRatio(pixelRatio()));
renderer.setSize(window.innerWidth, window.innerHeight);
// The r128 look on r164 (core/three.js): linear output, legacy light units
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.useLegacyLights = true;
document.body.appendChild(renderer.domElement);
/**
 * The root of everything that is only drawn, never played with: instanced copies (core/batches.js), forests, particles.
 * Built off the seeded stream (core/offSeed.js), and a scene child from the start, so a room (world/bedroom) never parks it.
 */
export const gfxRoot = offSeed(() => new THREE.Group());
scene.add(gfxRoot);
// --- Lighting (colours and intensities set by world/sky.js; never add or remove lights at runtime) ---
export const ambientLight = new THREE.AmbientLight(0xffffff, 0.28);
export const hemiLight = new THREE.HemisphereLight(0xd4e6ff, 0x55633a, 0.7);
export const sunLight = new THREE.DirectionalLight(0xfff1dc, 1.15);
sunLight.position.set(50, 60, 62);
scene.add(ambientLight, hemiLight, sunLight, sunLight.target);

// --- Sun shadows (level 'high'): one map over the ground around the player ---
const SHADOW_HALF = 230; // half the width of the lit square, world units
renderer.shadowMap.type = THREE.PCFShadowMap;
Object.assign(sunLight.shadow.camera, { left: -SHADOW_HALF, right: SHADOW_HALF, top: SHADOW_HALF, bottom: -SHADOW_HALF, near: 1, far: 900 });
sunLight.shadow.bias = -0.0006; sunLight.shadow.normalBias = 1.2;
let shadowsHeld = false;
function applyShadows() {
    const size = shadowsHeld ? 0 : quality().shadows;
    renderer.shadowMap.enabled = size > 0;
    sunLight.castShadow = size > 0;
    if (size && sunLight.shadow.mapSize.x !== size) { sunLight.shadow.mapSize.set(size, size); sunLight.shadow.map?.dispose(); sunLight.shadow.map = null; }
}
applyShadows();
onQualityChange(applyShadows);
/** A room is in force (world/bedroom): the sun does not shine into it. */
export const holdShadows = on => { shadowsHeld = !!on; applyShadows(); };
const sunDir = new THREE.Vector3(), sunRight = new THREE.Vector3(), sunUp = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
/**
 * Keep the shadowed square over `at` (the player), a little ahead along `ahead`. It moves in whole shadow texels,
 * otherwise every edge crawls while the plane flies. `dir` points from the ground to the sun.
 */
export function aimSun(dir, at, ahead) {
    sunDir.copy(dir).normalize();
    if (!sunLight.castShadow) { sunLight.position.copy(sunDir).multiplyScalar(120); sunLight.target.position.set(0, 0, 0); return; }
    sunRight.crossVectors(Y, sunDir).normalize(); sunUp.crossVectors(sunDir, sunRight);
    const texel = 2 * SHADOW_HALF / sunLight.shadow.mapSize.x, t = sunLight.target.position;
    t.copy(at).addScaledVector(ahead, SHADOW_HALF * 0.6);
    const r = Math.round(t.dot(sunRight) / texel) * texel, u = Math.round(t.dot(sunUp) / texel) * texel, d = t.dot(sunDir);
    t.set(0, 0, 0).addScaledVector(sunRight, r).addScaledVector(sunUp, u).addScaledVector(sunDir, d);
    sunLight.position.copy(t).addScaledVector(sunDir, 450);
}

window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); }, false);
