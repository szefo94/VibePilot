// Capacity report (CAP-03, CAP-04): turns swarm and server bench runs (tests/swarm.mjs NDJSON, server --bench rows,
// pi-health.log, sim-bench JSON) into D-01 verdicts per step, D-03 per-room / per-human / per-bot costs, the caps and the
// 2/4/8/16 GB VPS table. It refuses to guess: caps come only from a 15-minute hold that held, a generator-bound or
// no-data step is 'invalid' (never 'held'), and projections are labelled as estimates.
//
//   node scripts/bench-report.mjs --in a.ndjson,b.ndjson,hold.ndjson --pi-health pi-health.log \
//        --sim-bench pi=pi.json,pc=pc.json,x86=cx33.json,arm=cax11.json --upload-mbit 40 --ram-budget-mb 3000 --out <dir>
//   node scripts/bench-report.mjs --in a.ndjson --out <dir> --allow-no-hold     # partial data, e.g. to pick the hold load
//   node scripts/bench-report.mjs --self-test
//
// Options:
//   --in FILES          comma list of NDJSON files (marker, swarm and server rows; server rows deduplicated by t)
//   --pi-health FILE    server/deploy/pi-health.sh output (throttle bits, temperature) merged by time (±2 s)
//   --sim-bench LIST    comma list of [label=]file from `node tests/sim-bench.mjs --json`; labels pi, pc, x86 (CX33), arm (CAX11)
//                       (without a label the file name decides: pi / pc / cx / cax|arm)
//   --upload-mbit N     measured home upload (iperf3 from the Pi), for the bandwidth limit
//   --ram-budget-mb N   memory the server may use on the Pi, for the RAM limit
//   --allow-no-hold     exit 0 even without a held 15-minute hold (caps are still never written)
//   --out DIR           writes capacity-report.md and capacity-report.json (default: print the Markdown)
//   --self-test         the behaviour checks on synthetic rows (PASS/FAIL lines)
//
// Exit codes: 0 report written · 2 no held ≥ 15-minute hold (no caps; unless --allow-no-hold) · 1 bad input or a self-test failure.
// The server is always shown as '<server>': the report never carries an address.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { LIMITS } from '../src/net/protocol.js';

/** D-01: a step held when the p99 of every tick in its measure window is ≤ this (half a 20 Hz tick). */
export const TICK_P99_MAX_MS = 25;
/** D-01: …and the window's mean event-loop utilisation is ≤ this. */
export const ELU_MAX = 0.70;
/** A swarm worker busier than this makes the step 'invalid (generator-bound)': the clients, not the server, were the limit. */
export const GEN_ELU_MAX = 0.70;
/** Firmware get_throttled bits that mean "now": under-voltage, frequency capped, throttled, soft temperature limit. */
export const THROTTLE_NOW_MASK = 0xF;
/** Caps come only from a hold at least this long (D-01, CAP-03). */
export const HOLD_MIN_MINUTES = 15;
/** Headroom on the measured limits: CPU (rooms at the held hold), bandwidth (measured upload). */
export const CPU_HEADROOM = 0.8, BW_HEADROOM = 0.7;
/** RAM a VPS's operating system keeps (MB). */
export const OS_RESERVE_MB = 512;
/** Server and swarm rows needed for at least this share of a window's seconds, or the step is 'invalid (no data)'. */
export const DATA_COVERAGE = 0.8;
/** Throttle readings (server rows or pi-health samples) this close in time count for a server row. */
export const THROTTLE_MATCH_MS = 2000;
/** Generic VPS tiers: RAM and vCPU (the 2 GB tier is an estimate with 1 vCPU, RESEARCH A11). */
export const VPS_TIERS = Object.freeze([{ gb: 2, vcpu: 1 }, { gb: 4, vcpu: 2 }, { gb: 8, vcpu: 4 }, { gb: 16, vcpu: 8 }]);
const PORT_MBIT = 1000;                 // a VPS's network port: far above the need
const GB_MONTH_PER_KBIT = 0.324;        // 1 kbit/s for 30 days = 0.324 GB

const r2 = v => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 100) / 100);

/** Nearest-rank percentile (p in 0..100): the ⌈p/100 · n⌉-th smallest value; null for an empty list. */
export function nearestRankP(values, p) {
    const s = values.filter(Number.isFinite).sort((a, b) => a - b);
    if (!s.length) return null;
    return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p / 100 * s.length) - 1))];
}

/**
 * Least squares line through points [[x, y], …] → { slope, intercept, n, quad } (quad: the x² coefficient of a quadratic
 * fit, for the curvature note; null with fewer than three distinct x). slope / intercept null with fewer than two distinct x.
 */
export function fitLine(points) {
    const pts = points.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    const n = pts.length, xs = new Set(pts.map(p => p[0]));
    if (n < 2 || xs.size < 2) return { slope: null, intercept: null, n, quad: null };
    const mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
    let sxx = 0, sxy = 0;
    for (const [x, y] of pts) { sxx += (x - mx) ** 2; sxy += (x - mx) * (y - my); }
    const slope = sxy / sxx, intercept = my - slope * mx;
    let quad = null;
    if (xs.size >= 3) { // y = a·u² + b·u + c with u = x − mx (centred for precision)
        let s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0;
        for (const [x, y] of pts) { const u = x - mx; s2 += u * u; s3 += u ** 3; s4 += u ** 4; t0 += y; t1 += u * y; t2 += u * u * y; }
        const M = [[s4, s3, s2], [s3, s2, 0], [s2, 0, n]], v = [t2, t1, t0]; // Σu = 0
        const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
        const D = det(M);
        if (Math.abs(D) > 1e-12) quad = det([[v[0], M[0][1], M[0][2]], [v[1], M[1][1], M[1][2]], [v[2], M[2][1], M[2][2]]]) / D;
    }
    return { slope, intercept, n, quad };
}

// --- Judging one step (D-01) ---------------------------------------------------------------------------------------
const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const maxOf = a => (a.length ? a.reduce((x, y) => (y > x ? y : x), -Infinity) : null);
/** Caps and room counts: floored (a hair of float noise forgiven), never below 0. */
const floorCap = v => (Number.isFinite(v) ? Math.max(0, Math.floor(v + 1e-9)) : null);
/** Sweeps whose rooms must have bots flying in every server row (RESEARCH Pitfall 3). */
const BOT_SWEEPS = new Set(['A', 'B', 'hold']);

