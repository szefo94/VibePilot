// Capture-the-flag bot balance: whole headless CTF matches of the server's bots, measured. A report, not a gate.
//   npm run balance:ctf -- [--map islands] [--seeds 1..16] [--seconds 300] [--humans 0] [--json]
//
//   --map      islands (default): the seeded island arena over hillyWorld · bedroom: the authored room over its real
//              world (tests/helpers/world.mjs bedroomWorld — the solids, the fan, the routes)
//   --seeds    a range (1..16) or a list (3,7,11) of room seeds; one match per seed (default 1..16)
//   --seconds  simulated seconds per match (default 300; a real match is 600)
//   --humans   0: bots only, five a side (default) · 1: one scripted human on Red, a defender — it flies a 300-radius
//              circle over its own flag, takes the bots' hits (100 HP) and is back 3 s after it goes down
//   --json     one JSON line ({ "kind": "ctf-balance", … }) instead of the table
//
// Each match is the room the server runs, without sockets: createRoomSim and createBotDirector in the arena
// (src/net/arena.js ARENAS.islands), the flag engine (server/sim/flags.mjs) and the objective layer (server/sim/roles.mjs)
// over tests/helpers/world.mjs's hillyWorld. As on the server's 20 Hz tick, every third sim step the flag engine is stepped
// 50 ms with every plane's pose, its events go to the objective layer, a downed carrier's flag is released (it parachutes,
// plan 02), the stalemate's artillery takes HP off a bot carrier (plan 03), and the director respawns who is due.
// playMatch() is also what tests/mp-sim.mjs gates on (ctfLoneHumanFullMatch, ctfCaptureRate), so this tool reports the
// very thing the suite checks.
//
// Reference (04-RESEARCH Pattern 1.3, a throw-away prototype on the same world: no parachute, no wall, TDM respawns):
// 0.83–0.88 captures / match, 10 / 16 matches with a capture, first capture ≈ 170–195 s at the D-07 mix
// hunt, attack, attack, defend, hunt. One more attacker gave 1.31; one attacker on a weak slot 0.19; mirrored lanes 0.00.
// Measured with this harness on the real flag engine and arena, on the code it was committed with (plan 04-04):
//   bots only, seeds 1..16, 300 s    1.19 captures / match, 11 / 16 matches with a capture, median first capture 115 s
//   one human defender, 1..24, 600 s 3.21 captures / match, 24 / 24, median first capture 133 s, no bot at the wall
// The same layer scored 0.44 (bots only, 16 seeds) before two corrections the prototype did not need — the brain keeps a
// target it holds without asking for the list again (roomSim now asks), and it drops a rally 250 short of a flag, where
// a hurt bot turns away to a medkit (the layer now rallies through the flag). A change that brings those numbers back
// has most likely undone one of the two.
// Read the ordering, not the decimals: at 16 matches the noise is about ±0.3 captures.
//
// The numbers to turn are data: ARENAS.islands.routes (lanes, commitR, the defenders' radius and leash, the hunters'
// circle) and the named constants at the top of server/sim/roles.mjs.
//
// The bedroom (--map bedroom; Phase 8) is measured by the same match, and what it adds is written for that map only, so
// the islands report stays what it was, byte for byte:
//   deaths.solid   bots downed on furniture — a hard piece, the room's shell, the fan's hub or rod, or bedding that took
//                  the last HP: the deaths D-10 is about. solidBy counts them by the solid's id
//   deaths.fan     bots downed by a turning blade: the loss D-11 and D-23 accept, kept apart from the furniture's
//   solidPerBotMinute, fanPerBotMinute   those two per minute of bot flight (botMinutes: living bot-frames / 3600)
//   softHits       HP costs of soft contact (bedding, the curtain, the plush toy), all bots
//   lives          an attacker's life has flown its route once it was within PATH_NODE_R + LANE_SLACK of a node in the
//                  second half of one of its team's attack routes; byRoute splits the lives, and the flags taken, by route
//   teamCaptures, teamBalance, fair      [red, blue], |red − blue| / all, and fairSplit — D-03's line in one place
// Measured on the tree this was committed with (plan 08-03), bots only, seeds 1..16, 300 s: see 08-03-SUMMARY.md.
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { LIMITS, MODES } from '../src/net/protocol.js';
import { ARENAS, arenaOutsideSoft, zoneOf } from '../src/net/arena.js';
import { mulberry32 } from '../src/sim/rng.js';
import { createRoomSim } from '../server/sim/roomSim.mjs';
import { createBotDirector } from '../server/sim/botDirector.mjs';
import { createFlags } from '../server/sim/flags.mjs';
import { LANE_NODE_R, PATH_NODE_R, createObjective } from '../server/sim/roles.mjs';
import { bedroomWorld, hillyWorld } from './helpers/world.mjs';

