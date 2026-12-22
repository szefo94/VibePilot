/** Enemy AI: movement, orbiting, targeting and firing for ground and air units. */
import { ELITE, HOSTILE_SHOOT_RANGE_SQ, MAP_BOUNDARY, ceilingLevel, groundLevel, hostileUnitShootingCooldownTime } from './config.js';
import { state } from './state.js';
import { _sv1, _sv2, _sv3, _wp } from './core/scratch.js';
import { plane } from './player/plane.js';
import { _fenceRegistry, airUnits, enemies, groundUnits } from './entities/registry.js';
import { fireHostileBullet, spawnEnemyBullet } from './combat/enemyBullets.js';
import { destroyLogicalEnemy } from './entities/airUnits.js';
import { refreshGroundUnitWorldPos } from './combat/damage.js';
import { bakePartBoxes } from './combat/partBoxes.js';
import { difficulty } from './core/settings.js';
import { updateRival, updateRivalSystem } from './entities/rival.js';
import { updateBoss, updateBossSystem } from './entities/bosses.js';
import { questBlips, updateQuests } from './game/quests.js';
import { onHook } from './game/hooks.js';
import { RULES } from './game/rules.js';

onHook('radarBlips', questBlips); // quest targets, items and the objective on the minimap


const _targetWorldPosition = new THREE.Vector3();
export function updateAI(dt) {
    // Enemy fighters — out-of-bounds despawns are collected and removed after the loop
    // (removal splices and respawns into `enemies`, which would skip the next fighter)
    const _despawnIds = [];
    enemies.forEach(e => {
        e.parts.forEach(p => p.position.addScaledVector(e.velocity, dt));
        e.boundingBox.makeEmpty();
        e.parts.forEach(p => { p.updateMatrixWorld(true); e.boundingBox.expandByObject(p); });
        if (e.label && e.parts.length > 0) {
            e.parts[0].getWorldPosition(_targetWorldPosition);
            e.label.sprite.position.copy(_targetWorldPosition).add(_sv2.set(0, e.hpOffsetY || 5, 0));
        }
        if (e.parts.length > 0 && (Math.abs(e.parts[0].position.x) > MAP_BOUNDARY || Math.abs(e.parts[0].position.z) > MAP_BOUNDARY)) _despawnIds.push(e.id);
    });
    for (const id of _despawnIds) destroyLogicalEnemy(id, { reward: false }); // recycling, not a kill
    // Ace rivals: missiles, respawns and warnings; each ace flies itself in the loop below
    updateRivalSystem(dt);
    updateBossSystem(dt); // Freaky mode: bosses, their shots and minions
    updateQuests(dt);     // Freaky mode: the quest plot that leads to them
    // Air units
    for (let i = airUnits.length - 1; i >= 0; i--) {
        const au = airUnits[i];
        if (!au) continue; // an earlier unit's mid-air collision removed two at once
        if (au.proxy) continue; // owned elsewhere (e.g. another player): its owner moves it and it never shoots from here
        if (au.hp <= 0) continue;
        if (au.isBossPart) continue; // moves with its boss (entities/bossPhases.js)
        if (au.think) { au.think(au, dt); continue; }      // brings its own behaviour (src/toybox/toys.js)
        if (au.isRival) { updateRival(au, dt); continue; } // own flight model and weapons (may remove itself)
        if (au.isBoss) { updateBoss(au, dt); continue; }   // Freaky mode boss (entities/bosses.js)
        if (au.velocity) {
            // Interceptor: steer toward player, track altitude
            if (au.isInterceptor && !state.isGameOver) {
                _sv1.copy(plane.position).sub(au.group.position);
                const _iTargetY = Math.max(groundLevel + 30, Math.min(ceilingLevel - 20, plane.position.y));
                _sv1.y = (_iTargetY - au.group.position.y) * 0.05;
                _sv1.normalize();
                if (au.elite) { // an elite weaves across its line, harder to lead a shot on
                    au.weave = (au.weave ?? 0) + ELITE.weaveRate * dt;
                    const side = Math.sin(au.weave) * ELITE.weave;
                    _sv1.set(_sv1.x - _sv1.z * side, _sv1.y, _sv1.z + _sv1.x * side).normalize();
                }
                _sv1.multiplyScalar(au.interceptSpeed);
                au.velocity.lerp(_sv1, 0.025 * dt);
            }
            au.group.position.addScaledVector(au.velocity, dt);
            _sv3.addVectors(au.group.position, au.velocity); au.group.lookAt(_sv3);
            if (Math.abs(au.group.position.x) > MAP_BOUNDARY * 0.85 || Math.abs(au.group.position.z) > MAP_BOUNDARY * 0.85) {
                const len = au.velocity.length();
                _sv3.set(-au.group.position.x, 0, -au.group.position.z).normalize().multiplyScalar(len);
                au.velocity.lerp(_sv3, 0.08);
            }
        } else if (au.orbitCenter) {
            au.orbitAngle += au.orbitSpeed * dt;
            au.group.position.set(
                au.orbitCenter.x + Math.cos(au.orbitAngle) * au.orbitRadius,
                au.orbitAltitude,
                au.orbitCenter.z + Math.sin(au.orbitAngle) * au.orbitRadius
            );
            au.group.rotation.y = -au.orbitAngle + Math.sign(au.orbitSpeed) * Math.PI / 2;
        }
        if (au.label) au.label.sprite.position.copy(au.group.position).add(_sv3.set(0, au.collisionRadius + 8, 0));
        // V9: rotor / spinner animation
        au.group.traverse(child => { if (child.userData.spinY) child.rotation.y += child.userData.spinY * dt; if (child.userData.spinZ) child.rotation.z += child.userData.spinZ * dt; });
        if (au.isHostile) {
            au.shootCooldown = Math.max(0, au.shootCooldown - dt);
            if (RULES.hostileFire && au.shootCooldown <= 0 && au.group.position.distanceToSquared(plane.position) < HOSTILE_SHOOT_RANGE_SQ) { // hostileFire off (multiplayer CTF): scenery
                _sv3.copy(au.group.position).add(_sv2.set(0, 2, 0));
                spawnEnemyBullet(_sv3, plane.position);
                au.shootCooldown = hostileUnitShootingCooldownTime * difficulty().enemyFireInterval * (au.fireInterval ?? 1);
            }
        }
    }
    // Ground units (§2.1 — bake hitboxes once at first visit; units are stationary so no per-frame update needed)
    groundUnits.forEach(u => {
        if (!u.userData.partBoxes) {
            u.userData.partBoxes = bakePartBoxes(u); // oriented boxes that turn with the unit (combat/partBoxes.js)
            u.userData._alive = true;
        }
        const _uwp = refreshGroundUnitWorldPos(u); // cached world position used by targeting/collision this frame
        if (u.userData.label) u.userData.label.sprite.position.copy(_uwp).add(_sv3.set(0, u.userData.hpOffsetY, 0));
        if (u.userData.turretPivot && u.userData.hp > 0) {
            const _tp = u.userData.turretPivot;
            _tp.getWorldPosition(_wp);
            const _tpDx = plane.position.x - _wp.x, _tpDz = plane.position.z - _wp.z;
            _tp.rotation.y = Math.atan2(_tpDx, _tpDz) - u.rotation.y; // yaw only
            if (u.userData.barrelPivot) {
                const _tpHorizDist = Math.sqrt(_tpDx * _tpDx + _tpDz * _tpDz);
                const _tpRawPitch = Math.atan2(plane.position.y - _wp.y, Math.max(1, _tpHorizDist));
                u.userData.barrelPivot.rotation.x = -Math.max(-Math.PI / 12, Math.min(Math.PI / 4, _tpRawPitch));
            }
        }
        if (u.userData.isHostile && u.userData.hp > 0) {
            u.userData.shootCooldown = Math.max(0, u.userData.shootCooldown - dt);
            if (RULES.hostileFire && u.userData.shootCooldown <= 0 && _uwp.distanceToSquared(plane.position) < HOSTILE_SHOOT_RANGE_SQ) {
                const _reg = u.userData.baseId ? _fenceRegistry[u.userData.baseId] : null;
                fireHostileBullet(u); u.userData.shootCooldown = (_reg?.alarmState ? 0.4 : 1) * hostileUnitShootingCooldownTime * difficulty().enemyFireInterval;
            }
        }
    });
}
