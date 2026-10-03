// Bench mode (CAP-02): how hard the server is working, one NDJSON row a second. Measurement only — never in production
// (server.mjs starts it only with --bench). The capacity swarm and report (tests/swarm.mjs, scripts/bench-report.mjs) read
// these rows; GET /bench?since=<t> serves the recent ones to a direct request (server.mjs).
//
//   {"kind":"server","t":1791054117000,"elu":0.12,"cpu":0.14,"loopP50Ms":10.1,"loopP99Ms":11.3,"loopMaxMs":14.2,
//    "ticks":[1.21,0.98,…],"tickP50Ms":1.02,"tickP99Ms":2.4,"tickMaxMs":2.61,"tickGapMaxMs":53.1,"rssMb":71.3,
//    "heapUsedMb":18.2,"externalMb":2.9,"appOutBytes":48210,"nicTxBytes":61877,"tempC":52.3,"throttled":0,"cpuMHz":2400,
//    "rooms":1,"humans":1,"bots":9,"clients":1,"perRoom":[{"key":"tdm:cap","humans":1,"bots":9,"tickMs":21.5,"outBytes":48210}]}
//
// elu      event-loop utilisation since the last row (0..1); cpu: process user+system time / wall time (may exceed 1)
// loop*    event-loop delay (monitorEventLoopDelay, 10 ms resolution, reset every row)
// ticks    every server tick this second (ms, 2 decimals) with their p50/p99/max; tickGapMaxMs: the largest gap between
//          two tick starts (the 20 Hz setInterval drifts under load — the players feel that), null before two ticks
// *Out*    appOutBytes: what the server sent this second (all rooms); nicTxBytes: the default-route interface's transmit
//          bytes this second (WebSocket, TLS and tunnel overhead included)
// tempC, throttled, cpuMHz   Raspberry Pi health. throttled is the firmware bit field: 0x1 under-voltage, 0x2 ARM
//          frequency capped, 0x4 throttled, 0x8 soft temperature limit (now); 0x10000–0x80000 the same since boot.
// Anything the platform can't tell (no /proc/net/dev, no thermal zone, no throttle source) is null, never 0: the report
// treats an unknown throttle state as a failure (D-01). Rows carry counts and timings only — no host names, addresses or
// user names.
import { createHistogram, monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { createWriteStream, existsSync, readFileSync } from 'node:fs';
import { execFile } from 'node:child_process';

const MB = 1024 * 1024;
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const VCGENCMD = ['/usr/bin/vcgencmd', '/opt/vc/bin/vcgencmd'].find(p => { try { return existsSync(p); } catch { return false; } }) ?? null;
const VCGENCMD_EVERY_MS = 5000;

/** A small text file's trimmed contents, or null (missing, unreadable, another OS). */
function readText(path) {
    try { return readFileSync(path, 'utf8').trim(); } catch { return null; }
}
/** The interface of the default route (/proc/net/route: destination 00000000), or null. */
function defaultIface() {
    const lines = readText('/proc/net/route')?.split('\n').slice(1) ?? [];
    for (const line of lines) {
        const [iface, dest] = line.trim().split(/\s+/);
        if (dest === '00000000' && iface) return iface;
    }
    return null;
}
/** Bytes transmitted so far on `iface` (/proc/net/dev), or null. */
function txBytes(iface) {
    if (!iface) return null;
    for (const line of readText('/proc/net/dev')?.split('\n') ?? []) {
        const at = line.indexOf(':');
        if (at < 0 || line.slice(0, at).trim() !== iface) continue;
        const n = Number(line.slice(at + 1).trim().split(/\s+/)[8]); // 8 receive fields, then tx bytes
        return Number.isFinite(n) ? n : null;
    }
    return null;
}
function tempC() {
    const n = Number(readText('/sys/class/thermal/thermal_zone0/temp') ?? NaN);
    return Number.isFinite(n) ? r1(n / 1000) : null;
}
function cpuMHz() {
    const n = Number(readText('/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq') ?? NaN);
    return Number.isFinite(n) ? Math.round(n / 1000) : null;
}
/** The firmware's get_throttled value from sysfs (hex, no 0x), or null. */
function sysfsThrottled() {
    const s = readText('/sys/devices/platform/soc/soc:firmware/get_throttled');
    if (s === null || !/^(0x)?[0-9a-f]+$/i.test(s)) return null;
    return parseInt(s.replace(/^0x/i, ''), 16);
}

/**
 * Start sampling. `sink`: a function (each row), '-' (stdout) or a file path (appended; its directory must exist).
 * `sample()` returns { rooms, humans, bots, clients, perRoom: [{ key, humans, bots }] } — the server's own counts.
 * Returns { recordTick(ms, startedAt), recordRoom(key, ms), addRoomBytes(key, n), rows(since), stop() }.
 */
export function startBench({ sink = null, intervalMs = 1000, sample = () => ({ rooms: 0, humans: 0, bots: 0, clients: 0, perRoom: [] }), ringSize = 600 } = {}) {
    let write = () => {}, stream = null;
    if (typeof sink === 'function') write = row => sink(row);
    else if (sink === '-') write = row => process.stdout.write(`${JSON.stringify(row)}\n`);
    else if (typeof sink === 'string' && sink) {
        try {
            stream = createWriteStream(sink, { flags: 'a' });
            stream.on('error', e => { console.warn(`bench: can't write ${sink} (${e.message}) — rows kept for GET /bench only`); stream = null; });
            write = row => stream?.write(`${JSON.stringify(row)}\n`);
        } catch (e) { console.warn(`bench: can't open ${sink} (${e.message}) — rows kept for GET /bench only`); }
    }

    const tickHist = createHistogram(); // µs, this second
    const loop = monitorEventLoopDelay({ resolution: 10 });
    loop.enable();
    let ticks = [], gapMax = null, lastTickStart = null, appOut = 0;
    const roomMs = new Map(), roomBytes = new Map();
    const ring = [];

    let iface = defaultIface(), lastTx = txBytes(iface);
    let throttleCache = null, vcAt = -Infinity, vcBusy = false;
    function throttled() {
        const s = sysfsThrottled();
        if (s !== null) return s;
        if (!VCGENCMD) return null;
        const now = Date.now();
        if (!vcBusy && now - vcAt >= VCGENCMD_EVERY_MS) { // async, at most every 5 s; the row gets the last answer
            vcBusy = true; vcAt = now;
            execFile(VCGENCMD, ['get_throttled'], { timeout: 2000 }, (err, out) => {
                vcBusy = false;
                const m = !err && /throttled=(0x[0-9a-f]+)/i.exec(String(out));
                throttleCache = m ? parseInt(m[1], 16) : null;
            });
        }
        return throttleCache;
    }

    let prevElu = performance.eventLoopUtilization(), prevCpu = process.cpuUsage(), prevWall = performance.now();
    function row() {
        const elu = performance.eventLoopUtilization(), nowWall = performance.now();
        const cpu = process.cpuUsage(prevCpu), wallUs = Math.max(1, (nowWall - prevWall) * 1000);
        const mem = process.memoryUsage();
        if (!iface) { iface = defaultIface(); lastTx = txBytes(iface); }
        const tx = txBytes(iface), nicTxBytes = tx !== null && lastTx !== null && tx >= lastTx ? tx - lastTx : null;
        lastTx = tx;
        const s = sample();
        const pct = (h, p, div) => (h.count ? r2(h.percentile(p) / div) : 0);
        const r = {
            kind: 'server', t: Date.now(),
            elu: r3(performance.eventLoopUtilization(elu, prevElu).utilization), cpu: r3((cpu.user + cpu.system) / wallUs),
            loopP50Ms: pct(loop, 50, 1e6), loopP99Ms: pct(loop, 99, 1e6), loopMaxMs: loop.count ? r2(loop.max / 1e6) : 0,
            ticks, tickP50Ms: pct(tickHist, 50, 1000), tickP99Ms: pct(tickHist, 99, 1000), tickMaxMs: tickHist.count ? r2(tickHist.max / 1000) : 0,
            tickGapMaxMs: gapMax === null ? null : r2(gapMax),
            rssMb: r1(mem.rss / MB), heapUsedMb: r1(mem.heapUsed / MB), externalMb: r1(mem.external / MB),
            appOutBytes: appOut, nicTxBytes, tempC: tempC(), throttled: throttled(), cpuMHz: cpuMHz(),
            rooms: s.rooms, humans: s.humans, bots: s.bots, clients: s.clients,
            perRoom: (s.perRoom ?? []).map(p => ({ key: p.key, humans: p.humans, bots: p.bots, tickMs: r2(roomMs.get(p.key) ?? 0), outBytes: roomBytes.get(p.key) ?? 0 })),
        };
        prevElu = elu; prevCpu = process.cpuUsage(); prevWall = nowWall;
        loop.reset(); tickHist.reset();
        ticks = []; gapMax = null; appOut = 0; roomMs.clear(); roomBytes.clear();
        return r;
    }

    const timer = setInterval(() => {
        const r = row();
        ring.push(r);
        if (ring.length > ringSize) ring.shift();
        try { write(r); } catch (e) { console.warn('bench:', e.message); }
    }, intervalMs);
    timer.unref(); // never keeps the process alive on its own

    return {
        /** One server tick took `ms`; it started at `startedAt` (performance.now()). */
        recordTick(ms, startedAt) {
            ticks.push(r2(ms));
            tickHist.record(Math.max(1, Math.round(ms * 1000)));
            if (lastTickStart !== null) gapMax = Math.max(gapMax ?? 0, startedAt - lastTickStart);
            lastTickStart = startedAt;
        },
        /** Room `key`'s share of a tick (ms). */
        recordRoom(key, ms) { roomMs.set(key, (roomMs.get(key) ?? 0) + ms); },
        /** `n` bytes sent to a client of room `key` (undefined: not in a room yet). */
        addRoomBytes(key, n) {
            appOut += n;
            if (key !== undefined && key !== null) roomBytes.set(key, (roomBytes.get(key) ?? 0) + n);
        },
        /** The rows kept (the last ringSize) written after `since` (ms epoch). */
        rows: (since = 0) => ring.filter(r => r.t > since),
        stop() { clearInterval(timer); loop.disable(); stream?.end(); stream = null; },
    };
}
