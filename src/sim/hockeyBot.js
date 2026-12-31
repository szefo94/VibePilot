/**
 * The head of a hovercraft that plays hockey (sim/hockey.js), as pure numbers: it sees the match as anybody does, and answers with the same input a player
 * gives. It has no advantage: the same craft, the same waits. What makes it weaker or better is in LEVELS.
 *
 *   createBot(who, level, random, { shy })   → { level, think(match, dt) → input }      shy: so many frames nearer to the puck it must be than its partner to go for it
 *
 *   besideWay(a, b, t)   how far beside the way from a to b somebody stands
 *
 * With a partner one of the two goes for the puck, whoever is there first; the other makes himself open for a pass, or stands where the rivals would pass.
 *   LEVELS   easy | fair | good: look: frames between two looks at the puck, in between it goes by what it saw · top: how fast it dares to go · aims: how far beside
 *            its aim it may shoot, in radians · range: from how far · quick: how likely it uses turbo and gust when they would help, 0 … 1 · guards: how early it goes back to its goal, 0 … 1 · steals: how likely
 *            it knocks the puck off a rival's bumper when it could · reads: does it go to where a puck will be, and into the way of a pass · passes: how likely it passes when the way is blocked · dawdles: frames it needs until it is off after a face-off
 */
import { BLOWER, GEAR } from './ice.js';
import { BODY, IDLE, PUCK, RINK, SHOT, sideOf, teamOf } from './hockey.js';

export const LEVELS = Object.freeze({
    easy: Object.freeze({ look: 42, top: 1.5, aims: 0.36, range: 260, quick: 0, guards: 0.2, steals: 0.12, reads: false, passes: 0.2, dawdles: 60 }),
    fair: Object.freeze({ look: 18, top: 2.5, aims: 0.16, range: 420, quick: 0.4, guards: 0.6, steals: 0.45, reads: true, passes: 0.6, dawdles: 22 }),
    good: Object.freeze({ look: 7, top: 3, aims: 0.05, range: 420, quick: 1, guards: 0.5, steals: 1, reads: true, passes: 1, dawdles: 4 }),
});
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** The input that brings `t` to (x, z): `flow`: through there without stopping; `face`: where the nose is to point. */
export function helm(t, x, z, { face = null, top = 3, flow = false } = {}) {
    const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 1, v = flow ? top : Math.min(top, Math.sqrt(0.075 * d) * Math.min(1, d / 14)), ax = (dx / d * v - t.vx) * 0.09 + t.vx * GEAR.drag, az = (dz / d * v - t.vz) * 0.09 + t.vz * GEAR.drag, s = Math.sin(t.heading), c = Math.cos(t.heading);
    const off = wrap((face ?? (d > 30 ? Math.atan2(dx, dz) : t.heading)) - t.heading); return { forward: clamp((ax * s + az * c) / GEAR.push, -1, 1), strafe: clamp((-ax * c + az * s) / GEAR.side, -1, 1), turn: clamp(-(off - t.rate * 10) * 2.4, -1, 1) };
}

/** Where a sliding puck is after n frames; off the boards it comes back. */
const fold = (v, most) => (v > most ? 2 * most - v : v < -most ? -2 * most - v : v);
function later({ x, z, vx, vz }, n) { const k = (1 - PUCK.keeps ** n) / (1 - PUCK.keeps); return { x: clamp(fold(x + vx * k, RINK.a - PUCK.r), 40 - RINK.a, RINK.a - 40), z: clamp(fold(z + vz * k, RINK.b - PUCK.r), 20 - RINK.b, RINK.b - 20) }; }
/** The first place where somebody at `t` can be as early as the puck → { x, z, n: in so many frames }. */
function meeting(sight, age, t, top) { let at = null; for (let n = 0; n <= 120; n += 6) { at = later(sight, age + n); if (Math.hypot(at.x - t.x, at.z - t.z) - 55 <= top * 0.8 * n) return { ...at, n }; } return { ...at, n: 120 + (Math.hypot(at.x - t.x, at.z - t.z) - top * 96) / top }; }
/** How far beside the way from a to b somebody stands; far off when he is before or behind it. */
export function besideWay(a, b, t) { const X = b.x - a.x, Z = b.z - a.z, L = Math.hypot(X, Z) || 1, f = ((t.x - a.x) * X + (t.z - a.z) * Z) / L; return f < 0 || f > L ? Infinity : Math.abs((t.x - a.x) * Z - (t.z - a.z) * X) / L; }

