/**
 * Hockey for two hovercraft as pure numbers (tests/hockey.mjs runs it in node): the rink, the puck, both crafts and the rules. Nobody in here knows who
 * steers: craft 0 and craft 1 are the same, and each is told what to do by an input. Today that is a player and a bot (sim/hockeyBot.js); a second
 * player only has to send the same six numbers.
 *
 *   newMatch({ to })              to: so many goals win. → match
 *     crafts    [{ t: as in sim/ice.js glide, jet, gust, turbo, wait: { shot, blow, turbo }: frames until it is ready again, kick, has: the puck is on his bumper, loose, crease }]
 *     puck      { x, z, vx, vz, high: how far above the ice it still is }
 *     score     [craft 0, craft 1]      winner  0 | 1 | null
 *     mode      'face': both glide to their places, and the puck is about to drop · 'play' · 'goal': a moment to be glad · 'over'       left: frames until it ends
 *     clock     frames played, face-offs and cheering left out
 *     events    what has happened in this step, for the eyes and ears: { kind, who, x, z, v }, kind 'drop' | 'puck' | 'board' | 'post' | 'shot' | 'miss' | 'blow' | 'turbo' | 'crash' | 'goal' | 'whistle' | 'win'
 *   advance(match, inputs, dt)    one step of at most a frame. inputs: [craft 0, craft 1], each { forward, turn, strafe: −1 … 1 as in glide; shoot, blow, turbo: true in the step they are pressed }
 *   sideOf(who)                   which way he plays: 1 towards +x, −1 towards −x
 *   inCrease(x, z)                1 in the half circle before the goal at +x, −1 at the other one, else 0
 *   keepInRink(o, r, back, open)  the boards keep something round of radius r in; open: it may go into the goals → how hard it hit
 */
import { BLOWER, GEAR, away, glide, inJet, slide } from './ice.js';

/** Half its length and width, how round its corners are; the goals in its ends: half as wide, how deep; the half circle before them. */
export const RINK = Object.freeze({ a: 600, b: 330, corner: 170, goal: 72, deep: 46, post: 5, crease: 122 });
/** The puck: how wide, what it keeps of its speed, how fast at most, how much of it comes back from the boards, how hard a gust blows it. */
export const PUCK = Object.freeze({ r: 13, keeps: 0.992, most: 12, back: 0.72, blown: 0.15 });
/** The body of a craft as the puck meets it (half wide, half long), and as another craft does: two circles, one before the other. */
export const BODY = Object.freeze({ x: 30, z: 46, r: 28, fore: 22 });
/** The bumper spring: how fast it sends the puck off, how far before the bumper it reaches, how long it is out; how hard it shoves the other one. */
export const SHOT = Object.freeze({ v: 9, share: 0.6, reach: 28, wide: 38, out: 11, shove: 1.5, slant: 0.006 });
export const GUST = Object.freeze({ lasts: 42, shoves: 0.075 }), TURBO = Object.freeze({ lasts: 80 }), WAIT = Object.freeze({ shot: 55, blow: 210, turbo: 330 });
/** How well the puck sticks to the bumper: how much of the craft's speed it takes on, how hard it is drawn to the middle, for how long it is loose after a crash. */
const HOLD = Object.freeze({ takes: 0.13, draws: 0.016, near: 15, loose: 42 }), OUT = Object.freeze({ least: 0.016, grows: 0.0006, most: 0.1 });
export const TIMES = Object.freeze({ glide: 55, face: 170, goal: 150, stuck: 420 }), FACE = 200;
export const IDLE = Object.freeze({ forward: 0, turn: 0, strafe: 0, shoot: false, blow: false, turbo: false });

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const sideOf = who => (who ? -1 : 1);
export const placeOf = who => ({ x: -sideOf(who) * FACE, z: 0, heading: sideOf(who) * Math.PI / 2 });
export const inCrease = (x, z) => (Math.hypot(Math.abs(x) - RINK.a, z) < RINK.crease ? Math.sign(x) : 0);

