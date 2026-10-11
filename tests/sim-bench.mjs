// CPU micro-benchmark (CAP-04): the same seeded bot workload, timed on any machine. No sockets, no browser.
// Run it once on the PC, the Pi and each rented VPS (one rental session, D-05): the same seeds give every machine
// identical work (the pose checksum proves it), so µs_pi / µs_other is a fair single-core speed ratio for the capacity table.
//
//   node tests/sim-bench.mjs                  # 4 rooms, 20 s each, median of 3 runs after a 5 s warm-up
//   node tests/sim-bench.mjs --quick          # smoke: 1 room, 2 s, 2 runs, 1 s warm-up
//   node tests/sim-bench.mjs --json           # one JSON line only (for the capacity report)
//   node tests/sim-bench.mjs --map bedroom    # the same, over Phase 8's authored bedroom (solids, fan, flags, objective layer)
//
// Options:
//   --rooms N        rooms simulated side by side (default 4)
//   --seconds S      simulated seconds per run, per room (default 20)
//   --runs N         timed runs; each rebuilds the rooms from the same seeds (default 3)
//   --warmup S       simulated seconds before each run's timing starts (default 5; excluded)
//   --team-size N    pilots per team (default 5 = a real room; more = a Sweep B bench room)
//   --seed N         first room's seed (default 1); room k uses seed + k
//   --map NAME       islands (default) | bedroom. The islands run is exactly what it was (same checksum). A bedroom room is
//                    what a bedroom ctf room is on the server: bedroomWorld() (the real solids and fan), ARENAS.bedroom, the bot
//                    director, the flag engine and the objective layer (routes, passages, the fan gate), the flag engine stepped
//                    every 3rd sim step with every plane's pose as tests/ctf-balance.mjs does; the two scripted humans circle at the
//                    start height, radius 60, round their team's start centre. The table and the JSON line add `map` for it only.
//   --quick          rooms 1, seconds 2, runs 2, warmup 1 (any of them can still be set)
//   --json           print one JSON line instead of the table
//
// Each room: createRoomSim + createBotDirector over tests/helpers/world.mjs's hillyWorld, two scripted humans (one per
// team) flying circles near their team's start, alive and past their spawn grace, so the bots chase, shoot and fight.
// A room-step is sim.step(1) (plus the director's respawns every 3rd step, as the server's 20 Hz tick does); every 3rd
// step a SNAP is built and encoded as the server sends it. Times: process.hrtime.bigint().
// The host block names the CPU model, arch, cores, RAM and Node version only — never the machine's name, user or addresses.
import { arch, cpus, totalmem } from 'node:os';
import { parseArgs } from 'node:util';
import { MODES, MSG, encode, teamSpawn } from '../src/net/protocol.js';
import { ARENAS, arenaSpawn } from '../src/net/arena.js';
import { mulberry32 } from '../src/sim/rng.js';
import { createRoomSim } from '../server/sim/roomSim.mjs';
import { createBotDirector } from '../server/sim/botDirector.mjs';
import { createFlags } from '../server/sim/flags.mjs';
import { createObjective } from '../server/sim/roles.mjs';
import { bedroomWorld, hillyWorld } from './helpers/world.mjs';

const { values: opt } = parseArgs({
    options: {
        rooms: { type: 'string' }, seconds: { type: 'string' }, runs: { type: 'string' }, warmup: { type: 'string' },
        'team-size': { type: 'string' }, seed: { type: 'string' }, map: { type: 'string', default: 'islands' }, quick: { type: 'boolean', default: false }, json: { type: 'boolean', default: false },
    },
});
const num = (v, quick, def, min) => {
    const n = Number(v ?? (opt.quick ? quick : def));
    if (!Number.isFinite(n) || n < min) { console.error(`Invalid option value "${v}" (a number, ${min} or more)`); process.exit(1); }
    return n;
};
const ROOMS = Math.round(num(opt.rooms, 1, 4, 1)), SECONDS = num(opt.seconds, 2, 20, 0.1), RUNS = Math.round(num(opt.runs, 2, 3, 1));
const WARMUP = num(opt.warmup, 1, 5, 0), TEAM = Math.round(num(opt['team-size'], 5, 5, 1)), SEED = Math.round(num(opt.seed, 1, 1, 1));
const STEPS = Math.round(SECONDS * 60), WARM_STEPS = Math.round(WARMUP * 60), SNAP_EVERY = 3;
if (opt.map !== 'islands' && opt.map !== 'bedroom') { console.error(`Invalid --map "${opt.map}" (islands or bedroom)`); process.exit(1); }
const BEDROOM = opt.map === 'bedroom', FLAG_MS = 50; // the flag engine's step: every 3rd sim step (ctf-balance's FLAG_EVERY, FLAG_MS)

