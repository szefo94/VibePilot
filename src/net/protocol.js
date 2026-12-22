/**
 * Multiplayer wire protocol, shared by the browser client (src/net/net.js) and the server (server/server.mjs).
 * Plain ES module with no browser or THREE dependencies, so Node can import it as-is.
 *
 * Messages are JSON objects `{ t: <type>, ...fields }`.
 *
 * The server owns the session state: room, map seed, roster, spawn slots, alive/respawning, the clock and the
 * accepted position of every plane. Clients fly their own plane and report it (STATE); the server validates each
 * report and broadcasts one SNAP of the whole room per tick. See MULTIPLAYER.md.
 *
 * Modes:
 *   tdm    the default: team deathmatch, Red against Blue, TEAM_SIZE a side — the server's bots fill the places
 *          players don't take. No damage between teammates; the enemy bases fight everyone and give XP as usual.
 *          The server keeps the score (BOT-10): an enemy kill or a collision between enemy planes credits the killer's
 *          team (a collision: each team +1, each pilot a kill and a death); a death with no enemy credit (a crash, a
 *          teammate collision, a DOWN with no server record) gives the other team a point. Matches run back to back on
 *          the server's clock (MATCH): warmup (nothing scores) → live (first to scoreLimit, or the lead when timeLimitMs
 *          runs out) → sudden death on a tie (next score wins, a draw after suddenDeathMs) → results → the next warmup.
 *   ctf    capture the flag, Red against Blue on TDM's teams and bots: each team's flag stands at its base (the arena,
 *          src/net/arena.js). Flying through the enemy flag picks it up; bringing it to your own flag while that one is
 *          home scores a capture. First to 3 captures or 10 minutes (a tie: sudden death, the next capture wins). Kills
 *          never score — they are counted (kills / deaths) and a shot-down carrier drops the flag: it comes down on a
 *          parachute (about 25 s), anyone flying through it catches it (an enemy of that flag carries on) or returns it
 *          (its own team); 30 s untouched on the ground and it goes home. The server owns the flags (FLAG): no client
 *          message claims one or lets one go, the accepted poses decide. While both flags are carried nobody can score:
 *          after 60 s of that the server's artillery shells both carriers every 3 s, harder each time (8, 12, 16 … 40),
 *          until one goes down and drops its flag. The match is flown inside the arena's bounds: past them is instant
 *          death (DOWN wall), for players and bots alike.
 *          A room's creator picks its arena from the mode's maps (rules.map): the islands, or the bedroom — an authored
 *          room whose walls, floor, ceiling and hard furniture are death too (DOWN solid). The always-open room ('lobby')
 *          plays in the bedroom (LOBBY_RULES).
 *   pvp    every player for themselves: the enemy bases fight everyone (co-op), and every weapon also hits other players;
 *          timed matches with results (the most kills wins, a tie is a draw; a pilot reaching scoreLimit ends it early)
 *   coop   the wave run (D-18): every player flies on one team, the Wing, with the server's allied bots filling it; the
 *          enemy is waves of server bots — 5 to 8 of them (the creator's choice, 6 by default), each bigger and with better
 *          pilots than the last (src/net/coopRun.js: the budget grows with the pilots present and the wave's number, the room's
 *          difficulty only steepens the same curve), with 20 s to breathe between two waves. At most 12 enemies fly at once;
 *          the rest of a wave comes in as enemies fall. The server runs it (WAVE): a wave is cleared when its last enemy is
 *          down, the run is won when the last wave's boss is defeated, and it ends with a grade S … D for the whole wing (waves cleared,
 *          lives used, tempo). A won run pays every pilot present the win bonus on its own XP; a time limit, where a room has
 *          one, ends the run as lost. Kills are counted and paid but there is no team score.
 *          The wing shares a pool of lives — 3 a human (4 in a lone-wolf room), one more after every wave cleared without a
 *          human loss: a human shot down in a wave takes one and is back after the usual 3 s; with none left it stays
 *          down and watches (DOWN spectate) until the breather, and the run is lost when nobody flies with the pool empty.
 *          A pilot who joins during a wave watches it too and comes in at the breather. The breather ends early when every
 *          living pilot is READY. Nothing is repaired between waves but by the medkits a cleared wave leaves where its last
 *          enemy fell, one for every pilot of the wing (the server says who took which). Waves 3 and 6 — never the last —
 *          also have an enemy base to destroy (the room's own ground units; none left on the map: a plain wave): the wave
 *          is cleared when the wing and the base are both down, and while the base stands it calls two more enemies every 25 s.
 *          The last wave is a Freaky boss (COOP-04) with a small escort wing. The room's host flies the boss on its own page
 *          (BOSS — the one thing of a run the server does not simulate); the server picks its kind (BOSS_KINDS), holds its
 *          HP from the host's reports, decides whether a reported defeat counts (BOSS_RULES), pays the boss XP itself and
 *          hands the boss to the next host at the HP it holds when the host leaves (HOST boss). The boss never leaves by itself.
 *          After a lost run the wing votes under the results (VOTE): restart from wave 1, or — when more than half of the
 *          pilots present want it — retry the lost wave with a fresh pool, the waves before it kept, and a grade of B at most.
 *   skies  just flying together: no enemies, no damage
 *   rotation  one room that cycles through steps (MATCH-05): by default TDM → capture the flag → co-op, each with its mode's
 *          own rules, round and round; a creator may arrange up to six steps of those three modes and set each step's rules
 *          (HELLO.rules.rot, src/net/rotation.js), a capture-the-flag step's arena among them. The room plays one step's
 *          mode at a time: when a match's results end it switches to the next step (MODE) — that mode's rules, flags or
 *          wave run, bots and starts — and starts its warmup.
 *          Every player keeps its slot. Red and Blue carry over between the team steps; a co-op step puts everyone on the
 *          Wing and the next team step gives each pilot its team back. A pilot who joins mid-cycle goes to the team with
 *          fewer humans (the Wing in a co-op step). Each human has a cycle row (kills, deaths, captures, returns, waves,
 *          points — CYCLE_POINTS) that adds up across the steps; the last step's results carry the cycle's winners and
 *          their XP bonus and stay MATCH.cycleMs longer, then the cycle starts again with an empty table. The room, its
 *          list row and its World Manifest are 'rotation' for the whole session; the step in force is `cur`. A rotation
 *          room's map is generated once with the arena's keep-out (as capture the flag's), so every step flies on it.
 *          No vote is held after a lost co-op step: the room moves on.
 */
