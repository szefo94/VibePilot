// Capacity swarm (CAP-01): many rooms of real WebSocket clients, speaking the real protocol (src/net/protocol.js), against
// the owner's own multiplayer server — from the PC over the LAN or from a rented VPS over the internet (D-04). Each
// client says HELLO with the fixture's seed, reports its World Manifest hash, uploads the captured manifest when asked,
// flies a smooth circle at 20 Hz, pings, shoots the enemy bots (BOT_HIT bullets, FIRE + BOT_HIT missiles) and goes DOWN
// when the bots shoot it down. The run is stepped (D-02): warm-up (excluded) → measure → cool-down per step, with marker
// rows around every phase, and one NDJSON row a second of what players would feel (SNAP inter-arrival, RTT, rejects,
// corrections, closes) plus the generator's own event-loop utilisation (a busy generator makes the step invalid).
//
//   node tests/swarm.mjs --self-test [--report]     # in-process server, short sweeps, PASS/FAIL lines
//   LAN, Sweep A (humans):   node tests/swarm.mjs --url ws://<pi-lan>:8787/ --humans 10,20,30,40 --out <run>-a.ndjson --bench-url http://<pi-lan>:8787/bench
//   LAN, Sweep B (bots):     node tests/swarm.mjs --url ws://<pi-lan>:8787/ --bots 10,20,40,80 --out <run>-b.ndjson --bench-url http://<pi-lan>:8787/bench
//   LAN, the 15-min hold:    node tests/swarm.mjs --url ws://<pi-lan>:8787/ --humans 60 --hold-min 15 --out <run>-hold.ndjson --bench-url http://<pi-lan>:8787/bench
//   Internet (from the VPS): node tests/swarm.mjs --url wss://<server>/ --humans 10,20,30 --out <run>-net.ndjson
//                            (and on the PC at the same time: --poll-only --bench-url http://<pi-lan>:8787/bench --out <run>-net-server.ndjson)
//   Go-live smoke (02-06):   node tests/swarm.mjs --url wss://<server>/ --smoke
//   Per-IP cap probe:        node tests/swarm.mjs --url wss://<server>/ --probe-cap 8 --expect-cap 6
//
// Options:
//   --url URL            ws:// or wss:// address of YOUR server. Required (there is no default target). Never printed:
//                        everything this tool writes or prints shows '<server>' instead.
//   --origin O           the WebSocket Origin sent (default https://szefo94.github.io, the server's --origins allow-list)
//   --manifest FILE      World Manifest fixture (default tests/fixtures/manifest-tdm-4242.json; HELLO seed = its seed)
//   --humans "10,20,…"   Sweep A: simulated humans per step, --per-room to a room, the server's bots filling each room to 5 v 5
//   --bots "10,20,40,80" Sweep B: one room, one human, HELLO bts = bots / 2 (the server needs --bench --bench-team-size)
//   --per-room N         humans per room in Sweep A (default 2)
//   --step-min M         measure window per step, minutes (default 4)
//   --warmup-s S         warm-up per step, seconds, excluded from the measurement (default 60)
//   --cooldown-s S       cool-down after a step: clients gone, rooms empty and time out (default 30)
//   --hold-min M         0 = none (default); else one confirmation run of M minutes at the single --humans value
//   --procs N            worker processes, rooms partitioned among them (default cores − 1)
//   --room-prefix P      rooms are '<P>-<sweep><step>-<i>' (default 'swarm'); /rooms entries not starting with P are real players'
//   --bench-url URL      http(s) address of the server's GET /bench: polled every 2 s, its rows go into the same NDJSON
//   --poll-only          only poll --bench-url into --out until Ctrl+C or --duration-min
//   --duration-min M     with --poll-only: stop after M minutes
//   --stop-when-snap-p99-ms N   end the sweep after a step whose client SNAP inter-arrival p99 is above N (default 150)
//   --out FILE           NDJSON output (required unless --smoke, --probe-cap or --self-test)
//   --smoke [--smoke-s S]       go-live checks: a foreign Origin is refused (403); one human for S s (default 30) gets
//                        WELCOME, a ready world, ≥ 15 SNAP/s and moving bots. PASS/FAIL lines, exit 1 on any FAIL
//   --probe-cap N --expect-cap M   open N sockets at once (no HELLO); PASS probeCap when exactly M open (the rest 429)
//   --self-test [--report]      in-process server and short sweeps; --report also runs scripts/bench-report.mjs on the rows
//
// Safety (CAP-01): before every step the swarm reads <server>/rooms and stops if any room not starting with the prefix
// has players — the swarm never loads a server that has real players. Point it only at your own server.
//
// Output rows (NDJSON):
//   { kind: 'marker', t, sweep: 'A'|'B'|'hold'|'smoke', step, phase: 'warmup'|'measure'|'cooldown', event: 'start'|'end',
//     humans, perRoom, rooms, botsPerTeam }
//   { kind: 'swarm', t, sweep, step, phase, clients, rooms, snapGapP50Ms, snapGapP99Ms, snapGapMaxMs, rttP50Ms, rttP99Ms,
//     rejects, corrects, closes, reconnects, refused, bytesIn, botHits, downs, snapBots, botMoves, worldsReady, genEluMax }
//   { kind: 'server', … }   GET /bench rows as the server wrote them (server/bench.mjs), with --bench-url
import { fork } from 'node:child_process';
import { createWriteStream, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { WebSocket } from 'ws';
import { FLAGS, LIMITS, MSG, PROTOCOL_VERSION, TEAM_SIZE, VALIDATION, WORLD, decode, encode } from '../src/net/protocol.js';
import { manifestHash } from '../src/net/hash.js';
import { BOT_HIT_CAPS, BOT_HIT_REACH } from '../server/sim/roomSim.mjs';

const SELF = fileURLToPath(import.meta.url);
const ROOT = resolve(SELF, '..', '..');
const DEFAULT_ORIGIN = 'https://szefo94.github.io';
const DEFAULT_MANIFEST = 'tests/fixtures/manifest-tdm-4242.json';
const REDACTED = '<server>';
/** Cruise speed, world units a second: 0.6 × the fastest the server accepts without the dive boost — well inside VALIDATION. */
const CRUISE = 0.6 * VALIDATION.maxUnitsPerSec / 1.8;
const COMBAT_MS = 250, PING_MS = 2000, MISSILE_EVERY_MS = 8000, MISSILE_HIT_MS = 1000, MISSILE_DMG = Math.min(120, BOT_HIT_CAPS.missile - 1);
const r2 = v => (v === null || v === undefined ? null : Math.round(v * 100) / 100);

const USAGE = `Usage: node tests/swarm.mjs --url ws://<your-server>:8787/ (--humans 10,20,… | --bots 10,20,40,80) --out <file.ndjson> [options]
       node tests/swarm.mjs --url wss://<your-server>/ --smoke
       node tests/swarm.mjs --url wss://<your-server>/ --probe-cap 8 --expect-cap 6
       node tests/swarm.mjs --poll-only --bench-url http://<pi-lan>:8787/bench --out <file.ndjson>
       node tests/swarm.mjs --self-test [--report]
There is no default target: point it only at your own server. See the header of tests/swarm.mjs for every option.`;

/** Nearest-rank percentile (p in 0..100) of a list of numbers; null for an empty list. */
export function nearestRank(values, p) {
    if (!values.length) return null;
    const s = Float64Array.from(values).sort();
    return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p / 100 * s.length) - 1))];
}