/** pi-health samples → a function telling whether a sample with a throttle value lies within ±ms of t (binary search). */
function healthIndex(samples, ms) {
    const ts = samples.filter(s => Number.isFinite(s?.t) && Number.isInteger(s.throttled)).map(s => s.t).sort((a, b) => a - b);
    return t => {
        let lo = 0, hi = ts.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (ts[mid] < t - ms) lo = mid + 1; else hi = mid; }
        return lo < ts.length && ts[lo] <= t + ms;
    };
}

/**
 * One step's verdict over its measure window [marker.start, marker.end):
 *   'invalid (no data)'          server or swarm rows for < DATA_COVERAGE of the seconds, no ticks, or (sweeps A/B/hold) a row without bots
 *   'invalid (generator-bound)'  a swarm worker's ELU above GEN_ELU_MAX
 *   'invalid (clients dropped)'  a REJECT or a close during the window
 *   'broke (<rules>)'            tick p99 (nearest rank over every tick) > TICK_P99_MAX_MS · mean ELU > ELU_MAX ·
 *                                a THROTTLE_NOW_MASK bit (server rows or pi-health samples) · throttle unknown for a row
 *   'held'                       none of the above
 * → { verdict, reasons, stats }.
 */
export function judgeStep({ serverRows = [], swarmRows = [], piHealth = [], marker }) {
    const win = r => Number.isFinite(r?.t) && r.t >= marker.start && r.t < marker.end;
    const srv = [], seen = new Set();
    for (const r of serverRows) if ((r.kind === undefined || r.kind === 'server') && win(r) && !seen.has(r.t)) { seen.add(r.t); srv.push(r); }
    const sw = swarmRows.filter(r => win(r) && (r.sweep === undefined || (r.sweep === marker.sweep && r.step === marker.step)) && (r.phase === undefined || r.phase === 'measure'));
    const health = piHealth.filter(s => Number.isFinite(s?.t));
    const known = healthIndex(health, THROTTLE_MATCH_MS);
    const seconds = (marker.end - marker.start) / 1000, need = Math.max(1, Math.floor(seconds * DATA_COVERAGE));
    const ticks = srv.flatMap(r => (Array.isArray(r.ticks) ? r.ticks.filter(Number.isFinite) : []));
    const elus = srv.map(r => r.elu).filter(Number.isFinite);
    const nums = k => srv.map(r => r[k]).filter(Number.isFinite), swNums = k => sw.map(r => r[k]).filter(Number.isFinite);
    let bits = 0, unknown = 0, seenBits = false;
    for (const r of srv) {
        if (Number.isInteger(r.throttled)) { bits |= r.throttled; seenBits = true; } else if (!known(r.t)) unknown++;
    }
    for (const s of health) if (win(s) && Number.isInteger(s.throttled)) { bits |= s.throttled; seenBits = true; }
    const nic = nums('nicTxBytes'), cpu = nums('cpu'), botsList = nums('bots');
    const stats = {
        seconds, serverRows: srv.length, swarmRows: sw.length,
        bots: maxOf(botsList), botsMean: mean(botsList),
        eluMean: elus.length ? Math.round(mean(elus) * 1e9) / 1e9 : null, eluP50: nearestRankP(elus, 50), eluP99: nearestRankP(elus, 99),
        tickP50Ms: nearestRankP(ticks, 50), tickP99Ms: nearestRankP(ticks, 99), tickMaxMs: maxOf(ticks), tickMeanMs: mean(ticks), ticks: ticks.length,
        loopP99Ms: nearestRankP(nums('loopP99Ms'), 99), cpuPct: cpu.length ? mean(cpu) * 100 : null, rssMaxMb: maxOf(nums('rssMb')),
        appBytesPerS: mean(nums('appOutBytes')), nicBytesPerS: nic.length ? mean(nic) : null,
        tempMaxC: maxOf([...nums('tempC'), ...health.filter(win).map(s => s.tempC).filter(Number.isFinite)]),
        throttleBits: seenBits ? bits : null, throttleUnknownRows: unknown,
        snapP99WorstMs: maxOf(swNums('snapGapP99Ms')), genEluMax: maxOf(swNums('genEluMax')),
        rejects: swNums('rejects').reduce((a, v) => a + v, 0), closes: swNums('closes').reduce((a, v) => a + v, 0),
    };
    const invalid = why => ({ verdict: `invalid (${why})`, reasons: [why], stats });
    if (srv.length < need || sw.length < need || !ticks.length || !elus.length || (BOT_SWEEPS.has(marker.sweep) && srv.some(r => !(r.bots > 0)))) return invalid('no data');
    if (stats.genEluMax !== null && stats.genEluMax > GEN_ELU_MAX) return invalid('generator-bound');
    if (stats.rejects + stats.closes > 0) return invalid('clients dropped');
    const broke = [];
    if (stats.tickP99Ms > TICK_P99_MAX_MS) broke.push('tick p99');
    if (stats.eluMean > ELU_MAX) broke.push('elu');
    if (bits & THROTTLE_NOW_MASK) broke.push('throttled');
    if (unknown > 0) broke.push('throttle unknown');
    return { verdict: broke.length ? `broke (${broke.join(', ')})` : 'held', reasons: broke, stats };
}

// --- The whole report -----------------------------------------------------------------------------------------------
const SWEEP_GROUP = { A: 0, hold: 0, B: 1 }, SWEEP_RANK = { A: 0, hold: 1, B: 0 };

/** The steps found in the rows: measure start/end marker pairs (per source file, sweep and step) → windows. */
function windowsOf(rows) {
    const open = new Map(), out = [];
    for (const m of rows) {
        if (m.kind !== 'marker' || m.phase !== 'measure') continue;
        const key = `${m.src ?? 0}|${m.sweep}|${m.step}`;
        if (m.event === 'start') open.set(key, m);
        else if (m.event === 'end' && open.has(key)) {
            const s = open.get(key);
            open.delete(key);
            out.push({ sweep: s.sweep, step: s.step, src: s.src ?? 0, start: s.t, end: m.t, humans: s.humans, perRoom: s.perRoom, rooms: s.rooms, botsPerTeam: s.botsPerTeam, bots: s.bots });
        }
    }
    return out;
}