const newCraft = who => ({ t: { ...placeOf(who), rate: 0, v: 0, vx: 0, vz: 0, y: 0, vy: 0, spin: 0 }, jet: null, gust: 0, turbo: 0, kick: 0, has: false, loose: 0, crease: 0, from: null, wait: { shot: 0, blow: 0, turbo: 0 } });
export function newMatch({ to = 5 } = {}) {
    const m = { crafts: [newCraft(0), newCraft(1)], puck: { x: 0, z: 0, vx: 0, vz: 0, high: 1 }, score: [0, 0], to, winner: null, mode: 'face', left: TIMES.face, clock: 0, still: { x: 0, z: 0, t: 0 }, events: [] };
    faceOff(m); return m;
}
function faceOff(m) {
    m.mode = 'face'; m.left = TIMES.face; Object.assign(m.puck, { x: 0, z: 0, vx: 0, vz: 0, high: 1 }); m.still = { x: 0, z: 0, t: 0 };
    for (const c of m.crafts) { const { x, z, heading } = c.t; c.from = { x, z, heading }; Object.assign(c, { jet: null, gust: 0, turbo: 0, kick: 0, has: false, loose: 0, crease: 0 }); for (const k in c.wait) c.wait[k] = 0; Object.assign(c.t, { rate: 0, v: 0, vx: 0, vz: 0, spin: 0 }); }
}

// --- The boards ------------------------------------------------------------------------------------------------------------------------------------
function turned(o, nx, nz, back) { const into = -(o.vx * nx + o.vz * nz); if (into <= 0) return 0.01; o.vx += nx * into * (1 + back); o.vz += nz * into * (1 + back); return into; }
export function keepInRink(o, r, back, open = false) {
    const { a, b, corner, goal, deep, post } = RINK, X = Math.abs(o.x), Z = Math.abs(o.z), sx = Math.sign(o.x) || 1, sz = Math.sign(o.z) || 1; let hit = 0;
    if (open) {
        if (X > a) { // in the net
            if (Z > goal - r) { o.z = sz * (goal - r); hit = turned(o, 0, -sz, 0.2); } if (X > a + deep - r) { o.x = sx * (a + deep - r); hit = Math.max(hit, turned(o, -sx, 0, 0.15)); } return hit;
        }
        for (const s of [-1, 1]) hit = Math.max(hit, away(o, sx * a, s * (goal + post), post + r, back)); if (hit) return hit + 100;
        if (Z < goal) return 0;
    }
    const cx = X - (a - corner), cz = Z - (b - corner); if (cx > 0 && cz > 0) { const d = Math.hypot(cx, cz); if (d <= corner - r) return 0; const nx = cx / d, nz = cz / d; o.x = sx * (a - corner + nx * (corner - r)); o.z = sz * (b - corner + nz * (corner - r)); return turned(o, -sx * nx, -sz * nz, back); }
    if (Z > b - r) { o.z = sz * (b - r); hit = turned(o, 0, -sz, back); } if (X > a - r) { o.x = sx * (a - r); hit = Math.max(hit, turned(o, -sx, 0, back)); } return hit;
}

