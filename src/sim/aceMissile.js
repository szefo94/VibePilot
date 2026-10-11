/**
 * The ace's homing missile, shared by single-player (src/entities/rival.js) and the multiplayer server.
 *
 *   createAceMissile(ace, side, targetId, position)   launch state from a wingtip (side: 1 right, -1 left)
 *   stepAceMissile(m, dt, world)                      one step of flight → 'hit' | 'out' | null
 *   missileDamage(world)                              damage of a hit (the caller applies it)
 *   turnToward(dir, desired, maxAngle)                rotate a unit vector toward another, capped
 *
 * Pure state over three.js math: no mesh, explosion or removal here — the caller keeps those. `world` needs
 * targetById(id, owner) → { local?, position, alive, flares } | null, gameOver and enemyDamage().
 * Optional world members, set only by the multiplayer server over a room with solids of its own (the bedroom) — without
 * them the missile flies exactly as it did:
 *   ceiling?        the height it is 'out' above, in place of ceilingLevel
 *   blocked?(a, b)  → true when something solid lies between two points: a missile whose target is behind cover loses its
 *                   lock and flies straight on, as one spoofed by flares does. Bursting on the solid itself is the
 *                   caller's (it keeps the missile's previous position; this module does not)
 */
import { MAP_BOUNDARY, RIVAL, ceilingLevel, groundLevel } from '../config.js';
import { Vector3 } from '../../three.module.min.js';

const _to = new Vector3(); // per-call scratch

/** Launch state; fills `position` (the caller's mesh position in single-player) from the ace's wingtip. */
export function createAceMissile(ace, side, targetId, position) {
    ace.group.localToWorld(position.set(side * 5.9, -0.3, 0.5));
    const dir = new Vector3(0, 0, 1).applyQuaternion(ace.group.quaternion);
    return { position, dir, speed: RIVAL.mslLaunchSpeed, life: RIVAL.mslLife, decoyed: false, targetId, owner: ace };
}

export function turnToward(dir, desired, maxAngle) {
    const ang = dir.angleTo(desired);
    if (ang <= maxAngle) { dir.copy(desired); return; }
    dir.lerp(desired, maxAngle / ang);
    if (dir.lengthSq() < 1e-8) dir.copy(desired);
    dir.normalize();
}

export const missileDamage = world => Math.max(1, Math.round(RIVAL.mslDamage * world.enemyDamage()));

/**
 * 'hit' when it reaches its (not decoyed) target within RIVAL.mslFuse, 'out' when its life ran out or it left the
 * map, the ground or the ceiling, else null. A decoyed missile flies straight on until it runs out.
 */
export function stepAceMissile(m, dt, world) {
    m.life -= dt;
    m.speed = Math.min(RIVAL.mslMaxSpeed, m.speed + RIVAL.mslAccel * dt);
    const t = world.targetById(m.targetId, m.owner), p = m.position;
    // Its target's flares only spoof it in the terminal phase → timing matters, not spamming
    if (!m.decoyed && (!t || !t.alive || (t.local && world.gameOver) || (t.flares && p.distanceToSquared(t.position) < RIVAL.mslFlareRange ** 2))) m.decoyed = true;
    if (!m.decoyed && world.blocked?.(p, t.position)) m.decoyed = true; // its target went behind cover: the lock is lost (only a world with blocked)
    // Turn rate is capped: a hard break perpendicular to the missile makes it overshoot
    if (!m.decoyed) turnToward(m.dir, _to.subVectors(t.position, p).normalize(), RIVAL.mslTurnRate * dt);
    p.addScaledVector(m.dir, m.speed * dt);
    if (!m.decoyed && p.distanceToSquared(t.position) < RIVAL.mslFuse ** 2) return 'hit';
    const out = m.life <= 0 || p.y < groundLevel || p.y > (world.ceiling ?? ceilingLevel) || Math.abs(p.x) > MAP_BOUNDARY || Math.abs(p.z) > MAP_BOUNDARY;
    return out ? 'out' : null;
}