export function createBot(who, level = LEVELS.fair, random = Math.random, { shy = 0 } = {}) {
    const dir = sideOf(who), home = -dir * RINK.a; let age = 0, sight = null, wait = 0, aimAt = 0, slip = 0, had = false, held = 0, side = 1, begun = 0, mood = 0, chases = false, idle = 0, give = false;
    return { level, get chases() { return chases; }, think(m, dt) {
        if (m.mode !== 'play') { sight = null; begun = 0; give = false; return IDLE; }
        const { t, has, wait: w } = m.crafts[who], mates = [], foes = []; m.crafts.forEach((c, i) => { if (i !== who) (teamOf(i) === teamOf(who) ? mates : foes).push(c); }); begun += dt; if (begun < level.dawdles) return IDLE;
        const looks = !sight || (wait -= dt) <= 0; if (looks) { const { x, z, vx, vz } = m.puck; sight = { x, z, vx, vz }; age = 0; wait = level.look * (0.7 + 0.6 * random()); mood = random(); } age += dt;
        // Where it thinks the puck will be by the time it is there
        const far = Math.hypot(sight.x - t.x, sight.z - t.z), lead = age + Math.min(34, far / 9), mine = meeting(sight, age, t, level.top), { x: px, z: pz } = level.reads && Math.hypot(sight.vx, sight.vz) > 1.5 ? mine : { x: clamp(sight.x + sight.vx * lead * 0.85, 40 - RINK.a, RINK.a - 40), z: clamp(sight.z + sight.vz * lead * 0.85, 20 - RINK.b, RINK.b - 20) };
        if (has && !had) { aimAt = (random() < 0.5 ? -1 : 1) * RINK.goal * 0.5; slip = (random() * 2 - 1) * level.aims; held = 0; } if (!has) give = false; had = has; held = has ? held + dt : 0;
        const gx = dir * RINK.a, X = gx - px, Z = aimAt - pz, L = Math.hypot(X, Z) || 1, ux = X / L, uz = Z / L, ahead = (t.x - px) * ux + (t.z - pz) * uz, beside = (t.x - px) * uz - (t.z - pz) * ux;
        const nose = Math.atan2(gx - t.x, aimAt - t.z), quick = mood < level.quick, out = { shoot: false, blow: false, turbo: false };
        const go = (x, z, o) => Object.assign(out, helm(t, clamp(x, BODY.z - RINK.a, RINK.a - BODY.z), clamp(z, BODY.z - RINK.b, RINK.b - BODY.z), { top: level.top, ...o })), look = Math.atan2(px - t.x, pz - t.z);
        // Behind him lies the puck, and behind that not his own goal: a gust
        if (quick && !w.blow && !mates.some(c => c.has)) { const s = Math.sin(t.heading), c = Math.cos(t.heading), back = -((m.puck.x - t.x) * s + (m.puck.z - t.z) * c), off = Math.abs((m.puck.x - t.x) * c - (m.puck.z - t.z) * s); if (back > BLOWER.behind && back < 150 && off < 36 && -s * dir > 0.35) out.blow = true; }
        if (has) {
            chases = true; const [mate] = mates;
            if (mate && looks && !give) { // somebody in the way, and the partner open: a pass; a shy one passes to whoever is further ahead, too
                const o = mate.t, d = Math.hypot(o.x - t.x, o.z - t.z), shut = foes.some(c => besideWay(t, { x: gx, z: aimAt }, c.t) < 62 && Math.hypot(c.t.x - t.x, c.t.z - t.z) < 280);
                give = (shut || (shy > 0 && (o.x - t.x) * dir > 90)) && mood < level.passes && d > 130 && d < 460 && (o.x - t.x) * dir > -60 && (o.x - home) * dir > 200 && !foes.some(c => besideWay(t, o, c.t) < 48);
            }
            const to = give ? { x: mate.t.x + mate.t.vx * 26, z: mate.t.z + mate.t.vz * 26 } : null, want = (to ? Math.atan2(to.x - t.x, to.z - t.z) : nose) + slip * (give ? 0.5 : 1), off = wrap(want - t.heading), near = Math.hypot(gx - t.x, t.z);
            if (give) { go(t.x + dir * 60, t.z, { flow: true, top: level.top * 0.6, face: want }); if (!w.shot && Math.abs(off) < 0.09) { out.shoot = true; give = false; } return out; }
            go(gx - dir * 60, aimAt * 0.6, { flow: true, face: want });
            if (!w.shot && Math.abs(off) < 0.09 && (near < level.range || held > 200)) out.shoot = true; if (quick && !w.turbo && Math.abs(off) < 0.3 && near > 420) out.turbo = true; return out;
        }
        const carrier = foes.find(c => c.has), other = (carrier ?? foes.reduce((a, b) => (Math.hypot(a.t.x - px, a.t.z - pz) < Math.hypot(b.t.x - px, b.t.z - pz) ? a : b))).t;
        // Two of them: who goes for the puck? A partner who does nothing about it is not waited for
        if (mates.length) {
            const [mate] = mates, o = mate.t, dx = px - o.x, dz = pz - o.z, l = Math.hypot(dx, dz) || 1, late = q => ((q.x - px) * dir > 20 ? 30 : 0), his = meeting(sight, age, o, level.top); idle = mate.has || l < 90 || (o.vx * dx + o.vz * dz) / l > 0.35 ? 0 : idle + dt;
            chases = !mate.has && (idle > 70 || mine.n + late(t) < his.n + late(o) + (chases ? 14 : 0) - shy);
            if (!chases) {
                if (mate.has) { if (mood < 0.5 || Math.abs(m.puck.z) > 60) side = m.puck.z > 0 ? -1 : 1; const x = clamp(m.puck.x + dir * 170, 190 - RINK.a, RINK.a - 170); return go(x, side * 135, { face: Math.atan2(px - t.x, pz - t.z) }); }
                const mark = foes.find(c => c !== carrier)?.t; if (carrier && mark && level.reads && mood < 0.3 + level.steals && (mark.x - other.x) * dir < 90) return go(other.x + (mark.x - other.x) * 0.55 - dir * 18, other.z + (mark.z - other.z) * 0.55, { face: look }); // in the way of a pass
                const k = 0.62 - 0.22 * level.guards; return go(home + (px - home) * k, pz * k * 0.9, { face: look });
            }
        } else chases = true;
        // At the rival who has it: a shot off his bumper, or a shove
        if (carrier && !w.shot && mood < level.steals) { const s = Math.sin(t.heading), c = Math.cos(t.heading), see = q => ({ f: (q.x - t.x) * s + (q.z - t.z) * c, u: Math.abs((q.x - t.x) * c - (q.z - t.z) * s) }), p = see(m.puck), q = see(other); if (s * dir > 0.1 && ((p.f > 0 && p.f < BODY.z + PUCK.r + SHOT.reach - 8 && p.u < SHOT.wide - 8) || (q.f > 0 && q.f < 2 * BODY.z && q.u < 34))) out.shoot = true; }
        // The other one has it and is on his way: between him and the goal
        const theirs = carrier || Math.hypot(other.x - px, other.z - pz) + 60 < Math.hypot(t.x - px, t.z - pz), deep = (px - home) * dir;
        if (theirs && deep < RINK.a * (0.5 + 0.9 * level.guards) && (t.x - px) * dir > -30 && mood < 0.35 + level.guards) { const k = clamp(0.62, 0, 1); return go(home + (px - home) * k + dir * 20, pz * k, { flow: Math.abs(t.x - px) > 160, face: look }); }
        if (ahead > -34 && far < 420) { // on the wrong side of it: round, and not through it
            if (Math.abs(beside) > 26) side = Math.sign(beside); else if (Math.abs(pz + side * -ux * 100) > RINK.b - 40) side = -side; const wide = ahead > 40 ? 104 : 78; return go(px - ux * 74 + uz * side * wide, pz - uz * 74 - ux * side * wide, { flow: true, face: Math.atan2(px - t.x, pz - t.z) });
        }
        const lined = Math.abs(beside) < 24 && ahead < 0; if (quick && !w.turbo && far > 230 && Math.abs(wrap(Math.atan2(px - t.x, pz - t.z) - t.heading)) < 0.25) out.turbo = true;
        if (lined || far < BODY.z + PUCK.r + 24) go(px + ux * 40, pz + uz * 40, { flow: true, face: Math.atan2(px - t.x, pz - t.z) }); else go(px - ux * 62, pz - uz * 62, { flow: far > 200, face: far < 170 ? Math.atan2(ux, uz) : Math.atan2(px - t.x, pz - t.z) });
        // A loose puck right before him and the goal behind it: hit it as it comes
        if (!w.shot && m.puck && quick) { const s = Math.sin(t.heading), c = Math.cos(t.heading), f = (m.puck.x - t.x) * s + (m.puck.z - t.z) * c, u = (m.puck.x - t.x) * c - (m.puck.z - t.z) * s; if (f > 0 && f < 80 && Math.abs(u) < 30 && s * dir > 0.6 && Math.abs(wrap(nose - t.heading)) < 0.16) out.shoot = true; } return out;
    } };
}