// --- The crafts --------------------------------------------------------------------------------------------------------------------------------------
const ends = t => [1, -1].map(q => ({ x: t.x + Math.sin(t.heading) * BODY.fore * q, z: t.z + Math.cos(t.heading) * BODY.fore * q, q }));
function moveCraft(m, who, input, dt) {
    const c = m.crafts[who], { t, wait } = c, tell = (kind, v = 1) => m.events.push({ kind, who, x: t.x, z: t.z, v });
    for (const k in wait) wait[k] = Math.max(0, wait[k] - dt); for (const k of ['gust', 'turbo', 'kick', 'loose']) c[k] = Math.max(0, c[k] - dt);
    if (input.shoot && !wait.shot) { wait.shot = WAIT.shot; c.kick = SHOT.out; tell('miss'); } if (input.blow && !wait.blow) { wait.blow = WAIT.blow; c.gust = GUST.lasts; tell('blow'); } if (input.turbo && !wait.turbo) { wait.turbo = WAIT.turbo; c.turbo = TURBO.lasts; tell('turbo'); }
    glide(t, GEAR, input, dt, { turbo: c.turbo > 0, push: c.gust > 0 ? BLOWER.recoil : 0 }); t.spin *= Math.pow(0.95, dt); t.heading += t.spin * dt;
    const s = Math.sin(t.heading), k = Math.cos(t.heading); c.jet = c.gust > 0 ? { x: t.x - s * BLOWER.behind, z: t.z - k * BLOWER.behind, dx: -s, dz: -k, reach: BLOWER.reach, near: BLOWER.near, wide: BLOWER.wide } : null;
    // Nobody parks before a goal: the longer he stays, the harder it pushes him out
    const g = inCrease(t.x, t.z); c.crease = g ? c.crease + dt : Math.max(0, c.crease - 2 * dt); if (g) { const dx = t.x - g * RINK.a, d = Math.hypot(dx, t.z) || 1, v = Math.min(OUT.most, OUT.least + OUT.grows * c.crease) * dt; t.vx += dx / d * v; t.vz += t.z / d * v; }
}
function boards(m, who) {
    const { t } = m.crafts[who]; for (const q of ends(t)) { const o = { x: q.x, z: q.z, vx: t.vx, vz: t.vz }, hit = keepInRink(o, BODY.r, 0.35); if (!hit) continue; t.x += o.x - q.x; t.z += o.z - q.z; t.vx = o.vx; t.vz = o.vz; if (hit > 1.2) m.events.push({ kind: 'crash', who, x: q.x, z: q.z, v: hit }); }
}
function crash(m) {
    const [a, b] = m.crafts; if (Math.hypot(a.t.x - b.t.x, a.t.z - b.t.z) > 2 * (BODY.r + BODY.fore)) return;
    for (const p of ends(a.t)) for (const q of ends(b.t)) {
        const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, deep = 2 * BODY.r - d; if (deep <= 0) continue; const nx = dx / d, nz = dz / d; a.t.x -= nx * deep / 2; a.t.z -= nz * deep / 2; b.t.x += nx * deep / 2; b.t.z += nz * deep / 2;
        const rel = (a.t.vx - b.t.vx) * nx + (a.t.vz - b.t.vz) * nz; if (rel <= 0) continue; const j = rel * 0.8; a.t.vx -= nx * j; a.t.vz -= nz * j; b.t.vx += nx * j; b.t.vz += nz * j; if (rel < 1) continue;
        // Whoever is hit off his middle is turned round, and lets go of the puck
        for (const [c, e, s] of [[a, p, -1], [b, q, 1]]) { const fx = Math.sin(c.t.heading) * e.q, fz = Math.cos(c.t.heading) * e.q; c.t.spin += clamp((fz * nx - fx * nz) * s * rel * 0.011, -0.05, 0.05); c.loose = Math.max(c.loose, HOLD.loose * Math.min(1, rel / 3)); }
        m.events.push({ kind: 'crash', who: null, x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, v: rel });
    }
}
/** Seen from a craft: how far ahead and how far to the right something is. */
const seen = (t, x, z) => { const s = Math.sin(t.heading), c = Math.cos(t.heading), dx = x - t.x, dz = z - t.z; return { s, c, f: dx * s + dz * c, u: -dx * c + dz * s }; };

// --- The puck -----------------------------------------------------------------------------------------------------------------------------------------
/** Out of the body of a craft, and along with it → how deep it was in there. */
function meet(m, who, dt) {
    const { puck } = m, craft = m.crafts[who], { t } = craft, { s, c, f, u } = seen(t, puck.x, puck.z), X = BODY.x + PUCK.r, Z = BODY.z + PUCK.r; craft.has = false;
    if (craft.kick > 0 && f > 0 && f < Z + SHOT.reach && Math.abs(u) < SHOT.wide) { const a = t.heading - u * SHOT.slant, v = SHOT.v + Math.max(0, t.v) * SHOT.share; puck.vx = Math.sin(a) * v; puck.vz = Math.cos(a) * v; craft.kick = 0; craft.loose = 24; m.last = who; m.events = m.events.filter(e => e.kind !== 'miss' || e.who !== who); m.events.push({ kind: 'shot', who, x: puck.x, z: puck.z, v }); }
    if (Math.abs(u) < X && Math.abs(f) < Z) {
        const front = Z - Math.abs(f) < X - Math.abs(u) + 8, q = Math.sign(front ? f : u) || 1, nx = front ? s * q : -c * q, nz = front ? c * q : s * q, push = front ? Z - Math.abs(f) : X - Math.abs(u); puck.x += nx * push; puck.z += nz * push; m.last = who;
        const rel = (t.vx - puck.vx) * nx + (t.vz - puck.vz) * nz; if (rel > 0) { const v = rel * (front && q > 0 ? 1.02 : 1.35); puck.vx += nx * v; puck.vz += nz * v; if (rel > 0.8) m.events.push({ kind: 'puck', who, x: puck.x, z: puck.z, v: rel }); }
    }
    const e = seen(t, puck.x, puck.z); if (craft.loose <= 0 && e.f > Z - 6 && e.f < Z + HOLD.near && Math.abs(e.u) < 32) { // the bumper draws it a little
        craft.has = true; const w = (t.rate + t.spin) * e.f, k = 1 - Math.pow(1 - HOLD.takes, dt), pull = HOLD.draws * dt; puck.vx += (t.vx + c * w - puck.vx) * k + (c * e.u - s * (e.f - Z)) * pull; puck.vz += (t.vz - s * w - puck.vz) * k + (-s * e.u - c * (e.f - Z)) * pull;
    }
}
const depth = (t, puck) => { const { f, u } = seen(t, puck.x, puck.z); return Math.min(BODY.x + PUCK.r - Math.abs(u), BODY.z + PUCK.r - Math.abs(f)); };
function movePuck(m, dt) {
    const { puck, crafts } = m; for (const { jet } of crafts) if (jet) { const s = inJet(jet, puck.x, puck.z); puck.vx += jet.dx * s * PUCK.blown * dt; puck.vz += jet.dz * s * PUCK.blown * dt; }
    slide(puck, PUCK.keeps, dt); if (Math.abs(puck.x) < RINK.a) { meet(m, 0, dt); meet(m, 1, dt); }
    const v = Math.hypot(puck.vx, puck.vz); if (v > PUCK.most) { puck.vx *= PUCK.most / v; puck.vz *= PUCK.most / v; }
    const hit = keepInRink(puck, PUCK.r, PUCK.back, true); if (hit > 0.6) m.events.push({ kind: hit > 100 ? 'post' : 'board', who: null, x: puck.x, z: puck.z, v: hit > 100 ? hit - 100 : hit });
    // Between a bumper and the boards it is the craft that gives way
    if (hit) for (const { t } of crafts) { const d = depth(t, puck); if (d <= 0) continue; const dx = t.x - puck.x, dz = t.z - puck.z, l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l, into = -(t.vx * nx + t.vz * nz); t.x += nx * d; t.z += nz * d; if (into > 0) { t.vx += nx * into; t.vz += nz * into; } }
}

