// The room simulation: the server flies a TDM room's bots with the single-player ace brain (src/sim/ace.js).
//
// No sockets, no DOM: server.mjs (Plan 06) owns the room and feeds this module the humans' reported poses, then
// sends snapshot() in SNAP and roster() in BOT_ROSTER. Everything that flies or decides lives in src/sim; this
// module is only the world adapter around it (what a bot can see, hit and collide with) and the room's bookkeeping.
//
//   createRoomSim({ world, rng, onEvent, hitWindowMs?, playerHitR?, levelCap?, arena?, objective?, maxChasers? })   (hitWindowMs, playerHitR: combat.mjs measurement knobs)
//     maxChasers how many bots may newly take the same human as their target (default MAX_CHASERS: TDM and capture the flag).
//               A co-op wave run passes 3 + the room's difficulty: with TDM's two, every enemy of a wave beyond two a human
//               would have nobody to fight
//     arena     the arena the room plays in (src/net/arena.js ARENAS row; capture the flag) or null (the default: TDM, as before).
//               With one, the brain's world has `arena` — past the soft line (half-way into the caution band) a bot bends its
//               heading back inside — and a bot whose step ends past the hard bounds is down at once (a crash, no credit: D-05,
//               the wall is as deadly for bots as for players); and the bots are offered only the pickups inside it (T5)
//     objective the room's objective layer (roles.mjs; capture the flag) or null (the default: TDM, as before). It is usually
//               attached after construction with setObjective(o) — it needs the sim. With one, each living bot gets
//               objective.think(bot, frame) every THINK_EVERY frames, staggered by its index (about 3 Hz a bot), just before
//               its brain steps, and the brain picks its target from objective.targets(bot, list). The layer writes brain
//               data only; without one nothing here is called and the adapter has no `objective` key
//     levelCap  the mode's in-match level cap (MATCH-06, D-09; server.mjs passes MODES[mode].levelCap — TDM: 3) or null:
//               a bot's level keeps counting past it, but its max HP and skill stop rising (the adapter's optional
//               levelCap, read by the shared brain). Null (the default) leaves bots uncapped, as before
//     world     the RoomWorld (server/world.mjs): { ready, heightAt(x, z), pickups: { collectibles, markers }, units,
//               solids?, toEpoch?, ceiling?, groundMargin?, patrolY? }.
//               The optional five are an authored world's (createAuthoredWorld: the bedroom): `solids` the engine over
//               its furniture, room shell and fan (src/sim/solids.js), `toEpoch(simMs)` the sim clock as epoch
//               milliseconds — the fan's time — and the room's ceiling, floor margin and patrol height. Over such a world
//               the bots die on what is hard, are forgiven by what is soft, steer round the furniture and find it in the
//               way of their fire (see "Solids" below). A world without `solids` runs exactly the instructions it did
//     rng       the room's random source (src/sim/rng.js mulberry32): every bot draw comes from it, in step order
//     onEvent   called synchronously with { type: 'botDown', bot, name, team, lvl, by, crash?, col?, solid? } (by: who shot it; col: the
//               plane it collided with, a bot id or a human id — server.mjs credits that pilot when it is an enemy, BOT-10;
//               solid: the id of the hard solid it flew into, in an authored world only)
//     onEvent   also gets { type: 'playerHit', victim, dmg, w, bot, name, team } when a bot's shot lands on a player (combat.mjs)
//     onEvent   and { type: 'unitHit', n, dmg, w, bot, name } when a bot's gun, bomb or napalm hits an enemy unit (the server applies it)
//   → { bots, humans, world, adapter, combat, frame, clock, objective, addBot, removeBot, respawnBot, restartBot, renameBot, downBot, creditKill, setHumans,
//       updateHuman, step, advance, playerHit, playerMissile, farmKill, setScoring, setObjective, setFarmFilter, snapshot, roster, takeShots, takeFx }
//
// Scoring (MATCH-06, D-09): setScoring(on) — server.mjs's match phases call it (warmup and results: off; live and sudden
// death: on). While off, creditKill pays nothing (bot-vs-bot kills, rams' banked kills and farmKill all go through it)
// and the XP markers are left out of pickups(), so the bots start every match at level 1. On by default.
//
// Time (BOT-04, BOT-07): advance(now) runs the 60 Hz fixed steps that fit since the last call (dt is always exactly 1
// frame, like the browser's MAX_SIM_STEP), at most MAX_CATCHUP per call after a stall. With no humans in the room, or
// no World Manifest yet, it does not step at all and does not catch up later.
//
// Player hits on bots (BOT-02): playerHit(shooterId, BOT_HIT, now) applies a client's claimed hit only when the shooter
// is a living human of the other team, the bot is alive, the weapon is known, the claimed point (required) lies near
// where the bot was in the last BOT_HIT_HISTORY_MS, the shooter is within the weapon's reach and, for a missile, fired
// one (FIRE missile → missileAt) within MISSILE_CLAIM_MS. Damage is clamped per message
// (BOT_HIT_CAPS) and per shooter per second (BOT_HIT_BUDGET_PER_S); a lethal hit downs the bot with the shooter as
// killer. A ram (the player flew into an enemy bot) is a collision: the bot goes down with the human as its collision
// partner (col), and the human with it; server.mjs credits each with the other's kill (BOT-10). A damage claim from a shooter whose last pose report is too old for the bots to hit it is
// refused (reporting).
//
// Bots are { id: 'b<n>', index, name, team, tierName, spec, ace, alive, softAt, softHits, throughFan }; index: how many bots were added before it (stable;
// it staggers the objective's thinks); ace = createAce(...) with a bare Object3D body, its tier
// stored on it (ace.tier = RIVAL_SKILL[tierName]) and read through adapter.tier(ace) — never from browser settings.
// Bots step in stable id order, so one seed gives one match.
// A bot's spec (addBot) stays on its record, and every brain it gets — at its spawn, each respawn and a fresh match — is
// built from it (makeAce): rally, waypoint, patrol, farms, quiet. Without those keys it is a TDM bot: its first leg is its
// own spot at the centre pole (flagWaypoint, three rng draws), it rallies there, patrols around the pole and farms.
// `rally: false` makes it an arena bot (R2): no pole waypoint is drawn and it never rallies, so its brain starts with no
// waypoint at all and patrols `patrol` (the director gives it the arena's) from its first step — after every respawn too.
//
// Chaser cap (BOT-06): at most maxChasers (MAX_CHASERS by default) bots newly take the same human as their target. A human whose chasers
// (other living bots with ai.targetId === that id, counted at the moment a bot looks, so bots later in the same
// step see the earlier ones' picks) number maxChasers or more is left out of a bot's targets — unless that bot
// already chases them, so a chaser is never pulled off. Enemy bots are always in view.
//
// Bot weapons (Plan 07, combat.mjs): fireGun spawns a real server bullet with the single-player aim; the bullets
// decide hits on players (fair to the target across the pose window, D-06) and on other bots (D-08). A bot downed by
// a bot is credited to the shooter (BOT_XP × the victim's level). Each human keeps a ring of its accepted poses
// stamped with server ms (updateHuman), plus graceUntil / flareUntil.
// launchMissile flies the bot's missile on the server (combat.mjs); a bot's flares are its ace.wpn.flareTimer (set by
// the shared popFlares), which decoys missiles aimed at it and sets the SNAP flares bit.
// Player missiles (D-14): playerMissile(shooterId, p, d, botId, now) keeps a ghost of a missile a player fired at an
// enemy bot (combat.mjs); the incoming seam hands a bot the ghosts after it, so the shared brain pops flares and breaks
// as in single-player, and decoy removes a ghost its flares spoofed.
// Farming (BOT-08, D-11): with no enemy pilot close, the shared brain attacks the World Manifest's hostile ground units
// (farmUnits; air units are the host's, so they are left out). A gun round at a unit flies as a real tracer, and its hit is
// the single-player roll (0.3 + 0.5 × skill); bombs and napalm fall on the server (stepAceBomb) and burst through bombBlast.
// Every hit is an event { type: 'unitHit', n, dmg, w, bot, name } that server.mjs applies to the world's unit table and
// relays; a unit it takes to 0 is paid with farmKill(bot, n) (the unit's XP × RIVAL.farmXp). Each drop is queued for
// SNAP.fx ([weapon, x, y, z, vx, vy, vz], takeFx) so every browser draws it falling.
// setFarmFilter(ids) narrows farmUnits to the units named (a co-op wave's ground objective: the allied bots bomb the base
// the wing is sent against and no other); null — the default — is every unit, as in TDM.
//
// Solids (Phase 8, D-05 to D-08, D-10) — only over a world with `solids` (an authored world: the bedroom); on the islands
// none of this exists and the adapter has no `volume` key.
// The contact test: after its brain has stepped, each living bot's contact shape — its centre (SOLID_BOT_R) and its two
// wingtips (SOLID_WING_OUT out along its right wing, either side, SOLID_WING_R each) — is tested against the solids at
// world.toEpoch(the step's stamp). It runs before the arena's wall, so in a solid arena the shell is what a bot dies on.
//   hard   (the desk, a wall, the floor, the fan — whose blades stand where that epoch time puts them, D-07): down at
//          once — a crash, nobody's kill — with botDown.solid the solid's id ('room' for the shell, 'fan' for a blade)
//   soft   (bedding, the curtain, the plush toy; D-06): no crash. The bot is pushed out along the contact's normal until
//          it is 0.5 u clear and its speed is multiplied by SOFT_SLOW, on every frame it touches; and it loses SOFT_HP,
//          at most once per SOFT_CD frames (bot.softAt: the frame of the last cost). bot.softHits counts those costs for
//          the life of the bot's record (a statistic for tests/ctf-balance.mjs; respawns do not reset it). Worn down to 0
//          HP it goes down as on a hard thing, botDown.solid naming the soft one. Where the push leaves it against
//          something hard, that is a crash on the same step
// adapter.volume is the shared brain's optional world.volume (src/sim/ace.js):
//   ceiling, groundMargin, patrolY   the world's own (the room's ceiling in place of the islands' sky; a floor margin small
//                                    enough for the gap under the bed; the height patrol legs are drawn around)
//   ceilingMargin                    RIVAL.ceilingMargin, as on the islands
//   avoid(p, fwd, ahead, des)        bends the brain's desired heading away from the solids ahead: AVOID_RAYS (the nose
//                                    and four rays round it) of radius AVOID_R, each `ahead` long, pushing by AVOID_GAIN.
//                                    One exception, a bot's own: while its record's throughFan is set — the objective
//                                    layer sets it for a pass through the fan it has timed (roles.mjs, D-11) — a ray
//                                    that meets a blade is left out, or the push would turn it off its line under the
//                                    blades it is passing between. The hub, the rod and everything else still count
//   blocked(a, b)                    whether anything solid lies between two points: the brain takes no new target and
//                                    builds no missile lock through furniture
// Every query is made at world.toEpoch(the sim clock): the fan stands where it stands at that moment.
// The bots' weapons (combat.mjs `obstacles`): bullets are spent on furniture, hard or soft, missiles burst on it and lose
// their lock when the target goes behind it, and a player's missile ghost ends on it.
import { Object3D, Quaternion, Vector3 } from '../../three.module.min.js';
import { bombBlast, createAce, rewardAce, skillOf, stepAce, stepAceBomb } from '../../src/sim/ace.js';
import { DIFFICULTY_PRESETS, MISSILE_FINAL_SPEED, NAPALM_DURATION, NAPALM_TICK_INTERVAL, RIVAL, RIVAL_SKILL, bombAoERadius, bombCooldownTime, bombDamage,
    bulletDamage, bulletLife, bulletSpeed, ceilingLevel, gravity, groundLevel, maxSpeed, missileAoERadius, missileDamage, missileLife, napalmDamage,
    napalmRadius, shootCooldownTime } from '../../src/config.js';
