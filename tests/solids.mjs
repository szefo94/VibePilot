// Headless tests of the solid-volume engine (src/sim/solids.js), the bedroom's authored data (src/sim/bedroom.js) and the
// path from that data to a server bot that dies on furniture. Plain Node: no browser, no sockets.
//   node tests/solids.mjs   (part of npm run test:sim)
import { Vector3 } from '../three.module.min.js';
import { RIVAL, groundLevel } from '../src/config.js';
import { ARENAS, arenaRespawn, arenaSpawn, insideCylinder, zoneOf } from '../src/net/arena.js';
import { mulberry32 } from '../src/sim/rng.js';
import * as SOLIDS from '../src/sim/solids.js';
import * as CONTACT from '../src/sim/planeContact.js';
import { box, cyl, sph, ybox } from '../src/sim/bedroom.js';
import { createAuthoredWorld } from '../server/world.mjs';
import { SOFT_CD, SOFT_HP, SOFT_SLOW, createRoomSim } from '../server/sim/roomSim.mjs';
import { createFlags } from '../server/sim/flags.mjs';
import { bedroomWorld } from './helpers/world.mjs';

let failures = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };

const A = ARENAS.bedroom;
const { HARD, SOFT, MIN_HARD_THICKNESS, createSolids, primitiveHit, primitiveSegment, fanAngle, fanHit } = SOLIDS; // read off the namespace: a missing export is a failed check, not a load error
const { HUMAN, SOFT_CONTACT, contactAt, resolveContact, cameraBoom, losFrom } = CONTACT; // the player's contact shape and its answers (Phase 8.1), read the same way
const r2 = v => +v.toFixed(2);
/** Run a check's body; whatever it throws is that check's failure. */
const guard = (name, body) => { try { body(); } catch (e) { check(name, false, String(e && e.message || e)); } };
const finite = b => [...b.ace.group.position.toArray(), ...b.ace.group.quaternion.toArray()].every(Number.isFinite);

// --- The tracer: authored data → engine → authored world → room sim → a bot that dies on the desk ------------------
// These checks measure the kill, not the steering, so the brain's steering aids are taken out of the sim: the arena's
// soft turn-back line, and (once a later plan gives the brain one) the solids' avoidance. The sim's own kills read the
// world and the arena it closed over, never the adapter.
/** A bedroom room of one hand-placed bot: { sim, world, bot, events }. */
function tracerRoom(seed, spec) {
    const events = [], world = createAuthoredWorld(A, { epochAt: 0 });
    const sim = createRoomSim({ world, rng: mulberry32(seed), onEvent: ev => events.push(ev), arena: A });
    delete sim.adapter.arena;
    if (sim.adapter.volume) sim.adapter.volume.avoid = () => {};
    const bot = sim.addBot({ name: 'Probe', team: 0, tierName: 'medium', farms: false, quiet: true, ...spec });
    return { sim, world, bot, events };
}

/**
 * The desk run: a bot heading +x at y 60 through the open strip west of the desk, into the west face of desk.leftPanel at
 * x −231 (104 u away); its rally point lies 296 u beyond that face, in the under-desk gap, so it holds its course and its
 * height all the way (a rally is dropped within 250 u of its point, and y 60 is inside the band the brain keeps to by itself).
 */
function deskRun(seed) {
    const { sim, bot, events } = tracerRoom(seed, { p: [-340, 60, 700], q: [0, Math.SQRT1_2, 0, Math.SQRT1_2], rally: true, waypoint: new Vector3(60, 60, 700) });
    let allFinite = true, frame = -1;
    for (let i = 1; i <= 240 && frame < 0; i++) {
        sim.step(1);
        allFinite &&= finite(bot);
        if (events.length) frame = i;
    }
    const p = bot.ace.group.position;
    return { events, frame, allFinite, at: [r2(p.x), r2(p.y), r2(p.z)], alive: bot.alive };
}

{   // tracerBotHitsDesk: exactly one botDown — a crash on the desk's end panel, where the panel is
    const run = deskRun(1), ev = run.events[0];
    const downs = run.events.filter(e => e.type === 'botDown');
    check('tracerBotHitsDesk', run.events.length === 1 && downs.length === 1 && ev.crash === true && ev.solid === 'desk.leftPanel' && ev.by === null && !('col' in ev)
        && run.at[0] > -240 && run.at[0] < -231 && Math.abs(run.at[1] - 60) <= 2 && run.allFinite && !run.alive,
    { frame: run.frame, at: run.at, event: ev ?? null, events: run.events.length, allFinite: run.allFinite });
}

{   // tracerBotHitsWall: the room shell kills by itself, and before the arena's wall could — 3.5 u from the east wall's
    // inner face the bot is down after one step, where zoneOf still says safe. No flight is involved
    const { sim, bot, events } = tracerRoom(1, { p: [409, 60, 0], q: [0, 0, 0, 1], rally: false });
    sim.step(1);
    const ev = events[0], p = bot.ace.group.position, zone = zoneOf(A, p.x, p.z);
    check('tracerBotHitsWall', events.length === 1 && ev.type === 'botDown' && ev.crash === true && ev.solid === 'room' && !bot.alive && zone === 'safe' && finite(bot),
        { event: ev ?? null, at: [r2(p.x), r2(p.y), r2(p.z)], zone });
}

{   // tracerDeterministic: the same seed, the same frame
    const a = deskRun(1), b = deskRun(1);
    check('tracerDeterministic', a.frame > 0 && a.frame === b.frame && a.at.join() === b.at.join(), { frames: [a.frame, b.frame], at: [a.at, b.at] });
}

{   // engineDeskPoint: the engine on the desk's bare left end, and the two readings of the ground — a surface under a
    // height (floorAt) and the brain's floor (heightAt with no height: the room's floor, whatever stands there)
    const world = createAuthoredWorld(A, { epochAt: 0 }), S = world.solids, out = { id: null };
    const inSlab = S.hit(-170, 240, 700, 1, 0, out), slabId = out.id, above = S.hit(-170, 400, 700, 1, 0);
    const deskTop = S.floorAt(-170, 700, 775), bedTop = S.floorAt(0, -650, 775), ground = world.heightAt(0, 0), underDesk = world.heightAt(-170, 700, 200);
    check('engineDeskPoint', inSlab === 2 && slabId === 'desk.top' && above === 0 && deskTop === 247 && bedTop === 115 && ground === groundLevel
        && world.heightAt(-170, 700) === groundLevel && underDesk === groundLevel && world.heightAt(-170, 700, 775) === 247,
    { inSlab, slabId, above, deskTop, bedTop, ground, underDesk });
}

// --- The engine: every primitive, the swept segment, materials, the grid against brute force ------------------------
const ROOM = { min: [-412.5, groundLevel, -825], max: [412.5, 775, 825] };
const blankOut = () => ({ kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 });

/** The distance from a point to a primitive (0 inside): written here from the shapes' definitions, not from the engine. */
function distTo(p, x, y, z) {
    const gap = (v, lo, hi) => Math.max(lo - v, 0, v - hi);
    if (p.k === 'box') return Math.hypot(gap(x, p.min[0], p.max[0]), gap(y, p.min[1], p.max[1]), gap(z, p.min[2], p.max[2]));
    if (p.k === 'ybox') { // into the box's own frame: world = c + R(yaw) · local, R turning +z towards +x
        const c = Math.cos(p.yaw), s = Math.sin(p.yaw), dx = x - p.c[0], dz = z - p.c[2];
        return Math.hypot(gap(dx * c - dz * s, -p.half[0], p.half[0]), gap(y - p.c[1], -p.half[1], p.half[1]), gap(dx * s + dz * c, -p.half[2], p.half[2]));
    }
    if (p.k === 'cyl') return Math.hypot(Math.max(0, Math.hypot(x - p.cx, z - p.cz) - p.r), gap(y, p.y0, p.y1));
    return Math.max(0, Math.hypot(x - p.c[0], y - p.c[1], z - p.c[2]) - p.r);
}
/** Is a sphere of radius r at the point within r of one of the room's inner faces, or outside? */
const atShell = (x, y, z, r) => x - ROOM.min[0] <= r || ROOM.max[0] - x <= r || y - ROOM.min[1] <= r || ROOM.max[1] - y <= r || z - ROOM.min[2] <= r || ROOM.max[2] - z <= r;
/** The fraction at which a sphere moved from a to b first comes within r of the shell, or -1. */
function shellT(a, b, r) {
    let t = Infinity;
    for (let k = 0; k < 3; k++) {
        const lo = ROOM.min[k] + r, hi = ROOM.max[k] - r, d = b[k] - a[k];
        if (a[k] <= lo || a[k] >= hi) return 0;
        if (d < 0) t = Math.min(t, (lo - a[k]) / d); else if (d > 0) t = Math.min(t, (hi - a[k]) / d);
    }
    return t <= 1 ? t : -1;
}

/** A synthetic room of n mixed primitives (box, yaw box, cylinder, sphere in turn; about a third soft), all inside ROOM. */
function mixedDef(seed, n = 150) {
    const rng = mulberry32(seed), between = (a, b) => a + rng() * (b - a), solids = [];
    for (let i = 0; i < n; i++) {
        const m = rng() < 0.3 ? SOFT : HARD, id = `p${i}`, h = [between(5, 60), between(5, 60), between(5, 60)];
        const c = [between(ROOM.min[0] + 90, ROOM.max[0] - 90), between(ROOM.min[1] + 65, ROOM.max[1] - 65), between(ROOM.min[2] + 90, ROOM.max[2] - 90)];
        if (i % 4 === 0) solids.push(box(id, [c[0] - h[0], c[1] - h[1], c[2] - h[2]], [c[0] + h[0], c[1] + h[1], c[2] + h[2]], m));
        else if (i % 4 === 1) solids.push(ybox(id, c, h, between(-Math.PI, Math.PI), m));
        else if (i % 4 === 2) solids.push(cyl(id, c[0], c[2], h[0], c[1] - h[1], c[1] + h[1], m));
        else solids.push(sph(id, c, h[0], m));
    }
    return { room: ROOM, solids };
}
/** A seeded point: anywhere in the room, or (every other draw) near one of the primitives, so contacts are common. */
function pointIn(rng, def, near) {
    if (!near) return [0, 1, 2].map(k => ROOM.min[k] + 25 + rng() * (ROOM.max[k] - ROOM.min[k] - 50));
    const p = def.solids[Math.floor(rng() * def.solids.length)];
    const c = p.k === 'box' ? [0, 1, 2].map(k => (p.min[k] + p.max[k]) / 2) : p.k === 'cyl' ? [p.cx, (p.y0 + p.y1) / 2, p.cz] : p.c;
    return [0, 1, 2].map(k => Math.min(ROOM.max[k] - 25, Math.max(ROOM.min[k] + 25, c[k] + (rng() * 2 - 1) * 100)));
}
const RADII = [0, 1, 3, 5, 12, 19, 20, 35], SWEEP_RADII = [0, 1, 3, 5, 12, 20, 35]; // 35: wider than a grid cell's margin (the engine then tries every primitive)
const PARITY = mixedDef(11);
const cost = {}; // mean µs per query over the parity sets (a report line, not a gate)
/** Mean µs of one call of `run` over `list`, repeated. */
function meanUs(list, run, reps) {
    const t0 = performance.now();
    for (let rep = 0; rep < reps; rep++) for (const q of list) run(q);
    return list.length ? +((performance.now() - t0) * 1000 / (reps * list.length)).toFixed(4) : null;
}

