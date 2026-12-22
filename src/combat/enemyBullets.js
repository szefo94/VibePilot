/** Pooled enemy bullets and hostile firing. */
import { ENEMY_BULLET_POOL_SIZE, enemyBulletDamage, enemyBulletLife, enemyBulletSpeed, hostileUnitShootingRange } from '../config.js';
import { difficulty } from '../core/settings.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { _sv1, _sv2, _up3 } from '../core/scratch.js';
import { _playEnemyShot } from '../audio.js';
import { panOf } from '../audio/where.js';
import { plane } from '../player/plane.js';
import { enemyBullets } from '../entities/registry.js';
import { muzzle } from '../effects/particles.js';
import { STREAK, streaks } from '../effects/shots.js';
import { keepDraws } from '../core/offSeed.js';
import { aimEnemyBullet } from '../sim/combatRules.js';

// --- Enemy Bullet Pool (§2.4) ---
function _createEnemyBullet() {
    const b = new THREE.Object3D(); // a point in the scene, drawn as a red streak (effects/shots.js)
    b.userData = { type: 'enemy_bullet', collisionRadius: 2.8, damage: 0, shooter: null };
    return b;
}
// A wrapper, not Math.random itself, so a probe that swaps Math.random at runtime still drives the aim
const _rand = () => Math.random();
export const _enemyBulletPool = [];
for (let i = 0; i < ENEMY_BULLET_POOL_SIZE; i++) _enemyBulletPool.push(_createEnemyBullet());
keepDraws(ENEMY_BULLET_POOL_SIZE * 3 + 2); // the three meshes each used to have, and their two materials (core/offSeed.js)
streaks(enemyBullets, STREAK.enemy, enemyBulletLife);
export function spawnEnemyBullet(fromPos, targetPos) {
    const b = _enemyBulletPool.pop() || _createEnemyBullet();
    // Save from position first — fromPos may alias a scratch vector used below
    b.position.copy(fromPos);
    const dist = Math.sqrt(fromPos.distanceToSquared(targetPos));
    // Predictive aim with a random cone spread (src/sim/combatRules.js): the player is the target; 3 draws
    aimEnemyBullet(b.position, targetPos, plane.quaternion, state.speed, _rand, _sv1);
    b.quaternion.setFromUnitVectors(_up3, _sv1);
    b.velocity = _sv1.clone().multiplyScalar(enemyBulletSpeed);
    b.life = enemyBulletLife; b.under = undefined; // a gun dug into a hillside: no strike before it is out
    b.userData.damage = Math.max(1, Math.round(enemyBulletDamage * difficulty().enemyDamage)); // Settings → Difficulty
    b.userData.shooter = null; // pooled: an ace sets itself after the spawn (entities/rival.js), nothing else does
    enemyBullets.push(b); scene.add(b);
    // V4: muzzle flash at barrel origin
    muzzle(fromPos);
    // Only play shot sound when enemy is close enough to hear (~half the shooting range)
    if (dist < hostileUnitShootingRange * 0.5) _playEnemyShot(1 - dist / (hostileUnitShootingRange * 0.5), panOf(b.position));
}
export function fireHostileBullet(u) {
    if (u.userData.turretPivot) {
        _sv2.set(0, 0, 4); u.userData.turretPivot.localToWorld(_sv2);
    } else {
        u.getWorldPosition(_sv2); _sv2.y += 5;
    }
    spawnEnemyBullet(_sv2, plane.position);
}
