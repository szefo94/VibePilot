/**
 * Arena data for the objective modes (capture the flag; later the rotation), shared by the server (server/server.mjs and
 * server/sim/flags.mjs play by it; the bots' roles read its routes) and the browser (src/mp/index.js keeps the world's
 * bases out of the flag sites at generation; src/mp/ctf.js draws from the copy the server sends in WELCOME.arena).
 *
 *   ARENAS                         the table: one row per arena, every number a mode needs (D-06: data, never mode code)
 *   arenaFor(modeRow)              the arena a MODES row plays in, or null (tdm, pvp, co-op, shared skies)
 *   keepOutSites(arena)            [{ x, z, r }] the world generator keeps bases out of (RULES.keepOut); [] without an arena
 *   flagPole(arena, team, ground)  { x, z, base, top } of a team's flag pole over ground height `ground` (the TDM pole's size)
 *   arenaSpawn(arena, team, k)     team start k: a line abreast behind the team's own flag, facing the centre
 *   arenaRespawn(arena, team, rng) a random point near the team's start, heading roughly towards the centre
 *   zoneOf(arena, x, z)            'safe' | 'caution' (the inset band along the bounds) | 'out'
 *   insideCylinder(arena, pole, p) is point p inside the pickup cylinder around `pole` (both limits inclusive)? A flag off its
 *                                  pole is tested as a pole of no height at the flag's own point
 *
 * The helpers take the arena as an argument, so they work the same on a table row and on the object a client received.
 * Pure: no DOM, scene or registries, and nothing is built at module load; the ground height comes from the caller.
 */
import { groundLevel, waterLevel } from '../config.js';
import { FLAG } from './teamFlag.js';

/**
 * islands — the seeded island map with two flag bases on the north–south axis.
 *   flags     the flag sites, by team: Red (0) in the south (−z, as in TDM), Blue (1) in the north; 1300 apart, about
 *             27 s at full speed (D-05's 25–30 s)
 *   starts    team starts: `back` behind the own flag, `abreast` between neighbours, at height y (clears the island peaks)
 *   respawn   a disk of `radius` around the start's centre, up to dy higher, heading towards the centre ± yaw (radians)
 *   bounds    the arena's half-widths. x is 800, wider than D-05's first reading of 600: the prototype's bots capture
 *             about twice as often when the attack lanes can sit 400–500 off the axis (OQ 10)
 *   caution   the inset band along the bounds (3.1 s at full speed) where a pilot is warned before the wall (plan 03)
 *   pickup    the flag's pickup cylinder: radius r around the pole, from 5 below its base to `above` over its top
 *   keepOut   the radius around each flag site in which the world generator places no base (OQ 8)
 *   routes    the bots' roles (plan 04; all tunables): attack.lanes are keep-right lane offsets by direction of travel — a
 *             +Z leg flies at x = −lane, a −Z leg at x = +lane, so opposing traffic passes 2 × lane apart — and commitR the
 *             distance from the enemy flag inside which an attacker fights nothing; defend.radius is the defenders' circle
 *             and defend.leash how far from the own flag a defender still engages; hunt is the hunters' circle
 */
export const ARENAS = Object.freeze({
    islands: {
        id: 'islands',
        flags: [{ x: 0, z: -650 }, { x: 0, z: 650 }],
        starts: { back: 120, abreast: 40, y: groundLevel + 95 },
        respawn: { radius: 200, dy: 20, yaw: 0.4 },
        bounds: { x: 800, z: 1000 },
        caution: 150,
        pickup: { r: 45, above: 40 },
        keepOut: 400,
        routes: { attack: { lanes: [400, 500], commitR: 300 }, defend: { radius: 250, leash: 600 }, hunt: { center: { x: 0, z: 0 }, radius: 250 } },
    },
});

const r2 = v => +v.toFixed(2);

/** The arena a mode row (MODES[mode]) plays in, or null. */
export function arenaFor(modeRow) {
    return modeRow?.arena && Object.hasOwn(ARENAS, modeRow.arena) ? ARENAS[modeRow.arena] : null;
}

/** The sites the world generator keeps bases out of: a disk of arena.keepOut around each flag. */
export function keepOutSites(arena) {
    return arena ? arena.flags.map(f => ({ x: f.x, z: f.z, r: arena.keepOut })) : [];
}

/** A team's flag pole: it stands on the ground, or floats on the water; `top` is its finial (teamFlag.js flagTopY). */
export function flagPole(arena, team, ground) {
    const { x, z } = arena.flags[team], base = Math.max(ground, waterLevel);
    return { x, z, base, top: base + FLAG.pole + 6 };
}

/** The centre of a team's start line: `back` behind its own flag, away from the middle. */
const startCentre = (arena, team) => ({ x: arena.flags[team].x, z: arena.flags[team].z + (team ? arena.starts.back : -arena.starts.back) });

/** Team start k (0…4 centred): Red in the south heading north, Blue in the north heading south, a line abreast. */
export function arenaSpawn(arena, team, k) {
    const c = startCentre(arena, team);
    return { p: [r2(c.x + (k - 2) * arena.starts.abreast), r2(arena.starts.y), r2(c.z)], q: team ? [0, 1, 0, 0] : [0, 0, 0, 1] };
}

/** Team respawn: a random point within respawn.radius of the team's start, heading roughly towards the middle (four draws: a, d, h, y). */
export function arenaRespawn(arena, team, random = Math.random) {
    const c = startCentre(arena, team), { radius, dy, yaw } = arena.respawn;
    const a = random() * Math.PI * 2, d = random() * radius, h = (team ? Math.PI : 0) + (random() - 0.5) * 2 * yaw;
    const p = [c.x + Math.cos(a) * d, arena.starts.y + random() * dy, c.z + Math.sin(a) * d].map(r2);
    return { p, q: [0, +Math.sin(h / 2).toFixed(4), 0, +Math.cos(h / 2).toFixed(4)] };
}

/** Where (x, z) lies: 'safe' inside the caution inset, 'caution' in the band along the bounds (the edge included), else 'out'. */
export function zoneOf(arena, x, z) {
    const ax = Math.abs(x), az = Math.abs(z), { bounds, caution } = arena;
    if (ax <= bounds.x - caution && az <= bounds.z - caution) return 'safe';
    return ax <= bounds.x && az <= bounds.z ? 'caution' : 'out';
}

/**
 * Is p = [x, y, z] inside the pickup cylinder around `pole` ({ x, z, base, top })? Horizontal distance to the axis at most
 * pickup.r, height from 5 below the base to pickup.above over the top — every limit inclusive (a plane exactly at the
 * radius picks up).
 * A flag that is not on its pole (falling under its parachute, or on the ground) is tested with a pole of no height at
 * the flag's own point — { x: p[0], z: p[2], base: p[1], top: p[1] } — so the same radius applies, from 5 below the
 * flag to pickup.above over it: a plane exactly at the descending flag's height is inside.
 */
export function insideCylinder(arena, pole, p) {
    return Math.hypot(p[0] - pole.x, p[2] - pole.z) <= arena.pickup.r && p[1] >= pole.base - 5 && p[1] <= pole.top + arena.pickup.above;
}
