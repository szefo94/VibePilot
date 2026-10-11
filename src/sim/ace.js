/**
 * The ace brain: an aircraft with the player's flight model and weapon kit (gun bursts, paired homing missiles,
 * flares, and for farming aces bombs and napalm) that hunts its targets. Shared by single-player
 * (src/entities/rival.js, the Ace Hunt ace and multiplayer's host-run team bots) and the multiplayer server.
 *
 *   createAce(opts)              a new ace's state (the caller makes the body and the id)
 *   stepAce(ace, dt, world)      one step: sensors, decisions, flight, hard limits, weapons
 *   rewardAce(ace, xp, world)    XP; each level adds HP, skill and a full load of ammo (HP and skill up to world.levelCap)
 *   skillOf(ace, world)          reaction/aim quality of its tier, growing with its level
 *   clampAmmo(w, tier)           keep magazines within a tier's (tier changed mid-fight)
 *   stepAceBomb(bomb, dt, world) a falling bomb or napalm canister → true once it bursts on the ground or water
 *   bombBlast(bomb, world)       the burst's damage to the ground units around it, through world.unitHit
 *
 * Sensors: the ace attacks only what it has seen — a target inside the tier's visualRange and the forward sight
 * cone (or very close) — and keeps it while it stays within trackFactor × visualRange. Until then an Ace Hunt ace
 * gets a rough radar ping every scanInterval, flies to the area and searches; a quiet ace (team bot) patrols
 * instead. Hurt or out of ammo, it patrols towards pickups. Farming aces attack enemy units when no enemy pilot
 * is close.
 *
 * Pure: no DOM, rendering, audio, settings or registries, and no state between calls — everything the ace
 * knows of the world comes through `world`, each caller's adapter (single-player: rival.js spWorld; server:
 * the room's sim):
 *
 *   rng()                    random source in [0, 1); drawn in the same order as the old rival.js Math.random
 *   tier(ace)                its RIVAL_SKILL tier (single-player: the live difficulty setting; server: per bot)
 *   enemyDamage() · enemyFireInterval()   difficulty multipliers
 *   heightAt(x, z) · now() (frames, for pickup cooldowns) · gameOver
 *   targets(ace)             [{ id, local?, unit?, position, quaternion, speed, alive, flares }] it may hunt
 *   targetById(id, ace)      one of those, or null · fallbackTarget(ace)  optional stand-in when none is seen
 *   traffic(ace)             Iterable<Vector3>: aircraft and pilots to keep clear of (the attacked one is skipped
 *                            when it is the same position object as its target's)
 *   incoming(ace)            [{ position, velocity, dropPhase }]: missiles that may be after it
 *   pickups()                { collectibles, markers }: items with .position
 *   farmUnits()              Iterable of { id, air, hostile, position, quaternion?, speed?, collisionRadius?,
 *                            alive(weapon) }: enemy units for a farming ace (keep entries stable per unit)
 *   Synchronous callbacks, at the points the old rival.js did the same:
 *   decoy(m) · onContact(ace, target) · onFlares(ace) · fireGun(ace, target, muzzle, aim, damage) ·
 *   launchMissile(ace, side, target) · dropBomb(ace, weapon, position, velocity) · unitHit(ace, unit, damage, weapon) ·
 *   crash(ace) · collide(ace) → other | null · midAir(ace, other) · onChanged(ace) · onLevelUp(ace) · onMoved?(ace)
 *   levelCap?                optional (D-09): the level its HP and skill stop growing at; levels keep counting.
 *                            The multiplayer room sim sets it for capped modes; single-player's spWorld never does, so its
 *                            numbers and rng draws are unchanged
 *   arena?                   optional { outsideSoft(p), inward(p, out) }: a smaller play area (multiplayer CTF) — past its
 *                            soft line the ace bends its heading back inside, as it does at the map edge. Absent in
 *                            single-player and TDM: without world.arena the brain runs exactly the instructions it did
 *                            and draws no rng value more
 *   volume?                  optional { ceiling, groundMargin, ceilingMargin, patrolY, avoid(p, fwd, aheadUnits, des),
 *                            blocked(a, b) }: a room with a roof of its own and solid things in it (the multiplayer bedroom).
 *                            ceiling replaces ceilingLevel in the altitude limit and the roof; groundMargin and ceilingMargin
 *                            replace RIVAL's; patrolY is the height its own patrol waypoints are drawn around; avoid bends the
 *                            desired heading `des` away from what lies within aheadUnits along `fwd` (it must not normalise);
 *                            blocked(a, b) → true when something solid lies between two points: such a target is not newly
 *                            seen and no missile lock builds on it. Only the multiplayer bedroom room sets world.volume;
 *                            single-player and the islands never do, so without it the brain runs exactly the instructions it
 *                            did and draws no rng value more
 * Vectors passed to callbacks are scratch: copy them, never keep them.
 */
