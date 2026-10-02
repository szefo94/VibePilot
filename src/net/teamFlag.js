/**
 * Team deathmatch flag geometry, shared by the browser (src/mp/flag.js builds and draws it) and the server's bots
 * (server/sim: every bot flies to it first after a spawn, then patrols around it).
 *
 *   FLAG                          where it stands and how big it is
 *   flagTopY(ground)              world y of the flag's top, over ground height `ground` at FLAG.x, FLAG.z
 *   flagWaypoint(rng, ground, out) a bot's first leg: a spot of its own around and above the flag (three rng draws: x, y, z)
 *   flagPatrol(ground)            the patrol area around the flag: { center, radius }
 *
 * Pure: no DOM, scene or registries; the random source and the ground height come from the caller.
 */
import { Vector3 } from '../../three.module.min.js';
import { waterLevel } from '../config.js';

export const FLAG = Object.freeze({ x: 0, z: 0, pole: 110, clothW: 44, clothH: 26, patrolRadius: 700 });

/** The flag's top (finial): the plinth stands on the ground, or floats on the water. */
export const flagTopY = ground => Math.max(ground, waterLevel) + FLAG.pole + 6;

/** Where a bot flies first: its own spot around and above the flag (they would collide at one point). */
export function flagWaypoint(rng, ground, out = new Vector3()) {
    const top = flagTopY(ground);
    const x = FLAG.x + (rng() - 0.5) * 300, y = top + 30 + rng() * 40, z = FLAG.z + (rng() - 0.5) * 300;
    return out.set(x, y, z);
}

/** The patrol area around the flag. */
export const flagPatrol = ground => ({ center: new Vector3(FLAG.x, flagTopY(ground), FLAG.z), radius: FLAG.patrolRadius });
