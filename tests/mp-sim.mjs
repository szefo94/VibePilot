// Headless room simulation tests (server/sim/roomSim.mjs + botDirector.mjs over src/sim). No sockets, no browser.
//   node tests/mp-sim.mjs   (part of npm run test:mp)
import { Object3D, Quaternion, Vector3 } from '../three.module.min.js';
import { GRACE_PERIOD, RIVAL, RIVAL_SKILL, ceilingLevel, groundLevel, missileLife, waterLevel } from '../src/config.js';
import { BOSS_KINDS, LIMITS, MODES, PROTOCOL_VERSION, cleanName, cleanRules, rulesWire, teamSpawn } from '../src/net/protocol.js';
import * as PROTOCOL from '../src/net/protocol.js'; // the Map rule's exports are read off the namespace: a missing one is a failed check, not a load error
import { CYCLE_BONUS_XP, CYCLE_POINTS, DEFAULT_ROTATION, MAX_STEPS, ROT_MAX_CHARS, STEP_MODES, cleanRotation, cycleWinners, decodeRotation, encodeRotation } from '../src/net/rotation.js';
import { ARENAS, arenaFor, arenaInward, arenaOutsideSoft, arenaPatrol, arenaRespawn, arenaSpawn, arenaWaypoint, flagPole, insideCylinder, keepOutSites, zoneOf } from '../src/net/arena.js';
import * as ARENA from '../src/net/arena.js'; // arenaWire and arenaHash are read off the namespace, as the Map rule's exports are
import { CALLSIGN_FIRST, CALLSIGN_SECOND } from '../src/net/callsigns.js';
import { FLAG, flagTopY } from '../src/net/teamFlag.js';
import { mulberry32 } from '../src/sim/rng.js';
import { rewardAce, skillOf } from '../src/sim/ace.js';
import { BOT_HIT_BUDGET_PER_S, BOT_HIT_CAPS, BOT_HIT_TOLERANCE, BOT_XP, FX_PER_SNAP, MAX_CATCHUP, MAX_CHASERS, MISSILE_CLAIM_MS, SOFT_CD, SOFT_HP, SOFT_SLOW, SOLID_BOT_R, SOLID_WING_OUT, SOLID_WING_R,
    STEP_MS, createRoomSim } from '../server/sim/roomSim.mjs';
import { BOT_SLOTS, SPAWN_CLEARANCE, createBotDirector } from '../server/sim/botDirector.mjs';
import { BOT_HIT_WINDOW_MS, GHOSTS_PER_PLAYER, LAST_HIT_MS, PLAYER_HIT_R, POSE_EXTRAPOLATE_MS, createCombat } from '../server/sim/combat.mjs';
import { FALL_MIN, FALL_S, FLAK_DAMAGE, FLAK_PERIOD_MS, GROUND_RETURN_MS, STALEMATE_MS, createFlags } from '../server/sim/flags.mjs';
import * as FLAGS from '../server/sim/flags.mjs'; // the landing rule's exports are read off the namespace: a missing one is a failed check, not a load error
import { ALLY_BOMB_R, ALLY_HOME_PATROL, ALLY_OFFSETS, ALLY_PATROL, ALLY_REJOIN, ATTACK_RADIUS, CHASE_R, CONFIRM, DWELL_FRAMES, FAN_ABORT_DROP, FAN_CLEAR, FAN_COMMIT_DROP, FAN_GATE_R, FAN_GATE_WINDOW_MS, FAN_HOLD_REACH, INFER_EVERY, LANE_NODE_R,
    PATH_NODE_R, PATH_PASS_R, R_DEF, ROLES, THINK_EVERY, createAllyObjective, createObjective, inferHumanRole, quotas } from '../server/sim/roles.mjs';
import { ARC, EDGE, KIT_LIFT, KIT_RING, createWaveRun } from '../server/sim/waves.mjs';
import { COOP, SECTORS, composeWave, describeWave, gradeRun, objectiveWaves, spawnSector, waveBudget } from '../src/net/coopRun.js';
import { createUnitTable } from '../server/world.mjs';
import { CLUSTER, bedroomWorld, hillyWorld } from './helpers/world.mjs';
import { playMatch, summarise } from './ctf-balance.mjs';

let failures = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };

/** A room with bots: its sim and director, teams filled for `humans` ([red, blue]). */
function makeRoom(seed = 7, humans = [0, 0], humanNames = [], onEvent = undefined) {
    const rng = mulberry32(seed), world = hillyWorld();
    const sim = createRoomSim({ world, rng, onEvent });
    const director = createBotDirector(sim, rng);
    director.sync(humans, 0, humanNames);
    return { sim, director, world };
}
const living = sim => [...sim.bots.values()].filter(b => b.alive);
const finitePose = b => [b.ace.group.position.x, b.ace.group.position.y, b.ace.group.position.z, ...b.ace.group.quaternion.toArray()].every(Number.isFinite);

// --- Task 1: a whole TDM match of tiered, named bots flies headless -------------------------------------------

{   // headlessMatchFlies: 10 bots, 1800 steps (30 s): finite poses, everyone moves, bots find enemy targets
    const { sim } = makeRoom(7);
    const engaged = new Set();
    let finite = true;
    for (let i = 0; i < 1800; i++) {
        sim.step(1);
        for (const b of living(sim)) {
            if (!finitePose(b)) finite = false;
            const tg = b.ace.ai.targetId, other = tg != null ? sim.bots.get(tg) : null;
            if (other && other.team !== b.team) engaged.add(b.id);
        }
    }
    const moved = [...sim.bots.values()].map(b => Math.round(b.moved));
    check('headlessMatchFlies', sim.bots.size === 10 && finite && moved.every(m => m > 300) && engaged.size >= 2,
        { bots: sim.bots.size, finite, moved, engaged: engaged.size, alive: living(sim).length });
}

{   // tiersPerTeam: each team's slots are BOT_SLOTS, and every ace carries RIVAL_SKILL[tierName]
    const { sim, director } = makeRoom(11);
    const tiers = [0, 1].map(team => director.slots[team].map(id => sim.bots.get(id).tierName));
    const stored = [...sim.bots.values()].every(b => b.ace.tier === RIVAL_SKILL[b.tierName] && sim.adapter.tier(b.ace) === RIVAL_SKILL[b.tierName]);
    const teamsOk = [0, 1].every(team => director.slots[team].every(id => sim.bots.get(id).team === team));
    const hpOk = [...sim.bots.values()].every(b => b.ace.maxHp === Math.round(RIVAL.baseHp * RIVAL_SKILL[b.tierName].hp));
    check('tiersPerTeam', tiers.every(t => JSON.stringify(t) === JSON.stringify(BOT_SLOTS)) && stored && teamsOk && hpOk, { tiers, stored, teamsOk, hpOk });
}

{   // directorDefaultTiers: no options = 5 a side in BOT_SLOTS order, and { teamSize: 5 } draws exactly the same bots
    const build = opts => {
        const rng = mulberry32(17), sim = createRoomSim({ world: hillyWorld(), rng });
        const director = opts ? createBotDirector(sim, rng, opts) : createBotDirector(sim, rng);
        director.sync([0, 0], 0);
        return [...sim.bots.values()].map(b => [b.team, b.tierName, b.name, ...b.ace.group.position.toArray().map(v => +v.toFixed(3))]);
    };
    const plain = build(), five = build({ teamSize: 5 });
    const order = [0, 1].every(t => JSON.stringify(plain.filter(b => b[0] === t).map(b => b[1])) === JSON.stringify(BOT_SLOTS));
    check('directorDefaultTiers', plain.length === 10 && order && JSON.stringify(plain) === JSON.stringify(five), { plain: plain.length, five: five.length, order });
}

{   // directorTeamSize (bench rooms, Sweep B): teamSize 20 → 40 bots, tiers cycling BOT_SLOTS four times per team, unique names
    const rng = mulberry32(19), sim = createRoomSim({ world: hillyWorld(), rng });
    const director = createBotDirector(sim, rng, { teamSize: 20 });
    director.sync([0, 0], 0);
    const tiers = [0, 1].map(team => director.slots[team].map(id => sim.bots.get(id).tierName));
    const cycle = [...BOT_SLOTS, ...BOT_SLOTS, ...BOT_SLOTS, ...BOT_SLOTS];
    const names = [...sim.bots.values()].map(b => b.name.toLowerCase());
    const defined = [...sim.bots.values()].every(b => b.tierName && b.ace.tier === RIVAL_SKILL[b.tierName] && b.ace.maxHp > 0);
    director.sync([1, 0], 0); // a human on red: red keeps 19
    check('directorTeamSize', sim.bots.size === 39 && director.slots[0].length === 19 && director.slots[1].length === 20
        && tiers.every(t => JSON.stringify(t) === JSON.stringify(cycle)) && defined && new Set(names).size === 40,
    { bots: sim.bots.size, tiers, defined, unique: new Set(names).size });
}

{   // directorWantedNames (PROF-05, D-13): a wanted nemesis name goes to the team's ace slot when it is created, and to
    // its ace at a restart; a wanted name another bot or a human already has is skipped
    const rng = mulberry32(23), sim = createRoomSim({ world: hillyWorld(), rng });
    const director = createBotDirector(sim, rng);
    director.sync([0, 0], 0, ['Licho Pilot'], [[], ['Ghost Hornet']]);
    const ace = team => sim.bots.get(director.slots[team][0]);
    const created = { name: ace(1).name, tier: ace(1).tierName, callsign: ace(1).ace.callsign };
    const red0 = ace(0).name, roster0 = sim.roster().find(b => b.id === ace(0).id)?.name;
    director.restart([['Licho'], []]);
    const renamed = { name: ace(0).name, callsign: ace(0).ace.callsign, roster: sim.roster().find(b => b.id === ace(0).id)?.name, blue: ace(1).name };
    // Taken: by another bot (blue's ace is Ghost Hornet) and by a human ('Iron Wolf'); a free one after them is used
    director.restart([['Ghost Hornet'], []]);
    const keptForBot = ace(0).name;
    const rng2 = mulberry32(23), sim2 = createRoomSim({ world: hillyWorld(), rng: rng2 }), d2 = createBotDirector(sim2, rng2);
    d2.sync([0, 0], 0, ['Iron Wolf'], [['iron wolf', 'Bies'], []]);
    const skipHuman = sim2.bots.get(d2.slots[0][0]).name;
    check('directorWantedNames', created.name === 'Ghost Hornet' && created.tier === 'hard' && created.callsign === 'Ghost Hornet' && red0 === roster0 && red0 !== 'Licho'
        && renamed.name === 'Licho' && renamed.callsign === 'Licho' && renamed.roster === 'Licho' && renamed.blue === 'Ghost Hornet' && keptForBot === 'Licho' && skipHuman === 'Bies',
    { created, red0, renamed, keptForBot, skipHuman });
}

{   // directorNoWantedSameNames: empty wanted lists draw exactly what no argument draws (no extra rng draws)
    const build = withWanted => {
        const rng = mulberry32(29), sim = createRoomSim({ world: hillyWorld(), rng }), director = createBotDirector(sim, rng);
        if (withWanted) director.sync([0, 0], 0, ['Red Baron'], [[], []]); else director.sync([0, 0], 0, ['Red Baron']);
        if (withWanted) director.restart([[], []]); else director.restart();
        director.sync([1, 1], 0, ['Red Baron', 'Sky Ace']);
        director.sync([0, 0], 0, ['Red Baron']);
        return { names: [...sim.bots.values()].map(b => b.name), next: rng() };
    };
    const a = build(true), b = build(false);
    check('directorNoWantedSameNames', JSON.stringify(a) === JSON.stringify(b) && a.names.length === 10, { a, b });
}

{   // namesUnique: 10 unique pool names, clean, never a human's (390 of the 400 names are "taken" by humans here)
    const pool = CALLSIGN_FIRST.flatMap(a => CALLSIGN_SECOND.map(b => `${a} ${b}`));
    const humanNames = pool.slice(0, 390).map((n, i) => (i % 2 ? n.toUpperCase() : n));
    const { sim } = makeRoom(13, [0, 0], humanNames);
    const names = [...sim.bots.values()].map(b => b.name), lower = names.map(n => n.toLowerCase());
    const humanLower = new Set(humanNames.map(n => n.toLowerCase()));
    const ok = names.length === 10 && new Set(lower).size === 10 && names.every(n => pool.includes(n) && cleanName(n) === n && n.length <= LIMITS.nameMax)
        && lower.every(n => !humanLower.has(n));
    const allFit = pool.every(n => cleanName(n) === n && n.length <= LIMITS.nameMax);
    check('namesUnique', ok && allFit, { names, allFit });
}

{   // rallyToFlag: every new bot rallies to its own spot in the flag box
    const { sim, world } = makeRoom(17);
    const top = flagTopY(world.heightAt(FLAG.x, FLAG.z));
    const bad = [...sim.bots.values()].filter(b => {
        const { rally, waypoint } = b.ace.ai;
        return !rally || !waypoint || Math.abs(waypoint.x - FLAG.x) > 150 || Math.abs(waypoint.z - FLAG.z) > 150 || waypoint.y < top + 30 || waypoint.y > top + 70
            || !rally.equals(waypoint) || b.ace.patrol?.radius !== FLAG.patrolRadius;
    }).map(b => b.id);
    check('rallyToFlag', bad.length === 0, { bad, top });
}

{   // snapshotShape: [[id, x, y, z, qx, qy, qz, qw, s, hp, f]] rounded 2 / 4 / 3 dp, integer hp, f bits
    const { sim } = makeRoom(19);
    for (let i = 0; i < 120; i++) sim.step(1);
    const snap = sim.snapshot();
    const fixed = (v, k) => v === +v.toFixed(k);
    const ok = snap.length === living(sim).length && snap.every(e => e.length === 11 && typeof e[0] === 'string' && sim.bots.has(e[0])
        && e.slice(1).every(Number.isFinite) && [1, 2, 3].every(i => fixed(e[i], 2)) && [4, 5, 6, 7].every(i => fixed(e[i], 4))
        && fixed(e[8], 3) && Number.isInteger(e[9]) && Number.isInteger(e[10]) && e[10] >= 0 && e[10] <= 3);
    const roster = sim.roster();
    const rosterOk = roster.length === 10 && roster.every(r => ['id', 'name', 'team', 'tier', 'lvl', 'mh'].every(k => k in r));
    check('snapshotShape', ok && rosterOk, { first: snap[0], rosterOk });
}

// --- Task 2: bot management --------------------------------------------------------------------------------

{   // weakestLeaves: humans take the weakest slots first; the team's ace stays; the other team is untouched
    const { sim, director } = makeRoom(23);
    const tiersOf = team => director.slots[team].map(id => sim.bots.get(id)?.tierName);
    const ace0 = director.slots[0][0], blue = JSON.stringify(director.slots[1]);
    const removed = director.slots[0].slice(3);
    director.sync([1, 0], 0);
    const one = tiersOf(0), aceKept = director.slots[0][0] === ace0, gone = !sim.bots.has(removed[1]);
    director.sync([5, 0], 0);
    const full = director.slots[0].length;
    director.sync([0, 0], 0);
    const back = tiersOf(0), blueSame = JSON.stringify(director.slots[1]) === blue;
    const ok = JSON.stringify(one) === JSON.stringify(['hard', 'medium', 'medium', 'easy']) && aceKept && gone && full === 0
        && JSON.stringify(back) === JSON.stringify(BOT_SLOTS) && blueSame && sim.bots.size === 10;
    check('weakestLeaves', ok, { one, aceKept, gone, full, back, blueSame, bots: sim.bots.size });
}

{   // respawnAfter3s: a bot down at t is back at t + LIMITS.respawnMs (not before), same id, name, tier, level
    const { sim, director } = makeRoom(29);
    const id = director.slots[0][1], bot = sim.bots.get(id), was = { name: bot.name, tier: bot.tierName, lvl: bot.ace.level };
    const t = 10000, inSnap = () => sim.snapshot().some(e => e[0] === id);
    sim.downBot(id, null, { now: t });
    director.tick(t + LIMITS.respawnMs - 1);
    const absent = !bot.alive && !inSnap();
    director.tick(t + LIMITS.respawnMs);
    const back = sim.bots.get(id) === bot && bot.alive && inSnap() && bot.name === was.name && bot.tierName === was.tier && bot.ace.level === was.lvl
        && bot.ace.hp === bot.ace.maxHp && bot.ace.ai.rally !== null;
    check('respawnAfter3s', LIMITS.respawnMs === 3000 && absent && back, { absent, back, was });
}

{   // levelKeptOnRespawn: level 3 from kills, still level 3 with its grown max HP (full) after a respawn (D-16)
    const { sim, director } = makeRoom(31);
    const id = director.slots[1][0], bot = sim.bots.get(id);
    sim.creditKill(id, RIVAL.xpPerLevel * 1 + RIVAL.xpPerLevel * 2); // 250 to level 2, 500 to level 3
    const lvl = bot.ace.level, mh = bot.ace.maxHp, xp = bot.ace.xp;
    sim.downBot(id, 'p1', { now: 5000 });
    director.tick(5000 + LIMITS.respawnMs);
    const ok = lvl === 3 && bot.alive && bot.ace.level === 3 && bot.ace.maxHp === mh && bot.ace.hp === mh && bot.ace.xp === xp && mh > Math.round(RIVAL.baseHp * RIVAL_SKILL.hard.hp);
    check('levelKeptOnRespawn', ok, { lvl, mh, after: { lvl: bot.ace.level, mh: bot.ace.maxHp, hp: bot.ace.hp, xp: bot.ace.xp } });
}

{   // killCreditLevels: creditKill → rewardAce: XP, then a level with +15 % max HP and a full load of ammo
    const { sim, director } = makeRoom(37);
    const id = director.slots[0][1], ace = sim.bots.get(id).ace, mh0 = ace.maxHp;
    sim.creditKill(id, BOT_XP * 2);
    const first = { xp: ace.xp, lvl: ace.level };
    ace.wpn.gunAmmo = 3; ace.wpn.mslAmmo = 0;
    sim.creditKill(id, BOT_XP * 2);
    const ok = first.xp === 200 && first.lvl === 1 && ace.level === 2 && ace.xp === 400 - RIVAL.xpPerLevel && ace.maxHp === mh0 + Math.round(mh0 * 0.15)
        && ace.wpn.gunAmmo === RIVAL.gunAmmo && ace.wpn.mslAmmo === RIVAL_SKILL.medium.mslAmmo;
    check('killCreditLevels', ok, { first, lvl: ace.level, xp: ace.xp, mh0, mh: ace.maxHp, gun: ace.wpn.gunAmmo, msl: ace.wpn.mslAmmo });
}

{   // spawnClear: every (re)spawn point is SPAWN_CLEARANCE from every other aircraft and clears the terrain
    const { sim, director, world } = makeRoom(41);
    sim.setHumans([{ id: 1, team: 0, name: 'Human' }]);
    const bad = [];
    const checkSpawn = bot => {
        const p = bot.ace.group.position;
        const others = [...sim.bots.values()].filter(b => b !== bot && b.alive).map(b => b.ace.group.position).concat([...sim.humans.values()].map(h => h.position));
        const near = Math.min(...others.map(o => o.distanceTo(p))), floor = world.heightAt(p.x, p.z) + RIVAL.groundMargin;
        if (near < SPAWN_CLEARANCE || p.y < floor) bad.push({ id: bot.id, near: Math.round(near), y: +p.y.toFixed(1), floor: +floor.toFixed(1) });
    };
    for (const b of sim.bots.values()) checkSpawn(b);
    const rng = mulberry32(5);
    let now = 0, respawns = 0;
    for (let k = 0; k < 40; k++) {
        sim.updateHuman(1, { p: [(rng() - 0.5) * 300, 55, -1100 + (rng() - 0.5) * 300], q: [0, 0, 0, 1], s: 0.6 }); // a human in Red's spawn area
        for (let i = 0; i < 30; i++) sim.step(1);
        now += 500;
        const team = k % 2, id = director.slots[team][k % 5], bot = sim.bots.get(id);
        if (!bot.alive) director.tick(now + LIMITS.respawnMs);
        sim.downBot(id, null, { now });
        director.tick(now + LIMITS.respawnMs);
        if (bot.alive) { respawns++; checkSpawn(bot); }
    }
    check('spawnClear', SPAWN_CLEARANCE === 90 && respawns === 40 && bad.length === 0, { respawns, bad });
}

{   // chaserCap: 1 human vs 5 enemy bots for 1800 steps — never more than MAX_CHASERS on the human; chasers keep it
    const rng = mulberry32(43), world = hillyWorld();
    const sim = createRoomSim({ world, rng });
    sim.setHumans([{ id: 1, team: 0, name: 'Human' }]);
    const pose = i => { const a = i * 0.6 / 250; return { p: [Math.cos(a) * 250, 70, Math.sin(a) * 250], q: [0, Math.sin(-a / 2), 0, Math.cos(-a / 2)], s: 0.6 }; };
    sim.updateHuman(1, pose(0));
    for (let k = 0; k < 5; k++) sim.addBot({ name: `Bot ${k}`, team: 1, tierName: BOT_SLOTS[k], p: [-300 + k * 150, 70, 650], q: [0, 1, 0, 0], rally: false });
    let max = 0, atCap = 0, unitOk = true, kept = true;
    const prev = new Map();
    for (let i = 0; i < 1800; i++) {
        sim.updateHuman(1, pose(i));
        sim.step(1);
        const live = living(sim), chasers = live.filter(b => b.ace.ai.targetId === 1);
        max = Math.max(max, chasers.length);
        if (chasers.length === MAX_CHASERS) {
            atCap++;
            for (const b of live) {
                const sees = sim.adapter.targets(b.ace).some(t => t.id === 1);
                if (sees !== (b.ace.ai.targetId === 1)) unitOk = false; // a chaser keeps the human in view; the others don't get it
                if (sim.adapter.targets(b.ace).some(t => t.id !== 1 && !String(t.id).startsWith('b'))) unitOk = false;
            }
        }
        // A bot that chased the human and still has it within tracking range keeps it
        for (const b of live) {
            const was = prev.get(b.id);
            if (was === 1 && b.ace.ai.targetId !== 1 && b.ace.group.position.distanceTo(sim.humans.get(1).position) < RIVAL_SKILL[b.tierName].visualRange * RIVAL.trackFactor * 0.9 && b.ace.ai.mode !== 'evade') kept = false;
            prev.set(b.id, b.ace.ai.targetId);
        }
    }
    check('chaserCap', MAX_CHASERS === 2 && max <= MAX_CHASERS && atCap > 0 && unitOk && kept, { max, atCap, unitOk, kept, alive: living(sim).length });
}

// --- Task 3: 60 Hz fixed steps, pause without humans, player hits on bots -------------------------------------

const poses = sim => [...sim.bots.values()].map(b => [b.id, b.alive, ...b.ace.group.position.toArray(), ...b.ace.group.quaternion.toArray()]);
const samePoses = (a, b) => a.length === b.length && a.every((row, i) => row.length === b[i].length && row.every((v, k) => Object.is(v, b[i][k])));
/** A room with one far-off human (so it may step), for the stepping checks. */
function steppingRoom(seed) {
    const r = makeRoom(seed);
    r.sim.setHumans([{ id: 1, team: 0, name: 'Watcher' }]);
    r.sim.updateHuman(1, { p: [1500, 100, 0], q: [0, 0, 0, 1], s: 0.5 });
    return r;
}

{   // accumulatorParity: advance() at a steady 20 Hz ≡ a plain step(1) loop of the same length, bit for bit
    const A = steppingRoom(51).sim, B = steppingRoom(51).sim;
    let now = 1000, steps = 0;
    A.advance(now);
    for (let i = 0; i < 600; i++) steps += A.advance(now += 50);
    for (let i = 0; i < steps; i++) B.step(1);
    check('accumulatorParity', steps === 1800 && A.frame === B.frame && samePoses(poses(A), poses(B)), { steps, frames: [A.frame, B.frame] });
}

{   // jitterParity: 20-80 ms calls step exactly floor(elapsed / STEP_MS) times, with the same poses as a plain loop
    const A = steppingRoom(53).sim, B = steppingRoom(53).sim, jitter = mulberry32(9);
    let now = 0, steps = 0;
    A.advance(now);
    for (let i = 0; i < 300; i++) steps += A.advance(now += 20 + Math.floor(jitter() * 61));
    const expected = Math.floor(now * 60 / 1000); // = floor(elapsed / STEP_MS), in exact integer arithmetic
    for (let i = 0; i < steps; i++) B.step(1);
    check('jitterParity', steps === expected && samePoses(poses(A), poses(B)) && Math.abs(STEP_MS - 1000 / 60) < 1e-12, { steps, expected, elapsed: now });
}

{   // maxCatchup: a 2 s stall catches up at most MAX_CATCHUP steps, and the next call is back to normal
    const { sim } = steppingRoom(57);
    sim.advance(0);
    const normal = sim.advance(50), stall = sim.advance(2050), after = sim.advance(2100);
    check('maxCatchup', MAX_CATCHUP === 6 && normal === 3 && stall === MAX_CATCHUP && after === 3, { normal, stall, after });
}

{   // browserLikeBand: dt = 60/144 partial steps (a 144 Hz browser) over the same sim time stay within ±5 % mean speed
    // and ±30 % gunfire of the dt = 1 server run (summed over six matches: one fight is too chaotic to compare)
    const run = (seed, dt, frames) => {
        const { sim, director } = makeRoom(seed);
        let speed = 0, weight = 0;
        for (let i = 0, n = Math.round(frames / dt); i < n; i++) {
            sim.step(dt);
            director.tick(sim.clock);
            for (const b of living(sim)) { speed += b.ace.fl.speed * dt; weight += dt; }
        }
        return { speed, weight, shots: [...sim.bots.values()].reduce((s, b) => s + b.shots, 0) };
    };
    const sum = rs => rs.reduce((a, r) => ({ speed: a.speed + r.speed, weight: a.weight + r.weight, shots: a.shots + r.shots }), { speed: 0, weight: 0, shots: 0 });
    const seeds = [61, 62, 63, 64, 65, 66];
    const server = sum(seeds.map(s => run(s, 1, 3600))), browser = sum(seeds.map(s => run(s, 60 / 144, 3600)));
    const vS = server.speed / server.weight, vB = browser.speed / browser.weight;
    const speedRatio = vB / vS, shotRatio = browser.shots / server.shots;
    check('browserLikeBand', server.shots > 100 && Math.abs(speedRatio - 1) <= 0.05 && Math.abs(shotRatio - 1) <= 0.3,
        { meanSpeed: [+vS.toFixed(4), +vB.toFixed(4)], shots: [server.shots, browser.shots], speedRatio: +speedRatio.toFixed(3), shotRatio: +shotRatio.toFixed(3) });
}

{   // pausedWithoutHumans: no humans → no steps, nothing moves; a human joins → no catch-up burst
    const { sim } = makeRoom(59);
    const before = poses(sim);
    let now = 0, steps = 0;
    for (let i = 0; i < 100; i++) steps += sim.advance(now += 50);
    const frozen = steps === 0 && sim.frame === 0 && samePoses(before, poses(sim));
    sim.setHumans([{ id: 1, team: 0, name: 'Late' }]);
    const first = sim.advance(now + 50);
    const notReady = makeRoom(59).sim;
    notReady.world.ready = false;
    notReady.setHumans([{ id: 1, team: 0, name: 'Early' }]);
    notReady.advance(0);
    const waits = notReady.advance(500) === 0 && notReady.frame === 0;
    check('pausedWithoutHumans', frozen && first >= 1 && first <= 3 && waits, { steps, frame: sim.frame, frozen, first, waits });
}

{   // botHitValidation (BOT-02): team, alive, weapon, caps, per-second budget, hit point vs bot history, reach, ram, kill
    const events = [];
    const { sim, director } = makeRoom(71, [0, 0], [], e => events.push(e));
    sim.setHumans([{ id: 1, team: 0, name: 'Red' }, { id: 2, team: 1, name: 'Blue' }, { id: 3, team: 0, name: 'Far' }]);
    const [victim, tank, deadBot, rammed] = [2, 0, 3, 4].map(k => sim.bots.get(director.slots[1][k]));
    const at = b => b.ace.group.position.toArray();
    const near = (b, dz) => { const [x, y, z] = at(b); return [x, y, z + dz]; };
    let now = 1000;
    sim.advance(now);
    const pose = () => {
        sim.updateHuman(1, { p: near(victim, -150), q: [0, 0, 0, 1], s: 0.6 });
        sim.updateHuman(2, { p: near(victim, 150), q: [0, 0, 0, 1], s: 0.6 });
        sim.updateHuman(3, { p: near(victim, 2400), q: [0, 0, 0, 1], s: 0.6 });
    };
    for (let i = 0; i < 20; i++) { pose(); sim.advance(now += 50); }
    pose();
    const hit = (who, msg) => sim.playerHit(who, msg, now);
    const r = {};
    r.friendly = hit(2, { bot: victim.id, dmg: 4, w: 'bullet', p: at(victim) }) === null;
    r.unknownBot = hit(1, { bot: 'b999', dmg: 4, w: 'bullet', p: at(victim) }) === null;
    sim.downBot(deadBot.id, null, { now });
    r.deadBot = hit(1, { bot: deadBot.id, dmg: 4, w: 'bullet', p: at(deadBot) }) === null;
    r.unknownWeapon = hit(1, { bot: victim.id, dmg: 4, w: 'laser', p: at(victim) }) === null;
    r.notAShooter = hit(99, { bot: victim.id, dmg: 4, w: 'bullet', p: at(victim) }) === null;
    const hp0 = victim.ace.hp, clamped = hit(1, { bot: victim.id, dmg: 1000, w: 'bullet', p: at(victim) });
    r.clamped = clamped?.applied === BOT_HIT_CAPS.bullet && victim.ace.hp === hp0 - BOT_HIT_CAPS.bullet;
    const off = at(victim); off[0] += BOT_HIT_TOLERANCE.bullet + 60;
    r.farPoint = hit(1, { bot: victim.id, dmg: 4, w: 'bullet', p: off }) === null;
    r.badPoint = hit(1, { bot: victim.id, dmg: 4, w: 'bullet', p: [0, 'x', 0] }) === null;
    r.outOfReach = hit(3, { bot: victim.id, dmg: 4, w: 'bullet', p: at(victim) }) === null;
    // WR-03: no hit point, no hit; a missile hit needs a missile the shooter fired within MISSILE_CLAIM_MS
    r.noPoint = hit(1, { bot: victim.id, dmg: 4, w: 'bullet' }) === null;
    r.missileUnfired = hit(1, { bot: victim.id, dmg: 50, w: 'missile', p: at(victim) }) === null;
    sim.updateHuman(1, { missileAt: now - MISSILE_CLAIM_MS - 1 });
    r.missileTooOld = hit(1, { bot: victim.id, dmg: 50, w: 'missile', p: at(victim) }) === null;
    // Budget: a bot that can take it all; hits within one second stop at BOT_HIT_BUDGET_PER_S, the next second is fresh
    tank.ace.hp = 1e7;
    sim.updateHuman(1, { p: near(tank, -300), q: [0, 0, 0, 1], s: 0.6, missileAt: now });
    let spent = 0, refused = false;
    for (let i = 0; i < 10 && !refused; i++) {
        const res = hit(1, { bot: tank.id, dmg: BOT_HIT_CAPS.missile, w: 'missile', p: at(tank) });
        if (res === null) refused = true; else spent += res.applied;
    }
    r.budget = refused && spent <= BOT_HIT_BUDGET_PER_S && spent > BOT_HIT_BUDGET_PER_S - BOT_HIT_CAPS.missile;
    sim.updateHuman(1, { p: near(tank, -299), q: [0, 0, 0, 1], s: 0.6, t: now + 1000 }); // still reporting a second later
    r.budgetResets = sim.playerHit(1, { bot: tank.id, dmg: 4, w: 'bullet', p: at(tank) }, now + 1000)?.applied === 4;
    // WR-05: past POSE_EXTRAPOLATE_MS without a report the bots can't hit it, so its hits are refused too (its missile
    // ghosts are not: they do no damage)
    const stale = now + 1000 + POSE_EXTRAPOLATE_MS + 1;
    r.staleShooter = sim.playerHit(1, { bot: tank.id, dmg: 4, w: 'bullet', p: at(tank) }, stale) === null;
    r.staleGhostKept = sim.playerMissile(1, near(tank, -299), [0, 0, 1], tank.id, stale) !== null;
    // Ram: only from close by; the bot goes down, nobody is credited
    sim.updateHuman(1, { p: near(rammed, 300), q: [0, 0, 0, 1], s: 0.6 });
    r.ramFar = hit(1, { bot: rammed.id, ram: true }) === null && rammed.alive;
    const mate = sim.bots.get(director.slots[0][4]); // WR-02: a ram on its own team's bot does nothing
    mate.ace.group.position.set(...near(rammed, 40)); mate.history.length = 0;
    sim.updateHuman(1, { p: near(rammed, 25), q: [0, 0, 0, 1], s: 0.6 });
    r.ramFriendly = hit(1, { bot: mate.id, ram: true }) === null && mate.alive && sim.humans.get(1).alive;
    const ram = hit(1, { bot: rammed.id, ram: true });
    const ramEv = events.find(e => e.bot === rammed.id);
    r.ram = ram?.down === true && ram.by === null && !rammed.alive && ramEv?.by === null && !sim.humans.get(1).alive; // the rammer is down too
    r.ramCol = ramEv?.col === 1 && ramEv.crash === true; // a collision: the rammer is its partner, the server credits it (BOT-10)
    tank.ace.group.position.set(...near(rammed, 10)); tank.history.length = 0;
    r.oneRamPerLife = hit(1, { bot: tank.id, ram: true }) === null && tank.alive;
    sim.updateHuman(1, { alive: true }); // respawned
    // A lethal hit reports the kill with the shooter as killer
    sim.updateHuman(1, { p: near(victim, -150), q: [0, 0, 0, 1], s: 0.6 });
    victim.ace.hp = 3;
    const kill = sim.playerHit(1, { bot: victim.id, dmg: 4, w: 'bullet', p: at(victim) }, now + 1000);
    const killEv = events.find(e => e.bot === victim.id);
    r.kill = kill?.down === true && kill.by === 1 && !victim.alive && killEv?.type === 'botDown' && killEv.by === 1 && killEv.team === 1;
    r.deadAfterKill = sim.playerHit(1, { bot: victim.id, dmg: 4, w: 'bullet', p: at(victim) }, now + 1000) === null;
    check('botHitValidation', Object.values(r).every(Boolean), r);
}

{   // nanProof (CR-01): a human reporting an absurd speed (1e308) or a non-unit rotation every third step can't turn the
    // bots' poses into NaN; the sim stores a clamped speed and a unit rotation, and a bot that does go non-finite crashes
    const { sim } = makeRoom(97);
    sim.setHumans([{ id: 1, team: 0, name: 'Evil' }]);
    let finite = true;
    for (let i = 0; i < 1800; i++) { // circling 300 north of the flag, where the bots meet it
        if (i % 3 === 0) sim.updateHuman(1, { p: [Math.sin(i / 300) * 200, 150, 300 + Math.cos(i / 300) * 200], q: i % 6 ? [0, 0, 0, 1000] : [0, 0, 0, 1], s: 1e308 });
        sim.step(1);
        if (!living(sim).every(finitePose)) finite = false;
    }
    const h = sim.humans.get(1), qLen = h.quaternion.length();
    const r = { finite, speed: h.speed, qLen, botsFinite: [...sim.bots.values()].every(finitePose) };
    // A bot that goes non-finite anyway (a future bug) is downed as a crash, not left broken for the match
    const events = [], { sim: s2 } = makeRoom(98, [0, 0], [], e => events.push(e));
    const bad = [...s2.bots.values()][0];
    bad.ace.group.position.set(NaN, NaN, NaN);
    s2.step(1);
    r.nanCrashes = !bad.alive && events.some(e => e.type === 'botDown' && e.bot === bad.id && e.crash);
    check('nanProof', finite && r.botsFinite && h.speed <= 0.8 * 1.8 + 1e-9 && Math.abs(qLen - 1) < 1e-6 && r.nanCrashes, r);
}

{   // midAirCollision (BOT-10): a bot that flies into another downs both, the one it hit first, each with the other as its
    // collision partner (col) and no shooter; enemies bank each other's kill XP (BOT_XP × the other's level), paid at the
    // respawn, cleared by a fresh match; teammates get none
    const events = [];
    const sim = createRoomSim({ world: hillyWorld(), rng: mulberry32(5), onEvent: e => { if (e.type === 'botDown') events.push(e); } });
    const spot = (x, z) => ({ p: [x, 150, z], q: [0, 0, 0, 1], rally: false });
    const a = sim.addBot({ name: 'Red A', team: 0, tierName: 'hard', ...spot(-2000, -2000) });
    const b = sim.addBot({ name: 'Blue B', team: 1, tierName: 'easy', ...spot(2000, -2000) });
    const c = sim.addBot({ name: 'Red C', team: 0, tierName: 'medium', ...spot(-2000, 2000) });
    const d = sim.addBot({ name: 'Red D', team: 0, tierName: 'medium', ...spot(2000, 2000) });
    sim.creditKill(a.id, RIVAL.xpPerLevel); // a is level 2, b level 1
    const lvA = a.ace.level, lvB = b.ace.level;
    const total = ace => ace.xp + RIVAL.xpPerLevel * ((ace.level - 1) * ace.level) / 2;
    sim.adapter.midAir(a.ace, b.ace); // a flew into b
    const [e1, e2] = events;
    const r = {
        order: events.length === 2 && e1.bot === b.id && e2.bot === a.id,
        fields: e1?.by === null && e1.crash === true && e1.col === a.id && e2?.by === null && e2.crash === true && e2.col === b.id,
        down: !a.alive && !b.alive,
        banked: lvA === 2 && lvB === 1 && a.owedXp === BOT_XP * lvB && b.owedXp === BOT_XP * lvA,
    };
    const before = total(a.ace);
    sim.respawnBot(a.id, spot(-2000, -2000));
    r.paidAtRespawn = a.alive && a.owedXp === 0 && total(a.ace) - before === BOT_XP * lvB;
    sim.restartBot(b.id, spot(2000, -2000));
    r.restartClears = b.alive && b.owedXp === 0 && b.ace.level === 1 && b.ace.xp === 0;
    events.length = 0;
    sim.adapter.midAir(c.ace, d.ace); // teammates
    r.teammates = events.length === 2 && events[0].bot === d.id && events[0].col === c.id && events[1].bot === c.id && events[1].col === d.id
        && events.every(e => e.by === null && e.crash) && c.owedXp === 0 && d.owedXp === 0;
    check('midAirCollision', Object.values(r).every(Boolean), { ...r, events: [e1, e2], owed: [a.owedXp, b.owedXp] });
}

{   // crashNoCredit (BOT-10): a bot flying into the ground is a death with nobody to credit — no shooter, no col
    const events = [];
    const sim = createRoomSim({ world: hillyWorld(), rng: mulberry32(6), onEvent: e => { if (e.type === 'botDown') events.push(e); } });
    const bot = sim.addBot({ name: 'Lone', team: 1, tierName: 'easy', p: [0, 150, 0], q: [0, 0, 0, 1], rally: false });
    sim.adapter.crash(bot.ace);
    const e = events[0];
    check('crashNoCredit', events.length === 1 && e.bot === bot.id && e.by === null && e.crash === true && !('col' in e) && !bot.alive && bot.owedXp === 0, e);
}

// --- Plan 07 Task 1: bot gunfire on the server (D-05, D-06, D-08, D-15) ---------------------------------------------

