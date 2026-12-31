/**
 * What happens on a frozen pond, as pure numbers (tests/ice.mjs runs it in node): something that glides and hardly brakes, a jet of air, powder snow
 * that the jet carries along, a puck, and a fishing line that is wound round a post.
 *
 *   glide(t, gear, input, dt, o)   one step of the hovercraft. t: { x, z, heading, rate, vx, vz, v: its speed ahead }; input { forward, turn, strafe } −1 … 1,
 *                                  + turns right and slips right; o { load, turbo, push: more speed ahead per frame (the jet's recoil) }
 *   GEAR, BLOWER                  the hovercraft's own numbers, and those of his jet
 *   inJet(jet, x, z)               how much of the jet is felt there, 0 … 1. jet: { x, z, dx, dz, reach, near, wide }: from where, which way, how far, how wide at first and how fast it widens
 *   keepIn(o, pond, r, back)       an oval pond { x, z, a, b } keeps o { x, z, vx, vz } in; `back` of its speed comes back → how hard it hit, 0: not at all
 *   away(o, x, z, r, back)         a round thing of radius r (that of o included) does the same → as above
 *   slide(o, keep, dt)             it slides on, and loses a little
 *   createPowder({ x0, z0, nx, nz, cell }, { depth(x, z), shut(x, z) })     snow so light that it is only blown about
 *     h, shut, cell, nx, nz, x(i), z(i), height(x, z), dirty, clean()       as in sim/snow.js, so that rooms/heapMesh.js can draw it
 *     blow(jet, dt)                the jet takes it along → how much was moved. What leaves the field is gone
 *     melt(x, z, r, share)         so much of it is gone there; a function as r: r(x, z) true where
 *     mean(x, z, r)                how high it lies on average
 *   wind(w, post, x, z)            the end of the line is at (x, z) now. w: { from: the angle of its other end, seen from the post, at, sum }: sum is what has been wound, in radians with a sign
 *   turnsOf(w)                     whole turns round the post, and parts of them: 0 as long as the line only passes it
 */
const TAU = Math.PI * 2, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** The hovercraft (player/vehicles/hovercraft.js): how hard he pushes ahead, back and aside, how little it takes to slow him, how much less he slips sideways; how fast he turns, and how soon. */
export const GEAR = Object.freeze({ push: 0.046, back: 0.046, side: 0.034, drag: 0.0135, grip: 0.021, turn: 0.043, spin: 0.09 });
/** The jet: where it starts, how far it reaches, how wide it is there; what it pushes him ahead; how much of his speed comes back from the shore. */
export const BLOWER = Object.freeze({ behind: 38, reach: 200, near: 20, wide: 0.3, recoil: 0.011, bounce: 0.45 });
export function glide(t, gear, input, dt, { load = 0, turbo = false, push = 0 } = {}) {
    const f = clamp(input.forward, -1, 1), s = Math.sin(t.heading), c = Math.cos(t.heading), k = (1 - load) * (turbo ? 1.7 : 1);
    t.rate += (-clamp(input.turn, -1, 1) * gear.turn - t.rate) * (1 - Math.pow(1 - gear.spin, dt)); t.heading += t.rate * dt;
    const ahead = f * (f > 0 ? gear.push * k : gear.back) + push, aside = clamp(input.strafe ?? 0, -1, 1) * gear.side;
    let along = t.vx * s + t.vz * c + ahead * dt, side = -t.vx * c + t.vz * s + aside * dt; // (side: + to the right)
    along *= Math.pow(1 - gear.drag, dt); side *= Math.pow(1 - gear.drag - gear.grip, dt);
    t.vx = along * s - side * c; t.vz = along * c + side * s; t.v = along; t.x += t.vx * dt; t.z += t.vz * dt; return t;
}
export function inJet(jet, x, z) {
    const px = x - jet.x, pz = z - jet.z, along = px * jet.dx + pz * jet.dz; if (along < 0 || along > jet.reach) return 0;
    const half = jet.near + along * jet.wide, off = Math.abs(px * jet.dz - pz * jet.dx) / half; return off >= 1 ? 0 : (1 - 0.65 * along / jet.reach) * (1 - 0.6 * off * off);
}
function bounce(o, nx, nz, back) { const into = -(o.vx * nx + o.vz * nz); if (into <= 0) return 0.01; o.vx += nx * into * (1 + back); o.vz += nz * into * (1 + back); return into; }
export function keepIn(o, { x = 0, z = 0, a, b }, r, back = 0.4) {
    const A = a - r, B = b - r, dx = o.x - x, dz = o.z - z, k = Math.hypot(dx / A, dz / B); if (k <= 1) return 0;
    o.x = x + dx / k; o.z = z + dz / k; const nx = -(o.x - x) / (A * A), nz = -(o.z - z) / (B * B), n = Math.hypot(nx, nz); return bounce(o, nx / n, nz / n, back);
}
export function away(o, x, z, r, back = 0.4) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); if (d >= r) return 0; const nx = d ? dx / d : 1, nz = d ? dz / d : 0; o.x = x + nx * r; o.z = z + nz * r; return bounce(o, nx, nz, back); }
export function slide(o, keep, dt) { const k = Math.pow(keep, dt); o.vx *= k; o.vz *= k; o.x += o.vx * dt; o.z += o.vz * dt; return o; }

