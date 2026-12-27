// Startup bench: cold loads of the start menu (index.html, no query) in a real browser.
// Reports the time to the first frame and to playable, and how many requests the page made.
//
//   first frame   the first animation frame the page asked for runs (the game's first frames)
//   playable      the start menu's Hangar button loses `disabled`: the menu can be used. The world is built on Start (src/game/worldLoad.js);
//                 before 2026-12-27 it was built by then, so older builds count it in
//
//   npm run bench:startup                                     # the working tree, localhost
//   npm run bench:startup -- --compare 86b88f6,WORKTREE       # a git commit / branch (exported to a temp dir) beside the working tree
//   npm run bench:startup -- --compare 86b88f6,WORKTREE --latency 150 --assert-faster
//
// Options:
//   --compare "<ref>,WORKTREE"  the builds to load, in this order (default WORKTREE alone)
//   --latency MS                every request waits MS longer, at 10 Mbit/s down and up (CDP network emulation; default 0 = off)
//   --runs N                    measured cold loads per build (default 3); the builds take turns, after one unmeasured load each
//   --json FILE                 write { latency, runs, targets: [{ label, firstFrame, playable, requests, jsRequests, protocol, timings }] }
//   --assert-faster             with two builds: exit 1 unless the last one's median first frame and median playable are both lower
//   --cpuprofile FILE           also load each build once more per run under the V8 sampling profiler: writes the last profile
//                               (open it in Chrome DevTools → Performance) and prints script self time before the first frame per module
//   --http1                     serve with scripts/serve.mjs instead: plain HTTP/1.1, no compression (six requests at a time)
//   --gpu                       render on the real GPU (default: SwiftShader, as the browser probes do — the same on every machine)
//   --browser PATH              Chromium-based executable (or BROWSER_PATH); otherwise Playwright's Chromium
//
// The host answers the way GitHub Pages serves the game: HTTP/2 over TLS (a throwaway certificate, made in memory for
// the run), gzip, every request on one connection. Every load is cold: a fresh browser context each time, and every
// answer says Cache-Control: no-store. Requests to other hosts (the web fonts) are blocked, so the numbers do not
// depend on the internet connection. The report names the protocol each page really used.
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createSecureServer } from 'node:http2';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import selfsigned from 'selfsigned';
import { startServer } from '../scripts/serve.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const { values: opt } = parseArgs({
    options: {
        compare: { type: 'string' }, latency: { type: 'string', default: '0' }, runs: { type: 'string', default: '3' },
        json: { type: 'string' }, 'assert-faster': { type: 'boolean', default: false }, cpuprofile: { type: 'string' },
        gpu: { type: 'boolean', default: false }, browser: { type: 'string' }, http1: { type: 'boolean', default: false },
    },
});
const LATENCY = Math.max(0, Number(opt.latency) || 0), RUNS = Math.max(1, Math.floor(Number(opt.runs)) || 3);
const THROUGHPUT = 10e6 / 8; // 10 Mbit/s in bytes per second
const LOAD_TIMEOUT = 120000;
const SLOW_REQUEST = 5000; // ms: a request that takes longer is named in the report
const specs = opt.compare ? opt.compare.split(',').map(s => s.trim()).filter(Boolean) : ['WORKTREE'];
const HTTP2 = !opt.http1;
const git = (...args) => execFileSync('git', args, { cwd: ROOT, maxBuffer: 1 << 30 }); // argument arrays only: a ref never reaches a shell

