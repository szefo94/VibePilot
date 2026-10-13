/**
 * Multiplayer client: connection, room membership, peer table and message hooks (see MULTIPLAYER.md).
 * Off unless the page is opened with ?mp — the single-player game never loads this module (src/main.js imports
 * src/mp/ only with ?mp).
 *
 * The server is resolved in one place, src/net/servers.js resolveServer():
 *   1. ?mp=wss://host/&mode=<mode>   an explicit server wins (the Pi's own address redirects to Pages with one);
 *   2. a page on *.github.io         PUBLIC_SERVER (empty until the owner sets it: then "no server" is shown);
 *   3. any other page                the server that served it.
 *   ?mp=tdm                picks the mode (tdm · pvp · coop · skies); a bare ?mp means tdm (DEFAULT_MODE)
 *   &room=name             default "lobby"; without it the room picker shows first (src/mp/rooms.js), for any server
 *   &name=Pilot            shown to other players; without it src/mp/ uses the remembered or a random callsign
 *   &sl= &tl= &ts= &mh=    a new room's rules (the Create-room dialog, src/mp/rooms.js): score limit, time limit in minutes
 *                          (0: none), pilots per team, max humans — HELLO.rules; the server reads them only when this HELLO
 *                          creates the room (never on a 'lobby' room or for a joiner) and clamps them to its caps
 *   &wv= &lw= &df=         a new co-op room's run: waves (5 … 8), lone wolf (1) and difficulty (0 … 2) — the same way
 *   &rot=                  a new rotation room's steps as one string (src/net/rotation.js encodeRotation, the builder in
 *                          src/mp/rotationBuilder.js): the only rule that is text. Sent when it is 1 … 200 characters long; the
 *                          server reads it only from the HELLO that creates the room and refuses a bad list whole
 *
 * Every HTTP call to the server (/rooms, POST /world) goes to httpOrigin(), derived from net.url.
 *
 * HELLO also carries the career's nemesis callsign (nem; src/career/career.js nemesis()): the server names the enemy
 * team's ace after it when it is a known bot / ace callsign (PROF-05), and the pilot's public look (pilot: careerPilot() —
 * rank and cosmetic ids), which the server cleans and relays to the room in JOIN / WELCOME.players (peer.pilot, PROF-04).
 *
 * A rotation room switches its mode while the page stays (MSG.MODE): this module only stores — net.cur (the step's mode),
 * step / steps, the arena, the teams, the rules — and emits; src/mp/modeState.js fans the switch out to the modules, and
 * nothing in this file imports from src/mp (modeState imports this file: the other way round would be an import cycle).
 *
 * Joining a room whose map seed differs from ours reloads the page onto the room's seed, so everyone flies the
 * same world — except a plain room in an authored arena (WELCOME.arena.authored: the bedroom), whose pages never show their
 * islands. Peers are updated from the server's room snapshots (SNAP); src/mp/ renders them.
 *
 * The socket is opened by startNet(), which src/mp/index.js calls from the worldReady hook: no message is received,
 * and no handler runs, before this page's world is built. A page that lands on another seed than the room's has
 * therefore built one world before WELCOME sends it to the room's.
 */
import { cleanName, cleanRoom, decode, DEFAULT_MODE, DEFAULT_ROOM, encode, LIMITS, MODES, MSG, PROTOCOL_VERSION } from './protocol.js';
import { resolveServer } from './servers.js';
import { careerPilot, nemesis } from '../career/career.js';
import { cleanPilot } from '../career/catalog.js';

const params = new URLSearchParams(location.search);
const mpParam = params.get('mp');
const { url, source } = resolveServer({ mpParam, protocol: location.protocol, host: location.host, hostname: location.hostname });
/** HELLO.rules from the page's sl / tl / ts / mh a co-op room's wv / lw / df and a capture-the-flag room's map (an index into MODES.ctf.maps; the numbers given; the server clamps them), or undefined without any. */
const RULE_KEYS = ['sl', 'tl', 'ts', 'mh', 'wv', 'lw', 'df', 'map'];
const ROT_CHARS = 200; // a rotation's step string, at most (src/net/rotation.js ROT_MAX_CHARS: the server refuses a longer one whole)
const rotOk = !!params.get('rot')?.trim() && params.get('rot').trim().length <= ROT_CHARS;
const rulesParam = RULE_KEYS.some(k => params.has(k)) || rotOk
    ? { ...Object.fromEntries(RULE_KEYS.filter(k => params.get(k)?.trim() && Number.isFinite(Number(params.get(k)))).map(k => [k, Number(params.get(k))])),
        ...(rotOk ? { rot: params.get('rot').trim() } : {}) } : undefined; // rot: a string, the only one
const modeParam = Object.hasOwn(MODES, params.get('mode')) ? params.get('mode') : Object.hasOwn(MODES, mpParam) ? mpParam : DEFAULT_MODE;

