/**
 * Where every base compound's fence, gate and watchtowers go. Plain numbers only: nothing is drawn here (entities/fences.js
 * builds what this returns), so the rules can be checked on any map.
 *
 * A compound is the smallest-area rectangle (any heading) around a base's core, plus a margin. Around it the wire runs
 * wherever it makes sense to stand: on land joined to the base (never on the far side of a channel), not up a cliff,
 * not through a building or a vehicle, and not inside a neighbour's compound — where two overlap, only the outline of
 * both is fenced. A stretch too short to be a fence is left out.
 * The gate goes to the side facing the map's centre, or the best other place where both its pillars stand on level
 * ground with wire on either side; a compound with no such place has none.
 */

export const PLAN = Object.freeze({
    margins: [16, 20, 12, 24, 28], // beyond the core footprint: the first that keeps the wire off tanks and foreign buildings, or the one that touches fewest
    minHalf: 32,       // smallest half-size of a compound
    postGap: 10,       // posts this far apart, closer over broken ground
    bulge: 0.6, minGap: 2.4, // another post where the ground between two leaves the straight line by more than this, down to this spacing
    maxSlope: 1.3,     // rise per unit along the wire: steeper is a cliff, which is barrier enough
    minRun: 14,        // shorter stretches are left out
    gateWidth: 18, gateSide: 15, // clear opening between the pillars, and the wire wanted on both sides of it
    gateLevel: 1.2,    // most the ground may rise or fall across the opening
});
const STEP = 1;        // the edges are examined every unit
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/** Smallest-area rectangle around the points, over headings 0…90° in 2.5° steps: centre, axes and half-sizes without a margin. */
function fitRectangle(pts) {
    let best = null;
    for (let a = 0; a < Math.PI / 2; a += Math.PI / 72) {
        const c = Math.cos(a), s = Math.sin(a);
        let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
        for (const [x, z] of pts) { const u = x * c + z * s, v = -x * s + z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
        const area = (u1 - u0 + 2 * PLAN.margins[0]) * (v1 - v0 + 2 * PLAN.margins[0]);
        if (!best || area < best.area) best = { area, c, s, u: (u0 + u1) / 2, v: (v0 + v1) / 2, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2 };
    }
    return { cx: best.u * best.c - best.v * best.s, cz: best.u * best.s + best.v * best.c, cos: best.c, sin: best.s, hu: best.hu, hv: best.hv };
}
const withMargin = (R, m) => ({ ...R, hu: Math.max(PLAN.minHalf, R.hu + m), hv: Math.max(PLAN.minHalf, R.hv + m) });
/** How far (x, z) lies outside the rectangle's outline; negative inside it. */
export function outsideBy(R, x, z) {
    const dx = x - R.cx, dz = z - R.cz;
    return Math.max(Math.abs(dx * R.cos + dz * R.sin) - R.hu, Math.abs(-dx * R.sin + dz * R.cos) - R.hv);
}
/** Does the rectangle's outline pass within `r` of (x, z)? */
const touches = (R, x, z, r) => Math.abs(outsideBy(R, x, z)) < r;

/**
 * @param {{ core: number[][] }[]} bases  each base's footprint: [x, z] points
 * @param {{ heightAt: (x: number, z: number) => number, dryLevel: number, solids: { x: number, z: number, r: number, base: number }[] }} world
 *   solids: what the wire must not pass through; `base` = index in `bases` of the base whose core it belongs to, -1 for none
 * @returns {{ cx, cz, cos, sin, hu, hv, runs: { x, y, z }[][], towers: { x, y, z }[], gate: object | null }[]} one plan per base
 */
export function planCompounds(bases, { heightAt, dryLevel, solids }) {
    const dry = (x, z) => heightAt(x, z) > dryLevel;
    const rects = bases.map(({ core }, i) => {
        const fit = fitRectangle(core), others = solids.filter(s => s.base !== i);
        let best = null;
        for (const m of PLAN.margins) {
            const R = withMargin(fit, m), hits = others.filter(s => touches(R, s.x, s.z, s.r)).length;
            if (!best || hits < best.hits) best = { R, hits };
            if (!hits) break;
        }
        return best.R;
    });
    return rects.map((R, i) => planOne(R, rects.filter((_, k) => k !== i), solids.filter(s => s.base !== i), heightAt, dry));
}

function planOne(R, neighbours, solids, heightAt, dry) {
    const near = solids.filter(s => outsideBy(R, s.x, s.z) < s.r + 40);
    /** Nothing in the way of a thing `r` wide here. */
    const free = (x, z, r = 0) => dry(x, z) && neighbours.every(N => outsideBy(N, x, z) > r) && near.every(s => Math.hypot(s.x - x, s.z - z) >= s.r + r);
    /** Is this land joined to the base's? A straight look at the compound's centre crosses no channel. */
    const joined = (x, z) => {
        const d = Math.hypot(x - R.cx, z - R.cz), n = Math.ceil(d / 4);
        let wet = 0;
        for (let k = 1; k < n; k++) if (!dry(x + (R.cx - x) * k / n, z + (R.cz - z) * k / n)) wet++;
        return wet <= 2;
    };
    const corners = CORNERS.map(([su, sv]) => [R.cx + su * R.hu * R.cos - sv * R.hv * R.sin, R.cz + su * R.hu * R.sin + sv * R.hv * R.cos]);
    const edges = corners.map(([ax, az], e) => {
        const [bx, bz] = corners[(e + 1) % 4], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
        const at = t => [ax + dx * t, az + dz * t], n = Math.floor(len / STEP), ok = [];
        for (let k = 0; k <= n; k++) {
            const t = k === n ? len : k * STEP, [x, z] = at(t), [x0, z0] = at(Math.max(0, t - 2)), [x1, z1] = at(Math.min(len, t + 2));
            const slope = Math.abs(heightAt(x1, z1) - heightAt(x0, z0)) / (Math.min(len, t + 2) - Math.max(0, t - 2));
            ok.push(free(x, z) && slope <= PLAN.maxSlope && joined(x, z));
        }
        return { len, dx, dz, at, n, ok, ox: ((ax + bx) / 2 - R.cx) / Math.hypot((ax + bx) / 2 - R.cx, (az + bz) / 2 - R.cz), oz: ((az + bz) / 2 - R.cz) / Math.hypot((ax + bx) / 2 - R.cx, (az + bz) / 2 - R.cz) };
    });
    const gate = findGate(R, edges, free, heightAt);

    const runs = [], ends = new Set(); // ends: the corners some wire reaches
    edges.forEach((E, e) => {
        const cuts = gate?.edge === e ? [[0, gate.t - PLAN.gateWidth / 2], [gate.t + PLAN.gateWidth / 2, E.len]] : [[0, E.len]];
        for (const [from, to] of cuts) {
            let start = null;
            const close = end => {
                if (start !== null && end - start >= PLAN.minRun) {
                    runs.push(posts(E, start, end, heightAt));
                    if (start === 0) ends.add(e);
                    if (end === E.len) ends.add((e + 1) % 4);
                }
                start = null;
            };
            let last = from;
            for (let k = 0; k <= E.n; k++) {
                const t = k === E.n ? E.len : k * STEP;
                if (t < from || t > to) continue;
                if (!E.ok[k]) { close(last); continue; }
                start ??= t - from < STEP ? from : t; // the wire meets the gate's pillar exactly
                last = to - t < STEP ? to : t;
            }
            close(last);
        }
    });
    const towers = [];
    corners.forEach(([x, z], c) => {
        if (!ends.has(c) || !free(x, z, 3)) return;
        towers.push({ x, z, y: Math.min(...CORNERS.map(([sx, sz]) => heightAt(x + sx * 2.5, z + sz * 2.5))) }); // no leg hangs in the air
    });
    return { ...R, runs, towers, gate };
}

/** Posts from t0 to t1 along an edge: evenly spread, and closer where the ground bulges or dips between two. */
function posts(E, t0, t1, heightAt) {
    const post = t => { const [x, z] = E.at(t); return { t, x, z, y: heightAt(x, z) }; };
    const n = Math.max(1, Math.round((t1 - t0) / PLAN.postGap)), out = [post(t0)];
    const span = (a, b) => {
        const gap = b.t - a.t;
        const off = gap / 2 < PLAN.minGap ? 0 : Math.max(...[0.25, 0.5, 0.75].map(f => { const [x, z] = E.at(a.t + gap * f); return Math.abs(heightAt(x, z) - (a.y + (b.y - a.y) * f)); }));
        if (off > PLAN.bulge) { const m = post(a.t + gap / 2); span(a, m); span(m, b); } else out.push(b);
    };
    for (let k = 0, a = out[0]; k < n; k++) { const b = post(t0 + (t1 - t0) * (k + 1) / n); span(a, b); a = b; }
    return out;
}

/** The best place for the gate, or null: level, clear on both sides, facing the map's centre, near the middle of its edge. */
function findGate(R, edges, free, heightAt) {
    const half = PLAN.gateWidth / 2, reach = half + PLAN.gateSide, home = Math.hypot(R.cx, R.cz) || 1;
    let best = null;
    edges.forEach((E, edge) => {
        const facing = -(E.ox * R.cx + E.oz * R.cz) / home;
        for (let t = E.len / 2, k = 0; t >= reach && t <= E.len - reach; k++, t = E.len / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 4) {
            const [x, z] = E.at(t), { dx, dz, ox, oz } = E;
            const score = facing - Math.abs(t - E.len / 2) / E.len - (free(x + ox * 14, z + oz * 14, 6) ? 0 : 1.5); // a gate onto a wall or a beach only if no other side will do
            if (best && score <= best.score) continue;
            let clear = true;
            for (let i = Math.floor(t - reach); i <= Math.ceil(t + reach) && clear; i++) clear = E.ok[Math.min(E.n, Math.max(0, i))];
            if (!clear) continue;
            const heights = []; for (let d = -half; d <= half; d += 3) heights.push(heightAt(...E.at(t + d)));
            if (Math.max(...heights) - Math.min(...heights) > PLAN.gateLevel) continue;
            // Around it: a guard booth inside, two staggered sandbag walls outside. Those with no room are left out
            const extra = (px, pz, r) => (free(px, pz, r) && Math.abs(heightAt(px, pz) - heights[3]) < 3 ? { x: px, z: pz, y: heightAt(px, pz) } : null);
            best = {
                score, edge, t, x, z, dx, dz, y: Math.max(...heights),
                pillars: [-half, half].map(d => { const [px, pz] = E.at(t + d); return { x: px, z: pz, y: heightAt(px, pz) }; }),
                booth: extra(x - dx * (half + 4) - ox * 6, z - dz * (half + 4) - oz * 6, 3),
                sandbags: [extra(x + ox * 12 - dx * 4, z + oz * 12 - dz * 4, 4), extra(x + ox * 20 + dx * 4, z + oz * 20 + dz * 4, 4)].filter(Boolean),
            };
        }
    });
    return best;
}