/** The http(s) origin of a ws(s) URL: where /rooms and POST /world live. */
export function httpOriginOf(wsUrl) {
    const u = new URL(wsUrl);
    return `${u.protocol === 'wss:' ? 'https:' : 'http:'}//${u.host}`;
}

/** A function replacing every form of the given addresses (full URL, host:port, host name) with '<server>'. */
export function makeRedactor(urls) {
    const secrets = new Set();
    for (const raw of urls) {
        if (!raw) continue;
        secrets.add(raw);
        try { const u = new URL(raw); secrets.add(u.host); secrets.add(u.hostname); if (u.hostname.startsWith('[')) secrets.add(u.hostname.slice(1, -1)); } catch { /* not a URL */ }
    }
    const list = [...secrets].filter(s => s.length >= 3).sort((a, b) => b.length - a.length);
    return text => { let s = String(text); for (const secret of list) s = s.split(secret).join(REDACTED); return s; };
}

/** The fixture: its exact bytes (uploaded as is), seed, hash and highest terrain point (the circles fly above it). */
export function loadFixture(path) {
    const body = readFileSync(resolve(ROOT, path), 'utf8');
    const m = JSON.parse(body);
    let top = -Infinity;
    for (const f of m.fields ?? []) {
        const b = Buffer.from(f.h, 'base64');
        for (let i = 0; i + 1 < b.length; i += 2) top = Math.max(top, b.readInt16LE(i) / WORLD.heightScale);
    }
    return { body, seed: m.seed, mode: m.mode, hash: manifestHash(m), top: Number.isFinite(top) ? top : 0 };
}

/** Per-second client counters; gaps and rtts are raw samples (ms). */
const freshStats = () => ({ gaps: [], rtts: [], rejects: 0, corrects: 0, closes: 0, reconnects: 0, refused: 0, bytesIn: 0, botHits: 0, downs: 0,
    snaps: 0, snapBots: 0, botMoves: 0, uploads: 0, uploadFails: 0, worldBad: 0, rejectReasons: {} });

// --- One simulated player ---------------------------------------------------------------------------------------
/**
 * One client: a WebSocket and a pilot. ctx { url, origin, fixture, httpOrigin, stats (shared, per second), rng }.
 * spec { room, name, bts? }. Returns { start(), stop(), state }.
 */