// --- Build under test: the working tree, or `git archive` of a commit into a temp dir ---
function prepareTarget(spec) {
    if (spec === 'WORKTREE') {
        const head = git('rev-parse', '--short', 'HEAD').toString().trim();
        const dirty = git('status', '--porcelain', '--untracked-files=no').toString().trim() ? '+changes' : '';
        return { label: `WORKTREE (${head}${dirty})`, root: ROOT, cleanup() {} };
    }
    const commit = git('rev-parse', '--verify', '--end-of-options', `${spec}^{commit}`).toString().trim();
    const dir = mkdtempSync(join(tmpdir(), 'vibepilot-startup-'));
    try {
        // unpacked from inside the temp dir: no path argument, so GNU tar (Git Bash) and bsdtar (Windows, macOS) both do it
        execFileSync('tar', ['-x', '-f', '-'], { input: git('archive', '--format=tar', commit), cwd: dir, stdio: ['pipe', 'ignore', 'pipe'] });
    } catch (e) { rmSync(dir, { recursive: true, force: true }); throw new Error(`could not unpack ${spec}: ${String(e.stderr || e.message).trim()}`, { cause: e }); }
    const label = commit.startsWith(spec) ? commit.slice(0, 7) : `${spec} (${commit.slice(0, 7)})`;
    return { label, root: dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

// --- The host: HTTP/2 over TLS with gzip, as GitHub Pages serves the game (--http1: scripts/serve.mjs — HTTP/1.1, uncompressed) ---
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
/** Serve `root` over HTTP/2 on a free loopback port, gzipped, with a throwaway certificate kept in memory; resolves with the server. */
function startHttp2Server(root, tls) {
    const packed = new Map(); // file → its gzipped bytes (a build's files do not change during a run)
    // 1000 streams at once: with Chrome's network emulation on, a page that asks for more files than the stream limit
    // (100 unless the host says otherwise) now and then stalled for 79 s — 5 of 56 loads measured, none of 100 with the
    // delay made by the server instead, none of 25 with a limit of 1000. The emulation's fault, kept out of the numbers.
    const server = createSecureServer({ key: tls.key, cert: tls.cert, allowHTTP1: true, settings: { maxConcurrentStreams: 1000 } }, async (req, res) => {
        try {
            let path = decodeURIComponent(new URL(req.url, 'https://localhost').pathname);
            if (path.endsWith('/')) path += 'index.html';
            const file = normalize(join(root, path));
            if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; } // never outside the build's folder
            if (!(await stat(file)).isFile()) throw new Error('not a file');
            const type = TYPES[extname(file)] || 'application/octet-stream';
            const gzip = !type.startsWith('image/png') && String(req.headers['accept-encoding'] ?? '').includes('gzip'); // every kind of text
            if (gzip && !packed.has(file)) packed.set(file, gzipSync(await readFile(file)));
            res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', ...(gzip ? { 'content-encoding': 'gzip' } : {}) });
            res.end(gzip ? packed.get(file) : await readFile(file));
        } catch {
            res.writeHead(404).end('Not found');
        }
    });
    return new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', () => done(server)); });
}

// --- Injected before any page script; works for every version of the game ---
function instrument() {
    const S = window.__startup = { firstFrame: null, playable: null };
    // first frame: the first animation frame requested by the page
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => raf(t => {
        if (S.firstFrame === null) { S.firstFrame = performance.now(); window.requestAnimationFrame = raf; }
        return cb(t);
    });
    // playable: the Hangar button, disabled in the markup, is enabled by the menuReady hook
    const watch = new MutationObserver(() => {
        const button = document.querySelector('[data-action="hangar"]');
        if (!button) return;
        watch.disconnect();
        const done = () => { if (S.playable === null && !button.disabled) { S.playable = performance.now(); enabled.disconnect(); } };
        const enabled = new MutationObserver(done);
        enabled.observe(button, { attributes: true, attributeFilter: ['disabled'] });
        done();
    });
    watch.observe(document, { childList: true, subtree: true });
}

/** A self-signed certificate for 127.0.0.1, made for this run and never written to disk (the page is loaded with certificate checks off). */
async function throwawayCertificate() {
    const pems = await selfsigned.generate([{ name: 'commonName', value: 'VibePilot startup bench' }], {
        keySize: 2048, algorithm: 'sha256', notAfterDate: new Date(Date.now() + 864e5),
        extensions: [{ name: 'subjectAltName', altNames: [{ type: 7, ip: '127.0.0.1' }] }],
    });
    return { key: pems.private, cert: pems.cert };
}

const median = values => { const s = values.filter(v => typeof v === 'number').sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const round = v => (typeof v === 'number' ? Math.round(v) : null);

/** A fresh context and page on `origin`, with the bench's network conditions. */
async function openPage(browser, origin) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ignoreHTTPSErrors: true }); // the bench's own certificate
    const page = await ctx.newPage();
    const counts = { requests: 0, js: 0, errors: [], slow: [] };
    const asked = new Map(); // request → when it was sent
    page.on('request', r => { const u = new URL(r.url()); if (u.origin === origin) { counts.requests++; asked.set(r, Date.now()); if (u.pathname.endsWith('.js')) counts.js++; } });
    const ended = (r, how) => { const ms = Date.now() - (asked.get(r) ?? Date.now()); if (ms > SLOW_REQUEST || how !== 'ok') counts.slow.push(`${new URL(r.url()).pathname} ${how} after ${ms} ms`); };
    page.on('requestfinished', r => { if (asked.has(r)) ended(r, 'ok'); });
    page.on('requestfailed', r => { if (asked.has(r)) ended(r, `failed (${r.failure()?.errorText ?? '?'})`); });
    page.on('pageerror', e => counts.errors.push(e.message));
    await page.addInitScript(instrument);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setBlockedURLs', { urls: ['*://fonts.googleapis.com/*', '*://fonts.gstatic.com/*'] });
    if (LATENCY > 0) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: LATENCY, downloadThroughput: THROUGHPUT, uploadThroughput: THROUGHPUT });
    return { ctx, page, cdp, counts };
}
const untilPlayable = page => page.waitForFunction(() => window.__startup?.playable != null, null, { timeout: LOAD_TIMEOUT });

