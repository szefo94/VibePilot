/**
 * Balls on a table with six pockets, as pure numbers (tests/billiards.mjs): no scene, no input. The rules are in cueRules.js, the opponent's
 * head in cueBot.js, the place in toybox/rooms/cue*.js.
 *
 *   createTable({ a, b, r, corner, middle })   a, b: half its length (x) and width (z), to the noses of the cushions; r: a ball's radius;
 *                                              corner, middle: how wide the pockets' mouths are, in balls
 *                                              → { a, b, r, segs, pockets: [{ x, z, r, mouth: [x, z] }] }
 *   ball(id, x, z)                             { id, x, z, vx, vz, wx, wz, down }: w is the speed its surface rolls at. When w = v it rolls,
 *                                              else it slips, and friction brings the two together: that is all there is to follow and draw
 *   strike(ball, angle, speed, spin)           angle about +y, 0 along +z; spin: one of SPIN
 *   advance(table, balls, log)                 one frame. log: newLog(), what the rules ask of a shot → is anything still moving?
 *   run(table, balls, log)                     until all lie still → frames
 *   sightLine(table, balls, x, z, angle)       what the white meets first on its way: { x, z: its place then, hit: the ball or null, dir: the
 *                                              way that ball leaves, off: the way the white leaves, far }
 *   freeAt(table, balls, x, z, but)            may a ball be put there?
 *   pile(x, z, r, ids)                         balls stacked storey on storey, nine, five and one, a corner of the lowest towards −x → [ball]
 * A stacked ball has more: h: how high it lies (a storey is 2 r), set: it stands and waits, up: it is in the air. As soon as a ball of the lowest
 * storey is moved the whole pile comes down: what falls pushes aside what it falls on, until every ball lies on the cloth. Balls on the cloth
 * never leave it.
 * Speeds in units per 60 fps frame. Every meeting is found by its moment, not by overlap, so that a pot aimed right goes in right.
 */
export const ROLL = 0.034, SLIP = 0.24, STRONGEST = 30, WEAKEST = 2.2;
export const SPIN = Object.freeze({ draw: -0.75, plain: 0.45, follow: 1.35 });
export const LEAN = 0.09; // how far the pile is turned: a straight break is no sure pot
const GRAVITY = 0.7, THUMP = 0.3, DRAG = 0.22, PARTS = 4, SHOVE = 0.8; // what falls: how fast, how much it bounces, how much it is carried along by what it touches; how hard it parts what it lies on
const BOUNCE = 0.95, RAIL = 0.78, ALONG = 0.95, STILL = 0.035, EPS = 1e-6;

export function createTable({ a, b, r, corner, middle }) {
    const c = corner * 2 * r / Math.SQRT2, m = middle * r, f = 2.4 * r, segs = [];
    const seg = (x0, z0, x1, z1, rail) => { const l = Math.hypot(x1 - x0, z1 - z0); segs.push({ x0, z0, x1, z1, l, ux: (x1 - x0) / l, uz: (z1 - z0) / l, rail }); };
    for (const s of [-1, 1]) {
        for (const k of [-1, 1]) {
            seg(k * m, s * b, k * (a - c), s * b, true); seg(k * (a - c), s * b, k * (a - c + f), s * (b + f), false); // the nose, and the way into the corner
            seg(k * m, s * b, k * m * 0.86, s * (b + f), false); seg(s * a, k * (b - c), s * (a + f), k * (b - c + f), false);
        }
        seg(s * a, -(b - c), s * a, b - c, true);
    }
    const pockets = [];
    for (const k of [-1, 0, 1]) for (const s of [-1, 1]) pockets.push(k ? { x: k * (a + 0.5 * r), z: s * (b + 0.5 * r), r: 1.7 * r, mouth: [k * (a - c / 2), s * (b - c / 2)], wide: corner } : { x: 0, z: s * (b + 0.95 * r), r: 1.5 * r, mouth: [0, s * b], wide: middle });
    return { a, b, r, segs, pockets, c, m };
}
export const ball = (id, x, z) => ({ id, x, z, vx: 0, vz: 0, wx: 0, wz: 0, down: false });
export function pile(x, z, r, ids) {
    const g = (2 * r + 0.25) / Math.SQRT2, c = g * Math.cos(LEAN), s = g * Math.sin(LEAN), layers = [[[-1, -1], [-1, 0], [0, -1], [1, -1], [0, 0], [-1, 1], [0, 1], [1, 0], [1, 1]], [[-1, 0], [0, -1], [0, 0], [0, 1], [1, 0]], [[0, 0]]];
    return layers.flatMap((l, h) => l.map(([i, k]) => [x + 2 * g + (i + k) * c - (i - k) * s, z + (i + k) * s + (i - k) * c, h * 2 * r])).slice(0, ids.length).map(([px, pz, h], i) => Object.assign(ball(ids[i], px, pz), h ? { h, vh: 0, set: true, up: true } : { base: true }));
}
/** Does the pile still stand? */
export const stacked = balls => balls.some(o => o.set && !o.down);
export const newLog = () => ({ first: null, potted: [], rail: false, knocks: 0, hardest: 0, rails: 0 });
export function strike(o, angle, speed, spin = SPIN.plain) { o.vx = Math.sin(angle) * speed; o.vz = Math.cos(angle) * speed; o.wx = o.vx * spin; o.wz = o.vz * spin; }

