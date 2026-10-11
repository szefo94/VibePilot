/**
 * Arena data for the objective modes (capture the flag; later the rotation), shared by the server (server/server.mjs and
 * server/sim/flags.mjs play by it; the bots' roles read its routes) and the browser (src/mp/index.js keeps the world's
 * bases out of the flag sites at generation; src/mp/ctf.js draws from the copy the server sends in WELCOME.arena —
 * arenaWire's: the row, or an authored arena's descriptor).
 *
 *   ARENAS                         the table: one row per arena, every number a mode needs (D-06: data, never mode code):
 *                                  islands, the seeded island map, and bedroom, the authored room (src/sim/bedroom.js)
 *   arenaFor(modeRow, rules)       the arena a MODES row plays in, or null (tdm, pvp, co-op, shared skies): the one the room's
 *                                  cleaned rules name (rules.map) when the row lists maps, else — and without rules — the row's own
 *   arenaWire(arena)               what WELCOME.arena and MODE.arena carry: the islands row itself; for an authored arena a
 *                                  small descriptor — the row without its heavy data, plus `hash`
 *   arenaHash(arena)               8 hex characters over an arena's authored data: the same on every honest build of the module
 *   keepOutSites(arena)            [{ x, z, r }] the world generator keeps bases out of (RULES.keepOut); [] without an arena
 *                                  and for an authored one (it has no keepOut and no bases are placed in it)
 *   flagPole(arena, team, ground)  { x, z, base, top } of a team's flag pole over ground height `ground` (the TDM pole's size)
 *   arenaSpawn(arena, team, k)     team start k: a line abreast behind the team's own flag, facing the centre
 *   arenaRespawn(arena, team, rng) a random point near the team's start, heading roughly towards the centre
 *   zoneOf(arena, x, z)            'safe' | 'caution' (the inset band along the bounds) | 'out'
 *   insideCylinder(arena, pole, p) is point p inside the pickup cylinder around `pole` (both limits inclusive)? A flag off its
 *                                  pole is tested as a pole of no height at the flag's own point
 *   arenaSoftInset(arena)          how far inside the bounds the server's bots turn back: the row's softInset, else half its caution band
 *   arenaOutsideSoft(arena, x, z)  is (x, z) past that line?
 *   arenaInward(arena, x, z, out)  the level unit direction from (x, z) back to the arena's centre, written into `out`
 *   arenaPatrol(arena, team, role) the area a bot of `role` ('defend' | 'attack' | 'hunt') patrols: { center: { x, z }, radius }
 *   arenaWaypoint(arena, team, role, rng, out) a first leg inside that area (three rng draws: x, y, z)
 *
 * The helpers take the arena as an argument, so they work the same on a table row and on the object a client received.
 * Pure: no DOM, scene or registries, and nothing is built at module load; the ground height comes from the caller.
 */
import { Vector3 } from '../../three.module.min.js';
import { groundLevel, waterLevel } from '../config.js';
import { BEDROOM } from '../sim/bedroom.js';
import { fnv1a32 } from './hash.js';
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
 *
 * bedroom — the authored room (src/sim/bedroom.js BEDROOM, spread into the row): the same keys, and
 *   authored      true: the map is module data, not a seeded world — the server builds its world from the row and needs
 *                 no World Manifest (server/world.mjs createAuthoredWorld)
 *   solid         true: the room shell is the arena's edge (D-04) — walls, floor and ceiling are hard; with caution 0
 *                 zoneOf answers only 'safe' or 'out', and no warning band or hologram wall exists
 *   softInset     how far inside the bounds the bots turn back (the islands' line is half their caution band)
 *   floor         the floor's height (groundLevel) · ceiling  the ceiling's — the vertical limits the islands never had
 *   groundMargin  how close to the floor a bot flies there · patrolY  the height its patrol legs are drawn around
 *   room          { min, max }: the inner faces of the shell · fan  the ceiling fan's numbers, when the room has one
 *   solids        the furniture primitives (src/sim/solids.js), each hard or soft
 *   flags[].y     the surface each flag pole stands on (the bedding, the desk top)
 *   routes.paths, routes.hunt.nodes, routes.defend.nodes, passages   the bots' hand-laid routes, loops and the room's gaps
 *                 with their exits (src/sim/bedroom.js describes them; server/sim/roles.mjs flies them)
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
    bedroom: Object.freeze({ ...BEDROOM, authored: true, solid: true }),
});

const r2 = v => +v.toFixed(2);

/**
 * The arena a mode row (MODES[mode]) plays in, or null. A row that lists maps (ctf) plays in the one its room's cleaned
 * rules name — `rules.map`, always one of the row's maps after protocol.js cleanRules; anything else here is the row's own
 * arena. Without rules, and for every other row, it is the row's arena: a one-argument call answers what it always did
 * (the page's keep-out at load, src/mp/index.js). A rotation room's step is asked with the step's own row and rules.
 */
export function arenaFor(modeRow, rules) {
    const id = modeRow?.maps && rules && typeof rules.map === 'string' && modeRow.maps.includes(rules.map) ? rules.map : modeRow?.arena;
    return id && Object.hasOwn(ARENAS, id) ? ARENAS[id] : null;
}

/** What an authored arena's descriptor leaves out: the data a client reads from its own copy of the module, by id. */
const HEAVY = Object.freeze(['solids', 'room', 'fan', 'routes', 'passages', 'landings']);
/** Authored arena row → its descriptor, built once: every WELCOME and MODE of that arena sends the same object. */
const wired = new WeakMap();