import { HP_PER_LEVEL, MAP_BOUNDARY, PLAYER_BASE_HP, ceilingLevel, groundLevel, maxSpeed } from '../config.js';
import { COOP } from './coopRun.js';

export const PROTOCOL_VERSION = 14; // 14: Phase 8 — the bedroom arena: rules.map, WELCOME.arena descriptor + hash, DOWN solid
export const DEFAULT_PORT = 8787;

// pvp: players damage each other · enemies: shared enemy bases (kills synced, the host keeps moving units in step)
// teams: two teams, no friendly fire, bots fill the teams, the server keeps the score
// serverBots: the server flies and fights the bots (RoomSim) instead of the host; it checks BOT_HIT and originates BOT_DOWN
// match: the server's match lifecycle (MATCH) — 'teams' (team score, sudden death on a tie), 'ffa' (timed, the pilot with
//   the most kills wins) or 'waves' (the server's wave run decides the end: won when the last wave is cleared; the time
//   limit — none by default — ends the run as lost); none: free flight, everything scores as it happens (shared skies)
// levelCap: in-match level boost stops at this level (HP, damage, ammo); XP and levels keep counting (D-09). Co-op has it
//   too (RESEARCH A6: MATCH-06 names only TDM and CTF; without it the boost outgrows the wave curve — the owner's nod at UAT)
// objective: which server engine the room's tick steps and which client module starts — 'ctf' (server/sim/flags.mjs,
//   src/mp/ctf.js) | 'waves' (server/sim/waves.mjs, src/mp/waveHud.js); none: the plain team score (tdm)
// killScore: false — deaths never move room.score (they are still tallied as kills / deaths); captures do, waves have no score
// humanTeam: every human joins this team; the other team is the run's enemies (co-op). Absent: humans are balanced over both
// teamNames: what the UI calls the two sides instead of Red and Blue
// fill: the teams the server's director fills with its slot bots (default both); co-op fills the humans' team only
// arena: the ARENAS key (src/net/arena.js) the mode plays in: flag sites, starts, bounds — data, never mode code (D-06)
// maps: the arenas (ARENAS keys) a room of this mode may pick with rules.map (cleanRules; src/net/arena.js arenaFor reads the
//   cleaned rule). The first is not special — `arena` is the default, and what a row without maps always plays in
// defaults / bounds: per-mode overrides of MATCH's scoreLimit / timeLimitMs and of RULE_BOUNDS.scoreMax, read by cleanRules
// rotation: the room cycles through its steps (src/net/rotation.js), each one of the modes above; the room's `cur` names the
//   step's mode and every rule is read from THAT row (the server's modeOf(room), the client's curMode()). The rotation
//   row itself is a superset the page wires itself by at load: every team mode's capabilities, and the arena — so its
//   world is generated once with the flag sites' keep-out and a capture-the-flag step can be played on it
export const MODES = Object.freeze({
    tdm:   { label: 'Team deathmatch', pvp: true, enemies: true, hostAuthority: true, teams: true, serverBots: true, match: 'teams', levelCap: 3 },
    ctf:   { label: 'Capture the flag', pvp: true, enemies: true, hostAuthority: true, teams: true, serverBots: true, match: 'teams', levelCap: 3,
        objective: 'ctf', killScore: false, arena: 'islands', maps: ['islands', 'bedroom'], defaults: { scoreLimit: 3, timeLimitMs: 600000 }, bounds: { scoreMax: 10 } },
    pvp:   { label: 'PvP',         pvp: true,  enemies: true,  hostAuthority: true, match: 'ffa' },
    coop:  { label: 'Co-op',       pvp: false, enemies: true,  hostAuthority: true, teams: true, humanTeam: 0, teamNames: ['Wing', 'Enemy'], serverBots: true, match: 'waves', levelCap: 3,
        objective: 'waves', killScore: false, fill: [0], defaults: { timeLimitMs: 0 } },
    skies: { label: 'Shared skies', pvp: false, enemies: false, hostAuthority: false },
    rotation: { label: 'Rotation', pvp: true, enemies: true, hostAuthority: true, teams: true, serverBots: true, match: 'teams', levelCap: 3, rotation: true,
        arena: 'islands' },
});

export const LIMITS = Object.freeze({
    maxPlayers: 10,       // per room (two teams of TEAM_SIZE in tdm and ctf)
    maxRooms: 32,         // per server
    stateHz: 20,          // client → server plane reports per second
    tickHz: 20,           // server → clients room snapshots per second
    maxMsgBytes: 8192,    // hard cap per message
    maxMsgPerSec: 60,     // per client, all types; excess is dropped
    nameMax: 16, roomMax: 24,
    heartbeatMs: 10000,   // server pings; a client that misses one is dropped
    helloGraceMs: 30000,  // a new connection may take this long to send HELLO
    respawnMs: 3000,      // shot down → SPAWN
});

/** Movement the server accepts (world units, seconds). Dive boost allows up to 1.8 × maxSpeed per 60 fps frame. */
export const VALIDATION = Object.freeze({
    maxUnitsPerSec: maxSpeed * 1.8 * 60,
    slack: 1.25,          // × maxUnitsPerSec, for timer jitter
    jitterUnits: 15,      // flat allowance per report
    boundsMargin: 20,     // past MAP_BOUNDARY / ground / ceiling (the client crashes there anyway)
    strikes: 3,           // consecutive rejected reports before the server sends CORRECT
    minX: -MAP_BOUNDARY, maxX: MAP_BOUNDARY, minY: groundLevel, maxY: ceilingLevel,
});

/** Spawn slot i: a line abreast over the single-player start point, everyone heading +Z (identity rotation). */
export function spawnSlot(i) {
    return { p: [(i - (LIMITS.maxPlayers - 1) / 2) * 30, groundLevel + 40, 0], q: [0, 0, 0, 1] };
}

