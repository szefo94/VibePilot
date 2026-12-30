/**
 * Ace rival: a hostile aircraft with the player's flight model and weapon kit (gun bursts, paired homing missiles,
 * flares) that hunts the player across the whole map.
 *
 *   Ace Hunt (Settings, Shift+H)  the first ace launches RIVAL.firstDelay into the run, a stronger one
 *                                 RIVAL.respawnDelay after each kill
 *   Difficulty (Settings)         Easy / Normal / Hard also picks the ace tier — config.js RIVAL_SKILL, read live
 *   H                             spawn one ace now (debug / on demand)
 *
 * The brain and the missile are shared code (src/sim/ace.js, src/sim/aceMissile.js) that the multiplayer server
 * runs too. This module is their single-player adapter: `spWorld` gives them the game world (targets, terrain,
 * registries, settings) and does every side effect they ask for — meshes, bullets, explosions, labels, banners,
 * hooks — synchronously, at the same point the brain used to do it, so single-player plays exactly as before.
 *
 * The ace is an ordinary AirUnit in `airUnits`, so bullets, missiles, the lock-on reticle, the
 * spatial grid, the minimap and kill rewards work without changes. ai.js hands it to updateRival()
 * instead of the generic velocity/orbit movement.
 * Aces collide with other aircraft (both explode), gain XP from kills and markers (levels: HP, skill, full ammo)
 * and heal on collectibles. Farming aces (team bots) attack the enemy bases' units whenever no enemy pilot is close,
 * for XP: guns, plus bombs and napalm on ground units from a level run (the kill pays the bot, not the player).
 */
import { MAP_BOUNDARY, RIVAL, ceilingLevel, groundLevel } from '../config.js';
import { tr } from '../core/i18n.js';
import { state } from '../state.js';
import { scene } from '../core/scene.js';
import { _up3 } from '../core/scratch.js';
import { plane } from '../player/plane.js';
import { airUnits, collectibles, enemyBullets, groundUnits, markers, missiles } from './registry.js';
import { pointsHit } from '../combat/hitShapes.js';
import { missile as missileModel } from '../effects/projectileModels.js';
import { beginHits } from '../combat/hits.js';
import { canDamageGround, groundUnitWorldPos } from '../combat/damage.js';
import { createBombMesh, createCanisterMesh } from '../combat/resources.js';
import { flareSalvo } from '../effects/ordnanceFx.js';
import { spawnEnemyBullet } from '../combat/enemyBullets.js';
import { damagePlayer } from '../combat/collision.js';
import { createExplosion } from '../effects/effects.js';
import { createUnitLabel, updateUnitLabel } from '../ui/labels.js';
import { showNotification } from '../ui/notifications.js';
import { destroyAirUnit } from './airUnits.js';
import { difficulty, onSettingChange, rivalSkill, setSetting, settings } from '../core/settings.js';
import { RULES } from '../game/rules.js';
import { heightAt } from '../world/terrain.js';
import { aceGeo } from './models.js';
import { newLookMaterial } from '../core/skins.js';
import { aceLook } from './looks/aircraft.js';
import { markShared } from '../core/utils.js';
import { MISSILE_CLOSE, THREAT, reportThreat } from '../ui/threatTone.js';
import { runHooks } from '../game/hooks.js';
import { createAceMissile, missileDamage, stepAceMissile } from '../sim/aceMissile.js';
import { bombBlast, clampAmmo, createAce, rewardAce as rewardAceSim, skillOf, stepAce, stepAceBomb } from '../sim/ace.js';
import { ACE_CALLSIGNS } from '../career/catalog.js';
import { nemesis } from '../career/career.js';
import '../career/nemesis.js'; // the single-player nemesis: tally, radio callout, bonus (hooks only)
import { controls } from '../controls/controls.js';
import { withKeys } from '../controls/keyNames.js';
import { keyLabel } from '../controls/layoutLabel.js';

