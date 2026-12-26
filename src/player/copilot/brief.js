/**
 * What there is to do just now, for the co-pilot (plan.js): the place in force says it, the co-pilot only reads it.
 *
 *   setBrief(fn)   fn() → null, or { key, title, why, goal, fight, units, up, boss, aimed, hazards, special }; asked once per simulated step
 *       key      changes when something new is asked for (a stage, a phase of a boss): the flight stops there to let the pilot think
 *       title, why   that something in words
 *       goal     the point to go for (a live vector), or null
 *       fight    is it to be shot at, or flown through?
 *       units    the hostile units of the stage; `up`: how far over its origin a unit is aimed at
 *       boss     the boss's unit, in a boss fight
 *       aimed    true: the bomb key does it, now
 *       hazards  what stands in the way without being one of the solids: [{ x, z, r, top, foot }]
 *       special  what this place knows better than the plan, any of { to, face, act, linger, near } (toybox/copilotHints.js)
 *   brief()        the answer; without a place of its own the islands': the nearest enemy, else the base to conquer
 */
import { LOCK, entityPosition, isAlive, isHostile, missileTargets } from '../../entities/contract.js';
import { currentObjective } from '../../game/mission.js';
import { plane } from '../plane.js';

let source = null;
export const setBrief = fn => { source = fn; };

const REACH = LOCK.range * 0.75, NOTHING = [];
/** The islands: no stages, only what is there. */
function islands() {
    const units = [];
    for (const e of missileTargets()) if (isAlive(e) && isHostile(e) && entityPosition(e).distanceTo(plane.position) < REACH) units.push(e);
    const base = currentObjective();
    return { key: base ? `base ${base.name ?? ''}` : 'sky', title: base ? 'The next base' : 'Free flight', why: '', goal: base?.position ?? null, fight: units.length > 0, units, up: 0, boss: null, aimed: false, hazards: NOTHING, special: null };
}
/** What a mission asks for, null where there is none (the islands). */
export const missionBrief = () => source?.() ?? null;
export const brief = () => (source ? source() : islands());