/** Respawn area: a random point RESPAWN.min–max from slot i's start, at a safe height, with a random heading. */
/** Respawn area: minY clears the highest island peaks (world/terrain.js; the server doesn't know the terrain). */
export const RESPAWN = Object.freeze({ min: 80, max: 350, minY: groundLevel + 75, maxY: groundLevel + 115 });
export function respawnPoint(i, random = Math.random) {
    const [sx, , sz] = spawnSlot(i).p;
    const a = random() * Math.PI * 2, d = RESPAWN.min + random() * (RESPAWN.max - RESPAWN.min), h = random() * Math.PI * 2;
    const p = [sx + Math.cos(a) * d, RESPAWN.minY + random() * (RESPAWN.maxY - RESPAWN.minY), sz + Math.sin(a) * d].map(v => +v.toFixed(2));
    return { p, q: [0, +Math.sin(h / 2).toFixed(4), 0, +Math.cos(h / 2).toFixed(4)] }; // yaw-only rotation
}

// --- Teams (tdm) ---
export const DEFAULT_MODE = 'tdm';
/** Every mode has a default room of this name, always listed by the room picker (GET /rooms). */
export const DEFAULT_ROOM = 'lobby';
/**
 * The wire-form rules (as HELLO.rules; through cleanRules like any others) the server gives a mode's default room, which
 * no creator's HELLO ever sets: the always-open capture-the-flag room plays in the bedroom (D-14). A mode without an entry
 * takes its own defaults — so does the default rotation, whose capture-the-flag step stays on the islands (D-24). The room
 * picker shows it through GET /rooms (rulesWire).
 */
export const LOBBY_RULES = Object.freeze({ ctf: Object.freeze({ map: 'bedroom' }) });
export const TEAM_SIZE = 5;
/**
 * Match lifecycle defaults (modes with MODES[mode].match; the server's tick owns the clock, paused while a room is empty):
 * warmupMs of free flight where nothing scores → live until scoreLimit (a team's score in tdm, a pilot's kills in pvp) or
 * timeLimitMs (0: no time limit) → on a tdm tie at the time limit, sudden death until the next score or suddenDeathMs
 * (0: a tie at the time limit is a draw at once) → resultsMs of results → the next warmup. A room's creator rules
 * override scoreLimit / timeLimitMs (03-09); the server's `match` option overrides any of them (tests).
 * cycleMs: a rotation room's last step keeps its results up this much longer — the cycle winner's screen (D-36).
 */
export const MATCH = Object.freeze({ scoreLimit: 30, timeLimitMs: 480000, warmupMs: 15000, resultsMs: 20000, suddenDeathMs: 120000, cycleMs: 10000 });

/**
 * The server's suggested maximum per room (MATCH-08, D-11): pilots per team (humans + bot fill) and humans. The interim
 * 5 v 5 / 10 humans until Phase 2 measures the Pi — 02-08 replaces this one constant (startMpServer({ roomCaps }) overrides
 * it). The server publishes it on GET /rooms as `caps`, so the Create-room dialog clamps to the server it creates on.
 */
export const ROOM_CAPS = Object.freeze({ teamSize: 5, humans: 10 });
/** Room rule bounds: score limit 1..200, time limit 0 (none) or 1..30 minutes. */
export const RULE_BOUNDS = Object.freeze({ scoreMin: 1, scoreMax: 200, minutesMax: 30 });
/** A wire number: a finite number or a numeric string, rounded; NaN for anything else (missing, null, '', objects). */
const wireInt = v => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? Math.round(Number(v)) : NaN);
const clampInt = (v, lo, hi, dflt) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt);
/**
 * A room's arena from the wire value `v`, for a mode row that lists maps: v itself when it is one of row.maps, the entry at
 * index v when v is a number or a numeric string that rounds to one (the form a `rot` string carries), else row.arena.
 * A whitelist by Array.includes on the row's own list — the client's string is never used as a key of any object.
 */
const mapOf = (v, row) => {
    if (typeof v === 'string' && row.maps.includes(v)) return v;
    const i = wireInt(v);
    return Number.isInteger(i) && i >= 0 && i < row.maps.length ? row.maps[i] : row.arena;
};
/** The rotation module's cleaner — cleanRotation(raw, { caps, defaults, overrides }) → { steps } — or null until it is loaded. */
let rotationCleaner = null;
/**
 * src/net/rotation.js hands cleanRules its step-list cleaner when it loads (a late-bound hook: this module must not import
 * rotation.js, which imports it). Anything but a function clears it.
 */
export function setRotationCleaner(fn) { rotationCleaner = typeof fn === 'function' ? fn : null; }
/**
 * A room's rules from the creator's HELLO.rules wire fields { sl, tl (minutes), ts, mh } (MATCH-07/08):
 * → { scoreLimit, timeLimitMs, teamSize, maxHumans }. Every value is Math.round-ed, then clamped; a missing or non-numeric
 * one takes the default: sl 1..200 (default defaults.scoreLimit), tl 0 = no time limit or 1..30 min (default
 * defaults.timeLimitMs), ts 1..caps.teamSize in a teams mode (other modes: caps.teamSize), mh 1..min(caps.humans, 2 × ts) in
 * a teams mode — 1..min(caps.humans, ts) where every human is on one team (humanTeam: co-op) — and 1..caps.humans elsewhere
 * (default: that maximum). Only the HELLO that creates a non-default room is read
 * (server.mjs). A mode row may carry its own `defaults` (over `defaults`: ctf is 3 captures, 10 min) and `bounds.scoreMax`
 * (ctf: sl 1..10); `overrides` (the server's `match` option, tests) win over both.
 * A room of a mode that lists maps (ctf) also reads { map } → { map }: one of the row's maps by name ('bedroom') or by its
 * index in that list (1, '1' — the rot string's form); anything else — missing, unknown, off the list, not a string or a
 * number — is the mode's own arena ('islands'). No other mode has this key.
 * A wave-run room (objective 'waves', COOP-01) also reads { wv, lw, df } → { waves, loneWolf, difficulty }: wv 5..8 (4 is 5,
 * 9 is 8; missing or non-numeric: 6), lw 1 = lone wolf (anything else: not), df 0..2 (default 0). No other mode has these keys.
 * A rotation room reads { rot } alone — its step list as one string (src/net/rotation.js: steps, modes and numbers checked
 * there, every step's numbers cleaned as above for that step's mode, a ctf step's map with them) — and → its first
 * step's rules plus `steps`: [{ mode, rules }], the whole list; an invalid or missing rot is the default rotation. That
 * needs the rotation module loaded (it registers itself: setRotationCleaner); without it → the rotation row's own
 * defaults and steps [].
 */