guard('engineParityPoints', () => {
    // 2000 seeded points: the grid's answer is the brute-force loop's — kind and id — and each primitive's own test
    // agrees with its shape's distance
    const S = createSolids(PARITY), rng = mulberry32(3), out = blankOut(), trial = blankOut(), bad = [], tally = [0, 0, 0], queries = [];
    let oracle = 0;
    for (let n = 0; n < 2000; n++) {
        const [x, y, z] = pointIn(rng, PARITY, n % 2 === 1), r = RADII[n % RADII.length];
        queries.push([x, y, z, r]);
        let kind = 0, id = null;
        if (atShell(x, y, z, r)) { kind = HARD; id = 'room'; }
        else for (const prim of PARITY.solids) {
            const k = primitiveHit(prim, x, y, z, r, trial), d = distTo(prim, x, y, z);
            if (Math.abs(d - r) > 1e-9 && (k !== 0) !== (d <= r)) oracle++;                // the shape's own distance says otherwise
            if (k !== 0 && k !== prim.m) oracle++;
            if (k > kind) { kind = k; id = prim.id; }                                     // hard wins; among equals the first listed
        }
        const got = S.hit(x, y, z, r, 0, out);
        tally[got]++;
        if (got !== kind || (kind ? out.id !== id : out.id !== null) || out.kind !== got) bad.push({ n, at: [r2(x), r2(y), r2(z)], r, want: [kind, id], got: [got, out.id] });
    }
    const run = q => S.hit(q[0], q[1], q[2], q[3], 0, out);
    cost.point = meanUs(queries.filter(q => q[3] <= 20), run, 50);     // one grid cell: every radius a plane, a bullet or a spawn probe has
    cost.pointWide = meanUs(queries.filter(q => q[3] > 20), run, 50);  // wider than a cell's margin: every primitive
    check('engineParityPoints', bad.length === 0 && oracle === 0 && tally[1] > 20 && tally[2] > 200 && tally[0] > 200, { points: 2000, free: tally[0], soft: tally[1], hard: tally[2], oracle, bad: bad.slice(0, 5) });
});

guard('engineParitySegments', () => {
    // 2000 seeded segments (half of them a bullet's or a probe's length, half across the room): the grid walk's first
    // contact is the brute-force loop's — kind, id and fraction; the contact really touches, nothing touches before it,
    // and a segment that starts in contact reports what the point query does there
    const S = createSolids(PARITY), rng = mulberry32(4), out = blankOut(), trial = blankOut(), bad = [], tally = [0, 0, 0], queries = [];
    let early = 0, loose = 0, starts = 0;
    const along = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const nearest = p => PARITY.solids.reduce((m, prim) => Math.min(m, distTo(prim, p[0], p[1], p[2])), Infinity);
    for (let n = 0; n < 2000; n++) {
        const r = SWEEP_RADII[n % SWEEP_RADII.length], a = pointIn(rng, PARITY, n % 4 === 1);
        const b = n % 2 ? pointIn(rng, PARITY, false) : a.map((v, k) => Math.min(ROOM.max[k] - 25, Math.max(ROOM.min[k] + 25, v + (rng() * 2 - 1) * 40)));
        queries.push([a, b, r]);
        let kind = 0, id = null, t = Infinity, at = Infinity; // at: the winner's place in the list (the shell comes before every primitive)
        const ts = shellT(a, b, r);
        if (ts >= 0) { kind = HARD; id = 'room'; t = ts; at = -1; }
        PARITY.solids.forEach((prim, i) => {
            const k = primitiveSegment(prim, a[0], a[1], a[2], b[0], b[1], b[2], r, trial);
            if (!k) return;
            if (trial.t < t || (trial.t === t && (k > kind || (k === kind && i < at)))) { kind = k; id = prim.id; t = trial.t; at = i; }
        });
        const got = S.segment(a[0], a[1], a[2], b[0], b[1], b[2], r, 0, out);
        tally[got]++;
        if (got !== kind || (kind ? out.id !== id || Math.abs(out.t - t) > 1e-9 : out.id !== null)) { bad.push({ n, r, want: [kind, id, kind ? t : null], got: [got, out.id, out.t] }); continue; }
        if (!got) { // free all the way: no sample of it may be inside a primitive's reach
            for (let k = 0; k <= 32; k++) if (nearest(along(a, b, k / 32)) < r - 1e-6) { early++; break; }
            continue;
        }
        const p = along(a, b, out.t), prim = PARITY.solids.find(q => q.id === out.id);
        if (prim ? distTo(prim, p[0], p[1], p[2]) > r + 1e-6 : !atShell(p[0], p[1], p[2], r + 1e-6)) loose++;         // the contact touches
        for (let k = 0; k < 24; k++) if (nearest(along(a, b, out.t * k / 24)) < r - 1e-6 && out.t > 0) { early++; break; } // and nothing did before it
        if (out.t === 0) { starts++; const h = S.hit(a[0], a[1], a[2], r, 0, trial); if (h !== got || trial.id !== out.id) loose++; }
        if (Math.abs(Math.hypot(out.nx, out.ny, out.nz) - 1) > 1e-6) loose++;                                               // a unit normal
    }
    const run = ([a, b, r]) => S.segment(a[0], a[1], a[2], b[0], b[1], b[2], r, 0, out), len = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const narrow = queries.filter(q => q[2] <= 20), long = narrow.filter(q => len(q) > 70);
    cost.segmentShort = meanUs(narrow.filter(q => len(q) <= 70), run, 30); // a bullet's step or a bot's probe
    cost.segmentLong = meanUs(long, run, 30);                               // a line of sight across the room
    cost.segmentLongMean = Math.round(long.reduce((sum, q) => sum + len(q), 0) / long.length);
    check('engineParitySegments', bad.length === 0 && early === 0 && loose === 0 && tally[0] > 100 && tally[1] > 50 && tally[2] > 300 && starts > 20,
        { segments: 2000, free: tally[0], soft: tally[1], hard: tally[2], startsInContact: starts, early, loose, bad: bad.slice(0, 5) });
});

guard('engineThinHardBox', () => {
    // The thinnest hard piece allowed (8 u) against the fastest step in the game (a missile's 3.6 u): a step that cuts a
    // corner of it is a contact though neither of its ends is inside; and no stride can step over it face-on
    const wall = box('wall', [100, 0, 0], [100 + MIN_HARD_THICKNESS, 300, 200]), S = createSolids({ room: ROOM, solids: [wall] }), out = blankOut();
    const a = [99, 150, 1.4], b = [101.4, 150, -1.2], step = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const ends = [S.hit(a[0], a[1], a[2], 0, 0), S.hit(b[0], b[1], b[2], 0, 0)], cut = S.segment(a[0], a[1], a[2], b[0], b[1], b[2], 0, 0, out), cutT = out.t, cutId = out.id;
    let stepped = 0, swept = 0, strides = 0;
    for (let phase = 0; phase < 3.6; phase += 0.05) { // a point marching +x in 3.6 u strides, from every phase
        let inside = 0, caught = 0;
        for (let x = 80 + phase; x < 130; x += 3.6) {
            if (S.hit(x, 150, 100, 0, 0) === HARD) inside++;
            if (S.segment(x, 150, 100, x + 3.6, 150, 100, 0, 0, out) === HARD && out.id === 'wall') caught++;
        }
        strides++; if (inside >= 2) stepped++; if (caught >= 3) swept++;
    }
    check('engineThinHardBox', MIN_HARD_THICKNESS === 8 && step <= 3.6 && ends[0] === 0 && ends[1] === 0 && cut === HARD && cutId === 'wall' && cutT > 0 && cutT < 1
        && stepped === strides && swept === strides, { step: r2(step), ends, cut, cutT: +cutT.toFixed(4), strides, stepped, swept });
});

guard('engineNearestContact', () => {
    // The contact nearest the start wins, whatever its material: bedding in front of a wall is a soft contact, a wall in
    // front of bedding a hard one — with the fraction, the face's normal and the touched point
    const run = (first, second) => {
        const S = createSolids({ room: ROOM, solids: [box('first', [100, 0, -50], [140, 200, 50], first), box('second', [200, 0, -50], [240, 200, 50], second)] }), out = blankOut();
        const kind = S.segment(0, 100, 0, 300, 100, 0, 5, 0, out);
        return { kind, id: out.id, t: out.t, n: [out.nx, out.ny, out.nz], p: [out.px, out.py, out.pz] };
    };
    const soft = run(SOFT, HARD), hard = run(HARD, SOFT), near = (v, w) => Math.abs(v - w) < 1e-9;
    const face = h => near(h.t, 95 / 300) && near(h.n[0], -1) && near(h.n[1], 0) && near(h.n[2], 0) && near(h.p[0], 100) && near(h.p[1], 100) && near(h.p[2], 0);
    // behind the first box only: the second is met from its far side, and a segment that ends short of everything is free
    const S = createSolids({ room: ROOM, solids: [box('first', [100, 0, -50], [140, 200, 50], SOFT), box('second', [200, 0, -50], [240, 200, 50], HARD)] }), out = blankOut();
    const back = S.segment(300, 100, 0, 150, 100, 0, 5, 0, out), backId = out.id, backN = out.nx, short = S.segment(0, 100, 0, 90, 100, 0, 5, 0, out), shortOut = [out.kind, out.id, out.t];
    check('engineNearestContact', soft.kind === SOFT && soft.id === 'first' && face(soft) && hard.kind === HARD && hard.id === 'first' && face(hard)
        && back === HARD && backId === 'second' && near(backN, 1) && short === 0 && shortOut[0] === 0 && shortOut[1] === null && shortOut[2] === 1, { soft, hard, back: [back, backId, backN], short: shortOut });
});

guard('engineFloorAt', () => {
    // The top under a point: a cylinder's y1, a sphere's c.y + r, a yaw box's top; off every footprint, the room's floor;
    // a top above the asking height is not a floor; a soft top is one
    const turned = ybox('turned', [-200, 100, 300], [80, 20, 10], Math.PI / 4), S = createSolids({ room: ROOM, solids: [
        cyl('can', 100, 100, 30, 0, 90), sph('ball', [-100, 40, -100], 25), turned, box('low', [200, groundLevel, -300], [300, 10, -200]), box('high', [200, 200, -300], [300, 260, -200], SOFT),
    ] });
    const got = {
        can: S.floorAt(100, 100, 775), canEdge: S.floorAt(129, 100, 775), canOff: S.floorAt(131, 100, 775), canBelow: S.floorAt(100, 100, 89),
        ball: S.floorAt(-100, -100, 775), ballOff: S.floorAt(-100, -74, 775),
        turned: S.floorAt(-200, 300, 775), turnedTip: S.floorAt(-200 + 50, 300 - 50, 775), turnedCorner: S.floorAt(-200 + 50, 300 + 50, 775), // along its long axis (its own x, turned to +x −z); inside its bounding box but off the turned footprint
        stackTop: S.floorAt(250, -250, 775), stackBetween: S.floorAt(250, -250, 199), stackUnder: S.floorAt(250, -250, 9), open: S.floorAt(0, 0, 775),
    };
    const want = { can: 90, canEdge: 90, canOff: groundLevel, canBelow: groundLevel, ball: 65, ballOff: groundLevel, turned: 120, turnedTip: 120, turnedCorner: groundLevel,
        stackTop: 260, stackBetween: 10, stackUnder: groundLevel, open: groundLevel };
    check('engineFloorAt', Object.keys(want).every(k => got[k] === want[k]), { got, want });
});

// --- The fan: a pure function of epoch milliseconds (D-07) ------------------------------------------------------------
/** The fan's starting numbers: a 9 s turn, four blades 14 u wide in a slab 6 u thick, 115 u under the ceiling. */
const FAN_START = { c: [0, 660, 0], hub: 14, tip: 165, blades: 4, width: 14, thick: 6, periodMs: 9000, phase: 0 };