/** The most common value (the smallest on a tie), or null. */
function modeOf(values) {
    const n = new Map();
    for (const v of values) if (v !== undefined && v !== null) n.set(v, (n.get(v) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;
}

/**
 * rows: marker, swarm and server rows (any order; markers and swarm rows may carry src = their file's index).
 * piHealth: [{ t, throttled, tempC, cpuMHz }]. simBench: [{ label: 'pi'|'pc'|'x86'|'arm', result: sim-bench --json }].
 * → { steps, costs, limits (null without a held ≥ HOLD_MIN_MINUTES hold), vps, speedRatios, hosts, notes, … }.
 */
export function buildReport({ rows = [], piHealth = [], simBench = [], uploadMbit = null, ramBudgetMb = null } = {}) {
    const sorted = rows.filter(r => r && Number.isFinite(r.t)).sort((a, b) => a.t - b.t);
    const server = sorted.filter(r => r.kind === 'server'), swarm = sorted.filter(r => r.kind === 'swarm');
    const notes = [];

    const steps = windowsOf(sorted).map(w => {
        const { verdict, reasons, stats } = judgeStep({ serverRows: server, swarmRows: swarm, piHealth, marker: w });
        const measuredBots = stats.botsMean === null ? null : Math.round(stats.botsMean);
        const load = w.sweep === 'B' ? measuredBots ?? w.bots ?? null : w.humans;
        const perRoomBytes = stats.appBytesPerS !== null && w.rooms ? stats.appBytesPerS / w.rooms : null;
        const perRoomNic = stats.nicBytesPerS !== null && w.rooms ? stats.nicBytesPerS / w.rooms : null;
        return {
            label: `${w.sweep}${w.step}`, sweep: w.sweep, step: w.step, src: w.src, start: w.start, end: w.end, minutes: r2((w.end - w.start) / 60000),
            load, humans: w.humans, perRoom: w.perRoom, rooms: w.rooms, botsPerTeam: w.botsPerTeam, bots: stats.bots, botsMean: stats.botsMean,
            verdict, reasons, confirmedBy: null,
            tickP50Ms: r2(stats.tickP50Ms), tickP99Ms: r2(stats.tickP99Ms), tickMaxMs: r2(stats.tickMaxMs), tickMeanMs: stats.tickMeanMs,
            eluMean: stats.eluMean, eluP50: r2(stats.eluP50), eluP99: r2(stats.eluP99), loopP99Ms: r2(stats.loopP99Ms), cpuPct: r2(stats.cpuPct),
            rssMaxMb: stats.rssMaxMb, appBytesPerS: stats.appBytesPerS, nicBytesPerS: stats.nicBytesPerS,
            perRoomAppKbit: r2(perRoomBytes === null ? null : perRoomBytes * 8 / 1000), perRoomNicKbitObserved: r2(perRoomNic === null ? null : perRoomNic * 8 / 1000),
            tempMaxC: stats.tempMaxC, throttleBits: stats.throttleBits, snapP99WorstMs: r2(stats.snapP99WorstMs), genEluMax: r2(stats.genEluMax),
            serverRows: stats.serverRows, swarmRows: stats.swarmRows,
        };
    });
    // Load ascending within a sweep group (A with its holds, then B); for an equal load the hold comes after the step it confirms
    steps.sort((a, b) => (SWEEP_GROUP[a.sweep] ?? 2) - (SWEEP_GROUP[b.sweep] ?? 2) || (a.load ?? 0) - (b.load ?? 0)
        || (SWEEP_RANK[a.sweep] ?? 2) - (SWEEP_RANK[b.sweep] ?? 2) || a.start - b.start);
    for (const h of steps.filter(s => s.sweep === 'hold')) for (const s of steps) if (s.sweep === 'A' && s.load === h.load) s.confirmedBy = h.label;
    if (!steps.length) notes.push('No measure windows found: the input has no measure start/end marker pairs.');

    // Costs (D-03)
    const aSteps = steps.filter(s => s.sweep === 'A' || s.sweep === 'hold');
    const mainPerRoom = modeOf(aSteps.map(s => s.perRoom));
    const heldMain = aSteps.filter(s => s.verdict === 'held' && s.perRoom === mainPerRoom);
    const fit = (xKey, yKey) => fitLine(heldMain.map(s => [s[xKey], s[yKey]]));
    const tickFit = fit('rooms', 'tickMeanMs'), rssFit = fit('rooms', 'rssMaxMb'), nicFit = fit('rooms', 'nicBytesPerS'), appFit = fit('rooms', 'appBytesPerS');
    const nicHumanFit = fit('humans', 'nicBytesPerS'), appHumanFit = fit('humans', 'appBytesPerS');
    const kbit = bytesPerS => (bytesPerS === null ? null : bytesPerS * 8 / 1000);
    let perHumanTickMs = null;
    const wide = aSteps.find(s => s.verdict === 'held' && mainPerRoom !== null && s.perRoom > mainPerRoom);
    if (wide && tickFit.slope !== null) perHumanTickMs = (wide.tickMeanMs - (tickFit.intercept + tickFit.slope * wide.rooms)) / (wide.rooms * (wide.perRoom - mainPerRoom));
    const bSteps = steps.filter(s => s.sweep === 'B' && !s.verdict.startsWith('invalid'));
    const botFit = fitLine(bSteps.map(s => [s.botsMean, s.tickMeanMs * 1000]));
    const costs = {
        mainPerRoom, heldPoints: heldMain.length,
        perRoomTickMs: tickFit.slope, perHumanTickMs, perBotTickUs: botFit.slope, perBotCurvatureUs: botFit.quad, botPoints: bSteps.length,
        perRoomRssMb: rssFit.slope, baselineRssMb: rssFit.intercept,
        perRoomAppKbit: kbit(appFit.slope), perRoomNicKbit: kbit(nicFit.slope), perHumanAppKbit: kbit(appHumanFit.slope), perHumanNicKbit: kbit(nicHumanFit.slope),
    };
    if (heldMain.length < 2) notes.push(`Per-room costs need two held Sweep A steps at ${mainPerRoom ?? '?'} humans a room (have ${heldMain.length}).`);
    if (costs.perRoomNicKbit === null && heldMain.length >= 2) notes.push('No NIC byte counts (nicTxBytes null): the bandwidth limits use none; measure on the Pi.');
    if (bSteps.length < 2) notes.push('The per-bot cost needs two valid Sweep B steps.');
    if (botFit.quad !== null && botFit.slope && Math.abs(botFit.quad) * 40 > 0.1 * Math.abs(botFit.slope)) notes.push('Per-bot cost is visibly non-linear (quadratic term): bots fighting bots grow faster than linearly.');

    // Limits: only from a held hold of at least HOLD_MIN_MINUTES (CAP-03)
    const holds = steps.filter(s => s.sweep === 'hold' && s.verdict === 'held' && (s.end - s.start) >= HOLD_MIN_MINUTES * 60000 - 1000);
    const hold = holds.sort((a, b) => b.load - a.load)[0] ?? null;
    let limits = null;
    if (!hold) notes.push(`No caps: no hold of at least ${HOLD_MIN_MINUTES} minutes held (D-01). Run the hold at the highest load that held.`);
    else {
        const cpuRooms = floorCap(CPU_HEADROOM * hold.rooms);
        const bwRooms = uploadMbit > 0 && costs.perRoomNicKbit > 0 ? floorCap(BW_HEADROOM * uploadMbit * 1000 / costs.perRoomNicKbit) : null;
        const ramRooms = ramBudgetMb > 0 && costs.perRoomRssMb > 0 && Number.isFinite(costs.baselineRssMb) ? floorCap((ramBudgetMb - costs.baselineRssMb) / costs.perRoomRssMb) : null;
        if (bwRooms === null) notes.push('Bandwidth limit not applied: give --upload-mbit and measure NIC bytes on the Pi.');
        if (ramRooms === null) notes.push('RAM limit not applied: give --ram-budget-mb (and two held steps for the per-room RSS).');
        const factors = [['cpu', cpuRooms], ['bandwidth', bwRooms], ['ram', ramRooms]].filter(([, v]) => v !== null);
        const [limitedBy, capacityRooms] = factors.reduce((a, b) => (b[1] < a[1] ? b : a));
        const humanBw = uploadMbit > 0 && costs.perHumanNicKbit > 0 ? floorCap(BW_HEADROOM * uploadMbit * 1000 / costs.perHumanNicKbit) : null;
        const heldB = steps.filter(s => s.sweep === 'B' && s.verdict === 'held' && s.load !== null);
        const maxBotsPerRoom = heldB.length ? Math.max(...heldB.map(s => s.load)) : null;
        const memKnown = costs.perRoomRssMb > 0 && Number.isFinite(costs.baselineRssMb);
        const serviceMemoryMaxMb = memKnown ? Math.ceil(1.5 * (costs.baselineRssMb + capacityRooms * costs.perRoomRssMb) / 50) * 50 : null;
        limits = {
            fromStep: hold.label, holdMinutes: hold.minutes, holdRooms: hold.rooms, holdHumans: hold.humans,
            cpuRooms, bwRooms, ramRooms, capacityRooms, limitedBy,
            maxHumans: Math.min(capacityRooms * LIMITS.maxPlayers, humanBw ?? Infinity),
            maxBotsPerRoom, maxPilotsPerTeam: maxBotsPerRoom === null ? null : Math.min(Math.floor(maxBotsPerRoom / 2), LIMITS.maxPlayers),
            serviceMemoryMaxMb, maxOldSpaceMb: serviceMemoryMaxMb === null ? null : Math.floor(0.75 * serviceMemoryMaxMb),
        };
        if (maxBotsPerRoom === null) notes.push('No held Sweep B step: the bots-per-room limit is unknown.');
    }

    // CAP-04: speed ratios from sim-bench, then the VPS table (estimates)
    const benchBy = Object.fromEntries(simBench.filter(e => e?.result).map(e => [e.label, e.result]));
    const piUs = benchBy.pi?.usPerBotStep, speedRatios = {};
    for (const [label, res] of Object.entries(benchBy)) if (label !== 'pi' && piUs > 0 && res.usPerBotStep > 0) speedRatios[label] = r2(piUs / res.usPerBotStep);
    if (!(piUs > 0)) notes.push('No Pi sim-bench result: no speed ratios or VPS table.');
    const hosts = Object.fromEntries(Object.entries(benchBy).map(([label, res]) => [label, { cpu: res.host?.cpu ?? null, arch: res.host?.arch ?? null, cores: res.host?.cores ?? null, ramGb: res.host?.ramGb ?? null }]));
    let vps = null;
    if (limits && piUs > 0) {
        const egress = costs.perRoomNicKbit ?? costs.perRoomAppKbit;
        if (costs.perRoomNicKbit === null && egress !== null) notes.push('VPS bandwidth uses app bytes (no NIC counts): TLS/WebSocket overhead not included.');
        const vpsRows = [];
        for (const arch of ['x86', 'arm']) {
            const ratio = speedRatios[arch];
            if (!ratio) continue;
            for (const { gb, vcpu } of VPS_TIERS) {
                const cpuRooms = floorCap(limits.cpuRooms * ratio);
                const ramRooms = costs.perRoomRssMb > 0 && Number.isFinite(costs.baselineRssMb) ? floorCap((gb * 1024 - OS_RESERVE_MB - costs.baselineRssMb) / costs.perRoomRssMb) : null;
                const bwRooms = egress > 0 ? floorCap(BW_HEADROOM * PORT_MBIT * 1000 / egress) : null;
                const rooms = Math.min(...[cpuRooms, ramRooms, bwRooms].filter(v => v !== null));
                vpsRows.push({ arch, gb, vcpu, speedRatio: ratio, cpuRooms, shardedRooms: floorCap(cpuRooms * Math.max(1, vcpu - 1)), ramRooms, bwRooms, rooms,
                    low: floorCap(rooms * 0.8), high: floorCap(rooms * 1.2), humans: rooms * LIMITS.maxPlayers,
                    bots: costs.perBotTickUs > 0 ? floorCap(CPU_HEADROOM * TICK_P99_MAX_MS * 1000 * ratio / costs.perBotTickUs) : null,
                    trafficGbPerMonthPerRoom: egress > 0 ? r2(egress * GB_MONTH_PER_KBIT) : null });
            }
        }
        vps = { rows: vpsRows, note: `Estimates (±20 %), keyed by vCPU type and count: one server process uses one vCPU, so rooms scale with the single-core speed ratio (Pi µs per bot-step ÷ the VPS's). "Sharded" is a projection if rooms are sharded across processes (vCPU − 1). The ${VPS_TIERS[0].gb} GB tier assumes ${VPS_TIERS[0].vcpu} vCPU (no such Hetzner plan).` };
    }
    return {
        generated: new Date().toISOString(), server: '<server>',
        thresholds: { TICK_P99_MAX_MS, ELU_MAX, GEN_ELU_MAX, THROTTLE_NOW_MASK, HOLD_MIN_MINUTES, CPU_HEADROOM, BW_HEADROOM, OS_RESERVE_MB, DATA_COVERAGE },
        inputs: { uploadMbit, ramBudgetMb, piHealthSamples: piHealth.length, serverRows: server.length, swarmRows: swarm.length },
        steps, costs, limits, vps, speedRatios, hosts, notes,
    };
}

// --- Markdown ------------------------------------------------------------------------------------------------------
const fmt = (v, d = 2) => (v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v)) ? '—' : typeof v === 'number' ? String(Math.round(v * 10 ** d) / 10 ** d) : String(v));
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map(r => `| ${r.map(c => fmt(c)).join(' | ')} |`)].join('\n');