export function createClient(ctx, spec) {
    const { url, origin, fixture, httpOrigin, rng = Math.random } = ctx;
    const st = ctx.stats;
    const c = {
        ws: null, welcomed: false, worldReady: false, id: null, team: null, alive: false, hp: 100, p: null, q: [0, 0, 0, 1],
        botTeam: new Map(), bots: [], prevBot: new Map(), lastSnapAt: null, rejected: null, reconnected: false, stopping: false,
        timers: [], gunUntil: 0, missile: null, nextMissileAt: 0, lastStepAt: 0, onCircle: false,
    };
    // The flight plan: a circle around a random centre well inside the bounds, above the highest terrain, below the ceiling
    const span = VALIDATION.maxX - 1100;
    const cx = (rng() * 2 - 1) * span, cz = (rng() * 2 - 1) * span, radius = 300 + rng() * 600, dir = rng() < 0.5 ? 1 : -1;
    const hi = VALIDATION.maxY - 10, lo = Math.min(fixture.top + 30, hi - 10), alt = lo + rng() * (hi - lo);
    let ang = rng() * Math.PI * 2;

    const send = (t, data) => { if (c.ws?.readyState === WebSocket.OPEN) c.ws.send(encode(t, data)); };
    const setPose = m => {
        if (Array.isArray(m?.p) && m.p.length === 3) c.p = m.p.map(Number);
        if (Array.isArray(m?.q) && m.q.length === 4) c.q = m.q.map(Number);
        c.onCircle = false; // fly back to the circle from here
    };
    const setRoster = bots => { if (Array.isArray(bots)) for (const b of bots) if (b && typeof b.id === 'string') c.botTeam.set(b.id, b.team); };

    /** Advance the plane by dt seconds along the plan: straight to the circle's entry point, then round the circle. */
    function fly(dt) {
        const v = CRUISE * Math.min(dt, 0.25);
        const [x, y, z] = c.p;
        let nx, ny, nz;
        if (!c.onCircle) {
            const tx = cx + radius * Math.cos(ang), tz = cz + radius * Math.sin(ang);
            const dx = tx - x, dy = alt - y, dz = tz - z, d = Math.hypot(dx, dy, dz);
            if (d <= v) { [nx, ny, nz] = [tx, alt, tz]; c.onCircle = true; } else [nx, ny, nz] = [x + dx / d * v, y + dy / d * v, z + dz / d * v];
        } else {
            ang += dir * v / radius;
            [nx, ny, nz] = [cx + radius * Math.cos(ang), alt, cz + radius * Math.sin(ang)];
        }
        const h = Math.atan2(nx - x, nz - z); // identity faces +Z: yaw about +Y
        c.p = [nx, ny, nz];
        c.q = [0, Math.sin(h / 2), 0, Math.cos(h / 2)];
    }

    function stateLoop() {
        if (c.stopping) return;
        const now = performance.now(), dt = (now - c.lastStepAt) / 1000;
        c.lastStepAt = now;
        if (c.welcomed && c.alive && c.p) {
            fly(dt);
            send(MSG.STATE, { p: c.p.map(v => Math.round(v * 100) / 100), q: c.q.map(v => Math.round(v * 1e4) / 1e4), s: Math.round(CRUISE / 60 * 1000) / 1000,
                hp: Math.max(0, Math.round(c.hp)), mh: 100, f: now < c.gunUntil ? FLAGS.gun : 0 });
        }
        c.timers[0] = setTimeout(stateLoop, 1000 / LIMITS.stateHz * (0.9 + 0.2 * rng()));
    }

    /** The nearest living enemy bot of the last SNAP within `reach` of this plane: [id, x, y, z, …] or null. */
    function nearestEnemy(reach) {
        let best = null, bestD = reach;
        for (const b of c.bots) {
            const team = c.botTeam.get(b[0]);
            if (team === undefined || team === c.team || !(b[9] > 0)) continue;
            const d = Math.hypot(b[1] - c.p[0], b[2] - c.p[1], b[3] - c.p[2]);
            if (d <= bestD) { best = b; bestD = d; }
        }
        return best;
    }

    function combat() {
        if (c.stopping || !c.welcomed || !c.alive || !c.p) return;
        const now = performance.now();
        const target = nearestEnemy(BOT_HIT_REACH.bullet * 0.9);
        if (target && rng() < 0.5) { // ~2 hits a second while a bot is in range: a human-like hit rate
            send(MSG.BOT_HIT, { bot: target[0], w: 'bullet', dmg: 4, p: [target[1], target[2], target[3]] });
            c.gunUntil = now + 400;
            st.botHits++;
        }
        if (c.missile && now >= c.missile.at) { // the missile fired ~1 s ago lands, if its bot is still up
            const b = c.bots.find(e => e[0] === c.missile.bot && e[9] > 0);
            if (b && c.botTeam.get(b[0]) !== c.team) { send(MSG.BOT_HIT, { bot: b[0], w: 'missile', dmg: MISSILE_DMG, p: [b[1], b[2], b[3]] }); st.botHits++; }
            c.missile = null;
        }
        if (!c.missile && target && now >= c.nextMissileAt) {
            const d = [target[1] - c.p[0], target[2] - c.p[1], target[3] - c.p[2]], n = Math.hypot(...d) || 1;
            send(MSG.FIRE, { w: 'missile', p: c.p.map(v => Math.round(v * 100) / 100), d: d.map(v => Math.round(v / n * 1000) / 1000), tb: target[0] });
            c.missile = { bot: target[0], at: now + MISSILE_HIT_MS };
            c.nextMissileAt = now + MISSILE_EVERY_MS * (0.85 + 0.3 * rng());
        }
    }

    function upload(token) {
        if (typeof token !== 'string') return;
        fetch(`${httpOrigin}/world?room=${encodeURIComponent(`tdm:${spec.room}`)}&token=${encodeURIComponent(token)}`,
            { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: fixture.body })
            .then(r => { st.uploads++; if (!r.ok) st.uploadFails++; return r.text(); })
            .catch(() => { st.uploadFails++; });
    }

    function onMessage(raw) {
        st.bytesIn += raw.length;
        const m = decode(raw);
        if (!m) return;
        switch (m.t) {
            case MSG.WELCOME:
                Object.assign(c, { welcomed: true, id: m.id, team: m.team, alive: true, hp: 100, lastSnapAt: null, lastStepAt: performance.now() });
                setRoster(m.bots);
                setPose(m.spawn);
                if (m.world === 'ready') c.worldReady = true;
                send(MSG.WORLD_HASH, { h: fixture.hash });
                c.nextMissileAt = performance.now() + MISSILE_EVERY_MS * rng();
                stateLoop();
                c.timers[1] = setInterval(combat, COMBAT_MS);
                c.timers[2] = setInterval(() => send(MSG.PING, { c: performance.now() }), PING_MS);
                break;
            case MSG.WORLD_NEED: upload(m.token); break;
            case MSG.WORLD_OK: c.worldReady = true; break;
            case MSG.WORLD_BAD: st.worldBad++; break;
            case MSG.REJECT:
                c.rejected = String(m.reason ?? '').slice(0, 80);
                st.rejects++;
                st.rejectReasons[c.rejected] = (st.rejectReasons[c.rejected] ?? 0) + 1;
                break;
            case MSG.SNAP: {
                const now = performance.now();
                if (c.lastSnapAt !== null) st.gaps.push(now - c.lastSnapAt);
                c.lastSnapAt = now;
                st.snaps++;
                if (Array.isArray(m.bots)) {
                    c.bots = m.bots;
                    if (m.bots.length) c.worldReady = true;
                    st.snapBots = Math.max(st.snapBots, m.bots.length);
                    for (const b of m.bots) {
                        const prev = c.prevBot.get(b[0]);
                        if (prev && (prev[0] !== b[1] || prev[1] !== b[2] || prev[2] !== b[3])) st.botMoves++;
                        c.prevBot.set(b[0], [b[1], b[2], b[3]]);
                    }
                }
                break;
            }
            case MSG.PONG: if (typeof m.c === 'number') st.rtts.push(performance.now() - m.c); break;
            case MSG.SPAWN: setPose(m); c.alive = true; c.hp = 100; break;
            case MSG.CORRECT: setPose(m); st.corrects++; break;
            case MSG.BOT_FIRE:
                if (!c.alive) break;
                c.hp -= Math.max(0, +m.dmg || 0);
                if (c.hp <= 0) { c.alive = false; send(MSG.DOWN, {}); st.downs++; }
                break;
            case MSG.DOWN: if (m.id === c.id) c.alive = false; break;
            case MSG.BOT_ROSTER: setRoster(m.bots); break;
        }
    }

    function clearTimers() { clearTimeout(c.timers[0]); clearInterval(c.timers[1]); clearInterval(c.timers[2]); c.timers = []; }

    function connect() {
        const ws = new WebSocket(url, { origin, perMessageDeflate: false });
        c.ws = ws;
        ws.on('open', () => ws.send(encode(MSG.HELLO, { v: PROTOCOL_VERSION, mode: 'tdm', room: spec.room, name: spec.name, seed: fixture.seed, ...(spec.bts ? { bts: spec.bts } : {}) })));
        ws.on('message', onMessage);
        ws.on('error', e => { if (/Unexpected server response/.test(String(e?.message))) st.refused++; });
        ws.on('close', () => {
            clearTimers();
            c.welcomed = false;
            if (c.stopping) return;
            st.closes++;
            if (c.rejected || c.reconnected) return; // a REJECT is final; one reconnect per client
            c.reconnected = true;
            setTimeout(() => { if (!c.stopping) { st.reconnects++; connect(); } }, 2000);
        });
    }

    return {
        state: c,
        start: connect,
        stop() { c.stopping = true; clearTimers(); try { c.ws?.close(1000); } catch { /* already gone */ } },
    };
}