// --- Targets: who the aces hunt ----------------------------------------------------------------------------
// By default only the local player. Multiplayer's host adds the other players (setRivalTargets): an ace hunts the
// nearest living target, and hits on a remote one are handed to `remoteHit` (that player applies the damage).
const localTarget = {
    id: 'local', local: true, position: plane.position, quaternion: plane.quaternion,
    get speed() { return state.speed; }, get alive() { return !state.isGameOver && !state._playerDown; }, get flares() { return state.flareTimer > 0; },
};
let targetsFn = () => [localTarget], remoteHit = null, trafficFn = () => [];
/** targets(ace): [{ id, local, position, quaternion, speed, alive, flares }] that ace may hunt; onRemoteHit(targetId, damage, weapon, ace);
 *  traffic(): positions of other pilots to keep clear of (remote players, whatever their team). */
export function setRivalTargets(targets, onRemoteHit, traffic) { targetsFn = targets || (() => [localTarget]); remoteHit = onRemoteHit || null; trafficFn = traffic || (() => []); }
export const localRivalTarget = localTarget;
const targetById = (id, au) => targetsFn(au).find(t => t.id === id) || null;
/** Every ace in the air (multiplayer's host shares them with the other players). */
export const rivalList = () => rivals;

const CALLSIGNS = ACE_CALLSIGNS; // career/catalog.js: the same seven names, same order
const ENABLE_DELAY = 5 * 60; // Ace Hunt switched on mid-run (after firstDelay): launch this soon

// Module-private scratch (never pass these into spawnEnemyBullet — it uses the shared _sv* scratch)
const _tmp = new THREE.Vector3(), _tmp2 = new THREE.Vector3(), _hitA = new THREE.Vector3(), _hitB = new THREE.Vector3();

// Session bookkeeping
const rivals = [];          // every ace spawned and not yet reaped
const rivalMissiles = [];   // hostile homing missiles in flight
const aceBombs = [];        // { mesh, position, v, weapon, owner }: bombs and napalm dropped by farming aces
let activeRival = null, aceLevel = 0, acesDowned = 0, respawnTimer = RIVAL.firstDelay;
let blast = null;           // the hit batch of the bomb bursting right now (spWorld.unitHit)
const warnEl = document.getElementById('rival-warning');
let warnText = '', bannerEl = null;

onSettingChange((key, value) => {
    if (key === 'aceHunt' && value && !activeRival && state._gameElapsed >= RIVAL.firstDelay) respawnTimer = Math.min(respawnTimer, ENABLE_DELAY);
    if (key === 'difficulty') for (const r of rivals) clampAmmo(r.wpn, rivalSkill()); // a lower tier takes away missiles/flares at once
});

// --- The single-player world of the shared ace brain (src/sim/ace.js) ---------------------------------------

/** Enemy units a farming ace may attack, as stable entries (one per unit, so the ace keeps its pick). */
const farmEntries = new WeakMap();
function farmEntry(u, air) {
    let e = farmEntries.get(u);
    if (e) return e;
    e = air ? {
        ref: u, air: true,
        get id() { return u.id; }, get position() { return u.group.position; }, get quaternion() { return u.group.quaternion; },
        get speed() { return u.velocity ? u.velocity.length() : 0; },
        get collisionRadius() { return u.collisionRadius ?? u.userData?.collisionRadius; },
        get hostile() { return !u.isRival && !u.proxy && !u.friendly && !!u.isHostile; },
        alive: () => u.hp > 0 && airUnits.includes(u),
    } : {
        ref: u, air: false, quaternion: null, speed: 0,
        get id() { return u.userData.id; }, get position() { return groundUnitWorldPos(u); },
        get collisionRadius() { return u.collisionRadius ?? u.userData?.collisionRadius; },
        get hostile() { return !!u.userData.isHostile; },
        alive: weapon => canDamageGround(u, weapon),
    };
    farmEntries.set(u, e);
    return e;
}
const spPickups = { get collectibles() { return collectibles; }, get markers() { return markers; } };

