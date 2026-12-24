/**
 * How a beast is ridden: a third flight model beside the classic one (flight.js) and the arcade one (arcade.js), for a craft that
 * brings `flight` (player/craft.js). It takes the place of both, so key Y has nothing to switch there. Single-player.
 *
 *   thrust   comes in wingbeats, in step with the wings that are drawn (`wings`). Climbing costs speed, a dive gives it back, and in
 *            level flight it glides between slow beats. W: beat hard. S: stand on the wings, down to a hover it cannot hold for long
 *   turning  it leans first and turns after: the lean has a weight of its own, and the turn comes out of the lean. A / D: a flat
 *            turn, neck first. ← / →: thrown on its side, a tight one. No rolls and no loops
 *   the head looks where the mouse points, up to `neck` off the body's own way, and spits there: the beast is slow, its aim is not
 *   walls    a brush is pushed off with the claws and costs a little; head-on and fast is still a crash
 *   wind     setWind(fn): a place's own air, fn(position, out) → out, world units per 60 fps frame. It carries the beast along and
 *            counts for nothing else: neither for drag nor for how hard a wall is hit
 *
 * `flight`, all optional (MOUNT in mountState.js has the rest): speeds in world units and angles in radians, per 60 fps frame.
 */
import { state } from '../state.js';
import { aimAtNose, aiming, readPilot } from './arcade.js';
import { blown, flightNumbers, onLook, wings } from './mountState.js';
import { plane } from './plane.js';

let air = null, breath = 1, sinking = 0, laze = 0;
const push = new THREE.Vector3(), safe = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** A place's own air from now on; null: none. */
export const setWind = fn => { air = fn ?? null; };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), share = (k, dt) => 1 - Math.pow(1 - k, dt), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Attitude and speed for one simulation step; flight.js moves the plane, by its nose and by `drift`. */
export function flyMount(dt) {
    const f = flightNumbers(), w = readPilot(dt), p = plane.position;
    if (w.moved) { push.set(0, 0, 0); sinking = 0; breath = 1; wings.flare = 0; }
    safe.copy(p);
    _e.setFromQuaternion(plane.quaternion);
    let heading = _e.y, rise = -_e.x, lean = _e.z; // + left, + up, + right
    const v = state.speed, flare = wings.flare += (w.down - wings.flare) * share(0.09, dt), agility = 1 + f.slowTurn * flare;

    // --- Where to ---
    let wantLean, wantRise, neck = 0.4 * w.yaw;
    if (w.aim) {
        const off = wrap(Math.atan2(w.aim.x, w.aim.z) - heading), high = Math.asin(clamp(w.aim.y, -1, 1));
        wantLean = clamp(-2.1 * off, -f.lean, f.lean); neck = clamp(off * 2, -1, 1);
        if (w.roll) wantLean = w.roll * f.lean;
        wantRise = clamp((high - rise) * 0.07, -f.pitch, f.pitch);
        wings.yaw += (clamp(off, -f.neck, f.neck) - wings.yaw) * share(0.25, dt); wings.rise += (clamp(high - rise, -f.neck, f.neck) - wings.rise) * share(0.25, dt);
    } else {
        wantLean = clamp(w.roll * f.lean - w.yaw * f.flat, -f.lean, f.lean);
        wantRise = w.pitch ? -w.pitch * f.pitch : clamp(-rise * 0.006, -f.pitch, f.pitch); // hands off, it settles into its glide
        wings.yaw += (w.yaw * 0.35 - wings.yaw) * share(0.12, dt); wings.rise += (-w.pitch * 0.25 - wings.rise) * share(0.12, dt);
    }
    const tired = (1 - smooth(0.12, 0.4, v)) * (1 - flare); // too slow to be carried: the nose goes down by itself
    wantRise -= tired * 0.012;

    // --- The lean, with its weight, and the turn that comes out of it ---
    state.rollRate = clamp(state.rollRate + ((wantLean - lean) * f.swing - state.rollRate * f.settle) * dt, -0.06, 0.06);
    lean += state.rollRate * dt;
    state.yawRate += ((-Math.sin(lean) * f.turn + neck * f.turn * 0.22) * agility - state.yawRate) * share(0.16, dt);
    heading += state.yawRate * dt;
    state.pitchRate += (-wantRise * agility - state.pitchRate) * share(0.1, dt); // (+ is nose down, as in flight.js)
    rise = clamp(rise - state.pitchRate * dt, -f.down, f.up);
    if (rise === f.up || rise === -f.down) state.pitchRate = 0;
    plane.quaternion.setFromEuler(_e.set(-rise, heading, lean));
    wings.lean = lean;

    // --- The beat ---
    const steep = Math.sin(rise); laze += dt / 60;
    const work = Math.max(w.up, clamp(2.2 * steep, 0, 0.85), 0.95 * flare, 0.9 * tired), idle = 0.16 + 0.3 * smooth(-0.1, 0.5, Math.sin(laze * 1.15)); // at rest: a few beats, and a glide
    wings.effort += (work - wings.effort) * share(0.07, dt);
    wings.spread += ((steep < -0.12 && !w.up ? 1 : 1 - Math.max(wings.effort * 1.6, idle)) * (1 - flare) - wings.spread) * share(0.06, dt); wings.spread = clamp(wings.spread, 0, 1);
    wings.wide += (clamp(Math.max(idle, 0.4 + 0.6 * wings.effort) * (1 - 0.85 * wings.spread), 0.06, 1) - wings.wide) * share(0.1, dt);
    wings.phase += dt / 60 * (f.rest + (f.pace - f.rest) * Math.max(wings.effort, idle * 0.5));
    wings.stroke = Math.sin(wings.phase + 0.45 * Math.sin(wings.phase));
    const beat = 1 + 0.75 * wings.wide * (Math.PI * Math.max(0, -Math.cos(wings.phase)) - 1); // all of it on the way down; 1 on the average

    // --- Speed: what the wings give and what height costs, against the drag ---
    const drag = 1 / (1.7 * f.heft), thrust = (f.glide ** 2 + (f.beat ** 2 - f.glide ** 2) * w.up) * beat;
    const fall = steep > 0 ? -f.climb * steep : -(f.dive ** 2 - f.glide ** 2) / Math.sin(f.down) * steep;
    const flying = (thrust + (1 + 0.5 * w.up) * 0.25 * f.climb * Math.max(0, steep) + fall - v * v * (1 + 0.35 * Math.sin(lean) ** 2)) * drag;
    state.speed = clamp(v + (flying * (1 - flare) + (f.hover - v) * 0.03 * flare) * dt, 0.6 * f.hover, 1.15 * f.dive);

    // --- What carries it, and what does not ---
    breath = clamp(breath + (flare > 0.5 && v < 0.4 ? -dt / f.breath : dt / (0.8 * f.breath)), 0, 1);
    const held = flare * smooth(0, 0.3, breath), bare = 1 - smooth(0.1, 0.45, state.speed);
    sinking += (f.sink * bare * (1 - 0.92 * held) - 0.1 * bare * held * (beat - 1) - sinking) * share(0.08, dt);
    push.multiplyScalar(Math.pow(0.93, dt));
    blown.set(0, 0, 0); air?.(p, blown);
}

