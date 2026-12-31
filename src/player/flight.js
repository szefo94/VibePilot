/** Player flight physics: throttle, rotation rates, mouse steering, boundaries. */
import { EDGE_TURN, HIGH_G, MAP_BOUNDARY, STEER_AUTO_BANK_K, STEER_BANK_SMOOTH, STEER_CURSOR_RADIUS, STEER_DEADZONE, STEER_LEVEL_RATE, STEER_MAX_ANGLE, STEER_MAX_TURN_RATE, STEER_SMOOTHING, acceleration, ceilingLevel, deceleration, maxPitchRate, maxRollRate, maxSpeed, maxYawRate, minSpeed, naturalDeceleration, rotAccel, rotDamping } from '../config.js';
import { state } from '../state.js';
import { _sq1, _sq2, _sv1, _sv2, _sv3 } from '../core/scratch.js';
import { plane, planePartBoxes, planePartLocalBoxes } from './plane.js';
import { updateWingTrail, wingTrailL, wingTrailR } from './wingTrails.js';
import { moveSurfaces, ownTipL, ownTipR } from './surfaces.js';
import { triggerGameOver } from '../game/gameOver.js';
import { pullTrigger } from '../combat/weapons.js';
import { _gpAxes, _mouseLMB, keys } from '../input.js';
import { settings } from '../core/settings.js';
import { heightAt } from '../world/terrain.js';
import { roomHold, solidWorld } from '../world/solidWorld.js';
import { HARD, SOFT, SOFT_CONTACT, contactAt, resolveContact } from '../sim/planeContact.js';
import { playBeast } from '../audio.js';
import { damagePlayer } from '../combat/collision.js';
import { updateExhaust } from './exhaust.js';
import { flyArcade, glancedOff } from './arcade.js';
import { ARCADE, arcade, mounted } from './flightMode.js';
import { beatAlong, brushes, drift, flyMount, pushOff } from './mount.js';
import { drive } from './drive.js';
import { copilot } from './copilot/mode.js';
import { copilotTrigger, flyCopilot } from './copilot/fly.js';
import { vehicle } from './vehicle.js';
import { burnNitro, freshNitro, hasNitro, nitro } from './nitro.js';

const _contact = { kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 }; // the engine's result record for the room's contact test
const _res = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, hard: false }; // resolveContact's answer to a soft contact
const _nose = new THREE.Vector3();
let softCd = 0; // simulated frames until touching something soft may cost HP again (SOFT_CONTACT.cdFrames after each cost)

// With the co-pilot nobody crashes into what stands still
const _safe = new THREE.Vector3(Infinity, 0, 0);
/** Wedged between hard things: back to where it last was free. */
function backOff() { if (_safe.distanceTo(plane.position) < 120) plane.position.copy(_safe); state.speed = minSpeed; plane.updateMatrixWorld(true); updatePartBoxes(); }
/** The ground pushes it up again. */
function offGround() {
    const p = plane.position, lim = MAP_BOUNDARY - 1; p.x = Math.max(-lim, Math.min(lim, p.x)); p.z = Math.max(-lim, Math.min(lim, p.z)); p.y = Math.max(p.y, heightAt(p.x, p.z) + 3);
    _sv1.set(0, 0, 1).applyQuaternion(plane.quaternion); _sv2.copy(_sv1); _sv2.y = Math.max(0.25, _sv2.y); plane.quaternion.premultiply(_sq1.setFromUnitVectors(_sv1, _sv2.normalize())).normalize(); glancedOff();
    plane.updateMatrixWorld(true); updatePartBoxes();
}

/** The player's bounding boxes at the plane's present pose (§2.1 — applyMatrix4 avoids per-vertex iteration). */
function updatePartBoxes() { planePartBoxes.forEach((b, i) => b.copy(planePartLocalBoxes[i]).applyMatrix4(plane.matrixWorld)); }