export function cleanRules(raw, { caps = ROOM_CAPS, defaults = MATCH, overrides = null } = {}, mode) {
    const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const row = Object.hasOwn(MODES, mode) ? MODES[mode] : null, teams = !!row?.teams;
    if (row?.rotation && rotationCleaner) {
        const { steps } = rotationCleaner(r.rot, { caps, defaults, overrides });
        return { ...steps[0].rules, steps };
    }
    const d = { ...defaults, ...(row?.defaults ?? {}), ...(overrides ?? {}) };
    const scoreLimit = clampInt(wireInt(r.sl), RULE_BOUNDS.scoreMin, row?.bounds?.scoreMax ?? RULE_BOUNDS.scoreMax, d.scoreLimit);
    const minutes = clampInt(wireInt(r.tl), 0, RULE_BOUNDS.minutesMax, null);
    const timeLimitMs = minutes === null ? d.timeLimitMs : minutes * 60000;
    const teamSize = teams ? clampInt(wireInt(r.ts), 1, caps.teamSize, caps.teamSize) : caps.teamSize;
    const most = teams ? Math.min(caps.humans, (row.humanTeam === undefined ? 2 : 1) * teamSize) : caps.humans;
    const maxHumans = clampInt(wireInt(r.mh), 1, most, most);
    const rules = { scoreLimit, timeLimitMs, teamSize, maxHumans };
    if (row?.maps) rules.map = mapOf(r.map, row);
    if (row?.objective === 'waves') {
        rules.waves = clampInt(wireInt(r.wv), COOP.minWaves, COOP.maxWaves, COOP.defaultWaves);
        rules.loneWolf = wireInt(r.lw) === 1;
        rules.difficulty = clampInt(wireInt(r.df), 0, 2, 0);
    }
    if (row?.rotation) rules.steps = []; // no rotation module loaded: nothing can read a step list
    return rules;
}
/** A room's rules when its creator set none (and every default 'lobby' room): the defaults within the caps. */
export const defaultRules = (caps = ROOM_CAPS, defaults = MATCH, mode, overrides = null) => cleanRules({}, { caps, defaults, overrides }, mode);
/**
 * GET /rooms row `rules`: the wire form { sl, tl (minutes, 0: none), ts, mh } of a room's rules; a wave-run room's also
 * { wv, lw: 0 | 1, df }, and the room of a mode with maps (ctf) also { map } — the arena's name, as cleanRules reads it back.
 */
export const rulesWire = rules => ({ sl: rules.scoreLimit, tl: Math.round(rules.timeLimitMs / 600) / 100, ts: rules.teamSize, mh: rules.maxHumans,
    ...(rules.waves !== undefined ? { wv: rules.waves, lw: rules.loneWolf ? 1 : 0, df: rules.difficulty } : {}),
    ...(rules.map !== undefined ? { map: rules.map } : {}) });
export const TEAMS = Object.freeze([
    { name: 'Red', color: 0xff4d4d, css: '#ff4d4d', bot: 0x8c1a1a },
    { name: 'Blue', color: 0x4da6ff, css: '#4da6ff', bot: 0x1a4d8c },
]);
const TEAM_Z = 0.55 * MAP_BOUNDARY, TEAM_Y = groundLevel + 95; // clears the island peaks, like RESPAWN.minY
/** Team start k (0…TEAM_SIZE-1): Red in the south heading north, Blue in the north heading south, a line abreast. */
export function teamSpawn(team, k) {
    return { p: [(k - (TEAM_SIZE - 1) / 2) * 40, TEAM_Y, team ? TEAM_Z : -TEAM_Z], q: team ? [0, 1, 0, 0] : [0, 0, 0, 1] };
}
/** Team respawn: a random point up to 250 from the team's start, heading roughly towards the middle. */
export function teamRespawn(team, random = Math.random) {
    const a = random() * Math.PI * 2, d = random() * 250, h = (team ? Math.PI : 0) + (random() - 0.5) * 0.8;
    const p = [Math.cos(a) * d, TEAM_Y + random() * 20, (team ? TEAM_Z : -TEAM_Z) + Math.sin(a) * d].map(v => +v.toFixed(2));
    return { p, q: [0, +Math.sin(h / 2).toFixed(4), 0, +Math.cos(h / 2).toFixed(4)] };
}

/** PvP damage per hit, by weapon (hits.js names). The server caps every HIT at its weapon's value. Player HP is 100. */
export const PVP_DAMAGE = Object.freeze({ bullet: 4, missile: 45, bomb: 60, napalm: 10 });
/** Max HP a client may report (100 + 5 per level, game/progression.js); anything above is capped. */
export const MAX_REPORTED_HP = 1000;
/** A player's max HP at an in-match level (game/progression.js); with MODES[mode].levelCap the server caps reports at the cap's value. */
export const maxHpAtLevel = level => PLAYER_BASE_HP + HP_PER_LEVEL * (level - 1);
export const PVP_KILL_XP = 150;
/** CTF personal match XP (payXp 'objective'): a capture, returning your own flag by touching it (on the ground or under its parachute), shooting the enemy carrier down. */
export const CTF_XP = Object.freeze({ capture: 200, return: 50, carrierKill: 50 });
/** Co-op personal match XP (payXp 'objective'), to every human present: a cleared wave pays `wave` × its number; `boss`: the last wave — its boss defeated — pays this instead. */
export const COOP_XP = Object.freeze({ wave: 50, boss: 300 });
/**
 * The bosses that can close a co-op run (COOP-04, D-33; src/entities/bosses.js BOSS_TYPES keys): the sea and sky kinds — a
 * host can place those near its own plane on every map, so the next host can always bring the boss back (RESEARCH A10).
 * The owner has deferred which boss it should be: edit this list.
 */
