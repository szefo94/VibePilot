/** Collision math and per-frame collision resolution. */
import { TARGET_FPS } from '../config.js';
import { tr } from '../core/i18n.js';
import { copilot, pace } from '../player/copilot/mode.js';
import { KID, kids } from '../game/kids.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { _sv1 } from '../core/scratch.js';
import { _playCollectCyan, _playCollectGreen, _playCollectYellow, _playPlayerHit } from '../audio.js';
import { hpElement, scoreElement } from '../ui/dom.js';
import { plane, planePartBoxes, planeSphereRadius } from '../player/plane.js';
import { craft } from '../player/craft.js';
import { vehicle } from '../player/vehicle.js';
import { airUnits, bullets, collectibles, enemies, enemyBullets, groundUnits, markers, obstacles } from '../entities/registry.js';
import { constellations, corridors } from '../entities/names.js';
import { _gridBuild, _gridQuery } from './spatialGrid.js';
import { _enemyBulletPool } from './enemyBullets.js';
import { _dyingMarkers, createExplosion } from '../effects/effects.js';
import { sparkle } from '../effects/particles.js';
import { addShake } from '../effects/shake.js';
import { addToConqueredRow, showNotification } from '../ui/notifications.js';
import { _healPlayer, addXP } from '../game/progression.js';
import { triggerGameOver } from '../game/gameOver.js';
import { canDamageGround, groundUnitWorldPos } from './damage.js';
import { boxHitsPart, nearGroundUnit, nearPartBoxes } from './partBoxes.js';
import { pointsHit, segmentHits } from './hitShapes.js';
import { beginHits } from './hits.js';
import { showHitDirection } from '../ui/threats.js';
import { destroyAirUnit } from '../entities/airUnits.js';
import { runHooks } from '../game/hooks.js';
import { disposeOwned } from '../core/utils.js';
import { DEBUG_PARAMS } from '../debug/params.js';
import { roomHold, solidWorld } from '../world/solidWorld.js';
import { collectibleRadius, markerRadius, spawnSingleHoopWithMarker } from '../entities/collectibles.js';
import { TUBE_XP, _nearestTubeT, _tubeStatusEl, showTubeRibbon, tubeLocal, tubes } from '../entities/tubes.js';
const _tubeP = new THREE.Vector3(), _orbP = new THREE.Vector3();
import { _playerBulletPool } from './weapons.js';

const GOLD = [1, 0.8, 0.2], GREEN = [0.2, 1, 0.45], CYAN = [0.2, 0.8, 1], ORANGE = [1, 0.55, 0.15]; // pickup glints
// A bullet against the room's solids (D-08): the engine's result record and the spark's place
const _shotHit = { kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 }, _shotAt = new THREE.Vector3();
const BULLET_SOLID_R = 0.3;

// --- Collision Math ---
function pillarHitsBox(px, pz, pr, box) {
    const cx = Math.max(box.min.x, Math.min(box.max.x, px)), cz = Math.max(box.min.z, Math.min(box.max.z, pz));
    return (cx - px) ** 2 + (cz - pz) ** 2 < pr * pr;
}
function coneHitsSphere(apex, base, baseR, center, sphereR) {
    const ax = base.x - apex.x, ay = base.y - apex.y, az = base.z - apex.z;
    const h = Math.sqrt(ax * ax + ay * ay + az * az);
    const dx = ax / h, dy = ay / h, dz = az / h;
    const vx = center.x - apex.x, vy = center.y - apex.y, vz = center.z - apex.z;
    const t = vx * dx + vy * dy + vz * dz;
    if (t < -sphereR || t > h + sphereR) return false;
    const tc = Math.max(0, Math.min(h, t));
    const px = vx - t * dx, py = vy - t * dy, pz = vz - t * dz;
    return Math.sqrt(px * px + py * py + pz * pz) < baseR * tc / h + sphereR;
}

// Squared distance from point c to segment [a, b]
function segmentDistSq(a, b, c) {
    const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
    const lenSq = abx * abx + aby * aby + abz * abz;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((c.x - a.x) * abx + (c.y - a.y) * aby + (c.z - a.z) * abz) / lenSq)) : 0;
    const dx = a.x + abx * t - c.x, dy = a.y + aby * t - c.y, dz = a.z + abz * t - c.z;
    return dx * dx + dy * dy + dz * dz;
}
// Swept bullet test: the segment travelled since the last update, so fast bullets can't skip thin targets
const bulletDistSq = (b, c) => b.prevPosition ? segmentDistSq(b.prevPosition, b.position, c) : b.position.distanceToSquared(c);