/**
 * The plane against a solid room (world/solidWorld.js), once per simulated step: decided by the engine the server runs,
 * over the same data (D-06). Something hard — the shell, hard furniture, a fan blade — is a crash. Something soft
 * (bedding, the curtain, the plush toy) forgives: the plane is pushed 0.5 u clear along the contact's normal, its nose
 * turned to slide along the surface, its speed cut to SOFT_CONTACT.slow of what it was, and it loses SOFT_CONTACT.hp —
 * that at most once per SOFT_CONTACT.cdFrames frames. Pushed out of something soft into something hard, it crashes.
 * A beast (mount.js) pushes off with its claws from what it only brushes, and from anything while it is slow.
 * In arcade flight (flightMode.js) something hard that is only grazed costs the same and glances the plane off; the fan never forgives.
 */
function resolveRoomContact(sw, dt) {
    softCd = Math.max(0, softCd - dt);
    const p = plane.position, q = plane.quaternion, tMs = sw.now();
    const kind = contactAt(sw.solids, p.x, p.y, p.z, q.x, q.y, q.z, q.w, tMs, _contact);
    if (kind !== HARD && kind !== SOFT) { _safe.copy(p); return; }
    _sv1.set(0, 0, 1).applyQuaternion(q); // the nose
    const into = -(_sv1.x * _contact.nx + _sv1.y * _contact.ny + _sv1.z * _contact.nz), beast = mounted() && !copilot();
    const graze = kind === HARD && arcade() && _contact.id !== 'fan' && (copilot() || (beast ? brushes(into) : into < ARCADE.graze));
    if (kind === HARD && !graze) { triggerGameOver(); return; }
    resolveContact(sw.solids, _contact, p.x, p.y, p.z, _sv1.x, _sv1.y, _sv1.z, q.x, q.y, q.z, q.w, tMs, _res);
    if (_res.hard && !(beast && graze)) { if (copilot()) backOff(); else triggerGameOver(); return; }
    p.set(_res.x, _res.y, _res.z);
    _sv2.set(_res.fx, _res.fy, _res.fz);
    if (graze) _sv2.addScaledVector(_sv3.set(_contact.nx, _contact.ny, _contact.nz), ARCADE.glance).normalize(); // a little away from it, not along it
    q.premultiply(_sq1.setFromUnitVectors(_sv1, _sv2)).normalize();
    plane.updateMatrixWorld(true);
    updatePartBoxes(); // the plane moved after its boxes were taken: this step's hits are tested where it now is
    const slow = state.speed < 0.45;
    if (beast) pushOff(_sv3.set(_contact.nx, _contact.ny, _contact.nz), _res.hard); else if (arcade()) glancedOff();
    state.speed = Math.max(minSpeed, state.speed * (graze ? ARCADE.grazeSlow : SOFT_CONTACT.slow));
    if (softCd <= 0) { softCd = SOFT_CONTACT.cdFrames; if (beast) playBeast('scrape'); damagePlayer(beast && slow ? Math.ceil(SOFT_CONTACT.hp / 3) : SOFT_CONTACT.hp, _sv3.set(_contact.px, _contact.py, _contact.pz)); } // the hit arc points at the touched spot
}

const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/**
 * High-G turn: how much tighter the plane turns now, 1 … 1 + HIGH_G.boost. Braking hard while fast enough is all it
 * takes, on every kind of input; it pays with speed (updatePhysics), and too slow it is gone.
 */
const highG = brake => 1 + HIGH_G.boost * brake * smoothstep(HIGH_G.fromSpeed * maxSpeed, HIGH_G.fullSpeed * maxSpeed, state.speed);

const ISLANDS_EDGE = Object.freeze({ x: MAP_BOUNDARY - EDGE_TURN.margin, z: MAP_BOUNDARY - EDGE_TURN.margin });
const _edgeQ = new THREE.Quaternion(), _edgeE = new THREE.Euler(0, 0, 0, 'YXZ');
/**
 * The islands' edge (or an open-air place's: `limX`, `limZ` from the middle). Within EDGE_TURN.margin of it and flying outward, the plane is turned back in a level, banked turn
 * whatever the controls say, until it points inland again; then the pilot has it back. The turn fits inside the margin
 * even at full dive speed, so the edge itself is only ever a wall for a plane put there by something else.
 */
