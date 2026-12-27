/** Per-frame projectile updates: bullets, bombs, missiles, napalm, flares. */
import { MAP_BOUNDARY, MISSILE_ACCEL, MISSILE_DROP_PHASE, MISSILE_FINAL_SPEED, NAPALM_TICK_INTERVAL, bulletLife, gravity, groundLevel, missileAoERadius, missileDamage, missileHomingStr, napalmDamage, napalmRadius, waterLevel } from '../config.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { _sv1, _sv2, _up3 } from '../core/scratch.js';
import { airUnits, bombs, bullets, enemies, enemyBullets, groundUnits, missiles, napalmBombs, napalmPatches } from '../entities/registry.js';
import { napalmPatchRadius } from './resources.js';
import { _enemyBulletPool } from './enemyBullets.js';
import { createExplosion, updateExplosions } from '../effects/effects.js';
import { groundUnitWorldPos } from './damage.js';
import { nearGroundUnit } from './partBoxes.js';
import { shapeHits } from './hitShapes.js';
import { igniteAirUnit } from '../effects/fire.js';
import { gelLands, gelTrail, goesUnder, motorLights, napalmBurns, smokeTrail } from '../effects/ordnanceFx.js';
import { fxRandom } from '../core/offSeed.js';
import { craft } from '../player/craft.js';
import { vehicle } from '../player/vehicle.js';
const _bossAt = new THREE.Vector3();
/** What a craft's own weapon does where it lands (player/craft.js `hits`), or null: it blows up. */
const ownHit = weapon => (vehicle() ? null : craft.now?.hits?.[weapon] ?? null);
const BOMB_ON_BOSS = 2; // a bomb that bursts on a boss's body hits it twice as hard: the reward for flying over it
/** A live boss whose body (its hit shape) is within `r` of `p` — bombs and napalm strike bosses, not just the ground. */
const bossAt = (p, r) => { const at = au => au.hp > 0 && !au.friendly && shapeHits(au.group, p, r); return airUnits.find(au => au.isBossPart && !au.noLock && at(au)) ?? airUnits.find(au => au.type === 'boss' && at(au)) ?? null; }; // an open part of it first
import { beginHits } from './hits.js';
import { heightAt } from '../world/terrain.js';
import { solidWorld } from '../world/solidWorld.js';
import { losFrom } from '../sim/planeContact.js';
import { _damageFenceNear } from '../entities/fences.js';
import { LAUNCH_SCALE, _playerBulletPool } from './weapons.js';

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
/** A gob of gel moving at `v` bursts on a surface at (x, y, z), y the surface's height: a small patch of burning ground. */
function addNapalmPatch(x, y, z, v) {
    napalmPatches.push({ pos: new THREE.Vector3(x, y + NAPALM_PATCH_LIFT, z), life: 90, maxLife: 90, tick: 0, vTick: 10 * fxRandom(), patchR: napalmPatchRadius });
    gelLands(x, y, z, v, y <= waterLevel);
}

