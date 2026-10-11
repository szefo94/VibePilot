// The bot director: keeps each TDM team at TEAM_SIZE pilots — humans first, server bots (roomSim.mjs) fill the rest.
//
//   createBotDirector(sim, rng, { teamSize, arena, fill }) → { slots, sync(humansPerTeam, now, humanNames, wanted), tick(now), restart(wanted) }
//   `now` is server ms on the sim's clock (the stamps sim.step is given): a respawn is due by it, and a spawn's solids are asked at it
//
// Slots (D-09, D-10): each team's bots fill BOT_SLOTS in order — slot 0 is the team's ace (RIVAL_SKILL.hard), then
// two average (medium) and two weak (easy) pilots. With n humans on a team it keeps the first TEAM_SIZE − n slots,
// so a joining human takes the weakest bot's place and the team's ace stays. There is no room difficulty option
// and nothing here reacts to how well the humans play (no rubber-banding): a bot's strength is its slot's tier plus
// the levels it earns from its own kills.
// teamSize above TEAM_SIZE is for bench rooms only (Sweep B, --bench-team-size): slots past the fifth cycle the same tiers
// (hard, medium, medium, easy, easy, hard, …), so every bot has one.
//
// Names (D-03): drawn with the room rng from the shared callsign pool (src/net/callsigns.js), unique in the room and
// never a human's name (case-insensitive, after cleanName). A bot keeps its name for as long as it holds its slot.
// Nemesis naming (PROF-05, D-13): `wanted` = [team 0's, team 1's] names its ace (slot 0) should carry — the nemeses
// of the other team's humans (server.mjs, validated by cleanNemesis). The ace takes the first one no other bot or human
// has, only when it is created (sync, no rng draw for that bot) or at a fresh match (restart, before it starts over),
// never mid-match: the room's stats are keyed by name. Empty lists (the default) draw exactly what they always did.
//
// Respawn (D-12, D-16): a downed bot comes back LIMITS.respawnMs after it went down — the players' delay — at a
// clear point near its team's start, with the same id, name, tier, level and XP (roomSim respawnBot). A bot removed
// for a joining human is dropped for good (server.mjs deletes its b:<name> stats).
//
// Spawns: teamRespawn(team, rng), redrawn up to SPAWN_TRIES times until it is SPAWN_CLEARANCE from every other
// aircraft (they would collide at once) and clears the terrain by RIVAL.groundMargin (TEAM_Y alone does not clear the
// highest peaks). When every draw is blocked (a crowded spawn area) it tries fixed rings just outside the 250-unit
// respawn disk (no rng draws), then settles for the roomiest point it saw; a point still too low is lifted.
// Over a world with solids of its own (an authored room: the bedroom) a spawn must also be clear of them for a bot's whole
// wing reach (SPAWN_SOLID_R), at the moment it is drawn — the fan stands where world.toEpoch(now) puts it — and the
// fallback rings are held to the same. A world without `solids` (the islands) is asked nothing more.
//
// Arena rooms (`arena`: a src/net/arena.js ARENAS row — capture the flag, D-05): spawns are drawn with arenaRespawn around
// the team's start behind its own flag, the fallback rings sit just outside that disk and never past the arena's wall, and
// every bot is an arena bot (roomSim makeAce, R2): no rally to the TDM pole, a patrol inside the arena (the hunters' circle
// until the room's objective layer writes its role's) and no farming — the bases are scenery in capture the flag, and a
// farming bot leaves its post. Each arena bot's spec also names the role its slot is made for (roles.mjs deals from it):
// slot 0, the ace, is 'hunt' — always, outside the ratio (D-07); the medium airframes 'attack' (they carry: the measured
// capture rate fell from 0.88 to 0.19 a match with one attacker on a weak slot), the weak ones 'defend'. A bot trimmed for
// a joining human is reported to the objective layer first (onBotRemoved), so its role is dealt again.
// Without `arena` every draw is exactly what it always was.
//
// `fill`: the teams the director keeps full (default both). A co-op wave run fills team 0 only — the humans' wing; the
// other team is the run's own enemies (waves.mjs adds and removes them: they have no slot here and never respawn).
import { RIVAL } from '../../src/config.js';
import { arenaPatrol, arenaRespawn, arenaSpawn, zoneOf } from '../../src/net/arena.js';
import { LIMITS, TEAM_SIZE, cleanName, teamRespawn, teamSpawn } from '../../src/net/protocol.js';
import { pickCallsign } from '../../src/net/callsigns.js';

