/**
 * What hangs on a rope from the tip of a crane: pure numbers, no scene (tests/crane.mjs). The rope only pulls, so what hangs on it swings, lies
 * down when the rope is long enough, and flies on when it is let go in the middle of a swing.
 *
 *   newHook(tip, l)              { x, y, z, vx, vy, vz, l }: at rest under the tip on a rope `l` long
 *   swing(h, tip, dt, o)         one simulation step; `tip` { x, y, z } is where the rope begins now
 *       o.calm     the share of its swing it loses in a frame
 *       o.low      how far below h the load reaches (0: nothing hangs there)
 *       o.under    (x, z) → how high the ground is there, or whatever it could lie on. It is not pushed into a wall: a step of more than STEP
 *   lands(p, y, reach)           where p { x, y, z, vx, vy, vz } comes down to the height y: { x, z, t }
 *   fly(p, dt)                   one step of its flight
 *   tilt(h, tip)                 how far it hangs from the plumb line, in radians
 */
export const G = 0.27, STEP = 9, SLACK = 46;
const PARTS = 2;

export const newHook = (tip, l) => ({ x: tip.x, y: tip.y - l, z: tip.z, vx: 0, vy: 0, vz: 0, l, tx: tip.x, ty: tip.y, tz: tip.z });

export function swing(h, tip, dt, { calm = 0.012, low = 0, under = null } = {}) {
    if (!(dt > 0)) return h;
    const d = dt / PARTS, ax = (tip.x - h.tx) / dt, ay = (tip.y - h.ty) / dt, az = (tip.z - h.tz) / dt, keep = Math.pow(1 - calm, d);
    for (let i = 1; i <= PARTS; i++) {
        const k = i / PARTS, x0 = h.tx + (tip.x - h.tx) * k, y0 = h.ty + (tip.y - h.ty) * k, z0 = h.tz + (tip.z - h.tz) * k, wasX = h.x, wasZ = h.z;
        h.vy -= G * d; h.vx = ax + (h.vx - ax) * keep; h.vz = az + (h.vz - az) * keep;
        h.x += h.vx * d; h.y += h.vy * d; h.z += h.vz * d;
        if (under) {
            let floor = under(h.x, h.z) + low;
            if (h.y < floor - STEP && Math.hypot(wasX - x0, h.y - y0, wasZ - z0) < h.l + SLACK) { h.x = wasX; h.z = wasZ; h.vx *= -0.3; h.vz *= -0.3; floor = under(h.x, h.z) + low; } // a wall; when the rope is dragged on it goes over it
            if (h.y < floor) { h.y = floor; if (h.vy < 0) h.vy = 0; const grip = Math.pow(low ? 0.8 : 0.9, d); h.vx *= grip; h.vz *= grip; }
        }
        const dx = h.x - x0, dy = h.y - y0, dz = h.z - z0, far = Math.hypot(dx, dy, dz);
        if (far > h.l) { // the rope is taut
            const nx = dx / far, ny = dy / far, nz = dz / far, out = (h.vx - ax) * nx + (h.vy - ay) * ny + (h.vz - az) * nz;
            const wall = under && h.y - (far - h.l) * ny < under(h.x - (far - h.l) * nx, h.z - (far - h.l) * nz) + low - STEP && far < h.l + SLACK;
            if (!wall) { h.x = x0 + nx * h.l; h.y = y0 + ny * h.l; h.z = z0 + nz * h.l; }
            if (out > 0) { h.vx -= nx * out; h.vy -= ny * out; h.vz -= nz * out; }
        }
    }
    h.tx = tip.x; h.ty = tip.y; h.tz = tip.z; return h;
}

export function fly(p, dt) { p.vy -= G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; return p; }
export function lands(p, y = 0) { const up = Math.max(0, p.y - y), t = (p.vy + Math.sqrt(Math.max(0, p.vy * p.vy + 2 * G * up))) / G; return { x: p.x + p.vx * t, z: p.z + p.vz * t, t }; }
export const tilt = (h, tip) => Math.atan2(Math.hypot(h.x - tip.x, h.z - tip.z), Math.max(1, tip.y - h.y));