const spWorld = {
    rng: () => Math.random(),          // a wrapper: a probe may replace Math.random at runtime
    tier: () => rivalSkill(),          // live: the difficulty setting switches every ace's tier at once
    enemyDamage: () => difficulty().enemyDamage,
    enemyFireInterval: () => difficulty().enemyFireInterval,
    heightAt,
    now: () => state._gameElapsed ?? 0,
    get gameOver() { return state.isGameOver; },
    targets: au => targetsFn(au),      // setRivalTargets() swaps this for multiplayer's pvp/coop/tdm hosts
    targetById,
    fallbackTarget: () => localTarget,
    *traffic(au) {
        for (const other of airUnits) if (other !== au && other.hp > 0 && !other.proxy && !other.isBossPart) yield other.group.position;
        if (!state.isGameOver && !state._playerDown) yield plane.position;
        yield* trafficFn();
    },
    incoming: () => missiles,
    pickups: () => spPickups,
    *farmUnits() {
        for (const u of groundUnits) yield farmEntry(u, false);
        for (const a of airUnits) if (!a.isBossPart) yield farmEntry(a, true);
    },
    decoy(m) { m.target = null; }, // projectiles.js "no target" branch flies it straight on
    onContact(au, t) { if (t.local && !au.quiet) banner(tr`⚠ ACE ${au.callsign.toUpperCase()} — VISUAL CONTACT`, 'alert'); },
    onFlares(au) {
        const from = { position: au.group.position, quaternion: au.group.quaternion, get speed() { return au.fl.speed; } };
        flareSalvo(() => (au.hp > 0 && !au.crashed ? from : null));
    },
    fireGun(au, t, muzzle, aim, damage) {
        au.firingAt = performance.now(); // multiplayer shows the ace's tracers
        if (t.local) {
            const n = enemyBullets.length;
            spawnEnemyBullet(muzzle, aim); // pooled mesh, muzzle flash, range-gated sound, flare deflection all come for free
            if (enemyBullets.length > n) {
                const b = enemyBullets[n];
                b.velocity.setLength(RIVAL.bulletSpeed + au.fl.speed); // player-grade muzzle velocity + own speed (1.2 can't catch a fleeing player)
                b.userData.damage = damage;
                b.userData.shooter = au; // the nemesis tally: who hit the player (career/nemesis.js)
            }
        } else if (t.unit) { // an enemy base's unit: hit roll, and the bot is paid for the kill
            if (Math.random() < 0.3 + 0.5 * skillOf(au, spWorld)) {
                const hits = beginHits('bullet', { shooter: au });
                hits.damage(t.unit.ref, damage);
                const { xp } = hits.finish();
                if (xp) rewardAce(au, Math.round(xp * RIVAL.farmXp));
            }
        } else if (!t.flares && Math.random() < 0.25 + 0.45 * skillOf(au, spWorld)) remoteHit?.(t.id, damage, 'gun', au); // aimed round: hit roll by skill
    },
    launchMissile,
    dropBomb(au, weapon, pos, vel) {
        const mesh = weapon === 'bomb' ? createBombMesh() : createCanisterMesh();
        mesh.position.copy(pos);
        scene.add(mesh);
        const v = vel.clone();
        aceBombs.push({ mesh, position: mesh.position, v, weapon, owner: au });
        runHooks('aceDropped', au, weapon, mesh.position, v);
    },
    unitHit(au, unit, damage, weapon) { blast?.damage(unit.ref, damage); },
    crash(au) { destroyAirUnit(au, { reward: !au.quiet }); }, // Ace Hunt: counts as the player's kill
    collide(au) {
        // its centre and wingtips against the other aircraft's real shape (combat/hitShapes.js)
        const pos = au.group.position, span = RIVAL.wingHalfSpan * 0.8;
        _tmp2.set(1, 0, 0).applyQuaternion(au.group.quaternion);
        const pts = [[pos, 4], [_hitA.copy(pos).addScaledVector(_tmp2, span), 2.5], [_hitB.copy(pos).addScaledVector(_tmp2, -span), 2.5]];
        for (const other of airUnits) {
            if (other === au || other.proxy || other.isBossPart || !(other.hp > 0)) continue;
            if (pointsHit(other.group, pts)) return other;
        }
        return null;
    },
    midAir(au, other) {
        if (other.isBoss) { au.crashed = true; destroyAirUnit(au, { reward: false }); return; } // into a boss: only the ace goes down
        midAir(au, other);
    },
    onChanged(au) { updateUnitLabel(au.label, au.hp); },
    onLevelUp(au) {
        au.label.level = au.level; au.label.maxHp = au.maxHp; updateUnitLabel(au.label, au.hp);
        runHooks('aceLevelUp', au);
    },
    onMoved(au) { au.label.sprite.position.copy(au.group.position).add(_tmp.set(0, RIVAL.collisionRadius + 8, 0)); },
};