/** Sim steps per server tick, and the match-clock ms a tick adds (the server's 20 Hz). */
export const FLAG_EVERY = 3, FLAG_MS = 50;
/** The scripted human: its id, its circle's radius over its own flag, its HP. */
export const SOLO = Object.freeze({ id: 1, team: 0, name: 'Solo', radius: 300, hp: 100 });
/** An attacker has flown its lane once it was within the node's own radius of one of its team's lane nodes, give or take this (a think comes every 20 frames). */
export const LANE_SLACK = 20;

/**
 * D-03's line for a team split of captures, in one place: fair when the two teams are within a quarter of all the captures
 * of each other — or, while the count is too small for that to mean anything, within the two-sigma band of a fair coin
 * (2 √n). The quarter alone fails an even map more than one time in twenty below about 64 captures (the islands
 * themselves split 25 : 14 over seeds 1..32); from there on it is the line.
 */
export function fairSplit(red, blue) {
    return Math.abs(red - blue) <= Math.max(0.25 * (red + blue), 2 * Math.sqrt(red + blue));
}

/**
 * One headless CTF match → what happened in it.
 *   seed      the room's seed (every bot draw comes from it)
 *   seconds   simulated seconds
 *   humans    0 | 1 (the scripted defender on Red; its bots are then four)
 *   onStep    optional (i, room) after every sim step — room: { sim, flags, objective, director, arena }
 *   onDown    optional (ev, cause, room) at every bot that goes down, before its flag is released (a tuning run reads where and how)
 *   map       'islands' (default) | 'bedroom': the ARENAS row played, over its world (hillyWorld; the authored bedroomWorld)
 *   arena     optional: an arena row of the caller's own instead of ARENAS[map] (an authored one is played over bedroomWorld)
 * → { captures: [red, blue], firstCapture (s | null), pickups, catches, returns: { touch, timer, outside }, drops,
 *     deaths: { fire, collision, crash, wall }, attackerDeaths: the same for bots that were attackers,
 *     lives: attacker lives ended { n, flown (reached their lane first), short: [{ id, cause, s, age (s it lasted) }] },
 *     softFrames (bot-frames past the turn-back line), frames, outside (living bots past the wall, ever), flak,
 *     roles: [team 0's, team 1's] by bot id at the end, humanRole, soloDowns }
 *   and in an authored arena (the bedroom) also deaths.solid and deaths.fan (attackerDeaths alike), solidBy { solid id: n },
 *   softHits, botMinutes and byRoute { route id: { lives, flown, pickups } } (the header describes them)
 */