// Return a player bullet to the pool. `landed(at, velocity)` of one that has it: what is seen where it strikes, not where it is spent
export function removeBullet(b, index) {
    if (b.life > 0) b.landed?.(b.position, b.velocity);
    if (!b.own && !vehicle()) craft.now?.hits?.gun?.(b.position);
    scene.remove(b); if (!b.own) _playerBulletPool.push(b); bullets.splice(index, 1);
}

/** What bullet `b` does to `u`: a few slow, hard shots (a beast's, a tank's) have a number of their own, `heavy`, for bosses and whoever has a lot of health. */
const BIG = 100, bite = (b, u) => (b.userData.heavy && (u.isBoss || u.isBossPart || u.maxHp > BIG) ? b.userData.heavy : b.userData.damage);

// The last hostile ace whose bullet or missile hit the player: { callsign, at } (at = state._gameElapsed, frames)
let lastAceHit = null;

/**
 * Apply damage to the player (spawn grace and ?invulnerable block it): HP, red flash, blink, hit arc toward
 * `source`, sound, game over at 0 HP. `attacker`: the ace that fired it, if any (the nemesis tally, career/nemesis.js).
 * Returns true when the hit ended the run.
 */
export function damagePlayer(amount, source, attacker = null) {
    if (state.isGameOver || state._graceTimer > 0 || DEBUG_PARAMS.invulnerable) return false;
    if (attacker?.callsign && !attacker.friendly) lastAceHit = { callsign: attacker.callsign, at: state._gameElapsed ?? 0 };
    if (copilot()) amount = Math.max(1, Math.round(amount * pace().hurt)); // hits are forgiven to whoever flies with the co-pilot
    if (kids()) amount = Math.max(1, Math.round(amount * KID.hurt));
    state.planeHP -= amount; hpElement.textContent = Math.max(0, state.planeHP);
    document.body.style.backgroundColor = '#500'; setTimeout(() => document.body.style.backgroundColor = '#111', 100);
    state._playerBlinkTimer = 45; // idea 3: plane red-emissive blink on damage
    showHitDirection(source);
    _playPlayerHit();
    addShake(0.3);
    if (state.planeHP <= 0) { triggerGameOver(); return true; }
    return false;
}

/**
 * The callsign of the ace that last hit the player, when that hit was within `windowFrames` (600 = 10 s) of now;
 * otherwise null. `consume`: forget it once read (a respawn starts a clean slate).
 */
export function lastAceAttacker(windowFrames = 600, consume = false) {
    const hit = lastAceHit;
    if (consume) lastAceHit = null;
    if (!hit) return null;
    return (state._gameElapsed ?? 0) - hit.at <= windowFrames ? hit.callsign : null;
}

// Scratch Box3 for plane pickup AABB (covers full wingspan, recomputed each resolveCollisions call)
const _planePickupBox = new THREE.Box3();
const _planeMarkerBox = new THREE.Box3();
// The player's plane, for collisions with aircraft: nose, tail, fin, wingtips and mid-wings (with radii), from its model
const PLANE_POINTS = [[0, 0, 0, 1.4], [0, 0, 3.2, 0.8], [0, 0.4, -2.4, 0.8], [0, 1.5, -2.3, 0.6], [5.6, -0.12, -0.2, 0.6], [-5.6, -0.12, -0.2, 0.6], [3, -0.12, 0.1, 0.8], [-3, -0.12, 0.1, 0.8]]
    .map(([x, y, z, r]) => [new THREE.Vector3(x, y, z), r]);