export const BOSS_KINDS = Object.freeze(['kaiju', 'kraken', 'serpent', 'zombot', 'phoenix']);
/**
 * The server's rules for the host-run boss of a run (BOSS): hpMax — the most HP it ever holds; a reported defeat counts
 * only when the HP it held was at most defeatHpFrac × maxHp (exactly that share counts) within the last defeatWindowMs;
 * hpMulPerHuman — the boss's HP is its base HP × (1 + this × (humans − 1)), from the humans present when the boss wave
 * starts and never from anyone's level; escortMax — the escort wing is min(this, 1 + humans) average enemy pilots (0: no escort).
 */
export const BOSS_RULES = Object.freeze({ hpMax: 100000, defeatHpFrac: 0.4, defeatWindowMs: 5000, hpMulPerHuman: 0.5, escortMax: 4 });
/** What a pilot may vote for under a lost run's results (MSG.VOTE, D-26): a fresh run from wave 1, or the lost wave again. */
export const VOTE_OPTIONS = Object.freeze(['restart', 'retry']);
/**
 * The radio lines a server bot may send about the flags (MSG.RADIO, D-17): ids only. The words are the client's own table
 * (src/mp/ctf.js RADIO_LINES), so no text of the server's ever reaches a page; an id not in this list is never sent and
 * never shown.
 */
export const RADIO_IDS = Object.freeze(['took', 'lost', 'covering', 'returned', 'dropped']);

/** Enemy unit net ids: 'g<i>' ground units, 'a<i>' air units, in the order the seeded world creates them. */
export const UNIT_ID = /^[ag]\d{1,4}$/;
export const UNIT_WEAPONS = Object.freeze(['bullet', 'missile', 'bomb', 'napalm']);
export const EVENT_TEXT_MAX = 120;

/** STATE.f bits: what others should see this plane doing. */
export const FLAGS = Object.freeze({ gun: 1, laser: 2 });

/** Weapons shown on other players' screens via FIRE (the gun travels as STATE.f instead). */
export const FIRE_WEAPONS = Object.freeze(['missile', 'bomb', 'napalm', 'flare']);

/**
 * World Manifest (BOT-09): the room's terrain height fields, enemy unit table and pickup points, built by the first
 * client after worldReady and uploaded once over HTTP (POST /world, too big for one WebSocket message). Heights travel
 * as little-endian Int16 decimetres (÷ heightScale), so the server's heights differ from the client's by ≤ 0.05.
 * Every client reports manifestHash() of its own world (src/net/hash.js); a different hash means a different map.
 */
export const WORLD = Object.freeze({
    version: 1,            // manifest format (WORLD_MANIFEST.v)
    maxBytes: 1048576,     // POST /world body cap (1 MB, counted while streaming) → 413
    maxFields: 32,         // height fields (one per islet)
    maxDim: 256,           // nx, nz per field
    maxUnits: 2000,        // enemy units in the table
    maxPickups: 500,       // points per pickup list
    heightScale: 10,       // Int16 units per world unit (decimetres)
    tokenTtlMs: 30000,     // a WORLD_NEED upload token expires after this
    uploadTimeoutMs: 15000, // a slower upload is cut off → 408
});

/** SNAP.bots f bits: what a server bot is doing. */
export const BOT_FLAGS = Object.freeze({ firing: 1, flares: 2 });
/** Stars shown next to a bot's name, by tier. */
export const BOT_STARS = Object.freeze({ hard: 3, medium: 2, easy: 1 });

