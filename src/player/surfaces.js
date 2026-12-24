/**
 * The moving parts of the own plane, visual only: the wings swing back with speed and spread again when it slows or turns
 * hard, and the tailplanes tilt with pitch and roll. The collision boxes stay as they are (player/plane.js), so a
 * swept plane is exactly as easy to hit and to thread through a gap as a spread one.
 */
import { TARGET_FPS, maxPitchRate, maxRollRate, maxSpeed, maxYawRate } from '../config.js';
import { PIVOTS, WING_TIP } from '../entities/fighterModel.js';
import { keys, _gpAxes } from '../input.js';
import { state } from '../state.js';
import { craft } from './craft.js';
import { flightFeel } from './exhaust.js';
import { wings } from './mountState.js';
import { corePlaneComponents } from './plane.js';

const [, wingR, wingL, tailR, tailL] = corePlaneComponents; // −X is the pilot's right
const SWEEP_MAX = 0.72;                 // radians back from spread
const SWEEP_FROM = 0.55, SWEEP_TO = 1.25; // of maxSpeed: spread below, fully back above (a dive goes past 1)
const TILT = 0.38;                      // radians, tailplane at full stick

/** The wing tips in the plane's own frame, where the trails start: `ownTipL` at −X, as wingTrails.js names them. */
export const ownTipL = new THREE.Vector3(), ownTipR = new THREE.Vector3();
let sweep = 0, tiltR = 0, tiltL = 0;

function setSweep(a) {
    sweep = a;
    wingL.rotation.y = a; wingR.rotation.y = -a; // tips back
    const [x, , z] = WING_TIP, c = Math.cos(a), s = Math.sin(a), px = PIVOTS[2][0] + x * c + z * s, pz = PIVOTS[2][2] - x * s + z * c;
    ownTipR.set(px, PIVOTS[2][1], pz); ownTipL.set(-px, PIVOTS[2][1], pz);
}
setSweep(0);

const feel = { pitch: 0, roll: 0, yaw: 0, turn: 0, speed: 0, power: 0, brake: 0, wings }, unit = v => Math.max(-1, Math.min(1, v));
/** Another craft moves parts of its own. */
function moveCraft(c, dt, turn) {
    if (c.tips) { const [x, y, z] = c.tips; ownTipR.set(x, y, z); ownTipL.set(-x, y, z); }
    feel.pitch = unit(-state.pitchRate / maxPitchRate); feel.roll = unit(state.rollRate / maxRollRate); feel.yaw = unit(state.yawRate / maxYawRate);
    feel.turn = turn; feel.speed = state.speed / maxSpeed; feel.power = flightFeel.power; feel.brake = keys.throttleDown || _gpAxes.throttleDown > 0.3 ? 1 : 0;
    c.step?.(dt, dt / TARGET_FPS, feel);
}

/** Per simulated step (player/flight.js): `turn` is how hard the plane is turning, 0…1. */
export function moveSurfaces(dt, turn) {
    if (craft.now) { moveCraft(craft.now, dt, turn); return; }
    const fast = THREE.MathUtils.smoothstep(state.speed / maxSpeed, SWEEP_FROM, SWEEP_TO);
    setSweep(sweep + (SWEEP_MAX * fast * (1 - 0.6 * turn) - sweep) * (1 - Math.pow(0.96, dt)));
    const pitch = -state.pitchRate / maxPitchRate, roll = state.rollRate / maxRollRate, ease = 1 - Math.pow(0.8, dt);
    const tilt = v => TILT * Math.max(-1, Math.min(1, v));
    tiltL += (tilt(pitch - roll) - tiltL) * ease; tiltR += (tilt(pitch + roll) - tiltR) * ease;
    tailL.rotation.x = tiltL; tailR.rotation.x = tiltR; // trailing edge up lifts the nose
}
