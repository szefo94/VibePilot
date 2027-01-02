/**
 * How the farm machines drive: pure numbers, no scene, no input (tests/field.mjs).
 *
 *   GEAR[id]                       what a machine can do: speeds in units per 60 fps frame, `round` its tightest circle at speed
 *   newRide(x, z, heading)         { x, z, heading, v, rate, vx, vz }: where it stands and how it moves
 *   roll(t, gear, input, dt, o)    one simulation step. input { forward, turn } −1 … 1, + turns right; o { load, turbo }:
 *                                  load 0 … 1 is what a plough, a full tank or mud on the wheels takes off its speed
 *   steerFor(t, gear, off, d, o)   for whoever drives without hands (the co-pilot, the tests): the keys that take it to a point `d` away, `off` to
 *                                  the left of its nose → { forward, turn }. o { near, rear, heads }: how close will do; may it get there tail first? true: a short way, a number: up to that far;
 *                                  heads: the point only says which way to go on, nobody has to get there
 *   wheeled({ steers, fixed, lock, … })   the gear of something on wheels. steers, fixed: how far before its middle the steered axle and the one that
 *                                  only rolls stand; lock: how far its wheels turn, in radians. `round`, its tightest circle, follows from these
 *   turnWheels(wheels, t, gear, dt, size)   rolls and turns the wheels of a model: each stands across the line to the middle of the circle it drives,
 *                                  the inner ones more, so that no wheel ever slips sideways
 *   keepOut(t, points, solids, blocks)   `points` [[x, z, r]] of its own out of walls (sim/solids.js) and of `blocks` [{ x, z, r }] → how hard it hit
 *
 * Unlike the tank these have wheels: they turn as a car does. The keys turn the wheels, `steer` is their angle, and the circle follows from it and
 * from how far apart the axles are; standing they do not turn at all, and backwards the nose goes the other way. The axle that is not steered
 * only ever goes the way the machine points. What runs on tracks (excavator, wrecking crane) has a `pivot` in its gear, how fast it turns standing
 * still, and a `round` of its own; its nose always goes the way the key says.
 */
export const wheeled = gear => Object.freeze({ lock: 0.6, ...gear, round: Math.abs(gear.steers - gear.fixed) / Math.tan(gear.lock ?? 0.6) });
export const GEAR = Object.freeze({
    tractor: wheeled({ speed: 2, back: 1.2, ease: 0.06, brake: 0.12, steers: 22.3, fixed: -16.7 }),
    combine: wheeled({ speed: 1.75, back: 1, ease: 0.045, brake: 0.1, steers: -38, fixed: 15.6, lock: 0.7 }),
    loader: wheeled({ speed: 2.1, back: 1.5, ease: 0.09, brake: 0.14, steers: 14.4, fixed: -20.4 }),
});
export const TURBO = 1.5;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), share = (k, dt) => 1 - Math.pow(1 - k, dt);
export const newRide = (x = 0, z = 0, heading = 0) => ({ x, z, heading, steer: 0, leaves: 0, way: 1, side: 0, v: 0, rate: 0, vx: 0, vz: 0, px: 0, pz: 0 });

/** How much the way bends: 1 / the radius of the circle its fixed axle is on, + to the left. */
const bendOf = (t, gear) => Math.tan(t.steer) / Math.abs(gear.steers - gear.fixed);

