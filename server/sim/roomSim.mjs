// The room simulation: the server flies a TDM room's bots with the single-player ace brain (src/sim/ace.js).
//
// No sockets, no DOM: server.mjs (Plan 06) owns the room and feeds this module the humans' reported poses, then
// sends snapshot() in SNAP and roster() in BOT_ROSTER. Everything that flies or decides lives in src/sim; this
// module is only the world adapter around it (what a bot can see, hit and collide with) and the room's bookkeeping.
//
//   createRoomSim({ world, rng, onEvent })
//     world     the RoomWorld (server/world.mjs): { ready, heightAt(x, z), pickups: { collectibles, markers }, units }
//     rng       the room's random source (src/sim/rng.js mulberry32): every bot draw comes from it, in step order
//     onEvent   called synchronously with { type: 'botDown', bot, name, team, lvl, by, crash? }
//   → { bots, humans, world, adapter, frame, clock, addBot, removeBot, respawnBot, downBot, creditKill, setHumans, updateHuman,
//       step, snapshot, roster }
//
// Bots are { id: 'b<n>', name, team, tierName, ace, alive }; ace = createAce(...) with a bare Object3D body, its tier
// stored on it (ace.tier = RIVAL_SKILL[tierName]) and read through adapter.tier(ace) — never from browser settings.
// Bots step in stable id order, so one seed gives one match.
//
// Chaser cap (BOT-06): at most MAX_CHASERS bots newly take the same human as their target. A human whose chasers
// (other living bots with ai.targetId === that id, counted at the moment a bot looks, so bots later in the same
// step see the earlier ones' picks) number MAX_CHASERS or more is left out of a bot's targets — unless that bot
// already chases them, so a chaser is never pulled off. Enemy bots are always in view.
//
// Seams that stay no-ops here and are filled by later plans without changing the adapter shape: fireGun and
// launchMissile (bullets and missiles, Plan 07; fireGun already records that the bot is firing), incoming (player
// missile ghosts, Plan 07), farmUnits / unitHit / dropBomb (enemy units, Plan 08).
import { Object3D, Quaternion, Vector3 } from '../../three.module.min.js';
import { createAce, rewardAce, stepAce } from '../../src/sim/ace.js';
import { DIFFICULTY_PRESETS, RIVAL, RIVAL_SKILL } from '../../src/config.js';
import { BOT_FLAGS } from '../../src/net/protocol.js';
import { FLAG, flagPatrol, flagWaypoint } from '../../src/net/teamFlag.js';

/** One sim step in ms (dt = 1 frame at 60 fps, as the browser's MAX_SIM_STEP). */
export const STEP_MS = 1000 / 60;
/** XP a bot is worth (× its level when another bot shoots it down, as the host bots did). */
export const BOT_XP = 100;
/** Most bots that may chase one human at a time (BOT-06): two keeps a human busy without a pile-on of five. */
export const MAX_CHASERS = 2;

const DIFFICULTY = DIFFICULTY_PRESETS.normal;        // D-10: one fixed difficulty; the tier scales the bot itself
const COLLIDE_SQ = (RIVAL.collisionRadius * 2 * RIVAL.collisionScale) ** 2;
const FIRING_FRAMES = 15;                            // SNAP firing bit: fired within the last 250 ms
const HISTORY = 24;                                  // bot poses kept (one per step: 400 ms)
const NONE = Object.freeze([]);
const r2 = v => +v.toFixed(2), r3 = v => +v.toFixed(3), r4 = v => +v.toFixed(4);