function rub(o) {
    const sx = o.vx - o.wx, sz = o.vz - o.wz, s = Math.hypot(sx, sz);
    if (s > EPS) { // a sphere: what the ball loses in speed its surface gains two and a half times over
        const k = Math.min(SLIP, s / 3.5) / s; o.vx -= sx * k; o.vz -= sz * k; o.wx += sx * k * 2.5; o.wz += sz * k * 2.5;
        if (s > 3.5 * SLIP) return;
    }
    const v = Math.hypot(o.vx, o.vz); if (v < STILL) { o.vx = o.vz = o.wx = o.wz = 0; return; }
    const k = Math.max(0, 1 - ROLL / v); o.vx *= k; o.vz *= k; o.wx = o.vx; o.wz = o.vz;
}
/** When two circles meet whose middles are (dx, dz) apart, closing at (vx, vz), at the distance `d`; Infinity if never. */
function meet(dx, dz, vx, vz, d) {
    const b = dx * vx + dz * vz; if (b <= 0) return Infinity; const c = dx * dx + dz * dz - d * d; if (c <= 0) return 0;
    const a = vx * vx + vz * vz, q = b * b - a * c; return q < 0 ? Infinity : c / (b + Math.sqrt(q));
}
const _n = { x: 0, z: 0 };
/** When a ball meets this piece of cushion; the way it is pushed off is left in _n. */
function rail(s, x, z, vx, vz, r) {
    let nx = -s.uz, nz = s.ux, d = (x - s.x0) * nx + (z - s.z0) * nz; if (d < 0) { nx = -nx; nz = -nz; d = -d; }
    const into = -(vx * nx + vz * nz); let best = Infinity;
    if (into > EPS) { const t = Math.max(0, (d - r) / into), along = (x + vx * t - s.x0) * s.ux + (z + vz * t - s.z0) * s.uz; if (along >= 0 && along <= s.l) { best = t; _n.x = nx; _n.z = nz; } }
    if (best < Infinity) return best;
    for (const [ex, ez] of [[s.x0, s.z0], [s.x1, s.z1]]) { const t = meet(ex - x, ez - z, vx, vz, r); if (t < best) { best = t; const px = x + vx * t - ex, pz = z + vz * t - ez, l = Math.hypot(px, pz) || 1; _n.x = px / l; _n.z = pz / l; } }
    return best;
}