/** One cold load of the start menu: { firstFrame, playable, requests, jsRequests, timings, errors }. */
async function coldLoad(browser, origin) {
    const { ctx, page, counts } = await openPage(browser, origin);
    try {
        await page.goto(`${origin}/index.html`, { waitUntil: 'load', timeout: LOAD_TIMEOUT });
        await untilPlayable(page);
        const seen = await page.evaluate(() => ({ ...window.__startup, timings: window.__vpPerf?.snapshot?.().timings ?? null, protocol: performance.getEntriesByType('navigation')[0]?.nextHopProtocol ?? '' }));
        return { firstFrame: seen.firstFrame, playable: seen.playable, requests: counts.requests, jsRequests: counts.js, timings: seen.timings, protocol: seen.protocol, errors: counts.errors, slow: counts.slow };
    } finally {
        await ctx.close();
    }
}

// --- CPU profile of one load: script self time per module before the first frame ---
/** Load the start menu under the sampling profiler; resolves to the V8 profile. */
async function profiledLoad(browser, origin) {
    const { ctx, page, cdp } = await openPage(browser, origin);
    try {
        await page.goto(`${origin}/startup-bench-blank`, { waitUntil: 'load' }); // a 404 on the same origin: the game then loads in this renderer
        await cdp.send('Profiler.enable');
        await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
        await cdp.send('Profiler.start');
        await page.goto(`${origin}/index.html`, { waitUntil: 'load', timeout: LOAD_TIMEOUT });
        await untilPlayable(page);
        return (await cdp.send('Profiler.stop')).profile;
    } finally {
        await ctx.close();
    }
}
/** Self time (ms) per module in the samples before the game's first animate() call; null if the profile has no such call. */
function selfTimeBeforeFirstFrame(profile, origin) {
    const byId = new Map(profile.nodes.map(n => [n.id, n])), parent = new Map();
    for (const n of profile.nodes) for (const child of n.children ?? []) parent.set(child, n.id);
    const isAnimate = n => n.callFrame.functionName === 'animate' && n.callFrame.url.endsWith('/src/main.js');
    const inFirstFrame = new Map(); // node id → whether animate() is on its stack
    const under = id => {
        if (inFirstFrame.has(id)) return inFirstFrame.get(id);
        const n = byId.get(id), up = parent.get(id);
        const yes = isAnimate(n) || (up !== undefined && under(up));
        inFirstFrame.set(id, yes);
        return yes;
    };
    const self = new Map();
    let found = false, total = 0;
    for (let i = 0; i < profile.samples.length; i++) {
        const id = profile.samples[i];
        if (under(id)) { found = true; break; }
        const { url, functionName } = byId.get(id).callFrame, ms = (profile.timeDeltas[i] || 0) / 1000;
        if (!url.startsWith(origin)) { if (functionName !== '(idle)' && functionName !== '(root)') total += ms; continue; } // (program), (garbage collector), the bench's own script
        const key = url.slice(origin.length + 1);
        self.set(key, (self.get(key) || 0) + ms);
        total += ms;
    }
    return found ? { modules: self, total } : null;
}