/** The report as Markdown (the server shown as '<server>'). */
export function renderMarkdown(rep) {
    const L = rep.limits, c = rep.costs, out = [];
    out.push('# Capacity report', '', `Server: ${rep.server} · generated ${rep.generated}`, '',
        `Held (D-01): p99 of every tick in the measure window ≤ ${TICK_P99_MAX_MS} ms, mean event-loop utilisation ≤ ${ELU_MAX}, throttle state known with no under-voltage / capped / throttled / soft-limit bit, and the clients neither dropped nor generator-bound (swarm ELU ≤ ${GEN_ELU_MAX}). Caps come only from a hold of ≥ ${HOLD_MIN_MINUTES} minutes that held.`, '');
    out.push('## Steps', '', table(['Step', 'Load', 'Rooms', 'Humans', 'Bots', 'Minutes', 'Verdict', 'Tick p50/p99/max ms', 'ELU mean/p99', 'Loop p99 ms', 'CPU %', 'RSS max MB', 'App kB/s', 'NIC kB/s', 'Room kbit/s (app)', 'Temp max °C', 'Throttle', 'SNAP p99 worst ms', 'Swarm ELU'],
        rep.steps.map(s => [`${s.label}${s.confirmedBy ? ` (confirmed by ${s.confirmedBy})` : ''}`, s.load, s.rooms, s.humans, s.bots, s.minutes, s.verdict,
            `${fmt(s.tickP50Ms)} / ${fmt(s.tickP99Ms)} / ${fmt(s.tickMaxMs)}`, `${fmt(s.eluMean)} / ${fmt(s.eluP99)}`, s.loopP99Ms, s.cpuPct, s.rssMaxMb,
            s.appBytesPerS === null ? null : s.appBytesPerS / 1000, s.nicBytesPerS === null ? null : s.nicBytesPerS / 1000, s.perRoomAppKbit, s.tempMaxC,
            s.throttleBits === null ? 'unknown' : `0x${s.throttleBits.toString(16)}`, s.snapP99WorstMs, s.genEluMax])), '');
    out.push('## Costs (D-03)', '', table(['Cost', 'Value'], [
        [`Tick per room (${c.mainPerRoom ?? '?'} humans + bots), ms`, c.perRoomTickMs], ['Tick per extra human (vs a bot), ms', c.perHumanTickMs],
        ['Tick per bot, µs (Sweep B slope)', c.perBotTickUs], ['Curvature, µs per bot²', c.perBotCurvatureUs],
        ['RSS per room, MB', c.perRoomRssMb], ['Baseline RSS, MB', c.baselineRssMb],
        ['Egress per room, kbit/s (app / NIC)', `${fmt(c.perRoomAppKbit)} / ${fmt(c.perRoomNicKbit)}`], ['Egress per human, kbit/s (app / NIC)', `${fmt(c.perHumanAppKbit)} / ${fmt(c.perHumanNicKbit)}`],
    ]), '');
    out.push('## Limits (CAP-03)', '');
    if (!L) out.push(`No caps: no hold of at least ${HOLD_MIN_MINUTES} minutes held. Nothing here may be used as a cap.`, '');
    else {
        out.push(`From ${L.fromStep} (${fmt(L.holdMinutes)} min, ${L.holdRooms} rooms, ${L.holdHumans} humans). Limited by **${L.limitedBy}**.`, '', table(['Limit', 'Value'], [
            [`CPU rooms (${CPU_HEADROOM} × held rooms)`, L.cpuRooms], [`Bandwidth rooms (${BW_HEADROOM} × upload ÷ per-room NIC egress)`, L.bwRooms],
            ['RAM rooms ((budget − baseline) ÷ per-room RSS)', L.ramRooms], ['**Rooms**', L.capacityRooms], ['Humans', L.maxHumans],
            ['Bots per room (highest held Sweep B)', L.maxBotsPerRoom], ['Pilots per team', L.maxPilotsPerTeam],
            ['Service MemoryMax, MB (1.5 × RSS at capacity)', L.serviceMemoryMaxMb], ['--max-old-space-size, MB', L.maxOldSpaceMb],
        ]), '');
    }
    out.push('## VPS table (CAP-04, estimates)', '');
    out.push(Object.keys(rep.speedRatios).length ? `Speed ratios (Pi µs per bot-step ÷ host's): ${Object.entries(rep.speedRatios).map(([k, v]) => `${k} ${v}`).join(', ')}` : 'No speed ratios (no sim-bench results).', '');
    if (rep.vps?.rows.length) {
        out.push(rep.vps.note, '', table(['Arch', 'RAM GB', 'vCPU', 'Ratio', 'CPU rooms', 'Sharded (projection)', 'RAM rooms', 'Bandwidth rooms', 'Rooms (±20 %)', 'Humans', 'Bots (tick budget)', 'GB/month per room'],
            rep.vps.rows.map(r => [r.arch, r.gb, r.vcpu, r.speedRatio, r.cpuRooms, r.shardedRooms, r.ramRooms, r.bwRooms, `${r.rooms} (${r.low}–${r.high})`, r.humans, r.bots, r.trafficGbPerMonthPerRoom])), '');
    } else out.push('No VPS rows: they need the caps (a held hold) and sim-bench results for the Pi and the VPS.', '');
    if (rep.notes.length) out.push('## Notes', '', ...rep.notes.map(n => `- ${n}`), '');
    return out.join('\n');
}

