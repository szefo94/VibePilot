// The co-op wave run (COOP-01, COOP-03): waves of enemy server bots against the humans' wing, as a small state machine
// the room's tick steps inside the live match.
//
// No sockets, no DOM and no clock but the one it is handed: server.mjs owns the room, hands step() the time the match
// clock just advanced (whole milliseconds, stall-capped, nothing while the room is empty) and sends what comes back (WAVE,
// the wave's XP, the won run as a match end). The run adds those deltas up (`now`), so a breather is 20 s of match clock
// and nothing else. Its random draws — the side a wave comes from, the enemies' callsigns — come from the room's own rng.
//
//   createWaveRun({ rules: { waves, difficulty, loneWolf }, humans, rng, sim, world, centroid? })
//     rules    the room's (src/net/protocol.js cleanRules): 5..8 waves, difficulty 0..2 (only the curve's growth), lone wolf
//     humans   the pilots present when the run starts; step()'s ctx.humans renews it, and the next wave is sized from it
//     sim      the room's sim (roomSim.mjs): the run adds its enemies to it as team 1 and takes their records out again
//     world    the RoomWorld (heightAt): no enemy is put into a hillside
//     centroid { x, z } the wave is aimed at (default: the middle of the living humans the sim knows, else team 0's start)
//   → { state, w, step, snapshot, result, isEnemy, enemyNames, onEnemyDown, _debugNow }
//
// States: 'wave' (w's enemies fly) → 'breather' (COOP.breatherMs) → 'wave' (w + 1) … → 'won' once wave `waves` is
// cleared. 'lost' is plan 06's (the pool); until then a run can only be won, or cut short by the room's time limit.
// A wave is the wing src/net/coopRun.js composes for the humans present: composeWave(waveBudget(w, humans, rules), w,
// waves) pilots of three tiers. At most COOP.maxEnemies of them fly at once; the rest wait in `queue` (aces first, as
// composed) and come in, one for each enemy that falls. The wave is cleared when nobody of it is left in the air or
// waiting. Nothing here reads how the humans are doing: only how many they are and which wave it is (no rubber-banding).
//
// Enemies are roomSim bots of team 1 with radar and no rally (`quiet: false`, `rally: false`): the brain gets a ping of
// the nearest pilot of the wing every scan and flies there, so a wave comes to the wing wherever it is, and it sees at its
// full range from its first step (a rallying bot sees 150 only). They do not farm the bases. The director never knows
// them (it fills team 0 only): they have no slot and never respawn.
// They appear COOP.spawnDist from the wing's centroid on the side the wave comes from, spread over an arc of ±ARC, each
// at least SPAWN_CLEARANCE from every other aircraft, inside EDGE of the map and clear of the terrain, heading for the wing.
//
//   step(dtMs, ctx)   ctx: { centroid?: { x, z }, humans?: n } → events, in this order:
//     the records of the enemies downed since the last step leave the sim (never inside a sim step: see onEnemyDown)
//     'wave':     queued enemies come in while there is room              → { type: 'release', alive, queued }
//                 nobody left in the air or waiting                       → { type: 'cleared', w }, then
//                   the last wave                                          → { type: 'won', w }
//                   any other: the breather starts                         → { type: 'breather', w, left: COOP.breatherMs }
//     'breather': at exactly COOP.breatherMs of this clock the next wave   → { type: 'wave', …snapshot() }
//   onEnemyDown(id)   server.mjs's word that enemy `id` went down (the sim's botDown): it no longer counts, and its record
//                     is taken out of the sim by the next step() — not here, because this is called from inside the
//                     sim's own step (a bullet hit, a collision), where removing a bot would cut into the loops running
//   snapshot()        the WAVE message: { w, of, state, left? (breather), kind, from, tiers, alive, queued }
//   result()          the run for the match end: { kind: 'run', won, grade, points, waves, cleared, bossCleared, livesUsed,
//                     ms, loneWolf, difficulty, retried } (src/net/coopRun.js gradeRun). `cleared` counts the normal waves
//                     only; clearing the last wave sets bossCleared (plan 07 makes that wave the boss)
//   isEnemy(name)     whether `name` is, or was, an enemy of this run (server.mjs: such a pilot gets no stats row)
//   enemyNames()      every callsign this run has used (the director gives none of them to an allied bot)
//   _debugNow(ms)     tests only: this clock jumps ms ahead (a breather without 20 s of test); nothing else is stepped
import { MAP_BOUNDARY, RIVAL, groundLevel } from '../../src/config.js';
import { pickCallsign } from '../../src/net/callsigns.js';
import { COOP, SECTORS, composeWave, gradeRun, spawnSector, waveBudget } from '../../src/net/coopRun.js';
import { teamSpawn } from '../../src/net/protocol.js';
import { SPAWN_CLEARANCE } from './botDirector.mjs';

