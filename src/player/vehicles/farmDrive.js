/**
 * How the farm machines drive: pure numbers, no scene, no input (tests/field.mjs).
 *
 *   GEAR[id]                       what a machine can do: speeds in units per 60 fps frame, `round` its tightest circle at speed
 *   newRide(x, z, heading)         { x, z, heading, v, rate, vx, vz }: where it stands and how it moves
 *   roll(t, gear, input, dt, o)    one simulation step. input { forward, turn } −1 … 1, + turns right; o { load, turbo }:
 *                                  load 0 … 1 is what a plough, a full tank or mud on the wheels takes off its speed
 *   steerFor(t, gear, off, d, o)   for whoever drives without hands (the co-pilot, the tests): the keys that take it to a point `d` away, `off` to
 *                                  the left of its nose → { forward, turn }. o { near, rear }: how close will do; may it get there tail first? true: a short way, a number: up to that far
 *   steerWheels(wheels, turn, dt, first, lock)   turns the pair of wheels from `first` on as they are steered
 *   keepOut(t, points, solids, blocks)   `points` [[x, z, r]] of its own out of walls (sim/solids.js) and of `blocks` [{ x, z, r }] → how hard it hit
 *
 * Unlike the tank these have wheels: they turn only while they roll, always on the same circle, and backwards the nose goes the other way,
 * as in a car. What runs on tracks (excavator, wrecking crane) has a `pivot` in its gear, how fast it turns standing still, and its nose always
 * goes the way the key says.
 */
export const GEAR = Object.freeze({
    tractor: Object.freeze({ speed: 2, back: 1.2, ease: 0.06, brake: 0.12, round: 36 }),
    combine: Object.freeze({ speed: 1.75, back: 1, ease: 0.045, brake: 0.1, round: 40 }),
    loader: Object.freeze({ speed: 2.1, back: 1.5, ease: 0.09, brake: 0.14, round: 32 }),
});
export const TURBO = 1.5;
const LEAVES = 36;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), share = (k, dt) => 1 - Math.pow(1 - k, dt);
export const newRide = (x = 0, z = 0, heading = 0) => ({ x, z, heading, leaves: 0, v: 0, rate: 0, vx: 0, vz: 0, px: 0, pz: 0 });

export function roll(t, gear, input, dt, { load = 0, turbo = false } = {}) {
    const f = clamp(input.forward, -1, 1), top = (f < 0 ? gear.back : gear.speed) * (1 - load) * (turbo ? TURBO : 1), want = f * top;
    t.v += (want - t.v) * share(!f || want * t.v < 0 ? gear.brake : gear.ease * (turbo ? 2 : 1), dt);
    const bend = clamp(t.v, -gear.speed, gear.speed) / gear.round, wish = -clamp(input.turn, -1, 1) * (gear.pivot ? Math.max(gear.pivot, Math.abs(bend)) : bend);
    t.rate += (wish - t.rate) * share(0.2, dt); t.heading += t.rate * dt;
    // (px, pz): what it was pushed with, by a boar or by her; it dies away
    const keep = Math.pow(0.9, dt); t.px *= keep; t.pz *= keep;
    t.vx = Math.sin(t.heading) * t.v + t.px; t.vz = Math.cos(t.heading) * t.v + t.pz;
    t.x += t.vx * dt; t.z += t.vz * dt;
    return t;
}

export function steerFor(t, gear, off, d, { near = 8, rear = false } = {}) {
    const tail = rear && d < (rear === true ? 90 : rear) && Math.abs(off) > 1.9, o = tail ? Math.atan2(Math.sin(off + Math.PI), Math.cos(off + Math.PI)) : off, way = tail ? -1 : 1;
    // Inside its tightest circle it would go round and round it: first away from it on the other lock, for LEAVES steps at least, or it would dither
    const R = gear.round * 1.05, inside = !gear.pivot && Math.abs(o) > 0.3 && R - Math.hypot(Math.abs(Math.sin(off)) * d - R, Math.cos(off) * d) > near;
    t.leaves = Math.abs(o) < 0.15 ? 0 : t.leaves > 1 ? t.leaves - 1 : inside ? LEAVES : 0;
    const forward = t.leaves > 0 ? -way : way; return { forward, turn: clamp(-o * 2.4, -1, 1) * (gear.pivot ? 1 : forward) };
}
export function steerWheels(wheels, turn, dt, first = 0, lock = 0.42) {
    for (let i = first; i < first + 2; i++) { const r = wheels[i].rotation; r.order = 'YXZ'; r.y += (-turn * lock - r.y) * share(0.2, dt); }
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