// --- Public API -------------------------------------------------------------------------------

export function spawnRival() {
    if (!RULES.ace || state.isGameOver || state.awaitingStart) return null;
    aceLevel++;
    // The run's first ace in single-player is the pilot's nemesis, if there is one: a name only (career/nemesis.js)
    const foe = aceLevel === 1 && !RULES.respawn ? nemesis() : null;
    const callsign = foe ? foe.callsign : CALLSIGNS[(aceLevel - 1) % CALLSIGNS.length];
    const group = createRivalVisual();
    // Enter from the side of the map opposite the player, mid-altitude, nose toward the centre
    const ang = Math.atan2(plane.position.z, plane.position.x) + Math.PI + (Math.random() - 0.5);
    const r = MAP_BOUNDARY * RIVAL.spawnDist;
    group.position.set(Math.cos(ang) * r, (groundLevel + ceilingLevel) / 2 + 30, Math.sin(ang) * r);
    group.lookAt(_tmp.set(0, group.position.y, 0)); // lookAt points +Z at the target, same forward axis as the player
    scene.add(group);
    const tier = rivalSkill();
    const hp = Math.round(RIVAL.baseHp * tier.hp * (1 + RIVAL.hpPerAce * (aceLevel - 1)) * state.playerDamageMultiplier);
    const label = createUnitLabel(tr`ACE ${callsign}`, aceLevel, hp, hp, { marker: foe ? 'skull' : null }); scene.add(label.sprite);
    // the id is drawn here, at the same point as before the extraction (4 Math.random draws)
    const au = createAce({ id: THREE.MathUtils.generateUUID(), callsign, group, hp, xp: RIVAL.xpPerAce * aceLevel, level: aceLevel, tier, lastKnown: plane.position.clone() });
    au.label = label;
    if (foe) au.nemesis = true;
    airUnits.push(au); rivals.push(au); activeRival = au;
    banner(tr`☠ ACE ${callsign.toUpperCase()} (LV ${aceLevel} · ${tr(tier.label).toUpperCase()}) IS HUNTING YOU`, 'threat');
    runHooks('aceSpawned', au);
    return au;
}

/**
 * An ace outside Ace Hunt (e.g. multiplayer team bots): no banners, own level and colour. `waypoint`: where it flies
 * first — with `rally`, it takes no target on the way (bar a pilot right on top of it) until it gets there;
 * `patrol`: { center, radius } for the waypoints after that. `friendly` aces are on the
 * player's side: the player's weapons, lock-on and minimap treat them as allies. Returns the air unit.
 */
export function spawnAce({ callsign, level = 1, position, heading = 0, color, friendly = false, blipColor, xp = RIVAL.xpPerAce * level, waypoint = null, patrol = null, farms = false, rally = false }) {
    const group = createRivalVisual(color);
    group.position.copy(position); group.rotation.set(0, heading, 0);
    scene.add(group);
    const tier = rivalSkill(), hp = Math.round(RIVAL.baseHp * tier.hp * (1 + RIVAL.hpPerAce * (level - 1)));
    const label = createUnitLabel(callsign, level, hp, hp); scene.add(label.sprite);
    // quiet: no intel at spawn, so it patrols until something is spotted; waypoint (+ rally): e.g. multiplayer's flag;
    // patrol: { center: Vector3, radius } for later waypoints (default: the middle of the map); farms: attacks enemy units
    const au = createAce({ id: THREE.MathUtils.generateUUID(), callsign, group, hp, xp, level, tier, lastKnown: plane.position.clone(), waypoint, patrol, farms, rally, quiet: true });
    au.label = label;
    Object.assign(au, { friendly, isHostile: !friendly, blipColor, blipLabel: callsign });
    airUnits.push(au); rivals.push(au);
    return au;
}

