// The capture-the-flag engine: the two team flags of a CTF room, as a state machine the room's tick steps.
//
// No sockets, no DOM, no random draws and no clock of its own: server.mjs owns the room, hands step() the time the match
// clock just advanced (stall-capped, paused while the room is empty) and the planes' accepted poses, and sends what comes
// back (FLAG). No client message ever claims a flag — only where a plane is decides (T-04-01).
//
//   createFlags({ arena, heightAt })
//     arena     the arena object (src/net/arena.js ARENAS row): flag sites and the pickup cylinder
//     heightAt  (x, z) → ground height: the room's World Manifest terrain (the sea floor until it arrives)
//   → { flags, step, drop, reset, snapshot }
//
// A flag is { team, state, by, p: [x, y, z], since, pole }:
//   home      on its pole (pole: { x, z, base, top }); p is the middle of the cloth
//   carried   by plane `by` ('p<id>' a human, a bot id); p follows the carrier
//   ground    dropped where its carrier went down, on the terrain or the water; `since` counts match ms on the ground
//
//   step(dtMs, planes)   planes: [{ key, team, p: [x, y, z], alive }] — humans by id, then bots in sim order. In this order:
//     1. a flag on the ground for GROUND_RETURN_MS goes home                     → { type: 'return', team, by: null }
//     2. touches, plane by plane in the given order (so two planes in one cylinder in one step: the first one wins):
//        a living plane inside a flag's cylinder — the pole's when home, around the flag itself on the ground —
//        of its own team returns a flag that is not home                         → { type: 'return', team, by, byTeam }
//        of the other team takes it                                              → { type: 'pickup', team, by, byTeam }
//        a flag whose carrier is gone from `planes` or no longer alive drops there → { type: 'drop', team, by }
//     3. captures: a living carrier inside its own flag's cylinder while its own flag is exactly 'home' — the carried
//        flag goes home                                                          → { type: 'capture', team: the carrier's, by, byTeam }
//     `team` is the flag's team, except for a capture: there it is the team that scored.
//   drop(key)    the flag `key` carries falls to the ground below it → { type: 'drop', team, by } or null (none carried)
//   reset()      both flags home, poles on the current terrain (a fresh match; the World Manifest arriving)
//   snapshot()   { flags: [{ team, state, by, p }] } — FLAG / WELCOME.ctf
import { waterLevel } from '../../src/config.js';
import { flagPole, insideCylinder } from '../../src/net/arena.js';
import { FLAG } from '../../src/net/teamFlag.js';

/** A flag left on the ground goes home after this long on the match clock. */
export const GROUND_RETURN_MS = 30000;

const r2 = v => +v.toFixed(2);

export function createFlags({ arena, heightAt }) {
    const flags = [0, 1].map(team => ({ team, state: 'home', by: null, p: [0, 0, 0], since: 0, pole: null }));

    function toHome(f) {
        f.state = 'home'; f.by = null; f.since = 0;
        f.p = [f.pole.x, r2(f.pole.top - FLAG.clothH / 2), f.pole.z];
    }
    function toGround(f) {
        const by = f.by;
        f.state = 'ground'; f.by = null; f.since = 0;
        f.p = [f.p[0], r2(Math.max(heightAt(f.p[0], f.p[2]), waterLevel) + 1), f.p[2]];
        return { type: 'drop', team: f.team, by };
    }
    function reset() {
        for (const f of flags) {
            const site = arena.flags[f.team];
            f.pole = flagPole(arena, f.team, heightAt(site.x, site.z));
            toHome(f);
        }
    }
    /** The cylinder a plane must be in to touch flag f: its pole when home, around the flag itself on the ground. */
    const cylinder = f => (f.state === 'home' ? f.pole : { x: f.p[0], z: f.p[2], base: f.p[1], top: f.p[1] });

    function step(dtMs, planes) {
        const events = [];
        for (const f of flags) { // 1. ground timers, on the caller's clock
            if (f.state !== 'ground') continue;
            f.since += dtMs;
            if (f.since >= GROUND_RETURN_MS) { toHome(f); events.push({ type: 'return', team: f.team, by: null }); }
        }
        for (const f of flags) { // a carrier that left or went down without a drop(): the flag must never be stuck in the air
            if (f.state === 'carried' && !planes.some(pl => pl.key === f.by && pl.alive)) events.push(toGround(f));
        }
        for (const pl of planes) { // 2. touches, in planes order
            if (!pl.alive || (pl.team !== 0 && pl.team !== 1)) continue;
            for (const f of flags) {
                if (f.state === 'carried') { if (f.by === pl.key) f.p = [pl.p[0], pl.p[1], pl.p[2]]; continue; } // rides with its carrier
                if (!insideCylinder(arena, cylinder(f), pl.p)) continue;
                if (pl.team === f.team) {
                    if (f.state !== 'home') { toHome(f); events.push({ type: 'return', team: f.team, by: pl.key, byTeam: pl.team }); }
                } else {
                    f.state = 'carried'; f.by = pl.key; f.since = 0; f.p = [pl.p[0], pl.p[1], pl.p[2]];
                    events.push({ type: 'pickup', team: f.team, by: pl.key, byTeam: pl.team });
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
        return events;
    }

    /** The flag carried by `key` falls to the ground (or the water) below it. */
    function drop(key) {
        const f = flags.find(g => g.state === 'carried' && g.by === key);
        return f ? toGround(f) : null;
    }

    const snapshot = () => ({ flags: flags.map(f => ({ team: f.team, state: f.state, by: f.by, p: f.p.map(r2) })) });

    reset();
    return { flags, step, drop, reset, snapshot };
}