/** The wings alone, while the co-pilot flies the beast (copilot/fly.js): they beat, harder when it climbs or stands in the air. */
export function beatAlong(dt) {
    const f = flightNumbers(), rise = Math.asin(clamp(_v.set(0, 0, 1).applyQuaternion(plane.quaternion).y, -1, 1)), slow = 1 - smooth(0.1, 0.5, state.speed);
    wings.flare += (slow - wings.flare) * share(0.09, dt); wings.effort += (Math.max(0.35, slow, Math.sin(rise)) - wings.effort) * share(0.07, dt);
    wings.spread += (0 - wings.spread) * share(0.06, dt); wings.wide += (0.4 + 0.6 * wings.effort - wings.wide) * share(0.1, dt); wings.yaw = wings.rise = 0;
    wings.lean = _e.setFromQuaternion(plane.quaternion).z; wings.phase += dt / 60 * (f.rest + (f.pace - f.rest) * wings.effort); wings.stroke = Math.sin(wings.phase + 0.45 * Math.sin(wings.phase));
    push.set(0, 0, 0); sinking = 0; blown.set(0, 0, 0);
}

/** What moves the beast besides its own way forward, into `out`. */
export const drift = out => out.copy(blown).add(push).setY(blown.y + push.y - sinking);
/** Is a wall met this way (normal n) only brushed? Judged by the beast's own speed, whatever the wind does. */
export const brushes = into => into < flightNumbers().claws || state.speed < 0.45;
/** Push off from it. `stuck`: something hard is on the other side, too: back to where the step began. */
export function pushOff(n, stuck) {
    push.addScaledVector(n, 0.55).clampLength(0, 0.9);
    if (stuck) { plane.position.copy(safe); state.speed = flightNumbers().hover; }
    state.rollRate *= 0.3; aimAtNose();
}

/** Which way the head looks, as a unit vector in the world: where it spits. */
function look(out) {
    out.set(0, 0, 1).applyQuaternion(plane.quaternion);
    const a = aiming(); if (!a) return out;
    const off = out.angleTo(a), most = flightNumbers().neck;
    return off <= most ? out.copy(a) : out.lerp(a, Math.sin(most) / (Math.sin(most) + Math.sin(Math.min(Math.PI / 2, off - most)))).normalize();
}
onLook(look);

/** The chase camera's place, into `at`, and what it looks at, into `to`: behind the beast's heading, half its climb, a little down with every beat. */
export function mountCamera([, up, back], at, to, still) {
    _v.set(0, 0, 1).applyQuaternion(plane.quaternion); _n.set(_v.x, 0, _v.z).normalize();
    const p = plane.position, far = -back * 0.95, dip = still ? 0 : 0.75 * wings.stroke * wings.wide;
    at.copy(p).addScaledVector(_n, -far * (1 - 0.25 * Math.abs(_v.y))); at.y += up * 0.9 - far * 0.55 * _v.y - dip;
    const a = aiming(); to.copy(p).addScaledVector(_v, a ? 14 : 24); if (a) to.addScaledVector(a, 14); to.y += 2.2 - 0.4 * dip;
}