// --- Worker process: a share of the rooms ------------------------------------------------------------------------
async function workerMain() {
    let clients = [], elu = performance.eventLoopUtilization(), timer = null;
    const stats = freshStats(); // one object the clients hold: reset in place after every report
    const report = () => {
        const now = performance.eventLoopUtilization(), e = performance.eventLoopUtilization(now, elu);
        elu = now;
        const live = clients.filter(k => k.state.welcomed);
        process.send?.({ type: 'stats', ...stats, clients: live.length, rooms: new Set(live.map(k => k.room)).size,
            worldsReady: live.filter(k => k.state.worldReady).length, elu: e.utilization });
        Object.assign(stats, freshStats());
    };
    process.on('message', msg => {
        if (msg?.cmd === 'start') {
            const { url, origin, manifest, rooms, base } = msg;
            const fixture = loadFixture(manifest), ctx = { url, origin, fixture, httpOrigin: httpOriginOf(url), stats };
            let n = base;
            for (const r of rooms) for (let i = 0; i < r.humans; i++) {
                const k = createClient(ctx, { room: r.name, name: `swarm-${n++}`, bts: r.bts });
                k.room = r.name;
                clients.push(k);
            }
            clients.forEach((k, i) => setTimeout(() => k.start(), i * 15)); // a short ramp, not a thundering herd
            timer = setInterval(report, 1000);
            process.send?.({ type: 'ready' });
        } else if (msg?.cmd === 'stop') {
            for (const k of clients) k.stop();
            clearInterval(timer);
            report();
            clients = [];
            process.send?.({ type: 'stopped' }, () => setTimeout(() => process.exit(0), 50));
        }
    });
    process.on('disconnect', () => process.exit(0));
}

// --- Parent: steps, workers, rows ---------------------------------------------------------------------------------
/** The rows writer: every line goes through the redactor, into the file (if any) and the in-memory list. */
export function openWriter(path, redact) {
    const stream = path ? createWriteStream(path, { flags: 'a' }) : null;
    const rows = [];
    return {
        rows,
        write(row) { rows.push(row); stream?.write(redact(JSON.stringify(row)) + '\n'); },
        close: () => new Promise(r => (stream ? stream.end(r) : r())),
    };
}

/** Sweep A step k: `humans` spread over rooms of `perRoom` (the last room may have fewer). */
export function stepA(prefix, k, humans, perRoom, timing) {
    const rooms = [];
    for (let i = 0, left = humans; left > 0; i++, left -= perRoom) rooms.push({ name: `${prefix}-a${k}-${i}`, humans: Math.min(perRoom, left) });
    return { sweep: 'A', step: k, humans, perRoom, rooms, botsPerTeam: TEAM_SIZE, ...timing };
}
/** Sweep B step k: one room, one human, `bots` server bots (bts = bots / 2 a side, the human taking one place). */
export function stepB(prefix, k, bots, timing) {
    const bts = Math.max(1, Math.round(bots / 2));
    return { sweep: 'B', step: k, humans: 1, perRoom: 1, rooms: [{ name: `${prefix}-b${k}-0`, humans: 1, bts }], botsPerTeam: bts, bots, ...timing };
}
/** The confirmation hold: Sweep A's layout at one load, measured for minutes. */
export function stepHold(prefix, humans, perRoom, timing) {
    const s = stepA(prefix, 1, humans, perRoom, timing);
    return { ...s, sweep: 'hold', rooms: s.rooms.map((r, i) => ({ ...r, name: `${prefix}-h1-${i}` })) };
}