export function playMatch({ seed, seconds = 300, humans = 0, onStep = null, onDown = null, map = 'islands', arena = undefined }) {
    if (!arena && !Object.hasOwn(ARENAS, map)) throw new Error(`ctf-balance: unknown map "${map}"`);
    arena ??= ARENAS[map];
    const rng = mulberry32(seed), world = arena.authored ? bedroomWorld() : hillyWorld();
    const zero = () => (arena.authored ? { fire: 0, collision: 0, crash: 0, wall: 0, solid: 0, fan: 0 } : { fire: 0, collision: 0, crash: 0, wall: 0 });
    const stats = { seed, captures: [0, 0], firstCapture: null, pickups: 0, catches: 0, returns: { touch: 0, timer: 0, outside: 0 }, drops: 0,
        deaths: zero(), attackerDeaths: zero(), lives: { n: 0, flown: 0, short: [] }, softFrames: 0, frames: 0, outside: 0, flak: 0, soloDowns: 0 };
    if (arena.authored) { stats.solidBy = {}; stats.byRoute = {}; }
    const flown = new Map(); // bot id → this attacker life: { since (step), at (has it reached its lane?), route (the route it flew, a room with routes) }
    const solo = humans ? { hp: SOLO.hp, alive: true, backAt: 0, p: [0, 0, 0] } : null;
    // A team's lane nodes, as roles.mjs places them: beside the middle, to the right of the team's direction of travel
    const mid = { x: (arena.flags[0].x + arena.flags[1].x) / 2, z: (arena.flags[0].z + arena.flags[1].z) / 2 };
    const nodes = [0, 1].map(team => {
        const dx = arena.flags[1 - team].x - arena.flags[team].x, dz = arena.flags[1 - team].z - arena.flags[team].z, d = Math.hypot(dx, dz) || 1;
        return arena.routes.attack.lanes.map(lane => ({ x: mid.x - dz / d * lane, z: mid.z + dx / d * lane }));
    });
    // A room with routes of its own: the nodes in the second half of each of a team's attack routes — an attacker within
    // the layer's own arrival radius of one of them (give or take the same slack) has flown its route
    const far = arena.routes.paths ? [0, 1].map(team => arena.routes.paths.filter(p => p.team === team && p.role === 'attack').flatMap(p => p.nodes.slice(Math.floor(p.nodes.length / 2)))) : null;
    const atNode = far
        ? (team, p) => far[team].some(n => Math.hypot(p.x - n.x, p.y - n.y, p.z - n.z) <= PATH_NODE_R + LANE_SLACK)
        : (team, p) => nodes[team].some(n => Math.hypot(p.x - n.x, p.z - n.z) <= LANE_NODE_R + LANE_SLACK);
    /** The count of route `id` in the bedroom's byRoute. */
    const route = id => (stats.byRoute[id] ??= { lives: 0, flown: 0, pickups: 0 });
    let sim = null, flags = null, objective = null, room = null, step = 0;

    /** An event of the flag engine: counted, and handed to the objective layer as server.mjs does. */
    function feed(ev) {
        if (!ev) return;
        if (ev.type === 'flak') { shell(ev); return; }
        objective.onFlagEvent(ev);
        if (ev.type === 'capture') {
            stats.captures[ev.team]++;
            stats.firstCapture ??= +(step / 60).toFixed(1);
            objective.setScore(stats.captures);
            endLife(ev.by, null); // it flew its lane and scored: a whole attacker life
        } else if (ev.type === 'pickup') {
            stats.pickups++;
            const id = stats.byRoute && objective.pathOf(ev.by); // the route that got it there (the carrier's own route comes with its next think)
            if (id) route(id).pickups++;
        }
        else if (ev.type === 'catch') stats.catches++;
        else if (ev.type === 'drop') stats.drops++;
        else if (ev.type === 'return') stats.returns[ev.by !== null ? 'touch' : ev.reason === 'outside' ? 'outside' : 'timer']++;
    }
    /** The artillery's burst on a carrier: a bot loses the HP and goes down at 0, as server.mjs shell() does it. */
    function shell(ev) {
        stats.flak++;
        const bot = sim.bots.get(ev.key);
        if (!bot?.alive) return;
        bot.ace.hp -= ev.dmg;
        if (bot.ace.hp <= 0) sim.downBot(bot.id, null, { crash: true });
    }
    /** An attacker's life is over (down: `cause`; null: it scored): did it get to its lane first? */
    function endLife(id, cause) {
        if (!flown.has(id)) return;
        stats.lives.n++;
        const life = flown.get(id);
        if (life.at || cause === null) stats.lives.flown++;
        else stats.lives.short.push({ id, cause, s: +(step / 60).toFixed(1), age: +((step - life.since) / 60).toFixed(1) });
        if (stats.byRoute && life.route) { route(life.route).lives++; if (life.at || cause === null) route(life.route).flown++; }
        flown.delete(id);
    }
    function onEvent(ev) {
        if (ev.type === 'playerHit') {
            if (solo?.alive && ev.victim === SOLO.id && (solo.hp -= ev.dmg) <= 0) { // the scripted human goes down like a player: its flag falls, it is back in 3 s
                solo.alive = false; solo.backAt = sim.clock + LIMITS.respawnMs; stats.soloDowns++;
                sim.updateHuman(SOLO.id, { alive: false });
                feed(flags.drop(`p${SOLO.id}`));
            }
            return;
        }
        if (ev.type !== 'botDown') return;
        const p = sim.bots.get(ev.bot).ace.group.position;
        // What downed it, each decision's own number: another pilot's fire; a mid-air collision; a turning blade (D-11, D-23:
        // the loss the owner accepts); any other solid — furniture, the room's shell, the fan's hub or rod, bedding that
        // took the last HP (D-10); the arena's wall; else a crash (terrain, the stalemate's artillery, a non-finite pose)
        const cause = ev.by !== null && ev.by !== undefined ? 'fire' : ev.col !== undefined ? 'collision' : ev.solid === 'fan' ? 'fan' : typeof ev.solid === 'string' ? 'solid'
            : zoneOf(arena, p.x, p.z) === 'out' ? 'wall' : 'crash';
        stats.deaths[cause]++;
        if (cause === 'solid') stats.solidBy[ev.solid] = (stats.solidBy[ev.solid] ?? 0) + 1;
        onDown?.(ev, cause, room);
        if (objective.roleOf(ev.bot) === 'attack') stats.attackerDeaths[cause]++;
        endLife(ev.bot, cause);
        feed(flags.drop(ev.bot)); // a downed carrier's flag is released where it was (server.mjs dropFlag)
    }

    sim = createRoomSim({ world, rng, onEvent, levelCap: MODES.ctf.levelCap ?? null, arena });
    const director = createBotDirector(sim, rng, { arena });
    flags = createFlags({ arena, heightAt: world.heightAt }); // handed on unbound: an authored world answers the surface under a height
    objective = createObjective({ arena, flags, sim });
    sim.setObjective(objective);
    room = { sim, flags, objective, director, arena };

    /** The scripted human's pose at step i: a circle over its own flag at the height pilots start at, about 0.5 units a frame. */
    function fly(i) {
        if (!solo.alive && sim.clock >= solo.backAt) { solo.alive = true; solo.hp = SOLO.hp; }
        const site = arena.flags[SOLO.team], a = i / 600, yaw = a + Math.PI / 2;
        solo.p = [site.x + Math.sin(a) * SOLO.radius, arena.starts.y, site.z + Math.cos(a) * SOLO.radius];
        sim.updateHuman(SOLO.id, { p: solo.p, q: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], s: 0.5, alive: solo.alive, t: sim.clock });
    }
    /** Every plane's pose as the flag engine wants it: humans by id, then the bots in sim order (server.mjs stepObjective). */
    function planes() {
        const list = solo ? [{ key: `p${SOLO.id}`, team: SOLO.team, p: solo.p, alive: solo.alive }] : [];
        for (const bot of sim.bots.values()) { const { x, y, z } = bot.ace.group.position; list.push({ key: bot.id, team: bot.team, p: [x, y, z], alive: bot.alive }); }
        return list;
    }

    if (solo) { sim.setHumans([{ id: SOLO.id, team: SOLO.team, name: SOLO.name, alive: true }]); fly(0); }
    director.sync([solo ? 1 : 0, 0], 0, solo ? [SOLO.name] : []);
    for (const steps = Math.round(seconds * 60); step < steps; step++) {
        if (solo) fly(step);
        if (step % FLAG_EVERY === 0) {
            for (const ev of flags.step(FLAG_MS, planes())) feed(ev);
            objective.setStalemate(flags.snapshot().stalemate !== null);
        }
        sim.step(1);
        if (step % FLAG_EVERY === FLAG_EVERY - 1) director.tick(sim.clock);
        for (const bot of sim.bots.values()) {
            if (!bot.alive) continue;
            const p = bot.ace.group.position;
            stats.frames++;
            if (zoneOf(arena, p.x, p.z) === 'out') stats.outside++;
            else if (arenaOutsideSoft(arena, p.x, p.z)) stats.softFrames++;
            if (objective.roleOf(bot.id) !== 'attack') { flown.delete(bot.id); continue; } // no longer an attacker: not an attacker's life
            const life = flown.get(bot.id) ?? { since: step, at: false };
            life.at ||= atNode(bot.team, p);
            if (stats.byRoute) { const id = objective.pathOf(bot.id); if (id && !id.endsWith('carry')) life.route = id; }
            flown.set(bot.id, life);
        }
        onStep?.(step, room);
    }
    stats.roles = [0, 1].map(team => Object.fromEntries([...sim.bots.values()].filter(b => b.team === team).map(b => [b.id, objective.roleOf(b.id)])));
    stats.humanRole = solo ? objective.humanRole(SOLO.id) ?? null : null;
    if (arena.authored) {
        stats.softHits = [...sim.bots.values()].reduce((t, b) => t + (b.softHits ?? 0), 0);
        stats.botMinutes = +(stats.frames / 3600).toFixed(2);
    }
    return stats;
}

