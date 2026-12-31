/**
 * What an aircraft tows on a line: pure numbers, no scene (tests/tow.mjs). The line only pulls. The air holds the load back, so it trails
 * behind in flight, swings out in a turn and hangs straight down when the aircraft all but stands.
 *
 *   newTow(tip, l)               { x, y, z, vx, vy, vz }: at rest under the tip on a line `l` long
 *   trail(o, tip, l, dt, floor)  one simulation step; `tip` { x, y, z } is where the line begins now, `floor` how low the load can get
 *   trailing(v)                  how far off the plumb line it settles at the steady speed v, in radians
 */
export const PULL = 0.042, DRAG = 0.06; // per 60 fps frame: the fall, and the share of its speed the air takes off it
const JUMP = 60;                       // farther than this from the tip it was not flown there but set there (a respawn)

export const newTow = (tip, l) => ({ x: tip.x, y: tip.y - l, z: tip.z, vx: 0, vy: 0, vz: 0 });

export function trail(o, tip, l, dt, floor = -Infinity) {
    if (!(dt > 0)) return o;
    if (Math.hypot(o.x - tip.x, o.y - tip.y, o.z - tip.z) > l + JUMP) return Object.assign(o, newTow(tip, l));
    const keep = Math.pow(1 - DRAG, dt), { x, y, z } = o;
    o.vy -= PULL * dt; o.vx *= keep; o.vy *= keep; o.vz *= keep;
    o.x += o.vx * dt; o.y = Math.max(floor, o.y + o.vy * dt); o.z += o.vz * dt;
    const dx = o.x - tip.x, dy = o.y - tip.y, dz = o.z - tip.z, far = Math.hypot(dx, dy, dz);
    if (far > l) { const k = l / far; o.x = tip.x + dx * k; o.y = tip.y + dy * k; o.z = tip.z + dz * k; } // taut
    o.vx = (o.x - x) / dt; o.vy = (o.y - y) / dt; o.vz = (o.z - z) / dt;
    return o;
}

export const trailing = v => Math.atan2(DRAG * v / (1 - DRAG), PULL);