/** GET /rooms: null when every room with players is the swarm's, else a short reason (no names, no address). */
export async function foreignPlayers(httpOrigin, prefix) {
    try {
        const r = await fetch(`${httpOrigin}/rooms`, { signal: AbortSignal.timeout(10000) });
        const list = (await r.json()).rooms ?? [];
        const busy = list.filter(x => x.players > 0 && !String(x.room).startsWith(prefix));
        return busy.length ? `${busy.reduce((n, x) => n + x.players, 0)} player(s) in ${busy.length} room(s) that are not the swarm's` : null;
    } catch (e) {
        return `could not read /rooms (${e?.name ?? 'error'})`;
    }
}

/**
 * Run steps against a server. opts { url, origin, manifest, procs, prefix, benchUrl, writer, stopWhenSnapP99Ms, say, redact,
 * signal, hooks: { measureStart(step), measureEnd(step) } }. Each step { sweep, step, humans, perRoom, rooms, botsPerTeam,
 * warmupS, measureS, cooldownS }. → { stopped: reason | null, steps: [{ step, snapGapP99Ms }] }.
 */
export async function runSteps(steps, opts) {
    const { url, origin, manifest, procs, prefix, benchUrl, writer, stopWhenSnapP99Ms = Infinity, say = () => {}, signal, hooks = {} } = opts;
    const httpOrigin = httpOriginOf(url);
    const done = [];
    let phase = null, cur = null, workers = [], bucket = null, measureGaps = [], stopped = null;
    let live = { clients: new Map(), rooms: new Map(), worlds: new Map() }; // each worker's latest counts (this step)
    const pause = ms => sleep(ms, undefined, { signal }).catch(() => {});
    const newBucket = () => ({ ...freshStats(), reports: 0, elu: 0 });
    const fold = (wid, s) => {
        if (!bucket) return;
        for (const k of ['rejects', 'corrects', 'closes', 'reconnects', 'refused', 'bytesIn', 'botHits', 'downs', 'snaps', 'botMoves', 'uploads', 'uploadFails', 'worldBad']) bucket[k] += s[k];
        for (const v of s.gaps) bucket.gaps.push(v);
        for (const v of s.rtts) bucket.rtts.push(v);
        if (phase === 'measure') for (const v of s.gaps) measureGaps.push(v);
        bucket.snapBots = Math.max(bucket.snapBots, s.snapBots);
        live.clients.set(wid, s.clients); live.rooms.set(wid, s.rooms); live.worlds.set(wid, s.worldsReady);
        bucket.elu = Math.max(bucket.elu, s.elu);
        bucket.reports++;
    };
    const flush = () => {
        if (!bucket || !cur || !bucket.reports) return; // no worker has reported since the last row
        const b = bucket, sum = m => [...m.values()].reduce((a, v) => a + v, 0);
        bucket = newBucket();
        writer.write({ kind: 'swarm', t: Date.now(), sweep: cur.sweep, step: cur.step, phase, clients: sum(live.clients), rooms: sum(live.rooms),
            snapGapP50Ms: r2(nearestRank(b.gaps, 50)), snapGapP99Ms: r2(nearestRank(b.gaps, 99)), snapGapMaxMs: r2(b.gaps.length ? Math.max(...b.gaps) : null),
            rttP50Ms: r2(nearestRank(b.rtts, 50)), rttP99Ms: r2(nearestRank(b.rtts, 99)), rejects: b.rejects, corrects: b.corrects, closes: b.closes,
            reconnects: b.reconnects, refused: b.refused, bytesIn: b.bytesIn, botHits: b.botHits, downs: b.downs, snapBots: b.snapBots, botMoves: b.botMoves,
            worldsReady: sum(live.worlds), uploadFails: b.uploadFails, genEluMax: r2(b.elu) });
    };
    const marker = (event, extra = {}) => writer.write({ kind: 'marker', t: Date.now(), sweep: cur.sweep, step: cur.step, phase, event,
        humans: cur.humans, perRoom: cur.perRoom, rooms: cur.rooms.length, botsPerTeam: cur.botsPerTeam, ...(cur.bots ? { bots: cur.bots } : {}), ...extra });

    // GET /bench every 2 s into the same file (deduplicated by t)
    const seen = new Set();
    let since = Date.now() - 1000, polling = null;
    const poll = async () => {
        if (!benchUrl) return;
        try {
            const u = new URL(benchUrl); u.searchParams.set('since', String(since));
            const r = await fetch(u, { signal: AbortSignal.timeout(5000) });
            if (!r.ok) return;
            for (const row of (await r.json()).rows ?? []) {
                if (row?.kind !== 'server' || seen.has(row.t)) continue;
                seen.add(row.t); since = Math.max(since, row.t);
                writer.write(row);
            }
        } catch { /* the next poll tries again */ }
    };
    if (benchUrl) { await poll(); polling = setInterval(poll, 2000); }
    const rowTimer = setInterval(flush, 1000);

    const startWorkers = step => {
        const n = Math.max(1, Math.min(procs, step.rooms.length)), parts = Array.from({ length: n }, () => []);
        step.rooms.forEach((r, i) => parts[i % n].push(r));
        let base = 1;
        return Promise.all(parts.map((rooms, wid) => new Promise(ready => {
            const w = fork(SELF, ['--worker'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
            w.on('message', m => { if (m?.type === 'stats') fold(wid, m); else if (m?.type === 'ready') ready(); else if (m?.type === 'stopped') w.stopped?.(); });
            w.on('exit', () => { w.exited = true; w.stopped?.(); ready(); });
            w.send({ cmd: 'start', url, origin, manifest, rooms, base });
            base += rooms.reduce((a, r) => a + r.humans, 0);
            workers.push(w);
        })));
    };
    const stopWorkers = async () => {
        await Promise.all(workers.map(w => new Promise(r => {
            if (w.exited) { r(); return; }
            const t = setTimeout(() => { w.kill(); r(); }, 5000);
            w.stopped = () => { clearTimeout(t); r(); };
            try { w.send({ cmd: 'stop' }); } catch { clearTimeout(t); r(); }
        })));
        workers = [];
    };

    try {
        for (const step of steps) {
            if (signal?.aborted) { stopped = 'interrupted'; break; }
            const busy = await foreignPlayers(httpOrigin, prefix);
            if (busy) { stopped = `not loading the server: ${busy}`; say(`STOP before ${step.sweep}${step.step}: ${stopped}`); break; }
            cur = step; measureGaps = []; live = { clients: new Map(), rooms: new Map(), worlds: new Map() };
            say(`step ${step.sweep}${step.step}: ${step.humans} human(s) in ${step.rooms.length} room(s)${step.sweep === 'B' ? `, ${step.botsPerTeam} a side` : ''} — warm-up ${step.warmupS} s, measure ${step.measureS} s`);
            phase = 'warmup'; marker('start'); bucket = newBucket();
            await startWorkers(step);
            await pause(step.warmupS * 1000);
            flush(); marker('end');
            phase = 'measure'; marker('start');
            await hooks.measureStart?.(step);
            await pause(step.measureS * 1000);
            flush(); await hooks.measureEnd?.(step);
            marker('end');
            phase = 'cooldown'; marker('start');
            await stopWorkers();
            flush(); bucket = null;
            await pause(step.cooldownS * 1000);
            marker('end');
            const p99 = r2(nearestRank(measureGaps, 99));
            done.push({ sweep: step.sweep, step: step.step, snapGapP99Ms: p99 });
            say(`  measured: SNAP inter-arrival p99 ${p99 ?? '—'} ms`);
            if (p99 !== null && p99 > stopWhenSnapP99Ms) { stopped = `SNAP p99 ${p99} ms > ${stopWhenSnapP99Ms} ms after step ${step.sweep}${step.step}`; say(`STOP: ${stopped}`); break; }
        }
    } finally {
        await stopWorkers();
        clearInterval(rowTimer);
        clearInterval(polling);
        await poll();
        cur = null;
    }
    return { stopped, steps: done };
}

// --- Smoke and cap probe ------------------------------------------------------------------------------------------
/** Open one socket with `origin`; → the HTTP status of the refusal, 101 when it opened, or 0 on a network error. */
function openStatus(url, origin, ms = 10000) {
    return new Promise(done => {
        const ws = new WebSocket(url, { origin, perMessageDeflate: false });
        const t = setTimeout(() => { ws.terminate(); done({ code: 0, ws: null }); }, ms);
        ws.on('unexpected-response', (req, res) => { clearTimeout(t); done({ code: res.statusCode, ws: null }); req.destroy(); });
        ws.on('open', () => { clearTimeout(t); done({ code: 101, ws }); });
        ws.on('error', () => { clearTimeout(t); done({ code: 0, ws: null }); });
    });
}

async function smoke({ url, origin, fixture, prefix, seconds, check }) {
    const refused = await openStatus(url, 'https://example.invalid');
    refused.ws?.close();
    check('smokeOriginRefused', refused.code === 403, { status: refused.code });
    const stats = freshStats();
    const k = createClient({ url, origin, fixture, httpOrigin: httpOriginOf(url), stats }, { room: `${prefix}-smoke`, name: 'swarm-smoke' });
    k.start();
    let welcomedAt = null;
    for (const end = Date.now() + 15000; Date.now() < end && !k.state.welcomed && !k.state.rejected; await sleep(50));
    if (k.state.welcomed) welcomedAt = performance.now();
    check('smokeOnline', k.state.welcomed, k.state.rejected ? { reject: k.state.rejected } : '');
    const snaps0 = stats.snaps, positions = new Map();
    let moved = 0, maxBots = 0;
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(500)) {
        for (const b of k.state.bots) {
            const prev = positions.get(b[0]);
            if (prev && (prev[0] !== b[1] || prev[2] !== b[3])) moved++;
            positions.set(b[0], [b[1], b[2], b[3]]);
        }
        maxBots = Math.max(maxBots, k.state.bots.length);
    }
    const rate = welcomedAt === null ? 0 : (stats.snaps - snaps0) / ((performance.now() - welcomedAt) / 1000);
    check('smokeWorldReady', k.state.worldReady, { uploads: stats.uploads, uploadFails: stats.uploadFails });
    check('smokeSnapRate', rate >= 15, { snapsPerS: r2(rate) });
    check('smokeBotsMove', maxBots > 0 && moved > 0, { bots: maxBots, moved });
    k.stop();
}

async function probeCap({ url, origin, n, expect, check }) {
    const results = await Promise.all(Array.from({ length: n }, () => openStatus(url, origin)));
    const opened = results.filter(r => r.code === 101).length, tooMany = results.filter(r => r.code === 429).length;
    for (const r of results) r.ws?.close();
    check('probeCap', opened === expect, { opened, refused429: tooMany, other: n - opened - tooMany, expected: expect });
}

// --- Self-test: in-process server, short sweeps ------------------------------------------------------------------
async function selfTest({ withReport }) {
    const { startMpServer } = await import('../server/server.mjs');
    let failures = 0;
    const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };
    const benchRows = [];
    const srv = await startMpServer({ port: 0, log: () => {}, bench: row => benchRows.push(row), benchTeamSize: 20, maxRooms: 50 });
    const url = `ws://127.0.0.1:${srv.port}/`, benchUrl = `http://127.0.0.1:${srv.port}/bench`;
    const redact = makeRedactor([url, benchUrl]);
    const dir = mkdtempSync(join(tmpdir(), 'vp-swarm-')), out = join(dir, 'swarm.ndjson');
    const writer = openWriter(out, redact);
    const prefix = 'swarm', seen = { worlds: [], bots: [] };
    const hooks = {
        measureStart: step => {
            for (const r of step.rooms) {
                const room = srv.debugRoom(`tdm:${r.name}`);
                seen.worlds.push({ room: r.name, ready: !!room?.world.ready });
                seen.bots.push({ room: r.name, bts: r.bts ?? null, bots: room?.sim?.bots.size ?? 0 });
            }
        },
    };
    const steps = [
        stepA(prefix, 1, 4, 2, { warmupS: 2, measureS: 8, cooldownS: 1 }),
        stepB(prefix, 1, 10, { warmupS: 2, measureS: 5, cooldownS: 1 }),
        stepB(prefix, 2, 20, { warmupS: 2, measureS: 5, cooldownS: 1 }),
        stepHold(prefix, 4, 2, { warmupS: 2, measureS: 0.2 * 60, cooldownS: 1 }),
    ];
    const res = await runSteps(steps, { url, origin: DEFAULT_ORIGIN, manifest: DEFAULT_MANIFEST, procs: 2, prefix, benchUrl, writer, hooks, say: () => {} });
    await writer.close();
    const text = readFileSync(out, 'utf8'), rows = text.trim().split('\n').map(l => JSON.parse(l));
    const swarm = rows.filter(r => r.kind === 'swarm'), markers = rows.filter(r => r.kind === 'marker'), server = rows.filter(r => r.kind === 'server');
    const window = (sweep, step, ph = 'measure') => {
        const s = markers.find(m => m.sweep === sweep && m.step === step && m.phase === ph && m.event === 'start');
        const e = markers.find(m => m.sweep === sweep && m.step === step && m.phase === ph && m.event === 'end');
        return s && e ? [s.t, e.t] : null;
    };
    const measureRows = swarm.filter(r => r.phase === 'measure');

    check('swarmAllWelcomed', res.stopped === null && swarm.every(r => r.rejects === 0)
        && steps.every(s => measureRows.filter(r => r.sweep === s.sweep && r.step === s.step).every(r => r.clients === s.humans)),
    { stopped: res.stopped, rejects: swarm.reduce((n, r) => n + r.rejects, 0) });
    check('swarmWorldsReady', seen.worlds.length === 6 && seen.worlds.every(w => w.ready), seen.worlds.filter(w => !w.ready));
    check('swarmBotsFly', seen.bots.every(b => b.bots > 0) && measureRows.some(r => r.snapBots > 0 && r.botMoves > 0)
        && measureRows.every(r => r.snapBots > 0), { maxBots: Math.max(0, ...measureRows.map(r => r.snapBots)), moves: measureRows.reduce((n, r) => n + r.botMoves, 0) });
    const b2 = seen.bots.find(b => b.bts === 10), b2key = `tdm:${steps[2].rooms[0].name}`;
    const b2rows = benchRows.filter(r => r.perRoom.some(p => p.key === b2key && p.bots === 19));
    check('swarmSweepBBots', b2?.bots === 19 && b2rows.length > 0, { atMeasure: b2?.bots, benchRows: b2rows.length });
    const phases = ['warmup', 'measure', 'cooldown'];
    check('swarmMarkers', steps.every(s => phases.every(ph => window(s.sweep, s.step, ph))) && markers.length === steps.length * phases.length * 2, { markers: markers.length });
    check('swarmMetrics', measureRows.length >= 25 && measureRows.every(r => Number.isFinite(r.snapGapP99Ms) && Number.isFinite(r.genEluMax)),
        { rows: measureRows.length, p99: measureRows.map(r => r.snapGapP99Ms).slice(0, 6) });
    const wa = window('A', 1);
    const aServer = wa ? server.filter(r => r.t >= wa[0] && r.t < wa[1]) : [];
    check('swarmServerRows', aServer.length >= 5 && aServer.every(r => r.rooms >= 2), { rows: aServer.length, rooms: aServer.map(r => r.rooms) });
    check('swarmRedacted', !text.includes('127.0.0.1') && !text.includes(`:${srv.port}`) && rows.length > 0, { bytes: text.length });
    if (withReport) {
        const { buildReport } = await import('../scripts/bench-report.mjs');
        const rep = buildReport({ rows, piHealth: [], simBench: [], uploadMbit: null, ramBudgetMb: null, allowNoHold: true });
        const judged = rep.steps.filter(s => typeof s.verdict === 'string' && s.verdict.length > 0);
        check('swarmReportRuns', judged.length >= 1, judged.map(s => `${s.sweep}${s.step}: ${s.verdict}`));
    }
    await srv.close();
    rmSync(dir, { recursive: true, force: true });
    console.log(failures ? `${failures} swarm self-test check(s) failed` : 'all swarm self-test checks passed');
    return failures ? 1 : 0;
}