/** Tier of each team slot, strongest first: 1 ace, 2 average, 2 weak. */
export const BOT_SLOTS = Object.freeze(['hard', 'medium', 'medium', 'easy', 'easy']);
/** A bot spawns at least this far from every other aircraft. */
export const SPAWN_CLEARANCE = 90;
/** Over a world with solids, a bot spawns with this much free air round it: its wing reach (RIVAL.wingHalfSpan + RIVAL.wingRadius). */
export const SPAWN_SOLID_R = 19;
const SPAWN_TRIES = 12;
const RINGS = [300, 380, 460], RING_STEPS = 16;   // fallback spawn points around the team's start
const RING_GAP = 100, RING_STEP = RINGS[1] - RINGS[0]; // an arena's rings: its respawn radius + the gap, then the same spacing

/**
 * The director of one room. `teamSize`: pilots per team (humans + bots), TEAM_SIZE in every real room; a larger value only
 * in a bench room (server.mjs honours it only with --bench). `arena`: the arena the room plays in, or null (TDM). `fill`:
 * the teams it fills, in this order. The defaults draw exactly what they always did.
 */
export function createBotDirector(sim, rng, { teamSize = TEAM_SIZE, arena = null, fill = [0, 1] } = {}) {
    const slots = [[], []]; // team → bot ids, in slot order
    const floorAt = p => sim.world.heightAt(p[0], p[2]) + RIVAL.groundMargin;
    const rings = arena ? RINGS.map((_, i) => arena.respawn.radius + RING_GAP + i * RING_STEP) : RINGS;
    /** One random spawn for `team`: the arena's disk behind its own flag, or TDM's around the team start. */
    const draw = team => (arena ? arenaRespawn(arena, team, rng) : teamRespawn(team, rng));
    /** The role slot `slot` is made for: the ace hunts, the medium airframes attack, the weak ones defend. */
    const slotRole = slot => (slot === 0 ? 'hunt' : BOT_SLOTS[slot % BOT_SLOTS.length] === 'medium' ? 'attack' : 'defend');
    /** What an arena bot is (roomSim makeAce): no pole rally, the arena's patrol, no farming, its slot's role. Nothing for a TDM bot. */
    const arenaSpec = (team, slot) => (arena ? { rally: false, patrol: arenaPatrol(arena, team, 'hunt'), farms: false, role: slotRole(slot) } : null);

    /** Every aircraft in the room a spawn must keep clear of: living bots and humans with a pose. */
    function busy() {
        const list = [];
        for (const b of sim.bots.values()) if (b.alive) list.push(b.ace.group.position);
        for (const h of sim.humans.values()) if (h.posed && h.alive) list.push(h.position);
        return list;
    }
    const room = (p, others) => others.reduce((m, o) => Math.min(m, Math.hypot(o.x - p[0], o.y - p[1], o.z - p[2])), Infinity);
    const inside = p => !arena || zoneOf(arena, p[0], p[2]) !== 'out'; // never a spawn past the wall: the bot would be down at once
    /** Nothing solid within a bot's wing reach of p at server ms `now` (an authored world); always true where the world has no solids. */
    const offSolids = (p, now) => !sim.world.solids || sim.world.solids.hit(p[0], p[1], p[2], SPAWN_SOLID_R, sim.world.toEpoch(now)) === 0;
    const clearOf = (s, others, now) => s.p[1] >= floorAt(s.p) && room(s.p, others) >= SPAWN_CLEARANCE && inside(s.p) && offSolids(s.p, now);

    /** A spawn point for `team` at server ms `now`, clear of other aircraft, the terrain and the room's solids (bounded redraws, fixed rings, then the roomiest). */
    function spawnPoint(team, now = 0) {
        const others = busy();
        let s = draw(team), best = s;
        for (let i = 0; i < SPAWN_TRIES && !clearOf(s, others, now); i++) {
            s = draw(team);
            if (room(s.p, others) > room(best.p, others)) best = s;
        }
        if (!clearOf(s, others, now)) {
            const [cx, cy, cz] = (arena ? arenaSpawn(arena, team, (TEAM_SIZE - 1) / 2) : teamSpawn(team, (TEAM_SIZE - 1) / 2)).p;
            s = best;
            ring: for (const d of rings) {
                for (let k = 0; k < RING_STEPS; k++) {
                    const a = (k / RING_STEPS) * Math.PI * 2, p = [+(cx + Math.cos(a) * d).toFixed(2), cy, +(cz + Math.sin(a) * d).toFixed(2)];
                    if (clearOf({ p }, others, now)) { s = { p, q: best.q }; break ring; }
                }
            }
        }
        if (s.p[1] < floorAt(s.p)) s.p[1] = Math.ceil(floorAt(s.p) * 100) / 100;
        return s;
    }

    /** Names a new bot must not take: every bot's and every human's (lowercased). */
    function takenNames(humanNames) {
        const taken = new Set(humanNames.map(n => cleanName(n).toLowerCase()));
        for (const b of sim.bots.values()) taken.add(b.name.toLowerCase());
        return taken;
    }

    /** The first of `names` not in `taken` (lowercased names), or null. */
    const freeWanted = (names, taken) => (Array.isArray(names) ? names.find(n => typeof n === 'string' && n && !taken.has(n.toLowerCase())) : null) ?? null;

    /**
     * Fill or trim every team for `humansPerTeam` ([red, blue] human counts). Does nothing until the room's world
     * is ready (bots need the terrain). `humanNames`: the room's human names (bots never take one). `wanted`: per team,
     * the names its ace may take when it is created (nemesis naming).
     */
    function sync(humansPerTeam, now, humanNames = [], wanted = [[], []]) {
        if (!sim.world.ready) return false;
        for (const team of fill) {
            const want = Math.max(0, Math.min(teamSize, teamSize - (humansPerTeam[team] | 0)));
            const mine = slots[team];
            while (mine.length > want) { // the weakest slot leaves first
                const id = mine.pop();
                sim.objective?.onBotRemoved(id); // an objective room deals its role again (roles.mjs); TDM has none
                sim.removeBot(id);
            }
            while (mine.length < want) {
                const s = spawnPoint(team, now);
                const taken = takenNames(humanNames);
                const name = (mine.length === 0 ? freeWanted(wanted?.[team], taken) : null) ?? pickCallsign(rng, taken) ?? `Bot ${sim.bots.size + 1}`;
                mine.push(sim.addBot({ name, team, tierName: BOT_SLOTS[mine.length % BOT_SLOTS.length], p: s.p, q: s.q, ...arenaSpec(team, mine.length) }).id);
            }
        }
        return true;
    }

    /** Respawn every downed bot whose LIMITS.respawnMs is up (server ms, the clock downBot stamped). */
    function tick(now) {
        if (!sim.world.ready) return 0;
        let n = 0;
        for (const team of fill) {
            for (const id of slots[team]) {
                const bot = sim.bots.get(id);
                if (!bot || bot.alive) continue;
                bot.respawnAt ??= bot.downAt + LIMITS.respawnMs;
                if (now < bot.respawnAt) continue;
                const s = spawnPoint(team, now);
                if (sim.respawnBot(id, s)) n++;
            }
        }
        return n;
    }

    /**
     * A fresh match: every bot starts over (level 1, full HP) at a clear point near its team's start. Before that, each
     * team's ace takes the first free name of `wanted[team]` when it differs from its own (nemesis naming).
     */
    function restart(wanted = [[], []], humanNames = []) {
        if (!sim.world.ready) return 0;
        for (const team of fill) {
            const ace = sim.bots.get(slots[team][0]);
            if (!ace || !wanted?.[team]?.length) continue;
            const taken = takenNames(humanNames);
            taken.delete(ace.name.toLowerCase()); // its own name is free to keep
            const name = freeWanted(wanted[team], taken);
            if (name && name !== ace.name) sim.renameBot(ace.id, name);
        }
        let n = 0;
        for (const team of fill) for (const id of slots[team]) if (sim.restartBot(id, spawnPoint(team, sim.clock))) n++; // a fresh match is dealt at the sim's own clock
        return n;
    }

    return { slots, sync, tick, restart };
}
