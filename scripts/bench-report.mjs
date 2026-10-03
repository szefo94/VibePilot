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

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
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

// <<STUB — RED: the judge and the report are not written yet>>
export function judgeStep() { return { verdict: '', reasons: [] }; }
export function buildReport() { return { steps: [], costs: {}, limits: null, vps: null, speedRatios: {}, notes: [] }; }
export function renderMarkdown() { return ''; }
export async function cli() { return 1; }
// <<END STUB>>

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
void [mkdirSync, basename, parseArgs, LIMITS, ROOT, r2, VPS_TIERS, PORT_MBIT, GB_MONTH_PER_KBIT];