/** The key that switches Ace Hunt, as the pilot has it bound (Shift + the spawn-an-ace key), for a notification: ' (Shift+H)', or '' when unbound. */
const aceKeyNote = () => { const code = controls().keys.aceSpawn?.[0]; return code ? tr` (Shift+${keyLabel(code)})` : ''; };

/** Shift+H (or the key bound to spawning an ace): flip the persisted Ace Hunt setting; switching it on mid-flight launches an ace at once. */
export function toggleRivalMode() {
    setSetting('aceHunt', !settings.aceHunt);
    showNotification(`${settings.aceHunt ? '☠ Ace Hunt on' : 'Ace Hunt off'}${aceKeyNote()}`, false, { local: true });
    if (settings.aceHunt && !activeRival) spawnRival();
}

/** For the HUD: the ace in the air (or null), and whether / when the next one launches. */
export function rivalStatus() {
    return { hunt: RULES.ace && settings.aceHunt, active: activeRival, nextIn: Math.max(0, respawnTimer / 60), downed: acesDowned, tier: rivalSkill() };
}
export const acesShotDown = () => acesDowned;
/** Hostile missiles in flight — minimap blips. */
export const rivalMissilesInFlight = () => rivalMissiles;

/** Once per updateAI(): missiles, death bookkeeping, Ace Hunt respawns, HUD warnings. */
export function updateRivalSystem(dt) {
    updateRivalMissiles(dt);
    updateAceBombs(dt);
    for (let i = rivals.length - 1; i >= 0; i--) {
        const r = rivals[i];
        if (airUnits.includes(r)) continue;
        rivals.splice(i, 1);
        runHooks('rivalDown', r);
        if (r.quiet) { /* team bots: whoever spawned them reports it */ } else if (r.crashed) { acesDowned++; banner(tr`✈ ACE ${r.callsign.toUpperCase()} CRASHED`, 'win'); }
        else if (r.hp <= 0) { acesDowned++; banner(tr`★ ACE ${r.callsign.toUpperCase()} SHOT DOWN  +${r.xpValue} XP`, 'win'); }
        if (r === activeRival) { activeRival = null; respawnTimer = RIVAL.respawnDelay; }
    }
    if (RULES.ace && settings.aceHunt && !activeRival && !state.isGameOver && (respawnTimer -= dt) <= 0) spawnRival();
    updateWarnings();
}

/** Per-frame brain + flight for one ace (src/sim/ace.js). Called from the airUnits loop in ai.js (may remove itself). */
export function updateRival(au, dt) {
    stepAce(au, dt, spWorld);
}

/** XP for an ace (kills, markers): each level adds HP, skill and a full load of ammo. */
export function rewardAce(au, xp) {
    rewardAceSim(au, xp, spWorld);
}

// --- Missiles, bombs, collisions ------------------------------------------------------------------

function launchMissile(au, side, t) {
    const m = missileModel(0xff2233, 'y'); // Y-aligned, oriented with setFromUnitVectors(_up3, dir)
    const anim = m.userData.animate;
    m.userData = Object.assign(createAceMissile(au, side, t.id, m.position), { animate: anim }); // src/sim/aceMissile.js
    m.quaternion.setFromUnitVectors(_up3, m.userData.dir);
    scene.add(m); rivalMissiles.push(m);
}

function updateRivalMissiles(dt) {
    for (let i = rivalMissiles.length - 1; i >= 0; i--) {
        const m = rivalMissiles[i], d = m.userData;
        d.animate?.((d.life - dt) * 0.05); // engine flicker (the life left after this step)
        const res = stepAceMissile(d, dt, spWorld);
        m.quaternion.setFromUnitVectors(_up3, d.dir);
        const hit = res === 'hit';
        if (hit) {
            const t = targetById(d.targetId, d.owner), damage = missileDamage(spWorld);
            if (t.local) damagePlayer(damage, m.position, d.owner); else remoteHit?.(t.id, damage, 'missile', d.owner);
        }
        if (res) { createExplosion(m.position, hit ? 0.6 : 0.3); scene.remove(m); rivalMissiles.splice(i, 1); }
    }
}