function edgeTurn(dt, limX, limZ) {
    const p = plane.position;
    _sv1.set(0, 0, 1).applyQuaternion(plane.quaternion);
    const out = (Math.abs(p.x) > limX && _sv1.x * p.x > 0) || (Math.abs(p.z) > limZ && _sv1.z * p.z > 0);
    const heading = Math.atan2(_sv1.x, _sv1.z), home = Math.atan2(-p.x, -p.z);
    const off = Math.atan2(Math.sin(home - heading), Math.cos(home - heading)); // the short way round to the map's centre
    if (!state._edgeTurn) { if (!out) return; state._edgeTurn = off < 0 ? -1 : 1; }
    if (Math.cos(off) > EDGE_TURN.heading) { state._edgeTurn = 0; return; }
    const side = state._edgeTurn, step = side * EDGE_TURN.rate * dt; // the side chosen at the start: no wavering when the centre is dead astern
    _edgeQ.setFromEuler(_edgeE.set(0, heading + step, -side * EDGE_TURN.bank)); // YXZ, nose level; the wing on the inside down
    plane.quaternion.premultiply(_sq1.setFromAxisAngle(_sv2.set(0, 1, 0), step)).slerp(_edgeQ, 1 - Math.pow(0.9, dt)).normalize();
    state.pitchRate = state.rollRate = state.yawRate = 0;
}

