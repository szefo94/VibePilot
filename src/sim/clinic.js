/**
 * Pure rules of the plush clinic (toybox/rooms/clinic.js): no three.js, no DOM, tested directly in Node (tests/clinic.mjs).
 *
 *   KINDS         four medical aid stations, each with three levels (MORE)
 *   GERMS         six cold bugs with habits of their own; `weak` is what a station's remedy is multiplied by
 *   WAVES         five waves: [frames after the wave begins, entrance, germ]
 *   createRoads   the net of bandages: nodes and curved edges as polylines → { edges, out, into, at(edge, s), near(x, z) }
 *   createWard    the tower defence on them: buy, gates, waves, first aid, siren, pulse
 *   createProtocol, drawProtocol   Baron Fever's care sequences (41.0°C → 36.6°C)
 *
 * Time is in frames at 60 a second, `dt` is how many of them have passed.
 */

// --- What can be built ----------------------------------------------------------------------------------------------------------------
/**
 * Each is good at a place of its own, so where it stands matters more than how many there are:
 *   tea      a drop that splashes and leaves a warm puddle: for a crossing, where they are close together
 *   mint     no shots: everything within its reach is slow. For a long stretch that other stations see as well
 *   bell     a note that jumps from germ to germ: for the middle, where several roads are in reach
 *   plaster  a strip that goes through everything in a line, far: for the end of a straight road. Little against a crowd beside it
 */
const spec = o => Object.freeze({ slow: 0, splash: 0, hops: 0, ...o });
export const KINDS = Object.freeze({
    tea: spec({ cost: 30, range: 155, rate: 62, power: 20, splash: 52, drain: 7 }),
    mint: spec({ cost: 25, range: 165, rate: 20, power: 1.3, slow: 34, drain: 1 }),
    bell: spec({ cost: 40, range: 180, rate: 54, power: 14, hops: 3, drain: 6 }),
    plaster: spec({ cost: 45, range: 245, rate: 82, power: 31, drain: 9 }),
});
export const BASES = Object.freeze(Object.keys(KINDS));
/** What the second and the third level cost, and what they do to power and reach. */
const step = (cost, power, reach) => Object.freeze({ cost, power, reach });
export const MORE = Object.freeze([null, step(0, 1, 1), step(45, 1.5, 1.08), step(65, 2, 1.16)]);
export const TOP = 3, CHARGE = 100, PURSE = 300;

/**
 * `slips`: a closed gate does not stop it · `skin`: hits its bubble takes before the germ itself is touched · `cough`: frames between two
 * coughs, each silences the nearest station · `brood`: what is left of it when it is soothed
 */
const germ = o => Object.freeze({ weak: Object.freeze({}), skin: 0, cough: 0, ...o });
export const GERMS = Object.freeze({
    sneezer: germ({ hp: 50, speed: 0.8, hurt: 10, reward: 9, r: 16 }),
    sniffle: germ({ hp: 32, speed: 1.3, hurt: 8, reward: 7, r: 12, slips: true }),
    bubble: germ({ hp: 44, speed: 0.74, hurt: 12, reward: 11, r: 17, skin: 4 }),
    cougher: germ({ hp: 86, speed: 0.66, hurt: 14, reward: 14, r: 17, cough: 210, weak: { bell: 1.6 } }),
    fever: germ({ hp: 150, speed: 0.52, hurt: 20, reward: 18, r: 23, weak: { tea: 0.45, mint: 2.2 } }),
    flu: germ({ hp: 620, speed: 0.4, hurt: 45, reward: 40, r: 34, weak: { mint: 1.3 }, brood: Object.freeze(['sniffle', 'sniffle', 'sniffle', 'sniffle']) }),
});

/**
 * The five waves: `list` of [at, entrance, germ]; entrances are nodes of the roads. `tough`: how much more each of them can take than in
 * the first. No two waves come the same way, so one strong corner is not enough.
 */
