/**
 * Pure rules of the chestnut fort's tower defence (toybox/rooms/hillfort.js): no three.js, no DOM, tested directly in Node (tests/siege.mjs).
 *
 *   TOWERS        five things that can be built between the lanes, each with three levels (STEPS)
 *   FOES          eight kinds of tin legionaries and what they bring. `armour` is taken off every hit, so many small hits do little to a tortoise
 *   ACTS          the waves of the three stages: [frames after the wave begins, where from, who, how far beside the middle of the road]; the legion marches in blocks of three abreast
 *   BOW           what the player's own ballista does, by its level
 *   createSiege   the whole of it on roads of sim/clinic.js createRoads → siege
 *       buy(i, what), offers(i), price(what, i)     the shop round a pad: a tower, 'more' (the next level), 'sell' (SELL of what it has cost)
 *       forge(), forgeCost                          the ballista's next level
 *       bolt(x, z, yaw), pot(x, z), horn(x, z)      what the player does: a bolt through a line, burning pitch, the carnyx
 *       call()                                      the next wave at once, for an acorn a second that is left
 *       act(n)                                      begins stage n · save(), load(kept): what a lost stage is set back to
 *       step(dt)                                    → events, for whoever shows them
 *   The Great Tortoise (`boss`) is a foe that walks the same road: first its reels have to be shot off, and where it stops it stands
 *   and is hurt; in the end it runs for the fort on what reels it has left.
 *
 * Time is in frames at 60 a second, `dt` is how many of them have passed.
 */
// --- What can be built ---
/**
 *   sling    a chestnut man with a sling: quick, one at a time, reaches the paper eagles. Little against armour
 *   husk     throws spiky husks: a whole group at once, not into the air
 *   hive     wasps that go on stinging: armour does not help against them
 *   ring     standing stones and mist: who walks in it is slow, and armour is worth half
 *   stag     a carved stag: does nothing itself; towers in its circle work faster, and who falls in it leaves an acorn more
 */
const spec = o => Object.freeze({ splash: 0, air: true, ...o });
export const TOWERS = Object.freeze({
    sling: spec({ cost: 30, range: 540, rate: 32, power: 11 }),
    husk: spec({ cost: 45, range: 610, rate: 96, power: 27, splash: 72, air: false }),
    hive: spec({ cost: 45, range: 510, rate: 74, power: 0.17, lasts: 260 }),
    ring: spec({ cost: 35, range: 460, rate: 15, power: 0, slow: 0.6 }),
    stag: spec({ cost: 40, range: 600, rate: 60, power: 0, haste: 0.2 }),
});
export const KINDS = Object.freeze(Object.keys(TOWERS));
const step = (cost, power, reach) => Object.freeze({ cost, power, reach });
export const STEPS = Object.freeze([null, step(0, 1, 1), step(45, 1.75, 1.08), step(80, 2.9, 1.16)]);
export const TOP = 3, SELL = 0.7, START = 95;
/** The ballista: a bolt goes through `through` of them in a line. The pot and the horn come back by themselves. */
export const BOW = Object.freeze([null, { power: 11, rate: 52, through: 2, cost: 0 }, { power: 19, rate: 48, through: 2, cost: 60 }, { power: 32, rate: 44, through: 3, cost: 110 }].map(Object.freeze));
export const REACH = 820, POT = Object.freeze({ power: 34, r: 105, range: 580, burns: 150 }), HORN = Object.freeze({ r: 680, lasts: 360, haste: 1.6 });

// --- Who comes ---
/**
 * `hurt`: what the fort loses when one gets in · `heals`: a standard, those round it mend and walk faster · `throws`: frames between two stones at
 * the nearest tower, which is out of work for a while · `flies`: over everything, and only some towers reach it · `firm`: hardly to be slowed
 */