/** Message types. C→S client to server, S→C server to client. */
export const MSG = Object.freeze({
    HELLO: 'hello',       // C→S  { v, mode, room, name, seed, rules?: { sl, tl, ts, mh, wv?, lw?, df?, map?, rot? }, nem?, pilot? } — rules (cleanRules; tl in minutes, 0: none;
                          //   wv / lw / df: a co-op room's waves, lone wolf and difficulty; map: a ctf room's arena, 'islands' | 'bedroom'
                          //   (MODES.ctf.maps), or its index in that list as the rot string carries it; rot: a rotation room's step list,
                          //   one string — src/net/rotation.js, e.g. 'tdm.30.8.5.10,ctf.3.10.5.10.1,coop.6.0.0.5.5')
                          //   only count on the HELLO that creates a non-default room; nem: the pilot's nemesis callsign (career),
                          //   honoured only when it is a pool or single-player ace callsign (callsigns.js cleanNemesis); pilot: the
                          //   career's public look { rank, paint, decal, title, trail } (catalog.js cleanPilot on the server: rank 1..20,
                          //   catalog ids unlocked at that rank, anything else the default) — relayed in JOIN and WELCOME.players
    WELCOME: 'welcome',   // S→C  { units: { n: { weapon: damage } }, id, slot, team, score, mode, room, seed, hostId, spawn: {p, q}, players: [{ id, name, slot, team, pilot }],
                          //        rules: { scoreLimit, timeLimitMs, teamSize, maxHumans } (the room's, cleanRules; a co-op room's also waves, loneWolf, difficulty;
                          //        a ctf room's also map, the name of its arena),
                          //        world: 'ready' | 'pending' (the room's World Manifest), bots: BOT_ROSTER.bots (serverBots), unitHp: { n: hp } (damaged units, server unit authority),
                          //        arena: the arena descriptor (src/net/arena.js arenaWire) of the arena the server plays by: the islands row as it is
                          //        ({ id, flags, starts, respawn, bounds, caution, pickup, keepOut, routes }), or for an authored arena (bedroom)
                          //        { id, authored: true, solid: true, hash, flags, starts, respawn, bounds, caution, softInset, floor, ceiling,
                          //        groundMargin, patrolY, pickup, keepOut? } — no solids, routes, passages or landings: a client resolves those
                          //        from its own copy of the module by id and compares hash (arenaHash; a mismatch means the page is out of
                          //        date). Clients draw from this copy, never from the table; ctf: the flags as in FLAG (without ev);
                          //        run: the wave run as in WAVE (co-op, once it has started); boss?: { kind, hp, maxHp } — the run's boss as the
                          //        server holds it, while the boss wave flies (as in HOST: whoever hosts brings it back at that hp);
                          //        a rotation room's also cur (the step's mode, a MODES key: mode stays 'rotation'), step (1-based) and steps (how
                          //        many), cycle and cycleN (the cycle table so far and its number, as in SCORE); its rules, team, arena, ctf and run
                          //        are the current step's }
    REJECT: 'reject',     // S→C  { reason } then close
    JOIN: 'join',         // S→C  { id, name, slot, team, pilot } (team: 0/1 in tdm, else null; pilot: the cleaned HELLO.pilot)
    LEAVE: 'leave',       // S→C  { id }
    HOST: 'host',         // S→C  { hostId, boss?: { kind, hp, maxHp, reborn? } } — co-op authority moved (host left). boss: the run's boss as the server
                          //   holds it, while the boss wave flies — the new host spawns it again at exactly that hp (D-25; reborn: true — a
                          //   phoenix that has risen once already and does not rise again); everyone gets the
                          //   message, only the host acts on it. The server also sends it to the host alone, with its own id, when it refuses
                          //   a reported defeat or the host's boss has vanished: bring the boss back at the hp the server holds
    STATE: 'state',       // C→S  { p:[x,y,z], q:[x,y,z,w], s:speed, hp, mh: max hp, f } — own plane (f: FLAGS bits), validated
    SNAP: 'snap',         // S→C  { tick, time, players: [{ id, p, q, s, hp, mh, f, alive }] } — the room, every tick; where serverBots also
                          //   bots: [[id, x, y, z, qx, qy, qz, qw, s, hp, f]] (f: BOT_FLAGS bits), m: [[id, x, y, z, targetId]] bot missiles,
                          //   sh: [[bot, t, x, y, z, vx, vy, vz]] the real bot bullets fired since the last SNAP (server time t, origin, velocity; drawn as tracers),
                          //   fx: [[weapon, x, y, z, vx, vy, vz]] bot bomb / napalm drops
    CORRECT: 'correct',   // S→C  { p, q } — your reports were rejected; you are back at your last accepted pose
    DOWN: 'down',         // C→S  { by, byTeam?, bot? } — shot down by a player (by = id), a bot (byTeam, bot = its name) or crashed; S→C { id, by, byTeam, bot, col?, w?, wall?, solid?, flak? } to the room
                          //   (where serverBots the server's last-hit record decides and byTeam / bot are ignored; by counts unless a bot hit came later;
                          //   col: true — a collision the server checked, by / bot the other plane; a client's col is never taken. The server may
                          //   send it for a player still flying, when it was rammed: that page goes down.
                          //   wall: true — the pose the server accepted lies past the arena's hard bounds (ctf); solid: true — ctf, authored
                          //   arena: the pose the server accepted lies inside a hard solid (walls, floor, ceiling or hard furniture; never
                          //   the fan); flak: true — the stalemate's artillery has dealt this carrier its whole max HP. All three are the
                          //   server's own word, sent for a player still flying, and nobody's kill: by, byTeam and bot are null, whatever
                          //   hit that pilot before.
                          //   spectate: true (co-op) — no respawn follows: the wing's pool is empty, or the pilot joined during a wave
                          //   (then by, byTeam and bot are null and it was never flying); it comes back at the breather)
    SPAWN: 'spawn',       // S→C  { p, q } — respawn here (random point near your slot, respawnPoint())
    FIRE: 'fire',         // relay { w: FIRE_WEAPONS, p, p2?, d?, v?, tg?, tb? } → others get { from, … } — shots to draw (src/mp/remoteFx.js);
                          //   tb: id of the server bot a player missile is locked on (so the bot can react to it)
    HIT: 'hit',           // pvp:  C→S { target, dmg, w } → S→C to `target` only { from, dmg, w }; dmg ≤ PVP_DAMAGE[w]
                          //   teams: C→S { target, ram: true } — I flew into that enemy player; checked (both alive, no spawn grace, RAM_RANGE),
                          //   it downs both (DOWN col), each credited with the other's kill
    UNIT_HIT: 'uhit',     // enemies: C→S { n: unit net id, dmg, w } → others { from, n, dmg, w, hp? }; the server keeps the totals
                          //   (hp: the unit's HP on the server once it holds the unit table; from may be 'b:<bot name>' for a bot's hit)
    WORLD: 'world',       // enemies: host → others { u: [[n, x, y, z, vx, vy, vz] | [n, orbitAngle]] } — moving units, 2 Hz
    BOT: 'bot',           // enemies: host → others { bots: [{ id, name, lvl, team, p, q, s, hp, mh, f, tg }], m: [[id, x, y, z, target]], fx: [[weapon, x, y, z, vx, vy, vz]] } — the host's aces / team bots, their missiles and bomb / napalm drops, 10 Hz;
                          //   its hits: [{ target, dmg, w, bot, team }] go to each target only, as BOT_FIRE
    BOT_HIT: 'bothit',    // enemies: C→host { bot, dmg, w, ram?, p? } — a guest hit a bot (the host applies it); ram: flew into it, both go down;
                          //   where serverBots the server checks it (alive, other team, caps, p: the claimed hit point against the bot's recent poses);
                          //   a ram there downs both, each credited with the other's kill (BOT-10)
    BOT_FIRE: 'botfire',  // enemies: S→C { dmg, w, bot, team } — a bot hit you (from BOT.hits, or the server's bots; never from a bot's teammate).
                          //   ctf: also { dmg, w: 'flak', bot: 'ARTILLERY', team: null } — the server's own artillery on a flag carrier while both
                          //   flags are carried (the stalemate, D-04): no bot fired it, flares do not stop it, and it is nobody's kill
    BOT_DOWN: 'botdown',  // enemies: host → others { bot, name, team, by, byBot, byTeam, xp, gone, crash?, col? } — shot down (by player id / by a bot), crashed,
                          //   collided (col: true; by / byBot the other plane when it was an enemy) or gone (removed); w: a player's
                          //   killing weapon (UNIT_WEAPONS) where the server checked the hit (serverBots); DOWN's w: the killer's relayed HIT weapon;
                          //   where serverBots only the server sends it
    BOT_ROSTER: 'roster', // S→C serverBots: { bots: [{ id, name, team, tier, lvl, mh }] } — the room's server bots, whenever the roster changes
    // World Manifest (WORLD; src/mp/worldManifest.js ↔ server/world.mjs)
    WORLD_HASH: 'whash',  // C→S  { h } — manifestHash() of my world (8 hex), once per connection after worldReady
    WORLD_NEED: 'wneed',  // S→C  { token } — the room has no manifest yet: POST yours to /world?room=<mode:room>&token=<token> (single use, WORLD.tokenTtlMs)
    WORLD_OK: 'wok',      // S→C  { h } — your world matches the room's
    WORLD_BAD: 'wbad',    // S→C  { h, room } — your world's hash h differs from the room's: a different map (the server logs and counts it)
    SCORE: 'score',       // S→C { score: [red, blue], stats: { 'p<id>' | 'b:<bot name>': { k, d, team } } } — after every shoot-down (also in WELCOME);
                          //   a rotation room's also cycle: { 'p<id>': { k, d, caps, rets, waves, pts } } (the cycle table so far, humans in the room only —
                          //   a pilot who has not scored since the cycle began may have no row) and cycleN (the cycle's number)
    MATCH: 'match',       // S→C match modes (MODES.match), at every phase change: { phase: 'warmup' | 'live' | 'sudden' | 'end', left: ms left
                          //   in this phase or null (no limit), scoreLimit, timeLimitMs }; 'end' adds winner (tdm 0 | 1 | null; pvp a pilot
                          //   key 'p<id>' or null), reason ('score' | 'time' | 'sudden' | 'draw'), score, stats, id (the match's number in
                          //   the room; every phase carries it with ep, the room's epoch — one server start and room creation — so ep:id
                          //   names one match even after a server restart or a rebuilt room) and xp: { 'p<id>': { kills, objectives, medals, win, total } } — every human present at the end
                          //   (win: the win / draw bonus) and medals: { 'p<id>': [[medal id, n], …] } — the combat medals (src/career/medals.js,
                          //   catalog order) of every human present who earned any. Warmup resets scores and kills/deaths. WELCOME.match is the current phase
                          //   message (null without a lifecycle), with scoreLimit + timeLimitMs.
                          //   A wave-run room's 'end' (co-op) has winner null, reason 'won' | 'lost' | 'time', and adds kind: 'run', won, grade ('S' … 'D'),
                          //   points, waves, cleared (normal waves, 0 … waves − 1), bossCleared (the last wave: the server accepted its boss's defeat), livesUsed, ms (the run's match-clock
                          //   time), loneWolf, difficulty, retried (this run began at a lost wave by vote: its grade is B at most, and `cleared`
                          //   counts the waves before it), lostWave (the wave the wing was lost in — reason 'lost'; else null: a won run, or
                          //   one cut off by the time limit); xp.win is the win bonus of a won run (a lost run has none).
                          //   A wave-run room's 'warmup' and 'live' carry retry: n when the run about to start begins at wave n (the vote, VOTE).
                          //   A rotation room's last step's 'end' adds cycle: { n (the cycle's number), rows: { 'p<id>': { k, d, caps, rets, waves,
                          //   pts } } (every human present with a row), winners: ['p<id>'] (tied on the most pts, in join order; [] when nobody
                          //   scored), bonus (XP for each winner: CYCLE_BONUS_XP, 0 without one), ms } and cycleMs (= cycle.ms): the end lasts
                          //   that much longer (its `left` covers both) — the cycle winner's screen; the client commits the bonus once per ep and n
    MODE: 'mode',         // S→C rotation { cur, rules (the step's, cleanRules shape), wire (rulesWire of them), teams: [[id, team]] (every human's team
                          //   in the new step), step (1-based), steps, arena: the step's arena descriptor (as WELCOME.arena: the islands row, or an
                          //   authored arena's stripped descriptor with its hash) | null, teamNames?: [a, b] }
                          //   — the room switched to its next step: every client re-wires its mode modules, takes its team and resets its
                          //   per-mode state. Just before it: BOT_DOWN gone for every bot of the old step and the new step's BOT_ROSTER; right
                          //   after it: MATCH warmup, SPAWN and the step's own state (FLAG, WAVE). Slots never change
    FLAG: 'flag',         // S→C ctf { now, flags: [{ team, state: 'home' | 'carried' | 'falling' | 'ground', by?: 'p<id>' | bot id, p: [x, y, z] }], ev?: { type:
                          //   'pickup' | 'capture' | 'drop' | 'return' | 'landed' | 'catch', team (the flag's team; for 'capture' the team that scored),
                          //   by, byTeam, reason? } } — on every flag event, on a reset (no ev: a fresh match, the terrain arriving) and as
                          //   WELCOME.ctf for a joiner. `now` is the flag engine's clock: the match-clock ms it has run (it stands still while
                          //   the room is empty). A 'falling' flag — its carrier went down, left or was trimmed; it comes down on a parachute —
                          //   also carries p0: [x, y, z] (where it was dropped), t0 (that clock at the drop), vy (units a second, negative) and
                          //   floor (where it lands): its height is max(floor, p0[1] + vy × (now − t0) / 1000) with `now` carried on by the
                          //   receiver's own clock since the message arrived; x and z never change. Events: 'drop' (falling), 'landed' (on the
                          //   ground: 30 s there untouched and it goes home), 'catch' (an enemy of the flag took it out of the air or off the
                          //   ground; 'pickup' is from its pole), 'return' (by: the pilot of the flag's team who touched it; by null: the 30 s
                          //   ran out, or — reason 'outside' — it was dropped beyond the arena's caution line and went home at once).
                          //   stalemate: null, or { since, next } on that same clock while both flags are carried — when that began, and when
                          //   the artillery fires next (the first burst after 60 s, then one every 3 s). flak?: [{ key, p: [x, y, z], n }] —
                          //   the artillery just fired: a burst to draw around each shelled carrier (key, as `by`) at p, the n-th from 0;
                          //   such a FLAG has no ev. The damage itself goes to a shelled player alone (BOT_FIRE w 'flak')
    RADIO: 'radio',       // S→C ctf { id: RADIO_IDS, by?: bot name, team: 0 | 1 } — a server bot's radio line, as an id the client renders from its own table (never text from the server)
                          //   about a flag event: 'took' (the speaker has the enemy flag), 'lost' (its team's flag was taken), 'covering' (it escorts
                          //   a human carrier of its team), 'returned' (it sent its own flag home), 'dropped' (its team's carrier went down). team is
                          //   the speaker's; by its name on the roster (BOT_ROSTER). Nothing else is in the message
    WAVE: 'wave',         // S→C co-op { w, of, state: 'wave' | 'breather' | 'won' | 'lost', left?: ms of the breather still to go, kind: 'wing' |
                          //   'ground' | 'boss', from: 'north' | 'south' | 'east' | 'west' (the side wave w came from; north is +z), tiers:
                          //   { hard, medium, easy } (wave w's wing, in pilots), alive: its enemies in the air, queued: those still to come in,
                          //   boss?: BOSS_KINDS member, hpMul?, escort? (kind 'boss', the last wave: the host spawns that boss with maxHp = its
                          //   base HP × hpMul — whatever the host's level — and never lets it escape; `escort` average enemy pilots fly with
                          //   it, counted in tiers / alive / queued; shooting them all down ends nothing: the wave ends when the server accepts
                          //   the boss's defeat),
                          //   pool: the wing's lives left, livesUsed, ready: ['p<id>'] (ready for the next wave, this breather), spectating:
                          //   ['p<id>'] (down with no respawn until the breather), revive?: ['p<id>'] (they fly again now),
                          //   kits: [{ id, p: [x, y, z] }] (the breather's medkits still to take), kit?: { id, by: 'p<id>' | bot id } (that
                          //   pilot just took that kit: its own page repairs it in full — the only thing that does), objective?: { ids:
                          //   [unit net ids], left, total, side } (kind 'ground': the enemy base to destroy, and where it lies from the
                          //   wing), reinforce?: n (the base just called n more enemies in), retried?: true (this run began at a lost wave by
                          //   vote), vote?: { restart, retry, humans } (state 'lost', under the results: the votes of the humans present and
                          //   how many they are — sent whenever a vote, a join or a leave changes it) } —
                          //   the wave run, whenever it changes: a new wave, queued enemies coming in as others fall, the breather after a
                          //   cleared wave, a life spent, a pilot benched or ready, a medkit taken, a unit of the base down, the won or
                          //   lost run (then MATCH 'end' follows) — and as WELCOME.run for a joiner
    READY: 'ready',       // C→S co-op {} — this pilot is ready for the next wave (breather only; one per pilot, from a living one; the breather
                          //   ends when every living human is ready)
    VOTE: 'vote',         // C→S co-op { v: 'restart' | 'retry' } (VOTE_OPTIONS) — after a lost run, during the results: restart from wave 1 or
                          //   retry the lost wave. One vote per human, the last one counts; a pilot who leaves takes its vote along. When the
                          //   results end, more than half of the humans then present for retry → the next run starts at the lost wave with a
                          //   fresh pool, the waves before it counted as cleared and its grade capped at B; anything else → a fresh run from
                          //   wave 1. Counted only under the results of a run lost in wave 2 or later (a retry of wave 1 would be the same
                          //   run with a capped grade; a run cut off by the time limit names no wave)
    XP: 'xp',             // S→C match modes, to the earning pilot only: { xp, src: 'kill' | 'objective' | 'medal', medal? } — personal match
                          //   XP as it is earned in a live match (D-17: the career keeps it even if the pilot leaves before the end)
    // Host-run boss (src/mp/plot.js; the co-op boss wave; also PvP's host): the host runs the boss and minions; the others show and join in
    BOSS: 'boss',         // host → others { s: boss snapshot | null, fx: [...], m: minions, ev: [events], hits: [{ target, dmg, w }] } — 10 Hz; hits go to each target only (BOT_FIRE).
                          //   The server checks every report before it relays it: s must carry a kind (a string; in a co-op room one of
                          //   BOSS_KINDS, and while the boss wave flies the run's own boss) and finite hp and maxHp, or the whole message is
                          //   dropped. It holds { kind, hp, maxHp }: maxHp as first reported (1 … BOSS_RULES.hpMax), hp rounded, 0 … maxHp and
                          //   never above the value it holds — but for a phoenix's one 'reborn' — and relays the numbers it holds, not the
                          //   host's. In a co-op room s.xp is not relayed and ev 'defeat' counts only in the boss wave, when the hp held
                          //   before this message was at most BOSS_RULES.defeatHpFrac × maxHp within the last defeatWindowMs: the run is then
                          //   won and the server pays COOP_XP.boss to every human (never s.xp). A defeat that does not count is not relayed;
                          //   in the boss wave neither is an s of null without one (the others keep their boss), and the host is told to
                          //   bring the boss back (HOST boss)
    BOSS_HIT: 'bosshit',  // C→host { dmg, w, p? } — a guest hit the boss (p: the part of it, 0 … 15; src/entities/bossPhases.js): at most 300 a message and, per shooter, BOT_HIT_BUDGET_PER_S (server/sim/roomSim.mjs) a second
    MINION_ACT: 'minion', // C→host { hit: id } or { shake: true } — a guest shot a minion down / shook them off
    EVENT: 'event',       // C→S { text, hl } → others { from, text, hl } — a gameplay notification to show with the player's name
    ACTION: 'action',     // reserved: client → host { kind, ... }
    PING: 'ping',         // C→S  { c: clientTime }
    PONG: 'pong',         // S→C  { c } — round-trip time
});