import { HARD, SOFT } from '../../src/sim/solids.js';
import { arenaInward, arenaOutsideSoft, zoneOf } from '../../src/net/arena.js';
import { THINK_EVERY } from './roles.mjs';
import { BOT_FLAGS, UNIT_WEAPONS } from '../../src/net/protocol.js';
import { FLAG, flagPatrol, flagWaypoint } from '../../src/net/teamFlag.js';
import { airframeHit } from './airframe.mjs';
import { POSE_EXTRAPOLATE_MS, POSE_RING, createCombat, poseEntry } from './combat.mjs';

/** One sim step in ms (dt = 1 frame at 60 fps, as the browser's MAX_SIM_STEP). */
export const STEP_MS = 1000 / 60;
/** Most steps one advance() may run: a stalled server catches up 100 ms, not the whole stall (CPU, T-01-16). */
export const MAX_CATCHUP = 6;
/** XP a bot is worth (× its level when another bot shoots it down, as the host bots did). */
export const BOT_XP = 100;
/** Most bots that may chase one human at a time (BOT-06): two keeps a human busy without a pile-on of five. */
export const MAX_CHASERS = 2;
/** Bots' bombs and napalm falling at once in a room (more drops are skipped), and drops queued for SNAP.fx. */
export const MAX_BOMBS = 40, MAX_FX = 32;
/** Drops one SNAP carries (SNAP.fx, as the host's BOT.fx did); more wait for the next. */
export const FX_PER_SNAP = 8;
/** A bot against the solids of an authored world: its centre's radius. Smaller than its hit shape — a wall is not a bullet. */
export const SOLID_BOT_R = 5;
/** Its wingtips: this far out along its right wing, either side (the drawn airframe is about 31 wide). */
export const SOLID_WING_OUT = 12;
/** A wingtip's radius. */
export const SOLID_WING_R = 3;
/** Soft contact (bedding, a curtain, a plush toy; D-06): the HP it costs a bot, at most once per SOFT_CD frames of contact. */
export const SOFT_HP = 8;
/** Frames between two HP costs of soft contact (half a second). */
export const SOFT_CD = 30;
/** A bot's speed is multiplied by this on every frame it touches something soft. */
export const SOFT_SLOW = 0.6;
/**
 * The radius of the rays a bot's brain looks ahead with for solids (adapter.volume.avoid): its whole contact shape's reach
 * — a wingtip's far side is SOLID_WING_OUT + SOLID_WING_R from the centre whatever the bank — plus 1. Measured (ten bots,
 * 30 s, seeds 1 to 16): with the centre's own 5 the furniture downed 38 bots, 1.16 per 100 bot-seconds — 26 of them on the
 * chair's back, whose top edge a banked wing reaches while a ray of 5 clears it; with 16, 16 bots (0.45), and with
 * AVOID_GAIN 3 as well, 3 bots over seeds 1 to 32 (0.04).
 */