import { MAP_BOUNDARY, RIVAL, acceleration, bombAoERadius, bombDamage, ceilingLevel, deceleration, gravity, groundLevel, maxPitchRate, maxRollRate, maxSpeed, maxYawRate, minSpeed, napalmDamage, napalmRadius, rotAccel, waterLevel } from '../config.js';
import { MathUtils, Quaternion, Vector3 } from '../../three.module.min.js';

const WORLD_UP = new Vector3(0, 1, 0);
const STILL = new Quaternion();
/** Stand-in target when nothing is seen and the world has no fallback: never alive, never written to. */
const NO_TARGET = Object.freeze({ id: null, local: false, unit: null, position: new Vector3(), quaternion: STILL, speed: 0, alive: false, flares: false });

// Per-call scratch (only valid inside one stepAce call; never handed out except as documented above)
const _fwd = new Vector3(), _pFwd = new Vector3(), _pVel = new Vector3(), _toP = new Vector3();
const _des = new Vector3(), _loc = new Vector3(), _aim = new Vector3(), _muzzle = new Vector3();
const _tmp = new Vector3(), _tmp2 = new Vector3(), _qInv = new Quaternion();

/**
 * A new ace. `group`: its body (Object3D, +Z forward); `id`: from the caller (single-player draws a UUID at the
 * old point); `tier`: for the first magazines; `lastKnown`: where it starts searching. `quiet` (a team bot): no
 * radar, patrols until it sees something. `waypoint`: its first leg — with `rally`, it takes no target on the way
 * (bar a pilot right on top of it) until it gets there; `patrol`: { center, radius } for later waypoints;
 * `farms`: attacks enemy units for XP when no enemy pilot is close.
 */
export function createAce({ id, callsign, group, hp, xp, level = 1, tier, lastKnown = new Vector3(), waypoint = null, patrol = null, farms = false, rally = false, quiet = false }) {
    const ace = {
        // AirUnit contract (entities/contract.js) — 'fighter' so minimap/reticle treat it like one
        id, type: 'fighter', group, hp, maxHp: hp,
        collisionRadius: RIVAL.collisionRadius, xpValue: xp,
        isHostile: true, baseId: null, label: null, shootCooldown: 0, userData: { baseId: null },
        wingHalfSpan: RIVAL.wingHalfSpan, wingR: RIVAL.wingRadius, wingType: 'q',
        velocity: new Vector3(), // kept current for anyone reading it
        // Ace-only
        isRival: true, callsign, crashed: false, level, quiet,
        fl: { speed: maxSpeed * 0.8, pitchRate: 0, rollRate: 0, yawRate: 0 },
        wpn: {
            gunAmmo: RIVAL.gunAmmo, gunReload: 0, gunCd: 60, burstLeft: 0,
            mslAmmo: tier.mslAmmo, mslReload: 0, mslCd: RIVAL.mslCooldown, lock: 0,
            flareAmmo: tier.flareAmmo, flareReload: 0, flareTimer: 0,
            bombs: RIVAL.bombs, napalm: RIVAL.napalm, bombReload: RIVAL.bombReload, bombCd: 0,
        },
        ai: {
            mode: 'hunt', timer: 0, react: 0, evadeCd: 0, scan: 0, sinceFix: quiet ? RIVAL.searchTime : 0, contact: false,
            waypoint: waypoint ? waypoint.clone() : null, rally: waypoint && rally ? waypoint.clone() : null,
            lastKnown, lastVel: new Vector3(), breakDir: new Vector3(),
        },
        patrol, farms,
    };
    return ace;
}

/**
 * The level its stats grow with: its level, held at world.levelCap when the world sets one (D-09: a multiplayer match
 * caps the in-match boost at level 3). Single-player's spWorld sets no cap, so this is exactly ace.level ?? 1 there.
 */
const statLevel = (ace, world) => Math.min(ace.level ?? 1, world.levelCap ?? Infinity);

/** Reaction/aim quality for its tier; grows with its level (up to world.levelCap). The flight envelope is the tier's, not the skill's. */
export function skillOf(ace, world) {
    const t = world.tier(ace);
    return Math.min(t.skillMax, t.skill + t.skillPerAce * (statLevel(ace, world) - 1));
}

// --- Targets ---------------------------------------------------------------------------------------