// --- CLI -------------------------------------------------------------------------------------------------------------
/** pi-health.sh lines: "<epoch s> throttled=0x0 temp=52.3'C frequency(0)=2400000000". */
export function parsePiHealth(text) {
    const out = [];
    for (const line of text.split(/\r?\n/)) {
        const m = /^(\d{9,})\s+throttled=(0x[0-9a-f]+)(?:\s+temp=([\d.]+))?(?:.*?frequency\(\d+\)=(\d+))?/i.exec(line.trim());
        if (m) out.push({ t: Number(m[1]) * 1000, throttled: parseInt(m[2], 16), tempC: m[3] ? Number(m[3]) : null, cpuMHz: m[4] ? Math.round(Number(m[4]) / 1e6) : null });
    }
    return out;
}

/** A sim-bench file's label from its name when none is given: arm (cax/arm), x86 (cx/x86), pi, pc. */
const labelOf = file => { const b = basename(file).toLowerCase(); return /cax|arm/.test(b) ? 'arm' : /cx|x86/.test(b) ? 'x86' : /(^|[^a-z])pi([^a-z]|$)/.test(b) ? 'pi' : /pc/.test(b) ? 'pc' : b.replace(/\.json$/, ''); };

/** The command line (argv without node and the script) → exit code. `out` { log, error }. */
export async function cli(argv, out = console) {
    let opt;
    try {
        ({ values: opt } = parseArgs({ args: argv, options: {
            in: { type: 'string' }, 'pi-health': { type: 'string' }, 'sim-bench': { type: 'string' }, 'upload-mbit': { type: 'string' },
            'ram-budget-mb': { type: 'string' }, 'allow-no-hold': { type: 'boolean', default: false }, out: { type: 'string' }, 'self-test': { type: 'boolean', default: false },
        } }));
    } catch (e) { out.error(String(e?.message ?? e)); return 1; }
    if (!opt.in) { out.error('Usage: node scripts/bench-report.mjs --in a.ndjson[,b.ndjson…] [--pi-health log] [--sim-bench pi=…,x86=…,arm=…] [--upload-mbit N] [--ram-budget-mb N] [--out dir] [--allow-no-hold]'); return 1; }
    const num = k => (opt[k] === undefined ? null : Number(opt[k]));
    const uploadMbit = num('upload-mbit'), ramBudgetMb = num('ram-budget-mb');
    if ([uploadMbit, ramBudgetMb].some(v => v !== null && !(v > 0))) { out.error('--upload-mbit and --ram-budget-mb must be positive numbers'); return 1; }
    const rows = [];
    let bad = 0;
    try {
        opt.in.split(',').map(s => s.trim()).filter(Boolean).forEach((file, src) => {
            for (const line of readFileSync(resolve(file), 'utf8').split(/\r?\n/)) {
                if (!line.trim()) continue;
                let r;
                try { r = JSON.parse(line); } catch { bad++; continue; }
                if (r && typeof r === 'object') rows.push(r.kind === 'server' ? r : { ...r, src });
            }
        });
    } catch (e) { out.error(`--in: cannot read a file (${e?.code ?? e?.name ?? 'error'})`); return 1; }
    let piHealth = [];
    if (opt['pi-health']) {
        try { piHealth = parsePiHealth(readFileSync(resolve(opt['pi-health']), 'utf8')); } catch (e) { out.error(`--pi-health: cannot read it (${e?.code ?? 'error'})`); return 1; }
    }
    const simBench = [];
    for (const item of (opt['sim-bench'] ?? '').split(',').map(s => s.trim()).filter(Boolean)) {
        const eq = item.indexOf('='), label = eq > 0 ? item.slice(0, eq) : null, file = eq > 0 ? item.slice(eq + 1) : item;
        try {
            const json = readFileSync(resolve(file), 'utf8').split(/\r?\n/).filter(l => l.trim().startsWith('{')).at(-1);
            simBench.push({ label: label ?? labelOf(file), result: JSON.parse(json) });
        } catch (e) { out.error(`--sim-bench: cannot read ${basename(file)} (${e?.code ?? e?.name ?? 'error'})`); return 1; }
    }
    const rep = buildReport({ rows, piHealth, simBench, uploadMbit, ramBudgetMb });
    if (bad) rep.notes.push(`${bad} input line(s) were not JSON and were skipped.`);
    const md = renderMarkdown(rep);
    if (opt.out) {
        const dir = resolve(opt.out);
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'capacity-report.md'), md);
        writeFileSync(join(dir, 'capacity-report.json'), JSON.stringify(rep, null, 2) + '\n');
        out.log(`capacity-report.md and capacity-report.json written (${rep.steps.length} step(s), ${rep.limits ? `caps from ${rep.limits.fromStep}` : 'no caps'})`);
    } else out.log(md);
    if (!rep.limits && !opt['allow-no-hold']) { out.error(`No caps: no hold of at least ${HOLD_MIN_MINUTES} minutes held (exit 2; --allow-no-hold for a partial report)`); return 2; }
    return 0;
}