/**
 * What the server sends of an arena (WELCOME.arena, MODE.arena). The islands row travels as it is — the same object, as
 * before. An authored arena (the bedroom, about 10 KB of solids, routes, passages and landing spots) travels as a small
 * descriptor: every field of the row but those, plus `hash` (arenaHash of the whole row) —
 *   { id, floor, ceiling, flags, starts, respawn, bounds, caution, softInset, groundMargin, patrolY, pickup, authored, solid, hash }
 * A client takes the rest from its own copy of the module (ARENAS[id]) and compares arenaHash of that row with `hash`: a
 * difference means the page and the server were built from different room data (the page is out of date).
 * Every helper of this module reads a descriptor as it reads the row. The descriptor is frozen and cached by the row
 * object, so a copy of a row gets its own. null stays null.
 */
export function arenaWire(arena) {
    if (!arena?.authored) return arena;
    let wire = wired.get(arena);
    if (!wire) {
        wire = Object.freeze({ ...Object.fromEntries(Object.entries(arena).filter(([key]) => !HEAVY.includes(key))), hash: arenaHash(arena) });
        wired.set(arena, wire);
    }
    return wire;
}

/** A number of an arena's canonical string: two decimals, as the World Manifest's (src/net/hash.js); a negative zero is a zero. */
const fixed2 = (key, v) => {
    if (typeof v !== 'number') return v;
    const text = v.toFixed(2);
    return text === '-0.00' ? '0.00' : text;
};

/**
 * The content hash of an arena's authored data: fnv1a32 of its canonical string — the JSON of
 *   { id, room, fan, solids, flags, starts, respawn, bounds, caution, softInset, floor, ceiling, groundMargin, patrolY,
 *     pickup, routes, passages, landings }
 * in that key order, the nested objects and lists as the module wrote them (a route's nodes and gates, a passage's box and
 * exits, a landing spot's approach chain), every number through toFixed(2). So a change of 0.01 or more anywhere in the
 * room changes it, and the last bit of another engine's sine does not. 8 lowercase hex characters.
 * A consistency check between honest builds of the page and of the server, not a security measure (no secret, trivially
 * forgeable) — as the World Manifest's hash. It is of the whole row: a descriptor (arenaWire) cannot be hashed again.
 */
export function arenaHash(arena) {
    const { id, room, fan, solids, flags, starts, respawn, bounds, caution, softInset, floor, ceiling, groundMargin, patrolY, pickup, routes, passages, landings } = arena;
    return fnv1a32(JSON.stringify({ id, room, fan, solids, flags, starts, respawn, bounds, caution, softInset, floor, ceiling, groundMargin, patrolY, pickup, routes, passages, landings }, fixed2));
}

/**
 * The sites the world generator keeps bases out of: a disk of arena.keepOut around each flag. An authored arena has none:
 * it has no keepOut radius and no base is ever placed in it (a site with r undefined would refuse every base of the map).
 */
export function keepOutSites(arena) {
    return arena && !arena.authored ? arena.flags.map(f => ({ x: f.x, z: f.z, r: arena.keepOut })) : [];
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

/**
 * How far inside the bounds the server's bots turn back: the row's own softInset (a solid arena has no caution band to
 * halve), else half-way into the caution band — the islands' 75. roomSim (through arenaOutsideSoft) and the objective
 * layer's edge (server/sim/roles.mjs) read the one number.
 */
export function arenaSoftInset(arena) {
    return arena.softInset ?? arena.caution * 0.5;
}

/**
 * Where the server's bots turn back (plan 03, D-05): arenaSoftInset inside the bounds, on either axis. The wall itself is
 * zoneOf's 'out'; this line leaves a bot room to come round in.
 */
export function arenaOutsideSoft(arena, x, z) {
    const half = arenaSoftInset(arena);
    return Math.abs(x) > arena.bounds.x - half || Math.abs(z) > arena.bounds.z - half;
}

/** The level unit direction from (x, z) to the arena's centre, written into `out` (a Vector3 of the caller's: none is built here). */
export function arenaInward(arena, x, z, out) {
    return out.set(-x, 0, -z).normalize();
}

/**
 * The area a bot of `role` patrols, as the brain's `patrol` ({ center, radius }; it reads center.x and center.z):
 * 'defend' circles its own flag (routes.defend.radius), 'hunt' the middle (routes.hunt), 'attack' the enemy flag itself —
 * within the pickup cylinder, so a patrolling attacker flies through it.
 */
export function arenaPatrol(arena, team, role) {
    const { routes, flags, pickup } = arena;
    if (role === 'defend') return { center: { x: flags[team].x, z: flags[team].z }, radius: routes.defend.radius };
    if (role === 'attack') return { center: { x: flags[1 - team].x, z: flags[1 - team].z }, radius: pickup.r * 2 / 3 };
    return { center: { x: routes.hunt.center.x, z: routes.hunt.center.z }, radius: routes.hunt.radius };
}

/**
 * A bot's first leg in an arena: a point of its own inside its role's patrol area, at the height pilots start at
 * (starts.y, up to respawn.dy higher). Three rng draws, in the order x, y, z — the arena's flagWaypoint.
 */
export function arenaWaypoint(arena, team, role, rng, out = new Vector3()) {
    const { center, radius } = arenaPatrol(arena, team, role);
    const x = center.x + (rng() * 2 - 1) * radius, y = arena.starts.y + rng() * arena.respawn.dy, z = center.z + (rng() * 2 - 1) * radius;
    return out.set(x, y, z);
}