/** The flight model the game has always had: throttle, dive boost, mouse steering, keys → how much tighter braking makes the turns. */
function flyClassic(dt) {
    // Speed control — keyboard OR gamepad left stick Y
    // Keys are full strength; stick deflection scales proportionally
    const throttleUp = keys.throttleUp || nitro.on ? 1 : _gpAxes.throttleUp, throttleDown = keys.throttleDown ? 1 : _gpAxes.throttleDown;
    if (throttleUp > 0) state.speed = Math.min(maxSpeed, state.speed + acceleration * dt * throttleUp);
    else if (throttleDown > 0) state.speed = Math.max(minSpeed, state.speed - deceleration * dt * throttleDown);
    else state.speed = Math.max(minSpeed, state.speed - naturalDeceleration * dt);
    const gee = throttleUp > 0 ? 1 : highG(throttleDown);
    // Dive boost: forward vector Y < 0 means nose-down — gravity adds speed up to +80 % of maxSpeed
    _sv2.set(0, 0, 1).applyQuaternion(plane.quaternion);
    const _diveY = -_sv2.y; // positive = diving, negative = climbing
    const _effectiveMax = maxSpeed + Math.max(0, _diveY) * maxSpeed * 0.8;
    if (_diveY > 0.05 && state.speed < _effectiveMax) state.speed = Math.min(_effectiveMax, state.speed + acceleration * _diveY * 2 * dt);
    else if (state.speed > maxSpeed) state.speed = Math.max(maxSpeed, state.speed - naturalDeceleration * 6 * dt); // bleed excess on level-out
    // ── Mouse-cursor quaternion steering (War Thunder style) ────────────
    if (settings.mouseSteering) {
        // Pre-check manual roll/pitch keys so corrections can be suppressed during manoeuvres
        const _rollKeyHeld  = keys.rollLeft || keys.rollRight || Math.abs(_gpAxes.roll)  > 0.1;
        const _pitchKeyHeld = keys.pitchUp  || keys.pitchDown || Math.abs(_gpAxes.pitch) > 0.1;
        // Clamp effective cursor to STEER_CURSOR_RADIUS circle in NDC
        let cx = state._mouseNDC.x, cy = state._mouseNDC.y;
        const cr = Math.sqrt(cx * cx + cy * cy);
        if (cr > STEER_CURSOR_RADIUS) { cx *= STEER_CURSOR_RADIUS / cr; cy *= STEER_CURSOR_RADIUS / cr; }
        // Current forward in world space; save pre-rotation horizontal components for auto-bank
        _sv1.set(0, 0, 1).applyQuaternion(plane.quaternion);
        const oldFwdX = _sv1.x, oldFwdZ = _sv1.z;
        if (cr >= STEER_DEADZONE) {
            // Build desired direction in plane-local space (cursor center = plane forward, no camera bias)
            // Negate cx so left→left, cy positive so up→up
            const yawAng   = -(cx / STEER_CURSOR_RADIUS) * STEER_MAX_ANGLE;
            const pitchAng =  (cy / STEER_CURSOR_RADIUS) * STEER_MAX_ANGLE * (settings.invertPitch ? -1 : 1);
            _sv2.set(Math.sin(yawAng) * Math.cos(pitchAng), Math.sin(pitchAng), Math.cos(yawAng) * Math.cos(pitchAng));
            _sv2.applyQuaternion(plane.quaternion).normalize();
            // Angle between current forward and desired direction
            const cosA = Math.max(-1, Math.min(1, _sv1.dot(_sv2)));
            const angle = Math.acos(cosA);
            if (angle > 0.0001) {
                // Exponential approach (smooth), hard-clamped to max turn rate
                const smoothAng = angle * (1 - Math.pow(1 - STEER_SMOOTHING, dt));
                const applied   = Math.min(smoothAng, STEER_MAX_TURN_RATE * gee * dt);
                _sq1.setFromUnitVectors(_sv1, _sv2);
                _sq2.identity().slerp(_sq1, applied / angle);
                plane.quaternion.premultiply(_sq2).normalize();
            }
        } else if (!_pitchKeyHeld) {
            // Cursor at rest and no manual pitch: gently level pitch toward horizontal flight
            _sv1.set(0, 0, 1).applyQuaternion(plane.quaternion);
            if (Math.abs(_sv1.y) > 0.005) plane.rotateX(_sv1.y * STEER_LEVEL_RATE * dt);
        }
        // Auto-banking: skip entirely when manual roll is held so full 360° rolls are possible
        if (!_rollKeyHeld) {
            _sv1.set(0, 0, 1).applyQuaternion(plane.quaternion); // new forward
            const hturn  = oldFwdX * _sv1.z - oldFwdZ * _sv1.x; // sin of horizontal turn
            _sv3.set(1, 0, 0).applyQuaternion(plane.quaternion);  // local right
            const bankErr = hturn * STEER_AUTO_BANK_K - _sv3.y;   // target bankY minus current
            // Cap correction to maxRollRate so auto-level is never faster than pressing the opposite key
            const bankCorr = Math.max(-maxRollRate, Math.min(maxRollRate, bankErr * STEER_BANK_SMOOTH));
            plane.rotateZ(bankCorr * dt);
        }
    }
    // ── Keyboard / gamepad fine-control (pitch, roll, yaw added on top) ──
    // Settings → Invert pitch flips the keys (and mouse steering above) only: a touch preset and a gamepad carry their own invert
    const pitchKeys = ((keys.pitchUp ? -1 : 0) + (keys.pitchDown ? 1 : 0)) * (settings.invertPitch ? -1 : 1);
    const pitchIn = Math.max(-1, Math.min(1, pitchKeys + _gpAxes.pitch));
    const rollIn  = Math.max(-1, Math.min(1, (keys.rollLeft ? -1 : 0) + (keys.rollRight ? 1 : 0) + _gpAxes.roll));
    const yawIn   = Math.max(-1, Math.min(1, (keys.yawLeft ? 1 : 0) + (keys.yawRight ? -1 : 0) + _gpAxes.yaw));
    const pitchMax = maxPitchRate * gee, yawMax = maxYawRate * gee, turnAccel = rotAccel * gee;
    if (pitchIn !== 0) state.pitchRate = Math.max(-pitchMax, Math.min(pitchMax, state.pitchRate + pitchIn * turnAccel * dt));
    else state.pitchRate *= Math.pow(rotDamping, dt);
    if (rollIn  !== 0) state.rollRate  = Math.max(-maxRollRate,  Math.min(maxRollRate,  state.rollRate  + rollIn  * rotAccel * dt));
    else state.rollRate  *= Math.pow(rotDamping, dt);
    if (yawIn   !== 0) state.yawRate   = Math.max(-yawMax,       Math.min(yawMax,       state.yawRate   + yawIn   * turnAccel * dt));
    else state.yawRate   *= Math.pow(rotDamping, dt);
    plane.rotateX(state.pitchRate * dt); plane.rotateZ(state.rollRate * dt); plane.rotateY(state.yawRate * dt);
    return gee;
}