export function advance(m, inputs, dt) {
    m.events.length = 0; const { puck, crafts } = m;
    if (m.mode === 'face') {
        m.left -= dt; const k = clamp(1 - (m.left - (TIMES.face - TIMES.glide)) / TIMES.glide, 0, 1), e = k * k * (3 - 2 * k); crafts.forEach((c, who) => { const to = placeOf(who), { from, t } = c; t.x = from.x + (to.x - from.x) * e; t.z = from.z + (to.z - from.z) * e; t.heading = from.heading + wrap(to.heading - from.heading) * e; });
        puck.high = clamp(m.left / 40, 0, 1); if (m.left <= 0) { m.mode = 'play'; puck.high = 0; m.events.push({ kind: 'drop', who: null, x: 0, z: 0, v: 1 }); } return m;
    }
    for (const who of [0, 1]) moveCraft(m, who, inputs[who] ?? IDLE, dt);
    crafts.forEach((c, who) => { const o = crafts[1 - who]; if (c.jet) { const s = inJet(c.jet, o.t.x, o.t.z); o.t.vx += c.jet.dx * s * GUST.shoves * dt; o.t.vz += c.jet.dz * s * GUST.shoves * dt; } if (c.kick > 0) { const { s, c: k, f, u } = seen(c.t, o.t.x, o.t.z); if (f > 0 && f < BODY.z * 2 + 12 && Math.abs(u) < 46) { c.kick = 0; o.t.vx += s * SHOT.shove; o.t.vz += k * SHOT.shove; o.loose = HOLD.loose; m.events.push({ kind: 'crash', who: 1 - who, x: o.t.x, z: o.t.z, v: 2 }); } } });
    crash(m); boards(m, 0); boards(m, 1); movePuck(m, dt);
    if (m.mode === 'play') {
        m.clock += dt; if (Math.hypot(puck.x - m.still.x, puck.z - m.still.z) > 45) m.still = { x: puck.x, z: puck.z, t: 0 }; else m.still.t += dt;
        if (Math.abs(puck.x) > RINK.a + PUCK.r * 0.6) { const who = puck.x > 0 ? 0 : 1; m.score[who]++; m.events.push({ kind: 'goal', who, x: puck.x, z: puck.z, v: 1, own: m.last === 1 - who }); m.mode = 'goal'; m.left = TIMES.goal; if (m.score[who] >= m.to) { m.winner = who; m.mode = 'over'; m.events.push({ kind: 'win', who, x: puck.x, z: puck.z, v: 1 }); } }
        else if (m.still.t > TIMES.stuck) { m.events.push({ kind: 'whistle', who: null, x: puck.x, z: puck.z, v: 1 }); faceOff(m); }
    } else if (m.mode === 'goal' && (m.left -= dt) <= 0) faceOff(m);
    return m;
}