const _planePts = PLANE_POINTS.map(([, r]) => [new THREE.Vector3(), r]);
const AIR_REFRESH_SQ = 600 * 600;  // air units nearer than this get fresh world matrices each collision pass
const PLANE_REACH = planeSphereRadius * 4; // the plane's part boxes all lie within this of its position (wingspan)
const _ownPts = new WeakMap(); // a vehicle's body, as spheres in the world
function planePoints() {
    plane.updateMatrixWorld();
    const v = vehicle();
    if (v) {
        if (!_ownPts.has(v)) _ownPts.set(v, v.points.map(([, , , r]) => [new THREE.Vector3(), r]));
        const pts = _ownPts.get(v);
        v.points.forEach(([x, y, z], i) => pts[i][0].set(x, y, z).applyMatrix4(plane.matrixWorld));
        return pts;
    }
    PLANE_POINTS.forEach(([local], i) => _planePts[i][0].copy(local).applyMatrix4(plane.matrixWorld));
    return _planePts;
}
const _push = new THREE.Vector3();
let ramAt = -Infinity; // when running into a toy last cost health (state._gameElapsed)
/** A vehicle ran into a toy: its own answer (player/vehicle.js `touch`), else both are shoved apart and it hurts a little. */
function ram(v, au) {
    if (v.touch?.(au)) return;
    _push.subVectors(plane.position, au.group.position).setY(0);
    if (_push.lengthSq() < 1) _push.set(1, 0, 0);
    _push.normalize(); plane.position.addScaledVector(_push, 1.2); v.velocity.addScaledVector(_push, Math.max(0, 0.5 - v.velocity.dot(_push)));
    if (Math.abs(state._gameElapsed - ramAt) > 45) { ramAt = state._gameElapsed; damagePlayer(12, au.group.position); }
}
export function resolveCollisions() {
    // Held (world/solidWorld.js): between a world swap and its next placement the plane stands at the other world's coordinates —
    // no marker, pickup, tube wall, obstacle, unit or enemy bullet is tested against it, nor its own shots against anything (D-15)
    if (roomHold()) return;
    // Hit shapes use the parts' world matrices: fresh for this step near the plane, where its shots and its body are;
    // farther away the last render's are at most a frame old (and recomposing every boss part each step was costly)
    for (const au of airUnits) if (au.group.position.distanceToSquared(plane.position) < AIR_REFRESH_SQ) au.group.updateMatrixWorld(true);
    const planePts = planePoints();
    // Build plane AABB (union of all part boxes) expanded by collectible radius — covers full wingspan
    _planePickupBox.makeEmpty();
    planePartBoxes.forEach(pb => _planePickupBox.union(pb));
    _planeMarkerBox.copy(_planePickupBox).expandByScalar(markerRadius);
    _planePickupBox.expandByScalar(collectibleRadius);

    // Player vs Markers — full-plane AABB pickup (expanded by markerRadius for generous hitbox)
    for (let i = markers.length - 1; i >= 0; i--) {
        const m = markers[i];
        if (_planeMarkerBox.containsPoint(m.position)) {
            sparkle(m.position, GOLD);
            scene.remove(m); // yellow sphere disappears immediately (idea 2)
            markers.splice(i, 1);
            if (m.userData.hoopMesh) {
                // Remove from collision but leave in scene for blink-out animation (idea 2)
                obstacles.splice(obstacles.indexOf(m.userData.hoopMesh), 1);
                _dyingMarkers.push({ mesh: m.userData.hoopMesh, timer: 3 * TARGET_FPS });
            }
            state.score += 10; scoreElement.textContent = state.score; addXP(15);
            _playCollectYellow();
            const cid = m.userData.corridorId;
            if (cid && corridors[cid] && !corridors[cid].completed) {
                const cor = corridors[cid];
                cor.remaining--;
                const done = cor.remaining <= 0;
                if (done) {
                    cor.completed = true;
                    if (cor.axisLine) { scene.remove(cor.axisLine); cor.axisLine.geometry.dispose(); cor.axisLine.material.dispose(); cor.axisLine = null; }
                    showNotification(tr`◆ ${cor.name} — ALL RINGS  +75 XP`, true);
                    if (!state.isGameOver) { addXP(75); _healPlayer(30); } // G6
                    addToConqueredRow(tr`◆ ${cor.name}`, 'row3-scroll');
                } else {
                    showNotification(tr`◆ ${cor.name}  ${cor.total - cor.remaining}/${cor.total}`);
                }
            }
            spawnSingleHoopWithMarker();
        }
    }
    // Player vs Collectibles — full-plane AABB pickup (idea 3 fix)
    for (let i = collectibles.length - 1; i >= 0; i--) {
        const _col = collectibles[i];
        if (_planePickupBox.containsPoint(_col.position)) {
            const sid = _col.userData.constellationId;
            scene.remove(_col); collectibles.splice(i, 1);
            sparkle(_col.position, GREEN);
            state.score += 5; scoreElement.textContent = state.score; addXP(8);
            if (!state.isGameOver && state.planeHP < state.maxHP) { state.planeHP = Math.min(state.maxHP, state.planeHP + 5); hpElement.textContent = Math.max(0, state.planeHP); }
            _playCollectGreen();
            if (sid && constellations[sid] && !constellations[sid].completed) {
                const con = constellations[sid];
                con.remaining--;
                const collected = con.total - con.remaining;
                if (con.remaining <= 0) {
                    con.completed = true;
                    showNotification(tr`★ ${con.name} Constellation — COMPLETE  +50 XP`, true);
                    if (!state.isGameOver) { addXP(50); _healPlayer(15); } // G6
                    addToConqueredRow(tr`★ ${con.name}`, 'row2-scroll');
                } else {
                    showNotification(tr`★ ${con.name}  ${collected}/${con.total}`);
                }
            }
        }
    }
    // Player vs Tube collectibles (ideas 7-9)
    for (const tube of tubes) {
        if (tube.completed) continue;
        // Challenge tubes: only collect orbs while actively running (entered state)
        if (tube.isChallenge && tube.state !== 'entered') continue;
        for (let i = tube.collectibles.length - 1; i >= 0; i--) {
            const tc = tube.collectibles[i];
            if (_planePickupBox.containsPoint(tc.getWorldPosition(_orbP))) { // orbs ride their (moving) tube
                tc.removeFromParent(); disposeOwned(tc.geometry); tc.material.dispose();
                tube.collectibles.splice(i, 1);
                sparkle(_orbP, tube.isChallenge ? CYAN : ORANGE, 8);
                state.score += 5; scoreElement.textContent = state.score; addXP(10);
                _playCollectCyan();
                state._hitMarkerTimer = 9;
                if (tube.isChallenge) {
                    tube.inRunCollected++;
                    _tubeStatusEl.textContent = tr`${tube.name}  ${tube.inRunCollected} / ${tube.totalOrbs}`;
                } else if (tube.collectibles.length === 0) {
                    // Free tube: complete when all orbs collected
                    tube.completed = true;
                    scene.remove(tube.mesh); tube.geo.dispose(); tube.mesh.material.dispose();
                    if (!state.isGameOver) { addXP(TUBE_XP); state.score += TUBE_XP; scoreElement.textContent = state.score; _healPlayer(20); } // G6
                    showNotification(tr`⚡ ${tube.name} COMPLETE  +${TUBE_XP} XP`, true);
                    showTubeRibbon(tube.name);
                    addToConqueredRow(tr`⚡ ${tube.name}`, 'row4-scroll');
                }
            }
        }
    }
    // Challenge tube entry / exit / wall-collision logic
    let _inAnyChallengeTube = false, nearWall = null;
    for (const tube of tubes) {
        if (!tube.isChallenge || tube.completed || tube.state === 'done') continue;
        const { t, d } = _nearestTubeT(tube.curve, tubeLocal(tube, plane.position, _tubeP)); // in the tube's (moving) frame
        const inside   = d < tube.tubeRadius - planeSphereRadius;
        const nearEnd  = t < 0.12 || t > 0.88;
        // Put inside a tube by a (re)spawn: the tube ignores the plane until it has flown out of it
        if (tube.state === 'idle' && inside && state._graceTimer > 0) tube.ghost = true;
        if (tube.ghost) { if (!inside) tube.ghost = false; continue; }
        if (tube.state === 'idle') {
            if (inside && nearEnd) {
                // Valid entry through a cap
                tube.state    = 'entered';
                tube.entryT   = t < 0.5 ? 0 : 1;
                // Orbs collected on an earlier, aborted attempt stay collected and keep counting
                tube.inRunCollected = tube.totalOrbs - tube.collectibles.length;
                tube.wasInside = true;
                _inAnyChallengeTube = true;
                _tubeStatusEl.style.display = 'block';
                _tubeStatusEl.textContent   = tr`${tube.name}  ${tube.inRunCollected} / ${tube.totalOrbs}`;
            } else if (inside && !nearEnd) {
                // Flew in through the wall from outside — fatal
                triggerGameOver();
            } else if (!nearEnd && d < tube.tubeRadius + 45) nearWall = tube; // closing in on a solid wall: warn
        } else if (tube.state === 'entered') {
            if (inside) {
                tube.wasInside = true;
                _inAnyChallengeTube = true;
            } else {
                // Transition: just left the tube volume
                if (!nearEnd) {
                    // Exited through the wall — fatal
                    triggerGameOver();
                } else {
                    const exitEnd = t < 0.5 ? 0 : 1;
                    if (exitEnd !== tube.entryT) {
                        // Correct exit — score based on orb ratio
                        const ratio = tube.totalOrbs > 0 ? tube.inRunCollected / tube.totalOrbs : 0;
                        const xp    = Math.max(20, Math.round(TUBE_XP * ratio));
                        tube.state  = 'done'; tube.completed = true;
                        scene.remove(tube.mesh); tube.geo.dispose(); tube.mesh.material.dispose();
                        tube.collectibles.forEach(tc => { tc.removeFromParent(); disposeOwned(tc.geometry); tc.material.dispose(); });
                        tube.collectibles = [];
                        _tubeStatusEl.style.display = 'none';
                        if (!state.isGameOver) { addXP(xp); state.score += xp; scoreElement.textContent = state.score; _healPlayer(20); } // G6
                        const pct = Math.round(ratio * 100);
                        showNotification(tr`⚡ ${tube.name}  ${tube.inRunCollected}/${tube.totalOrbs} orbs (${pct}%)  +${xp} XP`, true);
                        showTubeRibbon(tube.name, xp);
                        addToConqueredRow(tr`⚡ ${tube.name}`, 'row4-scroll');
                    } else {
                        // Turned back — exit through same end resets run
                        tube.state = 'idle';
                        tube.wasInside = false;
                        _tubeStatusEl.style.display = 'none';
                        showNotification(tr`✕ ${tube.name} aborted`);
                    }
                }
            }
        }
    }
    if (!_inAnyChallengeTube) {
        _tubeStatusEl.style.display = nearWall ? 'block' : 'none';
        if (nearWall) _tubeStatusEl.textContent = tr`⚠ ${nearWall.name}: SOLID WALL — ENTER AT A GLOWING GATE`;
    }
    // Player vs World obstacles
    for (const o of obstacles) {
        if (o.userData.type === 'torus') continue;
        if (o.userData.type === 'pillar') {
            if (planePartBoxes.some(pb => pillarHitsBox(o.userData.pillarX, o.userData.pillarZ, o.userData.pillarRadius, pb))) { triggerGameOver(); break; }
        } else if (o.userData.type === 'stalactite' || o.userData.type === 'stalagmite') {
            if (coneHitsSphere(o.userData.coneApex, o.userData.coneBase, o.userData.coneBaseRadius, plane.position, planeSphereRadius)) { triggerGameOver(); break; }
        }
    }
    // Player vs Torus tube (§2.2 — use cached inverse matrix)
    if (!state.isGameOver) {
        for (const o of obstacles) {
            if (o.userData.type !== 'torus') continue;
            _sv1.copy(plane.position).applyMatrix4(o.userData.matrixWorldInverse);
            const { radius: R, tube } = o.geometry.parameters;
            const rho = Math.sqrt(_sv1.x * _sv1.x + _sv1.y * _sv1.y);
            if (Math.sqrt((rho - R) ** 2 + _sv1.z ** 2) < tube + planeSphereRadius) { triggerGameOver(); break; }
        }
    }
    // Player vs Ground units (§2.1 — oriented boxes baked once, combat/partBoxes.js)
    if (!state.isGameOver) {
        for (const u of groundUnits) {
            const boxes = u.userData.partBoxes;
            if (boxes && nearPartBoxes(boxes, plane.position, PLANE_REACH) && boxes.some(upb => planePartBoxes.some(ppb => boxHitsPart(ppb, upb)))) { triggerGameOver(); break; }
        }
    }
    // Spawn protection also covers mid-air contact (what flies into you, or what a spawn put you next to)
    const protectedSpawn = state._graceTimer > 0;
    if (!state.isGameOver && !protectedSpawn) {
        for (const e of enemies) {
            if (e.boundingBox && planePartBoxes.some(pb => pb.intersectsBox(e.boundingBox))) { triggerGameOver(); break; }
        }
    }
    if (!state.isGameOver && !protectedSpawn) {
        for (const au of airUnits) {
            if (au.hp > 0 && pointsHit(au.group, planePts)) { // nose, tail, fin and wingtips against its real shape
                if (vehicle()) { ram(vehicle(), au); if (state.isGameOver || state._playerDown) break; continue; } // shoved apart, or whatever it does
                // Direct impact: the other aircraft goes down too (a proxy is owned elsewhere: tell its owner)
                if (au.proxy) au.proxy.ram?.();
                else if (au.isBoss || au.isBossPart) { /* a boss shrugs it off */ }
                else { runHooks('unitHit', au, au.hp, 'missile'); if (au.isRival) au.crashed = true; au.hp = 0; destroyAirUnit(au, { reward: false }); }
                triggerGameOver(); break;
            }
        }
    }
    // Player vs Enemy Bullets (flares block damage)
    if (!state.isGameOver) {
        for (let i = enemyBullets.length - 1; i >= 0; i--) {
            const b = enemyBullets[i];
            const near = vehicle() ? planePts.some(([c, r]) => c.distanceToSquared(b.position) < (r + b.userData.collisionRadius) ** 2) : plane.position.distanceToSquared(b.position) < (planeSphereRadius + b.userData.collisionRadius) ** 2;
            if (near) {
                createExplosion(b.position, 0.3); // small impact spark
                scene.remove(b); _enemyBulletPool.push(b); enemyBullets.splice(i, 1);
                if (state.flareTimer > 0) continue; // flares deflect bullets
                if (damagePlayer(b.userData.damage, _sv1.copy(b.position).addScaledVector(b.velocity, -60), b.userData.shooter ?? null)) break; // arc toward the shooter
            }
        }
    }
    // Player Bullets vs Units (§2.3 — spatial grid reduces checks)
    _gridBuild();
    const sw = solidWorld(); // null on the islands: no branch below runs there
    for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i]; if (!b.parent) continue;
        // In a solid room furniture is cover (D-08): the path this step against the room, before any unit — bedding stops a bullet too
        if (sw) {
            const p0 = b.prevPosition ?? b.position;
            if (sw.solids.segment(p0.x, p0.y, p0.z, b.position.x, b.position.y, b.position.z, BULLET_SOLID_R, sw.now(), _shotHit) !== 0) {
                _shotAt.set(_shotHit.px, _shotHit.py, _shotHit.pz);
                if (b.landed || (craft.now?.hits?.gun && !vehicle())) b.position.copy(_shotAt); else createExplosion(_shotAt, 0.3); // small impact spark on the surface
                removeBullet(b, i);
                continue;
            }
        }
        let hit = false;
        // vs Enemies (no grid — enemy fighters scattered with bounding boxes)
        for (const e of enemies) {
            const part = e.parts.find(p => { const _cr = b.userData.collisionRadius + (p.userData.collisionRadius || 1); return p.userData.hp > 0 && bulletDistSq(b, p.position) < _cr * _cr; });
            if (!part) continue;
            removeBullet(b, i); hit = true;
            const hits = beginHits('bullet'); hits.damage(e, b.userData.damage, { part }); hits.finish();
            break;
        }
        if (hit) continue;
        // vs Air + Ground Units via spatial grid
        const nearby = _gridQuery(b.position.x, b.position.z, 100);
        for (const obj of nearby) {
            if (hit) break;
            // Air unit?
            if ('group' in obj) {
                const au = obj;
                if (au.hp <= 0 || au.friendly) continue; // allies don't stop the player's bullets
                // The bullet's path this step against the unit's real shape (combat/hitShapes.js)
                if (segmentHits(au.group, b.prevPosition ?? b.position, b.position, b.userData.collisionRadius + 0.4)) {
                    removeBullet(b, i); hit = true;
                    const hits = beginHits('bullet'), u = au.partNear?.(b.prevPosition ?? b.position, b.position, b.userData.collisionRadius + 0.4) ?? au; hits.damage(u, bite(b, u)); hits.finish(); // beside a boss's open part: the part
                }
            } else {
                // Ground unit — ineligible units (protected, bomb-only) don't stop bullets
                const u = obj;
                if (!canDamageGround(u, 'bullet')) continue;
                if (nearGroundUnit(u, b.position, b.userData.collisionRadius + 1, groundUnitWorldPos(u))) {
                    removeBullet(b, i); hit = true;
                    const hits = beginHits('bullet'); hits.damage(u, b.userData.damage); hits.finish();
                }
            }
        }
    }
}