/** The pile is touched: everything in it is loose, and what lies high leans a little outwards. */
function tumble(balls) {
    const high = balls.filter(o => o.set), x = high.reduce((s, o) => s + o.x, 0) / high.length, z = high.reduce((s, o) => s + o.z, 0) / high.length;
    for (const o of high) { const a = Math.atan2(o.x - x + Math.sin(o.id * 2.4), o.z - z + Math.cos(o.id * 2.4)); o.set = false; o.air = 0; o.vx = Math.sin(a) * 0.5; o.vz = Math.cos(a) * 0.5; }
    for (const o of balls) o.base = false;
}
/** Where a ball in the air may be: over the table, or on its way into a pocket. */
function keepIn({ a, b, r, c, m }, o) {
    if (Math.abs(o.z) < b - c && Math.abs(o.x) > a - r) o.x = Math.sign(o.x) * (a - r);
    if (Math.abs(o.x) < a - c && Math.abs(o.x) > m && Math.abs(o.z) > b - r) o.z = Math.sign(o.z) * (b - r);
}
/** A moment in the life of what falls: weight, and whatever it touches. The cloth carries the other ball, so that is only pushed aside. */
function fall(table, balls, log, dt) {
    const { r } = table, high = balls.filter(o => o.up && !o.down); for (const o of high) { o.air += dt; o.vh -= GRAVITY * dt; o.h += o.vh * dt; }
    for (const o of high) for (const p of balls) {
        if (p === o || p.down || (p.up && p.id < o.id)) continue; const dh = (p.h ?? 0) - o.h; if (dh > 2 * r || dh < -2 * r) continue;
        let dx = p.x - o.x, dz = p.z - o.z; const flat = Math.hypot(dx, dz); if (flat < 0.01) { dx = Math.sin(o.id * 2.4) * 0.01; dz = Math.cos(o.id * 2.4) * 0.01; }
        const d = Math.sqrt(dx * dx + dz * dz + dh * dh); if (d >= 2 * r || d < EPS) continue;
        const nx = dx / d, nz = dz / d, nh = dh / d, side = nx * nx + nz * nz, over = 2 * r - d, k = p.up ? 0.5 : 1; o.x -= nx * over * k; o.z -= nz * over * k; o.h -= nh * over * k; if (p.up) { p.x += nx * over * k; p.z += nz * over * k; p.h += nh * over * k; keepIn(table, p); } keepIn(table, o);
        if (!p.up && nh < -0.1) { const l = Math.hypot(dx, dz), w = -SHOVE * nh * dt, wx = dx / l * w, wz = dz / l * w; p.vx += wx; p.vz += wz; o.vx -= wx * 0.5; o.vz -= wz * 0.5; } // (nobody balances)
        const rx = o.vx - p.vx, rz = o.vz - p.vz, rh = o.vh - (p.up ? p.vh : 0), v = rx * nx + rz * nz + rh * nh; if (v <= 0) continue;
        const j = v * (1 + THUMP) / (1 + (p.up ? 1 : Math.max(side, 0.02))), sx = rx - v * nx, sz = rz - v * nz, s = Math.hypot(sx, sz), f = s > EPS ? Math.min(DRAG * j, s / 2) / s : 0;
        o.vx -= nx * j + sx * f; o.vz -= nz * j + sz * f; o.vh -= nh * j; p.vx += nx * j + sx * f; p.vz += nz * j + sz * f; if (p.up) p.vh += nh * j;
        if (v > 1.5) { log.knocks++; log.hardest = Math.max(log.hardest, v / 2); } if (log.first === null && (o.id === 0 || p.id === 0)) log.first = o.id === 0 ? p.id : o.id;
    }
    for (const o of high) if (o.h <= 0) { // down on the cloth; from there on it is a ball like the others
        o.h = 0; if (o.vh < -3) { log.falls = (log.falls ?? 0) + 1; o.vh *= -THUMP; } else { o.vh = 0; o.up = false; o.wx = o.vx; o.wz = o.vz; }
    }
}
export function advance(table, balls, log) {
    if (stacked(balls) && balls.some(o => o.base && !o.down && (o.vx || o.vz))) tumble(balls);
    if (!balls.some(o => o.up && !o.set && !o.down)) return glide(table, balls, log, 1);
    for (const o of balls) if (!o.up && !o.down && (o.vx || o.vz || o.wx || o.wz)) rub(o);
    for (let i = 0; i < PARTS; i++) { glide(table, balls, log, 1 / PARTS, false); fall(table, balls, log, 1 / PARTS); }
    return true;
}
function glide(table, balls, log, time, rubs = true) {
    const { r, segs, pockets, a, b } = table, live = balls.filter(o => !o.down && !o.set); let left = time, going = false;
    if (rubs) for (const o of live) if (o.vx || o.vz || o.wx || o.wz) rub(o);
    for (let n = 0; n < 90 && left > EPS; n++) {
        let t = left, one = null, two = null, nx = 0, nz = 0, seg = null;
        for (let i = 0; i < live.length; i++) {
            const o = live[i]; if (o.down) continue; const moves = o.vx !== 0 || o.vz !== 0;
            if (moves && (Math.abs(o.x) > a - r - 32 || Math.abs(o.z) > b - r - 32)) for (const s of segs) { const q = rail(s, o.x, o.z, o.vx, o.vz, r); if (q < t) { t = q; one = o; two = null; seg = s; nx = _n.x; nz = _n.z; } }
            for (let j = i + 1; j < live.length; j++) {
                const p = live[j]; if (p.down || o.up || p.up || (!moves && p.vx === 0 && p.vz === 0)) continue;
                const dx = p.x - o.x, dz = p.z - o.z; if (dx > 110 || dx < -110 || dz > 110 || dz < -110) continue;
                const q = meet(dx, dz, o.vx - p.vx, o.vz - p.vz, 2 * r); if (q < t) { t = q; one = o; two = p; }
            }
        }
        for (const o of live) if (!o.down) { o.x += o.vx * t; o.z += o.vz * t; }
        left -= t;
        for (const o of live) { // gone?
            if (o.down || o.h > r || (Math.abs(o.x) < a - 2.2 * r && Math.abs(o.z) < b - 1.5 * r)) continue;
            for (const p of pockets) if (Math.hypot(o.x - p.x, o.z - p.z) < p.r || Math.abs(o.x) > a || Math.abs(o.z) > b) { o.down = true; o.up = false; o.h = 0; o.pocket = pockets.reduce((m, q) => (Math.hypot(o.x - q.x, o.z - q.z) < Math.hypot(o.x - m.x, o.z - m.z) ? q : m)); o.fall = Math.hypot(o.vx, o.vz); o.vx = o.vz = o.wx = o.wz = 0; log.potted.push(o.id); break; }
        }
        if (!one) break; if (one.down || two?.down) continue;
        if (two) {
            const dx = two.x - one.x, dz = two.z - one.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, j = ((one.vx - two.vx) * ux + (one.vz - two.vz) * uz) * (1 + BOUNCE) / 2; if (j <= 0) continue;
            one.vx -= ux * j; one.vz -= uz * j; two.vx += ux * j; two.vz += uz * j; log.knocks++; log.hardest = Math.max(log.hardest, j);
            if (log.first === null && (one.id === 0 || two.id === 0)) log.first = one.id === 0 ? two.id : one.id;
        } else {
            const into = one.vx * nx + one.vz * nz, tx = one.vx - into * nx, tz = one.vz - into * nz, wn = one.wx * nx + one.wz * nz, k = seg.rail ? RAIL : 0.5;
            one.vx = tx * ALONG - into * nx * k; one.vz = tz * ALONG - into * nz * k; one.wx = (one.wx - wn * nx) * ALONG - wn * nx * 0.35; one.wz = (one.wz - wn * nz) * ALONG - wn * nz * 0.35;
            log.rails++; log.thud = Math.max(log.thud ?? 0, -into); if (log.first !== null && seg.rail) log.rail = true;
        }
    }
    for (const o of live) if (!o.down && (o.vx || o.vz || o.wx || o.wz)) { going = true; break; }
    return going;
}
export function run(table, balls, log, most = 2400) { let n = 0; while (n < most && advance(table, balls, log)) n++; return n; }