export function updateProjectiles(dt) {
    const sw = solidWorld(); // null on the islands: every room branch below is skipped there
    const edge = sw ? Infinity : MAP_BOUNDARY; // (a room has walls or hills of its own, and may be longer than the islands)
    // Player bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        (b.prevPosition || (b.prevPosition = new THREE.Vector3())).copy(b.position); // swept collision segment start
        b.position.addScaledVector(b.velocity, dt); b.life -= dt;
        craft.now?.shot?.fly?.(b, bulletLife - b.life);
        goesUnder(b); // dust or a spout where it goes in (visual: what it can hit is combat/collision.js's business)
        if (b.life <= 0 || Math.abs(b.position.x) > edge || Math.abs(b.position.z) > edge) {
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
            if (ownHit('bomb')) ownHit('bomb')(b.position); else createExplosion(b.position, 1.4, 'bomb'); // weapon-sized blast
            const R = b.userData.aoERadius, hits = beginHits('bomb'), rSq = R * R;
            for (const gu of groundUnits) if (groundUnitWorldPos(gu).distanceToSquared(b.position) < rSq) hits.damage(gu, b.userData.damage);
            // Air units by their centre; a boss (or, in multiplayer, the host's boss as the others see it) by its body, so a blast at its feet or on its back reaches it
            for (const au of airUnits) if (au === onBoss || (au.type === 'boss' || au.isBossPart ? au.hp > 0 && shapeHits(au.group, b.position, R) : au.group.position.distanceToSquared(b.position) < rSq)) hits.damage(au, b.userData.damage * (au === onBoss ? BOMB_ON_BOSS : 1));
            for (const en of enemies) if (en.parts.some(p => p.position.distanceToSquared(b.position) < rSq)) hits.damage(en, b.userData.damage);
            hits.finish();
            _damageFenceNear(b.position, b.userData.aoERadius); // F5
            scene.remove(b); bombs.splice(i, 1);
        } else if (b.position.y < groundLevel - 30) { scene.remove(b); bombs.splice(i, 1); }
    }
    if (state.bombCooldown > 0) state.bombCooldown -= dt;
    updateReloads(dt);
    if (state.flareTimer   > 0) state.flareTimer -= dt;
    // Missiles (§5.7)
    for (let i = missiles.length - 1; i >= 0; i--) {
        const m = missiles[i];
        if (sw) markPrev(m);
        if (m.dropPhase > 0) {
            // Drop phase — fall downward, no homing, slow speed
            m.dropPhase -= dt;
            if (!m.userData.thrown) m.velocity.y -= 0.045 * dt; // pull down
            if (!m.userData.thrown) m.scale.setScalar(Math.min(1, 1 - (1 - LAUNCH_SCALE) * m.dropPhase / MISSILE_DROP_PHASE));
        } else {
            const flame = m.userData.flame;
            if (m.userData.thrown) m.userData.thrown.trail?.(m.position); // no motor
            else if (!flame.visible) { flame.visible = true; m.scale.setScalar(1); motorLights(m.position, _sv2.copy(m.velocity).normalize()); }
            flame.scale.set(1, 2.6 + 1.2 * fxRandom(), 1);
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
        if (m.dropPhase <= 0 && !m.userData.thrown) smokeTrail(m, _sv1.copy(m.position).addScaledVector(_sv2, -3.2)); // from the nozzle
        const expired = m.life <= 0 || Math.abs(m.position.x) > edge || Math.abs(m.position.z) > edge;
        const groundHit = m.position.y <= surfaceAt(m.position) + 3 || (sw && roomHit(sw, m.prevPosition, m.position, MISSILE_SOLID_R)); // furniture bursts it like the ground
        // Collision check vs ground, air, enemies — remember the directly struck entity
        let struck = null;
        for (const u of groundUnits) {
            if (u.userData.hp > 0 && nearGroundUnit(u, m.position, 2, groundUnitWorldPos(u))) { struck = u; break; }
        }
        if (!struck) for (const au of airUnits) {
            if (au.hp > 0 && !au.friendly && shapeHits(au.group, m.position, 2.5)) { struck = au; break; }
        }
        if (struck?.partNear) struck = struck.partNear(_sv1.copy(m.position).sub(m.velocity), m.position, 2.5) ?? struck; // a guarded boss: the part it was flying at
        if (!struck) for (const en of enemies) {
            if (en.parts.some(p => p.userData.hp > 0 && m.position.distanceToSquared(p.position) < 12 * 12)) { struck = en; break; }
        }
        if (struck || groundHit || expired) {
            if (struck || groundHit) {
                // AoE damage: the directly struck unit is always hit (large units detonate missiles far from
                // their centre), others when their collision surface lies within missileAoERadius.
                // Deaths are applied after all scans — removal mutates the arrays being scanned.
                const dmg = Math.round(missileDamage * state.playerDamageMultiplier);
                if (m.userData.thrown && ownHit('missile')) ownHit('missile')(m.position); else createExplosion(m.position, 1.8);
                const inBlast = (pos, radius) => m.position.distanceTo(pos) - radius < missileAoERadius;
                const hits = beginHits('missile');
                for (const gu of groundUnits) if (gu === struck || inBlast(groundUnitWorldPos(gu), gu.userData.collisionRadius || 0)) hits.damage(gu, dmg);
                for (const au of airUnits) if (au === struck || (au.isBossPart ? shapeHits(au.group, m.position, missileAoERadius * 0.5) : inBlast(au.group.position, au.collisionRadius || 0))) hits.damage(au, dmg); // a boss's part: only from its own side
                for (const en of enemies) if (en === struck || en.parts.some(p => p.userData.hp > 0 && inBlast(p.position, p.userData.collisionRadius || 0))) hits.damage(en, dmg);
                hits.finish();
                _damageFenceNear(m.position, missileAoERadius * 0.5); // F5
            }
            scene.remove(m); missiles.splice(i, 1);
        }
    }
    // Napalm cluster orbs (§5.7) — scatter on drop, each creates a small fire patch on landing
    for (let i = napalmBombs.length - 1; i >= 0; i--) {
        const b = napalmBombs[i];
        if (sw) markPrev(b);
        b.velocity.y -= gravity * dt; b.position.addScaledVector(b.velocity, dt);
        if ((b.userData.trail -= dt) <= 0) { b.userData.trail = 7; gelTrail(b.position); }
        const onBoss = bossAt(b.position, 1.5);
        if (onBoss) { // splashes on a boss: it catches fire (effects/fire.js)
            igniteAirUnit(onBoss, b.position);
            createExplosion(b.position, 0.35);
            scene.remove(b); napalmBombs.splice(i, 1);
            continue;
        }
        // In a room an orb that touches something makes a patch only on an upward-facing surface (a desk top, the bedding, the
        // floor), at the contact's height; against a wall or an underside a flat disc would float, so the orb is simply gone (D-09)
        if (sw && roomHit(sw, b.prevPosition, b.position, NAPALM_SOLID_R)) {
            if (_hit.ny > NAPALM_FLOOR_NY) addNapalmPatch(_hit.px, _hit.py, _hit.pz, b.velocity);
            scene.remove(b); napalmBombs.splice(i, 1);
            continue;
        }
        if (b.position.y <= surfaceAt(b.position) + 0.8) {
            // Sit just above the surface the orb landed on (islet top or water), not below it
            addNapalmPatch(b.position.x, surfaceAt(b.position), b.position.z, b.velocity); // on the hillside or the water it hit
            scene.remove(b); napalmBombs.splice(i, 1);
        } else if (b.position.y < groundLevel - 30) { scene.remove(b); napalmBombs.splice(i, 1); }
    }
    // Napalm patches — tick damage over time (§5.7)
    for (let i = napalmPatches.length - 1; i >= 0; i--) {
        const p = napalmPatches[i];
        p.life -= dt; p.tick -= dt; p.vTick -= dt;
        const _pR = p.patchR || napalmRadius;
        if (p.vTick <= 0) { p.vTick = 10; napalmBurns(p.pos, _pR * 0.7); }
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
        if (p.life <= 0) napalmPatches.splice(i, 1);
    }
    // Enemy bullets
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i];
        b.position.addScaledVector(b.velocity, dt); b.life -= dt;
        goesUnder(b);
        if (b.life <= 0 || b.position.y < groundLevel || Math.abs(b.position.x) > edge || Math.abs(b.position.z) > edge) {
            scene.remove(b); _enemyBulletPool.push(b); enemyBullets.splice(i, 1);
        }
    }
    updateExplosions(dt); // §4.5
}