guard('fanAngleDeterministic', () => {
    const fan = { ...FAN_START, phase: 0.3 }, def = { room: ROOM, solids: [], fan }, S1 = createSolids(def), S2 = createSolids({ room: ROOM, solids: [], fan: { ...fan } });
    const times = [0, 1, 16.67, 2250, 4500, 8999, 9000, 9001, 1791732958123, 1791732958123 + 9000], bad = [];
    for (const t of times) {
        const want = ((t % fan.periodMs) / fan.periodMs) * Math.PI * 2 + fan.phase;
        if (fanAngle(t, fan) !== want || S1.fanAngle(t) !== want || S2.fanAngle(t) !== want) bad.push(t);
    }
    const wraps = fanAngle(9000, fan) === fanAngle(0, fan) && fanAngle(1791732958123 + 9000, fan) === fanAngle(1791732958123, fan) && fanAngle(0, fan) === 0.3
        && Math.abs(fanAngle(2250, fan) - (Math.PI / 2 + 0.3)) < 1e-12;
    const none = createSolids({ room: ROOM, solids: [] });
    check('fanAngleDeterministic', bad.length === 0 && wraps && none.fanAngle(1234) === 0 && none.fanHit(0, 660, 50, 1, 0) === 0, { bad, wraps, at2250: fanAngle(2250, fan) });
});

guard('fanBladeTest', () => {
    // The blade test is exact in the hub-to-tip annulus and the blade slab: on a blade's centre line when the fan's
    // angle puts it there, free a quarter pitch later, free above the slab; the hub and the rod stand still
    const fan = FAN_START, S = createSolids({ room: ROOM, solids: [], fan }), out = blankOut(), rho = (fan.hub + fan.tip) / 2, [cx, cy, cz] = fan.c;
    const pitchMs = fan.periodMs / fan.blades, T0 = 1234, bad = [];
    const on = (t, k = 0) => { const a = fanAngle(t, fan) + k * 2 * Math.PI / fan.blades; return [cx + Math.sin(a) * rho, cy, cz + Math.cos(a) * rho]; }; // +z turned towards +x, as a heading
    for (let k = 0; k < fan.blades; k++) {
        const [x, y, z] = on(T0, k);
        if (fanHit(fan, x, y, z, 1, T0, out) !== HARD || out.id !== 'fan') bad.push(['blade', k]);
        if (fanHit(fan, x, y, z, 1, T0 + pitchMs / 4, out) !== 0) bad.push(['quarter pitch later', k]);
        if (fanHit(fan, x, y, z, 1, T0 + pitchMs, out) !== HARD) bad.push(['a whole pitch later', k]);
        if (fanHit(fan, x, y + fan.thick / 2 + fan.thick, z, 1, T0, out) !== 0) bad.push(['above the slab', k]);
        if (fanHit(fan, x, y - fan.thick / 2 - fan.thick, z, 1, T0, out) !== 0) bad.push(['below the slab', k]);
    }
    const [bx, by, bz] = on(T0), a0 = fanAngle(T0, fan), edge = (fan.width / 2 + 1) / rho; // the blade's half-angle for a probe of radius 1
    const side = da => fanHit(fan, cx + Math.sin(a0 + da) * rho, cy, cz + Math.cos(a0 + da) * rho, 1, T0, out);
    const edges = side(edge * 0.98) === HARD && side(edge * 1.02) === 0 && side(-edge * 0.98) === HARD && side(-edge * 1.02) === 0;
    const pastTip = fanHit(fan, cx + Math.sin(a0) * (fan.tip + 1.5), cy, cz + Math.cos(a0) * (fan.tip + 1.5), 1, T0, out) === 0
        && fanHit(fan, cx + Math.sin(a0) * (fan.tip + 0.5), cy, cz + Math.cos(a0) * (fan.tip + 0.5), 1, T0, out) === HARD;
    const hub = [], rod = [];
    for (const t of [0, 500, T0, 4321, 8999]) {
        hub.push(fanHit(fan, cx + 7, cy, cz, 1, t, out) === HARD && out.id === 'fan.hub');
        rod.push(fanHit(fan, cx + 3, cy + 40, cz, 1, t, out) === HARD && out.id === 'fan.rod');
    }
    // through the engine: the point query, and a dive through the disc — into the blade at its moment, clear a quarter pitch later
    const viaHit = S.hit(bx, by, bz, 1, T0, out) === HARD && out.id === 'fan' && S.hit(bx, by, bz, 1, T0 + pitchMs / 4, out) === 0 && S.fanHit(bx, by, bz, 1, T0) === HARD
        && S.hit(cx + 7, cy, cz, 1, 99, out) === HARD && out.id === 'fan.hub' && S.hit(cx + 3, cy + 40, cz, 1, 99, out) === HARD && out.id === 'fan.rod';
    const dive = S.segment(bx, by + 40, bz, bx, by - 40, bz, 1, T0, out), diveAt = [out.id, out.t, out.ny], through = S.segment(bx, by + 40, bz, bx, by - 40, bz, 1, T0 + pitchMs / 4, out);
    const diveOk = dive === HARD && diveAt[0] === 'fan' && Math.abs(diveAt[1] - (40 - fan.thick / 2 - 1) / 80) < 1e-3 && diveAt[2] === 1 && through === 0;
    const rodSeg = S.segment(cx - 50, cy + 60, cz, cx + 50, cy + 60, cz, 1, T0, out) === HARD && out.id === 'fan.rod' && Math.abs(out.t - (50 - 6 - 1) / 100) < 1e-6;
    check('fanBladeTest', bad.length === 0 && edges && pastTip && hub.every(Boolean) && rod.every(Boolean) && viaHit && diveOk && rodSeg,
        { bad, edges, pastTip, hub, rod, viaHit, dive: [dive, ...diveAt], through, rodSeg });
});

guard('fanPassWindow', () => {
    // The pass is possible by arithmetic (RESEARCH Pattern 5): at radius tip − 20 the free sector between two blades is
    // wider than the angle the fan sweeps while a 24 u bot crosses the 6 u slab at 48 u/s, with 0.2 rad to spare. The
    // room's own fan is held to it once it is authored; until then the starting numbers are.
    const fan = A.fan ?? FAN_START, rho = fan.tip - 20, omega = 2 * Math.PI / (fan.periodMs / 1000);
    const sector = 2 * Math.PI / fan.blades - fan.width / rho, sweep = omega * ((fan.thick + 24) / 48), need = sweep + 0.2;
    // and by the engine: a 24 u body (a point every 2 u of its length, closer than the slab is thick) diving through the
    // disc at that radius at 48 u/s, started at every 25 ms of one blade pitch — the share of starts that never touch a
    // blade is the window the arithmetic promises
    const out = blankOut(), pitchMs = fan.periodMs / fan.blades, x = fan.c[0], z = fan.c[2] + rho;
    let clear = 0, starts = 0;
    for (let t0 = 0; t0 < pitchMs; t0 += 25) {
        let touched = false;
        for (let f = 0; f <= 60 && !touched; f++) { // one frame: 0.8 u down
            const y = fan.c[1] + 20 - f * 0.8, t = t0 + f * 1000 / 60;
            for (let along = -12; along <= 12 && !touched; along += 2) touched = fanHit(fan, x, y + along, z, 0, t, out) !== 0;
        }
        starts++; if (!touched) clear++;
    }
    const share = clear / starts, promised = (sector - sweep) / (2 * Math.PI / fan.blades);
    check('fanPassWindow', sector > need && share > 0 && Math.abs(share - promised) < 0.05,
        { fan: A.fan ? 'bedroom' : 'starting numbers', rho, sector: +sector.toFixed(4), sweep: +sweep.toFixed(4), need: +need.toFixed(4), clearShare: +share.toFixed(3), promised: +promised.toFixed(3) });
});