const run = (n, from, every, way, kind) => Array.from({ length: n }, (_, i) => [from + i * every, way, kind]);
const wave = (tough, ...lists) => Object.freeze({ tough, list: Object.freeze(lists.flat().sort((a, b) => a[0] - b[0])) });
export const WAVES = Object.freeze([
    wave(1, run(7, 0, 80, 'door', 'sneezer')),
    wave(1.35, run(8, 0, 58, 'window', 'sniffle'), run(5, 120, 90, 'door', 'sneezer')),
    wave(1.55, run(6, 0, 80, 'tissues', 'bubble'), run(6, 100, 80, 'window', 'sneezer'), run(2, 260, 200, 'door', 'cougher')),
    wave(1.8, run(4, 0, 150, 'window', 'fever'), run(4, 60, 130, 'tissues', 'cougher'), run(10, 200, 44, 'door', 'sniffle')),
    wave(2.15, run(1, 0, 1, 'door', 'flu'), run(8, 60, 70, 'window', 'sneezer'), run(6, 120, 85, 'tissues', 'bubble'), run(3, 330, 130, 'tissues', 'fever'), run(8, 480, 42, 'window', 'sniffle')),
]);

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// --- The roads --------------------------------------------------------------------------------------------------------------------------
/**
 * @param {Record<string, [number, number]>} nodes
 * @param {{ from: string, to: string, via?: number[][], hide?: number[], sticky?: number[] }[]} list  `hide`, `sticky`: stretches of the way
 *        (0 … 1 of its length) inside the cardboard tube, where nothing reaches a germ, and in spilt syrup, where it is slow
 */
export function createRoads(nodes, list) {
    const edges = list.map((e, id) => {
        const p = [nodes[e.from], ...(e.via ?? []), nodes[e.to]], pts = [];
        for (let i = 0; i < p.length - 1; i++) { // Catmull–Rom through all of them
            const a = p[i - 1] ?? [2 * p[i][0] - p[i + 1][0], 2 * p[i][1] - p[i + 1][1]], b = p[i], c = p[i + 1], d = p[i + 2] ?? [2 * c[0] - b[0], 2 * c[1] - b[1]];
            const n = Math.max(2, Math.ceil(dist(...b, ...c) / 14));
            for (let k = 0; k < n; k++) { const t = k / n; pts.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
        }
        pts.push([...nodes[e.to]]);
        const sum = [0]; for (let i = 1; i < pts.length; i++) sum.push(sum[i - 1] + dist(...pts[i - 1], ...pts[i]));
        return { id, from: e.from, to: e.to, pts, sum, len: sum.at(-1), hide: e.hide ?? null, sticky: e.sticky ?? null };
    });
    const out = {}, into = {}; for (const n of Object.keys(nodes)) { out[n] = edges.filter(e => e.from === n); into[n] = edges.filter(e => e.to === n); }
    const left = {}, togo = n => (left[n] ??= out[n].length ? Math.min(...out[n].map(e => e.len + togo(e.to))) : 0);
    for (const n of Object.keys(nodes)) togo(n);
    return {
        nodes, edges, out, into, left,
        at(e, s, to = {}) {
            const { pts, sum } = e, q = clamp(s, 0, e.len); let lo = 0, hi = sum.length - 1;
            while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sum[m] <= q) lo = m; else hi = m; }
            const k = (q - sum[lo]) / (sum[hi] - sum[lo] || 1), a = pts[lo], b = pts[hi];
            to.x = a[0] + (b[0] - a[0]) * k; to.z = a[1] + (b[1] - a[1]) * k; to.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return to;
        },
        /** The point of the roads nearest to (x, z): { edge, s, d }. */
        near(x, z) { let best = { edge: null, s: 0, d: Infinity }; for (const e of edges) e.pts.forEach(([a, b], i) => { const d = dist(a, b, x, z); if (d < best.d) best = { edge: e, s: e.sum[i], d }; }); return best; },
    };
}
const within = (range, e, s) => !!range && s >= range[0] * e.len && s <= range[1] * e.len;

