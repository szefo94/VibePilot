/**
 * How the farm machines drive: pure numbers, no scene, no input (tests/field.mjs).
 *
 *   GEAR[id]                       what a machine can do: speeds in units per 60 fps frame, `round` its tightest circle at speed
 *   newRide(x, z, heading)         { x, z, heading, v, rate, vx, vz }: where it stands and how it moves
 *   roll(t, gear, input, dt, o)    one simulation step. input { forward, turn } −1 … 1, + turns right; o { load, turbo }:
 *                                  load 0 … 1 is what a plough, a full tank or mud on the wheels takes off its speed
 *   keepOut(t, points, solids, blocks)   `points` [[x, z, r]] of its own out of walls (sim/solids.js) and of `blocks` [{ x, z, r }] → how hard it hit
 *
 * Unlike the tank these have wheels: they turn by driving. Standing still they creep round slowly, because a farm is no
 * driving test. Backwards the nose still turns the way the key says, as with every other machine of the game.
 */
export const GEAR = Object.freeze({
    tractor: Object.freeze({ speed: 2, back: 1.2, ease: 0.06, brake: 0.12, round: 36, creep: 0.017 }),
    combine: Object.freeze({ speed: 1.75, back: 1, ease: 0.045, brake: 0.1, round: 40, creep: 0.018 }),
    loader: Object.freeze({ speed: 2.1, back: 1.5, ease: 0.09, brake: 0.14, round: 32, creep: 0.026 }),
});
export const TURBO = 1.5;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), share = (k, dt) => 1 - Math.pow(1 - k, dt);
export const newRide = (x = 0, z = 0, heading = 0) => ({ x, z, heading, v: 0, rate: 0, vx: 0, vz: 0, px: 0, pz: 0 });

export function roll(t, gear, input, dt, { load = 0, turbo = false } = {}) {
    const f = clamp(input.forward, -1, 1), top = (f < 0 ? gear.back : gear.speed) * (1 - load) * (turbo ? TURBO : 1), want = f * top;
    t.v += (want - t.v) * share(!f || want * t.v < 0 ? gear.brake : gear.ease * (turbo ? 2 : 1), dt);
    const wish = -clamp(input.turn, -1, 1) * Math.max(gear.creep, Math.min(Math.abs(t.v), gear.speed) / gear.round);
    t.rate += (wish - t.rate) * share(0.2, dt); t.heading += t.rate * dt;
    // (px, pz): what it was pushed with, by a boar or by her; it dies away
    const keep = Math.pow(0.9, dt); t.px *= keep; t.pz *= keep;
    t.vx = Math.sin(t.heading) * t.v + t.px; t.vz = Math.cos(t.heading) * t.v + t.pz;
    t.x += t.vx * dt; t.z += t.vz * dt;
    return t;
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