/** The target the ace can see: keeps a spotted one while in tracking range, else the nearest newly spotted, else null. */
function acquire(ace, range, world) {
    const pos = ace.group.position, cur = ace.ai.targetId != null ? world.targetById(ace.ai.targetId, ace) : null;
    if (cur && cur.alive && cur.position.distanceTo(pos) < range * RIVAL.trackFactor) return cur;
    const cosCone = Math.cos(RIVAL.sightCone);
    let best = null, bestD = Infinity;
    for (const t of world.targets(ace)) {
        if (!t.alive) continue;
        _tmp.subVectors(t.position, pos);
        const d = _tmp.length();
        if (d > range || d >= bestD) continue;
        if (d > RIVAL.nearAwareness && _fwd.dot(_tmp.divideScalar(d)) < cosCone) continue; // behind or beside: not seen
        if (world.volume?.blocked(pos, t.position)) continue; // behind something solid: not seen (only a room with world.volume)
        best = t; bestD = d;
    }
    ace.ai.targetId = best ? best.id : null;
    return best;
}

/** Radar intel for an Ace Hunt ace: the nearest target it may hunt, or null. */
function nearestTarget(ace, world) {
    let best = null, bestD = Infinity;
    for (const t of world.targets(ace)) {
        const d = t.alive ? t.position.distanceToSquared(ace.group.position) : Infinity;
        if (d < bestD) { bestD = d; best = t; }
    }
    return best;
}

// --- The step ----------------------------------------------------------------------------------------

/** Per-frame brain + flight for one ace (dt in 60 fps frames). May end with world.crash or world.midAir. */
export function stepAce(ace, dt, world) {
    const { ai, fl, wpn, group } = ace, pos = group.position, tier = world.tier(ace);
    _fwd.set(0, 0, 1).applyQuaternion(group.quaternion);
    // Rallying (a fresh team bot on its way to the flag): only a pilot right on top of it is fought; nothing else
    if (ai.rally && Math.hypot(pos.x - ai.rally.x, pos.z - ai.rally.z) < RIVAL.rallyRadius) ai.rally = null;
    let target = acquire(ace, ai.rally ? RIVAL.nearAwareness : tier.visualRange, world);
    if (ace.farms && !ai.rally && (!target || target.position.distanceTo(pos) > tier.visualRange * RIVAL.farmPilotRange)) target = farmTarget(ace, world) ?? target;
    const alive = !!target && !(target.local && world.gameOver);
    const T = target || world.fallbackTarget?.(ace) || NO_TARGET;
    _pFwd.set(0, 0, 1).applyQuaternion(T.quaternion);
    _pVel.copy(_pFwd).multiplyScalar(T.speed);
    _toP.subVectors(T.position, pos);
    const dist = _toP.length();

    // 1. Sensors — a seen target is tracked continuously; otherwise Ace Hunt gets a rough radar ping
    ai.sinceFix += dt; ai.scan -= dt;
    if (alive) { ai.lastKnown.copy(T.position); ai.lastVel.copy(_pVel); ai.sinceFix = 0; }
    else if (!ace.quiet && ai.scan <= 0) {
        ai.scan = tier.scanInterval;
        const t = nearestTarget(ace, world);
        if (t && t.position.y > groundLevel + RIVAL.radarFloor) {
            ai.lastKnown.copy(t.position).add(_tmp.set(world.rng() - 0.5, 0, world.rng() - 0.5).multiplyScalar(2 * RIVAL.pingError));
            ai.lastVel.set(0, 0, 0); ai.sinceFix = 0;
        }
    }
    if (alive && !ai.contact) world.onContact?.(ace, T);
    ai.contact = alive;
    tickWeapons(wpn, dt, world.tier(ace));
    if ((ai.pickupScan = (ai.pickupScan ?? 0) - dt) <= 0) { ai.pickupScan = 10; usePickups(ace, world); }

    // 2. Decide: engage (target in sight) · hunt (flying to where it was seen / pinged) · patrol · evade (timed break)
    ai.timer -= dt; ai.react -= dt; ai.evadeCd -= dt;
    checkThreats(ace, T, dist, alive, world);
    if (ai.mode === 'evade' && ai.timer <= 0) ai.evadeCd = RIVAL.evadeCooldown;
    if (ai.mode !== 'evade' || ai.timer <= 0) ai.mode = alive ? 'engage' : ai.sinceFix < RIVAL.searchTime ? 'hunt' : 'patrol';

    // 3. Where the nose should point
    if (ai.mode === 'evade') _des.copy(ai.breakDir);
    else if (ai.mode === 'engage' && bombRun(ace, T)) _des.set(_toP.x, 0, _toP.z);                       // level run over the target
    else if (ai.mode === 'engage' && T.unit && !T.unit.air && dist < RIVAL.strafeBreak) _des.set(_fwd.x, 0.7, _fwd.z); // strafing run: pull out in time
    else if (ai.mode === 'engage') leadPoint(ace, T, dist, _des).sub(pos);
    else if (ai.mode === 'hunt') _des.copy(ai.lastKnown).addScaledVector(ai.lastVel, Math.min(ai.sinceFix, 240)).sub(pos);
    else _des.copy(patrolPoint(ace, world)).sub(pos);
    if (_des.lengthSq() < 1e-6) _des.copy(_fwd);
    _des.normalize();
    avoidTraffic(ace, T, _des, world);
    applySafety(ace, _des, world);

    // 4. Fly — same rate limits, rotational acceleration and throttle constants as the player
    const offBore = _fwd.angleTo(_toP);
    setThrottle(ace, T, dist, offBore, dt, world);
    steer(ace, _des, dt, world);
    _fwd.set(0, 0, 1).applyQuaternion(group.quaternion);
    pos.addScaledVector(_fwd, fl.speed * dt);
    ace.velocity.copy(_fwd).multiplyScalar(fl.speed);
    group.updateMatrixWorld(true);
    world.onMoved?.(ace);

    // 5. Same hard limits that end the player's run: ground, ceiling, map edge
    const vol = world.volume, ceil = vol?.ceiling ?? ceilingLevel; // a room with world.volume has its own ceiling
    if (pos.y > ceil - 2) pos.y = ceil - 2; // the same altitude limit as the player
    if (pos.y < world.heightAt(pos.x, pos.z) + 1.5 || Math.abs(pos.x) > MAP_BOUNDARY || Math.abs(pos.z) > MAP_BOUNDARY) {
        ace.crashed = true;
        world.crash(ace);
        return;
    }
    // Mid-air collision with any other aircraft (the world's hit test): the world decides who goes down
    const other = world.collide(ace);
    if (other) { ace.crashed = true; world.midAir(ace, other); return; }

    // 6. Weapons
    if (alive && ai.mode === 'engage' && bombRun(ace, T)) tryBombRelease(ace, T, world);
    if (alive && ai.mode === 'engage') { fireGuns(ace, T, dist, world); if (!T.unit) updateMissileLock(ace, T, dist, offBore, dt, world); else wpn.lock = 0; } // units: guns only
    else wpn.lock = 0;
}