/** How fast a full jet carries snow off, how many cells on it falls again, how much of it is blown right away; how high a heap can grow. */
export const POWDER = Object.freeze({ takes: 0.017, least: 0.05, throws: 3.4, lost: 0.25, most: 26 });
export function createPowder({ x0, z0, nx, nz, cell }, { depth = () => 0, shut: no = () => false } = {}) {
    const n = nx * nz, h = new Float32Array(n), add = new Float32Array(n), shut = new Uint8Array(n), box = { b0: nz, b1: -1 };
    const X = i => x0 + (i % nx + 0.5) * cell, Z = i => z0 + (Math.floor(i / nx) + 0.5) * cell, at = (x, z) => { const a = Math.floor((x - x0) / cell), b = Math.floor((z - z0) / cell); return a < 0 || b < 0 || a >= nx || b >= nz ? -1 : b * nx + a; };
    for (let i = 0; i < n; i++) { shut[i] = no(X(i), Z(i)) ? 1 : 0; h[i] = shut[i] ? 0 : Math.max(0, depth(X(i), Z(i))); }
    const touch = i => { const b = Math.floor(i / nx); if (b < box.b0) box.b0 = b; if (b > box.b1) box.b1 = b; };
    const rows = (z, r) => [Math.max(0, Math.floor((z - r - z0) / cell)), Math.min(nz - 1, Math.floor((z + r - z0) / cell))], cols = (x, r) => [Math.max(0, Math.floor((x - r - x0) / cell)), Math.min(nx - 1, Math.floor((x + r - x0) / cell))];
    return {
        nx, nz, cell, h, shut, x: X, z: Z,
        height: (x, z) => { const i = at(x, z); return i < 0 ? 0 : h[i]; },
        mean(x, z, r) { let sum = 0, k = 0; const [b0, b1] = rows(z, r), [a0, a1] = cols(x, r); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const i = b * nx + a; if (!shut[i] && Math.hypot(X(i) - x, Z(i) - z) < r) { sum += h[i]; k++; } } return k ? sum / k : 0; },
        blow(jet, dt) {
            const wide = jet.near + jet.reach * jet.wide, mx = jet.x + jet.dx * jet.reach / 2, mz = jet.z + jet.dz * jet.reach / 2, r = jet.reach / 2 + wide, [b0, b1] = rows(mz, r), [a0, a1] = cols(mx, r), hit = []; let moved = 0;
            for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
                const i = b * nx + a; if (h[i] <= 0.02) continue; const s = inJet(jet, X(i), Z(i)); if (s <= 0) continue;
                const m = Math.min(h[i], (h[i] * POWDER.takes + POWDER.least) * s * dt), far = cell * POWDER.throws * (0.6 + 0.8 * s), j = at(X(i) + jet.dx * far, Z(i) + jet.dz * far); h[i] -= m; moved += m; touch(i);
                if (j >= 0 && !shut[j]) { if (!add[j]) hit.push(j); add[j] += m * (1 - POWDER.lost); }
            }
            for (const j of hit) { h[j] = Math.min(Math.max(h[j], POWDER.most), h[j] + add[j]); add[j] = 0; touch(j); } return moved;
        },
        melt(x, z, r, share) { const inside = typeof r === 'function' ? r : (u, v) => Math.hypot(u - x, v - z) < r; for (let i = 0; i < n; i++) if (h[i] > 0 && inside(X(i), Z(i))) { h[i] = h[i] < 0.05 ? 0 : h[i] * (1 - share); touch(i); } },
        get dirty() { return box.b1 < 0 ? null : box; }, clean() { box.b0 = nz; box.b1 = -1; },
    };
}

export const newLine = (post, x, z) => { const from = Math.atan2(x - post.x, z - post.z); return { from, at: from, sum: 0 }; };
export function wind(w, post, x, z) { const a = Math.atan2(x - post.x, z - post.z); w.sum += wrap(a - w.at); w.at = a; return w; }
export const turnsOf = w => Math.max(0, (Math.abs(w.sum) - Math.PI) / TAU);