const HEADING_X = [0, Math.SQRT1_2, 0, Math.SQRT1_2]; // nose along +X
/**
 * A straight-flying human (+X at `s` units/frame, reporting at 20 Hz with server stamps) chased by one enemy bot that
 * starts 150-300 behind it, up to 60 above or below and 100 to either side (drawn from the seed).
 * → { hits (gun), missileHits, shots, sim, events (gun) } over `steps` frames; windowMs: the hit window (0 = one sample).
 */
function chase({ seed, tier = 'medium', windowMs, steps = 1800, s = 0.6 }) {
    const hits = [];
    const sim = createRoomSim({ world: hillyWorld(), rng: mulberry32(seed), onEvent: e => { if (e.type === 'playerHit') hits.push(e); }, hitWindowMs: windowMs });
    sim.setHumans([{ id: 1, team: 0, name: 'Target' }]);
    const at = i => [-600 + s * i, 150, 0];
    sim.updateHuman(1, { p: at(0), q: HEADING_X, s, t: sim.clock });
    const g = mulberry32(seed * 977);
    sim.addBot({ name: 'Chaser', team: 1, tierName: tier, p: [-750 - 150 * g(), 150 + (g() - 0.5) * 120, (g() - 0.5) * 200], q: HEADING_X, rally: false });
    let shots = 0;
    for (let i = 1; i <= steps; i++) {
        if (i % 3 === 0) sim.updateHuman(1, { p: at(i), q: HEADING_X, s, t: sim.clock + STEP_MS }); // the pose of the coming step
        sim.step(1);
        shots += sim.takeShots().length;
    }
    const gun = hits.filter(e => e.w === 'gun');
    return { hits: gun.length, missileHits: hits.length - gun.length, shots, sim, events: gun };
}

{   // botBulletsHitSteadyTarget: an ace-tier bot behind a straight-flying human lands hits within 30 s; BOT_FIRE-shaped events
    const r = chase({ seed: 8, tier: 'hard', s: 0.45 });
    const e = r.events[0];
    check('botBulletsHitSteadyTarget', r.shots > 0 && r.hits >= 1 && e?.victim === 1 && e.w === 'gun' && e.dmg === Math.round(RIVAL.gunDamage * RIVAL_SKILL.hard.gunDamage)
        && e.name === 'Chaser' && e.team === 1 && typeof e.bot === 'string', { shots: r.shots, hits: r.hits, first: e });
}

/** A bare combat with one human (id 1, team 0) whose pose ring is `ring` ([[t, x, y, z]]), and a bullet of `team` flying `from` → +v. */
function bulletAt({ ring, from, v, team = 1, h = {}, now }) {
    const events = [], combat = createCombat({ rng: mulberry32(1), onEvent: e => events.push(e) });
    const human = { id: 1, team: 0, alive: true, posed: true, graceUntil: -Infinity, flareUntil: -Infinity, ...h,
        history: ring.map(([t, x, y, z]) => ({ t, x, y, z, vx: 0, vy: 0, vz: 0 })) };
    const p = new Vector3(...from);
    combat.bullets.push({ bot: 'b9', name: 'Shooter', team, p, prev: p.clone(), v: new Vector3(...v), life: 200, dmg: 5 });
    combat.step(1, now, new Map([[1, human]]), new Map());
    return { events, left: combat.bullets.length };
}

{   // windowFavoursTarget: a bullet through where the player is now, but not where it was 100 ms ago, misses (D-06);
    // the same bullet hits a player that was there across the whole window
    const now = 1000, through = { from: [20, 99, 0], v: [0, 2.6, 0], now }; // crosses (20, 100, 0) this step
    const moved = bulletAt({ ...through, ring: [[now - 150, -10, 100, 0], [now - BOT_HIT_WINDOW_MS, 0, 100, 0], [now, 20, 100, 0]] });
    const steady = bulletAt({ ...through, ring: [[now - 150, 20, 100, 0], [now, 20, 100, 0]] });
    const stale = bulletAt({ ...through, ring: [[now - 400, 20, 100, 0], [now - 300, 20, 100, 0]] }); // no report for 300 ms: unknown → miss
    const nan = bulletAt({ ...through, ring: [[now - 150, NaN, NaN, NaN], [now, NaN, NaN, NaN]] }); // a NaN distance is a miss (CR-01)
    check('windowFavoursTarget', BOT_HIT_WINDOW_MS === 100 && PLAYER_HIT_R === 5.3 && moved.events.length === 0 && moved.left === 1 && steady.events.length === 1 && stale.events.length === 0
        && nan.events.length === 0 && nan.left === 1,
        { moved: moved.events.length, steady: steady.events.length, stale: stale.events.length, nan: nan.events.length });
}

{   // flaresBlockBullets: burning flares deflect the bullet — spent, no damage
    const now = 1000, ring = [[now - 150, 20, 100, 0], [now, 20, 100, 0]], shot = { from: [20, 99, 0], v: [0, 2.6, 0], now, ring };
    const r = bulletAt({ ...shot, h: { flareUntil: now + 500 } }), after = bulletAt({ ...shot, h: { flareUntil: now - 1 } });
    check('flaresBlockBullets', r.events.length === 0 && r.left === 0 && after.events.length === 1, { flared: r.events.length, spent: r.left === 0, after: after.events.length });
}

{   // graceBlocksBullets: inside the spawn grace a bullet flies on through; the server sets graceUntil on spawn
    const now = 1000, ring = [[now - 150, 20, 100, 0], [now, 20, 100, 0]], shot = { from: [20, 99, 0], v: [0, 2.6, 0], now, ring };
    const r = bulletAt({ ...shot, h: { graceUntil: now + 1 } });
    const { sim } = makeRoom(83);
    sim.setHumans([{ id: 1, team: 0, name: 'New' }]);
    sim.updateHuman(1, { p: [0, 100, 0], q: [0, 0, 0, 1], s: 0.5, t: 50, spawn: true, graceUntil: 50 + GRACE_PERIOD * 1000 });
    const h = sim.humans.get(1);
    check('graceBlocksBullets', r.events.length === 0 && r.left === 1 && h.graceUntil === 5050 && h.history.length === 1, { hit: r.events.length, grace: h.graceUntil });
}

{   // teammateNotHit: a bot's bullet passes through its own team's player
    const now = 1000, ring = [[now - 150, 20, 100, 0], [now, 20, 100, 0]];
    const r = bulletAt({ ring, from: [20, 99, 0], v: [0, 2.6, 0], now, team: 0 });
    check('teammateNotHit', r.events.length === 0 && r.left === 1, r);
}

{   // botVsBotKill: two enemy bots duel with real bullets until one goes down; the killer is the other bot, paid BOT_XP × level.
    // A hard bot starts behind an easy one; both have 15 HP so the duel ends before they tangle (mid-airs end it with no credit)
    const results = [];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
        const events = [];
        const sim = createRoomSim({ world: hillyWorld(), rng: mulberry32(seed), onEvent: e => events.push(e) });
        const a = sim.addBot({ name: 'Red Ace', team: 0, tierName: 'hard', p: [-400, 150, 0], q: HEADING_X, rally: false });
        const b = sim.addBot({ name: 'Blue Ace', team: 1, tierName: 'easy', p: [-200, 160, 20], q: HEADING_X, rally: false });
        a.ace.hp = b.ace.hp = a.ace.maxHp = b.ace.maxHp = 15; // full health at 15: not hurt, so no detour to the pickups
        let down = null;
        for (let i = 0; i < 3600 && !down; i++) { sim.step(1); down = events.find(e => e.type === 'botDown'); }
        if (!down || down.crash) { results.push({ seed, down: down ? 'crash' : null }); continue; }
        const killer = down.by === a.id ? a : down.by === b.id ? b : null, victim = down.bot === a.id ? a : b;
        results.push({ seed, by: down.by, ok: !!killer && killer !== victim && killer.alive && !victim.alive && killer.ace.xp === BOT_XP * down.lvl, xp: killer?.ace.xp });
    }
    const kills = results.filter(r => r.by !== undefined);
    check('botVsBotKill', kills.length >= 1 && kills.every(r => r.ok), results);
}

{   // shotsRecorded: every bullet the bots fire is in takeShots() exactly once, stamped with the server time of its step
    const { sim } = makeRoom(89);
    let fired = 0, recorded = 0, stampsOk = true, shapeOk = true;
    const shotsOf = () => [...sim.bots.values()].reduce((n, b) => n + b.shots, 0);
    for (let i = 0; i < 2400; i++) {
        const before = shotsOf();
        sim.step(1);
        const sh = sim.takeShots();
        fired += shotsOf() - before; recorded += sh.length;
        if (sh.length !== shotsOf() - before) stampsOk = false;
        for (const e of sh) {
            if (e[1] !== sim.clock) stampsOk = false;
            if (e.length !== 8 || !sim.bots.has(e[0]) || !e.slice(1).every(Number.isFinite)) shapeOk = false;
        }
    }
    check('shotsRecorded', fired > 50 && recorded === fired && stampsOk && shapeOk && sim.takeShots().length === 0, { fired, recorded, stampsOk, shapeOk });
}

{   // lastHitByWindow: a bot's hit on a player is its kill for LAST_HIT_MS (10 s), not after
    const combat = createCombat({ rng: mulberry32(2) });
    combat.recordHit(7, 5, 'gun', { bot: 'b3', name: 'Grim Viper', team: 1 }, 1000);
    const at9 = combat.lastHitBy(7, 10000), at11 = combat.lastHitBy(7, 12000);
    combat.recordHit(7, 5, 'gun', { bot: 'b3', name: 'Grim Viper', team: 1 }, 20000);
    combat.clearHit(7); // CR-03: the death was scored (or the player spawned): the record is gone
    const cleared = combat.lastHitBy(7, 20001) === null;
    check('lastHitByWindow', LAST_HIT_MS === 10000 && at9?.bot === 'b3' && at9.name === 'Grim Viper' && at9.team === 1 && at11 === null && combat.lastHitBy(8, 1000) === null && cleared, { at9, at11, cleared });
}

{   // lastHitsPruned (WR-07): a player who leaves the room takes its kill-credit record with it
    const { sim } = makeRoom(99);
    sim.setHumans([{ id: 1, team: 0, name: 'Stays' }, { id: 2, team: 0, name: 'Leaves' }]);
    for (const id of [1, 2]) sim.combat.recordHit(id, 5, 'gun', { bot: 'b6', name: 'Grim Viper', team: 1 }, 1000);
    sim.setHumans([{ id: 1, team: 0, name: 'Stays' }]);
    check('lastHitsPruned', sim.combat.lastHitBy(1, 1001)?.bot === 'b6' && sim.combat.lastHitBy(2, 1001) === null);
}

{   // removedBotLeavesNothing (WR-09): a bot that leaves for a player takes its bullets, missiles and hit records with it
    const { sim, director } = makeRoom(101);
    sim.setHumans([{ id: 1, team: 0, name: 'P' }]);
    sim.updateHuman(1, { p: [0, 150, 0], q: [0, 0, 0, 1], s: 0.5 });
    const bot = sim.bots.get(director.slots[1][4]), other = sim.bots.get(director.slots[1][3]), tgt = sim.humans.get(1).target;
    for (const b of [bot, other]) sim.combat.spawnBullet(b.ace, tgt, b.ace.group.position.clone(), new Vector3(0, 150, 0), 5, sim.clock);
    sim.combat.spawnMissile(bot.ace, 1, tgt);
    sim.combat.recordHit(1, 5, 'gun', { bot: bot.id, name: bot.name, team: 1 }, 1000);
    const before = { bullets: sim.combat.bullets.length, missiles: sim.combat.missiles().length };
    sim.removeBot(bot.id);
    const r = { before, mine: sim.combat.bullets.filter(b => b.bot === bot.id).length, others: sim.combat.bullets.filter(b => b.bot === other.id).length,
        missiles: sim.combat.missiles().length, record: sim.combat.lastHitBy(1, 1001) };
    check('removedBotLeavesNothing', before.bullets === 2 && before.missiles === 1 && r.mine === 0 && r.others === 1 && r.missiles === 0 && r.record === null, r);
}

{   // hitFraction (RESEARCH Pitfall 6): a medium bot vs a straight-flying target (24 start geometries × 3 speeds), with the
    // 100 ms window and with one sample; the window may cost hits, but not more than two thirds of them
    const runs = [0.45, 0.6, 0.8].flatMap(s => Array.from({ length: 24 }, (_, k) => ({ seed: k + 1, s })));
    const sum = windowMs => runs.map(r => chase({ ...r, windowMs })).reduce((a, r) => ({ hits: a.hits + r.hits, shots: a.shots + r.shots }), { hits: 0, shots: 0 });
    const win = sum(BOT_HIT_WINDOW_MS), one = sum(0);
    const fWin = win.hits / win.shots, fOne = one.hits / one.shots;
    check('hitFraction', fOne > 0 && fWin >= fOne / 3, { windowed: { ...win, fraction: +fWin.toFixed(3) }, single: { ...one, fraction: +fOne.toFixed(3) }, ratio: +(fWin / fOne).toFixed(3) });
}

{   // botMissilesHome (D-07): the bots' missiles fly on the server and hit a straight-flying player (35 each); with its
    // flares burning all the while the same missiles are decoyed and never hit
    const count = flares => {
        const hits = [];
        for (const seed of [1, 2, 3, 4, 5, 6]) {
            const sim = createRoomSim({ world: hillyWorld(), rng: mulberry32(seed), onEvent: e => { if (e.type === 'playerHit' && e.w === 'missile') hits.push(e); } });
            sim.setHumans([{ id: 1, team: 0, name: 'Target' }]);
            const at = i => [-600 + 0.6 * i, 150, 0];
            sim.updateHuman(1, { p: at(0), q: HEADING_X, s: 0.6, t: sim.clock, flareUntil: flares ? 1e12 : -Infinity });
            const g = mulberry32(seed * 977);
            sim.addBot({ name: 'Chaser', team: 1, tierName: 'hard', p: [-750 - 150 * g(), 150 + (g() - 0.5) * 120, (g() - 0.5) * 200], q: HEADING_X, rally: false });
            for (let i = 1; i <= 1800; i++) {
                if (i % 3 === 0) sim.updateHuman(1, { p: at(i), q: HEADING_X, s: 0.6, t: sim.clock + STEP_MS });
                sim.step(1);
            }
        }
        return hits;
    };
    const open = count(false), flared = count(true);
    check('botMissilesHome', open.length >= 1 && flared.length === 0 && open.every(e => e.dmg === RIVAL.mslDamage && e.victim === 1 && e.team === 1),
        { open: open.length, flared: flared.length, first: open[0] });
}

// --- Plan 07 Task 3: server bots see the missiles players fire at them (D-14) ------------------------------------------

/** One hard bot (team 1) flying +X at y 150 and its shooter (team 0) far out of sight. */
function ghostRoom(seed) {
    const events = [];
    const sim = createRoomSim({ world: hillyWorld(), rng: mulberry32(seed), onEvent: e => events.push(e) });
    sim.setHumans([{ id: 1, team: 0, name: 'Shooter' }]);
    sim.updateHuman(1, { p: [-1900, 200, 0], q: HEADING_X, s: 0.6 });
    const bot = sim.addBot({ name: 'Target', team: 1, tierName: 'hard', p: [0, 150, 0], q: HEADING_X, rally: false });
    return { sim, bot, events };
}

{   // botReactsToMissile: a player missile ghost inbound from behind makes a hard bot pop flares or break within 120 frames
    // (seeds 1..5, at least once); without a ghost the same seeds pop no flares in that window
    const runs = [1, 2, 3, 4, 5].map(seed => {
        const out = {};
        for (const ghost of [true, false]) {
            const { sim, bot } = ghostRoom(seed);
            const made = ghost ? sim.playerMissile(1, [-150, 150, 0], [1, 0, 0], bot.id, sim.clock) : null;
            let flares = false, evade = false;
            for (let i = 0; i < 120; i++) {
                sim.step(1);
                if (bot.ace.wpn.flareTimer > 0) flares = true;
                if (bot.ace.ai.mode === 'evade') evade = true;
            }
            out[ghost ? 'ghost' : 'none'] = { made: ghost ? !!made : null, flares, evade };
        }
        return { seed, ...out };
    });
    check('botReactsToMissile', runs.every(r => r.ghost.made) && runs.some(r => r.ghost.flares || r.ghost.evade) && runs.every(r => !r.none.flares), runs);
}

{   // ghostExpires: a ghost goes when its life ends, when it passes its target, or when the target's flares decoy it — and
    // it never damages anything (the shooter's BOT_HIT does that)
    const r = {};
    {   // life: fired at a bot 2600 away, it runs out of missileLife frames on the way
        const { sim, bot } = ghostRoom(11);
        bot.ace.group.position.set(1000, 150, 0);
        sim.playerMissile(1, [-1600, 150, 0], [1, 0, 0], bot.id, sim.clock);
        let lastSeen = 0;
        for (let i = 1; i <= missileLife + 5; i++) { sim.step(1); if (sim.combat.ghosts.length) lastSeen = i; }
        r.life = lastSeen >= missileLife - 2 && lastSeen <= missileLife;
    }
    {   // passes: fired alongside the bot (50 to its side, same heading), it falls away in its drop phase and is gone
        const { sim, bot } = ghostRoom(12);
        sim.playerMissile(1, [0, 150, 50], [1, 0, 0], bot.id, sim.clock);
        let gone = -1;
        for (let i = 1; i <= 60 && gone < 0; i++) { sim.step(1); if (!sim.combat.ghosts.length) gone = i; }
        r.passes = gone > 0 && gone < 40;
    }
    {   // decoy: the bot's flares are burning and the ghost is inside RIVAL.mslFlareRange → gone at once
        const { sim, bot } = ghostRoom(13);
        sim.playerMissile(1, [-100, 150, 0], [1, 0, 0], bot.id, sim.clock);
        bot.ace.wpn.flareTimer = 100;
        sim.step(1);
        r.decoy = sim.combat.ghosts.length === 0;
    }
    {   // harmless: a ghost flown right into the bot hurts nobody
        const { sim, bot, events } = ghostRoom(14);
        const hp = bot.ace.hp;
        sim.playerMissile(1, [-40, 150, 0], [1, 0, 0], bot.id, sim.clock);
        for (let i = 0; i < 120; i++) sim.step(1);
        r.harmless = bot.alive && bot.ace.hp === hp && events.length === 0 && sim.combat.ghosts.length === 0;
    }
    {   // refused: an unknown bot, a teammate's bot, a dead shooter; at most GHOSTS_PER_PLAYER live per player
        const { sim, bot } = ghostRoom(15);
        const mate = sim.addBot({ name: 'Mate', team: 0, tierName: 'easy', p: [0, 150, 400], q: HEADING_X, rally: false });
        r.unknown = sim.playerMissile(1, [-100, 150, 0], [1, 0, 0], 'b99', sim.clock) === null;
        r.teammate = sim.playerMissile(1, [-100, 150, 400], [1, 0, 0], mate.id, sim.clock) === null;
        let made = 0;
        for (let k = 0; k < GHOSTS_PER_PLAYER + 3; k++) if (sim.playerMissile(1, [-300 - k, 150, 0], [1, 0, 0], bot.id, sim.clock)) made++;
        r.capped = made === GHOSTS_PER_PLAYER;
        sim.updateHuman(1, { alive: false });
        r.deadShooter = sim.playerMissile(1, [-100, 150, 0], [1, 0, 0], bot.id, sim.clock) === null;
    }
    check('ghostExpires', Object.values(r).every(Boolean), r);
}

// --- Plan 08: bots farm the enemy bases (BOT-08, D-11) -----------------------------------------------------------

/**
 * hillyWorld with an enemy base by the flag and the server's unit table (server/world.mjs createUnitTable). The test
 * plays server.mjs: each unitHit event goes through damageUnit, and a unit taken to 0 pays the bot (sim.farmKill).
 */
function farmRoom(seed) {
    const world = hillyWorld(), at = (x, z) => new Vector3(FLAG.x + x, Math.max(world.heightAt(FLAG.x + x, FLAG.z + z), waterLevel), FLAG.z + z); // on the surface
    const unit = (n, kind, p, hp, xp, extra = {}) => ({ n, kind, position: p, r: 6, hp, maxHp: hp, xp, hostile: true, bombOnly: false, protector: null, air: false, ...extra });
    world.units = [
        unit('g0', 'tank', at(120, 0), 120, 60),
        unit('g1', 'hangar', at(-120, 60), 400, 200, { bombOnly: true, r: 12 }),
        unit('g2', 'turret', at(0, 160), 100, 50, { protector: 'g3' }),
        unit('g3', 'bunker', at(40, 260), 100000, 300),
        unit('g4', 'truck', at(60, -120), 80, 20),
        unit('g5', 'house', at(-60, -140), 80, 20, { hostile: false }),
        unit('a0', 'helicopter', at(0, -40).setY(140), 80, 100, { air: true }),
    ];
    Object.assign(world, createUnitTable(world.units));
    const events = [], applied = [], kills = [];
    const sim = createRoomSim({ world, rng: mulberry32(seed), onEvent: ev => {
        events.push(ev);
        if (ev.type !== 'unitHit') return;
        const before = world.unit(ev.n)?.hp, hp = world.damageUnit(ev.n, ev.dmg, ev.w);
        if (hp === null) return;
        applied.push({ ...ev, before, hp, protectorHp: world.unit(world.unit(ev.n).protector)?.hp ?? null });
        if (hp === 0) {
            const bot = sim.bots.get(ev.bot), xp0 = bot ? totalXp(bot.ace) : null;
            const paid = sim.farmKill(ev.bot, ev.n);
            kills.push({ n: ev.n, bot: ev.bot, paid, gained: bot ? totalXp(bot.ace) - xp0 : null });
        }
    } });
    sim.setHumans([{ id: 1, team: 1, name: 'Far' }]); // one human far away: no pilot near the base, so the bots farm it
    sim.updateHuman(1, { p: [1900, 400, 1900], q: [0, 0, 0, 1], s: 0.5, t: 0 });
    for (const [k, tierName] of ['hard', 'hard', 'medium'].entries()) {
        sim.addBot({ name: `Farmer ${k}`, team: 0, tierName, p: [FLAG.x - 300 + 300 * k, 170, FLAG.z - 500], q: [0, 0, 0, 1], rally: false });
    }
    return { sim, world, events, applied, kills };
}
/** Every XP point an ace has earned (rewardAce spends XP on levels). */
const totalXp = ace => (ace.xp ?? 0) + Array.from({ length: (ace.level ?? 1) - 1 }, (_, i) => RIVAL.xpPerLevel * (i + 1)).reduce((a, b) => a + b, 0);

{   // botsFarmUnits: with no enemy pilot close, the bots attack the hostile ground units (guns, bombs, napalm) and the
    // table takes the damage; guns never hurt the hangar, nothing hurts the turret while its bunker stands, and the
    // friendly house and the helicopter (air units are the host's) are never hit
    const { sim, world, events, applied } = farmRoom(21);
    for (let i = 0; i < 3600; i++) sim.step(1);
    const hits = events.filter(e => e.type === 'unitHit');
    const weapons = [...new Set(applied.map(e => e.w))].sort();
    const r = {
        lowered: applied.filter(e => e.hp < e.before).length,
        units: [...new Set(applied.map(e => e.n))].sort(),
        weapons,
        gunOnHangar: hits.filter(e => e.n === 'g1' && e.w === 'bullet').length,
        protectedHit: applied.filter(e => e.n === 'g2' && e.protectorHp > 0).length,
        untouchable: hits.filter(e => e.n === 'g5' || e.n === 'a0').length,
        shape: hits.every(e => typeof e.bot === 'string' && sim.bots.has(e.bot) && e.dmg > 0 && ['bullet', 'bomb', 'napalm'].includes(e.w)),
        fx: [], batches: [],
    };
    for (let k; (k = sim.takeFx()).length;) { r.fx.push(...k); r.batches.push(k.length); } // drained FX_PER_SNAP at a time
    const fxOk = r.fx.length >= 1 && r.fx.every(f => f.length === 7 && (f[0] === 'bomb' || f[0] === 'napalm') && f.slice(1).every(Number.isFinite)) && r.batches.every(n => n <= FX_PER_SNAP);
    check('botsFarmUnits', r.lowered >= 1 && r.gunOnHangar === 0 && r.protectedHit === 0 && r.untouchable === 0 && r.shape && fxOk && world.unit('g3').hp > 0,
        { ...r, fx: r.fx.length, batches: r.batches, hpLeft: Object.fromEntries(world.units.map(u => [u.n, u.hp])) });
}

{   // farmXp: the bot whose hit takes a unit to 0 is paid the unit's XP × RIVAL.farmXp (and only once per unit)
    const { sim, kills } = farmRoom(22);
    for (let i = 0; i < 3600 && !kills.length; i++) sim.step(1);
    const k = kills[0], xp = { g0: 60, g1: 200, g2: 50, g4: 20 }[k?.n];
    const again = k ? sim.farmKill(k.bot, 'zz9') : null; // a unit the world doesn't list: nothing paid
    check('farmXp', !!k && k.paid === Math.round(xp * RIVAL.farmXp) && k.gained === k.paid && again === 0, { kill: k, again });
}

// --- Phase 3 (03-03): bots in a match — the level-3 cap (MATCH-06, D-09) -----------------------------------------

/** A room sim with one medium bot, created with `opts` (levelCap etc.); → { sim, bot }. */
function capRoom(opts = {}) {
    const sim = createRoomSim({ world: hillyWorld(), rng: mulberry32(41), ...opts });
    const bot = sim.addBot({ name: 'Cap Test', team: 0, tierName: 'medium', p: [FLAG.x, 200, FLAG.z], q: [0, 0, 0, 1], rally: false });
    return { sim, bot };
}
const TO_LEVEL_3 = RIVAL.xpPerLevel * 1 + RIVAL.xpPerLevel * 2, LEVEL_3_TO_5 = RIVAL.xpPerLevel * 3 + RIVAL.xpPerLevel * 4;

{   // botLevelCap: with levelCap 3 the bot's level keeps counting past 3, but its max HP and skill stay at their level-3
    // values (a level-up still refills the ammo); without a cap the same XP grows both as before
    const capped = capRoom({ levelCap: 3 }), plain = capRoom();
    const run = ({ sim, bot }) => {
        rewardAce(bot.ace, TO_LEVEL_3, sim.adapter);
        const at3 = { lvl: bot.ace.level, mh: bot.ace.maxHp, skill: skillOf(bot.ace, sim.adapter) };
        bot.ace.wpn.gunAmmo = 3;
        rewardAce(bot.ace, LEVEL_3_TO_5, sim.adapter);
        return { at3, lvl: bot.ace.level, mh: bot.ace.maxHp, hp: bot.ace.hp, skill: skillOf(bot.ace, sim.adapter), gun: bot.ace.wpn.gunAmmo };
    };
    const c = run(capped), p = run(plain);
    const ok = c.at3.lvl === 3 && c.lvl >= 5 && c.lvl > 3 && c.mh === c.at3.mh && c.skill === c.at3.skill && c.gun === RIVAL.gunAmmo && c.hp <= c.mh
        && p.lvl === c.lvl && p.at3.mh === c.at3.mh && p.mh > c.at3.mh && p.skill > p.at3.skill
        && capped.sim.adapter.levelCap === 3 && !('levelCap' in plain.sim.adapter);
    check('botLevelCap', ok, { capped: c, plain: p });
}

// --- 03-03: nothing scores outside a live match — setScoring (server.mjs calls it on every phase change) ----------

{   // scoringOffNoXp: with scoring off a kill pays nothing (creditKill → false), and a ram's banked kill isn't banked
    const { sim, bot } = capRoom();
    sim.setScoring(false);
    const paid = sim.creditKill(bot.id, 500), alive = { lvl: bot.ace.level, xp: bot.ace.xp };
    sim.downBot(bot.id, null, { crash: true });
    const banked = sim.creditKill(bot.id, 500, { bank: true });
    check('scoringOffNoXp', paid === false && alive.lvl === 1 && alive.xp === 0 && banked === false && bot.owedXp === 0, { paid, alive, banked, owed: bot.owedXp });
}

{   // scoringOnAgain: setScoring(true) pays and levels the bot as before
    const { sim, bot } = capRoom();
    sim.setScoring(false);
    sim.creditKill(bot.id, 500);
    sim.setScoring(true);
    const paid = sim.creditKill(bot.id, 500);
    check('scoringOnAgain', paid === true && bot.ace.level === 2 && bot.ace.xp === 500 - RIVAL.xpPerLevel, { paid, lvl: bot.ace.level, xp: bot.ace.xp });
}

{   // farmOffNoXp: a unit a bot takes down while scoring is off pays 0; with scoring on the same unit pays its XP × farmXp
    const { sim } = farmRoom(23);
    sim.setScoring(false);
    const off = sim.farmKill('b1', 'g0'), xpOff = sim.bots.get('b1').ace.xp;
    sim.setScoring(true);
    const on = sim.farmKill('b1', 'g0');
    check('farmOffNoXp', off === 0 && xpOff === 0 && on === Math.round(60 * RIVAL.farmXp), { off, xpOff, on });
}

{   // markersOffNoXp: XP markers are out of a bot's reach while scoring is off (the shared brain pays them directly);
    // collectibles (heal, a missile) stay, and the markers come back with scoring
    const { sim } = capRoom();
    sim.world.pickups = { collectibles: [new Vector3(0, 100, 0)], markers: [new Vector3(10, 100, 0), new Vector3(20, 100, 0)] };
    const on = sim.adapter.pickups();
    sim.setScoring(false);
    const off = sim.adapter.pickups();
    sim.setScoring(true);
    const back = sim.adapter.pickups();
    check('markersOffNoXp', on.markers.length === 2 && off.markers.length === 0 && off.collectibles === on.collectibles && back === on,
        { on: on.markers.length, off: off.markers.length, sameCollectibles: off.collectibles === on.collectibles, back: back === on });
}

