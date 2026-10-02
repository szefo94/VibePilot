// Headless room simulation tests (server/sim/roomSim.mjs + botDirector.mjs over src/sim). No sockets, no browser.
//   node tests/mp-sim.mjs   (part of npm run test:mp)
import { Vector3 } from '../three.module.min.js';
import { RIVAL, RIVAL_SKILL } from '../src/config.js';
import { LIMITS, cleanName } from '../src/net/protocol.js';
import { CALLSIGN_FIRST, CALLSIGN_SECOND } from '../src/net/callsigns.js';
import { FLAG, flagTopY } from '../src/net/teamFlag.js';
import { TERRAIN_SAMPLING, heightAt } from '../src/sim/heightField.js';
import { mulberry32 } from '../src/sim/rng.js';
import { BOT_XP, MAX_CHASERS, createRoomSim } from '../server/sim/roomSim.mjs';
import { BOT_SLOTS, SPAWN_CLEARANCE, createBotDirector } from '../server/sim/botDirector.mjs';

let failures = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };

/** A RoomWorld stand-in: two hilly islets under the team spawns (peaks ≈ y 21), open sea around the flag. */
function hillyWorld() {
    const { cell } = TERRAIN_SAMPLING, nx = 84, nz = 84;
    const islet = (x0, z0) => {
        const h = new Float32Array(nx * nz);
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
            const x = x0 + i * cell, z = z0 + j * cell;
            h[j * nx + i] = Math.max(0, 35 + 35 * Math.sin(x / 140) * Math.cos(z / 160));
        }
        return { x0, z0, nx, nz, h };
    };
    const fields = [islet(-500, -1500), islet(-500, 504)];
    return {
        ready: true, fields, units: [],
        heightAt: (x, z) => heightAt(fields, x, z),
        pickups: { collectibles: [new Vector3(300, 20, -300), new Vector3(-300, 30, 300)], markers: [new Vector3(0, 60, 400)] },
    };
}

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

process.exit(failures ? 1 : 0);