// --- Flight ------------------------------------------------------------------------------------------

// Largest rate from which the ace can still stop on target with rotAccel (bang-bang braking curve)
const ACE_ROT_ACCEL = rotAccel * RIVAL.rotAccelScale;
const rateFor = (err, max) => Math.sign(err) * Math.min(max, Math.sqrt(2 * ACE_ROT_ACCEL * Math.abs(err)) * 0.85);
const approach = (rate, target, dt) => rate + MathUtils.clamp(target - rate, -ACE_ROT_ACCEL * dt, ACE_ROT_ACCEL * dt);

function steer(ace, des, dt, world) {
    const fl = ace.fl, g = ace.group;
    _qInv.copy(g.quaternion).invert();
    _loc.copy(des).applyQuaternion(_qInv);           // desired direction in the ace's frame (+Z nose, +Y canopy)
    const offBore = Math.acos(MathUtils.clamp(_loc.z, -1, 1));
    const pitchErr = -Math.atan2(_loc.y, _loc.z);    // +rotateX = nose down
    const yawErr = Math.atan2(_loc.x, _loc.z);       // +rotateY = nose toward +X
    let rollErr;
    if (offBore < RIVAL.fineAimAngle) {
        // Fine aim: pitch/yaw do the work, roll back toward wings-level
        _tmp.copy(WORLD_UP).applyQuaternion(_qInv);
        rollErr = -Math.atan2(_tmp.x, _tmp.y);
    } else {
        // Big turn: bank so the target sits above the canopy, then the pitch pull does the turning
        const phi = Math.atan2(_loc.x, _loc.y);
        rollErr = Math.abs(phi) > 2.6 ? 0 : -phi;    // target almost straight "below": push instead of a slow 180° roll
    }
    const k = world.tier(ace).rateScale; // lower tiers fly a softer envelope than the player's
    fl.pitchRate = approach(fl.pitchRate, rateFor(pitchErr, maxPitchRate * k), dt);
    fl.rollRate  = approach(fl.rollRate,  rateFor(rollErr,  maxRollRate * k),  dt);
    fl.yawRate   = approach(fl.yawRate,   rateFor(yawErr * RIVAL.yawAuthority, maxYawRate * k), dt);
    g.rotateX(fl.pitchRate * dt); g.rotateZ(fl.rollRate * dt); g.rotateY(fl.yawRate * dt); // same order as flight.js
}