// --- The room's data: authoring invariants (each a pure function of the data and the engine) ---------------------------
// A sampled range is always inset by more than its probe radius from every face that bounds it: by the engine's rule a
// sample at distance r or less from a face is a contact, so a range that ran up to a face could never be free.
{
    const S = createSolids(A), R = A.room, out = blankOut();
    /** A primitive's bounding box: [[x0, y0, z0], [x1, y1, z1]]. */
    const boundsOf = p => {
        if (p.k === 'box') return [p.min, p.max];
        if (p.k === 'cyl') return [[p.cx - p.r, p.y0, p.cz - p.r], [p.cx + p.r, p.y1, p.cz + p.r]];
        if (p.k === 'sph') return [p.c.map(v => v - p.r), p.c.map(v => v + p.r)];
        const c = Math.abs(Math.cos(p.yaw)), s = Math.abs(Math.sin(p.yaw)), e = [p.half[0] * c + p.half[2] * s, p.half[1], p.half[0] * s + p.half[2] * c];
        return [p.c.map((v, k) => v - e[k]), p.c.map((v, k) => v + e[k])];
    };
    /** Its extents along its own axes: what "thickness" means for each shape. */
    const extentsOf = p => (p.k === 'box' ? [0, 1, 2].map(k => p.max[k] - p.min[k]) : p.k === 'ybox' ? p.half.map(h => 2 * h) : p.k === 'cyl' ? [2 * p.r, p.y1 - p.y0] : [2 * p.r]);
    /** Every value from lo to hi in steps of at most `step`, both ends included. */
    const span = (lo, hi, step) => { const n = Math.max(1, Math.ceil((hi - lo) / step)); return Array.from({ length: n + 1 }, (_, i) => lo + (hi - lo) * i / n); };
    const hardAt = (x, y, z, r) => (S.hit(x, y, z, r, 0, out) === HARD ? out.id : null);

    guard('dataInsideRoom', () => {
        // every primitive inside the room box, the fan too; ids are text, and no two alike
        const outside = A.solids.filter(p => { const [lo, hi] = boundsOf(p); return [0, 1, 2].some(k => lo[k] < R.min[k] || hi[k] > R.max[k]); }).map(p => p.id);
        const ids = A.solids.map(p => p.id), unique = new Set(ids).size === ids.length && ids.every(id => typeof id === 'string' && id.length > 0 && id !== 'room' && !id.startsWith('fan'));
        const kinds = A.solids.every(p => ['box', 'ybox', 'cyl', 'sph'].includes(p.k) && (p.m === HARD || p.m === SOFT));
        const f = A.fan, fanIn = f.c[0] - f.tip >= R.min[0] && f.c[0] + f.tip <= R.max[0] && f.c[2] - f.tip >= R.min[2] && f.c[2] + f.tip <= R.max[2] && f.c[1] - f.thick / 2 > R.min[1] && f.c[1] + f.thick / 2 < R.max[1];
        const shell = A.floor === R.min[1] && A.ceiling === R.max[1] && A.floor === groundLevel && A.bounds.x <= R.max[0] && A.bounds.z <= R.max[2] && -A.bounds.x >= R.min[0] && -A.bounds.z >= R.min[2];
        check('dataInsideRoom', outside.length === 0 && unique && kinds && fanIn && shell, { primitives: ids.length, outside, unique, kinds, fanIn, shell });
    });

    // dataInsideIslandsSafe: every authored room's footprint lies inside the islands' safe band (their bounds less their
    // caution band). So a plane still at room coordinates when the page goes back to the islands — between the MODE and its
    // SPAWN — is never in the islands' caution band nor past their wall. Since plan 08.1-10 updateArena in src/mp/ctf.js
    // asks the hold as well (roomHold, src/world/solidWorld.js): this is the second reason the islands' wall reads no room
    // pose, not the only one. A room wider than the band breaks this check on purpose: read the hold's contract in
    // src/world/solidWorld.js before relaxing it. The control: zoneOf is not 'safe' 1 u past the band on x and on z, and is
    // at the band's corner itself, so the check can fail for a wider room
    guard('dataInsideIslandsSafe', () => {
        const I = ARENAS.islands, bandX = I.bounds.x - I.caution, bandZ = I.bounds.z - I.caution;
        const rows = Object.values(ARENAS).filter(a => a.room), rooms = rows.map(a => a.id), bad = [], margin = [];
        for (const a of rows) {
            const { min, max } = a.room;
            for (const x of [min[0], max[0]]) for (const z of [min[2], max[2]]) {
                const zone = zoneOf(I, x, z);
                if (zone !== 'safe') bad.push([a.id, x, z, zone]);
            }
            margin.push([a.id, bandX - Math.max(Math.abs(min[0]), Math.abs(max[0])), bandZ - Math.max(Math.abs(min[2]), Math.abs(max[2]))]);
        }
        const control = zoneOf(I, bandX + 1, 0) !== 'safe' && zoneOf(I, 0, bandZ + 1) !== 'safe' && zoneOf(I, bandX, bandZ) === 'safe';
        check('dataInsideIslandsSafe', rows.length >= 1 && rooms.includes('bedroom') && bad.length === 0 && control, { rooms, bad, margin, control });
    });

    guard('dataMinThickness', () => {
        // nothing thinner than 8 u in any extent — hard pieces because of the tunnelling bound, soft ones alike
        const thin = A.solids.filter(p => extentsOf(p).some(e => !(e >= MIN_HARD_THICKNESS))).map(p => [p.id, extentsOf(p)]);
        const thinnest = A.solids.reduce((m, p) => Math.min(m, ...extentsOf(p)), Infinity);
        check('dataMinThickness', thin.length === 0 && A.fan.hub * 2 >= MIN_HARD_THICKNESS, { thin, thinnest, hard: A.solids.filter(p => p.m === HARD).length, soft: A.solids.filter(p => p.m === SOFT).length });
    });

    guard('dataFlagSites', () => {
        // each pole stands on the surface the engine reports under it; the part of its pickup cylinder a plane can be in
        // is clear of anything hard; the sites are level with each other across the middle and 25-30 s of flight apart
        const sites = A.flags.map((f, team) => {
            const surface = S.floorAt(f.x, f.z, A.ceiling), blocked = [];
            for (const y of span(f.y + 6, f.y + 116 + A.pickup.above, 10)) for (const dx of span(-A.pickup.r, A.pickup.r, 10)) for (const dz of span(-A.pickup.r, A.pickup.r, 10)) {
                if (Math.hypot(dx, dz) > A.pickup.r) continue;
                const id = hardAt(f.x + dx, y, f.z + dz, 1);
                if (id && blocked.length < 5) blocked.push([id, f.x + dx, y, f.z + dz]);
            }
            return { team, y: f.y, surface, blocked };
        });
        const [red, blue] = A.flags, seconds = Math.hypot(blue.x - red.x, blue.z - red.z) / 48;
        check('dataFlagSites', sites.every(s => s.surface === s.y && s.blocked.length === 0) && Math.abs(red.z) === Math.abs(blue.z) && red.x === blue.x && seconds >= 25 && seconds <= 30
            && red.z < 0 && blue.z > 0, { sites, seconds: +seconds.toFixed(2) });
    });

    guard('dataStartsClear', () => {
        // the five starts and 200 respawn draws of each team: inside the room and clear of everything, soft too, for a
        // bot's whole wing reach (RIVAL.wingHalfSpan + RIVAL.wingRadius = 19). The probe and the rule are the fixed side
        const REACH = 19, rng = mulberry32(5), bad = [], range = [0, 1].map(() => ({ x: [Infinity, -Infinity], y: [Infinity, -Infinity], z: [Infinity, -Infinity] }));
        for (const team of [0, 1]) {
            const points = [0, 1, 2, 3, 4].map(k => arenaSpawn(A, team, k).p), centre = arenaSpawn(A, team, 2).p;
            for (let i = 0; i < 200; i++) points.push(arenaRespawn(A, team, rng).p);
            for (let i = 0; i < 16; i++) for (const dy of [0, A.respawn.dy]) { // and the disk's own rim, low and high: the farthest a draw can land
                const a = i * Math.PI / 8;
                points.push([centre[0] + Math.cos(a) * A.respawn.radius, A.starts.y + dy, centre[2] + Math.sin(a) * A.respawn.radius]);
            }
            for (const [x, y, z] of points) {
                const inside = x > R.min[0] && x < R.max[0] && y > R.min[1] && y < R.max[1] && z > R.min[2] && z < R.max[2] && zoneOf(A, x, z) === 'safe';
                const k = S.hit(x, y, z, REACH, 0, out);
                if ((!inside || k !== 0) && bad.length < 5) bad.push({ team, at: [x, y, z], inside, kind: k, id: out.id });
                for (const [key, v] of [['x', x], ['y', y], ['z', z]]) { range[team][key][0] = Math.min(range[team][key][0], v); range[team][key][1] = Math.max(range[team][key][1], v); }
            }
        }
        check('dataStartsClear', bad.length === 0 && REACH === RIVAL.wingHalfSpan + RIVAL.wingRadius, { reach: REACH, starts: A.starts, respawn: A.respawn, pointsPerTeam: 5 + 200 + 32, bad, range });
    });

    guard('dataFanGap', () => {
        // a flyable gap above the blade plane (D-23), and room for a bot (44 u) between the blades' tips and every wall
        const f = A.fan, above = A.ceiling - f.c[1], reach = f.tip + 44;
        const inside = f.c[0] - reach >= R.min[0] && f.c[0] + reach <= R.max[0] && f.c[2] - reach >= R.min[2] && f.c[2] + reach <= R.max[2];
        check('dataFanGap', above >= 100 && inside, { above, reach, inside });
    });

    guard('dataUnderGaps', () => {
        // every real gap is flyable (D-05): the air under the bed frame, across its whole width, the space under the desk
        // between the west end panel and the PC, and the opening under that panel between its two feet (the tunnel's west
        // end, plan 03) hold nothing hard. Each range stops 2 u short of the faces that bound it — the floor, the frame's,
        // the slab's or the panel's underside, the panel, the feet, the PC, the walls
        const frame = A.solids.find(p => p.id === 'bed.frame'), deskTop = A.solids.find(p => p.id === 'desk.top'), panel = A.solids.find(p => p.id === 'desk.leftPanel'), pc = A.solids.find(p => p.id === 'pc');
        const feet = ['desk.foot.sw', 'desk.foot.nw'].map(id => A.solids.find(p => p.id === id));
        const bedHits = [], deskHits = [], slotHits = [];
        let samples = 0;
        for (const x of span(-410, 246, 4)) for (const y of span(groundLevel + 2, 30, 4)) { samples++; const id = hardAt(x, y, -594, 1); if (id && bedHits.length < 5) bedHits.push([id, x, y]); }
        for (const x of span(-213, 98, 8)) for (const z of span(596, 823, 8)) for (const y of span(groundLevel + 2, 229, 8)) { samples++; const id = hardAt(x, y, z, 1); if (id && deskHits.length < 5) deskHits.push([id, x, y, z]); }
        for (const x of span(panel.min[0] - 20, panel.max[0] + 20, 4)) for (const z of span(feet[0].max[2] + 2, feet[1].min[2] - 2, 4)) for (const y of span(groundLevel + 2, panel.min[1] - 2, 4)) {
            samples++; const id = hardAt(x, y, z, 1); if (id && slotHits.length < 5) slotHits.push([id, x, y, z]);
        }
        const faces = frame.min[1] === 32 && frame.min[0] <= -410 && frame.max[0] >= 246 && deskTop.min[1] === 231 && panel.max[0] === -215 && pc.min[0] === 100 && R.max[2] === 825 && R.min[1] === groundLevel;
        const slot = { wide: feet[1].min[2] - feet[0].max[2], high: panel.min[1] - groundLevel };
        const tunnel = panel.max[1] === deskTop.min[1] && feet.every(f => f.min[1] === groundLevel && f.max[1] === panel.min[1] && f.min[0] === panel.min[0] && f.max[0] === panel.max[0]) && slot.wide >= 60 && slot.high >= 40;
        check('dataUnderGaps', bedHits.length === 0 && deskHits.length === 0 && slotHits.length === 0 && faces && tunnel,
            { samples, bedHits, deskHits, slotHits, faces, tunnel, underBed: frame.min[1] - groundLevel, underDesk: deskTop.min[1] - groundLevel, underPanel: slot });
    });

    // --- The bots' routes (plan 03; D-10, D-13, D-23, D-03): every marked point is where a bot can be -----------------
    // The height a bot aims at a pole comes from the flag engine itself. The fan turns: every query here is made at tMs 0,
    // where a blade may happen to stand on a blade route's gate node, so that node and the two legs through the blade
    // plane are left out of reachability and nodeClearance and are held by fanGateGeometry instead.
    const BOT_REACH = 19, BOT_HALF_GAP = 22, LATTICE = 12, PASSAGE_R = 12;
    const paths = A.routes.paths, passages = A.passages, poles = createFlags({ arena: A, heightAt: bedroomWorld().heightAt }).flags.map(f => f.pole);
    const aimY = team => Math.min(A.starts.y, poles[team].top + A.pickup.above - 10);
    const aimPoint = team => [poles[team].x, aimY(team), poles[team].z];
    const xyz = n => (Array.isArray(n) ? n : [n.x, n.y, n.z]);
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const inBox = (b, p, pad = 0) => [0, 1, 2].every(k => p[k] >= b.min[k] - pad && p[k] <= b.max[k] + pad);
    const inRoom = p => [0, 1, 2].every(k => p[k] > R.min[k] && p[k] < R.max[k]) && zoneOf(A, p[0], p[2]) === 'safe';
    /** The legs of a path that cross the fan's blade plane: the one into its gate node and the one out of it (node indices of each leg's end). */
    const gateLegs = path => new Set(path.nodes.flatMap((n, i) => (n.gate ? [i, i + 1] : [])));

    /**
     * A flood fill from `start` over a lattice of `step` units through `solids`: a cell is free when a probe of radius
     * probeR touches nothing there at tMs 0; cells join through their six faces. → { has(point): is the lattice cell
     * nearest the point filled?, cells, ms }. The lattice passes through (0, −9, 0): the middle of the gap under the bed.
     */
    function floodFrom(solids, start, probeR, step = LATTICE) {
        const t0 = performance.now(), o = [0, -9, 0];
        const lo = [0, 1, 2].map(k => Math.ceil((R.min[k] - o[k]) / step)), n = [0, 1, 2].map(k => Math.floor((R.max[k] - o[k]) / step) - lo[k] + 1);
        const cell = p => [0, 1, 2].map(k => Math.round((p[k] - o[k]) / step) - lo[k]);
        const index = c => (c.every((v, k) => v >= 0 && v < n[k]) ? (c[0] * n[1] + c[1]) * n[2] + c[2] : -1);
        const seen = new Uint8Array(n[0] * n[1] * n[2]), queue = new Int32Array(seen.length); // 1: filled, 2: blocked
        const free = (i, j, k) => solids.hit(o[0] + (i + lo[0]) * step, o[1] + (j + lo[1]) * step, o[2] + (k + lo[2]) * step, probeR, 0) === 0;
        let head = 0, tail = 0, cells = 0;
        const first = cell(start), at = index(first);
        if (at >= 0 && free(...first)) { seen[at] = 1; queue[tail++] = at; }
        while (head < tail) {
            const q = queue[head++], k = q % n[2], j = ((q - k) / n[2]) % n[1], i = ((q - k) / n[2] - j) / n[1];
            cells++;
            for (const [di, dj, dk] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
                const c = [i + di, j + dj, k + dk], w = index(c);
                if (w < 0 || seen[w]) continue;
                if (free(...c)) { seen[w] = 1; queue[tail++] = w; } else seen[w] = 2;
            }
        }
        return { has: p => { const w = index(cell(p)); return w >= 0 && seen[w] === 1; }, cells, ms: Math.round(performance.now() - t0) };
    }

    /** The bot-sized fill from a team's start (floodFrom at BOT_HALF_GAP), made once: reachability and landingApproachReach both read it. */
    const startFills = [null, null], startFill = team => (startFills[team] ??= floodFrom(S, arenaSpawn(A, team, 2).p, BOT_HALF_GAP));

    guard('reachability', () => {
        // a bot-sized probe (22 u: half the bot's minimum gap width) gets from each team's start to every node of its
        // routes, both exits of every routed passage, its loops and both flags' aim points — and under the bed and under
        // the desk (D-05)
        const missing = [], fills = [];
        for (const team of [0, 1]) {
            const fill = startFill(team);
            fills.push({ team, cells: fill.cells, ms: fill.ms });
            const want = [];
            for (const path of paths.filter(p => p.team === team)) { path.nodes.forEach((n, i) => { if (!n.gate) want.push([`${path.id}[${i}]`, xyz(n)]); }); }
            for (const g of passages.filter(g => g.routed)) g.exits.forEach((e, i) => want.push([`${g.id}.exit${i}`, e]));
            A.routes.hunt.nodes.forEach((n, i) => want.push([`hunt[${i}]`, xyz(n)]));
            A.routes.defend.nodes[team].forEach((n, i) => want.push([`defend${team}[${i}]`, xyz(n)]));
            for (const t of [0, 1]) want.push([`aim${t}`, aimPoint(t)]);
            want.push([`start${1 - team}`, arenaSpawn(A, 1 - team, 2).p]);
            for (const [name, p] of want) if (!fill.has(p)) missing.push([team, name, p]);
            for (const [id, p] of [['underBed', [30, -9, -594]], ['underDesk', [-60, -9, 708]], ['underDesk.westOpening', [-222, -9, 708]]]) {
                if (!inBox(passages.find(g => g.id === id.split('.')[0]).box, p) || !fill.has(p)) missing.push([team, `inside ${id}`, p]);
            }
        }
        check('reachability', missing.length === 0 && fills.every(f => f.cells > 100000) && fills[0].cells === fills[1].cells, { probe: BOT_HALF_GAP, lattice: LATTICE, fills, missing: missing.slice(0, 8) });
    });

    guard('passageClearance', () => {
        // every routed passage clears the bot, not just the human (Pitfall 12): at every slice along its long axis there is
        // a window of free air at least 60 wide and 40 high (radius 1, a 6 u grid) between the faces that bound the box —
        // its samples stop 2 u short of them, as a sample within the probe radius of a face is a contact — and every node
        // tagged with a passage lies in that passage's box or within 60 u of one of its exits
        const STEP = 6, WIDE = 60, HIGH = 40, report = [], bad = [];
        for (const g of passages.filter(g => g.routed)) {
            const { min, max } = g.box, axis = max[0] - min[0] >= max[2] - min[2] ? 0 : 2, cross = 2 - axis;
            const along = span(min[axis] + 2, max[axis] - 2, STEP), across = span(min[cross] + 2, max[cross] - 2, STEP), up = span(min[1] + 2, max[1] - 2, STEP);
            const needW = Math.ceil(WIDE / (across[1] - across[0])) + 1, needH = Math.ceil(HIGH / (up[1] - up[0])) + 1;
            let worst = null;
            for (const a of along) {
                const run = new Array(across.length).fill(0); // free samples in a row below and at this height, per column
                let ok = false, best = 0;
                for (const y of up) {
                    let streak = 0;
                    for (let c = 0; c < across.length; c++) {
                        const p = [0, y, 0]; p[axis] = a; p[cross] = across[c];
                        run[c] = S.hit(p[0], p[1], p[2], 1, 0, out) === 0 ? run[c] + 1 : 0;
                        streak = run[c] >= needH ? streak + 1 : 0;
                        best = Math.max(best, streak);
                        if (streak >= needW) ok = true;
                    }
                }
                if (!ok && bad.length < 5) bad.push([g.id, 'slice', a, best]);
                if (worst === null || best < worst) worst = best;
            }
            report.push({ id: g.id, axis: 'xyz'[axis], slices: along.length, narrowestFreeWindow: Math.round((worst - 1) * (across[1] - across[0])) });
        }
        const tagged = paths.flatMap(path => path.nodes.filter(n => n.passage).map(n => [path.id, n]));
        for (const [id, n] of tagged) {
            const g = passages.find(q => q.id === n.passage);
            if (!g || !g.routed || !(inBox(g.box, xyz(n)) || g.exits.some(e => dist(e, xyz(n)) <= 60))) bad.push([id, 'node', xyz(n)]);
        }
        const exits = passages.every(g => g.exits.length === 2 && g.exits.every(e => { const d = [0, 1, 2].map(k => Math.max(g.box.min[k] - e[k], 0, e[k] - g.box.max[k])); return Math.hypot(...d) <= 60; }));
        check('passageClearance', bad.length === 0 && exits && tagged.length >= 4 && report.length >= 2, { report, taggedNodes: tagged.length, exitsNearBox: exits, bad });
    });

    guard('routeCounts', () => {
        // the two bases are matched (D-03): three attack routes each — the open one, one through the fan, one through a
        // passage — and one way home; some gaps carry no route at all (D-10); every attack ends in the enemy's cylinder
        const of = (team, role) => paths.filter(p => p.team === team && p.role === role);
        const counts = [0, 1].map(team => ({ attack: of(team, 'attack').length, carry: of(team, 'carry').length, gated: of(team, 'attack').filter(p => p.nodes.some(n => n.gate?.fan)).length,
            passage: of(team, 'attack').filter(p => p.nodes.some(n => n.passage)).length, gates: of(team, 'attack').reduce((t, p) => t + p.nodes.filter(n => n.gate).length, 0) }));
        const ends = paths.map(p => { const last = xyz(p.nodes[p.nodes.length - 1]), team = p.role === 'attack' ? 1 - p.team : p.team; return [p.id, insideCylinder(A, poles[team], last), +dist(last, aimPoint(team)).toFixed(1)]; });
        const order = [0, 1].every(team => { const a = of(team, 'attack'); return !a[0].nodes.some(n => n.gate || n.passage) && a[1].nodes.some(n => n.gate) && a[2].nodes.some(n => n.passage); });
        const oneWay = passages.filter(g => g.routed).every(g => new Set(paths.filter(p => p.nodes.some(n => n.passage === g.id)).map(p => p.team)).size === 1); // one team a passage: no head-on meeting inside
        const ids = new Set(paths.map(p => p.id)).size === paths.length && new Set(passages.map(g => g.id)).size === passages.length;
        check('routeCounts', counts[0].attack === 3 && counts[1].attack === 3 && counts.every(c => c.carry === 1 && c.gated === 1 && c.gates === 1 && c.passage === 1) && order && oneWay && ids
            && passages.some(g => !g.routed) && passages.filter(g => g.routed).length === 2 && ends.every(e => e[1]) && aimY(0) === 261 && aimY(1) === 393,
        { counts, order, oneWay, humanOnly: passages.filter(g => !g.routed).map(g => g.id), ends, poleBases: poles.map(p => p.base), aim: [aimY(0), aimY(1)] });
    });

    guard('nodeClearance', () => {
        // every marked point is in open air for a bot's wing reach and inside the room; route nodes are 80 to 400 u apart;
        // an open leg is free for the wing reach all the way, a passage leg for the bot's contact shape (12 + 3) with room
        const bad = [], legs = { open: 0, passage: 0, gate: 0 };
        const point = (name, p, r = BOT_REACH) => { const k = S.hit(p[0], p[1], p[2], r, 0, out); if (k !== 0 || !inRoom(p)) bad.push([name, p, k, out.id]); };
        const leg = (name, a, b, r) => { const k = S.segment(a[0], a[1], a[2], b[0], b[1], b[2], r, 0, out); if (k !== 0) bad.push([name, a, b, k, out.id, +out.t.toFixed(3)]); };
        for (const path of paths) {
            const skip = gateLegs(path);
            path.nodes.forEach((n, i) => {
                const p = xyz(n);
                if (!n.gate) point(`${path.id}[${i}]`, p);
                if (n.gate) point(`${path.id}.hold`, [n.gate.hold.x, n.gate.hold.y, n.gate.hold.z]);
                if (i === 0) return;
                const q = xyz(path.nodes[i - 1]), d = dist(p, q);
                if (d < 80 || d > 400) bad.push([`${path.id}[${i - 1}→${i}]`, 'spacing', +d.toFixed(1)]);
                if (skip.has(i)) { legs.gate++; return; }
                const tight = !!(n.passage || path.nodes[i - 1].passage);
                legs[tight ? 'passage' : 'open']++;
                leg(`${path.id}[${i - 1}→${i}]`, q, p, tight ? PASSAGE_R : BOT_REACH);
            });
        }
        const loop = (name, nodes) => nodes.forEach((n, i) => { point(`${name}[${i}]`, xyz(n)); leg(`${name}[${i}→]`, xyz(n), xyz(nodes[(i + 1) % nodes.length]), BOT_REACH); });
        loop('hunt', A.routes.hunt.nodes);
        A.routes.defend.nodes.forEach((ring, team) => loop(`defend${team}`, ring));
        for (const g of passages) g.exits.forEach((e, i) => point(`${g.id}.exit${i}`, e));
        const first = paths.filter(p => p.role === 'attack').map(p => [p.id, +dist(xyz(p.nodes[0]), arenaSpawn(A, p.team, 2).p).toFixed(1)]);
        const huntGaps = A.routes.hunt.nodes.map((n, i, all) => dist(xyz(n), xyz(all[(i + 1) % all.length]))), ringR = A.routes.defend.nodes.flatMap((ring, team) => ring.map(n => Math.hypot(n.x - A.flags[team].x, n.z - A.flags[team].z)));
        const loops = A.routes.hunt.nodes.length >= 4 && A.routes.hunt.nodes.length <= 6 && huntGaps.every(d => d >= 300) && A.routes.defend.nodes.every(ring => ring.length === 4)
            && ringR.every(r => Math.abs(r - A.routes.defend.radius) <= 1);
        check('nodeClearance', bad.length === 0 && first.every(f => f[1] <= 300) && loops && legs.passage >= 6 && legs.gate === 4, { reach: BOT_REACH, passageR: PASSAGE_R, legs, firstNodeFromStart: first, loops, bad: bad.slice(0, 8) });
    });

    guard('fanGateGeometry', () => {
        // a blade route's gate lies in the blade plane, between the hub and the tips with 30 u to spare; its hold circle is
        // beside the disc at a blade-free height; the nodes before and after it are on opposite sides of the plane; and with
        // the blades out of the question (an engine built from the data without the fan) the gate — every point of its
        // arc, less than half a blade pitch either side of the node — and both legs through the plane are free for a
        // bot's wing reach, each crossing steep enough to be read
        const fan = A.fan, still = createSolids({ room: A.room, solids: A.solids }), gates = [], bad = [];
        for (const path of paths) path.nodes.forEach((n, i) => {
            if (!n.gate) return;
            const p = xyz(n), before = xyz(path.nodes[i - 1]), after = xyz(path.nodes[i + 1]), h = n.gate.hold, rho = Math.hypot(p[0] - fan.c[0], p[2] - fan.c[2]), holdRho = Math.hypot(h.x - fan.c[0], h.z - fan.c[2]);
            const sides = [before[1] - fan.c[1], after[1] - fan.c[1]];
            // the gate's arc: every point a bot may cross at — the node turned round the hub by up to gate.arc — with its own two legs
            const bearing = Math.atan2(p[0] - fan.c[0], p[2] - fan.c[2]), arc = n.gate.arc ?? 0, turns = arc > 0 ? span(-arc, arc, 0.05) : [0];
            const crossings = turns.map(t => [fan.c[0] + Math.sin(bearing + t) * rho, p[1], fan.c[2] + Math.cos(bearing + t) * rho]);
            const free = crossings.every(c => still.hit(c[0], c[1], c[2], BOT_REACH, 0, out) === 0
                && still.segment(before[0], before[1], before[2], c[0], c[1], c[2], BOT_REACH, 0, out) === 0 && still.segment(c[0], c[1], c[2], after[0], after[1], after[2], BOT_REACH, 0, out) === 0);
            // … each climbed (or dived) through steeply enough for the pass to be read (roles.mjs FAN_COMMIT_CLIMB), and each as far from the hub as the node
            const climbs = crossings.map(c => Math.abs(c[1] - before[1]) / dist(before, c)), spans = crossings.map(c => Math.hypot(c[0] - fan.c[0], c[2] - fan.c[2]));
            const ok = n.gate.fan === true && Math.abs(p[1] - fan.c[1]) <= fan.thick / 2 && rho >= fan.hub + 30 && rho <= fan.tip - 30
                && holdRho - h.r > fan.tip + 44 && Math.abs(h.y - fan.c[1]) > fan.thick / 2 + h.r && h.r > 0
                && sides[0] * sides[1] < 0 && Math.min(Math.abs(sides[0]), Math.abs(sides[1])) >= 60
                && arc >= 0 && arc < Math.PI / fan.blades && free && Math.min(...climbs) >= 0.3 && spans.every(v => Math.abs(v - rho) < 1e-6);
            gates.push({ path: path.id, rho: +rho.toFixed(1), holdRho: +holdRho.toFixed(1), sides, arc, crossings: crossings.length, shallowestClimb: +Math.min(...climbs).toFixed(2), ok });
            if (!ok) bad.push(path.id);
        });
        check('fanGateGeometry', gates.length === 2 && bad.length === 0, { gates, band: [fan.hub + 30, fan.tip - 30], holdBeyond: fan.tip + 44 });
    });

    // --- Where a flag may settle (plan 04; D-12): the landing spots and the marked ways down to them ---------------------
    const landings = A.landings ?? [];
    /** The level distance from (x, z) to a primitive's footprint (0 over it). */
    const footGap = (p, x, z) => {
        const gap = (v, lo, hi) => Math.max(lo - v, 0, v - hi);
        if (p.k === 'box') return Math.hypot(gap(x, p.min[0], p.max[0]), gap(z, p.min[2], p.max[2]));
        if (p.k === 'ybox') { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), dx = x - p.c[0], dz = z - p.c[2]; return Math.hypot(gap(dx * c - dz * s, -p.half[0], p.half[0]), gap(dx * s + dz * c, -p.half[2], p.half[2])); }
        return Math.max(0, Math.hypot(x - (p.k === 'cyl' ? p.cx : p.c[0]), z - (p.k === 'cyl' ? p.cz : p.c[2])) - p.r);
    };

    guard('landingDrops', () => {
        // every landing spot is one flat surface, open to the ceiling: over its whole disk (a 10 u grid) the highest
        // surface under the ceiling is the spot's own height, and the column a flag falls down — from spot.y + 2 up to 400
        // over it, or 2 under the ceiling: both ends inset by more than the probe radius from the faces that bound them,
        // as a sample within r of a face is a contact — holds nothing hard at radius 1. The disks lie inside the room and
        // do not overlap (spotAt names one spot for a point); a floor spot's centre is 100 u from every toy and its edge 40
        const toys = A.solids.filter(p => p.id.startsWith('toy.')), bad = [], report = [];
        for (const s of landings) {
            let samples = 0;
            for (const dx of span(-s.r, s.r, 10)) for (const dz of span(-s.r, s.r, 10)) {
                if (Math.hypot(dx, dz) > s.r) continue;
                samples++;
                const x = s.x + dx, z = s.z + dz, surface = S.floorAt(x, z, A.ceiling);
                if (surface !== s.y) { if (bad.length < 6) bad.push([s.id, 'surface', x, z, surface]); continue; }
                if (S.segment(x, s.y + 2, z, x, Math.min(A.ceiling - 2, s.y + 400), z, 1, 0, out) === HARD && bad.length < 6) bad.push([s.id, 'column', x, z, out.id]);
            }
            const inside = Math.abs(s.x) + s.r < R.max[0] && Math.abs(s.z) + s.r < R.max[2] && zoneOf(A, Math.abs(s.x) + s.r, Math.abs(s.z) + s.r) === 'safe' && s.y >= groundLevel && s.r >= 40;
            const toy = Math.min(...toys.map(p => footGap(p, s.x, s.z)));
            if (!inside || (s.y === groundLevel && (toy < 100 || toy - s.r < 40))) bad.push([s.id, 'place', inside, +toy.toFixed(1)]);
            report.push({ id: s.id, y: s.y, r: s.r, samples, toyFromCentre: Math.round(toy) });
        }
        const gaps = landings.flatMap((a, i) => landings.slice(i + 1).map(b => Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r));
        const surfaces = new Set(landings.map(s => s.y)), floors = landings.filter(s => s.y === groundLevel).length;
        check('landingDrops', landings.length >= 6 && bad.length === 0 && new Set(landings.map(s => s.id)).size === landings.length && gaps.every(g => g > 0)
            && floors >= 4 && floors <= 6 && [115, 247, 190, groundLevel].every(y => surfaces.has(y)) && report.every(e => e.samples >= 60),
        { spots: landings.length, floors, narrowestGapBetweenDisks: gaps.length ? +Math.min(...gaps).toFixed(1) : null, report, bad });
    });

    guard('landingApproachReach', () => {
        // bots can reach a landed flag by a marked way (D-12): a bot-sized flood fill from both starts reaches the point
        // 30 u over every spot's centre and every node of its approach chain. A chain is two or three nodes in open air
        // for a bot's wing reach, 80 to 400 u apart, each lower than the one before (the layer flies it down to the flag's
        // height); its legs are free for that reach, and so is the last stretch, from the last node — over the surface
        // and within 150 u of the centre — to the point over the centre
        const bad = [], report = [];
        for (const s of landings) {
            const nodes = s.approach ?? [], over = [s.x, s.y + 30, s.z], last = nodes[nodes.length - 1];
            if (nodes.length < 2 || nodes.length > 3) { bad.push([s.id, 'nodes', nodes.length]); continue; }
            for (const team of [0, 1]) for (const [name, p] of [['centre', over], ...nodes.map((n, i) => [`node${i}`, n])]) if (!startFill(team).has(p)) bad.push([s.id, 'unreached', team, name]);
            nodes.forEach((n, i) => {
                const k = S.hit(n[0], n[1], n[2], BOT_REACH, 0, out);
                if (k !== 0 || !inRoom(n)) bad.push([s.id, `node${i}`, k, out.id]);
                if (i === 0) return;
                const d = dist(n, nodes[i - 1]);
                if (d < 80 || d > 400) bad.push([s.id, `spacing${i}`, +d.toFixed(1)]);
                if (!(n[1] < nodes[i - 1][1])) bad.push([s.id, `rises${i}`]);
                if (S.segment(...nodes[i - 1], ...n, BOT_REACH, 0, out) !== 0) bad.push([s.id, `leg${i}`, out.id]);
            });
            const level = Math.hypot(last[0] - s.x, last[2] - s.z);
            if (!(level <= 150 && last[1] > s.y)) bad.push([s.id, 'last', +level.toFixed(1), last[1] - s.y]);
            if (S.segment(...last, ...over, BOT_REACH, 0, out) !== 0) bad.push([s.id, 'final', out.id]);
            report.push({ id: s.id, nodes: nodes.length, from: nodes[0][1], lastLevel: Math.round(level), lastOver: last[1] - s.y });
        }
        check('landingApproachReach', landings.length >= 6 && bad.length === 0 && report.length === landings.length, { probe: BOT_HALF_GAP, reach: BOT_REACH, report, bad: bad.slice(0, 8) });
    });
}