// --- Self-test: the behaviour list on synthetic rows -------------------------------------------------------------
async function selfTest() {
    let failures = 0;
    const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) failures++; };
    const T0 = 1_800_000_000_000;
    /** A step's rows: markers, one server and one swarm row a second (the window starts at `start`). */
    const synth = ({ sweep = 'A', step = 1, start = T0, seconds = 10, humans = 4, perRoom = 2, rooms = 2, botsPerTeam = 5, bots, server = () => ({}), swarm = () => ({}) }) => {
        const end = start + seconds * 1000, rows = [];
        const marker = (t, phase, event) => rows.push({ kind: 'marker', t, sweep, step, phase, event, humans, perRoom, rooms, botsPerTeam, ...(bots ? { bots } : {}) });
        marker(start - 3000, 'warmup', 'start'); marker(start - 1, 'warmup', 'end'); marker(start, 'measure', 'start');
        for (let i = 0; i < seconds; i++) {
            const t = start + i * 1000;
            rows.push({ kind: 'server', t, elu: 0.5, cpu: 0.5, loopP50Ms: 10, loopP99Ms: 11, loopMaxMs: 12, ticks: Array(20).fill(5), tickP50Ms: 5, tickP99Ms: 5,
                tickMaxMs: 5, tickGapMaxMs: 51, rssMb: 100, heapUsedMb: 20, externalMb: 2, appOutBytes: 40000, nicTxBytes: 50000, tempC: 55, throttled: 0, cpuMHz: 2400,
                rooms, humans, bots: bots ?? rooms * (2 * botsPerTeam) - humans, clients: humans, perRoom: [], ...server(i, t) });
            rows.push({ kind: 'swarm', t: t + 500, sweep, step, phase: 'measure', clients: humans, rooms, snapGapP50Ms: 50, snapGapP99Ms: 60, snapGapMaxMs: 70,
                rttP50Ms: 5, rttP99Ms: 9, rejects: 0, corrects: 0, closes: 0, reconnects: 0, refused: 0, bytesIn: 1e5, botHits: 2, genEluMax: 0.2, ...swarm(i, t) });
        }
        marker(end, 'measure', 'end'); marker(end, 'cooldown', 'start'); marker(end + 2000, 'cooldown', 'end');
        return { rows, marker: { sweep, step, start, end } };
    };
    const judge = (s, piHealth = []) => judgeStep({ serverRows: s.rows.filter(r => r.kind === 'server'), swarmRows: s.rows.filter(r => r.kind === 'swarm'), piHealth, marker: s.marker }).verdict;
    /** Ticks: 197 of 200 at 5 ms, the slowest three at `slow` (nearest rank p99 of 200 = the 198th smallest). */
    const slowTicks = slow => (i => ({ ticks: i < 9 ? Array(20).fill(5) : [...Array(17).fill(5), slow, slow, slow], tickP99Ms: 5 }));

    // CAP-03 boundary: thresholds are inclusive
    const atLimit = judge(synth({ server: (i) => ({ ...slowTicks(25)(i), elu: 0.70 }) }));
    const overTick = judge(synth({ server: slowTicks(25.01) }));
    const overElu = judge(synth({ server: () => ({ elu: 0.701 }) }));
    // CAP-04 boundary: a tier whose RAM after the OS reserve is below the baseline RSS has 0 rooms, never negative
    const heavy = [];
    for (let k = 1; k <= 3; k++) heavy.push(...synth({ step: k, start: T0 + k * 100000, humans: 2 * k, rooms: k, server: () => ({ rssMb: 1800 + 50 * k, nicTxBytes: 1000 + 20000 * k }) }).rows);
    heavy.push(...synth({ sweep: 'hold', step: 1, start: T0 + 1e6, seconds: HOLD_MIN_MINUTES * 60, humans: 6, rooms: 3, server: () => ({ rssMb: 1950, nicTxBytes: 61000 }) }).rows);
    const sim = (label, us) => ({ label, result: { usPerBotStep: us, usPerRoomStep: us * 9, host: { arch: label === 'arm' || label === 'pi' ? 'arm64' : 'x64' } } });
    const heavyRep = buildReport({ rows: heavy, piHealth: [], simBench: [sim('pi', 3), sim('x86', 1.5), sim('arm', 2)], uploadMbit: 40, ramBudgetMb: 4000 });
    const tier2 = heavyRep.vps?.rows?.find(r => r.gb === 2);
    check('reportBoundary', atLimit === 'held' && overTick === 'broke (tick p99)' && overElu === 'broke (elu)' && tier2?.ramRooms === 0 && heavyRep.vps.rows.every(r => r.rooms >= 0),
        { atLimit, overTick, overElu, tier2RamRooms: tier2?.ramRooms });

    // Throttle: any "now" bit breaks; unknown throttle breaks; since-boot bits alone don't; pi-health samples make it known
    const bit4 = judge(synth({ server: i => ({ throttled: i === 5 ? 0x4 : 0 }) }));
    const unknown = judge(synth({ server: () => ({ throttled: null }) }));
    const healthKnown = synth({ server: () => ({ throttled: null }) });
    const samples = healthKnown.rows.filter(r => r.kind === 'server').map(r => ({ t: r.t + 300, throttled: 0, tempC: 60 }));
    const viaHealth = judge(healthKnown, samples);
    const healthBit = judge(healthKnown, samples.map((s, i) => (i === 3 ? { ...s, throttled: 0x8 } : s)));
    const sinceBoot = judge(synth({ server: () => ({ throttled: 0x50000 }) }));
    check('reportThrottle', bit4 === 'broke (throttled)' && unknown === 'broke (throttle unknown)' && viaHealth === 'held' && healthBit === 'broke (throttled)' && sinceBoot === 'held',
        { bit4, unknown, viaHealth, healthBit, sinceBoot });

    // Invalid, never held: a busy generator, no server rows, no swarm rows, a Sweep A/B row without bots, dropped clients
    const genBound = judge(synth({ swarm: () => ({ genEluMax: 0.71 }) }));
    const noServer = synth({}); noServer.rows = noServer.rows.filter(r => r.kind !== 'server');
    const noSwarm = synth({}); noSwarm.rows = noSwarm.rows.filter(r => r.kind !== 'swarm');
    const noBotsA = judge(synth({ server: i => (i === 4 ? { bots: 0 } : {}) }));
    const noBotsB = judge(synth({ sweep: 'B', humans: 1, perRoom: 1, rooms: 1, botsPerTeam: 10, bots: 19, server: i => (i === 2 ? { bots: 0 } : {}) }));
    const dropped = judge(synth({ swarm: i => (i === 7 ? { closes: 1 } : {}) }));
    const invalids = { genBound, noServer: judge(noServer), noSwarm: judge(noSwarm), noBotsA, noBotsB, dropped };
    check('reportInvalid', genBound === 'invalid (generator-bound)' && invalids.noServer === 'invalid (no data)' && invalids.noSwarm === 'invalid (no data)'
        && noBotsA === 'invalid (no data)' && noBotsB === 'invalid (no data)' && dropped === 'invalid (clients dropped)', invalids);

    // Window edges: [start, end) — a row at the end instant is the cool-down's, one at the start instant is measured
    const atEnd = synth({}); atEnd.rows.push({ ...atEnd.rows.find(r => r.kind === 'server'), t: atEnd.marker.end, throttled: 0x4 });
    const atStart = synth({ server: i => (i === 0 ? { throttled: 0x4 } : {}) });
    const endV = judge(atEnd), startV = judge(atStart);
    check('reportWindowEdges', endV === 'held' && startV === 'broke (throttled)', { endV, startV });

    // Ordering: load ascending; for an equal load the hold run comes after the step and is the one that confirms
    const mixed = [
        synth({ step: 3, start: T0 + 300000, humans: 30, rooms: 15 }), synth({ step: 1, start: T0 + 100000, humans: 10, rooms: 5 }),
        synth({ sweep: 'B', step: 2, start: T0 + 700000, humans: 1, perRoom: 1, rooms: 1, botsPerTeam: 10, bots: 19 }),
        synth({ sweep: 'hold', step: 1, start: T0 + 2e6, seconds: HOLD_MIN_MINUTES * 60, humans: 20, rooms: 10 }),
        synth({ step: 2, start: T0 + 200000, humans: 20, rooms: 10 }),
        synth({ sweep: 'B', step: 1, start: T0 + 600000, humans: 1, perRoom: 1, rooms: 1, botsPerTeam: 5, bots: 9 }),
    ];
    const shuffled = mixed.flatMap(s => s.rows).sort((a, b) => (a.t * 7919) % 13 - (b.t * 7919) % 13);
    const ordRep = buildReport({ rows: shuffled, piHealth: [], simBench: [], uploadMbit: null, ramBudgetMb: null });
    const order = ordRep.steps.map(s => `${s.sweep}${s.load}`);
    check('reportOrdering', order.join(' ') === 'A10 A20 hold20 A30 B9 B19' && ordRep.limits?.fromStep === 'hold1' && ordRep.limits?.cpuRooms === 8
        && ordRep.steps.find(s => s.sweep === 'A' && s.load === 20)?.confirmedBy === 'hold1', { order, from: ordRep.limits?.fromStep, cpuRooms: ordRep.limits?.cpuRooms });

    // Precision: exact slopes on linear data; nearest-rank p99 over every tick (not the mean of per-second p99s); floors; 2-decimal ratios
    const lin = [];
    for (let k = 1; k <= 4; k++) {
        lin.push(...synth({ step: k, start: T0 + k * 100000, humans: 2 * k, rooms: k,
            server: () => ({ ticks: Array(20).fill(0.5 + 1.25 * k), rssMb: 80 + 3.5 * k, nicTxBytes: 1000 + 25000 * k, appOutBytes: 500 + 20000 * k }) }).rows);
    }
    for (let k = 1; k <= 3; k++) {
        const bots = 10 * k - 1;
        lin.push(...synth({ sweep: 'B', step: k, start: T0 + 1e6 + k * 100000, humans: 1, perRoom: 1, rooms: 1, botsPerTeam: 5 * k, bots,
            server: () => ({ ticks: Array(20).fill((200 + 2.5 * bots + 0.01 * bots * bots) / 1000) }) }).rows);
    }
    lin.push(...synth({ sweep: 'hold', step: 1, start: T0 + 5e6, seconds: HOLD_MIN_MINUTES * 60, humans: 14, rooms: 7,
        server: () => ({ ticks: Array(20).fill(0.5 + 1.25 * 7), rssMb: 80 + 3.5 * 7, nicTxBytes: 1000 + 25000 * 7, appOutBytes: 500 + 20000 * 7 }) }).rows);
    const fitRep = buildReport({ rows: lin, piHealth: [], simBench: [sim('pi', 3), sim('x86', 1.3)], uploadMbit: 40, ramBudgetMb: 1000 });
    const c = fitRep.costs ?? {}, L = fitRep.limits ?? {};
    const quadOk = Math.abs(fitLine([[1, 3], [2, 9], [3, 19], [4, 33]]).quad - 2) < 1e-9; // y = 2x² + 1
    const perSecondMean = nearestRankP([...Array(99).fill(1), 100], 99) === 1 && nearestRankP([1, 2, 3, 4], 50) === 2 && nearestRankP(Array.from({ length: 100 }, (_, i) => i + 1), 99) === 99;
    const tickP99 = judgeStep({ ...(s => ({ serverRows: s.rows.filter(r => r.kind === 'server'), swarmRows: s.rows.filter(r => r.kind === 'swarm'), piHealth: [], marker: s.marker }))(synth({ server: slowTicks(40) })) });
    const fitOk = Math.abs(c.perRoomTickMs - 1.25) < 1e-9 && Math.abs(c.perRoomRssMb - 3.5) < 1e-9 && Math.abs(c.baselineRssMb - 80) < 1e-9
        && Math.abs(c.perRoomNicKbit - 200) < 1e-9 && Math.abs(c.perRoomAppKbit - 160) < 1e-9 && Math.abs(c.perHumanNicKbit - 100) < 1e-9
        && Math.abs(c.perBotTickUs - (2.5 + 0.01 * 38)) < 1e-6 && Math.abs(c.perBotCurvatureUs - 0.01) < 1e-9;
    const capsOk = L.cpuRooms === 5 && L.bwRooms === 140 && L.ramRooms === 262 && L.capacityRooms === 5 && L.limitedBy === 'cpu' && L.maxBotsPerRoom === 29 && L.maxPilotsPerTeam === 10
        && L.maxHumans === 50 && L.serviceMemoryMaxMb === 150 && L.maxOldSpaceMb === 112;
    const ratioOk = fitRep.speedRatios?.x86 === 2.31 && fitRep.vps?.rows?.find(r => r.arch === 'x86' && r.gb === 4)?.cpuRooms === 11;
    check('reportFit', quadOk && perSecondMean && tickP99.stats?.tickP99Ms === 40 && fitOk && capsOk && ratioOk,
        { quadOk, perSecondMean, tickP99: tickP99.stats?.tickP99Ms, costs: c, limits: L, ratio: fitRep.speedRatios?.x86 });

    // No held 15-minute hold → no caps in the JSON, exit 2 (0 with --allow-no-hold); a 10-minute hold isn't enough
    const short = [...synth({ step: 1, humans: 10, rooms: 5 }).rows, ...synth({ sweep: 'hold', step: 1, start: T0 + 1e6, seconds: 600, humans: 10, rooms: 5 }).rows];
    const noHoldRep = buildReport({ rows: short, piHealth: [], simBench: [sim('pi', 3), sim('x86', 1.3)], uploadMbit: 40, ramBudgetMb: 1000, allowNoHold: true });
    const json = JSON.stringify(noHoldRep);
    const dir = mkdtempSync(join(tmpdir(), 'vp-report-')), file = join(dir, 'run.ndjson');
    writeFileSync(file, short.map(r => JSON.stringify(r)).join('\n') + '\n');
    const quiet = { log: () => {}, error: () => {} };
    const exitNoHold = await cli(['--in', file, '--out', join(dir, 'out')], quiet);
    const exitAllowed = await cli(['--in', file, '--out', join(dir, 'out2'), '--allow-no-hold'], quiet);
    let md = '';
    try { md = readFileSync(join(dir, 'out2', 'capacity-report.md'), 'utf8'); } catch { /* checked below */ }
    rmSync(dir, { recursive: true, force: true });
    check('reportNoHoldNoCaps', noHoldRep.limits === null && !json.includes('capacityRooms') && !json.includes('cpuRooms') && exitNoHold === 2 && exitAllowed === 0
        && md.includes('No caps') && md.length > 0, { limits: noHoldRep.limits, exitNoHold, exitAllowed, md: md.length });

    console.log(failures ? `${failures} report self-test check(s) failed` : 'all report self-test checks passed');
    return failures ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const argv = process.argv.slice(2);
    process.exit(argv.includes('--self-test') ? await selfTest() : await cli(argv, console));
}