const foe = o => Object.freeze({ armour: 0, heals: 0, throws: 0, flies: false, firm: false, ...o });
export const FOES = Object.freeze({
    legion: foe({ hp: 25, armour: 1, speed: 3.5, hurt: 3, reward: 2.5, r: 13 }),
    scout: foe({ hp: 15, speed: 5.5, hurt: 3, reward: 2, r: 11 }),
    tortoise: foe({ hp: 200, armour: 12, speed: 2.7, hurt: 18, reward: 15, r: 24 }),
    signifer: foe({ hp: 90, armour: 2, speed: 3.5, hurt: 8, reward: 12, r: 14, heals: 0.1 }),
    onager: foe({ hp: 230, armour: 4, speed: 2.5, hurt: 20, reward: 20, r: 24, throws: 330 }),
    ram: foe({ hp: 410, armour: 10, speed: 2.3, hurt: 40, reward: 28, r: 28, firm: true }),
    rider: foe({ hp: 62, armour: 2, speed: 4.9, hurt: 10, reward: 8, r: 17 }),
    eagle: foe({ hp: 50, speed: 3.9, hurt: 9, reward: 8, r: 15, flies: true }),
    great: foe({ hp: 7000, armour: 5, speed: 2.5, hurt: 1000, reward: 0, r: 46, firm: true }),
});
/** `n` of a kind, one after the other. They walk as far apart as they are broad, whatever their pace: CLOSE. */
const CLOSE = 0.74, run = (n, from, every, way, kind) => Array.from({ length: n }, (_, i) => [Math.round(from + i * every * CLOSE), way, kind]);
/** `n` blocks of `rows` by `files` men that march in step, FILE apart sideways: [when, where from, who, how far beside the middle of the road]. */
const FILE = 33, ranks = (n, from, every, way, kind, rows = 4, files = 3) => Array.from({ length: n * rows * files }, (_, i) => { const block = Math.floor(i / (rows * files)), row = Math.floor(i / files) % rows; return [Math.round(from + block * every + row * 42 / FOES[kind].speed), way, kind, (i % files - (files - 1) / 2) * FILE]; });
const wave = (tough, ...lists) => Object.freeze({ tough, list: Object.freeze(lists.flat().sort((a, b) => a[0] - b[0])) });
/** `gate`: in from the south, the whole way round. `breach`: from the second stage on, through the broken fence in the east, past half of the road. `sky`: the eagles. */
export const ACTS = Object.freeze([
    Object.freeze([
        wave(1.5, ranks(2, 0, 240, 'gate', 'legion')),
        wave(2.2, ranks(3, 0, 110, 'gate', 'scout', 2), ranks(2, 240, 190, 'gate', 'legion')),
        wave(2.9, run(3, 0, 190, 'gate', 'tortoise'), ranks(2, 90, 200, 'gate', 'legion'), run(1, 190, 1, 'gate', 'signifer')),
        wave(3.9, ranks(2, 0, 250, 'sky', 'eagle', 1), ranks(3, 60, 110, 'gate', 'scout', 2), run(3, 260, 130, 'gate', 'tortoise')),
    ]),
    Object.freeze([
        wave(3.6, ranks(3, 0, 130, 'breach', 'rider', 1, 2), ranks(2, 60, 220, 'gate', 'legion')),
        wave(4.3, run(2, 0, 330, 'gate', 'onager'), ranks(2, 60, 210, 'gate', 'legion'), run(2, 150, 260, 'gate', 'signifer'), ranks(2, 420, 120, 'breach', 'scout', 2)),
        wave(4.9, ranks(3, 0, 180, 'sky', 'eagle', 1), ranks(4, 120, 110, 'breach', 'rider', 1, 2), run(4, 60, 140, 'gate', 'tortoise')),
        wave(5.6, run(2, 0, 420, 'gate', 'ram'), ranks(3, 60, 190, 'gate', 'legion'), run(2, 150, 260, 'gate', 'signifer'), run(1, 380, 1, 'breach', 'onager'), ranks(3, 520, 130, 'breach', 'rider', 1, 2)),
    ]),
    Object.freeze([
        wave(6, run(1, 0, 1, 'gate', 'great'), ranks(2, 240, 210, 'gate', 'legion'), run(1, 350, 1, 'gate', 'signifer'), ranks(3, 900, 130, 'breach', 'rider', 1, 2), ranks(2, 1500, 220, 'sky', 'eagle', 1)),
    ]),
]);
/** The Great Tortoise: what its four reels can take, how many have to go before it stops, its cohorts and its stones while it stands, how long until two reels are mended and it rolls on; below `flees` it runs. */
export const GREAT = Object.freeze({ reels: 4, reel: 110, stops: 2, volley: 260, warns: 75, calls: 660, mends: 34 * 60, flees: 0.42, runs: 1.45, shut: 12 });
export const TRAP = Object.freeze({ power: 190, share: 0.16, r: 125, stuns: 170, grows: 26 * 60 });