const _was = new THREE.Vector3(Infinity, 0, 0);
/** One step of the flight model in force, with the nitro's push on top → how much tighter braking makes the turns (arcade flight pays nothing for a tight turn). */
function flyPlane(dt) {
    if (_was.distanceToSquared(plane.position) > 400) freshNitro(); // placed somewhere else: a new flight
    state.speed = Math.max(minSpeed, state.speed - nitro.extra);
    let gee = 1;
    if (copilot()) flyCopilot(dt); else if (arcade()) flyArcade(dt); else gee = flyClassic(dt);
    if (hasNitro()) burnNitro(dt, keys.nitro || _gpAxes.nitro, arcade(), copilot() ? Math.min(1, state.speed / ARCADE.cruise) : 1);
    state.speed += nitro.extra;
    return gee;
}

// --- Sub-System Functions (§1.2) ---
export function updatePhysics(dt) {
    if (vehicle()) { drive(dt); return; } // a submarine, a tank: rules of its own
    _nose.set(0, 0, 1).applyQuaternion(plane.quaternion); // to measure this step's turn
    let gee = 1;
    if (!mounted()) gee = flyPlane(dt); else if (copilot()) { flyCopilot(dt); beatAlong(dt); } else flyMount(dt);
    const edge = solidWorld() ? solidWorld().arena.edge : ISLANDS_EDGE; // a room has walls; an open-air place (src/toybox) an edge of its own
    if (edge && !roomHold()) edgeTurn(dt, edge.x, edge.z); else state._edgeTurn = 0;
    _sv1.set(0, 0, 1).applyQuaternion(plane.quaternion);
    // How hard this step turned, as a share of the tightest turn there is: it burns speed under braking and shows on the wings
    const turn = Math.min(1, _nose.angleTo(_sv1) / (dt * maxPitchRate * (1 + HIGH_G.boost)));
    if (gee > 1) state.speed = Math.max(minSpeed, state.speed - deceleration * HIGH_G.bleed * turn * (gee - 1) / HIGH_G.boost * dt);
    updateExhaust(dt, turn);
    moveSurfaces(dt, turn);
    plane.position.addScaledVector(_sv1, state.speed * dt); _was.copy(plane.position);
    if (mounted() && !copilot()) plane.position.addScaledVector(drift(_sv2), dt);
    const fire = keys.fire || _mouseLMB || _gpAxes.shoot;
    pullTrigger(dt, copilot() ? copilotTrigger(dt, !!fire) : fire);
    plane.updateMatrixWorld(true);
    updatePartBoxes();
    updateWingTrail(wingTrailL, ownTipL);
    updateWingTrail(wingTrailR, ownTipR);
    // Boundary check
    const sw = solidWorld();
    if (roomHold()) {
        // Held (world/solidWorld.js): between a world swap — into a room or out of it — and the plane's next placement it
        // still stands at the other world's coordinates, and no crash is read off that pose (D-15). The hold is asked
        // before "which world?": neither the room's contact test nor the islands' altitude limit, ground or map edge
        softCd = 0;
    } else if (sw) {
        // A solid room: its shell and its furniture are the edge (resolveRoomContact above). No altitude limit here: the
        // room has a ceiling to crash into, far above the islands' sky — unless it is open to the sky
        const top = sw.arena.edge?.top;
        if (top != null && plane.position.y > top) { plane.position.y = top; state.pitchRate = Math.max(state.pitchRate, 0.006); }
        resolveRoomContact(sw, dt);
    } else {
        // Altitude limit: held at the top and nosed gently down (the open sky has no ceiling to crash into)
        if (plane.position.y > ceilingLevel - 2) { plane.position.y = ceilingLevel - 2; state.pitchRate = Math.max(state.pitchRate, 0.006); }
        if (plane.position.y < heightAt(plane.position.x, plane.position.z) + 1.5 || Math.abs(plane.position.x) > MAP_BOUNDARY || Math.abs(plane.position.z) > MAP_BOUNDARY) { if (copilot()) offGround(); else triggerGameOver(); }
    }
}
