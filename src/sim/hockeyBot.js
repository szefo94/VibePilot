/**
 * The head of a hovercraft that plays hockey (sim/hockey.js), as pure numbers: it sees the match as anybody does, and answers with the same input a player
 * gives. It has no advantage: the same craft, the same waits. What makes it weaker or better is in LEVELS.
 *
 *   createBot(who, level, random)   → { level, think(match, dt) → input }
 *   LEVELS   easy | fair | good: look: frames between two looks at the puck, in between it goes by what it saw · top: how fast it dares to go · aims: how far beside
 *            its aim it may shoot, in radians · range: from how far · quick: how likely it uses turbo and gust when they would help, 0 … 1 · guards: how early it goes back to its goal, 0 … 1 · dawdles: frames it needs until it is off after a face-off
 */
import { BLOWER, GEAR } from './ice.js';
import { BODY, IDLE, PUCK, RINK, sideOf } from './hockey.js';

export const LEVELS = Object.freeze({
    easy: Object.freeze({ look: 42, top: 1.5, aims: 0.36, range: 260, quick: 0, guards: 0.2, dawdles: 60 }),
    fair: Object.freeze({ look: 18, top: 2.5, aims: 0.16, range: 420, quick: 0.4, guards: 0.6, dawdles: 22 }),
    good: Object.freeze({ look: 7, top: 3, aims: 0.05, range: 420, quick: 1, guards: 0.5, dawdles: 4 }),
});
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** The input that brings `t` to (x, z): `flow`: through there without stopping; `face`: where the nose is to point. */
export function helm(t, x, z, { face = null, top = 3, flow = false } = {}) {
    const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 1, v = flow ? top : Math.min(top, Math.sqrt(0.075 * d) * Math.min(1, d / 14)), ax = (dx / d * v - t.vx) * 0.09 + t.vx * GEAR.drag, az = (dz / d * v - t.vz) * 0.09 + t.vz * GEAR.drag, s = Math.sin(t.heading), c = Math.cos(t.heading);
    const off = wrap((face ?? (d > 30 ? Math.atan2(dx, dz) : t.heading)) - t.heading); return { forward: clamp((ax * s + az * c) / GEAR.push, -1, 1), strafe: clamp((-ax * c + az * s) / GEAR.side, -1, 1), turn: clamp(-(off - t.rate * 10) * 2.4, -1, 1) };
}

export function createBot(who, level = LEVELS.fair, random = Math.random) {
    const dir = sideOf(who); let age = 0, sight = null, wait = 0, aimAt = 0, slip = 0, had = false, held = 0, side = 1, begun = 0, mood = 0;
    return { level, think(m, dt) {
        if (m.mode !== 'play') { sight = null; begun = 0; return IDLE; }
        const { t, has, wait: w } = m.crafts[who], other = m.crafts[1 - who].t; begun += dt; if (begun < level.dawdles) return IDLE;
        if (!sight || (wait -= dt) <= 0) { const { x, z, vx, vz } = m.puck; sight = { x, z, vx, vz }; age = 0; wait = level.look * (0.7 + 0.6 * random()); mood = random(); } age += dt;
        // Where it thinks the puck will be by the time it is there
        const far = Math.hypot(sight.x - t.x, sight.z - t.z), lead = age + Math.min(34, far / 9), px = clamp(sight.x + sight.vx * lead * 0.85, 40 - RINK.a, RINK.a - 40), pz = clamp(sight.z + sight.vz * lead * 0.85, 20 - RINK.b, RINK.b - 20);
        if (has && !had) { aimAt = (random() < 0.5 ? -1 : 1) * RINK.goal * 0.5; slip = (random() * 2 - 1) * level.aims; held = 0; } had = has; held = has ? held + dt : 0;
        const gx = dir * RINK.a, X = gx - px, Z = aimAt - pz, L = Math.hypot(X, Z) || 1, ux = X / L, uz = Z / L, ahead = (t.x - px) * ux + (t.z - pz) * uz, beside = (t.x - px) * uz - (t.z - pz) * ux;
        const nose = Math.atan2(gx - t.x, aimAt - t.z), quick = mood < level.quick, out = { shoot: false, blow: false, turbo: false };
        const go = (x, z, o) => Object.assign(out, helm(t, clamp(x, BODY.z - RINK.a, RINK.a - BODY.z), clamp(z, BODY.z - RINK.b, RINK.b - BODY.z), { top: level.top, ...o }));
        // Behind him lies the puck, and behind that not his own goal: a gust
        if (quick && !w.blow) { const s = Math.sin(t.heading), c = Math.cos(t.heading), back = -((m.puck.x - t.x) * s + (m.puck.z - t.z) * c), off = Math.abs((m.puck.x - t.x) * c - (m.puck.z - t.z) * s); if (back > BLOWER.behind && back < 150 && off < 36 && -s * dir > 0.35) out.blow = true; }
        if (has) {
            const off = wrap(nose + slip - t.heading), near = Math.hypot(gx - t.x, t.z); go(gx - dir * 60, aimAt * 0.6, { flow: true, face: nose + slip });
            if (!w.shot && Math.abs(off) < 0.09 && (near < level.range || held > 200)) out.shoot = true; if (quick && !w.turbo && Math.abs(off) < 0.3 && near > 420) out.turbo = true; return out;
        }
        // The other one has it and is on his way: between him and the goal
        const theirs = m.crafts[1 - who].has || Math.hypot(other.x - px, other.z - pz) + 60 < Math.hypot(t.x - px, t.z - pz), home = -dir * RINK.a, deep = (px - home) * dir;
        if (theirs && deep < RINK.a * (0.5 + 0.9 * level.guards) && (t.x - px) * dir > -30 && mood < 0.35 + level.guards) { const k = clamp(0.62, 0, 1); return go(home + (px - home) * k + dir * 20, pz * k, { flow: Math.abs(t.x - px) > 160, face: Math.atan2(px - t.x, pz - t.z) }); }
        if (ahead > -34 && far < 420) { // on the wrong side of it: round, and not through it
            if (Math.abs(beside) > 26) side = Math.sign(beside); else if (Math.abs(pz + side * -ux * 100) > RINK.b - 40) side = -side; const wide = ahead > 40 ? 104 : 78; return go(px - ux * 74 + uz * side * wide, pz - uz * 74 - ux * side * wide, { flow: true, face: Math.atan2(px - t.x, pz - t.z) });
        }
        const lined = Math.abs(beside) < 24 && ahead < 0; if (quick && !w.turbo && far > 230 && Math.abs(wrap(Math.atan2(px - t.x, pz - t.z) - t.heading)) < 0.25) out.turbo = true;
        if (lined || far < BODY.z + PUCK.r + 24) go(px + ux * 40, pz + uz * 40, { flow: true, face: Math.atan2(px - t.x, pz - t.z) }); else go(px - ux * 62, pz - uz * 62, { flow: far > 200, face: far < 170 ? Math.atan2(ux, uz) : Math.atan2(px - t.x, pz - t.z) });
        // A loose puck right before him and the goal behind it: hit it as it comes
        if (!w.shot && m.puck && quick) { const s = Math.sin(t.heading), c = Math.cos(t.heading), f = (m.puck.x - t.x) * s + (m.puck.z - t.z) * c, u = (m.puck.x - t.x) * c - (m.puck.z - t.z) * s; if (f > 0 && f < 80 && Math.abs(u) < 30 && s * dir > 0.6 && Math.abs(wrap(nose - t.heading)) < 0.16) out.shoot = true; } return out;
    } };
}