// --- Phase 4, plan 01: the capture-the-flag engine (server/sim/flags.mjs) and the arena table (src/net/arena.js) ---
{
    const A = ARENAS.islands, sea = () => groundLevel;
    const mk = (heightAt = sea) => createFlags({ arena: A, heightAt });
    const plane = (key, team, p, alive = true) => ({ key, team, p, alive });
    /** A point at flag `team`'s cloth height, `dx` from its pole's axis. */
    const at = (f, team, dx = 0, dy = 0) => [f.flags[team].pole.x + dx, f.flags[team].pole.top - FLAG.clothH / 2 + dy, f.flags[team].pole.z];
    const states = f => f.flags.map(g => g.state).join();
    const types = evs => evs.map(e => e.type).join();
    /** Flag `team` taken at its pole by enemy plane `key` and flown to `p` (two steps of 50 ms). */
    const carryTo = (f, key, p, team = 1) => { f.step(50, [plane(key, 1 - team, at(f, team))]); f.step(50, [plane(key, 1 - team, p)]); };
    /** Where a flag comes to rest at (x, z): one unit over the terrain or the water. */
    const floorAt = (heightAt, x, z) => +(Math.max(heightAt(x, z), waterLevel) + 1).toFixed(2);
    /** Step in 50 ms slices (with `planes` in the air) until flag `team` is no longer falling → the ms that took. */
    const fall = (f, team, planes = [], maxMs = 60000) => { let ms = 0; while (f.flags[team].state === 'falling' && ms < maxMs) { f.step(50, planes); ms += 50; } return ms; };

    {   // flagsEmptyStep (edge: empty): no planes, no events, both flags home on their poles
        const f = mk(), evs = f.step(50, []);
        const home = f.flags.every((g, t) => g.state === 'home' && g.by === null && g.p[0] === A.flags[t].x && g.p[2] === A.flags[t].z && g.p[1] === +(flagPole(A, t, groundLevel).top - FLAG.clothH / 2).toFixed(2));
        check('flagsEmptyStep', evs.length === 0 && home && f.step(60000, []).length === 0 && states(f) === 'home,home', { evs, flags: f.snapshot().flags });
    }

    {   // flagsPickupAdjacency (edge: adjacency): exactly at the radius and at the height limits picks up (<=); a hair past does not;
        // a capture needs the own flag exactly 'home' — on the ground at its home spot is not home
        const picks = (dx, dy = 0) => { const f = mk(); return types(f.step(50, [plane('p1', 0, at(f, 1, dx, dy))])); };
        const up = f => f.flags[1].pole.top + A.pickup.above - (f.flags[1].pole.top - FLAG.clothH / 2), down = f => f.flags[1].pole.base - 5 - (f.flags[1].pole.top - FLAG.clothH / 2);
        const ref = mk();
        const radius = picks(A.pickup.r) === 'pickup' && picks(A.pickup.r + 0.01) === '' && picks(-A.pickup.r) === 'pickup';
        const height = picks(0, up(ref)) === 'pickup' && picks(0, up(ref) + 0.01) === '' && picks(0, down(ref)) === 'pickup' && picks(0, down(ref) - 0.01) === '';
        const cyl = insideCylinder(A, ref.flags[1].pole, at(ref, 1, 45)) && !insideCylinder(A, ref.flags[1].pole, at(ref, 1, 45.01));
        // Red carries the Blue flag; Blue took the Red flag at its pole and dropped it there: once it is down, Red's flag lies at its home spot
        const f = mk();
        f.step(50, [plane('p1', 0, at(f, 1)), plane('p2', 1, at(f, 0))]);
        const dropped = f.drop('p2');
        fall(f, 0, [plane('p1', 0, [300, 60, 0])]);                             // Red's carrier waits elsewhere while it comes down
        const atHomeSpot = f.flags[0].state === 'ground' && f.flags[0].p[0] === A.flags[0].x && f.flags[0].p[2] === A.flags[0].z;
        const noCapture = f.step(50, [plane('p1', 0, at(f, 0))]);               // at its own pole, its own flag on the ground below
        const low = [A.flags[0].x, f.flags[0].p[1] + 10, A.flags[0].z];
        const then = f.step(50, [plane('p1', 0, low)]);                          // it touches its own flag (return), which is then home: capture
        check('flagsPickupAdjacency', radius && height && cyl && dropped?.type === 'drop' && atHomeSpot && noCapture.length === 0 && types(then) === 'return,capture' && states(f) === 'home,home',
            { radius, height, cyl, atHomeSpot, noCapture, then });
    }

    {   // flagsPickupOrdering (edge: ordering): two enemy planes in one cylinder in one step — the first in planes order carries
        const run = order => { const f = mk(); const evs = f.step(50, order.map(k => plane(k, 0, at(f, 1, k === 'p1' ? 5 : -5)))); return JSON.stringify({ evs, by: f.flags[1].by, state: f.flags[1].state }); };
        const a = run(['p1', 'p2']), again = run(['p1', 'p2']), b = run(['p2', 'p1']);
        const first = JSON.parse(a), other = JSON.parse(b);
        check('flagsPickupOrdering', a === again && first.evs.length === 1 && first.evs[0].type === 'pickup' && first.evs[0].by === 'p1' && first.by === 'p1' && first.state === 'carried'
            && other.evs.length === 1 && other.by === 'p2', { first, other });
    }

    {   // flagsCaptureNeedsHomeFlag: the carrier at its own pole with its own flag home scores; both flags are home after
        const f = mk();
        const pick = f.step(50, [plane('p1', 0, at(f, 1))]);
        const mid = [120, 60, 0];
        const fly = f.step(50, [plane('p1', 0, mid)]);                          // the carried flag rides with its carrier
        const rides = f.flags[1].state === 'carried' && f.flags[1].by === 'p1' && JSON.stringify(f.snapshot().flags[1].p) === JSON.stringify(mid);
        const dead = f.step(50, [plane('p1', 0, mid), plane('p3', 0, at(f, 1), false), plane('b1', 1, at(f, 0), false)]); // dead planes touch nothing
        const cap = f.step(50, [plane('p1', 0, at(f, 0))]);
        const ev = cap[0];
        check('flagsCaptureNeedsHomeFlag', types(pick) === 'pickup' && pick[0].team === 1 && pick[0].byTeam === 0 && fly.length === 0 && rides && dead.length === 0
            && cap.length === 1 && ev.type === 'capture' && ev.team === 0 && ev.by === 'p1' && ev.byTeam === 0 && states(f) === 'home,home' && f.flags[1].by === null, { pick, fly, cap, flags: f.snapshot().flags });
    }

    {   // flagsDropAndReturn: a dropped flag comes down onto the terrain (or the water), lies there for GROUND_RETURN_MS of the
        // caller's clock, then goes home; a teammate's touch returns it at once; an enemy's takes it again; drop() without a flag is null
        const hill = x => (x > 50 ? 30 : groundLevel), f = mk(hill);
        f.step(50, [plane('p1', 0, at(f, 1))]);
        f.step(50, [plane('p1', 0, [100, 80, 200])]);
        const none = f.drop('p9'), ev = f.drop('p1');
        fall(f, 1);
        const onHill = f.flags[1].state === 'ground' && JSON.stringify(f.flags[1].p) === JSON.stringify([100, 31, 200]) && ev?.type === 'drop' && ev.team === 1 && ev.by === 'p1' && f.flags[1].by === null;
        const waiting = f.step(GROUND_RETURN_MS - 1, []), back = f.step(1, []);
        const timed = waiting.length === 0 && back.length === 1 && back[0].type === 'return' && back[0].team === 1 && back[0].by === null && f.flags[1].state === 'home';
        f.step(50, [plane('p1', 0, at(f, 1))]);
        f.step(50, [plane('p1', 0, [-100, 80, 200])]);
        f.drop('p1');                                                           // over the water this time
        fall(f, 1);
        const onWater = f.flags[1].p[1] === +(waterLevel + 1).toFixed(2);
        const touch = f.step(10000, [plane('b7', 1, [-100, f.flags[1].p[1] + 10, 200])]);
        const touched = touch.length === 1 && touch[0].type === 'return' && touch[0].by === 'b7' && touch[0].byTeam === 1 && f.flags[1].state === 'home';
        f.step(50, [plane('p1', 0, at(f, 1))]);
        f.step(50, [plane('p1', 0, [-100, 80, 200])]);
        f.drop('p1');
        fall(f, 1);
        f.step(20000, []);
        const retake = f.step(50, [plane('p2', 0, [-100, f.flags[1].p[1] + 10, 200])]);
        const retaken = types(retake) === 'catch' && f.flags[1].by === 'p2';     // off the ground it is a catch; 'pickup' is from the pole
        f.drop('p2');
        fall(f, 1);
        const fresh = f.step(GROUND_RETURN_MS - 1, []).length === 0;            // the ground timer started over at the second drop
        check('flagsDropAndReturn', none === null && onHill && timed && onWater && touched && retaken && fresh && GROUND_RETURN_MS === 30000, { none, ev, onHill, timed, onWater, touched, retaken, fresh });
    }

    {   // flagsOrphanCarrierDrops: a carrier missing from the planes (it left, or went down with no drop()) never keeps the flag in the air
        const f = mk();
        f.step(50, [plane('p1', 0, at(f, 1))]);
        const gone = f.step(50, [plane('b2', 1, [300, 60, 0])]);
        const f2 = mk();
        f2.step(50, [plane('p1', 0, at(f2, 1))]);
        const down = f2.step(50, [plane('p1', 0, [10, 70, 600], false)]);
        check('flagsOrphanCarrierDrops', types(gone) === 'drop' && gone[0].by === 'p1' && gone[0].team === 1 && f.flags[1].state === 'falling' && types(down) === 'drop' && f2.flags[1].state === 'falling', { gone, down });
    }

    // --- Phase 4, plan 02: the parachute (CTF-03, D-03) ---
    {   // flagsParachute: a drop falls straight down at max(FALL_MIN, height / FALL_S) and lands on the caller's clock
        const f = mk(), g = f.flags[1], y = ceilingLevel - 2, floor = floorAt(sea, 300, 100);
        carryTo(f, 'p1', [300, y, 100]);
        const ev = f.drop('p1'), vy = g.vy, snap = f.snapshot();
        const dropped = ev?.type === 'drop' && ev.team === 1 && ev.by === 'p1' && g.state === 'falling' && g.by === null && vy === -(y - floor) / FALL_S && vy < -FALL_MIN
            && g.floor === floor && g.t0 === 100 && JSON.stringify(g.p0) === JSON.stringify([300, y, 100]) && FALL_S === 25 && FALL_MIN === 4;
        const wire = snap.now === 100 && snap.flags[1].state === 'falling' && JSON.stringify(snap.flags[1].p0) === JSON.stringify([300, y, 100]) && snap.flags[1].t0 === 100
            && Math.abs(snap.flags[1].vy - vy) < 1e-4 && snap.flags[1].floor === floor && !('p0' in snap.flags[0]) && !('vy' in snap.flags[0]);
        let quiet = true, straight = true, half = null;
        for (let i = 0; i < 499; i++) {                                        // 24.95 s in 50 ms slices
            quiet &&= f.step(50, []).length === 0;
            straight &&= g.p[0] === 300 && g.p[2] === 100;
            if (i === 249) half = g.p[1];
        }
        const inAir = g.state === 'falling' && g.p[1] > floor && Math.abs(half - (y + vy * 12.5)) < 1e-6;
        const land = f.step(50, []), after = f.snapshot();
        const landed = types(land) === 'landed' && land[0].team === 1 && g.state === 'ground' && g.since === 0 && JSON.stringify(g.p) === JSON.stringify([300, floor, 100])
            && after.now === 25100 && !('p0' in after.flags[1]) && f.step(50, []).length === 0 && g.since === 50;
        // A low drop falls at the minimum speed: 60 up is down in 15 s
        const f2 = mk();
        carryTo(f2, 'p1', [300, floor + 60, 100]);
        f2.drop('p1');
        const slow = f2.flags[1].vy === -FALL_MIN, lowMs = fall(f2, 1);
        // A carrier that went down on the floor itself (a crash): the flag starts on the floor and lands on the next step
        const f3 = mk();
        carryTo(f3, 'p1', [300, floor - 3, 100]);
        f3.drop('p1');
        const crash = f3.flags[1].state === 'falling' && f3.flags[1].p[1] === floor && types(f3.step(50, [])) === 'landed' && f3.flags[1].p[1] === floor;
        // Home again, nothing of the fall is left
        const f4 = mk();
        carryTo(f4, 'p1', [300, 60, 100]);
        f4.drop('p1');
        f4.reset();
        const cleared = f4.flags[1].state === 'home' && f4.flags[1].p0 === null && f4.flags[1].vy === 0 && !('p0' in f4.snapshot().flags[1]) && f4.step(60000, []).length === 0;
        check('flagsParachute', dropped && wire && quiet && straight && inAir && landed && slow && lowMs === 15000 && crash && cleared,
            { dropped, wire, quiet, straight, inAir, landed, slow, lowMs, crash, cleared, ev, vy, land, flag: snap.flags[1] });
    }

    {   // flagsCatchMidAir: a falling flag is caught by whoever flies through it — an enemy of the flag carries on with it
        // (a human here), a pilot of its own team sends it home (a bot here): one loop, one cylinder around the flag itself
        const falling = () => { const f = mk(); carryTo(f, 'p1', [300, 100, 100]); f.drop('p1'); f.step(1000, [plane('p1', 0, [300, 100, 100], false)]); return f; };
        const f = falling(), g = f.flags[1], y1 = g.p[1], R = A.pickup.r, up = A.pickup.above;
        const moved = g.state === 'falling' && Math.abs(y1 - (100 + g.vy)) < 1e-9 && y1 < 100;
        // Outside the cylinder (r 45, from 5 below the flag to 40 above it), and a downed plane inside it: nobody has it
        const outside = f.step(0, [plane('p2', 0, [300 + R + 0.01, y1, 100]), plane('p3', 0, [300, y1 + up + 0.01, 100]), plane('b4', 1, [300, y1 - 5.01, 100]), plane('p5', 0, [300, y1, 100], false)]);
        const edges = [[300 + R, y1, 100], [300, y1 + up, 100], [300, y1 - 5, 100]].every(p => { const e = falling(); return types(e.step(0, [plane('p2', 0, p)])) === 'catch'; });
        const caught = f.step(50, [plane('p2', 0, [300, y1, 100])]), snap = f.snapshot().flags[1];
        const enemy = outside.length === 0 && g.state === 'carried' && types(caught) === 'catch' && JSON.stringify(caught[0]) === JSON.stringify({ type: 'catch', team: 1, by: 'p2', byTeam: 0 })
            && g.by === 'p2' && g.p0 === null && snap.state === 'carried' && snap.by === 'p2' && !('p0' in snap);
        const e2 = falling(), back = e2.step(50, [plane('b7', 1, [300 + 10, e2.flags[1].p[1], 100])]);
        const own = JSON.stringify(back) === JSON.stringify([{ type: 'return', team: 1, by: 'b7', byTeam: 1 }]) && e2.flags[1].state === 'home' && e2.flags[1].p0 === null;
        // Both in the cylinder in one step: the first plane in order decides
        const e3 = falling(), e4 = falling();
        const order = types(e3.step(50, [plane('p2', 0, [300, y1, 100]), plane('b7', 1, [300, y1, 100])])) === 'catch' && e3.flags[1].by === 'p2'
            && types(e4.step(50, [plane('b7', 1, [300, y1, 100]), plane('p2', 0, [300, y1, 100])])) === 'return' && e4.flags[1].state === 'home';
        // From its pole a flag is picked up; from the air or the ground it is caught
        const e5 = mk(), fromPole = types(e5.step(50, [plane('p1', 0, at(e5, 1))]));
        check('flagsCatchMidAir', moved && edges && enemy && own && order && fromPole === 'pickup', { moved, edges, enemy, own, order, fromPole, outside, caught, back });
    }

    {   // flagsGroundTimerFromLanding: the 30 s count from the landing, never from the drop
        const floor = floorAt(sea, 300, 100);
        const f = mk();
        carryTo(f, 'p1', [300, floor + 40, 100]);                               // 10 s of falling at the minimum speed
        f.drop('p1');
        const fellMs = fall(f, 1);
        const waiting = f.step(GROUND_RETURN_MS - 50, []);                      // 29.95 s on the ground
        const still = waiting.length === 0 && f.flags[1].state === 'ground' && f.flags[1].since === GROUND_RETURN_MS - 50;
        const back = f.step(50, []);
        const home = JSON.stringify(back) === JSON.stringify([{ type: 'return', team: 1, by: null }]) && f.flags[1].state === 'home';
        // 10 s in the air and 25 s on the ground is 35 s after the drop: not home yet
        const f2 = mk();
        carryTo(f2, 'p1', [300, floor + 40, 100]);
        f2.drop('p1');
        const air = f2.step(9950, []), touch = f2.step(50, []), wait25 = f2.step(25000, []);
        const fromLanding = air.length === 0 && types(touch) === 'landed' && wait25.length === 0 && f2.flags[1].state === 'ground' && f2.flags[1].since === 25000
            && f2.step(4950, []).length === 0 && types(f2.step(50, [])) === 'return';
        check('flagsGroundTimerFromLanding', fellMs === 10000 && still && home && fromLanding, { fellMs, still, home, fromLanding, back });
    }

    {   // flagsDropOutsideSafeGoesHome: a drop beyond the caution line (the band or past the bounds) is home at once — no parachute
        // into the buffer; the line comes from the arena table (safe ends at bounds − caution)
        const sx = A.bounds.x - A.caution, sz = A.bounds.z - A.caution;
        const dropAt = (x, z = 0) => { const f = mk(); carryTo(f, 'p1', [x, 60, z]); const ev = f.drop('p1'); return { ev: JSON.stringify(ev), state: f.flags[1].state, home: f.flags[1].p[2] === A.flags[1].z && f.flags[1].p[0] === A.flags[1].x, zone: zoneOf(A, x, z) }; };
        const OUT = JSON.stringify({ type: 'return', team: 1, by: null, reason: 'outside' }), FELL = JSON.stringify({ type: 'drop', team: 1, by: 'p1' });
        const goneHome = r => r.ev === OUT && r.state === 'home' && r.home, fell = r => r.ev === FELL && r.state === 'falling';
        const band = dropAt(sx + 50), past = dropAt(A.bounds.x + 50), inside = dropAt(sx - 250), edge = dropAt(sx), hair = dropAt(sx + 0.01);
        const north = dropAt(0, sz + 10), south = dropAt(0, -(A.bounds.z + 50)), zEdge = dropAt(0, sz);
        const numbers = sx + 50 === 700 && A.bounds.x + 50 === 850 && sx - 250 === 400 && band.zone === 'caution' && past.zone === 'out' && inside.zone === 'safe';
        // A carrier that vanished out there (no drop() call): the same rule
        const f = mk();
        carryTo(f, 'p1', [sx + 50, 60, 0]);
        const orphan = f.step(50, []);
        check('flagsDropOutsideSafeGoesHome', numbers && goneHome(band) && goneHome(past) && fell(inside) && fell(edge) && goneHome(hair) && goneHome(north) && goneHome(south) && fell(zEdge)
            && JSON.stringify(orphan) === `[${OUT}]` && f.flags[1].state === 'home', { numbers, band, past, inside, edge, hair, north, south, zEdge, orphan });
    }

    {   // flagsNoVoluntaryDrop: nothing on the engine lets go of a carried flag but drop(key) — and that only for the plane that has it
        // (_debugNow, plan 03, only moves the engine's clock for tests: no flag changes hands by it)
        const f = mk(), keys = Object.keys(f).join();
        carryTo(f, 'p1', [300, 60, 100]);
        const other = f.drop('p2'), kept = f.flags[1].state === 'carried' && f.flags[1].by === 'p1';
        const flown = Array.from({ length: 40 }, () => f.step(50, [plane('p1', 0, [300, 60, 100])])).every(evs => evs.length === 0) && f.flags[1].state === 'carried';
        check('flagsNoVoluntaryDrop', keys === 'flags,step,drop,reset,snapshot,_debugNow' && other === null && kept && flown, { keys, other, kept, flown });
    }

    // --- Phase 4, plan 03: the stalemate breaker (CTF-02, D-04) ---
    {   // flagsStalemateClock: both flags carried for STALEMATE_MS, then one burst on each carrier every FLAK_PERIOD_MS, growing
        // 8, 12, 16 … to 40 and staying there; a flag leaving its carrier ends it, and the next stalemate needs a fresh minute
        const f = mk();
        const quiet0 = f.snapshot().stalemate === null;
        f.step(50, [plane('p1', 0, at(f, 1)), plane('p2', 1, at(f, 0))]);       // Red takes Blue's flag, Blue takes Red's, in one step
        const parked = [plane('p1', 0, [-200, 60, 0]), plane('p2', 1, [200, 60, 0])];
        const begun = states(f) === 'carried,carried' && JSON.stringify(f.snapshot().stalemate) === JSON.stringify({ since: 50, next: 50 + STALEMATE_MS });
        const before = f.step(STALEMATE_MS - 50, parked);                       // 59.95 s of it
        const first = f.step(50, parked);                                       // the full minute
        const FIRST = JSON.stringify([{ type: 'flak', team: 0, key: 'p2', dmg: 8, n: 0 }, { type: 'flak', team: 1, key: 'p1', dmg: 8, n: 0 }]);
        const opened = before.length === 0 && JSON.stringify(first) === FIRST && f.snapshot().stalemate.next === 50 + STALEMATE_MS + FLAK_PERIOD_MS && f.snapshot().stalemate.since === 50;
        const ramp = [];
        let between = true;
        for (let i = 0; i < 11; i++) {
            between &&= f.step(FLAK_PERIOD_MS - 50, parked).length === 0;       // nothing between two bursts
            const evs = f.step(50, parked);
            ramp.push(evs.length === 2 && evs.every(e => e.type === 'flak' && e.n === i + 1 && e.dmg === evs[0].dmg) ? evs[0].dmg : null);
        }
        const grows = between && JSON.stringify(ramp) === '[12,16,20,24,28,32,36,40,40,40,40]' && JSON.stringify(FLAK_DAMAGE) === '[8,12,16,20,24,28,32,36,40]'
            && STALEMATE_MS === 60000 && FLAK_PERIOD_MS === 3000 && states(f) === 'carried,carried';   // no flag went anywhere: the artillery only shells
        // Red's carrier goes down: its flag falls, the stalemate is over at once — and stays over while that flag is in the air
        const ev = f.drop('p1');
        const ended = ev?.type === 'drop' && f.snapshot().stalemate === null && f.step(FLAK_PERIOD_MS, [parked[1]]).length === 0 && f.snapshot().stalemate === null;
        // Another Red pilot catches it within the same second: both flags are carried again, and the minute starts over
        const again = f.step(50, [plane('p3', 0, [...f.flags[1].p]), parked[1]]), t1 = f.snapshot().now;
        const fresh = types(again) === 'catch' && JSON.stringify(f.snapshot().stalemate) === JSON.stringify({ since: t1, next: t1 + STALEMATE_MS })
            && f.step(STALEMATE_MS - 50, [plane('p3', 0, [-200, 60, 0]), parked[1]]).length === 0
            && JSON.stringify(f.step(50, [plane('p3', 0, [-200, 60, 0]), parked[1]]).map(e => [e.key, e.dmg, e.n])) === '[["p2",8,0],["p3",8,0]]';
        // A capture can never happen in a stalemate, and a reset (a fresh match) clears it
        f.reset();
        const cleared = f.snapshot().stalemate === null && states(f) === 'home,home';
        // One flag carried is no stalemate, however long
        const g = mk();
        g.step(50, [plane('p1', 0, at(g, 1))]);
        const single = g.step(10 * STALEMATE_MS, [parked[0]]).length === 0 && g.snapshot().stalemate === null;
        check('flagsStalemateClock', quiet0 && begun && opened && grows && ended && fresh && cleared && single,
            { quiet0, begun, opened, grows, ended, fresh, cleared, single, first, ramp, again });
    }

    {   // flagsStalematePauses (edge: empty room): the stalemate runs on the clock it is handed — a step of 0 ms (the match clock
        // stands still) moves nothing, however often; _debugNow (tests) is the only other way that clock moves
        const f = mk();
        f.step(50, [plane('p1', 0, at(f, 1)), plane('p2', 1, at(f, 0))]);
        const parked = [plane('p1', 0, [-200, 60, 0]), plane('p2', 1, [200, 60, 0])];
        f.step(STALEMATE_MS - 50, parked);                                      // 50 ms short of the first burst
        const snap = JSON.stringify(f.snapshot());
        let still = true;
        for (let i = 0; i < 100; i++) still &&= f.step(0, parked).length === 0;
        const frozen = still && JSON.stringify(f.snapshot()) === snap && f.snapshot().now === STALEMATE_MS && f.snapshot().stalemate.next === STALEMATE_MS + 50;
        const fired = types(f.step(50, parked)) === 'flak,flak';
        let once = true;
        for (let i = 0; i < 100; i++) once &&= f.step(0, parked).length === 0;  // the burst is not repeated while the clock stands
        f._debugNow(FLAK_PERIOD_MS);
        const jumped = f.step(0, parked), later = f.step(0, parked);
        const debug = JSON.stringify(jumped.map(e => [e.type, e.dmg, e.n])) === '[["flak",12,1],["flak",12,1]]' && later.length === 0 && f.snapshot().now === STALEMATE_MS + 50 + FLAK_PERIOD_MS;
        // A long stall is one burst, not a volley (the server caps a tick at 1 s anyway)
        const stall = f.step(10 * FLAK_PERIOD_MS, parked);
        check('flagsStalematePauses', frozen && fired && once && debug && stall.length === 2 && stall[0].n === 2, { frozen, fired, once, debug, stall });
    }

    {   // arenaZones: the zones, the starts and the keep-out all come from the table's numbers
        const sx = A.bounds.x - A.caution, sz = A.bounds.z - A.caution;
        const zones = zoneOf(A, 0, 0) === 'safe' && zoneOf(A, sx, 0) === 'safe' && zoneOf(A, sx + 10, 0) === 'caution' && zoneOf(A, -A.bounds.x, 0) === 'caution' && zoneOf(A, A.bounds.x + 1, 0) === 'out'
            && zoneOf(A, 0, sz) === 'safe' && zoneOf(A, 0, sz + 10) === 'caution' && zoneOf(A, 0, -A.bounds.z) === 'caution' && zoneOf(A, 0, A.bounds.z + 1) === 'out';
        const literal = zoneOf(A, 660, 0) === 'caution' && zoneOf(A, 801, 0) === 'out' && zoneOf(A, 0, 860) === 'caution' && zoneOf(A, 0, 1001) === 'out';
        const starts = [0, 1].every(team => [0, 1, 2, 3, 4].every(k => {
            const s = arenaSpawn(A, team, k);
            return zoneOf(A, s.p[0], s.p[2]) === 'safe' && s.p[2] === A.flags[team].z + (team ? A.starts.back : -A.starts.back) && s.p[0] === A.flags[team].x + (k - 2) * A.starts.abreast
                && s.p[1] === A.starts.y && JSON.stringify(s.q) === (team ? '[0,1,0,0]' : '[0,0,0,1]');
        }));
        const rng = mulberry32(5);
        const respawns = [0, 1].every(team => Array.from({ length: 200 }, () => arenaRespawn(A, team, rng)).every(s => {
            const cz = A.flags[team].z + (team ? A.starts.back : -A.starts.back);
            return Math.hypot(s.p[0] - A.flags[team].x, s.p[2] - cz) <= A.respawn.radius + 0.01 && zoneOf(A, s.p[0], s.p[2]) !== 'out' && s.p[1] >= A.starts.y && s.p[1] <= A.starts.y + A.respawn.dy
                && s.q.every(Number.isFinite) && Math.abs(Math.hypot(...s.q) - 1) < 1e-3;
        }));
        const sites = keepOutSites(A);
        const keep = sites.length === 2 && sites.every((s, t) => s.x === A.flags[t].x && s.z === A.flags[t].z && s.r === 400) && keepOutSites(null).length === 0;
        const table = arenaFor(MODES.ctf) === A && arenaFor(MODES.tdm) === null && arenaFor(undefined) === null && A.bounds.x === 800 && A.bounds.z === 1000 && A.flags[1].z - A.flags[0].z === 1300;
        check('arenaZones', zones && literal && starts && respawns && keep && table, { zones, literal, starts, respawns, keep, table });
    }

    {   // ctfRulesDefaults: the ctf row's own defaults and score ceiling; every other mode keeps MATCH's and RULE_BOUNDS'
        const ctf = cleanRules({}, {}, 'ctf'), tdm = cleanRules({}, {}, 'tdm'), pvp = cleanRules({}, {}, 'pvp');
        const forced = cleanRules({}, { overrides: { timeLimitMs: 0 } }, 'ctf');
        check('ctfRulesDefaults', ctf.scoreLimit === 3 && ctf.timeLimitMs === 600000 && cleanRules({ sl: 50 }, {}, 'ctf').scoreLimit === 10 && cleanRules({ sl: 7, tl: 5 }, {}, 'ctf').scoreLimit === 7
            && cleanRules({ sl: 7, tl: 5 }, {}, 'ctf').timeLimitMs === 300000 && tdm.scoreLimit === 30 && tdm.timeLimitMs === 480000 && cleanRules({ sl: 50 }, {}, 'tdm').scoreLimit === 50
            && pvp.scoreLimit === 30 && cleanRules({ sl: 500 }, {}, 'pvp').scoreLimit === 200 && forced.timeLimitMs === 0 && forced.scoreLimit === 3
            && MODES.ctf.killScore === false && MODES.ctf.objective === 'ctf' && MODES.tdm.killScore === undefined, { ctf, tdm, forced });
    }
}

// --- Phase 4, plan 03: the arena's wall for the server's bots (D-05) ---------------------------------------------
{
    const A = ARENAS.islands;
    /** A capture-the-flag room of server bots only: the sim and the director both play in arena A. */
    const arenaRoom = (seed, { onEvent, rng = mulberry32(seed) } = {}) => {
        const world = hillyWorld(), sim = createRoomSim({ world, rng, onEvent, arena: A });
        const director = createBotDirector(sim, rng, { arena: A });
        director.sync([0, 0], 0);
        return { sim, director, world };
    };
    /** The centre of a team's start line (the middle of its respawn disk). */
    const startOf = team => arenaSpawn(A, team, 2).p;
    const pos = b => b.ace.group.position;
    const inDisk = (b, slack = 0.01) => Math.hypot(pos(b).x - startOf(b.team)[0], pos(b).z - startOf(b.team)[2]) <= A.respawn.radius + slack;

    {   // arenaHelpers: the bots' turn-back line is half-way into the caution band, inward points at the centre, and the
        // role areas come from the table's routes
        const sx = A.bounds.x - A.caution / 2, sz = A.bounds.z - A.caution / 2, v = new Vector3();
        const soft = !arenaOutsideSoft(A, sx, 0) && arenaOutsideSoft(A, sx + 0.01, 0) && arenaOutsideSoft(A, -sx - 0.01, 0) && !arenaOutsideSoft(A, 0, sz)
            && arenaOutsideSoft(A, 0, sz + 0.01) && arenaOutsideSoft(A, 0, -sz - 0.01) && !arenaOutsideSoft(A, 0, 0) && sx === 725 && sz === 925
            && zoneOf(A, sx + 0.01, 0) === 'caution';                           // the line lies inside the wall: a bot turns before it dies
        const inward = arenaInward(A, 300, -400, v) === v && Math.abs(v.x + 0.6) < 1e-12 && v.y === 0 && Math.abs(v.z - 0.8) < 1e-12;
        const hunt = arenaPatrol(A, 0, 'hunt'), defend = arenaPatrol(A, 1, 'defend'), attack = arenaPatrol(A, 1, 'attack');
        const areas = hunt.center.x === A.routes.hunt.center.x && hunt.center.z === A.routes.hunt.center.z && hunt.radius === A.routes.hunt.radius
            && defend.center.z === A.flags[1].z && defend.radius === A.routes.defend.radius && attack.center.z === A.flags[0].z && attack.radius <= A.pickup.r
            && hunt.center !== A.routes.hunt.center;                            // a copy: a brain can never write into the table
        const rng = mulberry32(3);
        let n = 0;
        const legs = Array.from({ length: 50 }, () => arenaWaypoint(A, 0, 'defend', () => (n++, rng())));
        const waypoints = n === 150 && legs.every(w => Math.abs(w.x - A.flags[0].x) <= defend.radius && Math.abs(w.z - A.flags[0].z) <= defend.radius
            && w.y >= A.starts.y && w.y <= A.starts.y + A.respawn.dy && zoneOf(A, w.x, w.z) !== 'out');
        check('arenaHelpers', soft && inward && areas && waypoints, { soft, inward, areas, waypoints });
    }

    {   // arenaKeepsBots: a 5 v 5 of server bots over 60 s — every bot starts inside its team's respawn disk, none is alive
        // past the wall at any step, and the turn-back line keeps them off it (wall deaths are counted from the sim's events)
        const walls = [];
        const { sim, director } = arenaRoom(7, { onEvent: ev => {
            if (ev.type !== 'botDown' || !ev.crash) return;
            const p = pos(sim.bots.get(ev.bot));
            if (zoneOf(A, p.x, p.z) === 'out') walls.push([ev.bot, Math.round(p.x), Math.round(p.z)]);
        } });
        const starts = sim.bots.size === 10 && [...sim.bots.values()].every(b => inDisk(b) && zoneOf(A, pos(b).x, pos(b).z) !== 'out');
        const kind = [...sim.bots.values()].every(b => b.ace.farms === false && b.ace.patrol.radius === A.routes.hunt.radius && b.ace.ai.rally === null);
        let outside = 0, respawns = 0, badRespawns = 0, farthest = 0;
        for (let i = 0; i < 3600; i++) {
            sim.step(1);
            const up = new Set(living(sim).map(b => b.id));
            director.tick(sim.clock);
            for (const b of living(sim)) {
                if (!up.has(b.id)) { respawns++; if (zoneOf(A, pos(b).x, pos(b).z) === 'out') badRespawns++; }
                if (Math.abs(pos(b).x) > A.bounds.x || Math.abs(pos(b).z) > A.bounds.z) outside++;
                farthest = Math.max(farthest, Math.abs(pos(b).x) / A.bounds.x, Math.abs(pos(b).z) / A.bounds.z);
            }
        }
        check('arenaKeepsBots', starts && kind && outside === 0 && badRespawns === 0 && respawns > 0 && walls.length === 0 && sim.adapter.arena !== undefined,
            { starts, kind, outside, respawns, badRespawns, walls, farthest: +farthest.toFixed(3) });
    }

    {   // arenaBotCrashesPastWall: a bot past the hard bounds is down in that very step — a crash, nobody's kill; one in the
        // caution band flies on; and a room without an arena has no wall there at all
        const run = (arena, x) => {
            const events = [], sim = createRoomSim({ world: hillyWorld(), rng: mulberry32(9), onEvent: ev => events.push(ev), arena });
            const bot = sim.addBot({ name: 'Edge', team: 0, tierName: 'medium', p: [x, 80, 0], q: [0, 0, 0, 1], rally: false });
            sim.step(1);
            return { events, alive: bot.alive, snap: sim.snapshot().length };
        };
        const past = run(A, A.bounds.x + 20), band = run(A, A.bounds.x - 20), tdm = run(null, A.bounds.x + 20), e = past.events[0];
        check('arenaBotCrashesPastWall', A.bounds.x + 20 === 820 && past.events.length === 1 && e.type === 'botDown' && e.crash === true && e.by === null && !('col' in e)
            && !past.alive && past.snap === 0 && band.events.length === 0 && band.alive && tdm.events.length === 0 && tdm.alive, { past, band: band.alive, tdm: tdm.alive });
    }

    {   // arenaBotsNoPoleRally (R2, trap T1): an arena bot draws no TDM pole waypoint — three rng draws fewer than the same
        // addBot in a TDM room — and has no rally and no first waypoint after its spawn, after a respawn and after a fresh
        // match; a TDM bot rallies to the pole after each of the three
        const counted = arena => {
            const base = mulberry32(41);
            let n = 0;
            const rng = () => (n++, base());
            const sim = createRoomSim({ world: hillyWorld(), rng, arena });
            const before = n;
            const bot = sim.addBot({ name: 'Probe', team: 0, tierName: 'medium', p: [0, 80, -700], q: [0, 0, 0, 1],
                ...(arena ? { rally: false, patrol: arenaPatrol(arena, 0, 'hunt'), farms: false } : null) });
            return { draws: n - before, rally: bot.ace.ai.rally, waypoint: bot.ace.ai.waypoint, farms: bot.ace.farms, radius: bot.ace.patrol.radius, quiet: bot.ace.quiet };
        };
        const a = counted(A), t = counted(null);
        const draws = t.draws - a.draws === 3 && a.draws === 0 && a.rally === null && a.waypoint === null && a.farms === false && a.radius === A.routes.hunt.radius && a.quiet === true
            && t.rally !== null && t.waypoint !== null && t.farms === true && t.radius === FLAG.patrolRadius;
        /** The rally and waypoint of a director-made bot after its spawn, a respawn and a fresh match. */
        const lives = arena => {
            const rng = mulberry32(43), sim = createRoomSim({ world: hillyWorld(), rng, arena }), director = createBotDirector(sim, rng, arena ? { arena } : undefined);
            director.sync([0, 0], 0);
            const id = director.slots[1][2], bot = sim.bots.get(id), seen = () => ({ rally: bot.ace.ai.rally === null, waypoint: bot.ace.ai.waypoint === null, alive: bot.alive });
            const spawn = seen();
            sim.downBot(id, null, { now: 1000 });
            director.tick(1000 + LIMITS.respawnMs);
            const respawn = seen(), body = bot.ace;
            director.restart();
            return { spawn, respawn, restart: seen(), rebuilt: bot.ace !== body, spec: bot.spec?.rally };
        };
        const la = lives(A), lt = lives(null), none = r => r.rally && r.waypoint && r.alive, pole = r => !r.rally && !r.waypoint && r.alive;
        check('arenaBotsNoPoleRally', draws && none(la.spawn) && none(la.respawn) && none(la.restart) && la.rebuilt && la.spec === false
            && pole(lt.spawn) && pole(lt.respawn) && pole(lt.restart) && lt.rebuilt && lt.spec === undefined, { a, tdm: { draws: t.draws }, la, lt });
    }

    {   // tdmDrawsUnchanged (Pitfall 4): a TDM room has no arena on its world, and its bots fly exactly where they flew before
        // the arena existed — the first ten bots of makeRoom(7) after 600 steps, recorded from the code before plan 03. Regenerate
        // only if TDM itself is meant to change
        const BEFORE = '[["b1",true,-3.0271960623177825,81.89142693151368,-628.5406399731801],["b2",true,-35.71511197542559,79.07522141240808,-519.2810188055975],'
            + '["b3",true,-106.98559948571176,65.91537867183148,-814.3119581678735],["b4",true,19.28088334638919,73.56860475955216,-787.1880548841301],'
            + '["b5",true,79.32587018492062,76.19987594417468,-550.812050208335],["b6",true,67.50791009610326,88.80012397243217,615.4020298877919],'
            + '["b7",true,-48.89272814774955,85.29438903188401,642.8067158527925],["b8",true,-130.36207554947677,94.42522596065547,506.34973827470805],'
            + '["b9",true,-12.700784872048075,91.63821123385247,453.9841437030335],["b10",true,-51.43600802526255,67.41746503151785,808.0361292848286]]';
        const rng = mulberry32(7), sim = createRoomSim({ world: hillyWorld(), rng }), director = createBotDirector(sim, rng);
        director.sync([0, 0], 0, []);
        for (let i = 0; i < 600; i++) sim.step(1);
        const now = JSON.stringify([...sim.bots.values()].slice(0, 10).map(b => [b.id, b.alive, ...pos(b).toArray()])), next = rng();
        check('tdmDrawsUnchanged', now === BEFORE && next === 0.004222706658765674 && sim.adapter.arena === undefined && !('arena' in sim.adapter)
            && sim.objective === null && !('objective' in sim.adapter), { same: now === BEFORE, next }); // and no objective layer: nothing of roles.mjs runs in TDM
    }
}