function setThrottle(ace, T, dist, offBore, dt, world) {
    const fl = ace.fl, top = maxSpeed * world.tier(ace).speedScale;
    let target = top;
    if (ace.ai.mode === 'engage' && !world.gameOver) {
        if (offBore > RIVAL.cornerAngle) target = top * RIVAL.cornerSpeed;                    // rates are per frame → slower = tighter turn
        else if (dist < RIVAL.parkRange && offBore < 0.5) target = Math.min(top, Math.max(T.speed, maxSpeed * 0.35)); // on the six: match speed, don't overshoot
    }
    if (fl.speed < target - 0.005) fl.speed = Math.min(target, fl.speed + acceleration * dt);
    else if (fl.speed > target + 0.005) fl.speed = Math.max(minSpeed, fl.speed - deceleration * dt);
}

/** Keep clear of the world's traffic — except a pilot being attacked: steer away from anything within RIVAL.separation. */
function avoidTraffic(ace, T, des, world) {
    const pos = ace.group.position, sepSq = RIVAL.separation ** 2, attacking = ace.ai.mode === 'engage' && !T.unit ? T.position : null;
    _tmp2.set(0, 0, 0);
    for (const p of world.traffic(ace)) {
        if (p === attacking) continue; // a pilot it attacks: closes in (a unit: keeps clear)
        _tmp.subVectors(pos, p);
        const dSq = _tmp.lengthSq();
        if (dSq < sepSq && dSq > 1e-6) _tmp2.addScaledVector(_tmp, (sepSq - dSq) / (sepSq * Math.sqrt(dSq))); // stronger the closer it is
    }
    if (_tmp2.lengthSq() > 0) des.addScaledVector(_tmp2, 1.5).normalize();
}

/** Bend the desired heading away from the floor, ceiling and map edge (look-ahead), and back inside the world's arena when it has one. */
function applySafety(ace, des, world) {
    const p = ace.group.position, vol = world.volume; // vol: only a room with solids of its own sets it
    _tmp.set(0, 0, 1).applyQuaternion(ace.group.quaternion);
    const ahead = ace.fl.speed * 60 * RIVAL.safetyLookahead, yAhead = p.y + _tmp.y * ahead;
    // Floor: the terrain under the ace, halfway and all the way along its look-ahead (its gentle pitch rate needs room)
    const floor = Math.max(world.heightAt(p.x, p.z), world.heightAt(p.x + _tmp.x * ahead / 2, p.z + _tmp.z * ahead / 2), world.heightAt(p.x + _tmp.x * ahead, p.z + _tmp.z * ahead)) + (vol?.groundMargin ?? RIVAL.groundMargin), roof = (vol?.ceiling ?? ceilingLevel) - (vol?.ceilingMargin ?? RIVAL.ceilingMargin);
    if (p.y < floor || yAhead < floor) des.y = Math.max(des.y, _tmp.y < -0.2 ? 0.9 : 0.5); // diving: pull harder
    else if (p.y > roof || yAhead > roof) des.y = Math.min(des.y, -0.3);
    const lim = MAP_BOUNDARY * RIVAL.boundaryFrac;
    if (Math.abs(p.x) > lim || Math.abs(p.z) > lim) des.lerp(_tmp2.set(-p.x, 0, -p.z).normalize(), 0.6);
    if (world.arena && world.arena.outsideSoft(p)) des.lerp(world.arena.inward(p, _tmp2), 0.6); // only a multiplayer arena room sets world.arena
    vol?.avoid(p, _tmp, ahead, des); // away from the solids ahead; _tmp is still the nose (the lines above write _tmp2 only)
    des.normalize();
}

// --- Tactics -----------------------------------------------------------------------------------------

/** Where to point for guns: bullet-time lead inside ~gun range, a short pursuit lead beyond it. */
function leadPoint(ace, T, dist, out) {
    if (dist > RIVAL.gunRange * 1.5) return out.copy(T.position).addScaledVector(_pVel, RIVAL.pursuitLead);
    const v = RIVAL.bulletSpeed + ace.fl.speed;
    out.copy(T.position).addScaledVector(_pVel, dist / v);
    const t = out.distanceTo(ace.group.position) / v; // one refinement pass
    return out.copy(T.position).addScaledVector(_pVel, t);
}