/** Falling bombs and napalm: on the ground or water they burst, damaging the ground units around (the ace is paid). */
function updateAceBombs(dt) {
    for (let i = aceBombs.length - 1; i >= 0; i--) {
        const b = aceBombs[i], p = b.position;
        const burst = stepAceBomb(b, dt, spWorld);
        if (b.v.lengthSq() > 1e-6) b.mesh.lookAt(_tmp.copy(p).add(b.v));
        if (!burst) continue;
        scene.remove(b.mesh); aceBombs.splice(i, 1);
        createExplosion(p, b.weapon === 'napalm' ? 1.6 : 1.2, b.weapon);
        blast = beginHits(b.weapon, { shooter: b.owner });
        bombBlast(b, spWorld);
        const { xp } = blast.finish();
        blast = null;
        if (xp) rewardAce(b.owner, Math.round(xp * RIVAL.farmXp));
        runHooks('aceImpact', b.weapon, p);
    }
}

/** Two aircraft met: both go down (no reward). Shared enemy units report it like a hit, so other players see it too. */
function midAir(au, other) {
    createExplosion(_tmp.lerpVectors(au.group.position, other.group.position, 0.5), 1.5);
    au.crashed = true;
    destroyAirUnit(au, { reward: false });
    if (other.isRival) other.crashed = true;
    else runHooks('unitHit', other, other.hp, 'missile'); // multiplayer co-op: the others destroy their copy
    other.hp = 0;
    destroyAirUnit(other, { reward: false });
}

// --- HUD ---------------------------------------------------------------------------------------

/** Centre-screen callout; a new one replaces the previous. kind: threat · alert · win (style.css .rival-banner). */
function banner(text, kind) {
    if (state.isGameOver) return;
    bannerEl?.remove();
    const el = bannerEl = document.createElement('div');
    el.className = `rival-banner ${kind}`;
    el.textContent = tr(text);
    document.body.appendChild(el);
    setTimeout(() => { el.remove(); if (bannerEl === el) bannerEl = null; }, 3500);
}

function setWarning(text) {
    if (text === warnText) return;
    warnText = text; warnEl.textContent = withKeys(tr(text)); warnEl.hidden = !text;
}

function updateWarnings() {
    // Only threats to this player: missiles after it, and aces locking on to it
    let missileDist = Infinity, lock = 0;
    for (const m of rivalMissiles) if (!m.userData.decoyed && m.userData.targetId === 'local') missileDist = Math.min(missileDist, m.position.distanceTo(plane.position));
    const lockTime = rivalSkill().mslLockTime || 1;
    for (const r of rivals) if (r.wpn.lock > 0 && r.ai.targetId === 'local') lock = Math.max(lock, r.wpn.lock / lockTime);
    const missile = missileDist < Infinity;
    setWarning(state.isGameOver ? '' : missile ? '⚠ MISSILE — FLARES [flares] / BREAK TURN' : lock > 0 ? '⚠ ACE LOCKING ON' : '');
    // The warning tone: slow beeps while an ace locks, fast once (almost) locked or a missile is up, solid when it's close
    reportThreat('aces', missile ? (missileDist < MISSILE_CLOSE ? THREAT.missile : THREAT.locked) : lock > 0.6 ? THREAT.locked : lock > 0 ? THREAT.locking : THREAT.none);
}

// --- Visual -----------------------------------------------------------------------------------

const aceMats = new Map(); // colour → kit material (shared by every ace in that colour)
/** The ace airframe (entities/models.js aceGeo) tinted dark red, or `color`, scaled up so it is hittable. */
export function createRivalVisual(color = 0x9a1a22) {
    if (!aceMats.has(color)) aceMats.set(color, markShared(newLookMaterial({ color }))); // never disposed with an ace
    const g = new THREE.Group();
    const look = aceLook();
    look.userData.boxes ??= aceGeo.userData.boxes; // it collides as the plain model does (the server has a copy of those boxes)
    g.add(new THREE.Mesh(look, aceMats.get(color)));
    g.scale.setScalar(RIVAL.scale);
    return g;
}
