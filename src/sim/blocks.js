/**
 * Houses of building blocks that come down as houses do: pure numbers, no scene (tests/blocks.mjs).
 *
 *   A house stands on a grid of cells S wide. What is hit hard enough breaks out of it and lies about as rubble. Then it is asked what still holds:
 *     - what hangs on nothing any more comes off and falls, and bursts where it lands
 *     - a storey with too much on it gives way, and what is above comes down by one (`pancake`); perhaps the next one gives way, too
 *     - what leans out over its supports topples over that edge, and strikes whatever stands there
 *   A stiff house (a chimney) does not break: a push makes it rock, a hard one makes it fall over in one piece.
 *
 *   createYard({ on })              → yard; on(kind, { x, y, z, v, n, house, cell }) is told what happens:
 *                                     bump, hit, break, creak, topple, crush, slam, lie, home, clack
 *     add(plan)                     a house: { id, x, z, yaw, layers, legend, stiff, tame }. `layers` from the ground up, each a list of rows (−z first) of
 *                                   characters (−x first), '.' for nothing; legend[char] = { kind, color, hp }. Every house has { cells, full, share() }
 *       led                         somebody else moves its `lean` { ux, uz, px, py, pz, a }: over which edge, and how far
 *       stiff                       it rocks and falls whole · tame: it never falls by itself (a boss: whoever moves it says what it does)
 *     strike(ball)                  ball { x, y, z, vx, vy, vz, r }: out of whatever it has run into, slower, and the harder it came the bigger the hole
 *     hit(house, x, y, z, v, dir)   the same blow without a ball, v the speed
 *     pancake(house, level)         that storey is gone, and what is above it comes down
 *     fell(house, dx, dz, w)        it topples to there
 *     restore(house)                as it was at first; what has come off waits for `recall` · gather(house, plan, ready): it is built out of whatever lies about (but for the kind plan.without)
 *     recall(house, n)              up to n of its missing blocks fly home, the lowest first → how many
 *     push(x, z, r, vx, vz)         somebody drives through the rubble → how many blocks were in the way
 *     spot(house, x, y, z)          → the same for any point of it, y from its ground · loosen(house, cell, vx, vy, vz): one block out
 *     at(house, cell)               → { x, y, z, qx, qy, qz, qw }, shared: where a block is now
 *     feet(house, list)             circles [{ x, z, r }] of the ground floor, for whoever must not drive through it
 *     step(dt)
 *     houses, rubble                rubble: { x, y, z, q, asleep, home, … }
 */
export const S = 24, G = 0.27;
/** Slower than `soft` the ball only knocks; `reach` how much wider the hole gets for every unit of speed; how much one supporting block can carry; what a blow adds to the lean. */
export const LAW = Object.freeze({ soft: 1.15, reach: 4, carries: 16, shove: 5, wait: 16 });
const NEXT = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], HALF = S / 2, R = HALF * 0.97;
export const keyOf = (i, k, j) => (i + 4) + (k + 4) * 64 + (j + 4) * 4096;
const spin = (q, wx, wy, wz, dt) => { // a quaternion [x, y, z, w] turned by a rate in the world
    const [x, y, z, w] = q, h = dt / 2; q[0] = x + h * (wx * w + wy * z - wz * y); q[1] = y + h * (wy * w + wz * x - wx * z); q[2] = z + h * (wz * w + wx * y - wy * x); q[3] = w - h * (wx * x + wy * y + wz * z);
    const l = Math.hypot(...q) || 1; for (let i = 0; i < 4; i++) q[i] /= l;
};

