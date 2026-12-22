// VibePilot multiplayer server: serves the game and runs the rooms (see MULTIPLAYER.md).
//
//   npm run mp-server                              # http://localhost:8787/?mp  (game + WebSocket on one port)
//   npm run mp-server -- --port 9000 --host 0.0.0.0 # any port, reachable from the network; --help for all options
//
// The server owns the session state; clients only fly their own plane and report it.
//   room      (mode, name); the first player's map seed becomes the room's, later players reload onto it
//   roster    ids, names, spawn slots; JOIN / LEAVE
//   planes    each STATE report is validated (speed, bounds) before it is accepted; repeated rejects → CORRECT
//   clock     one SNAP of the whole room per tick (LIMITS.tickHz) with the server time, for interpolation
//   life      DOWN marks a player dead; SPAWN puts them back at their slot after LIMITS.respawnMs
// PvP hits are routed to their target; in co-op the server tracks the host and hands it over (phases 2–3).
// GET /health returns room and player counts as JSON (room keys and seeds too, but only to a direct local request without
// proxy headers); GET /rooms lists the rooms for the room picker (src/mp/rooms.js). With clientUrl (production, D-09) no game
// files are served: '/' redirects to the game's own site with this server in the link.
// World Manifest (world.mjs): the first client to report its terrain hash (WORLD_HASH) is asked (WORLD_NEED) to upload
// its world with POST /world?room=<mode:room>&token=<t>; every client's hash is then checked against the room's. A manifest
// most of the room disagrees with (or whose uploader left with nobody else on that map) is dropped and asked for again.
// Authored arenas (Phase 8, the bedroom): a ctf room whose cleaned rules.map names an authored arena (the always-open ctf:lobby
// does; every other ctf room and the default rotation play the islands unless the creator says so) has no World Manifest.
// worldOf(room) builds createAuthoredWorld(arena) once per arena id for the room's life, so its sim, bots and flags exist at
// creation, WELCOME.world is 'ready', no WORLD_NEED is ever sent, WORLD_HASH is ignored and reconsiderWorld never resets it.
// A rotation room keeps its manifest world for its other steps and reaches the bedroom through worldOf at its ctf step.
// WELCOME / MODE carry arenaWire(arena), the descriptor with its hash. An accepted human pose inside a hard solid of such an
// arena downs the pilot with DOWN { solid: true } (the server's own word, like the wall); the fan and soft solids never do.
// Server bots (MODES[mode].serverBots, tdm): once the room's World Manifest is in, the room gets a RoomSim (sim/roomSim.mjs)
// and a BotDirector (sim/botDirector.mjs) that fill both teams with the server's own bots; the 20 Hz tick runs the sim's
// 60 Hz steps and sends the bots in SNAP. Players' hits on them (BOT_HIT) are checked by the sim; the server alone sends
// BOT_DOWN and BOT_ROSTER and scores bot kills. Clients' BOT / BOT_DOWN are ignored there (pvp keeps its host aces).
// The bots' guns are the server's too (sim/combat.mjs): their bullets are flown and checked against the players' reported
// poses; a hit goes to its victim alone as BOT_FIRE, every SNAP carries the bullets fired since the last one (sh) for the
// tracers, and a player's DOWN is credited from the server's own last-hit record, not the client's hint. Their missiles
// home on the server too (SNAP.m); a player's flares (FIRE flare, within a flare budget) decoy them there. A player's
// missiles locked on a bot (FIRE tb) become ghosts the bot's brain reacts to (flares, a break), as in single-player.
// Enemy-base units (BOT-08): once the World Manifest is in, the server's unit table owns their HP. A UNIT_HIT is checked
// with the shared rule (protector, bombOnly, dead), the cap, a living shooter within reach and a per-second budget, applied, and relayed with the resulting hp to everyone,
// the shooter included; WELCOME carries unitHp for the damaged ones. Ids the manifest doesn't list keep the old relay.
// The server's bots farm those units too: their hits (sim unitHit events) go through the same table and are relayed as
// UNIT_HIT from 'b:<name>'; a unit a bot destroys pays it the unit's XP; their bomb and napalm drops ride in SNAP.fx.
// Capture the flag (MODES[mode].objective 'ctf'): the room owns two flags (sim/flags.mjs) at the arena's sites (src/net/arena.js).
// Every tick, while the match scores, the flag engine is stepped with the match clock's own delta and the planes' accepted
// poses (humans by id, then the server's bots): a pickup, a capture, a drop, a landing, a catch or a return goes to the room
// as FLAG. A capture is the team's point (scoreCapture → the generic limits); a death never is (killScore false), and a
// carrier that goes down, leaves or is trimmed drops its flag: it comes down on a parachute on the match clock (anyone
// flying through it catches or returns it; 30 s after landing it goes home), or — dropped beyond the arena's caution line —
// is home at once. Nothing a client sends lets go of a flag. An objective room's warmup clock waits for the room's sim (the World Manifest).
// The room's bots play the flags by role (sim/roles.mjs, CTF-04): the objective layer is attached to the sim when it starts
// and is told every flag event, the capture score (D-15) and, each tick, whether both flags are carried (D-16). It only
// writes data the shared brain reads; a TDM room has none. The lines its bots say about the flags go to the room as RADIO:
// an id of RADIO_IDS and the speaker's name, never text (the client has the words).
// The arena's wall (D-05): an arena room is bounded by the table's hard bounds. A pose the server accepted that lies past
// them is that pilot's death at once (DOWN wall: true — nobody's kill, nobody's point); the room's bots turn back before
// the wall and go down past it too (sim/roomSim.mjs), and they spawn and patrol inside the arena (sim/botDirector.mjs).
// The stalemate (D-04): while both flags are carried nobody can capture; after a minute of it the flag engine schedules
// artillery on both carriers (sim/flags.mjs 'flak' events) and the server delivers it — the one damage the server itself
// originates: BOT_FIRE w 'flak' to a human carrier, HP off a bot carrier in the sim, FLAG flak to the room for the bursts.
// A player's HP is its own report, so the server also adds up the flak it has sent each carrier this life and downs the
// pilot itself (DOWN flak: true) once that reaches its max HP: ignoring the damage holds no stalemate (T-04-09).
// The co-op wave run (MODES[mode].objective 'waves', sim/waves.mjs): every human joins team 0, the Wing; the director fills
// that team only (none in a lone-wolf room), and the other team is the run's own enemies. The run starts when the match goes
// live and the room's sim exists (its warmup waits for the World Manifest like any objective room's), and the tick steps it
// on the match clock: a new wave, queued enemies coming in and the breather go to the room as WAVE, a cleared wave pays
// every human present, and clearing the last wave ends the match as a won run — its end carries the run (kind 'run', the
// grade) and pays the win bonus; a room's time limit ends it as lost. An enemy's death is told to the run (its record
// leaves the sim at the run's next step) and never gets a row in the kills / deaths table.
// The wing shares a pool of lives (COOP-02): a human's death during a wave is told to the run, which spends a life or — the
// pool empty — benches the pilot: no respawn (respawnAt Infinity, DOWN spectate: true) until the breather, when the run
// names everyone to bring back. A pilot who joins during a wave is benched the same way (D-30) and takes an allied bot's
// place only at the breather. The run is lost when nobody flies and no life is left (MATCH end, reason 'lost'). READY from
// every living pilot ends a breather early.
// Medkits (D-24) appear where a cleared wave's last enemy fell, one for every pilot of the wing; the run sees the wing's
// accepted poses and says who took one (WAVE kit) — no client message claims a kit. Waves 3 and 6 (never the last) also
// have a ground objective, an enemy base of the room's unit table: the wave is cleared when the wing and the base are
// both down, and while the base stands it calls two more enemies every 25 s (D-19).
// The wing's allied bots fly a loose formation on the nearest living human and bomb nothing but such a base (sim/roles.mjs
// createAllyObjective, D-31): the layer is attached to the room's sim like capture the flag's, and only writes brain data.
// After a lost run the wing votes under the results (VOTE, D-26): one vote a human, the last one counts, a leaver's goes
// with it, and the room sees the tally (WAVE vote). When the results end, more than half of the humans present for
// 'retry' → the next run starts at the lost wave (room.nextRun: a fresh pool, the waves before it kept, the grade B at
// most; the room is told in MATCH retry); anything else → a fresh run from wave 1.
// The rotation room (MODES.rotation, MATCH-05): one room that plays a list of steps — by default TDM → capture the flag →
// co-op; a non-default room's creator may arrange up to six (HELLO.rules.rot, src/net/rotation.js) — one mode at a time.
// room.mode stays 'rotation' (the room's key, its list row, its World Manifest); room.cur names the step's mode, and every
// rule, limit, start and engine is read from that row through modeOf(room) — a plain room has no cur and reads its own row.
// When a match's results end the room switches (switchStep): the old step's state is torn down in one place (resetForMode:
// flags, objective layer, run, boss, votes, each human's per-life flags, the whole sim), then the next step's mode, rules
// and teams are set, its flags made, its sim built from the new row, the room told (MODE) and the warmup started. Slots
// never change. Red and Blue carry over between team steps; a co-op step puts every human on the Wing and the next team
// step gives each one its team back (room.rot.home); a newcomer without one goes to the team with fewer humans. No vote is
// held after a lost co-op step: the room moves on. The default rotation room expires like any other when it has stood
// empty (D-38): its list row stays, and the next pilot starts it afresh at step 1 with that pilot's map seed.
// The cycle table (D-36): every human in a rotation room has a row — kills, deaths, captures, returns, waves, points
// (CYCLE_POINTS: a kill, a capture, a return, a cleared wave, the boss, a team's match win, a won run) — that adds up
// across the steps; a pilot who leaves takes its row along. The last step's results carry the table, its winners (every
// pilot tied on the most points) and their XP bonus (MATCH end cycle) and last MATCH.cycleMs longer; only then does the
// room switch and the next cycle start with an empty table. The bonus is the clients' to commit (once per cycle).
// One default room per mode ('lobby') is always listed; a room starts running when its first player joins. Only the game's own files are served over HTTP.
// When its last player leaves, a room is kept emptyRoomTtlMs (paused: its bots don't fly, nothing scores) with its seed,
// manifest, score and bots, so a player who rejoins carries on; after that it is deleted (0: at once).
// The log names each player's IP address and rough location (geo.mjs; --no-geo turns the location lookup off).
// Connections are admitted at the HTTP upgrade: the Origin allow-list (403), then the per-IP and server-wide caps (429),
// counted by the real client IP (clientIp: behind the tunnel, the CF-Connecting-IP header, trusted only from loopback).
// A live memory line sits under the log in an interactive terminal (memwatch.mjs; --no-mem turns it off).
// Bench mode (--bench, bench.mjs; measurement only, never in production): one NDJSON row a second of event-loop, tick, CPU,
// memory, bytes, Pi temperature/throttle and per-room load; GET /bench?since=<t> serves the recent rows to a direct request
// only (never through the tunnel: a request with CF-Connecting-IP or X-Forwarded-For gets 404, as does any without --bench).
import { createServer } from 'node:http';
import { createServer as createTlsServer } from 'node:https';
import { readFile, stat } from 'node:fs/promises';
import { extname, join as joinPath, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { networkInterfaces } from 'node:os';
import { CERT_DIR, certHosts, ensureSelfSignedCert } from './cert.mjs';
import { clientIp, isLoopback, locate } from './geo.mjs';
import { startMemWatch } from './memwatch.mjs';
import { startBench } from './bench.mjs';
import { createDashboard } from './dashboard.mjs';
import { WebSocketServer } from 'ws';
import { createAuthoredWorld, createRoomWorld } from './world.mjs';
import { BOT_HIT_BUDGET_PER_S, BOT_HIT_REACH, BOT_XP, RAM_RANGE, createRoomSim } from './sim/roomSim.mjs';
import { createBotDirector } from './sim/botDirector.mjs';
import { createFlags } from './sim/flags.mjs';
import { createAllyObjective, createObjective } from './sim/roles.mjs';
import { createWaveRun } from './sim/waves.mjs';
import { arenaFor, arenaRespawn, arenaSpawn, arenaWire, zoneOf } from '../src/net/arena.js';
import { CYCLE_BONUS_XP, CYCLE_POINTS, cycleWinners, DEFAULT_ROTATION } from '../src/net/rotation.js'; // loading it also gives cleanRules its step-list cleaner
import { cleanNemesis } from '../src/net/callsigns.js';
import { mulberry32 } from '../src/sim/rng.js';
import { cleanPilot, DRAW_BONUS, MEDALS, WIN_BONUS } from '../src/career/catalog.js';
import { createMedalTracker } from '../src/career/medals.js';
import { FLARE_DURATION, FLARE_MAX_AMMO, FLARE_RELOAD_TIME, GRACE_PERIOD, RIVAL } from '../src/config.js';
import { BOSS_KINDS, BOSS_RULES, cleanName, cleanRoom, cleanRules, COOP_XP, CTF_XP, decode, DEFAULT_MODE, MATCH, DEFAULT_PORT, DEFAULT_ROOM, encode, EVENT_TEXT_MAX, FIRE_WEAPONS, LIMITS, LOBBY_RULES, MAX_REPORTED_HP, maxHpAtLevel, MODES, MSG, PROTOCOL_VERSION, PVP_DAMAGE, PVP_KILL_XP, RADIO_IDS, respawnPoint, ROOM_CAPS, rulesWire, spawnSlot, TEAM_SIZE, teamRespawn, teamSpawn, UNIT_ID, UNIT_WEAPONS, VALIDATION, VOTE_OPTIONS, WORLD } from '../src/net/protocol.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
// Public files: the page, its stylesheet, three.js and the game modules. Never .git, server/, node_modules, docs.
const PUBLIC = /^\/(index\.html|style\.css|three\.module\.min\.js|src\/[\w/.-]+\.(js|css))$/;

const isVec = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
const HASH_RE = /^[0-9a-f]{8}$/; // a WORLD_HASH (src/net/hash.js)
const SOLID_RECHECK_R = 1; // the radius of the server's pose test against an authored room's hard solids: the client's own crash test uses 3, so an honest client that already crashed on its screen is never downed for a pose it did not report inside (RESEARCH A11)
const solidOut = {}; // acceptState's scratch result record for it
const HUMAN_KEY = /^p\d{1,9}$/; // a human's key in the stats, the ledger and the cycle table: 'p<id>' (a bot's is 'b:<name>', its flag key its sim id)
const MEDAL_XP = Object.freeze(Object.fromEntries(MEDALS.map(m => [m.id, m.xp]))); // what each combat medal pays (D-12)
const round = (a, d) => a.map(v => +v.toFixed(d));
/** Fastest a plane can report flying, in units per frame (dive boost: 1.8 × maxSpeed, as VALIDATION allows). */
const MAX_PLANE_SPEED = VALIDATION.maxUnitsPerSec / 60;
// A player's flares against the server's bot missiles: 3 s each, at most FLARE_MAX_AMMO + 1 per reload time (15 s) — the
// game's own magazine plus one of slack — so flare spam can't make a player immune
const FLARE_MS = FLARE_DURATION / 60 * 1000, FLARE_WINDOW_MS = FLARE_RELOAD_TIME / 60 * 1000, FLARES_PER_WINDOW = FLARE_MAX_AMMO + 1;
// Host-run aces (pvp, CR-02): the server can't see them fly, so a host's BOT_DOWN scores only for a bot the host listed
// in BOT within HOST_BOT_SEEN_MS, once per listed life; it credits a guest only after that guest's own BOT_HIT on the bot
// within BOT_HIT_CREDIT_MS; and a room credits at most one host-reported kill per HOST_BOT_KILL_MS — Ace Hunt flies one
// ace at a time and launches the next RIVAL.respawnDelay (25 s) after a kill, so honest play never meets the limit. The
// kill's XP is the host's number capped at HOST_ACE_XP_MAX (a level-5 ace). HOST_BOTS_MAX bounds the listed-bot table.
const HOST_BOT_SEEN_MS = 5000, BOT_HIT_CREDIT_MS = 15000, HOST_BOT_KILL_MS = RIVAL.respawnDelay / 60 * 1000 * 0.8;
const HOST_ACE_XP_MAX = RIVAL.xpPerAce * 5, HOST_BOTS_MAX = 64, BOT_HITS_KEPT = 16;
/** Bot rows in a room's kills/deaths table (room.stats); a human's row is never refused (WR-04). */
const BOT_STATS_MAX = 64;
/** World Manifest uploads read at once, all rooms together; one more gets 503 + Retry-After (IN-03). */
const MAX_CONCURRENT_UPLOADS = 4;
/** A Host header fit to name this server in the redirect's ?mp= link: a hostname, optionally with a port. */
const HOST_RE = /^[a-z0-9.-]+(:\d+)?$/i;
/** An http(s) URL ending in '/' (the --client-url form). */
export const isClientUrl = u => typeof u === 'string' && /^https?:\/\/[^\s?#]+\/$/i.test(u) && URL.canParse(u);

/** Start the server; resolves with { port, close(), stats() }. `port: 0` picks a free port (tests). */
/** `tls: { cert, key }` (PEM strings) serves https:// and wss:// instead of http:// and ws://. */
/** `emptyRoomTtlMs`: how long a room with no players is kept (paused) for a rejoin before it is deleted; 0 deletes it at once. */
/** `trustProxy`: 'cloudflare' | 'xff' | null — which forwarded-IP header to believe from a loopback peer (geo.mjs clientIp). */
/** `maxPerIp` / `maxClients`: WebSocket connections per client IP / in total, refused with 429 at the upgrade; 0 = no limit. */
/** `maxRooms`: rooms open at once (a new one past it: REJECT 'server full'). */
/** `clientUrl`: the game's own site (an http(s) URL ending in '/', e.g. the Pages site). Set, the server serves no game files:
 * '/' redirects there with this server in the link (?mp=wss://<host>/) — D-09: one site, one save for everyone. */
/** `bench`: measurement only (bench.mjs) — a function (each row), '-' (stdout) or an NDJSON file path; null (default): off,
 * every bench hook a no-op and GET /bench a 404. */
/** `benchTeamSize`: test-only (Sweep B), honoured only with `bench` — a new room's first HELLO may carry bts (1..benchTeamSize),
 * pilots per team for that room's bots; 0 (default) or no bench: bts is ignored and a room's team size is its rules' (roomCaps). */
/** `roomCaps`: { teamSize, humans } — the suggested maximum per room (default ROOM_CAPS, 5 v 5 / 10 humans; Phase 2's 02-08
 * replaces it from the Pi's measurements). A new non-default room's creator sets its rules (HELLO.rules) within it; GET /rooms
 * publishes it as `caps`. */
export function startMpServer({ port = DEFAULT_PORT, host = '127.0.0.1', allowedOrigins = [], serveGame = true, tls = null, log = console.log, geo = false, trustProxy = null, fancy = false, match: matchOpt = {},
    emptyRoomTtlMs = 30000, maxPerIp = 0, maxClients = 0, maxRooms = LIMITS.maxRooms, clientUrl = null, bench: benchSink = null, benchTeamSize = 0, roomCaps: capsOpt = ROOM_CAPS } = {}) {
    if (trustProxy !== 'cloudflare' && trustProxy !== 'xff') trustProxy = null; // anything else trusts no header
    const match = { ...MATCH, ...matchOpt }; // the match lifecycle's timings and limits; tests pass partial objects
    // The suggested maximum per room (MATCH-08): whole numbers, at least 1, humans never past the protocol's LIMITS.maxPlayers
    const capInt = (v, hi, dflt) => (Number.isFinite(+v) && +v >= 1 ? Math.min(hi, Math.round(+v)) : dflt);
    const roomCaps = Object.freeze({ teamSize: capInt(capsOpt?.teamSize, 64, ROOM_CAPS.teamSize), humans: capInt(capsOpt?.humans, LIMITS.maxPlayers, ROOM_CAPS.humans) });
    if (!isClientUrl(clientUrl)) clientUrl = null;
    if (clientUrl) serveGame = false;
    let uploadsInFlight = 0; // POST /world bodies being read right now, every room together (≤ MAX_CONCURRENT_UPLOADS)
    const rooms = new Map();   // `${mode}:${room}` → { key, mode, name, seed, hostId, tick, players: Map<id, client> }
    // A room's epoch (WR-02): this server start and the room's creation — MATCH ep. With the match number it names one match
    // for good, so a client still open across a server restart or a rebuilt room never takes a new match for one it saw
    const bootId = `${Date.now().toString(36)}${Math.floor(Math.random() * 36 ** 4).toString(36)}`;
    let roomSeq = 0;
    const clients = new Set(); // every connection, joined or not
    const perIp = new Map();   // client IP → its sockets, counted from the upgrade (handshake included) until they close
    let pending = 0;           // upgrades accepted whose WebSocket handshake hasn't finished yet (they count toward maxClients)
    let nextId = 1, worldMismatches = 0; // worldMismatches: clients whose terrain differed from their room's, since start
    const started = Date.now();
    /** Bench mode's sampler (bench.mjs), or null: the server's counts once a second, its tick, room and byte hooks below. */
    const bench = benchSink ? startBench({ sink: benchSink, sample: () => {
        const list = [...rooms.values()], perRoom = list.map(r => ({ key: r.key, humans: r.players.size, bots: r.sim?.bots.size ?? 0 }));
        return { rooms: list.length, humans: perRoom.reduce((n, r) => n + r.humans, 0), bots: perRoom.reduce((n, r) => n + r.bots, 0), clients: clients.size, perRoom };
    } }) : null;

    /** The teams the director fills with the server's bots: the mode's (both by default; co-op: the humans' wing), none in a lone-wolf room. */
    const fillTeams = room => (room.rules?.loneWolf ? [] : modeOf(room).fill ?? [0, 1]);
    /** Bots in a running room: the server's (up or between lives); a teams room before its manifest: the places players leave; else what the host last reported (BOT). */
    const botCount = room => (room.sim ? room.sim.bots.size : modeOf(room).teams ? Math.max(0, (room.teamSize ?? TEAM_SIZE) * fillTeams(room).length - room.players.size) : room.bots ?? 0);
    /**
     * The room picker's list: the default room of every mode (running or not), then every other running room.
     * A rotation room's row also says where its cycle is: cur (the step's mode), step (1-based) and steps (how many) — its
     * rules, max and bots are the current step's; the default one not running yet: step 1 of the default rotation (D-38: it
     * is listed whether it runs or not, and starts there afresh).
     */
    const roomList = () => {
        const row = (mode, name, room) => {
            const rules = room?.rules ?? cleanRules(LOBBY_RULES[mode] ?? {}, { caps: roomCaps, defaults: match, overrides: matchOpt }, mode); // a default room not running yet: the defaults (the ctf lobby's map included)
            return { mode, label: MODES[mode].label, room: name, players: room ? room.players.size : 0, bots: room ? botCount(room) : 0,
                max: rules.maxHumans, rules: rulesWire(rules), running: !!room, isDefault: name === DEFAULT_ROOM,
                ...(MODES[mode].rotation ? { cur: room?.cur ?? DEFAULT_ROTATION[0].mode, step: (room?.rot?.idx ?? 0) + 1, steps: room?.rot?.steps.length ?? DEFAULT_ROTATION.length } : {}) };
        };
        const list = Object.keys(MODES).map(mode => row(mode, DEFAULT_ROOM, rooms.get(`${mode}:${DEFAULT_ROOM}`)));
        for (const room of rooms.values()) if (room.name !== DEFAULT_ROOM) list.push(row(room.mode, room.name, room));
        return list;
    };

    const stats = () => ({
        uptimeS: Math.round((Date.now() - started) / 1000),
        rooms: [...rooms.values()].map(r => ({ mode: r.mode, room: r.name, seed: r.seed, players: r.players.size })),
        players: [...rooms.values()].reduce((n, r) => n + r.players.size, 0),
        worldMismatches,
    });

    const handler = async (req, res) => {
        const reqUrl = new URL(req.url, 'http://x'), path = reqUrl.pathname;
        if (path === '/bench') { // bench mode only, and only to a direct request: through the tunnel (proxy headers) it doesn't exist
            const direct = req.headers['cf-connecting-ip'] === undefined && req.headers['x-forwarded-for'] === undefined;
            if (!bench || !direct) { res.writeHead(404).end('Not found'); return; }
            const since = Number(reqUrl.searchParams.get('since'));
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ rows: bench.rows(Number.isFinite(since) ? since : 0) }));
            return;
        }
        if (clientUrl && (path === '/' || path === '/index.html')) { // D-09: the game lives on its own site; this server is named in the link
            const q = new URLSearchParams(reqUrl.search), hostHeader = String(req.headers.host ?? '');
            q.set('mp', HOST_RE.test(hostHeader) ? `${trustProxy || tls ? 'wss' : 'ws'}://${hostHeader.toLowerCase()}/` : ''); // never a Location built from Host
            res.writeHead(302, { Location: `${clientUrl}?${q}`, 'Cache-Control': 'no-store' }).end();
            return;
        }
        // The bare address opens multiplayer (?sp keeps the single-player game reachable)
        if (!clientUrl && (path === '/' || path === '/index.html') && !reqUrl.searchParams.has('mp') && !reqUrl.searchParams.has('sp')) {
            const q = new URLSearchParams(reqUrl.search); q.set('mp', DEFAULT_MODE);
            res.writeHead(302, { Location: `/?${q}` }).end();
            return;
        }
        if (path === '/rooms') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }).end(JSON.stringify({ rooms: roomList(), modes: Object.keys(MODES), caps: roomCaps })); return; }
        if (path === '/health') { // room keys and seeds only to a direct local request (update.sh on the Pi); through the tunnel, counts
            const local = isLoopback(req.socket.remoteAddress) && req.headers['cf-connecting-ip'] === undefined && req.headers['x-forwarded-for'] === undefined;
            const s = stats();
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' })
                .end(JSON.stringify(local ? s : { uptimeS: s.uptimeS, rooms: s.rooms.length, players: s.players }));
            return;
        }
        if (path === '/world') { uploadWorld(req, res, reqUrl); return; }
        const rel = path === '/' ? '/index.html' : path;
        if (serveGame && PUBLIC.test(rel) && !rel.includes('..')) {
            const file = normalize(joinPath(ROOT, rel));
            try {
                if (file.startsWith(ROOT + sep) && (await stat(file)).isFile()) {
                    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(await readFile(file));
                    return;
                }
            } catch { /* 404 below */ }
        }
        res.writeHead(404).end('Not found');
    };
    const http = tls ? createTlsServer({ cert: tls.cert, key: tls.key }, handler) : createServer(handler);
    // Refusals anyone can trigger (a capped upgrade, an untokened upload) are logged at most once a minute per key (IN-02 lesson)
    const refusalLogged = new Map(); // key → when its last refusal was logged
    const logRefusal = (key, line) => {
        const now = Date.now();
        if (now - (refusalLogged.get(key) ?? -Infinity) < 60000) return;
        if (refusalLogged.size > 1000) for (const [k, at] of refusalLogged) if (now - at >= 60000) refusalLogged.delete(k);
        refusalLogged.set(key, now);
        log(line);
    };
    const wss = new WebSocketServer({ noServer: true, maxPayload: LIMITS.maxMsgBytes });
    wss.on('error', () => {}); // the http 'error' handler below reports listen errors (EADDRINUSE…)

    // Every WebSocket starts as an HTTP upgrade (the https server emits it the same way). The Origin allow-list, the
    // per-IP cap and the server-wide cap are all decided here, before the handshake. The IP's count is taken synchronously,
    // so upgrades arriving together can't race past the cap, and given back exactly once when the socket closes (a refused
    // handshake included). The IP is clientIp()'s: behind the tunnel, the real player's, not the tunnel's 127.0.0.1.
    const refuse = (socket, status, ip, why) => {
        socket.once('finish', () => socket.destroy());
        socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
        logRefusal(`ws ${ip}`, paint('33', `⚠ connection refused (${why}) from ${ip}`));
    };
    http.on('upgrade', (req, socket, head) => {
        socket.on('error', () => {}); // http no longer listens for errors on an upgraded socket; a reset must not end the process
        const ip = clientIp(req, trustProxy), origin = req.headers.origin;
        if (!(!allowedOrigins.length || allowedOrigins.includes(origin) || origin === `http://${req.headers.host}` || origin === `https://${req.headers.host}`)) {
            refuse(socket, '403 Forbidden', ip, `origin ${String(origin ?? 'none').slice(0, 80)}`);
            return;
        }
        const n = perIp.get(ip) ?? 0;
        if ((maxPerIp && n >= maxPerIp) || (maxClients && pending + clients.size >= maxClients)) {
            refuse(socket, '429 Too Many Requests', ip, maxPerIp && n >= maxPerIp ? `${n} connections from this address` : `${maxClients} connections in total`);
            return;
        }
        perIp.set(ip, n + 1); // counted before the handshake
        pending++;
        let handshaking = true, released = false;
        const settle = () => { if (handshaking) { handshaking = false; pending--; } };
        const release = () => {
            settle();
            if (released) return;
            released = true;
            const k = (perIp.get(ip) ?? 1) - 1;
            if (k > 0) perIp.set(ip, k); else perIp.delete(ip);
        };
        socket.once('close', release);
        wss.handleUpgrade(req, socket, head, ws => {
            settle();
            ws.once('close', release);
            wss.emit('connection', ws, req);
        });
    });

    // Traffic and tick load for the terminal dashboard (dashboard.mjs): cumulative counters, tick times since last read
    const traffic = { inBytes: 0, outBytes: 0, inMsgs: 0, outMsgs: 0 }, tickLoad = { sum: 0, max: 0, n: 0 };
    const sendRaw = (c, msg) => { c.ws.send(msg); traffic.outBytes += msg.length; traffic.outMsgs++; bench?.addRoomBytes(c.room?.key, msg.length); };
    const send = (c, t, data) => { if (c.ws.readyState === c.ws.OPEN) sendRaw(c, encode(t, data)); };
    // Gameplay events in the log: coloured in an interactive terminal (fancy), plain in a file
    const paint = (code, text) => (fancy ? `\x1b[${code}m${text}\x1b[0m` : text);
    const broadcast = (room, t, data, except = null) => { for (const c of room.players.values()) if (c !== except) send(c, t, data); };

    /** Place `c` at its slot / team start (join) or a random point near it (respawn): the accepted pose, alive, fresh validation baseline. */
    function placeAtSpawn(c, respawn = false) {
        const arena = arenaOf(c.room); // an arena mode (ctf): the starts behind the team's own flag
        const k = () => [...c.room.players.values()].filter(p => p.team === c.team).indexOf(c); // its place among the team's humans
        const s = c.team === null ? (respawn ? respawnPoint(c.slot) : spawnSlot(c.slot))
            : arena ? (respawn ? arenaRespawn(arena, c.team) : arenaSpawn(arena, c.team, k()))
            : respawn ? teamRespawn(c.team) : teamSpawn(c.team, k());
        Object.assign(c, { p: s.p, q: s.q, s: 0.3, hp: c.mh ?? 100, f: 0, alive: true, at: Date.now(), strikes: 0, respawnAt: 0, lastPvpHit: null, flak: 0 }); // flak: the artillery damage sent this life
        c.room.sim?.combat.clearHit(c.id); // a new life: no kill credit carries over from the last one (CR-03)
        const now = performance.now(); // the sim's clock: bot fire can't hurt a fresh spawn for GRACE_PERIOD
        c.graceUntil = now + GRACE_PERIOD * 1000; // kept for syncBots: on join the sim doesn't know this human yet (WR-01)
        c.room.sim?.updateHuman(c.id, { p: c.p, q: c.q, s: c.s, alive: true, t: now, spawn: true, graceUntil: c.graceUntil });
        return s;
    }

    function join(c, m) {
        if (m.v !== PROTOCOL_VERSION) return reject(c, `protocol ${m.v} ≠ server ${PROTOCOL_VERSION} — reload the page`);
        if (!Object.hasOwn(MODES, m.mode)) return reject(c, 'unknown mode');
        const name = cleanRoom(m.room);
        if (!name) return reject(c, 'invalid room name');
        const key = `${m.mode}:${name}`;
        let room = rooms.get(key);
        if (!room) {
            if (rooms.size >= maxRooms) return reject(c, 'server full');
            const seed = Number.isInteger(m.seed) && m.seed > 0 ? m.seed >>> 0 : 1;
            room = { key, mode: m.mode, name, seed, hostId: null, tick: 0, players: new Map(), units: {}, score: [0, 0], stats: {}, botPos: [], bossPos: null, match: null, ledger: {}, medals: createMedalTracker(), matchNo: 0, epoch: `${bootId}.${(++roomSeq).toString(36)}`, // ledger: each human's match XP (payXp); medals: the match's combat medals (awardMedals); matchNo: matches gone live; botPos, bossPos: for the dashboard; units: damage log for late joiners; stats: kills/deaths per pilot
                authored: new Map(), // authored worlds by arena id (worldOf): built on first use and kept for the room's life, so a rotation room reuses its bedroom world at every ctf step
                cur: undefined, rot: null, // a rotation room: cur — the mode of the step in force (modeOf reads its row); rot { steps: [{ mode, rules }], idx, home: Map<id, team> (each human's Red / Blue), cycle: { n, rows } }
                flags: null, objective: null, // capture the flag: the two flags' engine (sim/flags.mjs) and the bots' objective layer (sim/roles.mjs), objective 'ctf' only
                run: null, simRng: null, // co-op: the wave run of the live match (sim/waves.mjs); simRng: the sim's own random stream, kept for it
                votes: new Map(), nextRun: null, // co-op, after a lost run: each human's vote (id → 'restart' | 'retry'); what the vote decided for the next run ({ startWave, retried }, or null: from wave 1)
                boss: null, // the host-run boss as the server holds it (heldBoss): { kind, hp, maxHp, phase, at, reborn, lowAt }, or null
                sim: null, director: null, rosterKey: '[]', // server bots (serverBots modes, once the world is ready); rosterKey: the last BOT_ROSTER sent
                hostBots: new Map(), hostBotKillAt: -Infinity, // host-run aces (CR-02): bot id → { name, at } as BOT last listed it; the last credited host-reported kill
                emptySince: null }; // when its last player left (kept emptyRoomTtlMs for a rejoin)
            // The room's rules (MATCH-07/08, D-11): only the HELLO that creates a non-default room sets them, within the caps;
            // every 'lobby' room and every later joiner's HELLO leave them alone (Pitfall 8). The lobby's own are the server's
            // table (LOBBY_RULES: the ctf lobby plays the bedroom, D-14); every other room without rules gets the defaults
            const own = !!m.rules && typeof m.rules === 'object' && name !== DEFAULT_ROOM;
            const raw = own ? m.rules : name === DEFAULT_ROOM ? (LOBBY_RULES[m.mode] ?? {}) : {};
            room.rules = cleanRules(raw, { caps: roomCaps, defaults: match, overrides: matchOpt }, m.mode);
            // A rotation room (MATCH-05): its step list — the creator's (rules.rot: read by this HELLO alone and never for a
            // 'lobby', T-04-33), else the default TDM → CTF → co-op — and its first step in force: that step's rules are the
            // room's, and from here on modeOf(room) is that step's row
            if (MODES[m.mode].rotation) {
                room.rot = { steps: room.rules.steps, idx: 0, home: new Map(), cycle: { n: 1, rows: {} } };
                room.cur = room.rot.steps[0].mode;
                room.rules = room.rot.steps[0].rules;
            }
            // The room's world: a pure authored room's (the bedroom) IS the authored world, ready at once and never asked for a
            // manifest; every other room, a rotation room included, keeps its World Manifest world (worldOf reaches the authored
            // one for a rotation room's bedroom step)
            room.world = arenaOf(room)?.authored && !MODES[m.mode].rotation ? worldOf(room) : createRoomWorld({ key, log, expect: { seed, mode: m.mode } }); // the room's terrain and units, once a client uploads them
            room.teamSize = room.rules.teamSize;
            if (own) log(paint('2', `⚙ ${key} rules ${rulesText(room)}`));
            // Sweep B (test-only): a bench server lets the room's first HELLO size its teams; later HELLOs never change it
            if (bench && benchTeamSize > 0 && Number.isInteger(m.bts) && m.bts >= 1 && m.bts <= benchTeamSize) room.teamSize = m.bts;
            setupMode(room); // capture the flag: the room's own flags
            rooms.set(key, room);
            if (lifecycle(room)) enterPhase(room, 'warmup'); // a match mode starts with a warmup, before its first player is placed
            if (worldOf(room).ready) startSim(room); // an authored room's sim and bots exist before its first player is placed; a manifest room is not ready here and nothing changes
        }
        // The room's own numbers (MATCH-08): both teams at teamSize humans → 'both teams full', else maxHumans → 'room full'
        // (a one-team mode — co-op — has only the second: its maxHumans is never above its teamSize)
        const onTeam = t => [...room.players.values()].filter(p => p.team === t).length, humanTeam = modeOf(room).humanTeam;
        if (modeOf(room).teams && humanTeam === undefined && onTeam(0) >= room.teamSize && onTeam(1) >= room.teamSize) return reject(c, 'both teams full');
        if (room.players.size >= room.rules.maxHumans) return reject(c, 'room full');
        if (room.emptySince !== null) { room.emptySince = null; log(`↺ ${key} resumes (seed ${room.seed}, score ${room.score.join(' : ')})`); } // a rejoin: carry on
        const taken = new Set([...room.players.values()].map(p => p.slot));
        c.slot = 0; while (taken.has(c.slot)) c.slot++;
        c.room = room; c.name = cleanName(m.name);
        c.nem = cleanNemesis(m.nem); // the pilot's nemesis: a pool or SP ace callsign, or null (PROF-05; never free text)
        c.pilot = cleanPilot(m.pilot); // rank 1..20 and catalog cosmetic ids unlocked at that rank, never free text (PROF-04)
        c.team = null;
        if (humanTeam !== undefined) c.team = humanTeam; // co-op: every human is on the Wing, never among the run's enemies (T-04-16)
        else if (modeOf(room).teams) { // the smaller team (Red on a tie), never one already at the room's teamSize
            c.team = onTeam(1) < onTeam(0) ? 1 : 0;
            if (onTeam(c.team) >= room.teamSize) c.team = 1 - c.team;
            room.rot?.home.set(c.id, c.team); // a rotation room remembers it across its co-op steps (D-35)
        }
        room.players.set(c.id, c);
        cycleRow(room, `p${c.id}`); // a rotation room: its cycle row starts at zero (D-37)
        if (modeOf(room).hostAuthority && room.hostId === null) room.hostId = c.id;
        const spawn = placeAtSpawn(c);
        send(c, MSG.WELCOME, { units: room.units, unitHp: room.world.ready ? room.world.unitHp() : undefined, match: lifecycle(room) ? matchMsg(room) : null,
            scoreLimit: lifecycle(room) ? limits(room).scoreLimit : undefined, timeLimitMs: lifecycle(room) ? limits(room).timeLimitMs : undefined, rules: room.rules, id: c.id, slot: c.slot, team: c.team, score: room.score, stats: room.stats, mode: room.mode, room: room.name, seed: room.seed, hostId: room.hostId, spawn,
            cur: room.cur, step: room.rot ? room.rot.idx + 1 : undefined, steps: room.rot?.steps.length, // a rotation room: the step in force (its mode, its number, how many); everything else here is that step's
            cycle: room.rot?.cycle.rows, cycleN: room.rot?.cycle.n, // … and the cycle table so far (D-36)
            world: worldOf(room).ready ? 'ready' : 'pending', bots: room.sim?.roster() ?? [],
            arena: arenaWire(arenaOf(room)) ?? undefined, ctf: room.flags ? room.flags.snapshot() : undefined, // the arena as data (OQ 9) and where the flags are
            run: room.run?.snapshot(), // co-op: the wave run as it stands
            boss: bossHandover(room), // … and its boss as held here, while the boss wave flies: whoever hosts brings it back at that hp
            players: [...room.players.values()].filter(p => p !== c).map(p => ({ id: p.id, name: p.name, slot: p.slot, team: p.team, pilot: p.pilot })) });
        broadcast(room, MSG.JOIN, { id: c.id, name: c.name, slot: c.slot, team: c.team, pilot: c.pilot }, c);
        joinRun(c); // co-op: during a wave the newcomer watches until the breather (before the bots are counted)
        tellVotes(room); // … and under a lost run's results it sees the vote as it stands (it counts among the humans now)
        syncBots(room); // a bot makes room for the new player
        log(`+ ${c.name}#${c.id} → ${key} slot ${c.slot}${c.team === null ? '' : ` team ${modeOf(room).teamNames?.[c.team] ?? (c.team ? 'Blue' : 'Red')}`} (${room.players.size}) from ${where(c)}`);
        if (geo && !c.place) c.locating.then(() => { if (c.room) log(`  ${c.name}#${c.id} is at ${where(c)}`); }); // lookup still running at join
    }
    function reject(c, reason) { send(c, MSG.REJECT, { reason }); c.ws.close(4000, reason.slice(0, 100)); }

    function leave(c) {
        const room = c.room;
        if (!room || !room.players.delete(c.id)) return;
        delete room.stats[`p${c.id}`];
        delete room.ledger[`p${c.id}`]; // D-17: what it earned was already sent (MSG.XP); only the end's bonus needs presence
        if (room.rot) { room.rot.home.delete(c.id); delete room.rot.cycle.rows[`p${c.id}`]; } // a rotation room: its Red / Blue and its cycle row go with it (a pilot who comes back is a newcomer)
        dropFlag(room, `p${c.id}`); // a carrier that leaves drops the flag where it was
        broadcast(room, MSG.LEAVE, { id: c.id });
        if (room.run) { room.run.onHumanLeave(`p${c.id}`); tellPool(room); } // co-op: no longer benched or ready
        if (room.votes.delete(c.id) || voting(room)) tellVotes(room); // … and its vote goes with it: the tally is over the humans present (T-04-28)
        if (room.hostId === c.id) {
            room.hostId = room.players.size ? room.players.keys().next().value : null; // oldest remaining player
            if (!bossFlying(room)) { room.boss = null; room.bossPos = null; } // the host's own boss went with it; only a run's boss wave hands one on
            // D-25: with the run's boss wave flying, the next host gets the boss as the server holds it and brings it back at that hp
            if (room.hostId !== null) broadcast(room, MSG.HOST, { hostId: room.hostId, boss: room.boss ? bossHandover(room) : undefined });
        }
        syncBots(room); // a bot takes the leaver's place
        reconsiderWorld(room); // the uploader may have been the only one with the room's map
        if (!room.players.size) { // the last one out: keep the room (paused) for a rejoin, or delete it now
            room.nextRun = null; // the wing that voted for a retry is gone: whoever comes next starts at wave 1
            if (emptyRoomTtlMs > 0) room.emptySince = Date.now();
            else rooms.delete(room.key);
        }
        log(`- ${c.name}#${c.id} ← ${room.key} (${room.players.size}) ${c.ip}`);
    }

    /**
     * Accept a plane report if it is physically possible since the last accepted one. In an arena room the accepted pose is
     * then tested against the arena's wall: past the hard bounds the pilot is down at once (T-04-08: only a pose that passed
     * the speed and bounds checks is ever zoned, so a made-up jump is refused like any other and decides nothing).
     */
    function acceptState(c, m) {
        if (!c.alive || !isVec(m.p, 3) || !isVec(m.q, 4)) return;
        // The server's bots fly and aim at this pose (CR-01): a rotation is a unit quaternion (normalised here), a speed
        // at most a diving plane's — anything else would turn their aim, and then their poses, into NaN
        const qLen = Math.hypot(...m.q);
        if (!(qLen > 0.5 && qLen < 2)) return; // not a rotation
        const V = VALIDATION, now = Date.now(), [x, y, z] = m.p, arena = arenaOf(c.room);
        const dt = Math.max(0.001, (now - c.at) / 1000);
        const moved = Math.hypot(x - c.p[0], y - c.p[1], z - c.p[2]);
        const inBounds = x >= V.minX - V.boundsMargin && x <= V.maxX + V.boundsMargin && z >= V.minX - V.boundsMargin && z <= V.maxX + V.boundsMargin
            && y >= (arena?.floor ?? V.minY) - V.boundsMargin && y <= (arena?.ceiling ?? V.maxY) + V.boundsMargin; // an authored room has its own floor and ceiling (the bedroom is taller than the sky limit's low end)
        if (!inBounds || moved > V.maxUnitsPerSec * V.slack * dt + V.jitterUnits) {
            if (++c.strikes >= V.strikes) { c.strikes = 0; c.at = now; send(c, MSG.CORRECT, { p: c.p, q: c.q }); }
            return;
        }
        const cap = modeOf(c.room).levelCap, maxHp = cap ? maxHpAtLevel(cap) : MAX_REPORTED_HP; // tdm: no more than level 3's HP (T-03-13)
        Object.assign(c, { p: round(m.p, 2), q: round(m.q.map(v => v / qLen), 4), s: Math.max(0, Math.min(MAX_PLANE_SPEED, +m.s || 0)), mh: Math.max(1, Math.min(maxHp, +m.mh || 100)), hp: Math.max(0, Math.min(maxHp, +m.hp || 0)), f: (m.f | 0) & 3, at: now, strikes: 0 });
        c.room.sim?.updateHuman(c.id, { p: c.p, q: c.q, s: c.s, t: performance.now() }); // what the server's bots see and shoot at
        if (arena && zoneOf(arena, c.p[0], c.p[2]) === 'out') downPlayer(c, {}, null, { wall: true }); // D-05: the wall is instant death
        else if (arena?.solid) { // an authored room: a pose inside a hard solid is the server's own word, like the wall (D-04, D-06)
            const w = worldOf(c.room), k = w.solids.hit(c.p[0], c.p[1], c.p[2], SOLID_RECHECK_R, w.toEpoch(performance.now()), solidOut);
            // never the fan (client-authoritative for a human, Pattern 5: 'fan', 'fan.hub', 'fan.rod'); a soft solid (2 is hard only) never downs a human here
            if (k === 2 && !solidOut.id.startsWith('fan')) downPlayer(c, {}, null, { solid: true });
        }
    }

    // --- Server bots (serverBots modes) ---
    /** A player's flares (FIRE flare) burn on the server — c.flareUntil, so bot missiles are decoyed — within the flare budget. */
    function flare(c, now) {
        c.flareTimes = (c.flareTimes ?? []).filter(t => now - t < FLARE_WINDOW_MS);
        if (c.flareTimes.length >= FLARES_PER_WINDOW) return false;
        c.flareTimes.push(now);
        c.flareUntil = now + FLARE_MS;
        c.room.sim?.updateHuman(c.id, { flareUntil: c.flareUntil });
        return true;
    }
    /**
     * The room's World Manifest is in (or the step's arena is authored): start its sim and director (once), then fill the teams. Everything the sim is — its
     * arena, level cap, chaser cap, the teams the director fills, the objective layer — comes from the mode row in force
     * (modeOf), so a rotation room calls this again at every switch, once the new step's mode, rules, teams and flags are
     * set (switchStep; resetForMode took the old sim away).
     */
    function startSim(room) {
        const mode = modeOf(room);
        const world = worldOf(room);
        if (!mode.serverBots || room.sim || !world.ready) return;
        // One seed, one match: every bot draw comes from the room's own stream. A rotation room's later steps each draw their
        // own reproducible stream (the step's index; 0 for a plain room and for a first step: the seed is what it always was)
        const rng = mulberry32((room.seed ^ 0x5eed ^ ((room.rot?.idx ?? 0) * 0x9e37)) >>> 0);
        const arena = arenaOf(room); // an arena mode (ctf): the bots stay inside it, spawn at its starts and die at its wall
        const waves = mode.objective === 'waves'; // co-op: more of a wave may press one human (TDM's two would idle the rest)
        room.simRng = rng;
        room.sim = createRoomSim({ world, rng, onEvent: ev => simEvent(room, ev), levelCap: mode.levelCap ?? null, arena,
            maxChasers: waves ? 3 + room.rules.difficulty : undefined });
        room.sim.setScoring?.(scoring(room)); // bots earn no XP outside a live match (the sim gates it, 03-03)
        room.director = createBotDirector(room.sim, rng, { teamSize: room.teamSize ?? TEAM_SIZE, arena, fill: waves ? fillTeams(room) : undefined });
        if (room.flags && arena) { // capture the flag: the bots play the flags by role (sim/roles.mjs, CTF-04) — attached before the first bot exists
            room.objective = createObjective({ arena, flags: room.flags, sim: room.sim });
            room.sim.setObjective(room.objective);
            room.objective.setScore(room.score);
        }
        // Co-op: the wing's bots fly with its humans and bomb only a ground wave's base (sim/roles.mjs, D-31) — attached before the first bot exists
        if (waves) room.sim.setObjective(createAllyObjective({ sim: room.sim, run: () => room.run, team: mode.humanTeam ?? 0 }));
        syncBots(room);
        if (room.flags) { room.flags.reset(); sendFlags(room); } // the real terrain is under the poles now
        if (room.match?.held) { // R8: the warmup waited for this — its clock starts now, and everyone's countdown with it
            room.match.held = false;
            broadcast(room, MSG.MATCH, matchMsg(room));
            log(paint('2', `▶ ${room.key} warmup runs: the world is in`));
        }
        startRun(room); // co-op, live already (no warmup, or a world that came late): the run starts now
    }
    /**
     * Co-op: the wave run of this match starts — once, when the match is live and the room's sim exists (R8: the warmup
     * waits for the sim, so in a fresh room 'live' comes after it; enterPhase('live') and startSim both call this, whichever
     * comes last). The first wave is in the air at once, sized for the humans present; the room is told (WAVE).
     */
    function startRun(room) {
        if (lifecycle(room) !== 'waves' || room.run || !room.sim || room.match?.phase !== 'live') return;
        const next = room.nextRun; // the vote after a lost run (D-26): this run begins at the lost wave, retried
        room.nextRun = null;
        room.boss = null; // a retry of the boss wave starts with no boss held: the host's first report of it starts the record
        room.run = createWaveRun({ rules: room.rules, humans: room.players.size, keys: [...room.players.keys()].map(id => `p${id}`), rng: room.simRng, sim: room.sim, world: room.world, centroid: wingCentre(room),
            startWave: next?.startWave ?? 1, retried: !!next?.retried });
        const snap = room.run.snapshot();
        broadcast(room, MSG.WAVE, snap);
        sendRoster(room);
        log(paint('36', snap.kind === 'boss' ? `≋ wave ${snap.w} / ${snap.of}: the boss ${String(snap.boss).toUpperCase()} (HP × ${snap.hpMul}) with ${snap.escort} escorts from the ${snap.from}`
            : `≋ wave ${snap.w} / ${snap.of}: ${snap.alive + snap.queued} enemies from the ${snap.from}`) + paint('2', `${snap.retried ? ' · retry by vote' : ''} · ${room.key}`));
    }
    /** Where the wing is: the middle of the living humans' accepted positions, or null with none alive. */
    function wingCentre(room) {
        let x = 0, z = 0, n = 0;
        for (const c of room.players.values()) if (c.alive) { x += c.p[0]; z += c.p[2]; n++; }
        return n ? { x: x / n, z: z / n } : null;
    }
    /**
     * Co-op: human `c` just went down (already marked dead, its respawn set) — the run decides whether the pool has a life
     * for it (sim/waves.mjs onHumanDown; only a live wave takes one, T-04-22). With none left it is benched: no respawn
     * until the run brings it back at the breather. → what DOWN says about it ({ spectate: true }), or null. The room is
     * told the pool (WAVE) by the caller, after its DOWN (tellPool).
     */
    function benchIfPoolEmpty(c) {
        const room = c.room;
        if (!room.run || !scoring(room)) return null;
        if (room.run.onHumanDown(`p${c.id}`).respawn) return null;
        c.respawnAt = Infinity; c.spectating = true;
        return { spectate: true };
    }
    /** Co-op: the pool or the bench changed outside the run's own step (a human down, a join, a READY): the run as it stands, to everyone. */
    function tellPool(room) { if (room.run && scoring(room)) broadcast(room, MSG.WAVE, room.run.snapshot()); }
    // --- The vote after a lost run (D-26, T-04-28) ---
    /**
     * Is there a vote to hold? Only under the results of a wave run that was lost in a wave worth retrying: wave 2 or later
     * (a retry of wave 1 would be the same run with a capped grade), named by the run itself (a run cut off by the room's
     * time limit names none). Never in a rotation room: when a co-op step's results end the room moves on to its next step,
     * so there is nothing to vote on (a VOTE there is dropped, no tally is sent).
     */
    const voting = room => !room.rot && lifecycle(room) === 'waves' && room.match?.phase === 'end' && !!room.run && room.match.end?.won === false
        && Number.isInteger(room.match.end.lostWave) && room.match.end.lostWave >= 2;
    /** The votes as they stand: only those of humans still in the room count, against how many humans there are. */
    function tallyVotes(room) {
        const t = { restart: 0, retry: 0, humans: room.players.size };
        for (const [id, v] of room.votes) if (room.players.has(id) && VOTE_OPTIONS.includes(v)) t[v]++;
        return t;
    }
    /** The tally to everyone (WAVE: the lost run as it stands, with `vote`) — after a vote, a join or a leave under the results. */
    function tellVotes(room) { if (voting(room)) broadcast(room, MSG.WAVE, { ...room.run.snapshot(), vote: tallyVotes(room) }); }
    /**
     * The results are over: what the vote decided for the next run. More than half of the humans present for 'retry' → it
     * begins at the lost wave, retried (startRun reads room.nextRun once the next match is live — after clearRun, which
     * takes the lost run away at the warmup and again at live); anything else — no vote, a tie, no majority — → from wave 1.
     */
    function decideNextRun(room) {
        room.nextRun = null;
        if (voting(room)) {
            const t = tallyVotes(room);
            if (t.retry * 2 > t.humans) room.nextRun = { startWave: room.match.end.lostWave, retried: true };
            log(paint('2', `✓ vote: restart ${t.restart} · retry ${t.retry} of ${t.humans} → ${room.nextRun ? `retry from wave ${room.nextRun.startWave}` : 'from wave 1'} · ${room.key}`));
        }
        room.votes.clear();
    }
    /**
     * Co-op, D-30: `c` has just joined a room whose run is in a wave — it watches (down, no respawn, DOWN spectate: true)
     * until the breather, and only then takes an allied bot's place (`late`: syncBots leaves it out). The pool grows by one
     * for a wing larger than the run has had. With nobody else flying or on the way back (a room that stood empty) it flies at once.
     */
    function joinRun(c) {
        const room = c.room, run = room.run;
        if (!run || !scoring(room)) return;
        const flying = [...room.players.values()].some(p => p !== c && (p.alive || p.respawnAt < Infinity));
        if (run.onHumanJoin(`p${c.id}`, room.players.size, flying).spectate) {
            c.alive = false; c.hp = 0; c.respawnAt = Infinity; c.spectating = true; c.late = true;
            room.sim?.updateHuman(c.id, { alive: false });
            broadcast(room, MSG.DOWN, { id: c.id, by: null, byTeam: null, bot: null, spectate: true });
        }
        tellPool(room);
    }
    /** Co-op: benched pilots `keys` ('p<id>', those still in the room) fly again — their respawn is due at the next tick. → whether any did. */
    function unbench(room, keys) {
        let any = false;
        for (const key of keys) {
            const c = typeof key === 'string' && key.startsWith('p') ? room.players.get(Number(key.slice(1))) : null;
            if (!c || !c.spectating) continue;
            c.spectating = false; c.late = false;
            if (!c.alive) c.respawnAt = Date.now();
            any = true;
        }
        return any;
    }
    /**
     * The room's humans changed (join, leave, team): tell the sim who is there and let the director fill or trim the
     * teams. A bot that leaves for a player is gone for good: BOT_DOWN { gone } and its record goes with it.
     * Co-op: a pilot who joined during a wave (`late`) is not counted until the breather, so no allied bot leaves mid-wave.
     */
    function syncBots(room) {
        const sim = room.sim;
        if (!sim) return;
        const humans = [...room.players.values()];
        sim.setHumans(humans.map(c => ({ id: c.id, team: c.team, name: c.name, alive: c.alive })));
        for (const c of humans) sim.updateHuman(c.id, { p: c.p, q: c.q, s: c.s, alive: c.alive, t: performance.now(), graceUntil: c.graceUntil });
        const before = new Map(sim.bots);
        // Names no new bot may take: the humans', and — co-op — every callsign the run's enemies have flown under (an allied bot
        // with a past enemy's name would lose its row in the kills / deaths table)
        room.director.sync([0, 1].map(t => humans.filter(c => c.team === t && !c.late).length), performance.now(), [...humans.map(c => c.name), ...(room.run?.enemyNames() ?? [])], wantedNames(room));
        let statsChanged = false;
        for (const [id, bot] of before) {
            if (sim.bots.has(id)) continue;
            dropFlag(room, id); // a trimmed carrier leaves the flag behind (Pitfall 8)
            room.objective?.onBotRemoved(id); // and its role is dealt again (the director told the layer before it removed the bot; this is the same call for any other way out)
            broadcast(room, MSG.BOT_DOWN, { bot: id, name: bot.name, team: bot.team, gone: true });
            if (delete room.stats[`b:${bot.name}`]) statsChanged = true;
        }
        if (statsChanged) sendScore(room);
        sendRoster(room);
    }
    /**
     * The names each team's ace (★★★) should carry (PROF-05, D-13): team 0's ace — the nemeses of team 1's humans, team 1's —
     * those of team 0's, in join order; never a name a human in the room flies under. The director uses them only when
     * the ace is created or at the next warmup.
     */
    function wantedNames(room) {
        const humans = [...room.players.values()], flown = new Set(humans.map(c => c.name.toLowerCase()));
        const of = team => [...new Set(humans.filter(c => c.team === team && c.nem && !flown.has(c.nem.toLowerCase())).map(c => c.nem))];
        return [of(1), of(0)];
    }
    /** BOT_ROSTER to the room whenever a bot is added or removed or its level or max HP changes. */
    function sendRoster(room) {
        const bots = room.sim.roster(), key = JSON.stringify(bots);
        if (key === room.rosterKey) return;
        room.rosterKey = key;
        broadcast(room, MSG.BOT_ROSTER, { bots });
    }
    /**
     * The sim's events: a bot's shot hit a player (BOT_FIRE to that player only); a bot went down — shot by a player
     * (kill credit, score for the shooter's team) or by another bot (credit and score for the bot's team; the sim already
     * paid it its XP), in a collision (ev.col: the other plane — an enemy is credited with the kill, BOT-10) or crashed
     * (a death; scoreDeath gives the other team the point).
     */
    function simEvent(room, ev) {
        if (ev.type === 'playerHit') {
            const victim = room.players.get(ev.victim);
            if (victim?.alive) send(victim, MSG.BOT_FIRE, { dmg: ev.dmg, w: ev.w, bot: ev.name, team: ev.team });
            return;
        }
        if (ev.type === 'unitHit') { // a bot farming the enemy base (BOT-08): the unit table decides, everyone sees the hp
            const hp = room.world.damageUnit(ev.n, ev.dmg, ev.w);
            if (hp === null) return;
            broadcast(room, MSG.UNIT_HIT, { from: `b:${ev.name}`, n: ev.n, dmg: ev.dmg, w: ev.w, hp });
            if (hp === 0) room.sim.farmKill(ev.bot, ev.n); // the bot that destroyed it is paid its XP (D-11)
            return;
        }
        if (ev.type !== 'botDown') return;
        let killer = ev.by !== null && ev.by !== undefined ? room.players.get(ev.by) ?? null : null;
        let killerBot = !killer && typeof ev.by === 'string' ? room.sim.bots.get(ev.by) ?? null : null;
        const col = ev.col !== null && ev.col !== undefined;
        if (col && !killer && !killerBot) { // a collision (BOT-10): the other plane gets the kill when it is an enemy
            const player = room.players.get(ev.col) ?? null, bot = !player && typeof ev.col === 'string' ? room.sim.bots.get(ev.col) ?? null : null;
            if (player && player.team !== ev.team) killer = player;
            else if (bot && bot.team !== ev.team) killerBot = bot;
        }
        const byTeam = killer && killer.team !== ev.team ? killer.team : killerBot && killerBot.team !== ev.team ? killerBot.team : null;
        const victim = room.sim.bots.get(ev.bot) ?? null;
        const xp = killer ? victim?.ace.xpValue ?? BOT_XP : killerBot ? BOT_XP * (ev.lvl ?? 1) : 0;
        broadcast(room, MSG.BOT_DOWN, { bot: ev.bot, name: ev.name, team: ev.team, by: killer ? killer.id : null, byBot: killerBot ? killerBot.name : null, byTeam, xp,
            crash: ev.crash ? true : undefined, col: col ? true : undefined, w: killer && !col ? ev.w : undefined }); // w: the player's killing weapon (career stats)
        dropFlag(room, ev.bot, killer && byTeam !== null ? `p${killer.id}` : null);
        scoreDeath(room, `b:${ev.name}`, ev.team, killer ? `p${killer.id}` : killerBot ? `b:${killerBot.name}` : null, byTeam,
            { xp, weapon: col ? 'ram' : ev.w ?? null, victimTier: victim?.tierName ?? null, victimHuman: false });
        if (room.run?.isEnemy(ev.name)) room.run.onEnemyDown(ev.bot, victim?.ace.group.position.toArray()); // co-op: one enemy fewer in the wave (its record leaves the sim at the run's next step), and where it fell — the medkits' place, should it be the last
        if (killer) log(paint('33', `☠ ${killer.name}#${killer.id} ➜ ${ev.name} (bot)${col ? ' collision' : ''}`) + paint('2', ` · ${room.key}`)); // players' kills only
    }

    /**
     * Player `c` went down (its DOWN, or a ram the server applied): dead until LIMITS.respawnMs, and the death scored —
     * to a player's relayed hit, the server's last bot hit, or (no server bots) the client's hints `m` { by, byTeam, bot }.
     * Where serverBots (tdm) no client runs bots, so its bot / byTeam hints are never trusted (WR-04): no record, no bot kill
     * (scoreDeath then gives the other team the point, BOT-10).
     * `collision` ({ bot } or { player }: the plane it collided with) is server-internal only — set by the ram paths the
     * server checked, never from a client message (T-adz-01): the partner, when an enemy still in the room, gets the kill.
     * `extra` is server-internal too: the server's own reason for this death, merged into DOWN — { wall: true } (the pose
     * it accepted lies past the arena's wall) or { flak: true } (the stalemate's artillery has dealt it its whole max HP).
     * Such a death is nobody's kill: no relayed hit, no bot's last hit and no hint is credited (any last-hit record is
     * used up all the same), so it scores as a death with no enemy credit.
     * In a co-op wave the death takes a life of the wing's pool; with none left the pilot is benched (DOWN spectate: true,
     * no SPAWN) until the breather — benchIfPoolEmpty.
     */
    function downPlayer(c, m, collision = null, extra = null) {
        const room = c.room, mode = modeOf(room);
        if (!c.alive) return;
        if (collision) { downInCollision(c, collision); return; }
        // The client's `by` names its killer only if the server relayed that player's hit to it (no gifted credit)
        let killer = !extra && mode.pvp && m.by !== c.id && c.lastPvpHit?.by === m.by ? room.players.get(m.by) ?? null : null;
        if (killer && mode.teams && killer.team === c.team) killer = null; // no friendly fire, so no teamkill credit
        // Server bots: the server's own record of the last bot hit (<= LAST_HIT_MS) decides, and the client's bot /
        // byTeam hint is ignored - unless a player's hit the server relayed (HIT) came later: then it's that player's kill
        const now = performance.now();
        let shot = mode.serverBots ? room.sim?.combat.lastHitBy(c.id, now) ?? null : null;
        room.sim?.combat.clearHit(c.id); // used up: one hit credits one death (CR-03)
        if (shot && !room.sim.bots.has(shot.bot)) shot = null; // a bot gone from the room scores nothing (WR-09)
        if (extra) shot = null; // the server's own word (the wall): no bot is credited either
        if (shot && killer && c.lastPvpHit?.by === killer.id && c.lastPvpHit.at > shot.at) shot = null;
        if (shot) killer = null;
        const hints = !mode.serverBots && !extra;
        const byTeam = shot ? (shot.team !== c.team ? shot.team : null)
            : mode.teams ? (killer ? killer.team : hints && (m.byTeam === 0 || m.byTeam === 1) && m.byTeam !== c.team ? m.byTeam : null) : null;
        c.alive = false; c.hp = 0; c.respawnAt = Date.now() + LIMITS.respawnMs;
        const bench = benchIfPoolEmpty(c); // co-op: a life of the pool, or no respawn until the breather
        room.sim?.updateHuman(c.id, { alive: false });
        dropFlag(room, `p${c.id}`, killer ? `p${killer.id}` : null);
        const bot = shot ? shot.name : hints && !killer && (byTeam !== null || (!mode.teams && m.bot)) ? String(m.bot ?? '').slice(0, 24) : null;
        if (shot && byTeam !== null) room.sim.creditKill(shot.bot, PVP_KILL_XP); // the bot levels up from its kill (D-11)
        broadcast(room, MSG.DOWN, { id: c.id, by: killer ? killer.id : null, byTeam, bot, w: killer ? c.lastPvpHit?.w : undefined, ...extra, ...bench }); // w: the killer's relayed weapon
        tellPool(room);
        // The hint's name stays in DOWN for the kill feed, but a stats row only for a bot the server knows (WR-04): its own, or
        // one the host listed lately — a victim's free text can't fill the stats table
        const botKey = bot && (shot || hostListsBot(room, bot)) ? `b:${bot}` : null;
        scoreDeath(room, `p${c.id}`, c.team, killer ? `p${killer.id}` : botKey, byTeam,
            { xp: killer ? PVP_KILL_XP : 0, weapon: killer ? c.lastPvpHit?.w ?? null : null, victimTier: null, victimHuman: true });
        log(paint('31', extra?.wall ? `✕ ${c.name}#${c.id} hit the wall` : extra?.solid ? `✕ ${c.name}#${c.id} hit the furniture` : extra?.flak ? `✕ ${c.name}#${c.id} shelled down with the flag`
            : `☠ ${killer ? `${killer.name}#${killer.id} ➜ ` : bot ? `${bot} (bot) ➜ ` : ''}${c.name}#${c.id} down`) + paint('2', ` · ${room.key}`));
    }

    /**
     * downPlayer's collision case (BOT-10): `c` collided with `partner` — { bot } (a server bot record) or { player } (a
     * client). Any last-hit record is used up and ignored, as are the client's hints; an enemy partner still in the room is
     * credited with the kill (a bot is paid PVP_KILL_XP, banked if it is down too); DOWN carries col.
     */
    function downInCollision(c, { bot = null, player = null }) {
        const room = c.room;
        room.sim?.combat.clearHit(c.id); // used up, not used: the collision decides
        const pBot = bot && room.sim?.bots.get(bot.id) === bot ? bot : null;
        const pPlayer = !pBot && player && room.players.get(player.id) === player ? player : null;
        const partner = pBot ?? pPlayer;
        const enemy = partner && partner.team !== c.team ? partner : null;
        const byTeam = enemy && (enemy.team === 0 || enemy.team === 1) ? enemy.team : null;
        c.alive = false; c.hp = 0; c.respawnAt = Date.now() + LIMITS.respawnMs;
        const bench = benchIfPoolEmpty(c); // co-op: a life of the pool, or no respawn until the breather
        room.sim?.updateHuman(c.id, { alive: false });
        dropFlag(room, `p${c.id}`, enemy && pPlayer ? `p${pPlayer.id}` : null);
        if (enemy && pBot) room.sim.creditKill(pBot.id, PVP_KILL_XP, { bank: true }); // the bot is paid its kill (D-11), at its respawn if it is down
        broadcast(room, MSG.DOWN, { id: c.id, by: enemy && pPlayer ? pPlayer.id : null, byTeam, bot: enemy && pBot ? pBot.name : null, col: true, ...bench });
        tellPool(room);
        scoreDeath(room, `p${c.id}`, c.team, enemy ? (pBot ? `b:${pBot.name}` : `p${pPlayer.id}`) : null, byTeam,
            { xp: enemy ? PVP_KILL_XP : 0, weapon: 'ram', victimTier: null, victimHuman: true });
        const other = pBot ? `${pBot.name} (bot)` : pPlayer ? `${pPlayer.name}#${pPlayer.id}` : 'something';
        log(paint('31', `☠ ${c.name}#${c.id} collided with ${other}`) + paint('2', ` · ${room.key}`));
    }

    /**
     * HIT { target, ram: true } (BOT-10): `c` says it flew into player `t`. The server checks the claim — a teams mode,
     * an enemy, both alive, neither in its spawn grace, their accepted positions within RAM_RANGE — and downs both, the
     * rammed plane first, each credited with the other's kill. Anything else is dropped silently: the rammer's own DOWN
     * that follows scores its crash (the other team's point). The rammer goes down too, so one ram per life (T-adz-02).
     */
    function ramPlayer(c, t) {
        const room = c.room, now = performance.now();
        if (!modeOf(room).teams || !t || t === c || !c.alive || !t.alive || t.team === c.team) return;
        if (!(now >= (c.graceUntil ?? -Infinity)) || !(now >= (t.graceUntil ?? -Infinity))) return;
        if (!(Math.hypot(c.p[0] - t.p[0], c.p[1] - t.p[1], c.p[2] - t.p[2]) <= RAM_RANGE)) return;
        downPlayer(t, {}, { player: c });
        downPlayer(c, {}, { player: t });
    }

    function handle(c, m) {
        const room = c.room;
        if (!room) { if (m.t === MSG.HELLO) join(c, m); return; }
        const mode = modeOf(room); // a rotation room: the row of the step in force
        switch (m.t) {
            case MSG.PING: send(c, MSG.PONG, { c: m.c }); break;
            case MSG.WORLD_HASH: // my terrain's hash: checked against the room's, or (no manifest yet) the room asks for it
                if (room.world.authored) return; // an authored room has no manifest to judge or ask for
                if (typeof m.h !== 'string' || !HASH_RE.test(m.h)) return;
                if (c.worldHash) return; // one per connection (the client reports once): a flipped hash can't flood the log or vote twice (IN-02)
                c.worldHash = m.h;
                if (room.world.ready) { judgeWorld(room, c); reconsiderWorld(room); }
                else offerUpload(room, Date.now(), c);
                break;
            case MSG.STATE: acceptState(c, m); break;
            case MSG.DOWN: downPlayer(c, m); break;
            case MSG.FIRE: {
                // Shots to draw on the others' screens: known weapon, from near the shooter's accepted position
                if (!c.alive || !FIRE_WEAPONS.includes(m.w) || !isVec(m.p, 3) || Math.hypot(m.p[0] - c.p[0], m.p[1] - c.p[1], m.p[2] - c.p[2]) > 60) return;
                const shot = { from: c.id, w: m.w, p: round(m.p, 2) };
                for (const k of ['p2', 'd', 'v']) if (isVec(m[k], 3)) shot[k] = round(m[k], 3);
                if (Number.isInteger(m.tg) && room.players.has(m.tg)) shot.tg = m.tg;
                broadcast(room, MSG.FIRE, shot, c);
                if (m.w === 'flare' && room.sim) flare(c, performance.now());
                if (m.w === 'missile' && room.sim) room.sim.updateHuman(c.id, { missileAt: performance.now() }); // its BOT_HIT missile claims need one (WR-03)
                if (m.w === 'missile' && room.sim && typeof m.tb === 'string') { // locked on a server bot: it can see them coming (D-14)
                    for (const p of [m.p, m.p2].filter(v => isVec(v, 3) && Math.hypot(v[0] - c.p[0], v[1] - c.p[1], v[2] - c.p[2]) <= 60)) {
                        room.sim.playerMissile(c.id, p, isVec(m.d, 3) ? m.d : [0, 0, 1], m.tb.slice(0, 16), performance.now());
                    }
                }
                break;
            }
            case MSG.HIT: {
                if (!mode.pvp) return;
                if (m.ram === true) { ramPlayer(c, room.players.get(m.target)); break; } // a collision claim: no damage to cap (BOT-10)
                const target = room.players.get(m.target), cap = PVP_DAMAGE[m.w];
                if (!target || target === c || !target.alive || !c.alive || !cap) return;
                if (mode.teams && target.team === c.team) return; // no friendly fire
                send(target, MSG.HIT, { from: c.id, dmg: Math.min(cap, Math.max(0, +m.dmg || 0)), w: m.w });
                target.lastPvpHit = { by: c.id, at: performance.now(), w: m.w }; // DOWN weighs it against the server bots' last hit
                break;
            }
            case MSG.UNIT_HIT: {
                if (!mode.enemies || typeof m.n !== 'string' || !UNIT_ID.test(m.n) || !UNIT_WEAPONS.includes(m.w)) return;
                const dmg = Math.min(500, Math.max(0, +m.dmg || 0));
                if (!dmg) return;
                // A unit of the room's World Manifest: the server's table decides (BOT-08) — the shared rule, applied in
                // arrival order, and the hp after it goes to everyone, the shooter too, so every copy ends on the same value.
                // The server's own HP, so the server's own limits (WR-08): a living shooter within the weapon's reach of the
                // unit (as for bots), and per shooter no more damage a second than a peak-level player deals to bots
                const u = room.world.unit(m.n);
                if (u) {
                    if (!c.alive || Math.hypot(c.p[0] - u.position.x, c.p[1] - u.position.y, c.p[2] - u.position.z) > BOT_HIT_REACH[m.w] + u.r) return;
                    const now = Date.now(), budget = c.unitBudget ??= { start: -Infinity, used: 0 };
                    if (now - budget.start >= 1000 || now < budget.start) { budget.start = now; budget.used = 0; }
                    const d = Math.round(Math.min(dmg, BOT_HIT_BUDGET_PER_S - budget.used) * 100) / 100;
                    if (!(d > 0)) return;
                    const hp = room.world.damageUnit(m.n, d, m.w);
                    if (hp === null) break;
                    budget.used += d;
                    broadcast(room, MSG.UNIT_HIT, { from: c.id, n: m.n, dmg: d, w: m.w, hp });
                    if (hp === 0) payXp(room, `p${c.id}`, u.xp, 'objective'); // this blow destroyed it (a dead unit takes no more): the unit's XP (MATCH-03)
                    break;
                }
                // No manifest yet, or a unit it doesn't list: keep the damage totals (a late joiner
                // replays them; the manifest takes them over when it arrives) and pass the hit on
                const log = room.units[m.n] ??= {};
                if (!log[m.w] && Object.keys(room.units).length > 2000) return; // bounded
                log[m.w] = Math.min(1e6, (log[m.w] ?? 0) + dmg);
                broadcast(room, MSG.UNIT_HIT, { from: c.id, n: m.n, dmg, w: m.w }, c);
                break;
            }
            case MSG.EVENT: {
                const text = String(m.text ?? '').replace(/\p{Cc}/gu, '').trim().slice(0, EVENT_TEXT_MAX);
                if (text) broadcast(room, MSG.EVENT, { from: c.id, text, hl: !!m.hl }, c);
                break;
            }
            // Aces (bots) belong to the host's game: it shares them, is told of hits on them, and reports theirs
            case MSG.BOT: {
                // The host's bots: shared with everyone; their hits on players go to each target only (as BOT_FIRE)
                if (!mode.enemies || mode.serverBots || room.hostId !== c.id || !Array.isArray(m.bots) || m.bots.length > 12 || (m.m !== undefined && (!Array.isArray(m.m) || m.m.length > 12))) return;
                routeHits(room, c, mode, m.hits, ['gun', 'missile']);
                noteHostBots(room, m.bots); // the bots a later BOT_DOWN may score (CR-02)
                room.bots = m.bots.length; // for the room picker
                room.botPos = m.bots.map(b => ({ name: String(b?.name ?? 'bot').slice(0, 24), team: b?.team === 0 || b?.team === 1 ? b.team : null, x: +b?.p?.[0] || 0, z: +b?.p?.[2] || 0, ace: /^ACE/i.test(String(b?.name ?? '')) }));
                broadcast(room, MSG.BOT, { bots: m.bots, m: m.m, fx: Array.isArray(m.fx) ? m.fx.slice(0, 8) : undefined, from: c.id }, c);
                break;
            }
            // The host-run boss (the co-op boss wave; the pvp host): the host's boss goes to everyone — checked and held here
            // first (holdBoss) — and guests' hits and minion actions go to the host. In a co-op room a reported defeat is the
            // server's to accept (winRun). The quest plot is single-player's (D-18): the server relays and keeps none of it
            case MSG.BOSS: {
                if (!mode.enemies || room.hostId !== c.id) return;
                const was = room.boss; // as held before this message: what a defeat in it is judged by
                const s = m.s === null || m.s === undefined ? null : holdBoss(room, m);
                if (s === false) return; // not a boss report the server takes: the whole message is dropped (T-04-24)
                const run = lifecycle(room) === 'waves', flying = bossFlying(room), now = performance.now();
                // A defeat (co-op): only the boss wave's, and only when the hp held before this message was low lately — else it is not relayed
                let won = false;
                const ev = (Array.isArray(m.ev) ? m.ev.slice(0, 6) : []).filter(e => {
                    if (!run || (Array.isArray(e) ? e[0] : e) !== 'defeat') return true;
                    const ok = flying && !won && !!was && was.kind === room.run.bossKind && now - was.lowAt <= BOSS_RULES.defeatWindowMs;
                    if (ok) won = true;
                    else log(paint('33', `⚠ boss defeat refused${was ? ` (${was.kind} ${was.hp} / ${was.maxHp})` : ''}: ${c.name}#${c.id}`) + paint('2', ` · ${room.key}`));
                    return ok;
                });
                if (s === null && flying && !won) { // the boss wave's boss is not gone on the host's word: the others keep theirs, and the host is to bring it back
                    if (room.boss) send(c, MSG.HOST, { hostId: room.hostId, boss: bossHandover(room) });
                    return;
                }
                if (s === null) room.boss = null;
                routeHits(room, c, mode, m.hits, ['boss', 'bite']);
                for (const e of ev) {
                    const name = Array.isArray(e) ? e[0] : e, kind = String(s?.kind ?? was?.kind ?? room.bossPos?.name ?? 'boss').toUpperCase();
                    const line = { spawn: `@ BOSS ${kind} appears`, enrage: `@ ${kind} is enraged`, reborn: `@ ${kind} rises from its ashes`, defeat: `★ BOSS defeated`, escape: `@ ${kind} escaped` }[name];
                    if (line) log(paint(name === 'defeat' ? '1;32' : '1;35', line) + paint('2', ` · ${room.key}`));
                }
                room.bossPos = s && isVec(s.p, 3) ? { name: s.kind.slice(0, 16), x: s.p[0], z: s.p[2] } : s ? room.bossPos : null;
                broadcast(room, MSG.BOSS, { s, fx: Array.isArray(m.fx) ? m.fx.slice(0, 40) : [], m: Array.isArray(m.m) ? m.m.slice(0, 12) : [], ev }, c);
                if (won) winRun(room);
                break;
            }
            case MSG.BOSS_HIT: {
                const host = mode.enemies && room.players.get(room.hostId);
                if (!host || host === c || !c.alive || !UNIT_WEAPONS.includes(m.w)) break;
                // Per shooter no more a second than a peak-level player deals to bots (T-04-25), as for the unit table
                const now = Date.now(), budget = c.bossBudget ??= { start: -Infinity, used: 0 };
                if (now - budget.start >= 1000 || now < budget.start) { budget.start = now; budget.used = 0; }
                const d = Math.round(Math.min(300, Math.max(0, +m.dmg || 0), BOT_HIT_BUDGET_PER_S - budget.used) * 100) / 100;
                if (!(d > 0)) break;
                budget.used += d;
                send(host, MSG.BOSS_HIT, { from: c.id, dmg: d, w: m.w, p: Number.isInteger(m.p) && m.p >= 0 && m.p < 16 ? m.p : undefined });
                break;
            }
            case MSG.MINION_ACT: {
                const host = mode.enemies && room.players.get(room.hostId);
                if (host && host !== c) send(host, MSG.MINION_ACT, { from: c.id, hit: Number.isInteger(m.hit) ? m.hit : undefined, shake: m.shake === true || undefined });
                break;
            }
            case MSG.BOT_DOWN: // the host's aces (pvp/coop); where serverBots only the server sends BOT_DOWN
                if (!mode.enemies || mode.serverBots || room.hostId !== c.id) return;
                broadcast(room, MSG.BOT_DOWN, { ...m, t: undefined, from: c.id }, c);
                if (typeof m.name !== 'string') break;
                if (m.gone) { // a player took this bot's place: its record goes with it
                    if (delete room.stats[`b:${m.name.slice(0, 24)}`]) sendScore(room);
                    break;
                }
                {
                    const team = m.team === 0 || m.team === 1 ? m.team : null, byTeam = m.byTeam === 0 || m.byTeam === 1 ? m.byTeam : null;
                    // CR-02: only a bot the host listed (BOT) lately, once per listed life
                    const name = m.name.slice(0, 24), id = typeof m.bot === 'string' ? m.bot.slice(0, 16) : '', now = performance.now();
                    const listed = room.hostBots.get(id), known = !!listed && listed.name === name && now - listed.at <= HOST_BOT_SEEN_MS;
                    if (known) room.hostBots.delete(id);
                    if (!scoring(room)) break; // warmup and results: nothing scores
                    if (!known) break; // a bot the host never listed, or one already downed: nothing scores
                    // A player is credited only as the host itself or a guest whose own BOT_HIT on that bot the server relayed lately;
                    // a bot killer only when the host lists it; and a room credits one host-reported kill per HOST_BOT_KILL_MS
                    const by = room.players.get(m.by) ?? null;
                    const shooter = by && (by === c || now - (by.botHits?.get(id) ?? -Infinity) <= BOT_HIT_CREDIT_MS) ? by : null;
                    const byBot = !shooter && typeof m.byBot === 'string' && m.byBot ? m.byBot.slice(0, 24) : '';
                    let killer = shooter ? `p${shooter.id}` : byBot && [...room.hostBots.values()].some(e => e.name === byBot) ? `b:${byBot}` : null;
                    if (killer && killer.startsWith('p')) {
                        if (now - room.hostBotKillAt < HOST_BOT_KILL_MS) killer = null; else room.hostBotKillAt = now;
                    }
                    if (mode.teams && byTeam !== null && byTeam !== team) room.score[byTeam]++;
                    const victim = `b:${name}`, credited = tally(room, victim, team, killer, byTeam);
                    if (credited) payXp(room, killer, Math.min(HOST_ACE_XP_MAX, Math.max(0, +m.xp || 0)), 'kill'); // the host's word, capped
                    awardMedals(room, victim, credited ? killer : null, { weapon: null, victimTier: null }); // no server word on the weapon or tier
                    checkLimits(room, killer);
                    if (credited && shooter) log(paint('33', `☠ ${shooter.name}#${shooter.id} ➜ ${name} (bot)`) + paint('2', ` · ${room.key}`)); // players' kills only: bots trade kills all the time
                }
                break;
            case MSG.BOT_HIT: {
                if (mode.serverBots) { // checked by the sim (caps, budget, team, recent poses, reach)
                    const r = room.sim?.playerHit(c.id, m, performance.now());
                    // A ram downs the rammer too, on the server (WR-02): one ram per life. The bot's death was scored inside
                    // playerHit, so the rammed plane scores first; each is credited with the other's kill (BOT-10)
                    if (r?.ram) downPlayer(c, {}, { bot: room.sim.bots.get(r.bot) ?? null });
                    break;
                }
                const host = mode.enemies && room.players.get(room.hostId);
                if (host && host !== c && c.alive && typeof m.bot === 'string' && UNIT_WEAPONS.includes(m.w)) {
                    send(host, MSG.BOT_HIT, { from: c.id, bot: m.bot.slice(0, 16), dmg: Math.min(200, Math.max(0, +m.dmg || 0)), w: m.w, ram: !!m.ram });
                    noteBotHit(c, m.bot.slice(0, 16)); // the host may credit this guest with that bot's kill (CR-02)
                }
                break;
            }
            case MSG.READY: // co-op: this pilot is ready for the next wave — a living one, in a breather, once (T-04-20); everyone ready ends the breather
                if (lifecycle(room) === 'waves' && room.run && scoring(room) && c.alive && !c.spectating && room.run.onReady(`p${c.id}`, livingKeys(room))) tellPool(room);
                break;
            case MSG.VOTE: // co-op, under a lost run's results: restart or retry — one of the two words, one vote a human, the last one counts (T-04-28)
                if (!voting(room) || !VOTE_OPTIONS.includes(m.v) || room.votes.get(c.id) === m.v) break; // the same word again is no news: nothing is sent
                room.votes.set(c.id, m.v);
                tellVotes(room);
                break;
            case MSG.WORLD:
                if (mode.hostAuthority && room.hostId === c.id) broadcast(room, MSG.WORLD, { ...m, t: undefined, from: c.id }, c);
                break;
            case MSG.ACTION: {
                const host = mode.hostAuthority && room.players.get(room.hostId);
                if (host && host !== c) send(host, MSG.ACTION, { ...m, t: undefined, from: c.id });
                break;
            }
        }
    }

    // --- Match lifecycle (MODES[mode].match, MATCH) ---
    // warmup (nothing scores) → live → [sudden] → end (results) → warmup … on the room's own clock: advanced by the tick,
    // paused while the room has no humans. No timers: nothing to leak when a room closes or the server stops.
    /**
     * The mode row the room plays by right now — the single read for every rule, limit, start and engine. A plain room: its
     * own mode's row. A rotation room: the row of the step in force (room.cur), never the 'rotation' row itself, whose
     * `match` is 'teams' — a stale read of it in a co-op step would score kills. room.mode is only the room's identity: its
     * key, its list row's label and its World Manifest's expected mode.
     */
    const modeOf = room => MODES[room.cur ?? room.mode];
    /**
     * The arena the room plays in right now — the single read of the shared arena lookup: the mode row in force and the
     * room's cleaned rules (a ctf room's `map`; a rotation room's rules are its current step's, and carry one only while
     * that step is ctf). null: the mode has no arena.
     */
    const arenaOf = room => arenaFor(modeOf(room), room.rules);
    /**
     * The world the room's sim, flags and WELCOME stand on right now. An authored arena (the bedroom) gets its own, built
     * once per arena id and kept for the room's life, so a rotation room reuses it at every ctf step; any other step plays
     * on the room's World Manifest world.
     */
    function worldOf(room) {
        const a = arenaOf(room);
        if (!a?.authored) return room.world;
        let w = room.authored.get(a.id);
        if (!w) { w = createAuthoredWorld(a); room.authored.set(a.id, w); }
        return w;
    }
    /** The room's kind of match: 'teams' | 'ffa' | 'waves' (co-op: the wave run decides the end), or null (free flight: shared skies). */
    const lifecycle = room => modeOf(room).match ?? null;
    /** The room's limits — the single source: its rules (room.rules: the creator's, or the server's defaults within the caps). */
    const limits = room => ({ scoreLimit: room.rules.scoreLimit, timeLimitMs: room.rules.timeLimitMs });
    /**
     * The log's line for a room's rules: "30 kills · 8 min · 5 v 5 · 10 humans" (capture the flag: "3 captures · …"; co-op: "6 waves · lone wolf · difficulty 0 · …").
     * A rotation room's begins with its steps and where it is — "rotation tdm → ctf → coop · step 1 · …" — then the step's own rules.
     */
    function rulesText(room) {
        const r = room.rules, min = r.timeLimitMs / 60000;
        const rot = room.rot ? [`rotation ${room.rot.steps.map(s => s.mode).join(' → ')}`, `step ${room.rot.idx + 1}`] : [];
        if (r.waves !== undefined) return [...rot, `${r.waves} waves`, ...(r.loneWolf ? ['lone wolf'] : []), `difficulty ${r.difficulty}`, r.timeLimitMs > 0 ? `${+min.toFixed(2)} min` : 'no time limit', `${r.teamSize} a wing`, `${r.maxHumans} humans`].join(' · ');
        return [...rot, `${r.scoreLimit} ${modeOf(room).objective === 'ctf' ? 'captures' : 'kills'}`, r.timeLimitMs > 0 ? `${+min.toFixed(2)} min` : 'no time limit', ...(modeOf(room).teams ? [`${r.teamSize} v ${r.teamSize}`] : []), `${r.maxHumans} humans`, ...(r.map ? [`map ${r.map}`] : [])].join(' · ');
    }
    /** Does a death score now? Always without a lifecycle; with one only while the match is live or in sudden death. */
    const scoring = room => !lifecycle(room) || room.match?.phase === 'live' || room.match?.phase === 'sudden';
    /** How long a phase lasts (0: no limit — a live match without a time limit). The results of a rotation room's last step last cycleMs longer: the cycle winner's screen. */
    const phaseLength = (room, phase) => (phase === 'warmup' ? match.warmupMs : phase === 'live' ? limits(room).timeLimitMs
        : phase === 'sudden' ? match.suddenDeathMs : match.resultsMs + (room.match?.end?.cycleMs ?? 0));
    /** The MATCH message for the room's current phase (also WELCOME.match): id = the match's number, ep = the room's epoch; 'end' carries the result and the XP. */
    function matchMsg(room) {
        const m = room.match, len = phaseLength(room, m.phase), { scoreLimit, timeLimitMs } = limits(room);
        return { phase: m.phase, left: len > 0 ? Math.max(0, Math.round(len - m.ms)) : null, scoreLimit, timeLimitMs, id: room.matchNo, ep: room.epoch, ...(m.phase === 'end' ? m.end : {}),
            ...(room.nextRun && m.phase !== 'end' ? { retry: room.nextRun.startWave } : {}) }; // co-op: the run about to start begins at that wave (the vote)
    }
    /**
     * The SCORE message: the team scores and the kills / deaths table and, in a rotation room, the cycle table (D-36: `cycle` — every
     * human's row, small numbers — and `cycleN`, the cycle's number), so a page's Cycle tab is never older than its scoreboard.
     */
    function scoreMsg(room) { return { score: room.score, stats: room.stats, ...(room.rot ? { cycle: room.rot.cycle.rows, cycleN: room.rot.cycle.n } : {}) }; }
    function sendScore(room) { broadcast(room, MSG.SCORE, scoreMsg(room)); }
    /** Scores and kills/deaths back to zero, and everyone told. */
    function resetScore(room) {
        room.score = [0, 0]; room.stats = {};
        sendScore(room);
    }
    /**
     * The room's match enters `phase`. Warmup: a fresh start — scores reset, the server's bots start over (level 1, near
     * their team's start), every human is put back at its team's start and the flags go home; with no warmup it goes straight on to live.
     * Live: scores reset again (nothing scored in the warmup anyway) and the match gets its number. Warmup and live start
     * an empty XP ledger. Every phase: the sim learns whether kills count, and the room gets MATCH.
     */
    function enterPhase(room, phase) {
        room.match = { phase, ms: 0, lastAt: room.match?.lastAt ?? null, end: phase === 'end' ? room.match?.end ?? null : null };
        if (phase === 'warmup' || phase === 'live') { room.ledger = {}; room.medals.reset(); }
        if (phase === 'live') room.matchNo++;
        if (phase === 'warmup') {
            resetScore(room);
            clearRun(room); // co-op: the last run and whatever is left of its enemies
            room.boss = null; // no boss record outlives its match
            room.director?.restart(wantedNames(room), [...room.players.values()].map(c => c.name)); // a nemesis takes the enemy ace's slot now; stats were just reset
            for (const c of room.players.values()) { c.alive = true; c.spectating = false; c.late = false; send(c, MSG.SPAWN, placeAtSpawn(c)); } // everyone back at their team's start (co-op: nobody is benched in a fresh run)
            if (room.flags) { room.flags.reset(); sendFlags(room); } // a fresh match: both flags home
            room.objective?.reset(); // … and the bots' roles are dealt again from their slots; they take their places and circle through the warmup (D-14: the sim steps)
            room.objective?.setScore(room.score);
        } else if (phase === 'live') resetScore(room);
        room.sim?.setScoring?.(scoring(room));
        broadcast(room, MSG.MATCH, matchMsg(room));
        if (phase !== 'end') log(paint('2', `${phase === 'live' ? '▶ match live' : phase === 'sudden' ? '⚡ sudden death' : '… warmup'} · ${room.key}`));
        if (phase === 'live') { clearRun(room); startRun(room); } // co-op: this match's run (after MATCH live; with no sim yet, startSim starts it)
        if (phase === 'warmup' && match.warmupMs <= 0) enterPhase(room, 'live'); // no warmup (tests, instant rooms)
    }
    /**
     * Co-op: the room's run is over and gone — a fresh match starts without it. Every enemy still in the sim (team 1: the
     * director never fills it there) is taken out, and the room told as for any bot that leaves (BOT_DOWN gone, the roster).
     */
    function clearRun(room) {
        if (lifecycle(room) !== 'waves') return;
        room.run = null;
        if (!room.sim) return;
        for (const [id, bot] of [...room.sim.bots]) {
            if (bot.team === modeOf(room).humanTeam) continue;
            room.sim.removeBot(id);
            broadcast(room, MSG.BOT_DOWN, { bot: id, name: bot.name, team: bot.team, gone: true });
        }
        sendRoster(room);
    }
    /** The match is over: the result and every present pilot's XP are kept for the results screen (and late joiners), then results until the next warmup. */
    function endMatch(room, reason, winner) {
        // Co-op: the run is the result — won or not, its grade and numbers ride in the end (a room with no run yet: a lost one)
        const run = lifecycle(room) === 'waves' ? room.run?.result() ?? { kind: 'run', won: false } : null;
        room.votes.clear(); room.nextRun = null; // a fresh end: nobody has voted on it yet, and nothing is decided
        // A rotation room's cycle table: a team's win is its humans' (CYCLE_POINTS.win), a won run the whole wing's (run); a
        // draw and a lost run are nobody's. Then, after the last step, the table as the cycle ends (cycleEnd)
        if (room.rot) for (const c of room.players.values()) if (run ? run.won : (winner === 0 || winner === 1) && c.team === winner) addCycle(room, `p${c.id}`, null, run ? CYCLE_POINTS.run : CYCLE_POINTS.win);
        if (room.rot) sendScore(room); // … the win's points are in the cycle table before the end carries it
        room.match.end = { winner, reason, score: [...room.score], stats: { ...room.stats }, xp: matchXp(room, winner, run), medals: matchMedals(room), ...run, ...cycleEnd(room) };
        if (run && unbench(room, [...room.players.keys()].map(id => `p${id}`))) syncBots(room); // the run is over: nobody watches from the bench through the results
        if (run) { room.boss = null; room.bossPos = null; } // … and its boss, defeated or not, is nobody's to bring back
        enterPhase(room, 'end');
        const pilot = typeof winner === 'string' ? room.players.get(Number(winner.slice(1))) : null;
        const text = run ? (run.won ? `★ run won · grade ${run.grade} · ${run.points} points` : `✕ run lost${run.waves ? ` at wave ${run.lostWave ?? Math.min(run.waves, run.cleared + 1)} / ${run.waves}` : ''}`)
            : winner === null ? `= draw ${room.score.join(' : ')}`
            : typeof winner === 'string' ? `★ ${pilot ? `${pilot.name}#${pilot.id}` : winner} wins` : `★ ${winner ? 'Blue' : 'Red'} wins ${room.score.join(' : ')}`;
        log(paint('1;33', text) + paint('2', ` · ${reason} · ${room.key}`));
    }
    /**
     * The tick's share of the match: its clock runs only while the room has humans (paused when empty, carried on at a rejoin).
     * → the ms it added (0 while paused): the objective engines run on the same clock (stepObjective).
     * R8: an objective room's warmup waits for its sim — until the World Manifest is in there are no flags on real terrain
     * and no bots, so a late upload must not spend the warmup, let alone the match (startSim lets the clock run).
     */
    function advanceMatch(room, now) {
        const m = room.match;
        if (!m) return 0;
        if (!room.players.size) { m.lastAt = null; return 0; }
        if (m.phase === 'warmup' && modeOf(room).objective && !room.sim) {
            if (!m.held) { m.held = true; log(paint('2', `⏸ ${room.key} warmup held: no world yet`)); }
            m.lastAt = null;
            return 0;
        }
        const dt = m.lastAt === null ? 0 : Math.max(0, Math.min(1000, now - m.lastAt)); // one long stall can't skip a phase
        m.ms += dt;
        m.lastAt = now;
        const { timeLimitMs } = limits(room);
        if (m.phase === 'warmup' && m.ms >= match.warmupMs) enterPhase(room, 'live');
        else if (m.phase === 'live' && timeLimitMs > 0 && m.ms >= timeLimitMs) timeUp(room); // exactly at the limit
        else if (m.phase === 'sudden' && m.ms >= match.suddenDeathMs) endMatch(room, 'draw', null); // still tied: a draw (D-10)
        else if (m.phase === 'end' && m.ms >= phaseLength(room, 'end')) {
            if (room.rot) switchStep(room); // a rotation room: the next step's mode, then its warmup
            else { decideNextRun(room); enterPhase(room, 'warmup'); } // co-op: the vote is counted now, by the humans present
        }
        return dt;
    }
    /**
     * The end's XP, per human still in the room: its ledger line (kills, objectives, medals — paid as earned) plus the
     * bonus on that personal XP (D-03, D-16): teams — the winners WIN_BONUS, a draw DRAW_BONUS for everyone, the losers
     * nothing (they keep their own XP); PvP — the top pilot WIN_BONUS, on a draw the tied leaders (kills > 0) DRAW_BONUS;
     * a wave run (`run`: its result) — everyone WIN_BONUS when it was won, nothing when it was not (Pitfall 2: never read as a team match).
     */
    function matchXp(room, winner, run = null) {
        const ffa = lifecycle(room) === 'ffa', out = {};
        const humans = [...room.players.values()], kills = c => room.stats[`p${c.id}`]?.k ?? 0;
        const most = Math.max(0, ...humans.map(kills));
        for (const c of humans) {
            const key = `p${c.id}`, line = room.ledger[key] ?? {};
            const k = line.kills ?? 0, o = line.objectives ?? 0, md = line.medals ?? 0, personal = k + o + md;
            const factor = run ? (run.won ? WIN_BONUS : 0)
                : !ffa ? (winner === null ? DRAW_BONUS : winner === c.team ? WIN_BONUS : 0)
                : key === winner ? WIN_BONUS : winner === null && most > 0 && kills(c) === most ? DRAW_BONUS : 0;
            const win = Math.round(factor * personal);
            out[key] = { kills: k, objectives: o, medals: md, win, total: personal + win };
        }
        return out;
    }
    /** The end's medals, per human still in the room that earned any: { 'p<id>': [[medal id, n], …] } (catalog order). */
    function matchMedals(room) {
        const all = room.medals.awards(), out = {};
        for (const c of room.players.values()) if (all[`p${c.id}`]) out[`p${c.id}`] = all[`p${c.id}`];
        return out;
    }
    /** The leading team (0 | 1), or null on a tie. */
    const leader = room => (room.score[0] > room.score[1] ? 0 : room.score[1] > room.score[0] ? 1 : null);
    /** PvP's winner: the human pilot still in the room with the most kills ('p<id>'), or null on a tie or with no kills. */
    function topPilot(room) {
        let best = null, bestK = 0, tie = false;
        for (const c of room.players.values()) {
            const k = room.stats[`p${c.id}`]?.k ?? 0;
            if (k > bestK) { best = `p${c.id}`; bestK = k; tie = false; } else if (k > 0 && k === bestK) tie = true;
        }
        return tie ? null : best;
    }
    /** The live match's time is up: teams — the leader wins, a tie goes to sudden death (or a draw without one); PvP — the top pilot; a wave run is lost. */
    function timeUp(room) {
        if (lifecycle(room) === 'waves') { endMatch(room, 'time', null); return; }
        if (lifecycle(room) === 'ffa') { const top = topPilot(room); endMatch(room, top === null ? 'draw' : 'time', top); return; }
        const lead = leader(room);
        if (lead !== null) endMatch(room, 'time', lead);
        else if (match.suddenDeathMs > 0) enterPhase(room, 'sudden');
        else endMatch(room, 'draw', null);
    }
    /**
     * After a scored death: has the match been decided? Teams, live: a team's score at the limit (exactly the limit ends it);
     * sudden death: any score that breaks the tie. PvP, live: the killer's kills at the limit. A wave run has no score to
     * reach: its run ends it (stepObjective).
     */
    function checkLimits(room, killerKey) {
        const kind = lifecycle(room), phase = room.match?.phase, { scoreLimit } = limits(room);
        if (kind === 'teams' && phase === 'live' && Math.max(...room.score) >= scoreLimit) endMatch(room, 'score', room.score[1] > room.score[0] ? 1 : 0);
        else if (kind === 'teams' && phase === 'sudden' && leader(room) !== null) endMatch(room, 'sudden', leader(room));
        else if (kind === 'ffa' && phase === 'live' && typeof killerKey === 'string' && killerKey.startsWith('p') && (room.stats[killerKey]?.k ?? 0) >= scoreLimit) endMatch(room, 'score', killerKey);
    }

    // --- The rotation room (MODES.rotation, MATCH-05): a current mode above the MODES table, steps that switch at the results ---
    /**
     * The state the mode in force needs before any player is placed — made from modeOf(room) at a room's creation and again
     * at every step of a rotation room. Capture the flag: the room's own flags at the arena's sites (on the sea floor until
     * the World Manifest brings the terrain); every other mode: none. The bots' objective layer and the wave run are made
     * where they always were — in startSim and startRun, from these flags, the room's rules and the sim.
     */
    function setupMode(room) {
        const mode = modeOf(room);
        room.flags = mode.objective === 'ctf' ? createFlags({ arena: arenaOf(room), heightAt: (x, z, y) => worldOf(room).heightAt(x, z, y) }) : null;
    }
    /**
     * Teardown only (Pitfall 9, T-04-34): everything that belongs to the mode the room is leaving, in one place. It makes
     * nothing and calls nothing that reads the mode row — room.cur still names the old step while it runs. The flags, the
     * bots' objective layer, the wave run with whatever was voted or decided about it, the held boss; every human's
     * per-life and per-run state (nobody stays down, benched or late; no artillery total and no last hit carries over);
     * and the whole sim: each of its bots leaves the room for good (BOT_DOWN gone, its row in the kills / deaths table),
     * the director and the sim's random stream with it. Slots and teams are not touched here.
     */
    function resetForMode(room) {
        room.flags = null; room.objective = null;
        room.run = null; room.nextRun = null; room.votes = new Map();
        room.boss = null; room.bossPos = null;
        for (const c of room.players.values()) Object.assign(c, { alive: true, spectating: false, late: false, respawnAt: 0, flak: 0, lastPvpHit: null });
        if (!room.sim) return;
        for (const [id, bot] of room.sim.bots) {
            broadcast(room, MSG.BOT_DOWN, { bot: id, name: bot.name, team: bot.team, gone: true });
            delete room.stats[`b:${bot.name}`];
        }
        room.sim = null; room.director = null; room.simRng = null; room.rosterKey = '[]';
    }
    /**
     * Every human's team for the step now in force (D-35, D-37, T-04-36) — the one place a switch changes a team. A co-op
     * step (the row's humanTeam): everyone flies on the Wing. A team step: each pilot's own Red or Blue again (rot.home: set
     * when a pilot first gets a team in a team step, kept for as long as it is in the room — so two team steps in a row
     * change nobody's team, and a co-op step in between changes it back); a pilot without one — it joined during a co-op
     * step — goes to the team with fewer humans (Red on a tie, never a team already at the step's size while the other has
     * room), in join order, and keeps that team from then on.
     */
    function applyTeams(room) {
        const rot = room.rot, humanTeam = modeOf(room).humanTeam, humans = [...room.players.values()];
        if (humanTeam !== undefined) { for (const c of humans) c.team = humanTeam; return; }
        const count = [0, 0];
        for (const c of humans) if (rot.home.has(c.id)) { c.team = rot.home.get(c.id); count[c.team]++; }
        for (const c of humans) {
            if (rot.home.has(c.id)) continue;
            c.team = count[1] < count[0] ? 1 : 0;
            if (count[c.team] >= room.teamSize && count[1 - c.team] < room.teamSize) c.team = 1 - c.team;
            count[c.team]++;
            rot.home.set(c.id, c.team);
        }
    }
    /**
     * Human `key`'s row in a rotation room's cycle table (D-36), made at zero the first time it is asked for — at its join,
     * or at its first score in a new cycle. null in any other room, for a key that is no human's ('p<id>': a bot never has
     * a row) and for a pilot who is not in the room: a leaver keeps no row, and nothing brings one back.
     */
    function cycleRow(room, key) {
        if (!room.rot || typeof key !== 'string' || !HUMAN_KEY.test(key) || !room.players.has(Number(key.slice(1)))) return null;
        return room.rot.cycle.rows[key] ??= { k: 0, d: 0, caps: 0, rets: 0, waves: 0, pts: 0 };
    }
    /** The cycle table's share of a scoring event: human `key`'s `field` (k, d, caps, rets, waves; null: none) one up and its points by `points`. Nothing outside a rotation room. */
    function addCycle(room, key, field, points = 0) {
        const row = cycleRow(room, key);
        if (!row) return;
        if (field) row[field]++;
        row.pts += points;
    }
    /**
     * What the end of a rotation room's last step adds to its results (MATCH end): the cycle — its number, the table as it
     * stands (a copy: a pilot leaving under the results changes nothing that was announced), the winners (everyone tied on
     * the most points, in join order; nobody when nobody scored) and their XP bonus (none without a winner) — and how much
     * longer these results last (cycleMs, the winner's screen). The bonus is never paid here (payXp refuses outside a live
     * match, T-04-35): each client commits it once per cycle. Nothing for any other end; a one-step rotation ends a cycle
     * with every match. switchStep empties the table only after these results have run out.
     */
    function cycleEnd(room) {
        const rot = room.rot;
        if (!rot || rot.idx !== rot.steps.length - 1) return null;
        const winners = cycleWinners(rot.cycle.rows), ms = Math.max(0, Math.round(+match.cycleMs || 0));
        return { cycle: { n: rot.cycle.n, rows: structuredClone(rot.cycle.rows), winners, bonus: winners.length ? CYCLE_BONUS_XP : 0, ms }, cycleMs: ms };
    }
    /**
     * A rotation room's results are over: on to its next step (after the last one: the first again). Exactly this order —
     * each line reads only what the lines before it set:
     *   1. the step's index — past the last step it is the first again, and a new cycle begins with an empty table (the
     *      results that just ended showed the old one and its winners);
     *   2. resetForMode — the old step's state is gone (room.cur still names the old mode);
     *   3. room.cur, room.rules, room.teamSize — from here on modeOf(room) is the new step's row;
     *   4. applyTeams — every human's team for it;
     *   5. setupMode — its flags (capture the flag), or none;
     *   6. startSim — the sim and the director from that row (arena, level cap, chaser cap, the teams to fill), the bots'
     *      objective layer bound to the flags of line 5, and the teams of line 4 handed to the director: the new roster
     *      goes out here. The world is the same (one manifest for the whole session), so it builds at once; with no world
     *      (it was dropped, or never came) there is no sim, and the upload starts one for whatever step is in force then.
     *      Its closing startRun does nothing: the match is still in its results;
     *   7. MODE to the room — the new mode, rules, teams and arena;
     *   8. the warmup — score, stats, ledger and medals reset, the flags home, everyone placed at the new step's starts.
     * No slot is written anywhere in here.
     */
    function switchStep(room) {
        const rot = room.rot;
        rot.idx = (rot.idx + 1) % rot.steps.length;
        if (rot.idx === 0) rot.cycle = { n: rot.cycle.n + 1, rows: {} };
        resetForMode(room);
        const step = rot.steps[rot.idx];
        room.cur = step.mode; room.rules = step.rules; room.teamSize = room.rules.teamSize;
        applyTeams(room);
        setupMode(room);
        startSim(room);
        broadcast(room, MSG.MODE, { cur: room.cur, rules: room.rules, wire: rulesWire(room.rules), teams: [...room.players.values()].map(c => [c.id, c.team]),
            step: rot.idx + 1, steps: rot.steps.length, arena: arenaWire(arenaOf(room)) ?? null, teamNames: modeOf(room).teamNames });
        log(paint('1;34', `↻ step ${rot.idx + 1} / ${rot.steps.length}: ${modeOf(room).label}`) + paint('2', ` · ${rulesText(room)} · ${room.key}`));
        enterPhase(room, 'warmup');
    }

    // --- Capture the flag (MODES[mode].objective 'ctf', sim/flags.mjs) ---
    /** FLAG to the room: where both flags are, with the event that changed them (none: a reset). */
    function sendFlags(room, ev) { broadcast(room, MSG.FLAG, { ...room.flags.snapshot(), ev }); }
    /** A pilot's name for the log, from a flag key ('p<id>' a human, else a server bot's id). */
    function pilotName(room, key) {
        const c = typeof key === 'string' && key.startsWith('p') ? room.players.get(Number(key.slice(1))) : null;
        return c ? `${c.name}#${c.id}` : `${room.sim?.bots.get(key)?.name ?? key} (bot)`;
    }
    /**
     * The tick's share of the room's objective, on the match clock's own delta (advanceMatch) and only while the match
     * scores. Capture the flag: the flag engine sees every plane's accepted pose — humans by id, then the server's bots in
     * sim order (two planes in one cylinder: the first one takes the flag) — and each event goes to the room (pickup,
     * capture, drop, landed, catch, return); a capture scores, a pilot who returns its own flag by touching it — on the
     * ground or under its parachute — is paid CTF_XP.return. A return nobody flew (30 s on the ground; released beyond the
     * caution line, ev.reason 'outside') has no `by` and pays nobody; a catch and a landing pay nothing either. The
     * engine's 'flak' events (the stalemate's artillery) are not flag events: shell() delivers them, after the rest.
     * The bots' objective layer (sim/roles.mjs) hears every flag event and, each tick, whether both flags are carried — the
     * stalemate, from its first second: a bot carrier runs home and the others go for the enemy carrier (D-16).
     */
    function stepObjective(room, dtMs) {
        if (!scoring(room)) return;
        if (room.run) stepRun(room, dtMs);
        if (!room.flags) return;
        const planes = [...room.players.values()].sort((a, b) => a.id - b.id).map(c => ({ key: `p${c.id}`, team: c.team, p: c.p, alive: c.alive }));
        for (const bot of room.sim?.bots.values() ?? []) {
            const { x, y, z } = bot.ace.group.position;
            planes.push({ key: bot.id, team: bot.team, p: [x, y, z], alive: bot.alive });
        }
        const events = room.flags.step(dtMs, planes), flak = events.filter(ev => ev.type === 'flak');
        room.objective?.setStalemate(room.flags.snapshot().stalemate !== null);
        for (const ev of events) {
            if (ev.type === 'flak') continue;
            sendFlags(room, ev);
            room.objective?.onFlagEvent(ev);
            if (ev.type === 'capture') scoreCapture(room, ev.team, ev.by);
            else if (ev.type === 'return' && ev.by !== null) { payXp(room, ev.by, CTF_XP.return, 'objective'); addCycle(room, ev.by, 'rets', CYCLE_POINTS.return); } // both for humans only
        }
        if (flak.length) shell(room, flak);
        sendRadio(room);
    }
    /**
     * The tick's share of a co-op room's wave run, on the match clock's own delta: the run is told where the wing is and how
     * many humans fly (the next wave is sized from that), and what it answers goes out — a new wave, queued enemies coming in
     * and the breather as WAVE; a cleared wave pays every human present COOP_XP.wave × the wave's number. The last wave is
     * the boss's: nothing here ends it — the run is won when the host's report of its defeat is accepted (MSG.BOSS, winRun).
     * The run also hears who of the wing flies, who is on the way back and who waits on the bench: with nobody flying and
     * the pool empty the run is lost, which ends the match.
     * And it hears where the wing's planes are: in the breather the one that flies through a medkit takes it ('kit' — the
     * room is told who took which, a bot taker is repaired here). A ground wave's base is the unit table's: the run reads
     * it, and a unit fewer ('objective') or its help coming in ('reinforce') goes out as WAVE like any other change.
     */
    function stepRun(room, dtMs) {
        if (!room.players.size) return; // an empty room is paused: nothing moves, and nobody is there to lose the run
        const humans = [...room.players.values()], key = c => `p${c.id}`;
        const wing = modeOf(room).humanTeam ?? 0, allies = [...room.sim.bots.values()].filter(b => b.team === wing);
        // The wing's living planes, humans first in id order, then its bots in sim order: who flies through a medkit takes it
        const planes = [...humans].sort((a, b) => a.id - b.id).filter(c => c.alive).map(c => ({ key: key(c), team: 0, p: c.p }));
        for (const bot of allies) if (bot.alive) planes.push({ key: bot.id, team: 0, p: bot.ace.group.position.toArray() });
        const ctx = { centroid: wingCentre(room), humans: humans.length, keys: humans.map(key), humansAlive: humans.filter(c => c.alive).length,
            humansPending: humans.filter(c => !c.alive && c.respawnAt < Infinity).length, livingKeys: livingKeys(room), waiting: humans.filter(c => c.spectating).map(key),
            allies: allies.length, planes };
        for (const ev of room.run.step(dtMs, ctx)) {
            if (ev.type === 'cleared') {
                for (const c of room.players.values()) { payXp(room, `p${c.id}`, COOP_XP.wave * ev.w, 'objective'); addCycle(room, `p${c.id}`, 'waves', CYCLE_POINTS.wave); }
                if (room.rot) sendScore(room); // the cleared wave's points are in the cycle table: the pages' Cycle tabs are told
                log(paint('36', `≋ wave ${ev.w} cleared`) + paint('2', ` · ${room.key}`));
                continue;
            }
            // The breather (everyone benched) or a life spent on a waiting pilot: they fly again, and a pilot who joined during
            // the wave now takes the weakest allied bot's place (D-30)
            if (Array.isArray(ev.revive) && unbench(room, ev.revive)) syncBots(room);
            // A medkit taken (D-24): a bot is repaired here; a human's page repairs itself on this word, and no other (T-04-21)
            const taker = ev.type === 'kit' ? room.sim.bots.get(ev.by) ?? null : null;
            if (taker?.alive) taker.ace.hp = taker.ace.maxHp;
            broadcast(room, MSG.WAVE, { ...room.run.snapshot(), revive: ev.revive, kit: ev.type === 'kit' ? { id: ev.id, by: ev.by } : undefined, reinforce: ev.type === 'reinforce' ? ev.count : undefined });
            if (ev.type === 'wave') {
                room.boss = null; // a new wave: whatever boss was held before is not the boss wave's (the host's first report of that one starts its record)
                log(paint('36', ev.kind === 'boss' ? `≋ wave ${ev.w} / ${ev.of}: the boss ${String(ev.boss).toUpperCase()} (HP × ${ev.hpMul}) with ${ev.escort} escorts from the ${ev.from}`
                    : `≋ wave ${ev.w} / ${ev.of}: ${ev.alive + ev.queued} enemies from the ${ev.from}`) + paint('2', ` · ${room.key}`));
            } else if (ev.type === 'lost') endMatch(room, 'lost', null);
        }
        sendRoster(room); // enemies came in, or their records left
    }
    // --- The host-run boss (COOP-04, D-25): flown on the host's page, held and judged here ---
    /** Is the room's run in its boss wave, in a match that scores? Only then is there a boss to hand over, and a defeat to accept. */
    const bossFlying = room => lifecycle(room) === 'waves' && !!room.run && room.run.kind === 'boss' && room.run.state === 'wave' && scoring(room);
    /** The run's boss as the server holds it, for the page that is to bring it back at that hp (HOST, WELCOME; reborn: a phoenix that has risen already) — undefined outside the boss wave or with nothing held. */
    const bossHandover = room => (bossFlying(room) && room.boss ? { kind: room.boss.kind, hp: room.boss.hp, maxHp: room.boss.maxHp, reborn: room.boss.reborn || undefined } : undefined);
    /**
     * The host's BOSS report `m` (m.s is set) into the room's record (T-04-24) → the snapshot to relay, with the numbers held
     * here, or false: not a report the server takes (the whole message is then dropped).
     * It must name a kind (in a co-op room one of BOSS_KINDS; while the boss wave flies the run's own boss, so no other
     * boss can stand in for it) and carry finite hp and maxHp. The record keeps the maxHp of its first report
     * (1 … BOSS_RULES.hpMax) and the hp rounded, within 0 … maxHp and never above the hp held — but for a phoenix's one
     * rebirth, announced by its 'reborn' event. `lowAt` is when the hp was last at or under BOSS_RULES.defeatHpFrac of
     * maxHp: what a defeat is judged by. A report of another kind starts a fresh record (outside the boss wave).
     * Residual host trust (T-04-43): the first maxHp is the host's word. In a co-op room the snapshot goes on without `xp`:
     * no page pays a run's boss from it.
     */
    function holdBoss(room, m) {
        const s = m.s, run = lifecycle(room) === 'waves';
        if (!s || typeof s !== 'object' || Array.isArray(s) || typeof s.kind !== 'string' || !s.kind || s.kind.length > 16) return false;
        if (run && !BOSS_KINDS.includes(s.kind)) return false;
        if (bossFlying(room) && s.kind !== room.run.bossKind) return false;
        if (typeof s.hp !== 'number' || typeof s.maxHp !== 'number' || !Number.isFinite(s.hp) || !Number.isFinite(s.maxHp)) return false;
        const held = room.boss?.kind === s.kind ? room.boss : null, now = performance.now();
        const maxHp = held ? held.maxHp : Math.max(1, Math.min(BOSS_RULES.hpMax, Math.round(s.maxHp)));
        let hp = Math.max(0, Math.min(maxHp, Math.round(s.hp)));
        const reborn = s.kind === 'phoenix' && !!held && !held.reborn && Array.isArray(m.ev) && m.ev.slice(0, 6).some(e => (Array.isArray(e) ? e[0] : e) === 'reborn');
        if (held && !reborn) hp = Math.min(hp, held.hp);
        room.boss = { kind: s.kind, hp, maxHp, phase: String(s.phase ?? '').slice(0, 12), at: now, reborn: !!held?.reborn || reborn,
            lowAt: hp <= BOSS_RULES.defeatHpFrac * maxHp ? now : held?.lowAt ?? -Infinity };
        return { ...s, hp, maxHp, xp: run ? undefined : s.xp };
    }
    /**
     * The server has accepted the defeat of the run's boss: the run is won. Every human present is paid the server's own
     * COOP_XP.boss (never a number of the host's) while the match still scores, the escorts still flying leave the sim —
     * the room is told as for any bot that leaves — and the won run goes out as WAVE before it ends the match.
     */
    function winRun(room) {
        const done = room.run.onBossDefeated();
        if (!done) return;
        for (const p of room.players.values()) { payXp(room, `p${p.id}`, COOP_XP.boss, 'objective'); addCycle(room, `p${p.id}`, null, CYCLE_POINTS.boss); }
        if (room.rot) sendScore(room); // the boss' points are in the cycle table
        for (const b of done.removed) broadcast(room, MSG.BOT_DOWN, { bot: b.id, name: b.name, team: 1 - (modeOf(room).humanTeam ?? 0), gone: true });
        sendRoster(room);
        broadcast(room, MSG.WAVE, room.run.snapshot());
        endMatch(room, 'won', null);
    }
    /** Co-op: the humans who fly or are on their way back — everyone but the benched ('p<id>' keys). A breather ends early when all of them are ready. */
    const livingKeys = room => [...room.players.values()].filter(c => !c.spectating).map(c => `p${c.id}`);
    /**
     * RADIO (D-17): the lines the bots' objective layer queued since the last tick — a bot took the flag, lost it, covers a
     * human carrier, returned its own. Only an id of the shared whitelist ever leaves, with the speaker's roster name and
     * team and nothing else: the words are each client's own table (T-04-13).
     */
    function sendRadio(room) {
        for (const line of room.objective?.drainRadio() ?? []) {
            if (RADIO_IDS.includes(line?.id) && (line.team === 0 || line.team === 1)) broadcast(room, MSG.RADIO, { id: line.id, by: typeof line.by === 'string' ? line.by : undefined, team: line.team });
        }
    }
    /**
     * The stalemate's artillery (D-04): one burst on each carrier the flag engine named (`list`: its 'flak' events of this
     * step — at most two, T-04-11). The room is told first (FLAG flak: where to draw the bursts; the snapshot still has both
     * flags carried), then each carrier takes the damage: a human gets BOT_FIRE w 'flak' from 'ARTILLERY' and the server
     * adds it to that life's total (c.flak) — at the pilot's max HP it downs the pilot itself (DOWN flak: true), whatever
     * HP the client reports (T-04-09, Pitfall 7); a bot loses the HP in the sim and goes down at 0 like any bot (a crash:
     * nobody's kill). Either way the carrier's flag is released by the usual death path, which ends the stalemate. Nothing
     * here moves the score.
     */
    function shell(room, list) {
        const hits = [];
        for (const ev of list) {
            const c = typeof ev.key === 'string' && ev.key.startsWith('p') ? room.players.get(Number(ev.key.slice(1))) ?? null : null;
            const bot = c ? null : room.sim?.bots.get(ev.key) ?? null;
            if (c?.alive) hits.push({ ev, c, bot: null, p: c.p });
            else if (bot?.alive) hits.push({ ev, c: null, bot, p: bot.ace.group.position.toArray() });
        }
        if (!hits.length) return;
        broadcast(room, MSG.FLAG, { ...room.flags.snapshot(), flak: hits.map(h => ({ key: h.ev.key, p: round(h.p, 2), n: h.ev.n })) });
        for (const { ev, c, bot } of hits) {
            if (c) {
                if (!c.alive) continue;
                send(c, MSG.BOT_FIRE, { dmg: ev.dmg, w: 'flak', bot: 'ARTILLERY', team: null });
                c.flak = (c.flak ?? 0) + ev.dmg;
                if (c.flak >= (c.mh ?? 100)) downPlayer(c, {}, null, { flak: true }); // it drops the flag: the stalemate is over
            } else if (bot.alive) {
                bot.ace.hp -= ev.dmg;
                if (bot.ace.hp <= 0) room.sim.downBot(bot.id, null, { crash: true }); // simEvent: BOT_DOWN, and its flag is released
            }
        }
    }
    /**
     * A capture: one point for `team`, CTF_XP.capture for a human carrier, then the generic limits — the capture limit ends
     * the match, and in sudden death the first capture does. Like every score, only while the match is live.
     */
    function scoreCapture(room, team, carrierKey) {
        if (!scoring(room)) return;
        room.score[team]++;
        room.objective?.setScore(room.score); // D-15: two captures apart, one bot of each team changes sides of the field
        payXp(room, carrierKey, CTF_XP.capture, 'objective'); // before the limits, so the deciding capture is on the ledger
        addCycle(room, carrierKey, 'caps', CYCLE_POINTS.capture); // … and in a rotation room's cycle table (a human carrier's)
        sendScore(room);
        log(paint('1;36', `⚑ ${pilotName(room, carrierKey)} captures for ${team ? 'Blue' : 'Red'} ${room.score.join(' : ')}`) + paint('2', ` · ${room.key}`));
        checkLimits(room, carrierKey);
    }
    /**
     * Plane `key` is gone (down, left, trimmed): the flag it carried, if any, is released where it was — the one drop
     * helper every death, leave and trim path calls; the engine decides between the parachute (ev 'drop', the falling flag
     * in the snapshot) and home at once (ev 'return' with reason 'outside': beyond the caution line). Either way a human who
     * shot the carrier down (`killerKey`, an enemy the server credited) is paid CTF_XP.carrierKill.
     */
    function dropFlag(room, key, killerKey = null) {
        const ev = room.flags?.drop(key);
        if (!ev) return;
        sendFlags(room, ev);
        room.objective?.onFlagEvent(ev);
        payXp(room, killerKey, CTF_XP.carrierKill, 'objective');
    }

    /**
     * A death in a running match (BOT-10): in a teams mode the killer's team scores (byTeam), and a death with no enemy
     * credit — a crash, a teammate collision, a DOWN with no server record — gives the victim's other team the point.
     * Not where the mode's score is something else (MODES[mode].killScore false — capture the flag: only a capture scores).
     * Then the kills and deaths (tally), a human killer's XP (payXp, before the limits so the deciding kill is on the
     * ledger) and the match's limits (checkLimits). Outside a live match (warmup, results) nothing scores.
     * `info`: { xp (what the kill pays), weapon, victimTier, victimHuman } — what the medals (03-07) will read.
     */
    function scoreDeath(room, victimKey, victimTeam, killerKey, byTeam, info = {}) {
        if (!scoring(room)) return;
        if (modeOf(room).killScore !== false && modeOf(room).teams && (victimTeam === 0 || victimTeam === 1)) room.score[byTeam === 0 || byTeam === 1 ? byTeam : 1 - victimTeam]++;
        const credited = tally(room, victimKey, victimTeam, killerKey, byTeam);
        if (credited) payXp(room, killerKey, info.xp, 'kill');
        awardMedals(room, victimKey, credited ? killerKey : null, info);
        checkLimits(room, killerKey);
    }

    /**
     * Combat medals (MATCH-04, D-12) from a death the server has just scored in a live match: the victim's streak ends,
     * and a credited human killer gets whatever medals the kill earns, each paid its catalog XP at once (payXp 'medal').
     * `info`: { weapon, victimTier } as scoreDeath has them. Rooms without a match lifecycle have no medals.
     */
    function awardMedals(room, victimKey, killerKey, info = {}) {
        if (!lifecycle(room) || !scoring(room)) return;
        room.medals.onDeath(victimKey);
        if (typeof killerKey !== 'string' || !killerKey.startsWith('p')) return;
        const ids = room.medals.onKill({ killer: killerKey, victim: victimKey, victimTier: info.victimTier ?? null,
            victimHuman: victimKey.startsWith('p'), weapon: info.weapon ?? null, at: Date.now() });
        for (const id of ids) payXp(room, killerKey, MEDAL_XP[id], 'medal', id);
    }

    /**
     * Personal match XP (MATCH-03, D-17): onto the ledger line of human `key` ('p<id>', still in the room) and straight to
     * that pilot (MSG.XP), which adds it to its career at once. Only in a match room while it is live or in sudden death.
     * src: 'kill' | 'objective' | 'medal' (medal: its id).
     */
    function payXp(room, key, xp, src, medal) {
        const bucket = { kill: 'kills', objective: 'objectives', medal: 'medals' }[src], amount = Math.round(+xp || 0);
        if (!lifecycle(room) || !scoring(room) || !bucket || !(amount > 0) || typeof key !== 'string' || !key.startsWith('p')) return;
        const c = room.players.get(Number(key.slice(1)));
        if (!c) return;
        const line = room.ledger[key] ??= { kills: 0, objectives: 0, medals: 0 };
        line[bucket] += amount;
        send(c, MSG.XP, { xp: amount, src, medal });
    }

    /**
     * A pilot went down: one death for `victim`, one kill for `killer` (keys: 'p<id>' players, 'b:<name>' bots; a
     * teamkill or a crash gives no kill). Everyone gets the team score and every pilot's kills and deaths.
     * → whether `killer` was credited with the kill.
     */
    function tally(room, victim, victimTeam, killer, killerTeam) {
        const rec = (key, team) => (room.stats[key] ??= { k: 0, d: 0, team: team ?? null });
        // Every human gets a row; bot rows are capped at BOT_STATS_MAX (WR-04: bots can never lock players out of the table)
        // … and a wave run's enemies get none at all (Pitfall 5, T-04-17: 12 a wave over 8 waves would fill the table; the rows are the wing's)
        const fits = key => key.startsWith('p') || (!room.run?.isEnemy(key.slice(2)) && (!!room.stats[key] || Object.keys(room.stats).filter(k => k.startsWith('b:')).length < BOT_STATS_MAX));
        if (fits(victim)) rec(victim, victimTeam).d++;
        const credited = !!killer && killer !== victim && !(modeOf(room).teams && killerTeam === victimTeam);
        if (credited && fits(killer)) rec(killer, killerTeam).k++;
        addCycle(room, victim, 'd'); // a rotation room's cycle table (humans only): a death is counted, a credited kill is a point
        if (credited) addCycle(room, killer, 'k', CYCLE_POINTS.kill);
        sendScore(room);
        return credited;
    }

    /**
     * The host's BOT list (pvp/coop): each bot id with its name and when it was listed, so a later BOT_DOWN can be checked
     * against it (CR-02). Entries older than HOST_BOT_SEEN_MS go; the table never holds more than HOST_BOTS_MAX ids.
     */
    function noteHostBots(room, list) {
        const now = performance.now();
        for (const [id, e] of room.hostBots) if (now - e.at > HOST_BOT_SEEN_MS) room.hostBots.delete(id);
        for (const b of list) {
            if (typeof b?.id !== 'string' || !b.id) continue;
            const id = b.id.slice(0, 16);
            if (!room.hostBots.has(id) && room.hostBots.size >= HOST_BOTS_MAX) continue;
            room.hostBots.set(id, { name: String(b.name ?? 'bot').slice(0, 24), at: now });
        }
    }
    /** Does the room's host list a bot named `name` (BOT, within HOST_BOT_SEEN_MS)? */
    function hostListsBot(room, name) {
        const now = performance.now();
        for (const e of room.hostBots.values()) if (e.name === name && now - e.at <= HOST_BOT_SEEN_MS) return true;
        return false;
    }
    /** Guest `c` hit host bot `bot` (its BOT_HIT was relayed): remembered for BOT_DOWN's kill credit, the latest BOT_HITS_KEPT bots. */
    function noteBotHit(c, bot) {
        const hits = c.botHits ??= new Map();
        hits.delete(bot);
        hits.set(bot, performance.now());
        if (hits.size > BOT_HITS_KEPT) hits.delete(hits.keys().next().value);
    }

    /** Bots' and bosses' hits on players: each goes to its target only (BOT_FIRE), capped; never at the shooter's team. */
    function routeHits(room, c, mode, hits, weapons) {
        for (const h of Array.isArray(hits) ? hits.slice(0, 20) : []) {
            const target = room.players.get(h?.target);
            if (target && target !== c && target.alive && weapons.includes(h.w) && !(mode.teams && h.team != null && h.team === target.team)) {
                send(target, MSG.BOT_FIRE, { dmg: Math.min(60, Math.max(0, +h.dmg || 0)), w: h.w, bot: String(h.bot ?? 'ACE').slice(0, 24), team: h.team === 0 || h.team === 1 ? h.team : null });
            }
        }
    }

    // --- World Manifest (world.mjs) ---
    /** Tell `c` whether its terrain matches the room's (WORLD_OK / WORLD_BAD); a mismatch is logged and counted once per hash. */
    function judgeWorld(room, c) {
        if (room.world.checkHash(c.worldHash) === 'ok') send(c, MSG.WORLD_OK, { h: c.worldHash });
        else {
            if (c.worldJudged !== c.worldHash) {
                room.world.mismatches++; worldMismatches++;
                log(paint('33', `⚠ terrain mismatch: ${c.name}#${c.id} ${c.worldHash} ≠ room ${room.world.hash}`) + paint('2', ` · ${room.key}`));
            }
            send(c, MSG.WORLD_BAD, { h: c.worldHash, room: room.world.hash });
        }
        c.worldJudged = c.worldHash;
    }
    /**
     * No manifest and no live token held by a player in the room: ask a client that reported a hash (`first` if given, else
     * preferably not the last one asked) — after a reset, one with the hash the room wants (world.wanted) if any is left.
     */
    function offerUpload(room, now, first = null) {
        const w = room.world;
        if (w.ready || w.uploading) return;
        const holder = w.tokenHolder(now);
        if (holder !== null && room.players.has(holder)) return;
        const all = [...room.players.values()].filter(p => p.worldHash), wanted = all.filter(p => p.worldHash === w.wanted);
        const reported = wanted.length ? wanted : all;
        if (first && !reported.includes(first)) first = null;
        const pick = (first?.worldHash && first.id !== w.lastHolder ? first : null) ?? reported.find(p => p.id !== w.lastHolder) ?? reported[0];
        if (pick) send(pick, MSG.WORLD_NEED, { token: w.requestUpload(pick.id, now) });
    }
    /**
     * WR-06: the room's World Manifest is one client's. When a strict majority of the room's players report another hash, or
     * its uploader has left and nobody left has its hash, it is dropped and a client with the most reported hash is asked for
     * a new one. Meanwhile the bots pause (no world) and unit hits are logged as before a manifest; the new upload replaces the
     * terrain, units (full HP again) and pickups, and everyone is told WORLD_OK / WORLD_BAD again.
     */
    function reconsiderWorld(room) {
        const w = room.world;
        if (!w.ready || w.authored) return; // an authored world is never reset (its hash is none, its uploader nobody)
        const counts = new Map();
        for (const p of room.players.values()) if (p.worldHash) counts.set(p.worldHash, (counts.get(p.worldHash) ?? 0) + 1);
        if (!counts.size) return;
        const [top, n] = [...counts].reduce((a, b) => (b[1] > a[1] ? b : a));
        const orphaned = !room.players.has(w.uploader) && !counts.has(w.hash);
        if (top === w.hash || !(n * 2 > room.players.size || orphaned)) return;
        log(paint('33', `⚠ world ${w.hash} dropped: ${n} of ${room.players.size} players have ${top}${orphaned ? ', its uploader left' : ''}`) + paint('2', ` · ${room.key}`));
        w.reset(top);
        offerUpload(room, Date.now());
    }

    /**
     * POST /world?room=<mode:room>&token=<t>: the World Manifest from the client holding the room's token. The body is
     * streamed and counted (413 past WORLD.maxBytes), cut off after WORLD.uploadTimeoutMs (408), one at a time per room;
     * 403 without a live token, 400 for bad JSON, an invalid manifest or a hash other than the uploader's WORLD_HASH.
     * Any failure uses the token up; the next tick asks again. Answered as JSON with Access-Control-Allow-Origin: *
     * (a text/plain POST is a CORS simple request: no preflight).
     * IN-03: without a live token the 403 goes out at once and the connection is closed, the body never read; at most
     * MAX_CONCURRENT_UPLOADS bodies are read at once (all rooms), one more gets 503 + Retry-After: 2 and its token back.
     */
    function uploadWorld(req, res, url) {
        const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' };
        if (req.method !== 'POST') { res.writeHead(405, { ...headers, Allow: 'POST' }).end('{}'); req.resume(); return; }
        const room = rooms.get(String(url.searchParams.get('room') ?? '')), token = url.searchParams.get('token') ?? '';
        const holderId = room && !room.world.uploading ? room.world.checkToken(token, Date.now()) : null;
        const uploader = holderId !== null ? room.players.get(holderId) : undefined; // the token's client must still be in the room
        const refuseNow = (code, extra, body) => {
            res.writeHead(code, { ...headers, ...extra, Connection: 'close' }).end(JSON.stringify(body), () => req.destroy());
            req.on('error', () => {});
        };
        if (!uploader) { // no live token: answer now, never read the body
            logRefusal(`world ${clientIp(req, trustProxy)}`, paint('33', `⚠ world upload 403: ${room ? 'bad, used or expired token' : 'unknown room'}`) + paint('2', ` · ${room?.key ?? 'no such room'}`));
            refuseNow(403, {}, { error: 'no upload token' });
            return;
        }
        if (uploadsInFlight >= MAX_CONCURRENT_UPLOADS) { // busy: the token is given back like a failed upload, so the tick offers it again
            room.world.dropToken();
            log(paint('33', `⚠ world upload 503: ${uploadsInFlight} uploads in flight`) + paint('2', ` · ${room.key} from ${uploader.name}#${uploader.id}`));
            refuseNow(503, { 'Retry-After': '2' }, { error: 'busy, try again' });
            return;
        }
        room.world.uploading = true;
        uploadsInFlight++;
        const chunks = [];
        let bytes = 0, done = false, counted = true;
        const uncount = () => { if (counted) { counted = false; uploadsInFlight--; } }; // exactly once: finish() or 'close'
        const release = ok => { room.world.uploading = false; if (!ok) room.world.dropToken(); };
        const finish = (code, body, why, cut = false) => {
            if (done) return;
            done = true; clearTimeout(timer); uncount(); release(code === 200);
            if (why) log(paint('33', `⚠ world upload ${code}: ${why}`) + paint('2', ` · ${room.key} from ${uploader.name}#${uploader.id}`));
            res.writeHead(code, cut ? { ...headers, Connection: 'close' } : headers).end(JSON.stringify(body), () => { if (cut) req.destroy(); });
        };
        const timer = setTimeout(() => finish(408, { error: 'upload too slow' }, 'too slow', true), WORLD.uploadTimeoutMs);
        req.on('data', chunk => {
            if (done) return;
            bytes += chunk.length;
            if (bytes > WORLD.maxBytes * 4) finish(413, { error: 'too big' }, `over ${WORLD.maxBytes} bytes`, true); // stop reading a flood
            else if (bytes <= WORLD.maxBytes) chunks.push(chunk);
        });
        req.on('end', () => {
            if (done) return;
            try { // its own event callback: a throw here would be uncaught and end the process (CR-02)
                if (bytes > WORLD.maxBytes) return finish(413, { error: 'too big' }, `over ${WORLD.maxBytes} bytes`);
                const r = room.world.acceptUpload(token, Buffer.concat(chunks).toString('utf8'), uploader.worldHash, Date.now());
                if (r.code !== 200) return finish(r.code, { error: r.why }, r.why);
                finish(200, { h: r.h });
                for (const n of room.world.applyDamageLog(room.units)) delete room.units[n]; // the table owns these units' HP now
                for (const c of room.players.values()) if (c.worldHash) judgeWorld(room, c);
                startSim(room); // serverBots: the bots can fly now that the server knows the terrain
            } catch (e) { finish(500, { error: 'server error' }, e.message); }
        });
        req.on('error', () => {});
        req.on('close', () => { uncount(); if (!done) { done = true; clearTimeout(timer); release(false); } }); // the uploader went away mid-upload
    }

    /** One server tick: respawns due, then one snapshot of every room (each room's share timed in bench mode). */
    function tick() {
        const now = Date.now();
        for (const room of rooms.values()) {
            const r0 = bench && performance.now();
            tickRoom(room, now);
            bench?.recordRoom(room.key, performance.now() - r0);
        }
    }
    /** One room's share of the tick: close it if it has been empty too long, respawns due, its bots' steps, then its SNAP. */
    function tickRoom(room, now) {
        if (room.emptySince !== null && now - room.emptySince >= emptyRoomTtlMs) { rooms.delete(room.key); log(`✕ ${room.key} closed (empty)`); return; }
        room.tick++;
        if (!room.world.ready) offerUpload(room, now); // the uploader left, its token expired or its upload failed: ask again
        for (const c of room.players.values()) if (!c.alive && now >= c.respawnAt) send(c, MSG.SPAWN, placeAtSpawn(c, true));
        const matchDt = advanceMatch(room, now); // the match clock (paused while the room is empty)
        stepObjective(room, matchDt); // capture the flag: pickups, captures and the ground timer, on that clock
        if (room.sim) { // the server's bots: respawns due, then the 60 Hz steps owed (none while no human is in the room)
            if (room.players.size) room.director.tick(performance.now());
            room.sim.advance(performance.now());
            sendRoster(room);
        }
        if (!room.players.size) return;
        const players = [...room.players.values()].map(c => ({ id: c.id, p: c.p, q: c.q, s: c.s, hp: c.hp, mh: c.mh ?? 100, f: c.alive ? c.f : 0, alive: c.alive }));
        const snap = { tick: room.tick, time: now, players };
        if (room.sim) {
            snap.bots = room.sim.snapshot();
            const toSnapTime = now - performance.now(); // shots are stamped on the sim's clock; SNAP time is Date.now()
            snap.sh = room.sim.takeShots().map(s => { s[1] = Math.round(s[1] + toSnapTime); return s; });
            snap.m = room.sim.combat.missiles();
            const fx = room.sim.takeFx(); // bombs and napalm the bots dropped (≤ FX_PER_SNAP per tick, as BOT.fx; the rest next tick)
            if (fx.length) snap.fx = fx;
        }
        const msg = encode(MSG.SNAP, snap);
        for (const c of room.players.values()) if (c.ws.readyState === c.ws.OPEN) sendRaw(c, msg);
    }
    const timedTick = () => { const t0 = performance.now(); tick(); const ms = performance.now() - t0; tickLoad.sum += ms; tickLoad.n++; tickLoad.max = Math.max(tickLoad.max, ms); bench?.recordTick(ms, t0); };

    /** "1.2.3.4 (Kraków, Lesser Poland, Poland · Orange)" — as much as is known yet. */
    const where = c => (c.place ? `${c.ip} (${c.place})` : c.ip);

    wss.on('connection', (ws, req) => {
        const c = { id: nextId++, ws, room: null, name: 'Pilot', alive: true, heartbeat: true, connectedAt: Date.now(), budget: LIMITS.maxMsgPerSec, budgetAt: Date.now() };
        c.ip = clientIp(req, trustProxy);
        if (geo) c.locating = locate(c.ip).then(place => { c.place = place; }); // usually done before HELLO arrives
        clients.add(c);
        ws.on('pong', () => { c.heartbeat = true; });
        ws.on('message', raw => {
            traffic.inBytes += raw.length ?? raw.byteLength ?? 0; traffic.inMsgs++;
            const now = Date.now();
            if (now - c.budgetAt >= 1000) { c.budget = LIMITS.maxMsgPerSec; c.budgetAt = now; }
            if (--c.budget < 0) return; // flood: drop silently
            const m = decode(raw);
            // A throw here would be uncaught and end the process (every room): a bad message is dropped instead (CR-02)
            if (m) try { handle(c, m); } catch (e) { log(`bad message from ${c.name}#${c.id} (${String(m.t).slice(0, 16)}): ${e.message}`); }
        });
        ws.on('close', () => { clients.delete(c); leave(c); });
        ws.on('error', () => {});
    });
    const tickTimer = setInterval(timedTick, 1000 / LIMITS.tickHz);
    const heartbeat = setInterval(() => {
        for (const c of clients) {
            // Missed a ping, or no HELLO within helloGraceMs (a slow device may still be building its world)
            if (!c.heartbeat || (!c.room && Date.now() - c.connectedAt > LIMITS.helloGraceMs)) { c.ws.terminate(); continue; }
            c.heartbeat = false;
            c.ws.ping();
        }
    }, LIMITS.heartbeatMs);

    return new Promise((done, fail) => {
        http.once('error', fail);
        http.listen(port, host, () => done({
            port: http.address().port,
            stats, roomList,
            /** For tests: the live room object (`mode:room`), or null. */
            debugRoom: key => rooms.get(key) ?? null,
            /** For tests: open connections, handshakes in flight, and the per-IP counts the caps use. */
            connections: () => ({ clients: clients.size, pending, perIp: Object.fromEntries(perIp) }),
            /** For the terminal dashboard: traffic counters (cumulative), the tick load since the last call (then reset), rooms. */
            load: () => {
                const t = { avg: tickLoad.n ? tickLoad.sum / tickLoad.n : 0, max: tickLoad.max, n: tickLoad.n, budget: 1000 / LIMITS.tickHz };
                tickLoad.sum = 0; tickLoad.max = 0; tickLoad.n = 0;
                return { traffic: { ...traffic }, tick: t, rooms: [...rooms.values()].map(r => ({ key: r.key, players: r.players.size, bots: r.botPos.length || botCount(r), max: r.rules.maxHumans, boss: r.bossPos?.name ?? null })) };
            },
            close: () => new Promise(r => { bench?.stop(); clearInterval(tickTimer); clearInterval(heartbeat); for (const ws of wss.clients) ws.terminate(); wss.close(); http.close(() => r()); }),
        }));
    });
}

/** CLI defaults for the public server: 6 sockets per IP (a household or a mobile carrier's shared IP, a reconnecting tab),
 * and every room full plus 20 % for handshakes in flight. startMpServer itself defaults to no limit (tests, embedding). */
const DEFAULT_MAX_PER_IP = 6, DEFAULT_MAX_CLIENTS = Math.ceil(LIMITS.maxRooms * LIMITS.maxPlayers * 1.2);

const USAGE = `Usage: npm run mp-server -- [options]      (or: node server/server.mjs [options])

  --port <n>          port for the game and WebSocket (default ${DEFAULT_PORT}; env PORT)
  --host <addr>       127.0.0.1 = this computer only (default), 0.0.0.0 = whole network (env HOST)
  --tls               serve https:// with a self-signed certificate (made once, kept in ${CERT_DIR})
  --public <hosts>    comma-separated public IPs / names to put in that certificate, e.g. your public IP (203.0.113.7)
  --tls-cert <file>   use your own certificate instead (PEM; with --tls-key; env TLS_CERT / TLS_KEY)
  --tls-key <file>
  --origins <list>    comma-separated extra page origins allowed to connect (env ALLOWED_ORIGINS)
  --no-geo            log players' IP addresses only; by default each new public IP is also sent once to
                      ip-api.com to log a rough location (city, country, network)
  --trust-proxy <mode> behind a tunnel or reverse proxy on this machine: take each player's IP from the header it sets,
                      believed only from a loopback peer (env TRUST_PROXY):
                        cloudflare  CF-Connecting-IP (Cloudflare Tunnel / cloudflared)
                        xff         the last X-Forwarded-For entry (Caddy, nginx)
                      Without it every player behind a tunnel looks like 127.0.0.1 and shares one per-IP limit.
  --max-per-ip <n>    WebSocket connections per player IP (default ${DEFAULT_MAX_PER_IP}; 0 = no limit; env MAX_PER_IP)
  --max-clients <n>   WebSocket connections in total (default ${DEFAULT_MAX_CLIENTS}; 0 = no limit; env MAX_CLIENTS)
  --max-rooms <n>     rooms open at once (default ${LIMITS.maxRooms}, at least 1; env MAX_ROOMS)
  --client-url <url>  the game's own site, e.g. https://<user>.github.io/VibePilot/ (http/https, ending in /; env CLIENT_URL):
                      this server then serves no game files, and / redirects there with ?mp=<this server> in the link
  --no-mem            no live memory line under the log (when the output goes to a file it is written once a minute)
  --bench <file|->    measurement only — never in production: write one NDJSON row a second (event loop, ticks, CPU,
                      memory, bytes, Pi temperature/throttle, per-room load) to <file> (appended; - = stdout, best with
                      --no-mem) and answer GET /bench?since=<ms> to direct requests (never through a tunnel) (env BENCH)
  --bench-team-size <n> TEST ONLY, needs --bench: a new room's first HELLO may ask for up to <n> pilots a side
                      (bts, 1..<n>; <n> from 1 to 64) — Sweep B's bot load; production rooms are always 5 v 5
                      (env BENCH_TEAM_SIZE)
  In the terminal, D hides / shows the dashboard (rooms, traffic, tick load) above the memory line
  --help              show this help
Command-line options win over environment variables.`;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    let args;
    try {
        ({ values: args } = parseArgs({ options: {
            port: { type: 'string', short: 'p' }, host: { type: 'string' }, origins: { type: 'string' },
            tls: { type: 'boolean' }, public: { type: 'string' }, 'tls-cert': { type: 'string' }, 'tls-key': { type: 'string' },
            'no-geo': { type: 'boolean' }, 'trust-proxy': { type: 'string' }, 'no-mem': { type: 'boolean' },
            'max-per-ip': { type: 'string' }, 'max-clients': { type: 'string' }, 'max-rooms': { type: 'string' }, 'client-url': { type: 'string' },
            bench: { type: 'string' }, 'bench-team-size': { type: 'string' },
            help: { type: 'boolean', short: 'h' },
        } }));
    } catch (e) { console.error(`${e.message}\n\n${USAGE}`); process.exit(1); }
    if (args.help) { console.log(USAGE); process.exit(0); }
    const port = Number(args.port ?? process.env.PORT ?? DEFAULT_PORT);
    if (!Number.isInteger(port) || port < 1 || port > 65535) { console.error(`Invalid port "${args.port ?? process.env.PORT}" — use a number from 1 to 65535.`); process.exit(1); }
    /** A whole-number option (command line, then env, then default), at least `min`; anything else ends the start. */
    const count = (flag, env, def, min = 0) => {
        const raw = args[flag] ?? process.env[env];
        const n = raw === undefined || raw === '' ? def : Number(raw);
        if (!Number.isInteger(n) || n < min) { console.error(`Invalid --${flag} "${raw}" — use a whole number, ${min} or more${min === 0 ? ' (0 = no limit)' : ''}.`); process.exit(1); }
        return n;
    };
    const maxPerIp = count('max-per-ip', 'MAX_PER_IP', DEFAULT_MAX_PER_IP), maxClients = count('max-clients', 'MAX_CLIENTS', DEFAULT_MAX_CLIENTS);
    const maxRooms = count('max-rooms', 'MAX_ROOMS', LIMITS.maxRooms, 1);
    const trustProxy = args['trust-proxy'] ?? process.env.TRUST_PROXY ?? null;
    if (trustProxy !== null && trustProxy !== 'cloudflare' && trustProxy !== 'xff') { console.error(`Invalid --trust-proxy "${trustProxy}" — use cloudflare (Cloudflare Tunnel) or xff (Caddy, nginx).`); process.exit(1); }
    const clientUrl = args['client-url'] ?? process.env.CLIENT_URL ?? null;
    if (clientUrl !== null && !isClientUrl(clientUrl)) { console.error(`Invalid --client-url "${clientUrl}" — use an http:// or https:// address ending in /, e.g. https://<user>.github.io/VibePilot/`); process.exit(1); }
    const bench = args.bench ?? (process.env.BENCH || null); // measurement only: never set in the production unit
    const benchTeamRaw = args['bench-team-size'] ?? (process.env.BENCH_TEAM_SIZE || undefined);
    if (benchTeamRaw !== undefined && !bench) { console.error('--bench-team-size is test-only and needs --bench <file|-> (never in production).'); process.exit(1); }
    const benchTeamSize = benchTeamRaw === undefined ? 0 : Number(benchTeamRaw);
    if (!Number.isInteger(benchTeamSize) || benchTeamSize < 0 || benchTeamSize > 64 || (benchTeamRaw !== undefined && benchTeamSize < 1)) {
        console.error(`Invalid --bench-team-size "${benchTeamRaw}" — use a whole number from 1 to 64.`); process.exit(1);
    }
    const host = args.host ?? process.env.HOST ?? '127.0.0.1';
    const allowedOrigins = (args.origins ?? process.env.ALLOWED_ORIGINS ?? '').split(',').map(s => s.trim()).filter(Boolean);
    const publicHosts = (args.public ?? '').split(',').map(s => s.trim()).filter(Boolean);

    // TLS: own certificate files, or a reusable self-signed one
    let tls = null, tlsNote = '';
    const certFile = args['tls-cert'] ?? process.env.TLS_CERT, keyFile = args['tls-key'] ?? process.env.TLS_KEY;
    try {
        if (certFile || keyFile) {
            if (!certFile || !keyFile) throw new Error('--tls-cert and --tls-key go together');
            tls = { cert: await readFile(certFile, 'utf8'), key: await readFile(keyFile, 'utf8') };
            tlsNote = `certificate ${certFile}`;
        } else if (args.tls || publicHosts.length) {
            const c = await ensureSelfSignedCert(certHosts(publicHosts));
            tls = c;
            tlsNote = `self-signed certificate (${c.generated ? 'new' : 'reused'}): browsers warn once — Advanced → Proceed`;
        }
    } catch (e) { console.error(`TLS: ${e.message}`); process.exit(1); }

    let srv, mem = null;
    const log = (...parts) => (mem ? mem.log(...parts) : console.log(...parts)); // log lines go above the memory line
    try {
        srv = await startMpServer({ port, host, allowedOrigins, tls, geo: !args['no-geo'], trustProxy, maxPerIp, maxClients, maxRooms, clientUrl, bench, benchTeamSize, log,
            fancy: !!process.stdout.isTTY && !args['no-mem'] });
    } catch (e) {
        console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use — stop the other program or choose another port: --port ${port + 1}`
            : e.code === 'EACCES' ? `No permission to use port ${port} — use a port above 1024, e.g. --port 8787` : e.message);
        process.exit(1);
    }
    const scheme = tls ? 'https' : 'http';
    const everywhere = host === '0.0.0.0' || host === '::';
    const lan = everywhere ? Object.values(networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address) : [];
    const shown = everywhere ? 'localhost' : host;
    console.log([
        `VibePilot multiplayer server — ${scheme}, port ${srv.port}, ${everywhere ? 'reachable from your network' : `listening on ${host} only`}`,
        clientUrl ? `  game:     ${clientUrl}   (/ redirects there with this server in the link; no game files served here)`
            : `  game:     ${scheme}://${shown}:${srv.port}/`,
        ...(clientUrl ? [] : lan.map(ip => `  network:  ${scheme}://${ip}:${srv.port}/`)),
        ...publicHosts.map(h => `  internet: ${scheme}://${h}/   (if your router forwards public port ${tls ? 443 : 80} to ${srv.port}; otherwise add :<public port>)`),
        `  health:   ${scheme}://${shown}:${srv.port}/health`,
        ...(tlsNote ? [`  tls:      ${tlsNote}`] : []),
        `  origins:  ${allowedOrigins.length ? `this host + ${allowedOrigins.join(', ')}` : 'any (use --origins to restrict)'}`,
        `  proxy:    ${trustProxy === 'cloudflare' ? 'trust CF-Connecting-IP from loopback (Cloudflare Tunnel)' : trustProxy === 'xff' ? 'trust X-Forwarded-For from loopback' : 'none (players\' own addresses)'}`,
        `  caps:     ${maxPerIp || 'no limit'} per IP · ${maxClients || 'no limit'} connections · ${maxRooms} rooms`,
        ...(bench ? [`  bench:    rows to ${bench === '-' ? 'stdout' : bench} · GET /bench?since=<ms> (direct requests only) — MEASUREMENT ONLY, never in production`] : []),
        ...(benchTeamSize ? [`  bench:    a new room's first HELLO may ask for up to ${benchTeamSize} pilots a side (bts) — TEST ONLY`] : []),
        ...(!everywhere && !trustProxy && maxPerIp && (host === 'localhost' || isLoopback(host))
            ? [`  ⚠ listening on ${host} without --trust-proxy: behind a tunnel every player shares one address, so ${maxPerIp} connections would fill the server — add --trust-proxy cloudflare (fine as is for play on this computer)`]
            : []),
        'Stop with Ctrl+C.',
    ].join('\n'));
    // The dashboard (dashboard.mjs: rooms, traffic, tick load), pinned above the memory line, redrawn twice a second
    let showDash = true;
    const dash = createDashboard(() => srv.load());
    const panel = () => { const cols = Math.max(20, (process.stdout.columns || 100) - 2); return showDash ? dash(cols) : []; };
    if (!args['no-mem']) {
        mem = startMemWatch({ panel, stats: () => { const s = srv.stats(); return { rooms: s.rooms.length, players: s.players }; } });
        if (process.stdout.isTTY) setInterval(() => mem.refresh(), 500).unref();
    }
    const stop = () => { mem?.stop(); if (process.stdin.isTTY) process.stdin.setRawMode(false); return srv.close().then(() => process.exit(0)); };
    process.on('SIGINT', stop); process.on('SIGTERM', stop);
    if (mem && process.stdin.isTTY) { // keys: raw mode, so Ctrl+C comes as a key too
        process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
        process.stdin.on('data', key => {
            if (key === '\u0003') stop();
            else if (key === 'd' || key === 'D') { showDash = !showDash; mem.refresh(); }
        });
        mem.log('Keys: D dashboard (rooms, traffic, tick) · Ctrl+C stop');
    }
}
