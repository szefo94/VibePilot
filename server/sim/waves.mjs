// The co-op wave run (COOP-01, COOP-03): waves of enemy server bots against the humans' wing, as a small state machine
// the room's tick steps inside the live match.
//
// No sockets, no DOM and no clock but the one it is handed: server.mjs owns the room, hands step() the time the match
// clock just advanced (whole milliseconds, stall-capped, nothing while the room is empty) and sends what comes back (WAVE,
// the wave's XP, the won run as a match end). The run adds those deltas up (`now`), so a breather is 20 s of match clock
// and nothing else. Its random draws — the side a wave comes from, the enemies' callsigns — come from the room's own rng.
//
//   createWaveRun({ rules: { waves, difficulty, loneWolf }, humans, keys?, rng, sim, world, centroid?, startWave?, retried? })
//     rules    the room's (src/net/protocol.js cleanRules): 5..8 waves, difficulty 0..2 (only the curve's growth), lone wolf
//     humans   the pilots present when the run starts; step()'s ctx.humans renews it, and the next wave is sized from it
//     keys     their keys ('p<id>'), renewed by ctx.keys; with them a down reported for anyone else changes nothing
//     sim      the room's sim (roomSim.mjs): the run adds its enemies to it as team 1 and takes their records out again
//     world    the RoomWorld (heightAt): no enemy is put into a hillside
//     centroid { x, z } the wave is aimed at (default: the middle of the living humans the sim knows, else team 0's start)
//     startWave, retried   a retry by vote (D-26): the run begins at that wave (1 … waves; default 1) with the pool it would have
//              at wave 1 — a fresh one — and the waves before it counted as cleared (the wing did clear them, in the run it lost
//              there: without them the grade's cap would cap nothing); `retried` marks it: the grade is B at most
//   → { state, w, kind, bossKind, hpMul, objective, step, snapshot, result, isEnemy, enemyNames, onEnemyDown, onBossDefeated, onHumanDown, onHumanJoin,
//       onHumanLeave, onReady, _debugNow, _debugPool, _debugSkipTo }
//
// States: 'wave' (w's enemies fly) → 'breather' (COOP.breatherMs) → 'wave' (w + 1) … → 'won' once the boss of wave `waves`
// is defeated, or 'lost' when the wing's last pilot goes down with the pool empty (a room's time limit can cut it short too).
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
// The pool (COOP-02, D-20, D-21): the wing shares COOP.poolPerHuman lives per human present at the start (one more each in
// a lone-wolf room), and gets one more after every wave cleared without a human loss. A human who goes down during a wave
// takes one and respawns as usual; at an empty pool it stays down (`benched`: it watches the others) until the breather,
// when every benched pilot comes back. Only a wave takes lives: a death in the breather costs nothing, an allied bot's
// death never does (they are the director's, and respawn by themselves). The run is lost when nobody of the wing flies or
// is on the way back and the pool is at 0; with a life left and nobody flying, one waiting pilot is sent up for it. A pilot
// who joins during a wave is benched too (D-30) and the pool grows by one — only for a wing larger than this run has had,
// so leaving and joining again is worth nothing. The breather ends early when every living human is ready (D-24).
//
// Medkits (D-24): nothing is refilled between two waves but by them. When a wave is cleared — not the last — one kit for
// every friendly pilot (the humans present and the allied bots) appears on a ring of KIT_RING around the point the wave's
// last enemy fell at (the wing's own centre when no point was reported), at least KIT_LIFT over the ground or the sea.
// A friendly plane within COOP.kitRadius of one takes it — the first in ctx.planes' order; nobody takes two in a breather —
// and the kits left are gone when the next wave starts. The run only says who took which: server.mjs repairs a bot and
// tells the room, a human's page repairs itself on that word (no client message claims a kit, T-04-21). These are not
// roomSim's pickups (those feed every bot's own 15-HP pickups).
//
// The ground objective (D-19): the waves of objectiveWaves(waves) — the third and the sixth, never the last — also have an
// enemy base to destroy: the hostile ground units of the World Manifest still standing within COOP.objectiveRadius of the
// one nearest the point COOP.objectiveReach from the wing on the side the wave comes from (the COOP.objectiveMaxUnits
// nearest of them, and whatever protects one of those). Fewer than COOP.objectiveMinUnits: no objective, a plain wing —
// which is what a base used up earlier leaves (R7: a destroyed unit never comes back on a client, so long-lived rooms run
// out of bases; accepted, not fought). The base has no timer: while one of its units stands, every COOP.reinforceMs of this
// clock COOP.reinforceCount more enemies join the wave (weak pilots up to wave 3, average ones after; never more than
// COOP.maxEnemies waiting), and the wave is cleared only when the wing and the base are both down. The units' HP is the
// server's unit table's (world.unit(n).hp): this module only reads it.
//
// The boss wave (COOP-04, D-33): the last wave is a Freaky boss. This module does not fly it — the room's host does, on its
// own page (src/mp/plot.js, the documented host-run limit), and server.mjs holds what the host reports. Here the wave is
// only announced and ended: its kind is 'boss', `bossKind` is drawn from BOSS_KINDS with the room's rng (the kinds any
// host can place: sea and sky), and `hpMul` = 1 + BOSS_RULES.hpMulPerHuman for every human beyond the first present when
// the wave starts — the host spawns the boss at exactly its base HP × hpMul, whatever its own level (R4). An escort wing
// flies with it (OQ 12): min(BOSS_RULES.escortMax, 1 + humans) average pilots on the wave's arc, enemies like any other —
// the allied bots cannot hurt a host-run boss, so without them they would have nothing to fight. The escort is optional
// for the win: shooting all of it down clears nothing, and the wave has no end of its own. It ends when server.mjs
// accepts the boss's defeat (onBossDefeated: the run is won, bossCleared, and what is left of the escort is taken out of
// the sim), or as any wave can — the wing lost, the room's time limit.
//
//   step(dtMs, ctx)   ctx: { centroid?: { x, z }, humans?: n, keys?: ['p<id>'], humansAlive?: n, humansPending?: n (down, a
//                     respawn on its way), livingKeys?: the humans not benched, waiting?: the benched humans in the room,
//                     allies?: n (the wing's bots), planes?: [{ key, team, p: [x, y, z] }] (the wing's living planes) }
//                     → events, in this order:
//     the records of the enemies downed since the last step leave the sim (never inside a sim step: see onEnemyDown)
//     'wave':     a unit of the objective fell (or all of them)           → { type: 'objective', left }
//                 the objective stands and its help is due                → { type: 'reinforce', count }
//                 queued enemies come in while there is room              → { type: 'release', alive, queued }
//                 nobody left in the air or waiting, and no objective left — never the boss wave, which only
//                   onBossDefeated ends                                    → { type: 'cleared', w }, then
//                   the breather starts                                    → { type: 'breather', w, left: COOP.breatherMs, revive: [keys] }
//                 else nobody flies or is coming back (ctx.humansAlive and humansPending both 0):
//                   the pool is empty                                      → { type: 'lost', w }
//                   a life is left and someone waits                       → { type: 'revive', revive: [key] } (the life is spent)
//     'breather': a plane of ctx.planes within COOP.kitRadius of a medkit  → { type: 'kit', id, by: its key }
//                 at COOP.breatherMs of this clock, or as soon as every key of ctx.livingKeys is ready, the next wave
//                                                                          → { type: 'wave', …snapshot() }
//   onHumanDown(key)  a human of the wing went down → { respawn }: true — it comes back as usual (a life was spent, in a wave);
//                     false — the pool is empty: it is benched until the breather. Outside a wave, or for a key that is not
//                     a present human, nothing changes and the answer is { respawn: true }
//   onHumanJoin(key, count, bench = true)   a human joined; count: the humans now in the room → { spectate }: whether it
//                     is benched (a wave is flying and `bench`; server.mjs passes false when nobody else flies)
//   onHumanLeave(key) a human left the room: no longer benched or ready
//   onReady(key, livingKeys)   that pilot is ready for the next wave (breather only, one of livingKeys) → whether it is news
//   onEnemyDown(id, p)   server.mjs's word that enemy `id` went down (the sim's botDown) at point p [x, y, z]: it no longer
//                     counts, and its record is taken out of the sim by the next step() — not here, because this is called
//                     from inside the sim's own step (a bullet hit, a collision), where removing a bot would cut into the
//                     loops running. p is kept as where the wave ended (the medkits' centre), should this be its last enemy
//   onBossDefeated()  server.mjs's word that the boss of the boss wave is defeated (it has checked the host's report):
//                     the run is won — bossCleared, state 'won' — and every enemy record still in the sim leaves it now
//                     (this is called from a message handler, never from inside a sim step)
//                     → { w, removed: [{ id, name }] } (the escorts that were still flying: server.mjs tells the room),
//                     or null when no boss wave is flying (nothing changes)
//   snapshot()        the WAVE message: { w, of, state, left? (breather), kind: 'wing' | 'ground' | 'boss', from, tiers, alive, queued,
//                     pool, livesUsed, ready: [keys], spectating: [keys] (the benched), kits: [{ id, p }], objective?: { ids, left,
//                     total, side: where the base lies from the wing }, and in the boss wave boss: its kind, hpMul, escort: the
//                     escort wing's size (tiers, alive and queued count the escort); retried: true in a run begun by a retry }
//   kind, bossKind, hpMul   the wave flying: 'wing' | 'ground' | 'boss'; in the boss wave its boss and HP factor, else null
//   objective         the live objective { ids, left, total, side } while its wave flies, else null (roles.mjs: the allied bots bomb it)
//   result()          the run for the match end: { kind: 'run', won, grade, points, waves, cleared, bossCleared, livesUsed,
//                     ms, loneWolf, difficulty, retried, lostWave } (src/net/coopRun.js gradeRun). `cleared` counts the normal waves
//                     only (a retried run's: also those before the wave it began at); the boss's defeat sets bossCleared;
//                     lostWave is the wave the wing was lost in (state 'lost'), else null — what a retry would begin at
//   isEnemy(name)     whether `name` is, or was, an enemy of this run (server.mjs: such a pilot gets no stats row)
//   enemyNames()      every callsign this run has used (the director gives none of them to an allied bot)
//   _debugNow(ms)     tests only: this clock jumps ms ahead (a breather without 20 s of test); nothing else is stepped
//   _debugPool(n)     tests only: the pool is n lives
//   _debugSkipTo(n, boss?)   tests only: the next step() drops what is left of the wave flying and starts wave n (1 … waves)
//                     with the pool as it is — its one event is that 'wave'. Nothing is counted as cleared. `boss`: when n is
//                     the boss wave, that kind of BOSS_KINDS instead of the rng's (the draw is made all the same)
import { MAP_BOUNDARY, RIVAL, ceilingLevel, groundLevel, waterLevel } from '../../src/config.js';
import { pickCallsign } from '../../src/net/callsigns.js';
import { COOP, SECTORS, composeWave, gradeRun, objectiveWaves, spawnSector, waveBudget } from '../../src/net/coopRun.js';
import { BOSS_KINDS, BOSS_RULES, teamSpawn } from '../../src/net/protocol.js';
import { SPAWN_CLEARANCE } from './botDirector.mjs';