const ID_RE = /^[a-z0-9_-]+$/i;

/** Normalise a room name: lowercase, [a-z0-9_-], ≤ LIMITS.roomMax; '' when invalid. */
export function cleanRoom(room) {
    const r = String(room ?? '').trim().toLowerCase().slice(0, LIMITS.roomMax);
    return ID_RE.test(r) ? r : '';
}
/** Printable player name, ≤ LIMITS.nameMax. */
export function cleanName(name) {
    return String(name ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, LIMITS.nameMax) || 'Pilot';
}

export const encode = (t, data = {}) => JSON.stringify({ ...data, t });

/**
 * JSON.parse reviver: drops any object with its own toString / valueOf. String(x), Number(x), +x or x | 0 on such an
 * object throws ("Cannot convert object to primitive value"), and a throw in the server's message handler would end
 * the whole process.
 */
const noPrimitiveOverride = (k, v) => (v && typeof v === 'object' && !Array.isArray(v) && (Object.hasOwn(v, 'toString') || Object.hasOwn(v, 'valueOf')) ? undefined : v);

/** Parse one message; null when it is not a JSON object with a known type. */
export function decode(raw) {
    let m;
    try { m = JSON.parse(raw, noPrimitiveOverride); } catch { return null; }
    return m && typeof m === 'object' && !Array.isArray(m) && Object.values(MSG).includes(m.t) ? m : null;
}