// --- Report ---
function printTable(results) {
    const network = LATENCY > 0 ? `${LATENCY} ms latency, 10 Mbit/s` : 'localhost';
    const head = ['build', 'profile', 'first frame ms (median · runs)', 'playable ms (median · runs)', 'requests (JS)'];
    const rows = results.map(r => [r.label, `${r.protocol} · ${network}`, `${r.firstFrame.median} · ${r.firstFrame.runs.join(', ')}`, `${r.playable.median} · ${r.playable.runs.join(', ')}`, `${r.requests} (${r.jsRequests})`]);
    const width = head.map((h, i) => Math.max(h.length, ...rows.map(row => row[i].length)));
    const line = cells => cells.map((c, i) => c.padEnd(width[i])).join('  ').trimEnd();
    console.log(`\n${line(head)}\n${line(width.map(w => '-'.repeat(w)))}`);
    for (const row of rows) console.log(line(row));
    for (const r of results) {
        const own = Object.entries(r.timings).filter(([, v]) => v !== null).map(([k, v]) => `${k} ${v}`);
        if (own.length) console.log(`\n${r.label} — the page's own timings (medians, ms): ${own.join(' · ')}`);
        if (r.errors.length) console.log(`${r.label}: ${r.errors.length} page error(s): ${r.errors.slice(0, 3).join(' | ')}`);
    }
}
function printProfile(label, table) {
    console.log(`\n${label} — script self time before the first frame (median of ${table.loads} profiled load${table.loads > 1 ? 's' : ''}): ${table.total.toFixed(1)} ms in all`);
    for (const [module, ms] of table.modules.slice(0, 40)) console.log(`  ${ms.toFixed(1).padStart(7)} ms  ${module}`);
    if (table.modules.length > 40) console.log(`  … and ${table.modules.length - 40} more modules (see --json)`);
}