// --- Phase 4, plan 04: the bots' roles in capture the flag (server/sim/roles.mjs, CTF-04) -------------------------
{
    const A = ARENAS.islands, pos = b => b.ace.group.position;
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    /** A unit quaternion [x, y, z, w] for a level heading (hx, hz): +Z forward turned about Y. */
    const facing = (hx, hz) => { const yaw = Math.atan2(hx, hz); return [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]; };
    /**
     * A capture-the-flag room as server.mjs builds it, without sockets: the sim and the director in arena A, the flag engine,
     * the objective layer attached. `humans`: [{ id, team, p, q }] scripted pilots (they hold their pose until moved with pose()).
     * run(n): n sim steps, the flag engine stepped beside each with every plane's pose (humans by id, then the bots in sim
     * order, as server.mjs stepObjective lists them), its events and the stalemate fed to the objective layer, a downed
     * carrier's flag released, the artillery's bursts taken off a bot carrier's HP, the director's respawns.
     */
    function ctfRoom(seed, { humans = [], rng = mulberry32(seed), world = hillyWorld(), bots = true } = {}) {
        const events = [], flagEvents = [];
        const flags = createFlags({ arena: A, heightAt: world.heightAt });
        let objective = null;
        const feed = ev => {
            if (!ev) return;
            flagEvents.push(ev);
            if (ev.type !== 'flak') { objective.onFlagEvent(ev); return; }
            const bot = sim.bots.get(ev.key);
            if (bot?.alive && (bot.ace.hp -= ev.dmg) <= 0) sim.downBot(bot.id, null, { crash: true }); // server.mjs shell()
        };
        const sim = createRoomSim({ world, rng, arena: A, onEvent: ev => { events.push(ev); if (ev.type === 'botDown') feed(flags.drop(ev.bot)); } });
        const director = createBotDirector(sim, rng, { arena: A });
        objective = createObjective({ arena: A, flags, sim });
        sim.setObjective(objective);
        const pose = (id, p, q = [0, 0, 0, 1], alive = true) => sim.updateHuman(id, { p, q, s: 0.5, alive, t: sim.clock });
        if (humans.length) {
            sim.setHumans(humans.map(h => ({ id: h.id, team: h.team, name: `Pilot ${h.id}`, alive: true })));
            for (const h of humans) pose(h.id, h.p, h.q);
        }
        if (bots) director.sync([0, 1].map(t => humans.filter(h => h.team === t).length), 0, humans.map(h => `Pilot ${h.id}`));
        const planes = () => [...[...sim.humans.values()].sort((a, b) => a.id - b.id).map(h => ({ key: `p${h.id}`, team: h.team, p: h.position.toArray(), alive: h.alive })),
            ...[...sim.bots.values()].map(b => ({ key: b.id, team: b.team, p: pos(b).toArray(), alive: b.alive }))];
        const run = (n, each = null) => {
            for (let i = 0; i < n; i++) {
                for (const ev of flags.step(STEP_MS, planes())) feed(ev);
                objective.setStalemate(flags.snapshot().stalemate !== null);
                sim.step(1);
                director.tick(sim.clock);
                each?.(i);
            }
        };
        const slot = (team, k) => sim.bots.get(director.slots[team][k]);
        const table = team => director.slots[team].map(id => objective.roleOf(id));
        /** Every living bot thinks once at `frame` (the room does this over THINK_EVERY steps; here at once, without flying). */
        const thinkAll = frame => { for (const b of sim.bots.values()) if (b.alive) objective.think(b, frame); };
        /** Put a bot somewhere, level, heading (hx, hz). */
        const place = (b, x, y, z, hx = 0, hz = 1) => { b.ace.group.position.set(x, y, z); b.ace.group.quaternion.set(...facing(hx, hz)); b.ace.group.updateMatrixWorld(true); };
        /** Hand flag `team` to plane `key` (as the engine does at a pickup). */
        const give = (team, key, p) => { const f = flags.flags[team]; f.state = 'carried'; f.by = key; f.p = [...p]; };
        return { sim, director, flags, objective, world, events, flagEvents, run, planes, pose, slot, table, thinkAll, place, give };
    }
    const D07 = 'hunt,attack,attack,defend,hunt';
    const ownSite = team => A.flags[team], enemySite = team => A.flags[1 - team];

    {   // ctfRoleQuotas (edge: adjacency): n pilots without the ace split a third each, the remainder to attack first, then to defence
        const want = ['0/0/0', '1/0/0', '1/1/0', '1/1/1', '2/1/1', '2/2/1', '2/2/2', '3/2/2'], got = want.map((_, n) => { const q = quotas(n); return `${q.attack}/${q.defend}/${q.hunt}`; });
        const sums = want.every((_, n) => { const q = quotas(n); return q.attack + q.defend + q.hunt === n; });
        check('ctfRoleQuotas', got.join() === want.join() && sums && ROLES.join() === 'defend,attack,hunt', { got });
    }

    {   // ctfSlotRoles: five bots and no humans fly hunt (the ace), attack, attack (the medium airframes), defend, hunt on both
        // teams; with two humans the two bots beside the ace fill what the humans leave open; a team of humans only has no
        // bot roles and is never read (edge: empty), and the other team's table is whole
        const bots = ctfRoom(11);
        bots.thinkAll(0);
        const five = bots.table(0).join() === D07 && bots.table(1).join() === D07 && bots.director.slots.every(s => s.length === 5);
        const specs = bots.director.slots.every(ids => ids.map(id => bots.sim.bots.get(id).spec.role).join() === 'hunt,attack,attack,defend,defend'); // the director's own table: its ace, then by airframe
        const home = [A.flags[0].x + 100, 45, A.flags[0].z], midfield = [0, 45, 0];
        const withHumans = (p, q) => { const r = ctfRoom(12, { humans: [{ id: 1, team: 0, p, q }, { id: 2, team: 0, p: [p[0] + 60, p[1], p[2]], q }] }); r.thinkAll(0); return { table: r.table(0).join(), other: r.table(1).join(), read: [r.objective.humanRole(1), r.objective.humanRole(2)].join() }; };
        const guards = withHumans(home, facing(0, 1)), rovers = withHumans(midfield, facing(1, 0));
        const all = ctfRoom(13, { humans: [1, 2, 3, 4, 5].map(id => ({ id, team: 0, p: [id * 50, 45, -700], q: facing(0, 1) })) });
        all.run(2 * THINK_EVERY);
        const empty = all.director.slots[0].length === 0 && all.table(1).join() === D07 && [1, 2, 3, 4, 5].every(id => all.objective.humanRole(id) === undefined)
            && [...all.sim.bots.values()].every(b => b.team === 1 && all.objective.roleOf(b.id) !== undefined) && all.objective.roleOf('b99') === undefined;
        check('ctfSlotRoles', five && specs && guards.table === 'hunt,attack,attack' && guards.read === 'defend,defend' && guards.other === D07
            && rovers.table === 'hunt,attack,defend' && rovers.read === 'hunt,hunt' && empty, { five, specs, guards, rovers, empty, tables: [bots.table(0), bots.table(1)] });
    }

    {   // ctfRolesDeterministic (edge: ordering): one seed gives one match — the same role tables and the same poses after 600
        // steps — the layer draws nothing from the room's rng, and a TDM room has no objective layer at all (its poses are
        // pinned by tdmDrawsUnchanged above)
        const play = () => { const r = ctfRoom(21); r.run(600); return { roles: [r.table(0), r.table(1)], poses: [...r.sim.bots.values()].map(b => [b.id, b.alive, ...pos(b).toArray()]), frame: r.sim.frame }; };
        const a = play(), b = play();
        let n = 0;
        const base = mulberry32(22), counted = ctfRoom(22, { rng: () => (n++, base()) }), before = n;
        counted.thinkAll(0); counted.thinkAll(INFER_EVERY); counted.objective.setScore([2, 0]); counted.thinkAll(2 * INFER_EVERY);
        counted.objective.onFlagEvent({ type: 'pickup', team: 1, by: counted.slot(0, 1).id, byTeam: 0 });
        const tdm = makeRoom(7).sim;
        check('ctfRolesDeterministic', JSON.stringify(a) === JSON.stringify(b) && a.frame === 600 && a.roles[0].join() === D07 && n === before
            && tdm.objective === null && tdm.adapter.objective === undefined && !('objective' in tdm.adapter) && counted.sim.adapter.objective === counted.objective,
        { same: JSON.stringify(a) === JSON.stringify(b), roles: a.roles, draws: n - before });
    }

    {   // ctfInferHumanRole (D-08; edge: adjacency): near its own flag a human defends (350.00 counts, 350.01 does not), with the
        // flag or heading for the enemy flag from the middle on it attacks, else it hunts; a new reading counts after two in a
        // row (10 s), and a bot that has to change for it keeps its role 15 s
        const own = ownSite(0), to = (x, z) => ({ x, z }), north = to(0, 1), east = to(1, 0), south = to(0, -1);
        const read = (p, heading, carrying = false, team = 0) => inferHumanRole({ p, heading, carrying }, A, team);
        const pure = read(to(own.x + 300, own.z), east) === 'defend' && read(to(own.x, own.z + 349.99), north) === 'defend' && read(to(own.x + R_DEF, own.z), north) === 'defend'
            && read(to(own.x, own.z + 350.01), south) === 'hunt' && read(to(own.x, own.z + 350.01), north) === 'hunt' // on its own half it is not attacking yet
            && read(to(0, 0), north) === 'attack' && read(to(0, 0), east) === 'hunt' && read(to(0, 0), south) === 'hunt' && read(to(0, 0), null) === 'hunt'
            && read(to(0, 0), to(Math.sin(1), Math.cos(1))) === 'attack' && read(to(0, 0), to(Math.sin(1.1), Math.cos(1.1))) === 'hunt' // cos 1 = 0.54, cos 1.1 = 0.45
            && read(to(own.x, own.z - 100), south, true) === 'attack' && read(to(0, 0), south, false, 1) === 'attack' && R_DEF === 350;
        // Hysteresis, on the layer's own clock (think(bot, frame) is all that drives it)
        const r = ctfRoom(31, { humans: [{ id: 1, team: 0, p: [own.x + 100, 45, own.z], q: facing(0, 1) }] }), ace = r.slot(0, 0), mid = [0, 45, 0];
        const at = frame => { r.objective.think(ace, frame); return `${r.objective.humanRole(1)}:${r.table(0).join()}`; };
        const steps = [at(0)];                                       // read 'defend' at once: the bots fly hunt, attack, attack, hunt
        r.pose(1, mid, facing(0, 1));                                // now it flies for the enemy flag
        steps.push(at(INFER_EVERY - 1), at(INFER_EVERY));            // no reading before 5 s; one 'attack' reading is not enough
        steps.push(at(2 * INFER_EVERY));                             // the second in a row counts — but no bot has held its role 15 s yet
        steps.push(at(DWELL_FRAMES));                                // 15 s: one attacker goes home to defend
        r.pose(1, mid, facing(1, 0)); steps.push(at(DWELL_FRAMES + INFER_EVERY)); // one 'hunt' reading …
        r.pose(1, mid, facing(0, 1)); steps.push(at(DWELL_FRAMES + 2 * INFER_EVERY)); // … then 'attack' again: nothing changed
        const want = ['defend:hunt,attack,attack,hunt', 'defend:hunt,attack,attack,hunt', 'defend:hunt,attack,attack,hunt', 'attack:hunt,attack,attack,hunt',
            'attack:hunt,attack,defend,hunt', 'attack:hunt,attack,defend,hunt', 'attack:hunt,attack,defend,hunt'];
        check('ctfInferHumanRole', pure && steps.join(' ') === want.join(' ') && CONFIRM === 2 && INFER_EVERY === 300 && DWELL_FRAMES === 900, { pure, steps });
    }

    {   // ctfRoleBehaviours: 60 s of a bots-only room — the routes are flown: the defenders stay around their own flag, every
        // hunter works the middle, and an attacker gets to the enemy flag (36 s of flight from the start: 19 to the lane's
        // node, 17 on to the flag — not every attacker makes it there in a minute: the other team's hunters see to that)
        const r = ctfRoom(41), seen = new Map(), centre = A.routes.hunt.center;
        let defFrames = 0, defHome = 0, defFar = 0;
        r.run(3600, () => {
            for (const b of r.sim.bots.values()) {
                if (!b.alive) continue;
                const role = r.objective.roleOf(b.id), e = seen.get(b.id) ?? { role, mid: Infinity, flag: Infinity };
                e.role = role ?? e.role; // (no role before its first think)
                e.mid = Math.min(e.mid, flat(pos(b), centre)); e.flag = Math.min(e.flag, flat(pos(b), enemySite(b.team)));
                seen.set(b.id, e);
                if (role === 'defend') { const d = flat(pos(b), ownSite(b.team)); defFrames++; if (d <= A.routes.defend.leash) defHome++; defFar = Math.max(defFar, d); }
            }
        });
        const of = role => [...seen.values()].filter(e => e.role === role);
        const hunters = of('hunt').length === 4 && of('hunt').every(e => e.mid < 500), attackers = of('attack').length === 4 && of('attack').some(e => e.flag < 100);
        const defenders = of('defend').length === 2 && defHome / defFrames >= 0.95 && defFar < A.routes.defend.leash + 250;
        check('ctfRoleBehaviours', r.table(0).join() === D07 && r.table(1).join() === D07 && hunters && attackers && defenders,
            { hunters: of('hunt').map(e => Math.round(e.mid)), attackers: of('attack').map(e => Math.round(e.flag)), defHome: +(defHome / defFrames).toFixed(3), defFar: Math.round(defFar) });
    }

    {   // ctfKeepRightLanes (T2, T7): each team's attackers rally to their lane node first — to the right of their direction of
        // travel, so Red's (northbound) fly at x −400 and −500 and Blue's at +400 and +500 — as a chain: a rally the brain
        // dropped is set again, at the node the leg is flown from there on through the enemy flag (never back to the node),
        // and a carrier rallies through its own flag
        const r = ctfRoom(51), lanes = A.routes.attack.lanes;
        r.thinkAll(0);
        const atk = team => [1, 2].map(k => r.slot(team, k)), xs = team => atk(team).map(b => b.ace.ai.rally?.x).sort((a, b) => a - b).join();
        const red = xs(0), blue = xs(1);
        const nodes = red === lanes.map(l => -l).sort((a, b) => a - b).join() && blue === [...lanes].sort((a, b) => a - b).join() && red === '-500,-400'
            && [0, 1].every(team => atk(team).every(b => b.ace.ai.rally.z === 0 && b.ace.ai.waypoint.x === b.ace.ai.rally.x && b.ace.ai.rally !== b.ace.ai.waypoint));
        const b = r.slot(0, 1), ai = b.ace.ai, node = ai.rally.clone(), enemy = enemySite(0), own = ownSite(0);
        ai.rally = null; r.objective.think(b, 20);
        const chain = ai.rally !== null && ai.rally.x === node.x && ai.rally.z === node.z;
        /** Does the bot's rally lie beyond `site` on its own line through it — past the brain's rally radius, so it holds to the flag? */
        const through = site => { const p = pos(b), d = flat(p, site), far = flat(ai.rally, site), ux = (site.x - p.x) / d, uz = (site.z - p.z) / d;
            return far > LANE_NODE_R && far < LANE_NODE_R + 30 && Math.abs((ai.rally.x - site.x) - ux * far) < 1e-6 && Math.abs((ai.rally.z - site.z) - uz * far) < 1e-6; };
        r.place(b, node.x + 12, 45, node.z - 16);                    // 20 from its node
        r.objective.think(b, 40);
        const next = through(enemy) && ai.waypoint.x === enemy.x && ai.waypoint.z === enemy.z && b.ace.patrol.radius === ATTACK_RADIUS && b.ace.patrol.center.x === enemy.x && b.ace.patrol.center.z === enemy.z;
        r.place(b, node.x + 200, 45, node.z + 320);                  // well on its way: farther than the node's radius from it again
        r.objective.think(b, 60);
        const onward = through(enemy) && flat(pos(b), node) > LANE_NODE_R;
        r.give(1, b.id, pos(b).toArray());                           // it has the flag
        r.objective.think(b, 80);
        const carrier = through(own) && b.ace.patrol.radius === ATTACK_RADIUS && b.ace.patrol.center.x === own.x && b.ace.patrol.center.z === own.z && r.objective.targets(b, [r.slot(1, 0).target]).length === 0;
        check('ctfKeepRightLanes', nodes && chain && next && onward && carrier, { nodes, red, blue, chain, next, onward, carrier });
    }

    {   // ctfThinkDisciplines (T1, T3, T4, T5, T6): what the layer owns besides the routes
        const r = ctfRoom(61), def = r.slot(0, 3), hunter = r.slot(0, 4), atk = r.slot(0, 1), enemy = enemySite(0), own = ownSite(0), foe = r.slot(1, 0);
        r.thinkAll(0);
        // T1: a rally a role has no use for does not survive a think
        def.ace.ai.rally = new Vector3(0, 100, 0); hunter.ace.ai.rally = new Vector3(0, 100, 0);
        r.objective.think(def, 20); r.objective.think(hunter, 20);
        const t1 = def.ace.ai.rally === null && hunter.ace.ai.rally === null && atk.ace.ai.rally !== null;
        // T4: with no target held the ten-second search of the last place it saw someone is over
        def.ace.ai.targetId = null; def.ace.ai.sinceFix = 3; atk.ace.ai.targetId = foe.id; atk.ace.ai.sinceFix = 7;
        r.objective.think(def, 40); r.objective.think(atk, 40);
        const t4 = def.ace.ai.sinceFix === RIVAL.searchTime && atk.ace.ai.sinceFix === 7;
        // T3: an attacker inside the commit radius of a flag that is home sees nobody; outside it, everybody; a carrier nobody
        const list = [foe.target, r.slot(1, 3).target];
        r.place(atk, enemy.x - 250, 45, enemy.z);
        const committed = r.objective.targets(atk, list).length === 0 && r.sim.adapter.targetById(foe.id, atk.ace) === null; // and a target it held is let go
        r.place(atk, enemy.x - 600, 45, enemy.z);
        const free = r.objective.targets(atk, list) === list && r.sim.adapter.targetById(foe.id, atk.ace) === foe.target && A.routes.attack.commitR === 300;
        // T6: a defender fights only what is within the leash of its own flag
        r.place(foe, own.x + 700, 45, own.z);
        const far = r.objective.targets(def, [foe.target]).length === 0 && r.sim.adapter.targetById(foe.id, def.ace) === null;
        r.place(foe, own.x + 500, 45, own.z);
        const near = r.objective.targets(def, [foe.target]).length === 1 && r.sim.adapter.targetById(foe.id, def.ace) === foe.target && A.routes.defend.leash === 600;
        const hunts = r.objective.targets(hunter, list) === list;    // a hunter's list is whole
        // T5: an arena room offers its bots only the pickups they can reach; a TDM room lists them all
        const world = () => ({ ...hillyWorld(), pickups: { collectibles: [new Vector3(300, 20, -300), new Vector3(A.bounds.x + 100, 20, 0), new Vector3(A.bounds.x - 40, 20, 0), new Vector3(0, 20, -(A.bounds.z + 1))],
            markers: [new Vector3(0, 60, 400), new Vector3(-(A.bounds.x + 50), 60, 0)] } });
        const inArena = createRoomSim({ world: world(), rng: mulberry32(62), arena: A }).adapter.pickups(), tdm = createRoomSim({ world: world(), rng: mulberry32(62) }).adapter.pickups();
        const t5 = inArena.collectibles.length === 1 && inArena.collectibles[0].position.x === 300 && inArena.markers.length === 1 && tdm.collectibles.length === 4 && tdm.markers.length === 2
            && [...inArena.collectibles, ...inArena.markers].every(c => zoneOf(A, c.position.x, c.position.z) !== 'out');
        check('ctfThinkDisciplines', t1 && t4 && committed && free && far && near && hunts && t5, { t1, t4, committed, free, far, near, hunts, t5 });
    }

    {   // ctfEscortHumanCarrier (D-09, D-13): a human takes the flag — its attackers and hunters form up behind it, a formation
        // turned by its heading with the brain's own separation between any two, and say so once; the defenders stay home
        const site = enemySite(0), own = ownSite(0), speed = 0.5;
        const r = ctfRoom(71, { humans: [{ id: 1, team: 0, p: [site.x, 45, site.z], q: facing(0, -1) }] });
        let z = site.z;
        r.run(600, () => { z -= speed; r.pose(1, [site.x, 45, z], facing(0, -1)); }); // it flies home down the middle, 30 units a second
        const carried = r.flags.flags[1].state === 'carried' && r.flags.flags[1].by === 'p1' && r.objective.humanRole(1) === 'attack';
        const bots = r.director.slots[0].map(id => r.sim.bots.get(id)), role = b => r.objective.roleOf(b.id), h = r.sim.humans.get(1).position;
        const escorts = bots.filter(b => role(b) !== 'defend'), guards = bots.filter(b => role(b) === 'defend');
        r.thinkAll(600);                                             // everyone at once, so the formation is read at one instant
        const up = escorts.filter(b => b.alive), centres = up.map(b => b.ace.patrol.center);
        const formed = escorts.length === 3 && guards.length === 1 && up.length >= 2 && up.every((b, i) => r.objective.groupOf(b.id) === 'escort' && flat(centres[i], h) <= 250 && centres[i].z > h.z
            && b.ace.ai.rally === null && flat(b.ace.ai.waypoint, centres[i]) < 1e-9 && b.ace.patrol.radius === 40);
        const spaced = centres.every((c, i) => centres.every((d, k) => k <= i || c.distanceTo(d) >= RIVAL.separation));
        const home = guards.every(b => r.objective.groupOf(b.id) === null && (!b.alive || (b.ace.patrol.center.x === own.x && b.ace.patrol.center.z === own.z && b.ace.patrol.radius === A.routes.defend.radius)));
        r.pose(1, [site.x, 45, z], facing(1, 0));                    // it turns east: behind it is west now
        r.thinkAll(620);
        const turned = up.every(b => !b.alive || b.ace.patrol.center.x < h.x);
        const lines = r.objective.drainRadio().filter(l => l.id === 'covering');
        const said = lines.length === 1 && lines[0].team === 0 && escorts.some(b => b.name === lines[0].by) && Object.keys(lines[0]).sort().join() === 'by,id,team';
        check('ctfEscortHumanCarrier', carried && formed && spaced && home && turned && said, { carried, formed, spaced, home, turned, said, roles: r.table(0), up: up.length, lines });
    }

    {   // ctfChaseFallingFlag (D-12): a flag under its parachute draws two bots of each side — its enemies' attackers and hunters
        // to take it, its owners' defender first to send it home — straight through it; the others fly their roles; and when the
        // flag is home again nobody chases
        const r = ctfRoom(81), carrier = r.slot(0, 1);
        r.thinkAll(0);
        // Red: its second attacker 447 from where the flag will fall, its ace 510, its second hunter 671, its defender nearest of all;
        // Blue: its defender 600 away, its ace 400, the rest at their start (870 and more)
        r.place(r.slot(0, 2), -200, 60, -300); r.place(r.slot(0, 0), 100, 60, -400); r.place(r.slot(0, 4), 300, 60, -500); r.place(r.slot(0, 3), 0, 60, -100);
        r.place(r.slot(1, 3), 0, 60, 700); r.place(r.slot(1, 0), 0, 60, 500);
        r.place(carrier, 0, 80, 100);
        r.give(1, carrier.id, [0, 80, 100]);                         // a Red attacker has the Blue flag over the middle …
        r.sim.downBot(carrier.id, null, { crash: true });            // … and goes down: the flag is released there
        const f = r.flags.flags[1], falling = f.state === 'falling' && f.p[0] === 0 && f.p[2] === 100;
        r.thinkAll(20);
        const chasing = team => [...r.sim.bots.values()].filter(b => b.team === team && r.objective.groupOf(b.id) === 'chase');
        const red = chasing(0), blue = chasing(1), over = b => Math.hypot(b.ace.patrol.center.x - f.p[0], b.ace.patrol.center.y - f.p[1], b.ace.patrol.center.z - f.p[2]);
        const two = red.length === 2 && blue.length === 2 && red.includes(r.slot(0, 2)) && red.includes(r.slot(0, 0)) // the two nearest that are not defenders
            && blue.includes(r.slot(1, 3)) && blue.includes(r.slot(1, 0))                                               // the flag's own defender first, though it is farther, then the nearest
            && [...red, ...blue].every(b => over(b) <= 60 && b.ace.patrol.radius === 40 && b.ace.ai.rally === null && b.ace.ai.waypoint.distanceTo(b.ace.patrol.center) < 1e-9);
        const rest = [...r.sim.bots.values()].filter(b => b.alive && !red.includes(b) && !blue.includes(b)).every(b => r.objective.groupOf(b.id) === null && over(b) > 60);
        // Close to it the leg is a point beyond the flag on the bot's own line, so the brain does not swap it for a patrol point 200 short
        const near = r.slot(0, 2);
        r.place(near, 100, 80, 100);
        r.objective.think(near, 40);
        const beyond = near.ace.ai.waypoint.x < -200 && Math.abs(near.ace.ai.waypoint.z - 100) < 1e-9 && near.ace.ai.waypoint.distanceTo(pos(near)) > 200 && over(near) <= 60;
        r.flags.reset();                                             // the flag is home: the chase is over
        r.thinkAll(60);
        const ended = [...r.sim.bots.values()].every(b => r.objective.groupOf(b.id) === null);
        check('ctfChaseFallingFlag', falling && two && rest && beyond && ended, { falling, two, rest, beyond, ended, red: red.map(b => r.objective.roleOf(b.id)), blue: blue.map(b => r.objective.roleOf(b.id)) });
    }

    {   // ctfScoreShift (D-15): two captures apart, the trailing team sends one defender to attack and the leader keeps one
        // attacker home — from the next reading on, once the bots have held their roles 15 s — and back when the gap closes.
        // Nothing else moves with the score
        const r = ctfRoom(91), both = () => `${r.table(0).join()} | ${r.table(1).join()}`, level = `${D07} | ${D07}`;
        r.thinkAll(0);
        const steps = [both()];
        r.objective.setScore([1, 0]); r.thinkAll(DWELL_FRAMES); steps.push(both());            // one apart: nothing
        r.objective.setScore([2, 0]); r.thinkAll(DWELL_FRAMES + 1); steps.push(both());        // two apart: not before the next reading
        r.thinkAll(DWELL_FRAMES + INFER_EVERY); steps.push(both());                            // Red leads: Red defends with one more, Blue attacks with one more
        r.objective.setScore([2, 1]); r.thinkAll(DWELL_FRAMES + 2 * INFER_EVERY); steps.push(both()); // the gap closed, but the two have not held their new roles 15 s
        r.thinkAll(2 * DWELL_FRAMES + INFER_EVERY); steps.push(both());                        // … now they go back
        const shifted = 'hunt,attack,defend,defend,hunt | hunt,attack,attack,attack,hunt';
        check('ctfScoreShift', steps.join(' / ') === [level, level, level, shifted, shifted, level].join(' / '), { steps });
    }

    {   // ctfStalemateRunsHome (D-16; the half of plan 03's truth that waited for the roles): under the stalemate's artillery a
        // bot carrier flies the straight line home — alone, fighting nobody, and still through its own flag when the shells
        // have it below half its HP (the brain would turn a hurt bot to a medkit; a rally comes first) — while the other
        // team's hunters and defenders are given one target list: the carrier and whoever flies with it
        const r = ctfRoom(101), red = r.slot(0, 1), blue = r.slot(1, 1), own = ownSite(0);
        r.thinkAll(0);
        for (const b of r.sim.bots.values()) if (b !== red && b !== blue) r.sim.removeBot(b.id); // the two carriers alone: nobody shoots, the shells do the damage
        r.place(red, 150, 60, 250, 0, 1);                            // Red's attacker over the enemy half, heading away from home …
        r.place(blue, -150, 60, -250, 0, -1);
        r.give(1, red.id, pos(red).toArray()); r.give(0, blue.id, pos(blue).toArray()); // … each with the other's flag: a stalemate
        r.run(1);                                                    // the engine sees it
        r.flags._debugNow(STALEMATE_MS - 9000);                      // the first burst comes 9 s from now, then one every 3 s
        let nearest = Infinity, hpThere = null, alone = true, straight = true, last = flat(pos(red), own), turned = false;
        r.run(1500, () => {
            if (!red.alive) return;
            const d = flat(pos(red), own);
            if (d < nearest) { nearest = d; hpThere = red.ace.hp / red.ace.maxHp; }
            alone &&= r.objective.targets(red, [blue.target]).length === 0 && red.ace.ai.targetId == null;
            if (d < last) turned = true; else if (turned && nearest > A.pickup.r && d > last + 1e-9) straight = false; // once it has turned for home it only closes in, until it is there
            last = d;
        });
        const shells = r.flagEvents.filter(e => e.type === 'flak' && e.key === red.id).length;
        const ranHome = nearest <= A.pickup.r && hpThere < 0.5 && hpThere > 0 && alone && straight && shells >= 4 && r.flagEvents.every(e => e.type !== 'capture');
        // The other half, in a whole room: both flags carried by bots
        const w = ctfRoom(102), carrier = w.slot(0, 1), wing = w.slot(0, 2), taker = w.slot(1, 1), def = w.slot(1, 3), hunter = w.slot(1, 0), spare = w.slot(1, 2);
        w.thinkAll(0);
        w.place(carrier, 0, 60, -300); w.place(wing, 100, 60, -300); w.place(taker, 0, 60, 300); w.place(def, 0, 60, 700); w.place(hunter, 0, 60, 0);
        w.place(spare, 500, 60, 900);                                // Blue's other attacker: 1300 from the carrier, too far to care
        w.give(1, carrier.id, pos(carrier).toArray()); w.give(0, taker.id, pos(taker).toArray());
        const everyone = [carrier.target, wing.target, w.slot(0, 0).target, w.slot(0, 3).target], ids = l => l.map(t => t.id).sort().join();
        const calm = ids(w.objective.targets(def, everyone)) === '' && ids(w.objective.targets(hunter, everyone)) === ids([carrier.target, wing.target]); // no stalemate told yet: the leash holds
        w.objective.setStalemate(true);
        w.thinkAll(20);
        const group = ids([carrier.target, wing.target]);
        const thrown = ids(w.objective.targets(def, everyone)) === group && ids(w.objective.targets(hunter, everyone)) === group && ids(w.objective.targets(spare, everyone)) === ids(everyone)
            && flat(def.ace.ai.waypoint, pos(carrier)) < 1e-9 && flat(hunter.ace.ai.waypoint, pos(carrier)) < 1e-9 && w.objective.targets(taker, everyone).length === 0;
        w.objective.setStalemate(false);
        const calmAgain = ids(w.objective.targets(def, everyone)) === '';
        check('ctfStalemateRunsHome', ranHome && calm && thrown && calmAgain, { ranHome, nearest: Math.round(nearest), hpThere: hpThere === null ? null : +hpThere.toFixed(2), alone, straight, shells, calm, thrown, calmAgain });
    }

    {   // ctfLoneHumanFullMatch (the roadmap's "one human with bots on both teams gets a full match"; R9 / OQ 14): a whole
        // 600 s match — the real length — with one scripted human defender on Red (it circles its own flag, takes the bots'
        // hits and respawns) and bots everywhere else, on a seed validated when this check was written:
        //   node tests/ctf-balance.mjs --seeds 1..24 --seconds 600 --humans 1   → seed 1 is the lowest with a capture in time
        //   (its first capture comes at 61.5 s; all 24 seeds had one, 3.2 captures a match)
        // Properties first, then the capture: no living bot is ever past the wall and none dies at it; both teams have a
        // defender, an attacker and a hunter (Red's defender is the human, read as one); the attackers fly their lanes — at
        // least three in four attacker lives get to their lane's node before they go down or score, and every one that did not
        // was shot down or rammed on the way; and somebody captures
        const SEED = 1, STEPS = 36000, seen = {};
        const m = playMatch({ seed: SEED, seconds: STEPS / 60, humans: 1, onStep: (i, { sim, objective }) => {
            if (i === 599) seen.roles = [0, 1].map(team => [...sim.bots.values()].filter(b => b.team === team).map(b => objective.roleOf(b.id)));
            if (i === 1199) seen.human = objective.humanRole(1);
        } });
        const covered = seen.roles && ROLES.every(role => seen.roles[1].includes(role)) && ['attack', 'hunt'].every(role => seen.roles[0].includes(role)) && seen.roles[0].length === 4 && seen.roles[1].length === 5;
        const inside = m.outside === 0 && m.deaths.wall === 0 && m.frames > 9 * STEPS * 0.8;
        const lanes = m.lives.n >= 20 && m.lives.flown / m.lives.n >= 0.75 && m.lives.short.every(l => l.cause === 'fire' || l.cause === 'collision' || l.cause === 'crash');
        const captures = m.captures[0] + m.captures[1];
        check('ctfLoneHumanFullMatch', covered && seen.human === 'defend' && m.humanRole === 'defend' && inside && lanes && captures >= 1 && m.firstCapture !== null && m.firstCapture < STEPS / 60,
            { seed: SEED, captures: m.captures, firstCapture: m.firstCapture, roles: seen.roles, human: seen.human, outside: m.outside, wall: m.deaths.wall, lanes: `${m.lives.flown}/${m.lives.n}`, pickups: m.pickups, soloDowns: m.soloDowns });
    }

    {   // ctfCaptureRate (R9 / OQ 14): the gate one seed cannot give — twelve bots-only matches of 300 s, five a side on their
        // slot roles: at least RATE_MIN captures a match on average, and a capture in at least half of them. (The research
        // prototype measured 0.83–0.88 and 10 of 16; a hooks-only layer scores about 0.) Each constant is one number
        const SEEDS = 12, SECONDS = 300, RATE_MIN = 0.5, WITH_MIN = 6, t0 = performance.now();
        const rows = Array.from({ length: SEEDS }, (_, i) => playMatch({ seed: i + 1, seconds: SECONDS })), total = summarise(rows), ms = performance.now() - t0;
        console.log(`     ctfCaptureRate per seed (captures red:blue @ first s): ${rows.map(r => `${r.seed}=${r.captures.join(':')}${r.firstCapture === null ? '' : `@${Math.round(r.firstCapture)}`}`).join('  ')}`);
        check('ctfCaptureRate', total.perMatch >= RATE_MIN && total.withCapture >= WITH_MIN && total.outside === 0 && total.wallDeaths === 0 && ms < 20000,
        { perMatch: total.perMatch, withCapture: `${total.withCapture}/${SEEDS}`, medianFirst: total.medianFirst, pickups: total.pickups, wallDeaths: total.wallDeaths, ms: Math.round(ms) });
    }

    {   // bedroomCaptureRate (Phase 8, D-10, D-03): the same gate for the bedroom — sixteen bots-only matches of 300 s in the
        // authored room, with its routes, passages, fan gate and landing spots: captures a match, matches with a capture,
        // nobody at the wall or outside it, and the furniture's toll by itself (solidPerBotMinute: deaths on hard solids,
        // the shell and bedding per minute of bot flight, without the fan's accepted losses — D-10's measure).
        // Measured on the tree this was committed with (plan 08-04, 2026-10-11), node tests/ctf-balance.mjs --map bedroom:
        //   seeds 1..16    1.38 captures / match, 14 / 16 with a capture, 0.042 furniture and 0.012 fan deaths a bot-minute,
        //                  wall 0, outside 0, teams 9 : 13
        //   seeds 1..128   1.16 captures / match, 100 / 128, 0.043 and 0.012, teams 66 : 83 (fair by fairSplit)
        //   plan 08-03's spike, before the landing spots, seeds 1..16: 1.0, 10 / 16, 0.026 — its floor: 0.5, 8, 0.5
        // The thresholds come from the 16-seed run by one rule, never looser than the spike's floor and never tighter than
        // the measurement:
        //   RATE_MIN_B   the larger of 0.5 and the measured rate less 0.3 (the harness's 16-match noise), rounded down to
        //                one decimal: 1.38 − 0.3 = 1.08 → 1.0
        //   WITH_MIN_B   the larger of 8 and the measured count less 2 (the islands gate's margin): 14 − 2 = 12
        //   SOLID_MAX_B  the measured toll × 1.25, rounded up to two decimals, kept within 0.05 … 0.5: 0.0525 → 0.06
        // A change that moves these numbers is judged against that rule: measure again, apply it again — never edit one
        // constant by hand. The team split is printed and is NOT gated here: sixteen matches hold 8 to 25 captures, on which
        // a balance line fails an even map about one time in three. Fairness (D-03) is decided over seeds 1..128 by
        // tests/ctf-balance.mjs's fairSplit (plan 08-04's and 08-07's verify)
        const SEEDS_B = 16, SECONDS_B = 300, RATE_MIN_B = 1.0, WITH_MIN_B = 12, SOLID_MAX_B = 0.06, t0 = performance.now();
        const rows = Array.from({ length: SEEDS_B }, (_, i) => playMatch({ seed: i + 1, seconds: SECONDS_B, map: 'bedroom' })), total = summarise(rows), ms = performance.now() - t0;
        console.log(`     bedroomCaptureRate per seed (captures red:blue @ first s): ${rows.map(r => `${r.seed}=${r.captures.join(':')}${r.firstCapture === null ? '' : `@${Math.round(r.firstCapture)}`}`).join('  ')}`);
        check('bedroomCaptureRate', total.perMatch >= RATE_MIN_B && total.withCapture >= WITH_MIN_B && total.outside === 0 && total.wallDeaths === 0 && total.solidPerBotMinute <= SOLID_MAX_B && ms < 180000,
        { perMatch: total.perMatch, withCapture: `${total.withCapture}/${SEEDS_B}`, medianFirst: total.medianFirst, pickups: total.pickups, wallDeaths: total.wallDeaths, outside: total.outside,
            solidPerBotMinute: total.solidPerBotMinute, fanPerBotMinute: total.fanPerBotMinute, softHits: total.softHits, teamCaptures: total.teamCaptures, fair: total.fair, ms: Math.round(ms) });
    }
}

// --- Phase 4 Plan 05: the co-op wave run — the shared curve, the grade, the run as a state machine ---------------------

{   // waveCurveTable (COOP-03, D-22, D-33): the budget is 2 per human + 1 easy-units at wave 1, grows with the wave, is 20 %
    // lighter on the wave before the last and steeper — from the same base — at a higher difficulty; and the wings the
    // research computed from these formulas (R9) are pinned, so a retune of COOP is a deliberate change of this table
    const B = (w, h, df = 0, waves = 6) => waveBudget(w, h, { difficulty: df, waves });
    const wing = (w, h) => { const c = composeWave(B(w, h), w, 6); return `${c.total}(${c.hard}/${c.medium}/${c.easy})`; };
    const totals = h => [1, 2, 3, 4, 5].map(w => composeWave(B(w, h), w, 6).total).join();
    const base = Math.abs(B(1, 1) - 3) < 1e-9 && Math.abs(B(1, 10) - 21) < 1e-9 && Math.abs(B(1, 3) - 7) < 1e-9;
    const rising = B(2, 1) > B(1, 1) && B(3, 1) > B(2, 1) && B(4, 1) > B(3, 1) && B(6, 1) > B(4, 1);
    const sawtooth = B(5, 1) < B(4, 1) && Math.abs(B(5, 1) - COOP.preBossFactor * 3 * Math.pow(1 + COOP.growth[0] * 4, COOP.countExponent)) < 1e-9 && COOP.preBossFactor === 0.8;
    const tiers = [1, 2].every(df => B(1, 1, df) === B(1, 1, 0) && [2, 3, 4, 5, 6].every(w => B(w, 1, df) > B(w, 1, df - 1))) && COOP.growth.join() === '0.3,0.38,0.46' && COOP.countExponent === 1.15;
    const nobody = [1, 2, 3, 4, 5, 6].every(w => B(w, 0) === B(w, 1)) && B(1, -3) === B(1, 1) && B(1, NaN) === B(1, 1); // nobody present: the one-pilot budget
    const pinned = [1, 2, 3, 4, 5].map(w => wing(w, 1)).join(' ') === '3(0/0/3) 3(0/1/2) 5(0/1/4) 4(1/2/1) 3(1/2/0)' && totals(3) === '6,8,9,9,9' && totals(5) === '10,12,15,15,13';
    const ten = composeWave(B(1, 10), 1, 6); // 21 easy-units buy 19 pilots (three of them medium): 12 fly, 7 wait
    const cap = COOP.maxEnemies === 12 && ten.total === 19 && ten.total - COOP.maxEnemies === 7;
    check('waveCurveTable', base && rising && sawtooth && tiers && nobody && pinned && cap,
        { base, rising, sawtooth, tiers, nobody, h1: [1, 2, 3, 4, 5, 6].map(w => wing(w, 1)), h3: totals(3), h5: totals(5), ten });
}

{   // composeWaveWhole (COOP-03 precision): every count is a whole number and no wave is empty — for every run length, wave,
    // difficulty and wing size; wave 1 of one human is three weak pilots and no ace; later waves buy more aces
    let whole = true, some = true, sums = true;
    for (const waves of [5, 6, 7, 8]) for (let w = 1; w <= waves; w++) for (const df of [0, 1, 2]) for (let h = 0; h <= 10; h++) {
        const c = composeWave(waveBudget(w, h, { difficulty: df, waves }), w, waves);
        if (![c.hard, c.medium, c.easy, c.total].every(n => Number.isInteger(n) && n >= 0)) whole = false;
        if (c.total < 1) some = false;
        if (c.total !== c.hard + c.medium + c.easy) sums = false;
    }
    const first = composeWave(3, 1, 6), empty = composeWave(0, 3, 6), junk = composeWave(NaN, 2, 6);
    const hardAt = w => composeWave(waveBudget(w, 4, { waves: 8 }), w, 8).hard;
    const grows = hardAt(1) === 0 && hardAt(4) > hardAt(1) && hardAt(8) > hardAt(4);
    check('composeWaveWhole', whole && some && sums && first.easy === 3 && first.hard === 0 && first.medium === 0 && empty.total === 1 && junk.total === 1 && grows
        && objectiveWaves(5).join() === '3' && objectiveWaves(8).join() === '3,6' && objectiveWaves(6).join() === '3'
        && describeWave({ hard: 0, medium: 0, easy: 3 }) === 'a wing of rookies' && describeWave({ hard: 1, medium: 2, easy: 0 }) === 'a wing of fighters' && describeWave({ hard: 3, medium: 1, easy: 1 }) === 'a wing of aces'
        && [0, 1, 2, 3, 4, 5].map(spawnSector).join() === 'north,east,south,west,north,east' && SECTORS.north.join() === '0,1' && SECTORS.east.join() === '1,0',
    { whole, some, sums, first, empty, junk, hard: [1, 4, 8].map(hardAt) });
}

{   // gradeRunTable (COOP-03, D-27): S only without a lost life; a share exactly on a line takes the higher grade; a retry
    // caps S and A at B; cleared counts the normal waves only and the share never passes 1; nothing cleared is D whatever
    // the lives, with points that may be negative; an empty input is D with 0 points, never NaN
    const g = o => gradeRun({ waves: 6, bossCleared: false, livesUsed: 0, elapsedMs: 9e9, ...o });
    const perfect = g({ cleared: 5, bossCleared: true, elapsedMs: 300000 }), oneLife = g({ cleared: 5, bossCleared: true, elapsedMs: 300000, livesUsed: 1 });
    const lines = [g({ cleared: 4, bossCleared: true }), g({ cleared: 4, bossCleared: true, livesUsed: 4 }), g({ cleared: 4, bossCleared: true, livesUsed: 8 })]; // 600, 440, 280 of 800
    const under = [g({ cleared: 5, bossCleared: true, livesUsed: 3 }), g({ cleared: 4, bossCleared: true, livesUsed: 5 }), g({ cleared: 4, bossCleared: true, livesUsed: 9 })]; // 580, 400, 240
    const retried = [gradeRun({ waves: 6, cleared: 5, bossCleared: true, livesUsed: 0, elapsedMs: 300000, retried: true }), g({ cleared: 4, bossCleared: true, retried: true }), g({ cleared: 4, bossCleared: true, livesUsed: 4, retried: true }), g({ cleared: 4, bossCleared: true, livesUsed: 8, retried: true })];
    const lost = g({ cleared: 2 }), top = g({ cleared: 5, bossCleared: true, elapsedMs: 0 }), over = g({ cleared: 9, bossCleared: true, elapsedMs: -5000 });
    const nothing = [0, 3, 50].map(livesUsed => g({ cleared: 0, livesUsed })), empty = gradeRun({}), none = gradeRun();
    const sFails = g({ cleared: 5, bossCleared: true, elapsedMs: 0, livesUsed: 1 }); // 760 of 800 is 0.95, but a life was lost
    const all = [perfect, oneLife, ...lines, ...under, ...retried, lost, top, over, ...nothing, empty, none, sFails];
    check('gradeRunTable', perfect.grade === 'S' && perfect.points === 744 && oneLife.grade === 'A' && oneLife.points === 704
        && lines.map(x => `${x.grade}${x.points}`).join() === 'A600,B440,C280' && under.map(x => x.grade).join() === 'B,C,D'
        && retried.map(x => x.grade).join() === 'B,B,B,C' && lost.grade === 'D' && lost.points === 200
        && top.grade === 'S' && top.points === 800 && over.grade === 'S' && over.points === 800 && sFails.grade === 'A' && sFails.points === 760
        && nothing.map(x => `${x.grade}${x.points}`).join() === 'D0,D-120,D-2000' && empty.grade === 'D' && empty.points === 0 && none.grade === 'D' && none.points === 0
        && all.every(x => Number.isInteger(x.points) && 'SABCD'.includes(x.grade)),
    { perfect, oneLife, lines, under, retried, lost, top, over, nothing, empty, sFails });
}