export function createYard({ on = () => {}, random = Math.random } = {}) {
    const houses = [], rubble = [], out = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 }, tell = {}, rnd = (a, b) => a + random() * (b - a);
    const say = (kind, x, y, z, v = 0, n = 0, house = null, cell = null) => on(kind, Object.assign(tell, { x, y, z, v, n, house, cell }));
    let made = 0;

    // --- A house, and where its blocks are ---------------------------------------------------------------------------------------------------
    function shell(o) {
        const h = { id: `h${made++}`, x: 0, y: 0, z: 0, yaw: 0, w: 1, d: 1, cells: new Map(), lost: [], full: 0, mode: 'stand', wait: 0, vy: 0, vx: 0, vz: 0, lean: null, sx: 0, sz: 0, stiff: false, tame: false, moved: true, slumps: false, ...o };
        h.share = () => (h.full ? h.cells.size / h.full : 0); h.height = () => { let k = -1; for (const c of h.cells.values()) k = Math.max(k, c.k); return k + 1; }; houses.push(h); return h;
    }
    function add({ layers, legend, ...o }) {
        const h = shell({ ...o, w: layers[0][0].length, d: layers[0].length });
        layers.forEach((rows, k) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; const { kind, color, hp = 2 } = legend[ch]; h.cells.set(keyOf(i, k, j), { i, k, j, kind, color, hp, max: hp, dy: 0, k0: k, home: h }); })));
        h.full = h.cells.size; return h;
    }
    const local = (h, c) => [(c.i - (h.w - 1) / 2) * S, (c.k + 0.5) * S + c.dy, (c.j - (h.d - 1) / 2) * S];
    /** From the house's own corner into the world: first it leans over an edge, then it is turned and set down. */
    function world(h, x, y, z) {
        if (h.lean) { const { ux, uz, px, py, pz, a } = h.lean, s = Math.sin(a), c = Math.cos(a), u = (x - px) * ux + (z - pz) * uz, v = y - py, du = u * c + v * s - u; x += ux * du; z += uz * du; y = py + v * c - u * s; }
        const s = Math.sin(h.yaw), c = Math.cos(h.yaw); out.x = h.x + x * c + z * s; out.y = h.y + y; out.z = h.z - x * s + z * c; return out;
    }
    const at = (h, cell) => spot(h, ...local(h, cell));
    function spot(h, x, y, z) {
        world(h, x, y, z); const sy = Math.sin(h.yaw / 2), cy = Math.cos(h.yaw / 2);
        if (h.lean) { const { ux, uz, a } = h.lean, s = Math.sin(a / 2), w = Math.cos(a / 2), ax = uz * s, az = -ux * s; out.qx = cy * ax + sy * az; out.qy = sy * w; out.qz = cy * az - sy * ax; out.qw = cy * w; } else { out.qx = out.qz = 0; out.qy = sy; out.qw = cy; }
        return out;
    }
    /** From the world into its own corner, a direction (w = 0) or a point. */
    function own(h, x, y, z, point = true) {
        if (point) { x -= h.x; y -= h.y; z -= h.z; } const s = Math.sin(h.yaw), c = Math.cos(h.yaw); let lx = x * c - z * s, lz = x * s + z * c, ly = y;
        if (h.lean) { const { ux, uz, px, py, pz, a } = h.lean, sa = Math.sin(a), ca = Math.cos(a), ox = point ? px : 0, oy = point ? py : 0, oz = point ? pz : 0, u = (lx - ox) * ux + (lz - oz) * uz, v = ly - oy, du = u * ca - v * sa - u; lx += ux * du; lz += uz * du; ly = oy + v * ca + u * sa; }
        return [lx, ly, lz];
    }
    const cellAt = (h, x, y, z) => h.cells.get(keyOf(Math.round(x / S + (h.w - 1) / 2), Math.floor(y / S), Math.round(z / S + (h.d - 1) / 2)));
    const far = (h, x, z) => Math.hypot(x - h.x, z - h.z) - (h.lean ? Math.max(h.w, h.d) * S + h.height() * S * Math.abs(Math.sin(h.lean.a)) : Math.max(h.w, h.d) * S * 0.72);

    // --- Out of the wall ---------------------------------------------------------------------------------------------------------------------
    function loosen(h, c, vx = 0, vy = 0, vz = 0, turn = 0.05) {
        at(h, c); h.cells.delete(keyOf(c.i, c.k, c.j)); h.moved = true; const b = { x: out.x, y: out.y, z: out.z, vx, vy, vz, q: [out.qx, out.qy, out.qz, out.qw], wx: rnd(-turn, turn) + vz * 0.03, wy: rnd(-turn, turn), wz: rnd(-turn, turn) - vx * 0.03, kind: c.kind, color: c.color, cell: c, asleep: false, still: 0, home: null, moved: true };
        c.home?.lost.push(c); rubble.push(b); return b;
    }
    const soon = (h, n = LAW.wait) => { h.moved = true; if (h.wait <= 0 && h.mode === 'stand' && !h.stiff) h.wait = n; };
    /** A blow at (x, y, z) in the world, v fast, in the direction (dx, dy, dz) → how many blocks it broke out. */
    function hit(h, x, y, z, v, dx, dy, dz, r = 17) {
        const [lx, ly, lz] = own(h, x, y, z), reach = r + 4 + (v - LAW.soft) * LAW.reach, gone = []; let n = 0;
        for (const c of h.cells.values()) {
            const [cx, cy, cz] = local(h, c), ex = Math.max(0, Math.abs(cx - lx) - HALF), ey = Math.max(0, Math.abs(cy - ly) - HALF), ez = Math.max(0, Math.abs(cz - lz) - HALF), d = Math.hypot(ex, ey, ez); if (d > reach) continue;
            c.hp -= v * (d < r + 2 ? 1 : 0.75 * (1 - (d - r) / (reach - r + 0.01))); if (c.hp <= 0) gone.push(c);
        }
        for (const c of gone) { at(h, c); const ox = out.x - x, oy = out.y - y, oz = out.z - z, l = Math.hypot(ox, oy, oz) || 1, k = v * 0.32; const b = loosen(h, c, dx * v * 0.62 + ox / l * k + rnd(-0.4, 0.4), dy * v * 0.35 + Math.abs(oy) / l * k * 0.6 + rnd(0.2, 1.1), dz * v * 0.62 + oz / l * k + rnd(-0.4, 0.4), 0.13); say('break', b.x, b.y, b.z, v, 1, h, c); n++; }
        h.sx += dx * v * LAW.shove * 0.3; h.sz += dz * v * LAW.shove * 0.3; soon(h); return n;
    }
    /** The ball is where a wall is: out again, and the wall feels it. */
    function strike(b) {
        for (const h of houses.slice()) {
            if (h.mode === 'gone' || far(h, b.x, b.z) > b.r + S) continue; const [x, y, z] = own(h, b.x, b.y, b.z), ci = x / S + (h.w - 1) / 2, cj = z / S + (h.d - 1) / 2, ck = y / S - 0.5; let best = null, deep = 0, nx = 0, ny = 0, nz = 0;
            for (let i = Math.floor(ci - 0.8); i <= ci + 1.8; i++) for (let j = Math.floor(cj - 0.8); j <= cj + 1.8; j++) for (let k = Math.floor(ck - 0.8); k <= ck + 1.8; k++) {
                const c = h.cells.get(keyOf(i, k, j)); if (!c) continue; const [cx, cy, cz] = local(h, c), px = x - Math.max(cx - HALF, Math.min(cx + HALF, x)), py = y - Math.max(cy - HALF, Math.min(cy + HALF, y)), pz = z - Math.max(cz - HALF, Math.min(cz + HALF, z)), d = Math.hypot(px, py, pz); if (d >= b.r) continue;
                if (b.r - d > deep) { deep = b.r - d; best = c; if (d > 0.01) { nx = px / d; ny = py / d; nz = pz / d; } else { const v = own(h, b.vx, b.vy, b.vz, false), l = Math.hypot(...v) || 1; nx = -v[0] / l; ny = -v[1] / l; nz = -v[2] / l; } }
            }
            if (!best) continue;
            const [vx, vy, vz] = own(h, b.vx, b.vy, b.vz, false), into = -(vx * nx + vy * ny + vz * nz), v = Math.hypot(b.vx, b.vy, b.vz); let wx, wy, wz; // the way out of the wall, in the world
            { const o = world(h, x, y, z), ox = o.x, oy = o.y, oz = o.z; world(h, x + nx, y + ny, z + nz); wx = out.x - ox; wy = out.y - oy; wz = out.z - oz; }
            if (into <= 0) { b.x += wx * deep; b.y += wy * deep; b.z += wz * deep; continue; }
            const sx = b.x - wx * b.r, sy = b.y - wy * b.r, sz = b.z - wz * b.r;
            if (h.stiff) { b.x += wx * deep; b.y += wy * deep; b.z += wz * deep; bounce(b, wx, wy, wz, into, 0.3); if (into > 0.5) { h.onPush ? h.onPush(-wx, -wz, into, sy) : rock(h, -wx, -wz, into, sy - h.y); say('hit', sx, sy, sz, into, 0, h, best); } continue; }
            if (into < LAW.soft) { b.x += wx * deep; b.y += wy * deep; b.z += wz * deep; bounce(b, wx, wy, wz, into, 0.15); if (into > 0.5) say('bump', sx, sy, sz, into, 0, h, best); continue; }
            const l = v || 1, n = hit(h, sx, sy, sz, into, b.vx / l, b.vy / l, b.vz / l, b.r); say('hit', sx, sy, sz, into, n, h, best);
            if (h.cells.has(keyOf(best.i, best.k, best.j))) { b.x += wx * deep; b.y += wy * deep; b.z += wz * deep; bounce(b, wx, wy, wz, into, 0.3); } else { const keep = Math.max(0.45, 1 - 0.07 * n); b.vx *= keep; b.vy *= keep; b.vz *= keep; }
        }
        for (const o of rubble) { // it ploughs through what lies about
            if (o.home) continue; const dx = o.x - b.x, dy = o.y - b.y, dz = o.z - b.z, d = Math.hypot(dx, dy, dz) || 1, deep = b.r + R - d; if (deep <= 0) continue; const nx = dx / d, ny = dy / d, nz = dz / d, rel = (b.vx - o.vx) * nx + (b.vy - o.vy) * ny + (b.vz - o.vz) * nz;
            o.x += nx * deep; o.y = Math.max(HALF, o.y + ny * deep); o.z += nz * deep; wake(o); if (rel > 0) { const j = rel * 1.05; o.vx += nx * j; o.vy += Math.max(ny * j, rel * 0.3); o.vz += nz * j; o.wx += nz * j * 0.05; o.wz -= nx * j * 0.05; b.vx -= nx * rel * 0.05; b.vy -= ny * rel * 0.05; b.vz -= nz * rel * 0.05; }
        }
    }
    function bounce(b, nx, ny, nz, into, back) { const j = into * (1 + back); b.vx += nx * j; b.vy += ny * j; b.vz += nz * j; }

    // --- What still holds ------------------------------------------------------------------------------------------------------------------------
    /** Lots of cells that hang together; the first one stands on the ground (if any does). */
    function lumps(h) {
        const left = new Set(h.cells.values()), found = []; const flood = seeds => { const lump = []; for (const c of seeds) left.delete(c); while (seeds.length) { const c = seeds.pop(); lump.push(c); for (const [a, b, d] of NEXT) { const q = h.cells.get(keyOf(c.i + a, c.k + b, c.j + d)); if (q && left.has(q)) { left.delete(q); seeds.push(q); } } } return lump; };
        found.push(flood([...left].filter(c => c.k === 0))); while (left.size) found.push(flood([left.values().next().value])); return found;
    }
    const split = (h, cells, mode) => { const part = shell({ x: h.x, y: h.y, z: h.z, yaw: h.yaw, w: h.w, d: h.d, mode, from: h, full: cells.length }); for (const c of cells) { h.cells.delete(keyOf(c.i, c.k, c.j)); part.cells.set(keyOf(c.i, c.k, c.j), c); } h.moved = true; return part; };
    function settle(h) {
        const [, ...loose] = lumps(h); let gone = false;
        for (const lump of loose) { gone = true; if (lump.length < 3) { for (const c of lump) loosen(h, c, rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3)); continue; } if (h.tame) continue; const part = split(h, lump, 'fall'); part.vx = rnd(-0.15, 0.15); part.vz = rnd(-0.15, 0.15); }
        const top = h.height(); if (h.tame) { for (let k = 0; k < top; k++) if (![...h.cells.values()].some(c => c.k === k)) { pancake(h, k); return; } return; }
        for (let k = 1; k < top; k++) {
            const above = [...h.cells.values()].filter(c => c.k >= k), under = above.filter(c => c.k === k && h.cells.has(keyOf(c.i, k - 1, c.j))); if (!above.length) break; if (!under.length) continue;
            if (above.length > under.length * LAW.carries) { say('crush', ...middle(h, under), 0, above.length, h); pancake(h, k - 1); return; }
            let mx = 0, mz = 0; for (const c of above) { const [x, , z] = local(h, c); mx += x; mz += z; } mx /= above.length; mz /= above.length;
            const [px, , pz] = own({ ...h, lean: null }, h.sx, 0, h.sz, false), many = Math.min(1, 3 / under.length), sx = mx + px * many, sz = mz + pz * many; let worst = 0.5, to = null; // the harder it was hit, the less it has under it, the easier it goes that way
            for (let q = 0; q < 16; q++) { const a = q / 16 * Math.PI * 2, ux = Math.sin(a), uz = Math.cos(a); let edge = -Infinity; for (const c of under) { const [x, , z] = local(h, c); edge = Math.max(edge, x * ux + z * uz + HALF * (Math.abs(ux) + Math.abs(uz)) * 0.92); } const over = sx * ux + sz * uz - edge; if (over > worst) { worst = over; to = { ux, uz, edge }; } }
            if (to) { const part = split(h, above, 'topple'); part.lean = { ux: to.ux, uz: to.uz, px: to.ux * to.edge, pz: to.uz * to.edge, py: k * S, a: 0.02, w: 0.006 }; part.tall = top - k; part.above = k; say('topple', ...middle(h, above, part), 0, above.length, part); h.sx = h.sz = 0; return; }
        }
        if (!gone) { h.sx = h.sz = 0; } else soon(h, 8);
    }
    function middle(h, cells, of = h) { let x = 0, y = 0, z = 0; for (const c of cells) { at(of, c); x += out.x; y += out.y; z += out.z; } const n = cells.length || 1; return [x / n, y / n, z / n]; }
    /** A storey gives way: its blocks burst out sideways, and everything above is one lower, only not at once. */
    function pancake(h, level) {
        if (h.tame) { h.lost = h.lost.filter(c => c.k !== level); for (const c of h.lost) if (c.k > level) c.k--; }
        for (const c of [...h.cells.values()].filter(q => q.k === level)) { const [x, , z] = local(h, c), l = Math.hypot(x, z) || 1, s = Math.sin(h.yaw), co = Math.cos(h.yaw), ox = (x * co + z * s) / l, oz = (z * co - x * s) / l, v = rnd(1.4, 3.2); const b = loosen(h, c, ox * v, rnd(0.2, 1), oz * v, 0.12); say('break', b.x, b.y, b.z, v, 1, h, c); if (h.tame) h.lost = h.lost.filter(q => q !== c); }
        const up = [...h.cells.values()].filter(c => c.k > level).sort((a, b) => a.k - b.k); for (const c of up) { h.cells.delete(keyOf(c.i, c.k, c.j)); c.k--; c.dy += S; h.cells.set(keyOf(c.i, c.k, c.j), c); } if (up.length) { h.slumps = true; h.vy = 0; h.slumped = level; } h.moved = true;
    }

    // --- Rocking and falling over ----------------------------------------------------------------------------------------------------------------
    /** How far it may lean before it falls, and how it wants back. */
    const brink = h => Math.atan2(Math.min(h.w, h.d) * S, h.height() * S), BACK = 0.0012, KICK = 0.0062;
    function rock(h, dx, dz, v, y) {
        const l = Math.hypot(dx, dz); if (l < 0.2 || h.mode !== 'stand') return; const [ux, , uz] = own({ ...h, lean: null }, dx / l, 0, dz / l, false), w = v * l * KICK * Math.min(1, y / (h.height() * S) + 0.1); const half = Math.min(h.w, h.d) * HALF;
        if (!h.lean || h.lean.a < 0.012) h.lean = { ux, uz, px: ux * half, py: 0, pz: uz * half, a: 0, w }; else h.lean.w += w * (ux * h.lean.ux + uz * h.lean.uz);
    }
    function fell(h, dx, dz, w = 0.012) { h.lean = null; h.mode = 'stand'; const [ux, , uz] = own(h, dx, 0, dz, false), l = Math.hypot(ux, uz) || 1, half = Math.min(h.w, h.d) * HALF; h.lean = { ux: ux / l, uz: uz / l, px: ux / l * half, py: 0, pz: uz / l * half, a: 0.03, w }; h.mode = 'topple'; h.tall = h.height(); h.above = 0; h.moved = true; }
    function sways(h, dt) {
        const o = h.lean, crit = brink(h); o.w -= BACK * (1 - o.a / crit) * dt; o.a += o.w * dt; h.moved = true;
        if (o.a > crit) { fell(h, ...toWorld(h, o.ux, o.uz), Math.max(o.w, 0.006)); h.lean.a = o.a; say('topple', h.x, h.height() * HALF, h.z, 0, h.cells.size, h); return; }
        if (o.a <= 0) { if (Math.abs(o.w) < 0.0016) { h.lean = null; return; } say('clack', h.x, 4, h.z, Math.abs(o.w) * 100, 0, h); h.lean = { ...o, ux: -o.ux, uz: -o.uz, px: -o.px, pz: -o.pz, a: 0, w: -o.w * 0.62 }; }
    }
    const toWorld = (h, x, z) => { const s = Math.sin(h.yaw), c = Math.cos(h.yaw); return [x * c + z * s, z * c - x * s]; };
    function topples(h, dt) {
        const o = h.lean; o.w += 1.5 * G / Math.max(3, h.tall) / S * Math.sin(Math.min(1.5, o.a)) * dt; o.a += o.w * dt; h.moved = true; if (h.above && o.a > 1) { h.vy -= G * dt; o.py += h.vy * dt; } const [fx, fz] = toWorld(h, o.ux, o.uz);
        if (h.stiff) { if (o.a >= Math.PI / 2) { o.a = Math.PI / 2; h.mode = 'lie'; const [x, , z] = middle(h, [...h.cells.values()]); say('lie', x, 0, z, o.w * h.tall * S, h.cells.size, h); for (const other of houses.slice()) if (other !== h && !other.stiff && other.mode === 'stand') for (const c of [...h.cells.values()]) { at(h, c); strikes(other, out.x, out.y, out.z, 4, fx, fz); } } return; }
        let slams = 0, sx = 0, sz = 0, hard = 0;
        for (const c of [...h.cells.values()]) {
            const p = at(h, c), { x, y, z } = p, [lx, ly, lz] = local(h, c), arm = Math.hypot((lx - o.px) * o.ux + (lz - o.pz) * o.uz, ly - o.py), v = o.w * arm, ca = Math.cos(o.a), sa = Math.sin(o.a), vh = v * ca, vd = -v * sa; let into = y < HALF * 0.9 && (arm > S * 1.3 || o.a > 1.3);
            if (!into && arm > S) for (const other of houses) if (other !== h && other !== h.from && other.mode === 'stand' && far(other, x, z) < S && strikes(other, x + fx * 6, y - 4, z + fz * 6, Math.max(1.6, v * 0.75), fx, fz)) { into = true; break; }
            if (into) { loosen(h, c, fx * vh * 0.7 + rnd(-0.9, 0.9), Math.abs(vd) * 0.22 + rnd(0, 0.8), fz * vh * 0.7 + rnd(-0.9, 0.9), 0.1); say('break', x, y, z, v, 1, h, c); slams++; sx += x; sz += z; hard = Math.max(hard, v); }
        }
        if (slams) { say('slam', sx / slams, 4, sz / slams, hard, slams, h); o.w *= Math.max(0.8, 1 - slams * 0.02); } if (o.a > 1.85 || h.cells.size < 3) { for (const c of [...h.cells.values()]) loosen(h, c, fx * 0.6 + rnd(-0.5, 0.5), 0, fz * 0.6 + rnd(-0.5, 0.5)); }
    }
    /** Something heavy at (x, y, z), where perhaps another house stands. */
    function strikes(h, x, y, z, v, dx, dz) { const [a, b, c] = own(h, x, y, z); if (!cellAt(h, a, b, c)) return false; if (h.stiff) rock(h, dx, dz, v * 0.6, y); else hit(h, x, y, z, Math.min(v, 4.5), dx, -0.2, dz, 12); return true; }
    function falls(h, dt) {
        h.vy -= G * dt; h.y += h.vy * dt; h.x += h.vx * dt; h.z += h.vz * dt; h.moved = true; let n = 0, sx = 0, sz = 0;
        for (const c of [...h.cells.values()]) { if (h.cells.has(keyOf(c.i, c.k - 1, c.j))) continue; const { x, y, z } = at(h, c); let into = y < HALF; if (!into) for (const o of houses) if (o !== h && o.mode === 'stand' && far(o, x, z) < S) { const [a, b, d] = own(o, x, y - HALF, z), q = cellAt(o, a, b, d); if (q) { into = true; q.hp -= Math.abs(h.vy) * 0.45; if (q.hp <= 0) loosen(o, q, rnd(-1, 1), 0.5, rnd(-1, 1)); soon(o); break; } }
            if (into) { loosen(h, c, rnd(-1.6, 1.6), Math.abs(h.vy) * 0.2, rnd(-1.6, 1.6), 0.1); say('break', x, y, z, 2, 1, h, c); n++; sx += x; sz += z; } }
        if (n) { say('slam', sx / n, 4, sz / n, Math.abs(h.vy), n, h); h.vy *= 0.72; } if (h.cells.size < 3) for (const c of [...h.cells.values()]) loosen(h, c, rnd(-0.5, 0.5), h.vy * 0.5, rnd(-0.5, 0.5));
    }
    function slumps(h, dt) { h.vy -= G * dt; h.moved = true; let left = 0; for (const c of h.cells.values()) if (c.dy > 0) { c.dy = Math.max(0, c.dy + h.vy * dt); left = Math.max(left, c.dy); } if (left > 0) return; const v = Math.abs(h.vy); h.vy = 0; h.slumps = false; say('slam', h.x, h.y + h.slumped * S, h.z, v, 6, h); if (!h.tame) for (const c of h.cells.values()) if (Math.abs(c.k - h.slumped) < 2) c.hp -= rnd(0, v * 0.35); for (const c of [...h.cells.values()]) if (c.hp <= 0) loosen(h, c, rnd(-1.5, 1.5), 0.4, rnd(-1.5, 1.5)); soon(h, 7); }

    // --- Rubble ------------------------------------------------------------------------------------------------------------------------------------
    const CELL = S, grid = new Map(), tag = (x, z) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL); const wake = o => { o.asleep = false; o.still = o.tired = 0; o.was = null; };
    function lies(o, dt) { // onto the side that is nearest to the ground anyway
        const [x, y, z, w] = o.q, axes = [[1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)], [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]]; let best = axes[1], most = -1;
        for (const a of axes) if (Math.abs(a[1]) > most) { most = Math.abs(a[1]); best = a[1] > 0 ? a : a.map(v => -v); }
        const keep = Math.pow(0.8, dt); o.wx = o.wx * keep - best[2] * 0.075; o.wz = o.wz * keep + best[0] * 0.075; o.wy *= keep; return most; // (the cross product of that side and up)
    }
    function rolls(dt) {
        grid.clear(); for (const o of rubble) if (!o.home) { const t = tag(o.x, o.z); let l = grid.get(t); if (!l) grid.set(t, l = []); l.push(o); }
        const drag = Math.pow(0.996, dt);
        for (const o of rubble) {
            if (o.home) { flies(o, dt); continue; } if (o.asleep) continue; o.moved = true; o.vy -= G * dt; o.vx *= drag; o.vz *= drag; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; let rests = false;
            if (o.y < HALF) { o.y = HALF; if (o.vy < -1.6) say('clack', o.x, 2, o.z, -o.vy, 0, null, o.cell); o.vy = o.vy < -0.9 ? -o.vy * 0.32 : 0; rests = true; }
            const gx = Math.floor(o.x / CELL), gz = Math.floor(o.z / CELL);
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of grid.get((gx + a) * 8192 + gz + b) ?? []) {
                if (q === o) continue; const dx = o.x - q.x, dy = o.y - q.y, dz = o.z - q.z, d = Math.hypot(dx, dy, dz); if (d >= 2 * R || d < 0.001) continue; const nx = dx / d, ny = dy / d, nz = dz / d, deep = 2 * R - d, k = q.asleep ? 1 : 0.5;
                o.x += nx * deep * k; o.y = Math.max(HALF, o.y + ny * deep * k); o.z += nz * deep * k; if (!q.asleep) { q.x -= nx * deep * 0.5; q.y = Math.max(HALF, q.y - ny * deep * 0.5); q.z -= nz * deep * 0.5; }
                const rel = (o.vx - q.vx) * nx + (o.vy - q.vy) * ny + (o.vz - q.vz) * nz; if (rel < 0) { if (q.asleep && rel < -1.1) wake(q); const j = -rel * (q.asleep ? 1.15 : 0.6); o.vx += nx * j; o.vy += ny * j; o.vz += nz * j; if (!q.asleep) { q.vx -= nx * j; q.vy -= ny * j; q.vz -= nz * j; } } if (ny > 0.55) rests = true;
            }
            for (const h of houses) if (h.mode === 'stand' && far(h, o.x, o.z) < S) { const [x, y, z] = own(h, o.x, o.y, o.z), c = cellAt(h, x, y, z); if (!c || c.dy) continue; const [cx, cy, cz] = local(h, c), dx = x - cx, dy = y - cy, dz = z - cz; let nx = 0, ny = 0, nz = 0; const free = (a, b, d) => !h.cells.has(keyOf(c.i + a, c.k + b, c.j + d)); // out by the nearest open side
                let most = -Infinity; for (const [a, b, d] of NEXT) { const m = a * dx + b * dy + d * dz; if ((b >= 0) && free(a, b, d) && m > most) { most = m; nx = a; ny = b; nz = d; } } if (most === -Infinity) ny = 1; const deep = S - Math.max(0, most === -Infinity ? 0 : most), [wx, wz] = toWorld(h, nx, nz), m = Math.min(deep, 5); o.x += wx * m; o.y += ny * m; o.z += wz * m; const into = -(o.vx * wx + o.vy * ny + o.vz * wz); if (into > 0) { o.vx += wx * into * 1.2; o.vy += ny * into * 1.1; o.vz += wz * into * 1.2; } if (ny) rests = true; }
            if ((o.tired = (o.tired ?? 0) + dt) > 100) { o.tired = 0; if (o.was && Math.hypot(o.x - o.was[0], o.y - o.was[1], o.z - o.was[2]) < 5) { o.asleep = true; o.vx = o.vy = o.vz = o.wx = o.wy = o.wz = 0; o.moved = true; continue; } o.was = [o.x, o.y, o.z]; } // (one that only trembles on top of the others)
            spin(o.q, o.wx, o.wy, o.wz, dt); if (!rests) { o.still = 0; continue; }
            const grip = Math.pow(0.86, dt), flat = lies(o, dt); o.vx *= grip; o.vz *= grip; if (Math.hypot(o.vx, o.vy, o.vz) < 0.5 && flat > 0.985) { if ((o.still += dt) > 22) { o.asleep = true; o.vx = o.vy = o.vz = o.wx = o.wy = o.wz = 0; } } else o.still = 0;
        }
    }
    function push(x, z, r, vx, vz) {
        let n = 0; for (const o of rubble) { if (o.home || o.y > 60) continue; const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1, deep = r + R - d; if (deep <= 0) continue; const nx = dx / d, nz = dz / d; o.x += nx * deep; o.z += nz * deep; wake(o); o.moved = true; const into = vx * nx + vz * nz - (o.vx * nx + o.vz * nz); if (into > 0) { o.vx += nx * into; o.vz += nz * into; o.wx += nz * into * 0.02; o.wz -= nx * into * 0.02; } n++; } return n;
    }

    // --- Home again --------------------------------------------------------------------------------------------------------------------------------
    const sends = (o, h, c, wait) => { o.home = { h, c, t: -wait, time: 44, x: o.x, y: o.y, z: o.z, q: [...o.q] }; o.asleep = false; };
    function recall(h, n = 1) {
        let sent = 0; h.lost.sort((a, b) => a.k - b.k); for (const c of h.lost.slice()) { if (sent >= n) break; const o = rubble.find(q => q.cell === c && !q.home); if (!o) continue; h.lost.splice(h.lost.indexOf(c), 1); sends(o, h, c, sent * 5); sent++; } return sent;
    }
    /** As it was before anything happened to it: whole storeys rise again, and what has come off is ready to be called home (`recall`). */
    function restore(h) {
        if (h.mode === 'lie' || h.mode === 'topple') for (const c of [...h.cells.values()]) loosen(h, c, rnd(-0.6, 0.6), 1, rnd(-0.6, 0.6)); h.lean = null; h.mode = 'stand'; h.wait = 0; h.slumps = false; h.sx = h.sz = 0; for (const c of h.lost) { c.k = c.k0; c.dy = 0; }
        const up = [...h.cells.values()]; h.cells.clear(); for (const c of up) { c.dy += (c.k - c.k0) * S; c.k = c.k0; c.hp = c.max; h.cells.set(keyOf(c.i, c.k, c.j), c); } h.moved = true;
    }
    /** A new house out of whatever lies about: every cell of the plan sends for the nearest block, which keeps its looks; `ready(cell)` for those there is none for. */
    function gather(h, { legend, layers, without }, ready) {
        const free = rubble.filter(o => !o.home && o.cell.kind !== without).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z)); let n = 0;
        layers.forEach((rows, k) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; const { kind, color, hp = 2 } = legend[ch], c = { i, k, j, kind, color, hp, max: hp, dy: 0, k0: k, home: h }, o = kind ? free.shift() : null; if (!o) { h.cells.set(keyOf(i, k, j), c); ready?.(c); return; } const was = o.cell; c.kind = was.kind; c.color = was.color; c.slot = was.slot; const l = was.home?.lost, at_ = l ? l.indexOf(was) : -1; if (at_ >= 0) l.splice(at_, 1); o.cell = c; sends(o, h, c, n++ * 3); }))); h.full = h.cells.size + n; h.moved = true; return n;
    }
    function flies(o, dt) {
        const m = o.home, { h, c } = m; m.t += dt; if (m.t < 0) return; o.moved = true; const k = Math.min(1, m.t / m.time), e = k * k * (3 - 2 * k), to = at(h, c); o.x = m.x + (to.x - m.x) * e; o.z = m.z + (to.z - m.z) * e; o.y = m.y + (to.y - m.y) * e + 50 * 4 * k * (1 - k); const dot = m.q[0] * to.qx + m.q[1] * to.qy + m.q[2] * to.qz + m.q[3] * to.qw < 0 ? -1 : 1, b = [to.qx, to.qy, to.qz, to.qw]; let l = 0; for (let i = 0; i < 4; i++) { o.q[i] = m.q[i] * (1 - e) + b[i] * dot * e; l += o.q[i] ** 2; } l = Math.sqrt(l) || 1; for (let i = 0; i < 4; i++) o.q[i] /= l;
        if (k < 1) return; o.done = true; c.hp = c.max; c.dy = 0; h.cells.set(keyOf(c.i, c.k, c.j), c); h.moved = true; say('home', o.x, o.y, o.z, 0, 1, h, c);
    }

    return {
        houses, rubble, add, strike, hit, pancake, fell, rock, recall, restore, gather, push, at, spot, loosen, shell,
        feet(h, list) { if (h.mode === 'lie') return list; for (const c of h.cells.values()) if (c.k === 0) { at(h, c); if (out.y < S) list.push({ x: out.x, z: out.z, r: 14 }); } return list; },
        remove(h) { const i = houses.indexOf(h); if (i >= 0) houses.splice(i, 1); h.mode = 'gone'; h.cells.clear(); },
        step(dt) {
            for (const h of houses.slice()) {
                if (h.mode === 'topple') topples(h, dt); else if (h.mode === 'fall') falls(h, dt); else if (h.mode === 'stand') { if (h.slumps) slumps(h, dt); else { for (const c of h.cells.values()) if (c.dy < 0) { c.dy = Math.min(0, c.dy + 1.6 * dt); h.moved = true; } if (h.stiff && h.lean && !h.led) sways(h, dt); if (h.wait > 0) { if (h.wait === LAW.wait && !h.tame && h.cells.size > 8) say('creak', h.x, h.height() * S, h.z, 0, 0, h); if ((h.wait -= dt) <= 0) settle(h); } } }
                if (h.from && !h.cells.size) { const i = houses.indexOf(h); if (i >= 0) houses.splice(i, 1); h.mode = 'gone'; }
            }
            rolls(dt); for (let i = rubble.length - 1; i >= 0; i--) if (rubble[i].done) { rubble[i].gone = true; rubble.splice(i, 1); }
        },
    };
}