export const AVOID_R = SOLID_WING_OUT + SOLID_WING_R + 1;
/** How hard a blocked ray pushes the heading: × (1 − the contact's fraction along the ray). Measured: 1.5 to 6 do alike, 1 is too weak. */
export const AVOID_GAIN = 3;
/** Those rays, as [yaw, pitch] offsets from the nose in radians: straight ahead, right, left, up, down. */
export const AVOID_RAYS = Object.freeze([[0, 0], [0.35, 0], [-0.35, 0], [0, 0.26], [0, -0.26]].map(r => Object.freeze(r)));

// --- Player hits on bots (BOT-02): limits derived from the player's own weapons ----------------------------------
// The player's damage multiplier at its peak: game/progression.js adds .25 per level, .01 less per level above 20,
// so it stops growing at level 45 (1 + 19 × .25 + .24 + .23 + … + .01 = 8.75). Same formula; progression.js itself
// cannot be imported here (DOM).
function peakDamageMultiplier() {
    let m = 1;
    for (let level = 2; ; level++) {
        const gain = Math.max(0, .25 - .01 * Math.max(0, level - 20));
        if (gain <= 0) return m;
        m += gain;
    }
}
const PEAK = peakDamageMultiplier();
/** One hit of each weapon from a player at peak level (combat/weapons.js, combat/projectiles.js rounding). */
const PEAK_HIT = Object.freeze({
    bullet: Math.round(bulletDamage * PEAK), missile: Math.round(missileDamage * PEAK),
    bomb: Math.round(bombDamage * PEAK), napalm: Math.max(1, Math.round(napalmDamage * PEAK)),
});
/** Damage one BOT_HIT may claim, by weapon: a peak-level hit × 1.5 → { bullet: 14, missile: 1050, bomb: 525, napalm: 197 }. */
export const BOT_HIT_CAPS = Object.freeze(Object.fromEntries(UNIT_WEAPONS.map(w => [w, Math.ceil(PEAK_HIT[w] * 1.5)])));
/**
 * Damage one shooter may deal to bots per second: everything a peak-level player can land in a second × 1.5 — a full
 * second of gunfire, a missile pair, two bombs (bombCooldownTime) and napalm ticks → 3746.
 */
export const BOT_HIT_BUDGET_PER_S = Math.round(1.5 * (60 / shootCooldownTime * PEAK_HIT.bullet + 2 * PEAK_HIT.missile
    + Math.ceil(60 / bombCooldownTime) * PEAK_HIT.bomb + 60 / NAPALM_TICK_INTERVAL * PEAK_HIT.napalm));
/** How far back the bot poses go that a claimed hit point is checked against (the client draws bots ~100 ms late, plus lag). */
export const BOT_HIT_HISTORY_MS = 300;
const BOT_SPAN = RIVAL.wingHalfSpan + RIVAL.wingRadius, HIT_SLACK = 15; // a bot's hit shape reaches 19 from its centre
/** Claimed hit point → nearest recent bot pose, by weapon: the hit shape plus the weapon's splash, plus slack. */
export const BOT_HIT_TOLERANCE = Object.freeze({
    bullet: BOT_SPAN + HIT_SLACK, missile: BOT_SPAN + missileAoERadius + HIT_SLACK,
    bomb: BOT_SPAN + bombAoERadius + HIT_SLACK, napalm: BOT_SPAN + napalmRadius + HIT_SLACK,
});
// Shooter (latest pose) → hit point: how far the weapon travels in its life plus how far the shooter can fly meanwhile
// (dive speed, VALIDATION), + 50. Bombs fall at most from the ceiling; napalm then burns NAPALM_DURATION.
const PLANE_MAX = maxSpeed * 1.8, FALL = Math.sqrt(2 * (ceilingLevel - groundLevel) / gravity);
export const BOT_HIT_REACH = Object.freeze({
    bullet: Math.round((bulletSpeed + PLANE_MAX) * bulletLife + 50),
    missile: Math.round((MISSILE_FINAL_SPEED + PLANE_MAX) * missileLife + 50),
    bomb: Math.round(2 * PLANE_MAX * FALL + 50),
    napalm: Math.round(2 * PLANE_MAX * FALL + PLANE_MAX * NAPALM_DURATION + 50),
});
/** A ram counts when the player was this close to the bot. */
export const RAM_RANGE = 40;
/** A missile hit on a bot counts only this long after the shooter's last FIRE missile: a missile's life, plus 1 s of lag. */
export const MISSILE_CLAIM_MS = Math.round(missileLife / 60 * 1000) + 1000;