export function roll(t, gear, input, dt, { load = 0, turbo = false } = {}) {
    const f = clamp(input.forward, -1, 1), top = (f < 0 ? gear.back : gear.speed) * (1 - load) * (turbo ? TURBO : 1), want = f * top;
    t.v += (want - t.v) * share(!f || want * t.v < 0 ? gear.brake : gear.ease * (turbo ? 2 : 1), dt);
    let slide = 0; const was = t.heading;
    if (gear.pivot) { const wish = -clamp(input.turn, -1, 1) * Math.max(gear.pivot, Math.min(Math.abs(t.v), gear.speed) / gear.round); t.rate += (wish - t.rate) * share(0.2, dt); }
    else { t.steer += (-clamp(input.turn, -1, 1) * gear.lock - t.steer) * share(0.14, dt); t.rate = t.v * bendOf(t, gear); slide = -t.rate * gear.fixed; } // (its middle swings out, for it turns about the fixed axle)
    t.heading += t.rate * dt; const way = (was + t.heading) / 2, s = Math.sin(way), c = Math.cos(way);
    // (px, pz): what it was pushed with, by a boar or by her; it dies away
    const keep = Math.pow(0.9, dt); t.px *= keep; t.pz *= keep;
    t.vx = s * t.v + c * slide + t.px; t.vz = c * t.v - s * slide + t.pz;
    t.x += t.vx * dt; t.z += t.vz * dt;
    return t;
}

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), STEP = 3, FAR = 130, BACKS = [24, 48, 78], ghost = newRide();
/** The simple way there: the wheels towards it, nose first (way 1) or tail first (-1). */
const towards = (off, way) => clamp(-wrap(way > 0 ? off : off + Math.PI) * 2.4, -1, 1) * way;
/** Tried out in the head: `back` frames the other way with the wheels at `side`, then the simple way → how many frames until it is there, or Infinity. */
function trial(t, gear, off, d, near, way, back = 0, side = 0) {
    const g = Object.assign(ghost, { x: 0, z: 0, heading: 0, v: t.v, steer: t.steer ?? 0, rate: 0, px: 0, pz: 0 }), X = Math.sin(off) * d, Z = Math.cos(off) * d, input = { forward: 0, turn: 0 };
    for (let n = 0; n < FAR; n++) {
        const dx = X - g.x, dz = Z - g.z, first = n * STEP < back; if (Math.hypot(dx, dz) < near) return n * STEP;
        input.forward = first ? -way : way; input.turn = first ? side : towards(Math.atan2(dx, dz) - g.heading, way); roll(g, gear, input, STEP);
    }
    return Infinity;
}
export function steerFor(t, gear, off, d, { near = 8, rear = false, heads = false } = {}) {
    const tail = rear && d < (rear === true ? 90 : rear) && Math.abs(off) > 1.9;
    if (gear.pivot) { const way = tail ? -1 : 1; return { forward: way, turn: towards(off, way) * way }; }
    if (t.leaves > 0) { t.leaves--; return { forward: -t.way, turn: t.side }; } // what it has begun it finishes, or it would dither
    if (heads) return { forward: 1, turn: towards(off, 1) };
    // (`close`: never less than it covers in one STEP of the trial, or a fast one would jump over the place.)
    // A point beside it can lie within its tightest circle, and it would go round and round it. So: which way is it there soonest, with a move back first or without?
    const close = Math.max(near, 6, gear.speed * STEP * 0.55); let best = trial(t, gear, off, d, close, 1), way = 1, back = 0, side = 0;
    if (tail) { const n = trial(t, gear, off, d, close, -1) + 10; if (n < best) { best = n; way = -1; } }
    if (best > d / gear.speed * 1.3 + 50) for (const w of tail ? [1, -1] : [1]) for (const b of BACKS) for (const q of [1, -1]) { const n = trial(t, gear, off, d, close, w, b, q) + 20; if (n < best) { best = n; way = w; back = b; side = q; } }
    if (back) { t.leaves = back; t.way = way; t.side = side; return { forward: -way, turn: side }; }
    return { forward: way, turn: towards(off, way) };
}
export function turnWheels(wheels, t, gear, dt, size = 1) {
    const bend = bendOf(t, gear);
    for (const w of wheels) {
        const across = (w.position.z * size - gear.fixed) * bend, along = 1 - w.position.x * size * bend;
        w.rotation.order = 'YXZ'; w.rotation.y = Math.atan2(across, along); w.rotation.x += t.v * Math.hypot(across, along) / (w.r * size) * dt;
    }
}

const _hit = { kind: 0, nx: 0, ny: 0, nz: 0, depth: 0 };
export function keepOut(t, points, solids, blocks = [], floor = 0) {
    let hard = 0;
    const out = (nx, nz, deep) => { t.x += nx * deep; t.z += nz * deep; const into = -(t.vx * nx + t.vz * nz); if (into > 0) { hard = Math.max(hard, into); t.v *= Math.max(0, 1 - into / 3); } };
    for (let round = 0; round < 2; round++) for (const [px, pz, r] of points) {
        const s = Math.sin(t.heading), c = Math.cos(t.heading), x = t.x + px * c + pz * s, z = t.z - px * s + pz * c;
        if (solids.hit(x, floor + r + 6, z, r, 0, _hit) !== 0) { const flat = Math.hypot(_hit.nx, _hit.nz); if (flat > 0.3) out(_hit.nx / flat, _hit.nz / flat, _hit.depth / flat + 0.02); }
        for (const b of blocks) { const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz) || 1, deep = r + b.r - d; if (deep > 0) out(dx / d, dz / d, deep); }
    }
    return hard;
}
