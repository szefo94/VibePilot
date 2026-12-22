/**
 * Camera shake: explosions close by and hits taken jolt the view, then it settles.
 *
 * One number, `trauma` (0…1), fades in under a second; the view turns by its square, so small knocks stay small.
 * Only the direction of the view moves, never the camera's place, so it cannot be shaken into a wall (player/camera.js).
 * Reduced motion (core/settings.js) switches it off.
 */
import { reducedMotion } from '../core/settings.js';
import { plane } from '../player/plane.js';

const REACH = 170;      // world units: beyond this an explosion of size 1 is only seen
const MAX_ANGLE = 0.045; // radians at full trauma
let trauma = 0, time = 0;

export function addShake(amount) { trauma = Math.min(1, trauma + amount); }
/** An explosion of `size` at `p` (effects.js createExplosion). */
export function shakeFrom(p, size) {
    const d = plane.position.distanceTo(p), reach = REACH * Math.sqrt(size);
    if (d < reach) addShake(0.55 * Math.min(1.4, size) * (1 - d / reach) ** 2);
}
export function updateShake(dt) { time += dt; trauma = Math.max(0, trauma - 0.022 * dt); }
/** Turn the camera by this moment's shake. Call after it was aimed (player/camera.js). */
export function applyShake(camera) {
    if (trauma <= 0 || reducedMotion()) return;
    const k = trauma * trauma * MAX_ANGLE; // sines that never line up: a rattle, not a swing
    camera.rotateX(k * (Math.sin(time * 1.13) + 0.5 * Math.sin(time * 2.31 + 1)));
    camera.rotateY(k * (Math.sin(time * 1.37 + 2) + 0.5 * Math.sin(time * 1.93)));
    camera.rotateZ(k * 0.7 * Math.sin(time * 1.71 + 4));
}