/** One room: its sim, director and two scripted humans (ids 1 red, 2 blue). The bedroom's also holds the flag engine and the objective layer. */
function makeRoom(k) {
    if (BEDROOM) return makeBedroom(k);
    const rng = mulberry32(SEED + k), sim = createRoomSim({ world: hillyWorld(), rng });
    const director = createBotDirector(sim, rng, { teamSize: TEAM });
    sim.setHumans([{ id: 1, team: 0, name: 'Bench Red', alive: true }, { id: 2, team: 1, name: 'Bench Blue', alive: true }]);
    const room = { sim, director, tick: 0 };
    fly(room, 0);
    director.sync([1, 1], sim.clock, ['Bench Red', 'Bench Blue']);
    return room;
}
/** A bedroom ctf room as the balance harness assembles it (its own flag feed: the objective layer hears every event, a downed bot lets its flag go). */
function makeBedroom(k) {
    const arena = ARENAS.bedroom, rng = mulberry32(SEED + k), world = bedroomWorld(), room = { tick: 0, poses: [] };
    const feed = ev => {
        if (!ev || ev.type === 'flak') return;
        room.objective.onFlagEvent(ev);
        if (ev.type === 'capture') { room.score[ev.team]++; room.objective.setScore(room.score); }
    };
    const onEvent = ev => { if (ev.type === 'botDown') feed(room.flags.drop(ev.bot)); };
    const sim = createRoomSim({ world, rng, onEvent, levelCap: MODES.ctf.levelCap ?? null, arena });
    const director = createBotDirector(sim, rng, { teamSize: TEAM, arena });
    room.sim = sim; room.director = director; room.score = [0, 0];
    room.flags = createFlags({ arena, heightAt: world.heightAt });
    room.objective = createObjective({ arena, flags: room.flags, sim });
    room.feed = feed;
    sim.setObjective(room.objective);
    sim.setHumans([{ id: 1, team: 0, name: 'Bench Red', alive: true }, { id: 2, team: 1, name: 'Bench Blue', alive: true }]);
    fly(room, 0);
    director.sync([1, 1], sim.clock, ['Bench Red', 'Bench Blue']);
    return room;
}
/** The humans' poses at step `i`: circles of radius 300 near their team's start, about 0.5 units a frame (the bedroom: radius 60, round the start centre at the start height). */
function fly(room, i) {
    for (const [id, team] of [[1, 0], [2, 1]]) {
        let cx, cy, cz, rad, a;
        if (BEDROOM) { [cx, cy, cz] = arenaSpawn(ARENAS.bedroom, team, 2).p; rad = 60; a = i / 120 + team * Math.PI; } // 0.5 u a frame on the smaller circle
        else { [cx, cy, cz] = teamSpawn(team, 2).p; rad = 300; a = i / 600 + team * Math.PI; cy += 20; }
        const yaw = a + Math.PI / 2;
        room.sim.updateHuman(id, { p: [cx + Math.cos(a) * rad, cy, cz + Math.sin(a) * rad], q: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], s: 0.5, alive: true });
    }
}
/** Every plane's pose as the flag engine wants it: the humans by id, then the bots in sim order (server.mjs stepObjective). */
function planes(room) {
    const list = [];
    for (const h of room.sim.humans.values()) list.push({ key: `p${h.id}`, team: h.team, p: h.position.toArray(), alive: true });
    for (const bot of room.sim.bots.values()) { const { x, y, z } = bot.ace.group.position; list.push({ key: bot.id, team: bot.team, p: [x, y, z], alive: bot.alive }); }
    return list;
}
/** One room-step (timed); every SNAP_EVERY-th step one SNAP built and encoded (timed apart). Returns [stepNs, snapNs]. */
function stepRoom(room, i) {
    fly(room, i);
    const t0 = process.hrtime.bigint();
    if (BEDROOM && i % SNAP_EVERY === 0) {
        for (const ev of room.flags.step(FLAG_MS, planes(room))) room.feed(ev);
        room.objective.setStalemate(room.flags.snapshot().stalemate !== null);
    }
    room.sim.step(1);
    if (i % SNAP_EVERY === 0) room.director.tick(room.sim.clock); // respawns due, as the server's 20 Hz tick does
    const t1 = process.hrtime.bigint();
    if (i % SNAP_EVERY !== 0) return [t1 - t0, 0n];
    const sim = room.sim, players = [...sim.humans.values()].map(h => ({ id: h.id, p: h.position.toArray().map(v => +v.toFixed(2)), q: h.quaternion.toArray().map(v => +v.toFixed(4)), s: h.speed, hp: 100, mh: 100, f: 0, alive: true }));
    const snap = { tick: ++room.tick, time: Math.round(sim.clock), players, bots: sim.snapshot(), sh: sim.takeShots(), m: sim.combat.missiles() };
    const fx = sim.takeFx();
    if (fx.length) snap.fx = fx;
    const msg = encode(MSG.SNAP, snap);
    const t2 = process.hrtime.bigint();
    room.bytes = (room.bytes ?? 0) + msg.length;
    return [t1 - t0, t2 - t1];
}
/** FNV-1a over every bot's pose (3 decimals), room by room: identical work gives an identical checksum. */
function checksum(rooms) {
    let h = 0x811c9dc5;
    for (const room of rooms) {
        for (const b of room.sim.bots.values()) {
            const { position: p, quaternion: q } = b.ace.group;
            const s = `${b.id}:${b.alive ? 1 : 0}:${[p.x, p.y, p.z, q.x, q.y, q.z, q.w].map(v => v.toFixed(3)).join(',')};`;
            for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
        }
    }
    return h.toString(16).padStart(8, '0');
}

