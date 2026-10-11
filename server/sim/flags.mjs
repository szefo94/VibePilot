// The capture-the-flag engine: the two team flags of a CTF room, as a state machine the room's tick steps.
//
// No sockets, no DOM, no random draws and no clock but the one it is handed: server.mjs owns the room, hands step() the
// time the match clock just advanced (stall-capped, paused while the room is empty) and the planes' accepted poses, and
// sends what comes back (FLAG). The engine adds those deltas up (its clock, `now` in snapshot() — not `t`, which is the
// wire's message type), so a fall is timed by the match clock alone. No client message ever claims a flag — only where a plane is decides (T-04-01) — and nothing lets a
// carrier put its flag down: it is released only when its plane is gone (drop(key), or the carrier missing from a step).
//
//   createFlags({ arena, heightAt })
//     arena     the arena object (src/net/arena.js ARENAS row): flag sites, the pickup cylinder, the bounds and the caution band
//     heightAt  (x, z, yFrom?) → ground height: the room's World Manifest terrain (the sea floor until it arrives). Two rules
//               read the surfaces of an authored room through it (Phase 8, CTF-01, CTF-03), both inert on the islands:
//               a pole stands on the surface its site names — site.y, the bed's top or the desk's — and only a site
//               without one asks heightAt(x, z); and a released flag comes to rest on heightAt(x, z, y), y the height it is
//               let go at: an authored world answers the highest surface at or below that height (its floorAt), so a flag
//               let go over the bed rests on the bedding and one let go under the desk on the floor there. An islands
//               world's heightAt takes two arguments and ignores the third
//   → { flags, step, drop, reset, snapshot, _debugNow }
//
// Landing spots (Phase 8, D-12) — a third rule, taken only when the arena row marks them (arena.landings: flat disks
// { id, x, z, r, y, approach }, src/sim/bedroom.js); the islands mark none and run the instructions they always did.
// A released flag settles only on a spot it can FALL onto: one whose surface lies at or below the height the flag is
// let go at (spot.y <= y) and whose drop column is clear where the flag would come down (heightAt(px, pz, y) === spot.y).
// Let go over such a spot it falls straight down; within SLIDE_MAX of such a spot's edge it slides there first — its drop
// point p0 is then SLIDE_INSET inside that edge, not under the carrier — and with no such spot in reach (a dead corner,
// the gap under the desk or under the bed, whose tops are over the carrier's head) it is home at once, as a flag
// released beyond the caution line is. So a flag never comes to rest beneath furniture.
//   SLIDE_MAX                                  how far outside a spot's edge a flag still slides to it
//   nearestLanding(arena, x, z, y, heightAt)   the nearest spot a flag let go at (x, y, z) can fall onto → { spot, d, px, pz } or null
//   spotAt(arena, x, z)                        the spot whose disk contains (x, z), or null — where a loose flag lies (roles.mjs)
//
// A flag is { team, state, by, p: [x, y, z], since, pole, p0, t0, vy, floor }:
//   home      on its pole (pole: { x, z, base, top }); p is the middle of the cloth
//   carried   by plane `by` ('p<id>' a human, a bot id); p follows the carrier
//   falling   under its parachute (CTF-03, D-03), straight down from where its carrier went: p0 the drop point, t0 the
//             engine's clock at the drop, vy units a second (negative), floor where it will rest (one unit over the terrain
//             or the water). Its height is p0[1] + vy × (clock − t0) / 1000 — no drift, so a client draws it from these four
//   ground    at rest on the floor; `since` counts match ms from the landing (never from the drop)
//
// A released flag falls at max(FALL_MIN, height over the floor / FALL_S) units a second: about FALL_S seconds from any
// height, sooner from a low one. Released beyond the caution line (zoneOf is not 'safe') it does not fall: it is home at
// once, so no flag ever comes down in the buffer or past the wall. That rule is asked first, in every arena.
//
//   step(dtMs, planes)   planes: [{ key, team, p: [x, y, z], alive }] — humans by id, then bots in sim order. In this order:
//     1. a flag on the ground for GROUND_RETURN_MS goes home                     → { type: 'return', team, by: null }
//        a falling flag descends; on the floor it is on the ground              → { type: 'landed', team }
//        a flag whose carrier is gone from `planes` or no longer alive is released there → as drop(key)
//     2. touches, plane by plane in the given order (so two planes in one cylinder in one step: the first one wins):
//        a living plane inside a flag's cylinder — the pole's when home; around the flag itself while it falls or lies
//        on the ground (the same radius, from 5 below the flag to pickup.above over it) —
//        of its own team returns a flag that is not home                         → { type: 'return', team, by, byTeam }
//        of the other team takes it: from its pole                               → { type: 'pickup', team, by, byTeam }
//                                    out of the air or off the ground            → { type: 'catch', team, by, byTeam }
//     3. captures: a living carrier inside its own flag's cylinder while its own flag is exactly 'home' — the carried
//        flag goes home                                                          → { type: 'capture', team: the carrier's, by, byTeam }
//     4. the stalemate (CTF-02, D-04): while both flags are carried nobody can capture. Once both have been carried for
//        STALEMATE_MS of this clock without a break, the artillery opens up on both carriers, one burst each every
//        FLAK_PERIOD_MS, harder every time (FLAK_DAMAGE, the last value repeating)   → { type: 'flak', team, key, dmg, n }
//        per carried flag (key: its carrier; n: the burst's number from 0). The engine only keeps the schedule: server.mjs
//        delivers the damage. The moment either flag leaves its carrier — a drop, a capture, a reset — the stalemate is
//        over and a later one starts its STALEMATE_MS afresh. A flag never goes home for a stalemate.
//     `team` is the flag's team, except for a capture: there it is the team that scored.
//   drop(key)    plane `key` is gone: the flag it carried is released → { type: 'drop', team, by } (it falls — in a room
//                with landing spots from a drop point that may have slid to the nearest spot's edge), or
//                { type: 'return', team, by: null, reason: 'outside' } (beyond the caution line, or in such a room with
//                no spot to fall onto in reach: home at once), or null (none carried)
//   reset()      both flags home, poles on the current terrain — or on the surface an authored site names (a fresh match; the World Manifest arriving)
//   snapshot()   { now, flags: [{ team, state, by, p }], stalemate } — a falling flag also carries { p0, t0, vy, floor };
//                stalemate is null, or { since, next }: this clock when both flags were first carried, and at the next burst — FLAG / WELCOME.ctf
//   _debugNow(ms) tests only: this clock jumps ms ahead (a minute of stalemate without a minute of test); nothing else is stepped
import { waterLevel } from '../../src/config.js';
import { flagPole, insideCylinder, zoneOf } from '../../src/net/arena.js';
import { FLAG } from '../../src/net/teamFlag.js';