const browserPath = opt.browser || process.env.BROWSER_PATH;
const args = opt.gpu ? ['--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const targets = [], servers = [];
let browser = null, exitCode = 0;
try {
    for (const spec of specs) targets.push(prepareTarget(spec));
    const tls = HTTP2 ? await throwawayCertificate() : null;
    for (const target of targets) {
        const server = HTTP2 ? await startHttp2Server(target.root, tls) : await startServer(0, '127.0.0.1', target.root); // loopback only, any free port
        servers.push(server);
        target.origin = `${HTTP2 ? 'https' : 'http'}://127.0.0.1:${server.address().port}`;
        target.loads = [];
        target.profiles = [];
    }
    browser = await chromium.launch({ executablePath: browserPath || undefined, headless: true, args });
    console.log(`Startup bench: ${targets.map(t => t.label).join(' vs ')} — ${RUNS} cold load(s) each, ${HTTP2 ? 'HTTP/2' : 'HTTP/1.1'}, ${LATENCY > 0 ? `${LATENCY} ms latency at 10 Mbit/s` : 'localhost'}`);
    for (const target of targets) await coldLoad(browser, target.origin); // unmeasured: the browser's own first-use costs
    for (let run = 0; run < RUNS; run++) {
        for (const target of targets) {
            const load = await coldLoad(browser, target.origin);
            target.loads.push(load);
            console.log(`  ${target.label} run ${run + 1}: first frame ${round(load.firstFrame)} ms, playable ${round(load.playable)} ms, ${load.requests} requests`);
            for (const line of load.slow.slice(0, 8)) console.log(`    slow or failed request: ${line}`);
        }
    }
    if (opt.cpuprofile) {
        for (let run = 0; run < RUNS; run++) for (const target of targets) target.profiles.push(await profiledLoad(browser, target.origin));
    }

    const results = targets.map(target => {
        const of = key => target.loads.map(l => l[key]);
        const timingKeys = [...new Set(target.loads.flatMap(l => Object.keys(l.timings ?? {})))];
        return {
            label: target.label,
            firstFrame: { median: round(median(of('firstFrame'))), runs: of('firstFrame').map(round) },
            playable: { median: round(median(of('playable'))), runs: of('playable').map(round) },
            requests: median(of('requests')), jsRequests: median(of('jsRequests')), protocol: [...new Set(of('protocol'))].join(' / '),
            timings: Object.fromEntries(timingKeys.map(k => [k, Math.round(median(target.loads.map(l => l.timings?.[k])) * 10) / 10])),
            errors: target.loads.flatMap(l => l.errors),
        };
    });
    printTable(results);

    if (opt.cpuprofile) {
        targets.forEach((target, i) => {
            const tables = target.profiles.map(p => selfTimeBeforeFirstFrame(p, target.origin)).filter(Boolean);
            if (!tables.length) { console.log(`\n${target.label}: the profile shows no animate() call — no self times`); return; }
            const names = [...new Set(tables.flatMap(t => [...t.modules.keys()]))];
            const modules = names.map(name => [name, median(tables.map(t => t.modules.get(name) ?? 0))]).sort((a, b) => b[1] - a[1]);
            const table = { loads: tables.length, total: median(tables.map(t => t.total)), modules };
            results[i].profile = { loads: table.loads, totalMs: Math.round(table.total * 10) / 10, selfMsBeforeFirstFrame: Object.fromEntries(modules.map(([name, ms]) => [name, Math.round(ms * 10) / 10])) };
            printProfile(target.label, table);
            const file = targets.length > 1 ? opt.cpuprofile.replace(/(\.cpuprofile)?$/, `-${specs[i].replace(/[^\w.-]/g, '_')}.cpuprofile`) : opt.cpuprofile;
            writeFileSync(file, JSON.stringify(target.profiles[target.profiles.length - 1]));
            console.log(`  CPU profile written to ${file}`);
        });
    }

    if (opt.json) {
        const out = { latency: LATENCY, runs: RUNS, targets: results.map(({ label, firstFrame, playable, requests, jsRequests, protocol, timings, profile }) => ({ label, firstFrame, playable, requests, jsRequests, protocol, timings, ...(profile ? { profile } : {}) })) };
        writeFileSync(opt.json, JSON.stringify(out, null, 2) + '\n');
        console.log(`\nResults written to ${opt.json}`);
    }

    if (opt['assert-faster']) {
        if (results.length !== 2) { console.error('\n--assert-faster needs exactly two builds (--compare "<ref>,WORKTREE")'); exitCode = 2; }
        else {
            const [before, after] = results;
            const faster = key => typeof after[key].median === 'number' && typeof before[key].median === 'number' && after[key].median < before[key].median;
            for (const [key, name] of [['firstFrame', 'first frame'], ['playable', 'playable']]) {
                console.log(`${faster(key) ? 'FASTER' : 'NOT FASTER'} ${name}: ${after.label} ${after[key].median} ms vs ${before.label} ${before[key].median} ms`);
            }
            if (!faster('firstFrame') || !faster('playable')) { console.error(`\n${after.label} is not faster than ${before.label}`); exitCode = 1; }
        }
    }
} finally {
    await browser?.close();
    for (const server of servers) server.close();
    for (const target of targets) target.cleanup();
}
process.exit(exitCode);