// --- The ward ---------------------------------------------------------------------------------------------------------------------------
const FIRST = 15 * 60, REST = 8 * 60, LATEST = 24 * 60; // frames before the first wave; between two; and the longest one waits for stragglers
/**
 * @param {{ roads: ReturnType<typeof createRoads>, pads: { x: number, z: number }[], gates?: { node: string, x: number, z: number, ways: string[] }[],
 *           clinic: { x: number, z: number, r?: number }, waves?: readonly { tough: number, list: readonly (readonly [number, string, string])[] }[], start?: number, ease?: number }} opts  `ease`: less than 1 for a child
 *        a gate stands at `node` and closes the way to one of the two nodes in `ways`; driving onto its lever turns it
 */
export function createWard({ roads, pads, gates = [], clinic, waves = WAVES, start = 90, ease = 1 }) {
    let nextId = 1, turns = 0;
    const total = waves.reduce((n, w) => n + w.list.length, 0);
    const ward = {
        t: 0, supplies: start, health: 100, maxHealth: 100, calmed: 0, leaked: 0, spawned: 0, total, waves,
        wave: 0, clock: 0, wait: FIRST, idle: false, // `wave`: how many have begun; `wait`: frames to the next; `idle`: no waves at all (the boss's stage)
        towers: pads.map((p, i) => ({ i, x: p.x, z: p.z, kind: null, level: 0, charge: CHARGE, cool: 0, boost: 0, tired: 0, hushed: 0, yaw: 0 })),
        gates: gates.map((g, i) => ({ i, ...g, shut: 0 })),
        germs: [], pools: [], events: [], boosted: 0, flips: 0,
        get lost() { return ward.health <= 0; },
        get done() { return !ward.lost && ward.wave >= waves.length && ward.spawned >= total && !ward.germs.length; },
        get builtCount() { return ward.towers.filter(o => o.level > 0).length; },
        /** Where the next wave comes from: the entrances, or [] after the last. */
        get next() { return [...new Set((waves[ward.wave]?.list ?? []).map(([, way]) => way))]; },
    };
    const say = (type, o = {}) => ward.events.push({ type, ...o });

    function put(kind, edge, s = 0, o = {}) {
        const k = GERMS[kind], hp = k.hp * ease * (edge ? waves[ward.wave - 1]?.tough ?? 1 : 1), g = { id: nextId++, kind, edge, s, x: 0, z: 0, yaw: 0, hp, maxHp: hp, r: k.r, skin: k.skin, slow: 0, stun: 0, cough: k.cough * 0.6, hidden: false, still: false, left: 0, ...o };
        if (edge) { roads.at(edge, s, g); g.left = edge.len - s + roads.left[edge.to]; }
        ward.germs.push(g); say('spawn', { germ: g }); return g;
    }
    /** The way on from a node: a gate decides where there is one, elsewhere they take turns. */
    function onward(node, kind) {
        const list = roads.out[node]; if (list.length < 2) return list[0] ?? null;
        const gate = ward.gates.find(g => g.node === node), open = gate && !GERMS[kind].slips ? list.filter(e => e.to !== gate.ways[gate.shut]) : list;
        return open[turns++ % open.length];
    }
    const enter = (way, kind) => put(kind, onward(way, kind));
    /** Something for Baron Fever to sneeze: a germ that sits where it lands. */
    ward.spit = (x, z, kind = 'sniffle') => put(kind, null, 0, { x, z, still: true });

    function soothe(g, amount, remedy = null, { slow = 0 } = {}) {
        if (g.hp <= 0 || g.hidden) return false;
        if (slow) g.slow = Math.max(g.slow, slow);
        if (g.skin > 0) { g.skin--; say(g.skin ? 'wobble' : 'pop', { germ: g, x: g.x, z: g.z }); return false; }
        g.hp -= amount * (GERMS[g.kind].weak[remedy] ?? 1);
        if (g.hp > 0) return false;
        g.hp = 0; ward.calmed++; ward.supplies = Math.min(PURSE, ward.supplies + GERMS[g.kind].reward); say('calm', { germ: g, x: g.x, z: g.z });
        for (const [i, kind] of (GERMS[g.kind].brood ?? []).entries()) if (g.edge) put(kind, g.edge, Math.max(0, g.s - 30 + i * 20));
        return true;
    }
    function back(g, by) { if (!g.edge) return; g.s = Math.max(0, g.s - by); roads.at(g.edge, g.s, g); }

    // --- The shop
    const mine = i => ward.towers[i];
    /** What the price tags round a pad offer now: the four kinds, then 'more' until the top. */
    ward.offers = i => { const t = mine(i); return !t ? [] : !t.level ? BASES : t.level < TOP ? ['more'] : []; };
    ward.price = (what, i) => (what === 'more' ? MORE[mine(i).level + 1].cost : KINDS[what].cost);
    ward.buy = (i, what) => {
        const t = mine(i), price = ward.offers(i).includes(what) ? ward.price(what, i) : null;
        if (price === null) return { ok: false, reason: 'none' };
        if (ward.supplies < price) return { ok: false, reason: 'funds', need: price };
        ward.supplies -= price; t.level++; if (what !== 'more') t.kind = what;
        t.charge = CHARGE; t.cool = 12; say(t.level === 1 ? 'build' : 'upgrade', { tower: t });
        return { ok: true, kind: t.kind, level: t.level };
    };
    ward.reach = (kind, level = 1) => KINDS[kind].range * MORE[level].reach;

    // --- What Pola does
    /** PULSE: fills up every station within r; one that is rested also hurries for four seconds. */
    ward.pulseAt = (x, z, r = 200) => {
        let n = 0;
        for (const t of ward.towers) if (t.level && dist(x, z, t.x, t.z) <= r) { n++; t.charge = CHARGE; t.hushed = 0; if (t.tired <= 0) { t.boost = 240; t.tired = 600; ward.boosted++; } say('recharge', { tower: t }); }
        return n;
    };
    /** CARE: soothes what is near, and mends the clinic when she stands on its mat. */
    ward.careAt = (x, z, r = 92) => {
        let hit = 0, healed = 0;
        for (const g of [...ward.germs]) if (g.hp > 0 && dist(x, z, g.x, g.z) <= r + g.r) { soothe(g, g.still ? 12 : 4, 'care'); hit++; }
        if (dist(x, z, clinic.x, clinic.z) <= (clinic.r ?? 100) && ward.health < ward.maxHealth && ward.health > 0) { healed = Math.min(1.5, ward.maxHealth - ward.health); ward.health += healed; say('mend'); }
        ward.germs = ward.germs.filter(g => g.hp > 0); return { hit, healed };
    };
    /** SIREN: stops them and sends them a little way back. */
    ward.sirenAt = (x, z, r = 175) => {
        let n = 0;
        for (const g of [...ward.germs]) if (g.hp > 0 && !g.hidden && dist(x, z, g.x, g.z) <= r + g.r) { n++; if (g.still) { soothe(g, 999); continue; } g.stun = Math.max(g.stun, g.kind === 'flu' ? 40 : 95); back(g, g.kind === 'flu' ? 15 : 45); }
        if (n) say('siren', { x, z, n }); ward.germs = ward.germs.filter(g => g.hp > 0); return n;
    };
    ward.flip = i => { const g = ward.gates[i]; g.shut = 1 - g.shut; ward.flips++; say('gate', { gate: g }); return g; };

    // --- What the stations do
    function work(t, dt) {
        const k = KINDS[t.kind], up = MORE[t.level], reach = ward.reach(t.kind, t.level);
        t.boost = Math.max(0, t.boost - dt); t.tired = Math.max(0, t.tired - dt); t.charge = Math.min(CHARGE, t.charge + 0.03 * dt);
        if (t.hushed > 0) { t.hushed = Math.max(0, t.hushed - dt); return; }
        t.cool = Math.max(0, t.cool - dt * (t.boost > 0 ? 1.5 : 1)); if (t.cool > 0 || t.charge < k.drain) return;
        const seen = ward.germs.filter(g => g.hp > 0 && !g.hidden && dist(t.x, t.z, g.x, g.z) <= reach); if (!seen.length) return;
        const best = seen.reduce((a, b) => (b.left < a.left ? b : a)), power = k.power * up.power;
        const shot = o => say('shot', { tower: t, kind: t.kind, level: t.level, x: best.x, z: best.z, germ: best, ...o });
        const round = (x, z, r) => ward.germs.filter(g => g.hp > 0 && dist(x, z, g.x, g.z) <= r + g.r * 0.5);
        t.cool = k.rate; t.charge -= k.drain; t.yaw = Math.atan2(best.x - t.x, best.z - t.z);
        if (t.kind === 'tea') {
            const { x, z } = best; for (const g of round(x, z, k.splash)) soothe(g, power, 'tea');
            ward.pools.push({ id: nextId++, x, z, r: k.splash * 0.8, t: 150, power: 0.07 * up.power }); shot();
        } else if (t.kind === 'mint') {
            for (const g of seen) { g.slow = Math.max(g.slow, k.slow); if (!g.skin) soothe(g, power, 'mint'); } shot();
        } else if (t.kind === 'bell') {
            const path = [[t.x, t.z]], met = new Set(); let g = best;
            for (let i = 0; g && i < k.hops + t.level - 1; i++) {
                met.add(g); path.push([g.x, g.z]); const { x, z } = g; soothe(g, power * 0.9 ** i, 'bell');
                g = round(x, z, 105).filter(o => !met.has(o) && !o.hidden).sort((a, b) => dist(x, z, a.x, a.z) - dist(x, z, b.x, b.z))[0];
            }
            shot({ path });
        } else {
            const ux = Math.sin(t.yaw), uz = Math.cos(t.yaw);
            for (const g of seen) if ((g.x - t.x) * ux + (g.z - t.z) * uz > 0 && Math.abs((g.x - t.x) * uz - (g.z - t.z) * ux) < 10 + g.r) soothe(g, power, 'plaster');
            shot({ toX: t.x + ux * reach, toZ: t.z + uz * reach });
        }
    }

    function walk(g, dt) {
        const k = GERMS[g.kind]; g.slow = Math.max(0, g.slow - dt);
        if (k.cough && !g.hidden && (g.cough -= dt) <= 0) {
            g.cough = k.cough; const near = ward.towers.filter(t => t.level && t.hushed <= 0 && dist(t.x, t.z, g.x, g.z) < 210).sort((a, b) => dist(a.x, a.z, g.x, g.z) - dist(b.x, b.z, g.x, g.z))[0];
            if (near) { near.hushed = 190; say('cough', { germ: g, tower: near }); }
        }
        if (g.stun > 0) { g.stun = Math.max(0, g.stun - dt); return; }
        if (g.still) return;
        let by = k.speed * (g.slow > 0 ? 0.45 : 1) * (within(g.edge.sticky, g.edge, g.s) ? 0.55 : 1) * dt; g.s += by;
        while (g.s >= g.edge.len) {
            const to = g.edge.to, over = g.s - g.edge.len, on = onward(to, g.kind);
            if (!on) { g.hp = 0; ward.leaked++; ward.health = Math.max(0, ward.health - k.hurt); say('leak', { germ: g }); return; }
            g.edge = on; g.s = over;
        }
        roads.at(g.edge, g.s, g); g.hidden = within(g.edge.hide, g.edge, g.s); g.left = g.edge.len - g.s + roads.left[g.edge.to];
    }

    let queue = [];
    ward.step = dt => {
        ward.events = []; if (ward.lost) return ward.events;
        ward.t += dt; ward.clock += dt;
        if (!ward.idle) {
            while (queue.length && ward.clock >= queue[0][0]) { const [, way, kind] = queue.shift(); ward.spawned++; enter(way, kind); }
            if (!queue.length && ward.wave < waves.length) {
                if (ward.wave && !ward.germs.length) ward.wait = Math.min(ward.wait, REST);
                if ((ward.wait -= dt) <= 0) { queue = [...waves[ward.wave++].list]; ward.clock = 0; ward.wait = LATEST; say('wave', { wave: ward.wave }); }
            }
        }
        for (const g of [...ward.germs]) if (g.hp > 0) walk(g, dt);
        for (const p of ward.pools) { p.t -= dt; for (const g of [...ward.germs]) if (g.hp > 0 && !g.skin && !g.hidden && dist(p.x, p.z, g.x, g.z) < p.r) soothe(g, p.power * dt, 'tea'); }
        ward.pools = ward.pools.filter(p => p.t > 0);
        for (const t of ward.towers) if (t.level) work(t, dt);
        ward.germs = ward.germs.filter(g => g.hp > 0);
        return ward.events;
    };

    ward.save = () => ({ supplies: ward.supplies, towers: ward.towers.map(({ kind, level }) => ({ kind, level })), gates: ward.gates.map(g => g.shut) });
    ward.load = snap => {
        Object.assign(ward, { t: 0, clock: 0, wave: 0, idle: false, wait: FIRST, health: ward.maxHealth, calmed: 0, leaked: 0, spawned: 0, germs: [], pools: [], events: [], supplies: snap?.supplies ?? start }); queue = [];
        ward.towers.forEach((t, i) => Object.assign(t, { kind: null, level: 0, charge: CHARGE, cool: 0, boost: 0, tired: 0, hushed: 0 }, snap?.towers?.[i]));
        ward.gates.forEach((g, i) => { g.shut = snap?.gates?.[i] ?? 0; });
    };
    /** Only the stations go on working: the boss's stage. */
    ward.rest = () => { Object.assign(ward, { idle: true, germs: [], pools: [], events: [] }); queue = []; };
    return ward;
}