/** A flag left on the ground goes home after this long on the match clock, counted from its landing. */
export const GROUND_RETURN_MS = 30000;
/** The parachute: a released flag is down in FALL_S seconds, and never falls slower than FALL_MIN units a second. */
export const FALL_S = 25, FALL_MIN = 4;
/** A falling flag this close to its floor has landed (half the wire's rounding step: a sum of slices may stop a hair short). */
const LANDED = 0.005;
/**
 * The stalemate breaker (D-04): both flags carried for STALEMATE_MS, then a burst on each carrier every FLAK_PERIOD_MS.
 * FLAK_DAMAGE is the damage of burst 0, 1, 2 …; every burst after the list's end does its last value (T-04-11: never more).
 */
export const STALEMATE_MS = 60000, FLAK_PERIOD_MS = 3000, FLAK_DAMAGE = Object.freeze([8, 12, 16, 20, 24, 28, 32, 36, 40]);

/**
 * How far outside a landing spot's edge a released flag still slides to it (D-12, a room with arena.landings): farther
 * from every spot it can fall to, it goes home at once.
 */
export const SLIDE_MAX = 150;
/** A slid flag comes down this far inside its spot's edge. */
const SLIDE_INSET = 5;

const r2 = v => +v.toFixed(2), r4 = v => +v.toFixed(4);

/** The landing spot of `arena` whose disk contains (x, z) — pure geometry, whatever its height — or null (also without arena.landings). */
export function spotAt(arena, x, z) {
    for (const spot of arena.landings ?? []) if (Math.hypot(x - spot.x, z - spot.z) <= spot.r) return spot;
    return null;
}