/** Half the arc a wave is spread over, in radians (±35°). */
export const ARC = 35 * Math.PI / 180;
/** No enemy appears farther out than this (the bots' own turn-back line, RIVAL.boundaryFrac of the map). */
export const EDGE = RIVAL.boundaryFrac * MAP_BOUNDARY;
const SPAWN_Y = groundLevel + 95, ROW_Y = 30, RING = 150, RINGS = 3; // spawn heights (three rows) and the fallback rings behind the arc
const TIERS = ['hard', 'medium', 'easy'];
/** Medkits: the ring they stand on around where the wave ended, how far over the ground (or the sea) at least, never above this, and how many at most. */
export const KIT_RING = 40, KIT_LIFT = 60, KIT_ROOF = ceilingLevel - 10, KIT_MAX = 16;
const r2 = v => +v.toFixed(2);
const okPoint = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
/** The side of the map a direction points to (north is +z, east +x). */
const sideOf = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'east' : 'west') : dz >= 0 ? 'north' : 'south');

export function createWaveRun({ rules = {}, humans = 1, keys = null, rng, sim, world, centroid = null, startWave = 1, retried = false }) {
    const waves = Number.isInteger(rules.waves) ? Math.min(COOP.maxWaves, Math.max(COOP.minWaves, rules.waves)) : COOP.defaultWaves;
    const difficulty = rules.difficulty === 1 || rules.difficulty === 2 ? rules.difficulty : 0, loneWolf = rules.loneWolf === true;
    const first = Number.isInteger(startWave) ? Math.min(waves, Math.max(1, startWave)) : 1, retry = retried === true; // a retry by vote: where it begins
    const enemies = new Map(); // id → name: this wave's enemies in the air
    const queue = [];          // tier names of this wave still to come in
    const gone = [];           // ids downed since the last step: their records leave the sim at the next one
    const names = new Map();   // lowercased → callsign: every enemy of this run
    let w = 0, state = 'wave', now = 0, breatherUntil = 0, cleared = first - 1, bossCleared = false, present = humans, spawned = 0, slot = 0, slots = 1; // cleared: the waves before a retry's first count
    let tiers = { hard: 0, medium: 0, easy: 0 }, from = 'north';
    let kind = 'wing'; // 'ground' with an objective; 'boss' the last wave
    let bossKind = null, hpMul = null, escort = 0, skipTo = 0, skipBoss = null; // the boss wave: its boss, HP factor and escort wing; tests: the wave the next step jumps to (and its boss)
    let objective = null, reinforceAt = 0; // this wave's enemy base { ids, total, left, side }, and when it next calls for help
    let kits = [], kitSeq = 0, lastDeathP = null; // the breather's medkits [{ id, p }]; where this wave's latest enemy fell
    const healed = new Set(); // the pilots who took a kit this breather
    // The pool: lives left, lives spent, the human downs of this wave, the largest wing the pool was sized for
    const count = n => Math.max(0, Math.floor(+n) || 0);
    let pool = (COOP.poolPerHuman + (loneWolf ? COOP.loneWolfPoolBonus : 0)) * count(humans), livesUsed = 0, downsThisWave = 0, sized = count(humans);
    let known = Array.isArray(keys) ? new Set(keys) : null; // the present humans' keys, when the caller names them
    const benched = new Set(); // down with no respawn (the pool was empty, or they joined mid-wave): back at the breather
    const ready = new Set();   // ready for the next wave, this breather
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
        kind = 'wing'; bossKind = null; hpMul = null; escort = 0;
        downsThisWave = 0; ready.clear();
        kits = []; healed.clear(); lastDeathP = null; // the last breather's medkits go with it
        from = spawnSector(Math.floor(rng() * 4));
        const c = n >= waves ? bossWave() : composeWave(waveBudget(w, present, { difficulty, waves }), w, waves);
        tiers = { hard: c.hard, medium: c.medium, easy: c.easy };
        objective = kind === 'boss' ? null : pickObjective(n);
        if (kind !== 'boss') kind = objective ? 'ground' : 'wing';
        reinforceAt = now + COOP.reinforceMs;
        for (const t of TIERS) for (let i = 0; i < c[t]; i++) queue.push(t);
        slot = 0; slots = Math.max(1, Math.min(COOP.maxEnemies, c.total));
        fill();
    }
    /**
     * The last wave is the boss (COOP-04): its kind from the room's rng, its HP factor and its escort wing from the humans
     * present now. → the escort as a wing { hard, medium, easy, total }: average pilots, BOSS_RULES.escortMax at most (0: none).
     */
    function bossWave() {
        const h = Math.max(1, count(present));
        kind = 'boss';
        bossKind = BOSS_KINDS[Math.min(BOSS_KINDS.length - 1, Math.floor(rng() * BOSS_KINDS.length))];
        hpMul = 1 + BOSS_RULES.hpMulPerHuman * (h - 1);
        escort = Math.max(0, Math.min(BOSS_RULES.escortMax, COOP.maxEnemies, 1 + h));
        return { hard: 0, medium: escort, easy: 0, total: escort };
    }

    /**
     * Wave n's ground objective, or null: the base nearest the point COOP.objectiveReach from the wing on the side the wave
     * comes from — the living hostile ground units within COOP.objectiveRadius of the one nearest that point, the nearest
     * COOP.objectiveMaxUnits of them, plus the living protector of any of those (a protected unit cannot be hurt before it).
     */
    function pickObjective(n) {
        if (!objectiveWaves(waves).includes(n)) return null;
        const hp = u => world.unit?.(u.n)?.hp ?? u.hp;
        const live = (world.units ?? []).filter(u => u.hostile && !u.air && hp(u) > 0);
        if (live.length < COOP.objectiveMinUnits) return null;
        const [sx, sz] = SECTORS[from], ax = centre.x + sx * COOP.objectiveReach, az = centre.z + sz * COOP.objectiveReach;
        const off = u => Math.hypot(u.position.x - ax, u.position.z - az);
        const seed = live.reduce((a, b) => (off(b) < off(a) ? b : a));
        const cluster = live.filter(u => u.position.distanceTo(seed.position) <= COOP.objectiveRadius)
            .sort((a, b) => a.position.distanceTo(seed.position) - b.position.distanceTo(seed.position)).slice(0, COOP.objectiveMaxUnits);
        if (cluster.length < COOP.objectiveMinUnits) return null; // R7: a base used up is a plain wing
        for (const u of [...cluster]) {
            const guard = u.protector ? live.find(v => v.n === u.protector) : null;
            if (guard && !cluster.includes(guard)) cluster.push(guard);
        }
        const cx = cluster.reduce((t, u) => t + u.position.x, 0) / cluster.length, cz = cluster.reduce((t, u) => t + u.position.z, 0) / cluster.length;
        return { ids: cluster.map(u => u.n), total: cluster.length, left: cluster.length, side: sideOf(cx - centre.x, cz - centre.z) };
    }

    /** The cleared wave's medkits: one for every friendly pilot, on a ring around where its last enemy fell. */
    function dropKits(ctx) {
        const allies = Number.isFinite(ctx?.allies) ? count(ctx.allies) : [...sim.bots.values()].filter(b => b.team === 0).length;
        const n = Math.min(KIT_MAX, count(present) + allies), c = lastDeathP ?? [centre.x, SPAWN_Y, centre.z];
        const inside = v => Math.max(-(EDGE - KIT_RING), Math.min(EDGE - KIT_RING, v)), cx = inside(c[0]), cz = inside(c[2]); // the whole ring inside the map
        kits = [];
        for (let i = 0; i < n; i++) {
            const a = 2 * Math.PI * i / n, x = cx + KIT_RING * Math.cos(a), z = cz + KIT_RING * Math.sin(a);
            const y = Math.min(KIT_ROOF, Math.max(Math.max(world.heightAt(x, z), waterLevel) + KIT_LIFT, c[1]));
            kits.push({ id: `k${kitSeq++}`, p: [r2(x), r2(y), r2(z)] });
        }
        healed.clear();
    }
    /** The wing's planes that fly through a medkit take it: the first in the list's order, one kit a pilot a breather. → 'kit' events */
    function takeKits(planes, events) {
        if (!kits.length || !Array.isArray(planes)) return;
        for (const pl of planes) {
            if (!pl || pl.team !== 0 || typeof pl.key !== 'string' || healed.has(pl.key) || !okPoint(pl.p)) continue;
            const i = kits.findIndex(k => Math.hypot(k.p[0] - pl.p[0], k.p[1] - pl.p[1], k.p[2] - pl.p[2]) <= COOP.kitRadius);
            if (i < 0) continue;
            const [k] = kits.splice(i, 1);
            healed.add(pl.key);
            events.push({ type: 'kit', id: k.id, by: pl.key });
        }
    }
    /** The objective's share of a wave's step: its units counted from the server's table, and its help called when due. */
    function stepObjective(events) {
        if (!objective) return;
        const left = objective.ids.reduce((k, n) => k + ((world.unit?.(n)?.hp ?? 0) > 0 ? 1 : 0), 0);
        if (left !== objective.left) { objective.left = left; events.push({ type: 'objective', left }); }
        if (left === 0 || now < reinforceAt) return;
        reinforceAt += COOP.reinforceMs;
        if (reinforceAt <= now) reinforceAt = now + COOP.reinforceMs; // a clock that jumped: one call, not one for every period missed
        const n = Math.max(0, Math.min(COOP.reinforceCount, COOP.maxEnemies - queue.length)); // the waiting line is bounded (T-04-23)
        for (let i = 0; i < n; i++) queue.push(w <= 3 ? 'easy' : 'medium');
        if (n) events.push({ type: 'reinforce', count: n });
    }

    function snapshot() {
        return { w, of: waves, state, left: state === 'breather' ? Math.max(0, breatherUntil - now) : undefined, kind, from, tiers: { ...tiers }, alive: enemies.size, queued: queue.length,
            pool, livesUsed, ready: [...ready], spectating: [...benched], kits: kits.map(k => ({ id: k.id, p: [...k.p] })),
            objective: objective ? { ids: [...objective.ids], left: objective.left, total: objective.total, side: objective.side } : undefined,
            ...(kind === 'boss' ? { boss: bossKind, hpMul, escort } : {}), ...(retry ? { retried: true } : {}) };
    }
    /** Every enemy record of this wave leaves the sim: those downed since the last step, and those still flying. → the latter, [{ id, name }] */
    function dropEnemies() {
        for (const id of gone.splice(0)) sim.removeBot(id);
        const left = [];
        for (const [id, name] of enemies) { sim.removeBot(id); left.push({ id, name }); }
        enemies.clear(); queue.length = 0;
        return left;
    }

    function step(dtMs = 0, ctx = {}) {
        const events = [];
        if (state === 'won' || state === 'lost') return events;
        if (Number.isFinite(dtMs) && dtMs > 0) now += dtMs;
        if (Number.isFinite(ctx?.humans)) present = ctx.humans;
        if (Array.isArray(ctx?.keys)) { // who is here now: a pilot who left is neither benched nor ready any more
            known = new Set(ctx.keys);
            for (const k of benched) if (!known.has(k)) benched.delete(k);
            for (const k of ready) if (!known.has(k)) ready.delete(k);
        }
        aim(ctx?.centroid);
        for (const id of gone.splice(0)) sim.removeBot(id);
        if (skipTo) { // tests: straight to that wave, with nothing of this one left
            dropEnemies();
            spawnWave(skipTo); skipTo = 0;
            if (kind === 'boss' && skipBoss) bossKind = skipBoss;
            skipBoss = null;
            events.push({ type: 'wave', ...snapshot() });
            return events;
        }
        if (state === 'wave') {
            stepObjective(events);
            const released = fill();
            // The boss wave is never cleared here: its escort down ends nothing, only the accepted defeat does (onBossDefeated)
            if (kind !== 'boss' && !enemies.size && !queue.length && !(objective && objective.left > 0)) {
                cleared++;
                if (downsThisWave === 0) pool++; // a wave without a human loss: one more life (D-21)
                events.push({ type: 'cleared', w });
                // The breather: everyone benched comes back, and the medkits appear (D-24)
                dropKits(ctx);
                state = 'breather'; breatherUntil = now + COOP.breatherMs;
                events.push({ type: 'breather', w, left: COOP.breatherMs, revive: [...benched] });
                benched.clear(); ready.clear();
                return events;
            }
            if (released) events.push({ type: 'release', alive: enemies.size, queued: queue.length });
            if (ctx?.humansAlive === 0 && ctx.humansPending === 0) { // nobody of the wing flies or is on the way back
                const next = pool > 0 && Array.isArray(ctx.waiting) ? ctx.waiting.find(k => benched.has(k)) : undefined;
                if (pool === 0) { state = 'lost'; events.push({ type: 'lost', w }); }
                else if (next !== undefined) { pool--; livesUsed++; benched.delete(next); events.push({ type: 'revive', revive: [next] }); }
            }
        } else {
            takeKits(ctx?.planes, events);
            const living = Array.isArray(ctx?.livingKeys) ? ctx.livingKeys : null;
            if (living && living.length && ready.size && living.every(k => ready.has(k))) breatherUntil = Math.min(breatherUntil, now); // everyone still here is ready
            if (now >= breatherUntil) {
                spawnWave(w + 1);
                events.push({ type: 'wave', ...snapshot() });
            }
        }
        return events;
    }

    /** A human of the wing went down → { respawn }: a life of the pool brings it back, or (the pool empty) it is benched until the breather. */
    function onHumanDown(key) {
        if (state !== 'wave' || typeof key !== 'string' || !key || (known && !known.has(key))) return { respawn: true };
        if (benched.has(key)) return { respawn: false }; // down for this wave already
        downsThisWave++;
        if (pool > 0) { pool--; livesUsed++; return { respawn: true }; }
        benched.add(key);
        return { respawn: false };
    }
    /** A human joined (`n`: the humans now in the room) → { spectate }: benched while a wave flies; one more life for a wing larger than before. */
    function onHumanJoin(key, n, bench = true) {
        const wing = n === undefined ? sized + 1 : count(n);
        if (wing > sized) { pool++; sized = wing; }
        if (typeof key !== 'string' || !key) return { spectate: false };
        known?.add(key);
        if (state !== 'wave' || !bench) return { spectate: false };
        benched.add(key);
        return { spectate: true };
    }
    /** A human left the room: it is no longer benched, ready or known. */
    function onHumanLeave(key) { benched.delete(key); ready.delete(key); known?.delete(key); }
    /** Pilot `key`, one of the living humans `livingKeys`, is ready for the next wave → whether that is news (breather only). */
    function onReady(key, livingKeys) {
        if (state !== 'breather' || !Array.isArray(livingKeys) || !livingKeys.includes(key) || ready.has(key)) return false;
        ready.add(key);
        if (livingKeys.every(k => ready.has(k))) breatherUntil = Math.min(breatherUntil, now); // the next step starts the wave
        return true;
    }

    function onEnemyDown(id, p) {
        if (!enemies.delete(id)) return false;
        gone.push(id);
        if (okPoint(p)) lastDeathP = [p[0], p[1], p[2]];
        return true;
    }

    /** The boss of the boss wave is defeated (server.mjs has accepted the host's word): the run is won, and its last enemies leave the sim. */
    function onBossDefeated() {
        if (state !== 'wave' || kind !== 'boss') return null;
        bossCleared = true; state = 'won';
        return { w, removed: dropEnemies() };
    }

    function result() {
        const g = gradeRun({ waves, cleared, bossCleared, livesUsed, elapsedMs: now, retried: retry });
        return { kind: 'run', won: state === 'won', grade: g.grade, points: g.points, waves, cleared, bossCleared, livesUsed, ms: now, loneWolf, difficulty, retried: retry,
            lostWave: state === 'lost' ? w : null };
    }

    aim(centroid);
    spawnWave(first);

    return {
        get state() { return state; },
        get w() { return w; },
        get kind() { return kind; },
        get bossKind() { return kind === 'boss' ? bossKind : null; },
        get hpMul() { return kind === 'boss' ? hpMul : null; },
        get objective() { return state === 'wave' ? objective : null; },
        step, snapshot, result, onEnemyDown, onBossDefeated, onHumanDown, onHumanJoin, onHumanLeave, onReady,
        isEnemy: name => typeof name === 'string' && names.has(name.toLowerCase()),
        enemyNames: () => [...names.values()],
        _debugNow(ms) { now += ms; },
        _debugPool(n) { pool = count(n); },
        _debugSkipTo(n, boss = null) { if (Number.isInteger(n) && n >= 1 && n <= waves && state !== 'won' && state !== 'lost') { skipTo = n; skipBoss = BOSS_KINDS.includes(boss) ? boss : null; } },
    };
}