/** '1..16' or '3,7,11' → the seeds. */
export function parseSeeds(text) {
    const range = /^(\d+)\.\.(\d+)$/.exec(text);
    if (range) { const a = Number(range[1]), b = Number(range[2]); return Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i); }
    return text.split(',').map(Number).filter(n => Number.isInteger(n) && n >= 0);
}

/**
 * The summary of several matches: captures per match, matches with a capture, the median first capture. Rows of an
 * authored arena (the bedroom: deaths.solid is defined) add the furniture's and the fan's toll, each per bot-minute, the
 * soft hits, the routes flown and the team split with its fairness (fairSplit).
 */
export function summarise(rows) {
    const n = rows.length, caps = rows.map(r => r.captures[0] + r.captures[1]), firsts = rows.map(r => r.firstCapture).filter(v => v !== null).sort((a, b) => a - b);
    const sum = pick => rows.reduce((t, r) => t + pick(r), 0);
    const total = {
        matches: n, perMatch: n ? +(caps.reduce((a, b) => a + b, 0) / n).toFixed(2) : 0, withCapture: caps.filter(c => c > 0).length,
        medianFirst: firsts.length ? firsts[Math.floor((firsts.length - 1) / 2)] : null,
        pickups: sum(r => r.pickups), catches: sum(r => r.catches), drops: sum(r => r.drops),
        returns: { touch: sum(r => r.returns.touch), timer: sum(r => r.returns.timer), outside: sum(r => r.returns.outside) },
        attackerDeaths: { fire: sum(r => r.attackerDeaths.fire), collision: sum(r => r.attackerDeaths.collision), crash: sum(r => r.attackerDeaths.crash), wall: sum(r => r.attackerDeaths.wall) },
        wallDeaths: sum(r => r.deaths.wall), lives: sum(r => r.lives.n), livesFlown: sum(r => r.lives.flown),
        softShare: +(sum(r => r.softFrames) / Math.max(1, sum(r => r.frames))).toFixed(4), outside: sum(r => r.outside),
    };
    if (!rows.some(r => r.deaths.solid !== undefined)) return total; // the islands: exactly what it always was
    const room = rows.filter(r => r.deaths.solid !== undefined), add = pick => room.reduce((t, r) => t + pick(r), 0), merge = (into, from, plus) => { for (const [k, v] of Object.entries(from ?? {})) into[k] = plus(into[k], v); return into; };
    const botMinutes = +add(r => r.botMinutes).toFixed(2), red = add(r => r.captures[0]), blue = add(r => r.captures[1]);
    Object.assign(total.attackerDeaths, { solid: add(r => r.attackerDeaths.solid), fan: add(r => r.attackerDeaths.fan) });
    return Object.assign(total, {
        deaths: { fire: add(r => r.deaths.fire), collision: add(r => r.deaths.collision), crash: add(r => r.deaths.crash), wall: add(r => r.deaths.wall), solid: add(r => r.deaths.solid), fan: add(r => r.deaths.fan) },
        solidDeaths: add(r => r.deaths.solid), fanDeaths: add(r => r.deaths.fan), softHits: add(r => r.softHits), botMinutes,
        // D-10's measure: furniture deaths alone, with neither the blades' losses nor the artillery's in it — and the blades' own
        solidPerBotMinute: +(add(r => r.deaths.solid) / Math.max(botMinutes, 1e-9)).toFixed(3), fanPerBotMinute: +(add(r => r.deaths.fan) / Math.max(botMinutes, 1e-9)).toFixed(3),
        solidBy: Object.fromEntries(Object.entries(room.reduce((all, r) => merge(all, r.solidBy, (a = 0, b) => a + b), {})).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))),
        byRoute: room.reduce((all, r) => merge(all, r.byRoute, (a = { lives: 0, flown: 0, pickups: 0 }, b) => ({ lives: a.lives + b.lives, flown: a.flown + b.flown, pickups: a.pickups + b.pickups })), {}),
        teamCaptures: [red, blue], teamBalance: +(Math.abs(red - blue) / Math.max(1, red + blue)).toFixed(3), fair: fairSplit(red, blue),
    });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { values: opt } = parseArgs({ options: { map: { type: 'string', default: 'islands' }, seeds: { type: 'string', default: '1..16' }, seconds: { type: 'string', default: '300' }, humans: { type: 'string', default: '0' }, json: { type: 'boolean', default: false } } });
    const seeds = parseSeeds(opt.seeds), seconds = Number(opt.seconds), humans = Number(opt.humans) ? 1 : 0, map = opt.map, room = map !== 'islands';
    if (!seeds.length || !(seconds > 0) || !Object.hasOwn(ARENAS, map)) { console.error('Usage: node tests/ctf-balance.mjs [--map islands|bedroom] [--seeds 1..16] [--seconds 300] [--humans 0|1] [--json]'); process.exit(1); }
    const t0 = performance.now(), rows = seeds.map(seed => playMatch({ seed, seconds, humans, map })), total = summarise(rows);
    if (opt.json) console.log(JSON.stringify(room ? { kind: 'ctf-balance', map, seconds, humans, seeds, total, rows } : { kind: 'ctf-balance', seconds, humans, seeds, total, rows }));
    else {
        const d = o => `${o.fire}/${o.collision}/${o.crash}/${o.wall}`;
        console.log(`CTF balance · ${room ? `${map} · ` : ''}${seconds} s a match · ${humans ? 'one scripted human defender on Red' : 'bots only'} · ${seeds.length} seeds`);
        console.log(`seed  captures  first s  pickups  catches  drops  returns t/30s/out  attacker deaths fire/coll/crash/wall  lanes flown  wall${room ? '  solid  fan' : ''}`);
        for (const r of rows) {
            console.log(`${String(r.seed).padStart(4)}  ${`${r.captures[0]} : ${r.captures[1]}`.padEnd(8)}  ${String(r.firstCapture ?? '-').padStart(7)}  ${String(r.pickups).padStart(7)}  ${String(r.catches).padStart(7)}  `
                + `${String(r.drops).padStart(5)}  ${`${r.returns.touch}/${r.returns.timer}/${r.returns.outside}`.padEnd(17)}  ${d(r.attackerDeaths).padEnd(36)}  ${`${r.lives.flown}/${r.lives.n}`.padEnd(11)}  ${room ? `${String(r.deaths.wall).padStart(4)}  ${String(r.deaths.solid).padStart(5)}  ${String(r.deaths.fan).padStart(3)}` : r.deaths.wall}`);
        }
        console.log(`captures / match ${total.perMatch} · matches with a capture ${total.withCapture} / ${total.matches} · median first capture ${total.medianFirst ?? '-'} s`
            + ` · wall deaths ${total.wallDeaths} · attacker lives that flew their lane ${total.livesFlown} / ${total.lives} · bot-frames past the turn-back line ${(total.softShare * 100).toFixed(2)} %`
            + ` · ${((performance.now() - t0) / 1000).toFixed(1)} s`);
        if (room) {
            const worst = Object.entries(total.solidBy).slice(0, 3).map(([id, k]) => `${id} ${k}`).join(', ') || 'none';
            console.log(`furniture deaths / bot-minute ${total.solidPerBotMinute} (${total.solidDeaths} in ${total.botMinutes} bot-minutes; most on: ${worst}) · fan deaths / bot-minute ${total.fanPerBotMinute} (${total.fanDeaths})`
                + ` · soft hits ${total.softHits} · team captures ${total.teamCaptures[0]} : ${total.teamCaptures[1]} (${total.fair ? 'a fair split' : 'NOT a fair split'}) · outside ${total.outside}`);
            console.log(`routes (lives flown / lives, flags taken): ${Object.entries(total.byRoute).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([id, v]) => `${id} ${v.flown}/${v.lives}, ${v.pickups}`).join(' · ')}`);
        }
    }
}