/**
 * Where a flag let go at (x, y, z) may settle (D-12): the nearest QUALIFYING landing spot of `arena`, as
 * { spot, d, px, pz } — d how far (x, z) lies outside the spot's edge (0 inside it), (px, pz) where the flag comes down:
 * (x, z) itself over the spot, else the point SLIDE_INSET inside the spot's edge on the line from its centre to (x, z).
 * A spot qualifies only when a flag can fall onto it from there: its surface lies at or below the release height
 * (spot.y <= y — a flag only falls down, so the desk's top is no candidate from the gap under the desk, nor the bed's from
 * under its frame) and the drop column is clear at the landing point (heightAt(px, pz, y) === spot.y: the highest surface
 * at or below the release height there is the spot's own, so nothing lies between the parachute and the spot).
 * Among equals the spot listed first. null when none qualifies or the arena marks no landings. The caller holds d to SLIDE_MAX.
 */
export function nearestLanding(arena, x, z, y, heightAt) {
    let best = null;
    for (const spot of arena.landings ?? []) {
        if (!(spot.y <= y)) continue;
        const dx = x - spot.x, dz = z - spot.z, c = Math.hypot(dx, dz), d = Math.max(0, c - spot.r);
        if (best && d >= best.d) continue;
        const k = d === 0 ? 1 : (spot.r - SLIDE_INSET) / c, px = d === 0 ? x : spot.x + dx * k, pz = d === 0 ? z : spot.z + dz * k;
        if (heightAt(px, pz, y) !== spot.y) continue;
        best = { spot, d, px, pz };
    }
    return best;
}