// --- CLI ----------------------------------------------------------------------------------------------------------
async function main() {
    let opt;
    try {
        ({ values: opt } = parseArgs({ options: {
            url: { type: 'string' }, origin: { type: 'string', default: DEFAULT_ORIGIN }, manifest: { type: 'string', default: DEFAULT_MANIFEST },
            humans: { type: 'string' }, bots: { type: 'string' }, 'per-room': { type: 'string', default: '2' }, 'step-min': { type: 'string', default: '4' },
            'warmup-s': { type: 'string', default: '60' }, 'cooldown-s': { type: 'string', default: '30' }, 'hold-min': { type: 'string', default: '0' },
            procs: { type: 'string' }, 'room-prefix': { type: 'string', default: 'swarm' }, 'bench-url': { type: 'string' },
            'poll-only': { type: 'boolean', default: false }, 'duration-min': { type: 'string' }, 'stop-when-snap-p99-ms': { type: 'string', default: '150' },
            out: { type: 'string' }, smoke: { type: 'boolean', default: false }, 'smoke-s': { type: 'string', default: '30' },
            'probe-cap': { type: 'string' }, 'expect-cap': { type: 'string' }, 'self-test': { type: 'boolean', default: false },
            report: { type: 'boolean', default: false }, worker: { type: 'boolean', default: false },
        } }));
    } catch (e) {
        console.error(String(e?.message ?? e).replace(/(--(?:url|bench-url)\S*\s*)\S+/g, '$1<server>'));
        console.error(USAGE);
        return 1;
    }
    if (opt.worker) { await workerMain(); return null; }
    if (opt['self-test']) return selfTest({ withReport: opt.report });

    const fail = msg => { console.error(msg); console.error(USAGE); return 1; };
    const redact = makeRedactor([opt.url, opt['bench-url']]);
    const say = line => console.log(redact(line));
    const num = (k, min = 0) => { const v = Number(opt[k]); return Number.isFinite(v) && v >= min ? v : NaN; };
    const list = k => (opt[k] ?? '').split(',').map(s => Number(s.trim())).filter(v => Number.isInteger(v) && v > 0);

    if (opt['poll-only']) {
        if (!opt['bench-url'] || !opt.out) return fail('--poll-only needs --bench-url and --out');
        const writer = openWriter(resolve(opt.out), redact), ac = new AbortController();
        process.once('SIGINT', () => ac.abort());
        const minutes = opt['duration-min'] === undefined ? Infinity : num('duration-min');
        say(`polling <server>/bench every 2 s${Number.isFinite(minutes) ? ` for ${minutes} min` : ' until Ctrl+C'}`);
        const seen = new Set();
        let since = Date.now() - 1000, n = 0;
        for (const end = Date.now() + minutes * 60000; Date.now() < end && !ac.signal.aborted; await sleep(2000, undefined, { signal: ac.signal }).catch(() => {})) {
            try {
                const u = new URL(opt['bench-url']); u.searchParams.set('since', String(since));
                const r = await fetch(u, { signal: AbortSignal.timeout(5000) });
                if (r.ok) for (const row of (await r.json()).rows ?? []) if (row?.kind === 'server' && !seen.has(row.t)) { seen.add(row.t); since = Math.max(since, row.t); writer.write(row); n++; }
            } catch { /* try again */ }
        }
        await writer.close();
        say(`${n} server rows written`);
        return 0;
    }

    if (!opt.url) return fail('--url is required: the swarm has no default target (point it at your own server only)');
    if (!/^wss?:\/\//i.test(opt.url) || !URL.canParse(opt.url)) return fail('--url must be a ws:// or wss:// address');
    if (opt['bench-url'] && (!/^https?:\/\//i.test(opt['bench-url']) || !URL.canParse(opt['bench-url']))) return fail('--bench-url must be an http(s):// address');
    const prefix = opt['room-prefix'];
    if (!/^[a-z0-9_-]{1,12}$/.test(prefix)) return fail('--room-prefix: 1-12 characters a-z 0-9 _ -');
    let fixture;
    try { fixture = loadFixture(opt.manifest); } catch (e) { return fail(`--manifest: cannot read ${opt.manifest} (${e?.code ?? e?.name ?? 'error'})`); }

    let failures = 0;
    const check = (name, ok, info = '') => { console.log(redact(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`)); if (!ok) failures++; };
    if (opt.smoke) {
        await smoke({ url: opt.url, origin: opt.origin, fixture, prefix, seconds: num('smoke-s', 1) || 30, check });
        return failures ? 1 : 0;
    }
    if (opt['probe-cap'] !== undefined) {
        const n = num('probe-cap', 1), expect = num('expect-cap', 0);
        if (!Number.isInteger(n) || !Number.isInteger(expect)) return fail('--probe-cap N needs --expect-cap M (whole numbers)');
        await probeCap({ url: opt.url, origin: opt.origin, n, expect, check });
        return failures ? 1 : 0;
    }

    if (!opt.out) return fail('--out <file.ndjson> is required');
    const humans = list('humans'), bots = list('bots'), perRoom = num('per-room', 1), holdMin = num('hold-min'), stepMin = num('step-min');
    const warmupS = num('warmup-s'), cooldownS = num('cooldown-s'), stopAt = num('stop-when-snap-p99-ms');
    const procs = opt.procs === undefined ? Math.max(1, availableParallelism() - 1) : num('procs', 1);
    if ([perRoom, holdMin, stepMin, warmupS, cooldownS, stopAt, procs].some(Number.isNaN)) return fail('numeric options must be numbers ≥ their minimum');
    if (!Number.isInteger(perRoom) || perRoom > LIMITS.maxPlayers) return fail(`--per-room must be a whole number 1..${LIMITS.maxPlayers}`);
    if (!!humans.length === !!bots.length) return fail('give exactly one of --humans (Sweep A) or --bots (Sweep B)');
    const timing = { warmupS, measureS: stepMin * 60, cooldownS };
    let steps;
    if (holdMin > 0) {
        if (humans.length !== 1) return fail('--hold-min runs one load: give a single --humans value');
        steps = [stepHold(prefix, humans[0], perRoom, { ...timing, measureS: holdMin * 60 })];
    } else if (bots.length) steps = bots.map((b, i) => stepB(prefix, i + 1, b, timing));
    else steps = humans.map((h, i) => stepA(prefix, i + 1, h, perRoom, timing));

    const writer = openWriter(resolve(opt.out), redact), ac = new AbortController();
    process.once('SIGINT', () => { say('interrupted: stopping the clients'); ac.abort(); });
    say(`swarm against <server>: ${steps.length} step(s), ${procs} worker process(es)${opt['bench-url'] ? ', polling <server>/bench' : ''}`);
    const res = await runSteps(steps, { url: opt.url, origin: opt.origin, manifest: opt.manifest, procs, prefix, benchUrl: opt['bench-url'], writer,
        stopWhenSnapP99Ms: stopAt, say, signal: ac.signal });
    await writer.close();
    say(res.stopped ? `sweep ended early: ${res.stopped}` : 'sweep complete');
    return res.stopped && !res.stopped.startsWith('SNAP') ? 2 : 0;
}

const code = await main();
if (code !== null) process.exit(code);
