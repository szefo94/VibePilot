/**
 * Combat rules shared by single-player (src/combat) and the multiplayer server.
 *
 *   canDamageUnit(unit, weapon)   whether a ground unit can take damage from a weapon right now
 *   aimEnemyBullet(...)           direction of a hostile bullet: lead the target, then a random cone spread
 *
 * Pure functions over plain data and three.js math: the caller passes the random source, so single-player
 * keeps drawing from Math.random in the same order and the server uses its per-room generator (src/sim/rng.js).
 */
import { ENEMY_AIM_ACCURACY, enemyBulletSpeed } from '../config.js';

/**
 * Whether `weapon` ('bullet' | 'bomb' | 'missile' | 'napalm') can damage `unit` = { hp, bombOnly, protector }
 * (protector: null or { hp }): dead units take no damage, units with a living protector (airport turrets) are
 * immune, and hardened units (hangars) ignore everything except bombs and napalm.
 */
export function canDamageUnit(unit, weapon) {
    if (!(unit.hp > 0)) return false;
    if (unit.protector && unit.protector.hp > 0) return false;
    if (unit.bombOnly && weapon !== 'bomb' && weapon !== 'napalm') return false; // napalm burns buildings down
    return true;
}

/**
 * Unit direction from `from` for a hostile bullet aimed at a target at `targetPos` flying along +Z of
 * `targetQuat` at `targetSpeed`: lead by the bullet's travel time scaled by ENEMY_AIM_ACCURACY, then a cone
 * spread from exactly three rng() draws in x, y, z order. Writes into and returns `out` (Vector3); `from` and
 * `targetPos` are not modified, but must not alias `out`.
 */
export function aimEnemyBullet(from, targetPos, targetQuat, targetSpeed, rng, out) {
    const dist = Math.sqrt(from.distanceToSquared(targetPos));
    const travelTime = dist / enemyBulletSpeed;
    out.set(0, 0, 1).applyQuaternion(targetQuat)
        .multiplyScalar(targetSpeed * travelTime * ENEMY_AIM_ACCURACY)
        .add(targetPos);
    // Random cone spread — wider when accuracy is lower
    const spread = dist * (1 - ENEMY_AIM_ACCURACY) * 0.4;
    out.x += (rng() * 2 - 1) * spread;
    out.y += (rng() * 2 - 1) * spread * 0.5;
    out.z += (rng() * 2 - 1) * spread;
    return out.sub(from).normalize();
}