export function createFlags({ arena, heightAt }) {
    const flags = [0, 1].map(team => ({ team, state: 'home', by: null, p: [0, 0, 0], since: 0, pole: null, p0: null, t0: 0, vy: 0, floor: 0 }));
    let clock = 0; // the match-clock ms this engine has been stepped: what a fall is timed by
    const stalemate = { since: null, nextAt: null, n: 0 }; // both flags carried since; the next burst; bursts fired so far
    /** No stalemate (any more): a later one counts its STALEMATE_MS from its own start. */
    function calm() { stalemate.since = stalemate.nextAt = null; stalemate.n = 0; }

    /** Nothing of a fall is left on f. */
    function settle(f) { f.p0 = null; f.t0 = 0; f.vy = 0; }
    function toHome(f) {
        calm(); // a flag that is home is not carried: whatever stalemate there was is over
        f.state = 'home'; f.by = null; f.since = 0; f.floor = 0;
        settle(f);
        f.p = [f.pole.x, r2(f.pole.top - FLAG.clothH / 2), f.pole.z];
    }
    /**
     * The carried flag f is let go where it is — the one way a flag leaves its carrier (drop(key) and the missing-carrier
     * rule share it). Inside the safe area it falls under its parachute; beyond the caution line it is home at once.
     */
    function release(f) {
        calm(); // the first carrier down ends the stalemate, even if the flag is caught again in the very next step
        const by = f.by, y = f.p[1];
        let x = f.p[0], z = f.p[2];
        if (zoneOf(arena, x, z) !== 'safe') { toHome(f); return { type: 'return', team: f.team, by: null, reason: 'outside' }; }
        if (arena.landings) { // D-12: a room that marks where a flag may settle — onto the nearest spot it can fall to, or home
            const near = nearestLanding(arena, x, z, y, heightAt);
            if (!near || near.d > SLIDE_MAX) { toHome(f); return { type: 'return', team: f.team, by: null, reason: 'outside' }; }
            x = near.px; z = near.pz; // over the spot already, or slid to just inside its edge: the fall is straight down from here
        }
        const floor = r2(Math.max(heightAt(x, z, y), waterLevel) + 1), top = Math.max(y, floor); // the surface under the height it is let go at; a carrier that crashed lets go on the floor
        f.state = 'falling'; f.by = null; f.since = 0;
        f.floor = floor; f.p0 = [x, top, z]; f.t0 = clock; f.vy = -Math.max(FALL_MIN, (top - floor) / FALL_S);
        f.p = [x, top, z];
        return { type: 'drop', team: f.team, by };
    }
    function reset() {
        for (const f of flags) {
            const site = arena.flags[f.team], ground = site.y ?? heightAt(site.x, site.z); // an authored site names the surface its pole stands on
            f.pole = flagPole(arena, f.team, ground);
            toHome(f);
        }
    }
    /**
     * The cylinder a plane must be in to touch flag f: its pole when home, else around the flag itself — a pole of no
     * height at the flag's point, which insideCylinder widens to 5 below and pickup.above over it.
     */
    const cylinder = f => (f.state === 'home' ? f.pole : { x: f.p[0], z: f.p[2], base: f.p[1], top: f.p[1] });

    function step(dtMs, planes) {
        const events = [];
        clock += dtMs;
        for (const f of flags) { // 1. the ground timer and the parachute, on the caller's clock
            if (f.state === 'ground') {
                f.since += dtMs;
                if (f.since >= GROUND_RETURN_MS) { toHome(f); events.push({ type: 'return', team: f.team, by: null }); }
            } else if (f.state === 'falling') {
                f.p[1] = Math.max(f.floor, f.p0[1] + f.vy * (clock - f.t0) / 1000); // straight down: x and z never change
                if (f.p[1] <= f.floor + LANDED) { // down: the 30 s start here, with the next step
                    f.state = 'ground'; f.since = 0; f.p[1] = f.floor;
                    settle(f);
                    events.push({ type: 'landed', team: f.team });
                }
            }
        }
        for (const f of flags) { // a carrier that left or went down without a drop(): the flag must never be stuck in the air
            if (f.state === 'carried' && !planes.some(pl => pl.key === f.by && pl.alive)) events.push(release(f));
        }
        for (const pl of planes) { // 2. touches, in planes order
            if (!pl.alive || (pl.team !== 0 && pl.team !== 1)) continue;
            for (const f of flags) {
                if (f.state === 'carried') { if (f.by === pl.key) f.p = [pl.p[0], pl.p[1], pl.p[2]]; continue; } // rides with its carrier
                if (!insideCylinder(arena, cylinder(f), pl.p)) continue;
                if (pl.team === f.team) {
                    if (f.state !== 'home') { toHome(f); events.push({ type: 'return', team: f.team, by: pl.key, byTeam: pl.team }); }
                } else {
                    const type = f.state === 'home' ? 'pickup' : 'catch'; // off its pole, or out of the air / off the ground
                    f.state = 'carried'; f.by = pl.key; f.since = 0; f.p = [pl.p[0], pl.p[1], pl.p[2]];
                    settle(f);
                    events.push({ type, team: f.team, by: pl.key, byTeam: pl.team });
                }
            }
        }
        for (const pl of planes) { // 3. captures: the enemy flag brought to an own flag that is home
            if (!pl.alive || (pl.team !== 0 && pl.team !== 1)) continue;
            const theirs = flags[1 - pl.team], own = flags[pl.team];
            if (theirs.state !== 'carried' || theirs.by !== pl.key || own.state !== 'home' || !insideCylinder(arena, own.pole, pl.p)) continue;
            toHome(theirs);
            events.push({ type: 'capture', team: pl.team, by: pl.key, byTeam: pl.team });
        }
        if (flags.every(f => f.state === 'carried')) { // 4. the stalemate, on the same clock: one burst a carrier, never two in a step
            if (stalemate.since === null) { stalemate.since = clock; stalemate.nextAt = clock + STALEMATE_MS; stalemate.n = 0; }
            else if (clock >= stalemate.nextAt) {
                const n = stalemate.n++, dmg = FLAK_DAMAGE[Math.min(n, FLAK_DAMAGE.length - 1)];
                for (const f of flags) events.push({ type: 'flak', team: f.team, key: f.by, dmg, n });
                stalemate.nextAt += FLAK_PERIOD_MS;
            }
        } else calm();
        return events;
    }

    /** Plane `key` is gone (down, left, trimmed): the flag it carried is released where it was. */
    function drop(key) {
        const f = flags.find(g => g.state === 'carried' && g.by === key);
        return f ? release(f) : null;
    }

    const snapshot = () => ({ now: clock, flags: flags.map(f => ({ team: f.team, state: f.state, by: f.by, p: f.p.map(r2),
        ...(f.state === 'falling' ? { p0: f.p0.map(r2), t0: f.t0, vy: r4(f.vy), floor: f.floor } : null) })),
    stalemate: stalemate.since === null ? null : { since: stalemate.since, next: stalemate.nextAt } });

    /** Tests only: the engine's clock jumps `ms` ahead. Nothing is stepped — the next step() finds the later time. */
    function _debugNow(ms) { clock += ms; }

    reset();
    return { flags, step, drop, reset, snapshot, _debugNow };
}