{   // waveRunHeadless (COOP-01): one human and four allied bots against a five-wave run on the real sim. The run is stepped
    // with the match clock's deltas and the sim beside it, as the server's tick does; every enemy is shot down as it appears.
    // Wave 1 is three enemies for one human, a wave is cleared when its last enemy is down, the breather lasts exactly
    // 20000 ms of the fed clock — not a millisecond less, and no wall-clock time moves it. The fifth wave is the boss's
    // (COOP-04): its only enemies are the escort, two average pilots for one human; with those down nothing is cleared and
    // nothing ends, however long it is stepped — the run is won when the server says the boss is defeated (onBossDefeated;
    // once, and never outside the boss wave): four normal waves counted, the boss as bossCleared
    const rng = mulberry32(31), world = hillyWorld(), events = [];
    let run = null;
    const sim = createRoomSim({ world, rng, maxChasers: 3, levelCap: 3, onEvent: ev => { if (ev.type === 'botDown' && run?.isEnemy(ev.name)) run.onEnemyDown(ev.bot); } });
    const director = createBotDirector(sim, rng, { fill: [0] });
    sim.setHumans([{ id: 1, team: 0, name: 'Wing' }]);
    sim.updateHuman(1, { p: [0, 150, -1100], q: [0, 0, 0, 1], s: 0.5, t: sim.clock });
    director.sync([1, 0], 0, ['Wing']);
    const allies = [...sim.bots.values()].map(b => b.team).join();
    run = createWaveRun({ rules: { waves: 5, difficulty: 0, loneWolf: false }, humans: 1, rng, sim, world });
    const foes = () => [...sim.bots.values()].filter(b => b.team === 1);
    const first = run.snapshot(), spawn = foes().map(b => ({ name: b.name, tier: b.tierName, p: b.ace.group.position.toArray(), spec: b.spec, ai: b.ace.ai, quiet: b.ace.quiet, farms: b.ace.farms }));
    const dirOk = (() => { const [sx, sz] = SECTORS[first.from]; return spawn.every(e => { const dx = e.p[0] - 0, dz = e.p[2] + 1100, d = Math.hypot(dx, dz); return Math.abs(e.p[0]) <= EDGE && Math.abs(e.p[2]) <= EDGE && (d < 1e-6 || Math.acos(Math.min(1, (dx * sx + dz * sz) / d)) <= ARC + 0.9); }); })();
    const kinds = spawn.every(e => e.spec.rally === false && e.ai.rally === null && e.ai.waypoint === null && e.quiet === false && e.farms === false && e.p[1] >= world.heightAt(e.p[0], e.p[2]) + RIVAL.groundMargin - 0.01);
    const apart = spawn.every((a, i) => spawn.every((b, j) => i === j || Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) >= SPAWN_CLEARANCE));
    const still = Array.from({ length: 100 }, () => run.step(0, {}).length).every(n => n === 0) && run.snapshot().w === 1; // no time, no change: a wave with enemies up stays as it is
    const DT = 50, log = [], breathers = [], names = new Set(spawn.map(e => e.name)), sizes = [first.alive + first.queued];
    let t = 0, breatherAt = null, early = false, guard = 0;
    const tick = dt => { t += dt; const evs = run.step(dt, {}); for (const ev of evs) { log.push(ev.type === 'wave' ? `wave${ev.w}` : ev.type); events.push(ev); } for (let i = 0; i < 3; i++) sim.step(1); return evs; };
    const noBossYet = run.onBossDefeated();                                              // wave 1 is no boss wave: nothing
    while (run.kind !== 'boss' && guard++ < 20000) {
        for (const b of foes()) { names.add(b.name); if (b.alive) sim.downBot(b.id, null); } // every enemy in the air goes down
        for (const ev of tick(DT)) {
            if (ev.type === 'breather') { breatherAt = t; const frozen = Array.from({ length: 100 }, () => run.step(0, {}).length).every(n => n === 0); if (!frozen) early = true; }
            if (ev.type === 'wave') { breathers.push(t - breatherAt); sizes.push(ev.alive + ev.queued); }
        }
        if (run.state === 'breather' && breatherAt !== null && t - breatherAt === COOP.breatherMs - DT) { // one short step before the end: 19 999 is not 20 000
            if (run.step(DT - 1, {}).length) early = true;
            t += DT - 1;
            const evs = run.step(1, {}); t += 1;
            for (const ev of evs) { log.push(ev.type === 'wave' ? `wave${ev.w}` : ev.type); if (ev.type === 'wave') { breathers.push(t - breatherAt); sizes.push(ev.alive + ev.queued); } }
        }
    }
    // The boss wave: its escort, shot down — and three simulated seconds later it still flies
    const boss = run.snapshot(), escortTiers = foes().map(b => b.tierName).join(), lone5 = { kind: run.kind, bossKind: run.bossKind, hpMul: run.hpMul };
    for (const b of foes()) { names.add(b.name); sim.downBot(b.id, null); }
    for (let i = 0; i < 60; i++) tick(DT);
    const open = { state: run.state, w: run.w, alive: run.snapshot().alive, queued: run.snapshot().queued, left: foes().length, cleared: run.result().cleared, bossCleared: run.result().bossCleared };
    const done = run.onBossDefeated(), again = run.onBossDefeated();
    const res = run.result(), expected = [...[1, 2, 3, 4].map(w => composeWave(waveBudget(w, 1, { difficulty: 0, waves: 5 }), w, 5).total), 2];
    const order = log.filter(e => e !== 'release').join() === 'cleared,breather,wave2,cleared,breather,wave3,cleared,breather,wave4,cleared,breather,wave5';
    const bossOk = noBossYet === null && boss.w === 5 && boss.kind === 'boss' && BOSS_KINDS.includes(boss.boss) && boss.hpMul === 1 && boss.escort === 2 && JSON.stringify(boss.tiers) === '{"hard":0,"medium":2,"easy":0}'
        && boss.objective === undefined && escortTiers === 'medium,medium' && lone5.kind === 'boss' && lone5.bossKind === boss.boss && lone5.hpMul === 1 && first.boss === undefined && first.escort === undefined
        && open.state === 'wave' && open.w === 5 && open.alive === 0 && open.queued === 0 && open.left === 0 && open.cleared === 4 && open.bossCleared === false
        && done?.w === 5 && done.removed.length === 0 && again === null;
    const left = foes().length, enemyNames = [...names].every(n => run.isEnemy(n)) && !run.isEnemy('Wing') && [...sim.bots.values()].filter(b => b.team === 0).every(b => !run.isEnemy(b.name)) && run.enemyNames().length === names.size;
    check('waveRunHeadless', allies === '0,0,0,0' && first.w === 1 && first.of === 5 && first.state === 'wave' && first.kind === 'wing' && first.alive === 3 && first.queued === 0
        && JSON.stringify(first.tiers) === '{"hard":0,"medium":0,"easy":3}' && spawn.length === 3 && spawn.every(e => e.tier === 'easy') && dirOk && kinds && apart && still
        && order && bossOk && breathers.length === 4 && breathers.every(ms => ms === COOP.breatherMs) && !early && sizes.join() === expected.join() && left === 0 && enemyNames && names.size === expected.reduce((a, b) => a + b, 0)
        && run.state === 'won' && run.w === 5 && res.kind === 'run' && res.won === true && res.waves === 5 && res.cleared === 4 && res.bossCleared === true && res.livesUsed === 0 && res.retried === false
        && res.loneWolf === false && res.difficulty === 0 && res.ms === t && 'SABCD'.includes(res.grade) && Number.isInteger(res.points) && run.step(1000, {}).length === 0 && run.result().ms === t,
    { allies, first, spawn: spawn.map(e => e.p.map(Math.round)), dirOk, kinds, apart, still, log: log.join(), breathers, early, sizes, expected, left, enemyNames, res, t, boss, escortTiers, lone5, open, done, again, noBossYet });
}

{   // waveRunQueue (COOP-03 boundary, T-04-17): ten humans' first wave is 21 easy-units — 19 pilots; twelve fly and seven wait,
    // and each enemy that falls lets one more in until nobody waits. The wing is never larger than COOP.maxEnemies in the air,
    // the run rescales the next wave to the humans present when it starts, and a run of a clamped length is 5..8 waves
    const rng = mulberry32(37), world = hillyWorld();
    let run = null, most = 0;
    const sim = createRoomSim({ world, rng, onEvent: ev => { if (ev.type === 'botDown' && run?.isEnemy(ev.name)) run.onEnemyDown(ev.bot); } });
    sim.setHumans([{ id: 1, team: 0, name: 'One' }]);
    sim.updateHuman(1, { p: [0, 150, 0], q: [0, 0, 0, 1], s: 0.5, t: sim.clock }); // mid-map: no side's arc reaches the map's edge
    run = createWaveRun({ rules: { waves: 6, difficulty: 0, loneWolf: true }, humans: 10, rng, sim, world, centroid: { x: 0, z: 0 } });
    const foes = () => [...sim.bots.values()].filter(b => b.team === 1 && b.alive);
    const s0 = run.snapshot(), releases = [];
    const near = foes().map(b => Math.hypot(b.ace.group.position.x, b.ace.group.position.z)), apart = foes().every((a, i) => foes().every((b, j) => i === j || a.ace.group.position.distanceTo(b.ace.group.position) >= SPAWN_CLEARANCE));
    for (let k = 0; k < 40 && run.state === 'wave'; k++) {
        sim.downBot(foes()[0].id, null);
        const down = sim.bots.size;                                           // its record is still there: the run takes it out at its next step
        const evs = run.step(50, { humans: 2 });
        most = Math.max(most, foes().length);
        releases.push(...evs.filter(e => e.type === 'release').map(e => `${e.alive}+${e.queued}`));
        if (k === 0 && !(down === 12 && sim.bots.size === 12)) most = Infinity;
    }
    const breather = run.snapshot();
    run._debugNow(COOP.breatherMs);
    const next = run.step(0, {}).find(e => e.type === 'wave'), two = composeWave(waveBudget(2, 2, { difficulty: 0, waves: 6 }), 2, 6);
    const lengths = [3, 5, 8, 12, undefined, 'x'].map(waves => createWaveRun({ rules: { waves }, humans: 1, rng: mulberry32(1), sim: createRoomSim({ world, rng: mulberry32(1) }), world }).snapshot().of).join();
    check('waveRunQueue', s0.alive === 12 && s0.queued === 7 && JSON.stringify(s0.tiers) === '{"hard":0,"medium":3,"easy":16}' && near.every(d => d >= COOP.spawnDist - 1 && d <= COOP.spawnDist + 300) && apart
        && most === 12 && releases.join() === '12+6,12+5,12+4,12+3,12+2,12+1,12+0' && breather.state === 'breather' && breather.left === COOP.breatherMs && breather.alive === 0
        && next?.w === 2 && next.alive + next.queued === two.total && run.result().loneWolf === true && lengths === '5,5,8,8,6,6',
    { s0, near: near.map(Math.round), apart, most, releases, breather, next, two, lengths });
}

// --- Phase 4 Plan 06: the run's pressure — the shared pool, the breather's READY skip, the fallen returning, the lost run ---

/**
 * A wave run on a real sim for the pool checks: humans `keys` on team 0 at their start (posed, never moving), no allied bots.
 * → { run, sim, world, sweep() (every enemy in the air goes down), ctx(o) (a tick's context with everyone alive, `o` over it),
 *     clear(o) (sweep and step until the wave is cleared → that step's events), skip() (the breather's clock runs out → the 'wave' event) }
 */
function poolRun({ keys = ['p1', 'p2'], rules = {}, seed = 41, world = hillyWorld() } = {}) {
    const rng = mulberry32(seed);
    let run = null;
    const sim = createRoomSim({ world, rng, onEvent: ev => { if (ev.type === 'botDown' && run?.isEnemy(ev.name)) run.onEnemyDown(ev.bot, sim.bots.get(ev.bot)?.ace.group.position.toArray()); } });
    sim.setHumans(keys.map((k, i) => ({ id: i + 1, team: 0, name: `H${i + 1}` })));
    keys.forEach((k, i) => sim.updateHuman(i + 1, { p: [i * 60, 150, -1100], q: [0, 0, 0, 1], s: 0.5, t: sim.clock }));
    run = createWaveRun({ rules: { waves: 6, difficulty: 0, loneWolf: false, ...rules }, humans: keys.length, keys, rng, sim, world });
    const sweep = () => { for (const b of sim.bots.values()) if (b.team === 1 && b.alive) sim.downBot(b.id, null); };
    const ctx = (o = {}) => ({ humans: keys.length, keys, humansAlive: keys.length, humansPending: 0, livingKeys: keys, waiting: [], ...o });
    const clear = (o = {}) => { for (let i = 0; i < 40; i++) { sweep(); const evs = run.step(50, ctx(o)); if (evs.some(e => e.type === 'cleared' || e.type === 'lost')) return evs; } return []; };
    const skip = (o = {}) => { run._debugNow(COOP.breatherMs); return run.step(0, ctx(o)).find(e => e.type === 'wave') ?? null; };
    return { run, sim, world, sweep, ctx, clear, skip };
}

{   // waveRunPool (COOP-02, D-20, D-21): two humans share six lives. A human down in a wave takes one and comes back; at an
    // empty pool the next one stays down. A wave cleared without a human loss adds a life, one with a loss does not; a death
    // in the breather takes nothing (T-04-22); and a key that is no present human changes nothing (the empty edge)
    const a = poolRun(), s0 = a.run.snapshot();
    const downs = [1, 2, 3, 4, 5, 6].map(i => a.run.onHumanDown(i % 2 ? 'p1' : 'p2')), afterSix = a.run.snapshot();
    const seventh = a.run.onHumanDown('p1'), afterSeven = a.run.snapshot(), again = a.run.onHumanDown('p1'); // already down for good: no second verdict
    const first = poolRun().run; const one = first.onHumanDown('p1'), s1 = first.snapshot();
    const b = poolRun();
    const unknown = [b.run.onHumanDown('p999'), b.run.onHumanDown(undefined), b.run.onHumanDown(7), b.run.onHumanDown('')], sUnknown = b.run.snapshot();
    const cleanWave = b.clear(), sClean = b.run.snapshot();                     // wave 1 without a loss: 6 + 1
    const inBreather = b.run.onHumanDown('p2'), sBreather = b.run.snapshot();   // a death between two waves: no life, and it respawns
    const w2 = b.skip();
    const lossy = b.run.onHumanDown('p1'), sLossy = b.run.snapshot();
    b.clear();
    const sAfter = b.run.snapshot();                                            // wave 2 with a loss: no bonus
    b.skip(); b.clear();
    const sThird = b.run.snapshot();                                            // wave 3 clean again: + 1 (the count of downs starts over with every wave)
    const res = a.run.result(), resB = b.run.result();
    check('waveRunPool', s0.pool === 6 && s0.livesUsed === 0 && Array.isArray(s0.ready) && s0.ready.length === 0 && s0.spectating.length === 0
        && downs.every(d => d.respawn === true) && afterSix.pool === 0 && afterSix.livesUsed === 6 && afterSix.spectating.length === 0
        && seventh.respawn === false && afterSeven.pool === 0 && afterSeven.livesUsed === 6 && afterSeven.spectating.join() === 'p1' && again.respawn === false && a.run.snapshot().spectating.join() === 'p1'
        && one.respawn === true && s1.pool === 5 && s1.livesUsed === 1
        && unknown.every(d => d.respawn === true) && sUnknown.pool === 6 && sUnknown.livesUsed === 0 && sUnknown.spectating.length === 0
        && cleanWave.some(e => e.type === 'cleared') && sClean.state === 'breather' && sClean.pool === 7
        && inBreather.respawn === true && sBreather.pool === 7 && sBreather.livesUsed === 0 && sBreather.spectating.length === 0
        && w2?.w === 2 && lossy.respawn === true && sLossy.pool === 6 && sLossy.livesUsed === 1 && sAfter.state === 'breather' && sAfter.pool === 6 && sThird.pool === 7
        && res.livesUsed === 6 && resB.livesUsed === 1 && COOP.poolPerHuman === 3,
    { s0, downs, afterSix, seventh, afterSeven, one, s1, unknown, sUnknown, sClean, inBreather, sBreather, sLossy, sAfter, sThird, lives: [res.livesUsed, resB.livesUsed] });
}

{   // waveRunLoneWolfPool (D-20): a lone-wolf room has no allied bots and one more life per human — 3 + 1 each
    const pool = (keys, loneWolf) => poolRun({ keys, rules: { loneWolf } }).run.snapshot().pool;
    const two = pool(['p1', 'p2'], true), solo = pool(['p1'], true), plain = [pool(['p1'], false), pool(['p1', 'p2', 'p3', 'p4', 'p5'], false)];
    check('waveRunLoneWolfPool', two === 8 && solo === 4 && plain.join() === '3,15' && COOP.loneWolfPoolBonus === 1, { two, solo, plain });
}

{   // waveRunReadySkips (D-24, T-04-20): the breather ends at once when every living human is ready — one short of everyone
    // is not enough, a second READY of the same pilot changes nothing, a pilot who is not among the living cannot ready, and
    // nobody can ready during a wave; the readiness is per breather
    const keys = ['p1', 'p2', 'p3'], r = poolRun({ keys });
    const inWave = r.run.onReady('p1', keys), sWave = r.run.snapshot();
    r.clear();
    const r1 = r.run.onReady('p1', keys), r2 = r.run.onReady('p2', keys), twice = r.run.onReady('p1', keys), stranger = r.run.onReady('p9', keys), none = r.run.onReady('p3', []);
    const held = r.run.step(50, r.ctx()).length, sHeld = r.run.snapshot();       // two of three: the breather goes on
    const r3 = r.run.onReady('p3', keys);
    const next = r.run.step(0, r.ctx()).find(e => e.type === 'wave'), sNext = r.run.snapshot(); // … and with the third, the next step is the next wave
    r.clear();
    const fresh = r.run.snapshot();                                            // the second breather starts with nobody ready
    r.run.onReady('p1', keys);
    const stillHeld = r.run.step(50, r.ctx()).length === 0 && r.run.state === 'breather';
    const left = r.run.step(50, r.ctx({ livingKeys: ['p1'] })).find(e => e.type === 'wave'); // the others left the room: everyone still here is ready
    check('waveRunReadySkips', inWave === false && sWave.ready.length === 0 && r1 === true && r2 === true && twice === false && stranger === false && none === false
        && held === 0 && sHeld.state === 'breather' && sHeld.ready.join() === 'p1,p2' && sHeld.left === COOP.breatherMs - 50
        && r3 === true && next?.w === 2 && sNext.state === 'wave' && sNext.ready.length === 0 && fresh.state === 'breather' && fresh.ready.length === 0 && stillHeld && left?.w === 3,
    { inWave, r1, r2, twice, stranger, none, held, sHeld, r3, next: next?.w, fresh: fresh.ready, stillHeld, left: left?.w });
}

{   // waveRunCasualtiesReturn (D-24): the pilots who went down with the pool empty come back when the breather starts — the
    // 'breather' event names them; a wave cleared in the very step its last pilot fell is cleared, not lost
    const keys = ['p1', 'p2', 'p3'], r = poolRun({ keys });
    r.run._debugPool(0);
    const d = [r.run.onHumanDown('p1'), r.run.onHumanDown('p2')], during = r.run.snapshot();
    const evs = r.clear({ humansAlive: 1, livingKeys: ['p3'], waiting: ['p1', 'p2'] }), br = evs.find(e => e.type === 'breather'), after = r.run.snapshot();
    const both = poolRun();
    both.run._debugPool(0); both.run.onHumanDown('p1'); both.run.onHumanDown('p2');
    both.sweep();
    const last = both.run.step(50, both.ctx({ humansAlive: 0, livingKeys: [], waiting: ['p1', 'p2'] })), lastBr = last.find(e => e.type === 'breather');
    check('waveRunCasualtiesReturn', d.every(x => x.respawn === false) && during.spectating.join() === 'p1,p2' && during.pool === 0
        && br?.revive?.join() === 'p1,p2' && after.state === 'breather' && after.spectating.length === 0 && after.pool === 0 && after.livesUsed === 0
        && lastBr?.revive?.join() === 'p1,p2' && !last.some(e => e.type === 'lost') && both.run.state === 'breather',
    { d, during, br, after, last: last.map(e => e.type) });
}

{   // waveRunLost (COOP-02 boundary): the run is lost only when the last pilot goes down with the pool at exactly 0 and
    // nobody has a respawn pending. One pilot alive, or one on its way back, is not a loss; with a life left and nobody
    // flying, a waiting pilot is sent back up for it
    const mk = () => { const r = poolRun(); r.run._debugPool(0); return r; };
    const oneAlive = mk(), a1 = oneAlive.run.step(50, oneAlive.ctx({ humansAlive: 1, livingKeys: ['p2'], waiting: ['p1'] }));
    const pending = mk(), a2 = pending.run.step(50, pending.ctx({ humansAlive: 0, humansPending: 1, livingKeys: ['p2'], waiting: ['p1'] }));
    const unknown = mk(), a3 = unknown.run.step(50, {});                         // a caller that says nothing about the humans: never a loss
    const lost = mk();
    lost.run.onHumanDown('p1'); lost.run.onHumanDown('p2');
    const evs = lost.run.step(50, lost.ctx({ humansAlive: 0, livingKeys: [], waiting: ['p1', 'p2'] })), res = lost.run.result(), after = lost.run.step(1000, lost.ctx({ humansAlive: 0 }));
    const life = poolRun(); life.run._debugPool(1); life.run.onHumanJoin('p3', 3);   // pool 2: two lives, nobody in the air
    const three = { humans: 3, keys: ['p1', 'p2', 'p3'], humansAlive: 0, livingKeys: [] };
    const up = life.run.step(50, life.ctx({ ...three, waiting: ['p3'] })), sUp = life.run.snapshot();
    const idle = life.run.step(50, life.ctx({ ...three, waiting: [] })); // nobody waiting either: nothing
    check('waveRunLost', a1.length === 0 && oneAlive.run.state === 'wave' && a2.length === 0 && pending.run.state === 'wave' && a3.length === 0 && unknown.run.state === 'wave'
        && evs.length === 1 && evs[0].type === 'lost' && evs[0].w === 1 && lost.run.state === 'lost' && lost.run.snapshot().state === 'lost' && res.won === false && res.cleared === 0 && res.grade === 'D'
        && after.length === 0 && up.length === 1 && up[0].type === 'revive' && up[0].revive.join() === 'p3' && sUp.pool === 1 && sUp.livesUsed === 1 && sUp.spectating.length === 0
        && life.run.state === 'wave' && idle.length === 0,
    { a1, a2, a3, evs, res, after, up, sUp, idle });
}

{   // waveRunJoin (D-30): a pilot who joins during a wave watches it — one more life for the wing, not three — and comes
    // in at the breather; joining in a breather it flies at once. The life is for a wing larger than it has been: leaving and
    // joining again is worth nothing (T-04-22)
    const r = poolRun();
    const j = r.run.onHumanJoin('p3', 3), s = r.run.snapshot();
    const rejoin = r.run.onHumanJoin('p3', 3), s2 = r.run.snapshot(), benchedDown = r.run.onHumanDown('p3'), s3 = r.run.snapshot();
    const evs = r.clear({ humans: 3, keys: ['p1', 'p2', 'p3'], waiting: ['p3'] }), br = evs.find(e => e.type === 'breather'), sBr = r.run.snapshot();
    const j4 = r.run.onHumanJoin('p4', 4), s4 = r.run.snapshot();
    const w2 = r.skip({ humans: 4, keys: ['p1', 'p2', 'p3', 'p4'] });
    const known = r.run.onHumanDown('p4'), s5 = r.run.snapshot();               // the joiners are pilots of the wing now
    const gone = poolRun(); gone.run.onHumanJoin('p3', 3); gone.run.onHumanLeave('p3'); // a benched pilot who leaves is on no list any more
    const sGone = gone.run.snapshot(), goneDown = gone.run.onHumanDown('p3');
    const pruned = poolRun(); pruned.run.onHumanJoin('p3', 3); pruned.run.step(50, pruned.ctx());   // … also when the run only hears who is here (ctx.keys)
    check('waveRunJoin', j.spectate === true && s.pool === 7 && s.spectating.join() === 'p3' && rejoin.spectate === true && s2.pool === 7 && benchedDown.respawn === false && s3.pool === 7 && s3.livesUsed === 0
        && br?.revive?.join() === 'p3' && sBr.spectating.length === 0 && sBr.pool === 8                                 // + 1: nobody of the wing was lost in that wave
        && j4.spectate === false && s4.pool === 9 && s4.spectating.length === 0 && w2?.w === 2 && known.respawn === true && s5.pool === 8 && s5.livesUsed === 1
        && sGone.spectating.length === 0 && sGone.pool === 7 && goneDown.respawn === true && gone.run.snapshot().pool === 7 && pruned.run.snapshot().spectating.length === 0,
    { j, s, rejoin, s2, benchedDown, br, sBr, j4, s4, w2: w2?.w, known, s5, sGone });
}

// --- Phase 4 Plan 06: medkits in the breather and the ground objective with reinforcements ------------------------------

{   // waveRunKits (D-24): when a wave is cleared one medkit for every friendly pilot — the human and its four allied bots —
    // appears on a ring of 40 around the point the last enemy fell at, at least 60 over the ground; the first pilot within
    // COOP.kitRadius takes one (exactly at the radius counts, a hair past it does not), nobody takes two in one breather, an
    // enemy plane takes none; what is left goes when the next wave starts; and the last wave leaves none
    const rng = mulberry32(53), world = hillyWorld();
    let run = null;
    const sim = createRoomSim({ world, rng, onEvent: ev => { if (ev.type === 'botDown' && run?.isEnemy(ev.name)) run.onEnemyDown(ev.bot, sim.bots.get(ev.bot)?.ace.group.position.toArray()); } });
    const director = createBotDirector(sim, rng, { fill: [0] });
    sim.setHumans([{ id: 1, team: 0, name: 'Wing' }]);
    sim.updateHuman(1, { p: [0, 150, 0], q: [0, 0, 0, 1], s: 0.5, t: sim.clock }); // mid-map: no side's arc reaches the map's edge
    director.sync([1, 0], 0, ['Wing']);
    run = createWaveRun({ rules: { waves: 5 }, humans: 1, keys: ['p1'], rng, sim, world, centroid: { x: 0, z: 0 } });
    const allies = [...sim.bots.values()].filter(b => b.team === 0), foes = () => [...sim.bots.values()].filter(b => b.team === 1 && b.alive);
    const ctx = (planes = []) => ({ centroid: { x: 0, z: 0 }, humans: 1, keys: ['p1'], humansAlive: 1, humansPending: 0, livingKeys: ['p1'], waiting: [], allies: allies.length, planes });
    const none0 = run.snapshot().kits.length;
    let last = null;
    for (const b of foes()) { last = b.ace.group.position.toArray(); sim.downBot(b.id, null); } // the last one down is where the wave ended
    const evs = run.step(50, ctx()), kits = run.snapshot().kits;
    const surface = (x, z) => Math.max(world.heightAt(x, z), waterLevel);
    const ring = kits.every(k => Math.abs(Math.hypot(k.p[0] - last[0], k.p[2] - last[2]) - 40) < 0.02 && k.p[1] >= Math.min(ceilingLevel - 10, Math.max(surface(k.p[0], k.p[2]) + 60, last[1])) - 0.02 && k.p[1] <= ceilingLevel);
    const spread = kits.every((k, i) => kits.every((o, j) => i === j || Math.hypot(k.p[0] - o.p[0], k.p[2] - o.p[2]) > 40)); // five on a ring of 40: 47 apart
    const at = (k, dx = 0) => [k.p[0] + dx, k.p[1], k.p[2]];
    const miss = run.step(50, ctx([{ key: 'p1', team: 0, p: at(kits[1], COOP.kitRadius + 0.01) }, { key: 'b99', team: 1, p: at(kits[1]) }])); // a hair too far, and an enemy on the spot
    const take = run.step(50, ctx([{ key: 'p1', team: 0, p: at(kits[1], COOP.kitRadius) }])), afterTake = run.snapshot().kits;
    const second = run.step(50, ctx([{ key: 'p1', team: 0, p: at(kits[2]) }]));          // the same pilot, another kit: one each
    const both = run.step(50, ctx([{ key: allies[0].id, team: 0, p: at(kits[2]) }, { key: allies[1].id, team: 0, p: at(kits[2]) }])), afterBot = run.snapshot().kits; // two on one kit: the first in the list
    run._debugNow(COOP.breatherMs);
    const w2 = run.step(0, ctx()).find(e => e.type === 'wave'), cleared2 = run.snapshot().kits.length;
    // The second breather's kits are new ones, around this wave's last enemy; a point reported for a plane that is no enemy of the run is not kept
    const far = [900, 100, 900];
    for (const b of foes()) sim.downBot(b.id, null);
    run.onEnemyDown('nobody', far);                                                       // not an enemy of the run: its point is not kept
    run.step(50, ctx());
    const kits2 = run.snapshot().kits;
    // At the map's edge the ring is moved in whole, not squeezed
    const edgeRun = objectiveRun({ world: hillyWorld() }), edgeFoe = edgeRun.foes()[0].id;
    for (const b of edgeRun.foes()) if (b.id !== edgeFoe) edgeRun.sim.downBot(b.id, null);
    edgeRun.sim.bots.get(edgeFoe).ace.group.position.set(EDGE + 30, 80, -(EDGE + 30));
    edgeRun.sim.downBot(edgeFoe, null);
    edgeRun.run.step(50, edgeRun.ctx());
    const edgeKits = edgeRun.run.snapshot().kits;
    let guard = 0;
    while (run.kind !== 'boss' && guard++ < 400) { if (run.state === 'breather') run._debugNow(COOP.breatherMs); for (const b of foes()) sim.downBot(b.id, null); run.step(50, ctx()); }
    for (const b of foes()) sim.downBot(b.id, null);                                      // the boss wave's escort down leaves no kits, and nor does the won run
    run.step(50, ctx());
    const escortKits = run.snapshot().kits.length;
    run.onBossDefeated();
    const atEnd = run.snapshot();
    // No allied bots (a lone-wolf room) and no point reported: one kit a human, around where the wing is
    let lone = null;
    const loneSim = createRoomSim({ world, rng: mulberry32(2), onEvent: ev => { if (ev.type === 'botDown') lone?.onEnemyDown(ev.bot); } });
    lone = createWaveRun({ rules: { waves: 5, loneWolf: true }, humans: 2, rng: mulberry32(2), sim: loneSim, world, centroid: { x: 50, z: 60 } });
    for (const b of loneSim.bots.values()) loneSim.downBot(b.id, null);
    lone.step(50, { centroid: { x: 50, z: 60 } });
    const loneKits = lone.snapshot().kits;
    check('waveRunKits', none0 === 0 && evs.map(e => e.type).join() === 'cleared,breather' && kits.length === 5 && new Set(kits.map(k => k.id)).size === 5 && kits.every(k => typeof k.id === 'string' && k.p.every(Number.isFinite)) && ring && spread
        && miss.length === 0 && take.length === 1 && take[0].type === 'kit' && take[0].id === kits[1].id && take[0].by === 'p1' && afterTake.length === 4 && !afterTake.some(k => k.id === kits[1].id)
        && second.length === 0 && both.length === 1 && both[0].type === 'kit' && both[0].id === kits[2].id && both[0].by === allies[0].id && afterBot.length === 3
        && w2?.w === 2 && w2.kits.length === 0 && cleared2 === 0 && kits2.length === 5 && kits2.every(k => !kits.some(o => o.id === k.id)) && !kits2.some(k => Math.hypot(k.p[0] - far[0], k.p[2] - far[2]) < 100)
        && escortKits === 0 && atEnd.state === 'won' && atEnd.kits.length === 0 && COOP.kitRadius === 25 && KIT_RING === 40 && KIT_LIFT === 60
        && loneKits.length === 2 && loneKits.every(k => Math.abs(Math.hypot(k.p[0] - 50, k.p[2] - 60) - 40) < 0.02 && k.p[1] >= surface(k.p[0], k.p[2]) + 60 - 0.02)
        && edgeKits.length === 1 && Math.abs(edgeKits[0].p[0]) <= EDGE && Math.abs(edgeKits[0].p[2]) <= EDGE && Math.abs(Math.hypot(edgeKits[0].p[0] - (EDGE - 40), edgeKits[0].p[2] + (EDGE - 40)) - 40) < 0.02,
    { none0, evs: evs.map(e => e.type), last: last.map(Math.round), kits, ring, spread, miss, take, second, both, w2: w2?.kits, kits2: kits2.map(k => k.id), atEnd: atEnd.state, loneKits });
}

/** A lone human's run over the world with the enemy base (CLUSTER), driven wave by wave: → { run, sim, world, foes, clear(), next(), ctx } */
function objectiveRun({ waves = 6, seed = 61, world = hillyWorld({ cluster: true }) } = {}) {
    const r = poolRun({ keys: ['p1'], rules: { waves }, seed, world });
    const foes = () => [...r.sim.bots.values()].filter(b => b.team === 1 && b.alive);
    /** Sweep until nobody of the wave flies or waits (an objective may still stand): → every event of those steps. */
    const sweepOut = () => { const out = []; for (let i = 0; i < 40; i++) { r.sweep(); out.push(...r.run.step(50, r.ctx())); const s = r.run.snapshot(); if (s.state !== 'wave' || (s.alive === 0 && s.queued === 0)) break; } return out; };
    const next = () => r.skip();
    return { ...r, foes, sweepOut, next };
}

{   // waveRunObjective (D-19): wave 3 of a six-wave run also has a ground objective — the map's enemy base nearest the side
    // it is called from: at least two hostile ground units within 250 of each other, which the server owns. It has no timer:
    // with every enemy down the wave stays open while a unit stands, and every COOP.reinforceMs of the run's clock two
    // more enemies come in — never more than COOP.maxEnemies in the air or as many again waiting. Each unit destroyed is an
    // event; the wave is cleared when the wing and the base are both down. The last wave is never a ground wave
    const o = objectiveRun();
    o.clear(); o.next(); o.clear();
    const w3 = o.next(), s3 = o.run.snapshot();
    const none = o.sweepOut(), open = o.run.snapshot();                                  // every enemy down, the base stands
    const fresh = objectiveRun(); fresh.clear(); fresh.next(); fresh.clear(); fresh.next(); // a second run at the very start of its wave 3: its clock counts from 0
    const early = fresh.run.step(COOP.reinforceMs - 1, fresh.ctx()), n0 = fresh.foes().length;
    const first = fresh.run.step(1, fresh.ctx()), n1 = fresh.foes().length, tiersIn = fresh.foes().slice(n0).map(b => b.tierName);
    const second = fresh.run.step(COOP.reinforceMs, fresh.ctx()), n2 = fresh.foes().length;
    for (let i = 0; i < 40; i++) fresh.run.step(COOP.reinforceMs, fresh.ctx());          // a wing that shoots nobody down: the sky fills to the cap, the queue to the cap, no further
    const full = fresh.run.snapshot();
    // The base: three units down → three events; the wave is still open; the fourth → left 0, and with the wing down too, cleared
    const hits = [];
    for (const n of CLUSTER.ids.slice(0, 3)) { o.world.damageUnit(n, 60, 'bomb'); hits.push(...o.run.step(50, o.ctx()).filter(e => e.type === 'objective').map(e => e.left)); }
    const stillOpen = o.run.state === 'wave' && o.run.snapshot().objective.left === 1;
    const called = o.run.step(COOP.reinforceMs, o.ctx()).some(e => e.type === 'reinforce') && o.foes().length === COOP.reinforceCount; // its last unit still calls for help
    o.world.damageUnit(CLUSTER.ids[3], 60, 'bomb');
    const lastHit = o.run.step(50, o.ctx()), afterBase = o.run.snapshot();           // the base is down, its help still flies: not cleared yet
    const quiet = o.run.step(COOP.reinforceMs * 2, o.ctx()).filter(e => e.type === 'reinforce').length; // … and a base that is down calls nobody
    const done = o.sweepOut().map(e => e.type);
    // Later waves: with the base rebuilt, wave 6 of six (the last) is the boss's and has no base; wave 6 of eight is a ground wave again, with stronger help
    const drive = (r, to) => { let w = null; for (let g = 0; g < 60 && r.run.w < to; g++) { if (r.run.state === 'wave') { for (const n of CLUSTER.ids) r.world.damageUnit(n, 1e6, 'bomb'); r.sweepOut(); } else { for (const u of r.world.units) u.hp = u.maxHp; w = r.next(); } } return w; };
    const six = drive(o, 6), eight = objectiveRun({ waves: 8 }), w6 = drive(eight, 6);
    eight.run.step(COOP.reinforceMs, eight.ctx());
    const helpTiers = eight.foes().slice(-COOP.reinforceCount).map(b => b.tierName);
    const bare = objectiveRun({ world: hillyWorld() }); bare.clear(); bare.next(); bare.clear();
    const plain = bare.next();
    check('waveRunObjective', w3?.w === 3 && w3.kind === 'ground' && w3.objective?.total === 4 && w3.objective.left === 4 && [...w3.objective.ids].sort().join() === CLUSTER.ids.join() && w3.objective.side === 'north'
        && s3.kind === 'ground' && s3.objective.left === 4 && !none.some(e => e.type === 'cleared') && open.state === 'wave' && open.alive === 0 && open.queued === 0
        && early.filter(e => e.type === 'reinforce').length === 0 && first.some(e => e.type === 'reinforce' && e.count === COOP.reinforceCount) && n1 === n0 + 2 && tiersIn.join() === 'easy,easy' && second.some(e => e.type === 'reinforce') && n2 === n1 + 2
        && full.alive === COOP.maxEnemies && full.queued <= COOP.maxEnemies && fresh.foes().length === COOP.maxEnemies
        && hits.join() === '3,2,1' && stillOpen && called && lastHit.length === 1 && lastHit[0].type === 'objective' && lastHit[0].left === 0 && afterBase.state === 'wave' && afterBase.objective.left === 0 && quiet === 0
        && done.includes('cleared') && done.includes('breather')
        && six?.w === 6 && six.kind === 'boss' && six.objective === undefined && w6?.w === 6 && w6.kind === 'ground' && w6.objective.total === 4 && helpTiers.join() === 'medium,medium'
        && plain?.w === 3 && plain.kind === 'wing' && plain.objective === undefined && COOP.reinforceMs === 25000 && COOP.reinforceCount === 2 && objectiveWaves(6).join() === '3' && objectiveWaves(8).join() === '3,6',
    { w3, none: none.map(e => e.type), open: { state: open.state, alive: open.alive }, early: early.map(e => e.type), first: first.map(e => e.type), n: [n0, n1, n2], tiersIn, full: { alive: full.alive, queued: full.queued },
        hits, stillOpen, lastHit: lastHit.map(e => e.type), quiet, done, six: six && { w: six.w, kind: six.kind }, w6: w6 && { w: w6.w, kind: w6.kind }, helpTiers, plain: plain && { w: plain.w, kind: plain.kind } });
}

{   // waveRunObjectiveDepleted (R7): a unit a client destroyed never comes back, so a base used up — in an earlier run, or by
    // a rotation room's TDM bots — is no objective: with all four units at 0, or with one left (a base is two at least),
    // wave 3 is a plain wing with no objective; with two left it is a base of two. And of two bases the wave takes the one
    // nearest the point 1200 from the wing on the side it comes from
    const wave3 = alive => { const world = hillyWorld({ cluster: true }); world.units.forEach((u, i) => { if (i >= alive) u.hp = 0; }); const r = objectiveRun({ world }); r.clear(); r.next(); r.clear(); return r.next(); };
    const [gone, one, two] = [0, 1, 2].map(wave3);
    const world = hillyWorld({ cluster: true }), tank = (n, x, z) => ({ n, kind: 'tank', position: new Vector3(x, 20, z), r: 8, hp: 60, maxHp: 60, xp: 50, hostile: true, bombOnly: false, protector: null, air: false });
    world.units.push(tank('g4', -1200, -1100), tank('g5', -1150, -1050), tank('g6', 0, 1500), { ...tank('g7', 20, 1480), hostile: false }, { ...tank('a1', 30, 1490), air: true }); // a second base in the west; a lone tank, a friendly one and a helicopter in the north
    Object.assign(world, createUnitTable(world.units));
    const r = objectiveRun({ world, seed: 67 }); r.clear(); r.next(); r.clear();
    const picked = r.next(), [sx, sz] = SECTORS[picked.from], aim = { x: 0 + sx * 1200, z: -1100 + sz * 1200 };
    const live = world.units.filter(u => u.hostile && !u.air), seed = live.reduce((a, b) => (Math.hypot(b.position.x - aim.x, b.position.z - aim.z) < Math.hypot(a.position.x - aim.x, a.position.z - aim.z) ? b : a));
    const want = live.filter(u => u.position.distanceTo(seed.position) <= 250).map(u => u.n).sort();
    check('waveRunObjectiveDepleted', gone?.w === 3 && gone.kind === 'wing' && gone.objective === undefined && one?.kind === 'wing' && one.objective === undefined
        && two?.kind === 'ground' && two.objective.total === 2 && [...two.objective.ids].sort().join() === 'g0,g1'
        && (want.length >= 2 ? picked.kind === 'ground' && [...picked.objective.ids].sort().join() === want.join() : picked.kind === 'wing')
        && !(picked.objective?.ids ?? []).some(n => n === 'g7' || n === 'a1'),
    { gone: gone && gone.kind, one: one && one.kind, two: two && two.objective, picked: { from: picked.from, kind: picked.kind, ids: picked.objective?.ids }, seed: seed.n, want });
}

// --- Phase 4 Plan 06: the wing's bots fly with its humans (D-31) -----------------------------------------------------------

/**
 * A co-op room as the server builds it: one human (id 1, 'p1') flying a circle of `radius` around `centre`, the director's
 * four allied bots with the allied layer (roles.mjs createAllyObjective) attached before they exist, and a wave run.
 * step(n) flies n frames — the human's pose, one sim step, and every third frame the director's respawns and the run's
 * 50 ms — and calls each(frame) after every one. The unit table takes the bots' unit hits, as the server's does.
 */