function checkThreats(ace, T, dist, seen, world) {
    const { ai, wpn } = ace, pos = ace.group.position;
    // Missiles past their drop phase and heading at the ace. While the ace's flares burn they lose lock.
    let inbound = null;
    const detSq = RIVAL.flareDetectRange ** 2;
    for (const m of world.incoming(ace)) {
        if (m.dropPhase > 0) continue;
        _tmp.subVectors(pos, m.position);
        if (_tmp.lengthSq() > detSq) continue;
        if (_tmp.normalize().dot(_tmp2.copy(m.velocity).normalize()) < 0.8) continue;
        if (wpn.flareTimer > 0) world.decoy(m); // decoyed: the world flies it straight on
        else inbound = m;
    }
    if (ai.react > 0) return;                    // decisions run on a reaction clock, not every frame
    const tier = world.tier(ace);
    ai.react = tier.reactInterval;
    const reacts = world.rng() < skillOf(ace, world);
    if (inbound) {
        if (wpn.flareAmmo > 0 && wpn.flareTimer <= 0 && reacts) popFlares(ace, world);
        if (ai.mode !== 'evade' && (tier.evades || reacts)) startBreak(ace, _tmp.subVectors(pos, inbound.position).normalize(), 90, false, world);
        return;
    }
    if (!seen) return; // the rest reacts to the target it can see
    // Head-on merge / ram avoidance
    if (dist < 35 || (dist < 90 && !T.unit && _fwd.dot(_pFwd) < -0.5)) {
        startBreak(ace, _tmp.subVectors(pos, T.position).normalize(), 40, true, world);
        return;
    }
    // The target's nose is on the ace inside gun range → break turn
    if (tier.evades && !T.unit && ai.mode !== 'evade' && ai.evadeCd <= 0 && dist < RIVAL.gunRange && reacts) { // units don't aim like pilots
        _tmp.subVectors(pos, T.position).normalize();
        if (_pFwd.dot(_tmp) > Math.cos(RIVAL.threatCone)) {
            startBreak(ace, _tmp, RIVAL.breakTime[0] + world.rng() * (RIVAL.breakTime[1] - RIVAL.breakTime[0]), false, world);
        }
    }
}

/** Turn perpendicular to the threat line so the shooter's nose can't follow; random side, a little climb/dive. */
function startBreak(ace, threatDir, frames, away, world) {
    const ai = ace.ai;
    ai.breakDir.crossVectors(threatDir, WORLD_UP);
    if (ai.breakDir.lengthSq() < 1e-4) ai.breakDir.set(1, 0, 0);
    ai.breakDir.normalize().multiplyScalar(world.rng() < 0.5 ? 1 : -1);
    if (away) ai.breakDir.add(threatDir);
    ai.breakDir.y += (world.rng() - 0.5) * 0.6;
    ai.breakDir.normalize();
    ai.mode = 'evade'; ai.timer = frames;
}

function popFlares(ace, world) {
    const w = ace.wpn;
    w.flareTimer = RIVAL.flareDuration;
    if (--w.flareAmmo <= 0) w.flareReload = RIVAL.flareReload;
    world.onFlares?.(ace);
}

// --- Weapons -----------------------------------------------------------------------------------------

function tickWeapons(w, dt, tier) {
    w.gunCd -= dt; w.mslCd -= dt; w.bombCd -= dt; w.flareTimer = Math.max(0, w.flareTimer - dt);
    if ((w.bombs < RIVAL.bombs || w.napalm < RIVAL.napalm) && (w.bombReload -= dt) <= 0) {
        w.bombReload = RIVAL.bombReload; w.bombs = Math.min(RIVAL.bombs, w.bombs + 1); w.napalm = Math.min(RIVAL.napalm, w.napalm + 1);
    }
    if (w.gunAmmo <= 0 && (w.gunReload -= dt) <= 0) w.gunAmmo = RIVAL.gunAmmo;
    if (w.mslAmmo <= 0 && tier.mslAmmo > 0 && (w.mslReload -= dt) <= 0) w.mslAmmo = tier.mslAmmo;
    if (w.flareAmmo <= 0 && tier.flareAmmo > 0 && (w.flareReload -= dt) <= 0) w.flareAmmo = tier.flareAmmo;
}

/** Keep magazines within `tier`'s (the tier changed mid-fight). */
export function clampAmmo(w, tier) {
    w.mslAmmo = Math.min(w.mslAmmo, tier.mslAmmo); w.flareAmmo = Math.min(w.flareAmmo, tier.flareAmmo);
    if (!tier.mslAmmo) w.lock = 0;
}

/** A round of the burst when there is a firing solution; the world fires it (bullet, or a hit roll). */
function fireGuns(ace, T, dist, world) {
    const w = ace.wpn;
    if (w.gunAmmo <= 0 || w.gunCd > 0 || dist > RIVAL.gunRange) return;
    leadPoint(ace, T, dist, _aim);
    _tmp.subVectors(_aim, ace.group.position);
    _fwd.set(0, 0, 1).applyQuaternion(ace.group.quaternion);
    const size = T.unit ? (T.unit.collisionRadius ?? 0) * 0.5 : 0; // units are big: a looser solution
    if (_fwd.angleTo(_tmp) > Math.atan2(RIVAL.aimTolerance + size, dist) + 0.02) { w.burstLeft = 0; return; } // no solution
    if (w.burstLeft <= 0) w.burstLeft = RIVAL.burst;
    const spread = (1 - skillOf(ace, world)) * dist * RIVAL.aimSpread;
    _aim.x += (world.rng() - 0.5) * spread; _aim.y += (world.rng() - 0.5) * spread; _aim.z += (world.rng() - 0.5) * spread;
    const damage = Math.max(1, Math.round(RIVAL.gunDamage * world.tier(ace).gunDamage * world.enemyDamage()));
    ace.group.localToWorld(_muzzle.set(0, 0, 3.2));
    world.fireGun(ace, T, _muzzle, _aim, damage);
    w.burstLeft--;
    if (--w.gunAmmo <= 0) w.gunReload = RIVAL.gunReload;
    w.gunCd = w.burstLeft > 0 ? RIVAL.gunInterval : RIVAL.burstPause * world.enemyFireInterval();
}

