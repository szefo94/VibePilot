/** Per-frame projectile updates: bullets, bombs, missiles, napalm, flares. */
import { MAP_BOUNDARY, MISSILE_ACCEL, MISSILE_FINAL_SPEED, NAPALM_DURATION, NAPALM_TICK_INTERVAL, gravity, groundLevel, missileAoERadius, missileDamage, missileHomingStr, napalmDamage, napalmRadius, waterLevel } from '../config.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { _sv1, _sv2, _up3 } from '../core/scratch.js';
import { airUnits, bombs, bullets, enemies, enemyBullets, flareParticles, groundUnits, missileTrailParticles, missiles, napalmBombs, napalmFireParticles, napalmPatches } from '../entities/registry.js';
import { _missileTrailGeo, _missileTrailMat, _napClusterPatchGeo, _napClusterR, _napalmFireGeo, _napalmFireMat, napalmPatchMat } from './resources.js';
import { _enemyBulletPool } from './enemyBullets.js';
import { createExplosion, updateExplosions } from '../effects/effects.js';
import { groundUnitWorldPos } from './damage.js';
import { nearGroundUnit } from './partBoxes.js';
import { shapeHits } from './hitShapes.js';
import { igniteAirUnit } from '../effects/fire.js';
const _bossAt = new THREE.Vector3();
const BOMB_ON_BOSS = 2; // a bomb that bursts on a boss's body hits it twice as hard: the reward for flying over it
/** A live boss whose body (its hit shape) is within `r` of `p` — bombs and napalm strike bosses, not just the ground. */
const bossAt = (p, r) => airUnits.find(au => au.type === 'boss' && au.hp > 0 && !au.friendly && shapeHits(au.group, p, r)) ?? null;
import { beginHits } from './hits.js';
import { heightAt } from '../world/terrain.js';
import { solidWorld } from '../world/solidWorld.js';
import { losFrom } from '../sim/planeContact.js';
import { disposeGroup } from '../core/utils.js';
import { _damageFenceNear } from '../entities/fences.js';
import { _playerBulletPool } from './weapons.js';

// Magazine reloads: an empty weapon refills to its (level-scaled) capacity when its reload timer runs out
const RELOADS = ['gun', 'bomb', 'missile', 'flare', 'napalm'].map(w => ({ ammo: `${w}Ammo`, max: `${w}MaxAmmo`, timer: `${w}ReloadTimer` }));
function updateReloads(dt) {
    for (const { ammo, max, timer } of RELOADS) {
        if (state[ammo] > 0) continue;
        state[timer] -= dt;
        if (state[timer] <= 0) { state[ammo] = state[max]; state[timer] = 0; }
    }
}

/** What a falling weapon hits at (x, z): the terrain, or the water surface over the sea. */
const surfaceAt = p => Math.max(heightAt(p.x, p.z), waterLevel);

// In a solid room (D-08, D-09) a falling or flying weapon also meets the furniture: the engine's result record, one for the file
const _hit = { kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 };
const MISSILE_SOLID_R = 1.5, NAPALM_SOLID_R = 0.8, NAPALM_PATCH_LIFT = 0.2, NAPALM_FLOOR_NY = 0.5;
/** True when the sphere of radius r moved from `prev` to `p` touched something in the room (any material), the contact left in `_hit`. */
const roomHit = (sw, prev, p, r) => sw.solids.segment(prev.x, prev.y, prev.z, p.x, p.y, p.z, r, sw.now(), _hit) !== 0;
/** Remember where a projectile was before this step moves it (the start of its swept segment). */
const markPrev = o => (o.prevPosition || (o.prevPosition = new THREE.Vector3())).copy(o.position);
/** A small fire patch on a surface at (x, y, z): y is the surface's height, the disc sits just above it. */
function addNapalmPatch(x, y, z) {
    const pm = new THREE.Mesh(_napClusterPatchGeo, napalmPatchMat.clone());
    pm.position.set(x, y + NAPALM_PATCH_LIFT, z);
    scene.add(pm);
    napalmPatches.push({ pos: pm.position, life: 90, maxLife: 90, tick: 0, vTick: 0, mesh: pm, patchR: _napClusterR });
}

