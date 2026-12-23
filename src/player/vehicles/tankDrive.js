/**
 * How the toy tank drives: pure numbers, no scene, no input (tests/tank.mjs).
 *
 *   newDrive()                          { x, y, z, heading, vx, vz, vy, air, spring, knock }: where it stands and how it moves
 *   drive(t, input, dt, world)          one simulation step: tracks, grip, slope, a hop off an edge → t
 *       input   { forward, turn } −1 … 1      world   { floorAt(x, z, y), grip(x, z) }: the ground under it; 1 holds, 0 is ice
 *   bump(t, solids, tMs, out)           out of what it ran into, along the wall it touched → how hard it hit, 0 when it did not
 *   springOff(t)                        the wound-up spring: a leap forward
 *   bounce(dir, n, out)                 a rubber shell off a wall with the unit normal n
 *   lob(from, to)                       the mortar's arc: { time, height } in frames and units
 *
 * What there is to learn: the tracks hold on a carpet and slide on a polished floor, a fast tank turns wider, and going
 * backwards the nose still turns the way the key says. Speeds in units per 60 fps frame, `y` is the foot of the tank.
 */
export const TANK = Object.freeze({
    r: 15, half: 12,                    // two spheres of radius r, `half` before and behind the middle, are what bumps into walls
    step: 14,                           // what it climbs without a ramp
    speed: 1.75, back: 1.15, ease: 0.07, brake: 0.12,
    turn: 0.04, turnFast: 0.028, turnEase: 0.2,
    grip: 0.3, slide: 0.045,            // the share of the sideways speed lost per frame, on a carpet and on a polished floor
    gravity: 0.09,
    spring: 24, springSpeed: 4.6, springHop: 2, // half its own length high, and some five lengths far
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const share = (k, dt) => 1 - Math.pow(1 - k, dt);

export const newDrive = (x = 0, y = 0, z = 0, heading = 0) => ({ x, y, z, heading, vx: 0, vz: 0, vy: 0, rate: 0, air: false, landed: 0, spring: 0 });
/** Its speed along its nose. */
export const ahead = t => t.vx * Math.sin(t.heading) + t.vz * Math.cos(t.heading);

export function drive(t, input, dt, world) {
    const fast = Math.min(1, Math.abs(ahead(t)) / TANK.speed), grip = world.grip?.(t.x, t.z) ?? 1;
    const wish = clamp(input.turn, -1, 1) * (TANK.turn + (TANK.turnFast - TANK.turn) * fast) * (t.air ? 0.35 : 1);
    t.rate += (wish - t.rate) * share(TANK.turnEase, dt);
    t.heading += t.rate * dt;
    const sin = Math.sin(t.heading), cos = Math.cos(t.heading);
    let along = t.vx * sin + t.vz * cos, across = t.vx * cos - t.vz * sin;
    if (!t.air) {
        const f = clamp(input.forward, -1, 1), want = t.spring > 0 ? TANK.springSpeed : f * (f < 0 ? TANK.back : TANK.speed);
        const stopping = !f || want * along < 0, hold = 0.35 + 0.65 * grip; // on a polished floor the tracks spin before they bite
        along += (want - along) * share(t.spring > 0 ? 0.3 : (stopping ? TANK.brake : TANK.ease) * hold, dt);
        across *= 1 - share(TANK.slide + (TANK.grip - TANK.slide) * grip, dt);
    }
    t.spring = Math.max(0, t.spring - dt);
    t.vx = along * sin + across * cos; t.vz = along * cos - across * sin;
    t.x += t.vx * dt; t.z += t.vz * dt;
    // The ground: up a step or a ramp at once, off an edge it falls
    const floor = world.floorAt(t.x, t.z, t.y + TANK.step);
    t.landed = 0;
    if (t.air || floor < t.y - 5 || t.vy > 0) {
        t.vy -= TANK.gravity * dt; t.y += t.vy * dt; t.air = true;
        if (t.y <= floor && t.vy <= 0) { t.landed = -t.vy; t.y = floor; t.vy = 0; t.air = false; }
    } else { t.y += (floor - t.y) * share(floor > t.y ? 0.35 : 0.5, dt); t.vy = 0; }
    return t;
}

export function springOff(t) { t.spring = TANK.spring; if (!t.air) { t.vy = TANK.springHop; t.air = false; t.y += 0.01; } const s = Math.sin(t.heading), c = Math.cos(t.heading); t.vx += s * 2; t.vz += c * 2; }

const _hit = { kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 };
export function bump(t, solids, tMs = 0) {
    let hard = 0;
    for (const s of [1, -1]) {
        const ox = Math.sin(t.heading) * TANK.half * s, oz = Math.cos(t.heading) * TANK.half * s;
        if (solids.hit(t.x + ox, t.y + TANK.step + TANK.r, t.z + oz, TANK.r, tMs, _hit) === 0) continue;
        const flat = Math.hypot(_hit.nx, _hit.nz);
        if (flat < 0.3) continue; // from above or below: not a wall
        const nx = _hit.nx / flat, nz = _hit.nz / flat, push = _hit.depth / flat;
        t.x += nx * push; t.z += nz * push;
        const into = -(t.vx * nx + t.vz * nz);
        if (into > 0) { t.vx += nx * into; t.vz += nz * into; hard = Math.max(hard, into); }
    }
    return hard;
}

export function bounce(d, n, out = { x: 0, y: 0, z: 0 }) {
    const k = 2 * (d.x * n.x + d.y * n.y + d.z * n.z), x = d.x - k * n.x, y = d.y - k * n.y, z = d.z - k * n.z;
    out.x = x; out.y = y; out.z = z;
    return out;
}

export const lob = distance => ({ time: 40 + distance * 0.09, height: 130 + distance * 0.25 });