/** Default three-phase treatment sequences for Baron Fever (no attacking!). */
export const DEFAULT_PROTOCOL = Object.freeze([
    Object.freeze({ demo: false, steps: Object.freeze(['ice', 'ecg', 'tea']) }),
    Object.freeze({ demo: true, steps: Object.freeze(['quilt', 'ice', 'ecg', 'tea']) }),
    Object.freeze({ demo: true, steps: Object.freeze(['ecg', 'quilt', 'tea', 'ice', 'heart']) }),
]);

/** The same three phases with the second and third shuffled, so that nobody learns them by heart. The last step is always the tuck-in. */
export function drawProtocol(random = Math.random) {
    const shuffled = () => { const a = ['ice', 'ecg', 'tea', 'quilt']; for (let i = 3; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return [DEFAULT_PROTOCOL[0], { demo: true, steps: shuffled() }, { demo: true, steps: [...shuffled(), 'heart'] }];
}

/** Which ambulance action belongs to each treatment pad. */
export const STATION_ACTION = Object.freeze({
    ice: 'fire',
    ecg: 'missile',
    tea: 'flares',
    quilt: 'fire',
    heart: 'fire',
});

/**
 * Pure non-combat sequence state machine for Baron Fever.
 * Tracks demo playback, step verification, mistake handling, and fever temperature (41.0°C → 36.6°C).
 */
export function createProtocol(phasesList = DEFAULT_PROTOCOL) {
    const DEMO_HOLD = 44, DEMO_GAP = 14, CLEAR_WAIT = 70;
    const totalSteps = phasesList.reduce((n, ph) => n + ph.steps.length, 0);
    const proto = {
        phase: 0,
        stepIndex: 0,
        mode: phasesList[0]?.demo ? 'demo' : 'play',
        demoStep: 0,
        demoTimer: 0,
        clearTimer: 0,
        mistakes: 0,
        completed: 0,
        lit: null,
        get currentPhase() { return phasesList[proto.phase] ?? null; },
        get steps() { return proto.currentPhase?.steps ?? []; },
        get expected() { return proto.mode === 'play' ? proto.steps[proto.stepIndex] ?? null : null; },
        get expectedAction() { const id = proto.expected; return id ? STATION_ACTION[id] : null; },
        get progress() { return clamp(proto.completed / Math.max(1, totalSteps), 0, 1); },
        /** Fever temperature in Celsius: drops smoothly from 41.0°C down to a healthy 36.6°C. */
        get temp() { return Number((41.0 - 4.4 * proto.progress).toFixed(1)); },
        get done() { return proto.mode === 'done'; },
    };

    proto.replayDemo = () => {
        if (proto.mode === 'done') return;
        proto.mode = 'demo';
        proto.demoStep = 0;
        proto.demoTimer = 0;
        proto.lit = proto.steps[0] ?? null;
    };

    proto.step = dt => {
        const events = [];
        if (proto.mode === 'demo') {
            const steps = proto.steps;
            if (!steps.length) { proto.mode = 'play'; proto.lit = null; return events; }
            if (proto.demoTimer === 0) {
                proto.lit = steps[proto.demoStep];
                events.push({ type: 'cue', station: proto.lit, index: proto.demoStep });
            }
            proto.demoTimer += dt;
            if (proto.demoTimer >= DEMO_HOLD) proto.lit = null;
            if (proto.demoTimer >= DEMO_HOLD + DEMO_GAP) {
                proto.demoTimer = 0;
                proto.demoStep++;
                if (proto.demoStep >= steps.length) {
                    proto.mode = 'play';
                    proto.lit = null;
                    events.push({ type: 'ready', phase: proto.phase });
                }
            }
        } else if (proto.mode === 'clear') {
            proto.clearTimer += dt;
            if (proto.clearTimer >= CLEAR_WAIT) {
                proto.clearTimer = 0;
                proto.phase++;
                proto.stepIndex = 0;
                if (proto.phase >= phasesList.length) {
                    proto.mode = 'done';
                    proto.lit = null;
                    events.push({ type: 'cured' });
                } else if (phasesList[proto.phase].demo) {
                    proto.replayDemo();
                    events.push({ type: 'nextPhase', phase: proto.phase, demo: true });
                } else {
                    proto.mode = 'play';
                    proto.lit = null;
                    events.push({ type: 'nextPhase', phase: proto.phase, demo: false });
                }
            }
        }
        return events;
    };

    /**
     * Player activates `stationId` with ambulance `action` ('fire' | 'missile' | 'flares').
     */
    proto.trigger = (stationId, action) => {
        if (proto.mode !== 'play') return { ok: false, ignored: true };
        const want = proto.expected, wantAct = STATION_ACTION[want];
        if (stationId === want && action === wantAct) {
            proto.stepIndex++;
            proto.completed++;
            const phaseDone = proto.stepIndex >= proto.steps.length;
            const allDone = phaseDone && proto.phase >= phasesList.length - 1;
            if (phaseDone) {
                proto.mode = allDone ? 'done' : 'clear';
                proto.clearTimer = 0;
                proto.lit = null;
            }
            return { ok: true, station: stationId, action, step: proto.stepIndex, of: proto.steps.length, phaseDone, allDone };
        }
        proto.mistakes++;
        const reset = proto.phase > 0 && proto.stepIndex > 0;
        if (reset) {
            proto.completed = Math.max(0, proto.completed - proto.stepIndex);
            proto.stepIndex = 0;
        }
        return { ok: false, reset, want, wantAct, got: stationId, gotAct: action };
    };

    return proto;
}