// --- The player's plane in the room (Phase 8.1): the human contact shape, its guard, and the fan as it is drawn --------
// src/sim/planeContact.js contactAt over the room's own engine. The shape is level in every check: a quaternion turned
// by `yaw` about the vertical, so at yaw 0 the wingtips lie along x and at a quarter turn along z.
{
    const S = createSolids(A), R = A.room, out = blankOut();
    const yawQ = yaw => [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
    const at = (x, y, z, yaw = 0) => contactAt(S, x, y, z, ...yawQ(yaw), 0, out);
    /** The primitive of material m whose top is the surface y at (x, z): what a pole there stands on. */
    const surfaceUnder = (x, y, z, m) => A.solids.find(p => p.k === 'box' && p.m === m && p.max[1] === y && x >= p.min[0] && x <= p.max[0] && z >= p.min[2] && z <= p.max[2]);

    guard('humanShapeHard', () => {
        // 2 u over the Blue flag's surface the centre sphere (r 3) is in the desk's slab: hard, and named. 2 u over the
        // Red flag's it is in the mattress: soft (D-06) — the hard frame is 55 u under the bedding
        const [red, blue] = A.flags, slab = surfaceUnder(blue.x, blue.y, blue.z, HARD), bedding = surfaceUnder(red.x, red.y, red.z, SOFT);
        const onDesk = at(blue.x, blue.y + 2, blue.z), deskId = out.id, deskDepth = out.depth;
        const onBed = at(red.x, red.y + 2, red.z), bedId = out.id;
        const clear = at(blue.x, blue.y + 2 + HUMAN.r, blue.z); // 5 u over the slab: nothing of the shape reaches it
        check('humanShapeHard', !!slab && !!bedding && onDesk === HARD && deskId === slab.id && Math.abs(deskDepth - 1) < 1e-9 && onBed === SOFT && bedId === bedding.id && clear === 0
            && HUMAN.r === 3 && HUMAN.wingOut === 6 && HUMAN.wingR === 2, { shape: HUMAN, desk: [onDesk, deskId], bed: [onBed, bedId], clear });
    });

    guard('humanShapeGaps', () => {
        // D-05: the gaps the bots are routed through are flyable by the human shape (16 u across; a bot's is 30). For each
        // routed passage, level at yaw 0 and at a quarter turn, the shape is free at every sample — every 10 u, both ends
        // included — of (a) the passage box's two centre lines at the height its route flies (the far exit's), each from
        // 12 u inside one face to 12 u inside the opposite one: four of those faces are solid and the wing reaches 8 u;
        // (b) the straight line from one exit to the other; (c) the route nodes marked with the passage and the straight
        // legs between them. And the wall: the wingtip's reach is the limit, 8 u from the shell.
        const INSET = 12, STEP = 10, blocked = [], counts = {};
        /** The points from a to b, about STEP apart, both ends included. */
        const line = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / STEP)); return Array.from({ length: n + 1 }, (_, i) => a.map((v, k) => v + (b[k] - v) * i / n)); };
        const sweep = (id, name, points) => {
            for (const [x, y, z] of points) for (const yaw of [0, Math.PI / 2]) if (at(x, y, z, yaw) !== 0 && blocked.length < 8) blocked.push([id, name, +x.toFixed(1), +y.toFixed(1), +z.toFixed(1), yaw ? 'quarter turn' : 'yaw 0', out.id]);
            return points.length;
        };
        const routed = A.passages.filter(p => p.routed);
        for (const p of routed) {
            const { min, max } = p.box, y = p.exits[1][1], midX = (min[0] + max[0]) / 2, midZ = (min[2] + max[2]) / 2;
            const nodes = A.routes.paths.flatMap(path => path.nodes.filter(n => n.passage === p.id).map(n => [n.x, n.y, n.z]));
            counts[p.id] = {
                alongX: sweep(p.id, 'alongX', line([min[0] + INSET, y, midZ], [max[0] - INSET, y, midZ])),
                alongZ: sweep(p.id, 'alongZ', line([midX, y, min[2] + INSET], [midX, y, max[2] - INSET])),
                exits: sweep(p.id, 'exits', line(p.exits[0], p.exits[1])),
                nodes: nodes.length,
                legs: nodes.slice(1).reduce((sum, n, i) => sum + sweep(p.id, `leg${i}`, line(nodes[i], n)), 0),
            };
        }
        const marked = routed.every(p => counts[p.id].nodes >= 2);
        const wallY = A.starts.y, tight = at(R.min[0] + 6.5, wallY, 0), tightId = out.id, roomy = at(R.min[0] + 9, wallY, 0);
        const limit = at(R.min[0] + HUMAN.wingOut + HUMAN.wingR, wallY, 0) === HARD && at(R.min[0] + HUMAN.wingOut + HUMAN.wingR + 0.01, wallY, 0) === 0; // touching at exactly 8 u, free a hair beyond
        check('humanShapeGaps', routed.length === 2 && blocked.length === 0 && marked && tight === HARD && tightId === 'room' && roomy === 0 && limit,
            { passages: routed.map(p => p.id), counts, blocked, wall: { at6_5: [tight, tightId], at9: roomy, limit } });
    });

    guard('contactNaNGuard', () => {
        // T-08.1-01 / review WR-05: a pose that is not a number is a hard contact named 'nan' — it never reaches the
        // engine, whose own point query throws on such a coordinate (asserted: the guard is what keeps the frame loop alive)
        const pose = [0, 450, 0, 0, 0, 0, 1, 0], bad = [];
        let threw = null;
        for (const value of [NaN, Infinity, -Infinity]) for (let i = 0; i < pose.length; i++) {
            const args = pose.slice(); args[i] = value;
            try { if (contactAt(S, ...args, out) !== HARD || out.id !== 'nan' || out.kind !== HARD) bad.push([i, String(value), out.id]); } catch (e) { threw = String(e && e.message || e); bad.push([i, String(value), 'threw']); }
        }
        const position = contactAt(S, NaN, 450, 0, 0, 0, 0, 1, 0, out) === HARD && out.id === 'nan', quaternion = contactAt(S, 0, 450, 0, NaN, 0, 0, 1, 0, out) === HARD && out.id === 'nan';
        const fine = contactAt(S, ...pose, out) === 0 && out.id === null; // the same pose with every number finite: open air
        let engineThrows = false;
        try { S.hit(NaN, 450, 0, HUMAN.r, 0, out); } catch (e) { engineThrows = e instanceof TypeError; }
        check('contactNaNGuard', bad.length === 0 && threw === null && position && quaternion && fine && engineThrows, { bad, threw, position, quaternion, fine, engineThrows });
    });

    guard('fanMeshConvention', () => {
        // The greybox lays a blade along +z and turns the fan with blades.rotation.y = fanAngle(t, fan) (three's rotation
        // about the vertical). The engine's blade test must find a blade exactly there: on the drawn blade's centre line a
        // probe is on a blade, and midway between two blades it is free — at every moment tried
        const fan = A.fan, [cx, cy, cz] = fan.c, rho = fan.hub + 60, up = new Vector3(0, 1, 0), d = new Vector3(), bad = [];
        for (const t of [0, 700, 1125, 2250, 4500, 8999]) {
            const a = fanAngle(t, fan);
            d.set(0, 0, 1).applyAxisAngle(up, a);
            const onBlade = fanHit(fan, cx + d.x * rho, cy, cz + d.z * rho, 1, t, out), id = out.id;
            d.set(0, 0, 1).applyAxisAngle(up, a + Math.PI / fan.blades);
            const between = fanHit(fan, cx + d.x * rho, cy, cz + d.z * rho, 1, t, out);
            if (onBlade !== HARD || id !== 'fan' || between !== 0) bad.push({ t, a: +a.toFixed(4), onBlade, id, between });
        }
        check('fanMeshConvention', bad.length === 0 && fan.blades === 4, { fan: { blades: fan.blades, periodMs: fan.periodMs, phase: fan.phase }, radius: rho, bad });
    });

    // --- What a contact costs, where the camera may stand, what the nose can see (plan 03) ----------------------------
    // resolveContact, cameraBoom and losFrom of src/sim/planeContact.js: pure functions over the engine, each given the
    // moment (tMs) and a record to answer into. Every number is read from the room's data.
    const mattress = A.solids.find(p => p.id === 'bed.mattress'), monitor = A.solids.find(p => p.id === 'monitor');
    const blankRes = () => ({ x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, hard: false }), res = blankRes();
    const near = (v, w, eps = 1e-9) => Math.abs(v - w) <= eps;
    const BANK = [0, 0, Math.SQRT1_2, Math.SQRT1_2]; // rolled a quarter turn about the nose: the left wingtip points straight down
    /** The points from a to b, about `step` apart, both ends included. */
    const lineOf = (a, b, step = 10) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step)); return Array.from({ length: n + 1 }, (_, i) => a.map((v, k) => v + (b[k] - v) * i / n)); };
    /** The plane at (x, y, z) with orientation q against engine T, answered by resolveContact: what touched, how it was moved, what it touches afterwards. */
    const pushed = (T, x, y, z, q, f = [0, 0, 1]) => {
        const before = contactAt(T, x, y, z, ...q, 0, out), id = out.id, depth = out.depth, n = [out.nx, out.ny, out.nz];
        resolveContact(T, out, x, y, z, ...f, ...q, 0, res);
        const d = [res.x - x, res.y - y, res.z - z], after = contactAt(T, res.x, res.y, res.z, ...q, 0, blankOut());
        return { before, id, depth, n, move: Math.hypot(...d), along: d[0] * n[0] + d[1] * n[1] + d[2] * n[2], after, hard: res.hard, at: [res.x, res.y, res.z], f: [res.fx, res.fy, res.fz] };
    };

    guard('softPushClears', () => {
        // D-06: a plane 1 u into the bedding — level, its centre 1 u under the mattress's top — is moved out along the
        // contact's normal: free afterwards, 0.5 u clear, and moved by no more than the contact's depth + 0.5 (Pitfall 8).
        // The same for a contact a wingtip won: banked a quarter turn, the lower tip 1 u into the bedding and the centre
        // clear of it. The numbers are the bots' (server/sim/roomSim.mjs), so players and bots feel the same (A2)
        const top = mattress.max[1], x = (mattress.min[0] + mattress.max[0]) / 2, z = (mattress.min[2] + mattress.max[2]) / 2;
        const centre = pushed(S, x, top - 1, z, yawQ(0)), tip = pushed(S, x, top + HUMAN.wingOut + HUMAN.wingR - 1, z, BANK);
        const ok = (p, depth) => p.before === SOFT && p.id === mattress.id && near(p.depth, depth) && near(p.n[1], 1) && near(p.move, depth + SOFT_CONTACT.clear)
            && near(p.along, p.move) && p.move <= p.depth + 0.5 + 1e-9 && p.after === 0 && p.hard === false;
        const numbers = Object.isFrozen(SOFT_CONTACT) && SOFT_CONTACT.hp === SOFT_HP && SOFT_CONTACT.cdFrames === SOFT_CD && SOFT_CONTACT.slow === SOFT_SLOW && SOFT_CONTACT.clear === 0.5
            && SOFT_CONTACT.hp === 8 && SOFT_CONTACT.cdFrames === 30 && SOFT_CONTACT.slow === 0.6;
        check('softPushClears', ok(centre, HUMAN.r + 1) && near(centre.at[1], top + HUMAN.r + SOFT_CONTACT.clear) && ok(tip, 1) && numbers,
            { numbers: SOFT_CONTACT, centre: { depth: centre.depth, move: centre.move, y: centre.at[1], after: centre.after }, tip: { depth: tip.depth, move: tip.move, y: tip.at[1], after: tip.after } });
    });

    guard('softReflectsForward', () => {
        // a nose pointing 30° into the bedding comes out along the surface: the part of the forward vector that pointed
        // into the solid is gone and the rest is a unit vector again. A nose already pointing away is left as it is, and
        // one pointing straight in — nothing of it lies along the surface — is kept (the push and the slow-down still act)
        const top = mattress.max[1], x = (mattress.min[0] + mattress.max[0]) / 2, z = (mattress.min[2] + mattress.max[2]) / 2, a = Math.PI / 6;
        const dot = p => p.f[0] * p.n[0] + p.f[1] * p.n[1] + p.f[2] * p.n[2], unit = p => near(Math.hypot(...p.f), 1, 1e-12);
        const dive = pushed(S, x, top - 1, z, yawQ(0), [0, -Math.sin(a), Math.cos(a)]);
        const climb = pushed(S, x, top - 1, z, yawQ(0), [0, Math.sin(a), Math.cos(a)]);
        const plumb = pushed(S, x, top - 1, z, yawQ(0), [0, -1, 0]);
        check('softReflectsForward', dive.before === SOFT && dot(dive) >= 0 && unit(dive) && near(dive.f[0], 0, 1e-12) && near(dive.f[1], 0, 1e-12) && near(dive.f[2], 1, 1e-12)
            && unit(climb) && near(climb.f[1], Math.sin(a), 1e-12) && near(climb.f[2], Math.cos(a), 1e-12) && unit(plumb) && plumb.f[1] === -1,
        { dive: dive.f, dot: dot(dive), climb: climb.f, plumb: plumb.f });
    });

    guard('softThenHardCrashes', () => {
        // Pitfall 8 / T-08.1-08: pushed out of something soft into something hard, the plane is told so in the same call
        // (res.hard: the caller crashes) instead of being passed back and forth. A soft pad with a hard lid 6.2 u over it:
        // 1 u inside the pad the centre is 7.2 u under the lid (soft only); pushed 4.5 u it is 2.7 u under it. Without
        // the lid the same push is just a push
        const pad = box('pad', [-50, 60, -50], [50, 100, 50], SOFT), lid = box('lid', [-50, 106.2, -50], [50, 140, 50]);
        const both = pushed(createSolids({ room: ROOM, solids: [pad, lid] }), 0, 99, 0, yawQ(0)), alone = pushed(createSolids({ room: ROOM, solids: [pad] }), 0, 99, 0, yawQ(0));
        check('softThenHardCrashes', both.before === SOFT && both.id === 'pad' && both.hard === true && both.after === HARD && both.move <= both.depth + 0.5 + 1e-9
            && alone.before === SOFT && alone.hard === false && alone.after === 0 && near(alone.at[1], both.at[1]),
        { both: { before: both.before, move: both.move, after: both.after, hard: both.hard }, alone: { after: alone.after, hard: alone.hard } });
    });

    guard('boomStopsAtWall', () => {
        // the chase camera's point — 22 u behind and 8 u over a plane that flies east 8 u from the west wall — lies 14 u
        // beyond that wall. The boom puts the camera on the line from the plane to that point, short of the wall's inner
        // face by more than its radius; never closer to the plane than 2 u; and in free air it leaves the point alone.
        // A number that is not finite leaves it alone too, and nothing is thrown
        const wall = R.min[0], y = A.starts.y, boom = blankRes();
        const run = (px, py, pz, cx, cy, cz) => { const cut = cameraBoom(S, px, py, pz, cx, cy, cz, 0, boom); return { cut, at: [boom.x, boom.y, boom.z] }; };
        const p = [wall + 8, y, 0], c = [p[0] - 22, y + 8, 0], len = Math.hypot(22, 8), hit = run(...p, ...c);
        const d = Math.hypot(hit.at[0] - p[0], hit.at[1] - p[1], hit.at[2] - p[2]), onLine = near((hit.at[0] - p[0]) / (c[0] - p[0]), (hit.at[1] - p[1]) / (c[1] - p[1])) && hit.at[2] === 0;
        const want = (8 - 1.5) / 22 * len - 1.5; // where a 1.5 u sphere meets the wall along that line, less 1.5
        const close = run(wall + 3, y, 0, wall + 3 - 22, y + 8, 0), closeD = Math.hypot(close.at[0] - (wall + 3), close.at[1] - y);
        const open = run(0, y, 300, -22, y + 8, 300);
        const bad = run(NaN, y, 0, -22, y + 8, 0);
        check('boomStopsAtWall', hit.cut === true && hit.at[0] > wall + 1.5 && onLine && near(d, want, 1e-6) && d < len
            && close.cut === true && near(closeD, 2, 1e-9) && close.at[0] > wall
            && open.cut === false && open.at[0] === -22 && open.at[1] === y + 8 && open.at[2] === 300
            && bad.cut === false && bad.at[0] === -22,
        { wall, camera: hit.at.map(r2), fromPlane: r2(d), of: r2(len), close: close.at.map(r2), open });
    });

    guard('losBehindMonitor', () => {
        // D-08's groundwork: from a plane south of the desk, level with the middle of the monitor and flying at it, a
        // point in the gap behind the monitor is out of sight; in a room without the monitor it is in sight. The line
        // starts 4 u ahead of the nose (Pitfall 9): a start within the probe's radius of a surface would hide everything
        // — shown by a point 0.8 u over the desk's slab with the nose 30° up, where the line itself, drawn from the
        // point, is blocked at its start. A target within 4 u of the line's start is in sight
        const slab = A.solids.find(p => p.id === 'desk.top'), bare = createSolids({ ...A, solids: A.solids.filter(s => s.id !== monitor.id) });
        const y = (monitor.min[1] + monitor.max[1]) / 2, behind = [0, y, (monitor.max[2] + R.max[2]) / 2], from = [0, y, slab.min[2] - 94];
        const hidden = losFrom(S, ...from, 0, 0, 1, ...behind, 0), shown = losFrom(bare, ...from, 0, 0, 1, ...behind, 0);
        const low = [-170, slab.max[1] + 0.8, slab.min[2] + 40], up = [0, 0.5, Math.cos(Math.PI / 6)], above = [low[0], low[1] + 120, low[2]];
        const raw = S.segment(...low, ...above, 1, 0, out), rawT = out.t, ahead = losFrom(S, ...low, ...up, ...above, 0);
        const nearBy = losFrom(S, ...from, 0, 0, 1, from[0], from[1], from[2] + 7, 0);
        const guarded = losFrom(S, NaN, y, 0, 0, 0, 1, ...behind, 0);
        check('losBehindMonitor', hidden === false && shown === true && raw !== 0 && rawT === 0 && ahead === true && nearBy === true && guarded === false && from[2] < slab.min[2],
            { from, behind, hidden, shown, startInside: [raw, rawT], ahead, nearBy, guarded });
    });

    guard('humanPassages', () => {
        // D-05, with plan 01's humanShapeGaps every gap the decision names: the chandelier, the chair's base and the
        // 35 u behind the monitor are flyable by the human shape. The shape is free at every sample — every 10 u, both
        // ends included, level, at yaw 0 and at a quarter turn, and along a line that has a heading of its own at that
        // heading too — of the lines below. Every number comes from the room's data; the brackets are today's values
        const blocked = [], counts = {};
        const box0 = id => A.passages.find(p => p.id === id).box, solid = id => A.solids.find(p => p.id === id);
        const sweep = (name, points, yaws) => {
            for (const [x, y, z] of points) for (const yaw of yaws) if (at(x, y, z, yaw) !== 0 && blocked.length < 8) blocked.push([name, r2(x), r2(y), r2(z), r2(yaw), out.id]);
            counts[name] = points.length;
        };
        const YAWS = [0, Math.PI / 2];
        /** The line on the bisector of two arms round (cx, cz) at height y, from `far` out to `close`: its points and its heading. */
        const between = (a, b, cx, cz, y, far, close) => { const yaw = (a.yaw + b.yaw) / 2, s = Math.sin(yaw), c = Math.cos(yaw); return { yaw, points: lineOf([cx + s * far, y, cz + c * far], [cx + s * close, y, cz + c * close]) }; };

        // the chandelier: the box's two centre lines at its mid height [y 550: x −130 … 130 at z 0, z −130 … 130 at x 0]
        // — under the arms, between the trinkets — and between two arms at the arms' own height [567.5], along the
        // bisector of arm 0 and arm 1 [yaw 30°] from 180 u out from the stem's axis in to 40 u
        const ch = box0('chandelier'), chY = (ch.min[1] + ch.max[1]) / 2, chX = (ch.min[0] + ch.max[0]) / 2, chZ = (ch.min[2] + ch.max[2]) / 2, stem = solid('chandelier.stem');
        sweep('chandelier.alongX', lineOf([ch.min[0], chY, chZ], [ch.max[0], chY, chZ]), YAWS);
        sweep('chandelier.alongZ', lineOf([chX, chY, ch.min[2]], [chX, chY, ch.max[2]]), YAWS);
        const arms = between(solid('chandelier.arm.0'), solid('chandelier.arm.1'), stem.cx, stem.cz, solid('chandelier.arm.0').c[1], 180, 40);
        sweep('chandelier.betweenArms', arms.points, [...YAWS, arms.yaw]);

        // the chair: not the box's centre lines — both run through the column, whose axis is the box's centre. Between
        // two legs at leg height [−40], along the bisector of arm 0 and arm 1 [yaw 36°] from 200 u out from the column's
        // axis (outside the ring of wheels) in to 50 u; and under the seat past the column, at the box's mid height
        // [55], parallel to x across the box [−20 … 180], 40 u north and 40 u south of the column's axis [z 190, 110]
        const cb = box0('chairBase'), column = solid('chair.column'), cbY = (cb.min[1] + cb.max[1]) / 2;
        const legs = between(solid('chair.arm.0'), solid('chair.arm.1'), column.cx, column.cz, solid('chair.arm.0').c[1], 200, 50);
        sweep('chair.betweenLegs', legs.points, [...YAWS, legs.yaw]);
        for (const side of [40, -40]) sweep(`chair.underSeat${side > 0 ? 'North' : 'South'}`, lineOf([cb.min[0], cbY, column.cz + side], [cb.max[0], cbY, column.cz + side]), YAWS);
        const centred = near((cb.min[0] + cb.max[0]) / 2, column.cx) && near((cb.min[2] + cb.max[2]) / 2, column.cz) && at(column.cx, cbY, column.cz) === HARD; // why the centre lines are not the check

        // behind the monitor: midway between the monitor's back and the north wall [z 807.5, the middle of the 35 u gap],
        // at the monitor's mid height [323.5], across its whole width [x −80 … 80]
        const gapZ = (monitor.max[2] + R.max[2]) / 2, gapY = (monitor.min[1] + monitor.max[1]) / 2;
        sweep('behindMonitor', lineOf([monitor.min[0], gapY, gapZ], [monitor.max[0], gapY, gapZ]), YAWS);

        // and the lines are gaps, not open air: a little farther in the same shape touches. 30 u from either axis, flown
        // along the bisector, the wings meet an arm; 20 u beside the column, flown along x, a wing meets the column
        const inAt = (b, cx, cz, y, rho) => { const k = at(cx + Math.sin(b.yaw) * rho, y, cz + Math.cos(b.yaw) * rho, b.yaw); return [k, out.id]; };
        const tightArms = inAt(arms, stem.cx, stem.cz, solid('chandelier.arm.0').c[1], 30), tightLegs = inAt(legs, column.cx, column.cz, solid('chair.arm.0').c[1], 30);
        const tightSeat = [at(column.cx, cbY, column.cz + 20, Math.PI / 2), out.id];
        const tight = tightArms[0] === HARD && tightArms[1].startsWith('chandelier.arm.') && tightLegs[0] === HARD && tightLegs[1].startsWith('chair.arm.') && tightSeat[0] === HARD && tightSeat[1] === column.id;

        check('humanPassages', blocked.length === 0 && centred && tight && near(arms.yaw, Math.PI / 6) && near(legs.yaw, Math.PI / 5) && R.max[2] - monitor.max[2] === 35
            && counts['chandelier.alongX'] === 27 && counts['chandelier.betweenArms'] === 15 && counts['chair.betweenLegs'] === 16 && counts['chair.underSeatNorth'] === 21 && counts.behindMonitor === 17,
        { counts, headings: { chandelier: r2(arms.yaw), chair: r2(legs.yaw) }, heights: { chandelier: [chY, solid('chandelier.arm.0').c[1]], chair: [solid('chair.arm.0').c[1], cbY], monitor: gapY }, gapZ,
            fartherIn: { arms: tightArms, legs: tightLegs, besideColumn: tightSeat }, blocked });
    });
}

