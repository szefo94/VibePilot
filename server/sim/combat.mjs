// Bot weapons on the server (D-05..D-08, D-15): the bullets and missiles the room's bots fire are flown here, and they
// alone decide what a bot hits — players and other bots. No flight math of its own: the aim is the single-player
// enemy-bullet aim (src/sim/combatRules.js aimEnemyBullet), missiles are the single-player ace missile
// (src/sim/aceMissile.js), the rest is straight-line ballistics and hit tests.
//
//   createCombat({ rng, onEvent, hitBot, enemyDamage, windowMs, playerHitR, obstacles })
//     rng          the room's random source (the 3 aim-spread draws per bullet come from it, in step order)
//     onEvent      { type: 'playerHit', victim, dmg, w: 'gun' | 'missile', bot, name, team } when a bot's shot lands on a player
//     hitBot       (victimBot, dmg, byBotId, nowMs) → the sim applies a bot's hit on another bot (HP, down, kill XP)
//     enemyDamage  the difficulty's damage multiplier (missile damage; normal = 1)
//     windowMs     the target-favouring window (default BOT_HIT_WINDOW_MS; 0 = a single sample, for measurements)
//     playerHitR   bullet vs player radius (default PLAYER_HIT_R; for measurements)
//     obstacles    the room's solids (roomSim over an authored world: the bedroom) or null (the default: the islands, as
//                  before): { blocks(ax, ay, az, bx, by, bz, r, nowMs) → whether a sphere of radius r moved from a to b at
//                  server time nowMs meets anything solid, hard or soft, the room's shell included; ceiling }
//   → { bullets, ghosts, spawnBullet, spawnMissile, missiles, playerMissile, incoming, decoy, step, lastHitBy, clearHit,
//       dropOwner, takeShots, recordHit, poseAt }
//
// Kill credit: lastHits holds one record per player (the bot that last hit it), for one life only — server.mjs clears
// it (clearHit) when the player's death is scored and when it spawns, so one hit can't credit a second death.
//
// Missiles (D-07): each homes on the server with stepAceMissile against where its target is — a player at poseAt(now)
// with its flares (burning until flareUntil, which server.mjs grants within the flare budget), a bot at its current
// pose with its own flares — so the shared decoy rule (flares within RIVAL.mslFlareRange) spoofs it here. A fuse on a
// player counts only when the missile's path this step is within RIVAL.mslFuse of the player's pose now and
// BOT_HIT_WINDOW_MS earlier; otherwise it bursts harmlessly (it favours the target, D-06). missiles() lists them for
// SNAP.m as [id, x, y, z, targetId] (targetId null once decoyed).
//
// Player missile ghosts (D-14): a player who fires missiles locked on a bot reports it (FIRE tb); the server keeps a
// coarse copy of each — the player's missile constants (drop phase, launch speed, acceleration, homing, life) — homing
// on the bot. incoming(botId) hands them to the shared brain (world.incoming), so the bot pops flares and breaks as a
// single-player ace does. A ghost never does damage (the shooter's own BOT_HIT does); it is gone when its life ends,
// when it passes or reaches the bot, or when the bot's flares decoy it (within RIVAL.mslFlareRange, or world.decoy).
//
// Fair to the target under lag (D-06): a player is hit only when the bullet's path this step passes within
// PLAYER_HIT_R of where the player reported being now AND BOT_HIT_WINDOW_MS earlier (poseAt over the player's pose
// ring). A shot that would only have hit one of the two is a miss, so a dodge on the player's own screen is never
// turned into a hit by the server. No bot damage reaches a player inside the spawn grace, behind burning flares (the
// bullet is spent, as single-player's flares deflect it) or on the bot's own team.
//
// Bot-vs-bot (D-08): the same bullets, against a sphere of BOT_BULLET_HIT_R round the other bot's current pose.
//
// Furniture is cover (Phase 8 D-08), in a room with `obstacles` only: a bullet whose step crosses a solid is spent there
// and hits nobody behind it — bedding stops it as the desk does; a missile whose step crosses one bursts there with no
// hit, and one whose target is behind a solid loses its lock (missileWorld.blocked, read by stepAceMissile) and flies
// straight on; missiles are 'out' above the room's ceiling (missileWorld.ceiling) instead of the islands' sky. A player's
// missile ghost whose step crosses a solid is gone too. Without `obstacles` nothing here is called.
//
// Every bullet is queued once for SNAP.sh (D-15) as [bot, t, x, y, z, vx, vy, vz] — server ms, origin (2 dp) and
// velocity (units per frame, 3 dp) — so each browser draws the very bullets checked here.
import { Vector3 } from '../../three.module.min.js';
import { aimEnemyBullet } from '../../src/sim/combatRules.js';
import { createAceMissile, missileDamage, stepAceMissile } from '../../src/sim/aceMissile.js';
import { MAP_BOUNDARY, MISSILE_ACCEL, MISSILE_DROP_PHASE, MISSILE_FINAL_SPEED, MISSILE_INITIAL_SPEED, RIVAL, enemyBulletLife, groundLevel,
    missileHomingStr, missileLife } from '../../src/config.js';

