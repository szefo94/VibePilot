/** Chase camera and game-over orbit camera. */
import { state } from '../state.js';
import { camera } from '../core/scene.js';
import { _camOffset, _lookAt, _sv1 } from '../core/scratch.js';
import { plane } from './plane.js';
import { keys } from '../input.js';
import { maxSpeed } from '../config.js';
import { reducedMotion, settings } from '../core/settings.js';
import { solidWorld } from '../world/solidWorld.js';
import { cameraBoom } from '../sim/planeContact.js';
import { aiming, cameraUp } from './arcade.js';
import { arcade, mounted } from './flightMode.js';
import { nitro } from './nitro.js';
import { mountCamera } from './mount.js';
import { tow } from './tow.js';
import { sight, vehicle } from './vehicle.js';
import { applyShake } from '../effects/shake.js';

// Game-over free-look orbit
export const _gameOverPos = new THREE.Vector3();
const _goOrbitDist = 35;

// Chase offset behind and above the plane per Settings → Camera distance (settings.cameraView); "normal" is the
// offset the game has always had
const CHASE = Object.freeze({ close: Object.freeze([0, 6, -16]), normal: Object.freeze([0, 8, -22]), far: Object.freeze([0, 11, -30]) });

const TOWING = 1.45; // times that far off while something hangs behind the plane (tow.js): it is in the picture, and not in front of the lens

// Speed you can feel: the field of view widens with airspeed (dives included) — less with reduced motion
const BASE_FOV = 75, NITRO_FOV = 6, NITRO_HOLD = 0.05; // … and a little more on nitro, while the camera keeps closer up: else the plane would be a speck
/** The field of view at full speed, read every frame: Settings → Reduced motion takes effect in mid-flight (the change glides in). */
export const fastFov = () => (reducedMotion() ? 80 : 88);
let fov = BASE_FOV;
function updateSpeedFov(dt) {
    const k = vehicle() ? 0 : THREE.MathUtils.clamp((state.speed - 0.3 * maxSpeed) / (1.3 * maxSpeed), 0, 1); // ~cruise → nothing; full dive → all
    const own = vehicle()?.fov?.(BASE_FOV) ?? null; if (own !== null) fov = own; // (a vehicle that looks through a spyglass)
    else fov += (BASE_FOV + (fastFov() - BASE_FOV) * k * k * (3 - 2 * k) + nitro.power * (reducedMotion() ? 0 : NITRO_FOV) - fov) * (1 - Math.pow(0.94, dt)); // smoothstep, eased
    if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
}

// In a solid room (world/solidWorld.js) the camera is on a boom: where the line from the plane to the camera's point
// meets the shell or the furniture, the point is drawn in along that line (sim/planeContact.js cameraBoom), so the camera
// never leaves the room or stands inside a desk. On the islands there is no room and nothing changes.
const _boom = { x: 0, y: 0, z: 0 };
/** Draw `point` (a Vector3, changed in place) in along the line from `from` to it, when a solid room blocks that line. */
function boomIn(from, point) {
    const sw = solidWorld();
    if (sw && cameraBoom(sw.solids, from.x, from.y, from.z, point.x, point.y, point.z, sw.now(), _boom)) point.set(_boom.x, _boom.y, _boom.z);
}

const BEHIND = Object.freeze({ back: 46, up: 20, ahead: 40, ease: 0.1 }), REACH = Object.freeze({ close: 0.75, normal: 1, far: 1.35 });
const _beastLook = new THREE.Vector3(), _at = new THREE.Vector3(), _dir = new THREE.Vector3();
/** A vehicle without a camera of its own (player/vehicle.js `chase`): behind its aim and above it. */
function chaseVehicle(dt, v) {
    const c = v.chase ?? BEHIND, k = REACH[settings.cameraView] ?? 1;
    sight(_at, _dir);
    _at.copy(plane.position).addScaledVector(_dir, -c.back * k); _at.y += c.up * k;
    boomIn(plane.position, _at);
    camera.position.lerp(_at, 1 - Math.pow(1 - c.ease, dt));
    boomIn(plane.position, camera.position);
    camera.lookAt(_at.copy(plane.position).addScaledVector(_dir, c.ahead).setY(plane.position.y + _dir.y * c.ahead + c.up * k * 0.35));
}