// --- The server's fan clock (review WR-06, D-07) ------------------------------------------------------------------------
guard('authoredWorldLiveEpoch', () => {
    // The fan turns on epoch milliseconds, the sim steps on the monotonic clock: an authored world answers
    // toEpoch(simMs) with the offset between the two as it is NOW, so a step of the wall clock (NTP's first sync on a Pi
    // that booted with a wrong one) moves the server's fan as it moves the fan every client draws. A world given its
    // offset (every headless test passes 0) keeps it whatever the clock does
    const wall = Date.now, STEP = 5000, live = createAuthoredWorld(A), fixed = createAuthoredWorld(A, { epochAt: 0 });
    const before = live.toEpoch(0), offsetBefore = live.epochAt, fixedBefore = fixed.toEpoch(1000), nowApart = Math.abs(live.toEpoch(performance.now()) - wall());
    let moved, offsetMoved, fixedMoved;
    try {
        Date.now = () => wall() + STEP; // the wall clock stepped forward
        moved = live.toEpoch(0) - before; offsetMoved = live.epochAt - offsetBefore; fixedMoved = fixed.toEpoch(1000);
    } finally { Date.now = wall; }
    const back = live.toEpoch(0) - before; // and put back: the offset follows it back
    check('authoredWorldLiveEpoch', Math.abs(moved - STEP) <= 50 && Math.abs(offsetMoved - STEP) <= 50 && Math.abs(back) <= 50 && nowApart <= 50
        && fixedBefore === 1000 && fixedMoved === 1000 && fixed.epochAt === 0 && Date.now === wall,
    { moved: r2(moved), offsetMoved: r2(offsetMoved), back: r2(back), nowApart: r2(nowApart), fixed: [fixedBefore, fixedMoved, fixed.epochAt] });
});

if (cost.point != null && cost.segmentShort != null) console.log(`INFO solidsCost ${JSON.stringify({ usPerPoint: cost.point, usPerPointWide: cost.pointWide, usPerSegmentShort: cost.segmentShort,
    usPerSegmentLong: cost.segmentLong, longSegmentUnits: cost.segmentLongMean, primitives: PARITY.solids.length })}`);

process.exit(failures ? 1 : 0);