/** How far back the second pose of the target-favouring window is (D-06 "~100 ms"). */
export const BOT_HIT_WINDOW_MS = 100;
/** Bullet vs player: the player's hit sphere (plane.js planeSphereRadius 2.5) + the enemy bullet's 2.8 — single-player parity. */
export const PLAYER_HIT_R = 2.5 + 2.8;
/** Bullet vs bot: the ace's collision radius + the enemy bullet's 2.8 (RESEARCH A2). */
export const BOT_BULLET_HIT_R = RIVAL.collisionRadius + 2.8;
/** A bot's last hit on a player is credited for that player's death up to this long after it (DOWN). */
export const LAST_HIT_MS = 10000;
/** Past the newest reported pose, the player is carried along its reported velocity this long; later → unknown (a miss). */
export const POSE_EXTRAPOLATE_MS = 150;
/** Poses kept per player (one per accepted STATE, 20 Hz): 600 ms, enough for the window plus a late step. */
export const POSE_RING = 12;

const STEP_MS = 1000 / 60;
const MAX_SHOTS = 512; // undrained shot queue bound (a room nobody reads)
const MAX_MISSILES = 40; // bot missiles in flight per room (10 bots × a pair, twice over)
/** Live player-missile ghosts one player may have (a pair, twice: two salvos in flight); more are refused (T-01-25). */
export const GHOSTS_PER_PLAYER = 4;
const MAX_GHOSTS = 40;          // per room
const GHOST_FUSE = 8;           // reached the bot: gone (the shooter's BOT_HIT carries any damage)
const GHOST_PASS = 60;          // this close with the bot behind it: it went past
const r2 = v => +v.toFixed(2), r3 = v => +v.toFixed(3);

/**
 * Where a player was at server time `t`, from its pose ring [{ t, x, y, z, vx, vy, vz }] (oldest first; v in units
 * per frame): interpolated between reports, carried along the newest report's velocity for POSE_EXTRAPOLATE_MS past
 * it, else null (before the ring, or no recent report). Writes into `out`.
 */
export function poseAt(history, t, out) {
    const n = history.length;
    if (!n || t < history[0].t) return null;
    const last = history[n - 1];
    if (t >= last.t) {
        const ahead = t - last.t;
        if (ahead > POSE_EXTRAPOLATE_MS) return null;
        const f = ahead / STEP_MS;
        return out.set(last.x + last.vx * f, last.y + last.vy * f, last.z + last.vz * f);
    }
    let i = n - 2;
    while (i > 0 && history[i].t > t) i--;
    const a = history[i], b = history[i + 1], span = b.t - a.t, k = span > 0 ? (t - a.t) / span : 1;
    return out.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
}

const _v = new Vector3();
/** A pose ring entry: where a player is at server ms `t` and its velocity (units per frame along its nose). */
export function poseEntry(t, p, q, speed) {
    _v.set(0, 0, 1).applyQuaternion(q).multiplyScalar(speed);
    return { t, x: p.x, y: p.y, z: p.z, vx: _v.x, vy: _v.y, vz: _v.z };
}

const _seg = new Vector3(), _rel = new Vector3();
/** Squared distance from point `p` to the segment a → b. */
function segDistSq(a, b, p) {
    _seg.subVectors(b, a);
    _rel.subVectors(p, a);
    const len = _seg.lengthSq(), k = len > 0 ? Math.max(0, Math.min(1, _rel.dot(_seg) / len)) : 0;
    return _rel.addScaledVector(_seg, -k).lengthSq();
}