function wingRoom({ seed = 71, world = hillyWorld(), waves = 6, radius = 300, centre = null } = {}) {
    const rng = mulberry32(seed), hits = [], [sx, sy, sz] = teamSpawn(0, 2).p, at = centre ?? { x: sx, z: sz };
    let run = null, frame = 0, up = true;
    const sim = createRoomSim({ world, rng, maxChasers: 3, levelCap: 3, onEvent: ev => {
        if (ev.type === 'botDown' && run?.isEnemy(ev.name)) run.onEnemyDown(ev.bot, sim.bots.get(ev.bot)?.ace.group.position.toArray());
        if (ev.type === 'unitHit') { hits.push({ n: ev.n, bot: ev.bot }); if (world.damageUnit?.(ev.n, ev.dmg, ev.w) === 0) sim.farmKill(ev.bot, ev.n); }
    } });
    sim.setObjective(createAllyObjective({ sim, run: () => run }));
    const director = createBotDirector(sim, rng, { fill: [0] });
    sim.setHumans([{ id: 1, team: 0, name: 'Lead' }]);
    const human = () => sim.humans.get(1).position;
    const fly = () => { const a = frame * 0.6 / radius; sim.updateHuman(1, { p: [at.x + Math.cos(a) * radius, sy + 20, at.z + Math.sin(a) * radius], q: [0, Math.sin(-a / 2), 0, Math.cos(-a / 2)], s: 0.6, alive: up, t: sim.clock }); };
    fly();
    director.sync([1, 0], 0, ['Lead']);
    run = createWaveRun({ rules: { waves }, humans: 1, keys: ['p1'], rng, sim, world });
    const allies = () => [...sim.bots.values()].filter(b => b.team === 0), foes = () => [...sim.bots.values()].filter(b => b.team === 1 && b.alive);
    const ctx = () => ({ humans: 1, keys: ['p1'], humansAlive: up ? 1 : 0, humansPending: up ? 0 : 1, livingKeys: ['p1'], waiting: [], allies: allies().length, planes: [] });
    const step = (n, each = null) => { for (let i = 0; i < n; i++) { frame++; fly(); sim.step(1); if (frame % 3 === 0) { director.tick(sim.clock); run.step(50, ctx()); } each?.(frame); } };
    return { sim, world, director, hits, human, allies, foes, step, get run() { return run; }, setUp(v) { up = v; }, moveTo(c) { at.x = c.x; at.z = c.z; } };
}

{   // coopAlliesStickToHumans (D-31): the wing's four bots fly a loose formation on the human — each one's patrol is its place
    // behind it, never TDM's centre pole — and stay with it: ten seconds in, every one is within 500 of it; over two minutes
    // with a wave in the air they are near it most of the time, come back after a fight, and never fly off to the middle of
    // the map. They bomb nothing in a plain wave. With the human down they hold over the wing's start. The run's enemies
    // are not touched by the layer
    const r = wingRoom();
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    r.step(600);
    const at600 = r.allies().filter(b => b.alive).map(b => ({ centre: Math.round(b.ace.patrol.center.distanceTo(r.human())), d: Math.round(b.ace.group.position.distanceTo(r.human())), rally: b.ace.ai.rally, farms: b.ace.farms, radius: b.ace.patrol.radius }));
    const places = new Set(r.allies().map(b => b.ace.patrol.center.toArray().map(Math.round).join())).size;
    const foe = r.foes()[0], foeList = [1, 2, 3], foeState = foe ? { rally: foe.ace.ai.rally, farms: foe.ace.farms, same: r.sim.objective.targets(foe, foeList) === foeList, patrol: foe.ace.patrol?.radius } : null;
    let near = 0, seen = 0, far = 0, pole = Infinity;
    r.step(6600, () => { for (const b of r.allies()) if (b.alive) { const d = b.ace.group.position.distanceTo(r.human()); seen++; if (d <= 700) near++; if (d > 1500) far++; pole = Math.min(pole, flat(b.ace.group.position, FLAG)); } });
    const share = near / seen;
    r.setUp(false);                                                              // the human is down: nobody to form on
    r.step(60);
    const [hx, , hz] = teamSpawn(0, 2).p, held = r.allies().filter(b => b.alive).every(b => Math.abs(b.ace.patrol.center.x - hx) < 0.01 && Math.abs(b.ace.patrol.center.z - hz) < 0.01 && b.ace.patrol.radius === ALLY_HOME_PATROL);
    r.setUp(true);
    r.step(60);
    const again = r.allies().filter(b => b.alive).every(b => b.ace.patrol.center.distanceTo(r.human()) <= 300 && b.ace.patrol.radius === ALLY_PATROL);
    check('coopAlliesStickToHumans', at600.length === 4 && at600.every(a => a.centre <= 300 && a.d <= 500 && a.rally === null && a.farms === false && a.radius === ALLY_PATROL) && places === 4
        && foeState && foeState.rally === null && foeState.farms === false && foeState.same && foeState.patrol !== ALLY_PATROL
        && share >= 0.8 && far === 0 && pole > 500 && held && again && ALLY_OFFSETS.length === 5 && ALLY_REJOIN === 300,
    { at600, places, foeState, share: +share.toFixed(3), far, pole: Math.round(pole), held, again, wave: r.run.w });
}

{   // coopAlliesBombObjective (D-31, D-19): in a ground wave the wing's bots bomb the base with their human and nothing
    // else: while the base stands and the human is at it, they farm and the sim offers them only the base's units — never
    // the map's other units; with the human far from the base they hold their bombs; once the base is down, and in every
    // plain wave, they farm nothing and the filter is off
    const world = hillyWorld({ cluster: true });
    world.units.push({ n: 'g9', kind: 'tank', position: new Vector3(-500, 20, -1400), r: 8, hp: 60, maxHp: 60, xp: 50, hostile: true, bombOnly: false, protector: null, air: false }); // another unit, right under the human
    Object.assign(world, createUnitTable(world.units));
    const r = wingRoom({ world, seed: 73, centre: { x: -500, z: -1400 } }); // the human circles more than 1000 from the base
    const offered = () => [...r.sim.adapter.farmUnits()].map(u => u.id).sort().join(), farming = () => r.allies().filter(b => b.alive).map(b => b.ace.farms);
    const sweep = () => { for (const b of r.foes()) r.sim.downBot(b.id, null); };
    r.step(60);
    const plainWave = { farms: farming(), offered: offered() };                  // wave 1: nothing to bomb, though a tank stands under them
    for (let g = 0; g < 400 && r.run.w < 3; g++) { if (r.run.state === 'wave') sweep(); else r.run._debugNow(COOP.breatherMs); r.step(3); }
    const plainHits = r.hits.length;
    r.step(60);
    const away = { w: r.run.w, kind: r.run.snapshot().kind, farms: farming(), offered: offered() }; // wave 3, the human still far from the base
    r.moveTo({ x: CLUSTER.x, z: CLUSTER.z });                                     // the human flies to the base (a jump, for the test: the bots follow)
    r.step(60);
    const atBase = { farms: farming(), offered: offered() };
    let guard = 0;
    while (r.run.objective && guard++ < 200) { sweep(); r.step(60); }             // the wing bombs it down (the wave's enemies are swept so only the base decides)
    const hitUnits = [...new Set(r.hits.map(h => h.n))].sort(), byAllies = r.hits.every(h => r.sim.bots.get(h.bot)?.team === 0 || !r.sim.bots.has(h.bot));
    r.step(60);
    const after = { state: r.run.state, w: r.run.w, farms: farming(), offered: offered(), frames: guard * 60 };
    check('coopAlliesBombObjective', plainWave.farms.length === 4 && plainWave.farms.every(f => f === false) && plainWave.offered === 'g0,g1,g2,g3,g9' && plainHits === 0
        && away.w === 3 && away.kind === 'ground' && away.farms.every(f => f === false) && away.offered === CLUSTER.ids.join()
        && atBase.farms.length >= 1 && atBase.farms.every(f => f === true) && atBase.offered === CLUSTER.ids.join()
        && hitUnits.length >= 1 && hitUnits.every(n => CLUSTER.ids.includes(n)) && byAllies && world.unit('g9').hp === 60 && CLUSTER.ids.every(n => world.unit(n).hp === 0)
        && after.farms.every(f => f === false) && after.offered === 'g9' && ALLY_BOMB_R === 800,
    { plainWave, plainHits, away, atBase, hitUnits, byAllies, g9: world.unit('g9').hp, after });
}

// --- Plan 09: the rotation's step list and its cycle table (MATCH-05, T-04-32) — src/net/rotation.js, pure ----------------
{   // cleanRotationClamps: a `rot` string is read whole or not at all (≤ 200 chars, ≤ 6 steps, tdm / ctf / coop only, no more
    // numbers than the mode has), every number goes through cleanRules for its step's mode, and anything invalid or empty
    // is the default rotation — never zero steps. The cycle's winners are everyone tied on the most points, in row order
    const caps = { teamSize: 4, humans: 6 }, clean = raw => cleanRotation(raw, { caps });
    const modes = r => r.steps.map(s => s.mode).join(), dflt = DEFAULT_ROTATION.map(s => s.mode).join(), isDefault = raw => modes(clean(raw)) === dflt && clean(raw).steps.length === 3;
    const six = 'tdm,ctf,coop,tdm,ctf,coop', seven = `${six},tdm`;
    const steps = { six: modes(clean(six)), seven: modes(clean(seven)), arr7: modes(clean(seven.split(',').map(mode => ({ mode, rules: {} })))) }; // a 7-step string is refused; a 7-entry list keeps its first six
    const badArr = clean([{ mode: 'pvp' }, null, { mode: 'ctf', rules: { sl: 2 } }, 'tdm', { mode: 'rotation' }]), noneLeft = clean([{ mode: 'skies' }, 7]);
    const refused = ['tdm,pvp', 'rotation', 'tdm,skies,ctf', 'TDM', 'tdm,,ctf', 'tdm,', 'tdm.1.2.3.4.5', 'coop.5.0.0.5.5.5', ' tdm'].filter(raw => !isDefault(raw)); // each one whole: the default instead
    const long200 = `tdm.${'0'.repeat(195)}5`, long201 = `tdm.${'0'.repeat(196)}5`;      // 200 characters are read (sl 5), 201 are not
    const atLimit = { len: [long200.length, long201.length], read: clean(long200).steps.length === 1 && clean(long200).steps[0].rules.scoreLimit === 5, over: isDefault(long201) };
    const tdm = clean('tdm.300.99.9.99').steps[0].rules, coop = clean('coop.9.1.5.3.3').steps[0].rules, junk = clean('ctf.x..y').steps[0].rules, bare = clean('coop').steps[0].rules;
    const s = 'tdm.30.8.5.10,ctf...5,coop.6.0.0.5.5,tdm', round = encodeRotation(decodeRotation(s)), holes = decodeRotation('ctf...5')[0].rules;
    const enc = encodeRotation([{ mode: 'pvp' }, { mode: 'ctf', rules: { sl: '<b>', ts: 5, tl: NaN } }, { mode: 'coop', rules: { wv: 7, mh: 3 } }, { mode: 'tdm' }]);
    const notStrings = [null, undefined, 5, {}, ['tdm'], true].map(decodeRotation);
    const one = clean('ctf.3.10.5.10'), empties = ['', undefined, null, [], {}, 0].filter(raw => !isDefault(raw));
    const viaRules = cleanRules({ rot: 'ctf.2' }, { caps }, 'rotation'), viaDefault = cleanRules({}, { caps }, 'rotation'), viaJunk = cleanRules({ rot: { toString: null } }, { caps }, 'rotation'), viaArray = cleanRules(['ctf'], { caps }, 'rotation');
    const override = cleanRotation('tdm,ctf', { caps, overrides: { scoreLimit: 7, timeLimitMs: 0 } }).steps.map(st => `${st.rules.scoreLimit}/${st.rules.timeLimitMs}`).join(); // the server's match option wins over a mode row, as in a plain room
    const winners = { tie: cycleWinners({ a: { pts: 5 }, b: { pts: 5 }, c: { pts: 1 } }), order: cycleWinners({ z: { pts: 9 }, a: { pts: 9 } }), none: cycleWinners({}), zero: cycleWinners({ a: { pts: 0 }, b: { pts: 0 } }),
        junk: cycleWinners(null), below: cycleWinners({ a: { pts: -3 } }), odd: cycleWinners({ a: { pts: 'x' }, b: {}, c: { pts: 2 } }) };
    const row = MODES.rotation;
    check('cleanRotationClamps', steps.six === six && steps.seven === dflt && steps.arr7 === six && modes(badArr) === 'ctf' && badArr.steps[0].rules.scoreLimit === 2 && modes(noneLeft) === dflt
        && refused.length === 0 && atLimit.len.join() === '200,201' && ROT_MAX_CHARS === 200 && atLimit.read && atLimit.over && MAX_STEPS === 6 && STEP_MODES.join() === 'tdm,ctf,coop'
        && tdm.scoreLimit === 200 && tdm.timeLimitMs === 1800000 && tdm.teamSize === caps.teamSize && tdm.maxHumans === caps.humans
        && coop.waves === 8 && coop.loneWolf === true && coop.difficulty === 2 && coop.teamSize === 3 && coop.maxHumans === 3
        && junk.scoreLimit === 3 && junk.timeLimitMs === 600000 && junk.teamSize === 4 && bare.waves === COOP.defaultWaves && bare.loneWolf === false && bare.maxHumans === 4
        && round === s && holes.sl === undefined && holes.tl === undefined && holes.ts === 5 && holes.mh === undefined && enc === 'ctf...5,coop.7....3,tdm' && notStrings.every(v => v === null)
        && one.steps.length === 1 && one.steps[0].mode === 'ctf' && one.steps[0].rules.scoreLimit === 3 && one.steps[0].rules.timeLimitMs === 600000 && empties.length === 0
        && viaRules.scoreLimit === 2 && viaRules.steps.length === 1 && viaRules.steps[0].rules.scoreLimit === 2 && modes(viaDefault) === dflt && viaDefault.scoreLimit === 30 && modes(viaJunk) === dflt && modes(viaArray) === dflt
        && override === '7/0,7/0'
        && winners.tie.join() === 'a,b' && winners.order.join() === 'z,a' && winners.none.length === 0 && winners.zero.length === 0 && winners.junk.length === 0 && winners.below.length === 0 && winners.odd.join() === 'c'
        && JSON.stringify(CYCLE_POINTS) === JSON.stringify({ kill: 1, capture: 5, return: 2, wave: 3, boss: 10, win: 5, run: 10 }) && Object.isFrozen(CYCLE_POINTS) && CYCLE_BONUS_XP === 500
        && row.rotation === true && row.arena === 'islands' && row.match === 'teams' && row.teams === true && row.serverBots === true && row.objective === undefined && arenaFor(row) === ARENAS.islands,
    { steps, badArr: modes(badArr), refused, atLimit, tdm, coop, junk, bare, round, holes, enc, notStrings, one: one.steps, empties, viaRules, override, winners });
}

// --- Phase 8, plan 05: the Map rule (D-14, D-15, D-24) — the arena of a capture-the-flag room as a cleaned rule ---------
// A ctf room may play in any arena its mode row lists (MODES.ctf.maps). HELLO.rules.map names one, or gives its index in
// that list — the form a rotation's `rot` string carries, as the ctf step's fifth number. Anything else is the mode's own
// arena, the islands. The always-open ctf lobby takes the bedroom (LOBBY_RULES); the default rotation's ctf step does not.
{
    /** Run a check's body; whatever it throws is that check's failure. */
    const guard = (name, body) => { try { body(); } catch (e) { check(name, false, String(e && e.message || e)); } };
    const mapOf = (raw, mode = 'ctf') => cleanRules(raw, {}, mode).map;
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    /** A ctf step of a `rot` string from its numbers in order: sl, tl, ts, mh, map. */
    const ctfStep = (...nums) => ['ctf', ...nums].join('.');

    guard('mapRuleWhitelist', () => {
        // by name, by index (a number or a string of one, rounded as every wire number is), and the default
        const named = [mapOf({ map: 'bedroom' }), mapOf({ map: 'islands' }), mapOf({}), mapOf(null), mapOf('bedroom'), mapOf(['bedroom'])];
        const index = [mapOf({ map: 1 }), mapOf({ map: 0 }), mapOf({ map: '1' }), mapOf({ map: '0' }), mapOf({ map: ' 1 ' })];
        // everything else is the mode's own arena: unknown names, near misses, indices off the list, prototype keys, objects
        const junk = ['kitchen', '', null, undefined, 7, -1, 1.5, 2, '2', '-1', NaN, Infinity, -Infinity, true, false, '__proto__', 'constructor', 'toString', 'hasOwnProperty', 'length',
            'Bedroom', 'BEDROOM', ' bedroom', 'bedroom ', 'bedroom\0', 'islands,bedroom', ['bedroom'], [1], { toString() { return 'bedroom'; } }, { valueOf() { return 1; } }, { 0: 'bedroom', length: 1 }];
        const refused = junk.map(map => mapOf({ map })), kept = refused.filter(m => m !== 'islands');
        // only a row that lists maps reads the rule
        const others = ['tdm', 'coop', 'pvp', 'skies', 'nope', undefined].map(mode => Object.hasOwn(cleanRules({ map: 'bedroom' }, {}, mode), 'map'));
        // a rotation room's own map is never read: its steps come from `rot` alone, and the room carries its first step's rules
        const rot = cleanRules({ map: 'bedroom' }, {}, 'rotation');
        // the rule touches nothing else: a bedroom room's other rules are an islands room's
        const withMap = cleanRules({ sl: 2, tl: 5, ts: 3, mh: 4, map: 'bedroom' }, {}, 'ctf'), without = cleanRules({ sl: 2, tl: 5, ts: 3, mh: 4 }, {}, 'ctf');
        const forced = cleanRules({ map: 1 }, { caps: { teamSize: 2, humans: 3 }, overrides: { timeLimitMs: 0 } }, 'ctf');
        check('mapRuleWhitelist', named.join() === 'bedroom,islands,islands,islands,islands,islands' && index.join() === 'bedroom,islands,bedroom,islands,bedroom'
            && refused.length === junk.length && kept.length === 0 && others.every(has => has === false)
            && !Object.hasOwn(rot, 'map') && rot.steps.length === 3 && rot.steps[1].mode === 'ctf' && rot.steps[1].rules.map === 'islands'
            && withMap.map === 'bedroom' && without.map === 'islands' && same({ ...withMap, map: 'islands' }, without) && withMap.scoreLimit === 2 && withMap.timeLimitMs === 300000 && withMap.teamSize === 3 && withMap.maxHumans === 4
            && forced.map === 'bedroom' && forced.teamSize === 2 && forced.maxHumans === 3 && forced.timeLimitMs === 0
            && ({}).map === undefined && Object.prototype.map === undefined,
        { named, index, kept, others, rotMap: rot.map, rotStep: rot.steps[1]?.rules.map, withMap, forced });
    });

    guard('mapRuleWire', () => {
        // GET /rooms and MODE carry it; a room of a mode without maps has no such key, and the wire form reads back as it was sent
        const bed = cleanRules({ map: 'bedroom' }, {}, 'ctf'), isl = cleanRules({}, {}, 'ctf'), tdm = cleanRules({ map: 'bedroom' }, {}, 'tdm'), coop = cleanRules({ map: 'bedroom', wv: 7 }, {}, 'coop');
        const wire = { bed: rulesWire(bed), isl: rulesWire(isl), tdm: rulesWire(tdm), coop: rulesWire(coop) };
        const back = same(cleanRules(wire.bed, {}, 'ctf'), bed) && same(cleanRules(wire.isl, {}, 'ctf'), isl) && same(cleanRules(wire.tdm, {}, 'tdm'), tdm) && same(cleanRules(wire.coop, {}, 'coop'), coop);
        check('mapRuleWire', wire.bed.map === 'bedroom' && wire.isl.map === 'islands' && !Object.hasOwn(wire.tdm, 'map') && !Object.hasOwn(wire.coop, 'map') && wire.coop.wv === 7
            && same(wire.bed, { sl: 3, tl: 10, ts: 5, mh: 10, map: 'bedroom' }) && same(wire.tdm, { sl: 30, tl: 8, ts: 5, mh: 10 }) && back
            && typeof JSON.parse(JSON.stringify(wire.bed)).map === 'string', { wire, back });
    });

    guard('rotationMapField', () => {
        const caps = { teamSize: 5, humans: 10 }, clean = raw => cleanRotation(raw, { caps });
        const modes = r => r.steps.map(s => s.mode).join(), maps = r => r.steps.map(s => s.rules.map ?? '-').join();
        const s = 'tdm.30.8,ctf.3.10.5.10.1,coop.7.1.1', decoded = decodeRotation(s), cleaned = clean(s);
        const four = ctfStep(3, 10, 5, 10), six = ctfStep(3, 10, 5, 10, 1, 9);            // an older string stays valid; one number too many is refused whole
        const fields = { map: decoded?.[1]?.rules.map, tdmHasNone: !Object.hasOwn(decoded?.[0]?.rules ?? {}, 'map'), coopHasNone: !Object.hasOwn(decoded?.[2]?.rules ?? {}, 'map'),
            four: decodeRotation(four)?.[0]?.rules, six: decodeRotation(six), tdmFive: decodeRotation('tdm.1.2.3.4.5'), sixClean: modes(clean(six)), sixMaps: maps(clean(six)) };
        // the fifth number alone, everything before it left empty: only 1 is the bedroom
        const fifth = [1, 0, '', 7, -1, 'x', ' 1', 2].map(v => maps(clean(ctfStep('', '', '', '', v)))), short = ['ctf', 'ctf.2', ctfStep('', '', '', 1)].map(raw => maps(clean(raw)));
        const enc = { one: encodeRotation([{ mode: 'ctf', rules: { sl: 3, map: 1 } }]), zero: encodeRotation([{ mode: 'ctf', rules: { map: 0 } }]), round: encodeRotation(decodeRotation(s)),
            tdm: encodeRotation([{ mode: 'tdm', rules: { sl: 9, map: 1 } }]), name: encodeRotation([{ mode: 'ctf', rules: { map: 'bedroom' } }]) }; // the rot string's map is its index: a name is left empty
        const list = clean([{ mode: 'ctf', rules: { map: 'bedroom' } }, { mode: 'ctf', rules: { map: 1 } }, { mode: 'ctf', rules: { map: 'kitchen' } }, { mode: 'tdm', rules: { map: 'bedroom' } }]); // a step list given as objects
        const viaRules = cleanRules({ rot: `${ctfStep('', '', '', '', 1)},tdm` }, { caps }, 'rotation'), viaDefault = cleanRules({}, { caps }, 'rotation');
        // D-24: the default rotation's ctf step plays the islands, and the list itself is what it was
        const dflt = { maps: maps(clean(DEFAULT_ROTATION)), none: maps(clean(undefined)), modes: DEFAULT_ROTATION.map(st => st.mode).join(), frozen: Object.isFrozen(DEFAULT_ROTATION) && DEFAULT_ROTATION.every(Object.isFrozen),
            bare: DEFAULT_ROTATION.every(st => Object.keys(st).join() === 'mode') };
        check('rotationMapField', fields.map === 1 && fields.tdmHasNone && fields.coopHasNone && modes(cleaned) === 'tdm,ctf,coop' && maps(cleaned) === '-,bedroom,-'
            && cleaned.steps[1].rules.scoreLimit === 3 && cleaned.steps[1].rules.timeLimitMs === 600000 && cleaned.steps[0].rules.scoreLimit === 30 && cleaned.steps[2].rules.waves === 7
            && four === 'ctf.3.10.5.10' && fields.four !== undefined && fields.four.sl === 3 && fields.four.mh === 10 && fields.four.map === undefined && maps(clean(four)) === 'islands' && clean(four).steps[0].rules.maxHumans === 10
            && six === 'ctf.3.10.5.10.1.9' && fields.six === null && fields.tdmFive === null && fields.sixClean === 'tdm,ctf,coop' && fields.sixMaps === '-,islands,-'
            && fifth.join() === 'bedroom,islands,islands,islands,islands,islands,bedroom,islands' && short.join() === 'islands,islands,islands'
            && enc.one === 'ctf.3....1' && enc.zero === ctfStep('', '', '', '', 0) && enc.round === s && enc.tdm === 'tdm.9' && enc.name === 'ctf'
            && maps(list) === 'bedroom,bedroom,islands,-'
            && viaRules.map === 'bedroom' && maps(viaRules) === 'bedroom,-' && !Object.hasOwn(viaDefault, 'map') && maps(viaDefault) === '-,islands,-'
            && dflt.maps === '-,islands,-' && dflt.none === '-,islands,-' && dflt.modes === 'tdm,ctf,coop' && dflt.frozen && dflt.bare && DEFAULT_ROTATION.length === 3,
        { fields, cleaned: maps(cleaned), fifth, short, enc, list: maps(list), viaRules: maps(viaRules), dflt });
    });

    guard('lobbyRules', () => {
        // D-14: the wire-form rules of a mode's always-open room — the ctf lobby plays in the bedroom, and nothing else has an entry
        const L = PROTOCOL.LOBBY_RULES, lobby = cleanRules(L?.ctf, {}, 'ctf'), plain = cleanRules({}, {}, 'ctf');
        const keys = Object.keys(L ?? {}), listed = keys.every(mode => Object.hasOwn(MODES, mode) && Array.isArray(MODES[mode].maps) && MODES[mode].maps.includes(L[mode].map));
        const none = ['tdm', 'coop', 'pvp', 'skies', 'rotation'].filter(mode => L && (Object.hasOwn(L, mode) || L[mode] !== undefined));
        check('lobbyRules', L?.ctf?.map === 'bedroom' && lobby.map === 'bedroom' && keys.join() === 'ctf' && Object.keys(L.ctf).join() === 'map' && listed && none.length === 0
            && Object.isFrozen(L) && Object.isFrozen(L.ctf) && plain.map === 'islands' && same({ ...lobby, map: 'islands' }, plain) && rulesWire(lobby).map === 'bedroom',
        { lobbyRules: L ?? null, lobby: lobby.map ?? null, keys, none });
    });

    guard('protocolVersion14', () => {
        // the Map rule, the arena descriptor and DOWN solid change what a client must understand: a page cached before them reloads
        const row = MODES.ctf, withMaps = Object.keys(MODES).filter(mode => MODES[mode].maps !== undefined);
        const known = (row.maps ?? []).every(id => typeof id === 'string' && Object.hasOwn(ARENAS, id));
        check('protocolVersion14', PROTOCOL_VERSION === 14 && PROTOCOL.PROTOCOL_VERSION === 14 && Array.isArray(row.maps) && row.maps.join() === 'islands,bedroom' && row.arena === 'islands' && row.maps.includes(row.arena)
            && known && withMaps.join() === 'ctf' && MODES.rotation.arena === 'islands' && MODES.rotation.maps === undefined,
        { v: PROTOCOL_VERSION, maps: row.maps ?? null, arena: row.arena, withMaps });
    });

    // The arena a room plays in comes from its cleaned rule; what WELCOME carries of it is the islands row itself, or an
    // authored arena's small descriptor with the content hash of its data (src/net/arena.js arenaFor, arenaWire, arenaHash)
    const I = ARENAS.islands, B = ARENAS.bedroom;
    const wire = arena => ARENA.arenaWire?.(arena), hash = arena => ARENA.arenaHash?.(arena);
    const HEAVY = ['solids', 'room', 'fan', 'routes', 'passages', 'landings'];
    /** A deep copy of the bedroom row (plain data), changed by `edit`. */
    const variant = edit => { const copy = structuredClone(B); edit(copy); return copy; };

    guard('arenaForRules', () => {
        const ctf = MODES.ctf, id = a => (a ? a.id : null);
        // a one-argument call is what it was (the page's keep-out at load); the rule picks among the row's maps only
        const one = [arenaFor(ctf) === I, arenaFor(MODES.rotation) === I, arenaFor(MODES.tdm) === null, arenaFor(MODES.coop) === null, arenaFor(undefined) === null, arenaFor(null) === null];
        const picked = [{ map: 'bedroom' }, { map: 'islands' }, { map: 'kitchen' }, {}, null, undefined, 'bedroom', { map: 1 }, { map: ['bedroom'] }, { map: '__proto__' }, { map: 'constructor' }, { map: { toString() { return 'bedroom'; } } }]
            .map(rules => id(arenaFor(ctf, rules)));
        const others = [arenaFor(MODES.rotation, { map: 'bedroom' }) === I, arenaFor(MODES.tdm, { map: 'bedroom' }) === null, arenaFor(MODES.coop, { map: 'bedroom' }) === null,
            arenaFor(MODES.pvp, { map: 'bedroom' }) === null, arenaFor(undefined, { map: 'bedroom' }) === null];
        // with the rules as cleanRules makes them: a room's, the ctf lobby's, and each step's of a rotation (the step's own row)
        const cleaned = [cleanRules({ map: 1 }, {}, 'ctf'), cleanRules({ map: 'bedroom' }, {}, 'ctf'), cleanRules(PROTOCOL.LOBBY_RULES?.ctf, {}, 'ctf'), cleanRules({}, {}, 'ctf'), cleanRules({ map: 7 }, {}, 'ctf')].map(rules => id(arenaFor(ctf, rules)));
        const steps = raw => cleanRotation(raw).steps.map(st => id(arenaFor(MODES[st.mode], st.rules)) ?? '-').join();
        const rot = [steps(`tdm,${ctfStep('', '', '', '', 1)},coop,ctf`), steps(DEFAULT_ROTATION), steps(undefined)];
        check('arenaForRules', one.every(Boolean) && picked.join() === 'bedroom,islands,islands,islands,islands,islands,islands,islands,islands,islands,islands,islands'
            && arenaFor(ctf, { map: 'bedroom' }) === B && others.every(Boolean) && cleaned.join() === 'bedroom,bedroom,bedroom,islands,islands'
            && rot.join(' ') === '-,bedroom,-,islands -,islands,- -,islands,-', { one, picked, others, cleaned, rot });
    });

    guard('arenaWireShape', () => {
        // the islands: the table's own row, as before; the bedroom: every light field, the two flags of the row, the hash, nothing heavy
        const wi = wire(I), W = wire(B), json = JSON.stringify(W ?? null), keys = Object.keys(W ?? {});
        const light = ['id', 'floor', 'ceiling', 'flags', 'starts', 'respawn', 'bounds', 'caution', 'softInset', 'groundMargin', 'patrolY', 'pickup', 'authored', 'solid'];
        const sameFields = light.every(k => W?.[k] !== undefined && same(W[k], B[k])), heavy = HEAVY.filter(k => W && k in W);
        const expected = [...light, 'hash'].sort().join(), bytes = { bedroom: json.length, row: JSON.stringify(B).length, islands: JSON.stringify(I).length };
        // the helpers read a descriptor as they read the row (a client's copy of it, back from JSON)
        const C = JSON.parse(json), pt = [B.flags[1].x + 10, B.flags[1].y + 20, B.flags[1].z];
        const helpers = !!C && same(arenaSpawn(C, 0, 2), arenaSpawn(B, 0, 2)) && same(arenaSpawn(C, 1, 4), arenaSpawn(B, 1, 4)) && zoneOf(C, 0, 0) === 'safe' && zoneOf(C, 413, 0) === 'out'
            && same(flagPole(C, 1, C.flags[1].y), flagPole(B, 1, B.flags[1].y)) && insideCylinder(C, flagPole(C, 1, C.flags[1].y), pt) === true && arenaOutsideSoft(C, 380, 0) === arenaOutsideSoft(B, 380, 0)
            && same(arenaRespawn(C, 1, mulberry32(3)), arenaRespawn(B, 1, mulberry32(3))) && keepOutSites(C).length === 0;
        // a copy of the row is another arena: its descriptor is its own, with its own hash (the cache is by row, not by id)
        const other = wire(variant(a => { a.pickup.r += 1; }));
        check('arenaWireShape', wi === I && same(wi, I) && bytes.islands === 364 && !('hash' in I) && !('authored' in I)
            && W?.id === 'bedroom' && W.authored === true && W.solid === true && /^[0-9a-f]{8}$/.test(W.hash) && W.hash === hash(B) && W.caution === 0 && W.flags.every((f, t) => f.y === B.flags[t].y)
            && sameFields && heavy.length === 0 && keys.slice().sort().join() === expected && bytes.bedroom < 1200 && bytes.row > 5 * bytes.bedroom
            && W !== B && wire(B) === W && same(C, W) && helpers && other?.id === 'bedroom' && other !== W && other.hash !== W.hash && other.pickup.r === B.pickup.r + 1 && wire(B) === W,
        { islands: wi === I, keys, heavy, bytes, hash: W?.hash ?? null, helpers, other: other?.hash ?? null });
    });

    guard('arenaHashStable', () => {
        const h = hash(B), again = hash(B), copy = hash(structuredClone(B)), moved = hash(variant(a => { a.solids[0].min[0] += 1; a.solids[0].max[0] += 1; }));
        // a change anywhere in the authored room changes it: the shell, the fan, every kind of primitive, the arena numbers,
        // and the nested lists — a route's node and its gate, a loop, a passage, a landing spot and its approach chain
        const edits = {
            roomMax: a => { a.room.max[1] += 1; }, fanPeriod: a => { a.fan.periodMs += 1; }, fanPhase: a => { a.fan.phase += 0.01; }, fanTip: a => { a.fan.tip -= 1; },
            boxMin: a => { a.solids.find(p => p.k === 'box').min[2] -= 1; }, yboxYaw: a => { a.solids.find(p => p.k === 'ybox').yaw += 0.01; }, yboxHalf: a => { a.solids.find(p => p.k === 'ybox').half[0] += 1; },
            cylR: a => { a.solids.find(p => p.k === 'cyl').r += 1; }, sphC: a => { a.solids.find(p => p.k === 'sph').c[1] += 1; }, material: a => { const p = a.solids.find(q => q.id === 'pc'); p.m = p.m === 2 ? 1 : 2; },
            solidId: a => { a.solids[3].id += 'x'; }, solidGone: a => { a.solids.pop(); }, solidOrder: a => { [a.solids[0], a.solids[1]] = [a.solids[1], a.solids[0]]; },
            flagY: a => { a.flags[1].y += 1; }, startsBack: a => { a.starts.back += 1; }, respawn: a => { a.respawn.radius += 1; }, bounds: a => { a.bounds.x -= 1; }, caution: a => { a.caution += 1; },
            softInset: a => { a.softInset += 1; }, floor: a => { a.floor -= 1; }, ceiling: a => { a.ceiling += 1; }, groundMargin: a => { a.groundMargin += 1; }, patrolY: a => { a.patrolY += 1; }, pickup: a => { a.pickup.above += 1; },
            commitR: a => { a.routes.attack.commitR += 1; }, routeNode: a => { a.routes.paths[0].nodes[0].y += 1; }, lastRouteNode: a => { a.routes.paths.at(-1).nodes.at(-1).z += 1; },
            gateArc: a => { a.routes.paths.find(r => r.id === 'red.blade').nodes[2].gate.arc += 0.1; }, gateHold: a => { a.routes.paths.find(r => r.id === 'blue.blade').nodes[2].gate.hold.r += 1; },
            passageTag: a => { delete a.routes.paths.find(r => r.id === 'red.underDesk').nodes[5].passage; }, routeTeam: a => { a.routes.paths[0].team = 1; },
            huntNode: a => { a.routes.hunt.nodes[0].x += 1; }, defendNode: a => { a.routes.defend.nodes[1][3].z += 1; },
            passageExit: a => { a.passages[0].exits[1][0] += 1; }, passageBox: a => { a.passages.at(-1).box.max[1] += 1; }, passageRouted: a => { a.passages[2].routed = true; },
            landingR: a => { a.landings[0].r += 1; }, landingY: a => { a.landings.at(-1).y += 1; }, approachNode: a => { a.landings[4].approach[2][1] += 1; }, approachGone: a => { a.landings.at(-1).approach.pop(); },
        };
        const hashes = Object.entries(edits).map(([name, edit]) => [name, hash(variant(edit))]), unseen = hashes.filter(([, v]) => v === h || !/^[0-9a-f]{8}$/.test(v ?? '')).map(([name]) => name);
        // numbers count to two decimals, the manifest hash's own rule: another engine's last bit of a sine does not change it,
        // nor does a zero that came out a hair below zero
        const noise = hash(variant(a => { const p = a.solids.find(q => q.k === 'ybox'); p.yaw += 1e-12; p.c[0] += 1e-9; a.fan.c[1] -= 1e-9; a.fan.phase -= 1e-12; a.fan.c[0] = -0; }));
        check('arenaHashStable', /^[0-9a-f]{8}$/.test(h) && again === h && copy === h && moved !== h && /^[0-9a-f]{8}$/.test(moved) && unseen.length === 0 && new Set(hashes.map(([, v]) => v)).size === hashes.length
            && noise === h && hash(I) !== h && /^[0-9a-f]{8}$/.test(hash(I)) && wire(B)?.hash === h,
        { hash: h ?? null, moved: moved ?? null, edits: hashes.length, unseen, islands: hash(I) ?? null });
    });

    guard('keepOutAuthored', () => {
        // RESEARCH Pitfall 5: an authored arena has no keepOut radius and places no bases — no site, never one with r undefined
        const bed = keepOutSites(B), isl = keepOutSites(I), page = keepOutSites(arenaFor(MODES.ctf)), rot = keepOutSites(arenaFor(MODES.rotation));
        const disks = list => list.length === 2 && list.every((d, t) => d.x === I.flags[t].x && d.z === I.flags[t].z && d.r === 400);
        check('keepOutAuthored', Array.isArray(bed) && bed.length === 0 && keepOutSites(arenaFor(MODES.ctf, { map: 'bedroom' })).length === 0 && keepOutSites({ ...B }).length === 0
            && disks(isl) && disks(page) && disks(rot) && keepOutSites(null).length === 0 && keepOutSites(undefined).length === 0 && B.keepOut === undefined,
        { bedroom: bed, islands: isl });
    });
}

// --- Phase 8, plan 01: the bedroom arena's authored world ---------------------------------------------------------
{
    const B = ARENAS.bedroom;

    {   // bedroomArenaRow: the second arena row — authored, solid, no caution band: inside is safe, past the bounds is out —
        // and capture the flag still plays on the islands
        const row = B.authored === true && B.solid === true && B.caution === 0 && zoneOf(B, 0, 0) === 'safe' && zoneOf(B, 413, 0) === 'out' && arenaFor(MODES.ctf) === ARENAS.islands;
        check('bedroomArenaRow', row && B.id === 'bedroom' && zoneOf(B, 412, 825) === 'safe' && zoneOf(B, 0, 825.01) === 'out' && !arenaOutsideSoft(B, 0, 0) && Object.isFrozen(B)
            && ARENAS.islands.authored === undefined && ARENAS.islands.solid === undefined,
        { authored: B.authored, solid: B.solid, caution: B.caution, zones: [zoneOf(B, 0, 0), zoneOf(B, 413, 0)], ctf: arenaFor(MODES.ctf)?.id });
    }

    {   // bedroomRoomRuns: a 5 v 5 of server bots over the authored world for 10 s. The world is ready with no manifest;
        // every pose stays finite; and the solid kill holds for every bot on every step: no living bot's centre is ever
        // inside a hard solid, a bot that goes down by itself went down on a solid the data names, and such a death is a
        // crash. Whether a bot survives, and what it dies of, is not asserted here: the furniture's toll is measured by
        // bedroomBotsFlyTheRoom (plan 02), where the brain has the room's volume
        const events = [], world = bedroomWorld(), rng = mulberry32(7);
        const sim = createRoomSim({ world, rng, arena: B, onEvent: ev => events.push(ev) });
        const director = createBotDirector(sim, rng, { arena: B });
        director.sync([0, 0], 0);
        const added = sim.bots.size, known = new Set(['room', 'fan', 'fan.hub', 'fan.rod', ...B.solids.map(p => p.id)]);
        let allFinite = true, inside = 0, respawns = 0;
        const stuck = [];
        for (let i = 0; i < 600; i++) {
            sim.step(1);
            for (const b of sim.bots.values()) {
                allFinite &&= finitePose(b);
                if (!b.alive) continue;
                const p = b.ace.group.position, out = {};
                if (world.solids.hit(p.x, p.y, p.z, 1, world.toEpoch(sim.clock), out) === 2) { inside++; if (stuck.length < 5) stuck.push([b.id, i, out.id]); }
            }
            const up = living(sim).length;
            director.tick(sim.clock);
            respawns += living(sim).length - up;
        }
        const downs = events.filter(ev => ev.type === 'botDown'), onSolid = downs.filter(ev => 'solid' in ev);
        const named = onSolid.every(ev => typeof ev.solid === 'string' && known.has(ev.solid) && ev.crash === true && ev.by === null && !('col' in ev));
        const alone = downs.filter(ev => (ev.by === null || ev.by === undefined) && !('col' in ev)), aloneOk = alone.every(ev => ev.crash === true && typeof ev.solid === 'string');
        const by = {};
        for (const ev of onSolid) by[ev.solid] = (by[ev.solid] ?? 0) + 1;
        check('bedroomRoomRuns', added === 10 && allFinite && sim.world.ready === true && sim.world.authored === true && sim.world === world && inside === 0 && named && aloneOk
            && sim.frame === 600 && typeof sim.adapter.heightAt(0, 0) === 'number' && sim.adapter.heightAt(0, 700) === groundLevel,
        { added, allFinite, inside, stuck, downs: downs.length, onSolid: onSolid.length, bySolid: by, shotOrRammed: downs.length - alone.length, respawns, living: living(sim).length });
    }
}

