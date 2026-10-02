// Headless room simulation tests (server/sim/roomSim.mjs + botDirector.mjs over src/sim). No sockets, no browser.
//   node tests/mp-sim.mjs   (part of npm run test:mp)
import { Vector3 } from '../three.module.min.js';
import { RIVAL, RIVAL_SKILL } from '../src/config.js';
import { LIMITS, cleanName } from '../src/net/protocol.js';
import { CALLSIGN_FIRST, CALLSIGN_SECOND } from '../src/net/callsigns.js';
import { FLAG, flagTopY } from '../src/net/teamFlag.js';
import { TERRAIN_SAMPLING, heightAt } from '../src/sim/heightField.js';
import { mulberry32 } from '../src/sim/rng.js';
import { createRoomSim } from '../server/sim/roomSim.mjs';
import { BOT_SLOTS, createBotDirector } from '../server/sim/botDirector.mjs';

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

process.exit(failures ? 1 : 0);