/** A scene with a camera of its own (toybox/story/arrive.js): `now(camera)` writes its place and turns it; null: behind the player. */
export const filming = { now: null };

export function updateCamera(dt) {
    camera.up.set(0, 1, 0);
    if (filming.now) { filming.now(camera); return; }
    if (state.isGameOver || state._playerDown) { // game over or waiting to respawn: orbit the crash site
        const ORBIT_SPEED = 0.025 * dt; // radians per 60 fps frame
        if (keys.rollLeft  || keys.yawLeft)  state._goOrbitYaw   -= ORBIT_SPEED;
        if (keys.rollRight || keys.yawRight) state._goOrbitYaw   += ORBIT_SPEED;
        if (keys.pitchUp)                    state._goOrbitPitch  = Math.min(state._goOrbitPitch + ORBIT_SPEED, Math.PI / 2 - 0.05);
        if (keys.pitchDown)                  state._goOrbitPitch  = Math.max(state._goOrbitPitch - ORBIT_SPEED, -0.3);
        const r = _goOrbitDist;
        camera.position.set(
            _gameOverPos.x + r * Math.cos(state._goOrbitPitch) * Math.sin(state._goOrbitYaw),
            _gameOverPos.y + r * Math.sin(state._goOrbitPitch),
            _gameOverPos.z + r * Math.cos(state._goOrbitPitch) * Math.cos(state._goOrbitYaw)
        );
        boomIn(_gameOverPos, camera.position);
        camera.lookAt(_gameOverPos);
        return;
    }
    const v = vehicle();
    if (v) {
        if (state.isPaused) return;
        if (v.camera) { v.camera(dt, camera); boomIn(plane.position, camera.position); } else chaseVehicle(dt, v);
        updateSpeedFov(dt); applyShake(camera);
        return;
    }
    const chase = CHASE[settings.cameraView] ?? CHASE.normal, beast = mounted(); // read every frame: a change glides in through the lerp below
    const back = tow.load ? TOWING : 1;
    _camOffset.set(chase[0], chase[1] * back, chase[2] * back).applyQuaternion(plane.quaternion);
    const camTarget = _sv1.copy(plane.position).add(_camOffset);
    if (beast) mountCamera(chase, camTarget, _beastLook, reducedMotion());
    // The boom shortens the point the camera glides to, so it comes in and goes back out through the lerp, steadily (drawn
    // in after the lerp instead, the camera crept into the wall's margin and was thrown back out every other frame) …
    boomIn(plane.position, camTarget);
    _lookAt.set(0, 1, 20).applyQuaternion(plane.quaternion);
    if (aiming()) _lookAt.addScaledVector(aiming(), 20); // half way from the nose to where the mouse points
    _lookAt.add(plane.position);
    if (beast) _lookAt.copy(_beastLook);
    if (arcade()) camera.up.copy(cameraUp(state.isPaused ? 0 : dt, reducedMotion() || beast));
    if (!state.isPaused) { camera.position.lerp(camTarget, 1 - Math.pow(1 - (beast ? 0.1 : (arcade() ? 0.11 : 0.06) + NITRO_HOLD * nitro.power), dt)); updateSpeedFov(dt); } // 6 % per 60 fps frame, frame-rate independent
    boomIn(plane.position, camera.position); // … and the camera itself, on its way there, is never left behind a corner
    camera.lookAt(_lookAt);
    if (!state.isPaused) applyShake(camera); // explosions close by, hits taken (effects/shake.js)
}