export const net = {
    enabled: mpParam !== null,
    url,
    source, // explicit · public · same · none (?mp but no server for this page) · off
    mode: modeParam,
    cur: null,        // a rotation room: the mode of the step in force (WELCOME, MODE) — src/mp/modeState.js curMode() reads it; null: the room's own mode
    step: null,       // … its number (1-based) and how many steps the rotation has
    steps: null,
    cycle: null,      // … the cycle table { 'p<id>': { k, d, caps, rets, waves, pts } } (WELCOME, SCORE), cleaned; null outside a rotation room
    cycleN: null,     // … and the cycle's number
    arena: null,      // the arena the current step plays in (an object: flag sites, bounds), or null — ctf.js draws from it (OQ 9)
    rules: null,      // the current step's rules as MODE sent them
    room: cleanRoom(params.get('room')) || DEFAULT_ROOM,
    name: cleanName(params.get('name')),
    status: url ? 'connecting' : 'off', // off · connecting (also while the world is built, before the socket opens) · online · error
    error: '',
    id: null,
    hostId: null,
    rtt: 0,           // ms
    peers: new Map(), // id → { id, name, slot, team, pilot, samples: [{ t, p, q, hp, alive }] (server time, oldest first) }
    clockOffset: Infinity, // min(local receive time − server time): local ms = server ms + clockOffset
};
/** Opened without a room (any server: explicit, public or same): show the room picker before connecting. */
export const needsRoomPick = () => !!url && !params.has('room');
/** The server's HTTP origin from net.url (ws → http, wss → https, path dropped): /rooms and POST /world go here. */
export function httpOrigin() {
    const u = new URL(net.url, location.href);
    return `${u.protocol === 'wss:' ? 'https:' : u.protocol === 'ws:' ? 'http:' : u.protocol}//${u.host}`;
}
export const isHost = () => net.status === 'online' && net.hostId === net.id;
/** Server time now, estimated from snapshot arrival (lowest observed delay). */
export const serverNow = () => performance.now() - net.clockOffset;

/** A cycle table as it arrives (WELCOME, SCORE, MATCH end): only human keys ('p<id>'), a room's worth of rows, every figure a whole number >= 0 — or null. */
export function cleanCycle(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    const out = {};
    for (const [key, row] of Object.entries(v)) {
        if (!/^p\d{1,9}$/.test(key) || !row || typeof row !== 'object') continue;
        if (Object.keys(out).length >= LIMITS.maxPlayers) break;
        out[key] = Object.fromEntries(['k', 'd', 'caps', 'rets', 'waves', 'pts'].map(f => [f, Number.isFinite(+row[f]) ? Math.max(0, Math.round(+row[f])) : 0]));
    }
    return out;
}
const whole = v => (Number.isInteger(v) && v >= 0 && v < 1000 ? v : null);
/** The arena object of a WELCOME / MODE, or null (the page checks what it draws). */
const arenaOf = a => (a && typeof a === 'object' && !Array.isArray(a) ? a : null);
/** A step's mode id: a MODES key that is no rotation itself, else null. */
const stepMode = id => (typeof id === 'string' && Object.hasOwn(MODES, id) && !MODES[id].rotation ? id : null);

const handlers = new Map();
/** Subscribe to a message type (MSG.*) or a lifecycle event: 'online', 'offline', 'peer-join', 'peer-leave', 'status'. */
export function onNet(type, fn) { if (!handlers.has(type)) handlers.set(type, []); handlers.get(type).push(fn); }
const emit = (type, m) => handlers.get(type)?.forEach(fn => fn(m));

let ws = null, retry = 0, retryTimer = 0, pingTimer = 0, rejected = false;
const MAX_SAMPLES = 30; // 1.5 s of snapshots per peer

export function netSend(t, data) {
    if (ws?.readyState === WebSocket.OPEN && net.status === 'online') ws.send(encode(t, data));
}

function setStatus(status, error = '') { net.status = status; net.error = error; emit('status', net); }

function connect() {
    setStatus('connecting', retry ? `reconnecting (${retry})…` : '');
    try { ws = new WebSocket(url); } catch { fail(`bad server URL: ${url}`); return; }
    ws.onopen = () => ws.send(encode(MSG.HELLO, { v: PROTOCOL_VERSION, mode: net.mode, room: net.room, name: net.name, seed: window.__vpSeed, rules: rulesParam, nem: nemesis()?.callsign, pilot: careerPilot() }));
    ws.onmessage = e => { const m = decode(e.data); if (m) receive(m); };
    ws.onclose = () => {
        const was = net.status;
        ws = null; net.id = null; net.peers.clear();
        if (was === 'online') emit('offline');
        if (rejected) return;
        retry++;
        setStatus('connecting', `reconnecting (${retry})…`);
        clearTimeout(retryTimer);
        retryTimer = setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(retry, 5)));
    };
}
function fail(reason) { rejected = true; setStatus('error', reason); }

const addPeer = p => net.peers.set(p.id, { id: p.id, name: p.name, slot: p.slot, team: p.team ?? null, pilot: p.pilot ? cleanPilot(p.pilot) : null, samples: [] }); // cleaned again: ids only