const FIRST = 17 * 60, REST = 8 * 60, LATEST = 23 * 60, OUT = 430;
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
/**
 * @param {{ roads: object, pads: { x: number, z: number }[], traps?: { x: number, z: number, at: { x: number, z: number } }[], acts?: typeof ACTS, ease?: number }} opts
 *        traps: a target at (x, z), and where the apples come down · ease: less than 1 for a child · me.mercy: the same, for who has lost a stage
 */
export function createSiege({ roads, pads, traps = [], acts = ACTS, ease = 1 }) {
    let nextId = 1, queue = [];
    const me = {
        t: 0, acorns: START, health: 100, maxHealth: 100, felled: 0, leaked: 0, n: 0, waves: acts[0], wave: 0, wait: FIRST, clock: 0, bow: 1, jam: 0, mercy: 1, calls: 0, earned: 0, trapped: 0,
        towers: pads.map((p, i) => ({ i, x: p.x, z: p.z, kind: null, level: 0, paid: 0, cool: 0, out: 0, blown: 0, haste: 0, yaw: 0 })),
        traps: traps.map((p, i) => ({ i, ...p, wait: 0 })), foes: [], fires: [], stones: [], events: [], boss: null,
        get lost() { return me.health <= 0; },
        get done() { return !me.lost && me.wave >= me.waves.length && !queue.length && !me.foes.length; },
        /** Are some of the wave still to come in? */
        get coming() { return queue.length > 0; },
        get built() { return me.towers.filter(o => o.level).length; },
        /** Where the next wave comes from, or [] after the last. */
        get next() { return [...new Set((me.waves[me.wave]?.list ?? []).map(([, way]) => way))]; },
        get forgeCost() { return BOW[me.bow + 1]?.cost ?? 0; },
    };
    const say = (type, o = {}) => me.events.push({ type, ...o });
    const earn = n => { me.acorns += n; me.earned += n; };
    const round = (x, z, r, test = () => true) => me.foes.filter(f => f.hp > 0 && dist(x, z, f.x, f.z) <= r + f.r * 0.5 && test(f));

    /** Where it walks: at its place on the road, and in its own file beside the middle; before the gate of the fort they all come together. */
    const seat = f => { roads.at(f.edge, f.s, f); f.left = f.edge.len - f.s + roads.left[f.edge.to]; if (f.off) { const k = f.off * Math.min(1, f.left / 260); f.x += Math.cos(f.yaw) * k; f.z -= Math.sin(f.yaw) * k; } };
    function put(kind, way, s = 0, tough = me.waves[me.wave - 1]?.tough ?? 1, edge = roads.out[way][0], off = 0) {
        const k = FOES[kind], hp = k.hp * ease * me.mercy * (kind === 'great' ? 1 : tough), f = { id: nextId++, kind, edge, s, off, x: 0, z: 0, yaw: 0, hp, maxHp: hp, r: k.r, slow: 0, weak: 0, venom: 0, sting: 0, stun: 0, quick: 0, throws: k.throws * 0.5, aims: 0, left: 0, ...(kind === 'great' ? { mode: 'shell', mends: 0, reels: Array(GREAT.reels).fill(GREAT.reel * ease * me.mercy), volley: 120, calls: 200 } : null) };
        seat(f); me.foes.push(f); if (kind === 'great') me.boss = f; say('spawn', { foe: f }); return f;
    }
    const armourOf = f => (f.kind === 'great' ? (f.stun > 0 ? 0 : f.mode === 'stands' ? FOES.great.armour : GREAT.shut) : FOES[f.kind].armour) * (f.weak > 0 ? 0.5 : 1);
    /** `sharp`: what the armour does not stop, 0 … 1. */
    function hurt(f, amount, sharp = 0, by = null) {
        if (f.hp <= 0) return 0;
        if (f.kind === 'great' && f.mode === 'shell') { // only the reels can be got at, and the player's own weapons do it best
            const i = f.reels.findIndex(h => h > 0); f.reels[i] -= amount * (by === 'bow' ? 1 : 0.12); if (f.reels[i] > 0) return 0;
            f.reels[i] = 0; say('reel', { foe: f, i }); if (f.reels.filter(h => h > 0).length <= GREAT.reels - GREAT.stops) { f.mode = 'stands'; f.mends = GREAT.mends; say('stands', { foe: f }); } return 0;
        }
        const d = Math.max(amount * 0.15, amount - armourOf(f) * (1 - sharp)); f.hp -= d;
        if (f.kind === 'great' && f.mode === 'stands' && f.hp <= f.maxHp * GREAT.flees) { f.hp = Math.max(f.hp, f.maxHp * GREAT.flees * 0.96); f.mode = 'runs'; say('runs', { foe: f }); }
        if (f.hp > 0) return d;
        f.hp = 0; me.felled++; const lucky = me.towers.some(t => t.kind === 'stag' && t.out <= 0 && dist(t.x, t.z, f.x, f.z) <= me.reach('stag', t.level)); earn(FOES[f.kind].reward + (lucky ? 1 : 0)); say('fall', { foe: f, by, lucky }); return d;
    }

    // --- The shop
    me.offers = i => { const t = me.towers[i]; return !t.level ? KINDS : t.level < TOP ? ['more', 'sell'] : ['sell']; };
    me.price = (what, i) => (what === 'more' ? STEPS[me.towers[i].level + 1].cost : what === 'sell' ? -Math.floor(me.towers[i].paid * SELL) : TOWERS[what].cost);
    me.reach = (kind, level = 1) => TOWERS[kind].range * STEPS[level].reach;
    me.buy = (i, what) => {
        if (!me.offers(i).includes(what)) return { ok: false, need: 0 };
        const t = me.towers[i], price = me.price(what, i); if (me.acorns < price) return { ok: false, need: price - me.acorns };
        me.acorns -= price; if (what === 'sell') { const was = t.kind; Object.assign(t, { kind: null, level: 0, paid: 0, out: 0 }); say('sold', { tower: t, got: -price }); return { ok: true, sold: was, kind: null, level: 0 }; }
        t.paid += price; t.level++; if (what !== 'more') t.kind = what; t.cool = 14; t.out = 0; say('build', { tower: t }); return { ok: true, kind: t.kind, level: t.level };
    };
    me.forge = () => { const cost = me.forgeCost; if (!cost || me.acorns < cost) return false; me.acorns -= cost; me.bow++; say('forged', { level: me.bow }); return true; };

    // --- What the player does
    me.bolt = (x, z, yaw) => {
        const b = BOW[me.bow], ux = Math.sin(yaw), uz = Math.cos(yaw), hit = []; let far = REACH;
        const along = o => (o.x - x) * ux + (o.z - z) * uz, off = o => Math.abs((o.x - x) * uz - (o.z - z) * ux);
        for (const f of me.foes.filter(o => o.hp > 0 && along(o) > 0 && along(o) < REACH && off(o) < 7 + o.r).sort((p, q) => along(p) - along(q))) { if (hit.length >= b.through) break; hit.push(f); if (hit.length === b.through) far = along(f); }
        for (const f of hit) hurt(f, b.power, 0.5, 'bow');
        for (const q of me.traps) if (q.wait <= 0 && along(q) > 0 && along(q) < far && off(q) < 17) spring(q);
        say('bolt', { x, z, yaw, far, hit: hit.length }); return hit.length;
    };
    function spring(q) {
        q.wait = TRAP.grows; me.trapped++; say('trap', { trap: q });
        for (const f of round(q.at.x, q.at.z, TRAP.r, o => !FOES[o.kind].flies)) { f.stun = Math.max(f.stun, TRAP.stuns); hurt(f, Math.max(TRAP.power, f.kind === 'great' ? f.maxHp * TRAP.share : 0), 1, 'trap'); }
    }
    me.pot = (x, z) => { for (const f of round(x, z, POT.r, o => !FOES[o.kind].flies)) hurt(f, POT.power * (1 + 0.5 * (me.bow - 1)), 0.5, 'bow'); me.fires.push({ id: nextId++, x, z, r: POT.r, t: POT.burns }); say('pot', { x, z }); };
    me.horn = (x, z) => { let n = 0; for (const t of me.towers) if (t.level && dist(x, z, t.x, t.z) <= HORN.r) { n++; t.blown = HORN.lasts; t.out = 0; } say('horn', { x, z, n }); return n; };
    me.call = () => { if (queue.length || me.wave >= me.waves.length || me.wait < 60) return 0; const n = Math.min(20, Math.floor(me.wait / 60)); me.calls++; me.wait = 0; earn(n); say('called', { n }); return n; };

    // --- The towers
    function work(t, dt) {
        t.blown = Math.max(0, t.blown - dt); if (t.out > 0) { t.out = Math.max(0, t.out - dt); return; }
        const k = TOWERS[t.kind], up = STEPS[t.level], reach = me.reach(t.kind, t.level);
        t.haste = me.towers.reduce((n, o) => (o !== t && o.kind === 'stag' && o.out <= 0 && dist(o.x, o.z, t.x, t.z) <= me.reach('stag', o.level) ? Math.max(n, TOWERS.stag.haste * o.level) : n), 0);
        t.cool -= dt * (1 + t.haste) * (t.blown > 0 ? HORN.haste : 1); if (t.cool > 0) return;
        if (t.kind === 'stag') { t.cool = k.rate; return; }
        const seen = me.foes.filter(f => f.hp > 0 && (k.air || !FOES[f.kind].flies) && dist(t.x, t.z, f.x, f.z) <= reach); if (!seen.length) { t.cool = 0; return; }
        const first = list => list.reduce((a, b) => (b.left < a.left ? b : a)), shot = o => say('shot', { tower: t, kind: t.kind, level: t.level, ...o }); t.cool = k.rate;
        if (t.kind === 'ring') { for (const f of seen) { f.slow = Math.max(f.slow, 24); f.pace = 1 - (1 - k.slow) * (0.82 + 0.18 * t.level); f.weak = 24; } shot({ n: seen.length }); return; }
        const calm = t.kind === 'hive' ? seen.filter(f => f.venom < 60) : seen, best = first(calm.length ? calm : seen); t.yaw = Math.atan2(best.x - t.x, best.z - t.z);
        if (t.kind === 'sling') { shot({ x: best.x, z: best.z, foe: best }); hurt(best, k.power * up.power, 0, 'sling'); }
        if (t.kind === 'husk') { const { x, z } = best; shot({ x, z, foe: best }); for (const f of round(x, z, k.splash, o => !FOES[o.kind].flies)) hurt(f, k.power * up.power, 0.25, 'husk'); }
        if (t.kind === 'hive') { shot({ x: best.x, z: best.z, foe: best }); const pair = calm.filter(f => f !== best && dist(f.x, f.z, best.x, best.z) < 90).slice(0, t.level - 1); for (const f of [best, ...pair]) { f.venom = k.lasts; f.sting = Math.max(f.venom > 0 ? f.sting : 0, k.power * up.power); } }
    }
    function out(t) { t.out = OUT; say('out', { tower: t }); }
    /** A stone in the air: seen from where it is thrown, and where it comes down. */
    function stone(f, to, time, kind) { me.stones.push({ id: nextId++, x0: f.x, z0: f.z, x: to.x, z: to.z, t: time, time, tower: to.level ? to : null, kind }); say('throws', { foe: f, x: to.x, z: to.z, time }); }

    function walk(f, dt) {
        const k = FOES[f.kind]; for (const q of ['slow', 'weak', 'quick']) f[q] = Math.max(0, f[q] - dt);
        if (f.venom > 0) { f.venom -= dt; hurt(f, f.sting * dt, 1, 'hive'); if (f.hp <= 0) return; }
        if (k.heals) for (const o of round(f.x, f.z, 200)) if (o !== f && o.kind !== 'great') { o.quick = 12; o.hp = Math.min(o.maxHp, o.hp + k.heals * dt); }
        if (f.stun > 0) { f.stun = Math.max(0, f.stun - dt); return; }
        if (f.kind === 'great' && great(f, dt)) return;
        if (k.throws) {
            if (f.aims > 0) { if ((f.aims -= dt) <= 0) { const t = nearest(f, 810); if (t) stone(f, t, 55, 'onager'); } return; }
            if ((f.throws -= dt) <= 0) { f.throws = k.throws; if (nearest(f, 760)) { f.aims = 60; say('aims', { foe: f }); return; } }
        }
        const drag = f.slow > 0 ? (k.firm ? 1 - (1 - f.pace) * 0.4 : f.pace) : 1; f.s += k.speed * (f.mode === 'runs' ? GREAT.runs : 1) * drag * (f.quick > 0 ? 1.2 : 1) * dt;
        while (f.s >= f.edge.len) { const on = roads.out[f.edge.to][0]; if (!on) { f.hp = 0; me.leaked++; me.health = Math.max(0, me.health - k.hurt); say('leak', { foe: f }); return; } f.s -= f.edge.len; f.edge = on; }
        seat(f);
    }
    const nearest = (f, r) => me.towers.filter(t => t.level && t.out <= 0 && dist(t.x, t.z, f.x, f.z) < r).sort((a, b) => dist(a.x, a.z, f.x, f.z) - dist(b.x, b.z, f.x, f.z))[0] ?? null;
    /** What the Great Tortoise does besides walking → true: it stays where it is. */
    function great(f, dt) {
        if (f.mode !== 'stands') return false;
        if ((f.mends -= dt) <= 0) { f.mode = 'shell'; f.reels = f.reels.map((h, i) => (i < GREAT.stops ? GREAT.reel * ease * me.mercy : h)); say('mended', { foe: f }); return false; }
        if ((f.volley -= dt) <= 0) { f.volley = GREAT.volley; const list = me.towers.filter(t => t.level && t.out <= 0 && dist(t.x, t.z, f.x, f.z) < 880).sort((a, b) => dist(a.x, a.z, f.x, f.z) - dist(b.x, b.z, f.x, f.z)); if (list[0]) stone(f, list[0], GREAT.warns, 'great'); if (me.player) stone(f, { x: me.player.x, z: me.player.z }, GREAT.warns, 'great'); }
        if ((f.calls -= dt) <= 0) { f.calls = GREAT.calls; for (let i = 0; i < 6; i++) put('legion', 'gate', Math.max(0, f.s - 60 - Math.floor(i / 3) * 44), 2, f.edge, (i % 3 - 1) * FILE); say('cohort', { foe: f }); }
        return true;
    }

    me.step = dt => {
        me.events = []; if (me.lost) return me.events;
        me.t += dt; me.clock += dt; me.jam = Math.max(0, me.jam - dt);
        while (queue.length && me.clock >= queue[0][0]) { const [, way, kind, off] = queue.shift(); put(kind, way, 0, undefined, undefined, off); }
        if (!queue.length && me.wave < me.waves.length) {
            if (me.wave && !me.foes.length) me.wait = Math.min(me.wait, REST);
            if (!(me.reading && !me.foes.length) && (me.wait -= dt) <= 0) { const kept = Math.min(12, Math.floor(me.acorns * 0.06)); queue = [...me.waves[me.wave++].list]; me.clock = 0; me.wait = LATEST; if (kept) earn(kept); say('wave', { wave: me.wave, kept }); }
        }
        for (const f of [...me.foes]) if (f.hp > 0) walk(f, dt);
        for (const p of me.fires) { p.t -= dt; for (const f of round(p.x, p.z, p.r, o => !FOES[o.kind].flies)) hurt(f, 0.07 * (1 + me.bow) * dt, 1, 'bow'); } me.fires = me.fires.filter(p => p.t > 0);
        for (const q of me.stones) if ((q.t -= dt) <= 0) { if (q.tower?.level && q.tower.blown <= 0) out(q.tower); const hit = !q.tower && me.player && dist(me.player.x, me.player.z, q.x, q.z) < 44; if (hit) { me.jam = 150; } say('lands', { x: q.x, z: q.z, hit }); } me.stones = me.stones.filter(q => q.t > 0);
        for (const q of me.traps) if (q.wait > 0 && (q.wait -= dt) <= 0) say('ripe', { trap: q });
        for (const t of me.towers) if (t.level) work(t, dt);
        me.foes = me.foes.filter(f => f.hp > 0); return me.events;
    };
    me.act = n => { Object.assign(me, { n, waves: acts[n], wave: 0, wait: FIRST, clock: 0, health: me.maxHealth, foes: [], fires: [], stones: [], events: [], boss: null, jam: 0 }); queue = []; for (const t of me.towers) Object.assign(t, { out: 0, blown: 0, cool: 0 }); for (const q of me.traps) q.wait = 0; };
    me.save = () => ({ acorns: me.acorns, bow: me.bow, towers: me.towers.map(({ kind, level, paid }) => ({ kind, level, paid })) });
    me.load = kept => { me.acorns = kept.acorns; me.bow = kept.bow; me.towers.forEach((t, i) => Object.assign(t, kept.towers[i])); };
    return me;
}