/** Missiles need the target held in a cone for mslLockTime — the HUD shows "ACE LOCKING" meanwhile (the tell). */
function updateMissileLock(ace, T, dist, offBore, dt, world) {
    const w = ace.wpn;
    const ok = w.mslAmmo > 0 && w.mslCd <= 0 && dist > RIVAL.mslRangeMin && dist < RIVAL.mslRangeMax && offBore < RIVAL.mslLockCone
        && !world.volume?.blocked(ace.group.position, T.position); // no lock through something solid (only a room with world.volume)
    w.lock = ok ? w.lock + dt : Math.max(0, w.lock - 2 * dt);
    if (!ok || w.lock < world.tier(ace).mslLockTime) return;
    w.lock = 0; w.mslCd = RIVAL.mslCooldown;
    if (--w.mslAmmo <= 0) w.mslReload = RIVAL.mslReload;
    world.launchMissile(ace, 1, T); world.launchMissile(ace, -1, T); // paired, from the wingtips — like the player's
}

// --- Farming: enemy units for XP, with guns, bombs and napalm ---------------------------------------------

/** The nearest enemy unit a gun can hurt (re-chosen every second), as a target, or null. */
function farmTarget(ace, world) {
    const ai = ace.ai, pos = ace.group.position, live = f => f && f.alive;
    if (live(ai.farm) && (ai.farmScan = (ai.farmScan ?? 0) - 1) > 0) return ai.farm;
    ai.farmScan = 60;
    let best = null, bestD = RIVAL.farmRange ** 2;
    for (const u of world.farmUnits()) {
        if (!u.hostile) continue;
        let d;
        if (u.air) {
            if (!u.alive('bullet')) continue;
            d = u.position.distanceToSquared(pos) * 1.7; // aircraft are harder prey: a little further down the list
        } else {
            if (!(u.alive('bullet') || (hasBombs(ace) && u.alive('bomb')))) continue; // hangars: bombs only
            d = u.position.distanceToSquared(pos) * (hasBombs(ace) ? 0.36 : 1); // with bombs aboard, ground targets first
        }
        if (d < bestD) { bestD = d; best = u; }
    }
    if (!best) return (ai.farm = null);
    if (ai.farm?.unit === best) return ai.farm;
    const unit = best;
    return (ai.farm = {
        id: `unit:${unit.id}`, local: false, unit, flares: false,
        position: unit.position, quaternion: unit.quaternion ?? STILL,
        get speed() { return unit.speed ?? 0; },
        get alive() { return unit.alive('bomb'); },
    });
}

const hasBombs = ace => ace.wpn.bombs > 0 || ace.wpn.napalm > 0;
/** A bombing run: a ground unit as the target, something to drop, and enough height above it. */
const bombRun = (ace, T) => !!T.unit && !T.unit.air && hasBombs(ace) && ace.group.position.y - T.position.y > RIVAL.bombMinHeight;

/** Release when the predicted impact (level flight, gravity only) lands on the target. */
function tryBombRelease(ace, T, world) {
    const w = ace.wpn, pos = ace.group.position;
    if (w.bombCd > 0) return;
    _tmp.set(0, 0, 1).applyQuaternion(ace.group.quaternion).multiplyScalar(ace.fl.speed); // bomb starts with the plane's velocity
    const h = pos.y - T.position.y, t = (_tmp.y + Math.sqrt(Math.max(0, _tmp.y * _tmp.y + 2 * gravity * h))) / gravity;
    _tmp2.set(pos.x + _tmp.x * t - T.position.x, 0, pos.z + _tmp.z * t - T.position.z);
    if (_tmp2.length() > RIVAL.bombAim) return;
    const weapon = w.napalm > 0 && (w.bombs === 0 || world.rng() < 0.35) ? 'napalm' : 'bomb';
    if (weapon === 'napalm') w.napalm--; else w.bombs--;
    w.bombCd = RIVAL.bombInterval;
    world.dropBomb(ace, weapon, _tmp2.copy(pos).addScaledVector(WORLD_UP, -1.5), _tmp);
}