export function createCombat({ rng, onEvent = () => {}, hitBot = () => {}, enemyDamage = 1, windowMs = BOT_HIT_WINDOW_MS, playerHitR = PLAYER_HIT_R, obstacles = null }) {
    const bullets = [];   // { bot, name, team, p, prev, v, life, dmg }
    let shots = [];       // SNAP.sh queue
    const lastHits = new Map(); // victim id → { bot, name, team, at }
    const flying = [];          // bot missiles: aceMissile state + { id, bot, name, team, prev }
    const ghosts = [];          // player missiles at bots: { id, shooter, bot, position, velocity, speed, dropPhase, life }
    let nextMissile = 1, nextGhost = 1;
    const _dir = new Vector3(), _a = new Vector3(), _z = new Vector3();

    // What a missile homes on this step (stepAceMissile's world): players at poseAt(now), bots as they are
    const ctx = { humans: new Map(), bots: new Map(), now: 0, seen: new Map() };
    const missileWorld = {
        gameOver: false,
        enemyDamage: () => enemyDamage,
        targetById(id) {
            if (ctx.seen.has(id)) return ctx.seen.get(id);
            let t = null;
            const h = ctx.humans.get(id), o = h ? null : ctx.bots.get(id);
            if (h) {
                const p = poseAt(h.history, ctx.now, new Vector3()) ?? h.position.clone();
                t = { id, local: false, position: p, alive: h.alive && h.posed, flares: ctx.now < (h.flareUntil ?? -Infinity) };
            } else if (o) t = o.target;
            ctx.seen.set(id, t);
            return t;
        },
    };
    if (obstacles) { // a room with solids: its own ceiling, and no lock on a target behind one (aceMissile.js's optional members)
        missileWorld.ceiling = obstacles.ceiling;
        missileWorld.blocked = (a, b) => obstacles.blocks(a.x, a.y, a.z, b.x, b.y, b.z, 1, ctx.now);
    }

    /** A bot's round (world.fireGun): the single-player enemy-bullet aim at `aim`, the bot's muzzle velocity + its own speed. */
    function spawnBullet(ace, target, muzzle, aim, damage, nowMs) {
        aimEnemyBullet(muzzle, aim, target.quaternion, target.speed, rng, _dir);
        const v = _dir.clone().multiplyScalar(RIVAL.bulletSpeed + ace.fl.speed);
        const b = { bot: ace.id, name: ace.callsign, team: ace.team, p: muzzle.clone(), prev: muzzle.clone(), v, life: enemyBulletLife, dmg: damage };
        bullets.push(b);
        shots.push([b.bot, nowMs, r2(b.p.x), r2(b.p.y), r2(b.p.z), r3(v.x), r3(v.y), r3(v.z)]);
        if (shots.length > MAX_SHOTS) shots.shift();
        return b;
    }

    /** A bot's missile (world.launchMissile; side 1 right wingtip, -1 left) at `target`; null when the room has too many in flight. */
    function spawnMissile(ace, side, target) {
        if (flying.length >= MAX_MISSILES) return null;
        const m = createAceMissile(ace, side, target.id, new Vector3());
        Object.assign(m, { id: nextMissile++, bot: ace.id, name: ace.callsign, team: ace.team, prev: m.position.clone() });
        flying.push(m);
        return m;
    }

    /** SNAP.m: [[id, x, y, z, targetId]] for the missiles in flight (targetId null once decoyed). */
    const missiles = () => flying.map(m => [m.id, r2(m.position.x), r2(m.position.y), r2(m.position.z), m.decoyed ? null : m.targetId]);

    /**
     * A player's missile at bot `botId` (FIRE tb; the caller checked shooter and bot): a ghost from `p` along `d` as the
     * player's launch (slow, dropping). → the ghost, or null past GHOSTS_PER_PLAYER live for this player or the room's cap.
     */
    function playerMissile(shooterId, p, d, botId) {
        if (ghosts.length >= MAX_GHOSTS || ghosts.filter(g => g.shooter === shooterId).length >= GHOSTS_PER_PLAYER) return null;
        const dir = new Vector3(d[0], d[1], d[2]);
        if (!(dir.lengthSq() > 1e-9)) return null;
        const velocity = dir.normalize().multiplyScalar(MISSILE_INITIAL_SPEED);
        velocity.y -= 0.18; // weapons.js: slow forward + downward drop
        const g = { id: nextGhost++, shooter: shooterId, bot: botId, position: new Vector3(p[0], p[1], p[2]), velocity, speed: MISSILE_INITIAL_SPEED,
            dropPhase: MISSILE_DROP_PHASE, life: missileLife };
        ghosts.push(g);
        return g;
    }
    const _to = new Vector3(), _from = new Vector3();
    /** world.incoming(ace): the ghosts after this bot (a fresh list: the brain may decoy one while going through it). */
    const incoming = botId => ghosts.filter(g => g.bot === botId);
    /** world.decoy(m): the bot's flares spoofed this ghost — it's gone. */
    function decoy(m) { const i = ghosts.indexOf(m); if (i >= 0) ghosts.splice(i, 1); }

    /** Ghosts fly as the player's missile does (projectiles.js): drop, then speed up and home on the bot; a solid in the way ends one. */
    function stepGhosts(dt, bots, nowMs) {
        for (let i = ghosts.length - 1; i >= 0; i--) {
            const g = ghosts[i], o = bots.get(g.bot), p = g.position;
            if (!o?.alive) { ghosts.splice(i, 1); continue; }
            const target = o.ace.group.position;
            if (g.dropPhase > 0) { g.dropPhase = Math.max(0, g.dropPhase - dt); g.velocity.y -= 0.045 * dt; }
            else {
                g.speed = Math.min(MISSILE_FINAL_SPEED, g.speed + MISSILE_ACCEL * dt);
                g.velocity.lerp(_dir.subVectors(target, p).normalize().multiplyScalar(g.speed), Math.min(1, missileHomingStr * dt));
            }
            _from.copy(p);
            p.addScaledVector(g.velocity, dt);
            g.life -= dt;
            if (obstacles && obstacles.blocks(_from.x, _from.y, _from.z, p.x, p.y, p.z, 1, nowMs)) { ghosts.splice(i, 1); continue; } // it burst on furniture
            const d = p.distanceTo(target), passed = d < GHOST_PASS && g.velocity.dot(_to.subVectors(target, p)) < 0;
            const out = p.y < groundLevel || Math.abs(p.x) > MAP_BOUNDARY || Math.abs(p.z) > MAP_BOUNDARY;
            if (g.life <= 0 || out || d < GHOST_FUSE || passed || (o.ace.wpn.flareTimer > 0 && d < RIVAL.mslFlareRange)) ghosts.splice(i, 1);
        }
    }

    /** A missile reached its fuse: confirm it on a player across the window, or hit a bot. */
    function missileHit(m, nowMs) {
        const h = ctx.humans.get(m.targetId);
        if (h) {
            const fuse = RIVAL.mslFuse * RIVAL.mslFuse;
            const a = poseAt(h.history, nowMs, _a), z = a && poseAt(h.history, nowMs - windowMs, _z);
            if (!a || !z || !(segDistSq(m.prev, m.position, a) < fuse) || !(segDistSq(m.prev, m.position, z) < fuse)) return; // not across the window (or NaN): a harmless burst
            if (!h.alive || nowMs < (h.graceUntil ?? -Infinity)) return;
            recordHit(h.id, missileDamage(missileWorld), 'missile', m, nowMs);
            return;
        }
        const o = ctx.bots.get(m.targetId);
        if (o?.alive && o.team !== m.team) hitBot(o, missileDamage(missileWorld), m.bot, nowMs);
    }

    /** A bot's shot landed on player `victim`: remembered for the kill credit, and reported (BOT_FIRE to that player). */
    function recordHit(victim, dmg, w, by, nowMs) {
        lastHits.set(victim, { bot: by.bot, name: by.name, team: by.team, at: nowMs });
        onEvent({ type: 'playerHit', victim, dmg, w, bot: by.bot, name: by.name, team: by.team });
    }

    /** The bot whose shot last hit `victimId`, if within LAST_HIT_MS of `nowMs`: { bot, name, team, at }, else null. */
    function lastHitBy(victimId, nowMs) {
        const h = lastHits.get(victimId);
        return h && nowMs - h.at <= LAST_HIT_MS && nowMs >= h.at ? h : null;
    }

    /** Forget the bot hit on `victimId` (its death was scored, it spawned, or it left the room). */
    function clearHit(victimId) { lastHits.delete(victimId); }

    /** Bot `botId` left the room for good (WR-09): its bullets and missiles in flight and its hit records go with it. */
    function dropOwner(botId) {
        for (let i = bullets.length - 1; i >= 0; i--) if (bullets[i].bot === botId) bullets.splice(i, 1);
        for (let i = flying.length - 1; i >= 0; i--) if (flying[i].bot === botId) flying.splice(i, 1);
        for (const [victim, h] of lastHits) if (h.bot === botId) lastHits.delete(victim);
    }

    /** SNAP.sh: the shots queued since the last call. */
    function takeShots() {
        const out = shots;
        shots = [];
        return out;
    }

    /**
     * One step of dt frames at server time `nowMs`: every bullet moves, then is tested along its path against the
     * players (`humans`: the sim's map — { id, team, alive, posed, history, graceUntil, flareUntil }) and bots.
     */
    function step(dt, nowMs, humans, bots) {
        if (ghosts.length) stepGhosts(dt, bots, nowMs);
        if (flying.length) {
            ctx.humans = humans; ctx.bots = bots; ctx.now = nowMs; ctx.seen.clear();
            for (let i = flying.length - 1; i >= 0; i--) {
                const m = flying[i];
                m.prev.copy(m.position);
                const res = stepAceMissile(m, dt, missileWorld);
                if (!res) { // still flying — unless this step's path met a solid: a burst on the furniture, no hit
                    if (obstacles && obstacles.blocks(m.prev.x, m.prev.y, m.prev.z, m.position.x, m.position.y, m.position.z, 1, nowMs)) flying.splice(i, 1);
                    continue;
                }
                flying.splice(i, 1);
                if (res === 'hit') missileHit(m, nowMs);
            }
        }
        if (!bullets.length) return;
        // Each player's two window poses, once per step (null: unknown → can't be hit)
        const targets = [];
        for (const h of humans.values()) {
            if (!h.alive || !h.posed) continue;
            const a = poseAt(h.history, nowMs, new Vector3()), z = a && poseAt(h.history, nowMs - windowMs, new Vector3());
            if (a && z) targets.push({ h, a, z });
        }
        const rh = playerHitR * playerHitR, rb = BOT_BULLET_HIT_R * BOT_BULLET_HIT_R;
        for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i], p = b.p;
            b.prev.copy(p);
            p.addScaledVector(b.v, dt);
            b.life -= dt;
            let spent = b.life <= 0 || p.y < groundLevel || Math.abs(p.x) > MAP_BOUNDARY || Math.abs(p.z) > MAP_BOUNDARY;
            if (!spent && obstacles && obstacles.blocks(b.prev.x, b.prev.y, b.prev.z, p.x, p.y, p.z, 0, nowMs)) spent = true; // on furniture: it hits nobody behind it
            if (!spent) for (const { h, a, z } of targets) {
                if (h.team === b.team) continue;
                if (!(segDistSq(b.prev, p, a) < rh) || !(segDistSq(b.prev, p, z) < rh)) continue; // must hit across the whole window; NaN is a miss
                if (nowMs < (h.graceUntil ?? -Infinity)) continue;                              // spawn grace: it flies on
                spent = true;
                if (nowMs >= (h.flareUntil ?? -Infinity)) recordHit(h.id, b.dmg, 'gun', b, nowMs); // flares deflect it
                break;
            }
            if (!spent) for (const o of bots.values()) {
                if (!o.alive || o.team === b.team || o.id === b.bot) continue;
                if (!(segDistSq(b.prev, p, o.ace.group.position) < rb)) continue;
                spent = true;
                hitBot(o, b.dmg, b.bot, nowMs);
                break;
            }
            if (spent) bullets.splice(i, 1);
        }
    }

    return { bullets, ghosts, spawnBullet, spawnMissile, missiles, playerMissile, incoming, decoy, step, lastHitBy, clearHit, dropOwner, takeShots, recordHit, poseAt };
}