export function updateProjectiles(dt) {
    const sw = solidWorld(); // null on the islands: every room branch below is skipped there
    // Player bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        (b.prevPosition || (b.prevPosition = new THREE.Vector3())).copy(b.position); // swept collision segment start
        b.position.addScaledVector(b.velocity, dt); b.life -= dt;
        // V5: update tracer endpoints
        if (b.tracer) {
            const _tp = b.tracer.geometry.attributes.position;
            _tp.setXYZ(0, b.position.x - b.velocity.x * 4, b.position.y - b.velocity.y * 4, b.position.z - b.velocity.z * 4);
            _tp.setXYZ(1, b.position.x, b.position.y, b.position.z);
            _tp.needsUpdate = true;
        }
        if (b.life <= 0 || Math.abs(b.position.x) > MAP_BOUNDARY || Math.abs(b.position.z) > MAP_BOUNDARY) {
            if (b.tracer) { scene.remove(b.tracer); b.tracer.geometry.dispose(); b.tracer = null; }
            scene.remove(b); _playerBulletPool.push(b); bullets.splice(i, 1);
        }
    }
    // Bombs
    for (let i = bombs.length - 1; i >= 0; i--) {
        const b = bombs[i];
        if (sw) markPrev(b);
        b.velocity.y -= gravity * dt; b.position.addScaledVector(b.velocity, dt);
        if (b.velocity.lengthSq() > 0.001) b.quaternion.setFromUnitVectors(_sv1.set(0, 0, 1), _sv2.copy(b.velocity).normalize());
        const onBoss = bossAt(b.position, b.userData.collisionRadius + 1.5); // a bomb that strikes a boss bursts on it
        if (onBoss || b.position.y <= surfaceAt(b.position) + b.userData.collisionRadius || (sw && roomHit(sw, b.prevPosition, b.position, b.userData.collisionRadius))) {
            createExplosion(b.position, 1.4); // weapon-sized blast
            const R = b.userData.aoERadius, hits = beginHits('bomb'), rSq = R * R;
            for (const gu of groundUnits) if (groundUnitWorldPos(gu).distanceToSquared(b.position) < rSq) hits.damage(gu, b.userData.damage);
            // Air units by their centre; a boss (or, in multiplayer, the host's boss as the others see it) by its body, so a blast at its feet or on its back reaches it
            for (const au of airUnits) if (au === onBoss || (au.type === 'boss' ? au.hp > 0 && shapeHits(au.group, b.position, R) : au.group.position.distanceToSquared(b.position) < rSq)) hits.damage(au, b.userData.damage * (au === onBoss ? BOMB_ON_BOSS : 1));
            for (const en of enemies) if (en.parts.some(p => p.position.distanceToSquared(b.position) < rSq)) hits.damage(en, b.userData.damage);
            hits.finish();
            _damageFenceNear(b.position, b.userData.aoERadius); // F5
            scene.remove(b); bombs.splice(i, 1);
        } else if (b.position.y < groundLevel - 30) { scene.remove(b); bombs.splice(i, 1); }
    }
    if (state.bombCooldown > 0) state.bombCooldown -= dt;
    updateReloads(dt);
    if (state.flareTimer   > 0) state.flareTimer -= dt;
    // Flare angel-wing particles
    for (let i = flareParticles.length - 1; i >= 0; i--) {
        const fp = flareParticles[i];
        fp.position.addScaledVector(fp.velocity, dt);
        fp.velocity.y -= 0.001 * dt; // negligible droop — stays spread
        fp.life -= dt;
        fp.material.opacity = Math.max(0, fp.life / fp.maxLife);
        if (fp.life <= 0) { scene.remove(fp); fp.material.dispose(); flareParticles.splice(i, 1); }
    }
    // Missiles (§5.7)
    for (let i = missiles.length - 1; i >= 0; i--) {
        const m = missiles[i];
        if (sw) markPrev(m);
        if (m.dropPhase > 0) {
            // Drop phase — fall downward, no homing, slow speed
            m.dropPhase -= dt;
            m.velocity.y -= 0.045 * dt; // pull down
        } else {
            // Cruise phase — speed ramp + homing
            m.speed = Math.min(MISSILE_FINAL_SPEED, m.speed + MISSILE_ACCEL * dt);
            // Cruising in a room: a target gone behind cover loses its lock and the missile flies straight on (D-08)
            if (sw && m.target && m.target.alive()) {
                _sv2.copy(m.velocity).normalize();
                const tp = m.target.pos();
                if (!losFrom(sw.solids, m.position.x, m.position.y, m.position.z, _sv2.x, _sv2.y, _sv2.z, tp.x, tp.y, tp.z, sw.now())) m.target = null;
            }
            if (m.target && m.target.alive()) {
                _sv1.subVectors(m.target.pos(), m.position).normalize().multiplyScalar(m.speed);
                m.velocity.lerp(_sv1, missileHomingStr * dt);
            } else {
                // No target: maintain direction at increasing speed
                _sv2.copy(m.velocity).normalize().multiplyScalar(m.speed);
                m.velocity.lerp(_sv2, 0.08 * dt);
            }
        }
        m.position.addScaledVector(m.velocity, dt);
        m.life -= dt;
        _sv2.copy(m.velocity).normalize();
        if (_sv2.length() > 0.001) m.quaternion.setFromUnitVectors(_up3, _sv2);
        // Trail particles
        m.trailTimer -= dt;
        if (m.trailTimer <= 0) {
            m.trailTimer = 2.5;
            const tp = new THREE.Mesh(_missileTrailGeo, _missileTrailMat.clone());
            tp.position.copy(m.position);
            tp.life = tp.maxLife = 20;
            missileTrailParticles.push(tp); scene.add(tp);
        }
        const expired = m.life <= 0 || Math.abs(m.position.x) > MAP_BOUNDARY || Math.abs(m.position.z) > MAP_BOUNDARY;
        const groundHit = m.position.y <= surfaceAt(m.position) + 3 || (sw && roomHit(sw, m.prevPosition, m.position, MISSILE_SOLID_R)); // furniture bursts it like the ground
        // Collision check vs ground, air, enemies — remember the directly struck entity
        let struck = null;
        for (const u of groundUnits) {
            if (u.userData.hp > 0 && nearGroundUnit(u, m.position, 2, groundUnitWorldPos(u))) { struck = u; break; }
        }
        if (!struck) for (const au of airUnits) {
            if (au.hp > 0 && !au.friendly && shapeHits(au.group, m.position, 2.5)) { struck = au; break; }
        }
        if (!struck) for (const en of enemies) {
            if (en.parts.some(p => p.userData.hp > 0 && m.position.distanceToSquared(p.position) < 12 * 12)) { struck = en; break; }
        }
        if (struck || groundHit || expired) {
            if (struck || groundHit) {
                // AoE damage: the directly struck unit is always hit (large units detonate missiles far from
                // their centre), others when their collision surface lies within missileAoERadius.
                // Deaths are applied after all scans — removal mutates the arrays being scanned.
                const dmg = Math.round(missileDamage * state.playerDamageMultiplier);
                createExplosion(m.position, 1.8); createExplosion(m.position); // missiles: large blast plus a core flash
                const inBlast = (pos, radius) => m.position.distanceTo(pos) - radius < missileAoERadius;
                const hits = beginHits('missile');
                for (const gu of groundUnits) if (gu === struck || inBlast(groundUnitWorldPos(gu), gu.userData.collisionRadius || 0)) hits.damage(gu, dmg);
                for (const au of airUnits) if (au === struck || inBlast(au.group.position, au.collisionRadius || 0)) hits.damage(au, dmg);
                for (const en of enemies) if (en === struck || en.parts.some(p => p.userData.hp > 0 && inBlast(p.position, p.userData.collisionRadius || 0))) hits.damage(en, dmg);
                hits.finish();
                _damageFenceNear(m.position, missileAoERadius * 0.5); // F5
            }
            scene.remove(m); disposeGroup(m); missiles.splice(i, 1); // frees the cloned exhaust material
        }
    }
    // Missile trail particles
    for (let i = missileTrailParticles.length - 1; i >= 0; i--) {
        const tp = missileTrailParticles[i];
        tp.life -= dt;
        tp.material.opacity = Math.max(0, (tp.life / tp.maxLife) * 0.75);
        if (tp.life <= 0) { scene.remove(tp); tp.material.dispose(); missileTrailParticles.splice(i, 1); }
    }
    // Napalm cluster orbs (§5.7) — scatter on drop, each creates a small fire patch on landing
    for (let i = napalmBombs.length - 1; i >= 0; i--) {
        const b = napalmBombs[i];
        if (sw) markPrev(b);
        b.velocity.y -= gravity * dt; b.position.addScaledVector(b.velocity, dt);
        const onBoss = bossAt(b.position, 1.5);
        if (onBoss) { // splashes on a boss: it catches fire (effects/fire.js)
            igniteAirUnit(onBoss, b.position);
            createExplosion(b.position, 0.35);
            scene.remove(b); b.material.dispose(); napalmBombs.splice(i, 1);
            continue;
        }
        // In a room an orb that touches something makes a patch only on an upward-facing surface (a desk top, the bedding, the
        // floor), at the contact's height; against a wall or an underside a flat disc would float, so the orb is simply gone (D-09)
        if (sw && roomHit(sw, b.prevPosition, b.position, NAPALM_SOLID_R)) {
            if (_hit.ny > NAPALM_FLOOR_NY) addNapalmPatch(_hit.px, _hit.py, _hit.pz);
            scene.remove(b); b.material.dispose(); napalmBombs.splice(i, 1);
            continue;
        }
        if (b.position.y <= surfaceAt(b.position) + 0.8) {
            // Sit just above the surface the orb landed on (islet top or water), not below it
            addNapalmPatch(b.position.x, surfaceAt(b.position), b.position.z); // on the hillside or the water it hit
            scene.remove(b); b.material.dispose(); napalmBombs.splice(i, 1);
        } else if (b.position.y < groundLevel - 30) { scene.remove(b); b.material.dispose(); napalmBombs.splice(i, 1); }
    }
    // Napalm patches — tick damage over time (§5.7)
    for (let i = napalmPatches.length - 1; i >= 0; i--) {
        const p = napalmPatches[i];
        p.life -= dt; p.tick -= dt; p.vTick -= dt;
        const _pMaxLife = p.maxLife || NAPALM_DURATION;
        const _pR = p.patchR || napalmRadius;
        p.mesh.material.opacity = 0.45 * Math.max(0, p.life / _pMaxLife);
        // Spawn fire tongues: cluster patches get 1 particle per 14 frames, full patches get 4 per 7 frames
        const _vInterval = p.patchR ? 14 : 7;
        if (p.vTick <= 0) {
            p.vTick = _vInterval;
            for (let f = 0; f < (p.patchR ? 1 : 4); f++) {
                const angle = Math.random() * Math.PI * 2;
                const r = Math.sqrt(Math.random()) * _pR;
                const nfp = new THREE.Mesh(_napalmFireGeo, _napalmFireMat.clone());
                nfp.position.set(p.pos.x + Math.cos(angle) * r, p.pos.y + 0.3, p.pos.z + Math.sin(angle) * r);
                nfp.velocity = new THREE.Vector3(0, 0.07 + Math.random() * 0.09, 0);
                nfp.life = nfp.maxLife = (p.patchR ? 10 : 18) + Math.random() * 12;
                napalmFireParticles.push(nfp); scene.add(nfp);
            }
        }
        if (p.tick <= 0) {
            p.tick = NAPALM_TICK_INTERVAL;
            const dmg = Math.max(1, Math.round(napalmDamage * (p.patchR ? 0.05 : 1) * state.playerDamageMultiplier));
            const rSq = _pR * _pR;
            const hits = beginHits('napalm'); // burning ground only
            for (const gu of groundUnits) if (groundUnitWorldPos(gu).distanceToSquared(p.pos) < rSq) hits.damage(gu, dmg);
            hits.finish();
            // A boss standing or wading in the fire catches it
            _bossAt.set(p.pos.x, p.pos.y + 2, p.pos.z);
            for (const au of airUnits) if (au.type === 'boss' && au.hp > 0 && !au.friendly && shapeHits(au.group, _bossAt, _pR)) igniteAirUnit(au, _bossAt);
        }
        if (p.life <= 0) { scene.remove(p.mesh); p.mesh.material.dispose(); napalmPatches.splice(i, 1); }
    }
    // Napalm fire particle animation
    for (let i = napalmFireParticles.length - 1; i >= 0; i--) {
        const nfp = napalmFireParticles[i];
        nfp.position.addScaledVector(nfp.velocity, dt);
        nfp.life -= dt;
        const t = nfp.life / nfp.maxLife;           // 1→0 as it dies
        const s = Math.sin(t * Math.PI);             // bell curve: 0 → peak → 0
        nfp.scale.setScalar(s * 1.8 + 0.2);
        nfp.material.opacity = Math.min(1, s * 1.5);
        if (nfp.life <= 0) { scene.remove(nfp); nfp.material.dispose(); napalmFireParticles.splice(i, 1); }
    }
    // Enemy bullets
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i];
        b.position.addScaledVector(b.velocity, dt); b.life -= dt;
        if (b.life <= 0 || b.position.y < groundLevel || Math.abs(b.position.x) > MAP_BOUNDARY || Math.abs(b.position.z) > MAP_BOUNDARY) {
            scene.remove(b); _enemyBulletPool.push(b); enemyBullets.splice(i, 1);
        }
    }
    updateExplosions(dt); // §4.5
}