// --- Phase 8, plan 02: bots and bot weapons play by the solids (D-05, D-06, D-08, D-10) ------------------------------
{
    const B = ARENAS.bedroom, HEAD_X = [0, Math.SQRT1_2, 0, Math.SQRT1_2], HEAD_Z = [0, 0, 0, 1]; // noses along +X and +Z
    const r1 = v => +v.toFixed(1);
    /** A bedroom room sim over the real authored world, no bot in it yet: { sim, world, events, rng }. */
    const bedroom = seed => {
        const events = [], world = bedroomWorld(), rng = mulberry32(seed);
        return { sim: createRoomSim({ world, rng, arena: B, onEvent: ev => events.push(ev) }), world, events, rng };
    };
    /** Whether every point of `points` is in the room's free air (1 u clear of every solid and of the shell). */
    const freeAir = (world, ...points) => points.every(p => world.solids.hit(p[0], p[1], p[2], 1, 0) === 0);
    /** A human (id 1, team 0) holding still at `at` for 10 s of server time: a pose ring the hit window can read at every step of a check. */
    const still = at => ({ id: 1, team: 0, alive: true, posed: true, graceUntil: -Infinity, flareUntil: -Infinity, position: new Vector3(...at),
        history: [0, 10000].map(t => ({ t, x: at[0], y: at[1], z: at[2], vx: 0, vy: 0, vz: 0 })) });
    /** What a missile is launched from: a body at `at` with its nose along q, on team 1. */
    const shooter = (at, q) => {
        const group = new Object3D();
        group.position.set(...at);
        group.quaternion.set(...q);
        group.updateMatrixWorld(true);
        return { id: 'b9', callsign: 'Shooter', team: 1, group };
    };
    const playerHits = events => events.filter(e => e.type === 'playerHit');
    /**
     * A team-1 bullet from `from` at `v` units a frame against a still human at `at`, flown by `combat` until it is spent
     * (at most 200 steps): { steps, end (where it was when it went), left, hits }.
     */
    function flyBullet(combat, events, from, v, at) {
        const p = new Vector3(...from), humans = new Map([[1, still(at)]]);
        combat.bullets.push({ bot: 'b9', name: 'Shooter', team: 1, p, prev: p.clone(), v: new Vector3(...v), life: 200, dmg: 5 });
        let steps = 0;
        while (combat.bullets.length && steps < 200) combat.step(1, 1000 + ++steps * STEP_MS, humans, new Map());
        return { steps, end: [r1(p.x), r1(p.y), r1(p.z)], left: combat.bullets.length, hits: playerHits(events).length };
    }
    /** The same bullet in a combat that knows no solids (the islands): the control that shows the shot would land. */
    const openBullet = (from, v, at) => { const events = []; return flyBullet(createCombat({ rng: mulberry32(1), onEvent: e => events.push(e) }), events, from, v, at); };

    {   // bedroomBulletStopsOnDesk: a bot's bullet at a human who ducked under the desk is spent on the desk's end panel —
        // ducking under the desk is cover (D-08). The same bullet with no solids in the way lands
        const from = [-300, 100, 700], at = [-100, 100, 700], v = [2.6, 0, 0], { sim, world, events } = bedroom(1);
        const desk = flyBullet(sim.combat, events, from, v, at), open = openBullet(from, v, at);
        check('bedroomBulletStopsOnDesk', freeAir(world, from, at) && desk.hits === 0 && desk.left === 0 && desk.end[0] > -231.5 && desk.end[0] < -228 // spent in the step that reached the panel's face (x −231)
            && open.hits === 1 && desk.steps < open.steps, { desk, open });
    }

    {   // bedroomBulletStopsOnBedding: soft furniture stops a bullet too (D-08) — fired straight down from over the bed at a
        // human in the gap under it, it is spent on the mattress's top (y 115), above the hard frame
        const from = [0, 200, -594], at = [0, -10, -594], v = [0, -2.6, 0], { sim, world, events } = bedroom(1);
        const bed = flyBullet(sim.combat, events, from, v, at), open = openBullet(from, v, at);
        check('bedroomBulletStopsOnBedding', freeAir(world, from, at) && bed.hits === 0 && bed.left === 0 && bed.end[1] > 112 && bed.end[1] < 115.5
            && open.hits === 1 && bed.steps < open.steps, { bed, open });
    }

    {   // bedroomMissileBurstsOnDesk: a bot's missile whose path crosses the desk's end panel is gone there — a burst on the
        // furniture, long before its fuel is out, and no hit on the human behind it. With no solids the same missile lands
        const from = [-340, 100, 700], at = [-100, 100, 700];
        const fly = (combat, events) => {
            const humans = new Map([[1, still(at)]]), m = combat.spawnMissile(shooter(from, HEAD_X), 1, { id: 1 });
            let steps = 0;
            while (combat.missiles().length && steps < 400) combat.step(1, 1000 + ++steps * STEP_MS, humans, new Map());
            return { steps, end: [r1(m.position.x), r1(m.position.y), r1(m.position.z)], life: Math.round(m.life), flying: combat.missiles().length, hits: playerHits(events).map(e => e.w) };
        };
        const { sim, world, events } = bedroom(1), desk = fly(sim.combat, events);
        const openEvents = [], open = fly(createCombat({ rng: mulberry32(1), onEvent: e => openEvents.push(e) }), openEvents);
        check('bedroomMissileBurstsOnDesk', freeAir(world, from, at) && desk.hits.length === 0 && desk.flying === 0 && desk.end[0] > -237 && desk.end[0] < -228 && desk.life > 250
            && open.hits.join() === 'missile', { desk, open });
    }

    {   // bedroomMissileLosesLock: a bot's missile homing on a target in the open strip west of the desk keeps its lock; the
        // target then goes under the desk, behind the end panel as the missile sees it, and the lock is gone within 30 steps
        const { sim, world } = bedroom(1), open = [-374, 100, 780], hidden = [-100, 100, 700];
        const target = sim.addBot({ name: 'Target', team: 0, tierName: 'easy', p: open, q: HEAD_Z, rally: false, farms: false });
        const m = sim.combat.spawnMissile(shooter([-380, 100, 540], HEAD_Z), 1, { id: target.id });
        let steps = 0;
        const run = n => { for (let i = 0; i < n && sim.combat.missiles().length; i++) sim.combat.step(1, 1000 + ++steps * STEP_MS, sim.humans, sim.bots); };
        run(10);
        const before = { decoyed: m.decoyed, flying: sim.combat.missiles().length, at: [r1(m.position.x), r1(m.position.y), r1(m.position.z)] };
        target.ace.group.position.set(...hidden);
        const cover = {}, mp = m.position;
        world.solids.segment(mp.x, mp.y, mp.z, hidden[0], hidden[1], hidden[2], 1, 0, cover); // the engine's own answer: what stands between the two
        let lostAt = -1;
        for (let i = 1; i <= 30 && lostAt < 0; i++) { run(1); if (m.decoyed) lostAt = i; }
        check('bedroomMissileLosesLock', freeAir(world, open, hidden) && before.decoyed === false && before.flying === 1 && cover.id === 'desk.leftPanel'
            && lostAt >= 1 && lostAt <= 30 && target.alive && target.ace.hp === target.ace.maxHp, { before, cover: cover.id ?? null, lostAt, hp: target.ace.hp });
    }

    {   // bedroomGhostStopsOnDesk: the ghost of a player's missile (what a bot's brain sees coming, D-14) is gone where its
        // path meets the desk's end panel; with no solids the same ghost flies on to the bot under the desk
        const from = [-340, 100, 700], at = [-100, 100, 700];
        const fly = (combat, bots, id) => {
            const g = combat.playerMissile(1, from, [1, 0, 0], id), p = g.position;
            let steps = 0;
            while (combat.ghosts.length && steps < 400) combat.step(1, 1000 + ++steps * STEP_MS, new Map(), bots);
            return { steps, end: [r1(p.x), r1(p.y), r1(p.z)], left: combat.ghosts.length };
        };
        const { sim, world } = bedroom(1), bot = sim.addBot({ name: 'Target', team: 1, tierName: 'easy', p: at, q: HEAD_X, rally: false, farms: false });
        const desk = fly(sim.combat, sim.bots, bot.id);
        const open = fly(createCombat({ rng: mulberry32(1) }), new Map([['b1', { id: 'b1', alive: true, ace: { group: { position: new Vector3(...at) }, wpn: { flareTimer: 0 } } }]]), 'b1');
        check('bedroomGhostStopsOnDesk', freeAir(world, from, at) && desk.left === 0 && desk.end[0] > -236 && desk.end[0] < -227 && bot.alive
            && open.left === 0 && open.end[0] > -120 && desk.steps < open.steps, { desk, open });
    }

    {   // bedroomBotsFlyTheRoom: ten bots in the bedroom for 30 s. Every pose finite; no living bot above the room's altitude
        // limit or under the floor's; the ceiling hook is live (before it the brain held every bot under y 148); and the
        // furniture's toll alone is small: at most 4 of the downs name a solid. Downs by another bot's fire and mid-air
        // collisions are not counted and no survivor count is asserted — the two teams meet and fight in the middle
        const { sim, events, rng } = bedroom(7), director = createBotDirector(sim, rng, { arena: B });
        director.sync([0, 0], 0);
        const added = sim.bots.size;
        let allFinite = true, high = 0, low = 0, top = -Infinity;
        for (let i = 0; i < 1800; i++) {
            sim.step(1);
            for (const b of sim.bots.values()) {
                allFinite &&= finitePose(b);
                if (!b.alive) continue;
                const y = b.ace.group.position.y;
                if (y > B.ceiling - 2 + 1e-9) high++;
                if (y < groundLevel + 1.5) low++;
                if (y > top) top = y;
            }
        }
        const downs = events.filter(ev => ev.type === 'botDown'), onSolid = downs.filter(ev => typeof ev.solid === 'string'), bySolid = {};
        for (const ev of onSolid) bySolid[ev.solid] = (bySolid[ev.solid] ?? 0) + 1;
        check('bedroomBotsFlyTheRoom', added === 10 && allFinite && high === 0 && low === 0 && top > 300 && onSolid.length <= 4 && sim.adapter.volume?.ceiling === B.ceiling,
            { added, allFinite, high, low, top: r1(top), downs: downs.length, onSolid: onSolid.length, bySolid, midAir: downs.filter(ev => 'col' in ev).length,
                shot: downs.filter(ev => ev.by != null).length, living: living(sim).length });
    }

    {   // bedroomAcquireNeedsLineOfSight: a bot 150 u from an enemy bot with the desk's end panel between them does not take it
        // as its target in 60 steps; with open air between them, at the same distance, it does (D-08: furniture is cover)
        const duel = (a, e) => {
            const { sim, world } = bedroom(5);
            const seeker = sim.addBot({ name: 'Seeker', team: 1, tierName: 'hard', p: a, q: HEAD_X, rally: false, farms: false });
            const enemy = sim.addBot({ name: 'Enemy', team: 0, tierName: 'easy', p: e, q: HEAD_X, rally: false, farms: false });
            seeker.ace.ai.waypoint = new Vector3(a[0] + 400, a[1], a[2]); // both hold their heading: a leg far ahead (a steering target only)
            enemy.ace.ai.waypoint = new Vector3(e[0] + 400, e[1], e[2]);
            const cover = {};
            world.solids.segment(a[0], a[1], a[2], e[0], e[1], e[2], 1, 0, cover);
            let heldAt = -1;
            for (let i = 1; i <= 60; i++) { sim.step(1); if (heldAt < 0 && seeker.ace.ai.targetId === enemy.id) heldAt = i; }
            return { heldAt, cover: cover.id ?? null, dist: Math.hypot(a[0] - e[0], a[1] - e[1], a[2] - e[2]), alive: seeker.alive && enemy.alive, free: freeAir(world, a, e) };
        };
        const behind = duel([-340, 100, 700], [-190, 100, 700]), open = duel([-300, 300, 300], [-150, 300, 300]);
        check('bedroomAcquireNeedsLineOfSight', behind.free && open.free && behind.dist === 150 && open.dist === 150 && behind.cover === 'desk.leftPanel' && open.cover === null
            && behind.alive && open.alive && behind.heldAt === -1 && open.heldAt >= 1, { behind, open });
    }

    // --- Task 3: what a solid does to a bot — the fan on server time, bedding, a hard thing -----------------------
    // These three fly a bot INTO a solid on purpose, which the room's volume exists to prevent, so each takes the brain's
    // steering aids out of its own sim, as the tracer of tests/solids.mjs does: the arena's turn-back line and the solids'
    // avoidance. Its rally point lies more than 260 u beyond the surface it is flown into (a rally is dropped within 250 u,
    // and a waypoint is only a steering target: it may lie inside or behind the solid).
    const HEAD_SOUTH = [0, 1, 0, 0]; // nose along −Z
    /** A bedroom room of one hand-placed rallying bot with no steering aids: { sim, world, bot, events }. */
    const flownInto = ({ p, q, to, epochAt = 0, seed = 1 }) => {
        const events = [], world = bedroomWorld({ epochAt });
        const sim = createRoomSim({ world, rng: mulberry32(seed), arena: B, onEvent: ev => events.push(ev) });
        delete sim.adapter.arena;
        sim.adapter.volume.avoid = () => {};
        const bot = sim.addBot({ name: 'Probe', team: 0, tierName: 'medium', p, q, rally: true, waypoint: new Vector3(...to), farms: false, quiet: true });
        return { sim, world, bot, events };
    };
    /** The engine's own answer for a bot's contact shape at epoch time tMs: [kind, id] for its centre and its two wingtips. */
    const shapeHits = (world, bot, tMs) => {
        const p = bot.ace.group.position, w = new Vector3(1, 0, 0).applyQuaternion(bot.ace.group.quaternion).multiplyScalar(SOLID_WING_OUT);
        return [[0, SOLID_BOT_R], [1, SOLID_WING_R], [-1, SOLID_WING_R]].map(([side, r]) => {
            const out = {}, kind = world.solids.hit(p.x + w.x * side, p.y + w.y * side, p.z + w.z * side, r, tMs, out);
            return [kind, kind ? out.id : null];
        });
    };

    {   // bedroomFanKillsOnTime (D-07): a bot flown level across the fan's disc at the blades' height goes down on a blade, on
        // the very step the engine — asked at world.toEpoch(that step's stamp) — says a blade is in its contact shape, and on
        // no step before. Half a blade pitch later in epoch time (an eighth of a turn: 1125 ms) the same flight dies on
        // another step: the fan follows the epoch, not the sim's frame count
        const flight = epochAt => {
            const { sim, world, bot, events } = flownInto({ p: [0, 660, -205], q: HEAD_Z, to: [0, 660, 400], epochAt });
            let frame = -1, early = 0, onBlade = false;
            for (let i = 1; i <= 400 && frame < 0; i++) {
                const stamp = i * STEP_MS;
                sim.step(1, stamp);
                const hits = shapeHits(world, bot, world.toEpoch(stamp));
                if (bot.alive) { if (hits.some(([kind]) => kind !== 0)) early++; continue; }
                frame = i;
                onBlade = hits.some(([kind, id]) => kind === 2 && id === 'fan');
            }
            const p = bot.ace.group.position;
            return { frame, early, onBlade, solid: events[0]?.solid ?? null, crash: events[0]?.crash === true, events: events.length, at: [r1(p.x), r1(p.y), r1(p.z)],
                rho: r1(Math.hypot(p.x - B.fan.c[0], p.z - B.fan.c[2])), angle: +world.solids.fanAngle(world.toEpoch(frame * STEP_MS)).toFixed(3) };
        };
        const a = flight(0), b = flight(B.fan.periodMs / 8), again = flight(0);
        const died = r => r.frame > 0 && r.events === 1 && r.solid === 'fan' && r.crash && r.onBlade && r.early === 0 && r.rho > B.fan.hub && r.rho <= B.fan.tip + SOLID_WING_OUT + SOLID_WING_R;
        check('bedroomFanKillsOnTime', died(a) && died(b) && a.frame !== b.frame && again.frame === a.frame && B.fan.periodMs / 8 === 1125, { epoch0: a, epoch1125: b });
    }

    {   // bedroomSoftBedding (D-06): a bot flown into the mattress's north face is not downed. At the first contact it loses
        // exactly SOFT_HP, is pushed out of the bedding and slowed to SOFT_SLOW × its speed; it keeps pressing in and keeps
        // touching, and loses SOFT_HP again no sooner than SOFT_CD frames after the last time — never more often. Left
        // there, the bedding wears it down: it goes down on the mattress, a crash and nobody's kill
        const { sim, world, bot, events } = flownInto({ p: [-100, 90, -300], q: HEAD_SOUTH, to: [-100, 90, -700] });
        const ace = bot.ace, hp0 = ace.hp, costs = []; // [frame, HP lost]
        const pushedTo = B.solids.find(s => s.id === 'bed.mattress').max[2] + SOLID_BOT_R + 0.5; // where a touch leaves its centre: 0.5 u clear of the face
        let first = null, touches = 0, clear = true;
        for (let i = 1; i <= 400 && (first === null || i < first.frame + 150); i++) {
            const hp = ace.hp, speed = ace.fl.speed;
            sim.step(1, i * STEP_MS);
            const touched = Math.abs(ace.group.position.z - pushedTo) < 1e-9; // flying in, it only ever ends a step there by being pushed out
            if (touched) touches++;
            if (bot.alive && shapeHits(world, bot, world.toEpoch(sim.clock)).some(([kind]) => kind !== 0)) clear = false; // after every step it is out of the bedding
            if (ace.hp !== hp) costs.push([i, hp - ace.hp]);
            if (touched && first === null) first = { frame: i, lost: hp - ace.hp, speedBefore: speed, speedAfter: ace.fl.speed, softHits: bot.softHits, z: r1(ace.group.position.z), events: events.length };
        }
        const gaps = costs.slice(1).map(([f], k) => f - costs[k][0]), window = { alive: bot.alive, events: events.length, softHits: bot.softHits, hp: ace.hp };
        let frames = sim.frame;
        while (bot.alive && frames < 3000) sim.step(1, ++frames * STEP_MS); // left pressing into the bedding
        const end = events[0] ?? null;
        check('bedroomSoftBedding', first !== null && first.lost === SOFT_HP && first.softHits === 1 && first.events === 0 && first.speedAfter <= SOFT_SLOW * first.speedBefore + 1e-12
            && first.z > -363 && first.z < -350 && clear && costs.length >= 2 && costs.every(([, lost]) => lost === SOFT_HP) && gaps.every(g => g >= SOFT_CD) && gaps[0] < 2 * SOFT_CD
            && touches > costs.length && window.alive && window.events === 0 && window.softHits === costs.length && window.hp === hp0 - SOFT_HP * costs.length
            && events.length === 1 && end.type === 'botDown' && end.solid === 'bed.mattress' && end.crash === true && end.by === null && bot.softHits === Math.ceil(hp0 / SOFT_HP),
        { first, costs: costs.map(([f]) => f), gaps, touches, clear, window, end, downAt: sim.frame, softHits: bot.softHits });
    }

    {   // bedroomHardIsDeath (D-06): the same flight into something hard — the bed's headboard — is a crash at once
        const { sim, bot, events } = flownInto({ p: [-100, 200, -550], q: HEAD_SOUTH, to: [-100, 200, -1100] });
        let frame = -1;
        for (let i = 1; i <= 600 && frame < 0; i++) { sim.step(1, i * STEP_MS); if (!bot.alive) frame = i; }
        const ev = events[0] ?? null, p = bot.ace.group.position;
        check('bedroomHardIsDeath', frame > 0 && events.length === 1 && ev.type === 'botDown' && ev.solid === 'bed.headboard' && ev.crash === true && ev.by === null && !('col' in ev)
            && bot.softHits === 0 && p.z > -800 && p.z < -790 && Math.abs(p.y - 200) < 10, { frame, at: [r1(p.x), r1(p.y), r1(p.z)], event: ev, softHits: bot.softHits });
    }
}

// --- Phase 8, plan 03: the flag engine reads the surfaces (CTF-01, CTF-03) --------------------------------------------
// Two rules, both inert on the islands: a pole stands on the surface its site names (site.y: the bed's top, the desk's),
// and a released flag comes to rest on the highest surface at or below the height it is let go at (heightAt's third
// argument; the authored world answers its floorAt). Where a flag may settle — the marked landing spots — is plan 04.
{
    const B = ARENAS.bedroom, plane = (key, team, p, alive = true) => ({ key, team, p, alive });
    /** A point in the pickup cylinder of flag `team`: on its pole's axis at its cloth's height. */
    const atPole = (f, team) => [f.flags[team].pole.x, f.flags[team].pole.top - FLAG.clothH / 2, f.flags[team].pole.z];
    /**
     * Blue's flag taken at its pole by Red's p1, flown to `p`, and let go there: the carrier is not alive in the next step,
     * so the missing-carrier rule releases the flag where it was. → { events of that step, the Blue flag's snapshot }
     */
    const releaseAt = (f, p) => {
        f.step(50, [plane('p1', 0, atPole(f, 1))]);
        f.step(50, [plane('p1', 0, p)]);
        const events = f.step(50, [plane('p1', 0, p, false)]);
        return { events, flag: f.snapshot().flags[1] };
    };
    /** Step in 50 ms slices until Blue's flag is no longer falling → where it lies. */
    const land = f => { for (let ms = 0; f.flags[1].state === 'falling' && ms < 60000; ms += 50) f.step(50, []); return { state: f.flags[1].state, p: [...f.flags[1].p] }; };

    {   // bedroomPolesOnSurfaces: handed the authored world's heightAt unbound, as the spike hands it, the engine stands each
        // pole on the surface its site names — the bedding (115), the desk top (247) — not on the room's floor under them
        const world = bedroomWorld(), f = createFlags({ arena: B, heightAt: world.heightAt });
        const poles = f.flags.map(g => g.pole), home = f.flags.every(g => g.state === 'home' && g.p[0] === g.pole.x && g.p[2] === g.pole.z && g.p[1] === +(g.pole.top - FLAG.clothH / 2).toFixed(2));
        check('bedroomPolesOnSurfaces', poles[0].base === B.flags[0].y && poles[1].base === B.flags[1].y && poles[0].base === 115 && poles[1].base === 247
            && poles.every(p => p.top === p.base + FLAG.pole + 6) && home && world.heightAt(B.flags[0].x, B.flags[0].z) === groundLevel
            && poles.every(p => p.base === world.heightAt(p.x, p.z, B.ceiling) && insideCylinder(B, p, [p.x, Math.min(B.starts.y, p.top + B.pickup.above - 10), p.z])),
        { poles, flags: f.snapshot().flags, floorUnder: world.heightAt(B.flags[0].x, B.flags[0].z) });
    }

    {   // bedroomFlagFallFloor: a released flag falls to the highest surface at or below the height it was let go at — onto the
        // bedding from over the bed, onto the floor from the gap under the desk (the desk top above it is not its floor), onto
        // the desk (or what stands on it) from over the desk. The row is copied without its landing spots, so this check
        // stays on the fall-floor rule alone when plan 04 adds them
        const row = { ...B, landings: undefined }, world = bedroomWorld(), mk = () => createFlags({ arena: row, heightAt: world.heightAt });
        const bedF = mk(), bed = releaseAt(bedF, [60, 300, -650]), bedDown = land(bedF);
        const under = releaseAt(mk(), [0, 100, 700]), over = releaseAt(mk(), [0, 400, 700]);
        const falls = r => r.events.length === 1 && r.events[0].type === 'drop' && r.events[0].team === 1 && r.events[0].by === 'p1' && r.flag.state === 'falling';
        check('bedroomFlagFallFloor', falls(bed) && JSON.stringify(bed.flag.p0) === '[60,300,-650]' && bed.flag.floor === 116 && bedDown.state === 'ground' && bedDown.p[1] === 116 && bedDown.p[0] === 60 && bedDown.p[2] === -650
            && falls(under) && under.flag.floor === +(waterLevel + 1).toFixed(2) && under.flag.floor === -48.5 && JSON.stringify(under.flag.p0) === '[0,100,700]'
            && falls(over) && over.flag.floor === world.heightAt(0, 700, 400) + 1 && over.flag.floor >= 248 && world.heightAt(0, 700) === groundLevel,
        { bed: bed.flag, bedDown, under: under.flag, over: over.flag, deskSurfaceThere: world.heightAt(0, 700, 400) });
    }

    {   // islandsFlagsUnchanged: no islands site names a surface, so the islands poles stand where the terrain puts them, a
        // released flag's floor is the terrain's (the world's heightAt ignores a third argument) and one let go beyond the
        // caution line is home at once — the engine's old path, byte for byte (the islands md5 gate holds the whole report)
        const A = ARENAS.islands, world = hillyWorld(), f = createFlags({ arena: A, heightAt: world.heightAt });
        const bases = f.flags.map((g, team) => [g.pole.base, flagPole(A, team, world.heightAt(A.flags[team].x, A.flags[team].z)).base]);
        const open = releaseAt(f, [100, 60, 100]);
        const g = createFlags({ arena: A, heightAt: world.heightAt }), out = releaseAt(g, [A.bounds.x - A.caution + 1, 60, 0]);
        const twoArgs = world.heightAt(100, 100, 5) === world.heightAt(100, 100) && world.heightAt(0, -1200, 999) === world.heightAt(0, -1200);
        check('islandsFlagsUnchanged', A.flags.every(s => s.y === undefined) && bases.every(([got, want]) => got === want) && twoArgs
            && open.events.length === 1 && open.events[0].type === 'drop' && open.flag.state === 'falling' && open.flag.floor === +(waterLevel + 1).toFixed(2) && open.flag.p0[0] === 100 && open.flag.p0[2] === 100
            && out.events.length === 1 && out.events[0].type === 'return' && out.events[0].reason === 'outside' && out.events[0].by === null && out.flag.state === 'home',
        { siteYs: A.flags.map(s => s.y ?? null), bases, open: open.flag, outside: out.events });
    }
}

// --- Phase 8, plan 03: the room's routes, flown end to end (D-10, D-11, D-23) -----------------------------------------
// One bot alone in the bedroom with the real flag engine and objective layer: the routes as data, the layer that flies
// them and the room they are flown in, with nobody to fight. What the bots make of them against each other is measured by
// tests/ctf-balance.mjs --map bedroom; how each behaviour holds under pressure is plan 04's.
{
    const B = ARENAS.bedroom, fan = B.fan;
    /**
     * A lone medium attacker of `team` on attack route k (0 the open one, 1 through the fan, 2 through its passage), from
     * its team's start until it has scored or `seconds` are up. `epochAt` turns the fan to another moment of its round.
     * → { path, pickup (s), capture (s), down (the botDown event, or null), inside: ids of the passages it was in,
     *     cross: where it went through the fan's blade plane on that route [x, z, distance from the hub] }
     */
    function soloRun(team, k, { epochAt = 0, seconds = 150 } = {}) {
        const events = [], world = bedroomWorld({ epochAt }), sim = createRoomSim({ world, rng: mulberry32(1), arena: B, onEvent: ev => events.push(ev) });
        const flags = createFlags({ arena: B, heightAt: world.heightAt }), objective = createObjective({ arena: B, flags, sim });
        sim.setObjective(objective);
        const spawn = arenaSpawn(B, team, 2), bot = sim.addBot({ name: 'Solo', team, tierName: 'medium', p: spawn.p, q: spawn.q, rally: false, patrol: arenaPatrol(B, team, 'hunt'), farms: false, role: 'attack' });
        for (let i = 0; i < k; i++) { objective.think(bot, sim.frame); sim.downBot(bot.id); sim.respawnBot(bot.id, spawn); } // each life flies the next route
        events.length = 0;
        const out = { path: null, pickup: null, capture: null, down: null, inside: new Set(), cross: null };
        let y0 = spawn.p[1];
        for (let i = 0; i < seconds * 60 && bot.alive && out.capture === null; i++) {
            const p = bot.ace.group.position;
            if (i % 3 === 0) for (const ev of flags.step(50, [{ key: bot.id, team, p: [p.x, p.y, p.z], alive: true }])) {
                objective.onFlagEvent(ev);
                if (ev.type === 'pickup') out.pickup = +(i / 60).toFixed(1);
                if (ev.type === 'capture') out.capture = +(i / 60).toFixed(1);
            }
            sim.step(1);
            if (i === 60) out.path = objective.pathOf(bot.id);
            for (const g of B.passages) if ([0, 1, 2].every(a => [p.x, p.y, p.z][a] >= g.box.min[a] && [p.x, p.y, p.z][a] <= g.box.max[a])) out.inside.add(g.id);
            if (out.pickup === null && (y0 - fan.c[1]) * (p.y - fan.c[1]) < 0) { const rho = Math.hypot(p.x - fan.c[0], p.z - fan.c[2]); if (rho <= fan.tip) out.cross = [Math.round(p.x), Math.round(p.z), Math.round(rho)]; }
            y0 = p.y;
        }
        out.down = events.find(e => e.type === 'botDown') ?? null;
        out.inside = [...out.inside];
        return out;
    }

    {   // bedroomRoutesFlownSolo: each team's three attack routes and its carry route are flyable as authored — the bot takes
        // the enemy flag and brings it home on every one of them, without touching anything; the passage route goes through
        // its passage (under the desk for Red, under the bed for Blue: D-10), the blade route through the fan's disc
        // between the hub and the tips (D-23), the open route through neither
        const runs = [0, 1].flatMap(team => [0, 1, 2].map(k => ({ team, k, ...soloRun(team, k) })));
        const want = [['red.open', null], ['red.blade', null], ['red.underDesk', 'underDesk'], ['blue.open', null], ['blue.blade', null], ['blue.underBed', 'underBed']];
        const ok = runs.every((r, i) => r.path === want[i][0] && r.down === null && r.pickup !== null && r.capture !== null && r.capture > r.pickup
            && (want[i][1] ? r.inside.includes(want[i][1]) : r.inside.length === 0)
            && (r.k === 1 ? r.cross !== null && r.cross[2] > fan.hub + 19 && r.cross[2] < fan.tip : r.cross === null));
        check('bedroomRoutesFlownSolo', ok, runs.map(r => ({ path: r.path, pickup: r.pickup, capture: r.capture, inside: r.inside, cross: r.cross, down: r.down?.solid ?? (r.down ? 'down' : null) })));
    }

    {   // bedroomFanGateTimes (D-11, D-23): the blade route flown at eight moments of the fan's round, for both teams. Every
        // pass goes through the disc and none ends on a blade; the place it is made moves with the fan's angle — the bot
        // picks where on the gate's arc no blade is due — and stays on the gate's ring and within its arc
        const eighth = fan.periodMs / fan.blades / 8, runs = [0, 1].flatMap(team => Array.from({ length: 8 }, (_, i) => ({ team, epochAt: Math.round(i * eighth), ...soloRun(team, 1, { epochAt: Math.round(i * eighth) }) })));
        const gates = [0, 1].map(team => B.routes.paths.find(p => p.team === team && p.nodes.some(n => n.gate)).nodes.find(n => n.gate));
        const places = [0, 1].map(team => runs.filter(r => r.team === team && r.cross).map(r => r.cross));
        const onRing = runs.every(r => { const g = gates[r.team], rho = Math.hypot(g.x - fan.c[0], g.z - fan.c[2]); if (!r.cross) return false;
            const turn = Math.atan2(r.cross[0] - fan.c[0], r.cross[1] - fan.c[2]) - Math.atan2(g.x - fan.c[0], g.z - fan.c[2]), wrapped = Math.atan2(Math.sin(turn), Math.cos(turn));
            return Math.abs(r.cross[2] - rho) <= 30 && Math.abs(wrapped) <= g.gate.arc + 0.25; });
        const spread = places.map(list => Math.max(...list.map(c => c[1])) - Math.min(...list.map(c => c[1]))); // along the bots' line of flight (z)
        check('bedroomFanGateTimes', runs.length === 16 && runs.every(r => r.path?.endsWith('blade') && r.down === null && r.cross !== null && r.pickup !== null) && onRing && spread.every(v => v >= 30),
            { passes: runs.map(r => [r.team, r.epochAt, r.cross, r.pickup, r.down?.solid ?? null]), spreadAlongZ: spread });
    }
}

// --- Phase 8, plan 04: the flag plays by the room (D-12; CTF-01, CTF-03) ----------------------------------------------
// Where a parachuting flag may settle: only on the room's marked landing spots (ARENAS.bedroom.landings) — straight down
// onto a spot it is let go over, a slide to the nearest spot within SLIDE_MAX of its edge, else home at once. A spot
// counts only when the flag can FALL onto it from where it is let go: its surface at or below the release height and
// nothing between the two at the landing point. So no flag ever settles under the desk or under the bed.
{
    const B = ARENAS.bedroom, plane = (key, team, p, alive = true) => ({ key, team, p, alive });
    const { SLIDE_MAX, nearestLanding, spotAt } = FLAGS;
    /** Run a check's body; whatever it throws is that check's failure. */
    const guard = (name, body) => { try { body(); } catch (e) { check(name, false, String(e && e.message || e)); } };
    const spot = id => (B.landings ?? []).find(s => s.id === id);
    const solid = id => B.solids.find(s => s.id === id), over = (box, x, z) => x >= box.min[0] && x <= box.max[0] && z >= box.min[2] && z <= box.max[2];
    const inBox = (box, p) => [0, 1, 2].every(k => p[k] >= box.min[k] && p[k] <= box.max[k]);
    /** How far (x, z) lies outside spot s's edge (0 over it): the test's own arithmetic, not the engine's. */
    const outside = (s, x, z) => Math.max(0, Math.hypot(x - s.x, z - s.z) - s.r);
    const engine = (arena = B, world = bedroomWorld()) => ({ world, f: createFlags({ arena, heightAt: world.heightAt }) });
    /**
     * Blue's flag taken at its pole by Red's p1, flown to `p`, and let go there (the carrier is not alive in the next
     * step: the missing-carrier rule releases the flag where it was) → { events of that step, the Blue flag's snapshot }
     */
    const releaseAt = (f, p) => {
        const pole = f.flags[1].pole;
        f.step(50, [plane('p1', 0, [pole.x, pole.top - FLAG.clothH / 2, pole.z])]);
        f.step(50, [plane('p1', 0, p)]);
        const events = f.step(50, [plane('p1', 0, p, false)]);
        return { events, flag: f.snapshot().flags[1] };
    };
    /** Step in 50 ms slices until Blue's flag is no longer falling → where it lies. */
    const land = f => { for (let ms = 0; f.flags[1].state === 'falling' && ms < 60000; ms += 50) f.step(50, []); return { state: f.flags[1].state, p: [...f.flags[1].p] }; };
    const falls = r => r.events.length === 1 && r.events[0].type === 'drop' && r.events[0].team === 1 && r.events[0].by === 'p1' && r.flag.state === 'falling';
    const wentHome = r => r.events.length === 1 && r.events[0].type === 'return' && r.events[0].reason === 'outside' && r.events[0].by === null && r.events[0].team === 1 && r.flag.state === 'home';
    const near = (a, b) => Math.abs(a - b) < 1e-6, nearWire = (a, b) => Math.abs(a - b) <= 0.01; // a snapshot's numbers are rounded to two decimals
    /** Where a flag rests on the room's floor: one unit over it — or over the water level, half a unit above the ground (the engine's rule for every arena). */
    const ON_FLOOR = +(Math.max(groundLevel, waterLevel) + 1).toFixed(2);

    guard('bedroomFlagLandsOnDesk', () => {
        // a carrier downed over the desk's free top, left of the keyboard: the flag falls straight down from where it was
        // let go and comes to rest on the desk (247 + 1) — the spot under it is the desk's, and nothing moved it sideways
        const at = [-170, 320, 660], { f } = engine(), r = releaseAt(f, at), down = land(f), under = spotAt(B, at[0], at[2]);
        check('bedroomFlagLandsOnDesk', SLIDE_MAX === 150 && under?.id === 'desk.left' && under.y === 247 && falls(r) && JSON.stringify(r.flag.p0) === JSON.stringify(at) && r.flag.floor === 248
            && down.state === 'ground' && down.p[0] === at[0] && down.p[1] === 248 && down.p[2] === at[2], { spot: under?.id ?? null, flag: r.flag, down });
    });

    guard('bedroomFlagSlidesToSpot', () => {
        // a carrier downed between the bed and the east toys, 60 u outside the edge of the floor spot there and over no
        // spot: the flag slides to that spot — 5 u inside its edge, on the line from its centre — and falls to the floor
        // there. And the height it is let go at decides what it can slide to: 50 u south of the desk's west spot, let go
        // 13 u over the desk top it slides onto the desk; let go 7 u under the desk top it has nowhere to fall and is home
        const s = spot('floor.middle'), at = [s.x + s.r + 60, 200, s.z], { f, world } = engine(), r = releaseAt(f, at), down = land(f);
        const others = B.landings.filter(o => o !== s && o.y <= at[1]).map(o => outside(o, at[0], at[2])); // every other spot it could fall to is farther
        const p0 = r.flag.p0, fromCentre = Math.hypot(p0[0] - s.x, p0[2] - s.z);
        const slid = spotAt(B, at[0], at[2]) === null && outside(s, at[0], at[2]) === 60 && others.every(d => d > 60) && falls(r)
            && near(fromCentre, s.r - 5) && near(p0[0], s.x + s.r - 5) && p0[1] === at[1] && near(p0[2], s.z) && r.flag.floor === ON_FLOOR && s.y === groundLevel
            && down.state === 'ground' && down.p[1] === ON_FLOOR && near(down.p[0], p0[0]) && spotAt(B, down.p[0], down.p[2]) === s;
        const d = spot('desk.left'), south = [d.x, 0, d.z - d.r - 50], high = releaseAt(engine().f, [south[0], 260, south[2]]), low = releaseAt(engine().f, [south[0], 240, south[2]]);
        const byHeight = falls(high) && near(high.flag.p0[2], d.z - d.r + 5) && high.flag.p0[0] === d.x && high.flag.p0[1] === 260 && high.flag.floor === 248
            && wentHome(low) && world.heightAt(south[0], south[2], 240) === groundLevel && B.landings.filter(o => o.y <= 240).every(o => outside(o, south[0], south[2]) > SLIDE_MAX);
        check('bedroomFlagSlidesToSpot', slid && byHeight, { slid, at, p0, floor: r.flag.floor, down, byHeight, high: high.flag.p0 ?? null, low: low.events });
    });

    guard('bedroomFlagHomeFromDeadCorner', () => {
        // a carrier downed in the floor corner east of the desk, inside the arena's bounds and more than SLIDE_MAX from
        // every spot's edge: the flag is home at once. The same release in the room without its landing spots falls — so
        // it is the landing rule that sent it home, not the old rule for a flag beyond the caution line
        const at = [370, 100, 780], r = releaseAt(engine().f, at), bare = releaseAt(engine({ ...B, landings: undefined }).f, at);
        const nearest = Math.min(...B.landings.map(s => outside(s, at[0], at[2]))), nearestFloor = Math.min(...B.landings.filter(s => s.y <= at[1]).map(s => outside(s, at[0], at[2])));
        check('bedroomFlagHomeFromDeadCorner', zoneOf(B, at[0], at[2]) === 'safe' && nearest > SLIDE_MAX && near(nearestLanding(B, at[0], at[2], at[1], bedroomWorld().heightAt)?.d, nearestFloor)
            && wentHome(r) && falls(bare) && bare.flag.floor === ON_FLOOR, { at, nearestEdge: Math.round(nearest), nearestFloorEdge: Math.round(nearestFloor), events: r.events, withoutLandings: bare.flag.state });
    });

    /**
     * No flag settles beneath furniture: a carrier downed in the gap under `slab` (D-12, the checker's blocker). `deep` is a
     * point of the gap with no floor spot in reach, `mouth` one by its open side with a floor spot in reach; `above` the
     * spots on the furniture's top, which lie over the gap or beside it — level with the release point, never under it.
     */
    function underFurniture(name, { slab, passage, deep, mouth, above, floorSpot, grid }) {
        const { f, world } = engine(), box = B.passages.find(g => g.id === passage).box, top = solid(slab);
        // the release point is what the check says it is: in the gap, in free air, the slab over it, the floor under it
        const place = p => inBox(box, p) && over(top, p[0], p[2]) && p[1] < top.min[1] && world.solids.hit(p[0], p[1], p[2], 1, 0) === 0
            && world.heightAt(p[0], p[2], B.ceiling) >= top.max[1] && world.heightAt(p[0], p[2], p[1]) === groundLevel;
        // … and the top's spots would take the flag if only the level distance counted: from over the slab they do
        const tempting = above.map(id => spot(id)).every(s => s.y > deep[1] && outside(s, deep[0], deep[2]) <= SLIDE_MAX) && above.includes(nearestLanding(B, deep[0], deep[2], B.ceiling - 10, world.heightAt)?.spot.id);
        const a = releaseAt(f, deep), floors = B.landings.filter(s => s.y <= deep[1]);
        const home = wentHome(a) && floors.length > 0 && floors.every(s => s.y === groundLevel && outside(s, deep[0], deep[2]) > SLIDE_MAX) && !(nearestLanding(B, deep[0], deep[2], deep[1], world.heightAt)?.d <= SLIDE_MAX);
        const b = releaseAt(engine().f, mouth), s = spot(floorSpot), p0 = b.flag.p0 ?? [NaN, NaN, NaN];
        const out = falls(b) && outside(s, mouth[0], mouth[2]) > 0 && outside(s, mouth[0], mouth[2]) <= SLIDE_MAX && nearWire(Math.hypot(p0[0] - s.x, p0[2] - s.z), s.r - 5) && !over(top, p0[0], p0[2]) && b.flag.floor === ON_FLOOR;
        // … and anywhere in the gap: home, or out onto a floor spot beside the furniture — never a spot of its top, never a rest under it
        let samples = 0, homes = 0;
        const wrong = [];
        for (const x of grid.x) for (const y of grid.y) for (const z of grid.z) {
            if (!place([x, y, z])) continue;
            samples++;
            const n = nearestLanding(B, x, z, y, world.heightAt);
            if (!n || n.d > SLIDE_MAX) { homes++; continue; }
            if (n.spot.y !== groundLevel || over(top, n.px, n.pz) || world.heightAt(n.px, n.pz, B.ceiling) !== groundLevel) { if (wrong.length < 5) wrong.push([x, y, z, n.spot.id]); }
        }
        check(name, place(deep) && place(mouth) && tempting && home && out && samples >= 100 && homes > 0 && homes < samples && wrong.length === 0,
            { deep, placed: [place(deep), place(mouth)], tempting, home, events: a.events, mouth, slidTo: [p0[0], p0[2]].map(v => +v.toFixed(1)), out, gap: { samples, homes, slidOut: samples - homes, wrong } });
    }
    const steps = (lo, hi, step) => Array.from({ length: Math.floor((hi - lo) / step) + 1 }, (_, i) => lo + i * step);

    guard('bedroomFlagUnderDeskGoesHome', () => {
        // under the desk — the room's signature hiding place: the desk-top spots are level with the carrier and 2 u and
        // 80 u away, but their surface is 147 u over its head. The flag goes home; by the desk's open south face, where
        // the floor spot between the chair and the desk is in reach, it slides out to that
        underFurniture('bedroomFlagUnderDeskGoesHome', { slab: 'desk.top', passage: 'underDesk', deep: [0, 100, 700], mouth: [60, 100, 600], above: ['desk.flag', 'desk.left'], floorSpot: 'floor.north',
            grid: { x: steps(-205, 95, 25), y: steps(-30, 210, 40), z: steps(600, 820, 20) } });
    });

    guard('bedroomFlagUnderBedGoesHome', () => {
        // under the bed's frame: the spot round the Red pole is right over the carrier, 115 u up through the frame and the
        // mattress. The flag goes home; by the bed's open north side it slides out to the floor spot there
        underFurniture('bedroomFlagUnderBedGoesHome', { slab: 'bed.frame', passage: 'underBed', deep: [0, 0, -594], mouth: [-60, 0, -380], above: ['bed.flag'], floorSpot: 'floor.middle',
            grid: { x: steps(-370, 210, 40), y: steps(-40, 20, 20), z: steps(-780, -375, 27) } });
    });
}