/** A falling bomb or napalm canister { position, v, weapon, owner }: true once it reaches the ground or water. */
export function stepAceBomb(bomb, dt, world) {
    const p = bomb.position;
    bomb.v.y -= gravity * dt;
    p.addScaledVector(bomb.v, dt);
    return !(p.y > Math.max(world.heightAt(p.x, p.z), waterLevel));
}

/** The burst of a landed bomb: damage, falling off with distance, to every hostile ground unit around it. */
export function bombBlast(bomb, world) {
    const p = bomb.position, napalm = bomb.weapon === 'napalm', radius = napalm ? napalmRadius : bombAoERadius;
    for (const u of world.farmUnits()) {
        if (u.air || !u.hostile) continue;
        const d = u.position.distanceTo(p);
        if (d < radius + (u.collisionRadius ?? 0) * 0.5) world.unitHit(bomb.owner, u, Math.round((napalm ? napalmDamage : bombDamage) * (1 - 0.5 * Math.min(1, d / radius))), bomb.weapon);
    }
}

// --- Patrol, pickups, growth -------------------------------------------------------------------------

/** Patrol: the rally point first, the nearest pickup when hurt or dry, else random waypoints over its patrol area. */
function patrolPoint(ace, world) {
    const ai = ace.ai, pos = ace.group.position;
    if (ai.rally) return ai.rally; // straight to the rally point first
    if (ace.hp < ace.maxHp * 0.5 || (ace.wpn.gunAmmo <= 0 && ace.wpn.mslAmmo <= 0)) {
        let best = null, bestD = 1500 ** 2;
        for (const c of world.pickups().collectibles) { const d = c.position.distanceToSquared(pos); if (d < bestD) { bestD = d; best = c; } }
        if (best) return best.position;
    }
    if (!ai.waypoint || ai.waypoint.distanceToSquared(pos) < 200 ** 2) {
        const c = ace.patrol?.center, r = ace.patrol?.radius ?? MAP_BOUNDARY * RIVAL.patrolRadius;
        ai.waypoint = new Vector3((c?.x ?? 0) + (world.rng() * 2 - 1) * r, (world.volume?.patrolY ?? (groundLevel + ceilingLevel) / 2) + (world.rng() - 0.3) * 60, (c?.z ?? 0) + (world.rng() * 2 - 1) * r);
    }
    return ai.waypoint;
}

/** Collectibles heal (and give a missile back), markers give XP. Aces don't take them away from the players. */
function usePickups(ace, world) {
    const pos = ace.group.position, now = world.now(), r2 = RIVAL.pickupRange ** 2, used = ace.pickups ??= new Map();
    const fresh = item => now - (used.get(item) ?? -Infinity) > RIVAL.pickupCooldown && item.position.distanceToSquared(pos) < r2;
    const { collectibles, markers } = world.pickups();
    for (const c of collectibles) {
        if (!fresh(c)) continue;
        used.set(c, now);
        ace.hp = Math.min(ace.maxHp, ace.hp + 15);
        ace.wpn.mslAmmo = Math.min(world.tier(ace).mslAmmo, ace.wpn.mslAmmo + 1);
        world.onChanged?.(ace);
    }
    for (const m of markers) if (fresh(m)) { used.set(m, now); rewardAce(ace, 15, world); }
}

/**
 * XP for an ace (kills, markers): each level adds HP, skill and a full load of ammo. Past an optional world.levelCap
 * (D-09) the level keeps counting and still refills the ammo, but max HP (and its level-up heal) and skill stop rising.
 */
export function rewardAce(ace, xp, world) {
    if (!ace || !(ace.hp > 0)) return;
    ace.xp = (ace.xp ?? 0) + xp;
    for (let need = RIVAL.xpPerLevel * (ace.level ?? 1); ace.xp >= need && (ace.level ?? 1) < RIVAL.maxLevel; need = RIVAL.xpPerLevel * ace.level) {
        ace.xp -= need;
        ace.level = (ace.level ?? 1) + 1;
        const tier = world.tier(ace);
        if (ace.level <= (world.levelCap ?? Infinity)) {
            const add = Math.round(ace.maxHp * 0.15);
            ace.maxHp += add; ace.hp = Math.min(ace.maxHp, ace.hp + add + Math.round(ace.maxHp * 0.2));
        }
        Object.assign(ace.wpn, { gunAmmo: RIVAL.gunAmmo, gunReload: 0, mslAmmo: tier.mslAmmo, mslReload: 0, flareAmmo: tier.flareAmmo, flareReload: 0 });
        world.onLevelUp?.(ace);
    }
}