export function sightLine(table, balls, x, z, angle, but = 0) {
    const vx = Math.sin(angle), vz = Math.cos(angle), r = table.r; let far = Infinity, hit = null, nx = 0, nz = 0;
    for (const s of table.segs) { const t = rail(s, x, z, vx, vz, r); if (t < far) { far = t; nx = _n.x; nz = _n.z; } }
    for (const o of balls) { if (o.down || o.set || o.id === but) continue; const t = meet(o.x - x, o.z - z, vx, vz, 2 * r); if (t < far) { far = t; hit = o; } }
    if (far === Infinity) far = 0; const at = { x: x + vx * far, z: z + vz * far, hit, far, dir: null, off: null };
    if (hit) { nx = (hit.x - at.x) / (2 * r); nz = (hit.z - at.z) / (2 * r); const k = vx * nx + vz * nz; at.dir = Math.atan2(nx, nz); at.full = k; if (k < 0.995) at.off = Math.atan2(vx - k * nx, vz - k * nz); } else { const k = 2 * (vx * nx + vz * nz); at.off = Math.atan2(vx - k * nx, vz - k * nz); }
    return at;
}
export const freeAt = (table, balls, x, z, but = null) => Math.abs(x) <= table.a - table.r && Math.abs(z) <= table.b - table.r && balls.every(o => o.down || o === but || Math.hypot(o.x - x, o.z - z) >= 2 * table.r + 0.2);