/** Half the arc a wave is spread over, in radians (±35°). */
export const ARC = 35 * Math.PI / 180;
/** No enemy appears farther out than this (the bots' own turn-back line, RIVAL.boundaryFrac of the map). */
export const EDGE = RIVAL.boundaryFrac * MAP_BOUNDARY;
const SPAWN_Y = groundLevel + 95, ROW_Y = 30, RING = 150, RINGS = 3; // spawn heights (three rows) and the fallback rings behind the arc
const TIERS = ['hard', 'medium', 'easy'];

export function createWaveRun({ rules = {}, humans = 1, rng, sim, world, centroid = null }) {
    const waves = Number.isInteger(rules.waves) ? Math.min(COOP.maxWaves, Math.max(COOP.minWaves, rules.waves)) : COOP.defaultWaves;
    const difficulty = rules.difficulty === 1 || rules.difficulty === 2 ? rules.difficulty : 0, loneWolf = rules.loneWolf === true;
    const enemies = new Map(); // id → name: this wave's enemies in the air
    const queue = [];          // tier names of this wave still to come in
    const gone = [];           // ids downed since the last step: their records leave the sim at the next one
    const names = new Map();   // lowercased → callsign: every enemy of this run
    let w = 0, state = 'wave', now = 0, breatherUntil = 0, cleared = 0, bossCleared = false, present = humans, spawned = 0, slot = 0, slots = 1;
    let tiers = { hard: 0, medium: 0, easy: 0 }, from = 'north';
    const livesUsed = 0, kind = 'wing'; // plan 06: the pool, ground objectives; plan 07: the boss
    const home = teamSpawn(0, 2).p, centre = { x: home[0], z: home[2] };

    /** Where the wing is: the given point, else the middle of the living humans the sim knows; kept from the last time it was known. */
    function aim(given) {
        if (Number.isFinite(given?.x) && Number.isFinite(given?.z)) { centre.x = given.x; centre.z = given.z; return; }
        let x = 0, z = 0, n = 0;
        for (const h of sim.humans.values()) if (h.posed && h.alive) { x += h.position.x; z += h.position.z; n++; }
        if (n) { centre.x = x / n; centre.z = z / n; }
    }

    /** Every aircraft a new enemy must keep clear of. */
    function busy() {
        const list = [];
        for (const b of sim.bots.values()) if (b.alive) list.push(b.ace.group.position);
        for (const h of sim.humans.values()) if (h.posed && h.alive) list.push(h.position);
        return list;
    }
    const clamp = v => Math.max(-EDGE, Math.min(EDGE, v));
    /** Candidate spawn k of this wave: a place on its arc (slot k of `slots`), one of three heights; past the arc's slots, a ring farther out. */
    function candidate(k) {
        const i = k % slots, ring = Math.floor(k / slots) % RINGS, [sx, sz] = SECTORS[from];
        const a = Math.atan2(sx, sz) + (slots > 1 ? (i / (slots - 1) - 0.5) * 2 * ARC : 0), d = COOP.spawnDist + ring * RING;
        const x = clamp(centre.x + Math.sin(a) * d), z = clamp(centre.z + Math.cos(a) * d);
        const y = Math.max(SPAWN_Y + ROW_Y * ((i + ring) % 3), world.heightAt(x, z) + RIVAL.groundMargin);
        return [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2)];
    }
    /** A spawn for the next enemy: its own place on the arc, or the next one clear of every aircraft (the roomiest when none is). */
    function place() {
        const others = busy(), room = p => others.reduce((m, o) => Math.min(m, Math.hypot(o.x - p[0], o.y - p[1], o.z - p[2])), Infinity);
        let best = null, bestRoom = -1;
        for (let t = 0; t < slots * RINGS; t++) {
            const p = candidate(slot + t), r = room(p);
            if (r >= SPAWN_CLEARANCE) { best = p; break; }
            if (r > bestRoom) { best = p; bestRoom = r; }
        }
        slot++;
        const h = Math.atan2(centre.x - best[0], centre.z - best[2]); // heading for the wing
        return { p: best, q: [0, +Math.sin(h / 2).toFixed(4), 0, +Math.cos(h / 2).toFixed(4)] };
    }

    /** One enemy of tier `tierName` into the air. */
    function release(tierName) {
        const taken = new Set(names.keys());
        for (const b of sim.bots.values()) taken.add(b.name.toLowerCase());
        for (const h of sim.humans.values()) if (h.name) taken.add(h.name.toLowerCase());
        const name = pickCallsign(rng, taken) ?? `Raider ${spawned + 1}`;
        spawned++;
        names.set(name.toLowerCase(), name);
        const s = place();
        const bot = sim.addBot({ name, team: 1, tierName, p: s.p, q: s.q, rally: false, quiet: false, farms: false });
        enemies.set(bot.id, name);
    }
    /** Queued enemies come in while fewer than COOP.maxEnemies fly. → how many did. */
    function fill() {
        let n = 0;
        while (queue.length && enemies.size < COOP.maxEnemies) { release(queue.shift()); n++; }
        return n;
    }

    /** Wave `n` begins: composed for the humans present, from a side the room's rng picks, aimed at where the wing is now. */
    function spawnWave(n) {
        w = n; state = 'wave';
        const c = composeWave(waveBudget(w, present, { difficulty, waves }), w, waves);
        tiers = { hard: c.hard, medium: c.medium, easy: c.easy };
        from = spawnSector(Math.floor(rng() * 4));
        for (const t of TIERS) for (let i = 0; i < c[t]; i++) queue.push(t);
        slot = 0; slots = Math.max(1, Math.min(COOP.maxEnemies, c.total));
        fill();
    }

    function snapshot() {
        return { w, of: waves, state, left: state === 'breather' ? Math.max(0, breatherUntil - now) : undefined, kind, from, tiers: { ...tiers }, alive: enemies.size, queued: queue.length };
    }

    function step(dtMs = 0, ctx = {}) {
        const events = [];
        if (state === 'won' || state === 'lost') return events;
        if (Number.isFinite(dtMs) && dtMs > 0) now += dtMs;
        if (Number.isFinite(ctx?.humans)) present = ctx.humans;
        aim(ctx?.centroid);
        for (const id of gone.splice(0)) sim.removeBot(id);
        if (state === 'wave') {
            const released = fill();
            if (!enemies.size && !queue.length) {
                if (w < waves) cleared++; else bossCleared = true;
                events.push({ type: 'cleared', w });
                if (w >= waves) { state = 'won'; events.push({ type: 'won', w }); }
                else { state = 'breather'; breatherUntil = now + COOP.breatherMs; events.push({ type: 'breather', w, left: COOP.breatherMs }); }
            } else if (released) events.push({ type: 'release', alive: enemies.size, queued: queue.length });
        } else if (now >= breatherUntil) {
            spawnWave(w + 1);
            events.push({ type: 'wave', ...snapshot() });
        }
        return events;
    }

    function onEnemyDown(id) {
        if (!enemies.delete(id)) return false;
        gone.push(id);
        return true;
    }

    function result() {
        const g = gradeRun({ waves, cleared, bossCleared, livesUsed, elapsedMs: now, retried: false });
        return { kind: 'run', won: state === 'won', grade: g.grade, points: g.points, waves, cleared, bossCleared, livesUsed, ms: now, loneWolf, difficulty, retried: false };
    }

    aim(centroid);
    spawnWave(1);

    return {
        get state() { return state; },
        get w() { return w; },
        step, snapshot, result, onEnemyDown,
        isEnemy: name => typeof name === 'string' && names.has(name.toLowerCase()),
        enemyNames: () => [...names.values()],
        _debugNow(ms) { now += ms; },
    };
}