// --- Phase 8, plan 04: the room's bot behaviours, one check each (D-10, D-11, D-12, D-13, D-23) -------------------------
// Plan 03 flew each route with a lone bot; these hold the layer's decisions themselves, read off the brain data it writes
// (ai.rally, ai.waypoint, the patrol, the list of targets) and off whole flights. They are written against the layer as
// built: a node is flown by a rally on the line through it, RALLY_KEEP away (the brain drops a nearer one), with
// ai.waypoint the node itself; the fan gate is an arc with a hold as its fallback; and in the bedroom an attacker fights
// nobody while the enemy flag is home (routes.attack.commitR is the whole room).
{
    const B = ARENAS.bedroom, fan = B.fan, pos = b => b.ace.group.position;
    const RALLY_KEEP = RIVAL.rallyRadius + 30; // roles.mjs: how far, level, a route's rally is set from the bot
    const facing = (hx, hz) => { const yaw = Math.atan2(hx, hz); return [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]; };
    /** A unit quaternion [x, y, z, w] for a nose along (dx, dy, dz). */
    const noseAlong = (dx, dy, dz) => new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(dx, dy, dz).normalize()).toArray();
    const xyz = n => (Array.isArray(n) ? n : [n.x, n.y, n.z]), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const at = (v, n) => dist(v.toArray(), xyz(n)) < 1e-9;
    const inBox = (box, p) => [0, 1, 2].every(k => p[k] >= box.min[k] && p[k] <= box.max[k]);
    const route = id => B.routes.paths.find(p => p.id === id), passage = id => B.passages.find(g => g.id === id);
    /** Is `ai`'s rally where flyTo puts it for a flight from `from` straight at point `to`: on the line through it, RALLY_KEEP away level? */
    const ralliesAt = (ai, from, to) => {
        const [x, y, z] = xyz(to), dx = x - from.x, dz = z - from.z, level = Math.hypot(dx, dz), r = ai.rally;
        return !!r && level > 1 && Math.abs(Math.hypot(r.x - from.x, r.z - from.z) - RALLY_KEEP) < 1e-6 && Math.abs((r.x - from.x) * dz - (r.z - from.z) * dx) < 1e-6 * level * RALLY_KEEP
            && (r.x - from.x) * dx + (r.z - from.z) * dz > 0 && Math.abs(r.y - (from.y + (y - from.y) * RALLY_KEEP / level)) < 1e-6;
    };
    /**
     * A bedroom capture-the-flag room as server.mjs builds it, without sockets — ctfRoom's shape over the authored world:
     * the sim and the director in `arena` (the bedroom row, or a copy of it with other data), the real flag engine and the
     * objective layer. `humans`: [{ id, team, p, q }] scripted pilots; `bots: false` leaves the room empty for hand-placed
     * bots (add). run(n, each): n sim steps, the flag engine stepped every third one as on the server's 20 Hz tick.
     */
    function bedroomRoom(seed, { arena = B, humans = [], bots = true, epochAt = 0 } = {}) {
        const events = [], flagEvents = [], world = bedroomWorld({ epochAt }), rng = mulberry32(seed);
        const flags = createFlags({ arena, heightAt: world.heightAt });
        let objective = null;
        const feed = ev => { if (!ev) return; flagEvents.push(ev); if (ev.type !== 'flak') objective.onFlagEvent(ev); };
        const sim = createRoomSim({ world, rng, arena, onEvent: ev => { events.push(ev); if (ev.type === 'botDown') feed(flags.drop(ev.bot)); } });
        const director = createBotDirector(sim, rng, { arena });
        objective = createObjective({ arena, flags, sim });
        sim.setObjective(objective);
        const pose = (id, p, q = [0, 0, 0, 1], alive = true) => sim.updateHuman(id, { p, q, s: 0.5, alive, t: sim.clock });
        if (humans.length) {
            sim.setHumans(humans.map(h => ({ id: h.id, team: h.team, name: `Pilot ${h.id}`, alive: true })));
            for (const h of humans) pose(h.id, h.p, h.q);
        }
        if (bots) director.sync([0, 1].map(t => humans.filter(h => h.team === t).length), 0, humans.map(h => `Pilot ${h.id}`));
        const planes = () => [...[...sim.humans.values()].sort((a, b) => a.id - b.id).map(h => ({ key: `p${h.id}`, team: h.team, p: h.position.toArray(), alive: h.alive })),
            ...[...sim.bots.values()].map(b => ({ key: b.id, team: b.team, p: pos(b).toArray(), alive: b.alive }))];
        const run = (n, each = null) => {
            for (let i = 0; i < n; i++) {
                if (i % 3 === 0) { for (const ev of flags.step(50, planes())) feed(ev); objective.setStalemate(flags.snapshot().stalemate !== null); }
                sim.step(1);
                if (bots && i % 3 === 2) director.tick(sim.clock);
                each?.(i);
            }
        };
        /** A hand-placed bot: its role is its slot's (a 'hunt' spec always hunts; the others are dealt by the team's quota). */
        const add = (team, role, p, q = [0, 0, 0, 1], tierName = 'medium') => sim.addBot({ name: `${role}${sim.bots.size}`, team, tierName, p, q, rally: false, patrol: arenaPatrol(arena, team, 'hunt'), farms: false, role });
        const thinkAll = frame => { for (const b of sim.bots.values()) if (b.alive) objective.think(b, frame); };
        const place = (b, p, q = [0, 0, 0, 1]) => { b.ace.group.position.set(...p); b.ace.group.quaternion.set(...q); b.ace.group.updateMatrixWorld(true); };
        const give = (team, key, p) => { const f = flags.flags[team]; f.state = 'carried'; f.by = key; f.p = [...p]; };
        /** Flag `team` lies on the ground at point p, as the engine leaves a landed one. */
        const lay = (team, p) => { const f = flags.flags[team]; f.state = 'ground'; f.by = null; f.since = 0; f.floor = p[1]; f.p = [...p]; f.p0 = null; };
        /** Flag `team` hangs under its parachute at point p (the layer reads its state and its p only). */
        const hang = (team, p) => { const f = flags.flags[team]; f.state = 'falling'; f.by = null; f.since = 0; f.p = [...p]; f.p0 = [...p]; f.t0 = flags.snapshot().now; f.vy = -FALL_MIN; f.floor = world.heightAt(p[0], p[2], p[1]) + 1; };
        /** Put a lone attacker on its team's attack route k: each attacker life flies the next one (roles.mjs). */
        const onRoute = (bot, k) => { for (let i = 0; i < k; i++) { objective.think(bot, sim.frame); sim.downBot(bot.id); sim.respawnBot(bot.id, arenaSpawn(arena, bot.team, 2)); } events.length = 0; };
        return { sim, director, flags, objective, world, events, flagEvents, run, planes, pose, add, thinkAll, place, give, lay, hang, onRoute };
    }
    const guard = (name, body) => { try { body(); } catch (e) { check(name, false, String(e && e.stack || e).split('\n').slice(0, 2).join(' | ')); } };

    guard('bedroomAttackersFlyRoutes', () => {
        // D-10: the node every attacker heads for, read after every step — 40 s of a bots-only bedroom, and a lone attacker
        // of each team on its passage route until it has the flag. On a route the index only ever moves to the next node
        // (or one back, when a wait at the fan gate ends): nodes are reached in order. And each time it moves on, the bot
        // is where the layer says a node is reached: within PATH_NODE_R of a passage node, within PATH_PASS_R and one
        // think's flight of an open one, through the blade plane on the gate's own ring for a gate. On each team some
        // attacker of the full room passes at least three nodes of one route in one life
        const jumps = [], late = [], kinds = { open: 0, passage: 0, gate: 0 }, worst = { open: 0, passage: 0 };
        /** Follow room r's attackers for one step: → the most nodes any of `team`'s has passed on one route in one life so far. */
        const follow = (r, track, best) => {
            for (const b of r.sim.bots.values()) {
                const id = r.objective.pathOf(b.id), node = r.objective.nodeOf(b.id), was = track.get(b.id);
                if (!b.alive || r.objective.roleOf(b.id) !== 'attack' || !id || id.endsWith('carry')) { track.delete(b.id); continue; }
                if (!was || was.id !== id || was.ace !== b.ace) { track.set(b.id, { id, node, ace: b.ace, passed: 0 }); continue; }
                if (node === was.node) continue;
                const nodes = route(id).nodes, n = nodes[was.node], p = pos(b).toArray(), d = dist(p, xyz(n));
                if (node === was.node + 1) {
                    const kind = n.gate ? 'gate' : n.passage ? 'passage' : 'open';
                    kinds[kind]++;
                    const ok = kind === 'passage' ? d <= PATH_NODE_R + 20 : kind === 'open' ? d <= PATH_PASS_R + 40
                        : Math.abs(p[1] - n.y) <= FAN_CLEAR + 20 && Math.abs(Math.hypot(p[0] - fan.c[0], p[2] - fan.c[2]) - Math.hypot(n.x - fan.c[0], n.z - fan.c[2])) <= 40;
                    if (!ok && late.length < 5) late.push([b.id, id, was.node, kind, Math.round(d)]);
                    if (kind !== 'gate') worst[kind] = Math.max(worst[kind], Math.round(d));
                    best[b.team] = Math.max(best[b.team], ++was.passed);
                } else if (!(node === was.node - 1 && nodes[was.node].gate) && jumps.length < 5) jumps.push([b.id, id, was.node, node]);
                was.node = node;
            }
        };
        const room = bedroomRoom(7), roomTrack = new Map(), best = [0, 0];
        room.run(2400, () => follow(room, roomTrack, best));
        const solo = [0, 1].map(team => {
            const r = bedroomRoom(1, { bots: false }), a = r.add(team, 'attack', arenaSpawn(B, team, 2).p, arenaSpawn(B, team, 2).q), track = new Map(), most = [0, 0];
            r.onRoute(a, 2);
            r.run(90 * 60, () => { if (r.flags.flags[1 - team].state === 'home') follow(r, track, most); });
            return { path: r.flagEvents.find(e => e.type === 'pickup') ? route(team ? 'blue.underBed' : 'red.underDesk').id : null, passed: most[team], took: r.flagEvents.some(e => e.type === 'pickup' && e.by === a.id), down: r.events.some(e => e.type === 'botDown') };
        });
        const passageNodes = ['red.underDesk', 'blue.underBed'].reduce((t, id) => t + route(id).nodes.filter(n => n.passage).length, 0);
        // The two arrival rules, read directly: a bot that has been 30 u from the node it heads for and is 40 u from it at its
        // next think has passed an open node — as near as it was going to get — but not a passage node: that one only within PATH_NODE_R
        const r = bedroomRoom(3, { bots: false }), a = r.add(0, 'attack', arenaSpawn(B, 0, 2).p), nodes = route('red.underDesk').nodes, k = nodes.findIndex(n => n.passage) - 1, steps = [];
        r.onRoute(a, 2);
        r.place(a, [(nodes[k - 1].x + nodes[k].x) / 2, (nodes[k - 1].y + nodes[k].y) / 2, (nodes[k - 1].z + nodes[k].z) / 2]);
        const thinkAt = (n, off, frame) => { r.place(a, [n.x, n.y + off, n.z]); r.objective.think(a, frame); steps.push(r.objective.nodeOf(a.id)); };
        r.objective.think(a, 0); steps.push(r.objective.nodeOf(a.id));     // on the leg into open node k
        thinkAt(nodes[k], 30, 20); thinkAt(nodes[k], 40, 40);              // 30 u from it, then 40: past it
        thinkAt(nodes[k + 1], 30, 60); thinkAt(nodes[k + 1], 40, 80);      // the same at the passage node: not reached
        thinkAt(nodes[k + 1], PATH_NODE_R - 1, 100);                       // within its radius: reached
        const arrival = steps.join() === [k, k, k + 1, k + 1, k + 1, k + 2].join() && !nodes[k].passage && !!nodes[k + 1].passage && PATH_NODE_R < 30 && PATH_PASS_R >= 40;
        check('bedroomAttackersFlyRoutes', best[0] >= 3 && best[1] >= 3 && jumps.length === 0 && late.length === 0 && kinds.open >= 20 && kinds.gate >= 1 && kinds.passage === passageNodes && passageNodes === 7
            && solo.every(e => e.took && !e.down && e.passed >= 10) && room.sim.frame === 2400 && arrival,
        { mostNodesInOneLife: best, soloPassageRoutes: solo.map(e => e.passed), nodesPassed: kinds, farthestArrival: worst, jumps, late, arrival, arrivalSteps: steps });
    });

    guard('bedroomPassageNoFight', () => {
        // D-10: on a leg into a passage node, and anywhere inside a passage's box, a bot fights nothing — its list of
        // targets is empty and a lock it held is let go — and past the passage, on an open leg again, the list is back.
        // The enemy flag is off its pole here (a team-mate carries it): while it is home the bedroom's attackers fight
        // nobody anywhere (commitR is the whole room), which would hide the passage rule
        const r = bedroomRoom(3, { bots: false }), path = route('red.underDesk'), nodes = path.nodes, box = passage('underDesk').box;
        const a = r.add(0, 'attack', arenaSpawn(B, 0, 2).p), mate = r.add(0, 'hunt', [0, 450, -600]), foe = r.add(1, 'hunt', [0, 60, 560], facing(0, -1)), list = [foe.target];
        r.onRoute(a, 2);
        const first = nodes.findIndex(n => n.passage), far = nodes.findLastIndex(n => n.passage), before = xyz(nodes[first - 1]), seen = {};
        const look = name => { seen[name] = { path: r.objective.pathOf(a.id), node: r.objective.nodeOf(a.id), inBox: !!B.passages.find(g => inBox(g.box, pos(a).toArray())), list: r.objective.targets(a, list).length, lock: r.sim.adapter.targetById(foe.id, a.ace) === foe.target }; return seen[name]; };
        // on the open leg before the passage, the enemy flag home: committed to the pickup, it sees nobody
        r.place(a, [(before[0] + nodes[first - 2].x) / 2, (before[1] + nodes[first - 2].y) / 2, (before[2] + nodes[first - 2].z) / 2]);
        r.objective.think(a, 0);
        const home = look('openLegFlagHome');
        r.give(1, mate.id, pos(mate).toArray());           // the Blue flag is off its pole from here on
        r.objective.think(a, 20);
        const open = look('openLeg');
        r.place(a, before);                               // at the last open node: the leg ahead is the passage's
        r.objective.think(a, 40);
        const into = look('legIntoPassage');
        for (let i = first; i < far; i++) { r.place(a, xyz(nodes[i])); r.objective.think(a, 60 + i); }
        r.place(a, [(nodes[far - 1].x + nodes[far].x) / 2, nodes[far].y, (nodes[far - 1].z + nodes[far].z) / 2]); // inside the box, between its last two nodes
        r.objective.think(a, 100);
        const inside = look('insideTheBox');
        r.place(a, xyz(nodes[far]));                      // the passage's last node, beyond the west panel: the next leg is open
        r.objective.think(a, 120);
        const out = look('pastThePassage');
        // … and a bot that is no attacker at all fights nothing inside a passage's box either
        const hunter = r.add(0, 'hunt', [-60, 60, 700]);
        r.objective.think(hunter, 140);
        const hidden = inBox(box, pos(hunter).toArray()) && r.objective.targets(hunter, list).length === 0;
        r.place(hunter, [-60, 300, 300]);
        const shown = r.objective.targets(hunter, list).length === 1;
        check('bedroomPassageNoFight', B.routes.attack.commitR >= 1500 && home.path === 'red.underDesk' && home.node === first - 1 && !home.inBox && home.list === 0
            && open.node === first - 1 && !open.inBox && open.list === 1 && open.lock
            && into.node === first && !into.inBox && into.list === 0 && !into.lock
            && inside.node === far && inside.inBox && inside.list === 0 && !inside.lock
            && out.node === far + 1 && !nodes[far + 1].passage && !out.inBox && out.list === 1 && out.lock && hidden && shown, { seen, hidden, shown, passageNodes: [first, far] });
    });

    guard('bedroomFanHold', () => {
        // D-11, D-23: at the fan gate a bot goes when no blade is coming and holds when one is. As built the gate is an arc —
        // the bot crosses where no blade is due — and the hold is what is left when that fails.
        const gateOf = arena => { const path = arena.routes.paths.find(p => p.id === 'red.blade'), i = path.nodes.findIndex(n => n.gate); return { path, i, n: path.nodes[i], from: path.nodes[i - 1] }; };
        /** The bedroom with red.blade's gate narrowed to its node alone (arc 0): the plan's plain gate, hold or go at one point. */
        const narrow = { ...B, routes: { ...B.routes, paths: B.routes.paths.map(p => (p.id === 'red.blade' ? { ...p, nodes: p.nodes.map(n => (n.gate ? { ...n, gate: { ...n.gate, arc: 0 } } : n)) } : p)) } };
        /** A lone Red attacker on the blade route, heading for the gate from `back` units down the leg into it, at sim clock `clockMs`. */
        const approach = (arena, back, clockMs) => {
            const r = bedroomRoom(1, { arena, bots: false }), g = gateOf(arena), a = r.add(0, 'attack', arenaSpawn(B, 0, 2).p);
            r.onRoute(a, 1);
            r.place(a, xyz(g.from));
            r.objective.think(a, 0);                      // at the node before the gate: the gate is next
            const leg = [g.n.x - g.from.x, g.n.y - g.from.y, g.n.z - g.from.z], len = Math.hypot(...leg), u = leg.map(v => v / len), p = [g.n.x - u[0] * back, g.n.y - u[1] * back, g.n.z - u[2] * back];
            r.sim.step(1, clockMs);                       // the sim's clock is the fan's (bedroomWorld: epoch 0 at clock 0)
            r.place(a, p, noseAlong(...u));
            const etaMs = back / (Math.max(a.ace.fl.speed, 0.05) * 60) * 1000;
            return { r, g, a, p, u, etaMs, think: frame => r.objective.think(a, frame) };
        };
        const solids = bedroomWorld().solids, n0 = gateOf(B).n, PITCH = fan.periodMs / fan.blades;
        /** Is a blade within FAN_GATE_R of point c at any of five moments round epoch ms t (the layer's own question, asked here of the engine)? */
        const due = (c, t) => [-2, -1, 0, 1, 2].some(k => solids.fanHit(c[0], c[1], c[2], FAN_GATE_R, t + k * FAN_GATE_WINDOW_MS / 4) !== 0);
        // the moment a blade's centre line stands over the gate node: the middle of the first span in which a 1 u probe there is hit
        let t0 = -1, t1 = -1;
        for (let t = 0; t < PITCH * 2 && t1 < 0; t++) { const hit = solids.fanHit(n0.x, n0.y, n0.z, 1, t) !== 0; if (hit && t0 < 0) t0 = t; else if (!hit && t0 >= 0) t1 = t; }
        const overNode = (t0 + t1) / 2, BACK = 150;
        const probe = approach(narrow, BACK, 0), eta = probe.etaMs, clockFor = arrive => { let c = arrive - eta; while (c < 0) c += PITCH; return c; };
        // 1. the plain gate, a blade over the node when the bot gets there: it holds — no rally, its patrol and its waypoint the hold circle
        const blade = approach(narrow, BACK, clockFor(overNode)), hold = blade.g.n.gate.hold;
        blade.think(20);
        const held = blade.a.ace.ai.rally === null && at(blade.a.ace.ai.waypoint, hold) && at(blade.a.ace.patrol.center, hold) && blade.a.ace.patrol.radius === hold.r && blade.a.throughFan === false
            && due(xyz(blade.g.n), blade.r.sim.clock + blade.etaMs) && BACK - (blade.g.n.y - blade.p[1]) > 0 && blade.g.n.y - blade.p[1] > FAN_COMMIT_DROP;
        // 2. the same gate half a blade pitch later, the blades as far from the node as they get: it goes — straight at the node
        const free = approach(narrow, BACK, clockFor(overNode + PITCH / 2));
        free.think(20);
        const went = ralliesAt(free.a.ace.ai, pos(free.a), free.g.n) && at(free.a.ace.ai.waypoint, free.g.n) && free.a.throughFan === true && !due(xyz(free.g.n), free.r.sim.clock + free.etaMs) && Math.abs(Math.abs(free.r.sim.clock - blade.r.sim.clock) - PITCH / 2) < 1e-6;
        // 3. the room's own gate at the blade's moment: it does not wait — it goes for a point of the arc where no blade is due
        const arc = approach(B, BACK, clockFor(overNode)), ai = arc.a.ace.ai, p = pos(arc.a);
        arc.think(20);
        const k = (arc.g.n.y - p.y) / (ai.rally.y - p.y), cross = [p.x + (ai.rally.x - p.x) * k, arc.g.n.y, p.z + (ai.rally.z - p.z) * k]; // where its line meets the blade plane
        const rho = Math.hypot(arc.g.n.x - fan.c[0], arc.g.n.z - fan.c[2]), turn = Math.atan2(cross[0] - fan.c[0], cross[2] - fan.c[2]) - Math.atan2(arc.g.n.x - fan.c[0], arc.g.n.z - fan.c[2]), off = Math.atan2(Math.sin(turn), Math.cos(turn));
        const aside = at(ai.waypoint, arc.g.n) && arc.a.throughFan === true && Math.abs(Math.hypot(cross[0] - fan.c[0], cross[2] - fan.c[2]) - rho) < 1e-6 && Math.abs(off) >= 0.05 && Math.abs(off) <= arc.g.n.gate.arc + 1e-9
            && due(xyz(arc.g.n), arc.r.sim.clock + arc.etaMs) && !due(cross, arc.r.sim.clock + dist(p.toArray(), cross) / (Math.max(arc.a.ace.fl.speed, 0.05) * 60) * 1000);
        // 4. close under the blades and not on a line through them (flying level, FAN_ABORT_DROP under the plane): it holds, in the
        //    room as it is — and stays held, whatever the fan does, until it is at the hold circle; then the leg to the gate again
        const low = approach(B, 100, clockFor(overNode + PITCH / 2)), g = low.g, h = g.n.gate.hold;
        low.r.place(low.a, [g.n.x, g.n.y - FAN_ABORT_DROP + 5, g.n.z - 40], facing(0, 1));
        low.think(20);
        const aborted = low.a.ace.ai.rally === null && at(low.a.ace.ai.waypoint, h) && at(low.a.ace.patrol.center, h) && low.a.throughFan === false && low.r.objective.nodeOf(low.a.id) === g.i;
        low.r.place(low.a, [h.x + h.r * FAN_HOLD_REACH + 30, h.y, h.z], facing(-1, 0)); // on its way to the circle, not there yet
        low.think(40);
        const waiting = low.a.ace.ai.rally === null && at(low.a.ace.ai.waypoint, h) && low.r.objective.nodeOf(low.a.id) === g.i;
        low.r.place(low.a, [h.x + h.r * FAN_HOLD_REACH - 5, h.y, h.z], facing(-1, 0));
        low.think(60);
        const again = low.r.objective.nodeOf(low.a.id) === g.i - 1 && ralliesAt(low.a.ace.ai, pos(low.a), g.from) && at(low.a.ace.ai.waypoint, g.from);
        check('bedroomFanHold', probe.r.objective.pathOf(probe.a.id) === 'red.blade' && probe.r.objective.nodeOf(probe.a.id) === probe.g.i && held && went && aside && aborted && waiting && again,
            { bladeOverNodeAtMs: overNode, etaMs: Math.round(eta), held, went, aside, crossedAtTurn: +off.toFixed(2), arc: arc.g.n.gate.arc, aborted, waiting, again });
    });

    guard('bedroomExitSplit', () => {
        // D-13: a human hides in a gap that carries no bot route (behind the monitor). The two Blue hunters that hold it as
        // their target do not follow it in: they split to that passage's two exits, the nearer one to the exit farther
        // from itself; neither is offered the human as a target while it hides (so its lock is let go), and neither
        // searches the hidden spot. They stay there when the brain has dropped the target, and the moment the human is out
        // in the open it can be hunted again
        const g = passage('behindMonitor'), hide = [0, 320, 808];
        const r = bedroomRoom(5, { bots: false, humans: [{ id: 1, team: 0, p: hide }] }), human = r.sim.humans.get(1), list = [human.target];
        const nearer = r.add(1, 'hunt', [-150, 330, 620], facing(1, 1)), farther = r.add(1, 'hunt', [100, 380, 350], facing(0, 1));
        for (const b of [nearer, farther]) { b.ace.ai.targetId = 1; b.ace.ai.sinceFix = 3; }
        r.thinkAll(0);
        const exitOf = b => g.exits.findIndex(e => at(b.ace.ai.waypoint, e)), d = (b, e) => dist(pos(b).toArray(), e);
        const split = () => {
            const a = exitOf(nearer), b = exitOf(farther);
            return a >= 0 && b >= 0 && a !== b && d(nearer, g.exits[a]) > d(nearer, g.exits[1 - a]) && [nearer, farther].every(bot => bot.ace.ai.rally === null && bot.ace.ai.sinceFix === RIVAL.searchTime
                && at(bot.ace.patrol.center, bot.ace.ai.waypoint.toArray()) && r.objective.targets(bot, list).length === 0 && r.sim.adapter.targetById(1, bot.ace) === null);
        };
        const placed = inBox(g.box, hide) && g.routed === false && d(nearer, hide) < d(farther, hide) && d(farther, hide) <= CHASE_R, first = split(), exits = [exitOf(nearer), exitOf(farther)];
        for (const b of [nearer, farther]) b.ace.ai.targetId = null; // the brain let go of what it was no longer offered
        r.thinkAll(20);
        const kept = split() && exitOf(nearer) === exits[0] && exitOf(farther) === exits[1];
        r.pose(1, [0, 450, 300]);                          // out of the gap, into the open
        r.thinkAll(40);
        const back = [nearer, farther].every(bot => r.objective.targets(bot, list).length === 1 && r.sim.adapter.targetById(1, bot.ace) === human.target && exitOf(bot) === -1);
        check('bedroomExitSplit', placed && first && kept && back, { placed, first, exits, kept, back });
    });

    guard('bedroomChaseApproach', () => {
        // D-12: bots reach a flag on a landing spot by the spot's marked chain. A Blue flag lies on the floor spot by the
        // west wall; one of its own team that turns to it from afar heads for the chain's first node, one already beside
        // the chain for the end of the leg it is beside, then node by node down, and after the last node through the
        // flag — each leg by a rally (the brain's own waypoint would end 200 u short and patrol 400 u over the flag). A
        // flag still above the whole chain is in open air and is flown at straight. In the room without its landing spots
        // the chase is the islands': a waypoint, no rally
        const s = B.landings.find(q => q.id === 'floor.west.north'), nodes = s.approach, rest = [s.x, s.y + 1, s.z], lift = 15; // CHASE_LIFT (roles.mjs)
        const start = arena => { const r = bedroomRoom(9, { arena, bots: false }), d = r.add(1, 'defend', [150, 300, 300], facing(-1, 0)), a = r.add(1, 'attack', [0, 450, 720], facing(0, -1)); return { r, d, a }; };
        const flagPoint = [rest[0], rest[1] + lift, rest[2]];
        // from afar: the chain's first node
        const far = start(B);
        far.r.lay(1, rest);
        far.r.thinkAll(0);
        const ai = far.d.ace.ai, chasing = far.r.objective.groupOf(far.d.id) === 'chase' && far.r.objective.roleOf(far.d.id) === 'defend' && dist(pos(far.d).toArray(), rest) <= CHASE_R;
        const first = chasing && at(ai.waypoint, nodes[0]) && ralliesAt(ai, pos(far.d), nodes[0]);
        // … then node by node, and after the last one the flag itself
        const legs = [];
        for (let i = 0; i < nodes.length; i++) { far.r.place(far.d, nodes[i]); far.r.objective.think(far.d, 20 * (i + 1)); const to = i + 1 < nodes.length ? nodes[i + 1] : flagPoint; legs.push(at(ai.waypoint, to) && ralliesAt(ai, pos(far.d), to)); }
        const through = at(far.d.ace.patrol.center, flagPoint) && far.d.ace.patrol.radius === 40;
        // past the flag without a touch: round again through the chain's lowest node, the marked way in
        far.r.place(far.d, [rest[0], flagPoint[1], rest[2] + 10], facing(0, 1));
        far.r.objective.think(far.d, 100);
        const round = at(ai.waypoint, nodes[nodes.length - 1]) && ralliesAt(ai, pos(far.d), nodes[nodes.length - 1]);
        // beside the chain already: the end of that leg
        const beside = start(B), mid = nodes[0].map((v, k) => (v + nodes[1][k]) / 2);
        beside.r.place(beside.d, [mid[0] + 30, mid[1], mid[2]]);
        beside.r.lay(1, rest);
        beside.r.thinkAll(0);
        const joined = at(beside.d.ace.ai.waypoint, nodes[1]) && ralliesAt(beside.d.ace.ai, pos(beside.d), nodes[1]);
        // still above the whole chain: straight at the flag, and straight round at it again
        const high = start(B), up = [s.x, nodes[0][1] + 60, s.z], upPoint = [up[0], up[1] + lift, up[2]];
        high.r.hang(1, up);
        high.r.thinkAll(0);
        const direct = at(high.d.ace.ai.waypoint, upPoint) && ralliesAt(high.d.ace.ai, pos(high.d), upPoint);
        // the room without landing spots: the islands' chase
        const bare = start({ ...B, landings: undefined });
        bare.r.lay(1, rest);
        bare.r.thinkAll(0);
        const islands = bare.r.objective.groupOf(bare.d.id) === 'chase' && bare.d.ace.ai.rally === null && at(bare.d.ace.ai.waypoint, flagPoint);
        check('bedroomChaseApproach', FLAGS.spotAt(B, rest[0], rest[2]) === s && nodes.length === 3 && first && legs.every(Boolean) && through && round && joined && direct && islands,
            { spot: s.id, chasing, first, legs, through, round, joined, direct, islands });
    });

    guard('bedroomLandedFlagsReached', () => {
        // D-12, flown: on every landing spot of the room a flag lies at the centre, and one bot of its own team, from the
        // hunters' loop, gets to it by the spot's chain and sends it home by touch — without touching anything else. The
        // flag's 30 s on the ground are held off, so that the flight is what is measured (the timer is the backstop, not
        // the proof); the flag is the team's whose pole is on that side of the room, so the bot is never offered the other one
        const starts = [[-260, 450, 330, 1, 0], [260, 450, -330, -1, 0]], rows = [];
        for (const s of B.landings) {
            const team = s.z < 0 ? 0 : 1, from = starts.find(p => Math.hypot(p[0] - s.x, p[2] - s.z) <= CHASE_R && Math.hypot(p[0] - s.x, p[2] - s.z) >= 300) ?? starts[0];
            const r = bedroomRoom(1, { bots: false }), bot = r.add(team, 'hunt', from.slice(0, 3), facing(from[3], from[4]), 'easy'), f = r.flags.flags[team];
            r.lay(team, [s.x, s.y + 1, s.z]);
            let seconds = null;
            r.run(60 * 60, i => { if (f.state === 'ground') f.since = 0; else if (seconds === null) seconds = +(i / 60).toFixed(1); });
            const ret = r.flagEvents.find(e => e.type === 'return');
            rows.push({ id: s.id, s: seconds, by: ret?.by ?? null, down: r.events.find(e => e.type === 'botDown')?.solid ?? (bot.alive ? null : 'down'), from: Math.round(Math.hypot(from[0] - s.x, from[2] - s.z)) });
        }
        check('bedroomLandedFlagsReached', rows.length === B.landings.length && rows.length >= 6 && rows.every(e => e.s !== null && e.s <= 60 && e.by !== null && e.down === null && e.from <= CHASE_R),
            rows.map(e => `${e.id} ${e.s ?? 'never'} s${e.down ? ` DOWN ${e.down}` : ''}`));
    });

    guard('bedroomLoopsCycle', () => {
        // D-10: a hunter with no carrier to fly at cycles the hunters' loop round the middle, and a defender its ring
        // round its own flag: over 40 s each heads for at least three nodes in turn, always the next one of its loop, and
        // is alive at the end, having touched nothing
        const loopOf = (role, ring) => {
            const r = bedroomRoom(2, { bots: false }), spawn = arenaSpawn(B, 0, 2), b = r.add(0, role, spawn.p, spawn.q, role === 'hunt' ? 'hard' : 'easy');
            if (role === 'defend') r.add(0, 'attack', arenaSpawn(B, 0, 1).p, spawn.q); // the quota's attacker: one bot alone would be dealt its role
            const seen = [];
            let ordered = true, near = Infinity;
            r.run(2400, () => {
                const node = r.objective.nodeOf(b.id);
                if (!b.alive || node === null || r.objective.pathOf(b.id) !== null) return;
                near = Math.min(near, dist(pos(b).toArray(), xyz(ring[node])));
                if (seen.length && node === seen[seen.length - 1]) return;
                if (seen.length && node !== (seen[seen.length - 1] + 1) % ring.length) ordered = false;
                seen.push(node);
            });
            return { role: r.objective.roleOf(b.id), changes: seen.length - 1, nodes: seen.slice(0, 8), ordered, alive: b.alive, downs: r.events.filter(e => e.type === 'botDown' && e.bot === b.id).length };
        };
        const hunter = loopOf('hunt', B.routes.hunt.nodes), defender = loopOf('defend', B.routes.defend.nodes[0]);
        const ok = e => e.changes >= 3 && e.ordered && e.alive && e.downs === 0;
        check('bedroomLoopsCycle', hunter.role === 'hunt' && defender.role === 'defend' && ok(hunter) && ok(defender) && B.routes.hunt.nodes.length === 4 && B.routes.defend.nodes[0].length === 4, { hunter, defender });
    });
}

process.exit(failures ? 1 : 0);