function run() {
    const rooms = Array.from({ length: ROOMS }, (_, k) => makeRoom(k));
    const bots = rooms.reduce((n, r) => n + r.sim.bots.size, 0) / ROOMS;
    for (let i = 0; i < WARM_STEPS; i++) for (const room of rooms) stepRoom(room, i);
    let stepNs = 0n, snapNs = 0n, snaps = 0;
    for (let i = WARM_STEPS; i < WARM_STEPS + STEPS; i++) {
        for (const room of rooms) {
            const [a, b] = stepRoom(room, i);
            stepNs += a; snapNs += b;
            if (i % SNAP_EVERY === 0) snaps++;
        }
    }
    const usPerRoomStep = Number(stepNs) / 1000 / (STEPS * ROOMS);
    return { usPerRoomStep, usPerBotStep: bots ? usPerRoomStep / bots : 0, usPerSnapEncode: snaps ? Number(snapNs) / 1000 / snaps : 0, bots, checksum: checksum(rooms),
        snapBytes: Math.round(rooms.reduce((n, r) => n + (r.bytes ?? 0), 0) / Math.max(1, snaps)) };
}
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const r2 = v => Math.round(v * 100) / 100;

const runs = [];
for (let k = 0; k < RUNS; k++) runs.push(run());
const result = {
    kind: 'sim-bench',
    ...(BEDROOM ? { map: 'bedroom' } : {}),
    usPerRoomStep: r2(median(runs.map(r => r.usPerRoomStep))),
    usPerBotStep: r2(median(runs.map(r => r.usPerBotStep))),
    usPerSnapEncode: r2(median(runs.map(r => r.usPerSnapEncode))),
    botsPerRoom: runs[0].bots, snapBytes: runs[0].snapBytes,
    runs: runs.map(r => ({ usPerRoomStep: r2(r.usPerRoomStep), usPerBotStep: r2(r.usPerBotStep), usPerSnapEncode: r2(r.usPerSnapEncode), checksum: r.checksum })),
    checksum: runs[0].checksum, deterministic: runs.every(r => r.checksum === runs[0].checksum),
    config: { rooms: ROOMS, seconds: SECONDS, runs: RUNS, warmup: WARMUP, teamSize: TEAM, seed: SEED },
    host: { cpu: cpus()[0]?.model?.trim() ?? 'unknown', arch: arch(), cores: cpus().length, ramGb: Math.round(totalmem() / 1024 ** 3 * 10) / 10, node: process.version },
};
const ok = [result.usPerRoomStep, result.usPerBotStep, result.usPerSnapEncode].every(v => Number.isFinite(v) && v > 0) && result.botsPerRoom > 0 && result.deterministic;

if (opt.json) console.log(JSON.stringify(result));
else {
    const h = result.host;
    console.log(`sim-bench · ${h.cpu} · ${h.arch} · ${h.cores} cores · ${h.ramGb} GB · Node ${h.node}`);
    console.log(`  ${ROOMS} ${BEDROOM ? 'bedroom ' : ''}room(s) × ${SECONDS} s, ${RUNS} run(s) after ${WARMUP} s warm-up, ${TEAM} a side (${result.botsPerRoom} bots + 2 humans per room)`);
    console.log('  run   µs/room-step   µs/bot-step   µs/SNAP   checksum');
    result.runs.forEach((r, i) => console.log(`  ${String(i + 1).padStart(3)}   ${String(r.usPerRoomStep).padStart(12)}   ${String(r.usPerBotStep).padStart(11)}   ${String(r.usPerSnapEncode).padStart(7)}   ${r.checksum}`));
    console.log(`  median ${String(result.usPerRoomStep).padStart(9)}   ${String(result.usPerBotStep).padStart(11)}   ${String(result.usPerSnapEncode).padStart(7)}   ${result.deterministic ? 'deterministic' : 'NOT deterministic'}`);
    console.log(`  SNAP ≈ ${result.snapBytes} bytes; one room at 60 Hz ≈ ${r2(result.usPerRoomStep * 60 / 10000)} % of a core`);
    console.log(`${ok ? 'PASS' : 'FAIL'} simBench`);
}
process.exit(ok ? 0 : 1);