// Each ray as weights on the nose, the level right of it and the up at right angles to both: [ahead, right, up]
const RAY_AXES = AVOID_RAYS.map(([yaw, pitch]) => [Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch)]);
const WORLD_UP = new Vector3(0, 1, 0);
const hitRecord = () => ({ kind: 0, id: null, nx: 0, ny: 0, nz: 0, depth: 0, t: 0, px: 0, py: 0, pz: 0 });
const DIFFICULTY = DIFFICULTY_PRESETS.normal;        // D-10: one fixed difficulty; the tier scales the bot itself
const FIRING_FRAMES = 15;                            // SNAP firing bit: fired within the last 250 ms
const HISTORY = 24;                                  // bot poses kept (one per step: 400 ms)
const NONE = Object.freeze([]);
const r2 = v => +v.toFixed(2), r3 = v => +v.toFixed(3), r4 = v => +v.toFixed(4);
const okVec = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);

export function createRoomSim({ world, rng, onEvent = () => {}, hitWindowMs = undefined, playerHitR = undefined, levelCap = null, arena = null, objective = null, maxChasers = MAX_CHASERS }) {
    const bots = new Map();   // id → bot, in id order (ids only grow)
    const humans = new Map(); // id → { id, team, name, alive, posed, position, quaternion, speed, target }
    let nextId = 1, frame = 0, t = 0, clock = 0;
    let last = null, acc = 0; // advance(): the previous call's server ms; time owed, in 1/60 ms (one step = 1000)
    let scoring = true;       // setScoring: false while the match is not live (warmup, results) — no bot earns XP then

    const botOf = ace => bots.get(ace.id);
    // The RoomWorld lists pickups as bare points; the brain wants items with .position, stable per item (cooldowns)
    // While scoring is off the XP markers are left out (the shared brain pays them through rewardAce, not creditKill);
    // markers only ever give XP, and the collectibles stay the same objects (their cooldowns), so nothing else changes.
    // In an arena room only the pickups a bot can reach are listed (T5): a hurt or dry bot flies to the nearest collectible
    // within 1500, and that one can stand past the wall — or past the line the bots turn back at, where it would never get there.
    const pickupItems = new WeakMap();
    const reachable = p => zoneOf(arena, p.x, p.z) !== 'out' && !arenaOutsideSoft(arena, p.x, p.z);
    function pickups() {
        const src = world.pickups;
        let items = pickupItems.get(src);
        if (!items) {
            const wrap = list => (arena ? (list ?? []).filter(reachable) : list ?? []).map(p => ({ position: p }));
            items = { collectibles: wrap(src.collectibles), markers: wrap(src.markers) };
            items.noXp = { collectibles: items.collectibles, markers: NONE };
            pickupItems.set(src, items);
        }
        return scoring ? items : items.noXp;
    }
    const flagGround = () => world.heightAt(FLAG.x, FLAG.z);

    // Farming (BOT-08): the manifest's units as the brain's farm entries, one stable entry per unit
    const farmEntries = new WeakMap();
    function farmEntry(u) {
        let e = farmEntries.get(u);
        if (!e) {
            e = { id: u.n, air: false, hostile: true, position: u.position, quaternion: null, speed: 0, collisionRadius: u.r,
                alive: weapon => (world.canDamage ? world.canDamage(u.n, weapon) : u.hp > 0) }; // the unit table's rule (server/world.mjs)
            farmEntries.set(u, e);
        }
        return e;
    }
    let farmFilter = null; // setFarmFilter: the only units a bot may farm (a Set of unit ids), or null — all of them
    /** The hostile ground units still standing (A5: moving air units are the host's, so bots leave them alone) — with a farm filter, only its units. */
    function* farmUnits() {
        for (const u of world.units ?? NONE) if (u.hostile && !u.air && u.hp > 0 && (!farmFilter || farmFilter.has(u.n))) yield farmEntry(u);
    }
    /** Restrict farming to the units whose ids are in `ids` (a Set; a co-op wave's ground objective), or lift the restriction (null — the default). */
    function setFarmFilter(ids) { farmFilter = ids instanceof Set ? ids : null; }
    const bombs = []; // falling: { position, v, weapon, owner } (stepAceBomb)
    let fx = [];      // SNAP.fx queue

    /**
     * A fresh body and brain for `bot` (spawn, respawn or a fresh match): level, max HP and XP carry over when given. What
     * kind of pilot it is comes from its record's spec, never from the caller, so a respawn cannot turn an arena bot back
     * into a TDM one (R2): `rally: false` draws no pole waypoint and sets no rally.
     */
    function makeAce(bot, { p, q, level = 1, maxHp = null, xp = 0 }) {
        const tier = RIVAL_SKILL[bot.tierName], ground = flagGround();
        const spec = bot.spec ?? {}, arenaBot = spec.rally === false;
        const group = new Object3D();
        group.position.set(p[0], p[1], p[2]);
        group.quaternion.set(q[0], q[1], q[2], q[3]);
        group.updateMatrixWorld(true);
        const hp = maxHp ?? Math.round(RIVAL.baseHp * tier.hp * (1 + RIVAL.hpPerAce * (level - 1)));
        const ace = createAce({ id: bot.id, callsign: bot.name, group, hp, xp: BOT_XP, level, tier, lastKnown: group.position.clone(),
            waypoint: arenaBot ? null : (spec.waypoint ?? flagWaypoint(rng, ground)), patrol: spec.patrol ?? flagPatrol(ground),
            farms: spec.farms ?? true, rally: arenaBot ? false : true, quiet: spec.quiet ?? true });
        ace.tier = tier;
        ace.team = bot.team; // its bullets never hit its own team (combat.mjs)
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
            if (bot.ace.ai.targetId !== h.id && chasers(h.id, bot) >= maxChasers) continue; // enough bots on this one already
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

    /** Bot-vs-bot mid-air, as single-player tests it: this bot's centre and wingtips against the other's airframe (airframe.mjs). */
    function collideWith(bot) {
        const me = bot.ace.group;
        for (const o of bots.values()) if (o !== bot && o.alive && airframeHit(me, o.ace.group)) return o.ace;
        return null;
    }

    const solidOut = hitRecord(), softOut = hitRecord(), wing = new Vector3(); // step(): the solids' answer, the first soft contact, a bot's right wing
    const sightOut = hitRecord(), rayOut = hitRecord(), right = new Vector3(), up = new Vector3(); // lines of sight and weapon paths; avoid(): a ray, the level right, the up of the nose
    /**
     * A bot's contact shape — its centre, then its right and left wingtips — against the solids at epoch time tMs: HARD at
     * the first hard contact (solidOut names the solid), else SOFT when a point touches something soft (softOut holds the
     * first such contact), else 0.
     */
    function contact(pos, q, tMs) {
        wing.set(1, 0, 0).applyQuaternion(q).multiplyScalar(SOLID_WING_OUT);
        let soft = 0;
        for (let i = 0; i < 3; i++) {
            const side = i === 2 ? -1 : i, k = world.solids.hit(pos.x + wing.x * side, pos.y + wing.y * side, pos.z + wing.z * side, i ? SOLID_WING_R : SOLID_BOT_R, tMs, solidOut);
            if (k === HARD) return HARD;
            if (k === SOFT && !soft) { soft = SOFT; Object.assign(softOut, solidOut); }
        }
        return soft;
    }
    /** adapter.volume.blocked: whether anything solid — furniture hard or soft, the fan, the room's shell — lies between a and b now. */
    const blocked = (a, b) => world.solids.segment(a.x, a.y, a.z, b.x, b.y, b.z, 1, world.toEpoch(clock), sightOut) !== 0;
    /**
     * adapter.volume.avoid: bend the desired heading `des` away from the solids within `ahead` units of p along the nose
     * `fwd`. Five rays (AVOID_RAYS, radius AVOID_R) are cast; a blocked side ray pushes `des` to the other side by
     * AVOID_GAIN × (1 − t) (t: how far along the ray the contact is), a blocked centre ray pushes it along the contact's
     * normal by the same measure, and when the centre ray is blocked with nothing to choose between the sides `des` is
     * lifted: over it. The fan stands where it is now (its blades are not led).
     * `des` is left unnormalised (the brain does that).
     */
    function avoid(p, fwd, ahead, des) {
        const tMs = world.toEpoch(clock);
        right.crossVectors(WORLD_UP, fwd);
        if (right.lengthSq() < 1e-8) right.set(1, 0, 0); else right.normalize(); // a vertical nose has no level right: any will do
        up.crossVectors(fwd, right);
        let side = 0, lift = 0, centre = false;
        for (let i = 0; i < RAY_AXES.length; i++) {
            const axes = RAY_AXES[i], f = axes[0], r = axes[1], u = axes[2];
            const dx = (fwd.x * f + right.x * r + up.x * u) * ahead, dy = (fwd.y * f + right.y * r + up.y * u) * ahead, dz = (fwd.z * f + right.z * r + up.z * u) * ahead;
            if (!world.solids.segment(p.x, p.y, p.z, p.x + dx, p.y + dy, p.z + dz, AVOID_R, tMs, rayOut)) continue;
            if (rayOut.id === 'fan' && stepping?.throughFan) continue; // a pass through the fan it has timed (roles.mjs): a blade is not steered round
            const w = (1 - rayOut.t) * AVOID_GAIN;
            if (i === 0) { centre = true; des.x += rayOut.nx * w; des.y += rayOut.ny * w; des.z += rayOut.nz * w; }
            else { side -= Math.sign(r) * w; lift -= Math.sign(u) * w; } // away from the side the ray was blocked on
        }
        des.addScaledVector(right, side).addScaledVector(up, lift);
        if (centre && Math.abs(side) + Math.abs(lift) < 0.05) des.y += 0.6;
    }
    let stepping = null; // step(): the bot whose brain is stepping now — avoid() is one function for every bot, and one rule in it is a bot's own
    const held = [null]; // scratch: the one target a brain holds, as a list for the objective layer's filter
    /** The world adapter the shared brain sees (src/sim/ace.js contract). */
    const adapter = {
        rng,
        tier: ace => ace.tier,
        enemyDamage: () => DIFFICULTY.enemyDamage,
        enemyFireInterval: () => DIFFICULTY.enemyFireInterval,
        heightAt: (x, z) => world.heightAt(x, z),
        now: () => t,                       // frames, the unit of RIVAL.pickupCooldown
        gameOver: false,
        targets: ace => { // who it may hunt; an objective layer narrows the list by the bot's role (roles.mjs)
            const bot = botOf(ace), list = targetsFor(bot);
            return objective ? objective.targets(bot, list) : list;
        },
        targetById(id, ace) { // the target it holds: kept only while the objective layer still lists it, so a role's filter is not outlived by a lock
            const bot = botOf(ace), target = targetById(id, bot);
            if (!target || !objective) return target;
            held[0] = target;
            return objective.targets(bot, held).length ? target : null;
        },
        traffic: ace => trafficFor(botOf(ace)),
        incoming: ace => combat.incoming(ace.id), // the player missiles after this bot (ghosts, combat.mjs)
        pickups,
        farmUnits,                          // the World Manifest's hostile ground units
        decoy: m => combat.decoy(m),        // its flares spoofed a ghost
        fireGun(ace, target, muzzle, aim, damage) { // a real bullet, flown and checked by the server (combat.mjs)
            const b = botOf(ace);
            b.shots++; b.firedAt = frame;
            combat.spawnBullet(ace, target, muzzle, aim, damage, clock);
            // At an enemy unit: the bullet is the tracer everyone sees; its hit is single-player's roll by skill (rival.js)
            if (target.unit && rng() < 0.3 + 0.5 * skillOf(ace, adapter) && target.unit.alive('bullet')) adapter.unitHit(ace, target.unit, damage, 'bullet');
        },
        launchMissile: (ace, side, target) => { combat.spawnMissile(ace, side, target); }, // homes on the server (combat.mjs)
        dropBomb(ace, weapon, pos, vel) {   // falls on the server (step); every browser draws it from SNAP.fx
            if (bombs.length >= MAX_BOMBS) return;
            bombs.push({ position: pos.clone(), v: vel.clone(), weapon, owner: ace });
            fx.push([weapon, r2(pos.x), r2(pos.y), r2(pos.z), r4(vel.x), r4(vel.y), r4(vel.z)]);
            if (fx.length > MAX_FX) fx.shift();
        },
        unitHit(ace, unit, dmg, weapon) {   // server.mjs applies it to the unit table and relays it
            onEvent({ type: 'unitHit', n: unit.id, dmg: Math.round(dmg * 100) / 100, w: weapon, bot: ace.id, name: ace.callsign });
        },
        crash: ace => { downBot(ace.id, null, { crash: true }); },
        collide: ace => collideWith(botOf(ace)),
        midAir: (ace, other) => midAir(botOf(ace), botOf(other)),
    };
    if (levelCap != null) adapter.levelCap = levelCap; // D-09: HP and skill stop rising here (src/sim/ace.js); absent = uncapped
    // D-05: a smaller play area. Absent (TDM), the brain runs exactly what it did and draws nothing more (Pitfall 4)
    if (arena) adapter.arena = { outsideSoft: p => arenaOutsideSoft(arena, p.x, p.z), inward: (p, out) => arenaInward(arena, p.x, p.z, out) };
    // D-05, D-10: a room with solids of its own (an authored world). Absent otherwise — the islands' brain runs exactly what it did
    if (world.solids) adapter.volume = { ceiling: world.ceiling, groundMargin: world.groundMargin ?? 18, ceilingMargin: RIVAL.ceilingMargin, patrolY: world.patrolY, avoid, blocked };
    /** Attach (or with null, detach) the room's objective layer: it needs the sim, so server.mjs builds it after this. TDM never calls it. */
    function setObjective(o) {
        objective = o ?? null;
        if (objective) adapter.objective = objective; else delete adapter.objective;
    }
    if (objective) adapter.objective = objective;

    /**
     * Bot `a` flew into bot `b` (BOT-10): both go down, `b` first (the rammed plane is scored first), each with the other
     * as its collision partner (col) and no shooter — server.mjs credits an enemy partner with the kill. Enemies bank
     * each other's kill XP (BOT_XP × the other's level, as a shot kill pays), paid at the respawn; teammates get none.
     */
    function midAir(a, b) {
        if (!a || !b) return;
        const lvA = a.ace.level ?? 1, lvB = b.ace.level ?? 1;
        const downB = downBot(b.id, null, { crash: true, col: a.id }), downA = downBot(a.id, null, { crash: true, col: b.id });
        if (a.team === b.team) return;
        if (downB) creditKill(a.id, BOT_XP * lvB, { bank: true });
        if (downA) creditKill(b.id, BOT_XP * lvA, { bank: true });
    }

    /** A bot's bullet hit bot `victim` (D-08): at 0 HP it goes down, credited to the shooter, who gets BOT_XP × its level (D-11). */
    function hitBot(victim, dmg, byBotId, now) {
        if (!victim.alive) return;
        victim.ace.hp -= dmg;
        if (victim.ace.hp > 0) return;
        const lvl = victim.ace.level ?? 1;
        downBot(victim.id, byBotId, { now });
        creditKill(byBotId, BOT_XP * lvl);
    }
    const combat = createCombat({ rng, onEvent: ev => onEvent(ev), hitBot, enemyDamage: DIFFICULTY.enemyDamage, windowMs: hitWindowMs, playerHitR,
        // D-08: furniture is cover for the bots' bullets and missiles and the players' missile ghosts (combat.mjs); null on the islands
        obstacles: world.solids ? { blocks: (ax, ay, az, bx, by, bz, r, nowMs) => world.solids.segment(ax, ay, az, bx, by, bz, r, world.toEpoch(nowMs), sightOut) !== 0, ceiling: world.ceiling } : null });

    /** A new bot: { name, team, tierName, p, q, rally?, waypoint?, patrol?, farms?, quiet? } → the bot record (the spec stays on it). */
    function addBot(spec) {
        const bot = { id: `b${nextId}`, index: nextId++ - 1, name: spec.name, team: spec.team, tierName: spec.tierName, spec, ace: null, alive: true,
            downAt: null, respawnAt: null, shots: 0, firedAt: -Infinity, moved: 0, history: [], owedXp: 0, // owedXp: kill XP banked while down
            softAt: undefined, softHits: 0, // soft contact (an authored world): the frame of its last HP cost, and how many it has paid
            throughFan: false };            // set by the objective layer while it flies a pass through the fan it has timed (avoid() then leaves the blades alone)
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
        combat.dropOwner(id); // its shots in flight can't hit or credit it any more (WR-09)
        for (let i = bombs.length - 1; i >= 0; i--) if (bombs[i].owner === bot.ace) bombs.splice(i, 1);
        return bot;
    }

    /**
     * Bring a downed bot back at { p, q } (D-16): the same id, name and tier, its level, max HP and XP kept, full HP and
     * ammo, a fresh brain from its spec (a TDM bot rallies to a new flag waypoint; an arena bot does not); kill XP banked
     * while it was down (a collision kill) is paid now. False when the bot is unknown or alive.
     */
    function respawnBot(id, { p, q }) {
        const bot = bots.get(id);
        if (!bot || bot.alive) return false;
        const old = bot.ace;
        bot.ace = makeAce(bot, { p, q, level: old.level, maxHp: old.maxHp, xp: old.xp ?? 0 });
        bot.alive = true;
        bot.downAt = bot.respawnAt = null;
        bot.softAt = undefined;
        bot.history.length = 0;
        const owed = bot.owedXp;
        bot.owedXp = 0;
        if (owed > 0) rewardAce(bot.ace, owed, adapter);
        return true;
    }

    /** A fresh match (server.mjs): the bot starts over at { p, q } — level 1, base HP, no XP — whether it was up or down. */
    function restartBot(id, { p, q }) {
        const bot = bots.get(id);
        if (!bot) return false;
        bot.ace = makeAce(bot, { p, q });
        bot.alive = true;
        bot.downAt = bot.respawnAt = null;
        bot.softAt = undefined;
        bot.history.length = 0;
        bot.owedXp = 0; // no XP carries into a fresh match
        return true;
    }

    /** A new name for a bot (the director, at a fresh match only — stats are keyed by name): its record and its brain's callsign. */
    function renameBot(id, name) {
        const bot = bots.get(id);
        if (!bot || typeof name !== 'string' || !name) return false;
        bot.name = name;
        bot.ace.callsign = name;
        return true;
    }

    /**
     * XP for a bot's kill (D-11): rewardAce levels it — HP, skill and a full load, as in single-player. A downed bot can't
     * be rewarded; with `bank` (a collision: both went down) the XP waits on its record (owedXp) for its respawn.
     * → whether it was paid or banked.
     */
    function creditKill(botId, xp, { bank = false } = {}) {
        if (!scoring) return false; // warmup or results: nothing scores, so every match starts with the bots at level 1
        const bot = bots.get(botId);
        if (!bot) return false;
        if (bot.alive) { rewardAce(bot.ace, xp, adapter); return true; }
        if (!bank || !(xp > 0)) return false;
        bot.owedXp += xp;
        return true;
    }

    /** Whether kills pay bot XP: server.mjs turns it off for warmup and results and on for a live match and sudden death (03-02). */
    function setScoring(on) { scoring = !!on; }

    /** The server took unit `n` to 0 with bot `botId`'s hit: the bot is paid its XP × RIVAL.farmXp. → XP paid (0: none). */
    function farmKill(botId, n) {
        const u = world.unit?.(n);
        const xp = u ? Math.round(u.xp * RIVAL.farmXp) : 0;
        return xp > 0 && creditKill(botId, xp) ? xp : 0;
    }

    /**
     * Mark a bot down (shot, crashed, rammed) and report it; col: the collision partner's id (BOT-10); w: the weapon of a
     * player's validated killing hit (the medals read it, 03-07); solid: the id of the hard solid it flew into (an authored
     * world). False when it was not alive.
     */
    function downBot(id, by = null, { crash = false, now = clock, col = null, w = null, solid = null } = {}) {
        const bot = bots.get(id);
        if (!bot || !bot.alive) return false;
        bot.alive = false;
        bot.ace.hp = 0;
        bot.downAt = now;
        bot.respawnAt = null;
        const ev = { type: 'botDown', bot: id, name: bot.name, team: bot.team, lvl: bot.ace.level, by };
        if (crash) ev.crash = true;
        if (col !== null && col !== undefined) ev.col = col;
        if (typeof w === 'string') ev.w = w;
        if (typeof solid === 'string') ev.solid = solid;
        onEvent(ev);
        return true;
    }

    /** The humans in the room: [{ id, team, name?, alive? }]; known ones keep their last pose. */
    function setHumans(list) {
        const keep = new Map();
        for (const e of list) {
            let h = humans.get(e.id);
            if (!h) {
                h = { id: e.id, team: e.team, name: e.name ?? '', alive: true, posed: false, position: new Vector3(), quaternion: new Quaternion(), speed: 0,
                    budget: { start: -Infinity, used: 0 }, history: [], graceUntil: -Infinity, flareUntil: -Infinity, missileAt: -Infinity };
                h.target = { id: e.id, local: false, unit: null, position: h.position, quaternion: h.quaternion, flares: false,
                    get speed() { return h.speed; }, get alive() { return h.alive && h.posed; } };
            }
            h.team = e.team; h.name = e.name ?? h.name;
            if (e.alive !== undefined) h.alive = !!e.alive;
            keep.set(e.id, h);
        }
        for (const id of humans.keys()) if (!keep.has(id)) combat.clearHit(id); // a leaver's kill-credit record goes too (WR-07)
        humans.clear();
        for (const [id, h] of keep) humans.set(id, h);
    }

    /**
     * A human's accepted pose: { p: [x, y, z], q: [x, y, z, w], s, alive?, t?, spawn?, graceUntil?, flareUntil?, missileAt? } (t: server
     * ms of the report, default the sim clock; spawn: a fresh start, so the pose ring restarts). Each new position goes
     * into the human's pose ring (POSE_RING, oldest first) with its velocity, for the target-favouring hit window.
     * Non-finite points are ignored, q is normalised (ignored unless its length is 0.5-2) and s is clamped to 0-PLANE_MAX.
     */
    function updateHuman(id, pose) {
        const h = humans.get(id);
        if (!h || !pose) return;
        // What the bots aim at must stay sane (CR-01): finite points, a unit rotation, at most a diving plane's speed
        const p = okVec(pose.p, 3) ? pose.p : null, q = okVec(pose.q, 4) ? pose.q : null, qLen = q ? Math.hypot(q[0], q[1], q[2], q[3]) : 0;
        if (p) h.position.set(p[0], p[1], p[2]);
        if (qLen > 0.5 && qLen < 2) h.quaternion.set(q[0] / qLen, q[1] / qLen, q[2] / qLen, q[3] / qLen);
        if (Number.isFinite(pose.s)) h.speed = Math.max(0, Math.min(PLANE_MAX, pose.s));
        if (pose.alive !== undefined) h.alive = !!pose.alive;
        if (Number.isFinite(pose.graceUntil)) h.graceUntil = pose.graceUntil;
        if (Number.isFinite(pose.flareUntil)) h.flareUntil = pose.flareUntil;
        if (Number.isFinite(pose.missileAt)) h.missileAt = pose.missileAt;
        if (pose.spawn) h.history.length = 0;
        if (p) {
            const t = Number.isFinite(pose.t) ? pose.t : clock, ring = h.history, last = ring[ring.length - 1], p = h.position;
            const moved = !last || last.x !== p.x || last.y !== p.y || last.z !== p.z;
            if (moved && (!last || t >= last.t)) {
                const e = poseEntry(t, p, h.quaternion, h.speed);
                if (last && t === last.t) ring[ring.length - 1] = e; else ring.push(e);
                if (ring.length > POSE_RING) ring.shift();
            }
        }
        h.posed = true;
    }

    /** One sim step of dt frames: every living bot, in id order. `stamp`: server ms of this step (pose history). */
    function step(dt = 1, stamp = clock + STEP_MS * dt) {
        frame++; t += dt; clock = stamp;
        for (const bot of bots.values()) {
            if (!bot.alive) continue;
            if (objective && (frame + bot.index) % THINK_EVERY === 0) objective.think(bot, frame); // brain data only, before the brain reads it
            const pos = bot.ace.group.position, x = pos.x, y = pos.y, z = pos.z;
            stepping = bot;
            stepAce(bot.ace, dt, adapter);
            const q = bot.ace.group.quaternion;
            if (bot.alive && !(Number.isFinite(pos.x + pos.y + pos.z) && Number.isFinite(q.x + q.y + q.z + q.w))) {
                downBot(bot.id, null, { crash: true }); // a non-finite pose never crashes or respawns by itself: down it (CR-01)
                continue;
            }
            if (world.solids && bot.alive) { // an authored world: its centre and both wingtips against the furniture and the room shell
                const tMs = world.toEpoch(clock);
                let k = contact(pos, q, tMs);
                if (k === SOFT) { // something soft forgives (D-06): pushed out of it, slowed, and it costs HP once per SOFT_CD frames
                    const out = softOut.depth + 0.5;
                    pos.x += softOut.nx * out; pos.y += softOut.ny * out; pos.z += softOut.nz * out;
                    bot.ace.group.updateMatrixWorld(true);
                    bot.ace.fl.speed *= SOFT_SLOW;
                    bot.ace.velocity.multiplyScalar(SOFT_SLOW);
                    if (bot.softAt === undefined || frame - bot.softAt >= SOFT_CD) {
                        bot.softAt = frame;
                        bot.softHits++;
                        bot.ace.hp -= SOFT_HP;
                        if (bot.ace.hp <= 0) { downBot(bot.id, null, { crash: true, solid: softOut.id }); continue; } // worn down on the bedding
                    }
                    k = contact(pos, q, tMs); // where the push left it: against something hard, it is a crash all the same
                }
                if (k === HARD) {
                    downBot(bot.id, null, { crash: true, solid: solidOut.id }); // a hard solid is a crash, as the ground is (D-06)
                    continue;
                }
            }
            if (arena && bot.alive && zoneOf(arena, pos.x, pos.z) === 'out') {
                downBot(bot.id, null, { crash: true }); // past the arena's wall: instant death, for bots as for players (D-05)
                continue;
            }
            bot.moved += Math.hypot(pos.x - x, pos.y - y, pos.z - z);
            bot.history.push({ t: clock, x: pos.x, y: pos.y, z: pos.z });
            if (bot.history.length > HISTORY) bot.history.shift();
        }
        combat.step(dt, clock, humans, bots); // the bots' bullets fly and hit after everyone has moved
        for (let i = 0; i < bombs.length; i++) { // bombs and napalm: burst on the ground or water, hitting the units around
            if (!stepAceBomb(bombs[i], dt, adapter)) continue;
            const [b] = bombs.splice(i--, 1);
            bombBlast(b, adapter);
        }
    }

    /**
     * Run the 60 Hz steps owed since the last call (server ms); returns how many ran. Paused — no steps, nothing owed
     * — while the room has no humans or no World Manifest (BOT-07). Steps are stamped evenly between the two calls.
     */
    function advance(now) {
        if (!humans.size || !world.ready) { last = now; return 0; }
        const from = last ?? now, span = now - from;
        last = now;
        acc = Math.min(acc + Math.max(0, span) * 60, 1000 * MAX_CATCHUP);
        let n = 0;
        while (acc >= 1000) { acc -= 1000; n++; }
        for (let i = 1; i <= n; i++) step(1, from + span * i / n);
        return n;
    }

    /** Where a bot has been in the last BOT_HIT_HISTORY_MS before `now`, its current pose included. */
    function recentPoses(bot, now) {
        const p = bot.ace.group.position, out = [[p.x, p.y, p.z]];
        for (const e of bot.history) if (e.t >= now - BOT_HIT_HISTORY_MS && e.t <= now + BOT_HIT_HISTORY_MS) out.push([e.x, e.y, e.z]);
        return out;
    }
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const nearest = (list, p) => list.reduce((m, q) => Math.min(m, dist(q, p)), Infinity);
    /**
     * Whether human `h` is reporting: its newest pose is at most POSE_EXTRAPOLATE_MS old at `now`. Past that the bots'
     * fire can't hit it (combat.mjs poseAt → unknown, a miss: lag favours the target, D-06), so it can't hit them either
     * (WR-05): playerHit refuses its damage claims until it reports again — rare reports are no shield. Rams and missile
     * ghosts are not refused: a ram costs the rammer its life and a ghost does no damage, so neither is a shield, and the
     * client sends both mid-frame, before that frame's STATE (a slow device would lose them).
     */
    function reporting(h, now) {
        const last = h.history[h.history.length - 1];
        return !!last && now - last.t <= POSE_EXTRAPOLATE_MS;
    }

    /**
     * A human's claimed hit on a bot — BOT_HIT { bot, dmg, w, p, ram? } (p: needed unless ram) — checked and applied (RESEARCH Pattern 8).
     * → null (rejected) · { applied: dmg } · { down: true, bot, by, dmg } · { down: true, bot, by: null, ram: true }.
     */
    function playerHit(shooterId, msg, now = clock) {
        const h = humans.get(shooterId);
        if (!h || !h.alive || !h.posed || !msg || typeof msg !== 'object') return null;  // 1. a living human with a pose
        const bot = typeof msg.bot === 'string' ? bots.get(msg.bot) : null;
        if (!bot || !bot.alive) return null;                                            // 2. the bot exists and is alive
        const recent = recentPoses(bot, now), me = [h.position.x, h.position.y, h.position.z];
        if (h.team === bot.team) return null;                                           // 3. no friendly fire (rams included: WR-02)
        if (msg.ram === true) {                                                         // flew into it: both go down (server.mjs downs the human)
            if (nearest(recent, me) > RAM_RANGE) return null;
            h.alive = false; // no second ram before it respawns
            downBot(bot.id, null, { crash: true, now, col: shooterId }); // a collision: server.mjs credits the rammer (BOT-10)
            return { down: true, bot: bot.id, by: null, ram: true };
        }
        if (!reporting(h, now)) return null;                                            // 4. one the bots could hit now (WR-05)
        const w = msg.w;
        if (!UNIT_WEAPONS.includes(w)) return null;                                     // 5. a known weapon
        let dmg = Number(msg.dmg);
        if (!(dmg > 0) || !Number.isFinite(dmg)) return null;
        dmg = Math.min(dmg, BOT_HIT_CAPS[w]);                                           // 6. per-message cap
        const p = msg.p;                                                                // 7. hit point (required, WR-03) vs the bot's
        if (!okVec(p, 3)) return null;                                                  //    recent poses, and the shooter within reach
        if (nearest(recent, p) > BOT_HIT_TOLERANCE[w] || dist(me, p) > BOT_HIT_REACH[w]) return null;
        if (w === 'missile' && !(now >= h.missileAt && now - h.missileAt <= MISSILE_CLAIM_MS)) return null; // 8. it fired a missile lately
        const b = h.budget;                                                             // 9. per-shooter, per-second budget
        if (now - b.start >= 1000 || now < b.start) { b.start = now; b.used = 0; }
        const left = BOT_HIT_BUDGET_PER_S - b.used;
        if (left <= 0) return null;
        dmg = Math.round(Math.min(dmg, left) * 100) / 100;
        b.used += dmg;
        bot.ace.hp -= dmg;
        if (bot.ace.hp > 0) return { applied: dmg };
        downBot(bot.id, shooterId, { now, w }); // w passed check 5: a known weapon
        return { down: true, bot: bot.id, by: shooterId, dmg };
    }

    /**
     * A living human fired a missile locked on bot `botId` (FIRE tb): a ghost from `p` along `d` for that bot's brain
     * (D-14). Only at a living enemy bot; → the ghost, or null (unknown or friendly bot, dead shooter, bad vectors, cap).
     */
    function playerMissile(shooterId, p, d, botId, now = clock) {
        const h = humans.get(shooterId), bot = typeof botId === 'string' ? bots.get(botId) : null;
        if (!h || !h.alive || !h.posed || !bot || !bot.alive || bot.team === h.team) return null;
        const vec = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
        if (!vec(p) || !vec(d)) return null;
        return combat.playerMissile(shooterId, p, d, botId, now);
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
        bots, humans, world, adapter, combat,
        get frame() { return frame; },
        get clock() { return clock; },
        get objective() { return objective; },
        addBot, removeBot, respawnBot, restartBot, renameBot, downBot, creditKill, farmKill, setScoring, setObjective, setFarmFilter, setHumans, updateHuman, step, advance, playerHit, playerMissile, snapshot, roster,
        takeShots: () => combat.takeShots(),
        /** SNAP.fx: the oldest FX_PER_SNAP bombs and napalm dropped and not yet taken (the rest wait for the next call). */
        takeFx: () => fx.splice(0, FX_PER_SNAP),
    };
}