export function createRoomSim({ world, rng, onEvent = () => {} }) {
    const bots = new Map();   // id → bot, in id order (ids only grow)
    const humans = new Map(); // id → { id, team, name, alive, posed, position, quaternion, speed, target }
    let nextId = 1, frame = 0, t = 0, clock = 0;

    const botOf = ace => bots.get(ace.id);
    // The RoomWorld lists pickups as bare points; the brain wants items with .position, stable per item (cooldowns)
    const pickupItems = new WeakMap();
    function pickups() {
        const src = world.pickups;
        let items = pickupItems.get(src);
        if (!items) {
            const wrap = list => (list ?? []).map(p => ({ position: p }));
            pickupItems.set(src, items = { collectibles: wrap(src.collectibles), markers: wrap(src.markers) });
        }
        return items;
    }
    const flagGround = () => world.heightAt(FLAG.x, FLAG.z);

    /** A fresh body and brain for `bot` (spawn or respawn): level, max HP and XP carry over when given. */
    function makeAce(bot, { p, q, level = 1, maxHp = null, xp = 0, rally = true, waypoint = null }) {
        const tier = RIVAL_SKILL[bot.tierName], ground = flagGround();
        const group = new Object3D();
        group.position.set(p[0], p[1], p[2]);
        group.quaternion.set(q[0], q[1], q[2], q[3]);
        group.updateMatrixWorld(true);
        const hp = maxHp ?? Math.round(RIVAL.baseHp * tier.hp * (1 + RIVAL.hpPerAce * (level - 1)));
        const ace = createAce({ id: bot.id, callsign: bot.name, group, hp, xp: BOT_XP, level, tier, lastKnown: group.position.clone(),
            waypoint: waypoint ?? flagWaypoint(rng, ground), patrol: flagPatrol(ground), farms: true, rally, quiet: true });
        ace.tier = tier;
        ace.xp = xp;
        return ace;
    }

    /** How a bot looks to another bot's brain (stable per bot; reads the current body after a respawn). */
    function botTarget(bot) {
        return {
            id: bot.id, local: false, unit: null,
            get position() { return bot.ace.group.position; },
            get quaternion() { return bot.ace.group.quaternion; },
            get speed() { return bot.ace.fl.speed; },
            get alive() { return bot.alive; },
            get flares() { return bot.ace.wpn.flareTimer > 0; },
        };
    }

    /** Living bots other than `bot` chasing human `id` right now. */
    function chasers(id, bot) {
        let n = 0;
        for (const o of bots.values()) if (o !== bot && o.alive && o.ace.ai.targetId === id) n++;
        return n;
    }

    /** Who `bot` may hunt: living humans of the other team (under the chaser cap) and living enemy bots. */
    function targetsFor(bot) {
        const list = [];
        for (const h of humans.values()) {
            if (h.team === bot.team || !h.target.alive) continue;
            if (bot.ace.ai.targetId !== h.id && chasers(h.id, bot) >= MAX_CHASERS) continue; // enough bots on this one already
            list.push(h.target);
        }
        for (const o of bots.values()) if (o.team !== bot.team && o.alive) list.push(o.target);
        return list;
    }

    function targetById(id, bot) {
        const h = humans.get(id);
        if (h) return h.team !== bot.team ? h.target : null;
        const o = bots.get(id);
        return o && o.team !== bot.team ? o.target : null;
    }

    /** Every other aircraft's position object (the attacked one is skipped by identity in ace.js avoidTraffic). */
    function* trafficFor(bot) {
        for (const h of humans.values()) if (h.target.alive) yield h.position;
        for (const o of bots.values()) if (o !== bot && o.alive) yield o.ace.group.position;
    }

    /** Bot-vs-bot mid-air: sphere test with RIVAL.collisionRadius × collisionScale. */
    function collideWith(bot) {
        const pos = bot.ace.group.position;
        for (const o of bots.values()) if (o !== bot && o.alive && o.ace.group.position.distanceToSquared(pos) < COLLIDE_SQ) return o.ace;
        return null;
    }

    /** The world adapter the shared brain sees (src/sim/ace.js contract). */
    const adapter = {
        rng,
        tier: ace => ace.tier,
        enemyDamage: () => DIFFICULTY.enemyDamage,
        enemyFireInterval: () => DIFFICULTY.enemyFireInterval,
        heightAt: (x, z) => world.heightAt(x, z),
        now: () => t,                       // frames, the unit of RIVAL.pickupCooldown
        gameOver: false,
        targets: ace => targetsFor(botOf(ace)),
        targetById: (id, ace) => targetById(id, botOf(ace)),
        traffic: ace => trafficFor(botOf(ace)),
        incoming: () => NONE,               // seam: player missile ghosts (Plan 07)
        pickups,
        farmUnits: () => NONE,              // seam: enemy units from the World Manifest (Plan 08)
        decoy() {},
        fireGun(ace) { const b = botOf(ace); b.shots++; b.firedAt = frame; }, // seam: real bullets (Plan 07)
        launchMissile() {},                 // seam: server missiles (Plan 07)
        dropBomb() {},                      // seam: bombs on enemy units (Plan 08)
        unitHit() {},                       // seam: unit HP authority (Plan 08)
        crash: ace => { downBot(ace.id, null, { crash: true }); },
        collide: ace => collideWith(botOf(ace)),
        midAir: (ace, other) => { downBot(ace.id, null, { crash: true }); downBot(other.id, null, { crash: true }); }, // both go down, no credit
    };

    /** A new bot: { name, team, tierName, p, q, waypoint?, rally? } → the bot record. */
    function addBot(spec) {
        const bot = { id: `b${nextId++}`, name: spec.name, team: spec.team, tierName: spec.tierName, ace: null, alive: true,
            downAt: null, respawnAt: null, shots: 0, firedAt: -Infinity, moved: 0, history: [] };
        bot.target = botTarget(bot);
        bot.ace = makeAce(bot, spec);
        bots.set(bot.id, bot);
        return bot;
    }

    /** Take a bot out of the room (a human took its slot); returns its record, or null. */
    function removeBot(id) {
        const bot = bots.get(id);
        if (!bot) return null;
        bots.delete(id);
        bot.alive = false;
        return bot;
    }

    /**
     * Bring a downed bot back at { p, q } (D-16): the same id, name and tier, its level, max HP and XP kept, full HP and
     * ammo, a fresh brain rallying to a new flag waypoint. False when the bot is unknown or alive.
     */
    function respawnBot(id, { p, q }) {
        const bot = bots.get(id);
        if (!bot || bot.alive) return false;
        const old = bot.ace;
        bot.ace = makeAce(bot, { p, q, level: old.level, maxHp: old.maxHp, xp: old.xp ?? 0 });
        bot.alive = true;
        bot.downAt = bot.respawnAt = null;
        bot.history.length = 0;
        return true;
    }

    /** XP for a bot's kill (D-11): rewardAce levels it — HP, skill and a full load, as in single-player. */
    function creditKill(botId, xp) {
        const bot = bots.get(botId);
        if (bot?.alive) rewardAce(bot.ace, xp, adapter);
    }

    /** Mark a bot down (shot, crashed, rammed) and report it; false when it was not alive. */
    function downBot(id, by = null, { crash = false, now = clock } = {}) {
        const bot = bots.get(id);
        if (!bot || !bot.alive) return false;
        bot.alive = false;
        bot.ace.hp = 0;
        bot.downAt = now;
        bot.respawnAt = null;
        const ev = { type: 'botDown', bot: id, name: bot.name, team: bot.team, lvl: bot.ace.level, by };
        if (crash) ev.crash = true;
        onEvent(ev);
        return true;
    }

    /** The humans in the room: [{ id, team, name?, alive? }]; known ones keep their last pose. */
    function setHumans(list) {
        const keep = new Map();
        for (const e of list) {
            let h = humans.get(e.id);
            if (!h) {
                h = { id: e.id, team: e.team, name: e.name ?? '', alive: true, posed: false, position: new Vector3(), quaternion: new Quaternion(), speed: 0 };
                h.target = { id: e.id, local: false, unit: null, position: h.position, quaternion: h.quaternion, flares: false,
                    get speed() { return h.speed; }, get alive() { return h.alive && h.posed; } };
            }
            h.team = e.team; h.name = e.name ?? h.name;
            if (e.alive !== undefined) h.alive = !!e.alive;
            keep.set(e.id, h);
        }
        humans.clear();
        for (const [id, h] of keep) humans.set(id, h);
    }

    /** A human's accepted pose: { p: [x, y, z], q: [x, y, z, w], s, alive? }. */
    function updateHuman(id, pose) {
        const h = humans.get(id);
        if (!h || !pose) return;
        if (Array.isArray(pose.p)) h.position.set(pose.p[0], pose.p[1], pose.p[2]);
        if (Array.isArray(pose.q)) h.quaternion.set(pose.q[0], pose.q[1], pose.q[2], pose.q[3]);
        if (Number.isFinite(pose.s)) h.speed = pose.s;
        if (pose.alive !== undefined) h.alive = !!pose.alive;
        h.posed = true;
    }

    /** One sim step of dt frames: every living bot, in id order. `stamp`: server ms of this step (pose history). */
    function step(dt = 1, stamp = clock + STEP_MS * dt) {
        frame++; t += dt; clock = stamp;
        for (const bot of bots.values()) {
            if (!bot.alive) continue;
            const pos = bot.ace.group.position, x = pos.x, y = pos.y, z = pos.z;
            stepAce(bot.ace, dt, adapter);
            bot.moved += Math.hypot(pos.x - x, pos.y - y, pos.z - z);
            bot.history.push({ t: clock, x: pos.x, y: pos.y, z: pos.z });
            if (bot.history.length > HISTORY) bot.history.shift();
        }
    }

    /** SNAP.bots: [[id, x, y, z, qx, qy, qz, qw, s, hp, f]] for the living bots (f: BOT_FLAGS bits). */
    function snapshot() {
        const out = [];
        for (const bot of bots.values()) {
            if (!bot.alive) continue;
            const { position: p, quaternion: q } = bot.ace.group;
            const f = (frame - bot.firedAt < FIRING_FRAMES ? BOT_FLAGS.firing : 0) | (bot.ace.wpn.flareTimer > 0 ? BOT_FLAGS.flares : 0);
            out.push([bot.id, r2(p.x), r2(p.y), r2(p.z), r4(q.x), r4(q.y), r4(q.z), r4(q.w), r3(bot.ace.fl.speed), Math.round(Math.max(0, bot.ace.hp)), f]);
        }
        return out;
    }

    /** BOT_ROSTER.bots: every bot in the room, up or down. */
    const roster = () => [...bots.values()].map(b => ({ id: b.id, name: b.name, team: b.team, tier: b.tierName, lvl: b.ace.level, mh: b.ace.maxHp }));

    return {
        bots, humans, world, adapter,
        get frame() { return frame; },
        get clock() { return clock; },
        addBot, removeBot, respawnBot, downBot, creditKill, setHumans, updateHuman, step, snapshot, roster,
    };
}