function receive(m) {
    switch (m.t) {
        case MSG.WELCOME:
            // Join the room's map — unless the room never shows it: a plain room in an authored arena (the bedroom) parks the
            // islands this page built for as long as it is in it, so their seed does not matter and the reload would be for
            // nothing. A rotation room keeps the reload: its other steps fly on the room's islands
            if (m.seed !== window.__vpSeed && !(m.arena?.authored === true && !MODES[net.mode]?.rotation)) {
                const u = new URL(location.href);
                u.searchParams.set('seed', m.seed);
                if (document.getElementById('start-menu')?.hidden) u.searchParams.set('autostart', ''); // already flying: don't show the menu again
                rejected = true; // no reconnect from this page while it unloads
                location.replace(u.href);
                return;
            }
            // The step's mode, arena and cycle are stored before 'online' is emitted: every 'online' listener already sees them
            // through curMode() — a page that joins a rotation room in its capture-the-flag step plays by that step from its first frame
            Object.assign(net, { id: m.id, hostId: m.hostId, team: m.team ?? null, score: m.score ?? [0, 0], stats: m.stats ?? {} });
            net.cur = stepMode(m.cur); net.step = whole(m.step); net.steps = whole(m.steps);
            net.arena = arenaOf(m.arena);
            net.rules = m.rules && typeof m.rules === 'object' ? m.rules : null;
            net.cycle = cleanCycle(m.cycle); net.cycleN = whole(m.cycleN);
            retry = 0;
            m.players.forEach(addPeer);
            setStatus('online');
            emit('online', m);
            break;
        case MSG.REJECT: fail(m.reason); break;
        case MSG.JOIN: addPeer(m); emit('peer-join', m); break;
        case MSG.LEAVE: { const p = net.peers.get(m.id); net.peers.delete(m.id); emit('peer-leave', p || m); break; }
        case MSG.HOST: net.hostId = m.hostId; break;
        case MSG.SCORE:
            if (Array.isArray(m.score)) net.score = m.score;
            if (m.stats && typeof m.stats === 'object') net.stats = m.stats;
            if (m.cycle && typeof m.cycle === 'object') { net.cycle = cleanCycle(m.cycle); net.cycleN = whole(m.cycleN) ?? net.cycleN; } // a rotation room: the cycle table
            break;
        case MSG.MODE: { // a rotation room's next step: the mode, the teams (the co-op merge and its restore), the arena and the rules
            const cur = stepMode(m.cur);
            if (!cur || !Array.isArray(m.teams)) return; // dropped whole: nothing is emitted for a message that is none
            net.cur = cur; net.step = whole(m.step) ?? net.step; net.steps = whole(m.steps) ?? net.steps;
            net.arena = arenaOf(m.arena);
            for (const t of m.teams.slice(0, 64)) {
                if (!Array.isArray(t)) continue;
                const team = t[1] === 0 || t[1] === 1 ? t[1] : null;
                if (t[0] === net.id) net.team = team;
                else { const peer = net.peers.get(t[0]); if (peer) peer.team = team; }
            }
            if (m.rules && typeof m.rules === 'object') {
                net.rules = m.rules;
                net.scoreLimit = Number.isFinite(m.rules.scoreLimit) ? m.rules.scoreLimit : null;
                net.timeLimitMs = Number.isFinite(m.rules.timeLimitMs) ? m.rules.timeLimitMs : null;
            }
            break;
        }
        case MSG.PONG: net.rtt = Math.round(performance.now() - m.c); emit('status', net); break;
        case MSG.SNAP: {
            net.clockOffset = Math.min(net.clockOffset + 0.05, performance.now() - m.time); // +0.05 ms/tick: follow slow clock drift
            for (const s of m.players) {
                const peer = net.peers.get(s.id);
                if (!peer) continue; // ourselves, or a player we have not heard JOIN for yet
                const last = peer.samples[peer.samples.length - 1];
                if (last && last.t >= m.time) continue;
                peer.samples.push({ t: m.time, p: s.p, q: s.q, s: s.s, hp: s.hp, mh: s.mh, f: s.f, alive: s.alive });
                if (peer.samples.length > MAX_SAMPLES) peer.samples.shift();
            }
            break;
        }
    }
    emit(m.t, m);
}

let stateTimer = 0;
/** Per rendered frame (src/mp/index.js): report the local plane while flying, keep the ping going. */
export function updateNet(rawDelta, report) {
    if (net.status !== 'online') return;
    stateTimer -= rawDelta; pingTimer -= rawDelta;
    if (stateTimer <= 0) { stateTimer = 1 / LIMITS.stateHz; const s = report(); if (s) netSend(MSG.STATE, s); }
    if (pingTimer <= 0) { pingTimer = 2; netSend(MSG.PING, { c: performance.now() }); }
}

/** Open the connection. Call once the world exists (the worldReady hook, src/mp/index.js): messages arrive from the next task on. */
export function startNet() {
    if (!net.enabled) return;
    if (!url) { fail('No multiplayer server for this page — open your server\'s link'); return; } // ?mp on Pages, PUBLIC_SERVER unset
    connect();
}
